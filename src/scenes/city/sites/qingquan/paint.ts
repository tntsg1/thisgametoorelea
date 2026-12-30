// 清泉市自己往地面贴图上画的：核弹坑、菌毯、河
import { clamp, noise2, rng } from '../../../../shared/noise.ts';
import { Batch, WATER, css, line, strokes, type Pic, type View } from '../../paper.ts';
import { C as MC, mx as blend } from '../../pal.ts';
import { CENTER, RIVER, RIVER_V } from '../../plan.ts';
import type { RGB } from '../../city.ts';
import type { P } from '../../poly.ts';
import { craterR } from '../../terrain.ts';
import { hiveAt } from './height.ts';
import { HEART, ROOTS } from './roots.ts';

const { concrete, soil, graphite, flesh, fleshDark, fleshPale, scarlet } = MC, mix3 = blend;
/** 弹坑和爆心周围：沙土底色与放射状冲击痕迹 */
export function crater(g: Pic, v: View) {
  const R = 3500; if (v.maxX < -R || v.minX > R || v.maxZ < CENTER[1] - R || v.minZ > CENTER[1] + R) return; const q = g.createRadialGradient(CENTER[0], CENTER[1], 300, CENTER[0], CENTER[1], R); q.addColorStop(0, css(blend(MC.soil, MC.alloy, .45, .9))); q.addColorStop(.38, css(blend(MC.soil, MC.alloy, .4, .99))); q.addColorStop(.5, css(blend(MC.asphalt, MC.sand, .2, 1.22), .95)); q.addColorStop(.72, css(blend(MC.soil, MC.alloy, .45, .83), .55)); q.addColorStop(1, css(blend(MC.asphalt, MC.sand, .4, 1.02), 0)); g.fillStyle = q; g.fillRect(-R, CENTER[1] - R, R * 2, R * 2);
  const r = rng(6351); g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const a = r() * 6.283, d0 = 1250 + r() * 600, d1 = d0 + 200 + r() * 1500, w = 6 + r() * 46; g.beginPath(); g.moveTo(CENTER[0] + Math.cos(a) * d0, CENTER[1] + Math.sin(a) * d0); g.lineTo(CENTER[0] + Math.cos(a + .02) * d1, CENTER[1] + Math.sin(a + .02) * d1); g.lineWidth = w; g.strokeStyle = r() < .5 ? css(blend(MC.sand, MC.graphite, .1, .96), .16) : css(blend(MC.soil, MC.graphite, .45, .99), .16); g.stroke(); }
}
/** 坑底：像干了的湖床，什么残骸都没有（635）。一圈圈退水线、从坑沿汇下来的冲沟、龟裂的泥板、盐壳和浮尘。盖在街坊底色之上，坑里才不会露出街坊的直边。纹理的种类和分布是推测 */
export function basin(g: Pic, v: View) {
  const [X, Z] = CENTER, px = v.pxPerM, far = 1900; if (px < .006 || v.maxX < X - far || v.minX > X + far || v.maxZ < Z - far || v.minZ > Z + far) return;
  const bed = blend(MC.soil, MC.alloy, .45, .9), dark = blend(MC.soil, MC.graphite, .42, .86), salt = blend(MC.sand, MC.ceramic, .35, .98), dust = blend(MC.sand, MC.soil, .35, 1), see = (x: number, z: number, m: number) => x > v.minX - m && x < v.maxX + m && z > v.minZ - m && z < v.maxZ + m;
  const at = (a: number, t: number, k: number): P => { const c = Math.cos(a), s = Math.sin(a), R = craterR(a) * t * (1 + .035 * noise2(c * 3.1 + k, s * 3.1, 51) + .02 * noise2(c * 11, s * 11 + k, 52) + .008 * noise2(c * 41 + k, s * 41, 53)); return [X + c * R, Z + s * R]; }, ring = (t: number, k: number, n = 420): P[] => Array.from({ length: n }, (_, i) => at(i / n * 6.28318, t, k)), fill = (p: P[], c: string) => { g.fillStyle = c; g.beginPath(); line(g, p); g.closePath(); g.fill(); };
  for (const [t, a] of [[1.34, .16], [1.27, .3], [1.2, .42], [1.13, .6], [1.06, .8], [1, 1]]) fill(ring(t, 1 + (1 - t) * 6), css(t > 1.1 ? blend(bed, dust, .5) : bed, a)); // 坑沿外翻起来的沙土盖住了街道 for (const [t, a] of [[.72, .22], [.55, .22], [.38, .25], [.22, .3]]) fill(ring(t, t * 30, 200), css(blend(dark, bed, .35), a)); // 越往中间越低、越暗
  // 退水线：断断续续，深浅相间
  g.lineCap = 'round'; const r = rng(6352); for (let k = 0; k < 26; k++) { const t = .97 - k * .034 - r() * .012, w = 2.5 + r() * 11, c = css(k % 3 ? blend(bed, salt, .5) : dark, .1 + r() * .16); g.beginPath(); let a = r() * 6.28; const end = a + 6.28; while (a < end) { const l = .15 + r() * .9; for (let i = 0; i <= 14; i++) { const p = at(a + l * i / 14, t, k); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } a += l + r() * .3; } g.lineWidth = Math.max(w, .8 / px); g.strokeStyle = c; g.stroke(); }
  const B = new Batch(), blob = (x: number, z: number, R: number, c: RGB, a: number, k: number, n = 22) => { if (!see(x, z, R * 2.3) || R * px < .8) return; if (R * px > 24) n = 56; const o: P[] = []; for (let i = 0; i < n; i++) { const w = i / n * 6.28318, C = Math.cos(w), S = Math.sin(w), d = R * (1 + .5 * noise2(C * 1.3 + k, S * 1.3, 54) + .25 * noise2(C * 4 + k, S * 4, 55)); o.push([x + C * d * 1.3, z + S * d * .85]); } B.poly(o, c, a); };
  // 泥滩、盐壳、浮尘
  for (let i = 0; i < 900; i++) { const a = r() * 6.28, t = Math.sqrt(r()) * .96, p = at(a, t, 3), R = 5 + r() ** 3 * 120, k = r(), q = r(); if (k < .4 * (1.2 - t)) { blob(p[0], p[1], R, blend(dark, bed, .3), .16 + q * .16, i); blob(p[0], p[1], R * .7, dark, .16 + q * .16, i); } else if (k < .62) { blob(p[0], p[1], R * .8, salt, .1 + q * .1, i); blob(p[0], p[1], R * .5, salt, .14 + q * .12, i + 1); } else blob(p[0], p[1], R, dust, .1 + q * .14, i); }
  for (let i = 0; i < 170; i++) { const a = r() * 6.28, p = at(a, .3 + r() * .68, 5), R = 2 + r() ** 4 * 26; blob(p[0], p[1], R * 1.5, dust, .35, i, 16); blob(p[0], p[1], R, dark, .5, i, 16); } B.flush(g); // 后来砸出来的小坑
  // 冲沟：从坑沿往中间走，蜿蜒，越往下越宽，支沟并进主沟
  const cut: P[][] = [], lip: P[][] = [], thin: P[][] = []; for (let i = 0; i < 230; i++) { let a = r() * 6.28, t = .9 + r() * .13; const stop = .3 + r() * .5, main = r() < .3, o: P[] = []; for (let k = 0; t > stop && k < 90; k++) { const p = at(a, t, 7); o.push(p); const n = noise2(p[0] / 90, p[1] / 90, 56) + .5 * noise2(p[0] / 27, p[1] / 27, 57); a += n * .016 / Math.max(.35, t); t -= .009; } if (o.length < 4 || !o.some(p => see(p[0], p[1], 40))) continue; (main ? cut : thin).push(o); if (main) lip.push(o.map(([x, z]) => [x + 2.6, z + 1.6] as P)); }
  if (px > .05) strokes(g, lip, 3.4, css(salt, .22)); strokes(g, cut, Math.max(4.2, .9 / px), css(dark, .5)); if (px > .05) strokes(g, cut.map(o => o.slice(o.length >> 1)), 7.5, css(dark, .4)); if (px > .1) strokes(g, thin, 1.7, css(dark, .42));
  // 龟裂：蜂窝格子的角点打乱，围出大小不一的泥板；近处再叠一层细的
  const mud = (s: number, w: number, al: number, lim: number) => { const h = s * .92, u = s * .56, x0 = Math.floor(v.minX / u) - 1, x1 = Math.ceil(v.maxX / u) + 1, z0 = Math.floor(v.minZ / h) - 1, z1 = Math.ceil(v.maxZ / h) + 1; if ((x1 - x0) * (z1 - z0) > 40000) return; const J = (i: number, j: number): P => { const q = rng((i * 73856093 ^ j * 19349663 ^ s * 977) >>> 0); return [(i + (q() - .5) * .7) * u, (j + (i + j & 1 ? .16 : -.16) + (q() - .5) * .46) * h]; }, L: P[][] = []; for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const p = J(i, j), d = Math.hypot(p[0] - X, p[1] - Z), a = Math.atan2(p[1] - Z, p[0] - X); if (d > craterR(a) * .97 || noise2(p[0] / 150, p[1] / 150, 58) + .4 * noise2(p[0] / 40, p[1] / 40, 59) < lim) continue; L.push([p, J(i + 1, j)]); if (i + j & 1) L.push([p, J(i, j + 1)]); } strokes(g, L, w, css(dark, al)); };
  if (px > .12) mud(15, .42, .5, -.12); if (px > .7) mud(3.6, .12, .46, .02);
}
/** 菌毯的外沿，一圈 200 个点 */
let edge: P[] | undefined; const reach = (): P[] => edge ??= Array.from({ length: 200 }, (_, i): P => { const w = i / 200 * 6.28318, c = Math.cos(w), q = Math.sin(w); let r = 7400; while (r > 1500 && hiveAt(CENTER[0] + c * r, CENTER[1] + q * r) < .16) r -= 60; return [CENTER[0] + c * r, CENTER[1] + q * r]; });
/** 菌毯：弹坑里和周围几公里的街道全被一层暗红色的肉膜盖住，膜上满是粗细脉络和一摊摊亮些的组织。640 章枯死，660 章清干净 */
export function carpet(g: Pic, v: View) {
  const px = v.pxPerM, [X, Z] = CENTER, FAR = 7600; if (v.chapter >= 660 || v.maxX < X - FAR || v.minX > X + FAR || v.maxZ < Z - FAR || v.minZ > Z + FAR) return; const dead = v.chapter >= 640, B = new Batch();
  const deep = (c: RGB): RGB => [c[0], c[1] * .74, c[2] * .74] as RGB, lo = dead ? blend(soil, graphite, .5, .8) : deep(blend(fleshDark, scarlet, .34, .72)), mid = dead ? blend(soil, graphite, .3, .9) : deep(blend(flesh, scarlet, .5, .68)), hi = dead ? blend(concrete, soil, .5, .8) : deep(blend(scarlet, flesh, .05, 1.08)), pale = dead ? blend(concrete, soil, .3, .9) : deep(blend(fleshPale, scarlet, .72, .95));
  // 太空和高空：一格贴图几百米，直接铺整片，边缘跟着伸出去的方向参差
  if (px < .02) { const hi = dead ? mid : deep(blend(scarlet, flesh, .3, .8)); for (const [t, a] of [[1, .5], [.88, .55], [.74, .6], [.52, .7]]) { g.fillStyle = css(t > .9 ? lo : t > .8 ? mid : hi, a); g.beginPath(); line(g, reach().map(([x, z]) => [X + (x - X) * t, Z + (z - Z) * t] as P)); g.closePath(); g.fill(); } g.lineCap = 'round'; for (const q of ROOTS) if (q.p.length > 20 || px > .008) strokes(g, [q.p], Math.max(q.w[q.w.length >> 1] * 2, 1.1 / px), css(hi, .9)); g.fillStyle = css(hi, 1); g.beginPath(); g.arc(HEART.x, HEART.z, Math.max(HEART.r, 1.4 / px), 0, 6.2832); g.fill(); return; }
  const step = clamp(5 / px, 7, 90), x0 = Math.max(v.minX, X - FAR), x1 = Math.min(v.maxX, X + FAR), z0 = Math.max(v.minZ, Z - FAR), z1 = Math.min(v.maxZ, Z + FAR);
  for (let i = Math.floor(x0 / step) - 1; i <= x1 / step + 1; i++) for (let j = Math.floor(z0 / step) - 1; j <= z1 / step + 1; j++) { const x = (i + .5) * step, z = (j + .5) * step, h = hiveAt(x, z); if (h <= .02) continue; const n = noise2(x / 60, z / 60, 7) * .5 + noise2(x / 210, z / 210, 8) * .6; if (n > h * 2 - .5) continue; const t = clamp(.5 + .45 * noise2(x / 47, z / 47, 9) + .35 * noise2(x / 190, z / 190, 11)), q: P[] = []; for (let k = 0; k < 7; k++) { const a = k * .8976 + i, d = step * (.78 + .34 * noise2(i + k * 1.7, j, 10)); q.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); } B.poly(q, mix3(lo, mid, t), .8); }
  B.flush(g); g.lineCap = 'round';
  // 脉络和一摊摊组织：按格子撒，换一张贴图也接得上
  const C = 130, big: P[][] = [], thin: P[][] = [], hair: P[][] = []; if (px > .035) for (let i = Math.floor(x0 / C) - 1; i <= x1 / C + 1; i++) for (let j = Math.floor(z0 / C) - 1; j <= z1 / C + 1; j++) { const cx = (i + .5) * C, cz = (j + .5) * C, h = hiveAt(cx, cz); if (h < .08) continue; const r = rng((i * 92837111 ^ j * 689287499) >>> 0), run = (L: number, n: number, bend: number): P[] => { let x = cx + (r() - .5) * C, z = cz + (r() - .5) * C, a = Math.atan2(z - HEART.z, x - HEART.x) + (r() - .5) * 1.5; const o: P[] = [[x, z]]; for (let k = 0; k < n; k++) { a += (r() - .5) * bend; x += Math.cos(a) * L / n; z += Math.sin(a) * L / n; o.push([x, z]); } return o; };
    big.push(run(190, 9, .8)); for (let k = 0; k < 5; k++) thin.push(run(70 + r() * 60, 8, 1.1)); if (px > .25) for (let k = 0; k < 26; k++) hair.push(run(14 + r() * 26, 6, 1.5));
    for (let k = 0, n = Math.round(9 * h); k < n; k++) { const x = cx + (r() - .5) * C, z = cz + (r() - .5) * C, R = 1.5 + r() ** 2.5 * 15, t = r(); if (R * px < .7) continue; const o: P[] = []; for (let e = 0; e < 14; e++) { const w = e * .4488; const d = R * (1 + .4 * noise2(Math.cos(w) * 1.4 + k, Math.sin(w) * 1.4 + i, 12)); o.push([x + Math.cos(w) * d, z + Math.sin(w) * d]); } B.poly(o, t < .45 ? lo : t < .85 ? hi : pale, t < .45 ? .55 : .5); } }
  B.flush(g); if (hair.length) strokes(g, hair, Math.max(.16, .7 / px), css(hi, .5)); strokes(g, thin, Math.max(1.3, .9 / px), css(hi, .7)); strokes(g, big, Math.max(3.6, .8 / px), css(lo, .7)); strokes(g, big, Math.max(2.6, .9 / px), css(hi, .9));
}

