// 岩山市遗址的规划数据。坐标 ll:112.2,22.45，米，x 向东、z 向南，原点是盆地中间。只放数据和几何，不画东西。
// 依据（资料-海涯行省.md，917–921）：群山里的度假城，和西洲市差不多大，高楼少；没有能开上去的公路，车只能停在半路，剩下的路步行。城里有掠夺者，一栋废楼里有南方军团的情报据点（东 0.3、北 0.4 公里，919–921）。921 章核弹在城市上空爆炸，冲击波压垮半塌的楼。
// 推测的：片区怎么分、街怎么走、湖和酒店在哪儿、有几栋高楼、索道和温泉、爆心的确切位置（取城中偏南一点的上空）。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:112.2,22.45', BOX: [number, number, number, number] = [-4300, -4300, 4700, 4300];
/** 掠夺者占着、军团设据点、核爆、火灭 */
export const T = { gang: 917, base: 919, blast: 921, ash: 923 } as const;
/** 爆心投影点。冲击波从这里往外推 */
export const HC: P = [240, -260];

// ───────── 水 ─────────
/** 人工湖：盆地最低的一片洼地，西头一道土坝。水位 300.4 米 */
export const LAKE_LV = 300.4, LAKE: P[] = curve([[-860, 830], [-610, 590], [-250, 660], [40, 500], [420, 560], [700, 820], [610, 1090], [720, 1370], [380, 1500], [60, 1340], [-260, 1470], [-600, 1350], [-820, 1090]], 60, true), ISLE = { x: 190, z: 990, r: 52 } as const;
const lakeF = new Field(-1700, -300, 1500, 2300, 26, (x, z) => sdPoly(LAKE, x, z));
export const lakeD = (x: number, z: number): number => { if (x < -1650 || x > 1450 || z < -250 || z > 2250) return 1e3; const i = ISLE.r + 9 * wn(x, z, 40, 411) - Math.hypot(x - ISLE.x, z - ISLE.z); return Math.max(lakeF.at(x, z) + 11 * wn(x, z, 90, 410), i); };
/** 溢洪道往西下到真实的小溪，再从北口流走。[x, z, 水位, 半宽] */
const CK = [-850, 860, 300, 4, -1080, 760, 293, 3.4, -1330, 640, 288, 3, -1660, 330, 279, 2.8, -1960, -60, 269, 2.6, -2160, -380, 262, 2.6, -2276, -630, 257.3, 2.6, -2236, -1022, 248.6, 3, -2135, -1610, 239.9, 3.4, -2055, -2133, 229.4, 4, -1874, -2665, 219, 5, -1452, -3178, 209, 6, -1252, -3542, 198.9, 7, -1151, -4018, 188.9, 8, -911, -4456, 178.8, 9];
const cp: P[] = [], cl: number[] = [], cw: number[] = []; for (let i = 0; i < CK.length; i += 4) { cp.push([CK[i], CK[i + 1]]); cl.push(CK[i + 2]); cw.push(CK[i + 3]); }
const ck = new Path([cp], 420, cl), ckw = new Path([cp], 420, cw);
export function creekAt(x: number, z: number): { d: number; lv: number } | undefined { const a = ck.near(x, z); if (!a) return; return { d: a.d - ckw.near(x, z)!.v - (a.d < 60 ? .8 * wn(x, z, 24, 412) : 0), lv: a.v }; }

