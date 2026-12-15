import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC_DIR = path.resolve('LostKingdom_Updated/assets');
const OUT_TILESET = path.resolve('public/assets/tilesets/world_tileset.png');
const OUT_OBJECTS = path.resolve('public/assets/sprites/objects');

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

/**
 * Flood-fill background removal starting from the 4 edges of a cell.
 * Preserves any light/cream/white colors trapped inside dark outlines!
 */
function extractCellWithFloodFill(img, x0, y0, w, h, isBgColor, maxOutW, maxOutH, opts = {}) {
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

  // Mask out bottom-right corner sparkle in the last cell if requested
  if (opts.clearBottomRightSparkle) {
    for (let y = h - 95; y < h; y++) {
      for (let x = w - 95; x < w; x++) {
        const di = (y * w + x) * 4;
        if (isBgColor(cell[di], cell[di + 1], cell[di + 2])) {
          cell[di + 3] = 0;
        }
      }
    }
  }

  // BFS flood-fill from border pixels
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const push = (px, py) => {
    const idx = py * w + px;
    if (visited[idx]) return;
    const di = idx * 4;
    if (!isBgColor(cell[di], cell[di + 1], cell[di + 2])) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }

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

  // For well.png, also clear enclosed cream background visible through the open wooden roof arch
  if (opts.clearInteriorCream) {
    const iy0 = Math.floor(h * 0.25);
    const iy1 = Math.floor(h * 0.60);
    const ix0 = Math.floor(w * 0.30);
    const ix1 = Math.floor(w * 0.70);
    for (let y = iy0; y <= iy1; y++) {
      for (let x = ix0; x <= ix1; x++) {
        const di = (y * w + x) * 4;
        if (isBgColor(cell[di], cell[di + 1], cell[di + 2])) {
          cell[di + 3] = 0;
        }
      }
    }
  }

  // Find connected components and keep only the main sprite (drops isolated tiny sparkle artifacts!)
  const compVisited = new Uint8Array(w * h);
  const compQueue = new Int32Array(w * h);
  let bestPixels = [];
  for (let i = 0; i < w * h; i++) {
    if (cell[i * 4 + 3] === 0 || compVisited[i]) continue;
    let ch = 0;
    let ct = 0;
    compVisited[i] = 1;
    compQueue[ct++] = i;
    const pixels = [];
    while (ch < ct) {
      const idx = compQueue[ch++];
      pixels.push(idx);
      const cx = idx % w;
      const cy = (idx - cx) / w;
      for (const [nx, ny] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]]) {
        if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
          const ni = ny * w + nx;
          if (!compVisited[ni] && cell[ni * 4 + 3] > 0) {
            compVisited[ni] = 1;
            compQueue[ct++] = ni;
          }
        }
      }
    }
    if (pixels.length > bestPixels.length) {
      bestPixels = pixels;
    }
  }

  // Keep only main component + any secondary pixels close to main bounding box (e.g., smoke wisps!)
  let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
  for (const idx of bestPixels) {
    const cx = idx % w;
    const cy = (idx - cx) / w;
    if (cx < bx0) bx0 = cx;
    if (cx > bx1) bx1 = cx;
    if (cy < by0) by0 = cy;
    if (cy > by1) by1 = cy;
  }

  // Clear far-away tiny artifacts (like the Gemini star in bottom-right)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (cell[idx * 4 + 3] === 0) continue;
      if (x < bx0 - 20 || x > bx1 + 20 || y < by0 - 45 || y > by1 + 12) {
        cell[idx * 4 + 3] = 0;
      }
    }
  }

  // Recompute tight bounds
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

  const sw = tx1 - tx0 + 1;
  const sh = ty1 - ty0 + 1;
  const scale = Math.min((maxOutW - 2) / sw, (maxOutH - 2) / sh);
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));
  const outW = opts.exactCanvas ? maxOutW : dw + 2;
  const outH = opts.exactCanvas ? maxOutH : dh + 2;
  const ox = Math.round((outW - dw) / 2);
  const oy = opts.exactCanvas ? outH - dh - 1 : 1;

  const out = new Uint8Array(outW * outH * 4);
  for (let dy = 0; dy < dh; dy++) {
    const sy = Math.min(ty1, ty0 + Math.floor((dy + 0.5) / scale));
    for (let dx = 0; dx < dw; dx++) {
      const sx = Math.min(tx1, tx0 + Math.floor((dx + 0.5) / scale));
      const si = (sy * w + sx) * 4;
      if (cell[si + 3] === 0) continue;
      const di = ((oy + dy) * outW + (ox + dx)) * 4;
      out[di] = cell[si];
      out[di + 1] = cell[si + 1];
      out[di + 2] = cell[si + 2];
      out[di + 3] = 255;
    }
  }
  return { width: outW, height: outH, data: out };
}

