import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC_DIR = path.resolve('LostKingdom_Updated/assets');
const OUT_SPRITES = path.resolve('public/assets/sprites/players');
const OUT_NPC_SPRITES = path.resolve('public/assets/sprites/npcs');
const OUT_PORTRAITS = path.resolve('public/assets/portraits');

function readPngRgba(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8;
  const idatChunks = [];
  let width = 0;
  let height = 0;
  let colorType = 6;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const tag = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (tag === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (tag === 'IDAT') {
      idatChunks.push(data);
    } else if (tag === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * bpp;
  const dec = new Uint8Array(height * stride);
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
      const a = x >= bpp ? dec[rowOut + x - bpp] : 0;
      const b = y > 0 ? dec[rowOut - stride + x] : 0;
      const c = y > 0 && x >= bpp ? dec[rowOut - stride + x - bpp] : 0;
      if (ft === 1) val = (val + a) & 0xff;
      else if (ft === 2) val = (val + b) & 0xff;
      else if (ft === 3) val = (val + ((a + b) >> 1)) & 0xff;
      else if (ft === 4) val = (val + paeth(a, b, c)) & 0xff;
      dec[rowOut + x] = val;
    }
  }
  if (colorType === 6) return { width, height, data: dec };
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    out[i * 4] = dec[i * 3];
    out[i * 4 + 1] = dec[i * 3 + 1];
    out[i * 4 + 2] = dec[i * 3 + 2];
    out[i * 4 + 3] = 255;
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

function isMagentaBgPixel(r, g, b) {
  const minRB = Math.min(r, b);
  return r >= 150 && b >= 145 && g <= 125 && minRB - g >= 45 && Math.abs(r - b) <= 85;
}

function stripMagentaAndSegment(img, {
  padRowTo3 = false,
  xMinRatio = 0.16,
  xMaxRatio = 0.84,
  floodFillBg = false,
} = {}) {
  const { width, height, data } = img;
  const xMin = Math.round(width * xMinRatio);
  const xMax = Math.round(width * xMaxRatio);
  const wmX = Math.round(width * 0.85);
  const wmY = Math.round(height * 0.72);

  // 1. Chroma key magenta background & clean margins / bottom-right sparkle zone
  if (floodFillBg) {
    const bgMask = new Uint8Array(width * height);
    const q = new Int32Array(width * height);
    let qh = 0;
    let qt = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const inMargin = x < xMin || x > xMax || (x >= wmX && y >= wmY);
        const onBorder = y === 0 || y === height - 1;
        if (inMargin || (onBorder && isMagentaBgPixel(data[idx * 4], data[idx * 4 + 1], data[idx * 4 + 2]))) {
          bgMask[idx] = 1;
          q[qt++] = idx;
        }
      }
    }
    while (qh < qt) {
      const idx = q[qh++];
      const x = idx % width;
      const y = (idx / width) | 0;
      const pushIfBg = (nIdx) => {
        if (bgMask[nIdx]) return;
        const i = nIdx * 4;
        if (isMagentaBgPixel(data[i], data[i + 1], data[i + 2])) {
          bgMask[nIdx] = 1;
          q[qt++] = nIdx;
        }
      };
      if (x > 0) pushIfBg(idx - 1);
      if (x < width - 1) pushIfBg(idx + 1);
      if (y > 0) pushIfBg(idx - width);
      if (y < height - 1) pushIfBg(idx + width);
    }

    // Also clear large enclosed pure-magenta background cutouts (e.g. between spear/shield and body)
    // without punching holes in small interior magenta eyes, gems, or glowing runes.
    const pocketVisited = new Uint8Array(width * height);
    for (let idx = 0; idx < width * height; idx++) {
      if (bgMask[idx] || pocketVisited[idx]) continue;
      const i = idx * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (!(r >= 240 && b >= 240 && g <= 25 && Math.abs(r - b) <= 20)) continue;

      const comp = [];
      let ch = 0;
      pocketVisited[idx] = 1;
      comp.push(idx);
      while (ch < comp.length) {
        const cur = comp[ch++];
        const cx = cur % width;
        const cy = (cur / width) | 0;
        const tryAdd = (nIdx) => {
          if (bgMask[nIdx] || pocketVisited[nIdx]) return;
          const ni = nIdx * 4;
          if (isMagentaBgPixel(data[ni], data[ni + 1], data[ni + 2])) {
            pocketVisited[nIdx] = 1;
            comp.push(nIdx);
          }
        };
        if (cx > 0) tryAdd(cur - 1);
        if (cx < width - 1) tryAdd(cur + 1);
        if (cy > 0) tryAdd(cur - width);
        if (cy < height - 1) tryAdd(cur + width);
      }
      if (comp.length >= 16) {
        for (const pIdx of comp) bgMask[pIdx] = 1;
      }
    }

    for (let idx = 0; idx < width * height; idx++) {
      if (bgMask[idx]) data[idx * 4 + 3] = 0;
    }
  } else {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (x > xMax || x < xMin) {
          data[i + 3] = 0;
          continue;
        }
        if (isMagentaBgPixel(data[i], data[i + 1], data[i + 2])) {
          data[i + 3] = 0;
        }
      }
    }
  }

  // 2. Despill any remaining 1px anti-aliased edge pixels next to transparent pixels
  const copy = new Uint8Array(data);
  for (let y = 1; y < height - 1; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const i = (y * width + x) * 4;
      if (copy[i + 3] === 0) continue;
      let hasTransNeighbor = false;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (copy[(ny * width + nx) * 4 + 3] === 0) {
          hasTransNeighbor = true;
          break;
        }
      }
      if (hasTransNeighbor) {
        const r = copy[i];
        const g = copy[i + 1];
        const b = copy[i + 2];
        if (r > g + 22 && b > g + 22) {
          // Neutralize magenta halo into dark outline
          const lum = Math.min(r, g, b);
          data[i] = Math.min(40, lum);
          data[i + 1] = Math.min(34, lum);
          data[i + 2] = Math.min(48, lum);
        }
      }
    }
  }

  // 3. Find 4 horizontal row bands
  const rowHasPx = new Uint8Array(height);
  for (let y = 0; y < height; y++) {
    let count = 0;
    for (let x = xMin; x <= xMax; x++) {
      if (data[(y * width + x) * 4 + 3] > 0) count++;
    }
    if (count > 8) rowHasPx[y] = 1;
  }
  const rowBands = [];
  let inBand = false;
  let start = 0;
  for (let y = 0; y < height; y++) {
    if (rowHasPx[y] && !inBand) {
      inBand = true;
      start = y;
    } else if (!rowHasPx[y] && inBand) {
      inBand = false;
      if (y - start > 60) rowBands.push([start, y - 1]);
    }
  }
  if (inBand && height - start > 60) rowBands.push([start, height - 1]);
  if (rowBands.length !== 4) {
    throw new Error(`Expected 4 row bands, found ${rowBands.length}: ${JSON.stringify(rowBands)}`);
  }

  // 4. Inside each row band, find 3 column bands
  const sprites = [];
  for (const [y0, y1] of rowBands) {
    const colHasPx = new Uint8Array(width);
    for (let x = xMin; x <= xMax; x++) {
      let count = 0;
      for (let y = y0; y <= y1; y++) {
        if (data[(y * width + x) * 4 + 3] > 0) count++;
      }
      if (count > 6) colHasPx[x] = 1;
    }
    const colBands = [];
    let cIn = false;
    let cStart = 0;
    for (let x = xMin; x <= xMax; x++) {
      if (colHasPx[x] && !cIn) {
        cIn = true;
        cStart = x;
      } else if (!colHasPx[x] && cIn) {
        cIn = false;
        if (x - cStart > 40) colBands.push([cStart, x - 1]);
      }
    }
    if (cIn && xMax - cStart > 40) colBands.push([cStart, xMax]);
    if (padRowTo3 && colBands.length === 2) {
      colBands.push([...colBands[1]]);
    }
    if (colBands.length !== 3) {
      throw new Error(`Expected 3 col bands in row ${y0}-${y1}, found ${colBands.length}`);
    }

    const rowSprites = colBands.map(([x0, x1]) => {
      // Tighten vertical bounds for this exact sprite
      let ty0 = y1, ty1 = y0;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (data[(y * width + x) * 4 + 3] > 0) {
            if (y < ty0) ty0 = y;
            if (y > ty1) ty1 = y;
          }
        }
      }
      const h = ty1 - ty0 + 1;
      // Find the head/hood horizontal center (ignoring staff/sword/bow on the sides!)
      const headY0 = ty0 + Math.floor(h * 0.12);
      const headY1 = ty0 + Math.floor(h * 0.34);
      const midY = Math.floor((headY0 + headY1) / 2);
      // Sample multiple scanlines in the head band and find largest contiguous opaque run (the head!)
      let bestRuns = [];
      for (let sy = headY0; sy <= headY1; sy += 4) {
        let inRun = false;
        let rStart = x0;
        let maxRun = null;
        for (let x = x0; x <= x1 + 1; x++) {
          const opaque = x <= x1 && data[(sy * width + x) * 4 + 3] > 0;
          if (opaque && !inRun) {
            inRun = true;
            rStart = x;
          } else if (!opaque && inRun) {
            inRun = false;
            const len = x - rStart;
            if (!maxRun || len > maxRun.len) {
              maxRun = { cx: (rStart + x - 1) / 2, len };
            }
          }
        }
        if (maxRun) bestRuns.push(maxRun.cx);
      }
      bestRuns.sort((a, b) => a - b);
      const headCx = bestRuns.length ? bestRuns[Math.floor(bestRuns.length / 2)] : (x0 + x1) / 2;

      // Find feet bottom Y inside central torso/legs column (ignoring low weapon/staff tips)
      const footX0 = Math.max(x0, Math.floor(headCx - (x1 - x0) * 0.28));
      const footX1 = Math.min(x1, Math.ceil(headCx + (x1 - x0) * 0.28));
      let footY1 = ty0;
      for (let y = ty1; y >= ty0; y--) {
        let found = false;
        for (let x = footX0; x <= footX1; x++) {
          if (data[(y * width + x) * 4 + 3] > 0) {
            found = true;
            break;
          }
        }
        if (found) {
          footY1 = y;
          break;
        }
      }

      return { x0, y0: ty0, x1, y1: ty1, w: x1 - x0 + 1, h, headCx, footY1 };
    });
    sprites.push(rowSprites);
  }
  return sprites;
}

