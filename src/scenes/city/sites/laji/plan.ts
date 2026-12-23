// 垃圾城的总体布局：城墙、城门、街道、分区、城外的垃圾山和研究所小镇。坐标 ll:110.4478,32.5，米，x 向东、z 向南，原点是地图上垃圾城的标注处。
// 写到的只有：几十万人，比巨石城小不少（255、390）；环形议会厅，仿巨石城内城的统治（549）；有工厂和许多拾荒者，发行自己的货币，有啤酒馆和学着印报纸的人（549）；有收猎物的收购站和小贩（302）；有自己的士兵（549、730）。
// 城墙的走向、分区、街道和垃圾山的位置全是推测。北门、西门的位置由城际公路定。完整说明见 docs/cloud/垃圾城-规划.md。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { hill, type Mine } from '../honghe/mound.ts';

export const SITE = 'll:110.4478,32.5';
/** 清剿研究所（390）、议员提议改名和报纸出现（549）、与联盟建交（659）、派兵参加联军（730–733） */
export const T = { lab: 390, clear: 391, paper: 549, radio: 630, pact: 659, war: 730, back: 734 } as const;

// ───────── 城墙 ─────────
/** 沿着战前的堆场、公路和厂区边界围起来，所以是歪的 */
export const WALL: P[] = [[-420, -3886], [60, -3918], [640, -3850], [1240, -3560], [1900, -3420], [2380, -2960], [2760, -2280], [3080, -1560], [3146, -640], [3212, -360], [3290, 260], [3060, 980], [2740, 1660], [2200, 2140], [1640, 2620], [820, 2800], [-360, 3024], [-640, 3072], [-1240, 2960], [-1980, 2520], [-2700, 2180], [-3260, 1560], [-3660, 860], [-4004, 330], [-3986, 70], [-3880, -620], [-3700, -1340], [-3180, -1980], [-2840, -2700], [-2060, -3180], [-1300, -3640]];
export interface Gate { id: string; name: string; x: number; z: number; /** 朝外的方向 */ a: number; w: number }
export const GATES: Gate[] = [{ id: 'bei', name: '北门', x: -187, z: -3903, a: -1.637, w: 9 }, { id: 'xi', name: '西门', x: -3995, z: 199, a: 3.073, w: 9 }, { id: 'dong', name: '东门', x: 3179, z: -500, a: -.231, w: 11 }, { id: 'nan', name: '南门', x: -500, z: 3048, a: 1.739, w: 7 }];
export const BOX: [number, number, number, number] = [-6500, -6000, 6900, 5900];
let wall: Field | undefined, land: Field | undefined;
/** 到城墙的距离，城里是负数 */
export const wallAt = (x: number, z: number) => x < BOX[0] || z < BOX[1] || x > BOX[2] || z > BOX[3] ? 5000 : (wall ??= new Field(BOX[0], BOX[1], BOX[2], BOX[3], 60, (a, b) => sdPoly(WALL, a, b))).at(x, z);

// ───────── 城外的垃圾山 ─────────
/** 战前几座县市共用的填埋场（推测）。没有开挖坑，拾荒者在坡面上翻找 */
const tip = (id: string, name: string, x: number, z: number, a: number, b: number, r: number, H: number, seed: number, look: Mine['look'], line: P[]): Mine => {
  const m: Mine = { id, name, x, z, a, b, r, H, seed, look, pits: [], tracks: [] }, q: P[] = []; for (let i = 0; i + 1 < line.length; i++) { const u = line[i], v = line[i + 1], n = Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1]) / 24); for (let k = 0; k < n; k++) q.push([u[0] + (v[0] - u[0]) * k / n, u[1] + (v[1] - u[1]) * k / n]); } q.push(line[line.length - 1]);
  // 路面跟着坡走，前后各取三点抹平：推土机推出来的，不挖深沟
  const h = q.map(p => hill(m, p[0], p[1])), y = h.map((_, i) => { let t = 0, w = 0; for (let k = -3; k <= 3; k++) { const e = h[Math.max(0, Math.min(h.length - 1, i + k))], g = 4 - Math.abs(k); t += e * g; w += g; } return t / w; }); y[0] = 0; m.tracks.push({ p: q.map((p, i) => [p[0], p[1], y[i]]), hw: 4.4 }); return m;
};
export const TIPS: Mine[] = [
  tip('dongshan', '东垃圾山', 4270, -1040, 640, 450, .3, 66, 31, 'rust', [[-120, 480], [-190, 410], [-20, 392], [150, 372], [330, 296], [330, 210], [180, 60], [-40, -20], [-210, 30]]),
  tip('dongnan', '东南垃圾山', 4180, 1420, 430, 330, -.5, 44, 37, 'pale', [[-460, -60], [-390, 40], [-345, 170], [-220, 262], [-60, 258], [60, 200], [60, 70], [120, 0]]),
  tip('beishan', '北垃圾山', 2700, -4540, 560, 330, -.42, 50, 41, 'black', [[-600, 60], [-480, 60], [-430, 110], [-330, 200], [-160, 270], [10, 236], [90, 120], [150, -20]]),
];

