// 薯条港的总体布局：海湾、岸线、顺着海湾弯的街、西北高地、跑道、西边工业区、沿海公路。坐标系 shutiao:，米，x 向东、z 向南，原点离岸约一百九十米。
// 书里写到的（括号里是章号）：海峡东口北岸，南面是沙滩，旁边有礁石滩，西北是能俯瞰全港的高地（671、679、693）；帐篷营地外三米高的土墙、一步宽的壕沟、削尖的木桩，西门外是屠宰摊（671）；
// 正南一条很窄的柚木码头伸到深水（679）；东边划给月族住，从帐篷草屋变成木窝棚（680、684）；高地上的军事基地和仓库，两头高处的哨塔和炮（691）；木屋小院、老码头边的滨海商业街，西边五六公里外的工业区和两条混凝土码头，沿海公路连着两边，路北是果园农场（717）；
// 基地旁两公里长的跑道（727）；木屋换成三层混凝土小楼，底层开店，泥路换成水泥路，砖石的市政厅，沿海大街一排酒吧（753）；最西头靠丛林的海边是别墅和沙滩（872）；城外铁丝网和围墙、农贸市场、伐木场、军营（1026）；滨海酒店和花园（1029）。
// 推测的：岸线的细处、每条街在哪儿、各栋楼的位置，和 753 以后城区一章比一章大多少（872、962）。后期大小照主会话定的：沿海四公里、进深近两公里。它是度假港，最高的是酒店，别处不超过四层。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { areaOf, centroid, curve, Field, inset, inside, obb, Path, sdPoly, split, type Cut, type P, type Poly } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'shutiao:', BOX: [number, number, number, number] = [-6900, -3900, 3600, 3500];
/** 章号：扎营、土墙和壕沟、木码头和酒馆、月族居住区、草屋换木窝棚、高地基地、打仗、木屋和工业区、跑道、三层小楼、别墅、长满（推测）、郊外、酒店花园 */
export const T = { camp: 666, fort: 671, pier: 677, moon: 680, shed: 684, base: 691, war: 693, town: 717, strip: 727, city: 753, villa: 872, big: 962, farm: 1026, hotel: 1029 } as const;

// ───────── 海 ─────────
/** 岸线，从西到东。照 baiyue.bin 在这里的零米线描的，只抹平了锯齿 */
export const COAST: P[] = curve([[-7300, 2960], [-7000, 2922], [-6400, 2920], [-6080, 3020], [-5800, 2990], [-5600, 2720], [-5400, 2540], [-5150, 2475], [-4850, 2400], [-4560, 2230], [-4300, 2090], [-4000, 1995], [-3700, 1895], [-3430, 1760], [-3200, 1590], [-2980, 1450], [-2700, 1400], [-2430, 1355], [-2150, 1385], [-1850, 1390], [-1640, 1215], [-1500, 950], [-1340, 700], [-1160, 490], [-900, 345], [-640, 256], [-350, 212], [-50, 182], [250, 122], [524, 45], [800, -28], [1100, -72], [1400, -118], [1700, -148], [2000, -138], [2300, -92], [2600, -118], [2880, -240], [3060, -480], [3210, -716], [3430, -905], [3648, -1150], [3900, -1330]], 80);
const SEA: P[] = [...COAST, [3900, 9000], [-7300, 9000]], near = new Field(BOX[0] - 100, BOX[1] - 100, BOX[2] + 100, BOX[3] + 100, 60, (x, z) => sdPoly(SEA, x, z));
/** 离岸线多少米，水里是负数 */
export const beach = (x: number, z: number): number => near.at(x, z) + 8 * wn(x, z, 190, 11) + 3 * wn(x, z, 60, 12);
/** 这里面朝大海的房子该转到的角度（−t 朝海） */
export const seaward = (x: number, z: number): number => { const h = 60, gx = near.at(x + h, z) - near.at(x - h, z), gz = near.at(x, z + h) - near.at(x, z - h); return Math.atan2(-gx, gz); };
/** 近海的水深，照地形会话量的那几个数 */
export const bed = (d: number): number => d < 100 ? -.019 * d : d < 300 ? mix(-1.9, -4.2, (d - 100) / 200) : d < 500 ? mix(-4.2, -6.6, (d - 300) / 200) : d < 800 ? mix(-6.6, -8.8, (d - 500) / 300) : mix(-8.8, -10.6, smooth(800, 1400, d));

