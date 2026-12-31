// 永夜港：南方军团在大陆最南端的殖民港口，几十万人。坐标 ll:18.62,-34.05，米，x 向东、z 向南。规划和分期。
// 写到的：隔海是南极，码头上有售票处、邮局、三轮车和旅馆（817）；一条条狭长的码头，战时停满军舰和水上飞机（883）；没有集装箱吊车，靠传送带和便宜的劳力（904）；
//   西北部城区住威兰特人，十四号路通到广播站（893–895），附近有三号街道、第 12 号街区（899、900）；北部城区乱，边上是窝棚，有光荣街（932）；总督府旁边是医院（931）；
//   黑水巷在北郊迎风口、城市的排污口下面（884、892），卡特诺德监狱在它南面（930），罐头厂在它的西南角（890）；联盟从港口登陆，轰炸机先炸机场（929–930）。
// 推测：每样东西的确切位置、街网、码头的根数和长度、防波堤、淡化厂、发电厂、海角炮台；城市排污走明渠，先进北边的洼地，再往西流走。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Field, centroid, inside, sdPoly, type P, type Poly } from '../../poly.ts';
import { RoadCls, Z, cutBy, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:18.62,-34.05';
/** 建城（废土纪元以前是战前的旧城）、备战、广播站被围、封锁和整肃、登陆、光荣街一战、联盟的前进基地、修整 */
export const T = { town: 1, war: 883, siege: 893, seal: 897, land: 930, end: 932, base: 933, mend: 946 } as const;
export const BOX: [number, number, number, number] = [-8300, -7500, 7700, 6300];
/** 码头前沿的地坪 */ export const YQ = 3.6;

// ───────── 港口的坐标：s 沿码头前沿往东，t 往海里，原点在前沿正中 ─────────
export const PORT = { x: 2900, z: 2490, g: .035 } as const; const CG = Math.cos(PORT.g), SG = Math.sin(PORT.g);
export const pw = (s: number, t: number): P => [PORT.x + s * CG - t * SG, PORT.z + s * SG + t * CG];
export const ps = (x: number, z: number): P => { const u = x - PORT.x, v = z - PORT.z; return [u * CG + v * SG, v * CG - u * SG]; };
export const pr = (s0: number, t0: number, s1: number, t1: number): P[] => [pw(s0, t0), pw(s1, t0), pw(s1, t1), pw(s0, t1)];
/** 前沿的半长、港口区往内陆的深度 */ export const HS = 2250, DEEP = 830;
/** 十根狭长的码头：位置、半宽、伸出去多远 */ export const PIERS = Array.from({ length: 10 }, (_, i) => ({ s: -1935 + i * 430, hw: i > 6 ? 17 : 13, L: 620 + (i * 7 % 10) * 16 }));
/** 防波堤的中线 */ export const MOLES: P[][] = [[[-620, 3200], [-420, 3620], [250, 4010], [1250, 4240], [2450, 4330], [3300, 4330]], [[6050, 2420], [6320, 3000], [6260, 3720], [5700, 4200], [4900, 4360], [4060, 4380]]];

// ───────── 海岸 ─────────
/** 真实岸线（福尔斯湾北岸）；x 580–5150 一段填平、拉直成码头前沿 */
export const COAST: P[] = [[-15000, -16000], [-15000, 1700], [-9000, 2290], [-8500, 2730], [-8000, 3120], [-7500, 3760], [-7000, 4080], [-6500, 4350], [-6000, 4510], [-5500, 4390], [-5000, 4310], [-4500, 4020], [-4000, 3800], [-3500, 3440], [-3000, 3300], [-2500, 3210], [-2000, 3350], [-1500, 3370], [-1000, 3320], [-500, 3130], [-90, 2560], [250, 2470], pw(-HS - 70, 0), pw(HS + 70, 0), [5500, 2500], [6000, 2440], [6500, 2400], [7000, 2360], [7500, 2180], [8000, 1850], [8500, 1780], [9000, 1620], [15000, 700], [15000, -16000]];
let coast: Field | undefined;
/** 离水边多远，岸上为正 */
export const dry = (x: number, z: number): number => { const v = (coast ??= new Field(BOX[0] - 500, BOX[1] - 500, BOX[2] + 500, BOX[3] + 500, 40, (a, b) => -sdPoly(COAST, a, b))).at(x, z), o = smooth(0, 300, Math.abs(ps(x, z)[0]) - HS - 60); return v + o * (24 * wn(x, z, 420, 71) + 8 * wn(x, z, 120, 72)); };
const alongD = (p: P[], x: number, z: number): number => { let d = 1e9; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], u = p[i + 1][0] - a, v = p[i + 1][1] - b, k = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a - u * k, z - b - v * k)); } return d; };
/** 离防波堤中线多远 */ export const moleD = (x: number, z: number): number => Math.min(alongD(MOLES[0], x, z), alongD(MOLES[1], x, z));

