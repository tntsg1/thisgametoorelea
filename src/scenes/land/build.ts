// 城际线路的实体：桥、洞门、轨道、路面、护栏、电线杆、输电塔、服务区、村落、残骸。只在 Worker 里跑，纯函数。
// 依据：曙光城—黎明城铁路（300 起）、城北公路（431）、裂谷到布格拉的输电线路（447、652）、战前高速旧路（432）。桥型、间距、服务区、村落的样子都是推测。
import { clamp, hash3, mix, rng, smooth } from '../../shared/noise.ts';
import type { RGB } from '../city/city.ts';
import { Mesh } from '../city/mesh.ts';
import { T as K, Pen, jig, lattice, truck } from '../city/north/kit.ts';
import { C as MC, PAL, mx } from '../city/pal.ts';
import type { P } from '../city/poly.ts';
import { car } from '../city/roads.ts';
import type { StyName } from '../city/styles.ts';
import { SLAB, arid, gone, manned, torn, MED, buried, half, links, lost, nz, sanded, worn, type Link, type Local } from './links.ts';
import { heap } from './jc.heap.ts';
import { steel, tower as pylon } from './steel.ts';
import { camp, slant } from './oldbridge.ts';
import { drains, net, pipe } from './by.sea.ts';
import { yard } from './yard.ts';
import { estate, halt, post } from './estate.ts';
import { GRID, TOWER, at, gate, huts, part, plot, roofAt, spanState, spots, things, type At, type Mouth, type Run, type Spot, type Stop } from './plan.ts';

/** lod：0 远处只有桥和铁塔的轮廓，1 中等，3 近处 */
export interface LandJob { k: number; c: number; a: number; b: number; lod: 0 | 1 | 3; g: Float32Array; ch: number }
const CONC = mx(MC.concrete, MC.alloy, .22, .84), WORN = mx(MC.concrete, MC.soil, .22, .86), STONE = mx(MC.concrete, MC.graphite, .22, .95), DARK: RGB = [.03, .032, .035], STEEL = mx(MC.alloy, MC.graphite, .3), GREEN = mx(MC.olive, MC.vaultBlue, .35, .8);
const SURF: Record<string, { sty: StyName; mat: 'road_worn' | 'asphalt' | 'gravel'; c: RGB }> = { exp: { sty: 'road6', mat: 'road_worn', c: mx(MC.asphalt, MC.ceramic, .14, .98) }, road: { sty: 'road2', mat: 'road_worn', c: mx(MC.asphalt, MC.concrete, .25, 1.02) }, rail: { sty: 'rail', mat: 'gravel', c: mx(MC.asphalt, MC.concrete, .5) } };
const LAP = 720, xyz = (n: number[]) => { const l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };

class Maker {
  readonly l: Link; readonly r: () => number; readonly e: At = { x: 0, z: 0, y: 0, tx: 1, tz: 0 };
  constructor(readonly m: Mesh, readonly q: Local, readonly j: LandJob, readonly hs: Spot[]) { this.l = q.l; this.r = rng(`${q.l.id}|${Math.round(j.a)}`); }
  /** 相对网格中心的点：里程 s、离中线 u、比设计高程高 dy */
  p(s: number, u: number, dy: number): number[] { const e = at(this.q, s, this.e); return [e.x - e.tz * u - this.m.cx, e.y + dy - this.m.cy, e.z + e.tx * u - this.m.cz]; }
  zero() { this.m.frame(this.m.cx, this.m.cy, this.m.cz); return this.m; }
  /** 里程 s、离中线 u 处的画笔，s 轴沿线路方向 */
  pen(s: number, u: number, dy = 0, turn = 0, y?: number): Pen { const e = at(this.q, s, this.e); return new Pen(this.m, undefined, this.j.lod, () => e.y, e.x - e.tz * u, e.z + e.tx * u, Math.atan2(e.tz, e.tx) + turn, y ?? e.y + dy); }
  /** 分段的里程：弯道跟得上，直线不多分 */
  cuts(a: number, b: number, step: number): number[] { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); }
  /** 断面沿线扫出来的面。断面顺着外表面走：从左到右是朝上的面，再往下、往回。drop 让一头塌下去 */
  sweep(prof: number[][], ss: number[], o: { caps?: boolean; uo?: number; road?: boolean; ao?: number; drop?: (s: number) => number; roll?: (s: number) => number } = {}) {
    const m = this.zero(), d = o.drop ?? (() => 0), w = o.roll ?? (() => 0), pt = (s: number, c: number[]) => this.p(s, c[0], c[1] + d(s) + w(s) * c[0]); let len = 0;
    for (let k = 0; k + 1 < prof.length; k++) { const A = prof[k], B = prof[k + 1], du = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(du, dy); if (L < 1e-4) continue;
      for (let i = 0; i + 1 < ss.length; i++) { const s0 = ss[i], s1 = ss[i + 1], a = pt(s0, A), b = pt(s0, B), c = pt(s1, B), e = pt(s1, A), t = this.e, n = xyz([-t.tz * -dy / L, du / L, t.tx * -dy / L]), v0 = s0 % LAP, v1 = v0 + s1 - s0, u0 = o.road ? A[0] - (o.uo ?? 0) : len, u1 = o.road ? B[0] - (o.uo ?? 0) : len + L; m.quad([a, b, c, e], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], (o.ao ?? 1) * (du < 0 ? .45 : dy ? .85 : 1)); }
      len += L; }
    if (o.caps) for (const [s, f] of [[ss[0], -1], [ss[ss.length - 1], 1]]) { const c = prof.map(q => pt(s, q)), t = this.e, n = [t.tx * f, 0, t.tz * f]; m.poly(f > 0 ? [...c].reverse() : c, n); }
  }
}
const seeded = (l: Link, k: number) => (l.seed * 31 + k * 17) & 255;

