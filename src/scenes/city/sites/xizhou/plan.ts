// 西洲的总体布局：分区、道路、铁路、湖、坝、各处营地，以及它们随章节的变化。坐标 xizhou:，米，x 向东、z 向南。
// 每一项后面的数字是依据的章号；写“推测”的是原文没有交代、按常理补的。完整说明见 docs/cloud/西洲-规划.md。
import { RoadCls, Z, wn, type Line } from '../../site.ts';
import { Field, Path, bbox, curve, inside, sdPoly, type Box, type P } from '../../poly.ts';
import { noise2, smooth } from '../../../../shared/noise.ts';
export { SITE } from './river.ts';

// ───────── 时间 ─────────
/** 章号。湖堤和坝 361 章起在建，618 章竣工（336、361、618）；四新区和黑土地在竣工后露出来 */
export const T = { /** 牙氏族占着旧城 */ yashi: 303, /** 新生河冲开 */ breach: 307, /** 黎明城选址开工 */ dawn: 335, rail: 370, /** 湖东岸土堤 */ dike: 361, dam0: 361, dam1: 618, camp101: 362, campUniv: 365, camp2: 412, airbase: 416, orni: 456, /** 工业重镇 */ boom: 456, big: 618, move: 913, power: 321, well: 985 } as const;

// ───────── 水位 ─────────
/** 湖面海拔：建坝前湖水漫过东岸，四新区、黑土地都在水下（307、321、618）；坝建成后湖面抬高到坝顶以下五米 */
export const LV = { flood: 511, full: 517, crest: 522, dike: 520.6 } as const;
/** 水坝：西洲湖东北岸（618），从东南坝肩到西北坝肩。水从左边（西南）流向右边（东北） */
export const DAM: { a: P; b: P } = { a: [-7990, -3500], b: [-9130, -4510] };
/** 湖东岸土石堤：从坝肩向南接到高地，挡住湖水不再进四新区（336、361） */
export const DIKE: P[] = curve([[-7990, -3500], [-7780, -2900], [-7700, -2000], [-7760, -1000], [-7690, 0], [-7560, 1000], [-7610, 1900], [-7780, 2700], [-7900, 3300]], 60);
/** 溢洪道下来的水往北改道，汇入天水支流（336） */
export const CANAL: P[] = curve([[-8440, -4120], [-8230, -4420], [-8060, -5000], [-8120, -5900], [-8420, -6900], [-8780, -7900], [-9080, -8900], [-9250, -9800], [-9300, -10500]], 60);
/** 给算出来的溪流走线加上小弯：两百米左右一个大弯，七八十米一个小弯，两头不动。谷里本来就窄，偏离谷底不超过二三十米（弯的样子是推测） */
const meander = (p: P[]): P[] => { const q: P[] = [], L: number[] = []; let l = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[i + 1]; if (!b) { q.push(a); L.push(l); break; } const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 18)); for (let k = 0; k < n; k++) { q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); L.push(l + d * k / n); } l += d; }
  return q.map((c, i): P => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = L[i], k = smooth(0, 220, Math.min(s, l - s)) * (46 * noise2(s / 150, 3.3, 171) + 15 * noise2(s / 58, 8.1, 172)) / d; return [c[0] - (b[1] - a[1]) * k, c[1] + (b[0] - a[0]) * k]; }); };
/** 四新区溢流河：湖水从低洼处向北冲出来的新河（307）。坝建成后只剩一条小溪 */
export const NEWRIVER: P[] = curve([[-3900, -2700], [-3300, -3350], [-2850, -4200], [-2550, -5200], [-2400, -5880], [-2390, -6960], [-2450, -7300], [-2400, -7620], [-2440, -7860], [-2220, -8520], [-2210, -9060], [-2040, -9420], [-1900, -10300]], 60); /* 中段走山脊最低的垭口，最深处切下去十几米 */
/** 松林峪下来的小溪，绕黎明城西边入湖（推测） */
/** 沿松林峪的谷底往西再往北，绕过黎明城西边，流进旧城西南角外的洼地。路线按真实地形算出来：每一段都贴着谷底走，和公路、铁路只各交叉一次（推测） */ export const CREEK: P[] = meander(curve([[2280, 13860], [2040, 13680], [1620, 13740], [1380, 13860], [1020, 13860], [240, 14100], [-120, 14040], [-480, 14160], [-720, 14040], [-840, 14090], [-1260, 13920], [-1860, 13980], [-2220, 13800], [-2400, 13380], [-2400, 12600], [-1920, 11760], [-1620, 10680], [-1080, 9300], [-1500, 8280], [-1740, 8100], [-2400, 6900], [-2400, 6180], [-2760, 5700], [-3240, 5400], [-3600, 4680], [-3840, 3900]], 50)), /** 洼地积水的水面高度。战前往城里去的一段是暗渠，早就淤死了（推测） */ POND = 509.9;