function resampleSpriteTo48(img, box, targetScale, dxOffset = 0, dyOffset = 0, opts = {}) {
  const fSize = opts.frameSize ?? 48;
  const frame = new Uint8Array(fSize * fSize * 4);
  const dstW = Math.round(box.w * targetScale);
  const dstH = Math.round(box.h * targetScale);
  // Anchor horizontally by headCx -> fSize/2, vertically by footY1 -> footAnchorY so torso & head stay rock-steady!
  const headLocalX = Math.round((box.headCx - box.x0) * targetScale);
  const footLocalY = Math.round((box.footY1 - box.y0) * targetScale);
  const footAnchorY = opts.footAnchorY ?? 45;
  let ox = Math.round(fSize / 2) - headLocalX + dxOffset;
  if (dstW <= fSize - 4) {
    ox = Math.max(2, Math.min(fSize - dstW - 2, ox));
  }
  const oy = footAnchorY - footLocalY + dyOffset;

  for (let dy = 0; dy < dstH; dy++) {
    const sy = Math.min(box.y1, box.y0 + Math.floor((dy + 0.5) / targetScale));
    for (let dx = 0; dx < dstW; dx++) {
      const sx = Math.min(box.x1, box.x0 + Math.floor((dx + 0.5) / targetScale));
      const si = (sy * img.width + sx) * 4;
      const a = img.data[si + 3];
      if (a < 128) continue;

      let tx = ox + dx;
      let ty = oy + dy;
      if (opts.rotate90) {
        // Rotate fallen pose onto ground
        const rx = dy;
        const ry = dstW - 1 - dx;
        tx = Math.round((fSize - dstH) / 2) + rx;
        ty = fSize - 2 - dstW + Math.floor(ry * 0.75) + Math.round(fSize / 12);
      } else if (opts.flattenGround) {
        // Collapse quadruped pose flat onto ground
        const flatBottom = footAnchorY + dyOffset;
        ty = flatBottom - Math.round((footLocalY - dy) * 0.48);
      }

      if (tx < 0 || tx >= fSize || ty < 0 || ty >= fSize) continue;
      let r = img.data[si];
      let g = img.data[si + 1];
      let b = img.data[si + 2];
      let alpha = 255;

      if (opts.hurtTint) {
        r = Math.min(255, r + 95);
        g = Math.max(0, g - 35);
        b = Math.max(0, b - 35);
      }
      if (opts.alphaMul !== undefined) {
        alpha = Math.round(alpha * opts.alphaMul);
      }

      const di = (ty * fSize + tx) * 4;
      frame[di] = r;
      frame[di + 1] = g;
      frame[di + 2] = b;
      frame[di + 3] = alpha;
    }
  }
  return frame;
}

