// 烈马城：马州的城，大河和一条支流汇合的地方，骡马集散地。坐标 ll:86.3,22.6，米，x 向东、z 向南，大河从北边下来，在城下拐向东南。规划和分期。
// 写到的：城里的居民商量要不要坐船去天都赶考；马州有几个十万到百万人的聚居地，附近城里有民兵防着灰狼军的残部；年轻人不是进城打工就是投了附近的军阀，贵族也逃荒去了（870）。
//   灰狼军到猛犸州剿匪，补给由马州、鸟州的贵族负责（780）；猛犸州西南边上的人被赶过州界，往南逃难（783）；补给线不断被游击队打（785）；灰狼军在两州边界上打没了（848）；马州归了婆罗国，但当局管不大到（870）。
// 推测：放在汇流口、骡马生意、赛马场、烈马像、街网、每样东西的位置和样子、哪一年盖的。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Course } from '../../course.ts';
import { type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { RIVERS, dem } from './dem.ts';

export const SITE = 'll:86.3,22.6', BOX: [number, number, number, number] = [5000, -8600, 12400, -1600];
/** 灰狼军的补给站、逃难的人、补给队挨打、灰狼军没了归婆罗国、民兵、赶考、缓过来、后来 */
export const T = { supply: 780, flee: 783, raid: 785, settle: 802, fall: 848, militia: 858, exam: 868, after: 874, calm: 890, late: 950 } as const;

// ───────── 河 ─────────
const course = new Course(RIVERS, 900); export const riverAt = (x: number, z: number): ReturnType<Course['at']> => course.at(x, z), riverD = (x: number, z: number): number => course.d(x, z);
const seg = (L: P[], x: number, z: number): number => { let d = 1e9; for (let i = 0; i + 1 < L.length; i++) { const [a, b] = L[i], p = L[i + 1][0] - a, q = L[i + 1][1] - b, k = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)); d = Math.min(d, Math.hypot(x - a - p * k, z - b - q * k)); } return d; };

