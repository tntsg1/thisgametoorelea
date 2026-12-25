// 锦河市手工场地共用的构件：一百层的高楼（立着、歪着、倒在地上）、涂鸦墙、街垒、变种人和联盟士兵。单位米。
// 人是没有五官的模特头，变种人照旧。地图上不画尸体，研究所楼面上只画暗色的污渍（588）。
import { rng } from '../../../../shared/noise.ts';
import { M, type RGB } from '../../city.ts';
import { place, type Place } from '../../kit.ts';
import { torn } from '../../mass.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { STY, type StyName } from '../../styles.ts';
import { face } from '../../north/kit.ts';
import { Site, T, fire, jig, sandbags, tent, up, type Era, type Pen } from '../../north/kit.ts';
import { brute } from '../laji/lab.ts';
import { rifle, slim } from '../luoye/lib.ts';
import { person } from '../xizhou/folk.ts';
import { shine } from '../xizhou/lib.ts';
import { garage, gate, sign } from '../yongdong/lib.ts';
import { DIVES, LINES, lotOf, rect as corners } from './plan.ts';

export { M, MC, Site, T, fire, jig, mx, place, rng, sandbags, shine, slim, tent, up, type Era, type Mesh, type P, type Pen, type Place, type RGB };
export const PI = Math.PI, TAU = PI * 2;
/** 手工场地：在 plan.ts 的 LOTS 里有一块地，原点在地块中心 */
export const site = (id: string, at: number[], make: (S: Site, ch: number, e: Era) => void): Place => { const q = lotOf(id); return place('jh:' + id, corners(q), at, (ch, e) => make(new Site(e, [q.x, q.z], q.r), ch, e)); };
export const box4 = (s0: number, t0: number, s1: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
export const COL = {
  pave: mx(MC.concrete, MC.asphalt, .3, .86), tar: mx(MC.asphalt, MC.concrete, .3, .92), weed: mx(MC.olive, MC.soil, .35, .8), lawn: mx(T.grass, MC.soil, .2, .9), mud: mx(T.mud, MC.soil, .4), dust: mx(MC.concrete, MC.sand, .3, .98), rub: mx(MC.concrete, MC.sand, .22, .8), raw: mx(MC.concrete, MC.ceramic, .25, .95), rawDark: mx(MC.concrete, MC.graphite, .3, .9), white: mx(MC.ceramic, MC.concrete, .3, .96), stain: mx(MC.graphite, mx(MC.rust, MC.scarlet, .4), .45, .42), khaki: mx(MC.olive, MC.graphite, .25, .95),
} satisfies Record<string, RGB>;

// ───────── 一百层的高楼 ─────────
export interface Spire { a: number; b: number; H: number; seed: number; c: RGB; rib: RGB; sty: StyName; /** 每段：高度比例的终点、四面收进去多少米 */ seg: [number, number][]; /** 竖墩的间距 */ gap?: number; crown?: number; /** 缺了一片外墙、露出楼板：[面 0–3, 沿墙位置 −1–1, 高度起止比例, 半宽] */ bare?: [number, number, number, number, number][]; soot?: number }
const plan8 = (o: Spire, k: number): P[] => { const A = o.a - k, B = o.b - k, q = Math.min(A, B) * .22; return [[-A + q, -B], [A - q, -B], [A, -B + q], [A, B - q], [A - q, B], [-A + q, B], [-A, B - q], [-A, -B + q]]; };
/** 画高度 y0 到 y1 的一段。坐标系由调用的人先摆好：立着、歪着、躺着都用它。两头不在楼底楼顶的，是断口 */
export function spire(m: Mesh, lod: number, o: Spire, y0 = -3, y1 = o.H): void {
  const near = lod > 1, fine = lod > 2, st = { seed: o.seed, wear: .96, soot: o.soot ?? .14, green: .16 }; let from = 0, cut = 0;
  o.seg.forEach(([k, inset], i) => { const to = o.H * k, lo = Math.max(from ? from : y0, y0), hi = Math.min(to, y1), q = plan8(o, inset); from = to; if (hi - lo < 1) return; cut = inset; const mech = to <= y1 && hi - lo > 12 ? 6.5 : 0;
    m.mat(o.sty, 'concrete', jig(o.c, 1 - i * .025), { ...st, seed: o.seed + i }); m.loft(q, q, lo, hi - mech, { v0: lo }); if (mech) { m.mat('plain', 'concrete', T.dark, { wear: .6 }); m.loft(plan8(o, inset + 1), plan8(o, inset + 1), hi - mech, hi - .8); m.mat('plain', 'concrete_worn', o.rib, st); m.loft(plan8(o, inset - .6), plan8(o, inset - .6), hi - 1, hi + .7); m.cap(plan8(o, inset - .6), hi + .7); }
    m.mat('plain', 'concrete_worn', o.rib, st); for (let f = 0; f < 4; f++) { const W = (f % 2 ? o.b : o.a) - inset, D = (f % 2 ? o.a : o.b) - inset, w = W - Math.min(o.a - inset, o.b - inset) * .22, n = Math.max(2, Math.round(2 * w / (o.gap ?? 5.6) / (fine ? 1 : near ? 1.6 : 2))), e = f < 2 ? 1 : -1; for (let j = 0; j <= n; j++) { const u = -w + 2 * w * j / n, x = f % 2 ? e * (D + .2) : u, z = f % 2 ? u : e * (D + .2), g = fine ? .5 : .8; m.box(x, lo, z, f % 2 ? .62 : g, hi - (mech ? 1 : 0), f % 2 ? g : .62, { top: false }); } } });
  if (near) for (const [f, v, k0, k1, hw] of o.bare ?? []) { const a = Math.max(o.H * k0, y0 + 2), b = Math.min(o.H * k1, y1 - 2); if (b - a < 6) continue; const inset = (o.seg.find(q => q[0] > k0) ?? o.seg[0])[1], W = (f % 2 ? o.b : o.a) - inset, D = (f % 2 ? o.a : o.b) - inset, e = f < 2 ? 1 : -1, back = m.sub(f % 2 ? e * D : v * W * .7, 0, f % 2 ? v * W * .7 : e * D, f % 2 ? 0 : 1, f % 2 ? 1 : 0), g = f % 2 ? -e : e, r = rng(o.seed * 5 + f);
    const F = fine ? 4 : 8; for (let h = a, q = hw; h < b; h += F, q = Math.max(hw * .35, Math.min(hw * 1.25, q + (r() - .5) * 5))) { m.mat('plain', 'plaster', T.dark, { wear: .5 }); m.box(0, h, g * .3, q, h + F, .55, { top: fine }); m.mat('plain', 'concrete_worn', COL.rub, { wear: 1, seed: h | 0 }); m.box((r() - .5) * 2, h - .2, g * 1, q * .96, h + .3, .4, { bottom: true }); if (lod > 2) for (let j = 0; j < 3; j++) m.box((r() - .5) * 2 * q, h, g * .9, .3, h + 4, .3); } back(); }
  if (y1 >= o.H) { const q = plan8(o, cut + 4), h = o.crown ?? 13, y = o.H; m.mat('panelwall', 'concrete_worn', o.rib, st); m.loft(q, q, y, y + h * .6); m.mat('roof', 'concrete', COL.rub, { wear: 1, green: .4 }); m.cap(q, y + h * .6); m.mat('plain', 'concrete_worn', o.rib, st); const e = plan8(o, cut + .4); for (let i = 0; i < 8; i++) { const u = e[i], v = e[(i + 1) % 8]; m.bar([u[0], y, u[1]], [u[0], y + h, u[1]], 1.1); m.bar([u[0], y + h, u[1]], [v[0], y + h, v[1]], 1); if (fine) for (const g of [.33, .67]) m.bar([u[0] + (v[0] - u[0]) * g, y, u[1] + (v[1] - u[1]) * g], [u[0] + (v[0] - u[0]) * g, y + h, u[1] + (v[1] - u[1]) * g], .7); } }
}
/** 断口：参差的外墙、楼板和钢筋 */
export function stump(m: Mesh, lod: number, o: Spire, y0: number, y1: number): void {
  const inset = (o.seg.find(q => o.H * q[0] > (y0 + y1) / 2) ?? o.seg[o.seg.length - 1])[1], A = o.a - inset, B = o.b - inset; m.mat('sectionBig', 'concrete_worn', COL.rub, { seed: o.seed, wear: 1 }); const back = m.sub(0, y0, 0, 1, 0); m.cap(plan8(o, inset + .3), y1 - y0, .8); m.cap([...plan8(o, inset + .3)].reverse().map((q): P => [q[0], q[1]]), 0, .5);
  if (lod > 2) torn(m, { h: 300, sty: o.sty, mat: 'concrete_worn', tint: o.rib, seed: o.seed, soot: .2, green: .1 } as Parameters<typeof torn>[1], A, B, y1 - y0, lod, rng(o.seed * 7 + (y0 | 0))); back();
}
/** 躺在地上的一段：楼底朝哪边倒由 a 决定（局部坐标里楼顶指向 a），轴线离地 y，抬头 pit，翻滚 roll */
export function lying(p: Pen, o: Spire, y0: number, y1: number, a: number, y: number, pit: number, roll = 0): void {
  const c = Math.cos(p.a + a), d = Math.sin(p.a + a), cp = Math.cos(pit), sp = Math.sin(pit), Y = [c * cp, sp, d * cp], X0 = [d, 0, -c], Z0 = [X0[1] * Y[2] - X0[2] * Y[1], X0[2] * Y[0] - X0[0] * Y[2], X0[0] * Y[1] - X0[1] * Y[0]], cr = Math.cos(roll), sr = Math.sin(roll), X = X0.map((v, i) => v * cr + Z0[i] * sr), Z = Z0.map((v, i) => v * cr - X0[i] * sr), m = p.m;
  m.axes([p.x - Y[0] * y0, p.y + y - Y[1] * y0, p.z - Y[2] * y0], X, Y, Z); m.aoLo = .7; spire(m, p.lod, o, y0, y1); stump(m, p.lod, o, y0, y1);
}
void STY;

/** 广场铺装的分缝：走近才画的细线，每隔 step 米一道 */
export const joints = (S: Site, s0: number, t0: number, s1: number, t1: number, step: number): void => { const K = 48; for (let a = s0; a < s1; a += K) for (let b = t0; b < t1; b += K) S.put(a + K / 2, b + K / 2, 0, K * .7, 3, p => { const m = p.f(), x0 = -K / 2, x1 = Math.min(K / 2, s1 - a - K / 2), z0 = -K / 2, z1 = Math.min(K / 2, t1 - b - K / 2), w = .05, seg = K / 4; m.mat('plain', 'plaster', mx(COL.pave, T.dark, .5), { wear: 1 }); const q = (u0: number, v0: number, u1: number, v1: number) => m.quad([[u0, p.h(u0, v0) + .03, v0], [u1, p.h(u1, v0) + .03, v0], [u1, p.h(u1, v1) + .03, v1], [u0, p.h(u0, v1) + .03, v1]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); for (let x = Math.ceil((a + x0 + K / 2) / step) * step - a - K / 2; x < x1; x += step) for (let z = z0; z < z1; z += seg) q(x - w, z, x + w, Math.min(z1, z + seg)); for (let z = Math.ceil((b + z0 + K / 2) / step) * step - b - K / 2; z < z1; z += step) for (let x = x0; x < x1; x += seg) q(x, z - w, Math.min(x1, x + seg), z + w); }); };
// ───────── 坡道和地铁口 ─────────
/** 把一块场地里登记过的坡道、地铁口都画上 */
export const dives = (S: Site, id: string, names: string[] = [], skip: number[] = []): void => { let g = 0, k = 0; DIVES.forEach((d, i) => { if (d.lot !== id) return; const n = k++, st = d.hw < 3, nm = st ? names[g++] ?? '' : ''; if (!skip.includes(n)) S.put(d.s, d.t, d.da, d.len + d.in + 2, 1, p => st ? gate(p, d, i + 3, 0, nm) : garage(p, d, i + 3, false)); }); };

// ───────── 人 ─────────
const HIDE: RGB[] = [mx(MC.fleshDark, MC.olive, .3, .8), mx(MC.fleshDark, MC.soil, .4, .8), mx(MC.fleshDark, MC.graphite, .3, .85)];
/** 变种人：二百五十米以内用精细的，再远只有躯干、头、胳膊腿几块 */
const ogre = (p: Pen, seed: number): void => { if (p.lod > 2) return brute(p, seed); const m = p.f(), k = .94 + seed % 5 * .035; m.mat('plain', 'plaster', HIDE[seed % 3], { wear: .6 }); m.box(0, .95 * k, 0, .5 * k, 2.05 * k, .3 * k, { bottom: true }); m.box(0, 2.05 * k, -.08, .19, 2.45 * k, .19); for (const e of [-1, 1]) m.box(e * .64 * k, .8 * k, -.05, .13, 1.9 * k, .15, { bottom: true }); m.mat('plain', 'plaster', T.dark, { wear: 1 }); for (const e of [-1, 1]) m.box(e * .25, 0, 0, .17, .95 * k, .19, { top: false }); };
/** 一伙变种人：[s, t, 人数, 散开的半径] */
export const horde = (S: Site, at: [number, number, number, number][], seed: number): void => at.forEach(([s, t, n, R], g) => { const r = rng(seed * 37 + g * 11); for (let i = 0; i < n; i++) { const a = r() * TAU, d = R * Math.sqrt(r()); S.put(s + Math.cos(a) * d, t + Math.sin(a) * d, r() * TAU, 1.3, 2, p => ogre(p, seed * 31 + g * 17 + i)); } });
/** 变种人的营火：柴火堆、围坐的几个、兽皮棚 */
export const den = (S: Site, s: number, t: number, seed: number, lit = true, n = 5): void => { S.put(s, t, 0, 1.6, 2, p => fire(p, lit, seed % 2 === 0, seed)); if (lit) shine(S, 1.2, .7); for (let k = 0; k < n; k++) { const a = k / n * TAU + seed, R = 2.7 + (seed * 7 + k * 3) % 5 * .3; S.put(s + Math.cos(a) * R, t + Math.sin(a) * R, a + PI / 2, 1.3, 2, p => ogre(p, seed * 13 + k)); } S.put(s + 6, t - 3, seed, 3, 2, p => tent(p, { w: 3, d: 2.3, h: 2.5, c: mx(MC.canvas, MC.soil, .55, .8), seed })); };
/** 持枪的士兵（联盟）：[s, t, 朝向]，朝向 0 面朝 −t */
export const troops = (S: Site, at: [number, number, number][], seed: number): void => at.forEach(([s, t, a], i) => S.put(s, t, a, 1, 2, p => { person(p, { seed: seed * 19 + i, kit: 'worker', pose: i % 3 ? 'stand' : 'walk' }); if (p.lod > 2) rifle(p, [-.08, 1.12, -.3], [.24, .98, -.26]); }));
/** 一排沙袋：从 a 到 b，k 层 */
export const bags = (S: Site, a: P, b: P, k: number, seed: number): void => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); S.put((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]), L / 2 + .5, 1, p => { if (p.lod > 1) return sandbags(p, [[-L / 2, 0], [L / 2, 0]], k, seed); const m = p.f(); m.mat('plain', 'plaster', T.bag, { seed, wear: .8 }); m.box(0, -.2, 0, L / 2, k * .22, .3); }); };