// ───────── 地形权重 ─────────
/** 归规划管的一片：城墙外几百米，再包住三座垃圾山 */
export const LAND: P[] = [[-500, -4640], [900, -4700], [1900, -5100], [3100, -5120], [3500, -4300], [3900, -2700], [5000, -1900], [5350, -900], [5050, 200], [5000, 1500], [4600, 2150], [3300, 2300], [2300, 3150], [1000, 3500], [-600, 3760], [-1900, 3400], [-3200, 2800], [-4100, 1850], [-4720, 500], [-4650, -900], [-4200, -2050], [-3500, -3200], [-2300, -4000], [-1300, -4400]];
export const landAt = (x: number, z: number) => (land ??= new Field(BOX[0], BOX[1], BOX[2], BOX[3], 90, (a, b) => sdPoly(LAND, a, b))).at(x, z);
export const weightAt = (x: number, z: number) => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e <= 6 ? 0 : (1 - smooth(-40, 820, landAt(x, z) + 150 * wn(x, z, 800, 21) + 50 * wn(x, z, 240, 22))) * smooth(6, 200, e); };

// ───────── 分区 ─────────
export type Ward = 'core' | 'west' | 'maze' | 'works' | 'stack' | 'garden' | 'none';
export const NAMES: Record<Ward, string> = { core: '旧县城', west: '西市', maze: '窝棚区', works: '工厂区', stack: '车厢楼', garden: '菜地和蓄水池', none: '' };
/** 环形议会厅和议员住宅的圆心、半径 */
export const RING = { x: 0, z: 0, r: 440 };
export function ward(x: number, z: number): Ward {
  if (wallAt(x, z) > -14) return 'none'; const n = 230 * wn(x, z, 760, 23) + 70 * wn(x, z, 210, 24), u = x + n, v = z + 200 * wn(x, z, 700, 25);
  if (u > 1330 && v > -2350 && v < 1500) return 'works'; if (u > 860 && (v <= -2350 || v >= 1500) || u > 1120 && u <= 1330) return 'stack';
  if (u * u / 1.2544 + v * v < 2.25e6) return 'core'; if (u < -1700 && v < -1250) return wn(x, z, 520, 26) > .3 ? 'maze' : 'garden'; if (u < -1500 && Math.abs(v - 60) < 560) return 'west'; return 'maze';
}