// ───────── 街道 ─────────
/** 大街和码头路口 */ export const HUB: P = [8830, -4770];
/** 支流上的木桥，两头的位置 */ export const BR: [P, P] = [[7728, -5218], [7712, -5361]];
/** 渡口：南岸、北岸 */ export const FERRY: [P, P] = [[8786, -5094], [8968, -5274]];
const DA: P[] = [[7700, -4760], [8050, -4790], [8420, -4850], HUB, [9240, -4590], [9600, -4440], [9960, -4290]], DONG: P[] = [[9960, -4290], [10130, -4110], [10290, -3860], [10400, -3690], [10600, -3490], [10880, -3240], [11400, -2950], [11800, -2560], [12100, -2100], [12560, -1500]];
const JIANG: P[] = [[7728, -5222], [7980, -5225], [8250, -5265], [8440, -5255], [8628, -5172], [8800, -5012], [8950, -4912], [9200, -4766], [9486, -4620], [9858, -4460], [10060, -4300], [10130, -4110]], SHAN: P[] = [[8420, -4850], [8270, -4560], [8080, -4250], [8010, -3900], [7830, -3640], [7560, -3400], [7180, -3130], [6990, -2760], [7010, -2300], [6960, -1400]];
const TAI: P[] = [[9240, -4590], [9320, -4300], [9430, -4040], [9440, -3760], [9620, -3500], [9900, -3200], [10100, -2700], [10300, -1400]], XI: P[] = [[7700, -4760], [7570, -4980], [7690, -5190], BR[0]], XI1: P[] = [BR[1], [7700, -5480], [7840, -5700], [7930, -5960], [7900, -6300], [7760, -6800], [7690, -7300], [7680, -7800], [7550, -8300], [7380, -8800]];
const XI2: P[] = [[7700, -4760], [7300, -4690], [6980, -4900], [6740, -5140], [6580, -5480], [6300, -5820], [6130, -6250], [5960, -6700], [5640, -7440], [4880, -7820]], BEI: P[] = [[8975, -5300], [9010, -5560], [9060, -5900], [9130, -6300], [9260, -6700], [9330, -7100], [9600, -7700], [9760, -8800]], BEI2: P[] = [[9010, -5560], [9500, -5320], [9900, -4990], [10300, -4740], [10780, -4660], [10960, -5000], [11000, -5500], [10960, -6200], [10960, -7200], [10900, -8800]];
const D = RoadCls.Dirt, S = RoadCls.St;
export const LINES: Line[] = [
  road('da', DA, 6.5, S, { ruin: .22 }), road('dong', DONG, 4.5, D), road('jiang', JIANG, 4.6, D), road('shan', SHAN, 4.6, D), road('tai', TAI, 4, D), road('xi', XI, 4.2, D), road('xi1', XI1, 3.4, D), road('xi2', XI2, 3.4, D), road('bei', BEI, 4, D), road('bei2', BEI2, 3, D),
  road('ma', [HUB, [8890, -4840], [8950, -4912]], 6.5, S, { ruin: .2 }), road('h1', [HUB, [8700, -4570], [8590, -4440], [8420, -4420], [8270, -4560]], 3, D), road('h2', [[9240, -4590], [8990, -4500], [8700, -4570]], 2.8, D), road('h3', [[8080, -4250], [7820, -4420], [7700, -4760]], 2.8, D), road('h4', [[9430, -4040], [9720, -4090], [9960, -4290]], 3, D), road('h5', [[8010, -3900], [8330, -4060], [8590, -4180], [8590, -4440]], 2.8, D), road('h6', [[8050, -4790], [8030, -4950], [7980, -5225]], 4, D), road('h7', [[8420, -4850], [8520, -5010], [8628, -5172]], 4, D), road('h8', [[8590, -4180], [8860, -4240], [8990, -4500]], 2.6, D), road('h9', [[9700, -4398], [9656, -4555]], 4, D),
];
const ln = (id: string): P[] => LINES.find(q => q.id === id)!.pts, raw = (id: string, pts: P[], hw = 3.6): Line => ({ id, pts, hw, cls: D, raw: true });
/** 两头各伸出去一截，切过旁边那条街 */ const ext = (p: P[], k = 42): P[] => { const f = (a: P, b: P): P => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]); return [a[0] + (a[0] - b[0]) / l * k, a[1] + (a[1] - b[1]) / l * k]; }; return [f(p[0], p[1]), ...p, f(p[p.length - 1], p[p.length - 2])]; };
export const CUTS: Line[] = [
  raw('k4', [[8300, -12500], [8015, -10983], [7883, -10369], [7535, -9050], [7791, -8475], [7881, -7720], [8010, -6902], [8449, -6119], [8658, -5430], [8877, -5183], [9222, -4978], [9948, -4622], [10532, -4258], [10931, -3897], [11246, -3582], [11680, -3420], [12100, -2950], [12500, -2500], [14500, -1500]], 3),
  raw('k0', [[2000, -9000], ...ln('xi2').slice().reverse(), ...ln('da').slice(1), ...ln('dong').slice(1), [12800, 1500]], 5), raw('k1', [[8440, -4892], ...ln('shan').slice(1), [6900, 1500]], 4), raw('k2', [[9226, -4634], ...ln('tai').slice(1), [10400, 1500]], 4), raw('k3', [[7718, -4716], ...ln('xi'), ...ln('xi1'), [7100, -12500]], 4),
  raw('k5', [[8880, -5150], ...ln('bei'), [9900, -12500]], 4), raw('k6', [[8970, -5580], ...ln('bei2').slice(1), [10900, -12500]]), raw('k7', [[7684, -5222], ...ln('jiang').slice(1), [10156, -4060]], 4),
  ...['ma', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h9'].map(id => raw(id, ext(ln(id)))),
];
const main: P[][] = [DA, SHAN.slice(0, 5), JIANG, BEI.slice(0, 4)]; export const mainD = (x: number, z: number): number => Math.min(...main.map(l => seg(l, x, z))) - 5; export const daD = (x: number, z: number): number => seg(DA, x, z);

// ───────── 一块一块单独做的地方 ─────────
export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number; /** 坡脚多宽 */ foot?: number }
export const LOTS: Lot[] = [
  { id: 'wharf', x: 8968, z: -4953, r: .535, a: 100, b: 27 }, { id: 'fair', x: 8232, z: -5048, r: .04, a: 178, b: 108, foot: 40 }, { id: 'horse', x: 7990, z: -5640, r: -.62, a: 58, b: 44, foot: 34 }, { id: 'inn', x: 8706, z: -4916, r: .3, a: 60, b: 44, foot: 30 }, { id: 'gov', x: 8500, z: -4310, r: .05, a: 66, b: 60, foot: 56 },
  { id: 'fort', x: 9610, z: -3850, r: .06, a: 130, b: 92, foot: 80 }, { id: 'depot', x: 9560, z: -4524, r: .47, a: 62, b: 40, foot: 24 }, { id: 'race', x: 10556, z: -3834, r: .735, a: 345, b: 126, foot: 30 }, { id: 'stud', x: 8850, z: -6270, r: .14, a: 140, b: 130, foot: 60 }, { id: 'camp', x: 7380, z: -4530, r: -.12, a: 130, b: 74, foot: 40 },
  { id: 'v1', x: 11200, z: -5560, r: .2, a: 120, b: 80 }, { id: 'v2', x: 9620, z: -7040, r: .2, a: 120, b: 80 }, { id: 'v3', x: 6480, z: -5130, r: -.7, a: 110, b: 80 }, { id: 'v4', x: 11560, z: -3040, r: .7, a: 110, b: 74 },
];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
export const lotPoly = (id: string, m = 0): P[] => { const q = lotOf(id), c = Math.cos(q.r), s = Math.sin(q.r), a = q.a + m, b = q.b + m; return ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [q.x + u * c - v * s, q.z + u * s + v * c]); };
const lotE = (q: Lot, x: number, z: number): number => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.r), s = Math.sin(q.r); return Math.max(Math.abs(dx * c + dz * s) - q.a, Math.abs(dz * c - dx * s) - q.b); };
/** 离最近一块场地的边有多远，里面为负 */ export const lotNear = (x: number, z: number): { id: string; e: number } => { let id = '', e = 1e9; for (const q of LOTS) { const d = lotE(q, x, z); if (d < e) { e = d; id = q.id; } } return { id, e }; };
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (const q of LOTS) if (lotE(q, x, z) < m) return q.id; return undefined; };

