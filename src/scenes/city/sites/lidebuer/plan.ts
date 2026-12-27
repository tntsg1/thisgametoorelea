// 里德布尔县：雄狮城西南十五公里，几条冲沟汇进日出湖，湖西是一道道土丘，东岸的岗子上是县城。坐标 ll:74.16,19.772，米，x 向东、z 向南。规划和分期。
// 写到的：平原上难得的一片丘陵，几条永流河的支流从这里过，汇进淡水湖日出湖；是里德布尔子爵的领地；天王之乱的时候老子爵被佃户杀了，家里只剩远房的几个人，后来卖掉一些地，田没有荒（859）；
//   十万守军填进来，挖战壕，刚出苗的田又被填平一半，地道爬满山野，还有只进不出的猫耳洞（859）；军团从西边打进来，湖西岸的丘陵一上午就丢了，战线推了十公里；飞艇、装甲列车、902 毫米重炮到了前线（860）；
//   南边一片森林和田地相接的缓坡上打坦克战；东北的防线被打穿（861）；城南十几公里的丘陵上看得见雄狮城的大火（862）；装甲列车翻在县西北的旷野里，重炮的炮身被打瘪（864）；县西北有铁路车站（964）。
// 推测：县城放在湖东岸、街网、庄园、集市、渔码头、磨坊、几个村子的位置和样子，出湖口的跌水，铁路的走向，每一段战壕和每一处洞口的位置，战后哪一年填平。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Course } from '../../course.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { RIVERS, dem } from './dem.ts';
import { CREEKS, LAKE, LV } from './lake.ts';

export const SITE = 'll:74.16,19.772', BOX: [number, number, number, number] = [-7900, -8500, 6000, 5600];
/** 铁路通车、天王之乱、远房的亲戚接了爵位、大军进驻、挖地道、湖西丢了、县城丢了、列车翻了、仆从军、铁路修好、田种回来、战壕填平、军团撤走、铁轨拆掉 */
export const T = { rail: 776, riot: 827, heir: 839, mass: 857, dig: 859, west: 860, fall: 861, fire: 862, ash: 863, wreck: 864, hold: 867, mend: 877, crop: 885, fill: 905, home: 955, torn: 957 } as const;
export { LAKE, LV };

// ───────── 水 ─────────
/** 出湖口：从低岗上的豁口跌下去，三百米落四十米，接回原来的河 */ const DROPS: number[] = [2985, -1960, 591.9, 5, 3034, -2040, 591.6, 5, 3064, -2132, 590, 4.6, 3132, -2206, 585.5, 4.4, 3156, -2300, 579.5, 4.4, 3236, -2368, 573, 4.6, 3250, -2476, 566.5, 5, 3322, -2560, 560.5, 5.6, 3330, -2690, 555.5, 6.4, 3441, -2889, 551.7, 7.6, 3531, -3039, 551, 9];
/** 出湖口的跌水，拐弯磨圆，每段分四截 */ export const FALLS: number[] = (() => { const n = DROPS.length / 4, g = (i: number, k: number) => DROPS[Math.max(0, Math.min(n - 1, i)) * 4 + k], o: number[] = []; for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 4; j++) { const t = j / 4; for (let k = 0; k < 4; k++) { const [p, q, r, v] = [g(i - 1, k), g(i, k), g(i + 1, k), g(i + 2, k)]; o.push(k < 2 ? .5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - v) * t * t + (3 * q - p - 3 * r + v) * t * t * t) : q + (r - q) * t); } } for (let k = 0; k < 4; k++) o.push(g(n - 1, k)); return o; })();
const down = RIVERS[1], cutAt = (() => { let i = 0; while (i < down.length && !(down[i + 1] < -3100 && down[i] > 3500)) i += 4; return i; })();
/** 真实的河（湖以下的一段接在跌水后面）和小溪 */ const river = new Course([RIVERS[0], [...FALLS, ...down.slice(cutAt)], RIVERS[2], RIVERS[3]], 900), creek = new Course(CREEKS, 300);
export const riverAt = (x: number, z: number): ReturnType<Course['at']> => river.at(x, z), riverD = (x: number, z: number): number => river.d(x, z), creekAt = (x: number, z: number): ReturnType<Course['at']> => creek.at(x, z), creekD = (x: number, z: number): number => creek.d(x, z);
let lakeF: Field | undefined; /** 离湖岸多远，水里为负 */ export const lakeD = (x: number, z: number): number => x < -1500 || x > 3700 || z < -2900 || z > 2600 ? 600 : (lakeF ??= new Field(-1600, -3000, 3800, 2700, 20, (a, b) => sdPoly(LAKE, a, b))).at(x, z) + 2.2 * wn(x, z, 34, 11) + (7 * wn(x, z, 92, 33) + 13 * wn(x, z, 170, 30) + 20 * wn(x, z, 380, 34)) * smooth(60, 260, Math.hypot(x - 2560, z - 200)) * smooth(40, 200, Math.hypot(x - 2985, z + 1960));
/** 出口那道低岗 */ const RIDGE = new Path([[[1500, -2850], [2150, -2480], [2700, -2330], [3150, -2120], [3560, -1930], [4000, -1450]]], 460), SILL = 597.2;
/** 湖西的丘陵：一道道东北—西南向的土岗，顺着原来冲沟的方向长，沟底不动。0 平地，1 丘陵正中 */
export const hills = (x: number, z: number): number => { if (x < -6400 || x > 2100 || z < -2500 || z > 3500) return 0; const d = Math.hypot((x + 1500) / (x < -1500 ? 4100 : 3300), (z - 480) / 2250) + .13 * wn(x, z, 900, 26); return smooth(1, .72, d); };
/** 土岗有多高（米） */ export const knoll = (x: number, z: number): number => { const m = hills(x, z); if (m <= 0) return 0; const u = x * .8 - z * .6, v = x * .6 + z * .8, q = 130 * wn(x, z, 900, 27), n = wn(u / 2.3, v + q, 520, 12) + .3 * wn(u / 1.7, v + q, 230, 13) + .05 * wn(x, z, 80, 28); const k = smooth(-.34, .74, n), c = smooth(14, 260, Math.min(creekD(x, z), lakeD(x, z))); return 56 * m * c * k * (.8 + .3 * wn(x, z, 700, 29)); };

