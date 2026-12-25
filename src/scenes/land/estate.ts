// 海涯公路边的种植园、铁路边的哨站、被拦停的列车。
// 依据：铁塔组织的聚居地后来成了互不来往的种植园，信号塔被拆掉熔了（584）；601–801 在菌毯里荒着，803 以后有人回来种地；铁路每隔几十公里一座哨站，威兰特人承包巡逻（909）；北边十公里处居民拦车（910）。
// 位置由 world/routes.ts 量过地面后挑出来；布局、房子、作物都是推测。
import { clamp, hash3, mix, rng, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import type { RGB } from '../city/city.ts';
import type { Mesh } from '../city/mesh.ts';
import { T as K, Pen, board, container, crate, fire, flag, glow, jig, lampPost, lattice, laundry, oil, sandbags, slat, tent, tower, truck, well, woodpile } from '../city/north/kit.ts';
import { C as MC, mx } from '../city/pal.ts';
import type { StyName } from '../city/styles.ts';
import { vehicle } from './cars.ts';
import { nz, type Link } from './links.ts';
import { CAMP } from './oldbridge.ts';
import type { Stop } from './plan.ts';

/** 0 有人种 1 荒废 2 复耕 */ export type Phase = 0 | 1 | 2;
const GONE = 598, BACK = [806, 830, 860, 900];
/** 这一处从哪一章起重新有人种 */ export const back = (l: Link, t: Stop): number => BACK[Math.floor(hash3(t.k, l.seed, 31) * 3.999)];
export const phase = (l: Link, t: Stop, ch: number): Phase => ch < GONE ? 0 : ch < back(l, t) ? 1 : 2;
/** 种植园在哪几章变样子 */ export const turns = (l: Link, t: Stop): number[] => t.kind === 'estate' ? [GONE, back(l, t)] : t.kind === 'halt' ? [910, 912] : t.kind === 'head' || t.kind === 'nest' ? [...CAMP] : [];

// ───────── 布局 ─────────
// 局部坐标：原点在路边正对这一处中点，s 沿路，t 往外。院子 s ±56、t 28–102，两边和后面是地
export const YARD = { s: 56, a: 28, b: 102 } as const;
type Kind = 'house' | 'shed' | 'barn' | 'store' | 'tank' | 'well' | 'base';
export interface Piece { kind: Kind; s: number; t: number; da: number; w: number; d: number; seed: number }
/** 一块地：[s0, s1, t0, t1]，作物 0 甘蔗 1 菜 2 薯 */ export interface Field { r: [number, number, number, number]; crop: 0 | 1 | 2; seed: number }
export interface Farm { gate: number; pieces: Piece[]; fields: Field[] }
const FM = new Map<string, Farm>();
export function farm(l: Link, q: Stop): Farm {
  const id = l.id + q.k; let f = FM.get(id); if (f) return f; const h = (i: number) => hash3(i, q.k * 13 + 5, l.seed), P: Piece[] = [], add = (kind: Kind, s: number, t: number, w: number, d: number, da = 0) => P.push({ kind, s, t, da: da + (h(P.length + 40) - .5) * .05, w, d, seed: Math.floor(h(P.length + 80) * 9999) }), e = h(1) < .5 ? 1 : -1;
  add('house', e * 26, 88, 8.2, 4.6); add('barn', -e * 32, 84, 12, 4.4); add('barn', -e * 32, 68, 12, 4.4); add('store', e * 4, 90, 6, 4); add('tank', e * 46, 66, 2, 2); add('well', e * 14, 66, 1.2, 1.2); const n = 5 + Math.floor(h(2) * 2); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) if (h(10 + k * 9 + i) > .1) add('shed', -50 + i * 8.6 + (e > 0 ? 0 : 100 - (n - 1) * 8.6), 40 + k * 11, 3.1, 2.1, k ? Math.PI : 0);
  add('base', e * 74, 92, 3.4, 3.4, .3); const c = (i: number) => Math.floor(h(20 + i) * 3) as 0 | 1 | 2;
  const F: Field[] = [{ r: [-122, -64, 10, 62], crop: c(0), seed: 3 }, { r: [-122, -64, 68, 118], crop: c(1), seed: 5 }, { r: [64, 122, 10, 62], crop: c(2), seed: 7 }, { r: [-54, -8, 6, 24], crop: 1, seed: 9 }, { r: [10, 54, 6, 24], crop: c(3), seed: 11 }]; if (e < 0) F[1] = { ...F[1], r: [64, 122, 68, 118] };
  FM.set(id, f = { gate: (h(3) - .5) * 6, pieces: P, fields: F }); return f;
}
const DIRT = 5;
const box = (x: number, y: number, r: readonly number[]) => Math.max(r[0] - x, x - r[1], r[2] - y, y - r[3]);
/** 改地面的植被和材质。s、t 是上面说的局部坐标 */
export function till(l: Link, q: Stop, ch: number, s: number, t: number, g: GroundX): void {
  const f = farm(l, q), p = phase(l, q, ch), live = p !== 1, det = g.detail ?? 4, n = nz(s / 9 + q.k, t / 9, 141) - .5; if (g.water > -1e8 && g.water > g.h) return;
  const set = (surf: number, w: number, veg: number) => { const k = Math.min(1, w); g.veg *= mix(1, veg, k); if (k > .04 && g.surfW < k) { g.surf = surf; g.surfW = k; } };
  // 地：种着的时候是翻过的土，荒了以后长回草和灌木，只比林子稀一点
  for (const e of f.fields) { const d = box(s, t, e.r) + n * 2; if (d < 2 + det * .5) { const w = 1 - smooth(-1 - det * .3, 1 + det * .5, d); if (live) set(DIRT, w * .92, .04); else g.veg *= 1 - w * .35; } }
  { const d = box(s, t, [-YARD.s, YARD.s, YARD.a, YARD.b]) + n * 3; if (d < 5 + det * .5) { const w = 1 - smooth(-3, 3 + det * .5, d), foot = clamp(.34 + (nz(s / 13, t / 13, 142) - .5) * 1.3); g.veg *= 1 - w * (live ? .97 : .62); if (live && g.surfW < w * foot) { g.surf = DIRT; g.surfW = w * foot; } } }
  // 门口的土路接到公路上；院里踩实的小道
  { const lane = Math.abs(s - f.gate) - 2.2 + n * 1.2; if (t < 72 && lane < 2) set(DIRT, (1 - smooth(-.6, 1.6, lane)) * (live ? .95 : .4), live ? 0 : .5); }
  for (const e of f.pieces) { const d = Math.max(Math.abs(s - e.s) - e.w, Math.abs(t - e.t) - e.d); if (d < 5) { const w = 1 - smooth(1, 5, d); g.veg *= d < 1.5 ? .02 : 1 - .6 * w; if (g.surfW < w * .5) { g.surf = DIRT; g.surfW = w * .5; } } }
}

