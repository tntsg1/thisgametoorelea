// 一座环形河堤和它养活的田：各座共用的总平面。原点在圆心，x 向东、z 向南，单位米。
// 写到的：半径约十公里，高耸，堤里堤外都种着庄稼，墙根的出水口接着一条条水渠（431、432）；战前是自动化农场，灌溉系统连成一片（1036）；9 号绿洲正是丰收，田是嫩黄色的（431）。
// 推测：水渠怎么分、田块怎么切、村子和提水站在哪里。做法：二十四个出水口各引一条干渠，朝圈里汇进环绕城区的护城渠，朝圈外像手指一样伸进沙地；一圈圈环形的田间路把田切成大块，大块再切成长条。
import { clamp, hash3, mix, smooth } from '../../../../shared/noise.ts';
import type { RGB } from '../honghe/lib.ts';
import type { P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { N, R, STEP, isSpout, polar, type Dam } from './dam.ts';

const { PI, atan2, hypot, round, floor, abs, min, max } = Math, TAU = PI * 2;
export interface Oasis {
  /** 名字的拼音，也用作随机种子的一部分 */ id: string; seed: number;
  /** 圈里的地面：中心海拔，往东、往南每米升高多少 */ plane: [number, number, number];
  /** 真实地形 */ nat(x: number, z: number): number;
  dam: Dam;
  /** 城区（或者中心村子）的半径，护城渠在它外面一百五十米 */ hub: number;
  /** 堤外的田最远伸到哪里，默认 16500 */ far?: number; /** 堤外连成片的田到多远，默认 11300 */ near?: number;
  /** 打仗时毁掉的田：from–to 章里 at 为真的地方不长庄稼 */ bald?: { from: number; to: number; at(x: number, z: number): boolean };
  /** 手工做的地方（机场之类）：[x0, z0, x1, z1]，不排田、不摆村子 */ own?: [number, number, number, number][];
  /** 自己的庄稼：换掉默认的几组、颜色、株形 */ skin?: Skin; /** 第几段的干渠断了水；−1 问的是环渠 */ dry?(k: number): boolean; /** 田荒掉多少：1 照旧，0 全荒 */ thirst?(x: number, z: number): number;
  /** 过门的大道：第几段的门、路的半宽、在堤外接着走多远、种不种棕榈 */ roads: { k: number; hw: number; out: number; palms: boolean }[];
}
export const planeAt = (o: Oasis, x: number, z: number): number => o.plane[0] + o.plane[1] * x + o.plane[2] * z;
/** 出水口在哪几段 */
export const spouts = (d: Dam): number[] => Array.from({ length: N }, (_, k) => k).filter(k => isSpout(d, k));
/** 干渠：半宽（渠口）、水面半宽、水面离地 */ export const CW = 8, WW = 5, WD = .9;
export const moat = (o: Oasis): number => o.hub + 150;
/** 堤外第 k 段那条干渠伸到多远 */ export const reachOf = (o: Oasis, k: number): number => mix(12400, o.far ?? 16500, hash3(k, o.seed, 11));

// ───────── 田 ─────────
/** 一大块田：r0–r1 是离圆心的远近，a0–a1 是方位角 */
export interface Lot { o: Oasis; r0: number; r1: number; a0: number; a1: number; seed: number; /** 0–1，长得好不好；堤外越往沙地里越差 */ rich: number; /** 外框 */ x0: number; z0: number; x1: number; z1: number }
/** 株形：高、半宽、行距、颜色、叶子贴图、垄高 */ export interface Ear { h: number; w: number; s: number; c: RGB; tex: 'foliage' | 'leaf_a'; ridge?: number }
export interface Skin { /** 每一大块从中挑一组，每组六条 */ kinds?: Crop[][]; /** 底色、垄沟色、垄距 */ hues?: Partial<Record<Crop, [RGB, RGB, number]>>; ears?: Partial<Record<Crop, Ear>> }
export const enum Crop { Ripe = 0, Green, Alfalfa, Veg, Plow, Dates, Straw }
export interface Strip { p: P[]; c: P; /** 垄的方向 */ u: P; /** 半长、半宽 */ a: number; b: number; k: Crop; seed: number }
/** 这个框碰没碰到手工做的地方 */
export const ownD = (o: Oasis, x0: number, z0: number, x1 = x0, z1 = z0): boolean => !!o.own?.some(q => x1 > q[0] && x0 < q[2] && z1 > q[1] && z0 < q[3]);
const bands = (r0: number, r1: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [mix(r0, r1, i / n), mix(r0, r1, (i + 1) / n)]);
interface Ring { r0: number; r1: number; off: number; by: (Lot | undefined)[] }
const cache = new Map<string, { all: Lot[]; rings: Ring[] }>();
/** 全部的大块。圈里排满，圈外沿着干渠往外伸 */
export const lots = (o: Oasis): Lot[] => net(o).all;
function net(o: Oasis): { all: Lot[]; rings: Ring[] } {
  const had = cache.get(o.id); if (had) return had; const out: Lot[] = [], rings: Ring[] = [], r0 = moat(o) + 40, far = o.far ?? 16500, sp = spouts(o.dam);
  const add = (a: number, b: number, inner: boolean) => {
    const n = 24 * (b < 3700 ? 1 : b < 7300 ? 2 : b < 10300 ? 3 : 4), off = 5 * STEP, by: (Lot | undefined)[] = Array(n).fill(undefined); rings.push({ r0: a, r1: b, off, by }); for (let i = 0; i < n; i++) {
      const a0 = off + i / n * TAU, a1 = off + (i + 1) / n * TAU, am = (a0 + a1) / 2, rm = (a + b) / 2, seed = floor(hash3(i, round(a), o.seed) * 65535), c = polar(am, rm); let rich = 1;
      if (!inner) { let d = 1e9, L = 0; for (const k of sp) { const t = abs(((am - k * STEP + PI) % TAU + TAU) % TAU - PI) * rm; if (t < d) { d = t; L = reachOf(o, k); } } const q = 220 * wn(c[0], c[1], 2600, 31), near = (o.near ?? 11300) + 5 * q; rich = max(smooth(near + 900, near - 700, rm), smooth(760 + q, 380 + q, d) * smooth(L + 300, L - 1500, rm)); }
      if (o.thirst) { const c = polar((a0 + a1) / 2, (a + b) / 2); rich *= o.thirst(c[0], c[1]); } if (rich < .2) continue;
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k <= 4; k++) for (const r of [a, b]) { const p = polar(mix(a0, a1, k / 4), r); x0 = min(x0, p[0]); x1 = max(x1, p[0]); z0 = min(z0, p[1]); z1 = max(z1, p[1]); }
      if (ownD(o, x0, z0, x1, z1)) continue;
      out.push(by[i] = { o, r0: a, r1: b, a0, a1, seed, rich, x0, z0, x1, z1 });
    }
  };
  for (const [a, b] of bands(r0, R - 74, max(1, round((R - 74 - r0) / 1150)))) add(a, b, true); for (const [a, b] of bands(R + 76, far, round((far - R - 76) / 1100))) add(a, b, false);
  const q = { all: out, rings }; cache.set(o.id, q); return q;
}
/** 这一点在哪一大块里 */
export function lotAt(o: Oasis, x: number, z: number): Lot | undefined { const r = hypot(x, z); for (const g of net(o).rings) if (r >= g.r0 && r < g.r1) return g.by[floor(((atan2(z, x) - g.off) % TAU + TAU) % TAU / TAU * g.by.length)]; return undefined; }
/** 田间路、渠边留出来的宽度 */ const EDGE = 9;
const KIND: Crop[][] = [[Crop.Ripe, Crop.Ripe, Crop.Ripe, Crop.Ripe, Crop.Straw, Crop.Green], [Crop.Ripe, Crop.Ripe, Crop.Ripe, Crop.Green, Crop.Alfalfa, Crop.Plow], [Crop.Alfalfa, Crop.Ripe, Crop.Veg, Crop.Veg, Crop.Plow, Crop.Green], [Crop.Ripe, Crop.Ripe, Crop.Plow, Crop.Straw, Crop.Straw, Crop.Ripe], [Crop.Ripe, Crop.Green, Crop.Ripe, Crop.Ripe, Crop.Ripe, Crop.Dates]];
/** 把一大块切成长条。顺着渠（径向）或者横着切，条的宽窄不一 */
export function strips(l: Lot): Strip[] {
  const out: Strip[] = [], h = (i: number, k: number) => hash3(i, l.seed & 1023, k), rm = (l.r0 + l.r1) / 2, W = (l.a1 - l.a0) * rm, G = l.o.skin?.kinds ?? KIND, K = G[floor(h(0, 1) * G.length)], ea = EDGE / rm, A0 = l.a0 + ea, A1 = l.a1 - ea, q0 = l.r0 + EDGE, q1 = l.r1 - EDGE, radial = h(0, 2) < .62, cut = h(0, 3) < .75 ? .42 + .16 * h(0, 4) : 1;
  const push = (r0: number, r1: number, a0: number, a1: number, i: number) => { /* 越靠外越零散：有的条没开出来，有的只种到一半 */ if (l.rich < .9) { if (h(i, 10) > l.rich * 1.35) return; if (radial && l.r0 > R && h(i, 11) > l.rich) r1 = mix(r0, r1, .35 + .5 * h(i, 12)); } const am = (a0 + a1) / 2, r = (r0 + r1) / 2, n = max(1, min(5, round((a1 - a0) * r / 160))), p: P[] = []; for (let j = 0; j <= n; j++) p.push(polar(mix(a0, a1, j / n), r0)); for (let j = n; j >= 0; j--) p.push(polar(mix(a0, a1, j / n), r1)); const c = polar(am, r), u: P = radial ? [c[0] / r, c[1] / r] : [-c[1] / r, c[0] / r], L = (r1 - r0) / 2, w = (a1 - a0) * r / 2; let k = K[floor(h(i, 7) * 6)]; if (l.rich < .75 && h(i, 8) > l.rich) k = h(i, 9) < .5 ? Crop.Plow : Crop.Straw; out.push({ p, c, u, a: radial ? L : w, b: radial ? w : L, k, seed: (l.seed * 7 + i * 131) & 65535 }); };
  if (radial) { let a = A0, i = 0; while (a < A1 - 1e-4) { let w = (26 + 46 * h(i, 5)) / rm; if (A1 - a - w < 20 / rm) w = A1 - a; const g = .9 / rm, s = q0 + (q1 - q0) * (cut < 1 ? cut + .12 * (h(i, 6) - .5) : 1); push(q0, cut < 1 ? s - 1.4 : q1, a + g, a + w - g, i * 2); if (cut < 1) push(s + 1.4, q1, a + g, a + w - g, i * 2 + 1); a += w; i++; } }
  else { let r = q0, i = 0; const n = max(1, round(W / 420)); while (r < q1 - .01) { let w = 26 + 46 * h(i, 5); if (q1 - r - w < 20) w = q1 - r; for (let j = 0; j < n; j++) push(r + .9, r + w - .9, mix(A0, A1, j / n) + 1.4 / rm, mix(A0, A1, (j + 1) / n) - 1.4 / rm, i * n + j); r += w; i++; } }
  return out;
}

