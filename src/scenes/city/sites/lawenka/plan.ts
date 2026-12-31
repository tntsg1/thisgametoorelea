// 拉文卡工业区：南方军团第一大工业区。坐标 ll:14.6,-22.9（大裂谷以西的海岸），米，x 向东、z 向南。规划和分期。
// 写到的：在拉文卡河东南岸，两条铁路连着四座加工中心、五座采矿基地和一座重型船厂，还有深水港；三十万幸存者，四分之一是亚文特重工的工人和工程师，军团三分之一的产能（944）；
//   征服者十号、902 毫米列车炮、战斗机和重型轰炸机、浅水炮艇都有生产线，靠数量压倒质量，废品回炉，连一座战前的反应堆都没有（946）；殖民者的聚居点和集市在河对岸，水和耕地先归他们（945、946、948）；
//   工业区旁边有帐篷搭的村子（947）；反斜面的混凝土堡垒装着征服者的炮塔，工字形碉堡用战壕和地道连着，围了一个月（944）；港口的龙门吊是 948 以后才装的；旧城区要翻新（948）；沿河和沿沙漠公路盖高楼（949）；961 到处是工地；启蒙会的物资在这里装箱上船（1048）；太空材料（1061）。
// 推测：每样东西的确切位置和大小；战前这里是一整片沿海冶炼区，三座冶炼塔只剩半座，军团拿它当总烟囱；上游的坝；帐篷村在下风处。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Field, centroid, inside, sdPoly, type P, type Poly } from '../../poly.ts';
import { RoadCls, Z, cutBy, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:14.6,-22.9';
/** 军团的工业区（废土纪元以前是战前的冶炼区）、挖工事、围城和轰炸、联盟接管、装港口吊车、遍地工地、沿河的高楼、太空材料 */
export const T = { town: 1, dug: 930, siege: 944, ours: 945, crane: 950, site: 961, rise: 1000, late: 1043 } as const;
export const BOX: [number, number, number, number] = [-10300, -9000, 12300, 8300];
/** 码头的地坪 */ export const YQ = 4;

// ───────── 四套局部坐标 ─────────
export interface Fr { x: number; z: number; g: number }
/** 厂区：s 沿河往上游（东偏北），t 背着河往南 */ export const FW: Fr = { x: -600, z: 700, g: -.32 };
/** 北岸：s 沿河往上游，t 往河边 */ export const FN: Fr = { x: -900, z: -4700, g: -.31 };
/** 港口：s 沿码头往南，t 往海里 */ export const FP: Fr = { x: -7300, z: 2050, g: Math.PI / 2 };
/** 船厂：s 沿岸往西南，t 往海湾里 */ export const FY: Fr = { x: -7980, z: 4260, g: 2.2143 };
export const to = (f: Fr, s: number, t: number): P => [f.x + s * Math.cos(f.g) - t * Math.sin(f.g), f.z + s * Math.sin(f.g) + t * Math.cos(f.g)];
export const fro = (f: Fr, x: number, z: number): P => { const u = x - f.x, v = z - f.z, c = Math.cos(f.g), k = Math.sin(f.g); return [u * c + v * k, v * c - u * k]; };
export const w = (s: number, t: number): P => to(FW, s, t), n = (s: number, t: number): P => to(FN, s, t);
/** 码头前沿的半长 */ export const HS = 1350;

// ───────── 海岸和河 ─────────
export const COAST: P[] = [[-6900, -16000], [-6900, -4000], [-7250, -3200], [-7500, -2600], [-7480, -1700], [-7350, -1000], [-7300, -300], [-7300, 3420], [-7500, 3620], [-8460, 4900], [-8900, 5020], [-9250, 5500], [-9400, 6000], [-10250, 6500], [-16000, 6800], [-16000, 16000], [16000, 16000], [16000, -16000]];
const F0 = (f: (x: number, z: number) => number): Field => new Field(BOX[0] - 400, BOX[1] - 400, BOX[2] + 400, BOX[3] + 400, 40, f);
let coast: Field | undefined, stream: Field | undefined;
/** 离海多远，岸上为正 */
export const sea = (x: number, z: number): number => (coast ??= F0((a, b) => -sdPoly(COAST, a, b))).at(x, z) + smooth(500, 1500, Math.max(-z - 200, z - 5300)) * (26 * wn(x, z, 420, 71) + 8 * wn(x, z, 120, 72));
/** 河的中线和半宽，从上游的水库到河口。第四个点是坝 */
const RIV: [number, number, number][] = [[13400, -8650, 60], [11900, -7750, 170], [10500, -6980, 230], [9300, -6350, 135], [8000, -5650, 58], [5600, -4350, 84], [3000, -3550, 104], [400, -2550, 124], [-2200, -1950, 146], [-4600, -1000, 190], [-6900, -420, 330], [-9600, -300, 760]];
export const DAM = { x: 9300, z: -6350, a: 1.082 } as const;
const spine: [number, number, number][] = []; for (let i = 0; i + 1 < RIV.length; i++) { const g = (k: number) => RIV[clamp(k, 0, RIV.length - 1)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; for (let j = 0; j < 8; j++) { const f = j / 8; spine.push([0, 1, 2].map(k => k === 2 ? mix(b[2], c[2], f) : b[k] + .5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k])))) as [number, number, number]); } } spine.push(RIV[RIV.length - 1]);
export const SPINE = spine;
/** 这一经度上河的中线在哪里 */ export const rivZ = (x: number): number => { for (let i = 0; i + 1 < spine.length; i++) { const a = spine[i], b = spine[i + 1]; if (x <= a[0] && x >= b[0]) return mix(a[1], b[1], (a[0] - x) / (a[0] - b[0] || 1)); } return x > 0 ? spine[0][1] : -300; };
const rivD = (x: number, z: number): number => { let d = 1e9; for (let i = 0; i + 1 < spine.length; i++) { const [a, b, h] = spine[i], q = spine[i + 1], u = q[0] - a, v = q[1] - b, k = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a - u * k, z - b - v * k) - mix(h, q[2], k)); } return d; };
/** 离河边多远，水里为负 */
export const riv = (x: number, z: number): number => { const d = (stream ??= F0(rivD)).at(x, z); return d > 900 ? d : d + 12 * wn(x, z, 330, 73) + 4 * wn(x, z, 90, 74); };
export const dry = (x: number, z: number): number => Math.min(sea(x, z), riv(x, z));
/** 坝轴线的上游为正 */ export const upDam = (x: number, z: number): number => (x - DAM.x) * .88 - (z - DAM.z) * .475;
/** 水库的水面和坝顶 */ export const YL = 112, YD = 118;
/** 河面海拔：河口是海平面，到坝脚 28 米 */
const low = (x: number, z: number): number => { const s = fro(FW, x, z)[0]; return Math.max(0, mix(0, 3, smooth(-4600, 600, s)) + mix(0, 25, smooth(600, 12600, s) ** 1.2)); };
export const rivY = (x: number, z: number): number => upDam(x, z) > 0 ? YL : low(x, z);