// ───────── 一块一块单独做的地方 ─────────
export interface Lot4 { x: number; z: number; a: number; b: number; r: number }
export const box = (x: number, z: number, a: number, b: number, r = 0): P[] => ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * Math.cos(r) - v * Math.sin(r), z + u * Math.sin(r) + v * Math.cos(r)]);
const inPort = (s0: number, t0: number, s1: number, t1: number): Lot4 => { const [x, z] = pw((s0 + s1) / 2, (t0 + t1) / 2); return { x, z, a: (s1 - s0) / 2, b: (t1 - t0) / 2, r: PORT.g }; };
/** 黑水巷长到了哪里：沿着明渠和几条土路乱伸出去 */ export const HEI: P[] = [[-2720, -3600], [-2180, -3440], [-1560, -3520], [-1240, -3180], [-820, -3260], [-420, -3440], [120, -3400], [460, -3610], [1040, -3560], [1600, -3800], [1540, -4180], [930, -4300], [860, -4760], [240, -4900], [110, -5420], [-420, -5620], [-900, -5330], [-1420, -5560], [-1980, -5290], [-2420, -5180], [-2380, -4760], [-3050, -4640], [-3420, -4300], [-2900, -4060]];
const hei0 = new Field(-4300, -6500, 2500, -2300, 40, (x, z) => -sdPoly(HEI, x, z));
/** 排污明渠：从城北的排污口往下，穿过黑水巷，往西流到低地 */
export const DITCH: P[] = [[-240, -3330], [-420, -3640], [-900, -3880], [-1500, -4150], [-2150, -4330], [-2900, -4390], [-3900, -4520], [-5200, -4660], [-6600, -4560], [-7600, -4700], [-9400, -4800]];
export const ditchD = (x: number, z: number): number => alongD(DITCH, x, z);
/** 战前的冰坞（推测）：海湾西岸伸进海里的两道高墙，把南极拖来的冰山关在中间 */ export const BING: Lot4 = { x: -3350, z: 3900, a: 350, b: 830, r: .1 };
/** 冰坞自己的坐标：u 往东，v 往海里 */ export const bw = (x: number, z: number): P => { const c = Math.cos(BING.r), k = Math.sin(BING.r), u = x - BING.x, v = z - BING.z; return [u * c + v * k, v * c - u * k]; };
/** 坞里靠岸的一半是平的：战前是化冰的平台，后来淤成了地 */ export const bingFill = (x: number, z: number): number => { const [u, v] = bw(x, z); return Math.abs(u) > 345 || v < -840 ? 0 : smooth(-205, -222, v) * smooth(345, 325, Math.abs(u)) * smooth(-840, -800, v); };
/** 战前沿海的六组挡风楼（推测）：每组三面帆 */ export const FANS: Lot4[] = [...[-1720, -420, 840, 1780].map((s): Lot4 => { const [x, z] = pw(s, -900); return { x, z, a: 256, b: 46, r: PORT.g }; }), { x: -1750, z: 1370, a: 256, b: 46, r: .08 }, { x: -3300, z: 1215, a: 256, b: 46, r: .06 }];
export const SPOTS: Record<string, Lot4> = {
  bing: BING, ...Object.fromEntries(FANS.map((q, i) => ['fan' + i, q])),
  piao: inPort(-880, -352, -690, -214), youju: inPort(-1112, -352, -920, -214), xiang: inPort(-668, -352, -560, -214),
  shui: { x: 60, z: 2400, a: 250, b: 250, r: -.12 }, paotai: { x: -5850, z: 3840, a: 230, b: 180, r: .12 },
  fu: { x: 560, z: 560, a: 200, b: 170, r: .084 }, yiyuan: { x: 895, z: 588, a: 112, b: 170, r: .084 }, weishu: { x: 1420, z: 60, a: 128, b: 84, r: .084 },
  guangbo: { x: -4566, z: -1296, a: 122, b: 102, r: .126 }, gongyuan: { x: -2560, z: -300, a: 170, b: 118, r: .126 }, mati: { x: 312, z: -1590, a: 27, b: 21, r: .1 },
  jianyu: { x: 260, z: -3130, a: 235, b: 165, r: .02 }, guantou: { x: -2360, z: -3560, a: 78, b: 58, r: .3 }, duchang: { x: -980, z: -4560, a: 62, b: 58, r: -.35 }, yuanshuai: { x: 1040, z: -2215, a: 25, b: 24, r: .1 }, jishi: { x: -330, z: -4330, a: 96, b: 44, r: .2 }, poshi: { x: -1610, z: -4760, a: 17, b: 14, r: .5 }, feichang: { x: 820, z: -3860, a: 92, b: 56, r: .12 },
  jichang: { x: 6060, z: -1560, a: 1240, b: 270, r: -1.45 }, dianchang: { x: 6150, z: 1960, a: 330, b: 215, r: .02 }, danhua: { x: -1500, z: 3000, a: 210, b: 120, r: .04 }, xunlian: { x: 3700, z: -4200, a: 520, b: 330, r: .1 },
};
export const LOTS: [string, P[]][] = [['front', pr(-HS - 60, -206, HS + 60, 800)], ...Object.entries(SPOTS).map(([id, q]): [string, P[]] => [id, box(q.x, q.z, q.a, q.b, q.r)])];
export const lot = (id: string): P[] => LOTS.find(q => q[0] === id)![1];
const BB = LOTS.map(([, q]) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of q) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; });
/** 落在哪块单独画的地里（外扩 m 米） */
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (let i = 0; i < LOTS.length; i++) { const b = BB[i]; if (x < b[0] - m || x > b[2] + m || z < b[1] - m || z > b[3] + m) continue; if (sdPoly(LOTS[i][1], x, z) < m) return LOTS[i][0]; } return undefined; };