// ───────── 沿街布置 ─────────
/** 路上离 near 最近的一点：r 让局部 t 轴顺着路（−t 朝路的起点），s 轴横过路 */
export function onLine(id: string, near: P): { x: number; z: number; r: number; hw: number } { const l = LINES.find(q => q.id === id)!; let d = 1e9, o = { x: near[0], z: near[1], r: 0, hw: l.hw }; for (let i = 0; i < l.pts.length - 1; i++) { const a = l.pts[i], b = l.pts[i + 1], X = b[0] - a[0], Z = b[1] - a[1], u = Math.max(0, Math.min(1, ((near[0] - a[0]) * X + (near[1] - a[1]) * Z) / (X * X + Z * Z))), x = a[0] + X * u, z = a[1] + Z * u, q = Math.hypot(x - near[0], z - near[1]); if (q < d) { d = q; o = { x, z, r: Math.atan2(Z, X) - PI / 2, hw: l.hw }; } } return o; }
/** 盖在现有街道上的一段布置：不切掉街坊，只在路面和人行道上摆东西。half 是顺路方向的半长 */
export const onStreet = (id: string, line: string, near: P, half: number, at: number[], make: (S: Site, ch: number, hw: number) => void): Place => { const q = onLine(line, near); return place('jh:' + id, corners({ id, x: q.x, z: q.z, r: q.r, a: q.hw + 5, b: half }), at, (ch, e) => make(new Site(e, [q.x, q.z], q.r), ch, q.hw)); };