function buildTilesetFromSheet() {
  const sheet = readPngRgba(path.join(SRC_DIR, 'Top-down_RPG_tileset_sheet_24b49086.png'));
  const cellW = Math.floor(sheet.width / 4); // 680
  const cellH = Math.floor(sheet.height / 4); // 382

  // Extract a clean 32x32 tile from the safe inner area of a 4x4 cell (avoiding borders & bottom-right sparkle!)
  const sampleTile = (row, col, tint = null, rotate90 = false, shiftX = 0) => {
    const tile = new Uint8Array(32 * 32 * 4);
    const sx0 = col * cellW + 40;
    const sy0 = row * cellH + 30;
    const sampleW = cellW - 240; // completely avoids bottom-right sparkle in (3,3)
    const sampleH = cellH - 130;
    const stepX = sampleW / 32;
    const stepY = sampleH / 32;

    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const ux = rotate90 ? y : (x + shiftX) % 32;
        const uy = rotate90 ? 31 - x : y;
        const sx = sx0 + Math.floor(ux * stepX);
        const sy = sy0 + Math.floor(uy * stepY);
        const si = (sy * sheet.width + sx) * 4;
        let r = sheet.data[si];
        let g = sheet.data[si + 1];
        let b = sheet.data[si + 2];
        if (tint) {
          r = Math.max(0, Math.min(255, Math.round(r * tint[0] + (tint[3] || 0))));
          g = Math.max(0, Math.min(255, Math.round(g * tint[1] + (tint[4] || 0))));
          b = Math.max(0, Math.min(255, Math.round(b * tint[2] + (tint[5] || 0))));
        }
        const di = (y * 32 + x) * 4;
        tile[di] = r;
        tile[di + 1] = g;
        tile[di + 2] = b;
        tile[di + 3] = 255;
      }
    }
    return tile;
  };

  // Stamp actual pixel-art bush/tree prop onto base tile for solid border tiles (no geometric circles!)
  const overlayPropTile = (baseTile, propName, darken = 1.0) => {
    const propPath = path.join(OUT_OBJECTS, propName);
    if (!fs.existsSync(propPath)) return new Uint8Array(baseTile);
    const prop = readPngRgba(propPath);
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

  const makeGrateTile = (baseTile) => {
    const t = new Uint8Array(baseTile);
    for (let y = 2; y < 30; y++) {
      for (let x = 2; x < 30; x++) {
        const i = (y * 32 + x) * 4;
        if (x % 6 === 0 || y % 8 === 0) {
          t[i] = 94; t[i + 1] = 100; t[i + 2] = 116;
        } else {
          t[i] = Math.round(t[i] * 0.45);
          t[i + 1] = Math.round(t[i + 1] * 0.45);
          t[i + 2] = Math.round(t[i + 2] * 0.45);
        }
      }
    }
    return t;
  };

  const tiles = new Map();
  // Row 0: Meadow & Village
  tiles.set(0, sampleTile(0, 0)); // grass
  tiles.set(1, sampleTile(0, 1)); // grass_flower
  tiles.set(2, sampleTile(0, 2)); // dirt_path
  tiles.set(3, sampleTile(0, 3)); // cobble
  tiles.set(4, sampleTile(1, 0)); // plaza_stone
  tiles.set(5, sampleTile(3, 1)); // wood_plank

  // Row 1: Forest
  tiles.set(16, sampleTile(0, 0, [0.76, 0.84, 0.72])); // deeper forest grass
  tiles.set(17, sampleTile(1, 2)); // forest leafy floor
  tiles.set(18, sampleTile(0, 2, [0.85, 0.85, 0.82])); // forest path
  tiles.set(19, overlayPropTile(tiles.get(16), 'tree_oak.png', 0.92)); // tree_wall
  tiles.set(20, overlayPropTile(tiles.get(17), 'bush.png', 0.96)); // shrub_wall
  tiles.set(21, sampleTile(3, 3)); // shrine runic floor

  // Row 2: River
  tiles.set(32, sampleTile(1, 1)); // water 1
  tiles.set(33, sampleTile(1, 1, [1.05, 1.06, 1.08], false, 8)); // water 2 shimmer
  tiles.set(34, sampleTile(2, 1)); // river sand
  tiles.set(35, sampleTile(3, 1)); // bridge wood
  tiles.set(37, sampleTile(1, 3)); // stone bank

  // Row 3: Mountains
  tiles.set(48, sampleTile(0, 0, [0.85, 0.92, 0.96, 18, 24, 30])); // frosted grass
  tiles.set(49, sampleTile(1, 0, [0.9, 0.94, 1.0])); // mountain stone path
  const cliff = sampleTile(1, 3, [0.68, 0.72, 0.82]);
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4;
      cliff[i] = 220; cliff[i + 1] = 234; cliff[i + 2] = 248; // snow cap rim
    }
  }
  tiles.set(50, cliff); // cliff wall
  tiles.set(51, sampleTile(2, 0)); // snowdrift
  tiles.set(52, sampleTile(2, 0, [0.72, 0.92, 1.08])); // ice patch

  // Row 4: Cave
  tiles.set(64, sampleTile(2, 2, [0.78, 0.78, 0.84])); // cave floor
  tiles.set(65, sampleTile(1, 3, [0.62, 0.58, 0.72])); // cave pebble path
  tiles.set(66, sampleTile(1, 3, [0.38, 0.34, 0.48])); // cave wall
  tiles.set(67, sampleTile(2, 2)); // cave crystal floor

  // Row 5: Castle
  tiles.set(80, sampleTile(2, 3)); // castle marble
  tiles.set(81, sampleTile(3, 2, null, true)); // royal carpet vertical
  tiles.set(82, sampleTile(3, 2)); // royal carpet horizontal
  tiles.set(83, sampleTile(3, 0, [0.85, 0.88, 0.98])); // castle stone brick wall

  // Row 6: Dungeon
  tiles.set(96, sampleTile(3, 0, [0.58, 0.60, 0.70])); // dungeon floor
  tiles.set(97, sampleTile(1, 3, [0.48, 0.50, 0.60])); // dungeon cracked
  tiles.set(98, makeGrateTile(tiles.get(96))); // dungeon grate
  tiles.set(99, sampleTile(3, 0, [0.34, 0.34, 0.44])); // dungeon wall
  tiles.set(100, sampleTile(3, 3, [0.85, 0.78, 1.05])); // dungeon rune floor

  // Assemble extruded 16x8 tileset (544x272, margin=1, spacing=2)
  const outW = 16 * 34;
  const outH = 8 * 34;
  const out = new Uint8Array(outW * outH * 4);
  for (const [idx, tile] of tiles.entries()) {
    const col = idx % 16;
    const row = Math.floor(idx / 16);
    const dx0 = col * 34 + 1;
    const dy0 = row * 34 + 1;
    const putPx = (tx, ty, sx, sy) => {
      const si = (sy * 32 + sx) * 4;
      const di = (ty * outW + tx) * 4;
      out[di] = tile[si];
      out[di + 1] = tile[si + 1];
      out[di + 2] = tile[si + 2];
      out[di + 3] = tile[si + 3];
    };
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        putPx(dx0 + x, dy0 + y, x, y);
      }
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
  }
  writePngRgba(OUT_TILESET, outW, outH, out);
  console.log('Upgraded extruded world_tileset.png from RPG tileset sheet.');
}

