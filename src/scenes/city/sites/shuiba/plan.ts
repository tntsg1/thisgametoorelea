// 水坝城：跃马行省最大的聚居地。坐标 ll:116.262,30.447，米，x 向东、z 向南。水库在西北的山里，坝堵在峡谷口上，河从坝脚出来，穿过老城和谷口的城墙，往东南流进平原。规划和分期。
// 写到的：跃马行省在河谷行省东边，城里几十万人（528），后来六七十万（950）；城主周长晓；嚼骨部落的残部在这一带游荡，城主不让掠夺者进城（528）；给联盟送礼（530），建交（659）；城里城外都有拾荒者；行省里有奴隶主的农庄，陆路上的生意后来转到了海上（918）；城主的儿子带着拾荒者推翻了城主，水坝城成了水坝联盟（950）。
// 推测：坝的样子和高矮、峡谷、街网、城墙、每样东西的位置；城主下台按 910 章算（917 章掠夺者已经逃到海涯行省）。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Course, levee, type Shore } from '../../course.ts';
import { Field, inside, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { RIVERS as RAW, dem } from './dem.ts';

export const SITE = 'll:116.262,30.447', BOX: [number, number, number, number] = [-3960, -4300, 5000, 5900];
/** 送礼、建交、城主下台、陆路生意转到海上、水坝联盟、后来翻新 */ export const T = { gift: 530, tie: 659, coup: 910, sea: 918, pact: 950, late: 1000 } as const;
const hyp = Math.hypot;

// ───────── 坝 ─────────
/** 水面、坝顶 */ export const LAKE = 96, CREST = 101.5;
/** 拱圈的圆心和半径，坝轴往上游拱。s 沿坝顶从南往北量，正中是 0；t 往下游为正 */ export const O: P = [-1295, -1720], R = 821, HALF = 430;
const UP: P = [-.682, -.731], AL: P = [.731, -.682];
export const damST = (x: number, z: number): P => { const a = x - O[0], b = z - O[1]; return [Math.atan2(a * AL[0] + b * AL[1], a * UP[0] + b * UP[1]) * R, R - hyp(a, b)]; };
export const damAt = (s: number, t: number): P => { const a = s / R, k = R - t; return [O[0] + (UP[0] * Math.cos(a) + AL[0] * Math.sin(a)) * k, O[1] + (UP[1] * Math.cos(a) + AL[1] * Math.sin(a)) * k]; };
/** 坝轴的方向角：沿 s 增加的方向 */ export const damDir = (s: number): number => { const a = s / R; return Math.atan2(AL[1] * Math.cos(a) - UP[1] * Math.sin(a), AL[0] * Math.cos(a) - UP[0] * Math.sin(a)); };

// ───────── 河 ─────────
const MAIN = RAW.find(r => r[2] > 90)!, TAIL = (() => { let i = 0; while (MAIN[i] < -1160 || MAIN[i + 2] > 45.5) i += 4; return MAIN.slice(i); })();
export const RIVER: number[] = [...damAt(0, 56), 46.2, 66, ...damAt(0, 170), 46, 54, ...damAt(-6, 330), 45.9, 47, -1482, -1890, 45.7, 44, -1310, -1752, 45.5, 43, ...TAIL];
const course = new Course([RIVER], 1100);
/** 坝脚的水潭和厂房的尾水：坝轴坐标 */ const POOL: P[] = [[-52, 52], [50, 52], [92, 59], [214, 59], [212, 82], [150, 116], [70, 190], [-40, 190], [-66, 110]];
export const riverAt = (x: number, z: number): Shore | undefined => { const r = course.at(x, z); if (r && hyp(x + 1780, z + 2240) < 520) { const [s, t] = damST(x, z), d = (t < 20 ? 60 : sdPoly(POOL, s, t)) + 420 * smooth(300, 520, hyp(x + 1780, z + 2240)); if (d < r.d) return { d, lv: r.lv, hw: r.hw }; } return r; }, riverD = (x: number, z: number): number => riverAt(x, z)?.d ?? 1e4;
/** 河的中心线 */ export const FLOW: P[] = course.lines[0];
const seg = (L: P[], x: number, z: number): [number, number] => { let d = 1e9, u = 0; for (let i = 0; i + 1 < L.length; i++) { const [a, b] = L[i], p = L[i + 1][0] - a, q = L[i + 1][1] - b, k = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)), e = hyp(x - a - p * k, z - b - q * k); if (e < d) { d = e; u = i + k; } } return [d, u]; };