// ───────── 顺着海湾弯的街 ─────────
/** 海湾这一段的岸线，抹得更圆，各条弧形街都从它往里平移 */
const BAY: P[] = (() => { const q = curve([[-1620, 1180], [-1470, 900], [-1270, 610], [-980, 390], [-560, 238], [-50, 178], [520, 52], [1100, -66], [1700, -140], [2280, -110], [2620, -124]], 60); return q; })();
const NRM: P[] = BAY.map((_, i) => { let x = 0, z = 0; for (let k = 1; k < 7; k++) { const a = BAY[Math.max(0, i - k)], b = BAY[Math.min(BAY.length - 1, i + k)]; x += b[0] - a[0]; z += b[1] - a[1]; } const l = Math.hypot(x, z) || 1; return [z / l, -x / l]; });
/** 离岸 d 米的一条弧。k 是弯曲不齐的程度：越往里越不像用尺子画的 */
const arc = (d: number, k: number, seed: number, i0 = 0, i1 = BAY.length): P[] => curve(BAY.slice(i0, i1).map((p, i): P => { const n = NRM[i + i0], w = d + k * wn(p[0] - d, p[1], 620, seed) + k * .4 * wn(p[0], p[1] + d, 210, seed + 1); return [p[0] + n[0] * w, p[1] + n[1] * w]; }).filter((_, i, a) => i % 4 === 0 || i === a.length - 1), 60);
/** 沿海大街（753）：沙滩后面一排棕榈，再往里就是它 */
export const HAI: P[] = arc(92, 0, 1);
/** 滨海商业街：老码头两边，比大街往里一条街（717） */
export const SHOP: P[] = arc(176, 6, 3, 14, 40);
export const PIER = { x: -52, z: 172, len: 400 } as const;
/** 老码头到市政厅的大路，再往西北上高地 */
export const AVE: P[] = curve([[-58, 96], [-74, -40], [-112, -210], [-150, -372]], 40);
export const JUN: P[] = curve([[-208, -478], [-330, -580], [-500, -720], [-640, -850], [-770, -960], [-930, -1010], [-1080, -1090], [-1180, -1230], [-1270, -1390], [-1350, -1490]], 50);
/** 高地北坡下去到跑道（727） */
export const RUNWAY_ROAD: P[] = curve([[-1560, -1880], [-1500, -2060], [-1390, -2240], [-1330, -2430], [-1290, -2640], [-1270, -2900]], 50);
/** 沿海公路：从大街西头绕过岬角后面，往西到工业区（717） */
export const YAN: P[] = curve([[-1244, 392], [-1470, 268], [-1790, 170], [-2300, 82], [-2790, 262], [-3230, 720], [-3680, 1210], [-4220, 1530], [-4780, 1760], [-5240, 1880], [-5620, 1920], [-6080, 1900]], 90);
/** 往北出城：穿过农田进林子（1026 树根掀翻的就是郊外这样的路） */
export const BEI: P[] = curve([[470, 58], [452, -140], [430, -420], [380, -760], [352, -1120], [330, -1500], [345, -1880], [420, -2330], [560, -2790], [640, -3260], [700, -3900]], 70);
export const HAIW = 6, YANW = 4.6;
/** 跑道：两公里长、四十五米宽 */
export const STRIP = { x0: -2080, x1: -60, z: -3060, w: 24, y: 8.2 } as const;
/** 高地顶上的基地 */
export const BASE = { x: -1480, z: -1660, a: 235, b: 200, y: 52 } as const;

