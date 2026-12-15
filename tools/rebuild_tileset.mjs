import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';

const SRC_DIR = path.resolve('LostKingdom_Updated/assets');
const OUT_TILESET = path.resolve('public/assets/tilesets/world_tileset.png');
const OUT_OBJECTS = path.resolve('public/assets/sprites/objects');

// 1. Decode stone.jpg and concep for environment.jpg via headless Chrome canvas
async function decodeJpgs(names) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    if (urlPath === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(`<!doctype html><html><body><script>
        window.decodeToPng = (srcUrl) => new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.width; c.height = img.height;
            c.getContext('2d').drawImage(img, 0, 0);
            resolve({ w: img.width, h: img.height, dataUrl: c.toDataURL('image/png') });
          };
          img.onerror = reject;
          img.src = srcUrl;
        });
      </script></body></html>`);
      return;
    }
    const fp = path.join(SRC_DIR, urlPath.replace(/^\//, ''));
    if (fs.existsSync(fp)) {
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      fs.createReadStream(fp).pipe(res);
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise((r) => server.listen(5201, '127.0.0.1', r));
  const chrome = spawn(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--remote-debugging-port=9231',
      '--user-data-dir=C:\\Temp\\cqa_stone',
      'http://127.0.0.1:5201/',
    ],
    { stdio: 'ignore' }
  );

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const decoded = {};
  try {
    let page = null;
    for (let i = 0; i < 20; i++) {
      await sleep(250);
      try {
        const pages = await (await fetch('http://127.0.0.1:9231/json')).json();
        page = pages.find((p) => p.type === 'page' && p.url.includes('5201'));
        if (page) break;
      } catch {}
    }
    if (!page) throw new Error('Chrome failed to start');

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    let id = 1;
    const call = (method, params = {}) =>
      new Promise((res) => {
        const cid = id++;
        const h = (ev) => {
          const m = JSON.parse(ev.data);
          if (m.id === cid) { ws.removeEventListener('message', h); res(m); }
        };
        ws.addEventListener('message', h);
        ws.send(JSON.stringify({ id: cid, method, params }));
      });
    await new Promise((r) => ws.addEventListener('open', r));
    await call('Runtime.enable');

    for (const name of names) {
      const r = await call('Runtime.evaluate', {
        expression: `window.decodeToPng('/${encodeURIComponent(name)}')`,
        awaitPromise: true,
        returnByValue: true,
      });
      const val = r.result.result.value;
      const b64 = val.dataUrl.replace(/^data:image\/png;base64,/, '');
      decoded[name] = parsePngBuffer(Buffer.from(b64, 'base64'));
      console.log(`Decoded ${name}: ${decoded[name].width}x${decoded[name].height}`);
    }
    ws.close();
  } finally {
    chrome.kill();
    server.close();
  }
  return decoded;
}

function parsePngBuffer(buf) {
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
  const stride = width * 4;
  const out = new Uint8Array(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const ft = raw[y * (stride + 1)];
    const rIn = y * (stride + 1) + 1, rOut = y * stride;
    for (let x = 0; x < stride; x++) {
      let v = raw[rIn + x];
      const a = x >= 4 ? out[rOut + x - 4] : 0;
      const b = y > 0 ? out[rOut - stride + x] : 0;
      const c = y > 0 && x >= 4 ? out[rOut - stride + x - 4] : 0;
      if (ft === 1) v = (v + a) & 0xff;
      else if (ft === 2) v = (v + b) & 0xff;
      else if (ft === 3) v = (v + ((a + b) >> 1)) & 0xff;
      else if (ft === 4) v = (v + paeth(a, b, c)) & 0xff;
      out[rOut + x] = v;
    }
  }
  return { width, height, data: out };
}

function readPngRgba(fp) {
  return parsePngBuffer(fs.readFileSync(fp));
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

function hash2(x, y, seed = 17) {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) & 0x7fffffff;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) & 0xff) / 255.0;
}