// ───────── 铁路 ─────────
/** 从雄狮城过来，贴着河谷东坡均匀爬上来，在县西北设站，再往西去西帆港 */
const CLIMB: P[] = [[-2153, -8804], [-2166, -8693], [-2177, -8583], [-2188, -8472], [-2208, -8364], [-2241, -8259], [-2289, -8160], [-2347, -8065], [-2410, -7973], [-2483, -7889], [-2569, -7820], [-2661, -7758], [-2747, -7689], [-2823, -7609], [-2903, -7531], [-2994, -7470], [-3098, -7429], [-3207, -7404], [-3317, -7386], [-3426, -7361], [-3526, -7314], [-3609, -7240], [-3664, -7144], [-3686, -7036], [-3679, -6925], [-3652, -6817], [-3611, -6715], [-3561, -6615], [-3515, -6514], [-3483, -6406], [-3471, -6294], [-3478, -6183], [-3495, -6072], [-3508, -5962], [-3512, -5851], [-3509, -5740], [-3500, -5629], [-3486, -5519], [-3468, -5410], [-3452, -5300], [-3443, -5190], [-3448, -5080], [-3471, -4973], [-3511, -4871], [-3565, -4776], [-3630, -4686], [-3700, -4600]];
const PLATEAU: P[] = curve([[-3700, -4600], [-3860, -4440], [-4120, -4262], [-4420, -4110], [-4760, -3938], [-5080, -3730], [-5400, -3440], [-5740, -3180], [-6120, -2985], [-6600, -2820], [-7100, -2620], [-7600, -2380], [-8100, -2160]], 100);
export const RAIL: P[] = [...CLIMB, ...PLATEAU.slice(1)];
const RS = (() => { let s = 0; return RAIL.map((q, i) => (s += i ? Math.hypot(q[0] - RAIL[i - 1][0], q[1] - RAIL[i - 1][1]) : 0)); })(), TOP = RS[CLIMB.length - 1], RYS = RAIL.map((q, i) => { if (i < CLIMB.length) return 516.5 + (612 - 516.5) * RS[i] / TOP; let h = 0, n = 0; for (let k = -7; k <= 7; k++) { const p = RAIL[Math.min(RAIL.length - 1, Math.max(CLIMB.length - 1, i + k))]; h += dem(p[0], p[1]); n++; } return mix(612, h / n + .7, smooth(0, 700, RS[i] - TOP)); });
/** 车站正对着铁路的第几米；站场四百来米要平 */ export const ST_S = (() => { let o = 0, m = 1e9; RAIL.forEach((q, i) => { const d = Math.hypot(q[0] + 4427, q[1] + 4110); if (d < m) { m = d; o = i; } }); const y = RYS[o]; RYS.forEach((v, i) => { RYS[i] = mix(y, v, smooth(260, 620, Math.abs(RS[i] - RS[o]))); }); return RS[o]; })();
const railP = new Path([RAIL], 260, RYS); export const railAt = (x: number, z: number): { d: number; v: number } | undefined => railP.near(x, z), railD = (x: number, z: number): number => railP.near(x, z)?.d ?? 1e4;
/** 沿铁路走 s 米处的点、轨顶高和方向 */ export const railPt = (s: number): { x: number; z: number; y: number; g: number } => { let i = 1; while (i < RS.length - 1 && RS[i] < s) i++; const k = clamp((s - RS[i - 1]) / (RS[i] - RS[i - 1])), a = RAIL[i - 1], b = RAIL[i]; return { x: mix(a[0], b[0], k), z: mix(a[1], b[1], k), y: mix(RYS[i - 1], RYS[i], k), g: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
/** 铁路有多长；某一点在铁路上是第几米 */ export const RLEN = RS[RS.length - 1], railS = (x: number, z: number): number => { let o = 0, m = 1e9; for (let i = 1; i < RAIL.length; i++) { const [a, b] = [RAIL[i - 1], RAIL[i]], L = RS[i] - RS[i - 1], k = clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (L * L)), d = Math.hypot(x - mix(a[0], b[0], k), z - mix(a[1], b[1], k)); if (d < m) { m = d; o = RS[i - 1] + k * L; } } return o; };

// ───────── 路 ─────────
const sm = (p: P[], step = 45): P[] => curve(p, step), D = RoadCls.Dirt, S = RoadCls.St;
/** 县城的大街：沿着岗子走，南边出城去山脚，北边过出湖口的小桥去雄狮城 */
const DA: P[] = sm([[3372, -1240], [3300, -980], [3258, -700], [3214, -400], [3190, -120], [3214, 160], [3262, 440], [3250, 720], [3196, 1010], [3110, 1300]]);
const BEI: P[] = sm([[3372, -1240], [3420, -1520], [3370, -1800], [3226, -2010], [3110, -2092], [2990, -2160], [2720, -2340], [2330, -2470], [1900, -2700], [1520, -3200], [1240, -3900], [930, -4900], [720, -6000], [560, -7000], [347, -8064], [240, -9000]]), NAN: P[] = sm([[3110, 1300], [2960, 1800], [2830, 2350], [2790, 2900], [2900, 3600], [2960, 4400], [3080, 5200], [3120, 6200]]);
const XI: P[] = sm([[1900, -2700], [1350, -2520], [600, -2330], [-300, -2060], [-1080, -2060], [-1900, -2330], [-2660, -2820], [-3260, -3420], [-3800, -3790], [-4180, -3930], [-4396, -4030]]), XI2: P[] = sm([[-1900, -2330], [-2600, -2080], [-3300, -1780], [-4000, -1330], [-4700, -1230], [-5500, -1420], [-6300, -1260], [-7100, -980], [-8500, -700]]);
const HU: P[] = sm([[2830, 2350], [2300, 2420], [1780, 2320], [1300, 2560], [640, 2760], [-120, 2890], [-800, 3010], [-1450, 2700], [-2180, 2500], [-2950, 2420], [-3220, 1700], [-3130, 1080], [-3260, 420], [-3180, -300], [-3130, -900], [-3300, -1780]]);
const DONG: P[] = sm([[3214, 160], [3560, 210], [3900, 300], [4300, 330], [4800, 180], [5200, 330], [5700, 640], [6500, 900]]), DN: P[] = sm([[2790, 2900], [3240, 3060], [3800, 3260], [4400, 3700], [4900, 4250], [5400, 4700], [6400, 5200]]);
/** 街：靠湖的后街、东边的后街、几条横街 */ const HOU: P[] = sm([[3130, -1010], [3040, -690], [2900, -420], [2790, -130], [2800, 170], [2850, 420], [2830, 700], [2810, 980], [2900, 1240]], 40), DHOU: P[] = sm([[3660, -960], [3580, -620], [3540, -300], [3560, 210], [3600, 520], [3560, 860], [3440, 1130]], 40);
const HENG: P[][] = [[[3110, -960], [3290, -930], [3470, -960], [3660, -960]], [[3030, -660], [3250, -640], [3420, -650], [3580, -620]], [[2820, -260], [3000, -270], [3200, -270], [3380, -300], [3540, -300]], [[2620, 190], [2800, 170], [3000, 150], [3214, 160]], [[2850, 420], [3050, 450], [3262, 440], [3430, 480], [3600, 520]], [[2820, 800], [3030, 770], [3240, 790], [3400, 820], [3560, 860]], [[2900, 1240], [3120, 1260]], [[3130, 1240], [3290, 1190], [3440, 1130]]];
const dirt = (id: string, p: P[], hw: number, o: object = {}): Line => road(id, p, hw, D, { lamps: false, through: true, ...o });
export const LINES: Line[] = [
  road('da', DA, 4.6, S, { ruin: .2, lamps: false, through: true }), dirt('bei', BEI, 3.8), dirt('nan', NAN, 3.4), dirt('xi', XI, 3.4), dirt('xi2', XI2, 3.2), dirt('hu', HU, 2.6), dirt('dong', DONG, 3.2), dirt('dn', DN, 2.8), dirt('hou', HOU, 2.6), dirt('dhou', DHOU, 2.8), ...HENG.map((p, i) => dirt('h' + i, p, i === 3 ? 3.4 : 2.6)),
];
const ext = (p: P[], k = 40): P[] => { const f = (a: P, b: P): P => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * k, a[1] + (a[1] - b[1]) / l * k]; }; return [f(p[0], p[1]), ...p, f(p[p.length - 1], p[p.length - 2])]; }, cut = (id: string, pts: P[], hw: number): Line => ({ id, pts, hw, cls: D, raw: true });
/** 先用贯通全场的几条切，再切街 */
export const CUTS: Line[] = [
  cut('rail', [[-1900, -9400], ...RAIL, [-8600, -1960]], 9), cut('c0', [...[...BEI].reverse(), ...DA.slice(1), ...NAN.slice(1)], 3.8), cut('c1', [[1960, -2660], ...XI.slice(1), [-4470, -4170]], 3.2), cut('c2', [[-1860, -2300], ...XI2.slice(1)], 3), cut('c3', [[2872, 2350], ...HU.slice(1), [-3330, -1830]], 2.6), cut('c4', [[3172, 156], ...DONG.slice(1)], 3), cut('c5', [[2750, 2880], ...DN.slice(1)], 2.8),
  cut('c6', ext([[3300, -980], ...HOU, [3130, 1240]]), 2.6), cut('c7', ext([[3340, -1000], ...DHOU, [3170, 1130]]), 2.8), ...HENG.map((p, i) => cut('ch' + i, ext(p), 2.6)),
];
let net: Path | undefined, mainL: Path | undefined; export const roadD = (x: number, z: number): number => (net ??= new Path(LINES.map(l => l.pts as P[]), 120)).near(x, z)?.d ?? 1e4, daD = (x: number, z: number): number => (mainL ??= new Path([DA, HENG[3], HENG[4]], 160)).near(x, z)?.d ?? 1e4;

