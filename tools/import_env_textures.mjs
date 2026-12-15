import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const TMP_DIR = path.resolve('tools/_tmp_env');
const OUT_OBJECTS = path.resolve('public/assets/sprites/objects');
const OUT_TILESET = path.resolve('public/assets/tilesets/world_tileset.png');

function readPngRgba(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8;
  const idatChunks = [];
  let width = 0;
  let height = 0;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const tag = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (tag === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
    } else if (tag === 'IDAT') {
      idatChunks.push(data);
    } else if (tag === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * 4;
  const out = new Uint8Array(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const ft = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let x = 0; x < stride; x++) {
      let val = raw[rowIn + x];
      const a = x >= 4 ? out[rowOut + x - 4] : 0;
      const b = y > 0 ? out[rowOut - stride + x] : 0;
      const c = y > 0 && x >= 4 ? out[rowOut - stride + x - 4] : 0;
      if (ft === 1) val = (val + a) & 0xff;
      else if (ft === 2) val = (val + b) & 0xff;
      else if (ft === 3) val = (val + ((a + b) >> 1)) & 0xff;
      else if (ft === 4) val = (val + paeth(a, b, c)) & 0xff;
      out[rowOut + x] = val;
    }
  }
  return { width, height, data: out };
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writePngRgba(filePath, width, height, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(data.buffer, data.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const chunk = (tag, body) => {
    const tagBuf = Buffer.from(tag, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(body.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([tagBuf, body])), 0);
    return Buffer.concat([lenBuf, tagBuf, body, crcBuf]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const compressed = zlib.deflateSync(raw, { level: 6 });
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

function floodFillCell(img, x0, y0, w, h, isBg, maxW, maxH) {
  const cell = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = ((y0 + y) * img.width + (x0 + x)) * 4;
      const di = (y * w + x) * 4;
      cell[di] = img.data[si];
      cell[di + 1] = img.data[si + 1];
      cell[di + 2] = img.data[si + 2];
      cell[di + 3] = 255;
    }
  }

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = (px, py) => {
    const idx = py * w + px;
    if (visited[idx]) return;
    const di = idx * 4;
    if (!isBg(cell[di], cell[di + 1], cell[di + 2])) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = queue[head++];
    cell[idx * 4 + 3] = 0;
    const cx = idx % w;
    const cy = (idx - cx) / w;
    if (cx > 0) push(cx - 1, cy);
    if (cx < w - 1) push(cx + 1, cy);
    if (cy > 0) push(cx, cy - 1);
    if (cy < h - 1) push(cx, cy + 1);
  }

  // Soft white/shadow-fringe cleanup on edge pixels bordering transparency
  const copy = new Uint8Array(cell);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      if (copy[i + 3] === 0) continue;
      let edge = false;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (copy[(ny * w + nx) * 4 + 3] === 0) { edge = true; break; }
      }
      if (edge && isBg(copy[i], copy[i + 1], copy[i + 2])) {
        cell[i + 3] = 0;
      }
    }
  }

  // Keep only connected components of substantial size (>= 25 pixels) to drop tiny JPEG speckles
  const compVis = new Uint8Array(w * h);
  const compQ = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (cell[i * 4 + 3] === 0 || compVis[i]) continue;
    let ch = 0, ct = 0;
    compVis[i] = 1;
    compQ[ct++] = i;
    while (ch < ct) {
      const idx = compQ[ch++];
      const cx = idx % w, cy = (idx - cx) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
            const ni = ny * w + nx;
            if (!compVis[ni] && cell[ni * 4 + 3] > 0) {
              compVis[ni] = 1;
              compQ[ct++] = ni;
            }
          }
        }
      }
    }
    if (ct < 25) {
      for (let k = 0; k < ct; k++) cell[compQ[k] * 4 + 3] = 0;
    }
  }

  let tx0 = w, ty0 = h, tx1 = 0, ty1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (cell[(y * w + x) * 4 + 3] > 0) {
        if (x < tx0) tx0 = x;
        if (x > tx1) tx1 = x;
        if (y < ty0) ty0 = y;
        if (y > ty1) ty1 = y;
      }
    }
  }
  if (tx1 < tx0 || ty1 < ty0) return null;

  const sw = tx1 - tx0 + 1;
  const sh = ty1 - ty0 + 1;
  const scale = Math.min((maxW - 2) / sw, (maxH - 2) / sh);
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));
  const outW = dw + 2;
  const outH = dh + 2;
  const out = new Uint8Array(outW * outH * 4);
  for (let dy = 0; dy < dh; dy++) {
    const sy = Math.min(ty1, ty0 + Math.floor((dy + 0.5) / scale));
    for (let dx = 0; dx < dw; dx++) {
      const sx = Math.min(tx1, tx0 + Math.floor((dx + 0.5) / scale));
      const si = (sy * w + sx) * 4;
      if (cell[si + 3] === 0) continue;
      const di = ((1 + dy) * outW + (1 + dx)) * 4;
      out[di] = cell[si];
      out[di + 1] = cell[si + 1];
      out[di + 2] = cell[si + 2];
      out[di + 3] = 255;
    }
  }
  return { width: outW, height: outH, data: out };
}

