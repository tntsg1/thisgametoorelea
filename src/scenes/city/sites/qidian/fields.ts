// 城外的田。农庄时候（558–613）墙外是一小块一小块的庄稼和果园；614 烧地翻地，准备春耕；617 以后重新划成一样大小的长方块，沟渠和机耕路笔直，城西一直种到盆地边上。
// 写到的：墙外是果园和农田（575），614–617 烧地春耕，城外整片农田（728），城西是农业区，稻田一望无际（903）。
// 推测：田块的尺寸、除了稻子还种什么、水渠、防风林、农机站；902 年九月稻子黄，906 以后收完只剩稻茬。
import { M } from '../../city.ts';
import type { Era, Place } from '../../kit.ts';
import type { Box } from '../../poly.ts';
import { tree } from '../../roads.ts';
import { RoadCls, wn } from '../../site.ts';
import type { Layer } from '../../styles.ts';
import { bushes, trees, well } from '../../north/kit.ts';
import { tractor } from '../../farm.ts';
import { cart } from '../../life.ts';
import { celled } from '../cells.ts';
import { bin } from '../luoye/lib.ts';
import { people } from '../xizhou/folk.ts';
import { HUE, MC, Site, T as TT, jig, mx, rng, truck, type Mesh, type Pen, type P, type RGB } from '../haiya1/lib.ts';
import { BAND, STEEL, site } from './kit.ts';
import { ANG, BOX, DUST0, PLANTS, STATION, T, WALL, at, bank, boxD, cityD, dustD, far, grown, hwyD, line, mown, railD, rect, sdPoly, un, weightAt } from './plan.ts';
import { taken } from './build.ts';
import { grove, slumD } from './terrain.ts';

/** 每种地：远看的底色和垄沟色、垄距、近处植株的高、宽、贴图、颜色 */
interface Crop { c: RGB; d: RGB; s: number; h: number; w: number; tex?: Layer; tint?: RGB; ridge?: number }
const SOIL: RGB = mx(MC.soil, MC.sand, .16, .82), WET: RGB = mx(MC.soil, MC.graphite, .3, .72);
const RICE: RGB = mx(MC.straw, MC.hazard, .09), EAR = (k: number, v: number): RGB => mx(RICE, MC.olive, k, v);
const C = {
  green: { c: mx(MC.olive, MC.straw, .22, 1.04), d: mx(MC.olive, MC.soil, .3, .8), s: 1, h: .62, w: .9, tex: 'foliage', tint: mx(MC.olive, MC.straw, .2, 1.3) },
  gold: { c: EAR(.12, 1.16), d: EAR(.3, .98), s: 1, h: .82, w: 1, tex: 'foliage', tint: EAR(.08, 1.42) },
  stub: { c: mx(MC.straw, MC.sand, .34, 1), d: mx(MC.straw, MC.soil, .36, .92), s: 1.2, h: .2, w: .3, tex: 'foliage', tint: mx(MC.straw, MC.canvas, .4, 1.1) },
  veg: { c: mx(MC.olive, MC.ceramic, .16, 1.05), d: jig(SOIL, .84), s: .85, h: .28, w: .66, tex: 'leaf_a', tint: mx(MC.olive, MC.ceramic, .2, 1.22), ridge: .12 },
  bean: { c: mx(MC.olive, MC.soil, .22, .98), d: jig(SOIL, .8), s: .95, h: .55, w: .7, tex: 'leaf_b', tint: mx(MC.olive, MC.straw, .1, 1.15), ridge: .1 },
  wheat: { c: mx(MC.straw, MC.olive, .4, .95), d: mx(MC.straw, MC.soil, .45, .8), s: 1, h: .7, w: .95, tex: 'foliage', tint: mx(MC.straw, MC.olive, .3, 1.25) },
  cotton: { c: mx(MC.olive, MC.ceramic, .36, .96), d: jig(SOIL, .82), s: 1.1, h: .85, w: .85, tex: 'leaf_b', tint: mx(MC.olive, MC.ceramic, .1, 1.1), ridge: .1 },
  plow: { c: mx(MC.soil, MC.sand, .2, .84), d: mx(MC.soil, MC.graphite, .22, .72), s: 1.4, h: 0, w: 0, ridge: .16 },
  orchard: { c: mx(MC.olive, MC.straw, .18, .84), d: mx(MC.olive, MC.soil, .3, .74), s: 6, h: 0, w: 0 },
} satisfies Record<string, Crop>;
type Kind = keyof typeof C | 'yard';
interface Plot { s: number; t: number; g: number; a: number; b: number; p: P[]; c: P; k: Kind; seed: number }

