import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SHEET_PATH = path.resolve('LostKingdom_Updated/assets/Top-down_RPG_tileset_sheet_8c982bc9.png');
const OUT_TILESET = path.resolve('public/assets/tilesets/world_tileset.png');

function readPngRgba(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8, idatChunks = [], width = 0, height = 0;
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
  const stride = width * 4, out = new Uint8Array(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const ft = raw[y * (stride + 1)], rI = y * (stride + 1) + 1, rO = y * stride;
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

function sampleTile(img, x0, y0, x1, y1, opts = {}) {
  const tile = new Uint8Array(32 * 32 * 4);
  const rw = x1 - x0 + 1;
  const rh = y1 - y0 + 1;
  const { tint = null, rotate90 = false } = opts;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const ux = rotate90 ? y : x;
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

function hash2(x, y, seed = 17) {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) & 0x7fffffff;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) & 0xff) / 255.0;
}

function makeSeamlessDirtTile(seed, base, dark, light) {
  const tile = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const n = hash2(x, y, seed);
      let c = base;
      if (n < 0.18) c = dark;
      else if (n > 0.85) c = light;
      const i = (y * 32 + x) * 4;
      tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
    }
  }
  for (let k = 0; k < 6; k++) {
    const px = Math.floor(hash2(k, 3, seed) * 26) + 3;
    const py = Math.floor(hash2(k, 7, seed) * 26) + 3;
    const i = (py * 32 + px) * 4;
    tile[i] = light[0]; tile[i + 1] = light[1]; tile[i + 2] = light[2];
    const i2 = (py * 32 + ((px + 1) & 31)) * 4;
    tile[i2] = dark[0]; tile[i2 + 1] = dark[1]; tile[i2 + 2] = dark[2];
  }
  return tile;
}

function makePlazaFlagstoneTile() {
  const tile = new Uint8Array(32 * 32 * 4);
  const put = (x, y, c) => {
    const i = ((y & 31) * 32 + (x & 31)) * 4;
    tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
  };
  const mortar = [92, 92, 90];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) put(x, y, mortar);
  // Crisp 2x2 walkable stone slabs matching the light grey cobblestone road
  const slabs = [
    { x: 1, y: 1, w: 14, h: 14, c: [164, 162, 154] },
    { x: 17, y: 1, w: 14, h: 14, c: [152, 150, 144] },
    { x: 1, y: 17, w: 14, h: 14, c: [154, 152, 146] },
    { x: 17, y: 17, w: 14, h: 14, c: [166, 164, 156] },
  ];
  for (const s of slabs) {
    const hi = [s.c[0] + 18, s.c[1] + 18, s.c[2] + 16];
    const sh = [s.c[0] - 18, s.c[1] - 18, s.c[2] - 16];
    for (let dy = 0; dy < s.h; dy++) {
      for (let dx = 0; dx < s.w; dx++) {
        let col = s.c;
        if (dy === 0 || dx === 0) col = hi;
        else if (dy === s.h - 1 || dx === s.w - 1) col = sh;
        else if (hash2(s.x + dx, s.y + dy, 88) > 0.88) col = sh;
        put(s.x + dx, s.y + dy, col);
      }
    }
  }
  return tile;
}

const sheet = readPngRgba(SHEET_PATH);
const oldTs = readPngRgba(OUT_TILESET); // existing 544x272 extruded tileset
// Expand to 16x15 extruded tileset (544x510, margin=1, spacing=2) preserving tiles 0..127
const ts = { width: 16 * 34, height: 15 * 34, data: new Uint8Array(16 * 34 * 15 * 34 * 4) };
ts.data.set(oldTs.data);