// ───────── 干道 ─────────
const A = RoadCls.Art, S = RoadCls.St, L = RoadCls.Lane, D = RoadCls.Dirt, dull = { ruin: .12, through: true };
/** 十四号路：横贯东西，西段正对广播站（893） */ const R14: P[] = [[-9200, -1900], [-7200, -1560], [-5300, -1262], [-4500, -1172], [-3000, -983], [-900, -718], [1716, -497], [4830, -240], [5500, -170], [6500, -60], [8600, 120]];
/** 海边的大路 */ const HAI: P[] = [[-9200, 560], [-7400, 720], [-5800, 930], [-4300, 1240], [-2600, 1360], [-900, 1500], pw(-2350, -830), pw(-900, -830), pw(900, -830), pw(2350, -830), [6300, 1490], [7600, 1260], [8800, 900]];
/** 中央大道：码头 → 市中心 → 北门 → 大荒漠 */ const ZH: P[] = [pw(-900, -206), pw(-900, -830), [1880, 700], [1716, -497], [1660, -1500], [1650, -2496], [1720, -3700], [1880, -5000], [1960, -6400], [2060, -8400]];
/** 环路：贴着各片方格的边走，拐角是直的，几片错开 */ const HUAN: P[] = [[-5512, 960], [-5290, -800], [-5062, -2620], [-5025, -2900], [-4750, -2866], [-2900, -2634], [-930, -2384], [-870, -2720], [-600, -2696], [600, -2575], [1650, -2496], [1960, -2572], [3200, -2785], [4160, -2950], [4417, -2994], [4465, -2730], [4700, -1360], [4840, -240], [5196, -206], [5180, 60], [5120, 1000], pw(2350, -830)];
/** 西大街 */ const XI: P[] = [[-900, 1500], [-820, 420], [-900, -718], [-960, -1600], [-930, -2384]];
export const TRUNK: Line[] = [
  road('r14', R14, 7, A, dull), road('hai', HAI, 7, A, dull), road('zh', ZH, 9, A, dull), road('huan', HUAN, 6, A, dull), road('xi', XI, 6, A, dull),
  road('hou', [pw(-2350, -206), pw(2350, -206)], 5.5, S, dull), road('gx', [pw(-2350, -830), pw(-2350, -120)], 5, S, dull), road('gd', [pw(2338, -830), pw(2338, -120)], 5, S, dull),
];
/** 干道以外的手工小路：海角、机场、监狱、黑水巷、窝棚 */
export const BYWAYS: Line[] = [
  road('jiao', [[-4300, 1240], [-4500, 2000], [-4900, 2800], [-5500, 3300], [-5850, 3660]], 3.4, S, dull), road('jiao2', [[-2600, 1360], [-2650, 2100], [-2500, 2800], [-1900, 3020], [-1500, 2880]], 3, L, dull), road('jiao3', [[-4500, 2000], [-3600, 2250], [-2650, 2100], [-1500, 1960], [-900, 1500]], 3, L, dull),
  road('jch', [[4830, -240], [5300, -900], [5480, -1500]], 4, S, dull), road('jy', [[0, -2636], [40, -2960]], 3.6, S, dull), road('xl', [[1800, -4400], [2500, -4330], [3180, -4260]], 3.4, S, dull),
  road('hs1', [[-930, -2384], [-1100, -3000], [-1050, -3700], [-1220, -4160], [-1300, -4700], [-1050, -5300]], 2.6, D), road('hs2', [[-2700, -3700], [-1900, -3800], [-1050, -3700], [-300, -3860], [400, -4060], [1100, -4120], [1760, -4040]], 2.6, D), road('hs3', [[-2350, -4660], [-1300, -4700], [-600, -4760], [60, -4640], [700, -4720]], 2.2, D), road('hs4', [[-300, -3860], [-180, -4240], [60, -4640], [40, -5180]], 2.2, D), road('hs5', [[-3900, -2760], [-3300, -3140], [-2700, -3700], [-2350, -4660], [-1900, -5100]], 2.4, D),
  road('pn1', [[1690, -3180], [2500, -3060], [3500, -3140], [4417, -2994]], 2.4, D), road('pn2', [[3200, -2785], [3460, -3140], [3300, -3700]], 2.2, D),
];