function sampleRegionTo32(img, rx, ry, rw, rh, opts = {}) {
  const tile = new Uint8Array(32 * 32 * 4);
  const { tint = null, quantize = false, makeTileable = true } = opts;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      // Sample with subtle mirror-wrap on outer 3px if makeTileable to eliminate harsh seams across repeated tiles
      const sx = rx + Math.floor((x * rw) / 32);
      const sy = ry + Math.floor((y * rh) / 32);
      const si = (sy * img.width + sx) * 4;
      let r = img.data[si], g = img.data[si + 1], b = img.data[si + 2];

      if (makeTileable) {
        const mx = rx + Math.floor(((31 - x) * rw) / 32);
        const my = ry + Math.floor(((31 - y) * rh) / 32);
        let w = 0;
        if (x < 2 || x > 29 || y < 2 || y > 29) w = 0.35;
        if (w > 0) {
          const si2 = (my * img.width + mx) * 4;
          r = Math.round(r * (1 - w) + img.data[si2] * w);
          g = Math.round(g * (1 - w) + img.data[si2 + 1] * w);
          b = Math.round(b * (1 - w) + img.data[si2 + 2] * w);
        }
      }

      if (tint) {
        r = Math.max(0, Math.min(255, Math.round(r * tint[0] + (tint[3] || 0))));
        g = Math.max(0, Math.min(255, Math.round(g * tint[1] + (tint[4] || 0))));
        b = Math.max(0, Math.min(255, Math.round(b * tint[2] + (tint[5] || 0))));
      }
      if (quantize) {
        r = Math.round(r / 12) * 12;
        g = Math.round(g / 12) * 12;
        b = Math.round(b / 12) * 12;
      }
      const di = (y * 32 + x) * 4;
      tile[di] = r; tile[di + 1] = g; tile[di + 2] = b; tile[di + 3] = 255;
    }
  }
  return tile;
}

function makePixelGrassTile(seed, base, mid, hi, shadow, withFlowers = false) {
  const tile = new Uint8Array(32 * 32 * 4);
  const put = (x, y, c) => {
    const i = ((y & 31) * 32 + (x & 31)) * 4;
    tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
  };
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const n = hash2(x, y, seed);
      let c = base;
      if (n < 0.22) c = mid;
      else if (n > 0.86) c = hi;
      else if (n > 0.72 && n < 0.78) c = shadow;
      put(x, y, c);
    }
  }
  // Crisp pixel grass blade tufts matching concep for environment.jpg
  for (let k = 0; k < 7; k++) {
    const gx = Math.floor(hash2(k, 1, seed) * 28) + 2;
    const gy = Math.floor(hash2(k, 2, seed) * 26) + 4;
    put(gx, gy, shadow);
    put(gx - 1, gy - 1, hi);
    put(gx + 1, gy - 1, hi);
    put(gx, gy - 2, mid);
  }
  if (withFlowers) {
    const blossoms = [
      [7, 8, [248, 214, 72]],
      [21, 12, [232, 84, 78]],
      [13, 24, [252, 232, 130]],
      [25, 25, [245, 248, 255]],
    ];
    for (const [fx, fy, fc] of blossoms) {
      put(fx, fy + 1, shadow);
      put(fx - 1, fy, fc);
      put(fx + 1, fy, fc);
      put(fx, fy - 1, fc);
      put(fx, fy, [255, 248, 210]);
    }
  }
  return tile;
}

function makeCobbleTile(seed, stoneCols, mortarCol) {
  const tile = new Uint8Array(32 * 32 * 4);
  const put = (x, y, c) => {
    const i = ((y & 31) * 32 + (x & 31)) * 4;
    tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
  };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) put(x, y, mortarCol);

  // Staggered rounded pixel cobblestones (crisp medieval look from concep for environment.jpg)
  const rows = [
    { y: 1, h: 6, widths: [9, 7, 9, 7], off: 0 },
    { y: 9, h: 6, widths: [7, 10, 7, 8], off: 4 },
    { y: 17, h: 6, widths: [9, 8, 8, 7], off: 1 },
    { y: 25, h: 6, widths: [8, 9, 7, 8], off: 5 },
  ];
  rows.forEach((row, rIdx) => {
    let cx = row.off;
    row.widths.forEach((w, cIdx) => {
      const base = stoneCols[(rIdx + cIdx) % stoneCols.length];
      const hi = [Math.min(255, base[0] + 20), Math.min(255, base[1] + 20), Math.min(255, base[2] + 18)];
      const sh = [Math.max(0, base[0] - 18), Math.max(0, base[1] - 18), Math.max(0, base[2] - 16)];
      for (let dy = 0; dy < row.h; dy++) {
        for (let dx = 0; dx < w - 1; dx++) {
          // Rounded corners on each stone
          if ((dy === 0 || dy === row.h - 1) && (dx === 0 || dx === w - 2)) continue;
          let col = base;
          if (dy === 0) col = hi;
          else if (dy === row.h - 1) col = sh;
          else if (hash2(cx + dx, row.y + dy, seed) > 0.85) col = hi;
          put(cx + dx, row.y + dy, col);
        }
      }
      cx += w;
    });
  });
  return tile;
}

function makeDirtTile(seed, base, dark, light) {
  const tile = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const n = hash2(x, y, seed);
      let c = base;
      if (n < 0.16) c = dark;
      else if (n > 0.86) c = light;
      const i = (y * 32 + x) * 4;
      tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
    }
  }
  // Tiny pebbles
  for (let k = 0; k < 5; k++) {
    const px = Math.floor(hash2(k, 5, seed) * 28) + 2;
    const py = Math.floor(hash2(k, 9, seed) * 28) + 2;
    const i = (py * 32 + px) * 4;
    tile[i] = light[0]; tile[i + 1] = light[1]; tile[i + 2] = light[2];
    const i2 = (py * 32 + px + 1) * 4;
    tile[i2] = dark[0]; tile[i2 + 1] = dark[1]; tile[i2 + 2] = dark[2];
  }
  return tile;
}