function drawPixel(frame, x, y, col) {
  if (x < 0 || x >= 48 || y < 0 || y >= 48) return;
  const i = (y * 48 + x) * 4;
  frame[i] = col[0];
  frame[i + 1] = col[1];
  frame[i + 2] = col[2];
  frame[i + 3] = col[3] ?? 255;
}

function addAttackFx(frame, cls, phase) {
  if (cls === 'warrior') {
    const core = phase === 1 ? [190, 240, 255, 255] : [255, 255, 255, 255];
    const mid = phase === 1 ? [95, 185, 255, 255] : [135, 215, 255, 255];
    const edge = [45, 115, 220, 255];
    const startY = phase === 1 ? 13 : 16;
    for (let t = -8; t <= 9; t++) {
      const ax = 41 + Math.round(Math.cos(t * 0.17) * 5) - (phase === 2 ? 1 : 0);
      const ay = startY + t + 8;
      drawPixel(frame, ax, ay, core);
      drawPixel(frame, ax - 1, ay, mid);
      drawPixel(frame, ax - 2, ay, edge);
      if (phase === 2 && Math.abs(t) < 6) {
        drawPixel(frame, ax + 1, ay, mid);
      }
    }
    if (phase === 2) {
      drawPixel(frame, 44, 15, core);
      drawPixel(frame, 45, 27, core);
    }
  } else if (cls === 'mage') {
    const cx = phase === 1 ? 41 : 43;
    const cy = 22;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dy * dy <= (phase === 2 ? 9 : 6)) {
          const inner = dx * dx + dy * dy <= 2;
          drawPixel(frame, cx + dx, cy + dy, inner ? [255, 248, 180, 255] : [255, 132, 42, 255]);
        }
      }
    }
  } else {
    // Archer arrow streak
    const x0 = phase === 1 ? 34 : 38;
    for (let x = x0; x <= Math.min(47, x0 + 9); x++) {
      drawPixel(frame, x, 24, [244, 224, 130, 255]);
    }
    drawPixel(frame, Math.min(47, x0 + 9), 23, [255, 255, 255, 255]);
    drawPixel(frame, Math.min(47, x0 + 9), 25, [255, 255, 255, 255]);
  }
}

function blitFrame(sheet, sheetW, frame, fx, fy, fSize = 48) {
  for (let y = 0; y < fSize; y++) {
    for (let x = 0; x < fSize; x++) {
      const si = (y * fSize + x) * 4;
      if (frame[si + 3] === 0) continue;
      const di = ((fy + y) * sheetW + (fx + x)) * 4;
      sheet[di] = frame[si];
      sheet[di + 1] = frame[si + 1];
      sheet[di + 2] = frame[si + 2];
      sheet[di + 3] = frame[si + 3];
    }
  }
}