/** 近处一小片庄稼：每垄两片张开的叶子长条，走近能看出一垄一垄 */
function tuft(p: Pen, q: Crop, A: number, B: number, seed: number): void {
  const near = p.lod > 2 && !p.m.far, step = near ? q.s : q.s * 3, len = near ? A * 2 / 4 : A, n = Math.round(A * 2 / len), r = rng(seed), m = p.f(), lf = p.lf; lf?.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a)); const k = q.ridge ?? 0;
  for (let t = -B + step / 2; t < B; t += step) for (let i = 0; i < n; i++) { const a = -A + i * len, b = a + len, y0 = p.h(a, t), y1 = p.h(b, t); if (near && k) { m.mat('plain', 'dirt', SOIL, { seed: seed + i & 255, wear: .8 }); for (const e of [1, -1]) m.quad([[a, y0 - .05, t + e * q.s * .4], [b, y1 - .05, t + e * q.s * .4], [b, y1 + k, t], [a, y0 + k, t]], [0, .85, e * .5], [[a, 0], [b, 0], [b, .5], [a, .5]], [.55, .55, .95, .95]); } if (!lf || !q.tex || r() < .015) continue;
    const h = q.h * (.86 + r() * .28), w = q.w * (near ? .5 : 1.15), off = r() * 3; lf.mat('leaf', q.tex, jig(q.tint!, .88 + r() * .24), { seed: r() * 255 | 0 }); for (const e of [1, -1]) lf.quad([[a, y0 + k, t], [b, y1 + k, t], [b, y1 + k + h, t + e * w], [a, y0 + k + h, t + e * w]], [0, .86, e * .5], [[off, 1], [off + len / .8, 1], [off + len / .8, .03], [off, .03]], [.5, .5, 1, 1]); }
  if (q === C.cotton && near) { m.mat('plain', 'plaster', HUE.white, { wear: .05 }); for (let i = 0; i < 90; i++) { const s = (r() * 2 - 1) * A, t = (Math.floor(r() * (2 * B / step)) + .5) * step - B + (r() - .5) * .5, y = p.h(s, t) + k + .4 + r() * .4; m.limb([[s, y - .05, t], [s, y, t], [s, y + .06, t]], [.03, .07, .02], 4, true); } }
}
const tyre = (m: Mesh, s: number, t: number, R: number, w: number, n: number): void => { m.mat('plain', 'asphalt', TT.dark, { wear: .3 }); m.limb([[s, R, t - w], [s, R, t + w]], [R, R], n, true); };
/** 收割机：前面一排拨禾轮和割台，驾驶室，粮箱，斜伸的卸粮筒，履带 */
export function combine(p: Pen, seed: number): void { const m = p.f(), c = seed % 2 ? BAND[1] : BAND[2]; m.mat('metal', 'concrete', c, { wear: .25, seed }); m.box(-.8, 1.1, 0, 2.6, 3, 1.25, { bottom: true }); m.box(-.4, 3, 0, 1.6, 3.7, 1.15); m.mat('plain', 'concrete', HUE.glass); m.box(2.3, 1.9, 0, .75, 3.5, .9, { bottom: true }); m.mat('metal', 'concrete', HUE.white); m.box(2.3, 3.5, 0, .9, 3.66, 1.05, { bottom: true }); m.mat('metal', 'concrete', c, { wear: .3 }); m.bar([2.6, 1.3, 0], [4.3, .5, 0], .8, .4); m.box(4.6, .15, 0, .5, .8, 2.9, { bottom: true }); m.bar([-1.2, 3.6, 1.1], [-2.6, 4.2, 4], .3); m.mat('metal', 'rust', STEEL, { wear: .4 }); const n = p.lod > 1 ? 6 : 3; for (let i = 0; i < n; i++) { const a = i / n * 6.283; m.bar([5.3 + Math.cos(a) * .55, .85 + Math.sin(a) * .55, -2.8], [5.3 + Math.cos(a) * .55, .85 + Math.sin(a) * .55, 2.8], .06); } for (const e of [-1, 1]) { m.mat('plain', 'asphalt', TT.dark, { wear: .4 }); m.box(-.4, .1, e * 1.05, 2, .95, .28, { bottom: true }); tyre(m, 1.6, e * 1.05, .5, .3, p.lod > 1 ? 12 : 6); tyre(m, -2.4, e * 1.05, .5, .3, p.lod > 1 ? 12 : 6); } }
/** 农机站：两座棚、粮囤、水塔、停着的拖拉机 */
function yard(e: Era, q: Plot, ch: number): void { const S = site(e, q.s, q.t), seed = q.seed; S.area(rect(-56, -31, 56, 31), mx(MC.concrete, MC.sand, .4, .92), .95); S.bld(-22, -14, 22, 8, 5.6, M.Shed, 'shed', 'corrugated', HUE.white, { roof: 'corrugated', rtint: BAND[seed % 4], lit: .5, wear: .15, green: 0, seed }); S.bld(28, -16, 14, 6, 3.6, M.House, 'house', 'plaster', mx(MC.ceramic, MC.sand, .3), { roof: 'corrugated', rtint: BAND[seed % 4], lit: .7, wear: .1, green: 0, seed: seed + 1 & 65535 }); for (let i = 0; i < 3; i++) S.put(-30 + i * 11, 16, 0, 5, 1, p => bin(p, 4, 7, seed + i & 63)); S.put(20, 8, .3, 4, 2, p => tractor(p.f(), 1)); S.put(28, 12, -.2, 4, 2, p => tractor(p.f(), 2)); if (ch >= T.line) S.put(8, 6, 1.4, 5, 2, p => combine(p, seed)); trees(S, [[-46, 24, 7], [46, 24, 8], [46, -24, 7], [-46, -24, 6]], seed); people(S, [[4, 0, 5, 16, 'worker'], [30, -6, 1, 3, 'droid']], seed & 255); }