// ───────── 涂鸦墙 ─────────
const PAINT: RGB[] = [mx(MC.scarlet, MC.concrete, .22, .95), mx(MC.vaultBlue, MC.concrete, .25, .95), mx(MC.hazard, MC.concrete, .2, .95), mx(T.grass, MC.vaultBlue, .3, 1.1), mx(MC.ceramic, MC.concrete, .2), mx(MC.scarlet, MC.hazard, .45, .9), mx(MC.flesh, MC.scarlet, .4, .95)];
/** 混凝土墙，朝 −t 的一面画满褪色的彩色涂鸦（旧奇点城）。both 是两面都画，txt 是夹在图案里的字 */
export function mural(p: Pen, L: number, H: number, seed: number, o: { both?: boolean; txt?: string; wire?: boolean } = {}): void {
  const m = p.f(), r = rng(seed * 53 + 7), n = Math.max(1, Math.round(L / 3)); for (let i = 0; i < n; i++) { const s = -L / 2 + L * (i + .5) / n, h = H * (.94 + r() * .1), w = L / n / 2; m.mat('plain', 'concrete_worn', jig(COL.raw, .8 + r() * .16), { seed: seed + i, wear: 1, green: .3 }); m.box(s, -.8, 0, w - .03, h, .16); if (p.lod > 2) m.box(s - w, -.8, 0, .12, h + .06, .24); }
  if (p.lod < 2 || m.far) { m.mat('plain', 'plaster', PAINT[seed % 7], { wear: 1 }); for (let i = 0; i < n; i += 2) { m.mat('plain', 'plaster', jig(PAINT[(seed + i) % 7], .8), { wear: 1 }); m.box(-L / 2 + L * (i + .5) / n, H * .2, -.17, L / n * .8, H * .8, .02); } return; }
  for (const e of o.both ? [-1, 1] : [-1]) { const z = e * .175, N: number[] = [0, 0, e], blob = (x: number, y: number, a: number, b: number, k: number, c: RGB, d: number, j = .16) => { const g = k * 6.28; m.mat('plain', 'plaster', c, { wear: 1, seed: seed + (d * 1e3 | 0) }); const v = Array.from({ length: k > 5 ? k : 9 }, (_, i, q = k > 5 ? k : 9) => { const u = i / q * TAU + g, R = 1 + (r() - .5) * j * 2; return [x + Math.cos(u) * a * R, Math.max(.12, Math.min(H - .08, y + Math.sin(u) * b * R)), z + e * d]; }); face(m, v, N); };
    for (let i = 0; i < L / 4; i++) blob(-L / 2 + 1.5 + r() * (L - 3), H * (.3 + r() * .4), 1.2 + r() * 1.6, .7 + r() * .8, 11, jig(PAINT[(seed + i * 3) % 7], .74), .004, .24);
    // 一排胖胖的字母：深色描边、亮色的芯
    let x = -L / 2 + 1.3 + r() * 1.5; while (x < L / 2 - 1.4) { const c = PAINT[(r() * 7) | 0], run = 3 + (r() * 4 | 0), y = H * (.42 + r() * .14), k = H * (.24 + r() * .07); for (let j = 0; j < run && x < L / 2 - 1.2; j++) { const a = .5 + r() * .28, dy = (r() - .5) * .3; blob(x, y + dy, a + .13, k + .13, 12, T.dark, .01, .1); blob(x, y + dy, a, k, 12, c, .018, .1); blob(x + (r() - .5) * .2, y + dy + (r() - .5) * k, a * .3, k * .24, 9, T.dark, .026, .1); if (r() < .6) { m.mat('plain', 'plaster', jig(c, .7), { wear: 1 }); m.quad([[x - a * .2, .14, z + e * .02], [x - a * .2 + .09, .14, z + e * .02], [x - a * .2 + .09, y + dy, z + e * .02], [x - a * .2, y + dy, z + e * .02]], N, [[0, 0], [1, 0], [1, 1], [0, 1]]); } x += a * 1.75; } x += 1.4 + r() * 3; } }
  if (o.wire) { m.mat('metal', 'rust', T.iron, { wear: 1 }); for (let i = 0; i <= n; i++) m.bar([-L / 2 + L * i / n, H, 0], [-L / 2 + L * i / n, H + .7, -.3], .05); for (const y of [.25, .5, .7]) m.bar([-L / 2, H + y, -y * .43], [L / 2, H + y, -y * .43], .02); if (p.lod > 2) for (let i = 0; i < L * 2; i++) { const s = -L / 2 + i / 2, a = i % 2 ? .2 : -.2; m.bar([s, H + .5 + a, -.2], [s + .5, H + .5 - a, -.2], .018); } }
  if (o.txt) sign(p.at(0, 0, 0, true), o.txt, H * .3, H * .42, { ink: PAINT[(seed + 4) % 7], t: -.22 });
}

