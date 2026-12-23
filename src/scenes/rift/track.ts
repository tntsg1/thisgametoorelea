// 门前的长路和输电线。依据（447、652 章，转述）：来访的使团从南边进谷，在谷底走了大半天才到门前；裂谷供着布格拉七成以上的能源。
// 路的走线、路边的东西、铁塔的样式和塔位是推测，走线由 tools/rift_road.mjs 在真实地形上算出。
import type { Ground, GroundOverlay, TerrainPatch } from '../../../contracts/world.ts';
import { MAT } from '../../shared/style.ts';
import { clamp, mix, smooth } from '../../shared/noise.ts';
import { COL, Pen, blend, seeded, type Out } from './kit.ts';
import { AB0, AB1, SITE, abyss, fromAxis } from './plan.ts';
import { drawMarks } from './fort.ts';
import { DZ, LINE, POWER } from './road.data.ts';
import { lampPost, person, truck } from './town.ts';

// ───────── 走线 ─────────
const N = LINE.length / 2, HW = 7;
/** 路在 z 处的 x、海拔、沿 z 走一米时 x 的变化 */
export function road(z: number): [number, number, number] { const u = clamp(z / DZ, 0, N - 1.001), i = Math.floor(u), t = u - i, k = (j: number, c: number) => LINE[Math.max(0, Math.min(N - 1, j)) * 2 + c], cr = (c: number) => { const a = k(i - 1, c), b = k(i, c), d = k(i + 1, c), e = k(i + 2, c); return b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); }; return [cr(0), cr(1), (k(i + 1, 0) - k(i, 0)) / DZ]; }
export const LONG = (N - 1) * DZ;
const xs = LINE.filter((_, i) => !(i & 1)), X0 = Math.min(...xs) - 160, X1 = Math.max(...xs) + 160;
/** 路基：挖山填沟，两边按一比一点三放坡 */
export const roadPatch: TerrainPatch = { id: 'rift:road', siteKey: SITE, order: 8, bounds: [X0, 0, X1, LONG], apply(x, z, _c, g: Ground) {
  const [cx, y, k] = road(z), d = Math.abs(x - cx) / Math.hypot(1, k); if (d > 150) return; const e = Math.max(0, d - HW - 2.5), end = 1 - smooth(LONG - 240, LONG, z), lo = y - .35 - e / 1.3, hi = y - .35 + e * 1.1; const h = clamp(g.h, lo, hi); if (h === g.h) return; if (h > g.water) g.water = -Infinity; g.h = mix(g.h, h, end); g.veg *= smooth(0, 14, e); } };
/** 深渊：没加载网格时，地形的底也要是黑的，不能让人看见一条平底 */
function hollow(c: Parameters<GroundOverlay['draw']>[0], v: Parameters<GroundOverlay['draw']>[1]) { const p: [number, number][] = [], n = 60; for (const e of [1, -1]) for (let i = 0; i <= n; i++) { const s = AB0 + (AB1 - AB0) * (e > 0 ? i : n - i) / n, q = fromAxis(s, abyss(s, e) * e); p.push([q[0], q[1]]); } if (Math.min(...p.map(q => q[0])) > v.maxX || Math.max(...p.map(q => q[0])) < v.minX || Math.min(...p.map(q => q[1])) > v.maxZ || Math.max(...p.map(q => q[1])) < v.minZ) return; c.save(); c.fillStyle = MAT.graphite; c.globalAlpha = 1; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); c.restore(); }
/** 从高处看：谷里一条灰白的路，塬上一条跟着铁塔走的土路 */
export const trackOverlay: GroundOverlay = { id: 'rift:track', siteKey: SITE, bounds: [Math.min(...POWER.filter((_, i) => !(i & 1))) - 100, -4600, Math.max(X1 + 1400, 9500), Math.max(...POWER.filter((_, i) => i & 1)) + 100], order: 30, draw(c, v) { drawMarks(c, v); hollow(c, v);
  const line = (p: number[], w: number, col: string) => { let on = false; c.beginPath(); for (let i = 0; i + 3 < p.length; i += 2) { const [a, b, d, e] = [p[i], p[i + 1], p[i + 2], p[i + 3]]; if (Math.max(a, d) < v.minX - 50 || Math.min(a, d) > v.maxX + 50 || Math.max(b, e) < v.minZ - 50 || Math.min(b, e) > v.maxZ + 50) { on = false; continue; } if (!on) c.moveTo(a, b); c.lineTo(d, e); on = true; } c.lineWidth = Math.max(w, 1.1 / v.pxPerM); c.strokeStyle = col; c.lineJoin = 'round'; c.stroke(); };
  if (v.pxPerM < .006) return; c.save(); c.globalAlpha = .75; const p: number[] = []; for (let i = 0; i < N; i++) p.push(LINE[i * 2], i * DZ); line(p, HW * 2 + 4, MAT.concrete); if (v.pxPerM > .03) { c.globalAlpha = .4; line(POWER, 5, MAT.soil); } c.restore();
} };

