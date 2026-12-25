// 薯条港和工业区之间，沿海公路北边的果园、农场、种植园。
// 依据：717 起公路路北是围着栅栏的果园、农场和种植园；1026–1031 郊外种着棉花和甘蔗，农田朝森林的一面有铁丝网和围墙。种了哪几样、地块怎么分、院子和岗楼的样子都是推测。
// 坐标：s 沿农场轴线（和公路平行）的里程，t 离公路中线多远（往北为正）。
import { clamp, hash3, mix, rng, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import type { RGB } from '../city/city.ts';
import type { Mesh } from '../city/mesh.ts';
import { T as K, Pen, container, crate, face, jig, laundry, tower, truck, well, woodpile } from '../city/north/kit.ts';
import { C as MC, mx } from '../city/pal.ts';
import type { P } from '../city/poly.ts';
import { tree } from '../city/roads.ts';
import { AX, EDGE } from './by.plan.ts';
import { wire, type Sea } from './by.sea.ts';
import { barn, house, tank, type HutFn } from './estate.ts';
import { nz, type Link, type Local } from './links.ts';
import { at, plotGrid } from './plan.ts';

/** 0 圆冠果树 1 高大的果树 2 香蕉 3 菜 4 甘蔗 5 木薯 6 菠萝 7 棉花 8 院子 */ export type Crop = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export interface Block { s0: number; s1: number; t0: number; t1: number; crop: Crop; k: number }
/** 公路边的栅栏、路边第一排地、中间的土路、第二排地 */ export const FRONT = 11, ROW = [[17, 176], [187, 344]] as const, LANE = 181.5; const GAP = 6;
let BL: Block[] | undefined;
const ORDER: [number, Crop, Crop][] = [[96, 0, 4], [124, 1, 0], [84, 3, 2], [66, 8, 5], [132, 0, 0], [88, 2, 6], [108, 4, 1], [92, 3, 5], [128, 0, 4], [70, 8, 3], [116, 1, 0], [86, 6, 2]];
const plan = (l: Link): Block[] => { if (BL) return BL; const o: Block[] = []; let s = 10, i = 0; while (s < l.len - 60) { const [w0, a, b] = ORDER[i % ORDER.length], s1 = Math.min(l.len - 10, s + w0 * (.92 + hash3(i, 4, 77) * .2)); [a, b].forEach((c, r) => o.push({ s0: s, s1, t0: ROW[r][0], t1: ROW[r][1], crop: c, k: i * 2 + r })); s = s1 + GAP; i++; } return BL = o; };
/** 1026 章起木薯、菠萝和一部分菜地改种棉花 */
export const blocks = (l: Link, ch: number): Block[] => ch < (l.turn?.[0] ?? 1e9) ? plan(l) : plan(l).map(b => b.crop === 5 || b.crop === 6 || b.crop === 3 && b.k % 4 < 2 ? { ...b, crop: 7 } : b);
const GREEN: RGB[] = [[.17, .27, .10], [.13, .23, .09], [.30, .40, .13], [.22, .34, .12], [.29, .37, .14], [.20, .31, .12], [.27, .34, .20], [.27, .33, .17], [.4, .36, .28]];
/** 垄距、垄宽、高 */ const RIDGE: Record<number, [number, number, number]> = { 3: [1.9, .5, .38], 4: [2.1, .72, 2.5], 5: [2.2, .72, 1.5], 6: [1.6, .46, .5], 7: [1.8, .55, .95] };
const PITCH: Record<number, [number, number]> = { 0: [8, 7.4], 1: [11.5, 10.5], 2: [6.6, 6] };

// ───────── 地面 ─────────
const GRASS = 1, DIRT = 5, FIELD = 4;
/** 改地面：s 里程、t 离公路中线 */
export function farmGround(l: Link, ch: number, s: number, t: number, g: GroundX): void {
  const det = g.detail ?? 4, n = nz(s / 16, t / 16, 181) - .5, out = Math.max(-s, s - l.len, 9 - t, t - EDGE) + n * 10, w = 1 - smooth(-1, 15 + det, out); if (w <= 0 || g.water > -1e8 && g.water > g.h) return;
  const set = (surf: number, k: number, veg: number) => { g.veg *= mix(1, veg, Math.min(1, k)); if (k > .04) { g.surf = surf; g.surfW = Math.max(g.surfW * (1 - k), k); g.ridge = 0; } };
  set(GRASS, w * .8, .03); if (out > 0) return; if (det > 14) return;
  const lane = Math.min(Math.abs(t - LANE) - 2.4, 1e9); if (lane + n < .8) { set(DIRT, (1 - smooth(-.6, .8, lane + n)) * .95, 0); return; }
  const b = blocks(l, ch).find(b => s > b.s0 - 3 && s < b.s1 + 3 && t > b.t0 - 5 && t < b.t1 + 5); if (!b) return; const d = Math.max(b.s0 - s, s - b.s1, b.t0 - t, t - b.t1) + n * 1.4;
  if (b.crop === 8) { const lot = Math.max(Math.abs(s - (b.s0 + b.s1) / 2) - 30, t - 92, 24 - t) + n * 6, gate = Math.abs(s - (b.s0 + b.s1) / 2) - 2.6 + n; if (gate < .6 && t < 40) set(DIRT, .95, 0); else if (lot < 3) set(DIRT, (1 - smooth(-6, 3, lot)) * clamp(.75 + n), .01); return; }
  if (b.crop > 2 && d < 1) set(b.crop === 6 || b.crop === 4 ? DIRT : FIELD, .92 * (1 - smooth(-.8, 1, d)), 0); else if (b.crop === 2 && d < 1) set(DIRT, .55, 0);
}

// ───────── 贴图 ─────────
type G = OffscreenCanvasRenderingContext2D; const css = (c: RGB, a: number) => `rgba(${c.map(v => Math.round(clamp(v) * 255)).join()},${a})`;
/** (s, t) 换成这一大段的局部坐标 */ const xz = (q: Local, s: number, t: number): P => { const e = at(q, s), u = t - AX; return [e.x - e.tz * u, e.z + e.tx * u]; };
/** 田块、土路、院子。作物的模型只在近处画，远处靠这一层 */
export function farmPaint(q: Local, l: Link, ch: number, g: G, px: number, v: { minX: number; minZ: number; maxX: number; maxZ: number }): void {
  const quad = (s0: number, s1: number, t0: number, t1: number) => { const p = [xz(q, s0, t0), xz(q, s1, t0), xz(q, s1, t1), xz(q, s0, t1)]; if (p.every(e => e[0] < v.minX) || p.every(e => e[0] > v.maxX) || p.every(e => e[1] < v.minZ) || p.every(e => e[1] > v.maxZ)) return; g.beginPath(); p.forEach((e, i) => i ? g.lineTo(e[0], e[1]) : g.moveTo(e[0], e[1])); g.fill(); };
  const soil = mx(MC.soil, MC.sand, .3, .92); for (const b of blocks(l, ch)) {
    if (b.crop === 8) { g.fillStyle = css(mx(MC.sand, MC.soil, .45, .95), .5); quad((b.s0 + b.s1) / 2 - 29, (b.s0 + b.s1) / 2 + 29, 26, 90); g.fillStyle = css(GREEN[3], .7); quad(b.s0, b.s1, 100, b.t1); continue; }
    const c = GREEN[b.crop], tr = b.crop < 3, w = tr ? PITCH[b.crop][0] : 6; for (let s = b.s0; s < b.s1 - .1; s += w) { const h = hash3(Math.round(s), b.k, 5), e = Math.min(b.s1, s + w); g.fillStyle = css(tr ? jig(mx(MC.olive, MC.straw, .3), .8 + h * .15) : jig(mx(c, soil, b.crop === 6 ? .45 : .22), .85 + h * .28), tr ? .5 : .85); quad(s, e + .1, b.t0 + h * 1.5, b.t1 - h * 1.7); if (tr) { /* 远看是一排排树冠 */ g.fillStyle = css(jig(c, .8 + h * .25), .8 * smooth(1.6, .5, px)); quad(s + w * .14, s + w * .86, b.t0 + h, b.t1 - 1 - h); } }
    if (!tr && px > .6) { const [gap] = RIDGE[b.crop]; g.fillStyle = css(mx(MC.soil, MC.asphalt, .3, .7), Math.min(.55, (px - .6) * .7)); for (let s = b.s0 + gap / 2; s < b.s1; s += gap) quad(s, s + .5, b.t0 + 1, b.t1 - 1); }
  }
  g.fillStyle = css(mx(MC.sand, MC.soil, .5, .9), .85); for (let s = 0; s < l.len; s += 20) quad(s, Math.min(l.len, s + 20.4), LANE - 1.9, LANE + 1.9);
}

// ───────── 模型 ─────────
/** 芭蕉、香蕉：粗短的假茎，一圈往外垂的长叶，叶子从中脉往两边折 */
function plantain(m: Mesh, x: number, y: number, z: number, h: number, r: () => number, near: boolean): void {
  m.frame(x, y, z); const sd = r() * 255 | 0; m.mat('plain', 'bark', mx(MC.olive, MC.straw, .35, .9), { seed: sd, green: .4, wear: .5 }); m.tube(0, -.2, 0, .17, h * .55, .11, near ? 7 : 4, false); const N = near ? 7 : 4, a0 = r() * 6.28, K1 = near && r() < .3 ? 2 : 1; for (let i = 0; i < N; i++) { const a = a0 + i * 2.4, L = h * (.52 + r() * .16), up = .95 - (i / N) * .75, C = Math.cos(a), S = Math.sin(a), c = jig(mx([.26, .38, .11], MC.straw, r() * .16), .85 + r() * .3), q = (u: number, e: number): number[] => { const d = L * u, Y = h * .52 + up * d - .62 * d * d / L, b = (.36 + .06 * h / 4) * Math.sin(Math.min(1, u * .9 + .1) * Math.PI) ** .6; return [C * d - S * e * b, Y - Math.abs(e) * b * -.28, S * d + C * e * b]; }; for (let k = 0; k < K1; k++) for (const e of [-1, 1]) for (const d of near ? [1, -1] : [1]) { m.mat('plain', 'grass', jig(c, d > 0 ? 1 : .72), { seed: sd + i, green: .3, wear: .2 }); face(m, [q(k / K1, 0), q((k + 1) / K1, 0), q((k + 1) / K1, e), q(k / K1, e)], [0, d, 0]); } }
  if (near && r() < .4) { m.mat('plain', 'grass', [.42, .44, .14], { seed: sd }); const w = r() * 6.28; m.limb([[Math.cos(w) * .3, h * .5, Math.sin(w) * .3], [Math.cos(w) * .5, h * .36, Math.sin(w) * .5]], [.17, .1], 6, true); }
}
export function farm(j: Sea, lf: Mesh | undefined, hut: HutFn): void {
  const { m, q, l, a, b, lod, ch } = j, near = lod > 1, G = plotGrid(a, b, lod), H = j.hs.filter(e => e.kind === 'mark').map(e => e.h), M = G.T.length, S0 = G.S[0], DS = G.S[1] - S0, DT = G.T[1]; if (H.length < G.S.length * M) return;
  /** 地面高度：格点插值 */ const g = (s: number, t: number): number => { const x = clamp((s - S0) / DS, 0, G.S.length - 1.001), y = clamp(t / DT, 0, M - 1.001), i = x | 0, k = y | 0, u = x - i, v = y - k, o = i * M + k; return (H[o] * (1 - v) + H[o + 1] * v) * (1 - u) + (H[o + M] * (1 - v) + H[o + M + 1] * v) * u; };
  const inn = (s: number) => s >= a && s < b;
  for (const e of blocks(l, ch)) { if (e.s1 < a || e.s0 >= b) continue;
    if (e.crop === 8) { const c = (e.s0 + e.s1) / 2; if (inn(c)) yard(j, e, g, hut); /* 院子后面的菜地 */ rows(j, { ...e, t0: 100, crop: 3 }, g); continue; }
    if (e.crop > 2) { rows(j, e, g); continue; }
    const [ds, dt] = PITCH[e.crop], n = Math.floor((e.s1 - e.s0 - 4) / ds), k = Math.floor((e.t1 - e.t0 - 4) / dt), s0 = (e.s0 + e.s1 - n * ds) / 2, t0 = (e.t0 + e.t1 - k * dt) / 2;
    for (let i = 0; i <= n; i++) { const s = s0 + i * ds; if (!inn(s)) continue; if (lod < 1) { /* 远处一排树连成一道起伏的树墙 */ hedge(j, s, e.t0 + 2, e.t1 - 2, g, ds * .36, [4.2, 7.5, 3][e.crop], GREEN[e.crop], e.k); continue; }
      for (let c = 0; c <= k; c++) { const R = rng(i * 733 + c * 97 + e.k * 13), t = t0 + c * dt + (R() - .5) * .8, u = s + (R() - .5) * .8; if (R() < .03) continue; const [x, z] = xz(q, u, t), y = g(u, t) - .05; if (e.crop === 2) plantain(m, x, y, z, 3.6 + R() * 1.3, R, near); else { const young = R() < .07 ? .55 : 1; tree(m, lf, x, y, z, (e.crop ? 7.6 + R() * 2.2 : 4.1 + R() * 1.1) * young, R, near ? 2 : 1); } } } }
  edge(j, g); if (near) for (let k = Math.ceil(a / 74); k * 74 < b; k++) { /* 地头的筐、柴堆 */ const s = k * 74 + 9, h = hash3(k, 3, 88); if (!inn(s) || h > .6) continue; const [x, z] = xz(q, s, LANE + 4), p = new Pen(m, lf, lod, () => g(s, LANE + 4), x, z, at2(q, s)); if (h < .35) { p.f(); for (let i = 0; i < 5; i++) crate(m, (i % 3) * .8 - .8, i > 2 ? .1 : 0, .34, .3, .26, jig(K.plank, .8 + i * .08), i > 2 ? .31 : 0, i + k); } else woodpile(p, 2.6, 1, k); }
}
const at2 = (q: Local, s: number) => { const e = at(q, s); return Math.atan2(e.tz, e.tx); };
/** 一道树墙：两个斜面加一个顶 */
function hedge(j: Sea, s: number, t0: number, t1: number, g: (s: number, t: number) => number, w: number, h: number, c: RGB, k: number): void { const { m } = j, e = at(j.q, s), n = Math.max(2, Math.round((t1 - t0) / 26)); m.frame(e.x, 0, e.z, e.tx, e.tz); m.mat('crown', 'grass', jig(c, .85 + hash3(Math.round(s), k, 3) * .35), { seed: Math.round(s) & 255 }); const y = (i: number) => { const t = mix(t0, t1, i / n); return [t - AX, g(s, t), h * (.86 + .28 * hash3(i, Math.round(s), k))]; }; for (let i = 0; i < n; i++) { const A = y(i), B = y(i + 1); for (const x of [-1, 1]) m.quad([[x * w, A[1] + .2, A[0]], [x * w, B[1] + .2, B[0]], [x * w * .4, B[1] + B[2], B[0]], [x * w * .4, A[1] + A[2], A[0]]], [x * .8, .6, 0], [[0, 0], [B[0] - A[0], 0], [B[0] - A[0], h], [0, h]], [.5, .5, 1, 1]); m.quad([[-w * .4, A[1] + A[2], A[0]], [w * .4, A[1] + A[2], A[0]], [w * .4, B[1] + B[2], B[0]], [-w * .4, B[1] + B[2], B[0]]], [0, 1, 0], [[0, 0], [w, 0], [w, B[0] - A[0]], [0, B[0] - A[0]]]); } }
/** 垄上的作物：一垄一条，高矮随噪声起伏；甘蔗、木薯顶上再插一层叶子 */
function rows(j: Sea, e: Block, g: (s: number, t: number) => number): void {
  const { m, q, lod, a, b } = j; if (lod < 1 && e.crop !== 4) return; const near = lod > 1, [gap0, w0, H] = RIDGE[e.crop], mul = near ? 1 : lod ? 2.4 : 6, gap = gap0 * mul, W = w0 * (near ? 1 : lod ? 1.9 : 4.2), n = Math.floor((e.s1 - e.s0 - 2) / gap), J = Math.max(2, Math.round((e.t1 - e.t0) / (near ? 14 : lod ? 20 : 50))), c0 = GREEN[e.crop];
  for (let i = 0; i <= n; i++) { const s = e.s0 + 1 + i * gap; if (s < a || s >= b || hash3(i, e.k, 61) < .03) continue; const o = at(q, s), h0 = hash3(i, e.k, 62); m.frame(o.x, 0, o.z, o.tx, o.tz); m.mat('plain', e.crop === 4 ? 'foliage' : 'grass', jig(c0, .82 + h0 * .36), { seed: i * 7 + e.k & 255, wear: .5 }); const y = (k: number) => { const t = mix(e.t0 + 1, e.t1 - 1, k / J); return [t - AX, g(s, t), H * (.74 + .5 * nz(s / 9, t / 7 + e.k * 9, 182))]; }; let A = y(0);
    for (let k = 0; k < J; k++) { const B = y(k + 1), L = B[0] - A[0], v = A[0]; for (const x of [-1, 1]) m.quad([[x * W, A[1] - .12, A[0]], [x * W, B[1] - .12, B[0]], [x * W * .5, B[1] + B[2], B[0]], [x * W * .5, A[1] + A[2], A[0]]], [x * .9, .35, 0], [[v, 0], [v + L, 0], [v + L, B[2]], [v, A[2]]], [.42, .42, 1, 1]); m.quad([[-W * .5, A[1] + A[2], A[0]], [W * .5, A[1] + A[2], A[0]], [W * .5, B[1] + B[2], B[0]], [-W * .5, B[1] + B[2], B[0]]], [0, 1, 0], [[0, v], [W, v], [W, v + L], [0, v + L]]); A = B; }
    if (e.crop === 7 && near) { /* 棉桃：垄上一点点白 */ m.mat('plain', 'plaster', mx(MC.ceramic, MC.canvas, .15, 1.05), { wear: .1, seed: i & 255 }); const N = Math.round((e.t1 - e.t0) / 5); for (let k = 0; k < N; k++) { const t = e.t0 + 1 + (k + hash3(k, i, 63)) * 5, y0 = g(s, t) + H * (.74 + .5 * nz(s / 9, t / 7 + e.k * 9, 182)), x = (hash3(k, i, 64) - .5) * W * 1.3, r = .10 + .07 * hash3(k, i, 65); m.quad([[x - r, y0 + .05, t - AX - r], [x + r, y0 + .05, t - AX - r], [x + r, y0 + .02, t - AX + r], [x - r, y0 + .02, t - AX + r]], [0, 1, 0], [[0, 0], [r, 0], [r, r], [0, r]]); } } }
}
/** 场院：两层的住处、晾棚和仓库、水塔、集装箱、卡车 */
function yard(j: Sea, e: Block, g: (s: number, t: number) => number, hut: HutFn): void {
  const { m, q, lod, l } = j, c = (e.s0 + e.s1) / 2, f = e.k % 4 < 2 ? 1 : -1; if (lod < 1) { const [x, z] = xz(q, c + f * 14, 78); m.frame(x, g(c, 78), z); m.mat('metal', 'corrugated', K.tin, { seed: 3, wear: .5 }); m.box(0, -1, 0, 9, 7, 5); return; }
  const seat = (s: number, t: number, w: number, d: number, da = 0): [Pen, number] => { const h = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => g(s + u * w, t + v * d)), y = Math.max(...h) + .05, [x, z] = xz(q, s, t); return [new Pen(m, undefined, lod, (X, Z) => { const o = at(q, s), dx = X - o.x, dz = Z - o.z; return g(s + dx * o.tx + dz * o.tz, AX - dx * o.tz + dz * o.tx); }, x, z, at2(q, s) + da, y), y - Math.min(...h) + .5]; };
  { const [p, k] = seat(c + f * 15, 80, 8.4, 4.8); house(p, 8.4, 4.8, k, true, 2, hut, e.k * 7 + 3); } { const [p, k] = seat(c - f * 16, 82, 12, 4.8); barn(p, 12, 4.8, k, true, 1, e.k * 5 + 1); } { const [p] = seat(c - f * 25, 60, 2, 2); tank(p, true); } { const [p] = seat(c + f * 24, 58, 1.2, 1.2); well(p); }
  { const [p] = seat(c - f * 20, 40, 6, 1.4); container(p, { c: [mx(MC.vaultBlue, MC.rust, .3), mx(MC.rust, MC.graphite, .3), mx(MC.olive, MC.alloy, .3)][e.k % 3], seed: e.k }); } { const [p] = seat(c + f * 7, 46, 4, 2, 1.45); truck(p, { c: [K.olive, K.white, K.khaki][e.k % 3], load: 'crates', seed: e.k + 2, lights: false }); }
  if (lod > 1) { const [p] = seat(c + f * 22, 70, 3, 1); laundry(p, 6, e.k); const [w] = seat(c - f * 6, 62, 2, 1); w.f(); for (let i = 0; i < 9; i++) crate(m, (i % 4) * 1.05 - 1.6, (i >> 2) * .8 - .7, .46, .42, .34, jig(K.plank, .8 + (i % 5) * .08), 0, i + e.k); }
  // 院门：两根柱子、一块横板
  const [x, z] = xz(q, c, FRONT), o = at2(q, c); m.frame(x, g(c, FRONT), z, Math.cos(o), Math.sin(o)); m.mat('plain', 'bark', K.old, { seed: 3, wear: .9 }); for (const s of [-3.3, 3.3]) m.bar([s, -.6, 0], [s, 4, 0], .3); m.bar([-3.8, 3.8, 0], [3.8, 3.8, 0], .24, .3); m.mat('plain', 'bark', jig(K.plank, 1.1), { seed: 5, wear: .7 }); m.box(0, 2.7, 0, 1.9, 3.5, .05, { bottom: true }); void l;
}
/** 栅栏：公路一侧和两头是铁丝网；1026 起朝森林的一面换成混凝土墙，墙头拉刺网，隔一段一座岗楼 */
function edge(j: Sea, g: (s: number, t: number) => number): void {
  const { m, q, l, a, b, lod, ch } = j, late = ch >= (l.turn?.[0] ?? 1e9), G = (s: number, u: number) => g(s, u + AX), fine = lod > 1, hi = Math.min(b, l.len - 4), lo = Math.max(a, 4), gates = blocks(l, ch).filter(e => e.crop === 8).map(e => (e.s0 + e.s1) / 2); if (lod < 1) { if (late) wall(j, lo, hi, g); return; }
  if (hi > lo) { const cut = [lo, ...gates.flatMap(c => [c - 3.3, c + 3.3]).filter(s => s > lo && s < hi), hi]; for (let i = 0; i + 1 < cut.length; i++) { const mid = (cut[i] + cut[i + 1]) / 2; if (gates.some(c => Math.abs(mid - c) < 3.3)) continue; bent(j, cut[i], cut[i + 1], FRONT - AX, G, 1.9, fine ? 3.2 : 9); } if (late) wall(j, lo, hi, g); else bent(j, lo, hi, EDGE - 2 - AX, G, 2.3, fine ? 3.2 : 9); }
  for (const s of [4, l.len - 4]) if (s >= a && s < b) wire(j, [[s, FRONT - AX], [s, EDGE - 2 - AX]], G, 1.9, fine ? 3.2 : 9);
  for (let k = 0; k * 620 + 40 < l.len; k++) { const s = k * 620 + 40; if (s < a || s >= b) continue; const [x, z] = xz(q, s, EDGE - 7), y = g(s, EDGE - 7); tower(new Pen(m, undefined, lod, () => y, x, z, at2(q, s) - Math.PI / 2, y), { h: 7.4, steel: true, seed: k + 3 }); }
}
/** 顺着弯走的铁丝网 */ const bent = (j: Sea, s0: number, s1: number, u: number, g: (s: number, u: number) => number, H: number, step: number) => { const n = Math.max(1, Math.round((s1 - s0) / 24)); wire(j, Array.from({ length: n + 1 }, (_, i): [number, number] => [mix(s0, s1, i / n), u]), g, H, step); };
function wall(j: Sea, s0: number, s1: number, g: (s: number, t: number) => number): void { const { m, q, lod } = j, T = EDGE - 2, n = s1 - s0 < .3 ? 0 : Math.max(1, Math.round((s1 - s0) / (lod > 1 ? 6 : lod ? 12 : 40))); for (let i = 0; i < n; i++) { const a = mix(s0, s1, i / n), b = mix(s0, s1, (i + 1) / n), [x, z] = xz(q, a, T), [X, Z] = xz(q, b, T), L = Math.hypot(X - x, Z - z), y = Math.min(g(a, T), g(b, T)), top = Math.max(g(a, T), g(b, T)) - y + 2.7; m.frame((x + X) / 2, y, (z + Z) / 2, (X - x) / L, (Z - z) / L); m.mat('plain', 'concrete_panel', jig(mx(MC.concrete, MC.ceramic, .15), .88 + hash3(i, Math.round(s0), 9) * .16), { seed: i & 255, wear: .6, green: .25 }); m.box(0, -.8, 0, L / 2, top, .11); if (lod < 1) continue; m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.graphite, .15), { wear: .6 }); m.box(-L / 2, -.8, 0, .18, top + .15, .18); if (lod > 1) { /* 墙头的刺网：一圈圈绕过去 */ m.mat('metal', 'rust', K.steel, { seed: i & 255, wear: .6 }); const N = Math.max(1, Math.round(L / 1.1)) * 7; m.limb(Array.from({ length: N + 1 }, (_, k) => [-L / 2 + L * k / N, top + .32 + Math.sin(k / 7 * 6.283) * .32, Math.cos(k / 7 * 6.283) * .32]), Array(N + 1).fill(.02), 3); } } }