// ───────── 场地 ─────────
const rect = (cx: number, cz: number, a: number, b: number, rot = 0): P[] => { const c = Math.cos(rot), s = Math.sin(rot); return ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [cx + u * c - v * s, cz + u * s + v * c]); };
/** 四新区：旧城西边的低洼新区（307、321、985），直径约三公里 */
export const SIXIN: P[] = [[-5900, -1900], [-5000, -2450], [-3700, -2450], [-2950, -2100], [-2900, -850], [-2700, 300], [-2850, 1300], [-3600, 1900], [-4800, 1850], [-5800, 1350], [-6250, 300], [-6250, -900]];
/** 旧城建成区 */
export const OLD: P[] = [[-6300, -2350], [-5000, -2750], [-3000, -2850], [-1000, -3150], [900, -3450], [2900, -3300], [5000, -3000], [7200, -2700], [8900, -1750], [9500, -100], [9450, 1700], [8300, 2900], [6200, 3300], [4200, 3500], [2500, 3650], [600, 3750], [-1500, 3500], [-3600, 3000], [-5400, 2500], [-6400, 1500], [-6600, 0]];
/** 100 号铸造井（985）：四新区中央，井口有好几个足球场大。口径 250 米、深 150 米是推测 */
export const WELL = { x: -4000, z: -500, r: 125, depth: 150 }, /** 四新区北半边街网的走向，场地都跟着它摆 */ GRID = .425;
/** 铸造井开挖期（985 之前约 25 章，推测）：四级台阶，每级 6 米，东侧留一条出土的坡道 */ export const digDepth = (s: number, t: number) => { const r = Math.hypot(s, t); if (r > WELL.r) return 0; let d = 0; for (let k = 0; k < 4; k++) { const e = (WELL.r - 4 - k * 26 - r) / 8; d += 6 * Math.max(0, Math.min(1, e)); } if (s > -12 && Math.abs(t) < 9) { const w = Math.min(1, (9 - Math.abs(t)) / 2), q = 24 * Math.max(0, Math.min(1, (WELL.r - 3 - s) / 132)); d += (q - d) * w; } return d; };
export const V100: P = [-3820, -360], SQUARE = { x: -4000, z: 1550 }, VILLA: P = [-5300, 850], HOSP: P = [-3400, -620], TV: P = [0, 3000], METRO: P = [4000, 1000], V101: P = [5000, 120];
/** 西洲大学旧址、101 号营地：一期三十亩，三期五百亩（365、412） */
export const UNIV: P[] = [[5205, -1190], [5790, -1200], [5800, -615], [5210, -600]];
/** 黎明城：高架路桥废墟旁起步（335），向南长成工业重镇（618），后来重心南移（913） */
export const DAWN: P[] = [[-1500, 4850], [-700, 4600], [600, 4750], [1500, 4950], [2100, 5350], [2150, 6300], [1900, 7200], [1000, 7700], [-300, 7650], [-1300, 7100], [-1750, 6000]];
export const DAWN2: P[] = [[-1500, 4850], [-700, 4600], [600, 4750], [1500, 4950], [2100, 5350], [2150, 6300], [1950, 7300], [1500, 8200], [700, 8600], [-500, 8500], [-1600, 7900], [-2200, 6800], [-2150, 5700]];
export const INDUSTRY: P[] = [[2250, 6300], [3100, 5950], [4700, 6300], [5300, 7300], [5050, 8300], [4500, 9300], [3300, 9250], [2300, 8850], [2050, 7700]], INDUSTRY2: P[] = [[-250, 9750], [700, 9600], [2000, 9650], [2850, 10100], [2800, 10950], [1900, 11300], [500, 11200], [-350, 10700]];
export const STATION = { x: 900, z: 6350 }, POWER = { x: 3900, z: 8550 };
/** 企业航空基地：天水支流南岸（416、426、456、609） */
export const AIRBASE: P[] = [[1750, -9160], [4850, -9130], [4980, -8500], [4700, -7780], [2100, -7760], [1700, -8300]], RUNWAY = { x: 3300, z: -8810, a: 1250, b: 30 };
/** 河港（354、412、415 只有规划，按 456 章起简易码头处理，推测） */
export const PORT: P = [800, -9487];
/** 青石县：没有高楼，花园排屋和别墅；东西两侧是山，北边一条公路（303–309） */
export const QINGSHI: P[] = [[-1150, 22400], [-300, 22150], [700, 22250], [1300, 22900], [1420, 23700], [1150, 24600], [400, 25050], [-600, 25000], [-1300, 24400], [-1500, 23500]];
export const SNAKE: P = [16000, -7350], XIONGYA: P = [196, 9000], SONGLIN = { n: [196, 13000] as P, v: [196, 14000] as P, s: [196, 15000] as P };
/** 旧城里的小山，长满树：x, z, 高, 长半轴, 短半轴, 朝向 */
export const HILLS: number[][] = [[-1250, 1750, 47, 460, 300, .5], [2650, -1700, 52, 520, 330, -.35], [4050, 2150, 36, 380, 270, .2], [7150, -1150, 58, 620, 400, .6], [-1750, -1650, 30, 360, 240, -.3], [7000, 2150, 40, 420, 260, .9], [1250, 1650, 24, 260, 200, .1], [850, -2500, 34, 420, 260, .4], [3300, 3300, 34, 480, 260, -.1], [9300, 2700, 70, 700, 500, .3]];

