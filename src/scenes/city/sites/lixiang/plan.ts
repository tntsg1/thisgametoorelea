// 理想城（145–1061 章）的平面。写到的：建在两座旧城之间的旧工业区上（145）；从平原上垫高几十米，天水入海口就在旁边；没有城墙，最外圈的大厦连成一体，外墙像绝壁；
// 越往中间楼越高，高到云里；断掉的高架和废墟停在离城半公里的地方；中央立着致远号（420）。
// 推测：城缘的折线、六边形主轴（取自殖民舰的六边形截面，1074）、环线和各片区的位置。占地约 450 平方公里，按“不足五百”（145）取的上限。
import { mix, smooth } from '../../../../shared/noise.ts';
import { Field, bbox, inset, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, type Line } from '../../site.ts';

/** 城市坐标：s 沿海岸向东南，t 垂直海岸朝海，单位公里 → 局部米 */
const C = [.631, .776], N = [.776, -.631];
export const V = (s: number, t: number): P => [(C[0] * s + N[0] * t) * 1000, (C[1] * s + N[1] * t) * 1000];
export const st = (x: number, z: number): P => [(C[0] * x + C[1] * z) / 1000, (N[0] * x + N[1] * z) / 1000];
/** 真实岸线离城心的距离（公里），s 从 -16 到 17，每公里一个（tools/dem.mjs 量的） */
const SHORE = [9.15, 9.65, 9.65, 10, 10.55, 11.45, 11.75, 12.35, 12.65, 12.95, 13.1, 13.75, 13.65, 14.1, 14.5, 14.95, 15.1, 14.25, 13.95, 14.05, 14.1, 13.05, 13.1, 13.55, 13.5, 13.25, 13.4, 13.65, 13.7, 13.75, 13.5, 13.55, 13.65, 13.6];
export const shoreT = (s: number) => { const u = Math.max(0, Math.min(SHORE.length - 1.001, s + 16)), i = Math.floor(u); return mix(SHORE[i], SHORE[i + 1], u - i); };

// ───────── 城缘 ─────────
/** 临水一侧和陆地一侧的折点。大厦是直的，城缘就是一段段长直墙 */
const SEA: [number, number][] = [[-11.4, 10.75], [-8, 12.3], [-4.6, 13.25], [-1.2, 14.45], [.5, 14.15], [1.6, 13.55], [4.1, 13.6], [5, 12.65], [6.6, 12.8], [9.2, 12.85], [12.2, 13.3]];
const LAND: [number, number][] = [[14.1, 10.2], [13.6, 5.4], [14.9, 1.2], [12.4, -3.4], [9.1, -5.2], [8.2, -7.9], [3.4, -8.9], [1.1, -7.6], [-3.2, -9.3], [-7.4, -7.4], [-8.3, -4.1], [-11.9, -2.2], [-13.1, 3.1], [-11.9, 6.4]];
export const OUT: P[] = [...SEA, ...LAND].map(q => V(...q));
/** 编号小于它的边临水 */ export const SEAS = SEA.length - 1;
const box = bbox(OUT), rough = new Field(box.x0 - 9000, box.z0 - 9000, box.x1 + 9000, box.z1 + 9000, 400, (x, z) => sdPoly(OUT, x, z));
/** 离城缘多少米，城里是负数 */
export const edge = (x: number, z: number) => { const d = rough.at(x, z); return Math.abs(d) < 900 ? sdPoly(OUT, x, z) : d; };

// ───────── 高低 ─────────
/** 垫高以后的城市地面海拔（420） */ export const DECK = 46;
/** 外圈大厦占的带子宽度 */ export const RIM = 112;