const getTileFromTs = (idx) => {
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

const writeExtrudedTile = (idx, tile) => {
  const col = idx % 16, row = Math.floor(idx / 16);
  const dx0 = col * 34 + 1, dy0 = row * 34 + 1;
  const putPx = (tx, ty, sx, sy) => {
    const si = (sy * 32 + sx) * 4, di = (ty * ts.width + tx) * 4;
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

// Exact safe inner bounds of the 3x2 sheet (2720x1530)
const grass = sampleTile(sheet, 16, 12, 888, 748);
const rawFlower = sampleTile(sheet, 924, 12, 1796, 748);
// Composite ONLY bright flower petals onto the exact base grass tile so there are zero square seams!
const flowerGrass = new Uint8Array(grass);
for (let i = 0; i < 32 * 32 * 4; i += 4) {
  const r = rawFlower[i], g = rawFlower[i + 1], b = rawFlower[i + 2];
  // Yellow or white flower blossoms have high red/blue relative to pure green grass
  if (r > g - 8 || (r > 180 && b > 140)) {
    flowerGrass[i] = r;
    flowerGrass[i + 1] = g;
    flowerGrass[i + 2] = b;
  }
}
const woodPlanks = sampleTile(sheet, 1830, 12, 2704, 748);
const stone = sampleTile(sheet, 16, 780, 888, 1516);
const oldGrassWall = sampleTile(sheet, 924, 780, 1796, 1516);
// Avoid bottom-right Gemini sparkle in carpet cell by sampling clean left/top region
const carpetH = sampleTile(sheet, 1830, 780, 2450, 1516);
const carpetV = sampleTile(sheet, 1830, 780, 2450, 1516, { rotate90: true });

const dirtBase = makeSeamlessDirtTile(12, [164, 130, 88], [134, 102, 66], [184, 150, 104]);
const riverWater = getTileFromTs(32);

function makeSeamlessDirtBank(isNorthBank) {
  const out = new Uint8Array(32 * 32 * 4);
  for (let x = 0; x < 32; x++) {
    const wave =
      Math.sin((x * Math.PI * 2) / 32) * 1.15 +
      Math.sin(((x + 4) * Math.PI * 4) / 32) * 0.65;
    const lipY = Math.round((isNorthBank ? 15 : 4) + wave);
    const grassY = Math.round((isNorthBank ? 3 : 27) + wave * 0.85);

    for (let y = 0; y < 32; y++) {
      const i = (y * 32 + x) * 4;
      let r, g, b;
      if (isNorthBank) {
        if (y <= grassY) {
          r = grass[i]; g = grass[i + 1]; b = grass[i + 2];
        } else if (y === grassY + 1) {
          r = Math.max(0, dirtBase[i] - 24);
          g = Math.max(0, dirtBase[i + 1] - 22);
          b = Math.max(0, dirtBase[i + 2] - 18);
        } else if (y < lipY) {
          // Elevated sunlit dirt top surface
          const bevel = y >= lipY - 2 ? 14 : 5;
          r = Math.min(255, dirtBase[i] + bevel);
          g = Math.min(255, dirtBase[i + 1] + bevel);
          b = Math.min(255, dirtBase[i + 2] + Math.round(bevel * 0.6));
        } else if (y <= 26) {
          // Shaded vertical elevated earth cliff face
          const depth = (y - lipY) / Math.max(1, 26 - lipY);
          const strata = Math.sin((x * Math.PI * 2) / 16 + y * 0.7) * 5;
          const shade = 0.68 - depth * 0.18 + strata * 0.008;
          r = Math.max(0, Math.min(255, Math.round(dirtBase[i] * shade + 8)));
          g = Math.max(0, Math.min(255, Math.round(dirtBase[i + 1] * shade)));
          b = Math.max(0, Math.min(255, Math.round(dirtBase[i + 2] * shade - 4)));
        } else if (y === 27) {
          // Dark bank waterline shadow
          r = 56; g = 42; b = 32;
        } else if (y === 28) {
          // Soft shoreline ripple highlight into water
          r = Math.min(255, riverWater[i] + 38);
          g = Math.min(255, riverWater[i + 1] + 42);
          b = Math.min(255, riverWater[i + 2] + 34);
        } else {
          r = riverWater[i]; g = riverWater[i + 1]; b = riverWater[i + 2];
        }
      } else {
        if (y <= lipY - 2) {
          r = riverWater[i]; g = riverWater[i + 1]; b = riverWater[i + 2];
        } else if (y === lipY - 1) {
          // Gentle water ripple lap along south dirt bank
          r = Math.min(255, riverWater[i] + 34);
          g = Math.min(255, riverWater[i + 1] + 38);
          b = Math.min(255, riverWater[i + 2] + 30);
        } else if (y === lipY) {
          r = 72; g = 54; b = 38;
        } else if (y < grassY) {
          const rise = Math.min(1, (y - lipY) / 8);
          const mul = 0.82 + rise * 0.22;
          r = Math.min(255, Math.round(dirtBase[i] * mul));
          g = Math.min(255, Math.round(dirtBase[i + 1] * mul));
          b = Math.min(255, Math.round(dirtBase[i + 2] * mul));
        } else if (y === grassY) {
          r = Math.max(0, dirtBase[i] - 20);
          g = Math.max(0, dirtBase[i + 1] - 18);
          b = Math.max(0, dirtBase[i + 2] - 14);
        } else {
          r = grass[i]; g = grass[i + 1]; b = grass[i + 2];
        }
      }
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255;
    }
  }
  return out;
}

// Update requested textures & related biome tiles cleanly:
// 1. Grass, Seamless Flower Green Grass, Seamless Dirt, Elevated Dirt Riverbanks & Plaza Flagstone
writeExtrudedTile(0, grass);
writeExtrudedTile(1, flowerGrass);
writeExtrudedTile(2, dirtBase); // pure seamless dirt path
writeExtrudedTile(34, makeSeamlessDirtBank(true)); // elevated seamless north dirt riverbank
writeExtrudedTile(36, makeSeamlessDirtBank(false)); // smooth seamless south dirt riverbank
writeExtrudedTile(4, makePlazaFlagstoneTile()); // clean walkable village plaza flagstones
writeExtrudedTile(16, sampleTile(sheet, 16, 12, 888, 748, { tint: [0.76, 0.85, 0.72] })); // deeper forest grass
writeExtrudedTile(18, makeSeamlessDirtTile(24, [132, 100, 68], [104, 76, 50], [152, 118, 82])); // pure seamless forest dirt path
writeExtrudedTile(48, sampleTile(sheet, 16, 12, 888, 748, { tint: [0.85, 0.94, 0.98, 20, 26, 32] })); // mountain snow-grass

// 2. Stone (keep tile 4 as walkable smooth plaza flagstones from master sheet, apply craggy stone to natural rock/cliffs/banks!)
writeExtrudedTile(37, stone); // river stone bank
writeExtrudedTile(49, sampleTile(sheet, 16, 780, 888, 1516, { tint: [0.96, 0.98, 1.05] })); // mountain stone path
const mtnCliff = sampleTile(sheet, 16, 780, 888, 1516, { tint: [0.70, 0.74, 0.84] });
for (let y = 0; y < 6; y++) {
  for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    mtnCliff[i] = 224; mtnCliff[i + 1] = 236; mtnCliff[i + 2] = 248;
  }
}
writeExtrudedTile(50, mtnCliff); // mountain cliff wall
writeExtrudedTile(65, sampleTile(sheet, 16, 780, 888, 1516, { tint: [0.62, 0.60, 0.76] })); // cave pebble path
writeExtrudedTile(66, sampleTile(sheet, 16, 780, 888, 1516, { tint: [0.40, 0.38, 0.52] })); // cave wall

// 3. Old Grass Wall (mossy dark stone wall)
writeExtrudedTile(19, oldGrassWall); // outer border wall (Village / Forest / River)
writeExtrudedTile(20, sampleTile(sheet, 924, 780, 1796, 1516, { tint: [0.88, 1.04, 0.86] })); // mossy shrub wall
writeExtrudedTile(83, sampleTile(sheet, 924, 780, 1796, 1516, { tint: [0.92, 0.96, 1.06] })); // castle stone wall
// 3b. Dungeon tileset inspired by LostKingdom_Updated/assets/dungen.jpg (clean, zero watermarks)
function makeDungeonSlab(variant = 'floor') {
  const out = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4;
      const n = (hash2(x, y, variant === 'pit' ? 311 : 211) - 0.5) * 10;
      let r, g, b;

      if (variant === 'wall') {
        if (y <= 3) {
          // Light grey stone top crest bevel (matching dungen.jpg cap)
          const seam = (x % 8 === 0 && y > 0);
          const lit = y === 0 ? 154 : y === 1 ? 142 : 124;
          const v = seam ? 52 : lit + n * 0.5;
          r = v - 6; g = v; b = v + 8;
        } else if (y === 4) {
          r = 40; g = 43; b = 48;
        } else if (y <= 24) {
          // Stacked warm-grey masonry courses
          const rowH = 6;
          const by = y - 5;
          const course = Math.floor(by / rowH);
          const ry = by % rowH;
          const offset = (course % 2) * 8;
          const rx = (x + offset) % 16;
          if (ry === rowH - 1 || rx === 0) {
            r = 42; g = 44; b = 48;
          } else {
            const base = 92 + (hash2(Math.floor((x + offset) / 16), course, 71) - 0.5) * 14 + n * 0.45;
            const hi = ry === 0 || rx === 1 ? 10 : 0;
            r = base + hi; g = base + hi + 2; b = base + hi + 5;
          }
        } else if (y === 25) {
          r = 38; g = 40; b = 44;
        } else if (y <= 30) {
          // Greek-key meander ornamental trim along wall base
          const mx = x % 8;
          const my = y - 26; // 0..4
          const isDarkKey =
            my === 0 ||
            (my === 1 && mx >= 1 && mx <= 6) ||
            (my === 2 && (mx === 1 || mx === 4 || mx === 6)) ||
            (my === 3 && (mx === 1 || (mx >= 3 && mx <= 4))) ||
            (my === 4 && mx >= 1 && mx <= 7);
          const v = isDarkKey ? 42 : 84 + n * 0.35;
          r = v; g = v + 1; b = v + 3;
        } else {
          r = 32; g = 34; b = 38;
        }
      } else if (variant === 'pit') {
        // Recessed earthy crypt pit inside beveled slate border
        const border = x <= 1 || x >= 30 || y <= 1 || y >= 30;
        const rim = x === 2 || x === 29 || y === 2 || y === 29;
        if (border) {
          r = 56; g = 60; b = 66;
        } else if (rim) {
          r = 44; g = 40; b = 36;
        } else {
          const crater = Math.hypot(x - 16, y - 16) < 9 ? -10 : 0;
          r = 88 + n + crater; g = 77 + n * 0.9 + crater; b = 66 + n * 0.8 + crater;
        }
      } else {
        // Checkered slate stone slab (used by floor, grate, sanctum)
        const sx = x % 16;
        const sy = y % 16;
        const isMortar = sx === 0 || sy === 0 || sx === 15 || sy === 15;
        const isHi = sx === 1 || sy === 1;
        if (isMortar) {
          r = 34; g = 37; b = 42;
        } else {
          const base = variant === 'sanctum' ? 62 : 70;
          const hi = isHi ? 14 : 0;
          r = base + hi + n * 0.45; g = base + 3 + hi + n * 0.45; b = base + 8 + hi + n * 0.45;
          // Subtle diagonal stone crack in tile corners
          if ((x === y - 1 && x >= 18 && x <= 23) || (x + y === 28 && x >= 4 && x <= 7)) {
            r = 40; g = 43; b = 48;
          }
        }
        if (variant === 'grate' && x >= 5 && x <= 26 && y >= 5 && y <= 26) {
          const frame = x === 5 || x === 26 || y === 5 || y === 26;
          const gx = (x - 6) % 4;
          const gy = (y - 6) % 4;
          if (frame) {
            r = 44; g = 48; b = 54;
          } else if (gx === 0 || gy === 0) {
            // Metallic iron grate bars over dark abyss
            r = 86; g = 92; b = 102;
          } else if (gx === 1 || gy === 1) {
            r = 50; g = 54; b = 60;
          } else {
            r = 20; g = 22; b = 26;
          }
        } else if (variant === 'sanctum') {
          const outerRing = x >= 6 && x <= 25 && y >= 6 && y <= 25 && (x <= 7 || x >= 24 || y <= 7 || y >= 24);
          const innerPlate = x >= 11 && x <= 20 && y >= 11 && y <= 20 && (x === 11 || x === 20 || y === 11 || y === 20);
          if (outerRing) {
            r = 88; g = 106; b = 128;
          } else if (innerPlate) {
            r = 102; g = 166; b = 212;
          }
        }
      }

      out[i] = Math.max(0, Math.min(255, Math.round(r)));
      out[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      out[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
      out[i + 3] = 255;
    }
  }
  return out;
}

writeExtrudedTile(96, makeDungeonSlab('floor'));
writeExtrudedTile(97, makeDungeonSlab('pit'));
writeExtrudedTile(98, makeDungeonSlab('grate'));
writeExtrudedTile(99, makeDungeonSlab('wall'));
writeExtrudedTile(100, makeDungeonSlab('sanctum'));

// 4. Wood planks & Carpet from the same sheet for full consistency
writeExtrudedTile(5, woodPlanks);
writeExtrudedTile(35, woodPlanks);
writeExtrudedTile(81, carpetV);
writeExtrudedTile(82, carpetH);

// 5. Universal rounded transition generator (12 tiles per block: 0..3 N/S/W/E, 4..7 outer NW/NE/SW/SE, 8..11 inner NW/NE/SW/SE)
function makeMaskedTransition(innerTile, outerTile, isInsideFn, shadowStrength = 22) {
  const out = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4;
      const dist = isInsideFn(x, y);
      const src = dist > 0 ? innerTile : outerTile;
      let r = src[i], g = src[i + 1], b = src[i + 2];
      if (dist > 0 && dist <= 1.35 && shadowStrength > 0) {
        r = Math.max(0, r - shadowStrength);
        g = Math.max(0, g - shadowStrength);
        b = Math.max(0, b - Math.round(shadowStrength * 0.9));
      }
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255;
    }
  }
  return out;
}