// ───────── 几片小方格 ─────────
/** wei 西北部城区；wei2 它南面的花园住宅；zhong 市中心；bei 北部城区西半；bei2 东半；dong 工人和仓库；gang 码头后面 */
export type Quarter = 'gang' | 'wei' | 'wei2' | 'zhong' | 'bei' | 'bei2' | 'dong';
interface Grid { o: P; g: number; s: [number, number][]; t: [number, number][] }
const run = (a: number, b: number, n: number, hw: number, wob = 0, big = 0): [number, number][] => Array.from({ length: n }, (_, i) => [a + (b - a) * i / (n - 1) + wob * Math.sin(i * 7.3 + a), big && i % big === 1 ? hw + 1.8 : hw]);
export const GRIDS: Record<Quarter, Grid> = {
  gang: { o: [PORT.x, PORT.z], g: PORT.g, s: [-2110, -1890, -1660, -1440, -1290, -1120, -680, -450, -230, -10, 210, 430, 660, 900, 1130, 1370, 1610, 1850, 2100].map((s, i) => [s, i % 5 === 2 ? 4.6 : 3]), t: [[-360, 3], [-512, 4.4], [-668, 3]] },
  wei: { o: [-3000, -983], g: .126, s: run(-2150, 2050, 20, 3.6, 0, 5), t: [[-190, 3.6], [-390, 5], [-590, 3.6], [-790, 3.6], [-990, 4.4], [-1190, 3.6], [-1390, 3.6], [-1590, 3.6]] },
  wei2: { o: [-3000, -983], g: .126, s: run(-2150, 2050, 15, 3.6, 0, 4), t: [[230, 3.4], [480, 4.6], [730, 3.4], [980, 3.4], [1240, 3.4], [1500, 3.4], [1760, 3.4], [2020, 3.4]] },
  zhong: { o: [1716, -497], g: .084, s: run(-2540, -180, 12, 4, 0, 4), t: [[220, 4], [430, 4], [640, 5.4], [860, 4], [1290, 4], [1500, 4], [1720, 4], [1930, 4]] },
  bei: { o: [300, -1600], g: .1, s: [[-1230, 3], [-1040, 3.4], [-820, 3], [-590, 3], [-370, 3.4], [-160, 3], [52, 6], [270, 3], [480, 3], [700, 3.4], [930, 3], [1140, 3]], t: [[-900, 3], [-690, 3], [-470, 3.4], [-240, 3], [-38, 4.6], [170, 3], [390, 3], [600, 3.4], [800, 3]] },
  bei2: { o: [3100, -1500], g: -.17, s: run(-1500, 1650, 15, 3, 24, 5), t: run(-1200, 1300, 13, 3, 20, 4) },
  dong: { o: [3500, 750], g: .06, s: run(-1650, 1650, 12, 3.6, 0, 4), t: run(-1000, 900, 9, 3.4, 0, 3) },
};
/** 光荣街：北部城区西半边那条宽的南北街（932） */ export const GLORY = { q: 'bei', s: 52 } as const;
const R0: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]]; export const REGION = R0;
const raw = (id: string, pts: P[], hw: number): Line => ({ id, pts, hw, cls: S, raw: true });
/** 先切大块：贯通的干道，两头伸到区域外面 */
const FRAME: Line[] = [raw('r14', R14, 7), raw('hai', HAI, 7), raw('zh', [pw(-900, 6000), pw(-900, -190), ...TRUNK[2].pts.slice(1), [2070, -9000]], 9), raw('gx', [pw(-2350, -900), pw(-2350, 6000)], 5), raw('gd', [pw(2338, -900), pw(2338, 6000)], 5), raw('hou', [pw(-2380, -207), pw(-600, -207), pw(-598, -205), pw(2380, -205)], 5.5), { ...TRUNK[3], raw: false }, { ...TRUNK[4], raw: false }];
const quarterOf = (p: P[]): Quarter | undefined => {
  const [x, z] = centroid(p), [s, t] = ps(x, z); if (Math.abs(s) < 2360 && t < -200 && t > -840) return 'gang'; const ring = [...HUAN, ...HAI.slice(3, 10).reverse()].map((q): P => q); if (!inside(ring, x, z)) return undefined;
  const n = z < R14Z(x), west = x < XIX(z), e = x > ZHX(z); return west ? n ? 'wei' : 'wei2' : e ? n ? 'bei2' : 'dong' : n ? 'bei' : 'zhong';
};
const at = (p: P[], v: number, k: 0 | 1): number => { for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1]; if ((a[k] - v) * (b[k] - v) <= 0 && a[k] !== b[k]) return a[1 - k] + (b[1 - k] - a[1 - k]) * (v - a[k]) / (b[k] - a[k]); } return p[Math.abs(p[0][k] - v) < Math.abs(p[p.length - 1][k] - v) ? 0 : p.length - 1][1 - k]; };
const R14Z = (x: number): number => at(R14, x, 0), XIX = (z: number): number => at(XI, z, 1), ZHX = (z: number): number => at(ZH, z, 1);
const spanIn = (p: P[], a: P, b: P): [P, P][] => { const o: number[] = []; for (let i = 0; i < p.length; i++) { const c = p[i], d = p[(i + 1) % p.length], ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], w = ux * vz - uz * vx; if (Math.abs(w) < 1e-9) continue; const k = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / w, h = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / w; if (h >= 0 && h < 1 && k >= 0 && k <= 1) o.push(k); } o.sort((q, w) => q - w); const r: [P, P][] = []; for (let i = 0; i + 1 < o.length; i += 2) if ((o[i + 1] - o[i]) * Math.hypot(b[0] - a[0], b[1] - a[1]) > 60) r.push([[mix(a[0], b[0], o[i]), mix(a[1], b[1], o[i])], [mix(a[0], b[0], o[i + 1]), mix(a[1], b[1], o[i + 1])]]); return r; };
const rays = (g: Grid): { id: string; a: P; b: P; hw: number }[] => { const c = Math.cos(g.g), k = Math.sin(g.g), w = (s: number, t: number): P => [g.o[0] + s * c - t * k, g.o[1] + s * k + t * c]; return [...g.t.map(([t, hw], i) => ({ id: 't' + i, a: w(-9000, t), b: w(9000, t), hw })), ...g.s.map(([s, hw], i) => ({ id: 's' + i, a: w(s, -9000), b: w(s, 9000), hw }))]; };
let made: { cells: Poly[]; lines: Line[] } | undefined;
const make = (): { cells: Poly[]; lines: Line[] } => { if (made) return made; const cells: Poly[] = [], lines: Line[] = [];
  for (const q of FRAME.reduce(cutBy, [{ p: R0, e: R0.map(() => 0) }])) { const w = quarterOf(q.p); if (!w) { cells.push(q); continue; } const R = rays(GRIDS[w]); let c: Poly[] = [q]; for (const l of R) { c = cutBy2(c, raw(w + l.id, [l.a, l.b], l.hw)); for (const [k, [a, b]] of spanIn(q.p, l.a, l.b).entries()) lines.push({ id: `${w}_${l.id}${k || ''}`, pts: [a, b], hw: l.hw, cls: l.hw > 4 ? S : L, ...dull }); } cells.push(...c); }
  return made = { cells, lines }; };
