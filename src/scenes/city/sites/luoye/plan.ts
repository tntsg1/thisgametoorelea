// 落叶城的总体布局：水系、铁路、公路、街坊、各处手工场地。坐标 ll:108.02,32.87，米，x 向东、z 向南，原点是瑞谷市中心。
// 每一项后面的数字是依据的章号；写“推测”的是原文没有交代、按常理补的。完整说明见 docs/cloud/落叶城-规划.md。
// 同一块地先后是：军团的落叶营地（382–405）、改名后的工地和流民营地（405–）、以火车站为中心的城市（517–）。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Field, Path, areaOf, centroid, curve, inset, obb, sdPoly, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { RIVERS, dem } from './dem.ts';
import { BOX, LOBES, SITE } from './lobes.ts';
export { BOX, LOBES, SITE };

// ───────── 时间 ─────────
/** 章号：飞艇落锚、建营、五千人、厨房和招兵、扩到两万人、决战、改名、降到低空、接右翼、飞走、战俘营、工地和流民营地、警卫室和库房、临时机场、公路往西、通火车、骑马警卫、粮食和工业品换车、车站占半城、往佩特拉的铁路动工和通车、百万人口、四向枢纽 */
export const T = { ship: 377, camp: 382, gate: 383, four: 385, dorm: 396, big: 399, war: 404, name: 405, low: 406, fix: 407, gone: 409, stone: 413, works: 422, guard: 423, air: 427, west: 457, rail: 517, horse: 530, trade: 556, boom: 618, dig: 690, petra: 712, more: 800, million: 913, hub: 986 } as const;

// ───────── 水 ─────────
const lift = (a: number[]) => { const p: P[] = [], lv: number[] = [], hw: number[] = []; for (let i = 0; i < a.length; i += 4) { p.push([a[i], a[i + 1]]); lv.push(a[i + 2]); hw.push(a[i + 3]); } return { p, lv, hw }; };
/** 城南的大河，河网里真有这条，往东流进瑞谷市 */
export const RIVER = lift(RIVERS[0]);
const river = new Path([RIVER.p], 900, RIVER.lv);
/** 小溪：给控制点，水面按谷底一路往下降，低处照地形，鼓起来的地方冲出一道沟 */
const stream = (c: P[], end: number, dig = .9): { p: P[]; lv: number[] } => { const p = curve(c, 34), h = p.map(q => { let m = 1e9; for (const [a, b] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]]) m = Math.min(m, dem(q[0] + a, q[1] + b)); return m - dig; }); const lv: number[] = []; let v = 1e9; for (const q of h) { v = Math.min(v - .02, q); lv.push(Math.max(v, end)); } return { p, lv }; };
/** 山涧流下来的溪，从营地东面不远处流过（383）；沿溪往上游走五六百米就看见营门 */
export const CREEK = stream([[-6420, -6740], [-6370, -6560], [-6300, -6280], [-6230, -6000], [-6150, -5720], [-6120, -5500], [-6230, -5310], [-6440, -5190], [-6570, -5060], [-6590, -4860], [-6600, -4650], [-6510, -4470], [-6340, -4320], [-6140, -4140], [-6090, -3990], [-6040, -3750], [-5930, -3450], [-5880, -3170]], 458.2);
/** 西边山沟里出来的小河，绕过城南汇进大河（真实地形里有这条沟；水是推测） */
export const BROOK = stream([[-10040, -3560], [-10110, -3300], [-9960, -3000], [-9760, -2700], [-9640, -2450], [-9480, -2230], [-9280, -1960], [-9010, -1740], [-8720, -1610], [-8430, -1560], [-8160, -1400], [-7980, -1220], [-7700, -1050], [-7480, -830], [-7290, -640]], 459.9);
const creek = new Path([CREEK.p], 420, CREEK.lv), brook = new Path([BROOK.p], 420, BROOK.lv);
export interface Shore { d: number; lv: number }
export function riverAt(x: number, z: number): Shore | undefined { const a = river.near(x, z); return a && { d: a.d - 26 - (a.d < 200 ? 2.4 * wn(x, z, 90, 31) + 1.6 * wn(x, z, 26, 32) : 0), lv: a.v }; }
/** 营门附近溪水积成一个能洗澡的浅潭（395） */
export const POOL = { x: -6602, z: -4640, r: 26 };
export function creekAt(x: number, z: number): Shore | undefined {
  const a = creek.near(x, z), b = brook.near(x, z); if (!a && !b) return; const o = !b || a && a.d < b.d ? a! : b, up = o === a ? 1 - smooth(-6500, -5400, z) : 0;
  let d = o.d - (o === a ? 4.6 - 2 * up : 4.8) - (o.d < 60 ? .9 * wn(x, z, 24, 33) + .4 * wn(x, z, 7, 34) : 0); if (o === a) d = Math.min(d, Math.hypot((x - POOL.x) * 1.25, (z - POOL.z) * .72) - POOL.r - 5 * wn(x, z, 26, 35)); return { d, lv: o.v };
}
/** 城北能钓到大黄鳝的水面（593）：山间一片洼地积的水，溪从南边漫出去。水位照洼地的出口 */
export const POND = { x: -6570, z: -7120, lv: 481.5, r: 300 };