// ───────── 桥 ─────────
/** 梁高 */ const girder = (l: Link, r: Run) => (l.kind === 'rail' ? 2.5 : l.kind === 'exp' ? 2.4 : 1.7) * (r.top > 90 ? 1.9 : r.top > 45 ? 1.5 : 1);
/** 每一幅桥面：[左边, 右边] */
const decks = (l: Link): [number, number][] => l.kind === 'exp' ? [[-l.hw - .2, -.7], [.7, l.hw + .2]] : l.kind === 'rail' ? [[-4.3, 4.3]] : [[-l.hw - .7, l.hw + .7]];
function bridge(M: Maker, r: Run) {
  if (r.steel) { steel(M, r, (ss, lod) => track(M, ss, lod)); return; } if (r.old) { slant(M, r); return; }
  const { m, l, j } = M, lod = j.lod, D = girder(l, r), wear = .35 + l.ruin * .6, live = l.ruin < .25;
  for (let i = 0; i < r.n; i++) {
    const s0 = r.a + (r.b - r.a) * i / r.n, s1 = r.a + (r.b - r.a) * (i + 1) / r.n, mid = (s0 + s1) / 2; if (mid < j.a || mid >= j.b) continue; const st = spanState(l, r, i), sd = seeded(l, i + r.k * 7);
    decks(l).forEach(([u0, u1], side) => {
      const hs = hash3(i, side + r.k * 5, l.seed); if (st === 2 && (side === 0 || hs < .7)) return; const fall = st === 1 && (side === 0 || hs < .5), ss = lod === 0 ? M.cuts(s0, s1, 60) : M.cuts(s0 + .04, s1 - .04, lod > 1 ? 9 : 22), c = (u0 + u1) / 2, w = (u1 - u0) / 2, g = w * .52;
      const low = fall ? Math.min(r.top * .92, Math.max(2, r.top - 2)) : 0, far = hs < .5, drop = fall ? (s: number) => -low * (far ? (s - s0) : (s1 - s)) / (s1 - s0) : undefined, roll = fall ? () => (hs - .25) * .16 : undefined, o = { drop, roll };
      m.mat('plain', 'concrete_worn', l.kind === 'rail' ? CONC : WORN, { seed: sd, wear, green: l.ruin * .4 });
      if (lod === 0) { M.sweep([[u0, .5], [u1, .5], [u1, -.5], [c + g, -D], [c - g, -D], [u0, -.5], [u0, .5]], ss, { ...o, caps: st > 0 }); return; }
      // 箱梁：翼缘、腹板、底板
      M.sweep([[u1, .02], [u1, -.42], [c + g + .5, -.85], [c + g, -D], [c - g, -D], [c - g - .5, -.85], [u0, -.42], [u0, .02]], ss, o); if (fall || i === 0 || i === r.n - 1 || spanState(l, r, i - 1) || spanState(l, r, i + 1)) /* 封口只做两端各一小段：整跨拉一块直板的话，凹曲线上板的中段会高出弧形路面 */ for (const e of [ss[0] + .02, ss[ss.length - 1] - .06]) M.sweep([[u0, -.01], [u1, -.01], [u1, -.42], [c + g, -D], [c - g, -D], [u0, -.42]], [e, e + .04], { ...o, caps: true });
      // 桥面
      const q = SURF[l.kind]; if (l.kind === 'rail') { m.mat('plain', 'concrete', mx(CONC, MC.alloy, .1), { seed: sd, wear: .4 }); M.sweep([[u0, 0], [u1, 0]], ss, o); track(M, ss, lod); }
      else { m.mat(q.sty, q.mat, q.c, { seed: sd, wear, green: l.ruin * .35 }); M.sweep([[u0, 0], [u1, 0]], ss, { ...o, road: true, uo: l.kind === 'exp' ? Math.sign(c) * MED : 0 }); }
      // 护栏：铁路是矮挡墙加钢栏杆，公路是混凝土防撞墙加一道钢管
      for (const [u, f] of [[u0, 1], [u1, -1]]) { if (!live && hash3(i, side * 2 + f, l.seed + 3) < l.ruin * .3) continue; const h = l.kind === 'rail' ? .5 : .82; m.mat('plain', 'concrete_worn', CONC, { seed: sd + 3, wear }); M.sweep(f > 0 ? [[u, -.3], [u, h], [u + .2, h], [u + .32, 0]] : [[u - .32, 0], [u - .2, h], [u, h], [u, -.3]], ss, o);
        if (lod > 1) { m.mat('metal', 'rust', live ? STEEL : K.rust, { seed: sd, wear: .5 + l.ruin * .5 }); const t = u + f * .1; M.zero(); const at3 = (s: number, y: number) => M.p(s, t, y + (drop?.(s) ?? 0) + (roll?.() ?? 0) * t); for (const y of l.kind === 'rail' ? [.85, 1.2] : [1.12]) for (let k = 0; k + 1 < ss.length; k++) m.bar(at3(ss[k], y), at3(ss[k + 1], y), .07); const n = Math.round((s1 - s0) / 2.6); for (let k = 0; k < n; k++) { const s = s0 + (s1 - s0) * (k + .5) / n; m.bar(at3(s, h - .05), at3(s, l.kind === 'rail' ? 1.22 : 1.14), .07); } } }
      // 断口露出来的钢筋
      if (lod > 1 && l.ruin > .3) for (const [s, f, nb] of [[s0, -1, i - 1], [s1, 1, i + 1]]) if (fall || spanState(l, r, nb)) { m.mat('metal', 'rust', K.rust, { wear: 1 }); M.zero(); for (let k = 0; k < 16; k++) { const u = mix(u0 + .3, u1 - .3, M.r()), y = -.15 - M.r() * D * .5, a = M.p(s, u, y + (drop?.(s) ?? 0)), b = M.p(s + f * (.5 + M.r() * 1.7), u + (M.r() - .5) * .6, y - M.r() * .9 + (drop?.(s) ?? 0)); m.bar(a, b, .045); } }
    });
  }
}
/** 铁轨拆走以后：道砟塌下去一点，枕木少了一半，剩下的东一根西一根 */
function stripped(M: Maker, ss: number[], lod: number, y0: number) {
  const { m, l } = M; m.mat('plain', 'gravel', mx(MC.asphalt, MC.concrete, .5, .96), { wear: .6, seed: 5 }); M.sweep([[-3.1, y0], [-1.8, y0 + .4]], ss); M.sweep([[-1.8, y0 + .4], [1.8, y0 + .4]], ss); M.sweep([[1.8, y0 + .4], [3.1, y0]], ss); if (lod < 3) return;
  M.zero(); m.mat('plain', 'bark', K.old, { wear: .9 }); const a = ss[0], b = ss[ss.length - 1]; for (let k = Math.ceil(a / 1.1); k * 1.1 < b; k++) { const v = hash3(k, l.seed, 77); if (v < .5) continue; const s = k * 1.1, w = (v - .75) * .7, o = v > .92 ? .5 : 0; m.bar(M.p(Math.max(a, s - w), -1.15 + o, y0 + .46), M.p(Math.min(b, s + w), 1.15 + o, y0 + .46), .2, .14); }
}
/** 道床和两根钢轨 */
function track(M: Maker, ss: number[], lod: number, y0 = 0) {
  const { m } = M; if (torn(M.l, M.j.ch)) { stripped(M, ss, lod, y0); return; } m.mat('plain', 'gravel', mx(MC.asphalt, MC.concrete, .5, 1.04), { wear: .4, seed: 5 }); M.sweep([[-3.3, y0], [-1.95, y0 + .5]], ss); M.sweep([[1.95, y0 + .5], [3.3, y0]], ss); m.mat('rail', 'gravel', mx(MC.asphalt, MC.concrete, .5, .96), { wear: .4, seed: 5 }); M.sweep([[-1.95, y0 + .5], [1.95, y0 + .5]], ss, { road: true });
  if (lod > 1) { M.zero(); for (const u of [-.72, .72]) { m.mat('metal', 'rust', mx(MC.rust, MC.graphite, .4, .8), { wear: .5 }); M.sweep([[u - .036, y0 + .5], [u - .036, y0 + .67]], ss); M.sweep([[u + .036, y0 + .67], [u + .036, y0 + .5]], ss); /* 顶面天天跑车，磨得发亮 */ m.mat('plain', 'concrete', mx(MC.alloy, MC.ceramic, .35), { wear: .08 }); M.sweep([[u - .036, y0 + .67], [u + .036, y0 + .67]], ss); } }
}
function pier(M: Maker, h: Spot) {
  if (h.run!.steel) { pylon(M.m, h, M.j.lod); return; } if (h.k === 0 && h.run!.ja || h.k === h.run!.n && h.run!.jb) return;
  const { m, l, j } = M, r = h.run!, lod = j.lod, end = h.k === 0 || h.k === r.n, D = girder(l, r), y = h.y - D, a = Math.atan2(h.tz, h.tx), W = l.kind === 'exp' ? l.hw : l.kind === 'rail' ? 3 : l.hw; m.frame(h.x, h.y, h.z, Math.cos(a), Math.sin(a)); m.mat('plain', 'concrete_worn', l.kind === 'rail' ? CONC : WORN, { seed: seeded(l, h.k), wear: .45 + l.ruin * .5, green: .12 + l.ruin * .3 });
  if (end) { // 桥台：前墙、耳墙
    const f = h.k ? 1 : -1, H = Math.max(4, h.y - h.h + 3), w = W + (l.kind === 'rail' ? 1.5 : 1); m.box(f * 1.1, -H, 0, 1.1, -.3, w); if (lod > 0) for (const e of [-1, 1]) m.box(f * 4, -Math.min(H, 7), e * (w - .25), 3, .35, .28); return; }
  const H = y - h.h; if (H < 1) return; const base = h.h - h.y - 7 - H * .04, top = -D;
  if (lod === 0) { if (l.kind === 'exp') for (const e of [-1, 1]) m.box(0, base, e * W * .53, 1.2 + H * .012, top, 2 + H * .01, { top: false }); else m.box(0, base, 0, 1 + H * .012, top, W * .55 + H * .01, { top: false }); return; }
  const n = lod > 1 ? 14 : 8, post = (t: number, w: number) => { // 高墩收分，矮墩是圆角矩形；墩帽往两边挑出来
    const k = 1 + H * .011, rim = (a0: number, b0: number): P[] => Array.from({ length: n }, (_, i) => { const q = i / n * 6.28318, c = Math.cos(q), s = Math.sin(q); return [Math.sign(c) * Math.abs(c) ** .5 * a0, t + Math.sign(s) * Math.abs(s) ** .5 * b0] as P; }); const cap = Math.min(2.4, H * .3); m.loft(rim(1.05 * k, w * .5 * k), rim(1.05, w * .5), base, top - cap, { flat: true, v0: 0, ao0: .7 }); m.loft(rim(1.05, w * .5), rim(1.35, w * .92), top - cap, top - .5, { flat: true, v0: 0, ao0: .8 }); m.loft(rim(1.35, w * .92), rim(1.35, w * .92), top - .5, top - .12, { flat: true, v0: 0 }); m.cap(rim(1.35, w * .92), top - .12);
    m.mat('metal', 'rust', K.iron, { wear: .8 }); for (const e of [-1, 1]) m.box(0, top - .12, t + e * w * .4, .5, top + .02, .4); m.mat('plain', 'concrete_worn', l.kind === 'rail' ? CONC : WORN, { seed: seeded(l, h.k), wear: .45 + l.ruin * .5, green: .12 + l.ruin * .3 }); m.box(0, h.h - h.y - 7, t, 2 * k, h.h - h.y + .5, w * .7 * k); };
  if (l.kind === 'exp') for (const e of [-1, 1]) post(e * W * .53, W * .72); else post(0, l.kind === 'rail' ? 4.4 : W * 1.2);
}