const cutBy2 = (c: Poly[], l: Line): Poly[] => cutBy(c, l);
/** 黑水巷、窝棚、海角那几块再用小路切开 */
export const cells = (): Poly[] => BYWAYS.reduce(cutBy, make().cells);
export const LINES: Line[] = [...TRUNK, ...BYWAYS, ...make().lines];

// ───────── 分区 ─────────
export type Ward = Quarter | 'hei' | 'peng' | 'zhai' | 'chang' | 'tian' | 'field' | 'none';
const ringP: P[] = [...HUAN, ...HAI.slice(3, 10).reverse()];
/** 离城区边界多远：外面为正 */ export const outAt = (x: number, z: number): number => sdPoly(ringP, x, z);
/** 黑水巷：洼地里长出来的一片，边界是乱的；1 在中心，0 在边上 */
export const heiAt = (x: number, z: number): number => x < -4200 || x > 2400 || z < -6400 || z > -2400 ? -1 : (hei0.at(x, z) + 90 * wn(x, z, 260, 23) + 40 * wn(x, z, 90, 24)) / 640;
/** 北部城区外面贴着的窝棚，还有多远到边 */ export const pengAt = (x: number, z: number): number => x > 700 && x < 4900 && z < -2200 ? 620 + 260 * wn(x, z, 460, 25) - outAt(x, z) - 420 * smooth(3700, 4900, x) : -1e3;
/** 城区真正长到哪里：环路只是大概的边，有的街坊还空着，有的地方早就盖到环路外面去了。负数是城里 */ export const rimAt = (x: number, z: number): number => outAt(x, z) + 330 * wn(x, z, 620, 27) + 130 * wn(x, z, 230, 28) + 60;
/** 城外的菜地：靠明渠和井水，贴着城边一片一片的（推测） */ const tianAt = (x: number, z: number): boolean => wn(x, z, 540, 33) + .5 * wn(x, z, 190, 34) > .02 + .5 * smooth(350, 1500, outAt(x, z)) + .4 * smooth(-2600, -3600, z);
export function ward(x: number, z: number): Ward {
  if (dry(x, z) < 16) return 'none'; const [s, t] = ps(x, z); if (Math.abs(s) < 2350 && t > -DEEP) return t < -206 ? 'gang' : 'none';
  const within = inside(ringP, x, z), rim = rimAt(x, z), n = z < R14Z(x), w = x < XIX(z), e = x > ZHX(z); if (within && (rim < 0 || !w && z > -2300)) return w ? n ? 'wei' : 'wei2' : e ? n ? 'bei2' : 'dong' : n ? 'bei' : 'zhong';
  if (within) return tianAt(x, z) ? 'tian' : n ? 'peng' : 'wei2';
  if (heiAt(x, z) > 0 && z < -2760) return 'hei'; if (pengAt(x, z) > 0) return 'peng'; if (z > at(HAI, x, 0) && x < -320 && x > -4700 + 200 * wn(x, z, 500, 26) && dry(x, z) > 60) return 'zhai'; if (x > 5060 && z > 1000 + 160 * wn(x, z, 300, 35) && z < 2300 && x < 6900) return 'chang'; if (rim < 0 && dry(x, z) > 60) return w ? 'wei2' : z < -2300 ? 'peng' : 'dong'; return dry(x, z) > 160 && z < 1300 && outAt(x, z) < 1700 && x < 5300 && tianAt(x, z) ? 'tian' : 'field';
}
export const denseAt = (x: number, z: number): number => { const w = ward(x, z); return w === 'hei' ? smooth(-.02, .2, heiAt(x, z)) : w === 'peng' ? Math.max(.35, smooth(0, 260, pengAt(x, z))) : w === 'field' ? .1 : w === 'zhai' ? .4 : 1; };
export const zoneAt = (x: number, z: number, l: string | undefined): Z => { if (l) return Z.Place; const w = ward(x, z); return w === 'none' || w === 'field' ? Z.Wild : w === 'tian' ? Z.Field : w === 'hei' || w === 'peng' ? Z.Village : w === 'zhai' ? Z.Estate : w === 'chang' ? Z.Industry : Z.OldRes; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'hei' || w === 'peng' ? area > 7e4 ? 1.7 : 1.1 : w === 'bei' || w === 'bei2' ? 1.8 : undefined; };
/** 黑水巷有没有动工重建：900 章的计划，登陆以后才做完一部分（推测） */ export const rebuiltAt = (x: number, z: number): boolean => ward(x, z) === 'hei' && x > -700 && z > -4000;

