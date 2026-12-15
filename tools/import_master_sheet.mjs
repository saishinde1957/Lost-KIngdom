import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC_PATH = path.resolve('LostKingdom_Updated/assets/Improve_pixel_game_assets_fd498b72.png');
const OUT_OBJECTS = path.resolve('public/assets/sprites/objects');
const OUT_TILESET = path.resolve('public/assets/tilesets/world_tileset.png');

function readPngRgba(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8;
  const idatChunks = [];
  let width = 0, height = 0;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const tag = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (tag === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); }
    else if (tag === 'IDAT') idatChunks.push(data);
    else if (tag === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * 4;
  const out = new Uint8Array(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const ft = raw[y * (stride + 1)];
    const rI = y * (stride + 1) + 1, rO = y * stride;
    for (let x = 0; x < stride; x++) {
      let v = raw[rI + x];
      const a = x >= 4 ? out[rO + x - 4] : 0;
      const b = y > 0 ? out[rO - stride + x] : 0;
      const c = y > 0 && x >= 4 ? out[rO - stride + x - 4] : 0;
      if (ft === 1) v = (v + a) & 0xff;
      else if (ft === 2) v = (v + b) & 0xff;
      else if (ft === 3) v = (v + ((a + b) >> 1)) & 0xff;
      else if (ft === 4) v = (v + paeth(a, b, c)) & 0xff;
      out[rO + x] = v;
    }
  }
  return { width, height, data: out };
}

function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) {
    c ^= b[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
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
    const tb = Buffer.from(tag, 'ascii'), lb = Buffer.alloc(4), cb = Buffer.alloc(4);
    lb.writeUInt32BE(body.length, 0);
    cb.writeUInt32BE(crc32(Buffer.concat([tb, body])), 0);
    return Buffer.concat([lb, tb, body, cb]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

// Dark navy blueprint background + lighter navy blueprint grid lines (preserves neutral dark outlines, iron poles & bright cyan/royal blues!)
function isNavyBlueprintBg(r, g, b) {
  return r < 76 && g < 106 && b < 142 && b - r >= 16 && b - g >= 6;
}

function extractBlueprintSprite(img, x0, y0, x1, y1, maxW, maxH, opts = {}) {
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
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

  // Flood-fill outer navy blueprint background
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = (px, py) => {
    const idx = py * w + px;
    if (visited[idx]) return;
    const di = idx * 4;
    if (!isNavyBlueprintBg(cell[di], cell[di + 1], cell[di + 2])) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = queue[head++];
    cell[idx * 4 + 3] = 0;
    const cx = idx % w, cy = (idx - cx) / w;
    if (cx > 0) push(cx - 1, cy);
    if (cx < w - 1) push(cx + 1, cy);
    if (cy > 0) push(cx, cy - 1);
    if (cy < h - 1) push(cx, cy + 1);
  }

  // Clear interior navy inside well arch if requested
  if (opts.clearInteriorNavy) {
    for (let y = Math.floor(h * 0.25); y <= Math.floor(h * 0.58); y++) {
      for (let x = Math.floor(w * 0.30); x <= Math.floor(w * 0.70); x++) {
        const di = (y * w + x) * 4;
        if (isNavyBlueprintBg(cell[di], cell[di + 1], cell[di + 2])) cell[di + 3] = 0;
      }
    }
  }

  // Keep largest connected component (and nearby smoke puffs for buildings, dropping Gemini star!)
  const compVis = new Uint8Array(w * h);
  const compQ = new Int32Array(w * h);
  const comps = [];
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
    let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
    const list = new Int32Array(ct);
    for (let k = 0; k < ct; k++) {
      const idx = compQ[k];
      list[k] = idx;
      const cx = idx % w, cy = (idx - cx) / w;
      if (cx < bx0) bx0 = cx; if (cx > bx1) bx1 = cx;
      if (cy < by0) by0 = cy; if (cy > by1) by1 = cy;
    }
    comps.push({ size: ct, bx0, by0, bx1, by1, list });
  }
  comps.sort((a, b) => b.size - a.size);
  if (!comps.length) throw new Error('Empty sprite extracted');

  const main = comps[0];
  for (let i = 1; i < comps.length; i++) {
    const c = comps[i];
    // Keep nearby building smoke/doors (only above/sides of roof, not stray label text) or tall prop poles
    const nearX = c.bx1 >= main.bx0 - 12 && c.bx0 <= main.bx1 + 12;
    const nearY = c.by1 >= main.by0 - 24 && c.by0 <= main.by1 + 95;
    if (!(opts.keepNearParts && nearX && nearY && c.size >= 85)) {
      for (let k = 0; k < c.list.length; k++) {
        cell[c.list[k] * 4 + 3] = 0;
      }
    }
  }

  // Clean 1px navy fringe on boundary
  const copy = new Uint8Array(cell);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      if (copy[i + 3] === 0) continue;
      let edge = false;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (copy[(ny * w + nx) * 4 + 3] === 0) { edge = true; break; }
      }
      if (edge && isNavyBlueprintBg(copy[i], copy[i + 1], copy[i + 2])) {
        cell[i + 3] = 0;
      }
    }
  }

  let tx0 = w, ty0 = h, tx1 = 0, ty1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (cell[(y * w + x) * 4 + 3] > 0) {
        if (x < tx0) tx0 = x; if (x > tx1) tx1 = x;
        if (y < ty0) ty0 = y; if (y > ty1) ty1 = y;
      }
    }
  }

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