// ───────── 一块一块单独做的地方 ─────────
export interface Lot4 { x: number; z: number; a: number; b: number; r: number }
export const box = (x: number, z: number, a: number, b: number, r = 0): P[] => ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * Math.cos(r) - v * Math.sin(r), z + u * Math.sin(r) + v * Math.cos(r)]);
const at4 = (f: Fr, s0: number, t0: number, s1: number, t1: number): Lot4 => { const [x, z] = to(f, (s0 + s1) / 2, (t0 + t1) / 2); return { x, z, a: (s1 - s0) / 2, b: (t1 - t0) / 2, r: f.g }; };
/** 住人的立体化工架：厂区坐标、半长、高 */ export const NESTS: [number, number, number, number][] = [[-4900, 420, 52, 128], [-4330, 980, 64, 154], [-4640, 1520, 46, 102], [-3900, 380, 46, 171], [-3050, 1180, 64, 137], [-2620, 520, 52, 188], [-2150, 1420, 58, 120], [-1620, 800, 46, 154], [3420, 620, 58, 145], [4150, 1240, 64, 171], [4780, 420, 46, 111], [5720, 980, 58, 162], [6350, 1500, 52, 128]];
/** 反斜面上的堡垒：位置和朝外的方向 */
export const FORTS: [number, number, number][] = [[-4500, 6750, 1.75], [-2700, 6350, 1.65], [-900, 6750, 1.6], [900, 6350, 1.5], [2700, 6900, 1.4], [6300, 5900, .95], [7900, 4500, .75], [9300, 2900, .5], [10000, 1100, .2], [10400, -700, 0], [10300, -2500, -.2]];
export const SPOTS: Record<string, Lot4> = {
  /** 矿石和煤的堆场 */ kuang: at4(FW, -5380, -2040, -3580, -220), /** 高炉、焦炉、断塔 */ gaolu: at4(FW, -3420, -2040, -1270, -220), /** 轧钢线，两片 */ xian: at4(FW, -1130, -2040, 830, -220), xian2: at4(FW, -1130, -80, 830, 1830),
  /** 征服者十号 */ tanke: at4(FW, 970, -2040, 2830, -220), /** 列车炮 */ pao: at4(FW, 970, -80, 2830, 860), /** 飞机 */ feiji: at4(FW, 970, 1000, 2830, 1830), /** 枪弹、炮弹、军服的小件线 */ xiao: at4(FW, 2970, -2040, 5230, -220),
  /** 烧油的电厂 */ dianchang: at4(FW, 5370, -2040, 6830, -980), /** 太空材料 */ taikong: at4(FW, 5370, -840, 6830, -220), /** 编组场 */ huoche: at4(FW, -4900, 1980, 1100, 2440), /** 区长公署和广场 */ gongshu: at4(FW, -120, -2650, 790, -2170), /** 河边的帐篷村 */ zhangpeng: at4(FW, 7060, -900, 7860, 260),
  /** 住人的立体化工架，散在工棚中间 */ ...Object.fromEntries(NESTS.map(([s, t, a], i) => ['jia' + i, at4(FW, s - a - 14, t - 38, s + a + 14, t + 38)])),
  shichang: at4(FN, -1010, 1010, -540, 1440), jichang: { x: 4500, z: 4550, a: 1240, b: 290, r: -1.2 }, ba: { x: DAM.x, z: DAM.z, a: 620, b: 260, r: DAM.a },
  ...Object.fromEntries(FORTS.map(([x, z, r], i) => ['bao' + i, { x, z, a: 192, b: 190, r }])),
};
export const LOTS: [string, P[]][] = [['front', box(...((q: Lot4): [number, number, number, number, number] => [q.x, q.z, q.a, q.b, q.r])(at4(FP, -HS - 60, -430, HS + 60, 1060)))], ['chuanchang', box(...((q: Lot4): [number, number, number, number, number] => [q.x, q.z, q.a, q.b, q.r])(at4(FY, -790, -720, 830, 460)))], ...Object.entries(SPOTS).map(([id, q]): [string, P[]] => [id, box(q.x, q.z, q.a, q.b, q.r)])];
export const lot = (id: string): P[] => LOTS.find(q => q[0] === id)![1];
const BB = LOTS.map(([, q]) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of q) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; });
/** 落在哪块单独画的地里（外扩 m 米） */
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (let i = 0; i < LOTS.length; i++) { const b = BB[i]; if (x < b[0] - m || x > b[2] + m || z < b[1] - m || z > b[3] + m) continue; if (sdPoly(LOTS[i][1], x, z) < m) return LOTS[i][0]; } return undefined; };