const pts = (o: P[]) => new Path([o], 320), ph = pts(HAI), py = pts(YAN), pj = pts(JUN), pb = pts(BEI), pw = pts(RUNWAY_ROAD), pa = pts(AVE), ps = pts(SHOP); const dist = (p: Path) => (x: number, z: number): number => p.near(x, z)?.d ?? 1e4;
export const haiD = dist(ph), yanD = dist(py), junD = dist(pj), beiD = dist(pb), wayD = dist(pw), aveD = dist(pa), shopD = dist(ps);

export const LINES: Line[] = [
  /* 717 以前和 717–753 都是泥路 */ road('hai0', HAI.slice(10, 42), 2.6, RoadCls.Dirt, { from: T.moon, to: T.city, ruin: 0, through: true, lamps: false }), road('ave0', AVE, 2.8, RoadCls.Dirt, { from: T.pier, to: T.city, ruin: 0, through: true, lamps: false }), road('jun0', JUN, 2.8, RoadCls.Dirt, { from: T.base, to: T.city, ruin: 0, through: true, lamps: false }), road('yan0', [HAI[9], ...YAN], 3.8, RoadCls.Dirt, { from: T.town, to: T.city, ruin: 0, through: true, lamps: false }),
  road('hai', HAI, HAIW, RoadCls.Art, { from: T.city, ruin: 0, through: true, lamps: false }), road('ave', AVE, 7, RoadCls.St, { from: T.city, ruin: 0, through: true, lamps: false }), road('jun', JUN, 4.2, RoadCls.New, { from: T.city, ruin: 0, through: true, lamps: false }),
  road('yan', YAN, YANW, RoadCls.Art, { from: T.city, ruin: 0, through: true, lamps: false }), road('bei', BEI.filter(q => q[1] > -2280), 5, RoadCls.St, { from: T.city, ruin: 0, through: true, lamps: false }), /* 农田北头起是水泥路（1026） */ road('bei2', BEI.filter(q => q[1] < -2200), 4.6, RoadCls.New, { from: T.city, ruin: 0, through: true, lamps: false }), road('way', RUNWAY_ROAD, 3.6, RoadCls.New, { from: T.strip, ruin: 0, through: true, lamps: false }),
];

// ───────── 电和水（717 起） ─────────
/** 储氢站在海湾西边的岬角上，长面朝着城。y 是架子底板的标高，比林子的树梢高，柱子随山坡有长有短。位置是推测 */
export const RACK = { x: -1900, z: 950, a: 1.318, y: 56 } as const;
/** 从架子南端伸到海里的栈桥，沿架子的长轴：起点、终点、海上一段的标高 */
export const TRESTLE = { s0: 156, s1: 754, y: 8 } as const;
/** 涡轮检修平台 */ export const RIG = { x: -1180, z: 1880, a: .5 } as const;
/** 阿布航天的总装厂房（972 起），工业区西头 */ export const ABU = { x: -5960, z: 1730, a: .1 } as const; export const abuD = (x: number, z: number): number => Math.hypot(Math.max(0, Math.abs(x - ABU.x - 8) - 72), Math.max(0, Math.abs(z - ABU.z - 20) - 62));
/** 从沿海公路上岬角的路 */ export const capeRoad: P[] = curve([[-1792, 170], [-1820, 300], [-1900, 440], [-1960, 560], [-1985, 680], [-1975, 760]], 40);
const pc = new Path([capeRoad], 320); /** 离这条路多远 */ export const capeD = (x: number, z: number): number => pc.near(x, z)?.d ?? 1e4;
const spin = (o: { x: number; z: number; a: number }, x0: number, z0: number, x1: number, z1: number): P[] => { const c = Math.cos(o.a), d = Math.sin(o.a); return ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as P[]).map(([s, t]) => [o.x + c * s - d * t, o.z + d * s + c * t]); };
export const rackLot = (): P[] => spin(RACK, -860, -130, 900, 320), rigLot = (): P[] => spin(RIG, -110, -90, 120, 90);