/** 松林峪谷里被炮火清出来的坦克路（326）。中线从北向南弯过谷底 */
export const TANKWAY: P[] = (() => { const C = (u: number): P => [300 - 240 * u + 60 * Math.sin(u * 5), 13330 + 1230 * u], a: P[] = [], b: P[] = []; for (let i = 0; i <= 12; i++) { const q = C(i / 12), w = 24 + 7 * noise2(i * .8, 3, 326); a.push([q[0] - w, q[1]]); b.push([q[0] + w, q[1]]); } return [...a, ...b.reverse()]; })();

// ───────── 道路 ─────────
const L = (id: string, p: P[], hw: number, cls: RoadCls, o: Partial<Line> = {}): Line => ({ id, pts: curve(p, 45), hw, cls, ...o });
/** 旧城干道。同时用来切分街区 */
export const CITY_LINES: Line[] = [
  L('ew', [[-6600, -1330], [-5600, -1290], [-4400, -1180], [-3000, -880], [-1500, -360], [0, -60], [1500, 220], [3000, 520], [4500, 800], [6100, 1000], [7800, 1020], [9500, 880]], 12.5, RoadCls.Art, { ruin: .5 }),
  L('ns', [[620, -6000], [480, -4600], [420, -3400], [250, -2300], [90, -1100], [0, -60], [90, 1400], [200, 3000], [420, 3800], [560, 4600]], 11.5, RoadCls.Art, { ruin: .5 }),
  L('north', [[-6300, -2150], [-4700, -2350], [-2950, -2250], [-1400, -1980], [250, -2300], [1800, -2330], [3600, -2050], [5000, -1720], [6400, -2060], [7900, -1700], [8900, -700], [9100, 200], [8900, 900], [8500, 1900], [7900, 2650]], 9, RoadCls.St, { ruin: .5 }),
  L('south', [[-6350, 1500], [-5200, 1980], [-4000, 2120], [-2500, 2200], [-900, 2450], [200, 3000], [1500, 2750], [2900, 2620], [4700, 2850], [6200, 2650], [7900, 2650]], 9, RoadCls.St, { ruin: .5 }),
  L('w2', [[-4700, -2700], [-4650, -2350], [-4680, -1200], [-4620, 200], [-4560, 1300], [-4600, 2050]], 7.5, RoadCls.St, { ruin: .7 }),
  L('w1', [[-3000, -2850], [-2950, -2250], [-2880, -850], [-2700, 500], [-2560, 1500], [-2500, 2200], [-2650, 3200]], 9, RoadCls.St, { ruin: .55 }),
  L('w0', [[-1500, -3100], [-1400, -1980], [-1500, -360], [-1330, 900], [-1900, 1800], [-900, 2450], [-700, 3600]], 7.5, RoadCls.St, { ruin: .5 }),
  L('e1', [[1850, -3350], [1800, -2330], [1900, -900], [1800, 280], [1950, 1500], [1500, 2750], [1700, 3650]], 8, RoadCls.St, { ruin: .5 }),
  L('e2', [[3700, -3150], [3600, -2050], [3650, -700], [3500, 610], [3250, 1700], [2900, 2620], [2950, 3600]], 7.5, RoadCls.St, { ruin: .5 }),
  L('e3', [[5000, -3000], [5000, -1720], [4950, -400], [4850, 860], [4900, 1900], [4700, 2850], [4800, 3450]], 8, RoadCls.St, { ruin: .5 }),
  L('e4', [[6500, -2800], [6400, -2060], [6200, -400], [6100, 1000], [6100, 1900], [6200, 2650], [6300, 3300]], 8, RoadCls.St, { ruin: .5 }),
  L('e5', [[8000, -2250], [7900, -1700], [7800, -300], [7800, 1020], [7850, 1900], [7900, 2650]], 7, RoadCls.St, { ruin: .5 }),
  L('cn', [[-4680, -1900], [-2900, -1500], [-1450, -1150], [90, -1100], [1880, -1200], [3640, -1000], [5000, -1300]], 7, RoadCls.St, { ruin: .5 }),
  L('cs', [[-4600, 900], [-2620, 1000], [-1330, 900], [70, 900], [1880, 1050], [3400, 1200], [4870, 1500], [6100, 1900], [7850, 1900]], 7, RoadCls.St, { ruin: .5 }),
];
/** 城外道路和高架。exp：城南断裂的高架路桥，黎明城就是从它底下开始的（330、335） */
export const LINES: Line[] = [...CITY_LINES,
  L('exp', [[-7300, 3150], [-5600, 3420], [-3800, 3950], [-1800, 4420], [0, 4620], [1600, 4660], [3400, 4500], [5400, 4180], [7400, 3950], [9300, 3750], [11200, 3250]], 24, RoadCls.Exp, { ruin: .62 }),
  L('nport', [[620, -6000], [640, -6900], [720, -7700], [790, -8500], [800, -9300], PORT], 9, RoadCls.Hwy, { ruin: .45 }),
  L('nairb', [[720, -7700], [1300, -7520], [2100, -7560], [2900, -7700]], 6, RoadCls.New, { from: T.airbase, ruin: 0 }),
  L('dawnN', [[560, 4600], [620, 5000], [560, 5600], [480, 6200], [430, 7000], [420, 7700], [380, 8300], [250, 9000], [520, 9900], [900, 10700], [1400, 11500], [1750, 12300], [1850, 12900], [1500, 13500], [700, 13850], [-100, 13950], [-750, 14250], [-1050, 14850], [-1020, 15500], [-750, 16400], [-320, 17400], [-200, 18600], [-240, 20000], [-180, 21300], [-60, 22200], [40, 22900], [60, 23700], [-80, 24500], [-60, 25000]], 8, RoadCls.Hwy, { through: true, ruin: .4, to: T.big }),
  L('dawnN2', [[560, 4600], [620, 5000], [560, 5600], [480, 6200], [430, 7000], [420, 7700], [380, 8300], [250, 9000], [520, 9900], [900, 10700], [1400, 11500], [1750, 12300], [1850, 12900], [1500, 13500], [700, 13850], [-100, 13950], [-750, 14250], [-1050, 14850], [-1020, 15500], [-750, 16400], [-320, 17400], [-200, 18600], [-240, 20000], [-180, 21300], [-60, 22200], [40, 22900], [60, 23700], [-80, 24500], [-60, 25000]], 8.5, RoadCls.New, { ruin: 0, from: T.big }),
  L('damroad', [[-5000, -2380], [-5800, -2900], [-6800, -3250], [-7500, -3340], [-7960, -3470]], 5, RoadCls.New, { from: T.dam0, ruin: 0 }),
  L('dikeroad', DIKE.filter((_, i) => i % 6 === 0 || i === DIKE.length - 1), 3, RoadCls.Dirt, { from: T.dike, ruin: 0 }),
  L('snakeroad', [[9500, 880], [10600, 200], [11600, -1200], [12600, -3000], [13800, -4900], [15000, -6300], [15850, -7050]], 4, RoadCls.Dirt, { ruin: .5 }),
  L('qew', [[1330, 23350], [700, 23420], [40, 23480], [-500, 23560], [-900, 23600]], 6, RoadCls.St, { ruin: .4 }),
  L('mine', [[-900, 23600], [-1500, 23500], [-1900, 23250], [-2250, 23050]], 5, RoadCls.Dirt, { ruin: .4 }),
];
/** 曙光城—黎明城铁路（370 通车；319 章已修到青石县北边） */
export const RAILS: Line[] = [L('rail', [[900, 5480], [900, 6350], [890, 7200], [740, 8100], [390, 8900], [420, 9600], [820, 10300], [1220, 11100], [1560, 12000], [1690, 12800], [1300, 13450], [500, 13720], [-300, 13880], [-900, 14350], [-1210, 14950], [-1160, 15600], [-880, 16500], [-420, 17300], [59, 18000], [260, 19200], [420, 20600], [560, 22000], [700, 23200], [690, 24400], [520, 25800], [300, 27600]], 6, RoadCls.Rail, { from: T.rail, end: [357, 27134] }),
  L('railQ', [[420, 20600], [560, 22000], [700, 23200], [690, 24400], [520, 25800], [300, 27600]], 6, RoadCls.Rail, { from: 319, to: T.rail, end: [357, 27134] }),
  L('spur', [[890, 7250], [1050, 7900], [1700, 8350], [2600, 8500], [3300, 8250], [3900, 7700], [4400, 7150]], 5, RoadCls.Rail, { from: T.boom })];