// ───────── 分区 ─────────
/** 建成区的边。西边到小溪为止，东边顶到山脚 */
export const OUT: P[] = curve([[-1640, -2150], [-900, -2620], [300, -2720], [1400, -2480], [2300, -2050], [2880, -1400], [3120, -700], [3130, 100], [2950, 900], [2560, 1700], [1800, 2380], [700, 2700], [-500, 2650], [-1500, 2350], [-2250, 1700], [-2620, 1000], [-2300, 500], [-1880, 150], [-1960, -500], [-1880, -1300]], 140, true);
const outer = new Field(BOX[0], BOX[1], BOX[2], BOX[3], 70, (x, z) => sdPoly(OUT, x, z)); export const outAt = (x: number, z: number): number => outer.at(x, z) + 130 * wn(x, z, 800, 413) + 45 * wn(x, z, 260, 414);
export type Ward = 'core' | 'shore' | 'old' | 'town' | 'villa' | 'none';
export function ward(x: number, z: number): Ward { if (outAt(x, z) > 0) return 'none'; const u = x + 90 * wn(x, z, 600, 415), v = z + 90 * wn(x, z, 600, 416), l = lakeD(u, v); if (l < 250) return 'shore'; if (u > 1950 || v > 1780 || u < -1450 || v > 1200 && Math.abs(u) > 1250) return 'villa'; if (Math.hypot(u - 260, (v + 760) * 1.1) < 820) return 'core'; return v < -1500 ? 'old' : 'town'; }

// ───────── 索道 ─────────
/** 从东边山脚上到山顶观景台：下站、七座塔、上站 */
export const ROPE = { a: [3010, -760] as P, b: [4260, -930] as P, n: 7 } as const; export const ropeAt = (k: number): P => [mix(ROPE.a[0], ROPE.b[0], k), mix(ROPE.a[1], ROPE.b[1], k)];
const ropeD = (x: number, z: number): number => { const [a, b] = [ROPE.a, ROPE.b], ux = b[0] - a[0], uz = b[1] - a[1], k = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)); return Math.hypot(x - a[0] - ux * k, z - a[1] - uz * k); };