// ───────── 一块一块单独做的地方 ─────────
export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number; foot: number }
const L = (id: string, x: number, z: number, r: number, a: number, b: number, foot = 30): Lot => ({ id, x, z, r, a, b, foot });
/** 贴着路放的村子：路上最近的一点，side 是在路的哪一边 */ const by = (id: string, p: P[], x: number, z: number, side: number, a: number, b: number): Lot => { let k = 1, m = 1e9; for (let i = 1; i + 1 < p.length; i++) { const d = Math.hypot(p[i][0] - x, p[i][1] - z); if (d < m) { m = d; k = i; } } const r = Math.atan2(p[k + 1][1] - p[k - 1][1], p[k + 1][0] - p[k - 1][0]), o = side * (b + 9); return L(id, p[k][0] - Math.sin(r) * o, p[k][1] + Math.cos(r) * o, r, a, b); };
export const LOTS: Lot[] = [
  L('manor', 2900, -830, -1.2, 96, 78, 50), L('fair', 3120, 60, .04, 56, 44, 24), L('wharf', 2592, 214, 1.45, 74, 26, 120), L('mill', 3120, -2149, -.828, 40, 26, 14), L('barn', 3440, 330, .05, 60, 40, 24), L('shrine', 1640, -560, -1.35, 30, 24, 40),
  L('station', -4427, -4084, -.47, 200, 60, 30), L('train', -6230, -2880, -.31, 330, 74, 40),
  by('v1', XI, -1180, -2060, -1, 130, 78), by('v2', BEI, 800, -5560, 1, 130, 74), by('v3', NAN, 2920, 3830, -1, 130, 76), by('v4', HU, -3180, 850, 1, 104, 62), by('v5', XI2, -5860, -1370, 1, 120, 66), by('v6', DONG, 4560, 260, -1, 116, 66), by('v7', HU, -350, 2920, -1, 110, 60),
];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
export const lotPoly = (id: string, m = 0): P[] => { const q = lotOf(id), c = Math.cos(q.r), s = Math.sin(q.r), a = q.a + m, b = q.b + m; return ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [q.x + u * c - v * s, q.z + u * s + v * c]); };
const LC = LOTS.map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r) })), edge = (q: typeof LC[number], x: number, z: number): number => { const dx = x - q.x, dz = z - q.z; return Math.max(Math.abs(dx * q.c + dz * q.s) - q.a, Math.abs(dz * q.c - dx * q.s) - q.b); };
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (const q of LC) if (edge(q, x, z) < m) return q.id; return undefined; };
/** 离最近的村子多远 */ export const villD = (x: number, z: number): number => { let d = 1e9; for (const q of LC) if (q.id[0] === 'v') d = Math.min(d, edge(q, x, z)); return d; };