// ───────── 干道和铁路 ─────────
const A = RoadCls.Art, S = RoadCls.St, L = RoadCls.Lane, D = RoadCls.Dirt, dull = { ruin: .12, through: true };
/** 厂区的边 */ export const W0 = -5450, W1 = 6900, TN = -2100, TS = 1900;
const ZY: P[] = [w(-6568, -150), w(W0, -150), w(900, -150), w(W1, -150), w(8500, -150), [10400, -2900], [13200, -3700]], QIAO: P[] = [w(900, TN), w(900, -3330), n(-470, 1500), n(-470, -1500), [-1900, -9900]];
export const TRUNK: Line[] = [
  road('zy', ZY, 9, A, dull), road('hb', [w(W0, TN), w(W1, TN)], 7, A, dull), road('nh', [w(W0, TS), w(W1, TS)], 7, A, dull), road('qiao', QIAO, 8, A, dull),
  ...[W0, -3545, -1165, 900, 2900, 5300, W1].map((s, i) => road('x' + i, [w(s, TN), w(s, TS)], i === 2 ? 5 : 6, S, dull)),
  road('nan', [w(-1165, TS), [-1050, 3500], [-900, 5200], [-300, 7000], [100, 9600]], 6, A, dull), road('jc', [w(2900, TS), [3150, 2900], [3560, 4300]], 5, S, dull), road('cc', [w(W0, 1500), [-6300, 3800], [-6900, 4900], [-7560, 5330]], 5.5, S, dull),
  road('lin', [n(-5900, 1500), n(3600, 1500)], 6, S, dull), road('bh', [n(-5900, -1500), n(3600, -1500)], 5, S, dull), road('bw', [n(-3230, 1500), n(-3230, -1500)], 5, S, dull), road('bo', [n(-5900, 1500), n(-5900, -1500)], 5, S, dull), road('be', [n(3600, 1500), n(3600, -1500)], 5, S, dull),
  road('ba', [n(3600, 1500), [5200, -5600], [7400, -6900], [8800, -7150]], 4.5, S, dull),
];
/** 两条铁路：往北过河，往南去永夜港和大荒漠；编组场在厂区南边。每个点是中线 */
export const RAILS: P[][] = [
  [w(-3475, 2210), w(-3475, 1200), w(-3475, -300), w(-3475, -1500), w(-3470, -2300), [-4330, -1300], n(-3420, 1400), n(-3420, -1500), [-5250, -7400], [-5700, -9900]],
  [w(-5300, 2210), w(-3000, 2210), w(1000, 2210), [1900, 2700], [2250, 3600], [2300, 5200], [1900, 7100], [1500, 9900]],
];
const alongD = (p: P[], x: number, z: number): number => { let d = 1e9; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], u = p[i + 1][0] - a, v = p[i + 1][1] - b, k = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a - u * k, z - b - v * k)); } return d; };
export const railD = (x: number, z: number): number => Math.min(alongD(RAILS[0], x, z), alongD(RAILS[1], x, z));

