// Original 4-zone tactile quiz buzzer app icon generator (zero external assets).
import { deflateSync, crc32 } from 'node:zlib';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function blend(bg, fg, a) {
  const br = (bg >> 16) & 255, bgG = (bg >> 8) & 255, bb = bg & 255;
  const fr = (fg >> 16) & 255, fgG = (fg >> 8) & 255, fb = fg & 255;
  const r = Math.round(br * (1 - a) + fr * a);
  const g = Math.round(bgG * (1 - a) + fgG * a);
  const b = Math.round(bb * (1 - a) + fb * a);
  return (r << 16) | (g << 8) | b;
}

function roundedRectSdf(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

const BG = 0xf4f1ea;
const ZONES = [
  { col: 0, row: 0, color: 0x2a5d82 }, // top-left slate blue
  { col: 1, row: 0, color: 0x764063 }, // top-right plum
  { col: 0, row: 1, color: 0xb54d2f }, // bottom-left terracotta
  { col: 1, row: 1, color: 0x2a6a56 }  // bottom-right sage
];

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const out = `icons/app-${n}.png`;
  if (existsSync(out)) continue;
  const pad = n * 0.11;
  const gap = n * 0.055;
  const tile = (n - pad * 2 - gap) / 2;
  const rad = tile * 0.22;
  const centerR = n * 0.145;
  const innerDotR = n * 0.07;

  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let rgb = BG;
      const px = x + 0.5, py = y + 0.5;
      for (const z of ZONES) {
        const cx = pad + z.col * (tile + gap) + tile / 2;
        const cy = pad + z.row * (tile + gap) + tile / 2;
        const d = roundedRectSdf(px, py, cx, cy, tile / 2, tile / 2, rad);
        if (d < 1.0) {
          const alpha = Math.max(0, Math.min(1, 0.5 - d));
          rgb = blend(rgb, z.color, alpha);
        }
      }
      // Central tactile buzzer ring
      const dist = Math.hypot(px - n / 2, py - n / 2);
      if (dist < centerR + 1.0) {
        const ringAlpha = Math.max(0, Math.min(1, centerR - dist + 0.5));
        rgb = blend(rgb, BG, ringAlpha);
      }
      if (dist < innerDotR + 1.0) {
        const dotAlpha = Math.max(0, Math.min(1, innerDotR - dist + 0.5));
        rgb = blend(rgb, 0x232925, dotAlpha);
      }
      data.writeUIntBE(rgb, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(out, png);
}
console.log('Generated icons/app-{180,192,512}.png');