function segmentRows(img, isBg) {
  const rowHas = new Uint8Array(img.height);
  for (let y = 0; y < img.height; y++) {
    let cnt = 0;
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      if (!isBg(img.data[i], img.data[i + 1], img.data[i + 2])) cnt++;
    }
    if (cnt > 8) rowHas[y] = 1;
  }
  const bands = [];
  let inB = false, b0 = 0;
  for (let y = 0; y < img.height; y++) {
    if (rowHas[y] && !inB) { inB = true; b0 = y; }
    else if (!rowHas[y] && inB) { inB = false; if (y - b0 > 12) bands.push([b0, y - 1]); }
  }
  if (inB && img.height - b0 > 12) bands.push([b0, img.height - 1]);
  return bands;
}

function segmentColsInRow(img, y0, y1, isBg) {
  const colHas = new Uint8Array(img.width);
  for (let x = 0; x < img.width; x++) {
    let cnt = 0;
    for (let y = y0; y <= y1; y++) {
      const i = (y * img.width + x) * 4;
      if (!isBg(img.data[i], img.data[i + 1], img.data[i + 2])) cnt++;
    }
    if (cnt > 4) colHas[x] = 1;
  }
  const bands = [];
  let inB = false, b0 = 0;
  for (let x = 0; x < img.width; x++) {
    if (colHas[x] && !inB) { inB = true; b0 = x; }
    else if (!colHas[x] && inB) { inB = false; if (x - b0 > 10) bands.push([b0, x - 1]); }
  }
  if (inB && img.width - b0 > 10) bands.push([b0, img.width - 1]);
  return bands;
}

// 1. Process enviroment texture.jpg (white background + soft pale lavender drop shadows)
const env = readPngRgba(path.join(TMP_DIR, 'env_sheet.png'));
const isWhiteBg = (r, g, b) => {
  if (r >= 228 && g >= 228 && b >= 228) return true;
  // Pale cool-grey / lavender ground cast shadow around trees & rocks
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  return minC >= 188 && b >= r - 4 && maxC - minC <= 30;
};
const envRows = segmentRows(env, isWhiteBg);
console.log('env_sheet rows:', envRows.length, envRows);

const padBox = (x0, y0, x1, y1, img) => ({
  x0: Math.max(0, x0 - 4),
  y0: Math.max(0, y0 - 4),
  x1: Math.min(img.width - 1, x1 + 4),
  y1: Math.min(img.height - 1, y1 + 4),
});

const extractEnvItem = (rowIdx, colIdx, outName, maxW, maxH) => {
  const [y0, y1] = envRows[rowIdx];
  const cols = segmentColsInRow(env, y0, y1, isWhiteBg);
  if (!cols[colIdx]) throw new Error(`Missing env row ${rowIdx} col ${colIdx} (found ${cols.length} cols)`);
  const [x0, x1] = cols[colIdx];
  const box = padBox(x0, y0, x1, y1, env);
  const res = floodFillCell(env, box.x0, box.y0, box.x1 - box.x0 + 1, box.y1 - box.y0 + 1, isWhiteBg, maxW, maxH);
  writePngRgba(path.join(OUT_OBJECTS, outName), res.width, res.height, res.data);
  console.log(`Extracted ${outName} (${res.width}x${res.height})`);
};

extractEnvItem(0, 0, 'tree_oak.png', 68, 78);
extractEnvItem(0, 2, 'tree_autumn.png', 66, 76);
extractEnvItem(0, 3, 'ancient_tree.png', 68, 76);
extractEnvItem(0, 4, 'tree_pine.png', 58, 78);
extractEnvItem(0, 5, 'tree_willow.png', 68, 78);
extractEnvItem(1, 3, 'tree_apple.png', 66, 76);
extractEnvItem(1, 5, 'tree_frost.png', 64, 76);
extractEnvItem(3, 1, 'flowers.png', 42, 36);
extractEnvItem(4, 2, 'rock.png', 46, 42);
extractEnvItem(4, 5, 'rock_cluster.png', 56, 48);
extractEnvItem(5, 0, 'stump.png', 40, 36);
extractEnvItem(5, 2, 'log.png', 48, 36);
extractEnvItem(5, 3, 'tree_dead.png', 56, 62);
extractEnvItem(5, 6, 'logs_pile.png', 42, 34);
extractEnvItem(6, 8, 'mushrooms.png', 36, 32);