// ───────── 分片 ─────────
/** gong 工棚；jie 河边街；gang 码头后面的货栈；zhi 殖民者聚居点；jiu 旧城区；tian 灌溉的田；field 荒地 */
export type Ward = 'gong' | 'jie' | 'gang' | 'zhi' | 'jiu' | 'tian' | 'field' | 'none';
interface Grid { f: Fr; s: [number, number][]; t: [number, number][] }
const run = (a: number, b: number, k: number, hw: number, wob = 0, big = 0): [number, number][] => Array.from({ length: k }, (_, i) => [a + (b - a) * i / (k - 1) + wob * Math.sin(i * 7.3 + a), big && i % big === 1 ? hw + 1.8 : hw]);
export const GRIDS: Partial<Record<Ward, Grid>> = {
  gong: { f: FW, s: run(-5200, 6700, 45, 3, 26, 4), t: run(80, 1720, 9, 3, 18, 3) }, jie: { f: FW, s: run(-5200, 6700, 38, 3.4, 30, 5), t: [[-2300, 3.4], [-2470, 3]] }, gang: { f: FP, s: run(-1300, 1300, 10, 3.4), t: [[570, 4]].map(([t, h]) => [-t, h]) as [number, number][] },
  zhi: { f: FN, s: run(-3000, 3350, 22, 3.4, 34, 4), t: run(-1240, 1880, 13, 3.4, 26, 4) }, jiu: { f: FN, s: run(-5700, -3600, 13, 3, 40, 4), t: run(-1200, 1860, 17, 3, 34, 3) },
};
const R0: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]]; export const REGION = R0;
/** 厂区、北岸城区以外多远：里面为负 */
const rd = (v: number, a: number, b: number): number => Math.max(a - v, v - b), out2 = (p: number, q: number): number => p > 0 && q > 0 ? Math.hypot(p, q) : Math.max(p, q);
export const outW = (x: number, z: number): number => { const [s, t] = fro(FW, x, z); return out2(rd(s, W0, W1), rd(t, -2900, TS)); }, outN = (x: number, z: number): number => { const [s, t] = fro(FN, x, z); return out2(rd(s, -5900, 3600), rd(t, -1500, 2300)); };
export const outAt = (x: number, z: number): number => Math.min(outW(x, z), outN(x, z));
/** 北岸城区真正长到哪里：边是乱的 */ export const rimN = (x: number, z: number): number => outN(x, z) + 260 * wn(x, z, 620, 27) + 110 * wn(x, z, 230, 28) + 120;
export function ward(x: number, z: number): Ward {
  if (dry(x, z) < 18) return 'none'; const [s, t] = fro(FW, x, z), [a, b] = fro(FN, x, z);
  if (z > rivZ(x)) { if (s > W0 && s < W1 && t < TS) return t < TN ? riv(x, z) > 60 ? 'jie' : 'none' : 'gong'; if (x < -4600 && x > -6900 && z > 400 && z < 3900 && s < W0) return 'gang'; return 'field'; }
  if (outN(x, z) <= 0) return a < -3420 ? rimN(x, z) < 90 || b > 200 ? 'jiu' : 'tian' : rimN(x, z) < 0 || b > 900 ? 'zhi' : 'tian';
  return b > -3300 && b < 2100 && a > -4600 && a < 6600 + 260 * wn(x, z, 500, 33) && sea(x, z) > 260 && upDam(x, z) < -1500 && b > -2900 + 420 * wn(x, z, 640, 34) ? 'tian' : 'field';
}
const raw = (id: string, pts: P[], hw: number): Line => ({ id, pts, hw, cls: S, raw: true }), ext = (f: Fr, s0: number, t0: number, s1: number, t1: number, id: string, hw: number): Line => raw(id, [to(f, s0, t0), to(f, s1, t1)], hw);
/** 先切大块：河的两岸各成一套 */
const MIDR: P[] = [[14000, -8950], ...spine.map(([x, z]): P => [x, z]), [-14000, -300]];
const spanIn = (p: P[], a: P, b: P): [P, P][] => { const o: number[] = []; for (let i = 0; i < p.length; i++) { const c = p[i], d = p[(i + 1) % p.length], ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], q = ux * vz - uz * vx; if (Math.abs(q) < 1e-9) continue; const k = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / q, h = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / q; if (h >= 0 && h < 1 && k >= 0 && k <= 1) o.push(k); } o.sort((q, v) => q - v); const r: [P, P][] = []; for (let i = 0; i + 1 < o.length; i += 2) if ((o[i + 1] - o[i]) * Math.hypot(b[0] - a[0], b[1] - a[1]) > 60) r.push([[mix(a[0], b[0], o[i]), mix(a[1], b[1], o[i])], [mix(a[0], b[0], o[i + 1]), mix(a[1], b[1], o[i + 1])]]); return r; };
const rays = (g: Grid): { id: string; a: P; b: P; hw: number }[] => [...g.t.map(([t, hw], i) => ({ id: 't' + i, a: to(g.f, -9000, t), b: to(g.f, 9000, t), hw })), ...g.s.map(([s, hw], i) => ({ id: 's' + i, a: to(g.f, s, -9000), b: to(g.f, s, 9000), hw }))];
let made: { cells: Poly[]; lines: Line[] } | undefined;
const make = (): { cells: Poly[]; lines: Line[] } => { if (made) return made; const lines: Line[] = [], cells: Poly[] = [], E = 26000, both = cutBy([{ p: R0, e: R0.map(() => 0) }], raw('he', MIDR, 1)), north = (q: Poly): boolean => { const [x, z] = centroid(q.p); return z < rivZ(x); }, far = TRUNK.filter(l => ['zy', 'nan', 'jc', 'cc', 'ba', 'qiao'].includes(l.id));
  const SF: Line[] = [ext(FW, -E, TN, E, TN, 'hb', 7), ext(FW, -E, TS, E, TS, 'nh', 7), ext(FW, -E, -150, E, -150, 'zy', 9), ...[W0, -3545, -1165, 900, 2900, 5300, W1].map((s, i) => ext(FW, s, -E, s, E, 'x' + i, 6)), raw('gx', [[-6880, -20000], [-6880, 20000]], 4)], NF: Line[] = [ext(FN, -E, 1500, E, 1500, 'lin', 6), ext(FN, -E, -1500, E, -1500, 'bh', 5), ...[[-5900, 5], [-3420, 9], [-3230, 5], [-470, 8], [3600, 5]].map(([s, h], i) => ext(FN, s, -E, s, E, 'n' + i, h))];
  for (const side of both) for (const q of (north(side) ? NF : SF).reduce(cutBy, [side])) { const c = centroid(q.p), k = ward(c[0], c[1]), W: Ward = k === 'tian' || k === 'none' || k === 'field' ? north(side) && outN(c[0], c[1]) < 0 ? fro(FN, c[0], c[1])[0] < -3420 ? 'jiu' : 'zhi' : k : k, g = GRIDS[W]; if (!g) { cells.push(...far.reduce(cutBy, [q])); continue; } let o: Poly[] = [q]; for (const l of rays(g)) { o = cutBy(o, raw(W + l.id, [l.a, l.b], l.hw)); for (const [i, [a, b]] of spanIn(q.p, l.a, l.b).entries()) lines.push({ id: `${W}_${l.id}_${Math.round(c[0])}${i || ''}`, pts: [a, b], hw: l.hw, cls: l.hw > 4 ? S : L, ...dull }); } cells.push(...o); }
  return made = { cells, lines }; };