// ───────── 路 ─────────
const hex = (R: number, k = 0): [number, number][] => Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * Math.PI * 2; return [Math.cos(a) * R * (1 + k * ((i * 7) % 5 - 2)), Math.sin(a) * R * (1 - k * ((i * 5) % 4 - 1.5))]; });
/** 中央广场：殖民舰脚下的六边形 */ export const HUB: P[] = hex(1.06).map(q => V(...q));
const W = (a: [number, number][]): P[] => a.map(q => V(...q));
const inner = inset({ p: OUT, e: OUT.map(() => RIM) })!.p;
/** 六条主轴从广场的六个面出去，中途折一两次，免得整座城变成轮子 */
export const AXES: [number, number][][] = [
  [[0, .95], [.1, 2.7], [-.5, 5.6], [-.35, 9.2], [-.9, 14.3]],
  [[.82, .47], [2.4, 1.3], [5.1, 3.4], [8.7, 4.6], [14.2, 4.1]],
  [[.82, -.47], [2.3, -1.5], [4.3, -3.4], [5.6, -5.9], [5.9, -8.4]],
  [[0, -.95], [-.2, -2.6], [.45, -4.7], [-.6, -6.6], [-1.1, -8.5]],
  [[-.82, -.47], [-2.5, -1.2], [-5.2, -1.6], [-8.4, -2.7], [-10.3, -3.05]],
  [[-.82, .47], [-2.3, 1.5], [-4.6, 3.9], [-7.4, 6.4], [-9.7, 11.5]],
];
/** 陆地一侧每条长边正中的货运闸门（推测）：[边的编号, 门在墙面上的位置, 朝外的方向] */
export const GATES: [number, P, P][] = OUT.flatMap((a, i) => { const b = OUT[(i + 1) % OUT.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (i < SEAS || L <= 1500) return []; const n = Math.max(1, Math.round(L / 220)), k = (Math.floor(n / 2) + .5) / n, c: P = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], u: P = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], e = sdPoly(OUT, c[0] + u[0] * 50, c[1] + u[1] * 50) > 0 ? 1 : -1; return [[i, c, [u[0] * e, u[1] * e]] as [number, P, P]]; });
export const LINES: Line[] = [
  { id: 'hub', pts: HUB, hw: 22, cls: RoadCls.Art, closed: true, ruin: 0 },
  // 磁悬浮公路（778）：高架，六条主轴加三道环
  road('ringB', W([[-.1, 2.7], [2.4, 1.32], [2.3, -1.5], [-.2, -2.65], [-2.5, -1.2], [-2.3, 1.5]]), 30, RoadCls.Exp, { closed: true, ruin: 0 }),
  road('ringC', W([[-3.2, 6.6], [-.45, 6.9], [3.2, 6.2], [6.1, 3.7], [6.9, -.2], [4.6, -3.7], [.3, -4.8], [-3.6, -4.4], [-6.1, -1.9], [-6.6, 2.1], [-5.3, 4.6]]), 30, RoadCls.Exp, { closed: true, ruin: 0 }),
  road('ringD', W([[-6.4, 9.8], [-3, 10.9], [.2, 11.5], [4.3, 10.7], [8.9, 10.4], [11.4, 7.6], [11.7, 2], [9.6, -2.3], [6.4, -5.4], [2.4, -6.5], [-2.9, -7.1], [-5.9, -5.2], [-9.2, -1.2], [-10.4, 3.4], [-9, 7.4]]), 30, RoadCls.Exp, { closed: true, ruin: 0 }),
  ...AXES.map((a, i) => road('axis' + i, W(a), 32, RoadCls.Exp, { ruin: 0 })),
  // 外圈大厦背后的内环路
  { id: 'rim', pts: inner, hw: 10, cls: RoadCls.Art, closed: true, ruin: 0 },
  // 主轴之间的地面干道
  ...([['b0', [[-3.6, 13.4], [-3.1, 10.9], [-2.5, 6.8], [-1.6, 3.6], [-1.2, 2.2]]], ['b1', [[3.6, 13.4], [3, 10.9], [2.5, 6.4], [1.9, 3.3], [1.3, 2]]], ['b2', [[14.2, 7.9], [11.5, 7.1], [7.4, 6.8], [3.6, 6.1], [.4, 5]]], ['b3', [[14.4, .4], [11.6, .7], [6.8, .3], [2.6, .1]]], ['b4', [[8.9, -5.1], [7.4, -3.4], [5.3, -1.9], [2.5, -.7]]],
    ['b5', [[3.2, -8.7], [2.6, -6.5], [2.2, -4.2], [1.1, -2.1]]], ['b6', [[-5.6, -8.1], [-4.3, -6.1], [-2.6, -4.6], [-1.3, -2]]], ['b7', [[-12.9, 1], [-10, .6], [-6.4, .3], [-2.5, .2]]], ['b8', [[-12, 5.9], [-9.3, 5], [-5.6, 3.2], [-2.4, .8]]], ['b9', [[-6.2, 12.6], [-5.6, 10], [-4.5, 6.2], [-4, 4]]], ['b10', [[8.4, 12.7], [7.9, 10.4], [6.4, 7.1], [5.2, 4]]], ['b11', [[11.6, 12.9], [10.4, 9], [9.2, 5.2], [8.9, 2]]]] as [string, [number, number][]][]).map(([id, p], i) => road(id, W(p), i % 3 ? 20 : 25, RoadCls.Art, { ruin: 0 })),
  // 城外：沿外墙的巡逻路，和从闸门出来接上巡逻路的引道（推测）
  { id: 'patrol', pts: OUT.slice(SEAS).concat([OUT[0]]).map((p, i, q): P => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], e = sdPoly(OUT, p[0] + n[0] * 300, p[1] + n[1] * 300) > sdPoly(OUT, p[0] - n[0] * 300, p[1] - n[1] * 300) ? 260 : -260; return [p[0] + n[0] * e, p[1] + n[1] * e]; }), hw: 7, cls: RoadCls.Art, ruin: 0 },
  ...GATES.map(([i, c, n]): Line => ({ id: 'gate' + i, pts: [[c[0] + n[0] * 16, c[1] + n[1] * 16], [c[0] + n[0] * 470, c[1] + n[1] * 470]], hw: 13, cls: RoadCls.Art, ruin: 0 })),
  // 城外断掉的高架：停在离城半公里处（420）
  ...([['old0', [[-1.3, -10.1], [-1.9, -12.4], [-1.2, -16.5]]], ['old1', [[-11.6, -3.7], [-13.6, -4.6], [-17.5, -4.2]]], ['old2', [[6.1, -9.5], [6.6, -11.6], [8.8, -14.6]]], ['old3', [[15.3, 4], [17.2, 3.6], [20.5, 4.6]]]] as [string, [number, number][]][]).map(([id, p]) => road(id, W(p), 30, RoadCls.Exp, { ruin: .85 })),
  ...([['old4', [[-12.4, 4.7], [-14.6, 4.4], [-18, 5.6]]], ['old5', [[11.6, -4.9], [13.4, -7.4], [16.4, -9.2]]], ['old6', [[-5.4, -9.1], [-6.9, -11.3], [-9.6, -14]]], ['old7', [[2.4, -9.1], [2.8, -11.4], [2.2, -15.8]]]] as [string, [number, number][]][]).map(([id, p]) => road(id, W(p), 16, RoadCls.Art, { ruin: .8 })),
];