/** 街面上的炮弹坑：路面掀掉一块，露出深色的土，边上翘着碎路面，四周散着土块。路面网格压不下去，所以坑底画成一圈圈往里变深的面 */
export const hit = (S: Site, s: number, t: number, R: number, seed: number, late = 0): void => S.put(s, t, seed * 1.7, R * 1.8, 1, p => {
  const m = p.f(), r = rng(seed * 29 + 3), n = p.lod > 2 ? 14 : 7, k = Array.from({ length: n }, () => .82 + r() * .36), at = (i: number, f: number, y: number) => { const a = i / n * TAU, d = R * k[i % n] * f; return [Math.cos(a) * d, p.h(Math.cos(a) * d, Math.sin(a) * d) + y, Math.sin(a) * d]; }, band = (f0: number, y0: number, f1: number, y1: number, c: RGB, lay: 'mud' | 'rubble' | 'dirt') => { m.mat('plain', lay, c, { seed, wear: .9, green: late * .8 }); for (let i = 0; i < n; i++) m.quad([at(i, f0, y0), at(i + 1, f0, y0), at(i + 1, f1, y1), at(i, f1, y1)], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); };
  band(1.5, .035, 1.05, .16, jig(T.mud, .8), 'dirt'); band(1.05, .16, .78, .09, jig(T.mud, .62), 'mud'); band(.78, .09, .4, .06, jig(T.mud, .42), 'mud'); band(.4, .06, .01, .055, jig(T.mud, .28), 'mud'); if (p.lod < 3) return;
  for (let i = 0; i < 9 + R * 3; i++) { const a = r() * TAU, d = R * (.9 + r() * r() * 1.5), w = r() * 3, q = .12 + r() * .3 * Math.min(1.6, R / 2); m.mat('plain', i % 3 ? 'concrete_worn' : 'asphalt', i % 3 ? COL.rub : COL.tar, { seed: i, wear: 1, green: late * .5 }); m.frameBox(Math.cos(a) * d, p.h(Math.cos(a) * d, Math.sin(a) * d) + q * .25, Math.sin(a) * d, Math.cos(w), Math.sin(w), q, q * .3 + .04, q * .7); }
});