function sampleTileFromMaster(img, x0, y0, x1, y1, opts = {}) {
  const tile = new Uint8Array(32 * 32 * 4);
  const rw = x1 - x0 + 1;
  const rh = y1 - y0 + 1;
  const { tint = null, rotate90 = false, shiftX = 0 } = opts;

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const ux = rotate90 ? y : (x + shiftX) & 31;
      const uy = rotate90 ? 31 - x : y;
      const sx = x0 + Math.floor(((ux + 0.5) * rw) / 32);
      const sy = y0 + Math.floor(((uy + 0.5) * rh) / 32);
      const si = (sy * img.width + sx) * 4;
      let r = img.data[si], g = img.data[si + 1], b = img.data[si + 2];
      if (tint) {
        r = Math.max(0, Math.min(255, Math.round(r * tint[0] + (tint[3] || 0))));
        g = Math.max(0, Math.min(255, Math.round(g * tint[1] + (tint[4] || 0))));
        b = Math.max(0, Math.min(255, Math.round(b * tint[2] + (tint[5] || 0))));
      }
      const di = (y * 32 + x) * 4;
      tile[di] = r; tile[di + 1] = g; tile[di + 2] = b; tile[di + 3] = 255;
    }
  }
  return tile;
}

function stampPropOnTile(baseTile, propName, darken = 1.0) {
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
      }
    }
  }
  return t;
}

const master = readPngRgba(SRC_PATH);
console.log(`Loaded master sheet: ${master.width}x${master.height}`);

// 1. Extract all 8 buildings cleanly (excluding top text headers)
const buildings = [
  { name: 'building_forge.png', x0: 72, y0: 338, x1: 448, y1: 635, maxW: 98, maxH: 96, keepNearParts: true },
  { name: 'building_shop.png', x0: 468, y0: 338, x1: 862, y1: 635, maxW: 98, maxH: 96, keepNearParts: true },
  { name: 'building_inn.png', x0: 882, y0: 338, x1: 1295, y1: 635, maxW: 98, maxH: 96, keepNearParts: true },
  { name: 'building_house.png', x0: 1310, y0: 338, x1: 1660, y1: 635, maxW: 90, maxH: 90, keepNearParts: true },
  { name: 'building_house2.png', x0: 72, y0: 702, x1: 448, y1: 1028, maxW: 98, maxH: 98, keepNearParts: true },
  { name: 'building_castle.png', x0: 468, y0: 702, x1: 868, y1: 1028, maxW: 126, maxH: 112, keepNearParts: false },
  { name: 'portal_locked.png', x0: 882, y0: 702, x1: 1295, y1: 1028, maxW: 66, maxH: 64, keepNearParts: false },
  { name: 'well.png', x0: 1310, y0: 702, x1: 1660, y1: 1028, maxW: 50, maxH: 52, clearInteriorNavy: true },
];