/** 别处较小的母巢用的菌毯（云霞行省）：沿街铺开的深色菌丝网。c 是中心，R 是最远伸到哪里，end 是枯死和清干净的章号 */
export function spread(g: Pic, v: View, hiveAt: (x: number, z: number) => number, c: P, R: number, end: [number, number]) {
  if (v.chapter >= end[1] || v.pxPerM < .004) return; const step = clamp(5 / v.pxPerM, 9, 170), x0 = Math.max(v.minX, c[0] - R), x1 = Math.min(v.maxX, c[0] + R), z0 = Math.max(v.minZ, c[1] - R), z1 = Math.min(v.maxZ, c[1] + R); if (x0 > x1 || z0 > z1) return; const dead = v.chapter >= end[0], B = new Batch();
  for (let i = Math.floor(x0 / step); i <= x1 / step; i++) for (let j = Math.floor(z0 / step); j <= z1 / step; j++) { const x = (i + .5) * step, z = (j + .5) * step, h = hiveAt(x, z); if (h <= .02) continue; const n = noise2(x / 60, z / 60, 7) * .5 + noise2(x / 210, z / 210, 8) * .6; if (n > h * 1.5 - .55) continue; const t = noise2(x / 35, z / 35, 9) * .5 + .5, q: P[] = []; for (let k = 0; k < 6; k++) { const a = k * 1.047 + i, d = step * (.62 + .3 * noise2(i + k, j, 10)); q.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); } B.poly(q, dead ? mix3(blend(concrete, soil, .5, .7), blend(soil, graphite, .4), t) : mix3(blend(fleshDark, graphite, .2, .85), blend(fleshDark, flesh, .5), t * t), .67); }
  B.flush(g);
}

/** 水面由引擎画；极远处一格大于河宽，水面网格会断成虚线，所以补一条与水同色的线 */
export function water(g: Pic, v: View) {
  const px = v.pxPerM; if (px > .022 || v.maxZ < 19000 || v.minZ > 38000) return; const L: P[] = [], R: P[] = []; RIVER.forEach((q, i) => { const a = RIVER[Math.max(0, i - 1)], b = RIVER[Math.min(RIVER.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1, w = Math.max(RIVER_V.hw[i], .4 / px); L.push([q[0] - z / l * w, q[1] + x / l * w]); R.push([q[0] + z / l * w, q[1] - x / l * w]); }); g.fillStyle = css(WATER); g.beginPath(); line(g, [...L, ...R.reverse()]); g.closePath(); g.fill();
}