// 2. Process tree bush textures.jpg (8x5 grey checkerboard)
const bushImg = readPngRgba(path.join(TMP_DIR, 'bush_sheet.png'));
const isCheckerGrey = (r, g, b) => {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  return maxC - minC <= 18 && minC >= 78 && maxC <= 178;
};
const bw = bushImg.width / 8;
const bh = bushImg.height / 5;
const extractBush = (row, col, outName, maxW, maxH) => {
  const x0 = Math.floor(col * bw);
  const y0 = Math.floor(row * bh);
  const cw = Math.floor(bw);
  const ch = Math.floor(bh);
  const res = floodFillCell(bushImg, x0, y0, cw, ch, isCheckerGrey, maxW, maxH);
  writePngRgba(path.join(OUT_OBJECTS, outName), res.width, res.height, res.data);
  console.log(`Extracted ${outName} (${res.width}x${res.height})`);
};

extractBush(0, 0, 'bush.png', 42, 40);
extractBush(0, 3, 'bush_round.png', 42, 40);
extractBush(2, 5, 'fern.png', 42, 38);

// 3. Upgrade tiles 19 (tree_wall) and 20 (shrub_wall) in existing world_tileset.png cleanly without grey halo!
const ts = readPngRgba(OUT_TILESET); // 544x272 extruded (16x8, 34px stride)
const copyTileFrom = (idx) => {
  const col = idx % 16, row = Math.floor(idx / 16);
  const dx0 = col * 34 + 1, dy0 = row * 34 + 1;
  const tile = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const si = ((dy0 + y) * ts.width + (dx0 + x)) * 4;
      const di = (y * 32 + x) * 4;
      tile[di] = ts.data[si]; tile[di + 1] = ts.data[si + 1]; tile[di + 2] = ts.data[si + 2]; tile[di + 3] = 255;
    }
  }
  return tile;
};

const stampOntoTile = (baseTile, propName, darken = 1.0) => {
  const prop = readPngRgba(path.join(OUT_OBJECTS, propName));
  const t = new Uint8Array(baseTile);
  for (let y = 0; y < 32; y++) {
    const sy = Math.floor((y * prop.height) / 32);
    for (let x = 0; x < 32; x++) {
      const sx = Math.floor((x * prop.width) / 32);
      const si = (sy * prop.width + sx) * 4;
      if (prop.data[si + 3] > 128) {
        const i = (y * 32 + x) * 4;
        t[i] = Math.round(prop.data[si] * darken);
        t[i + 1] = Math.round(prop.data[si + 1] * darken);
        t[i + 2] = Math.round(prop.data[si + 2] * darken);
        t[i + 3] = 255;
      }
    }
  }
  return t;
};

const writeExtrudedTile = (idx, tile) => {
  const col = idx % 16, row = Math.floor(idx / 16);
  const dx0 = col * 34 + 1, dy0 = row * 34 + 1;
  const putPx = (tx, ty, sx, sy) => {
    const si = (sy * 32 + sx) * 4;
    const di = (ty * ts.width + tx) * 4;
    ts.data[di] = tile[si]; ts.data[di + 1] = tile[si + 1]; ts.data[di + 2] = tile[si + 2]; ts.data[di + 3] = 255;
  };
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) putPx(dx0 + x, dy0 + y, x, y);
    putPx(dx0 - 1, dy0 + y, 0, y);
    putPx(dx0 + 32, dy0 + y, 31, y);
  }
  for (let x = 0; x < 32; x++) {
    putPx(dx0 + x, dy0 - 1, x, 0);
    putPx(dx0 + x, dy0 + 32, x, 31);
  }
  putPx(dx0 - 1, dy0 - 1, 0, 0);
  putPx(dx0 + 32, dy0 - 1, 31, 0);
  putPx(dx0 - 1, dy0 + 32, 0, 31);
  putPx(dx0 + 32, dy0 + 32, 31, 31);
};

writeExtrudedTile(19, stampOntoTile(copyTileFrom(16), 'tree_oak.png', 0.94));
writeExtrudedTile(20, stampOntoTile(copyTileFrom(17), 'bush.png', 0.96));
writePngRgba(OUT_TILESET, ts.width, ts.height, ts.data);
console.log('Updated tiles 19 & 20 in world_tileset.png cleanly.');