// ───────── 道路 ─────────
const A = RoadCls.Art, S = RoadCls.St, o = { ruin: .7 };
/** 进城的路从北边山口过来，被滑坡埋断在 z ≈ −3560 */
export const SLIDE: P = [414, -3560];
/** 路网绕着湖一圈一圈往外，街顺着坡斜斜地放射出去：离湖心多远按建成区的边缘取比例 k，方向 w 是角度（−90 朝北） */
const CEN: P = [-50, 900], reach = (w: number): number => { let r = 900; while (r < 4200 && sdPoly(OUT, CEN[0] + Math.cos(w) * r, CEN[1] + Math.sin(w) * r) < 0) r += 25; return r; }, RAD = Float32Array.from({ length: 73 }, (_, i) => { let q = 0; for (let j = -3; j <= 3; j++) q += reach((i + j) / 72 * 6.28318); return q / 7; });
export const pos = (deg: number, k: number): P => { const u = ((deg / 5) % 72 + 72) % 72, i = Math.floor(u), R = mix(RAD[i], RAD[i + 1], u - i), w = deg / 57.29578, v = k * (1 + .035 * Math.sin(w * 3 + k * 9) + .02 * Math.sin(w * 7 + k * 17)); return [CEN[0] + Math.cos(w) * R * v, CEN[1] + Math.sin(w) * R * v]; };
const arc = (a: number, b: number, k: number, k1 = k): P[] => { const n = Math.max(3, Math.round(Math.abs(b - a) / 11)); return Array.from({ length: n + 1 }, (_, i) => pos(mix(a, b, i / n), mix(k, k1, i / n))); }, ray = (d0: number, twist: number, k0: number, k1: number): P[] => Array.from({ length: 7 }, (_, i) => { const k = mix(k0, k1, i / 6); return pos(d0 + twist * (k - k0) + 2.2 * Math.sin(k * 11 + d0), k); });
export const LINES: Line[] = [
  road('jin', [[430, -3800], [400, -3400], [330, -2900], [330, -2350], [250, -1600], [196, -900], [190, -400], [200, -40], [215, 330]], 8.5, A, { ...o, through: true }),
  road('hu', curve([[-1020, 860], [-740, 440], [-300, 490], [60, 340], [500, 385], [880, 780], [850, 1090], [900, 1440], [440, 1560], [40, 1500], [-280, 1590], [-720, 1500], [-990, 1140]], 90, true), 6.5, S, { ...o, closed: true }),
  road('huan2', arc(0, 354, .53), 8, A, { ...o, closed: true }), road('huan3', arc(0, 354, .78), 7, S, { ...o, closed: true }),
  road('n1', arc(-158, -16, .33, .36), 6.5, S, o), road('n2', arc(-140, -34, .43, .44), 6, S, o), road('n3', arc(-158, -14, .64, .65), 6.5, S, o), road('n4', arc(-135, -42, .9, .88), 6, S, o),
  road('r1', ray(-46, 22, .2, .93), 7, S, o), road('r2', ray(-66, 14, .2, .93), 6.5, S, o), road('r3', ray(-112, -14, .2, .94), 6.5, S, o), road('r4', ray(-134, -20, .2, .93), 7, S, o), road('r5', ray(-22, 16, .32, .95), 7.5, A, o), road('r6', ray(4, 18, .34, .93), 6, S, o), road('r7', ray(33, 16, .4, .92), 6, S, o), road('r8', ray(56, 10, .42, .92), 6, S, o), road('r9', ray(101, 16, .42, .92), 6, S, o), road('r10', ray(137, -16, .4, .92), 6, S, o), road('r11', ray(170, 14, .42, .9), 6, S, o), road('r12', ray(-162, 16, .42, .9), 6, S, o),
  road('suo', [pos(-16, .9), [2760, -640], [2935, -745]], 6.5, S, o),
];
const pr = new Path([LINES[0].pts], 200); export const roadD = (x: number, z: number): number => pr.near(x, z)?.d ?? 1e4;
/** 切街坊用的走线：先切环路，再把放射街两头接长去切 */
export const slices = (): Line[] => { const out = (a: P, b: P, d: number): P => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * d, a[1] + (a[1] - b[1]) / l * d]; }, one = (l: Line, a: number, b: number): Line => ({ ...l, raw: true, pts: [out(l.pts[0], l.pts[1], a), ...l.pts, out(l.pts[l.pts.length - 1], l.pts[l.pts.length - 2], b)] }); const get = (id: string) => LINES.find(l => l.id === id)!, tail = (l: Line, d: number): P[] => [...l.pts, out(l.pts[l.pts.length - 1], l.pts[l.pts.length - 2], d)]; /* 每一刀都要从边切到边：先拿两条穿过湖心的线把整片剖成四块，环路才切得进去 */ const jin = get('jin'), r6 = get('r6'), r9 = get('r9'), r11 = get('r11'); const ns: Line = { ...jin, raw: true, pts: [out(jin.pts[0], jin.pts[1], 900), ...jin.pts, [120, 900], ...tail(r9, 2600)] }, we: Line = { ...r6, raw: true, pts: [...tail(r11, 2600).reverse(), CEN, ...tail(r6, 2600)] }; return [ns, we, ...LINES.filter(l => l.closed).map(l => ({ ...l, raw: true })), ...LINES.filter(l => /^r\d/.test(l.id) && l !== r6 && l !== r9 && l !== r11).map(l => ({ ...l, raw: true, pts: [CEN, ...tail(l, 2600)] })), ...LINES.filter(l => /^n\d/.test(l.id)).map(l => one(l, 130, 130))]; };