/** 田块和院子的贴图：作物的模型只在近处画，远处靠这一层看出是地。o 是 plot() 给的原点和朝向，px 是每米几个像素 */
export function paint(l: Link, q: Stop, ch: number, o: { x: number; z: number; a: number }, g: OffscreenCanvasRenderingContext2D, px: number): void {
  const f = farm(l, q), ph = phase(l, q, ch); if (ph === 1) return; const css = (c: RGB, a: number) => `rgba(${c.map(v => Math.round(clamp(v) * 255)).join()},${a})`; g.save(); g.translate(o.x, o.z); g.rotate(o.a);
  f.fields.forEach((e, k) => {
    const [s0, s1, t0, t1] = e.r, idle = ph === 2 && hash3(k, q.k, l.seed + 9) < .22, c = idle ? mx(MC.soil, MC.sand, .2, .82) : jig(CANE[e.crop], .92), w = 6; // 一条条画，颜色深浅不一，边上参差
    for (let s = s0; s < s1 - .1; s += w) { const h = hash3(Math.round(s), k, q.k), h2 = hash3(Math.round(s), k + 5, q.k); g.fillStyle = css(jig(c, .86 + h * .28), idle ? .7 : .86); g.fillRect(s, t0 + h * 1.6, Math.min(w, s1 - s) + .05, t1 - t0 - h * 1.6 - h2 * 1.8); }
    if (px > .5) { const gap = e.crop ? 1.9 : 2.3; g.strokeStyle = css(mx(MC.soil, MC.asphalt, .3, .62), Math.min(.6, (px - .5) * .8)); g.lineWidth = .55; g.beginPath(); for (let s = s0 + 1 + gap / 2; s < s1 - 1; s += gap) { g.moveTo(s, t0 + 1.4); g.lineTo(s, t1 - 1.4); } g.stroke(); }
  }); g.restore();
}

