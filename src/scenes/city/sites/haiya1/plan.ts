// 一号定居点的总体布局：海湾、岸线、填出来的码头、铁路、公路、街坊和各处手工场地。坐标 ll:108.4,21.65，米，x 向东、z 向南，原点在老滩头后面一百多米。
// 书里写到的（括号里是章号）：八艘登陆舰在这里上岸，变种人守着纵深五公里的几道战壕，黑沙和礁石（787）；钢板浮桥码头、帐篷、指挥帐、瞭望塔（789）；南边一条条浮动码头、北边整整齐齐的集装箱营房（814）；
// 三分之一浮桥、三分之二伸进深水的混凝土码头，更宽的集装箱码头在建，箱子一直堆进居民区，房子大多是集装箱，路灯很少（819、820）；客运货运分开、货场通铁轨、航运大楼和中巴车站、带绿化带的公路和木头海景别墅（904）；
// 市政厅离港口坐车几分钟，门前有空地（906）；城东是离水远的开阔平原，威兰特街新区在那里动工，一期四栋八百套（907、908），三千间活动板房（916）；火车站（910）；警卫局、监狱（911）；样板房（960）；搬来的船厂成了航天产业园（1066）。
// 推测的：海湾的形状、每条街的走向、各栋楼的位置和层数。
import { mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { inside, Field, Path, areaOf, centroid, curve, inset, obb, sdPoly, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:108.4,21.65', BOX: [number, number, number, number] = [-3700, -4700, 6100, 3100];
/** 章号：战壕、登陆、浮动码头和营房、集装箱小镇、第一次扩城（推测）、城市、全城亮灯、威兰特街动工、活动板房、样板房、航天产业园 */
export const T = { war: 601, land: 786, dock: 814, box: 819, grow: 850, city: 899, light: 904, weil: 907, prefab: 916, model: 960, space: 1066 } as const;

// ───────── 海 ─────────
/** 岸线，从西到东。中段是自己定的，两头接上海涯精细地形（assets/earth/haiya.bin）在场地边上的岸线 */
export const COAST: P[] = curve([[-3950, 4200], [-3880, 3400], [-3890, 2750], [-3850, 2000], [-3660, 1410], [-3440, 1170], [-3180, 1010], [-2860, 930], [-2560, 960], [-2230, 930], [-1700, 500], [-1100, 280], [-400, 185], [350, 170], [1100, 230], [1900, 400], [2650, 700], [3300, 1050], [3680, 1440], [3920, 1960], [4260, 2220], [4540, 2520], [4620, 2860], [4430, 3160], [4020, 3330], [3900, 3700], [3930, 4400]], 90);
const SEA: P[] = [...COAST, [3930, 9000], [-3950, 9000]], near = new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 60, (x, z) => sdPoly(SEA, x, z));
/** 离天然岸线多少米，水里是负数 */
export const beach = (x: number, z: number): number => near.at(x, z) + 15 * wn(x, z, 210, 11) + 5 * wn(x, z, 62, 12);
/** 海床：岸边缓，三百米外七八米深，再往外够大船走 */
export const bed = (d: number): number => d < 60 ? -.03 * d : d < 420 ? mix(-1.8, -9.5, smooth(60, 420, d)) : mix(-9.5, -13.6, smooth(420, 1500, d));

/** 从西北流来的河，在城西的岬角旁边入海。西头两个点就是 haiya_rivers.bin 里那条河；level 水位，28 米半宽 */
export const RIVER: P[] = curve([[-4111, -354], [-3688, -260], [-3400, -205], [-3190, -60], [-3085, 190], [-3050, 480], [-3095, 760], [-3150, 1080], [-3170, 1400]], 60);
const pr = new Path([RIVER], 300); /** 离河岸多远（河里为负）、水位、下游程度 */
export function riverAt(x: number, z: number): { d: number; lv: number } | undefined { if (x > -2700 || z < -700) return; const q = pr.near(x, z); if (!q) return; return { d: q.d - 29 - 5 * wn(x, z, 130, 80), lv: mix(3.5, 0, smooth(-300, 1000, z)) }; }
// ───────── 填出来的码头 ─────────
export const QUAY = 4.2;
/** 集装箱码头：819 只填了西头一截，899 全部填好。z1 是岸壁前沿 */
export const FILL = { x0: 420, x1: 1760, z0: -70, z1: 520, xs: 960, zs: 470 } as const;
/** 客运码头前面的海堤（899） */
export const WALL = { x0: -790, x1: 420, z0: 40, z1: 216 } as const;
const boxD = (x: number, z: number, x0: number, z0: number, x1: number, z1: number) => { const a = Math.max(x0 - x, x - x1), b = Math.max(z0 - z, z - z1); return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); };
/** 离填海边线多远，里面是负数。stage 0 没填，1 是 819，2 是 899 */
export const fillD = (x: number, z: number, stage: number): number => stage < 1 ? 1e4 : stage < 2 ? boxD(x, z, FILL.x0, FILL.z0, FILL.xs, FILL.zs) : Math.min(boxD(x, z, FILL.x0, FILL.z0, FILL.x1, FILL.z1), boxD(x, z, WALL.x0, WALL.z0, WALL.x1, WALL.z1));
/** 离最后的岸线多少米（含填出来的地），水里是负数 */
export const shoreD = (x: number, z: number): number => Math.max(beach(x, z), -fillD(x, z, 2));