// ───────── 渠和路 ─────────
/** 离最近的干渠中线多远（护城渠也算）；不在渠的走向上时返回很大的数 */
export function canalD(o: Oasis, x: number, z: number): number {
  const r = hypot(x, z), m = moat(o), ring = abs(r - m); if (r < m || abs(r - R) < 60) return ring; const a = ((atan2(z, x) / STEP) % N + N) % N, k = floor(a / 10) * 10 + 5; if (!isSpout(o.dam, k)) return ring; if (r > R && r > reachOf(o, k)) return ring; return min(ring, abs(a - k) * STEP * r);
}
/** 这一点旁边的渠断了水没有 */ export const canalDry = (o: Oasis, x: number, z: number): boolean => !!o.dry && o.dry(abs(hypot(x, z) - moat(o)) < CW + 7 ? -1 : floor(((atan2(z, x) / STEP) % N + N) % N / 10) * 10 + 5);
/** 离过门的大道中线多远 */
export function roadD(o: Oasis, x: number, z: number): number { let d = 1e9; for (const q of o.roads) { const a = q.k * STEP, c = Math.cos(a), s = Math.sin(a), u = x * c + z * s, v = abs(z * c - x * s); if (u > 0 && u < R + q.out) d = min(d, v - q.hw); } return d; }
/** 田、渠、村子能不能摆东西 */
export const clear = (o: Oasis, x: number, z: number, m: number): boolean => canalD(o, x, z) > CW + m && roadD(o, x, z) > m && abs(hypot(x, z) - R) > 60 + m;
/** 村子：圈里约二十个、圈外约十四个，都在干渠边上。[中心, 朝向, 半径, 种子] */
export interface Village { x: number; z: number; a: number; R: number; seed: number; out: boolean; /** 荒了 */ dead: boolean }
export function villages(o: Oasis): Village[] {
  const v: Village[] = []; for (const [i, k] of spouts(o.dam).entries()) { const h = (n: number) => hash3(k, o.seed, 40 + n), put = (r: number, n: number, out: boolean) => { const a = k * STEP, L = 130 + 90 * h(n + 1), d = (h(n + 2) < .5 ? -1 : 1) * (L * .72 + CW + 10), c = polar(a, r); if (ownD(o, c[0] - 400, c[1] - 400, c[0] + 400, c[1] + 400)) return; v.push({ x: c[0] - Math.sin(a) * d, z: c[1] + Math.cos(a) * d, a, R: L, seed: floor(h(n + 3) * 65535), out, dead: !!o.dry?.(k) }); }; const A = moat(o) + 700; if (h(0) < .86) put(mix(A, R - 900, i % 2 ? .2 + .25 * h(5) : .62 + .3 * h(6)), 10, false); if (h(1) < .62) put(R + 700 + 1500 * h(7), 20, true); }
  return v;
}
/** 离最近的村子边多远，里面是负数 */
export const villageD = (o: Oasis, x: number, z: number): number => { let d = 1e9; for (const q of village(o)) d = min(d, hypot(x - q.x, z - q.z) - q.R); return d; };
const vs = new Map<string, Village[]>(); export const village = (o: Oasis): Village[] => { let q = vs.get(o.id); if (!q) vs.set(o.id, q = villages(o)); return q; };
/** 圈里的地面压过真实地形的程度 */
export const weightOf = (o: Oasis) => (x: number, z: number): number => { const r = hypot(x, z); return r < 10200 ? 1 : 1 - smooth(10250, 13700, r + 260 * wn(x, z, 1900, 61)); };
export { clamp, hash3, mix, smooth, wn };