function buildPortraitFromSprite(img, box, cls) {
  const out = new Uint8Array(64 * 64 * 4);
  // Vignette dark navy background
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const dist = Math.hypot(x - 32, y - 32);
      const shade = Math.max(0, Math.round(18 - dist * 0.45));
      const i = (y * 64 + x) * 4;
      out[i] = 20 + shade;
      out[i + 1] = 28 + shade;
      out[i + 2] = 48 + shade * 2;
      out[i + 3] = 255;
    }
  }

  // Crop upper body of the front-facing sprite so face & shoulders fill the 64x64 frame crisply
  const topSkip = cls === 'warrior' ? Math.round(box.h * 0.09) : 0;
  const cropH = Math.round(box.h * (cls === 'warrior' ? 0.64 : 0.72));
  const scale = 56 / cropH;
  const dstW = Math.round(box.w * scale);
  const ox = Math.round((64 - dstW) / 2);
  const oy = 6;

  for (let dy = 0; dy < 56; dy++) {
    const sy = Math.min(box.y1, box.y0 + topSkip + Math.floor((dy + 0.5) / scale));
    for (let dx = 0; dx < dstW; dx++) {
      const sx = Math.min(box.x1, box.x0 + Math.floor((dx + 0.5) / scale));
      const si = (sy * img.width + sx) * 4;
      if (img.data[si + 3] < 128) continue;
      const tx = ox + dx;
      const ty = oy + dy;
      if (tx < 2 || tx >= 62 || ty < 2 || ty >= 62) continue;
      const di = (ty * 64 + tx) * 4;
      out[di] = img.data[si];
      out[di + 1] = img.data[si + 1];
      out[di + 2] = img.data[si + 2];
      out[di + 3] = 255;
    }
  }

  // Gold RPG portrait border
  const gold = [232, 186, 68, 255];
  const goldHi = [255, 232, 140, 255];
  for (let i = 0; i < 64; i++) {
    for (let t = 0; t < 2; t++) {
      for (const [px, py] of [[i, t], [i, 63 - t], [t, i], [63 - t, i]]) {
        const idx = (py * 64 + px) * 4;
        out[idx] = gold[0];
        out[idx + 1] = gold[1];
        out[idx + 2] = gold[2];
        out[idx + 3] = 255;
      }
    }
  }
  for (const [cx, cy] of [[2, 2], [61, 2], [2, 61], [61, 61]]) {
    const idx = (cy * 64 + cx) * 4;
    out[idx] = goldHi[0];
    out[idx + 1] = goldHi[1];
    out[idx + 2] = goldHi[2];
  }

  writePngRgba(path.join(OUT_PORTRAITS, `${cls}.png`), 64, 64, out);
}

const NPC_ARG = process.argv.includes('--npc') ? process.argv[process.argv.indexOf('--npc') + 1] : null;
const BLACKSMITH_ONLY = process.argv.includes('--blacksmith');
const ELDER_ONLY = process.argv.includes('--elder') || NPC_ARG === 'village_elder';
const MERCHANT_ONLY = process.argv.includes('--merchant') || NPC_ARG === 'merchant';
const RANGER_ONLY = process.argv.includes('--ranger') || NPC_ARG === 'lost_ranger';
const HERMIT_ONLY = process.argv.includes('--hermit') || NPC_ARG === 'mountain_hermit';
const BATCH_NEW = process.argv.includes('--new-entities');
const BATCH_WAVE2 = process.argv.includes('--wave2');

const SOURCES = (BLACKSMITH_ONLY || ELDER_ONLY || MERCHANT_ONLY || RANGER_ONLY || HERMIT_ONLY || BATCH_NEW || BATCH_WAVE2 || NPC_ARG)
  ? []
  : [
      { cls: 'warrior', file: 'Warrior_character_sprite_sheet_4dbc4cb2.png' },
      { cls: 'mage', file: 'Mage_hero_pixel_sprite_sheet_e147e727.png' },
      { cls: 'archer', file: 'Pixel_art_archer_sprite_sheet_8cb79573.png' },
    ];