// ───────── 城墙和城区 ─────────
/** 谷口的城墙：从西山修到东山，河从水门里过 */ export const WALL: P[] = [[-1350, -1010], [-1180, -850], [-940, -700], [-690, -590], [-420, -545], [-190, -560], [-20, -628], [170, -716], [330, -800], [470, -880]];
/** 墙里为负。只在谷口一带有意义 */ export const wallAt = (x: number, z: number): number => { const [d, u] = seg(WALL, x, z), i = Math.min(WALL.length - 2, Math.floor(u)), a = WALL[i], b = WALL[i + 1]; return ((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0]) < 0 ? 1 : -1) * d; };
export interface Gate { id: string; p: P; /** 门洞朝外的方向 */ g: number }
export const GATES: Gate[] = [{ id: 'west', p: [-420, -545], g: 1.62 }, { id: 'east', p: [170, -716], g: 1.13 }];
/** 城墙外面的新城，边是歪的 */
const TOWN: P[] = [[-1290, -900], [-1380, -480], [-1230, -60], [-1340, 420], [-1040, 800], [-980, 1330], [-560, 1740], [-420, 2300], [130, 2620], [470, 3180], [1160, 3420], [1720, 3640], [2160, 3180], [2790, 2860], [2640, 2230], [3060, 1640], [2600, 1090], [2790, 470], [2200, 90], [2050, -440], [1390, -640], [900, -590], [560, -860], [100, -760]];
let town: Field | undefined; const townD = (x: number, z: number): number => (town ??= new Field(-2400, -1700, 3900, 4600, 45, (a, b) => sdPoly(TOWN, a, b))).at(x, z);