// ───────── 手工场地 ─────────
export const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** 市政厅和门前广场、滨海酒店和花园 */
export const HALL = { x: -166, z: -436, a: -.13 } as const, HOTEL = { x: 1330, z: -300, a: -.13 } as const
/** 一组水塔（753 起，位置是推测）：离海六百多米，在两条往里走的路中间 */ export const WATER = { x: -880, z: -290, a: .28 } as const;
const turn = (o: { x: number; z: number; a: number }, p: P[]): P[] => { const c = Math.cos(o.a), d = Math.sin(o.a); return p.map(([s, t]) => [o.x + c * s - d * t, o.z + d * s + c * t]); };
export const LOT = { hall: turn(HALL, rect(-62, -46, 62, 78)), hotel: turn(HOTEL, rect(-92, -118, 92, 72)), /** 水塔广场 */ water: turn(WATER, rect(-66, -62, 66, 62)) } as const;
/** 工业区：场地、两条混凝土码头、填平的标高 */
export const IND = { p: [[-6120, 1560], [-5500, 1500], [-4700, 1560], [-4560, 1900], [-4680, 2290], [-5000, 2420], [-5330, 2470], [-5560, 2640], [-5760, 2900], [-6080, 2900]] as P[], y: 4.4, piers: [{ x: -5250, z: 2468, len: 330, w: 11 }, { x: -4960, z: 2404, len: 360, w: 9 }] } as const;