for (const { cls, file } of SOURCES) {
  const img = readPngRgba(path.join(SRC_DIR, file));
  const grid = stripMagentaAndSegment(img); // [down, left, right, up] x [stand, walk1, walk2]
  const maxH = Math.max(...grid.flat().map((b) => b.h));
  // Warrior's tall helmet plume adds ~17% extra height above his head; scale Warrior so his body/helmet matches Mage & Archer!
  const targetPxH = cls === 'warrior' ? 46.5 : 42;
  const footAnchorY = cls === 'warrior' ? 47 : 45;
  const scale = targetPxH / maxH;

  const [down, left, right, up] = grid;
  // Standard 4 cols x 8 rows of 48x48 = 192x384
  const sheetW = 192;
  const sheetH = 384;
  const sheet = new Uint8Array(sheetW * sheetH * 4);

  const mkWalkRow = (rowBoxes, rowIdx, mode = 'normal') => {
    if (mode === 'keepDownHand') {
      const fStand = resampleSpriteTo48(img, rowBoxes[0], scale, 0, 0, { footAnchorY });
      const fStep1 = resampleSpriteTo48(img, rowBoxes[1], scale, 0, 0, { footAnchorY });
      // Build Walk 2 with Walk 1's upper body (so staff/sword/bow stays in same hand)
      // and mirrored lower legs (y >= 39, x: 19..28) so feet alternate naturally without wobble!
      const fStep2 = new Uint8Array(fStep1);
      for (let y = 39; y < 48; y++) {
        for (let x = 19; x <= 28; x++) {
          const mx = 47 - x;
          const si = (y * 48 + mx) * 4;
          const di = (y * 48 + x) * 4;
          fStep2[di] = fStep1[si];
          fStep2[di + 1] = fStep1[si + 1];
          fStep2[di + 2] = fStep1[si + 2];
          fStep2[di + 3] = fStep1[si + 3];
        }
      }
      [fStand, fStep1, fStand, fStep2].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * 48, rowIdx * 48));
      return;
    }
    if (mode === 'side') {
      // Side walk: col 0 = stand idle, col 1 = wide stride (bob -1), col 2 = passing (legs together from stand under walk1 upper body), col 3 = stride B (walk2 bob -1)
      const fStand = resampleSpriteTo48(img, rowBoxes[0], scale, 0, 0, { footAnchorY });
      const fWalk1 = resampleSpriteTo48(img, rowBoxes[1], scale, 0, -1, { footAnchorY });
      const fWalk2 = resampleSpriteTo48(img, rowBoxes[2], scale, 0, -1, { footAnchorY });
      const fPass = resampleSpriteTo48(img, rowBoxes[1], scale, 0, 0, { footAnchorY });
      const bootY = cls === 'warrior' ? 42 : 40;
      const bootX0 = cls === 'warrior' ? 14 : 9;
      const bootX1 = cls === 'warrior' ? 32 : 36;
      for (let y = bootY; y < 48; y++) {
        for (let x = bootX0; x <= bootX1; x++) {
          const si = (y * 48 + x) * 4;
          const di = (y * 48 + x) * 4;
          fPass[di] = fStand[si];
          fPass[di + 1] = fStand[si + 1];
          fPass[di + 2] = fStand[si + 2];
          fPass[di + 3] = fStand[si + 3];
        }
      }
      [fStand, fWalk1, fPass, fWalk2].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * 48, rowIdx * 48));
      return;
    }
    const order = [0, 1, 0, 2];
    order.forEach((col, cIdx) => {
      const f = resampleSpriteTo48(img, rowBoxes[col], scale, 0, 0, { footAnchorY });
      blitFrame(sheet, sheetW, f, cIdx * 48, rowIdx * 48);
    });
  };

  mkWalkRow(down, 0, 'keepDownHand');
  mkWalkRow(up, 1, 'normal');
  mkWalkRow(left, 2, 'side');
  mkWalkRow(right, 3, 'side');

  // Row 4: battle_idle (steady breathing stance facing right)
  [
    resampleSpriteTo48(img, right[0], scale, 0, 0, { footAnchorY }),
    resampleSpriteTo48(img, right[0], scale, 0, -1, { footAnchorY }),
    resampleSpriteTo48(img, right[0], scale, 0, -1, { footAnchorY }),
    resampleSpriteTo48(img, right[0], scale, 0, 0, { footAnchorY }),
  ].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * 48, 4 * 48));

  // Row 5: attack (windup, strike + fx, impact + fx, recover)
  const atk1 = resampleSpriteTo48(img, right[1], scale, 4, -1, { footAnchorY });
  addAttackFx(atk1, cls, 1);
  const atk2 = resampleSpriteTo48(img, right[2], scale, 3, 0, { footAnchorY });
  addAttackFx(atk2, cls, 2);
  [
    resampleSpriteTo48(img, right[0], scale, -2, 1, { footAnchorY }),
    atk1,
    atk2,
    resampleSpriteTo48(img, right[0], scale, 1, 0, { footAnchorY }),
  ].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * 48, 5 * 48));

  // Row 6: hurt (2 frames)
  blitFrame(sheet, sheetW, resampleSpriteTo48(img, right[0], scale, -3, 0, { hurtTint: true, footAnchorY }), 0, 6 * 48);
  blitFrame(sheet, sheetW, resampleSpriteTo48(img, right[0], scale, -1, 1, { hurtTint: true, footAnchorY }), 48, 6 * 48);

  // Row 7: death (stagger, kneel/fade, fallen, fallen)
  [
    resampleSpriteTo48(img, right[0], scale, -3, 0, { hurtTint: true, footAnchorY }),
    resampleSpriteTo48(img, right[0], scale, -1, 4, { alphaMul: 0.85, footAnchorY }),
    resampleSpriteTo48(img, right[0], scale, 0, 0, { rotate90: true, alphaMul: 0.9, footAnchorY }),
    resampleSpriteTo48(img, right[0], scale, 0, 1, { rotate90: true, alphaMul: 0.8, footAnchorY }),
  ].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * 48, 7 * 48));

  writePngRgba(path.join(OUT_SPRITES, `${cls}.png`), sheetW, sheetH, sheet);
  buildPortraitFromSprite(img, down[0], cls);
  console.log(`Processed ${cls}: 192x384 sheet (48x48 frames) + 64x64 portrait.`);
}