for (const b of buildings) {
  const res = extractBlueprintSprite(master, b.x0, b.y0, b.x1, b.y1, b.maxW, b.maxH, b);
  writePngRgba(path.join(OUT_OBJECTS, b.name), res.width, res.height, res.data);
  console.log(`Extracted ${b.name} (${res.width}x${res.height})`);
}

// 2. Extract all 16 props from 4x4 grid on the right
const propRows = [[305, 600], [652, 872], [924, 1165], [1212, 1458]];
const propCols = [[1738, 1945], [1972, 2170], [2198, 2415], [2422, 2635]];
const propGrid = [
  [
    { name: 'tree_oak.png', maxW: 68, maxH: 78 },
    { name: 'tree_pine.png', maxW: 56, maxH: 78 },
    { name: 'tree_dead.png', maxW: 60, maxH: 74 },
    { name: 'bush.png', maxW: 44, maxH: 42 },
  ],
  [
    { name: 'rock.png', maxW: 48, maxH: 44 },
    { name: 'flowers.png', maxW: 44, maxH: 38 },
    { name: 'fence.png', maxW: 48, maxH: 36 },
    { name: 'signpost.png', maxW: 38, maxH: 46 },
  ],
  [
    { name: 'torch.png', maxW: 26, maxH: 46 },
    { name: 'barrel.png', maxW: 32, maxH: 40 },
    { name: 'crates.png', maxW: 44, maxH: 44 },
    { name: 'lantern.png', maxW: 28, maxH: 50 },
  ],
  [
    { name: 'pillar.png', maxW: 34, maxH: 50 },
    { name: 'crystal_cluster.png', maxW: 44, maxH: 48 },
    { name: 'gravestone.png', maxW: 36, maxH: 46 },
    { name: 'campfire.png', maxW: 44, maxH: 42 },
  ],
];

for (let r = 0; r < 4; r++) {
  for (let c = 0; c < 4; c++) {
    const [y0, y1] = propRows[r];
    const [x0, x1] = propCols[c];
    const def = propGrid[r][c];
    const res = extractBlueprintSprite(master, x0, y0, x1, y1, def.maxW, def.maxH, {
      keepNearParts: def.name === 'lantern.png' || def.name === 'torch.png',
    });
    writePngRgba(path.join(OUT_OBJECTS, def.name), res.width, res.height, res.data);
    console.log(`Extracted ${def.name} (${res.width}x${res.height})`);
  }
}

// 3. Build complete retextured world_tileset.png from the master tileset strip
const tiles = new Map();
const r0y0 = 1140, r0y1 = 1278;
const r1y0 = 1302, r1y1 = 1440;

// Village & Meadow (seamless center dirt sample without side grass borders!)
tiles.set(0, sampleTileFromMaster(master, 88, r0y0, 224, r0y1)); // grass
tiles.set(1, sampleTileFromMaster(master, 248, r0y0, 384, r0y1)); // wildflower grass
tiles.set(2, sampleTileFromMaster(master, 444, r0y0, 526, r0y1)); // pure dirt path (no side grass stripes!)
tiles.set(3, sampleTileFromMaster(master, 594, r0y0, 732, r0y1)); // cobble
tiles.set(4, sampleTileFromMaster(master, 88, r1y0, 224, r1y1)); // plaza stone
const bridgeTile = sampleTileFromMaster(master, 1185, 1368, 1285, 1416); // crisp pure wooden bridge planks
tiles.set(5, bridgeTile);

// Forest
const forestGrass = sampleTileFromMaster(master, 88, r0y0, 224, r0y1, { tint: [0.76, 0.84, 0.72] });
tiles.set(16, forestGrass);
tiles.set(17, sampleTileFromMaster(master, 418, r1y0, 556, r1y1)); // forest leafy floor
tiles.set(18, sampleTileFromMaster(master, 444, r0y0, 526, r0y1, { tint: [0.82, 0.80, 0.78] })); // pure forest path (no green stripes!)
tiles.set(19, stampPropOnTile(forestGrass, 'tree_oak.png', 0.94));
tiles.set(20, stampPropOnTile(forestGrass, 'bush.png', 0.96));
tiles.set(21, sampleTileFromMaster(master, 1508, r1y0, 1650, r1y1)); // glowing runic shrine floor