// ───────── 街道 ─────────
/** 坝脚沿西岸出城，一直到南边的江港 */ export const XI: P[] = [[-1903, -2162], [-1846, -2010], [-1735, -1830], [-1560, -1700], [-1390, -1560], [-1180, -1440], [-950, -1290], [-740, -1070], [-560, -830], [-420, -545], [-330, -280], [-90, 60], [140, 420], [270, 800], [470, 1220], [700, 1640], [960, 2080], [1230, 2560], [1560, 3060], [2050, 3700], [2700, 4500], [3500, 5500], [4300, 7000]];
/** 坝脚沿东岸出城，往东去云间行省 */ export const DONG: P[] = [[-1606, -2392], [-1578, -2262], [-1530, -2160], [-1370, -2010], [-1150, -1890], [-900, -1720], [-640, -1570], [-420, -1330], [-230, -1070], [0, -880], [170, -716], [360, -440], [640, -160], [800, 180], [940, 520], [1120, 880], [1320, 1260], [1620, 1640], [1900, 2060], [2180, 2520], [2560, 3000], [3200, 3480], [4300, 4000], [6800, 4900]];
/** 三座桥：西头、东头 */ export const BRIDGES: { id: string; a: P; b: P }[] = [{ id: 'old', a: [92, -290], b: [244, -444] }, { id: 'mid', a: [612, 628], b: [788, 594] }, { id: 'low', a: [1272, 1822], b: [1444, 1698] }];
const [B1, B2, B3] = BRIDGES;
/** 往西去河谷行省 */ export const LU: P[] = [[-90, 60], [-480, 240], [-900, 470], [-1350, 860], [-2000, 1380], [-2900, 1880], [-4400, 2300]], /** 往东去云间行省 */ YUN: P[] = [[640, -160], [1100, -290], [1700, -90], [2300, 230], [3100, 400], [4300, 280], [6800, -200]];
/** 上坝顶的路：从西岸往上绕 */ const SHANG: P[] = [[-1390, -1560], [-1560, -1550], [-1720, -1640], [-1830, -1760], [-1920, -1860], [-1985, -1925], [-2060, -1945], [-2104, -1953], [-2152, -1963], [-2194, -1953], [-2232, -1920]];
const A = RoadCls.Art, S = RoadCls.St, D = RoadCls.Dirt;
export const LINES: Line[] = [
  road('xi', XI, 7, A, { ruin: .22 }), road('dong', DONG, 7, A, { ruin: .22 }), road('lu', LU, 6, A, { ruin: .3 }), road('yun', YUN, 6, A, { ruin: .3 }),
  road('q1w', [[-330, -280], [-120, -250], [40, -246], B1.a], 5, S, { ruin: .2 }), road('q1e', [B1.b, [360, -440]], 5, S, { ruin: .2 }), road('q2w', [[270, 800], [440, 700], B2.a], 5, S, { ruin: .2 }), road('q2e', [B2.b, [940, 520]], 5, S, { ruin: .2 }), road('q3w', [[700, 1640], [980, 1830], B3.a], 5, S, { ruin: .2 }), road('q3e', [B3.b, [1620, 1640]], 5, S, { ruin: .2 }),
  road('shang', SHANG, 4, S, { ruin: .15 }),
  road('w1', [[-420, -545], [-760, -470], [-1060, -330], [-1380, -260], [-1900, -120]], 4, D), road('w2', [[-1060, -330], [-890, 40], [-900, 470], [-820, 900], [-640, 1330], [-330, 1500]], 4, D), road('w3', [[-820, 900], [-430, 900], [-60, 880], [270, 800]], 4, D), road('w4', [[470, 1220], [100, 1340], [-330, 1500], [-1100, 1900], [-2100, 2300]], 4, D), road('w5', [[960, 2080], [560, 2170], [140, 2130], [-140, 1840], [-330, 1500]], 4, D), road('w6', [[1230, 2560], [820, 2720], [560, 2540], [560, 2170]], 3.6, D),
  road('w10', [[560, 1390], [760, 1404], [975, 1366]], 4, D), road('w11', [[-1100, 1900], [-1620, 2260], [-2070, 2600]], 3, D), road('w7', [[-330, -280], [-560, -60], [-480, 240]], 3.6, D), road('w8', [[-480, 240], [-300, 560], [-60, 880]], 3.6, D), road('w9', [[820, 2720], [540, 3400], [-300, 4000], [-1200, 4700], [-2200, 6200]], 3.6, D),
  road('e1', [[640, -160], [980, 60], [1400, 170], [1760, 420], [2300, 230]], 4, D), road('e2', [[940, 520], [1340, 560], [1760, 420]], 4, D), road('e3', [[1760, 420], [1900, 860], [2060, 1260], [2000, 1700], [1900, 2060]], 4, D), road('e4', [[1120, 880], [1520, 980], [1900, 860], [2400, 980], [3200, 1140], [5400, 1300]], 4, D), road('e5', [[1320, 1260], [1680, 1330], [2060, 1260]], 3.6, D), road('e6', [[2000, 1700], [2420, 1980], [2520, 2500], [2560, 3000]], 3.6, D), road('e7', [[1100, -290], [1180, -60], [980, 60]], 3.6, D),
  road('n1', [[-950, -1290], [-1120, -1120], [-1080, -900], [-820, -840], [-560, -830]], 3.4, D), road('n2', [[-900, -1720], [-820, -1880], [-560, -1760], [-420, -1330]], 3, D), road('n3', [[-230, -1070], [40, -1130], [170, -960], [0, -880]], 3, D),
];
const ln = (id: string): P[] => LINES.find(q => q.id === id)!.pts, raw = (id: string, pts: P[], hw = 3.8): Line => ({ id, pts, hw, cls: D, raw: true });
/** 两头各多伸 m 米，好跨过两边的街 */ const ex = (id: string, a = 34, b = 34): P[] => { const p = ln(id).slice(), e = (u: P, v: P, m: number): P => { const l = hyp(u[0] - v[0], u[1] - v[1]) || 1; return [u[0] + (u[0] - v[0]) / l * m, u[1] + (u[1] - v[1]) / l * m]; }, n = p.length; return [e(p[0], p[1], a), ...p.slice(1, -1), e(p[n - 1], p[n - 2], b)]; };
/** 先沿两条大街切到边，再切各条小街 */
export const CUTS: Line[] = [
  raw('k0', [[-2900, -9000], [-2300, -2700], ...ln('xi')], 7.5), raw('k1', [[-1900, -9000], [-1640, -2700], ...ln('dong')], 7.5), raw('river', [[-2300, -9000], ...FLOW.filter((_, i) => i % 2 === 0), [9000, 6100]], 4),
  raw('k2', ex('lu', 34, 4000), 6.5), raw('k3', ex('yun', 34, 4000), 6.5), raw('kw1', [...ex('w1', 30, 0), [-9000, 600]]), raw('kw2', ex('w2', 34, 60)), raw('kw4', [...ex('w4', 34, 0), [-9000, 3600]]), raw('kw3', ex('w3')), raw('kw5', ex('w5')), raw('kw9', [[850, 2700], ...ln('w9').slice(1), [-4000, 9000]]), raw('kw6', ex('w6')), raw('kw10', ex('w10', 34, 90)), raw('kw7', ex('w7')), raw('kw8', ex('w8')),
  raw('ke3', ex('e3', 60, 34)), raw('ke1', ex('e1')), raw('ke2', ex('e2')), raw('ke4', ex('e4', 34, 4000)), raw('ke5', ex('e5')), raw('ke6', ex('e6')), raw('ke7', ex('e7')), raw('kn1', ex('n1')), raw('kn2', ex('n2')), raw('kn3', ex('n3')),
  ...BRIDGES.flatMap((b, i) => [raw('b' + i + 'w', [ln(`q${i + 1}w`)[0], ...ln(`q${i + 1}w`).slice(1), [b.a[0] + (b.b[0] - b.a[0]) * .5, b.a[1] + (b.b[1] - b.a[1]) * .5]], 5), raw('b' + i + 'e', [[b.a[0] + (b.b[0] - b.a[0]) * .5, b.a[1] + (b.b[1] - b.a[1]) * .5], ...ln(`q${i + 1}e`)], 5)]),
];
const main: P[][] = [XI, DONG, LU, YUN]; export const mainD = (x: number, z: number): number => Math.min(...main.map(l => seg(l, x, z)[0])) - 6;
export const streetD = (x: number, z: number): number => { let d = 1e9; for (const l of LINES) d = Math.min(d, seg(l.pts, x, z)[0] - l.hw); return d; };