// ───────── 617 以后：一样大小的长方块 ─────────
const DS = 244, DT = 70;
/** 田开到哪儿：往西最远 */
const reach = (ch: number): number => ch < T.second ? 1900 : ch < T.line ? 2500 : ch < T.big ? 3000 : ch < T.city ? 3500 : 4000;
/** 路、铁路、厂区、车站不种 */
const shut = (s: number, t: number): boolean => { const [x, z] = at(s, t); return weightAt(x, z) < 1 || bank(x, z) || hwyD(x, z) < 20 || railD(x, z) < 34 || boxD(PLANTS, s, t) < 26 || boxD(STATION, s, t) < 40; };
const kindOf = (s: number, t: number, seed: number): Kind => { const i = Math.floor((s + 9000) / DS / 3), j = Math.floor((t + 9000) / DT / 6), h = rng(i * 131 + j * 17 + 5)(); if (s < -900) return h < .86 ? 'gold' : h < .93 ? 'veg' : 'bean'; if (t < -900) return h < .3 ? 'orchard' : h < .55 ? 'veg' : h < .75 ? 'bean' : 'wheat'; if (s > 2150) return h < .34 ? 'cotton' : h < .55 ? 'wheat' : h < .8 ? 'orchard' : 'gold'; return h < .45 ? 'gold' : h < .7 ? 'veg' : h < .85 ? 'orchard' : 'cotton'; };
let NEW: WeakRef<Plot[]> | undefined;
/** 各章共用的田块；碰到路的切成两半再试，尽量贴着路 */
function grid(): Plot[] {
  const had = NEW?.deref(); if (had) return had; const o: Plot[] = []; const add = (s: number, t: number, a: number, b: number, d: number, seed: number): void => { const q = [[-a, -b], [a, -b], [a, b], [-a, b], [0, 0], [0, -b], [0, b], [-a / 2, 0], [a / 2, 0]], bad = q.filter(v => shut(s + v[0], t + v[1])).length; if (!bad && d < 1 && Math.abs(cityD(s, t, 9e9)) < 190 || !bad && d === 1 && a > 50 && Math.abs(cityD(s, t, 9e9)) < 110) { add(s - a / 2 - .8, t, a / 2 - .8, b, d + 1, seed); add(s + a / 2 + .8, t, a / 2 - .8, b, d + 1, seed + 3 & 65535); return; } if (!bad && d < 1 && seed % 97 === 7) { const p = line(rect(s - a, t - b, s - 6, t + b)); o.push({ s: s - a / 2 - 3, t, g: 0, a: a / 2 - 3, b, p, c: at(s - a / 2 - 3, t), k: 'yard', seed }); add(s + a / 2 + .8, t, a / 2 - .8, b, 2, seed + 3 & 65535); return; } if (bad) { if (d < 2 && bad < 9) { add(s - a / 2 - .8, t, a / 2 - .8, b, d + 1, seed); add(s + a / 2 + .8, t, a / 2 - .8, b, d + 1, seed + 3 & 65535); } return; } o.push({ s, t, g: 0, a, b, p: line(rect(s - a, t - b, s + a, t + b)), c: at(s, t), k: kindOf(s, t, seed), seed }); };
  for (let i = -26; i < 20; i++) for (let j = -58; j < 64; j++) { const s = i * DS + DS / 2 + (i & 1 ? -2 : 2), t = j * DT + DT / 2 + ((j & 3) - 1.5) * -1.6; if (far(s, t) > 4300) continue; add(s, t, DS / 2 - 3.4, DT / 2 - 2.6, 0, (i + 40) * 331 + (j + 70) * 7 & 65535); } NEW = new WeakRef(o); return o;
}
const crossing = (b: Box, sec: Box, m: number): boolean => b.x1 > sec.x0 - m && b.x0 < sec.x1 + m && b.z1 > sec.z0 - m && b.z0 < sec.z1 + m;
const boxOf = (p: P[]): Box => ({ x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) });
const look = (k: Kind, ch: number, seed: number): Crop => { if (k === 'yard') return C.plow; if (k !== 'gold') return C[k]; if (ch >= T.reap) return C.stub; if (ch >= T.gold) return seed % 29 === 4 ? C.stub : C.gold; return C.green; };
/** 近处的一块地：按三四十米一片画庄稼；果树每片十几棵 */
function near(S: Site, q: Plot, c: Crop, sec: Box): void {
  const nx = Math.max(1, Math.round(q.a * 2 / 40)), nz = Math.max(1, Math.round(q.b * 2 / 34)), A = q.a / nx, B = q.b / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const s = -q.a + (2 * i + 1) * A, t = -q.b + (2 * j + 1) * B, w = S.w(s, t); if (w[0] < sec.x0 || w[0] >= sec.x1 || w[1] < sec.z0 || w[1] >= sec.z1) continue; S.put(s, t, 0, Math.hypot(A, B), 2, p => tuft(p, c, A, B, q.seed + i * 13 + j * 5)); }
}
/** 果树：远一点也看得到，四十米一片，用到才算 */
function orchard(S: Site, q: Plot, h: number): void { const nx = Math.max(1, Math.round(q.a * 2 / 40)), nz = Math.max(1, Math.round(q.b * 2 / 34)), A = q.a / nx, B = q.b / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) S.put(-q.a + (2 * i + 1) * A, -q.b + (2 * j + 1) * B, 0, Math.hypot(A, B), 1, p => { const r = rng(q.seed * 3 + i * 7 + j); for (let s = -A + 3; s < A; s += 6.4) for (let t = -B + 3; t < B; t += 6.4) { const v = p.w(s + r() - .5, t + r() - .5), k = r(); if (k < .06 || p.lod < 1.6 && k < .5) continue; tree(p.m, p.lf, v[0], p.gy(v[0], v[1]), v[1], h * (.8 + k * .4), rng(q.seed + k * 900 | 0), p.lod); } }); }
/** 两行田中间的水渠：混凝土槽、水 */
const canal = (p: Pen, L: number): void => { const m = p.f(), y0 = p.h(-L, 0), y1 = p.h(L, 0), Y = Math.min(y0, y1); m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.ceramic, .2, .9), { wear: .4, green: .1 }); for (const e of [-1, 1]) m.box(0, Y - .5, e * .95, L, Math.max(y0, y1) + .22, .12); m.mat('plain', 'concrete', mx(MC.olive, MC.vaultBlue, .45, .4), { wear: .05 }); m.flat(-L, -.84, L, .84, Y + .06); };
function newFields(ch: number, e: Era, sec?: Box): void {
  if (ch < T.square) return; const R = reach(ch), G = grown(ch), S = site(e), cx = sec ? (sec.x0 + sec.x1) / 2 : 0, cz = sec ? (sec.z0 + sec.z1) / 2 : 0; for (const q of grid()) {
    if (sec && (Math.abs(q.c[0] - cx) > 420 || Math.abs(q.c[1] - cz) > 420)) continue; if (far(q.s, q.t) > R || [[0, 0], [-q.a, -q.b], [q.a, -q.b], [q.a, q.b], [-q.a, q.b]].some(v => cityD(q.s + v[0], q.t + v[1], G) < 24)) continue;
    const cut = ch >= T.gold ? mown(q.s, q.t) : 0, c = cut ? cut > 1 || ch >= T.reap ? C.stub : C.gold : look(q.k, ch, q.seed), J = site(e, q.s, q.t), kind = cut ? 'gold' : q.k; if (kind === 'yard') { yard(e, q, ch); continue; } if (!sec) { const v = 1 + .07 * wn(q.s, q.t, 900, 73) + (q.seed % 7 - 3) * .012; e.areas.push({ p: q.p, c: jig(c.c, v), a: .96, rows: { u: [Math.cos(ANG), Math.sin(ANG)], s: c.s * 1.6, c: jig(c.d, v), o: q.c } }); if (kind === 'orchard') orchard(J, q, 4.2); if (!cut && c === C.gold && q.seed % 17 === 5) { J.put(q.a * .3, 0, 0, 6, 1, p => combine(p, q.seed)); J.put(q.a * .3 - 4, 7, 0, 5, 1, p => truck(p, { kind: 'cargo', c: HUE.union, load: 'sacks' as never, seed: q.seed & 255 })); } continue; }
    if (kind !== 'orchard') near(J, q, c, sec); if (q.seed % 9 === 2) people(J, [[0, 0, q.seed % 2 ? 4 : 2, q.a * .7, q.seed % 5 ? 'worker' : 'droid']], q.seed & 255); if (Math.floor((q.t + 7000) / DT) % 4 === 0) for (const s of [-.5, .5]) J.put(s * q.a, -q.b - 2.3, 0, q.a * .55, 2, p => canal(p, q.a / 2 + 1.7));
  }
  if (sec) return; /* 机耕路：每两块田一条南北向的，每八行一条东西向的；路边种一排防风林 */ const ok = (s: number, t: number): boolean => { const [x, z] = at(s, t); return far(s, t) < R - 20 && cityD(s, t, G) > 6 && weightAt(x, z) >= 1 && !bank(x, z) && railD(x, z) > 14 && boxD(PLANTS, s, t) > 6 && boxD(STATION, s, t) > 10; };
  const lane = (f: (u: number) => P, u0: number, u1: number, tall: boolean, seed: number): void => { let a: number | undefined; const end = (b: number): void => { if (a !== undefined && b - a > 90) { S.street([f(a), f(b)], 2.1, RoadCls.Dirt, { flat: true, lamps: false, h0: 0, h1: 0 }); if (tall) for (let u = a + 30; u < b - 20; u += 60) { const c = f(u), d = f(u + 1), g = Math.atan2(d[1] - c[1], d[0] - c[0]), k = seed * 97 + Math.round(u); S.put(c[0], c[1], g, 31, 1, p => { const r = rng(k); for (let i = 0; i < 5; i++) { const v = p.w(-24 + i * 12 + r() * 3, 3.6); if (p.lod < 1.5 && i % 2) continue; tree(p.m, p.lf, v[0], p.gy(v[0], v[1]), v[1], 8 + r() * 3, rng(k + i), p.lod); } }); } } a = undefined; }; for (let u = u0; u <= u1; u += 20) { const [s, t] = f(u); if (ok(s, t)) a ??= u; else end(u - 20); } end(u1); };
  for (let i = -26; i < 20; i += 2) lane(u => [i * DS, u], -4000, 4400, i % 4 === 0, i + 40); for (let j = -56; j < 64; j += 8) lane(u => [u, j * DT], -6200, 4600, (j & 15) === 0, j + 300);
}