// ───────── 铁路 ─────────
/** 干线从北边来（910），到城北分两股：一股拐进火车站，一股绕城东进货场 */
export const MAIN: P[] = curve([[260, -4300], [230, -4100], [110, -3500], [60, -3000], [40, -2450], [-20, -1960], [-180, -1590], [-430, -1420], [-640, -1392], [-980, -1392]], 24), FREIGHT: P[] = curve([[72, -3100], [190, -2690], [620, -2160], [1180, -1740], [1660, -1230], [1930, -720], [1985, -330], [1900, -70], [1700, 40], [1480, 56], [520, 56]], 24);
const pm = new Path([MAIN], 240), pf = new Path([FREIGHT], 240);
export const railD = (x: number, z: number): number => Math.min(pm.near(x, z)?.d ?? 1e4, pf.near(x, z)?.d ?? 1e4);
/** 车站股道，客货场股道的平整范围 */
export const STA = { x0: -980, x1: -240, z0: -1412, z1: -1372, y: 8.6 } as const, FYARD = { x0: 500, x1: 1660, z0: 6, z1: 78 } as const;

// ───────── 公路 ─────────
/** 滨海公路的中线（904：带绿化带）：两边各一条车道，中间种树 */
export const HAI: P[] = curve([[-2480, 640], [-2160, 330], [-1720, 120], [-1200, 10], [-760, -40], [-300, -62], [200, -84], [560, -118], [1000, -168], [1500, -205], [2020, -170], [2480, 40], [2960, 380], [3440, 740]], 40);
const side = (l: P[], d: number): P[] => l.map((v, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [v[0] - (b[1] - a[1]) / L * d, v[1] + (b[0] - a[0]) / L * d]; });
export const HAIW = 7.4;
/** 横贯全城的东西大街，往东穿过平原去二到十号定居点 */
export const HENG: P[] = [[-2160, -470], [-1700, -560], [-1180, -600], [-520, -606], [0, -608], [350, -604], [900, -640], [1700, -760], [2400, -850], [2900, -868], [3700, -810], [4700, -740], [5660, -700]];
/** 客运码头到火车站 */
export const AVE: P[] = curve([[-490, -44], [-478, -260], [-518, -600], [-588, -950], [-606, -1226]], 50);
/** 去海北市的公路（820 有班车） */
export const BEI: P[] = [[-470, -330], [-700, -420], [-1010, -600], [-1160, -900], [-1180, -1300], [-1120, -1800], [-1000, -2500], [-780, -3400], [-640, -4000], [-600, -4290]];
export const LINES: Line[] = [
  /* 通堡垒镇的林道，和 haiya182 的 lin 接上；公路修好以前，从营地北边进来的土路 */ road('lin', [[-1000, -2500], [-1060, -2720], [-1290, -3300], [-1470, -3900], [-1570, -4400], [-1590, -4690]], 2.3, RoadCls.Dirt, { from: 788, ruin: .1, lamps: false }), road('bei00', BEI, 2.6, RoadCls.Dirt, { from: 788, to: T.box, ruin: .1, lamps: false }),
  road('bei0', BEI, 4.2, RoadCls.New, { from: T.box, to: T.city, ruin: .1, lamps: false }), road('bei', BEI, 5.6, RoadCls.Art, { from: T.city, ruin: 0, through: true, lamps: false }),
  { id: 'hai1', pts: side(HAI, HAIW), hw: 4, cls: RoadCls.St, from: T.city, ruin: 0, through: true, lamps: false }, { id: 'hai2', pts: side(HAI, -HAIW), hw: 4, cls: RoadCls.St, from: T.city, ruin: 0, through: true, lamps: false },
  road('heng', HENG, 7, RoadCls.Art, { from: T.city, ruin: 0, through: true, lamps: false }),
];
const pts = (id: string) => LINES.find(l => l.id === id)!.pts; export const HENGP = pts('heng'), BEIP = pts('bei');
const ph = new Path([HENGP], 200), pb = new Path([BEIP], 200), pc = new Path([HAI], 260), pa = new Path([AVE], 260);
export const hengD = (x: number, z: number) => ph.near(x, z)?.d ?? 1e4, beiD = (x: number, z: number) => pb.near(x, z)?.d ?? 1e4, haiD = (x: number, z: number) => pc.near(x, z)?.d ?? 1e4, aveD = (x: number, z: number) => pa.near(x, z)?.d ?? 1e4;