// ───────── 一块一块单独做的地方 ─────────
export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number; /** 整平到多高，不写就按中心的地面 */ y?: number; foot?: number }
export const LOTS: Lot[] = [
  { id: 'lord', x: -2190, z: -1872, r: -.72, a: 74, b: 52, y: 109, foot: 70 }, { id: 'yardN', x: -1452, z: -2262, r: -.62, a: 74, b: 34, y: 60, foot: 46 }, { id: 'council', x: -1010, z: -1080, r: .82, a: 40, b: 28, foot: 30 }, { id: 'envoy', x: -640, z: -720, r: .92, a: 24, b: 19, foot: 24 },
  { id: 'market', x: -585, z: -330, r: .06, a: 118, b: 62, foot: 40 }, { id: 'knoll', x: -1096, z: -40, r: .2, a: 58, b: 42, foot: 90 }, { id: 'yard', x: -1000, z: 720, r: .62, a: 104, b: 74, foot: 50 }, { id: 'forge', x: 1470, z: -120, r: .3, a: 128, b: 74, foot: 50 }, { id: 'quay', x: 1023, z: 1346, r: 1.2, a: 92, b: 20 },
  { id: 'scav', x: 960, z: 3060, r: -.5, a: 156, b: 112, foot: 60 }, { id: 'camp', x: -2180, z: 2720, r: .35, a: 150, b: 116, foot: 90 }, { id: 'farm1', x: 3560, z: 780, r: .1, a: 150, b: 104, foot: 60 }, { id: 'farm2', x: -900, z: 3420, r: -.42, a: 140, b: 96, foot: 60 },
  { id: 'postw', x: -1620, z: 1062, r: 2.49, a: 40, b: 26 }, { id: 'poste', x: 2820, z: 352, r: .22, a: 40, b: 26 }, { id: 'posts', x: 1890, z: 3490, r: .92, a: 40, b: 26 },
];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
export const lotPoly = (id: string, m = 0): P[] => { const q = lotOf(id), c = Math.cos(q.r), s = Math.sin(q.r), a = q.a + m, b = q.b + m; return ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [q.x + u * c - v * s, q.z + u * s + v * c]); };
const lotE = (q: Lot, x: number, z: number): number => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.r), s = Math.sin(q.r), u = Math.abs(dx * c + dz * s) - q.a, v = Math.abs(dz * c - dx * s) - q.b; return u > 0 && v > 0 ? hyp(u, v) : Math.max(u, v); };
export const inDam = (x: number, z: number, m = 0): boolean => { if (hyp(x + 1780, z + 2200) > 640) return false; const [s, t] = damST(x, z); return Math.abs(s) < HALF + 14 + m && t > -16 - m && t < (Math.abs(s) < 78 ? 118 : s > 84 && s < 238 ? 74 : Math.max(30, 62 - Math.max(0, Math.abs(s) - 220) * .2)) + m; };
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (const q of LOTS) if (lotE(q, x, z) < m) return q.id; return inDam(x, z, m) ? 'dam' : undefined; };