// ───────── 模型 ─────────
export type HutFn = (p: Pen, w: number, d: number, h: number, fl: number, seed: number, o?: { sty?: StyName; c?: RGB; gable?: boolean; keep?: number; foot?: number }) => void;
const TIN = mx(MC.alloy, MC.concrete, .3, .95), LIME = mx(MC.ceramic, MC.sand, .3), WOOD = mx(MC.soil, MC.concrete, .42, .92), CANE: RGB[] = [[.30, .36, .13], [.20, .33, .12], [.23, .30, .14]];
/** p0 的原点在路边中点；gy 按量过的格点插值，所以每样东西各自落在地上 */
export function estate(p0: Pen, l: Link, q: Stop, ch: number, hut: HutFn): void {
  const m = p0.m, f = farm(l, q), ph = phase(l, q, ch), live = ph !== 1, near = p0.lod > 1, r = rng(q.k * 577 + l.seed);
  /** 房基：取四角最高处，基础伸到最低处以下 */
  const seat = (e: { s: number; t: number; da: number; w: number; d: number }): [Pen, number] => { const h = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => p0.h(e.s + a * e.w, e.t + b * e.d)), y = Math.max(...h) + .05, w = p0.w(e.s, e.t); return [new Pen(m, undefined, p0.lod, p0.gy, w[0], w[1], p0.a + e.da, p0.y + y), y - Math.min(...h) + .5]; };
  for (const e of f.pieces) {
    const [p, foot] = seat(e), h = hash3(e.seed, 3, 7), keep = live ? 1 : h < .45 ? 1 : .25 + h * .5; if (ph === 2 && e.kind === 'shed' && h > .72) { hut(p, e.w, e.d, 2.5, 1, e.seed, { sty: 'shack', keep: .3, foot }); continue; }
    if (e.kind === 'shed') hut(p, e.w, e.d, 2.5, 1, e.seed, { sty: 'shack', gable: true, keep, foot, c: jig(mx(MC.canvas, MC.soil, .4), .85 + h * .35) });
    else if (e.kind === 'store') hut(p, e.w, e.d, 3.6, 1, e.seed, { sty: 'house', gable: true, keep, foot, c: jig(MC.rust, .9) });
    else if (e.kind === 'house') house(p, e.w, e.d, foot, live, ph, hut, e.seed);
    else if (e.kind === 'barn') barn(p, e.w, e.d, foot, live, keep, e.seed);
    else if (e.kind === 'tank') tank(p, live); else if (e.kind === 'well') well(p); else base(p, e.seed);
  }
  fences(p0, f, live, r); if (live) crops(p0, f, ph, l, q);
  { const p = p0.at(f.gate, YARD.a - 1); p.f(); m.mat('plain', 'bark', WOOD, { seed: 3, wear: .9, green: live ? .1 : .5 }); for (const e of [-1, 1]) m.bar([e * 2.9, -.6, 0], [e * 2.9, 3.6, 0], .28); if (live || q.k % 2) { m.bar([-3.5, 3.5, 0], [3.5, 3.5, 0], .22, .26); m.mat('plain', 'bark', jig(WOOD, 1.2), { seed: 5, wear: .8 }); m.box(0, 2.6, 0, 1.7, 3.3, .05, { bottom: true }); } }
  if (!near) return;
  // 院里的零碎：有人住的时候才有
  if (live) { const e = f.pieces[0].s > 0 ? 1 : -1; laundry(p0.at(-e * 20, 46, .2), 7, q.k); laundry(p0.at(-e * 38, 46, -.1), 6, q.k + 3); fire(p0.at(-e * 6, 58), ph === 0 || ch % 2 === 0, true, q.k); woodpile(p0.at(e * 12, 96), 3.4, 1.4, q.k); const c = p0.at(e * 8, 82, .4).f(); for (let i = 0; i < 4; i++) crate(c, i * 1.2 - 1.8, (i % 2) * .9, .5, .6 + (i % 3) * .15, .42, K.plank, 0, i); oil(c, 3.4, .4, K.blue, 5); oil(c, 4.1, .6, K.rust, 6); }
  if (ph === 2) { truck(p0.at(f.gate + 7, 46, 1.4), { c: [K.olive, K.khaki, K.white][q.k % 3], load: q.k % 2 ? 'crates' : 'none', seed: 3 + q.k, lights: false }); lampPost(p0.at(f.gate - 5, 36, 0), 5, true, true); lampPost(p0.at(f.pieces[0].s * .5, 74, 2), 5, true, true); board(p0.at(f.gate + 5.5, 24, Math.PI), { w: 1.3, h: .9, seed: q.k, lines: 3 }); }
}
/** 主屋：两层，朝院子一面有两层外廊 */
export function house(p: Pen, w: number, d: number, foot: number, live: boolean, ph: Phase, hut: HutFn, seed: number) {
  const { m } = p, keep = live ? 1 : .62; hut(p, w, d, 3.2, 2, seed, { sty: 'house', gable: true, keep, foot, c: jig(LIME, .92 + (seed % 9) * .015) }); if (!live && seed % 3 === 0) return; p.f(); const D = d + 2.3, wear = live ? .6 : 1;
  m.mat('plain', 'concrete_worn', K.conc, { seed, wear, green: live ? .1 : .4 }); m.box(0, -foot, -d - 1.2, w + .3, .16, 1.3); m.mat('plain', 'bark', jig(WOOD, 1.1), { seed: seed + 1, wear }); m.box(0, 3.25, -d - 1.2, w + .2, 3.42, 1.25, { bottom: true });
  const n = p.lod > 1 ? 5 : 3; for (let i = 0; i <= n; i++) { const s = mix(-w, w, i / n); m.bar([s, .1, -D], [s, 6.2, -D], .17); } m.bar([-w, 4.35, -D], [w, 4.35, -D], .08); if (p.lod > 1) for (let i = 0; i <= 26; i++) { const s = mix(-w, w, i / 26); m.bar([s, 3.42, -D], [s, 4.35, -D], .035); }
  m.mat('plain', 'corrugated', ph === 2 ? TIN : mx(TIN, MC.rust, live ? .35 : .7), { seed, wear }); for (const f of [1, -1]) m.quad([[-w - .4, 6.75 - (f < 0 ? .04 : 0), -d - .1], [w + .4, 6.75 - (f < 0 ? .04 : 0), -d - .1], [w + .4, 6.15 - (f < 0 ? .04 : 0), -D - .5], [-w - .4, 6.15 - (f < 0 ? .04 : 0), -D - .5]], [0, .97 * f, -.24 * f], [[0, 0], [2 * w, 0], [2 * w, 2.6], [0, 2.6]], f < 0 ? .5 : 1);
  if (live) for (const s of [-w * .55, w * .55]) glow(m, s, 2.75, -d - 1.2, .09, .16, .09, .9);
}
/** 晾棚：木柱、铁皮顶，四面敞着，里面一排排挂着叶子 */
export function barn(p: Pen, w: number, d: number, foot: number, live: boolean, keep: number, seed: number) {
  const m = p.f(), n = 6, H = 3.6, R = 1.9, wear = live ? .7 : 1; m.mat('plain', 'bark', WOOD, { seed, wear, green: live ? .1 : .4 }); for (let i = 0; i <= n; i++) for (const e of [-1, 0, 1]) { const s = mix(-w, w, i / n), top = H + (e ? 0 : R); m.bar([s, -foot, e * d], [s + (live ? 0 : nz(i, e + seed, 9) - .5), top, e * d], .2); } for (const e of [-1, 0, 1]) m.bar([-w, H + (e ? 0 : R), e * d], [w, H + (e ? 0 : R), e * d], .14); if (p.lod > 1) for (let i = 0; i <= n; i++) { const s = mix(-w, w, i / n); for (const e of [-1, 1]) m.bar([s, H, e * d], [s, H + R, 0], .1); m.bar([s, H - .1, -d], [s, H - .1, d], .1); }
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) { if (keep < 1 && hash3(i, e + 2, seed) > keep) continue; const a = mix(-w, w, i / n) - (i ? .06 : .5), b = mix(-w, w, (i + 1) / n) + (i === n - 1 ? .5 : .06), E = d + .8, y1 = H + R + .1, y0 = H - R * .8 / d + .1, L = Math.hypot(E, y1 - y0), N = [0, E / L, e * (y1 - y0) / L]; m.mat('plain', 'corrugated', jig(mx(TIN, MC.rust, live ? .25 + hash3(i, e, seed) * .35 : .6 + hash3(i, e, seed) * .4), .95), { seed: seed + i, wear }); for (const f of [1, -1]) m.quad([[a, y1 - (f < 0 ? .04 : 0), 0], [b, y1 - (f < 0 ? .04 : 0), 0], [b, y0 - (f < 0 ? .04 : 0), e * E], [a, y0 - (f < 0 ? .04 : 0), e * E]], N.map(v => v * f), [[a, 0], [b, 0], [b, L], [a, L]], f < 0 ? .45 : 1); }
  if (live && p.lod > 1) for (let k = 0; k < 4; k++) { m.mat('plain', 'grass', jig([.34, .24, .10], .8 + k * .12), { seed: seed + k, wear: .9 }); const t = mix(-d * .72, d * .72, k / 3); m.box(0, 1.25, t, w * .94, 3.2, .16, { bottom: true }); }
}
export function tank(p: Pen, live: boolean) {
  const m = p.f(), n = p.lod > 1 ? 16 : 8, c = mx(K.steel, MC.rust, live ? .35 : .75); if (!live) m.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a), .07, p.a + 1); m.mat('metal', 'rust', c, { seed: 5, wear: .8 }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.bar([a * 1.5, -1, b * 1.5], [a * 1.15, 6, b * 1.15], .16); if (p.lod > 1) for (const y of [0, 3]) for (const e of [-1, 1]) { m.bar([-1.4, y + .2, e * 1.4], [1.3, y + 2.9, e * 1.3], .07); m.bar([e * 1.4, y + 2.9, -1.3], [e * 1.4, y + .2, 1.4], .07); }
  m.box(0, 6, 0, 1.7, 6.15, 1.7, { bottom: true }); m.mat('plain', 'corrugated', jig(c, 1.15), { seed: 7, wear: .8 }); m.tube(0, 6.15, 0, 1.55, 8.5, 1.55, n); m.tube(0, 8.5, 0, 1.68, 9.1, .1, n);
}
/** 信号塔的基座：四个混凝土墩，锯断的角钢，旁边一块机房的地坪。塔早被拆走熔了 */
function base(p: Pen, seed: number) {
  const { m } = p, r = rng(seed); for (const a of [-1, 1]) for (const b of [-1, 1]) { const y = p.h(a * 3.4, b * 3.4); p.f(); m.mat('plain', 'concrete_worn', K.conc, { seed: seed + a + b * 3, wear: .9, green: .35 }); m.loft([[a * 3.4 - 1, b * 3.4 - 1], [a * 3.4 + 1, b * 3.4 - 1], [a * 3.4 + 1, b * 3.4 + 1], [a * 3.4 - 1, b * 3.4 + 1]], [[a * 3.4 - .55, b * 3.4 - .55], [a * 3.4 + .55, b * 3.4 - .55], [a * 3.4 + .55, b * 3.4 + .55], [a * 3.4 - .55, b * 3.4 + .55]], y - .9, y + .95, { flat: true }); m.cap([[a * 3.4 - .55, b * 3.4 - .55], [a * 3.4 + .55, b * 3.4 - .55], [a * 3.4 + .55, b * 3.4 + .55], [a * 3.4 - .55, b * 3.4 + .55]], y + .95);
    m.mat('metal', 'rust', K.rust, { seed, wear: 1 }); const h = .12 + r() * .55; m.box(a * 3.4, y + .95, b * 3.4 - .12, .15, y + .95 + h, .02); m.box(a * 3.4 - .13, y + .95, b * 3.4, .02, y + .95 + h * .9, .14); m.box(a * 3.4, y + .95, b * 3.4, .32, y + 1, .32); if (p.lod > 1) for (const u of [-.24, .24]) for (const v of [-.24, .24]) m.tube(a * 3.4 + u, y + 1, b * 3.4 + v, .035, y + 1.12, .035, 6); }
  const y = p.h(8.5, 0); p.f(); m.mat('plain', 'concrete_worn', jig(K.conc, .9), { seed: seed + 9, wear: 1, green: .4 }); m.box(8.5, y - .8, 0, 2.2, y + .18, 1.7); m.box(7.2, y + .18, -1.55, .9, y + 1.1, .13); m.box(6.42, y + .18, -.6, .13, y + .7, 1.05); if (p.lod < 2) return;
  m.mat('metal', 'rust', K.rust, { seed: 3, wear: 1 }); for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = 1 + r() * 4, s = Math.cos(a) * d, t = Math.sin(a) * d, w = r() * 3.14, L = .5 + r() * 1.1, g = p.h(s, t) + .06; m.bar([s - Math.cos(w) * L, g, t - Math.sin(w) * L], [s + Math.cos(w) * L, g + r() * .14, t + Math.sin(w) * L], .09, .03); }
}
/** 院子的围栏：木桩两道横杆，荒了以后东倒西歪、缺一段少一段 */
function fences(p0: Pen, f: Farm, live: boolean, r: () => number) {
  const { m } = p0, near = p0.lod > 1, { s: S, a: A, b: B } = YARD, st = near ? 3.4 : 9, side: [number, number, number, number][] = [[-S, A, f.gate - 3, A], [f.gate + 3, A, S, A], [S, A, S, B], [S, B, -S, B], [-S, B, -S, A]];
  side.forEach(([s0, t0, s1, t1], k) => { const L = Math.hypot(s1 - s0, t1 - t0), n = Math.max(1, Math.round(L / st)), at = (i: number): number[] => { const s = mix(s0, s1, i / n), t = mix(t0, t1, i / n); return [s, p0.h(s, t), t]; }, N = [(t1 - t0) / L, -(s1 - s0) / L]; p0.f(); let a = at(0);
    for (let i = 0; i < n; i++) { const b = at(i + 1), gone = !live && nz(i * st / 14, k * 7 + 3, 151) > .46, H = 1.35; m.mat('plain', 'bark', jig(WOOD, .85 + r() * .3), { seed: i, wear: .9, green: live ? .1 : .5 }); const lean = live ? 0 : (r() - .5) * .7; if (!gone || r() < .3) m.bar([a[0], a[1] - .5, a[2]], [a[0] + lean, a[1] + H + .1, a[2] + lean * .5], near ? .13 : .2); if (!gone) for (const y of near ? [.55, 1.15] : [.9]) slat(m, [a[0], a[1] + y, a[2]], [b[0], b[1] + y - (live ? 0 : r() * .3), b[2]], near ? .13 : .5, false, N); a = b; } });
}
/** 作物：一垄一垄的长条，高矮随噪声起伏 */
function crops(p0: Pen, f: Farm, ph: Phase, l: Link, q: Stop) {
  const { m } = p0, near = p0.lod > 1; f.fields.forEach((e, k) => { if (ph === 2 && hash3(k, q.k, l.seed + 9) < .22) return; const [s0, s1, t0, t1] = e.r, H = [2.3, .42, .55][e.crop], w = [.62, .42, .55][e.crop], gap = (e.crop ? 1.9 : 2.3) * (near ? 1 : 2.2), n = Math.floor((s1 - s0 - 2) / gap), J = Math.max(2, Math.round((t1 - t0) / (near ? 8 : 17))); p0.f(); const W = w * (near ? 1 : 1.7);
    for (let i = 0; i <= n; i++) { const s = s0 + 1 + i * gap; m.mat('plain', 'grass', jig(CANE[e.crop], .8 + hash3(i, k, q.k) * .4), { seed: i * 7 + k, wear: .6 }); const at = (j: number) => { const t = mix(t0 + 1, t1 - 1, j / J), z = p0.h(s, t); return [t, z, H * (.72 + .5 * nz(s / 11, t / 7 + k * 9, 152)) * (near ? 1 : .95)]; }; let a = at(0); if (hash3(i, k + 40, q.k) < .05) continue;
      for (let j = 0; j < J; j++) { const b = at(j + 1), L = b[0] - a[0], v = j * 8; for (const x of [-1, 1]) m.quad([[s + x * W, a[1] - .15, a[0]], [s + x * W, b[1] - .15, b[0]], [s + x * W * .55, b[1] + b[2], b[0]], [s + x * W * .55, a[1] + a[2], a[0]]], [x * .9, .35, 0], [[v, 0], [v + L, 0], [v + L, b[2]], [v, a[2]]], [.45, .45, 1, 1]); m.quad([[s - W * .55, a[1] + a[2], a[0]], [s + W * .55, a[1] + a[2], a[0]], [s + W * .55, b[1] + b[2], b[0]], [s - W * .55, b[1] + b[2], b[0]]], [0, 1, 0], [[0, v], [.7, v], [.7, v + L], [0, v + L]]); a = b; } } });
}