// ───────── 农庄时候：小块的庄稼和果园 ─────────
let OLD: WeakRef<Plot[]> | undefined;
function patchwork(): Plot[] {
  const had = OLD?.deref(); if (had) return had; const o: Plot[] = []; for (let row = 0; row < 100; row++) { const r = rng(row * 197 + 558), b = 11 + r() * 13, t0 = -2560 + row * 57 + r() * 6; let s = -3300 + r() * 70; while (s < 2600) { const a = 28 + r() * 52, cs = s + a; s += a * 2 + (r() < .2 ? 8 : 2.6); const g = .16 * wn(cs, t0, 1100, 81), t = t0 + 80 * wn(cs, t0, 1300, 82), W = (x: number, y: number): P => [cs + Math.cos(g) * x - Math.sin(g) * y, t + Math.sin(g) * x + Math.cos(g) * y], p0 = [W(-a, -b), W(a - r() * 3, -b + r() * 2), W(a, b), W(-a + r() * 3, b - r() * 2)], d = Math.hypot((cs + 350) / 1.18, (t - 180 - .22 * cs) / .8) + 620 * wn(cs, t, 1150, 83) + 170 * wn(cs, t, 300, 84), seed = row * 211 + Math.round(cs + 4000) & 65535, k = r(); if (d > 2150) continue;
    if ([...p0, [cs, t] as P].some(([S, U]) => { const [x, z] = at(S, U); return sdPoly(WALL, S, U) < 50 || hwyD(x, z) < 9 || dustD(x, z) < 8 || slumD(S, U) < 4 || grove(S, U) > .05 || weightAt(x, z) < 1 || bank(x, z); })) continue; const fruit = wn(cs, t, 520, 85) > .12; o.push({ s: cs, t, g, a, b, p: line(p0), c: at(cs, t), k: fruit ? 'orchard' : k < .3 ? 'veg' : k < .55 ? 'wheat' : k < .75 ? 'bean' : k < .9 ? 'green' : 'plow', seed }); } } OLD = new WeakRef(o); return o;
}
function oldFields(ch: number, e: Era, sec?: Box): void {
  if (ch < T.farm || ch >= T.square) return; const bare = ch >= T.name; for (const q of patchwork()) { if (ch >= T.build && [[0, 0], [-q.a, -q.b], [q.a, -q.b], [q.a, q.b], [-q.a, q.b]].some(v => taken(q.s + v[0], q.t + v[1], ch, 8)) || ch >= T.rail && (railD(q.c[0], q.c[1]) < q.a + 12 || boxD(STATION, q.s, q.t) < q.a)) continue; if (sec && !crossing(boxOf(q.p), sec, 2)) continue; const S = new Site(e, q.c, ANG + q.g), keep = q.k === 'orchard', c = bare && !keep ? C.plow : C[q.k as keyof typeof C], u: P = [Math.cos(ANG + q.g), Math.sin(ANG + q.g)];
    if (sec) { if (!keep) near(S, q, c, sec); continue; } const v = .9 + q.seed % 23 * .01; e.areas.push({ p: q.p, c: jig(c.c, v), a: .93, rows: { u, s: c.s * 1.5, c: jig(c.d, v), o: q.c } }); if (keep) orchard(S, q, 3.8); else if (q.seed % 9 === 2) bushes(S, 0, q.b + 1, q.a * .6, 7, q.seed & 255, .5, .6); if (q.seed % 7 === 0) people(S, [[0, 0, bare ? 8 : 5, q.a * .8, 'worker']], q.seed & 255); if (bare && q.seed % 19 === 3) S.put(0, 0, 0, 4, 1, p => tractor(p.f(), q.seed & 3));
    if (!bare && q.seed % 31 === 7 && q.a > 32) { S.area(rect(-13, -8, 13, 8), SOIL, .9); S.bld(-3, 0, 4.6, 3, 3.1, M.House, 'house', 'plaster', mx(MC.soil, MC.sand, .6), { roof: 'roof_tile', rtint: mx(MC.graphite, MC.rust, .4), lit: .5, wear: .3, green: .05, seed: q.seed }); S.bld(7, 1, 2.6, 2.2, 2.4, M.House, 'plain', 'bark', TT.plank, { roof: 'corrugated', rtint: HUE.zinc, lit: 0, wear: .3, seed: q.seed ^ 7 }); S.put(3, -6, 0, 2, 2, p => well(p)); } else if (q.seed % 37 === 4) S.put(0, q.b + 2, 0, 3, 2, p => cart(p, q.seed & 255)); }
}
const ALL = rect(BOX[0], BOX[1], BOX[2], BOX[3]);
export const fields: Place[] = [celled('qd:old_field', ALL, [T.farm, T.name, T.build, T.rail, T.square], T.farm, oldFields, () => {}), celled('qd:field', ALL, [T.square, T.second, T.line, T.big, T.city, T.gold, T.reap], T.square, newFields, () => {})];
void DUST0; void WET; void un;
