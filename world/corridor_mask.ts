// 给 corridor_color.py 用的遮罩：平原程度、丘陵、到河边的距离（20 米一档）。用法见 corridor_color.py。
import { readFileSync, writeFileSync } from 'node:fs';
import { RIVER } from '../src/scenes/city/plan.ts';
import { decodeStreams } from '../src/shared/water.ts';
import { hill, plainW, setCity, toKm } from './corridor.ts';
const [dir, out] = process.argv.slice(2), K = 240, X0 = 106, Y1 = 33.75, W = 5.9 * K, H = 1.95 * K, o = new Uint8Array(W * H * 3).fill(255); setCity(RIVER.filter((_, i) => i % 8 === 0).map(q => [q[0] / 1000, -q[1] / 1000]));
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [x, n] = toKm(X0 + (i + .5) / K, Y1 - (j + .5) / K), k = j * W + i, w = plainW(x, n); o[k] = w * 255; o[k + W * H] = w > 0 ? hill(x, n) * 255 : 0; }
const b = readFileSync(`${dir}/streams.bin`), s = await decodeStreams(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), px = 111195 / K, kx = px * Math.cos(32.75 * Math.PI / 180); let p = 0;
for (const n of s.len) { for (let e = p; e + 1 < p + n; e++) { const x0 = (s.lon[e] - X0) * K, y0 = (Y1 - s.lat[e]) * K, x1 = (s.lon[e + 1] - X0) * K, y1 = (Y1 - s.lat[e + 1]) * K; if (Math.max(x0, x1) < -12 || Math.min(x0, x1) > W + 12 || Math.max(y0, y1) < -12 || Math.min(y0, y1) > H + 12) continue; const ex = (x1 - x0) * kx, ey = (y1 - y0) * px, l = ex * ex + ey * ey || 1;
  for (let j = Math.max(0, Math.floor(Math.min(y0, y1) - 11)); j < Math.min(H, Math.max(y0, y1) + 11); j++) for (let i = Math.max(0, Math.floor(Math.min(x0, x1) - 11)); i < Math.min(W, Math.max(x0, x1) + 11); i++) { const qx = (i + .5 - x0) * kx, qy = (j + .5 - y0) * px, t = Math.max(0, Math.min(1, (qx * ex + qy * ey) / l)), d = Math.max(0, Math.hypot(qx - ex * t, qy - ey * t) - s.hw[e]) / 20, k = j * W + i + 2 * W * H; if (d < o[k]) o[k] = d; } } p += n; }
writeFileSync(out, Buffer.concat([Buffer.from(new Uint32Array([W, H]).buffer), Buffer.from(o)])); console.log('遮罩', W, H);