function importNpcCharacterSheet(npcKey, file, {
  keepDownHand = true,
  keepUpHand = false,
  sideWalkCols = [0, 1, 0, 2],
  segOpts = {},
} = {}) {
  const img = readPngRgba(path.join(SRC_DIR, file));
  const grid = stripMagentaAndSegment(img, segOpts); // [down, left, right, up] x [stand, walk1, walk2]
  const maxH = Math.max(...grid.flat().map((b) => b.h));
  const targetPxH = 42;
  const footAnchorY = 45;
  const scale = targetPxH / maxH;
  const [down, left, right, up] = grid;

  // 4 cols x 4 rows of 48x48 = 192x192 directional walk sheet (down, up, left, right)
  const sheetW = 192;
  const sheetH = 192;
  const sheet = new Uint8Array(sheetW * sheetH * 4);

  const mkRow = (rowBoxes, rowIdx, { keepHand = false, cols = [0, 1, 0, 2] } = {}) => {
    if (keepHand) {
      const fStand = resampleSpriteTo48(img, rowBoxes[0], scale, 0, 0, { footAnchorY });
      const fStep1 = resampleSpriteTo48(img, rowBoxes[1], scale, 0, 0, { footAnchorY });
      const fStep2 = new Uint8Array(fStep1);
      for (let y = 39; y < 48; y++) {
        for (let x = 19; x <= 28; x++) {
          const mx = 47 - x;
          const si = (y * 48 + mx) * 4;
          const di = (y * 48 + x) * 4;
          fStep2[di] = fStep1[si];
          fStep2[di + 1] = fStep1[si + 1];
          fStep2[di + 2] = fStep1[si + 2];
          fStep2[di + 3] = fStep1[si + 3];
        }
      }
      [fStand, fStep1, fStand, fStep2].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * 48, rowIdx * 48));
      return;
    }
    cols.forEach((col, cIdx) => {
      const f = resampleSpriteTo48(img, rowBoxes[col], scale, 0, 0, { footAnchorY });
      blitFrame(sheet, sheetW, f, cIdx * 48, rowIdx * 48);
    });
  };

  mkRow(down, 0, { keepHand: keepDownHand });
  mkRow(up, 1, { keepHand: keepUpHand });
  mkRow(left, 2, { cols: sideWalkCols });
  mkRow(right, 3, { cols: sideWalkCols });

  writePngRgba(path.join(OUT_NPC_SPRITES, `${npcKey}.png`), sheetW, sheetH, sheet);
  buildPortraitFromSprite(img, down[0], npcKey);
  console.log(`Processed ${npcKey}: 192x192 directional sheet (48x48 frames) + 64x64 portrait.`);
}

const NPC_SOURCES = {
  blacksmith: 'Pixel_art_blacksmith_sprite_sheet_e9b6fbb8.png',
  village_elder: 'Elderly_villager_sprite_sheet_de\u2026_b70dc14e.png',
  merchant: 'Pixel_art_merchant_sprite_sheet_b4c6e0f7.png',
  lost_ranger: 'Pixel_art_character_sprite_sheet_17d7493b (1).png',
  mountain_hermit: 'Hermit_character_sprite_sheet_de\u2026_641c38fb.png',
  fisherman: 'Pixel_art_fisherman_sprite_sheet_ad798ee6_2K.png',
  royal_spirit: 'Pixel_art_character_sprite_sheet_d4c9b57c_2K.png',
  royal_librarian: 'Pixel_art_librarian_character_sp\u2026_b4abb7b2_2K.png',
  village_guard: 'village guard.png',
};