// ───────── 地面 ─────────
/** 天然的地面：真实地形；黑水巷那片往下压成洼地；明渠一路往西是下坡 */
const land = (x: number, z: number): number => { const h = dem(x, z), p = x < -4200 || x > 2400 || z < -6400 || z > -2400 ? 0 : smooth(-260, 330, hei0.at(x, z)), low = mix(27.2, 24.6, smooth(500, -2800, x)); return mix(h, Math.min(h, low + 1.2 * wn(x, z, 300, 41) + .5 * wn(x, z, 90, 42)), p); };
export const plain = (x: number, z: number): number => {
  const [s, t] = ps(x, z), d = dry(x, z), port = 1 - smooth(0, 220, Math.max(Math.abs(s) - 2330, -300 - t)); let h = mix(Math.max(1.3 + .012 * Math.min(d, 200), land(x, z)), YQ, port);
  for (const [id, q] of Object.entries(SPOTS)) { if (id === 'bing' || id === 'piao' || id === 'youju' || id === 'xiang' || id === 'mati') continue; const c = Math.cos(q.r), k = Math.sin(q.r), u = (x - q.x) * c + (z - q.z) * k, v = (z - q.z) * c - (x - q.x) * k, big = q.a > 200, e = smooth(big ? 150 : 46, 0, Math.max(Math.abs(u) - q.a, Math.abs(v) - q.b)); if (e > 0) h = mix(h, LEVEL[id] ??= id.startsWith('fan') ? Math.round(land(q.x, q.z) * 10) / 10 : id === 'shui' ? 2.6 : id === 'jichang' ? 18.5 : Math.round(land(q.x, q.z) * 10) / 10, e); }
  const fill = Math.abs(x - BING.x) < 520 && z > 2900 ? bingFill(x, z) : 0; return fill > 0 ? mix(h, 3.2, fill) : h;
};
const LEVEL: Record<string, number> = {}; /** 一块单独的地有多高 */ export const padY = (id: string): number => plain(SPOTS[id].x, SPOTS[id].z);
/** 明渠每个折点的水面 */ const DY = [26.2, 25.4, 24.7, 23.9, 23.3, 22.6, 21.2, 18.6, 13.4, 8.2, 3];
export const ditchY = (x: number, z: number): number => { let best = 1e9, y = 0; for (let i = 0; i + 1 < DITCH.length; i++) { const [a, b] = DITCH[i], u = DITCH[i + 1][0] - a, v = DITCH[i + 1][1] - b, k = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v)), q = Math.hypot(x - a - u * k, z - b - v * k); if (q < best) { best = q; y = mix(DY[i], DY[i + 1], k); } } return y; };
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 640, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 31)) * smooth(-2700, -1900, dry(x, z)); };
export { clamp, dem, inside, mix, sdPoly, smooth, wn }; export type { P };