function buildBuildings() {
  const sheet = readPngRgba(path.join(SRC_DIR, 'Sprite_sheet_of_fantasy_village_7aced754.png'));
  const cellW = Math.floor(sheet.width / 4); // 680
  const cellH = Math.floor(sheet.height / 2); // 765

  // Pale cream/beige grid background check
  const isCreamGrid = (r, g, b) => {
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return r >= 208 && g >= 198 && b >= 182 && maxC - minC <= 36;
  };

  const mapping = [
    { row: 0, col: 0, name: 'building_forge.png', maxW: 96, maxH: 96 },
    { row: 0, col: 1, name: 'building_shop.png', maxW: 96, maxH: 96 },
    { row: 0, col: 2, name: 'building_inn.png', maxW: 96, maxH: 96 },
    { row: 0, col: 3, name: 'building_house.png', maxW: 88, maxH: 88 },
    { row: 1, col: 0, name: 'building_house2.png', maxW: 96, maxH: 96 },
    { row: 1, col: 1, name: 'building_castle.png', maxW: 128, maxH: 110 },
    { row: 1, col: 2, name: 'portal_locked.png', maxW: 64, maxH: 64 },
    { row: 1, col: 3, name: 'well.png', maxW: 48, maxH: 48, clearInteriorCream: true },
  ];

  for (const m of mapping) {
    const res = extractCellWithFloodFill(
      sheet,
      m.col * cellW,
      m.row * cellH,
      cellW,
      cellH,
      isCreamGrid,
      m.maxW,
      m.maxH,
      { clearInteriorCream: Boolean(m.clearInteriorCream) }
    );
    writePngRgba(path.join(OUT_OBJECTS, m.name), res.width, res.height, res.data);
    console.log(`Extracted ${m.name} (${res.width}x${res.height})`);
  }
}