// ───────── 用途分区 ─────────
const g2 = (x: number, z: number, q: number[]) => { const c = Math.cos(q[5]), s = Math.sin(q[5]), u = ((x - q[0]) * c + (z - q[1]) * s) / q[3], v = (-(x - q[0]) * s + (z - q[1]) * c) / q[4], e = u * u + v * v; return e > 6 ? 0 : Math.exp(-e * 1.25); };
export const hill = (x: number, z: number) => { let h = 0; for (const q of HILLS) if (Math.abs(x - q[0]) < q[3] * 2.4 && Math.abs(z - q[1]) < q[3] * 2.4) h += q[2] * g2(x, z, q); return h; };
/** 山坡陡处不盖房，留给树林 */
export const wooded = (x: number, z: number) => { let m = 0; for (const q of HILLS) if (Math.abs(x - q[0]) < q[3] * 2 && Math.abs(z - q[1]) < q[3] * 2) m = Math.max(m, g2(x, z, q)); return m; };
const oldB = bbox(OLD), oldD = new Field(oldB.x0 - 1400, oldB.z0 - 1400, oldB.x1 + 1400, oldB.z1 + 1400, 60, (x, z) => sdPoly(OLD, x, z));
/** 到旧城边界的距离，城内为负 */
export const cityD = (x: number, z: number) => x < oldB.x0 - 1300 || x > oldB.x1 + 1300 || z < oldB.z0 - 1300 || z > oldB.z1 + 1300 ? 1300 : oldD.at(x, z);
export const inSixin = (x: number, z: number) => x < -2600 && x > -6400 && z > -2600 && z < 2100 && inside(SIXIN, x, z);
/** 旧城里占用一整个街坊的场地：街坊照常切，只是不盖通用的楼。o 是街坊中心，a 是朝向（+t 朝大门外的路） */
export interface Yard { o: P; a: number; curb: P[] }
export const TOWN = {
  /** 拉格朗日大厦：西边临大路 */ lagrange: { o: [1075.5, 443.7], a: 1.983, curb: [[1102, 535.5], [995.8, 485.4], [1050.6, 359.9], [1162.5, 411.9]] },
  /** 废弃商场：西南两面临街 */ mall: { o: [-1673.2, 1089.7], a: 1.98, curb: [[-1631.5, 1205.9], [-1780, 1138.1], [-1715.1, 988.1], [-1567.4, 1051.4]] },
  /** 废弃商业中心：门朝东，对着广场 */ ammo: { o: [-541.6, 1229.1], a: -1.152, curb: [[-570.6, 1164.5], [-474.8, 1204.3], [-515.8, 1296.5], [-608.1, 1256.8]] },
  ammoSq: { o: [-409, 1288], a: -1.152, curb: [[-502.5, 1305.8], [-460, 1210.4], [-323.9, 1267], [-367.2, 1365.9]] },
  /** 东区地铁站：西边临大路 */ estn: { o: [5617.6, 1404.8], a: 1.994, curb: [[5650.9, 1494.3], [5536.9, 1444.7], [5599, 1307], [5709, 1356.2]] },
  /** 希望镇：塌死的商场，人住在它下面 */ hope: { o: [4200.9, 971.6], a: .411, curb: [[4065, 991], [4118, 870], [4341, 967], [4287, 1088]] },
  /** 城南发电厂：北边临大路的主厂区，和隔一条小路的冷却塔区 */ power: { o: [2035.3, 3549.7], a: 3.58, curb: [[1920.2, 3598.2], [1991.3, 3441.1], [2137.1, 3509.3], [2068.3, 3663.8]] }, powerB: { o: [2035.3, 3549.7], a: 3.58, curb: [[2065.2, 3672.4], [2013.1, 3789.2], [1864.3, 3721.4], [1915.6, 3606.4]] },
  /** 青石县第一中学 */ school: { o: [249.1, 23202.3], a: -.035, curb: [[320.4, 23148.4], [328.1, 23251], [176.7, 23256.1], [171.3, 23153.6]] },
} satisfies Record<string, Yard>;
/** 挖下去的坡道、楼梯口：从 (x, z) 沿 +t 越走越深，t0 到 t1 是坡，到 t2 是平段；半宽 b，深 d。地形和模型都用它 */
export interface Pit { x: number; z: number; a: number; b: number; t0: number; t1: number; t2: number; d: number }
const pit = (y: Yard, s: number, t: number, da: number, b: number, t1: number, t2: number, d: number): Pit => { const c = Math.cos(y.a), k = Math.sin(y.a); return { x: y.o[0] + c * s - k * t, z: y.o[1] + k * s + c * t, a: y.a + da, b, t0: .6, t1, t2, d }; };
export const PITS = {
  /** 商业中心的地下车库坡道，从南侧空地拐进楼底 */ ammo: pit(TOWN.ammo as Yard, 33, 44, Math.PI, 3.4, 24, 33, 4.3),
  /** 地铁站的两个出入口 */ estnA: pit(TOWN.estn as Yard, 4, 26, Math.PI, 4.2, 11.5, 17, 5.4), estnB: pit(TOWN.estn as Yard, -40, 34, Math.PI / 2, 2.4, 10.5, 14, 5),
  /** 第一中学的地下避难设施：操场边的坡道，和操场塌开的口子（四壁直下） */ schA: pit(TOWN.school as Yard, 8, 22, Math.PI, 2.6, 17, 21, 4.8), schB: { ...pit(TOWN.school as Yard, -27, -9, 0, 12, .9, 21, 4.8), t0: .3 },
};
const PITQ = Object.values(PITS);
/** (x, z) 处要往下挖多深。比模型的底面多挖一点，墙外留 1.8 米边坡，由压顶盖住 */
export const pitCut = (x: number, z: number): number => { for (const q of PITQ) { const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz > 2600) continue; const c = Math.cos(q.a), k = Math.sin(q.a), s = dx * c + dz * k, t = dz * c - dx * k, D = q.d * Math.max(0, Math.min(1, (t - q.t0) / (q.t1 - q.t0))), e = Math.max(Math.abs(s) - q.b, t - q.t2); if (e < 1.8 && D > .12) return (D + .4) * Math.min(1, (1.8 - e) / 1.6); } return 0; };
const wide = (p: P[], m: number): P[] => { const c = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; return p.map(([x, z]) => { const l = Math.hypot(x - c[0], z - c[1]) || 1; return [x + (x - c[0]) / l * m, z + (z - c[1]) / l * m]; }); };
/** 手工布置的场地，街区生成时避开。m 为外扩距离 */
/** 好天气合作社的地界（局部坐标，朝向 .1）：村子在中间，四周是田 */
export const HAOTIAN: P[] = [[-318, -196], [-120, -226], [70, -214], [250, -190], [312, -60], [304, 96], [214, 226], [40, 262], [-150, 236], [-296, 150], [-336, -20]];
export interface Lot { id: string; p: P[]; b: Box; from?: number }
const lot = (id: string, p: P[], from?: number): Lot => ({ id, p, b: bbox(p), from });
export const LOTS: Lot[] = [lot('univ', UNIV), lot('well', rect(-4000, -500, 214, 206, GRID)), lot('square', rect(-3979, 1504, 190, 260, GRID)), lot('villa', rect(-5300, 850, 330, 260, GRID)), lot('tv', rect(0, 3010, 130, 110, .08)), lot('metro', rect(4000, 1000, 95, 75, .2)), lot('v101', rect(5000, 120, 60, 60)), lot('hosp', rect(-3400, -620, 150, 130, GRID)), lot('hq', rect(-4036, -770, 84, 66, .12)),
  lot('dawn', DAWN2), lot('industry', INDUSTRY), lot('industry2', INDUSTRY2), lot('airbase', AIRBASE), lot('port', rect(PORT[0], PORT[1] + 10, 230, 130)), lot('dam', [[-7850, -3280], [-8250, -3080], [-9430, -4130], [-9330, -4880], [-8700, -4900], [-7560, -3860]]), lot('xiongya', rect(196, 9150, 420, 260)), lot('snake', rect(16000, -7360, 380, 300)), lot('songlinN', rect(150, 12960, 1450, 420)), lot('songlinS', rect(300, 15050, 1150, 460)), lot('qsmall', rect(-820, 23640, 95, 85, .1)), lot('qsprint', rect(980, 24300, 130, 90, .3)), lot('qsmine', rect(-2150, 23080, 330, 260, -.3)), lot('qscamp', rect(250, 25550, 420, 260)),
  /** 青石磁悬浮车站：县城东边，挨着老高速路（位置是推测） */ lot('maglev', rect(1500, 23640, 172, 52, 1.5)), /** 青石地质研究所：地质公园边上 */ lot('geology', rect(-1600, 22985, 108, 84, .04)),
  /** 好天气合作社：旧城东南坡脚的村子（321，位置是推测） */ lot('haotian', HAOTIAN.map(([s, t]) => [7500 + s * .995 - t * .0998, 4455 + s * .0998 + t * .995] as P)),
  ...Object.entries(TOWN).map(([k, v]) => lot(k, wide(v.curb as P[], .8)))];