// ───────── 洞门 ─────────
/** 洞门是一段明洞：正面一堵墙，孔洞往里几米，顶上盖土。洞里做一截衬砌，尽头是黑的 */
function mouth(M: Maker, q: Mouth) {
  const { m, l, j } = M, lod = j.lod, { bores, hi, W, deep: DP } = gate(l), top = roofAt({ hi }, q.dep), e = at(M.q, q.s, M.e), a = Math.atan2(e.tz, e.tx) + (q.d > 0 ? 0 : Math.PI), old = l.ruin; m.frame(e.x, e.y, e.z, Math.cos(a), Math.sin(a)); const sd = seeded(l, q.k), nA = lod > 1 ? 14 : 8;
  const arch = (c: number, w: number): P[] => { const sp = hi - w, o: P[] = [[c - w, -.3], [c - w, Math.max(1.2, sp)]]; const y = Math.max(1.2, sp), H = hi - y; for (let i = 1; i < nA; i++) { const t = Math.PI * i / nA; o.push([c - Math.cos(t) * w, y + Math.sin(t) * H]); } o.push([c + w, y], [c + w, -.3]); return o; };
  // 正面墙：按孔洞分成竖条
  const face = (s: number, x0: number, x1: number, y0: number, y1: number, y2 = y0, y3 = y1) => m.quad([[s, y0, x0], [s, y2, x1], [s, y3, x1], [s, y1, x0]], [-1, 0, 0], [[x0, y0], [x1, y2], [x1, y3], [x0, y1]], .95);
  m.mat('bigwall', 'concrete_worn', STONE, { seed: sd, wear: .5 + old * .5, green: .18 + old * .4 }); let x = -W; for (const [c, w] of bores) { face(0, x, c - w, -2, top); const A = arch(c, w); for (let i = 1; i + 2 < A.length; i++) face(0, A[i][0], A[i + 1][0], A[i][1], top, A[i + 1][1], top); x = c + w; } face(0, x, W, -2, top);
  // 顶、侧面、压顶、拱圈
  m.wall(DP + 3, -W, 0, -W, -2, top); m.wall(0, W, DP + 3, W, -2, top); m.box(.1, top, 0, .5, top + .55, W + .35, { bottom: true }); m.mat('plain', 'grass', mx(MC.olive, MC.soil, .45, .8), { seed: sd, green: .6 }); m.flat(.6, -W, DP + 6, W, top - .15);
  for (const [c, w] of bores) { const A = arch(c, w), B = arch(c, w + .55).map(([p, y]) => [p, y > 0 ? y + .5 * clamp(y / hi) : y] as P); m.mat('plain', 'concrete_worn', CONC, { seed: sd + 1, wear: .5 }); for (let i = 0; i + 1 < A.length; i++) { m.quad([[-.22, A[i][1], A[i][0]], [-.22, A[i + 1][1], A[i + 1][0]], [-.22, B[i + 1][1], B[i + 1][0]], [-.22, B[i][1], B[i][0]]], [-1, 0, 0], [[0, i], [0, i + 1], [.6, i + 1], [.6, i]]); }
    // 衬砌：越往里越黑
    for (let k = 0; k < 4; k++) { const s0 = k ? DP * k / 4 : -.22, s1 = DP * (k + 1) / 4, f = .34 * (1 - k / 4) ** 2.2; m.mat('plain', 'concrete_worn', mx(DARK, WORN, f), { seed: sd, wear: .7 }); for (let i = 0; i + 1 < A.length; i++) { const p = A[i], r = A[i + 1], n = xyz([0, (r[0] - p[0]) * -1, r[1] - p[1]]); m.quad([[s0, p[1], p[0]], [s0, r[1], r[0]], [s1, r[1], r[0]], [s1, p[1], p[0]]], n, [[s0, i], [s0, i + 1], [s1, i + 1], [s1, i]], .5 * (1 - k * .22)); } }
    m.mat('plain', 'concrete', [.008, .008, .009], { wear: 0 }); m.poly(A.map(([p, y]) => [DP - 1.3, y, p]).reverse(), [-1, 0, 0]); }
  { const ss = q.d > 0 ? M.cuts(q.s, q.s + DP - 1.2, 9) : M.cuts(q.s - DP + 1.2, q.s, 9); if (l.kind === 'rail') track(M, ss, lod); else { m.mat('plain', 'asphalt', mx(DARK, MC.asphalt, .5), { wear: .5 }); M.sweep([[-W + 3, .06], [W - 3, .06]], ss); } m.frame(e.x, e.y, e.z, Math.cos(a), Math.sin(a)); }
  if (q.shut) { fallen(m, l, q, bores, hi, lod); m.frame(e.x, e.y, e.z, Math.cos(a), Math.sin(a)); }
  // 挡墙：顺着路堑往外一级级低下来
  if (lod > 0) { m.mat('plain', 'concrete_worn', STONE, { seed: sd + 2, wear: .7, green: .25 }); const f = W - l.hw - 1.2, side = Math.min(f * 1.15 + 1.4, top - 1.5); for (const g of [-1, 1]) for (let k = 0; k < 4; k++) { const s = q.s - q.d * (2.2 + k * 4), i = segAt(l, clamp(s, 0, l.len)), u = clamp((s - l.s[i]) / (l.s[i + 1] - l.s[i] || 1)), dg = mix(l.dg[i], l.dg[i + 1], u); if (l.t[i] === 1 || l.t[i + 1] === 1 || dg < .8) break; m.box(-2.2 - k * 4, -2, g * (W - .4 + k * .3), 2, Math.min(dg * .9 + .5, side * (1 - k * .18)), .45); } }
}