const wobble = (v, seed) => (hash2(v, 3, seed) - 0.5) * 2.4;

function writeTransitionBlock(startIdx, innerTile, outerTile, seed, shadowStrength = 20) {
  // Edges N, S, W, E
  writeExtrudedTile(startIdx + 0, makeMaskedTransition(innerTile, outerTile, (x, y) => y - (7 + wobble(x >> 1, seed + 1)), shadowStrength));
  writeExtrudedTile(startIdx + 1, makeMaskedTransition(innerTile, outerTile, (x, y) => (24 + wobble(x >> 1, seed + 2)) - y, shadowStrength));
  writeExtrudedTile(startIdx + 2, makeMaskedTransition(innerTile, outerTile, (x, y) => x - (7 + wobble(y >> 1, seed + 3)), shadowStrength));
  writeExtrudedTile(startIdx + 3, makeMaskedTransition(innerTile, outerTile, (x, y) => (24 + wobble(y >> 1, seed + 4)) - x, shadowStrength));
  // Outer rounded corners NW, NE, SW, SE
  writeExtrudedTile(startIdx + 4, makeMaskedTransition(innerTile, outerTile, (x, y) => 24.5 - Math.hypot(31 - x, 31 - y) + wobble(x + y, seed + 5) * 0.4, shadowStrength));
  writeExtrudedTile(startIdx + 5, makeMaskedTransition(innerTile, outerTile, (x, y) => 24.5 - Math.hypot(x, 31 - y) + wobble(x + y, seed + 6) * 0.4, shadowStrength));
  writeExtrudedTile(startIdx + 6, makeMaskedTransition(innerTile, outerTile, (x, y) => 24.5 - Math.hypot(31 - x, y) + wobble(x + y, seed + 7) * 0.4, shadowStrength));
  writeExtrudedTile(startIdx + 7, makeMaskedTransition(innerTile, outerTile, (x, y) => 24.5 - Math.hypot(x, y) + wobble(x + y, seed + 8) * 0.4, shadowStrength));
  // Inner concave curves NW, NE, SW, SE
  writeExtrudedTile(startIdx + 8, makeMaskedTransition(innerTile, outerTile, (x, y) => Math.hypot(x, y) - (7.5 + wobble(x + y, seed + 9) * 0.4), shadowStrength));
  writeExtrudedTile(startIdx + 9, makeMaskedTransition(innerTile, outerTile, (x, y) => Math.hypot(31 - x, y) - (7.5 + wobble(x + y, seed + 10) * 0.4), shadowStrength));
  writeExtrudedTile(startIdx + 10, makeMaskedTransition(innerTile, outerTile, (x, y) => Math.hypot(x, 31 - y) - (7.5 + wobble(x + y, seed + 11) * 0.4), shadowStrength));
  writeExtrudedTile(startIdx + 11, makeMaskedTransition(innerTile, outerTile, (x, y) => Math.hypot(31 - x, 31 - y) - (7.5 + wobble(x + y, seed + 12) * 0.4), shadowStrength));
}