// ───────── 铁路 ─────────
/** 里程上每一点：x、z、轨面下道床的底（路基顶面）。东头接瑞谷市来的铁路，西头并进往雄狮城的铁路（517） */
export type Rail = [number, number, number];
const dense3 = (c: Rail[], step: number): Rail[] => { const p = curve(c.map(q => [q[0], q[1]] as P), step), at: number[] = []; /* 高程按离控制点的里程插值 */ let s = 0; const S = p.map((q, i) => i ? s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0); let k0 = 0; for (const q of c) { let b = 1e18, k = k0; for (let i = k0; i < p.length; i++) { const d = (p[i][0] - q[0]) ** 2 + (p[i][1] - q[1]) ** 2; if (d < b) { b = d; k = i; } } at.push(k); k0 = k; } at[at.length - 1] = p.length - 1;
  let j = 0; return p.map((q, i) => { while (j < c.length - 2 && i > at[j + 1]) j++; const a = S[at[j]], b = S[at[j + 1]], t = clamp((S[i] - a) / (b - a || 1)); return [q[0], q[1], mix(c[j][2], c[j + 1][2], t)]; }); };
/** 车站的坐标架：s 沿股道往东，t 往南。0 点是站房正对的股道 */
export const STA = { x: -8150, z: -2283, a: .0586 } as const, SC = Math.cos(STA.a), SS = Math.sin(STA.a);
export const fr = (s: number, t: number): P => [STA.x + s * SC - t * SS, STA.z + s * SS + t * SC];
export const un = (x: number, z: number): P => [(x - STA.x) * SC + (z - STA.z) * SS, (z - STA.z) * SC - (x - STA.x) * SS];
/** 站场顶面：西高东低，千分之二 */
export const yardY = (s: number) => 476.15 - .00205 * s;
const at3 = (s: number, y = yardY(s)): Rail => { const [x, z] = fr(s, 0); return [x, z, y]; };
export const RAIL_E: Rail[] = dense3([[-5325, -5167, 477.75], [-5400, -5158, 477.7], [-5492, -5112, 477.6], [-5568, -5024, 477.6], [-5614, -4900, 477.6], [-5642, -4700, 477.6], [-5684, -4450, 477.4], [-5772, -4200, 477.1], [-5916, -3960, 476.8], [-6110, -3712, 476.4], [-6370, -3420, 475.8], [-6690, -3060, 475.2], [-6960, -2740, 474.9], [-7180, -2470, 474.75], [-7330, -2330, 474.72], [-7440, -2262, 474.7], at3(620)], 24);
export const RAIL_W: Rail[] = dense3([at3(-780), [-9200, -2349, 478.6], [-9600, -2372, 481.4], [-10000, -2360, 484.4], [-10500, -2320, 485.6], [-11300, -2282, 485.8], [-11500, -2272, 486.3], [-12000, -2230, 489.6], [-12500, -2125, 493.3], [-12800, -2040, 495.4], [-12925, -2003, 496.3], [-12990, -1987, 496.4]], 24);
/** 高架的几段（里程按点的下标另算，见 onDeck）：跨溪谷和公路、跨西山沟、跨西边的洼地 */
const pe = new Path([RAIL_E.map(q => [q[0], q[1]] as P)], 260, RAIL_E.map(q => q[2])), pw = new Path([RAIL_W.map(q => [q[0], q[1]] as P)], 260, RAIL_W.map(q => q[2]));
export const DECKS: [number, number, 'e' | 'w'][] = [[-6330, -5735, 'e'], [-9850, -9470, 'w'], [-12190, -11520, 'w']];
export const onDeck = (x: number, side: 'e' | 'w') => DECKS.some(d => d[2] === side && x > d[0] && x < d[1]);
/** 正线：离中心线多远、路基顶面、在不在桥上 */
export function railAt(x: number, z: number): { d: number; y: number; deck: boolean } | undefined { const a = pe.near(x, z), b = pw.near(x, z); if (!a && !b) return; const e = !b || a && a.d < b.d, q = e ? a! : b!, i = q.i, L = e ? RAIL_E : RAIL_W; return { d: q.d, y: q.v, deck: onDeck((L[i][0] + L[i + 1][0]) / 2, e ? 'e' : 'w') }; }
/** 站场平整的范围：股道区、货场、站台（t 从北到南） */
export const YARD = { s0: -800, s1: 640, t0: -42, t1: 158 } as const;