// ───────── 哨站 ─────────
/** 铁路哨站：装土的护墙围成半圈，混凝土碉楼、瞭望塔、板房、天线杆，靠轨道一条短月台。地面已经推平 */
export function post(p: Pen, k: number): void {
  const { m } = p, near = p.lod > 1, r = rng(k * 71 + 5), wall = (s0: number, t0: number, s1: number, t1: number) => { const L = Math.hypot(s1 - s0, t1 - t0), n = Math.max(1, Math.round(L / (near ? 1.9 : 6))), c = (s1 - s0) / L, d = (t1 - t0) / L; for (let i = 0; i < n; i++) { const u = (i + .5) / n, h = 1.55 + (r() - .5) * .12; m.mat('plain', 'plaster', jig(K.khaki, .82 + r() * .2), { seed: r() * 255 | 0, wear: .85, green: .05 }); m.frameBox(mix(s0, s1, u), -.3, mix(t0, t1, u), c, d, L / n / 2 - .03, h, .52); if (near) { m.mat('plain', 'gravel', K.dirt, { seed: i, wear: .8 }); m.frameBox(mix(s0, s1, u), h, mix(t0, t1, u), c, d, L / n / 2 - .15, h + .09, .4); } } };
  p.f(); wall(-33, 6, -33, 27); wall(-33, 27, 33, 27); wall(33, 27, 33, 6); wall(33, 6, 9, 6); wall(-9, 6, -33, 6);
  // 月台
  p.f(); m.mat('plain', 'concrete_worn', K.conc, { seed: 3, wear: .6 }); m.box(0, -.6, -1.2, 11, 1.12, 1.15); m.mat('plain', 'concrete', mx(MC.hazard, MC.ceramic, .4), { wear: .7 }); m.box(0, 1.12, -2.22, 11, 1.135, .1); m.mat('plain', 'concrete_worn', K.conc, { wear: .7 }); for (let i = 0; i < 4; i++) m.box(12.2, -.6, -1.2, .9 - i * .2, .2 + i * .3, 1);
  // 碉楼：两层，射击孔，楼顶沙袋
  { const b = p.at(-22, 17), g = b.f(); g.mat('plain', 'concrete_worn', jig(K.conc, .92), { seed: 9 + k, wear: .7, green: .08 }); g.box(0, -.8, 0, 3.4, 6.4, 3); g.box(0, 6.4, 0, 3.65, 6.7, 3.25, { bottom: true }); for (const [a, c, u, v] of [[0, -1, 3.4, 3.27], [0, 1, 3.4, 3.27], [-1, 0, 3.02, 3.67], [1, 0, 3.02, 3.67]]) for (const e of [-1, 1]) g.box(a ? a * (v - .13) : e * (u - .25), 6.7, c ? c * (v - .15) : e * (u - .1), a ? .12 : .4, 7.4, c ? .12 : .4); g.mat('plain', 'concrete', [.012, .013, .015]); for (const y of [1.5, 4.5]) for (const e of [-1, 1]) for (const x of [-1.6, 1.6]) { g.box(x, y, e * 3.005, .62, y + .24, .01); g.box(e * 3.405, y, x * .8, .01, y + .24, .55); } g.mat('plain', 'rust', K.olive, { wear: .7 }); g.box(0, .05, -3.03, .5, 2.05, .03); if (near) sandbags(b.at(0, -4.4, 0, true), [[-2.2, .3], [2.2, .3]], 5, k); if (near) { b.f(6.7); g.mat('metal', 'rust', K.iron, { wear: .5 }); g.bar([1.4, 0, -1.6], [1.4, 1, -1.6], .1); g.bar([1.1, 1.05, -1.5], [2, 1.1, -2.9], .09); g.box(1.35, .95, -1.75, .14, 1.2, .3, { bottom: true }); } }
  tower(p.at(26, 21.5, .2), { h: 8.5, steel: true, lit: true, seed: k }); container(p.at(4, 21.6), { c: K.blue, office: true, lit: true, seed: 3 + k }); container(p.at(11.4, 21.6), { c: K.white, office: true, lit: k % 2 === 0, seed: 5 + k }); tent(p.at(-9, 20.5, 0), { w: 3.4, d: 2.3, wallH: 1.3, h: 2.9, c: K.olive, seed: k, lit: .7 }); truck(p.at(18, 12, .3 + k), { kind: 'pickup', c: K.khaki, load: 'none', seed: k + 2 } as never);
  // 天线杆，顶上一盏红灯
  { const g = p.at(-14, 24.4).f(); g.mat('metal', 'rust', K.steel, { wear: .5 }); lattice(g, p.lod, [0, -.3, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], 17, .26, 14, .05); g.mat('glow', 'concrete', [1, .12, .05], { lit: 1 }); g.box(0, 16.8, 0, .12, 17.05, .12, { bottom: true }); }
  flag(p.at(-2.5, 10, 0), 8, mx(MC.rust, MC.graphite, .1, 1.1), K.dark); lampPost(p.at(-9, 9, 1.6), 5.5, true, true); lampPost(p.at(9.5, 9, 1.6), 5.5, true, true); if (!near) return;
  { const g = p.at(24, 10, .5).f(); for (let i = 0; i < 5; i++) oil(g, (i % 3) * .75, Math.floor(i / 3) * .75, i % 2 ? K.olive : K.rust, i); for (let i = 0; i < 4; i++) crate(g, -3 + (i % 2) * 1.2, (i >> 1) * 1, .52, .55, .42, K.olive, 0, i); } sandbags(p.at(8.2, 9.6, 0, true), [[-1.8, 0], [0, -.9], [1.8, 0]], 5, k + 9); sandbags(p.at(-7.8, 9.6, 0, true), [[-1.6, 0], [0, -.9], [1.6, 0]], 5, k + 11); board(p.at(13.5, 1.6, 0), { w: 1.5, h: .8, y: 1.9, c: K.blue, seed: k, lines: 1 });
}
/** 停在半路的客车和赶来的护路皮卡（910）。p 的原点在轨道中线上，轨面高度 */
export function halt(p: Pen, lod: number): void { const m: Mesh = p.m; let d = 0; for (const k of ['loco', 'coach', 'coach', 'coach'] as const) { const L = k === 'loco' ? 19.6 : 22; d += L / 2; const w = p.w(-d, 0); m.frame(w[0], p.y + .67, w[1], Math.cos(p.a), Math.sin(p.a)); vehicle(k, lod, m); d += L / 2; } truck(p.at(16, 7.4, 2.6, true, -.2), { kind: 'pickup', c: K.khaki, seed: 4, lights: true } as never); truck(p.at(9, 9.2, 2.2, true, -.3), { kind: 'cargo', c: K.olive, load: 'canvas', seed: 8, lights: true }); }