const tCobble = getTileFromTs(3);
const tDirt = getTileFromTs(2);
const tForestGrass = getTileFromTs(16);
const tForestMoss = getTileFromTs(17);
const tForestPath = getTileFromTs(18);
const tStoneBank = getTileFromTs(37);
const tMtnGrass = getTileFromTs(48);
const tMtnStone = getTileFromTs(49);
const tMtnSnow = getTileFromTs(51);
const tMtnIce = getTileFromTs(52);
const tCaveFloor = getTileFromTs(64);
const tCavePebble = getTileFromTs(65);
const tCaveCrystal = getTileFromTs(67);

writeTransitionBlock(112, tCobble, grass, 10, 22);
writeTransitionBlock(128, tDirt, grass, 30, 14);
writeTransitionBlock(140, tForestPath, tForestGrass, 50, 14);
writeTransitionBlock(152, tForestMoss, tForestGrass, 70, 10);
writeTransitionBlock(164, tMtnStone, tMtnGrass, 90, 22);
writeTransitionBlock(176, tMtnSnow, tMtnGrass, 110, 8);
writeTransitionBlock(188, tMtnIce, tMtnGrass, 130, 10);
writeTransitionBlock(200, tStoneBank, grass, 150, 20);
writeTransitionBlock(212, tCavePebble, tCaveFloor, 170, 16);
writeTransitionBlock(224, tCaveCrystal, tCaveFloor, 190, 10);