// ───────── 手工场地 ─────────
export interface Lot { id: string; name: string; x: number; z: number; a: number; b: number; r: number; p: P[]; kind: 'inn' | 'high' | 'spa' | 'wheel' | 'rope' | 'base' | 'square' | 'dam' | 'slide' }
const lot = (kind: Lot['kind'], id: string, name: string, x: number, z: number, a: number, b: number, r = 0): Lot => { const c = Math.cos(r), s = Math.sin(r); return { id, name, x, z, a, b, r, kind, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]) }; };
export const LOTS: Lot[] = [
  lot('inn', 'inn1', '湖畔酒店', -500, 350, 105, 62, .06), lot('inn', 'inn2', '湖畔酒店', 415, 268, 98, 58, .12), lot('inn', 'inn3', '湖畔酒店', 1040, 880, 100, 64, 1.62), lot('inn', 'inn4', '湖畔酒店', 1060, 1300, 88, 60, 1.45), lot('inn', 'inn5', '湖畔酒店', 230, 1700, 104, 60, 3.3), lot('inn', 'inn6', '湖畔酒店', -400, 1672, 92, 56, 3.0), lot('inn', 'inn7', '湖畔酒店', -1130, 1000, 90, 62, 4.6),
  lot('high', 'high1', '高层酒店', 90, -880, 52, 44, .04), lot('high', 'high2', '高层酒店', 592, -700, 50, 46, .04), lot('high', 'high3', '高层酒店', -90, -520, 48, 42, -.05), lot('high', 'high4', '高层酒店', 985, -930, 46, 42, .06),
  lot('spa', 'spa', '温泉', -1545, 1530, 165, 125, -.2), lot('wheel', 'wheel', '湖边游乐园', 672, 1700, 105, 78, .25), lot('rope', 'rope', '索道下站', 3010, -760, 62, 46, -.135), lot('base', 'base', '南方军团据点', 300, -400, 46, 38, .1), lot('square', 'square', '中心广场', 60, 60, 92, 74, .02), lot('slide', 'slide', '滑坡埋断的公路', SLIDE[0], SLIDE[1] - 20, 120, 170, 0),
];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
export const lotAt = (x: number, z: number, m: number): string | undefined => { for (const q of LOTS) { const c = Math.cos(q.r), s = Math.sin(q.r), dx = x - q.x, dz = z - q.z; if (Math.abs(dx * c + dz * s) < q.a + m && Math.abs(dz * c - dx * s) < q.b + m) return q.id; } };

// ───────── 引擎要的几张图 ─────────
export const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
/** 建成区、进城的路、索道归规划管，别处照海涯的精细地形 */
export function weightAt(x: number, z: number): number { const n = 60 * wn(x, z, 330, 417), town = 1 - smooth(120, 430, outer.at(x, z) + n), way = 1 - smooth(30, 170, roadD(x, z) + n * .4 - 80 * (1 - smooth(120, 260, Math.hypot(x - SLIDE[0], z - SLIDE[1])))), rope = 1 - smooth(46, 220, ropeD(x, z) + n * .3 - 70 * (1 - smooth(60, 200, Math.hypot(x - ROPE.b[0], z - ROPE.b[1])))); return Math.max(town, way, rope) * smooth(10, 160, edge(x, z)); }
export const denseAt = (x: number, z: number): number => 1 - smooth(-330, 40, outAt(x, z));
/** 空了两百年，院子里都是灌木和树；山脚的别墅区快被林子吞掉了 */
export const wildAt = (x: number, z: number): number => clamp(.5 + .3 * smooth(-700, 60, outAt(x, z)) + .3 * wn(x, z, 1000, 418) + .18 * noise2(x / 280, z / 280, 419), .14, .85);
export const ruinAt = (x: number, z: number, w: number): number => clamp(.42 + w * .18 + noise2(x / 460, z / 460, 420) * .24 + .4 * smooth(.42, .62, noise2(x / 250, z / 250, 421)), .22, 1);
export function zoneAt(x: number, z: number, place?: string): Z { if (place) return Z.Place; const w = ward(x, z); return w === 'none' ? Z.Wild : w === 'core' || w === 'shore' ? Z.Urban : w === 'villa' ? Z.Estate : Z.OldRes; }

// ───────── 核爆 ─────────
/** 冲击波有多重 0–1：爆心底下最重，三公里外只剩碎窗和掀掉的瓦。山坡朝着爆心的一面重一些 */
export const blastK = (x: number, z: number): number => { const d = Math.hypot(x - HC[0], z - HC[1]) + 150 * wn(x, z, 420, 422) + 60 * noise2(x / 90, z / 90, 423); return clamp(1.12 - d / 3300); };
/** 往外推的方向（弧度） */
export const away = (x: number, z: number): number => Math.atan2(z - HC[1], x - HC[0]);
export { clamp, dem, mix, noise2, rng, sdPoly, smooth, wn };
