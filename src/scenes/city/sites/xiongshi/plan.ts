// 雄狮城：雄狮王国的王都，9 号绿洲东部的一座环形河堤（428–1036）。坐标 oasis:xiongshi，米，x 向东、z 向南，原点在河堤圆心。
// 写到的：一栋栋四四方方、排得整齐的洋房，452 章夹着少数倒塌的房子、街上有大火烧过的痕迹；河堤北门一条主干道直通王宫；王宫门前有台阶，有宴会厅和宫廷（452）；钢铁之心号开到王宫上空，升降梯落在红地毯尽头（452）；王都北边有临时跑道（453），后来拓宽成机场和后勤中转站（464）；
// 联盟把公路、铁路修到这里（457、495、712），还帮着建电网和通信（515）；新纪元时列车从落霞穿过雄狮城开往河谷（1036）。
// 推测：王宫在圆心（和猎鹰城一样，491），城的大小、街道走向、各片街坊做什么用、王宫里的布置。
import { hash3, noise2, rng } from '../../../../shared/noise.ts';
import { areaOf, centroid, inset, obb, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import type { Oasis } from '../oasis/plan.ts';
import { dem } from './dem.ts';

export const SITE = 'oasis:xiongshi';
/** 章号：空袭、联盟的部队进城、飞艇返航、开通贸易、收拾干净（推测）、机场拓宽、通电（515）、通铁路 */
export const T = { war: 428, win: 452, gone: 453, trade: 454, port: 464, mend: 470, power: 515, rail: 520 } as const;
/** 城的半径 */ export const HUB = 2650;
/** 四座门：北门写到过（452），另外三座是推测 */
export const GATE = { n: 180, w: 120, s: 60, e: 0 } as const;
const PLANE: [number, number, number] = [1393.2, -.00608, .00856];
export const level = (x: number, z: number): number => PLANE[0] + PLANE[1] * x + PLANE[2] * z;
export const O: Oasis = { id: 'xs', seed: 452, plane: PLANE, nat: dem, dam: { plane: level, gates: Object.values(GATE) }, hub: HUB, own: [[1780, -13050, 4780, -11700], [-1500, -11700, 1500, -11000]],
  roads: [{ k: GATE.n, hw: 16, out: 7000, palms: true }, { k: GATE.w, hw: 8, out: 6800, palms: true }, { k: GATE.s, hw: 7, out: 4200, palms: true }, { k: GATE.e, hw: 8, out: 6800, palms: true }] };

export const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const boxD = (r: readonly P[], x: number, z: number): number => { const a = Math.max(r[0][0] - x, x - r[2][0]), b = Math.max(r[0][1] - z, z - r[2][1]); return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); };
/** 手工做的地块 */
export const PAL = rect(-300, -420, 300, 460), PLAZA = rect(-200, -634, 200, -420);
export const LOT = { hallE: rect(206, -632, 612, -428), hallW: rect(-612, -632, -206, -428), bazaar: rect(-1234, -1234, -626, -646), temple: rect(626, -1234, 1234, -646), fort: rect(1246, -632, 1854, -14), grain: rect(626, 1246, 1234, 1854), trade: rect(26, -2412, 612, -1866), inn: rect(-612, -2412, -26, -1866), park: rect(-1854, 14, -1246, 632) } as const;
export type Own = keyof typeof LOT;
/** 主街。大道从北门来，南边一条通南门；东西大街让开王宫 */
export const RING = 2590;
const circle = (r: number, n: number): P[] => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r]);
export const EDGE: P[] = circle(RING, 72);
const GRID: [P[], number][] = [
  [[[-2700, -640], [2700, -640]], 9], [[[-2700, 640], [2700, 640]], 9], [[[-620, -2700], [-620, 2700]], 9], [[[620, -2700], [620, 2700]], 9], [[[0, -2700], [0, -639]], 17], [[[0, 460], [0, 2700]], 9], [[[300, 0], [2700, 0]], 9], [[[-2700, 0], [-300, 0]], 9],
  ...[-1860, -1240, 1240, 1860].flatMap((v): [P[], number][] => [[[[-2700, v], [2700, v]], 7], [[[v, -2700], [v, 2700]], 7]]),
];
export type Kind = 'villa' | 'noble' | 'shop' | 'work' | 'ware' | 'park' | 'civic';
export interface Lot { p: P[]; c: P; A: number; seed: number; ux: number; uz: number; s: number; t: number; ord: number; k: Kind }
/** 离最近的主街多远 */
export const mainD = (x: number, z: number): number => { let d = Math.abs(Math.hypot(x, z) - RING); for (const v of [-1860, -1240, -640, 640, 1240, 1860]) d = Math.min(d, Math.abs(z - v), Math.abs(x - (Math.abs(v) === 640 ? v * 31 / 32 : v))); if (z < -640 || z > 460) d = Math.min(d, Math.abs(x)); if (Math.abs(x) > 300) d = Math.min(d, Math.abs(z)); return d; };
const kindAt = (x: number, z: number, h: number): Kind => {
  const r = Math.hypot(x, z); if (h > .985) return 'park'; if (h > .965) return 'civic'; if (Math.abs(x) < 620 && Math.abs(z) < 640) return 'noble'; if (Math.abs(x) < 1240 && z > 0 && z < 640) return h < .55 ? 'noble' : 'villa'; if (Math.abs(x) < 130 && z < -640) return 'shop';
  if (x > 1240 && z > 640) return h < .55 ? 'work' : 'villa'; if (x > 1860 && z > -640) return h < .4 ? 'ware' : 'villa'; if (mainD(x, z) < 42 && r < 1900) return h < .75 ? 'shop' : 'villa'; if (x > -1900 && x < -600 && z < -600 && z > -1900) return h < .5 ? 'shop' : 'villa'; return 'villa';
};
let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined;
/** 街坊：主街切成六百米见方的大块，每块再切成近两百米长、六十米宽的小块，正好两排房子背靠背 */
export function net(): { lots: Lot[]; cuts: Cut[] } {
  const had = NET?.deref(); if (had) return had; const cuts: Cut[] = []; let q: Poly[] = [{ p: EDGE, e: EDGE.map(() => 8) }]; for (const [l, h] of GRID) q = q.flatMap(a => split(a, l, h, cuts));
  const shut = [PAL, PLAZA, ...Object.values(LOT)], own = (c: P) => shut.some(s => boxD(s, c[0], c[1]) < 0), G = [-1860, -1240, -620, 0, 620, 1240, 1860], out: Poly[] = [];
  /* 王宫那一大块单独切：两侧和南面留给贵族的宅子 */
  for (const a of q) {
    const c = centroid(a.p); if (Object.values(LOT).slice(2).some(s => boxD(s, c[0], c[1]) < -60)) continue; const palace = Math.abs(c[0]) < 612 && Math.abs(c[1]) < 632;
    if (palace) { let w = [a]; for (const [l, h] of [[[[-700, -424], [700, -424]], 5], [[[-206, -700], [-206, -410]], 4], [[[206, -700], [206, -410]], 4], [[[-306, -440], [-306, 700]], 5], [[[306, -440], [306, 700]], 5], [[[-700, 466], [700, 466]], 5], [[[-700, 0], [-290, 0]], 9], [[[290, 0], [700, 0]], 9]] as [P[], number][]) w = w.flatMap(v => split(v, l, h, cuts)); const r = rng(77); out.push(...w.filter(v => !own(centroid(v.p))).flatMap(v => subdivide(v, () => 11000, () => 4, r, cuts))); continue; }
    /* 普通的大块：按所在的格子切三列、九行；竖着还是横着隔片换 */
    const i = G.findIndex(v => c[0] < v), j = G.findIndex(v => c[1] < v), x0 = i > 0 ? G[i - 1] : i < 0 ? 1860 : -2480, z0 = j > 0 ? G[j - 1] : j < 0 ? 1860 : -2480, turn = hash3(i, j, 9) < .38, along = (n: number, hz: boolean, hw: number) => { let w: Poly[] = []; void w; for (let k = 1; k < n; k++) { const v = (hz ? z0 : x0) + 620 * k / n + (k * 7 % 3 - 1) * 1.5; w = []; for (const b of PARTS) w.push(...split(b, hz ? [[-2700, v], [2700, v]] : [[v, -2700], [v, 2700]], hw, cuts)); PARTS = w; } }; let PARTS: Poly[] = [a]; along(3, turn, 4.4); along(9, !turn, 3.3); out.push(...PARTS);
  }
  const lots = out.map((a, i): Lot | undefined => { const p = inset(a, 2.4)?.p; if (!p || areaOf(p) < 520) return; const c = centroid(p); if (own(c)) return; const o = obb(p), r = o.a >= o.b ? [o.ux, o.uz] : [-o.uz, o.ux], f = Math.abs(r[0]) >= Math.abs(r[1]) ? Math.sign(r[0]) : Math.sign(r[1]), seed = 1000 + i * 17; return { p, c, s: c[0], t: c[1], A: areaOf(p), seed, ux: r[0] * f, uz: r[1] * f, ord: Math.hypot(...c), k: kindAt(c[0], c[1], hash3(i, seed, 4)) }; }).filter((a): a is Lot => !!a);
  const o = { lots, cuts }; NET = new WeakRef(o); return o;
}
/** 空袭炸到的地方：离弹着点多近，1 在正中（452） */
const HITS: [number, number, number][] = [[-420, -1480, 95], [560, -1010, 70], [180, -2160, 80], [-1700, -900, 110], [980, 420, 85], [2050, -300, 90], [-900, 1500, 75], [360, 1700, 70], [1500, 1100, 60], [-60, -1230, 46]];
export const HIT = HITS; export const burnt = (x: number, z: number): number => { let k = 0; for (const [a, b, r] of HITS) k = Math.max(k, 1 - Math.hypot(x - a, z - b) / (r * (1.25 + .5 * noise2(x / 40, z / 40, 8)))); return Math.max(0, k); };