/** 塌死的洞：拱顶掉下来的碎石从里面一直淌到洞外，口子上只剩一道黑缝（796）。坐标架同洞门：s 朝山里 */
function fallen(m: Mesh, l: Link, q: Mouth, bores: [number, number][], hi: number, lod: number) {
  const N = lod > 1 ? 12 : 6, J = lod > 1 ? 10 : 5, r = rng(q.k * 37 + l.seed); bores.forEach(([c, w], b) => { const sd = b * 17 + q.k * 5, out = 9 + hash3(b, q.k, 5) * 6, S0 = -out, S1 = 5.5; const at2 = (i: number, j: number): number[] => { const u = i / N * 2 - 1, v = j / J, s = mix(S0, S1, v), sp = v < .5 ? 1.18 - v * .36 : 1, y = hi * .93 * smooth(0, .92, v) ** .8 * (1 - .42 * u * u) + (nz(i * .9, j * .9 + sd, 161) - .5) * 1.5 * smooth(0, .25, v) - .35 * (1 - smooth(0, .15, v)); return [s, y, c + u * w * sp]; };
    m.mat('plain', 'rubble', mx(MC.concrete, MC.soil, .35, .8), { seed: sd, wear: 1, green: .3 }); for (let j = 0; j < J; j++) for (let i = 0; i < N; i++) { const A = at2(i, j), B = at2(i + 1, j), C = at2(i + 1, j + 1), D = at2(i, j + 1), e1 = [B[0] - D[0], B[1] - D[1], B[2] - D[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; let n = xyz([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]); if (n[1] < 0) n = n.map(v => -v); m.quad([A, B, C, D], n, [A, B, C, D].map(v => [v[0], v[2]]), .95 - .5 * smooth(-1, 4, A[0])); }
    if (lod < 1) return; for (let k = 0; k < (lod > 1 ? 20 : 7); k++) { const v = r() ** .7 * .78, u = (r() * 2 - 1) * .9, j = v * J, i = (u + 1) / 2 * N, p = at2(i, j), R = .35 + r() ** 2 * 1.1, a = r() * 6.28, ca = Math.cos(a), sa = Math.sin(a), H = R * (.7 + r() * .7), rim = (f: number): P[] => [[-1, -.8], [.9, -1], [1, .7], [-.7, 1]].map(([x, z]) => [p[0] + (x * ca - z * sa) * R * f, p[2] + (x * sa + z * ca) * R * f] as P), slab = r() < .4; m.mat('plain', slab ? 'concrete_worn' : 'rubble', slab ? jig(WORN, .9) : mx(MC.concrete, MC.graphite, .35, .85), { seed: k * 7 + sd, wear: 1, green: .15 }); m.loft(rim(1), rim(.62), p[1] - R * .5, p[1] + H * .6, { flat: true }); m.cap(rim(.62), p[1] + H * .6); if (slab && lod > 1) { m.mat('metal', 'rust', K.rust, { wear: 1 }); for (let t = 0; t < 3; t++) m.bar([p[0] + ca * R * .8, p[1] + H * .3, p[2] + sa * R * .8 + t * .2], [p[0] + ca * (R + .9 + r() * .6), p[1] + H * .3 + r() * .5, p[2] + sa * (R + .9) + t * .25], .035); } } });
}

// ───────── 7 号公路 ─────────
/** 断成一块块的路面板：有的没了，有的翘起来，断口参差、露着钢筋。样子和失落谷里画好的那一截一致 */
function slabs(M: Maker, ok: (s: number) => boolean) {
  const { l, j } = M, m = M.zero(), W = l.hw, N = 8, TOP = mx(MC.asphalt, MC.sand, .42, .95), EDGE = mx(MC.concrete, MC.sand, .4, .85), LINE = mx(MC.ceramic, MC.sand, .4, .8);
  for (let k = Math.ceil(j.a / SLAB); k * SLAB < j.b; k++) { const s = (k + .5) * SLAB, h = (n: number) => hash3(k, n, l.seed) - .5; if (s + SLAB / 2 > l.len || !ok(s - 11) || !ok(s) || !ok(s + 11) || gone(l, k)) continue; let bare = 0; for (const a of [-9, 0, 9]) for (const u of [-W * .8, 0, W * .8]) if (buried(l, s + a, u) < .95) bare++; if (!bare) continue;
    const odd = h(11) > .28 ? 2.4 : 1, tip = h(12) * .045 * odd, roll = h(13) * .04 * odd, dy = .2 + h(14) * .3 + (odd > 1 ? .22 : 0), L = SLAB / 2 - .15, Y = (a: number, u: number) => dy + a * tip + u * roll, jag = (c: number, f: number) => f * (L - 1.3 * hash3(c, k * 2 + f, l.seed + 9) * (odd > 1 ? 1.5 : 1)), P3 = (a: number, u: number, d = 0) => M.p(s + a, u, Y(a, u) + d);
    const quad = (v: number[][], n: number[], uv: [number, number][], ao = 1) => m.quad([v[0], v[1], v[2], v[3]], n, uv, ao), e = at(M.q, s, M.e), T = [e.tx, 0, e.tz], X = [-e.tz, 0, e.tx];
    for (let c = 0; c < N; c++) { const u0 = -W + 2 * W * c / N, u1 = u0 + 2 * W / N, a0 = jag(c, -1), a1 = jag(c, 1), b0 = jag(c + 1, -1), b1 = jag(c + 1, 1); m.mat('plain', 'asphalt', jig(TOP, .93 + .16 * hash3(k, c, 67)), { seed: k & 255, wear: .95 }); quad([P3(a0, u0), P3(b0, u1), P3(b1, u1), P3(a1, u0)], [0, 1, 0], [[u0, a0], [u1, b0], [u1, b1], [u0, a1]]);
      m.mat('plain', 'concrete_worn', EDGE, { seed: k & 255, wear: .95 }); for (const f of [-1, 1]) { const p = f < 0 ? a0 : a1, r = f < 0 ? b0 : b1; quad([P3(p, u0, -.75), P3(r, u1, -.75), P3(r, u1), P3(p, u0)], [T[0] * f, 0, T[2] * f], [[u0, 0], [u1, 0], [u1, .75], [u0, .75]], .7); } }
    for (const f of [-1, 1]) { const u = f * W, a0 = jag(f < 0 ? 0 : N, -1), a1 = jag(f < 0 ? 0 : N, 1); m.mat('plain', 'concrete_worn', EDGE, { seed: k & 255, wear: .95 }); quad([P3(a0, u, -.75), P3(a1, u, -.75), P3(a1, u), P3(a0, u)], [X[0] * f, 0, X[2] * f], [[a0, 0], [a1, 0], [a1, .75], [a0, .75]], .7);
      /* 混凝土护栏，断断续续 */ for (let i = 0; i < 5; i++) if (hash3(k * 5 + i, f, l.seed + 21) > .42) { const c = -L + 2.6 + i * 4.4; m.bar(P3(c, u * .982, .34), P3(c + 3.5, u * .982, .34), .3, .75); }
      /* 护栏断了的地方只剩立柱 */ m.mat('metal', 'rust', K.rust, { wear: 1 }); for (let i = 0; i < 5; i++) if (hash3(k * 5 + i, f, l.seed + 22) < .3) { const c = -L + 1 + i * 4.4; m.bar(P3(c, u * .97, -.1), P3(c + h(30 + i) * .5, u * .97 + h(40 + i) * .5, 1.05), .09); } }
    /* 板上一摊一摊的积沙 */ m.mat('plain', 'dirt', mx(MC.sand, MC.soil, .16, .98), { seed: k & 255, wear: .5 }); for (let i = 0; i < 7; i++) { const c0 = h(80 + i) * 2 * (L - 3), v0 = h(90 + i) * 2 * (W - 1.5), A = 1.2 + 4.5 * hash3(k, i, 91) ** 2, B = .6 + 2.2 * hash3(k, i, 92), sk = h(100 + i) * 1.2, pts = Array.from({ length: 11 }, (_, q) => { const g = q / 11 * 6.28318, r = 1 + .3 * Math.sin(g * 3 + i * 2 + k) + .16 * Math.cos(g * 5 + k), u = clamp(v0 + Math.sin(g) * B * r, -W + .3, W - .3); return P3(clamp(c0 + Math.cos(g) * A * r + Math.sin(g) * sk, -L + 1.6, L - 1.6), u, .025 + i * .004); }); m.poly(pts.reverse(), [0, 1, 0]); }
    m.mat('plain', 'concrete', LINE, { wear: 1 }); for (const u of [-W * .5, 0, W * .5]) for (let a = -9; a < 9; a += 7) if (hash3(k * 9 + a, u | 0, l.seed + 23) > .35) quad([P3(a, u - .08, .02), P3(a, u + .08, .02), P3(a + 3.4, u + .08, .02), P3(a + 3.4, u - .08, .02)], [0, 1, 0], [[0, 0], [.16, 0], [.16, 3.4], [0, 3.4]]);
    m.mat('metal', 'rust', K.rust, { wear: 1 }); for (const f of [-1, 1]) if (gone(l, k + f) || odd > 1) for (let i = 0; i < 9; i++) { const u = -W * .9 + i * W * .225, c = Math.floor((u + W) / (2 * W) * N), a = jag(c, f) - f * .3, o = .8 + h(50 + i) * 1.2; m.bar(P3(a, u, -.35), P3(a + f * o, u + h(60 + i) * .5, -.35 - .25 - Math.abs(h(70 + i))), .05); } }
}

// ───────── 贴地的路面、轨道、护栏 ─────────
function ground(M: Maker) {
  const { m, l, j } = M, { a, b, lod } = j, ok = (s: number) => { const i = M.q.i0, t = l.t; let k = segAt(l, s); void i; return !t[k] && !t[k + 1]; }; if (lod < 2) return;
  if (l.kind === 'rail') { runs(a, b, 10, ok, (s0, s1) => track(M, M.cuts(s0, s1, 8), 3, 0)); return; }
  if (sanded(l)) slabs(M, ok); const q = SURF[l.kind], exp = l.kind === 'exp', bands: [number, number, number][] = exp ? [[-l.hw, -MED, 5], [MED, l.hw, 5]] : [[-l.hw, l.hw, 4]], st = l.ruin < .1 ? 8 : 3.6;
  // 顶点共用的网格：盖住的地方路面沉到土里去，边缘是曲线；草的多少在格子之间渐变。干旱区只有沙土，不长草
  if (!sanded(l)) runs(a, b, st, ok, (s0, s1) => { const n = Math.max(1, Math.round((s1 - s0) / st)), wet = 1 - arid(l, segAt(l, s0));
    for (const [u0, u1, c] of bands) { const cols = l.ruin < .1 ? 1 : c, id: number[] = [], bs: number[] = [], z = M.zero(), uo = exp ? Math.sign(u0 + u1) * MED : 0, lap = Math.floor(s0 / LAP) * LAP;
      for (let i = 0; i <= n; i++) { /* 和城里的路搭接一米多，盖住接缝 */ const s = mix(s0, s1, i / n) - (i === 0 && s0 < .1 && l.ends[0] ? 1.4 : 0) + (i === n && s1 > l.len - .1 && l.ends[2] ? 1.4 : 0), g = half(l, s) / l.hw, w = worn(l, s), near = l.ends[0] ? 1 - smooth(0, 500, s) : l.ends[2] ? 1 - smooth(0, 500, l.len - s) : 0;
        for (let k = 0; k <= cols; k++) { const e = mix(u0, u1, k / cols), u = Math.abs(e) > MED + .01 ? e * g : e, bu = l.ruin < .1 ? 0 : buried(l, s, u), q0 = M.p(s, u, .07 - .5 * smooth(.42, 1, bu)); z.mat(q.sty, q.mat, mx(q.c, MC.asphalt, near * .2, 1 - near * .04), { seed: l.seed & 255, wear: clamp(.24 + w * .45), green: l.ruin < .1 ? .05 : wet * clamp(bu * 1.5 + w * .15) }); bs.push(bu); id.push(z.v(q0[0], q0[1], q0[2], 0, 1, 0, e - uo, s - lap)); } }
      for (let i = 0; i < n; i++) for (let k = 0; k < cols; k++) { const A = i * (cols + 1) + k, B = A + 1, C = A + cols + 1, D = C + 1; if (Math.min(bs[A], bs[B], bs[C], bs[D]) > .8) continue; z.tri(id[A], id[B], id[C]); z.tri(id[B], id[D], id[C]); } } });
  const live = l.ruin < .25; // 护栏：填方高的一侧、隔离带
  if (lost(l)) return; /* 只剩路基：护栏、弃车早就锈没了 */
  runs(a, b, 24, ok, (s0, s1) => { for (let s = s0; s < s1 - 1; s += 24) { const e = Math.min(s1, s + 24), k = segAt(l, (s + e) / 2), fill = -l.dg[k], H = half(l, (s + e) / 2) + (exp ? .6 : .4); for (const u of [-H, H]) { if (fill < 2.2 || hash3(s | 0, u | 0, l.seed) < l.ruin * .75) continue; m.mat('metal', 'rust', live ? STEEL : K.rust, { wear: .5 + l.ruin * .5, seed: 3 }); const f = u > 0 ? -1 : 1, ss = M.cuts(s, e, 8); M.sweep(f > 0 ? [[u - .03, .42], [u - .03, .74], [u + .05, .74], [u + .05, .42]] : [[u - .05, .42], [u - .05, .74], [u + .03, .74], [u + .03, .42]], ss); for (let t = s; t < e; t += 4) m.bar(M.p(t, u - f * .12, -.3), M.p(t, u - f * .12, .76), .11); }
    if (exp && !sanded(l) && hash3(s | 0, 1, l.seed) > l.ruin * .4) { m.mat('plain', 'concrete_worn', CONC, { wear: .8, seed: 7, green: .2 }); M.sweep([[-.32, .02], [-.13, .4], [-.09, .9], [.09, .9], [.13, .4], [.32, .02]], M.cuts(s + .3, e - .3, 12), { caps: true }); } } });
  // 弃车：战前旧路上隔一段就有（推测）
  if (l.ruin > .25) for (let s = a + M.r() * 40; s < b; s += 26 + M.r() * 120) { if (!ok(s) || sanded(l) && l.dg[segAt(l, s)] > 1.2) continue; const u = (M.r() - .5) * 1.7 * l.hw; if (exp && Math.abs(u) < 2) continue; const e = at(M.q, s, M.e), x = e.x - e.tz * u, z = e.z + e.tx * u, y = e.y; car(m, x, y - .04 - buried(l, s, u) * .25, z, Math.atan2(e.tz, e.tx) + (u > 0 ? 0 : Math.PI) + (M.r() - .5) * (M.r() < .3 ? 2 : .3), M.r, 3, .25 + l.ruin * .6); }
}
const segAt = (l: Link, s: number) => { let a = 0, b = l.n - 2; while (a < b) { const m = a + b + 1 >> 1; if (l.s[m] <= s) a = m; else b = m - 1; } return a; };
/** 把 a–b 里满足 ok 的里程连成一段段。边界精确到线路上的点 */
function runs(a: number, b: number, _st: number, ok: (s: number) => boolean, f: (s0: number, s1: number) => void) { let s0 = -1; const st = 3, /* 每三米探一次，起止点再折半找准，不然桥头、洞口会空出一条缝 */ edge = (p: number, q: number, v: boolean) => { for (let k = 0; k < 9; k++) { const m = (p + q) / 2; if (ok(m + .01) === v) p = m; else q = m; } return q; }; for (let s = a; ; s += st) { const e = Math.min(s, b), y = e < b ? ok(e + .01) : false; if (y && s0 < 0) s0 = e > a ? edge(Math.max(a, e - st), e, false) : e; if (!y && s0 >= 0) { const t = e < b || !ok(e - .01) ? edge(Math.max(s0, e - st), e, true) : e; if (t - s0 > .5) f(s0, t); s0 = -1; } if (s >= b) break; } }

// ───────── 电线杆、里程碑、标志牌 ─────────
function pole(M: Maker, h: Spot, nx?: Spot) {
  const { m, l } = M, live = l.ruin < .25, gone = !live && hash3(h.k, l.seed, 21) < .55, lean = live ? (hash3(h.k, 3, l.seed) - .5) * .05 : (hash3(h.k, 3, l.seed) - .5) * .7, H = 7.6; if (gone) return; const a = Math.atan2(h.tz, h.tx); m.frame(h.x, h.h, h.z, Math.cos(a), Math.sin(a), Math.abs(lean), a + (lean > 0 ? 1.57 : -1.57));
  m.mat('plain', 'bark', K.old, { seed: h.k & 255, wear: .8 }); m.tube(0, -.8, 0, .15, H, .1, 8); m.box(0, H - .75, 0, .06, H - .62, .95, { bottom: true }); m.mat('plain', 'concrete', K.white); for (const e of [-.85, 0, .85]) m.tube(0, H - .62, e, .05, H - .45, .035, 6);
  if (!nx || !live || nx.s - h.s > 60) return; m.mat('plain', 'concrete', K.dark); m.frame(m.cx, m.cy, m.cz); for (const e of [-.85, 0, .85]) { const A = [h.x - h.tz * e - m.cx, h.h + H - .45 - m.cy, h.z + h.tx * e - m.cz], B = [nx.x - nx.tz * e - m.cx, nx.h + H - .45 - m.cy, nx.z + nx.tx * e - m.cz], N = 6, pt = (t: number) => [mix(A[0], B[0], t), mix(A[1], B[1], t) - 3.6 * t * (1 - t), mix(A[2], B[2], t)]; for (let i = 0; i < N; i++) m.bar(pt(i / N), pt((i + 1) / N), .03); }
}
function signs(M: Maker) {
  const { m, l, j } = M, ok = (s: number) => { const k = segAt(l, s); return s > 60 && s < l.len - 60 && !l.t[k] && !l.t[k + 1]; }; if (l.kind === 'power' || lost(l)) return;
  for (let k = Math.ceil(j.a / 1000); k * 1000 < j.b; k++) if (ok(k * 1000)) { const p = M.pen(k * 1000, l.hw + 1.2); p.f(); m.mat('plain', 'concrete_worn', K.white, { wear: .7, seed: k & 255 }); m.box(0, -.4, 0, .1, .75, .22); m.mat('plain', 'concrete', l.kind === 'rail' ? K.dark : GREEN, { wear: .6 }); m.box(-.105, .3, 0, .01, .62, .18); }
  if (l.kind === 'rail') { for (let k = Math.ceil(j.a / 2600); k * 2600 < j.b; k++) { const s = k * 2600 + 300; if (s >= j.b || !ok(s)) continue; const p = M.pen(s, l.hw - .6); p.f(); m.mat('metal', 'rust', STEEL, { wear: .5 }); m.tube(0, 0, 0, .09, 6.2, .07, 8); m.mat('plain', 'concrete', K.dark); m.box(-.12, 5, 0, .08, 6.3, .26, { bottom: true }); m.mat('glow', 'concrete', [1, .16, .06], { lit: .9 }); m.box(-.21, 5.75, 0, .02, 5.95, .1); m.mat('glow', 'concrete', [.2, 1, .45], { lit: .05 }); m.box(-.21, 5.3, 0, .02, 5.5, .1); } return; }
  // 龙门架标志牌：高速路每六公里一副，牌子有的掉了、有的歪了
  const old = sanded(l), gap = old ? 2300 : 6100, PAINT = old ? mx(GREEN, MC.rust, .55, .8) : GREEN; if (l.kind === 'exp') for (let k = Math.ceil(j.a / gap); k * gap < j.b; k++) { const s = k * gap; if (!ok(s) || old && l.dg[segAt(l, s)] > 5) continue; const p = M.pen(s, 0), W = l.hw + 1.4, H = 7.2, w = .5 + l.ruin * .5; p.f(); m.mat('metal', 'rust', mx(STEEL, MC.rust, l.ruin * .6), { wear: w }); for (const e of [-1, 1]) lattice(m, j.lod, [0, -.4, e * W], [0, 1, 0], [1, 0, 0], [0, 0, 1], H + 1.2, .32, 7, .09); lattice(m, j.lod, [0, H + .3, -W], [0, 0, 1], [1, 0, 0], [0, 1, 0], W * 2, .32, 22, .08);
    for (const [u, f] of [[-l.hw * .62, 1], [l.hw * .55, -1]]) { const t = hash3(k, u | 0, l.seed); if (t < l.ruin * .45) continue; const d = f * .5, hw = 2.9; m.frame(p.x - Math.sin(p.a) * u, p.y + H - .8, p.z + Math.cos(p.a) * u, Math.cos(p.a), Math.sin(p.a), t < .55 ? .16 : 0, p.a); m.mat(old ? 'metal' : 'plain', old ? 'rust' : 'concrete', PAINT, { wear: w, seed: k & 255 }); m.box(d, -1, 0, .04, 1.4, hw, { bottom: true }); m.mat('plain', 'concrete', old ? mx(K.white, MC.rust, .4) : K.white, { wear: w }); for (const y of [-.92, 1.28]) m.box(d + f * .05, y, 0, .01, y + .05, hw - .1); for (const y of [.5, -.2]) for (let i = 0; i < 5; i++) if (hash3(i, k, y * 9 | 0) > .3) m.box(d + f * .05, y, -hw * .75 + i * .95, .01, y + .38, .3); } }
}

// ───────── 输电塔 ─────────
const ARM = [[27, 7.4], [34, 8.6], [41, 6.4]] as const, TH = 48;
function tower(M: Maker, h: Spot, nx?: Spot) {
  const { m, j } = M, lod = j.lod, a = Math.atan2(h.tz, h.tx), th = lod > 1 ? .2 : lod ? .3 : .55; m.frame(h.x, h.h, h.z, Math.cos(a), Math.sin(a)); m.mat('metal', 'rust', mx(MC.alloy, MC.concrete, .3), { wear: .5, seed: h.k & 255 }); const st = lod > 1 ? 9 : 5;
  lattice(m, lod ? lod : 1, [0, -1.5, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], 26, 3.6, st, th, 1.05); lattice(m, lod ? lod : 1, [0, 24.5, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], TH - 24.5, 1.05, st, th * .8, .45);
  if (lod > 1) { m.mat('plain', 'concrete_worn', CONC, { wear: .7 }); for (const x of [-3.6, 3.6]) for (const z of [-3.6, 3.6]) m.tube(x, -2, z, .75, .45, .6, 10); m.mat('metal', 'rust', mx(MC.alloy, MC.concrete, .3), { wear: .5, seed: h.k & 255 }); }
  for (const [y, w] of ARM) for (const e of [-1, 1]) { for (const s of [-.8, .8]) { m.bar([s, y, e * .9], [0, y + .3, e * w], th * .7); m.bar([s * .7, y + 2.4, e * .8], [0, y + .3, e * w], th * .6); } if (lod > 1) for (let i = 1; i < 5; i++) { const t = i / 5; m.bar([-.8 * (1 - t), y + .3 * t, e * mix(.9, w, t)], [.8 * (1 - t), y + .3 * t, e * mix(.9, w, t)], .08); m.bar([0, y + .3 * t, e * mix(.9, w, t)], [0, y + 2.4 * (1 - t) + .3 * t, e * mix(.8, w, t)], .07); } }
  if (lod) { m.mat('plain', 'concrete', mx(K.white, MC.rust, .15), { wear: .3 }); for (const [y, w] of ARM) for (const e of [-1, 1]) for (let i = 0; i < (lod > 1 ? 12 : 1); i++) if (lod > 1) m.tube(0, y - .1 - i * .22, e * w, .07, y - .02 - i * .22, .15, 8); else m.bar([0, y, e * w], [0, y - 2.7, e * w], .22); }
  if (!nx || !lod) return; m.mat('plain', 'concrete', mx(MC.graphite, MC.alloy, .35), { wear: .2 }); m.frame(m.cx, m.cy, m.cz); const line = (y: number, u: number, sag: number, w: number) => { const A = [h.x - h.tz * u - m.cx, h.h + y - m.cy, h.z + h.tx * u - m.cz], B = [nx.x - nx.tz * u - m.cx, nx.h + y - m.cy, nx.z + nx.tx * u - m.cz], N = lod > 1 ? 18 : 9, pt = (t: number) => [mix(A[0], B[0], t), mix(A[1], B[1], t) - sag * 4 * t * (1 - t), mix(A[2], B[2], t)]; for (let i = 0; i < N; i++) m.bar(pt(i / N), pt((i + 1) / N), w); };
  for (const [y, w] of ARM) for (const e of [-1, 1]) line(y - 2.75, e * w, 11, lod > 1 ? .06 : .11); line(TH - .2, 0, 7, lod > 1 ? .04 : .07);
}

// ───────── 服务区、村落（推测） ─────────
/** 一间房：残墙、塌顶、门窗洞。w、d 是半宽半深 */
function hut(p: Pen, w: number, d: number, h: number, fl: number, seed: number, o: { sty?: StyName; c?: RGB; gable?: boolean; keep?: number; foot?: number } = {}) {
  const m = p.f(), r = rng(seed * 97 + 3), keep = o.keep ?? .35 + r() * .65, H = h * fl, c = o.c ?? jig(PAL.old[Math.floor(r() * PAL.old.length)], .85 + r() * .25), st = { seed: seed & 255, wear: .9, green: .3 + r() * .45, lit: 0 }, hole = { ...st, soot: .3 };
  m.mat('plain', 'concrete_worn', WORN, st); m.box(0, -(o.foot ?? 1.2), 0, w + .4, .22, d + .4); m.mat(o.sty ?? 'shop', r() < .4 ? 'brick' : 'plaster', r() < .4 ? jig(PAL.brick[Math.floor(r() * 3)], 1) : c, hole);
  // 四面墙各剩多高：塌的地方一段段往下掉
  const side: [number, number, number, number][] = [[-w, -d, w, -d], [w, -d, w, d], [w, d, -w, d], [-w, d, -w, -d]]; side.forEach(([s0, t0, s1, t1], k) => { const L = Math.hypot(s1 - s0, t1 - t0), n = Math.max(1, Math.round(L / 3)); for (let i = 0; i < n; i++) { const q = nz(i * .6 + k * 9, seed * .37, 81), y = keep > .8 ? H : H * clamp(keep + (q - .5) * 1.5, .18, 1), A = [mix(s0, s1, i / n), mix(t0, t1, i / n)], B = [mix(s0, s1, (i + 1) / n), mix(t0, t1, (i + 1) / n)]; m.wall(A[0], A[1], B[0], B[1], .2, .2 + y, { u0: i * 3.2, u1: i * 3.2 + 3.2, v0: 0 }); const nx = (t1 - t0) / L, nw = -(s1 - s0) / L; m.wall(B[0] - nx * .24, B[1] - nw * .24, A[0] - nx * .24, A[1] - nw * .24, .2, .2 + y, { u0: i * 3.2, u1: i * 3.2 + 3.2, v0: 0, ao0: .4, ao1: .7 }); m.quad([[A[0], .2 + y, A[1]], [B[0], .2 + y, B[1]], [B[0] - nx * .24, .2 + y, B[1] - nw * .24], [A[0] - nx * .24, .2 + y, A[1] - nw * .24]], [0, 1, 0], [[0, 0], [3, 0], [3, .3], [0, .3]]); } });
  if (keep > .8) { if (o.gable) { m.mat('plain', 'roof_tile', mx(MC.rust, MC.graphite, .3), st); const e = .5, y = H + .2, R = d * .62; for (const f of [-1, 1]) m.poly(f > 0 ? [[-w - e, y - .15, d + e], [w + e, y - .15, d + e], [w + e, y + R, 0], [-w - e, y + R, 0]] : [[w + e, y - .15, -d - e], [-w - e, y - .15, -d - e], [-w - e, y + R, 0], [w + e, y + R, 0]]); m.mat('plain', 'plaster', c, st); for (const f of [-1, 1]) m.poly(f > 0 ? [[w, y, d], [w, y, -d], [w, y + R - .1, 0]] : [[-w, y, -d], [-w, y, d], [-w, y + R - .1, 0]]); } else { m.mat('roof', 'concrete_worn', WORN, st); m.box(0, H, 0, w + .25, H + .5, d + .25, { bottom: true }); } }
  else { m.mat('plain', 'rubble', mx(MC.concrete, MC.soil, .3, .9), st); for (let i = 0; i < 7; i++) { const x = (r() * 2 - 1) * w * .8, z = (r() * 2 - 1) * d * .8, k = 1 + r() * 2.2; m.loft([[x - k, z - k * .8], [x + k, z - k * .7], [x + k * .9, z + k * .8], [x - k * .8, z + k]], [[x - k * .3, z - k * .2], [x + k * .3, z - k * .3], [x + k * .2, z + k * .2], [x - k * .2, z + k * .3]], 0, .5 + k * .45, { flat: true, v0: 0 }); m.cap([[x - k * .3, z - k * .2], [x + k * .3, z - k * .3], [x + k * .2, z + k * .2], [x - k * .2, z + k * .3]], .5 + k * .45); } m.mat('plain', 'bark', K.char, { wear: 1 }); for (let i = 0; i < 4; i++) { const x = (r() * 2 - 1) * w * .8; m.bar([x, .3, -d * .9], [x + (r() - .5) * 2, H * (.3 + r() * .6), d * (r() - .2)], .18); } }
}
/** 四邻格点插值：种植园里任意一点的地面高度 */
const mesh2 = (h: number[], s: number, t: number): number => { const x = clamp(s / GRID.d + (GRID.n - 1) / 2, 0, GRID.n - 1.001), y = clamp(t / GRID.d, 0, GRID.m - 1.001), i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * GRID.n + i; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + GRID.n] * (1 - u) + h[k + GRID.n + 1] * u) * v; };
function stop(M: Maker, q: Stop) {
  if (q.kind === 'estate') { const o = plot(M.q, q), c = Math.cos(o.a), e = Math.sin(o.a), h = M.hs.filter(e => e.kind === 'hut' && e.s === q.s).map(e => e.h); if (h.length < GRID.n * GRID.m) return; estate(new Pen(M.m, undefined, M.j.lod, (x, z) => mesh2(h, (x - o.x) * c + (z - o.z) * e, (z - o.z) * c - (x - o.x) * e), o.x, o.z, o.a), M.l, q, M.j.ch, hut); return; }
  if (q.kind === 'post') { if (M.j.ch < manned(M.l, q.s)) return; const o = plot(M.q, q); post(new Pen(M.m, undefined, M.j.lod, () => o.y, o.x, o.z, o.a, o.y), q.k); return; }
  if (q.kind === 'head' || q.kind === 'nest') { const o = plot(M.q, q), c = things(M.l).runs.find(r => r.old)!, d = ((c.a + c.b) / 2 > q.s ? 1 : -1) * q.side; camp(new Pen(M.m, undefined, M.j.lod, () => o.y, o.x, o.z, o.a, o.y), q.k, d, q.kind === 'head', M.j.ch); return; }
  if (q.kind === 'halt') { if (M.j.ch >= 910 && M.j.ch < 912) { const p = at(M.q, q.s); halt(new Pen(M.m, undefined, M.j.lod, () => p.y, p.x, p.z, Math.atan2(p.tz, p.tx), p.y), M.j.lod); } return; }
  const { m, l, j } = M, r = rng(q.k * 991 + l.seed), F = q.side, lod = j.lod, gh = M.hs.filter(h => h.kind === 'hut'), at2 = (s: number, u: number, turn = 0) => M.pen(q.s + s, F * (l.hw + u), 0, turn + (F > 0 ? 0 : Math.PI));
  if (q.kind === 'service') { // 加油站雨棚、综合楼、停车场
    { const p = at2(-46, 34), g = p.f(), W = 15, D = 8.5, y = 6.1; m.mat('metal', 'concrete', mx(MC.ceramic, MC.concrete, .3), { wear: .8 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * W * .6, -.5, z * D * .55, .35, y, .35); const t = r() < .5 ? -.16 : 0; m.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a), Math.abs(t), p.a); m.mat('plain', 'corrugated', mx(MC.ceramic, MC.rust, .25, .95), { wear: .9, seed: q.k }); m.box(0, y, 0, W, y + .9, D, { bottom: true }); m.mat('plain', 'concrete', mx(MC.vaultBlue, MC.rust, .3), { wear: .9 }); m.box(0, y + .25, 0, W + .05, y + .6, D + .05); p.f(); for (const x of [-7, 0, 7]) { m.mat('plain', 'concrete_worn', CONC, { wear: .9 }); m.box(x, -.2, 0, 1.6, .18, .7); m.mat('metal', 'rust', mx(MC.rust, MC.ceramic, .3), { wear: 1, seed: q.k + x }); if (r() < .8) m.box(x, .18, 0, .5, 1.9, .3); } }
    hut(at2(28, 48), 21, 7.5, 3.9, 2, q.k * 7 + 5, { sty: 'ribbon', c: mx(MC.concrete, MC.ceramic, .3), keep: .95 }); hut(at2(-46, 58), 8, 4.5, 3.6, 1, q.k * 7 + 6, { keep: .6 }); hut(at2(70, 60), 5, 4, 3.2, 1, q.k * 7 + 8, { keep: .3 });
    if (lod > 1) { for (let i = 0; i < 26; i++) { const x = -88 + r() * 176, u = 12 + Math.floor(r() * 3) * 8 + r() * 2; if (r() < .35) continue; const p = at2(x, u, 1.57 + (r() - .5) * .3); if (r() < .16) truck(p, { burn: true, seed: i + q.k }); else car(m, p.x, p.y - .05, p.z, p.a, r, 3, .7); } }
    { const p = at2(-92, 8), g = p.f(); m.mat('metal', 'rust', mx(STEEL, MC.rust, .5), { wear: .9 }); for (const x of [-1.6, 1.6]) g.tube(x, -.5, 0, .3, 15, .24, 10); m.mat('plain', 'concrete', mx(MC.ceramic, MC.vaultBlue, .25), { wear: .9, seed: 9 }); g.box(0, 9.5, 0, 3.2, 15.4, .3, { bottom: true }); m.mat('plain', 'concrete', mx(MC.rust, MC.hazard, .3), { wear: .9 }); g.box(0, 11.2, 0, 2.6, 13.6, .34, { bottom: true }); } return;
  }
  // 村落：房子各自落在坡上，大半塌了；院墙断断续续
  huts(l, q).forEach((h, i) => { const g = gh.slice(i * 5, i * 5 + 5).map(e => e.h); if (g.length < 5) return; const y = (Math.max(...g) + g[0]) / 2, p = M.pen(h.s, h.u, 0, h.turn, y), { w, d } = h; hut(p, w, d, 3, h.fl, h.seed, { gable: h.gable, sty: 'shack', keep: h.keep, c: jig(mx(MC.canvas, MC.soil, .35), .9 + r() * .3), foot: y - Math.min(...g) + 1.4 });
    if (lod < 2) return;
    p.f(); m.mat('plain', 'brick', mx(MC.soil, MC.canvas, .4, .95), { wear: 1, green: .5, seed: i }); const Y = d + 6; for (const [a, b, c, e] of [[-w - 1, d, -w - 1, Y], [w + 1, d, w + 1, Y], [-w - 1, Y, -1.4, Y], [1.4, Y, w + 1, Y]]) { const n = 4; for (let k = 0; k < n; k++) { const t = 1.7 * clamp(nz(k + i * 3, a + e, 91) * 1.7 - .25); if (t < .25) continue; const s0 = mix(a, c, k / n), t0 = mix(b, e, k / n), s1 = mix(a, c, (k + 1) / n), t1 = mix(b, e, (k + 1) / n), L = Math.hypot(s1 - s0, t1 - t0); m.frameBox((s0 + s1) / 2, -2.2, (t0 + t1) / 2, (s1 - s0) / L, (t1 - t0) / L, L / 2, t + 1.9, .13); } } });
}