// ───────── 街道 ─────────
const A = RoadCls.Art, S = RoadCls.St, L = RoadCls.Lane, D = RoadCls.Dirt;
/** 把城墙这一圈往里挪 d 米 */
export const inner = (d: number): P[] => WALL.map((v, i) => { const n = WALL.length, a = WALL[(i + n - 1) % n], b = WALL[(i + 1) % n], u = [v[0] - a[0], v[1] - a[1]], w = [b[0] - v[0], b[1] - v[1]], l = Math.hypot(u[0], u[1]), m = Math.hypot(w[0], w[1]), x = -(u[1] / l + w[1] / m), z = u[0] / l + w[0] / m, k = 2 * d / (x * x + z * z); return [v[0] + x * k, v[1] + z * k]; });
const st = (id: string, hw: number, ...p: P[]) => road(id, p, hw, S, { ruin: .13 }), ln = (id: string, ...p: P[]) => road(id, p, 3.4, L, { ruin: .14 });
/** 四条大路从城门通到内环；外圈一条环路；其余顺着战前的路和人踩出来的巷子走 */
export const LINES: Line[] = [
  road('beidalu', [[-187, -3903], [-170, -3300], [80, -2560], [110, -1720], [-60, -980], [-20, -452]], 9, A, { ruin: .12, through: true }),
  road('xidalu', [[-3995, 199], [-3300, 130], [-2450, -60], [-1560, 90], [-980, -20], [-452, 14]], 9, A, { ruin: .12, through: true }),
  road('dongdalu', [[452, -10], [1000, 60], [1650, -60], [2420, -300], [3179, -500]], 9.5, A, { ruin: .13, through: true }),
  road('nandalu', [[24, 452], [90, 1050], [-130, 1780], [-420, 2500], [-500, 3048]], 7.5, A, { ruin: .13, through: true }),
  road('neihuan', Array.from({ length: 16 }, (_, i): P => { const w = i / 16 * 6.28318; return [Math.cos(w) * 452, Math.sin(w) * 452]; }), 6.5, S, { closed: true, ruin: .1 }),
  road('huancheng', [[110, -1720], [900, -1650], [1430, -1130], [1650, -60], [1500, 900], [980, 1500], [90, 1680], [-900, 1560], [-1580, 960], [-1700, 60], [-1480, -900], [-800, -1540]], 7, S, { closed: true, ruin: .13 }),
  // 环路外面
  st('b1', 5.5, [-1500, -3560], [-900, -2900], [80, -2560], [980, -2600], [1950, -2820], [2560, -2980]), st('b2', 5, [-2960, -2560], [-1960, -2300], [-1240, -2100], [-800, -1540]), st('b3', 5, [1400, -3700], [1060, -3100], [980, -2600], [900, -1650]),
  st('x1', 5, [-3860, -1300], [-2900, -1050], [-2200, -1000], [-1480, -900]), st('x2', 5, [-3700, 1080], [-2850, 900], [-2150, 1100], [-1580, 960]), st('x3', 4.6, [-2450, -60], [-2200, -1000], [-1960, -2300], [-2200, -3240]), st('x4', 4.6, [-2450, -60], [-2380, 500], [-2150, 1100], [-1900, 1800], [-2060, 2640]),
  st('d1', 6, [1430, -1130], [2050, -1080], [2620, -1240], [3180, -1560]), st('d2', 6, [1500, 900], [2120, 760], [2620, 900], [3160, 1040]), st('d3', 5.5, [1950, -2820], [2010, -1900], [2050, -1080], [2080, -190], [2120, 760], [2050, 1500], [2260, 2240]), st('d5', 5, [2620, -1240], [2600, -350], [2620, 900]), st('d6', 5, [1300, -1350], [2010, -1900], [2940, -2140]),
  st('n1', 5, [-2900, 2140], [-1900, 1800], [-1150, 2080], [-290, 2180], [380, 2260], [1240, 2050], [2050, 1500], [2960, 1500]), st('n2', 4.6, [-900, 1560], [-1150, 2080], [-1200, 3060]), st('n3', 4.6, [980, 1500], [1240, 2050], [1640, 2760]),
  // 环路里面
  st('c1', 4.6, [-1480, -900], [-760, -720], [-330, -330]), st('c2', 4.6, [900, -1650], [640, -900], [330, -330]), st('c3', 4.6, [330, 330], [700, 720], [980, 1500]), st('c4', 4.6, [-1580, 960], [-820, 640], [-330, 330]), st('c5', 4, [-60, -980], [640, -900], [1080, -680], [1000, 60], [880, 520], [700, 720]), st('c6', 4, [-60, -980], [-760, -720], [-1080, -420], [-980, -20], [-1060, 380], [-820, 640]), st('c7', 4, [-820, 640], [-420, 1080], [90, 1050], [700, 720]), st('c8', 4, [1430, -1130], [1080, -680]), st('c9', 4, [-900, 1560], [-420, 1080]),
  // 巷子：没人量过，跟着人走的路弯
  ln('l1', [-3400, -1960], [-2500, -1640], [-1960, -2300]), ln('l2', [-1300, -3300], [-760, -3360], [-170, -3300]), ln('l3', [80, -2560], [420, -3120], [600, -4000]), ln('l4', [-3300, 130], [-3150, 520], [-2850, 900]), ln('l5', [90, 1680], [380, 2260], [760, 2960]), ln('l6', [-1960, -2300], [-1500, -1700], [-1480, -900]), ln('l7', [-1240, -2100], [-640, -2220], [80, -2560]),
  ln('l8', [-2200, -1000], [-1960, -420], [-1700, 60]), ln('l9', [-3700, -420], [-2900, -520], [-2330, -520]), ln('l10', [-2380, 500], [-1980, 420], [-1580, 520]), ln('l11', [-3260, 1700], [-2620, 1500], [-2000, 1480]), ln('l12', [-1900, 1800], [-1500, 1420], [-1300, 1260]), ln('l13', [-1980, 2700], [-1560, 2440], [-1160, 2500]), ln('l14', [-1180, 2500], [-760, 2560], [-420, 2500], [140, 2620], [560, 2560], [1420, 2440]), ln('l15', [110, -1720], [420, -2100], [980, -2600]), ln('l16', [-900, -2900], [-1060, -2480], [-1240, -2100]),
  ln('l17', [980, -2600], [1480, -2300], [2010, -1900]), ln('l18', [1060, -3100], [1620, -3260], [2100, -3400]), ln('l19', [-2400, 1620], [-2700, 1240], [-2850, 900]), ln('l20', [-2070, -1640], [-1780, -1420], [-1480, -1340], [-1130, -1300]), ln('l21', [1240, 2050], [1720, 2120], [2160, 2160]), ln('l22', [-1500, 420], [-1300, 60], [-1300, -420], [-1080, -420]), ln('l23', [-420, 1080], [-520, 760], [-480, 420]), ln('l24', [-500, -1660], [-420, -1220], [-60, -980]),
  // 贴着墙根走一圈的土路，巡逻和运料都走它
  road('qianggen', inner(17), 3.6, D, { closed: true }),
  // 出城的土路：拾荒者每天走的，通到三座垃圾山脚下
  road('d_dong', [[3179, -500], [3500, -590], [3780, -720], [4020, -690]], 4.6, D), road('d_dongnan', [[3179, -500], [3480, -200], [3620, 420], [3700, 1000], [3790, 1530]], 4, D), road('d_bei', [[-187, -3903], [-120, -4060], [560, -4240], [1500, -4420], [2130, -4300]], 4, D), road('d_nan', [[-500, 3048], [-560, 3400], [-760, 3700], [-820, 3950]], 4, D),
];
/** 画出来的街：到墙根路为止，不穿城墙。四条大路和城外的土路照旧 */
export const drawn = (): Line[] => LINES.map(l => { if (l.closed || l.id.startsWith('d_') || l.id.endsWith('dalu')) return l; const ok = (p: P) => wallAt(p[0], p[1]) < -17, trim = (q: P[]): P[] => { let i = 0; while (i < q.length - 1 && !ok(q[i])) i++; if (!i) return q; let a = q[i - 1], b = q[i]; for (let k = 0; k < 12; k++) { const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (ok(m)) b = m; else a = m; } return [b, ...q.slice(i)]; }; return { ...l, pts: trim(trim(l.pts).reverse().slice()).reverse() }; });
/** 切地用的走线：先南北、东西两条贯通全城，再切两圈环路，最后是各条街。切地的线要整条横穿才起作用，所以两头都延长；通到城墙的那头一直延到范围外 */
export const slices = (): Line[] => {
  const of = (id: string) => LINES.find(l => l.id === id)!, out = (a: P, b: P, d: number): P => { const k = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / k * d, a[1] + (a[1] - b[1]) / k * d]; }, ends = (p: P[], d: number, e: number): P[] => [out(p[0], p[1], d), ...p, out(p[p.length - 1], p[p.length - 2], e)];
  const main = (id: string, a: string, b: string): Line => ({ ...of(a), id, raw: true, pts: ends([...of(a).pts, [0, 0], ...of(b).pts], 3600, 3600) });
  // 路口正好落在两条线共用的点上时，舍入误差会漏掉交点，整片就切不开：后切的线去掉和前面重合的点。环路拆成四段弧，每段两头各多伸一点，跨过大路
  const seen: P[] = [], apart = (l: Line): Line => { const pts = l.pts.filter(p => !seen.some(q => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < 4)); seen.push(...l.pts); return { ...l, pts }; };
  const arcs = (l: Line): Line[] => { const p = apart(l).pts, n = p.length, at = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([u, v]) => p.reduce((k, q, i) => { const c = (a: P) => (a[0] * u + a[1] * v) / Math.sqrt(a[0] * a[0] + a[1] * a[1]); return c(q) > c(p[k]) ? i : k; }, 0)), cw = (at[1] - at[0] + n) % n < n / 2; return at.map((a, k) => { const b = at[(k + 1) % 4], m = cw ? (b - a + n) % n : (a - b + n) % n, e = Math.min(3, m >> 1), pts: P[] = []; for (let i = -e; i <= m + e; i++) pts.push(p[((cw ? a + i : a - i) % n + n) % n]); return { ...l, id: l.id + k, closed: false, raw: true, pts }; }); };
  return [apart(main('ns', 'beidalu', 'nandalu')), apart(main('we', 'xidalu', 'dongdalu')), of('qianggen'), ...arcs(of('neihuan')), ...arcs(of('huancheng')), ...LINES.slice(6).filter(l => !l.id.startsWith('d_') && l.id !== 'qianggen').map(l => { const p = l.pts, far = (q: P) => wallAt(q[0], q[1]) > -330 ? 1900 : 150, q = apart(l).pts; return { ...l, raw: true, pts: [out(p[0], p[1], far(p[0])), ...q, out(p[p.length - 1], p[p.length - 2], far(p[p.length - 1]))] }; })];
};