// ───────── 地面 ─────────
/** 不含水面以下的地面：真实地形，加上湖西的土丘和出口的低岗；场地整平；铁路挖填 */
const base = (x: number, z: number): number => { let h = dem(x, z) + .35 * wn(x, z, 170, 14) + .12 * wn(x, z, 46, 15); const q = RIDGE.near(x, z); if (q && q.d < 420) { const t = SILL + 1.5 * wn(x, z, 300, 16); h = Math.max(h, t - (t - h) * smooth(110, 420, q.d)); } return h + knoll(x, z); };
let flat: number[] | undefined; const FLAT = (): number[] => flat ??= LOTS.map(q => q.id === 'station' || q.id === 'train' ? (railAt(q.x, q.z)?.v ?? 0) - .5 : q.id === 'wharf' ? LV + 1.7 : base(q.x, q.z));
export function plain(x: number, z: number): number {
  let h = base(x, z); const F = FLAT(); for (let i = 0; i < LC.length; i++) { const q = LC[i], e = edge(q, x, z); if (e >= q.foot || q.id[0] === 'v' || q.id === 'train') continue; h = mix(h, F[i], smooth(q.foot, 0, e)); }
  if (x > 2960 && x < 3620 && z < -2020 && z > -3150) { const f = riverAt(x, z); if (f) { const e = Math.max(0, f.d); h = Math.min(h, f.lv + 1 + e * (.31 + .15 * wn(x, z, 90, 35) + .05 * wn(x, z, 26, 36)) + Math.max(0, e - 60) * .4); } }
  const r = railAt(x, z); if (r && r.d < 70) { const k = r.v - .55, c = Math.max(0, r.d - 8.5); h = Math.min(Math.max(h, k - c * .62), k + c * .72); }
  const l = lakeD(x, z); if (l < 100) h = l < 0 ? Math.min(h, LV - .06 + l * .11) : Math.min(Math.max(h, LV + .04 + Math.min(l, 40) * .06), LV + .06 + l * (.12 + .05 * wn(x, z, 120, 37)) + Math.max(0, l - 40) * .4); return h;
}