// ───────── 公路 ─────────
/** 东边来的公路（422）：过溪，从铁路高架底下穿过，沿老营地南边进城 */
const HE: P[] = [[-5325, -3858], [-5520, -3868], [-5760, -3850], [-5960, -3838], [-6180, -3838], [-6420, -3812], [-6700, -3745], [-7000, -3680], [-7300, -3590], [-7620, -3480]];
/** 往西的公路（457），照战前省道的旧线修 */
const HW: P[] = [[-7620, -3480], [-7900, -3390], [-8200, -3270], [-8600, -3120], [-9000, -3010], [-9350, -2930], [-9640, -2880], [-9960, -2850], [-10260, -2790], [-10600, -2700], [-11100, -2615], [-11700, -2590], [-12200, -2575], [-12560, -2566], [-12717, -2566]];
/** 从瑞谷市西口来的旧省道：过河，往北到老营地的南大门。联盟的装甲部队 405 章走这条路进来（走向是推测） */
const OLD: P[] = [[-5320, -560], [-5620, -740], [-5980, -930], [-6330, -1120], [-6700, -1290], [-6960, -1440], [-7180, -1700], [-7290, -2020], [-7345, -2330], [-7385, -2700], [-7420, -3100], [-7440, -3400], [-7440, -3560]];
export const LINES: Line[] = [
  road('hwy', HE, 5.4, RoadCls.Art, { from: T.works, ruin: 0, through: true, lamps: false }),
  road('hwyw', HW, 5.4, RoadCls.Art, { from: T.west, ruin: 0, through: true, lamps: false }), road('hwyo', HW, 5.4, RoadCls.Art, { to: T.west, ruin: .62, through: true }),
  road('old', OLD, 6.5, RoadCls.Art, { to: T.works, ruin: .5, through: true }), road('nan', OLD, 6.5, RoadCls.Art, { from: T.works, ruin: 0, through: true, lamps: false }),
  road('olds', [[-5320, 1190], [-5620, 860], [-5900, 380], [-6080, -240], [-6210, -760], [-6330, -1120]], 6, RoadCls.St, { ruin: .5, through: true }),
];
const lineOf = (id: string) => LINES.find(l => l.id === id)!.pts;
export const HWY: P[] = [...lineOf('hwy'), ...lineOf('hwyw').slice(1)], NAN: P[] = lineOf('nan');
const hw = new Path([HWY], 200), nan = new Path([NAN], 200);
export const hwyAt = (x: number, z: number) => hw.near(x, z)?.d ?? 1e4, nanAt = (x: number, z: number) => nan.near(x, z)?.d ?? 1e4;
/** 平交道口：旧省道和站场东咽喉相交的地方，另一处在西咽喉 */
export const XINGS: { id: string; s: number }[] = [{ id: 'e', s: 0 }];