// River
tiles.set(32, sampleTileFromMaster(master, 248, r1y0, 384, r1y1)); // water 1
tiles.set(33, sampleTileFromMaster(master, 248, r1y0, 384, r1y1, { tint: [1.05, 1.07, 1.12] })); // water 2 shimmer
tiles.set(34, sampleTileFromMaster(master, 1036, r0y0, 1126, 1228)); // pure river sand
tiles.set(35, bridgeTile); // bridge wood
tiles.set(37, sampleTileFromMaster(master, 594, r1y0, 732, r1y1)); // stone bank

// Mountains
tiles.set(48, sampleTileFromMaster(master, 82, r0y0, 228, r0y1, { tint: [0.85, 0.94, 0.98, 22, 28, 34] })); // snow grass
tiles.set(49, sampleTileFromMaster(master, 82, r1y0, 228, r1y1, { tint: [0.92, 0.96, 1.04] })); // mtn stone path
const cliff = sampleTileFromMaster(master, 588, r1y0, 736, r1y1, { tint: [0.76, 0.80, 0.90] });
for (let y = 0; y < 6; y++) {
  for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    cliff[i] = 224; cliff[i + 1] = 236; cliff[i + 2] = 248;
  }
}
tiles.set(50, cliff); // cliff wall
tiles.set(51, sampleTileFromMaster(master, 762, r0y0, 898, r0y1)); // snowdrift
tiles.set(52, sampleTileFromMaster(master, 762, r0y0, 898, r0y1, { tint: [0.74, 0.92, 1.08] })); // ice

// Cave
tiles.set(64, sampleTileFromMaster(master, 1160, r0y0, 1320, r0y1, { tint: [0.86, 0.86, 0.94] })); // cave floor
tiles.set(65, sampleTileFromMaster(master, 588, r1y0, 736, r1y1, { tint: [0.64, 0.62, 0.78] })); // cave pebble path
tiles.set(66, sampleTileFromMaster(master, 588, r1y0, 736, r1y1, { tint: [0.40, 0.38, 0.52] })); // cave wall
tiles.set(67, sampleTileFromMaster(master, 1320, r0y0, 1465, r0y1)); // cave crystal floor

// Castle
tiles.set(80, sampleTileFromMaster(master, 1510, 1142, 1656, 1280)); // checkered marble
tiles.set(81, sampleTileFromMaster(master, 1344, r1y0, 1470, r1y1)); // royal carpet vertical
tiles.set(82, sampleTileFromMaster(master, 1344, r1y0, 1470, r1y1, { rotate90: true })); // royal carpet horizontal
tiles.set(83, sampleTileFromMaster(master, 926, 1304, 1124, 1442, { tint: [0.92, 0.96, 1.04] })); // castle stone brick wall

// Dungeon
tiles.set(96, sampleTileFromMaster(master, 762, 1368, 898, r1y1)); // dungeon stone floor
tiles.set(97, sampleTileFromMaster(master, 588, r1y0, 736, r1y1, { tint: [0.50, 0.50, 0.62] })); // dungeon cracked
tiles.set(98, sampleTileFromMaster(master, 956, 1300, 1094, 1368)); // dungeon iron grate bars
tiles.set(99, sampleTileFromMaster(master, 762, r1y0, 898, 1380, { tint: [0.70, 0.72, 0.84] })); // dungeon wall
tiles.set(100, sampleTileFromMaster(master, 1502, r1y0, 1656, r1y1, { tint: [0.92, 0.84, 1.08] })); // dungeon rune floor

// Assemble extruded 16x8 tileset (544x272, margin=1, spacing=2)
const outW = 16 * 34;
const outH = 8 * 34;
const out = new Uint8Array(outW * outH * 4);
for (const [idx, tile] of tiles.entries()) {
  const col = idx % 16, row = Math.floor(idx / 16);
  const dx0 = col * 34 + 1, dy0 = row * 34 + 1;
  const putPx = (tx, ty, sx, sy) => {
    const si = (sy * 32 + sx) * 4, di = (ty * outW + tx) * 4;
    out[di] = tile[si]; out[di + 1] = tile[si + 1]; out[di + 2] = tile[si + 2]; out[di + 3] = 255;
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
}
writePngRgba(OUT_TILESET, outW, outH, out);
console.log('Rebuilt extruded world_tileset.png (544x272) from Improve_pixel_game_assets_fd498b72.png!');