// ───────── 地面 ─────────
/** 峡谷的断面：离河心多远的地方最高只能多高 */ const cap = (e: number): number => e < 130 ? 50 + e * .012 : 51.6 + 50 * ((e - 130) / 270) ** 1.15 + Math.max(0, e - 400) * .5;
/** 库区和峡谷的分界：两头沿山脊走，中间是坝轴 */ const RIDGE: P[] = [[-7000, -1300], [-3300, -1900], [-2760, -2080], [-2560, -1880], [-2400, -1800], [-2310, -1900], [-2200, -1985], ...Array.from({ length: 23 }, (_, i): P => damAt(-HALF + i * HALF / 11, 0)), [-1390, -2570], [-1320, -2690], [-1200, -2920], [-900, -3400], [-500, -7000]];
let RP: P[] | undefined, side0: Field | undefined; const ridgeD = (x: number, z: number): number => (side0 ??= new Field(BOX[0] - 200, BOX[1] - 200, 700, -900, 30, (a, b) => sdPoly(RP ??= [...RIDGE, [-7000, -7000]], a, b))).at(x, z);
/** 水库的一侧：0 不在水库，1 在 */ export const lakeSide = (x: number, z: number): number => { if (x > -500 || z > -1300) return 0; const [s, t] = damST(x, z), a = Math.abs(s); if (a < 420 && t > -60 && t < 60) return smooth(4, -6, t); const d = ridgeD(x, z), w = 5 + 40 * smooth(420, 560, a); return smooth(w, -w, d); };
const smin = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function shaped(x: number, z: number): number {
  const v = dem(x, z), up = lakeSide(x, z); let hu = 0, hd = v;
  if (up > 0) { const [s, t] = damST(x, z), neck = mix(98, 106, smooth(900, 480, hyp(x + 2620, z + 2620))), far = v < neck ? Math.min(v, 96.4 - (neck - v) * .28) : v, near = smooth(-430, -80, t) * smooth(640, 500, Math.abs(s)); hu = mix(far, Math.min(far, cap(Math.abs(s) * (1 + .1 * wn(x, z, 130, 60))) - 6), near); if (up >= 1) return hu; }
  const r = riverAt(x, z); if (r) { const e = (r.d + r.hw) * (1 + .16 * wn(x, z, 170, 57) * smooth(150, 330, r.d)), gorge = smooth(-420, -1000, z) * smooth(240, -160, x), lo = r.lv + 4 + Math.min(5, Math.max(0, r.d) * .014); let h = v;
    if (gorge > 0) { h = mix(h, Math.max(smin(h, Math.max(cap(e), lo), 14), lo), gorge); if (z < -1500) { const [s, t] = damST(x, z), k = smooth(355, 432, Math.abs(s)) * smooth(130, 24, t) * smooth(-90, -50, t) * smooth(720, 560, Math.abs(s)); h = Math.max(h, mix(h, CREST + 4, k)); } }
    hd = levee(Math.max(h, mix(h, lo, smooth(760, 380, r.d))), r, 4.4, 260); }
  return up > 0 ? mix(hd, hu, up) : hd;
}
const LY = new Map<string, number>(); const lotY = (q: Lot): number => { let y = LY.get(q.id); if (y === undefined) LY.set(q.id, y = q.y ?? shaped(q.x, q.z)); return y; };
/** 不含河湖的地面：场地整平过，坡脚放开 */
export function plain(x: number, z: number): number { let h = shaped(x, z); for (const q of LOTS) { const f = q.foot; if (!f) continue; const e = lotE(q, x, z); if (e < f) h = mix(lotY(q), h, smooth(0, f, e)); } return h; }
export const slopeAt = (x: number, z: number): number => hyp(plain(x + 24, z) - plain(x - 24, z), plain(x, z + 24) - plain(x, z - 24)) / 48;