// ───────── 分区 ─────────
/** town 县城；edge 城边的零散房子；wood 林子；field 田；far 荒坡 */ export type Ward = 'town' | 'edge' | 'wood' | 'field' | 'far' | 'none';
/** 县城沿着路长：主街两边最宽，往码头、东边、南北路口各伸出去一截。[折线, 半宽] */
const ARMS: [P[], number][] = [[DA.filter(q => q[1] > -1010 && q[1] < 1060), 150], [HOU.filter(q => q[1] > -700 && q[1] < 900), 105], [DHOU.filter(q => q[1] > -520 && q[1] < 760), 105], [HENG[3], 130], [DONG.filter(q => q[0] < 3960), 78], [BEI.filter(q => q[1] > -1720 && q[1] < 0), 62], [NAN.filter(q => q[1] < 1760), 66]];
let arms: [Path, number][] | undefined; /** 县城的边：往外为正 */ export const outAt = (x: number, z: number): number => { let d = 1400; for (const [q, w] of arms ??= ARMS.map(([p, w]) => [new Path([p], 1500), w])) { const v = q.near(x, z); if (v) d = Math.min(d, v.d - w); } return d > 700 ? d : d + 62 * wn(x, z, 260, 17) + 34 * wn(x, z, 105, 18); };
/** 坡有多陡 */ export const slopeAt = (x: number, z: number): number => { const e = 30; return Math.hypot(plain(x + e, z) - plain(x - e, z), plain(x, z + e) - plain(x, z - e)) / (2 * e); };
/** 东南的林子：和田相接的那片缓坡（861） */ const WOODS: P[] = [[3300, 5200], [3520, 4560], [3900, 4180], [4180, 4260], [4300, 4620], [4720, 4900], [5000, 5300], [5200, 6400], [3200, 6400]];
export const woodAt = (x: number, z: number): number => { const n = 60 * wn(x, z, 210, 19) + 24 * wn(x, z, 70, 20), a = sdPoly(WOODS, x, z) + n, hill = x < -3900 && z > 900 ? 40 - (dem(x, z) - 662 - 60 * smooth(2500, 1100, z) - 40 * smooth(-4900, -4000, x)) * 7 + 2 * n : 1e3, k = knoll(x, z), top = k > 8 ? (24 - k) * 4 + n * 2.4 : 1e3; return Math.min(a, hill, top); };
export function ward(x: number, z: number): Ward {
  const w = Math.min(lakeD(x, z), riverD(x, z), creekD(x, z)); if (w < 8) return 'none'; const o = outAt(x, z), s = slopeAt(x, z); if (o < 0) return s < .16 ? 'town' : 'edge'; if (o < 80 && s < .13) return 'edge'; if (woodAt(x, z) < 0) return 'wood';
  return s < .062 + .02 * wn(x, z, 260, 21) && w > 26 && wn(x, z, 520, 22) < .62 && weightAt(x, z) > .5 ? 'field' : 'far';
}
export const denseAt = (x: number, z: number): number => { const o = outAt(x, z); return clamp(1 - smooth(-50, 80, o)) * (daD(x, z) < 80 ? 1 : .92); };
export const zoneAt = (x: number, z: number, p?: string): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'town' || w === 'edge' ? Z.OldRes : w === 'field' ? Z.Field : Z.Wild; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'town' || w === 'edge' ? area > 4e4 ? 2.2 : 1.5 : 1.6; };