// ───────── 路：两百米一块 ─────────
export const SEG = 200;
export interface Spot { id: number; x: number; z: number }
export const roadSpots = (): Spot[] => Array.from({ length: LONG / SEG }, (_, i) => ({ id: i, x: road((i + .5) * SEG)[0], z: (i + .5) * SEG }));
/** 以块中心为原点画一段路。at 给出相对块中心的地面高 */
export function roadPiece(o: Out, id: number, at: (x: number, z: number) => number, base: number) {
  const lod = o.lod, p = new Pen(o), m = p.m, zc = (id + .5) * SEG, xc = road(zc)[0], n = lod > 1 ? 16 : 6, r = seeded('长路', id), P = (z: number, d: number, up = 0): number[] => { const [x, y, k] = road(z), l = Math.hypot(1, k); return [x + d / l - xc, y - base + up, z - zc - d * k / l]; };
  p.at(0, 0, 0); for (let i = 0; i < n; i++) { const a = id * SEG + SEG * i / n, b = a + SEG / n, V = [a, b].map(v => v % 400); if (V[1] < V[0]) V[1] = V[0] + SEG / n;
    p.mat('road4', 'asphalt', blend(COL.asphalt, COL.sand, .35), { wear: .9, seed: 4 }); m.quad([P(b, -HW), P(b, HW), P(a, HW), P(a, -HW)], [0, 1, 0], [[-HW, V[1]], [HW, V[1]], [HW, V[0]], [-HW, V[0]]]);
    p.mat('plain', 'gravel', blend(COL.concrete, COL.sand, .5, .85), { wear: .9 }); for (const s of [-1, 1]) { const q = [P(b, s * HW, 0), P(b, s * (HW + 3.4), -.5), P(a, s * (HW + 3.4), -.5), P(a, s * HW, 0)]; m.quad(s > 0 ? q : [q[1], q[0], q[3], q[2]], [0, 1, 0], [[0, 0], [3.4, 0], [3.4, SEG / n], [0, SEG / n]]); } }
  // 路灯：靠门的三公里还亮着，越远坏得越多，再远只剩空杆
  for (let i = 0; i < 4; i++) { const z = id * SEG + 25 + i * 50, s = i & 1 ? 1 : -1, q = P(z, s * (HW + 1.6), -.2), live = r() < 1.15 - z / 5200; if (lod < 2) { if (live) { p.at(q[0], q[1], q[2], 1, 0); p.lamp(0, 8.5, -s * 1.4, 6, false); } continue; } p.at(q[0], q[1], q[2], 1, 0); if (live) lampPost(p, 0, 0, false, r, -s, 8.5); else { p.mat('plain', 'rust', blend(COL.graphite, COL.rust, .6), { wear: .9 }); m.bar([0, 0, 0], [r() * .8, 5 + r() * 3.5, r() * .6], .14); } }
  if (lod < 1) return; const stand = (z: number, d: number) => { const q = P(z, d); q[1] = at(q[0], q[2]); return q; };
  // 水泥护墩、岗亭、里程碑、报废车、碎石
  for (let i = 0; i < 26; i++) { if (r() < .4) continue; const z = id * SEG + (i + r()) * SEG / 26, s = r() < .72 ? -1 : 1, q = P(z, s * (HW + 2.8), -.4), k = road(z)[2]; p.at(q[0], q[1], q[2], k, 1); p.mat('plain', 'concrete_worn', blend(COL.concrete, COL.sand, r() * .4, .9), { wear: .95, seed: i * 9 }); m.box(0, -.2, 0, 1.9, .85 + r() * .15, .24, {}); }
  if (id % 6 === 2) { const q = stand((id + .4) * SEG, 19); p.at(q[0], q[1], q[2], road(zc)[2], 1); p.mat('flatOld', 'concrete_worn', blend(COL.concrete, COL.sand, .35), { seed: id, wear: .9, lit: r() < .5 ? .8 : 0 }); p.block(-5, 5, -3.4, 3.4, -2, 4); p.mat('roof', 'corrugated', blend(COL.alloy, COL.rust, .5), { wear: .8 }); p.top(-5.6, 5.6, -4, 4, 4.05); p.mat('plain', 'rust', COL.graphite, { wear: .7 }); m.bar([3, 4, 2], [3, 11, 2], .12); }
  if (r() < .5) { const z = id * SEG + r() * SEG, q = P(z, (r() < .5 ? -1 : 1) * 3.4, .02); p.at(q[0], q[1], q[2], road(z)[2], 1); truck(p, 0, 0, r); if (lod > 1) for (let i = 0; i < 3; i++) person(p, 5 + r() * 5, 0, 2.6 + r() * 2, r); }
  if (r() < .3) { const q = stand(id * SEG + r() * SEG, (r() < .5 ? -1 : 1) * (14 + r() * 8)); p.at(q[0], q[1] - .5, q[2], r() - .5, r() - .5); truck(p, 0, 0, r); }
  if (lod > 1) for (let i = 0; i < 60; i++) { const s = r() < .5 ? -1 : 1, q = stand(id * SEG + r() * SEG, s * (HW + 3 + r() * r() * 20)), k = .15 + r() ** 4 * 1.5; p.at(0, 0, 0); p.mat('plain', 'gravel', blend(COL.sand, COL.concrete, r()), { seed: i, wear: .5 }); m.limb([[q[0], q[1] - k * .4, q[2]], [q[0] + k * .1, q[1] + k * .1, q[2]], [q[0] - k * .1, q[1] + k * .75, q[2]]], [k * .8, k, k * .35], 5, true); }
}