// ───────── 手工场地 ─────────
const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** 市政厅和门前空地、警卫局、监狱、火车站和站前广场、航运大楼和中巴车站、菲力银行 */
export const LOT = { hall: rect(262, -872, 438, -694), police: rect(108, -742, 236, -622), prison: rect(-1960, -1330, -1720, -1110), station: [[-1000, -1450], [-230, -1450], [-230, -1362], [-400, -1362], [-400, -1130], [-800, -1130], [-800, -1362], [-1000, -1362]] as P[], ship: rect(-760, -14, -250, 160), bank: rect(452, -716, 540, -622) } as const;
/** 威兰特街一期和活动板房、航天产业园 */
export const WEIL = { x0: 2420, x1: 3260, z0: -1640, z1: -884 } as const, SPACE = { x0: 3420, x1: 5400, z0: -3420, z1: -1080 } as const;

// ───────── 城 ─────────
/** 城区最后能铺到的范围。西南沿着海滩，中间以滨海公路为界，东边以货运铁路为界 */
export const CITY: P[] = [[-2330, 790], [-2430, 200], [-2470, -500], [-2300, -1150], [-1960, -1760], [-1480, -2260], [-820, -2520], [-60, -2560], [560, -2260], [1100, -1860], [1560, -1400], [1840, -900], [1960, -500], [1960, -210], [1500, -215], [1000, -178], [560, -128], [200, -94], [-300, -72], [-760, -50], [-790, 130], [-1080, 190], [-1420, 290], [-1760, 430], [-2060, 640]];
/** 城长到多大（按 ordAt 的尺度）。850、960 的数字是推测 */
export const STAGES = [T.box, T.grow, T.city, T.prefab, T.model, T.space], SIZE = [640, 900, 1500, 1760, 2150, 2700];
export const grown = (ch: number): number => { let r = 0; STAGES.forEach((c, i) => { if (ch >= c) r = SIZE[i]; }); return r; };
export const ordAt = (x: number, z: number): number => Math.hypot((x + 60) * .86, (z + 250) * (z < -250 ? 1.05 : .9)) + 150 * wn(x, z, 560, 71) + 45 * wn(x, z, 170, 72);
/** s、t 是给落叶城那几个地块画法用的，这里就是中心坐标 */
export interface Lot { p: P[]; c: P; A: number; ord: number; seed: number; ux: number; uz: number; s: number; t: number }
/** 手工画的街。先后就是切分的先后 */
const SPINES: [P[], number][] = [
  [[[-2500, 300], [-1900, -60], [-1500, -210], [-1000, -300], [-500, -318], [0, -330], [600, -352], [1200, -420], [1980, -520]], 6], [[[-2480, -900], [-1900, -930], [-1180, -946], [-588, -950], [0, -962], [560, -985], [1100, -1080], [1880, -1180]], 6],
  [[[-1000, -1452], [-1500, -1500], [-2100, -1560]], 5.4], [[[30, 40], [40, -330], [30, -608], [20, -962], [60, -1500], [240, -2060], [330, -2500]], 6], [[[690, 40], [690, -352], [700, -640], [660, -985], [560, -1500], [520, -2300]], 6], [[[1280, 40], [1290, -430], [1300, -700], [1240, -1100], [1100, -1900]], 5.4], [[[-1500, 420], [-1480, -210], [-1440, -590], [-1470, -940], [-1560, -2300]], 5.4],
];
let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined;
const ext = (l: P[], d: number): P[] => { const a = l[0], b = l[1], y = l[l.length - 1], x = l[l.length - 2], u = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1; return [[a[0] + (a[0] - b[0]) / u * d, a[1] + (a[1] - b[1]) / u * d], ...l, [y[0] + (y[0] - x[0]) / v * d, y[1] + (y[1] - x[1]) / v * d]]; };
/** 街坊各章共用一套：同一块地能看着它从集装箱房变成楼 */
export function net() {
  const had = NET?.deref(); if (had) return had; const cuts: Cut[] = []; let q: Poly[] = [{ p: CITY, e: CITY.map(() => 0) }]; const cut = (l: P[], h: number, keep = true) => { q = q.flatMap(a => split(a, l, h, keep ? cuts : undefined)); };
  cut(ext(HAI, 60), 14, false); cut(ext(HENGP, 60), 11, false); cut(ext(BEIP, 10), 9, false); cut(ext(AVE, 60), 11, false); cut(ext(MAIN, 30), 17, false); cut(ext(FREIGHT, 30), 17, false); for (const [l, h] of SPINES) cut(ext(curve(l, 70), 60), h);
  const r = rng(8190); q = q.flatMap(a => subdivide(a, c => (c[0] > 760 && c[1] > -1000 ? 21000 : haiD(c[0], c[1]) < 190 && c[0] < -760 ? 9000 : Math.hypot(c[0] + 100, c[1] + 450) < 700 ? 12500 : 8600) * (1 + .5 * wn(c[0], c[1], 320, 73)), A => A > 3e4 ? 5.4 : A > 1.5e4 ? 4.6 : 3.6, r, cuts));
  const shut = Object.values(LOT), solid = [...shut.filter(s => s.length === 4), rect(-1000, -1450, -230, -1362), rect(-800, -1362, -400, -1130)];
  /** 被专用地块压住的街坊：沿那块地的边切一刀，留下大的一半 */ const trim = (p: P[]): P[] | undefined => { for (const s of solid) { if (!s.some(v => inside(p, v[0], v[1])) && !p.some(v => sdPoly(s, v[0], v[1]) < 4)) continue; let best: P[] | undefined; for (let i = 0; i < s.length; i++) { const a = s[i], b = s[(i + 1) % s.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = centroid(s); let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if ((m[0] - a[0]) * nx + (m[1] - a[1]) * nz > 0) { nx = -nx; nz = -nz; } const D = (v: P) => (v[0] - a[0]) * nx + (v[1] - a[1]) * nz - 5, o: P[] = []; for (let j = 0; j < p.length; j++) { const u = p[j], w = p[(j + 1) % p.length], du = D(u), dw = D(w); if (du >= 0) o.push(u); if (du * dw < 0) { const k = du / (du - dw); o.push([u[0] + (w[0] - u[0]) * k, u[1] + (w[1] - u[1]) * k]); } } if (o.length > 2 && areaOf(o) > (best ? areaOf(best) : 700)) best = o; } if (!best) return; p = best; } return p; };
  const l = q.map((a, i): Lot | undefined => {
    const p0 = inset(a, 2.6)?.p, p = p0 && trim(p0); if (!p || areaOf(p) < 420) return; const c = centroid(p); if (beach(c[0], c[1]) < 26) return; if (p.some(v => beach(v[0], v[1]) < 14)) return;
    const o = obb(p), h = Math.abs(o.ux) >= .7071 ? [o.ux, o.uz] : [-o.uz, o.ux], f = h[0] < 0 ? -1 : 1; return { p, c, s: c[0], t: c[1], A: areaOf(p), seed: 1000 + i * 37, ux: h[0] * f, uz: h[1] * f, ord: ordAt(c[0], c[1]) };
  }).filter((a): a is Lot => !!a).sort((a, b) => a.ord - b.ord);
  /* 穿过专用地块的街截掉 */ const open = cuts.flatMap((c): Cut[] => { const a = c.p[0], b = c.p[c.p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 5)), at = (i: number): P => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], bad = (q: P) => shut.some(s => sdPoly(s, q[0], q[1]) < 3); const o: Cut[] = []; let run = -1; for (let i = 0; i <= n + 1; i++) { const k = i > n || bad(at(i)); if (!k && run < 0) run = i; if (k && run >= 0) { if (run === 0 && i > n) return [c]; if (i - 1 - run > 3) o.push({ ...c, p: [at(run), at(i - 1)] }); run = -1; } } return o; });
  const o = { lots: l, cuts: open }; NET = new WeakRef(o); return o;
}
/** 用途：东边挨着货场的是仓库和厂；滨海公路两边在西头是木头别墅；大街两边是四到六层的楼；其余是自建房，像城乡结合部（904） */
export type Kind = 'villa' | 'ware' | 'yard' | 'works' | 'flat' | 'home' | 'civic' | 'park';
export function kindOf(l: Lot): Kind {
  const [x, z] = l.c, k = (l.seed * 7919 % 1009) / 1009; if (x < -780 && (haiD(x, z) < 150 || beach(x, z) < 330) && z > -260) return k > .93 ? 'park' : 'villa'; if (x > 700 && z > -640 || x > 1250 && z > -1150) return k < .56 ? 'ware' : k < .76 ? 'yard' : 'works'; if (railD(x, z) < 90) return k < .5 ? 'ware' : k < .72 ? 'yard' : 'home';
  if (k > .965) return 'civic'; if (k > .925 && l.A > 2600) return 'park'; return Math.min(aveD(x, z), hengD(x, z)) < 95 && x > -1300 || Math.hypot(x - 350, z + 700) < 240 || haiD(x, z) < 80 ? 'flat' : 'home';
}
// ───────── 完全归规划管的范围 ─────────
/** 离场地边多远。四边三百多米以内是过渡带 */
export const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
export const weightAt = (x: number, z: number): number => smooth(20, 370, edge(x, z) + 12 * wn(x, z, 260, 15) * smooth(20, 200, edge(x, z)));
/** 清出来、有人用过的地：海滩后面、城和厂区、路两边。这以外的草木和材质都照底图，边上按噪声弄毛 */
export function cleared(x: number, z: number): number {
  const n = 190 * wn(x, z, 520, 74) + 80 * wn(x, z, 170, 75) + 30 * wn(x, z, 60, 76), out = (r: readonly P[]) => Math.hypot(Math.max(r[0][0] - x, x - r[2][0], 0), Math.max(r[0][1] - z, z - r[2][1], 0)); const city = 1 - smooth(1650, 2150, ordAt(x, z) + n), shore = 1 - smooth(280, 760, beach(x, z) + n), east = 1 - smooth(60, 330, out(rect(WEIL.x0 + 200, WEIL.z0 + 200, WEIL.x1 - 200, WEIL.z1 - 200)) - 200 + n * .6), way = 1 - smooth(16, 60, Math.min(hengD(x, z), beiD(x, z), railD(x, z)) + n * .12); return Math.max(city, shore, east, way);
}
/** 航天产业园平整出来的地（1066） */
export function spaced(x: number, z: number): number { const a = Math.max(SPACE.x0 + 500 - x, x - SPACE.x1 + 500, 0), b = Math.max(SPACE.z0 + 500 - z, z - SPACE.z1 + 500, 0); return 1 - smooth(-60, 150, Math.hypot(a, b) - 500 + 60 * wn(x, z, 420, 77) + 30 * wn(x, z, 110, 78)); }
export { dem, noise2, rect, side, sdPoly };
/** 从岸线沿着 x 一点点往北找，离岸正好 d 米的地方 */
export function inlandAt(x: number, d: number): P { let z = 1700; while (z > BOX[1] + 60 && beach(x, z) < d) z -= Math.max(6, (d - beach(x, z)) * .55); return [x, z]; }
/** 登陆的滩头：八艘登陆舰冲滩的地方 */
export const LANDX = [-820, -590, -370, -140, 90, 310, 560, 800];
/** 登陆营地和后来的集装箱营房占的地 */
export const CAMP = { x0: -760, x1: 560, z0: -440, z1: 10 } as const;
/** 书里写到的几处小地方，各占一块街坊：码头边的小酒吧、班车站（819、820），港口外面的早餐铺（905） */
let SPOT: Map<number, 'bar' | 'coach' | 'breakfast'> | undefined;
export function spots() { if (SPOT) return SPOT; SPOT = new Map(); for (const [k, x, z] of [['bar', -120, -150], ['coach', -560, -390], ['breakfast', -330, -120]] as const) { let b = 1e9, w: Lot | undefined; for (const l of net().lots) { const d = Math.hypot(l.c[0] - x, l.c[1] - z); if (d < b && l.A > 1200 && !SPOT.has(l.seed)) { b = d; w = l; } } if (w) SPOT.set(w.seed, k); } return SPOT; }
/** 六道战壕：离岸多远、从哪儿到哪儿、折点间距 */
export const ROWS: [number, number, number, number][] = [[135, -1500, 2100, 74], [420, -1700, 2300, 92], [930, -1500, 2500, 110], [1550, -1200, 2300, 120], [2350, -900, 1900, 130], [3300, -700, 1500, 140]];