// ───────── 打仗 ─────────
/** 湖西的三道战壕（面朝西）、东北的两道（面朝西南）。857 起挖，859 挖满 */
export const LINESW: P[][] = [[[-5980, -2100], [-5900, -1500], [-6080, -800], [-5900, -100], [-6040, 600], [-5820, 1250]], [[-4300, -2300], [-4330, -1600], [-4480, -900], [-4420, -200], [-4560, 500], [-4380, 1200], [-4480, 1900], [-4200, 2500]], [[-2250, -2700], [-2330, -1900], [-2180, -1250], [-2380, -500], [-2460, 200], [-2320, 1000], [-2480, 1700], [-2300, 2350]], [[-820, -2400], [-900, -1700]], [[-640, -160], [-560, 700], [-700, 1500], [-560, 2300]]];
export const LINESE: P[][] = [[[-300, -6500], [250, -5900], [1050, -5350], [1900, -5050], [2700, -4850], [3500, -4950], [4300, -4700]], [[500, -7050], [1150, -6500], [1900, -6050], [2800, -5950], [3700, -6050], [4600, -5900], [5400, -6000]]];
/** 挨过炮的地方：湖西的丘陵最重，东北防线次之，东南的坦克战场、车站各有一片。0 没挨过，1 翻了个遍 */
export const shelled = (x: number, z: number): number => { const n = .55 * wn(x, z, 420, 23) + .3 * wn(x, z, 130, 24), w = 1.05 * smooth(0, .7, hills(x, z)) * (x > 400 ? .6 : 1), e = 1 - Math.hypot((x - 2300) / 3000, (z + 5300) / 900), s = 1 - Math.hypot((x - 4500) / 1500, (z - 3900) / 1100), t = .95 - Math.hypot((x + 5600) / 1500, (z + 3300) / 800); return clamp(Math.max(w, e * .9, s * .8, t * .9) + n * .7); };
const wEdge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
export const weightAt = (x: number, z: number): number => { const e = wEdge(x, z); return smooth(6, 620, e + Math.min(70, Math.max(0, e) * .5) * wn(x, z, 430, 25)); };
export { clamp, dem, mix, smooth, wn, type P };