export const cells = (): Poly[] => make().cells;
export const linesOf = (): Line[] => [...TRUNK, ...make().lines]; void [D, inside];

export const denseAt = (x: number, z: number): number => { const k = ward(x, z); return k === 'field' ? .1 : k === 'zhi' ? smooth(120, -260, rimN(x, z)) * .5 + .5 : k === 'gang' ? .9 : 1; };
export const zoneAt = (x: number, z: number, l: string | undefined): Z => { if (l) return Z.Place; const k = ward(x, z); return k === 'none' || k === 'field' ? Z.Wild : k === 'tian' ? Z.Field : k === 'gang' ? Z.Industry : k === 'zhi' ? Z.Estate : Z.OldRes; };

// ───────── 地面 ─────────
/** 厂区的地坪：从码头往东慢慢抬高，千分之四 */ export const yW = (s: number): number => 9 + .004 * (clamp(s, W0, 7900) - W0);
/** 沙丘：一道一道横着，迎风面缓、背风面陡 */
export const duneAt = (x: number, z: number): number => { const k = smooth(500, 1700, outW(x, z)) * smooth(500, 1500, sea(x, z)) * smooth(-3600, -2300, fro(FW, x, z)[1]) * smooth(0, 700, Math.abs(z - 4550) + Math.max(0, Math.abs(x - 4500) - 900) - 1300); if (k <= 0) return 0; const u = (x * .42 + z * .9) / 390 + 1.1 * wn(x, z, 1500, 44) + .35 * wn(x, z, 420, 45), f = u - Math.floor(u); return k * 15 * (.55 + .5 * wn(x, z, 900, 46)) * (f < .74 ? smooth(0, .74, f) : 1 - smooth(.74, 1, f)); };
const land = (x: number, z: number): number => { const h = dem(x, z), e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z), k = smooth(8400, 5800, x) * smooth(300, 2400, e), g = mix(h, h * .55 + 4, k), q = smooth(420, 0, outW(x, z)), s = fro(FW, x, z)[0]; return mix(g, yW(s), q) + duneAt(x, z); };
const LEVEL: Record<string, number> = { jichang: 47 };
/** 不含河湖的地面；桥面按它走 */
export const plain = (x: number, z: number): number => {
  let h = land(x, z); const d = riv(x, z), s = fro(FW, x, z)[0], up = upDam(x, z); if (d < 2600) { const all = h; h = mix(Math.min(h, low(x, z) + 3.6 + Math.max(0, d - 16) * mix(.062, .56, smooth(7400, 10600, s))), all, smooth(-90, 30, up)); } /* 峡谷的岩壁：一层硬一层软，风化成一级级的台阶 */ if (d > 30 && d < 1400 && s > 7600) { const k = smooth(7600, 9000, s) * smooth(30, 90, d) * smooth(1400, 700, d) * smooth(0, 14, land(x, z) - h + 4); h += k * (1.5 * Math.sin(h * .31 + 2.6 * wn(x, z, 520, 37)) + 7 * wn(x, z, 150, 35) + 2 * wn(x, z, 42, 36)); }
  const c = sea(x, z); if (c < 420) h = Math.min(h, 1.6 + Math.max(0, c) * .03 + 40 * smooth(200, 420, c)); const [a, b] = fro(FP, x, z), [e, f] = fro(FY, x, z), port = Math.max(1 - smooth(0, 200, Math.max(Math.abs(a) - HS - 60, -b - 440)), 1 - smooth(0, 160, Math.max(rd(e, -790, 830), -f - 720))); h = mix(h, YQ, port);
  for (const id of ['jichang', 'gongshu', 'shichang', 'zhangpeng']) { const q = SPOTS[id], C = Math.cos(q.r), k = Math.sin(q.r), u = (x - q.x) * C + (z - q.z) * k, v = (z - q.z) * C - (x - q.x) * k, o = Math.max(Math.abs(u) - q.a, Math.abs(v) - q.b); if (o < 170) h = mix(h, LEVEL[id] ??= Math.round(Math.min(land(q.x, q.z), rivY(q.x, q.z) + 3.6 + riv(q.x, q.z) * .062) * 10) / 10, smooth(id === 'jichang' ? 170 : 60, 0, o)); }
  return h;
};
/** 一块单独的地有多高 */ export const padY = (id: string): number => plain(SPOTS[id].x, SPOTS[id].z);
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 700, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 31)); };
export { clamp, dem, mix, sdPoly, smooth, wn }; export type { P };