function buildProps() {
  const sheet = readPngRgba(path.join(SRC_DIR, 'Environment_props_sprite_sheet_grid_31782520.png'));
  const w = sheet.width;
  const h = sheet.height;

  // Pale neutral grey background & soft cast shadow check
  const isGreyBg = (r, g, b) => {
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return minC >= 186 && maxC - minC <= 24;
  };

  // Flood-fill full sheet background from outer edges so uneven row heights never clip props!
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const push = (px, py) => {
    const idx = py * w + px;
    if (visited[idx]) return;
    const di = idx * 4;
    if (!isGreyBg(sheet.data[di], sheet.data[di + 1], sheet.data[di + 2])) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = queue[head++];
    sheet.data[idx * 4 + 3] = 0;
    const cx = idx % w;
    const cy = (idx - cx) / w;
    if (cx > 0) push(cx - 1, cy);
    if (cx < w - 1) push(cx + 1, cy);
    if (cy > 0) push(cx, cy - 1);
    if (cy < h - 1) push(cx, cy + 1);
  }

  // Mask faint bottom-right Gemini sparkle
  for (let y = h - 160; y < h; y++) {
    for (let x = w - 280; x < w; x++) {
      const di = (y * w + x) * 4;
      if (isGreyBg(sheet.data[di], sheet.data[di + 1], sheet.data[di + 2])) {
        sheet.data[di + 3] = 0;
      }
    }
  }

  // Segment 4 horizontal row bands across actual opaque pixels
  const rowHas = new Uint8Array(h);
  for (let y = 0; y < h; y++) {
    let cnt = 0;
    for (let x = 0; x < w; x++) if (sheet.data[(y * w + x) * 4 + 3] > 0) cnt++;
    if (cnt > 12) rowHas[y] = 1;
  }
  const rowBands = [];
  let inR = false, r0 = 0;
  for (let y = 0; y < h; y++) {
    if (rowHas[y] && !inR) { inR = true; r0 = y; }
    else if (!rowHas[y] && inR) { inR = false; if (y - r0 > 50) rowBands.push([r0, y - 1]); }
  }
  if (inR && h - r0 > 50) rowBands.push([r0, h - 1]);
  if (rowBands.length !== 4) throw new Error(`Expected 4 prop rows, got ${rowBands.length}`);

  const propDefs = [
    [
      { name: 'tree_oak.png', maxW: 68, maxH: 76 },
      { name: 'tree_pine.png', maxW: 56, maxH: 74 },
      { name: 'tree_dead.png', maxW: 60, maxH: 70 },
      { name: 'bush.png', maxW: 44, maxH: 40 },
    ],
    [
      { name: 'rock.png', maxW: 46, maxH: 40 },
      { name: 'flowers.png', maxW: 44, maxH: 36 },
      { name: 'fence.png', maxW: 48, maxH: 36 },
      { name: 'signpost.png', maxW: 38, maxH: 44 },
    ],
    [
      { name: 'torch.png', maxW: 28, maxH: 42 },
      { name: 'barrel.png', maxW: 32, maxH: 38 },
      { name: 'crates.png', maxW: 42, maxH: 42 },
      { name: 'lantern.png', maxW: 28, maxH: 48 },
    ],
    [
      { name: 'pillar.png', maxW: 34, maxH: 48 },
      { name: 'crystal_cluster.png', maxW: 44, maxH: 46 },
      { name: 'gravestone.png', maxW: 36, maxH: 44 },
      { name: 'campfire.png', maxW: 42, maxH: 38 },
    ],
  ];

  for (let r = 0; r < 4; r++) {
    const [ry0, ry1] = rowBands[r];
    const colHas = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      let cnt = 0;
      for (let y = ry0; y <= ry1; y++) if (sheet.data[(y * w + x) * 4 + 3] > 0) cnt++;
      if (cnt > 8) colHas[x] = 1;
    }
    const colBands = [];
    let inC = false, c0 = 0;
    for (let x = 0; x < w; x++) {
      if (colHas[x] && !inC) { inC = true; c0 = x; }
      else if (!colHas[x] && inC) { inC = false; if (x - c0 > 40) colBands.push([c0, x - 1]); }
    }
    if (inC && w - c0 > 40) colBands.push([c0, w - 1]);
    if (colBands.length !== 4) throw new Error(`Expected 4 prop cols in row ${r}, got ${colBands.length}`);

    for (let c = 0; c < 4; c++) {
      const [cx0, cx1] = colBands[c];
      let tx0 = cx1, tx1 = cx0, ty0 = ry1, ty1 = ry0;
      for (let y = ry0; y <= ry1; y++) {
        for (let x = cx0; x <= cx1; x++) {
          if (sheet.data[(y * w + x) * 4 + 3] > 0) {
            if (x < tx0) tx0 = x;
            if (x > tx1) tx1 = x;
            if (y < ty0) ty0 = y;
            if (y > ty1) ty1 = y;
          }
        }
      }
      const def = propDefs[r][c];
      const sw = tx1 - tx0 + 1;
      const sh = ty1 - ty0 + 1;
      const scale = Math.min((def.maxW - 2) / sw, (def.maxH - 2) / sh);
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
          if (sheet.data[si + 3] === 0) continue;
          const di = ((1 + dy) * outW + (1 + dx)) * 4;
          out[di] = sheet.data[si];
          out[di + 1] = sheet.data[si + 1];
          out[di + 2] = sheet.data[si + 2];
          out[di + 3] = 255;
        }
      }
      writePngRgba(path.join(OUT_OBJECTS, def.name), outW, outH, out);
      console.log(`Extracted ${def.name} (${outW}x${outH})`);
    }
  }
}

buildBuildings();
buildProps();
buildTilesetFromSheet();