function makeWaterTile(shiftX, base, deep, foam) {
  const tile = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const sx = (x + shiftX) & 31;
      const wave = Math.sin((sx * 0.39) + Math.cos(y * 0.45)) * 0.5 + 0.5;
      let c = wave < 0.32 ? deep : base;
      if (y % 8 === 2 && (sx % 16 >= 3 && sx % 16 <= 8)) c = foam;
      if (y % 8 === 6 && ((sx + 8) % 16 >= 4 && (sx + 8) % 16 <= 7)) c = foam;
      const i = (y * 32 + x) * 4;
      tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
    }
  }
  return tile;
}

function makeWoodPlankTile(base, dark, hi) {
  const tile = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      let c = base;
      if (x % 8 === 0) c = dark;
      else if (x % 8 === 1) c = hi;
      else if ((y === 15 && x < 16) || (y === 31 && x >= 16)) c = dark;
      else if (hash2(x, y, 42) > 0.85) c = dark;
      const i = (y * 32 + x) * 4;
      tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
    }
  }
  return tile;
}

function makeCarpetTile(vertical = false) {
  const tile = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const u = vertical ? x : y;
      let c = [148, 34, 44];
      if (u <= 1 || u >= 30) c = [88, 22, 30];
      else if (u === 2 || u === 29) c = [228, 180, 66];
      else if (u === 3 || u === 28) c = [176, 128, 34];
      else if (hash2(x, y, 91) > 0.85) c = [166, 44, 54];
      const i = (y * 32 + x) * 4;
      tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
    }
  }
  return tile;
}

function makeMarbleTile() {
  const tile = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const light = ((x >> 4) + (y >> 4)) % 2 === 0;
      let c = light ? [196, 198, 204] : [132, 138, 150];
      if (x % 16 === 0 || y % 16 === 0) c = [92, 96, 108];
      else if (hash2(x, y, 55) > 0.88) c = light ? [214, 214, 220] : [148, 154, 166];
      const i = (y * 32 + x) * 4;
      tile[i] = c[0]; tile[i + 1] = c[1]; tile[i + 2] = c[2]; tile[i + 3] = 255;
    }
  }
  return tile;
}

function addRuneOverlay(baseTile, glowCol) {
  const t = new Uint8Array(baseTile);
  const put = (x, y, c) => {
    const i = (y * 32 + x) * 4;
    t[i] = c[0]; t[i + 1] = c[1]; t[i + 2] = c[2];
  };
  for (let k = 7; k <= 24; k++) {
    put(k, 7, glowCol); put(k, 24, glowCol);
    put(7, k, glowCol); put(24, k, glowCol);
  }
  for (let k = 12; k <= 19; k++) {
    put(k, 12, glowCol); put(k, 19, glowCol);
    put(12, k, glowCol); put(19, k, glowCol);
  }
  put(15, 15, [245, 252, 255]); put(16, 16, [245, 252, 255]);
  return t;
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

const imgs = await decodeJpgs(['stone.jpg', 'concep for environment.jpg']);
const stone = imgs['stone.jpg']; // 1024x1024

// Build full retextured tile set!
const tiles = new Map();

// Grass & Dirt & Cobble (matching concep for environment.jpg + stone.jpg!)
const grassBase = makePixelGrassTile(1, [94, 146, 58], [116, 170, 70], [138, 192, 86], [70, 114, 42], false);
const grassFlower = makePixelGrassTile(2, [94, 146, 58], [116, 170, 70], [138, 192, 86], [70, 114, 42], true);
const dirtPath = makeDirtTile(3, [142, 108, 72], [114, 84, 54], [168, 130, 88]);
const cobble = makeCobbleTile(4, [[132, 134, 138], [116, 118, 124], [146, 146, 148]], [72, 74, 80]);

// Warm stone plaza & flagstone slabs sampled cleanly from stone.jpg!
const plazaStone = sampleRegionTo32(stone, 80, 60, 220, 220, { tint: [1.06, 1.04, 1.02], quantize: true });
const woodPlank = makeWoodPlankTile([134, 88, 48], [84, 52, 26], [158, 108, 62]);

tiles.set(0, grassBase);
tiles.set(1, grassFlower);
tiles.set(2, dirtPath);
tiles.set(3, cobble);
tiles.set(4, plazaStone);
tiles.set(5, woodPlank);

// Forest
const forestGrass = makePixelGrassTile(11, [66, 114, 48], [82, 134, 58], [104, 158, 72], [46, 84, 34], false);
const forestMossStone = sampleRegionTo32(stone, 70, 420, 240, 240, { tint: [0.85, 0.96, 0.78], quantize: true });
const forestPath = makeDirtTile(13, [118, 88, 58], [92, 66, 42], [142, 108, 72]);
tiles.set(16, forestGrass);
tiles.set(17, forestMossStone);
tiles.set(18, forestPath);
tiles.set(19, stampPropOnTile(forestGrass, 'tree_oak.png', 0.94));
tiles.set(20, stampPropOnTile(forestGrass, 'bush.png', 0.96));
tiles.set(21, addRuneOverlay(forestMossStone, [102, 232, 178]));

// River
tiles.set(32, makeWaterTile(0, [44, 118, 188], [32, 92, 156], [136, 206, 248]));
tiles.set(33, makeWaterTile(12, [44, 118, 188], [32, 92, 156], [152, 218, 255]));
tiles.set(34, makeDirtTile(22, [196, 172, 118], [168, 144, 96], [218, 194, 138]));
tiles.set(35, woodPlank);
tiles.set(37, sampleRegionTo32(stone, 80, 840, 220, 140, { tint: [0.95, 0.98, 1.02], quantize: true }));

// Mountains (cool stone slabs & snowdrifts)
tiles.set(48, makePixelGrassTile(31, [112, 134, 114], [138, 160, 142], [198, 218, 232], [82, 100, 86], false));
tiles.set(49, sampleRegionTo32(stone, 80, 60, 220, 220, { tint: [0.95, 0.98, 1.08], quantize: true }));
const cliff = sampleRegionTo32(stone, 610, 60, 140, 140, { tint: [0.74, 0.78, 0.88], quantize: true });
for (let y = 0; y < 6; y++) {
  for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    cliff[i] = 224; cliff[i + 1] = 236; cliff[i + 2] = 248;
  }
}
tiles.set(50, cliff);
tiles.set(51, makeDirtTile(33, [224, 234, 246], [194, 210, 228], [244, 250, 255]));
tiles.set(52, makeDirtTile(34, [154, 214, 244], [122, 188, 226], [204, 242, 255]));