// ───────── 手工场地 ─────────
/** 老营地的木栅栏（383）。北边贴着山脚，南大门开在旧省道上，东门朝着溪，西门在坡上 */
export const FENCE: P[] = [[-7790, -4560], [-7600, -4690], [-7330, -4745], [-7080, -4690], [-6960, -4520], [-6945, -4260], [-7000, -4020], [-7180, -3905], [-7430, -3880], [-7680, -3920], [-7830, -4080], [-7850, -4330]];
export const GATE_S: P = [-7440, -3880], GATE_E: P = [-6952, -4390], GATE_W: P = [-7846, -4290], CENTER: P = [-7420, -4230];
/** 航空陆战队驻地：营地以东一公里的平台，中间隔着溪谷和树林（395、406）。飞艇停在正上方 */
export const BASE = { x: -5990, z: -4760, r: 150, a: .35 } as const;
/** 播放“跳伞抢飞艇”时用的章号：地上是 402 章开打以前的样子，飞艇不画在场地里，由 src/scenes/battle 另外画一艘会动的 */ export const SHOW = 401.5;
/** 四个锚坑：飞艇四根粗锚链砸进地里的地方（377）。相对驻地中心，沿飞艇长轴 */
export const ANCHORS: P[] = ([[-168, -86], [176, -82], [-160, 92], [170, 96]] as P[]).map(([s, t]) => { const c = Math.cos(BASE.a), d = Math.sin(BASE.a); return [BASE.x + s * c - t * d, BASE.z + s * d + t * c]; });
/** 落叶岭上的纪念碑（407） */
export const STONE: P = [-7640, -5160];
/** 临时机场（427）、战俘营（405）、采石场（推测） */
export const AIR = { x: -10180, z: -1330, a: .03, L: 620, W: 21 } as const, POW = { x: -9080, z: -1010, a: .05, w: 150, d: 105 } as const;