function importEnemySheet(enemyKey, file, {
  frameSize = 96,
  targetPxH = 74,
  footAnchorY = 88,
  mirrorDownLegs = true,
  defeatFlatten = false,
  slashColors = [[255, 232, 165], [235, 165, 68], [175, 105, 35]],
  segOpts = {},
} = {}) {
  const img = readPngRgba(path.join(SRC_DIR, file));
  const grid = stripMagentaAndSegment(img, segOpts); // [down, left, right, up] x [stand, walk1, walk2]
  const maxH = Math.max(...grid.flat().map((b) => b.h));
  const maxW = Math.max(...grid.flat().map((b) => b.w));
  const scale = Math.min(targetPxH / maxH, (frameSize - 8) / maxW);
  const [down, left, right, up] = grid;

  // 4 cols x 8 rows of 96x96 = 384x768 (2x crisp resolution + full 4-direction walk + battle anims)
  const sheetW = frameSize * 4;
  const sheetH = frameSize * 8;
  const sheet = new Uint8Array(sheetW * sheetH * 4);
  const fOpts = { footAnchorY, frameSize };

  // Row 0: walk_down
  const fDown0 = resampleSpriteTo48(img, down[0], scale, 0, 0, fOpts);
  const fDown1 = resampleSpriteTo48(img, down[1], scale, 0, 0, fOpts);
  let fDown2 = resampleSpriteTo48(img, down[2], scale, 0, 0, fOpts);
  if (mirrorDownLegs) {
    fDown2 = new Uint8Array(fDown1);
    const legY0 = Math.round(frameSize * 0.78);
    const legX0 = Math.round(frameSize * 0.36);
    const legX1 = Math.round(frameSize * 0.64);
    for (let y = legY0; y < frameSize; y++) {
      for (let x = legX0; x <= legX1; x++) {
        const mx = frameSize - 1 - x;
        const si = (y * frameSize + mx) * 4;
        const di = (y * frameSize + x) * 4;
        fDown2[di] = fDown1[si];
        fDown2[di + 1] = fDown1[si + 1];
        fDown2[di + 2] = fDown1[si + 2];
        fDown2[di + 3] = fDown1[si + 3];
      }
    }
  }
  [fDown0, fDown1, fDown0, fDown2].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * frameSize, 0, frameSize));

  // Row 1: walk_up
  [0, 1, 0, 2].forEach((col, cIdx) => {
    blitFrame(sheet, sheetW, resampleSpriteTo48(img, up[col], scale, 0, 0, fOpts), cIdx * frameSize, frameSize, frameSize);
  });

  // Row 2: walk_left (col 0 = stand idle, col 1/3 = stride)
  [0, 1, 0, 2].forEach((col, cIdx) => {
    blitFrame(sheet, sheetW, resampleSpriteTo48(img, left[col], scale, 0, 0, fOpts), cIdx * frameSize, 2 * frameSize, frameSize);
  });

  // Row 3: walk_right (col 0 = stand idle, col 1/3 = stride)
  [0, 1, 0, 2].forEach((col, cIdx) => {
    blitFrame(sheet, sheetW, resampleSpriteTo48(img, right[col], scale, 0, 0, fOpts), cIdx * frameSize, 3 * frameSize, frameSize);
  });

  // Row 4: battle_idle (left-facing breathing stance toward Hero)
  [0, 0, 0, 0].forEach((_, cIdx) => {
    const dy = cIdx === 1 || cIdx === 2 ? -2 : 0;
    blitFrame(sheet, sheetW, resampleSpriteTo48(img, left[0], scale, 0, dy, fOpts), cIdx * frameSize, 4 * frameSize, frameSize);
  });

  // Row 5: attack (lunge left toward Hero with club impact slash)
  const atk1 = resampleSpriteTo48(img, left[1], scale, -6, -2, fOpts);
  const atk2 = resampleSpriteTo48(img, left[2], scale, -8, 0, fOpts);
  const draw96 = (frame, x, y, col) => {
    if (x < 0 || x >= frameSize || y < 0 || y >= frameSize) return;
    const i = (y * frameSize + x) * 4;
    frame[i] = col[0]; frame[i + 1] = col[1]; frame[i + 2] = col[2]; frame[i + 3] = 255;
  };
  for (let t = -14; t <= 14; t++) {
    const sx = 12 - Math.round(Math.cos(t * 0.1) * 7);
    const sy = 44 + t;
    draw96(atk2, sx, sy, slashColors[0]);
    draw96(atk2, sx + 1, sy, slashColors[1]);
    draw96(atk2, sx + 2, sy, slashColors[2]);
  }
  [
    resampleSpriteTo48(img, left[0], scale, 4, 1, fOpts),
    atk1,
    atk2,
    resampleSpriteTo48(img, left[0], scale, 0, 0, fOpts),
  ].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * frameSize, 5 * frameSize, frameSize));

  // Row 6: hurt
  [
    resampleSpriteTo48(img, left[0], scale, 5, 0, { ...fOpts, hurtTint: true }),
    resampleSpriteTo48(img, left[0], scale, 2, 2, { ...fOpts, hurtTint: true }),
    resampleSpriteTo48(img, left[0], scale, 3, 0, { ...fOpts, hurtTint: true }),
    resampleSpriteTo48(img, left[0], scale, 0, 0, { ...fOpts, hurtTint: true }),
  ].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * frameSize, 6 * frameSize, frameSize));

  // Row 7: defeat
  const defeatPoseOpts = defeatFlatten
    ? { ...fOpts, flattenGround: true }
    : { ...fOpts, rotate90: true };
  [
    resampleSpriteTo48(img, left[0], scale, 3, 0, { ...fOpts, hurtTint: true }),
    resampleSpriteTo48(img, left[0], scale, 0, 5, { ...fOpts, alphaMul: 0.85 }),
    resampleSpriteTo48(img, left[0], scale, 0, defeatFlatten ? 2 : 0, { ...defeatPoseOpts, alphaMul: 0.85 }),
    resampleSpriteTo48(img, left[0], scale, 0, defeatFlatten ? 3 : 2, { ...defeatPoseOpts, alphaMul: 0.55 }),
  ].forEach((f, cIdx) => blitFrame(sheet, sheetW, f, cIdx * frameSize, 7 * frameSize, frameSize));

  writePngRgba(path.resolve('public/assets/sprites/enemies', `${enemyKey}.png`), sheetW, sheetH, sheet);
  console.log(`Processed hi-res enemy ${enemyKey}: ${sheetW}x${sheetH} sheet (${frameSize}x${frameSize} frames).`);
}