// ───────── 手工场地 ─────────
export interface Lot { id: string; name: string; x: number; z: number; /** 半长、半宽、转角 */ a: number; b: number; r: number; p: P[] }
const lot = (id: string, name: string, x: number, z: number, a: number, b: number, r = 0): Lot => { const c = Math.cos(r), s = Math.sin(r); return { id, name, x, z, a, b, r, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]) }; };
export const LAB = { x: -7600, z: -5400, a: 520, b: 460, k: 1.5 };
export const LOTS: Lot[] = [
  { ...lot('ring', '环形议会厅', 0, 0, RING.r, RING.r), p: Array.from({ length: 32 }, (_, i): P => { const w = i / 32 * 6.28318; return [Math.cos(w) * RING.r, Math.sin(w) * RING.r]; }) },
  lot('mint', '票号', -640, 260, 74, 62, .3), lot('beer', '啤酒馆和印报铺', 210, -1560, 84, 66, -.06), lot('buy', '收购站', -330, -3130, 116, 100, .36), lot('camp', '兵营', -3120, 480, 178, 128, .08),
  lot('smelt', '冶炼厂', 2330, -760, 200, 236, .02), lot('press', '拆解压块厂', 2370, 330, 206, 250, .03), lot('sort', '分拣场', 1800, -1500, 170, 190, -.05),
];
for (const g of GATES) { const o = 34; LOTS.push(lot('g_' + g.id, g.name, g.x + Math.cos(g.a) * o, g.z + Math.sin(g.a) * o, 128, 112, g.a + Math.PI / 2)); }
export const lotOf = (id: string) => LOTS.find(q => q.id === id)!;

// ───────── 引擎要的几项 ─────────
export function zoneAt(x: number, z: number, place?: string): Z { if (place) return Z.Place; switch (ward(x, z)) { case 'core': case 'west': case 'maze': case 'stack': return Z.OldRes; case 'works': return Z.Industry; case 'garden': return Z.Field; default: return Z.Wild; } }
export const denseAt = (x: number, z: number) => wallAt(x, z) < -17 ? 1 : 0;
/** 踩得多秃：城里没有野草，城外脚印越少草越多 */
export const bareAt = (x: number, z: number) => 1 - smooth(-60, 620, wallAt(x, z) + 160 * wn(x, z, 420, 27) - 320 * tipNear(x, z)) * .92;
export const tipNear = (x: number, z: number) => { let k = 0; for (const m of TIPS) k = Math.max(k, 1 - smooth(.9, 1.7, Math.sqrt((x - m.x) ** 2 + (z - m.z) ** 2) / Math.max(m.a, m.b))); return k; };
export const fieldAt = (x: number, z: number) => clamp(.5 + .5 * noise2(x / 60, z / 60, 28));