// ───────── 城 ─────────
/** 城区最后能铺到的范围：南边是沿海大街，西边到岬角和高地脚下，东边到山前 */
export const CITY: P[] = [[-1660, 850], [-1700, 560], [-1660, 260], [-1580, 20], [-1480, -190], [-1290, -390], [-1010, -540], [-760, -690], [-580, -880], [-470, -1200], [-420, -1540], [-210, -1760], [240, -1860], [720, -1880], [1210, -1840], [1640, -1700], [1960, -1450], [2120, -1110], [2170, -760], [2250, -440], [2470, -226], ...HAI.filter(p => p[0] < 2440 && p[1] < 960).reverse()];
export const STAGES = [T.town, T.city, T.villa, T.big, T.farm], SIZE = [560, 900, 1180, 1520, 2300];
export const grown = (ch: number): number => { let r = 0; STAGES.forEach((c, i) => { if (ch >= c) r = SIZE[i]; }); return r; };
/** 离老码头多远：沿着海长得快，往里长得慢 */
export const ordAt = (x: number, z: number): number => Math.hypot((x + 40) * .6, Math.max(0, near.at(x, z)) * 1.12) + 95 * wn(x, z, 520, 71) + 34 * wn(x, z, 170, 72);
export interface Lot { p: P[]; c: P; A: number; ord: number; seed: number; ux: number; uz: number; s: number; t: number }
let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined;
const ext = (l: P[], d: number): P[] => { const a = l[0], b = l[1], y = l[l.length - 1], x = l[l.length - 2], u = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1; return [[a[0] + (a[0] - b[0]) / u * d, a[1] + (a[1] - b[1]) / u * d], ...l, [y[0] + (y[0] - x[0]) / v * d, y[1] + (y[1] - x[1]) / v * d]]; };
/** 从海边往里的几条路，走向各不相同，也不笔直 */
const RAYS: [P[], number][] = [[[[-1330, 560], [-1470, 420], [-1690, 330]], 5], [[[-900, 420], [-960, 180], [-1090, -120], [-1130, -480]], 5], [[[-540, 300], [-560, 60], [-640, -240], [-800, -520], [-860, -640]], 5], [[[980, 40], [930, -260], [820, -620], [800, -1020], [860, -1480], [960, -1880]], 5.4], [[[1560, -60], [1500, -380], [1380, -760], [1340, -1180], [1420, -1800]], 5], [[[2060, -60], [1960, -420], [1800, -800], [1760, -1260], [1800, -1620]], 5]];
/** 平行于海岸的几条街：离岸多远、弯多少、半宽 */
const RINGS: [number, number, number][] = [[176, 6, 4.6], [452, 58, 4.8], [806, 84, 4.8], [1230, 96, 4.8]];
/** 街区里头的小街：每切一刀都斜一点、弯一点，两边对不齐，多半是丁字路口 */
function wind(a: Poly, r: () => number, cuts: Cut[], depth = 0): Poly[] {
  const A = areaOf(a.p), c = centroid(a.p), d = near.at(c[0], c[1]), T0 = (d < 190 ? 5600 : d < 460 ? 7600 : 10500) * (1 + .6 * wn(c[0], c[1], 260, 73)); if (A < T0 * (.72 + r() * .7) || depth > 12) return [a]; const o = obb(a.p); if (o.b < 9) return [a];
  const long = o.a > o.b * 1.2, t = (r() - .5) * .42 * o.a, sh = d < 190 ? .16 : 1, sk = (r() - .5) * (long ? .62 : .4) * sh, vx = -o.uz + o.ux * sk, vz = o.ux + o.uz * sk, L = o.b * 1.15, bow = (r() - .5) * .34 * o.b * sh, qx = o.cx + o.ux * t, qz = o.cz + o.uz * t, l: P[] = [-1.9, -1, -.5, 0, .5, 1, 1.9].map(u => { const k = Math.abs(u) > 1 ? 0 : bow * (1 - u * u); return [qx + vx * L * u + o.ux * k, qz + vz * L * u + o.uz * k]; });
  const q = split(a, l, A > 2.4e4 ? 4.2 : A > 1.2e4 ? 3.7 : 3, cuts); return q.length < 2 ? [a] : q.flatMap(k => wind(k, r, cuts, depth + 1));
}
/** 街坊各章共用一套：同一块地能看着它从木屋变成小楼 */
export function net() {
  const had = NET?.deref(); if (had) return had; const cuts: Cut[] = []; let q: Poly[] = [{ p: CITY, e: CITY.map(() => 0) }]; const cut = (l: P[], h: number, keep = true) => { q = q.flatMap(a => split(a, l, h, keep ? cuts : undefined)); };
  cut(ext(BEI, 60), 8, false); cut([[-46, 220], ...AVE, [-168, -476], ...JUN], 9.4, false); for (const [l, h] of RAYS) cut(ext(curve(l, 60), 80), h); RINGS.forEach(([d, k, h], i) => cut(ext(arc(d, k, 3 + i * 2), 90), h));
  const r = rng(7530); q = q.flatMap(a => wind(a, r, cuts));
  const shut = Object.values(LOT), trim = (p: P[]): P[] | undefined => { for (const s of shut) { if (!s.some(v => inside(p, v[0], v[1])) && !p.some(v => sdPoly(s, v[0], v[1]) < 4)) continue; let best: P[] | undefined; for (let i = 0; i < s.length; i++) { const a = s[i], b = s[(i + 1) % s.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = centroid(s); let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if ((m[0] - a[0]) * nx + (m[1] - a[1]) * nz > 0) { nx = -nx; nz = -nz; } const o: P[] = []; for (let j = 0; j < p.length; j++) { const u = p[j], v = p[(j + 1) % p.length], du = (u[0] - a[0]) * nx + (u[1] - a[1]) * nz - 5, dv = (v[0] - a[0]) * nx + (v[1] - a[1]) * nz - 5; if (du >= 0) o.push(u); if (du * dv < 0) { const k = du / (du - dv); o.push([mix(u[0], v[0], k), mix(u[1], v[1], k)]); } } if (o.length > 2 && (!best || areaOf(o) > areaOf(best))) best = o; } if (!best || areaOf(best) < 360) return; p = best; } return p; };
  const l = q.map((a, i): Lot | undefined => { const p0 = inset(a, 2.4)?.p, p = p0 && trim(p0); if (!p || areaOf(p) < 380) return; const c = centroid(p); if (p.some(v => near.at(v[0], v[1]) < 70)) return; const o = obb(p), h = Math.abs(o.ux) >= .7071 ? [o.ux, o.uz] : [-o.uz, o.ux], f = h[0] < 0 ? -1 : 1; return { p, c, s: c[0], t: c[1], A: areaOf(p), seed: 1000 + i * 37, ux: h[0] * f, uz: h[1] * f, ord: ordAt(c[0], c[1]) }; }).filter((a): a is Lot => !!a).sort((a, b) => a.ord - b.ord);
  /* 穿过专用地块的街截掉 */ const open = cuts.flatMap((c): Cut[] => { const a = c.p[0], b = c.p[c.p.length - 1], L = c.p.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - c.p[i][0], v[1] - c.p[i][1]), 0); if (!shut.some(s => c.p.some(v => sdPoly(s, v[0], v[1]) < 40))) return [c]; const n = Math.max(1, Math.ceil(L / 5)), Q: P[] = []; for (let i = 0; i < c.p.length - 1; i++) { const u = c.p[i], v = c.p[i + 1], k = Math.max(1, Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1]) / 5)); for (let j = 0; j < k; j++) Q.push([mix(u[0], v[0], j / k), mix(u[1], v[1], j / k)]); } Q.push(b); void a; void n; const o: Cut[] = []; let run: P[] = [], first = true; const end = (last: boolean) => { if (run.length > 3) o.push({ p: run, hw: c.hw, h0: first ? c.h0 : 0, h1: last ? c.h1 : 0 }); run = []; first = false; }; for (const v of Q) if (shut.some(s => sdPoly(s, v[0], v[1]) < 3)) end(false); else run.push(v); end(true); return o; });
  const o = { lots: l, cuts: open }; NET = new WeakRef(o); return o;
}
/** 用途。大街上是酒吧旅馆；商业街和老码头一带铺面连着铺面；东边是月族住的老片区，院子大一点；其余是带小院的三层小楼 */
export type Kind = 'bar' | 'shop' | 'home' | 'yard' | 'civic' | 'park';
export function kindOf(l: Lot): Kind {
  const [x, z] = l.c, k = (l.seed * 7919 % 1009) / 1009, d = near.at(x, z); if (d < 172) return k > .9 ? 'park' : 'bar'; if (k > .972) return 'civic'; if (k > .9 && l.A > 2400) return 'park'; if (shopD(x, z) < 74 && Math.abs(x + 60) < 620 || aveD(x, z) < 66 || beiD(x, z) < 52 && d < 900) return 'shop'; return x > 620 || d > 900 || x < -900 || (l.seed * 31 % 97) / 97 < .22 ? 'yard' : 'home';
}