/** 牙氏族占着四新区时的栈道和瞭望台（331）。街坊楼给它们让开，不然栈道会穿墙 */
export const DECK: P[][] = [[[-4900, -1180], [-4700, -1060], [-4400, -960], [-4160, -820], [-4040, -780]], [[-4040, -780], [-3860, -700], [-3640, -660], [-3520, -640]], [[-4040, -780], [-4020, -560], [-3960, -300], [-3980, 60], [-4010, 420], [-4000, 800], [-3975, 1130], [-3935, 1235]], [[-4160, -820], [-4240, -1100], [-4100, -1500], [-3950, -1900], [-3800, -2300], [-3700, -2560]]];
export const POSTS: [number, number, number][] = [[-4420, -930, 13], [-4210, -1130, 11], [-3990, -270, 12], [-4040, 430, 12], [-3770, -2330, 14], [-4880, -1200, 11]];
const deckPts: P[] = [...DECK.flatMap(d => d.slice(1).flatMap((b, i) => { const a = d[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); return Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n] as P); })), ...POSTS.flatMap(([x, z]) => [[x + 9, z - 7], [x + 6, z - 9], [x + 12, z - 4], [x + 6, z - 4], [x + 12, z - 9]] as P[])];
const deckQ = Float64Array.from(deckPts.flat()), DB = [0, 1, 2, 3].map(i => { let v = i < 2 ? 1e9 : -1e9; for (let k = i & 1; k < deckQ.length; k += 2) v = i < 2 ? Math.min(v, deckQ[k]) : Math.max(v, deckQ[k]); return v; });
/** 矩形（中心、朝向、半长半宽）压不压得到栈道 */
export const onDeck = (x: number, z: number, ux: number, uz: number, a: number, b: number): boolean => { const R = Math.hypot(a, b) + 4; if (x < DB[0] - R || x > DB[2] + R || z < DB[1] - R || z > DB[3] + R) return false; for (let k = 0; k < deckQ.length; k += 2) { const dx = deckQ[k] - x, dz = deckQ[k + 1] - z; if (dx > R || dx < -R || dz > R || dz < -R) continue; if (Math.abs(dx * ux + dz * uz) < a + 2.6 && Math.abs(dz * ux - dx * uz) < b + 2.6) return true; } return false; };
export const lotAt = (x: number, z: number, m = 0): Lot | undefined => { for (const q of LOTS) if (x > q.b.x0 - m && x < q.b.x1 + m && z > q.b.z0 - m && z < q.b.z1 + m && (inside(q.p, x, z) || m > 0 && sdPoly(q.p, x, z) < m)) return q; return undefined; };
/** 青石县：山间小县，花园排屋和别墅，没有高楼（303–309） */
const qsD = (x: number, z: number) => Math.abs(x) > 2600 || z < 21000 || z > 26500 ? 1e4 : sdPoly(QINGSHI, x, z) + 90 * wn(x, z, 420, 67);
/** 建筑密度 0–1：旧城中心和东区略密，边缘和山脚疏，处处留着树（265、618） */
export const dense = (x: number, z: number) => { if (z > 21000) return 1 - smooth(-60, 160, qsD(x, z)); const d = cityD(x, z); if (d > 700) return 0; const c = Math.max(1 - Math.hypot(x, z) / 2600, .92 - Math.hypot(x - 6100, z - 1000) / 3000, inSixin(x, z) ? .55 : 0, .34); return Math.max(0, Math.min(1, (c + .22 * wn(x, z, 900, 61)) * (1 - smooth(-900, 500, d)) * (1 - smooth(.16, .42, wooded(x, z))))); };
/** 草木吞没程度 0–1。四新区泡了一个半世纪，刚退水，没有树 */
export const wildness = (x: number, z: number) => inSixin(x, z) ? .05 : Math.max(0, Math.min(1, .56 + .3 * wn(x, z, 760, 62) + .35 * smooth(-1200, 300, cityD(x, z)) + .5 * wooded(x, z)));
/** 场地边上这么宽的一圈仍按街坊铺地，街坊的楼自己会让开；不这样，地块和街坊之间会露出没铺的三角地 */
const SOFT: Record<string, number> = { well: 70, hosp: 60, square: 70, villa: 12, tv: 45, metro: 35, hq: 45, /* 占整个街坊的几处：分区不变，周围街坊的切法就不变 */ ...Object.fromEntries(Object.keys(TOWN).map(k => [k, 1e4])) }, inLot = (x: number, z: number) => { const q = lotAt(x, z); return !!q && (!SOFT[q.id] || sdPoly(q.p, x, z) < -SOFT[q.id]); };
export function zoneAt(x: number, z: number): Z {
  if (z > 5000 || z < -4200 || x > 11000 || x < -8000) { if (lotAt(x, z)) return Z.Place; const q = qsD(x, z); return q < -420 ? Z.OldRes : q < 60 ? Z.Village : q < 700 && Math.abs(x) < 1500 && wn(x, z, 500, 68) > .1 ? Z.Field : Z.Wild; }
  const d = cityD(x, z) + 160 * wn(x, z, 520, 63); if (d > 620) return Z.Wild; if (inLot(x, z)) return Z.Place; if (wooded(x, z) > .3) return Z.Wild; if (d > 60) return !inSixin(x, z) && z > -3600 && wn(x, z, 640, 69) - (d - 60) / 900 > .02 ? Z.Village : Z.Wild; if (inSixin(x, z)) return noise2(x / 700, z / 700, 64) > .1 ? Z.Estate : Z.Urban;
  if (x > 6700 && x < 8900 && z > -2300 && z < -350 || x > 1700 && x < 3400 && z > -3300 && z < -2200) return Z.Industry;
  const c = Math.min(Math.hypot(x, z - 100) / 1500, Math.hypot(x - 6100, z - 1000) / 1100, Math.hypot(x - 3300, z - 700) / 700); if (c + .3 * wn(x, z, 480, 65) < 1) return Z.Urban;
  return noise2(x / 620, z / 620, 66) > -.02 ? Z.OldRes : Z.Estate;
}
/** 黎明城长到离起点多远（335 → 913）。街坊、清地、修路都用它 */
const GROW: [number, number][] = [[T.dawn, 385], [345, 640], [T.rail, 980], [417, 1350], [T.boom, 1700], [540, 2150], [T.big, 3000], [800, 3300], [T.move, 9999]];
export const dawnR = (ch: number) => { let r = 0; for (const [c, v] of GROW) if (ch >= c) r = v; return r; };
/** 离市中心多远（越近越早盖）。沿着进出城的大路先长出去，别的方向有快有慢，所以城边参差不齐 */
export const dawnO = (x: number, z: number, /** 清地时把规划边线往外放这么多，免得树压在边上的房子上 */ slack = 0) => { const d = Math.hypot((x - 330) * 1.1, z - 5150), k = smooth(300, 1100, d), rim = 40 + 620 * Math.max(0, wn(x, z, 620, 133) + .12), e = sdPoly(DAWN2, x, z); if (e > slack - 20 - 420 * Math.max(0, wn(x, z, 430, 134) + .05)) return 1e5; /* 城边一直空着的几块：不然盖满以后从高处看是一条光滑的椭圆 */ return (e > slack - rim ? 3400 : 0) /* 规划边线以内的零星地块留到 913 章以后才盖 */ + d * (1 + k * (.34 * wn(x, z, 900, 131) + .14 * wn(x, z, 330, 132))) - k * 330 * Math.exp(-(((x - 420) / 190) ** 2)) - k * 260 * Math.exp(-(((z - 5650) / 170) ** 2)); };
/** 河港填出来的平地（推测） */
export const PORTFILL: P[] = Array.from({ length: 48 }, (_, i) => { const w = i / 48 * 6.283185, c = Math.cos(w), s = Math.sin(w), r = (c ** 4 + s ** 4) ** -.25 * (1.03 + .07 * noise2(c * 2 + 9, s * 2 + 9, 354)); return [PORT[0] + c * 152 * r, PORT[1] + 88 + s * (s < 0 ? 64 : 64 * r)] as P; });
/** 边线不规则的一圈，两个半径，用来在林子里清空地 */
export const blob = (cx: number, cz: number, a: number, b: number, seed: number, k = .16, n = 56): P[] => Array.from({ length: n }, (_, i) => { const w = i / n * 6.283185, c = Math.cos(w), s = Math.sin(w), r = 1 + k * noise2(c * 1.6 + 5, s * 1.6 + 5, seed) + k * .45 * noise2(c * 5, s * 5, seed + 1); return [cx + c * a * r, cz + s * b * r]; });
/** 各场地清出来的空地：从 from 章到 to 章野草木只剩 v。e 是边上过渡的宽度 */
/** 大致方正、边线参差的一片：伐出来的射界（形状是推测） */
const patch = (cx: number, cz: number, a: number, b: number, seed: number, k = .22): P[] => Array.from({ length: 72 }, (_, i) => { const w = i / 72 * 6.283185, c = Math.cos(w), s = Math.sin(w), r = (c ** 4 + s ** 4) ** -.25 * (1 + k * noise2(c * 2.4 + 5, s * 2.4 + 5, seed) + k * .6 * noise2(c * 7, s * 7, seed + 1)); return [cx + c * a * r, cz + s * b * r]; });
export const CLEAR: { p: P[]; b: Box; from: number; to: number; v: number; e: number }[] = ([...LOTS.filter(l => !['dawn', 'well', 'dam', 'songlinN', 'songlinS', 'industry', 'industry2', 'airbase', 'univ', 'port', 'xiongya', 'snake'].includes(l.id)).map(l => [l.p, 0, .14, 14]), [blob(-6, 9140, 216, 226, 317), 0, .1, 46], [blob(196, 9350, 210, 34, 318), 0, .3, 40], [blob(SNAKE[0], SNAKE[1], 236, 194, 343), 0, .1, 46], [TANKWAY, 324, .12, 16, 700], [patch(250, 14690, 790, 300, 324), 317, .3, 90, 600], [patch(-60, 13060, 780, 130, 325), 317, .34, 80, 600], [rect(446, 4850, 118, 118), T.dawn, .04, 34] /* 开工现场：先清出一片空地 */, [INDUSTRY, 417, .06, 40], [INDUSTRY2, T.move, .05, 40], [AIRBASE, T.airbase, .02, 50], [UNIV, T.campUniv, .06, 16], [PORTFILL, T.boom, .05, 30], [rect(-2500, -5186, 42, 68), T.breach, .06, 26, 331], [LOTS.find(l => l.id === 'dam')!.p, T.dam0, .05, 50]] as [P[], number, number, number, number?][]).map(([p, from, v, e, to = 9999]) => ({ p, b: bbox(p), from, to, v, e }));
export const pathOf = (p: P[], reach: number, v?: number[]) => new Path([p], reach, v);
export { RoadCls, Z, wn };
export type { Line };
