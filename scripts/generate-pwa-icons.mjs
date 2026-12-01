import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

/* ----------------------------- PNG encoder ----------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ----------------------------- Rasterizer ----------------------------- */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function inRoundedRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const dx = Math.max(x0 + r - x, 0, x - (x1 - r));
  const dy = Math.max(y0 + r - y, 0, y - (y1 - r));
  return dx * dx + dy * dy <= r * r;
}

function pointInPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 3;
  const offsets = [];
  for (let sy = 0; sy < samples; sy += 1) {
    for (let sx = 0; sx < samples; sx += 1) {
      offsets.push([(sx + 0.5) / samples, (sy + 0.5) / samples]);
    }
  }

  const start = hexToRgb('#6366f1');
  const end = hexToRgb('#a855f7');

  const capTop = [0.5, 0.265];
  const capRight = [0.805, 0.41];
  const capBottom = [0.5, 0.555];
  const capLeft = [0.195, 0.41];
  const capDiamond = [capTop, capRight, capBottom, capLeft];

  const baseX0 = 0.315;
  const baseX1 = 0.685;
  const baseY0 = 0.43;
  const baseY1 = 0.625;
  const baseRadius = 0.16;

  const tasselStart = [0.805, 0.41];
  const tasselEnd = [0.745, 0.705];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let bgHits = 0;
      let capHits = 0;

      for (const [ox, oy] of offsets) {
        const nx = (x + ox) / size;
        const ny = (y + oy) / size;

        if (inRoundedRect(nx, ny, 0.02, 0.02, 0.98, 0.98, 0.225)) {
          bgHits += 1;
        }

        const inDiamond = pointInPolygon(nx, ny, capDiamond);
        const inBase = inRoundedRect(
          nx,
          ny,
          baseX0,
          baseY0,
          baseX1,
          baseY1,
          baseRadius,
        );
        const inTassel =
          distanceToSegment(nx, ny, tasselStart[0], tasselStart[1], tasselEnd[0], tasselEnd[1]) <=
            0.017 ||
          Math.hypot(nx - 0.745, ny - 0.725) <= 0.033;

        if (inDiamond || inBase || inTassel) capHits += 1;
      }

      const total = offsets.length;
      const bgAlpha = bgHits / total;
      const capAlpha = (capHits / total) * 0.97;
      const index = (y * size + x) * 4;

      if (bgAlpha === 0) {
        rgba[index + 3] = 0;
        continue;
      }

      const t = (x / size + y / size) / 2;
      let r = lerp(start[0], end[0], t);
      let g = lerp(start[1], end[1], t);
      let b = lerp(start[2], end[2], t);

      r = lerp(r, 255, capAlpha);
      g = lerp(g, 255, capAlpha);
      b = lerp(b, 255, capAlpha);

      rgba[index] = Math.round(r);
      rgba[index + 1] = Math.round(g);
      rgba[index + 2] = Math.round(b);
      rgba[index + 3] = Math.round(bgAlpha * 255);
    }
  }

  return encodePng(size, size, rgba);
}

const targets = [
  ['pwa-192.png', 192],
  ['pwa-512.png', 512],
  ['apple-touch-icon.png', 180],
];

for (const [name, size] of targets) {
  const output = path.join(publicDir, name);
  fs.writeFileSync(output, renderIcon(size));
  console.log(`Ikon dibuat: ${path.relative(process.cwd(), output)} (${size}x${size})`);
}