if (BLACKSMITH_ONLY || NPC_ARG === 'blacksmith' || process.argv.includes('--all')) {
  importNpcCharacterSheet('blacksmith', NPC_SOURCES.blacksmith, { keepDownHand: true });
}
if (ELDER_ONLY || process.argv.includes('--all')) {
  importNpcCharacterSheet('village_elder', NPC_SOURCES.village_elder, { keepDownHand: true });
}
if (MERCHANT_ONLY || process.argv.includes('--all')) {
  importNpcCharacterSheet('merchant', NPC_SOURCES.merchant, { keepDownHand: false });
}
if (RANGER_ONLY || process.argv.includes('--all')) {
  importNpcCharacterSheet('lost_ranger', NPC_SOURCES.lost_ranger, { keepDownHand: false, sideWalkCols: [1, 2, 1, 2] });
}
if (HERMIT_ONLY || process.argv.includes('--all')) {
  importNpcCharacterSheet('mountain_hermit', NPC_SOURCES.mountain_hermit, { keepDownHand: true, sideWalkCols: [1, 2, 1, 2] });
}
if (BATCH_NEW || NPC_ARG === 'fisherman' || process.argv.includes('--all')) {
  importNpcCharacterSheet('fisherman', NPC_SOURCES.fisherman, { keepDownHand: true, sideWalkCols: [1, 2, 1, 2] });
}
if (BATCH_NEW || NPC_ARG === 'royal_spirit' || process.argv.includes('--all')) {
  importNpcCharacterSheet('royal_spirit', NPC_SOURCES.royal_spirit, { keepDownHand: true, sideWalkCols: [1, 2, 1, 2] });
}
if (BATCH_NEW || NPC_ARG === 'royal_librarian' || process.argv.includes('--all')) {
  importNpcCharacterSheet('royal_librarian', NPC_SOURCES.royal_librarian, { keepDownHand: true, sideWalkCols: [1, 2, 1, 2] });
}
if (BATCH_WAVE2 || NPC_ARG === 'village_guard' || process.argv.includes('--all')) {
  importNpcCharacterSheet('village_guard', NPC_SOURCES.village_guard, {
    keepDownHand: true,
    keepUpHand: true,
    sideWalkCols: [1, 2, 1, 2],
    segOpts: { padRowTo3: true, floodFillBg: true, xMinRatio: 0.14, xMaxRatio: 0.85 },
  });
}
if (BATCH_NEW || process.argv.includes('--goblin') || process.argv.includes('--all')) {
  importEnemySheet('forest_goblin', 'Pixel_art_goblin_character_sprite_2c2cbbf9_2K.png');
}
if (BATCH_NEW || process.argv.includes('--serpent') || process.argv.includes('--all')) {
  importEnemySheet('river_serpent', 'Create_pixel_art_sprite_sheet_1e80b707_2K.png', {
    slashColors: [[205, 255, 190], [115, 235, 110], [55, 165, 65]],
    mirrorDownLegs: false,
  });
}
if (BATCH_NEW || process.argv.includes('--wraith') || process.argv.includes('--all')) {
  importEnemySheet('water_wraith', 'Pixel_art_water_wraith_sprite_eb8c7075_2K.png', {
    slashColors: [[210, 248, 255], [100, 215, 255], [40, 135, 225]],
    mirrorDownLegs: false,
  });
}
if (BATCH_NEW || process.argv.includes('--crab') || process.argv.includes('--all')) {
  importEnemySheet('giant_crab', 'Pixel_art_crab_character_sprite_adae8295_2K.png', {
    slashColors: [[255, 215, 195], [240, 95, 75], [165, 40, 35]],
    mirrorDownLegs: false,
  });
}
if (BATCH_NEW || process.argv.includes('--guard') || process.argv.includes('--all')) {
  importEnemySheet('royal_guard', 'Pixel_art_royal_guard_sprite_d4c96920_2K.png', {
    targetPxH: 82,
    footAnchorY: 92,
    slashColors: [[235, 248, 255], [120, 195, 255], [55, 115, 210]],
    mirrorDownLegs: true,
  });
}
if (BATCH_WAVE2 || process.argv.includes('--all')) {
  importEnemySheet('stone_golem', 'Stone_golem_sprite_sheet_design_e683027b.png', {
    targetPxH: 82,
    footAnchorY: 92,
    mirrorDownLegs: false,
    slashColors: [[255, 235, 160], [245, 155, 55], [150, 75, 25]],
    segOpts: { floodFillBg: true, xMinRatio: 0.14, xMaxRatio: 0.85 },
  });
  importEnemySheet('ice_wraith', 'Pixel_art_sprite_sheet_ad91aa0e.png', {
    targetPxH: 76,
    footAnchorY: 90,
    mirrorDownLegs: false,
    slashColors: [[235, 252, 255], [120, 225, 255], [55, 145, 225]],
    segOpts: { floodFillBg: true, xMinRatio: 0.14, xMaxRatio: 0.85 },
  });
  importEnemySheet('mountain_wolf', 'Pixel_art_wolf_sprite_sheet_37ee1a12.png', {
    targetPxH: 66,
    footAnchorY: 88,
    mirrorDownLegs: false,
    defeatFlatten: true,
    slashColors: [[255, 248, 245], [235, 95, 95], [155, 35, 45]],
    segOpts: { floodFillBg: true, xMinRatio: 0.12, xMaxRatio: 0.87 },
  });
  importEnemySheet('corrupted_knight', 'corrupted_knight_pixel_art_sprite_f5a3547a.png', {
    targetPxH: 80,
    footAnchorY: 91,
    mirrorDownLegs: true,
    slashColors: [[255, 200, 255], [205, 85, 245], [115, 35, 175]],
    segOpts: { floodFillBg: true, xMinRatio: 0.14, xMaxRatio: 0.85 },
  });
  importEnemySheet('dark_mage', 'dark mage shet.png', {
    targetPxH: 76,
    footAnchorY: 90,
    mirrorDownLegs: true,
    slashColors: [[255, 195, 255], [195, 75, 240], [105, 25, 165]],
    segOpts: { floodFillBg: true, xMinRatio: 0.14, xMaxRatio: 0.85 },
  });
  importEnemySheet('forest_guardian', 'Pixel_art_tree_giant_sprite_650b6fee.png', {
    targetPxH: 84,
    footAnchorY: 92,
    mirrorDownLegs: false,
    slashColors: [[210, 255, 190], [95, 235, 110], [45, 150, 55]],
    segOpts: { floodFillBg: true, xMinRatio: 0.14, xMaxRatio: 0.85 },
  });
  importEnemySheet('mountain_guardian', 'Ice_guardian_pixel_art_sprite_038de471.png', {
    targetPxH: 84,
    footAnchorY: 92,
    mirrorDownLegs: false,
    slashColors: [[235, 252, 255], [110, 215, 255], [45, 130, 225]],
    segOpts: { floodFillBg: true, xMinRatio: 0.14, xMaxRatio: 0.85 },
  });
  importEnemySheet('fallen_king', 'Pixel_art_character_sprite_sheet_0839e91a.png', {
    targetPxH: 84,
    footAnchorY: 92,
    mirrorDownLegs: false,
    slashColors: [[255, 190, 245], [225, 70, 210], [130, 25, 145]],
    segOpts: { floodFillBg: true, xMinRatio: 0.14, xMaxRatio: 0.85 },
  });
}