// ───────── 手工场地 ─────────
/** 边缘机场（518）：起降都是垂直的，用一片抬高的平台；工业区（1061）在上游一侧临水处，和城市之间没有分界 */
export const AIRPORT = W([[-3.05, -9.02], [-.35, -7.98], [-.62, -7.16], [-3.4, -8.16]]);
export const works = (s: number, t: number) => s < -6.2 && t > 7.6 && t > 7.6 + (s + 6.2) * -.35;
/** 取水口：外墙和河岸之间的一条，管子一直伸进天水的河床；聚变电站在工业区里 */
export const INTAKE = W([[-2.75, 14.03], [-1.85, 14.34], [-2.15, 15.21], [-3.05, 14.9]]), FUSION = W([[-9.1, 9.35], [-8.5, 9.47], [-8.62, 10.07], [-9.22, 9.95]]);
/** 地标的地块：[编号, 名字, 城市坐标 s、t（公里）, 半长、半宽（米）, 转角]。都避开了干道，位置按“在正中央”“在核心区”“离大学不远”这类说法排，具体地点是推测 */
export const LOTS: [string, string, number, number, number, number, number][] = [
  ['council', '理事会大厦', .43, -1.34, 210, 165, 0], ['ideal', '理想集团总部', 1.22, -1.5, 170, 140, .5], ['kangmao', '康茂集团大厦', -1.52, 1.72, 165, 135, -.3], ['hospital', '康茂集团医院', -.98, 1.62, 130, 105, -.2], ['yinyi', '银翼集团总部', -1.62, -1.32, 160, 130, .4], ['duandian', '端点集团总部', 1.42, 1.32, 160, 130, -.4], ['changge', '长戈集团总部', -1.95, .12, 150, 130, 0],
  ['uni', '云间大学', 1.72, 4.05, 175, 150, .2], ['nightcity', '夜之城酒吧', 2.02, 4.62, 95, 80, .2], ['ruyue', '如月集团办公大厦', 3.1, 2.62, 140, 115, .5], ['banquet', '核心区宴会厅', .62, 2.02, 130, 115, 0], ['stock', '理想城证券交易所', 2.05, .72, 135, 110, .1], ['skull', '骷髅工作室所在的写字楼', -4.0, 5.55, 110, 90, .3],
];
const lot = ([, , s, t, a, b, q]: (typeof LOTS)[number]): P[] => { const c = V(s, t), r = Math.atan2(C[1], C[0]) + q, x = Math.cos(r), z = Math.sin(r); return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [c[0] + x * u - z * v, c[1] + z * u + x * v] as P); };
/** 编号 → 四角。场地里的坐标原点用四角的中心 */
export const LOT = Object.fromEntries(LOTS.map(q => [q[0], lot(q)])) as Record<string, P[]>;
/** 理事会大厦正面到中央广场的视线走廊：里面的楼压低，站在广场上能看全那面银幕（500） */
export const sight = (() => { const q = LOT.council, L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), ux = (q[1][0] - q[0][0]) / L, uz = (q[1][1] - q[0][1]) / L, cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2; return (x: number, z: number) => { const s = (x - cx) * ux + (z - cz) * uz, t = -(x - cx) * uz + (z - cz) * ux; return t < -60 && t > -760 && Math.abs(s) < 150 - t * .22; }; })();
/** 地标四周限高：贴着地块的楼最矮，每离开一米放高一点，远近都认得出地标。[贴边的高度, 每米放高多少] */
const LOW: Record<string, [number, number]> = { council: [150, .95], uni: [110, 1], hospital: [70, .8], banquet: [55, .62], stock: [55, .62], nightcity: [34, .5], skull: [170, 1.6] };
const RECT = Object.entries(LOT).map(([k, q]) => { const a = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), b = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]); return { x: (q[0][0] + q[2][0]) / 2, z: (q[0][1] + q[2][1]) / 2, ux: (q[1][0] - q[0][0]) / a, uz: (q[1][1] - q[0][1]) / a, a: a / 2, b: b / 2, q: LOW[k] ?? [120, 1.05] }; });
export const cap = (x: number, z: number) => { let h = 1e9; for (const r of RECT) { const X = x - r.x, Z = z - r.z; if (Math.abs(X) > 1500 || Math.abs(Z) > 1500) continue; const s = Math.max(0, Math.abs(X * r.ux + Z * r.uz) - r.a), t = Math.max(0, Math.abs(Z * r.ux - X * r.uz) - r.b); h = Math.min(h, r.q[0] + r.q[1] * Math.hypot(s, t)); } return h; };
const mid = (id: string): P => { const p = LOT[id]; return [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2]; };
export const KANGMAO = mid('kangmao'), LIXIANG = mid('ideal'), YINYI = mid('yinyi'), DUANDIAN = mid('duandian'), CHANGGE = mid('changge');
/** 离城缘的高差：外圈脚下 0，里面 1 */
export const lift = (d: number) => 1 - smooth(-64, -24, d);