/** 一小段的全部东西。g 是 spots() 那些点的地面高度 */
export function build(j: LandJob): { m: Mesh; x: number; y: number; z: number } {
  const l = links()[j.k], q = part(l, j.c), c = at(q, (j.a + j.b) / 2), m = new Mesh(c.x, c.z, c.y), hs = spots(q, j.a, j.b, j.lod), M = new Maker(m, q, j, hs), T = things(l), x = c.x, y = c.y, z = c.z; hs.forEach((h, i) => { h.h = j.g[i] ?? h.y; });
  const sea = { m, q, l, a: j.a, b: j.b, lod: j.lod, hs, ch: j.ch }; if (l.kind === 'heap') { heap(sea); return { m, x, y, z }; } if (l.kind === 'net' || l.kind === 'pipe') { (l.kind === 'net' ? net : pipe)(sea); return { m, x, y, z }; } if (lost(l) && j.lod > 1) drains(sea);
  const end = j.b > l.len - 1, own = (h: Spot) => h.kind !== 'hut' && h.kind !== 'mark' && (h.s < j.b - .01 || h.kind === 'pier' || end && h.kind === 'tower'); hs.forEach((h, i) => { if (!own(h)) return; const nx = hs[i + 1]?.kind === h.kind ? hs[i + 1] : undefined; if (h.kind === 'pier') pier(M, h); else if (h.kind === 'pole') pole(M, h, nx); else tower(M, h, nx); }); if (l.kind === 'power') { const h = hs[hs.length - 1]; if (end && h) yard(m, q, j.lod, ARM.flatMap(([y, w]) => [-1, 1].map(e => [h.x - h.tz * e * w, h.h + y - 2.75, h.z + h.tx * e * w]))); return { m, x, y, z }; }
  for (const r of T.runs) if (r.a < j.b && r.b > j.a) bridge(M, r); for (const o of T.mouths) if (o.s >= j.a && o.s < j.b) mouth(M, o); if (j.lod === 0) return { m, x, y, z };
  for (const o of T.stops) if (o.s >= j.a && o.s < j.b) stop(M, o); ground(M); if (j.lod > 1) signs(M); void smooth; void TOWER; return { m, x, y, z };
}