// ───────── 分区 ─────────
/** inner 峡谷里的老城；town 城墙外的街坊；scav 南头拾荒者住的一片；slum 城边的窝棚；field 田；far 山和荒地 */
export type Ward = 'inner' | 'town' | 'scav' | 'slum' | 'field' | 'far' | 'none';
/** 城缘往外为正。大路两边的房子伸得远一些 */ export const outAt = (x: number, z: number): number => { if (inGorge(x, z)) return Math.max(-260, (slopeAt(x, z) - .30) * 900, riverD(x, z) - 520); const k = 1 - smooth(20, 120, mainD(x, z)); return townD(x, z) - 190 * k + 90 * wn(x, z, 330, 51) + 34 * wn(x, z, 96, 52); };
export const inGorge = (x: number, z: number): boolean => z < -520 && x < 520 && wallAt(x, z) < 0 && z > -2600 && lakeSide(x, z) < .5;
export function ward(x: number, z: number): Ward {
  if (lakeSide(x, z) > .4 || riverD(x, z) < 10) return 'none'; if (inGorge(x, z)) return outAt(x, z) < 0 ? 'inner' : 'far'; const o = outAt(x, z); if (o < 0) return slopeAt(x, z) > .3 ? 'far' : hyp(x - 1080, z - 2980) < 640 + 90 * wn(x, z, 260, 53) ? 'scav' : o > -190 - 120 * wn(x, z, 420, 54) && mainD(x, z) > 60 ? 'slum' : 'town';
  if (slopeAt(x, z) > .085 || z < -500 && x < 900) return 'far'; return hyp(x - 900, z - 1300) > 3300 + 500 * wn(x, z, 900, 55) || wn(x, z, 700, 56) > .62 ? 'far' : 'field';
}
export const denseAt = (x: number, z: number): number => clamp(1 - smooth(-20, 120, outAt(x, z))) * (1 - smooth(.28, .42, slopeAt(x, z))) /* 陡坡上不修巷子 */;
export const zoneAt = (x: number, z: number, p?: string): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'field' ? Z.Field : w === 'far' || w === 'none' ? Z.Wild : Z.OldRes; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'slum' || w === 'scav' ? area > 7e4 ? 1.9 : 1.2 : w === 'inner' ? area > 7e4 ? 2.2 : 1.5 : w === 'town' ? area > 7e4 ? 2.6 : 1.7 : undefined; };

// ───────── 范围 ─────────
const LAND: P[] = [[-3400, -3500], [-2500, -3750], [-1300, -3300], [-400, -2700], [400, -2000], [1100, -1450], [2100, -1250], [3200, -1000], [4200, -300], [4500, 900], [4400, 2300], [4000, 3600], [3300, 4700], [2200, 5250], [700, 5000], [-700, 4700], [-1900, 4200], [-2900, 3500], [-3200, 2400], [-2700, 1300], [-2150, 200], [-1950, -700], [-2600, -1400], [-3200, -2300]];
let land: Field | undefined;
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); if (e <= 6) return 0; const d = (land ??= new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 80, (a, b) => sdPoly(LAND, a, b))).at(x, z) + 70 * wn(x, z, 480, 58) * smooth(0, 300, e); return (1 - smooth(-20, 380, d)) * smooth(6, 90, e); };
export const REGION: P[] = [[BOX[0] + 50, BOX[1] + 50], [BOX[2] - 50, BOX[1] + 50], [BOX[2] - 50, BOX[3] - 50], [BOX[0] + 50, BOX[3] - 50]];
export { clamp, dem, mix, smooth, wn }; void inside;