writePngRgba(OUT_TILESET, ts.width, ts.height, ts.data);
console.log('Rebuilt 544x510 world_tileset.png with rounded transition blocks across all biomes!');

// Fill any enclosed interior transparent holes (e.g. eaten slate roof/anvil in building_forge & flower center in flowers.png)
function fillEnclosedHoles(filePath, minYFrac = 0.25) {
  const img = readPngRgba(filePath);
  const { width: w, height: h, data } = img;
  const ext = new Uint8Array(w * h);
  const q = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = (px, py) => {
    const idx = py * w + px;
    if (ext[idx] || data[idx * 4 + 3] > 0) return;
    ext[idx] = 1;
    q[tail++] = idx;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = q[head++];
    const cx = idx % w, cy = (idx - cx) / w;
    if (cx > 0) push(cx - 1, cy);
    if (cx < w - 1) push(cx + 1, cy);
    if (cy > 0) push(cx, cy - 1);
    if (cy < h - 1) push(cx, cy + 1);
  }
  const minY = Math.floor(h * minYFrac);
  let filled = 0;
  for (let pass = 0; pass < 12; pass++) {
    const copy = new Uint8Array(data);
    for (let y = minY; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (ext[idx] || copy[idx * 4 + 3] > 0) continue;
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          const ni = (ny * w + nx) * 4;
          if (copy[ni + 3] > 0) {
            sr += copy[ni]; sg += copy[ni + 1]; sb += copy[ni + 2]; cnt++;
          }
        }
        if (cnt > 0) {
          const di = idx * 4;
          data[di] = Math.round(sr / cnt);
          data[di + 1] = Math.round(sg / cnt);
          data[di + 2] = Math.round(sb / cnt);
          data[di + 3] = 255;
          filled++;
        }
      }
    }
  }
  if (filled > 0) {
    writePngRgba(filePath, w, h, data);
    console.log(`Repaired ${filled} interior hole pixels in ${path.basename(filePath)}`);
  }
}

fillEnclosedHoles(path.resolve('public/assets/sprites/objects/building_forge.png'), 0.25);
fillEnclosedHoles(path.resolve('public/assets/sprites/objects/flowers.png'), 0.2);

// Trim dark smudge halo around lantern.png lamp head while keeping iron frame & warm glow
{
  const lp = path.resolve('public/assets/sprites/objects/lantern.png');
  const limg = readPngRgba(lp);
  const { width: w, height: h, data } = limg;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] === 0) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      // Outside the warm lamp core (x ~ 10..17), clear semi-dark olive haze pixels
      if (y < Math.floor(h * 0.56) && (x < 9 || x > 18) && r < 95 && g < 95 && b < 85) {
        data[i + 3] = 0;
      }
    }
  }
  writePngRgba(lp, w, h, data);
  console.log('Cleaned lantern.png halo.');
}