// ───────── 城 ─────────
/** 城市最后能铺到的范围（913 起） */
export const CITY: P[] = [[-9330, -3380], [-8900, -3560], [-8560, -3760], [-8240, -3930], [-7960, -4200], [-7880, -4500], [-7660, -4740], [-7340, -4830], [-7080, -4770], [-6900, -4560], [-6860, -4200], [-6800, -3900], [-6560, -3560], [-6400, -3160], [-6420, -2640], [-6600, -2200], [-6880, -1720], [-7180, -1240], [-7480, -860], [-7840, -520], [-8400, -430], [-8950, -360], [-9500, -400], [-10150, -560], [-10640, -900], [-10820, -1500], [-10560, -2060], [-10060, -2280], [-9640, -2290], [-9560, -2500], [-9480, -3000]];
export const AVE: P[] = curve([fr(4, -176), [-8080, -2720], [-7940, -3050], [-7790, -3330], [-7640, -3560], [-7520, -3830], [-7430, -4110], [-7400, -4420], [-7360, -4660]], 60);
export interface Lot { p: P[]; c: P; A: number; /** 离两个中心的远近，决定哪一章盖起来 */ ord: number; seed: number; ux: number; uz: number; s: number; t: number }
/** 城长到哪儿：422 起是营地南边的工地，517 起以车站为中心 */
export const grown = (ch: number): number => { const K: [number, number][] = [[T.works, 210], [430, 400], [T.west, 640], [T.rail, 980], [T.trade, 1210], [T.boom, 1500], [T.petra, 1660], [T.more, 1850], [T.million, 2620], [T.hub, 3200]]; let r = 0; for (const [c, v] of K) if (ch >= c) r = v; return r; };
export const STAGES: number[] = [T.works, 430, T.west, T.rail, T.trade, T.boom, T.petra, T.more, T.million, T.hub];
export const ordAt = (x: number, z: number): number => { const [s, t] = un(x, z); return Math.min(Math.hypot((x + 7800) * .92, z + 3560), Math.hypot(s / 1.5, t < 0 ? t * .95 : t * 1.08) + 260) + 150 * wn(x, z, 520, 71) + 40 * wn(x, z, 160, 72); };
const rect = (s0: number, t0: number, s1: number, t1: number): P[] => [fr(s0, t0), fr(s1, t0), fr(s1, t1), fr(s0, t1)];
/** 站场整块留给铁路；站前广场 */
export const YARD_P = rect(YARD.s0 - 10, -60, YARD.s1 + 10, YARD.t1 + 6), SQUARE_P = rect(-92, -176, 92, -60);
/** 手工画的街：站前路、货场路、几条和股道平行的横街、过铁路的两条，再加山脚下顺着等高线走的老街 */
export const SPINES: [P[], number][] = [
  [[fr(-1500, -52), fr(-820, -52), fr(700, -52), fr(1500, -52)], 7], [[fr(-1600, 165), fr(-820, 165), fr(660, 165), fr(1700, 165)], 8],
  [[fr(-1500, 540), fr(0, 560), fr(1500, 520)], 7], [[fr(-1500, 930), fr(-200, 960), fr(1500, 900)], 6.5], [[fr(-1600, -430), fr(-400, -440), fr(160, -470), fr(900, -440), fr(1900, -520)], 7], [[fr(-1500, -800), fr(-500, -830), fr(260, -860), fr(1100, -760), fr(1900, -860)], 6],
  [[fr(-905, -1500), fr(-890, -800), fr(-880, -52), fr(-880, 165), fr(-900, 560), fr(-930, 1700)], 7], [[fr(-420, -430), fr(-400, -52)], 6], [[fr(420, -450), fr(430, -52)], 6], [[fr(-300, 165), fr(-310, 560), fr(-280, 1700)], 6], [[fr(330, 165), fr(320, 560), fr(360, 1700)], 6],
  [[[-8300, -3800], [-8050, -3700], [-7760, -3760], [-7480, -3850], [-7200, -3840], [-6900, -3930]], 5.5], [[[-7830, -4260], [-7600, -4290], [-7410, -4270], [-7200, -4240], [-6930, -4310]], 5.5], [[[-7700, -4560], [-7560, -4470], [-7390, -4480], [-7190, -4500], [-6950, -4520]], 5],
];
const LD = (p: P[], x: number, z: number) => { let d = 1e18; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], s = b[0] - a[0], t = b[1] - a[1], k = clamp(((x - a[0]) * s + (z - a[1]) * t) / (s * s + t * t || 1)); d = Math.min(d, (x - a[0] - s * k) ** 2 + (z - a[1] - t * k) ** 2); } return Math.sqrt(d); };
export const lineD = LD;
let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined;
/** 街坊切分各章共用一套，所以同一块地能看着它从帐篷长成楼。街坊的长边顺着股道，排楼才能一排排对齐（517） */
export function net() {
  const had = NET?.deref(); if (had) return had; const cuts: Cut[] = []; let q: Poly[] = [{ p: CITY, e: CITY.map(() => 0) }]; const cut = (l: P[], h: number, keep = true) => { q = q.flatMap(a => split(a, l, h, keep ? cuts : undefined)); };
  const ext = (l: P[], d: number): P[] => { const a = l[0], b = l[1], y = l[l.length - 1], x = l[l.length - 2], u = Math.hypot(a[0] - b[0], a[1] - b[1]), v = Math.hypot(y[0] - x[0], y[1] - x[1]); return [[a[0] + (a[0] - b[0]) / u * d, a[1] + (a[1] - b[1]) / u * d], ...l, [y[0] + (y[0] - x[0]) / v * d, y[1] + (y[1] - x[1]) / v * d]]; };
  // 公路、正线、旧省道先切；正线走廊和小河两岸各留出一条空地
  cut(HWY, 12, false); cut([...RAIL_E.map(r => [r[0], r[1]] as P), ...RAIL_W.map(r => [r[0], r[1]] as P)], 19, false); cut(ext(NAN, 40), 12, false); cut(BROOK.p, 15, false); cut(ext(SPINES[0][0], 900), SPINES[0][1]); cut(ext(SPINES[1][0], 900), SPINES[1][1]); cut(ext(AVE, 200), 12, false);
  SPINES.slice(2).forEach(([l, h], i) => cut(ext(l, i < 4 ? 900 : i === 4 ? 500 : 14), h)); const r = rng(4220);
  q = q.flatMap(a => subdivide(a, c => { const [s, t] = un(c[0], c[1]); const v = 1 + .55 * wn(c[0], c[1], 300, 73); return (t > 160 && t < 560 ? 27000 : t > 560 && t < 960 ? 22000 : t < -900 ? 9500 : Math.abs(s) > 420 && t > -430 && t < 165 ? 21000 : 14500) * v; }, A => A > 5e4 ? 7 : A > 2.4e4 ? 5.5 : 4.2, r, cuts));
  const skip = (c: P) => { const [s, t] = un(c[0], c[1]); return s > YARD.s0 - 20 && s < YARD.s1 + 20 && t > -52 && t < 165 || Math.abs(s) < 92 && t > -178 && t < -50; };
  const l = q.map((a, i): Lot | undefined => { const p = inset(a, 3)?.p; if (!p || areaOf(p) < 620) return; const c = centroid(p); if (skip(c)) return; { let a = 1e9, b = -1e9; for (const [x, z] of [...p, c]) { const h = dem(x, z); a = Math.min(a, h); b = Math.max(b, h); } if (b - a > 8.5) return; } const o = obb(p), dot = Math.abs(o.ux * SC + o.uz * SS), w = c[1] < -3500 || dot > .5 ? [o.ux, o.uz] : [-o.uz, o.ux], f = w[0] < 0 ? -1 : 1, [s, t] = un(c[0], c[1]); return { p, c, A: areaOf(p), seed: 1000 + i * 37, ux: w[0] * f, uz: w[1] * f, ord: ordAt(c[0], c[1]), s, t }; }).filter((a): a is Lot => !!a).sort((a, b) => a.ord - b.ord);
  const o = { lots: l, cuts }; NET = new WeakRef(o); /* 排完底子就用不着了，不占着内存；近处要时再切一遍 */ return o;
}
/** 街坊的用途。车站和仓库、厂房占全城一半左右（618）：股道南边是仓库和厂，北边是住房；沿站前街开店 */
export type Kind = 'ware' | 'grain' | 'works' | 'row' | 'flat' | 'civic' | 'yard' | 'park';
export function kindOf(l: Lot): Kind {
  const { s, t } = l, k = (l.seed * 7919 % 1009) / 1009, a = LD(AVE, l.c[0], l.c[1]), r = railAt(l.c[0], l.c[1])?.d ?? 1e4; if (t > 160 && t < 555) return s < -330 ? 'grain' : k < .22 ? 'yard' : 'ware'; if (t >= 555 && t < 1130) return k < .74 ? 'works' : k < .9 ? 'ware' : 'row'; if (t > -52 && t <= 160) return k < .5 ? 'yard' : 'ware';
  if (t <= -52 && t > -640 + 90 * wn(l.c[0], l.c[1], 400, 74) && Math.abs(s) > 430 && a > 150 || r < 130) return k < .5 ? 'ware' : k < .76 ? 'works' : 'yard'; if (k > .955) return 'civic'; if (k > .915 && l.A > 3000) return 'park'; return a < 130 || t < 0 && t > -480 ? 'flat' : 'row';
}