// ───────── 分区 ─────────
type Arm = [number, number, number, number, number, number];
/** 房子沿着河岸排开，再顺着两条山谷和山坡往上长 */
const ARMS: Arm[] = [[7760, -4800, 8500, -4860, 170, 250], [8500, -4860, 9240, -4640, 260, 200], [9240, -4640, 9980, -4270, 190, 110], [8420, -4760, 8060, -4060, 250, 130], [8060, -4060, 7780, -3600, 130, 70], [9270, -4500, 9430, -3980, 190, 120], [8700, -4600, 8600, -4200, 200, 130], [8990, -5440, 9100, -6040, 130, 80], [7750, -5470, 7830, -5700, 80, 60]];
const arm = (x: number, z: number, [a, b, c, q, r0, r1]: Arm, e: number, f: number): number => { const u = c - a, v = q - b, k = clamp(((x + e - a) * u + (z + f - b) * v) / (u * u + v * v)); return Math.hypot(x + e - a - u * k, z + f - b - v * k) - mix(r0, r1, k); };
/** 城的范围：往外为正（米） */
export const outAt = (x: number, z: number): number => { const e = 70 * wn(x, z, 420, 23), f = 70 * wn(z, x, 420, 25); let d = 1e9; for (const q of ARMS) d = Math.min(d, arm(x, z, q, e, f)); return d + 90 * wn(x, z, 360, 26) + 40 * wn(x, z, 150, 24); };
const SLUM: [number, number, number][] = [[7420, -4760, 130], [10060, -4420, 90], [7820, -3440, 120], [8960, -4060, 120], [9180, -5640, 90]];
export const slumAt = (x: number, z: number): number => { let d = 1e9; for (const [a, b, r] of SLUM) d = Math.min(d, Math.hypot(x - a, z - b) - r); return d + 110 * wn(x, z, 330, 38) + 50 * wn(x, z, 140, 39); };
/** 坡有多陡 */ export const slopeAt = (x: number, z: number): number => Math.hypot(dem(x + 80, z) - dem(x - 80, z), dem(x, z + 80) - dem(x, z - 80)) / 160;
export type Ward = 'old' | 'slum' | 'edge' | 'field' | 'far' | 'none';
export function ward(x: number, z: number): Ward {
  const d = riverD(x, z); if (d < 14) return 'none'; const o = outAt(x, z), k = slopeAt(x, z), n = wn(x, z, 500, 31); if (o < 0 && k < .27) return 'old'; const s = slumAt(x, z); if (s < 0 && k < .24) return 'slum'; if (Math.min(o, s) < 90 + 60 * n && k < .16) return 'edge';
  return k < .075 && dem(x, z) < 100 && Math.min(o, d) < 1100 + 600 * n || k < .045 && x > 9000 && z < -5000 && n > -.1 ? 'field' : 'far';
}
export const denseAt = (x: number, z: number): number => { const w = ward(x, z); return w === 'field' || w === 'far' ? .2 : w === 'edge' ? .5 : 1; };
export const zoneAt = (x: number, z: number, p: string | undefined): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'none' || w === 'far' ? Z.Wild : w === 'field' ? Z.Field : Z.OldRes; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'old' || w === 'slum' || w === 'edge' ? area > 4e4 ? 2.8 : 2 : undefined; };

// ───────── 地面 ─────────
const FLATS = LOTS.filter(q => q.foot).map(q => ({ q, y: Math.max(59.4, dem(q.x, q.z)) }));
/** 河边的滩地至少比水面高两米半，山脚的几个假洼地填平 */
export const plain = (x: number, z: number): number => { let h = dem(x, z) + .45 * wn(x, z, 260, 35) + .2 * wn(x, z, 90, 36); const r = riverAt(x, z); h = Math.max(h, 58.9 + .3 * wn(x, z, 200, 37) - .0011 * Math.max(0, x - 9000)); if (r && r.d < 160) h = Math.max(h, mix(r.lv + 2.5, h, smooth(20, 160, r.d))); for (const { q, y } of FLATS) { const e = lotE(q, x, z); if (e < q.foot!) h = mix(h, q.id === 'race' ? y - 1.4 : y, smooth(q.foot!, 0, e)); } return h; };
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 560, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 41)); };
export { clamp, dem, mix, smooth, wn, type P };