// ───────── 地面 ─────────
const boxD = (x: number, z: number, q: { x: number; z: number; a: number; b: number }) => { const u = Math.max(0, Math.abs(x - q.x) - q.a), v = Math.max(0, Math.abs(z - q.z) - q.b); return Math.hypot(u, v); };
export const baseD = (x: number, z: number) => boxD(x, z, BASE), stripD = (x: number, z: number) => boxD(x, z, { x: (STRIP.x0 + STRIP.x1) / 2, z: STRIP.z + 60, a: (STRIP.x1 - STRIP.x0) / 2 + 60, b: 150 });
/** 工业区码头边挖深的港池：往外两三百米慢慢回到原来的海床 */
const dredge = (x: number, z: number): number => { const u = Math.max(0, Math.abs(x + 5100) - 250), v = Math.max(0, Math.abs(z - 2700) - 130); return 1 - smooth(0, 270, Math.hypot(u, v)); };
/** 没有人动过的地面 */
export function natural(x: number, z: number): number {
  const d = beach(x, z), real = dem(x, z); if (d <= 0) { const o = bed(-d) - .2 * wn(x, z, 90, 23) * smooth(0, 60, -d); return mix(o, Math.min(real, -.4), smooth(260, 700, -d)); }
  const land = Math.max(real, 2.6 + 4.6 * smooth(80, 1900, d)) + .35 * wn(x, z, 170, 22), b = 2.7 * smooth(0, 62, d) + .25 * wn(x, z, 40, 24) * smooth(20, 80, d); return mix(b, land, smooth(48, 170, d));
}
/** 整平以后的地面。stage 0 没有人，1 有基地（691），2 有工业区（717），3 有跑道（727） */
export function shape(x: number, z: number, stage: number): number {
  let h = natural(x, z); if (!stage) return h; const b = baseD(x, z); if (b < 130) h = mix(BASE.y + .3 * wn(x, z, 120, 25), h, smooth(0, 130, b)); if (stage < 2) return h;
  const i = sdPoly(IND.p as P[], x, z); if (i < 90) h = mix(IND.y, h, smooth(-30, 90, i)); const k = dredge(x, z); if (k > 0 && h < .5) h = mix(h, Math.min(h, -11), k * smooth(-10, -60, beach(x, z))); if (stage < 3) return h; const s = stripD(x, z); if (s < 160) h = mix(STRIP.y, h, smooth(0, 160, s)); return h;
}
export const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
/** 城和它前面的海湾 */
const TOWN: P[] = [[-1660, 850], [-1700, 560], [-1660, 260], [-1580, 20], [-1480, -190], [-1290, -390], [-1010, -540], [-760, -690], [-580, -880], [-470, -1200], [-420, -1540], [-210, -1760], [240, -1860], [720, -1880], [1210, -1840], [1640, -1700], [1960, -1450], [2120, -1110], [2170, -760], [2250, -440], [2560, -160], [2620, 160], [1700, 420], [500, 640], [-300, 860], [-1000, 1060], [-1500, 1240]];
const IND2: P[] = [...IND.p.slice(0, 4), [-4640, 2300], [-4640, 2900], [-5000, 3000], [-5500, 2960], [-5800, 3010], [-6100, 2960]] as P[];
/** 最西头的海滩和别墅（872）、路北的果园农场 */
export const VILLA: P[] = [[-4080, 1700], [-3560, 1470], [-3260, 1230], [-3040, 1060], [-2790, 1040], [-2640, 1180], [-2660, 1440], [-2960, 1540], [-3240, 1690], [-3480, 1860], [-3760, 1980], [-4080, 2080]];
export const FARM: P[] = [[-1830, 60], [-2280, -40], [-2780, 110], [-3230, 540], [-3640, 1010], [-4100, 1330], [-4520, 1500], [-4660, 1240], [-4480, 760], [-4020, 330], [-3560, -60], [-3060, -360], [-2560, -500], [-2080, -430], [-1780, -200]], FARM2: P[] = [[-280, -1980], [260, -1960], [760, -2000], [1260, -1980], [1500, -2240], [1420, -2620], [940, -2780], [420, -2760], [-60, -2660], [-330, -2360]];
/** 工业区和别墅之间那段海湾（693 章打仗、沉船的地方） */
const COVE: P[] = [[-4760, 1760], [-4040, 1560], [-4000, 1980], [-4060, 2380], [-4480, 2560], [-4760, 2700]];
const WF = new Field(BOX[0] - 100, BOX[1] - 100, BOX[2] + 100, BOX[3] + 100, 50, (x, z) => {
  const n = 46 * wn(x, z, 260, 15) + 20 * wn(x, z, 90, 16), a = (p: P[], u: number, v: number) => 1 - smooth(u, v, sdPoly(p, x, z) + n); return Math.max(a(TOWN, 110, 400), a(IND2, 90, 330), a(VILLA, 70, 240), a(COVE, 40, 280), a(FARM, 50, 220), a(FARM2, 50, 220), 1 - smooth(60, 230, baseD(x, z) + n), 1 - smooth(60, 260, stripD(x, z) + n), 1 - smooth(26, 110, Math.min(yanD(x, z), junD(x, z), beiD(x, z), wayD(x, z)) + n * .3));
});
export const weightAt = (x: number, z: number): number => clamp(WF.at(x, z)) * smooth(15, 260, edge(x, z));
export { clamp, dem, mix, noise2, rng, sdPoly, smooth, wn };