// ───────── 完全归规划管的范围 ─────────
const LAND: P[] = [[-5320, -5520], [-5700, -5480], [-6260, -5330], [-6620, -5160], [-7000, -4980], [-7640, -4960], [-8060, -4660], [-8420, -4240], [-8900, -3860], [-9500, -3560], [-10100, -3380], [-10700, -3120], [-11600, -2960], [-12400, -2960], [-12990, -2960], [-12990, -1640], [-12300, -1560], [-11400, -960], [-10400, -640], [-9900, 60], [-9000, 330], [-7700, 180], [-6900, -260], [-6500, 420], [-5320, 1500]];
const land = new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 90, (x, z) => sdPoly(LAND, x, z));
/** 1 = 按规划。规划地面就是真实高程，过渡带不用很宽 */
export function weightAt(x: number, z: number): number {
  const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); if (e <= 6) return 0; let w = 1 - smooth(-40, 260, land.at(x, z) + 70 * wn(x, z, 520, 21));
  for (const l of LOBES) { const d = Math.hypot(x - l.x, z - l.z); if (d < l.r * 1.3) w = Math.max(w, 1 - smooth(l.r, l.r * 1.3, d + l.r * .1 * wn(x, z, 160, 22))); } return w * smooth(6, 90, e);
}
export { noise2 };