// Cave (dark amethyst-slate stone from stone.jpg)
const caveStone = sampleRegionTo32(stone, 80, 840, 220, 140, { tint: [0.54, 0.50, 0.66], quantize: true });
tiles.set(64, caveStone);
tiles.set(65, sampleRegionTo32(stone, 80, 60, 200, 200, { tint: [0.64, 0.60, 0.76], quantize: true }));
tiles.set(66, sampleRegionTo32(stone, 610, 60, 140, 140, { tint: [0.38, 0.34, 0.48], quantize: true }));
const caveCrystal = new Uint8Array(caveStone);
for (const [cx, cy, c] of [[9, 10, [164, 112, 255]], [22, 20, [112, 224, 255]], [16, 8, [210, 160, 255]]]) {
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const i = ((cy + dy) * 32 + cx + dx) * 4;
      caveCrystal[i] = c[0]; caveCrystal[i + 1] = c[1]; caveCrystal[i + 2] = c[2];
    }
  }
}
tiles.set(67, caveCrystal);

// Castle (marble, royal carpet, dark stone castle bricks from stone.jpg)
tiles.set(80, makeMarbleTile());
tiles.set(81, makeCarpetTile(true));
tiles.set(82, makeCarpetTile(false));
tiles.set(83, sampleRegionTo32(stone, 80, 60, 200, 200, { tint: [0.76, 0.80, 0.90], quantize: true }));

// Dungeon (dark mossy stonework from stone.jpg + grates + glowing runic sanctum)
const dunFloor = sampleRegionTo32(stone, 80, 60, 200, 200, { tint: [0.52, 0.54, 0.64], quantize: true });
tiles.set(96, dunFloor);
tiles.set(97, sampleRegionTo32(stone, 80, 840, 220, 140, { tint: [0.46, 0.46, 0.58], quantize: true }));
const grate = new Uint8Array(dunFloor);
for (let y = 0; y < 32; y++) {
  for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    if (x % 6 === 0 || y % 8 === 0) {
      grate[i] = 94; grate[i + 1] = 100; grate[i + 2] = 116;
    } else {
      grate[i] = Math.round(grate[i] * 0.4);
      grate[i + 1] = Math.round(grate[i + 1] * 0.4);
      grate[i + 2] = Math.round(grate[i + 2] * 0.4);
    }
  }
}
tiles.set(98, grate);
tiles.set(99, sampleRegionTo32(stone, 610, 60, 140, 140, { tint: [0.34, 0.34, 0.44], quantize: true }));
tiles.set(100, addRuneOverlay(dunFloor, [186, 128, 255]));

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
console.log('Rebuilt entire retextured world_tileset.png (544x272) cleanly!');
