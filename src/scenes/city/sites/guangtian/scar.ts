// 广田市三天攻城留在地上的痕迹：弹坑、焦土、碎石和履带印，沿着十二条进攻走廊往市中心去（796）。画在街道之上、屋顶之下。
import { clamp, noise2, rng, smooth } from '../../../../shared/noise.ts';
import type { RGB } from '../../city.ts';
import { C as MC, mx as blend } from '../../pal.ts';
import { Batch, css, type Pic, type View } from '../../paper.ts';
import type { P } from '../../poly.ts';
import { BOX, LANES, T, hitAt, riverD } from './plan.ts';

const ASH = blend(MC.graphite, MC.soil, .35, .6), DUST = blend(MC.concrete, MC.sand, .3, .84), DARK = blend(MC.graphite, MC.asphalt, .4, .55), mix3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function scar(g: Pic, v: View): void {
  const ch = v.chapter, px = v.pxPerM; if (ch < T.siege || px < .004) return; const x0 = Math.max(v.minX, BOX[0]), x1 = Math.min(v.maxX, BOX[2]), z0 = Math.max(v.minZ, BOX[1]), z1 = Math.min(v.maxZ, BOX[3]); if (x0 > x1 || z0 > z1) return; const fresh = 1 - .55 * smooth(803, 1000, ch), B = new Batch();
  const film = (step: number, al: number, bar: number, k: number) => { for (let i = Math.floor(x0 / step); i <= x1 / step; i++) for (let j = Math.floor(z0 / step); j <= z1 / step; j++) { const x = (i + .5) * step, z = (j + .5) * step, a = hitAt(x, z); if (a < .12 || riverD(x, z) < 2) continue; const n = noise2(x / 52 + k, z / 52, 7) * .55 + noise2(x / 17, z / 17, 11) * .3; if (n > a * 1.2 - bar) continue; const t = clamp(noise2(x / 38, z / 38, 9) * .7 + .5), q: P[] = [], s = step * 1.1; for (let u = 0; u < 7; u++) { const f = u * .898 + i * 1.7 + j, e = s * (.62 + .34 * noise2(i * 1.3 + u, j * 1.7, 10)); q.push([x + Math.cos(f) * e, z + Math.sin(f) * e]); } B.poly(q, t > .62 ? mix3(DUST, ASH, (t - .62) * 1.6) : DUST, al * fresh * Math.min(1, a * 1.5)); } B.flush(g); };
  film(clamp(5 / px, 6, 140), .5, .5, 0); if (px > .02) film(clamp(3 / px, 3, 60), .42, .7, 31); if (px < .02) return;
  // 弹坑：一圈翻出来的土，中间发黑
  const S = 34; for (let i = Math.floor(x0 / S) - 1; i <= x1 / S + 1; i++) for (let j = Math.floor(z0 / S) - 1; j <= z1 / S + 1; j++) { const r = rng((i * 73856093 ^ j * 19349663) >>> 0), x = (i + r()) * S, z = (j + r()) * S, a = hitAt(x, z); if (r() > a * .62 || riverD(x, z) < 8) continue; const R = 1.6 + 5.4 * r() ** 2; for (const [k, c, al] of [[1.9, DUST, .5], [1, ASH, .85], [.55, DARK, .8]] as [number, RGB, number][]) { const q: P[] = []; for (let u = 0; u < 11; u++) { const f = u * .5712, e = R * k * (.8 + .4 * r()); q.push([x + Math.cos(f) * e, z + Math.sin(f) * e]); } B.poly(q, c, al * fresh); } } B.flush(g);
  // 履带印：每条走廊里来回碾过几趟
  if (px > .06) { g.lineCap = 'butt'; g.strokeStyle = css(DARK, .34 * fresh); g.lineWidth = Math.max(.62, .6 / px); g.setLineDash([]); g.beginPath(); LANES.forEach((L, k) => { for (let u = 0; u < 4; u++) for (const e of [-1.3, 1.3]) { let on = false; L.forEach((p, i) => { const q = L[Math.min(L.length - 1, i + 1)], o = L[Math.max(0, i - 1)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, w = e + (u - 1.5) * 17 + 13 * noise2(i * .31 + k * 9, u * 5, 77), x = p[0] - dz / l * w, z = p[1] + dx / l * w; if (x < x0 - 200 || x > x1 + 200 || z < z0 - 200 || z > z1 + 200 || riverD(x, z) < 4) { on = false; return; } if (on) g.lineTo(x, z); else g.moveTo(x, z); on = true; }); } }); g.stroke(); }
}