// ───────── 输电线：一座塔带着去下一座的导线 ─────────
export const powerSpots = (): Spot[] => Array.from({ length: POWER.length / 2 }, (_, i) => ({ id: i, x: POWER[i * 2], z: POWER[i * 2 + 1] }));
export const TOWER = { h: 58, arms: [[36, 13], [44, 10], [51, 7.5]] as [number, number][] };
/** dy：下一座塔脚比这一座高多少；没有下一座时不画导线 */
export function powerPiece(o: Out, id: number, dy: number, at: (x: number, z: number) => number) {
  const p = new Pen(o), m = p.m, lod = o.lod, X = POWER[id * 2], Z = POWER[id * 2 + 1], last = (id + 1) * 2 >= POWER.length, dx = (last ? X - POWER[id * 2 - 2] : POWER[id * 2 + 2] - X), dz = (last ? Z - POWER[id * 2 - 1] : POWER[id * 2 + 3] - Z), L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, r = seeded('铁塔', id), H = TOWER.h, half = (y: number) => y < 34 ? mix(5.2, 1.5, y / 34) : mix(1.5, .6, (y - 34) / (H - 34));
  if (!id || last) station(new Pen(o), last ? -1 : 1, ux, uz, at);
  p.at(0, 0, 0, ux, uz); const steel = blend(COL.alloy, COL.rust, .15 + r() * .35, .9); p.mat('plain', 'rust', steel, { wear: .55, seed: id * 7 & 255 }); const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], ys = lod > 1 ? [0, 7, 13.5, 19.5, 25, 30, 34, 38, 42, 46, 50, 54, H] : [0, 13, 25, 34, 44, H], foot = (i: number) => { const w = half(0); return at((ux * C[i][0] - uz * C[i][1]) * w, (uz * C[i][0] + ux * C[i][1]) * w); };
  for (let k = 0; k + 1 < ys.length; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = half(ys[k]), b = half(ys[k + 1]), q = (n: number, w: number, y: number) => [C[n][0] * w, y, C[n][1] * w]; m.bar(k ? q(i, a, ys[k]) : [C[i][0] * a, foot(i) - 1, C[i][1] * a], q(i, b, ys[k + 1]), lod > 1 ? .32 : .5); m.bar(q(i, a, ys[k]), q(j, b, ys[k + 1]), lod > 1 ? .15 : .26); if (lod > 1) { m.bar(q(j, a, ys[k]), q(i, b, ys[k + 1]), .15); m.bar(q(i, b, ys[k + 1]), q(j, b, ys[k + 1]), .15); } }
  if (lod > 1) { p.mat('plain', 'concrete_worn', blend(COL.concrete, COL.sand, .3), { wear: .8 }); for (let i = 0; i < 4; i++) { const y = foot(i); m.box(C[i][0] * 5.3, y - 2, C[i][1] * 5.3, .9, y + .5, .9); } p.mat('plain', 'rust', steel, { wear: .55 }); }
  for (const [y, w] of TOWER.arms) for (const s of [-1, 1]) { const b = half(y); for (const e of [-1, 1]) { m.bar([e * b, y, s * b], [0, y + .4, s * w], .22); m.bar([e * half(y + 3), y + 3, s * half(y + 3)], [0, y + .4, s * w], .2); } }
  p.mat('metal', 'concrete', blend(COL.ceramic, COL.rust, .3, .8), { wear: .3 }); if (lod > 1) for (const [y, w] of TOWER.arms) for (const s of [-1, 1]) for (let k = 0; k < 9; k++) m.tube(0, y - .1 - k * .32, s * w, .2, y - .24 - k * .32 + .2, .1, 6);
  if (last) return; p.mat('plain', 'concrete', blend(COL.graphite, COL.alloy, .3), { wear: .1 }); const n = lod > 1 ? 14 : 6, sag = L * L / 10500, wire = (t0: number, y0: number, w: number, k = 1) => { let q: number[] | undefined; for (let i = 0; i <= n; i++) { const t = i / n, c = [L * t, y0 + dy * t - sag * k * 4 * t * (1 - t), t0]; if (q) m.bar(q, c, w); q = c; } };
  for (const [y, w] of TOWER.arms) for (const s of [-1, 1]) for (const e of lod > 1 ? [-.22, .22] : [0]) wire(s * w + e, y - 3.1, lod > 1 ? .045 : .11); wire(0, H, lod > 1 ? .03 : .06, .8);
}
/** 线路两头的变电站：围墙、四台变压器、出线门架、值班房 */
function station(p: Pen, dir: number, ux: number, uz: number, at: (x: number, z: number) => number) {
  const m = p.m, r = seeded('变电站', dir), g = at(0, 0), con = blend(COL.concrete, COL.sand, .3, .9), cx = -dir * 52; p.at(ux * cx, g, uz * cx, ux, uz); p.mat('plain', 'gravel', blend(COL.concrete, COL.sand, .4, .8), { wear: .9 }); m.box(0, -4, 0, 42, .25, 34, { ao: .8 });
  p.mat('bigwall', 'concrete_worn', con, { wear: .85, seed: 9 }); for (const s of [-1, 1]) { m.box(0, -3, s * 34, 42, 3, .25); m.box(s * 42, -3, s > 0 === dir > 0 ? 0 : 9, .25, 3, s > 0 === dir > 0 ? 34 : 25); }
  for (let i = 0; i < 4; i++) { const z = -24 + i * 15; p.mat('metal', 'concrete', blend(COL.alloy, COL.graphite, .3), { wear: .5, seed: i }); m.box(-8, .2, z, 4.2, 4.4, 2.3); m.tube(-8, 4.4, z + 3, .9, 5.6, .9, 10); if (o3(p)) for (let k = 0; k < 9; k++) for (const s of [-1, 1]) m.box(-11.4 + k * .85, .9, z + s * 3, .12, 3.9, .55); p.mat('metal', 'concrete', blend(COL.ceramic, COL.rust, .35, .75), { wear: .3 }); for (const s of [-2, 0, 2]) { m.tube(-8 + s, 4.4, z, .28, 6.6, .12, 8); p.m.bar([-8 + s, 6.6, z], [14, 11.4, z + s], .06); } }
  p.mat('plain', 'rust', blend(COL.alloy, COL.rust, .3), { wear: .6 }); for (const x of [14, 30]) { for (let i = 0; i < 5; i++) { const z = -31.5 + i * 15; for (const s of [-1, 1]) m.bar([x + s * 1.4, 0, z], [x, 12, z], .3); } m.box(x, 11.4, 0, .5, 12.2, 32, { bottom: true }); }
  p.mat('flatOld', 'concrete_worn', con, { seed: 12, wear: .8, lit: .9 }); p.block(-34, -24, 8, 26, 0, 4.2); p.mat('roof', 'concrete_worn', con, { wear: .7 }); p.top(-34, -24, 8, 26, 4.2); for (const [x, z] of [[-20, -30], [20, -30], [-20, 30], [20, 30]]) lampPost(p, x, z, false, r, z < 0 ? 1 : -1, 8); p.at(0, 0, 0);
}
const o3 = (p: Pen) => p.o.lod > 1;
