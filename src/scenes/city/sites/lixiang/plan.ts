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
/** 外圈大厦背后的内环路。大厦进深到 110 米，路再往里让 14 米，留出人行道 */
const inner = inset({ p: OUT, e: OUT.map(() => RIM + 14) })!.p;
/** 六条主轴从广场的六个面出去，中途折一两次，免得整座城变成轮子 */
export const AXES: [number, number][][] = [
  [[0, .95], [.1, 2.7], [-.5, 5.6], [-.35, 9.2], [-.9, 14.3]],
  [[.82, .47], [2.4, 1.3], [5.1, 3.4], [8.7, 4.6], [14.2, 4.1]],
  [[.82, -.47], [2.3, -1.5], [4.3, -3.4], [5.6, -5.9], [5.9, -8.4]],
  [[0, -.95], [-.2, -2.6], [.45, -4.7], [-.6, -6.6], [-.84, -7.5]], // 落地后进机场，接到航站楼前
  [[-.82, -.47], [-2.5, -1.2], [-5.2, -1.6], [-8.4, -2.7], [-10.3, -3.05]],
  [[-.82, .47], [-2.3, 1.5], [-4.6, 3.9], [-7.4, 6.4], [-7.9, 9.3], [-8.35, 10.4], [-9.7, 11.5]], // 从聚变电站东边绕过去
];
/** 陆地一侧每条长边正中的货运闸门（推测）：[边的编号, 门在墙面上的位置, 朝外的方向] */
export const GATES: [number, P, P][] = OUT.flatMap((a, i) => { const b = OUT[(i + 1) % OUT.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (i < SEAS || L <= 1500) return []; const n = Math.max(1, Math.round(L / 220)), k = (Math.floor(n / 2) + .5) / n, c: P = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], u: P = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], e = sdPoly(OUT, c[0] + u[0] * 50, c[1] + u[1] * 50) > 0 ? 1 : -1; return [[i, c, [u[0] * e, u[1] * e]] as [number, P, P]]; });
/** 磁悬浮公路（778）：高架，三道环加六条主轴 */
const TRUNK: Line[] = [
  road('ringB', W([[-.1, 2.7], [2.4, 1.32], [2.3, -1.5], [-.2, -2.65], [-2.5, -1.2], [-2.3, 1.5]]), 30, RoadCls.Exp, { closed: true, ruin: 0 }),
  road('ringC', W([[-3.2, 6.6], [-.45, 6.9], [3.2, 6.2], [6.1, 3.7], [6.9, -.2], [4.6, -3.7], [.3, -4.8], [-3.6, -4.4], [-6.1, -1.9], [-6.6, 2.1], [-5.3, 4.6]]), 30, RoadCls.Exp, { closed: true, ruin: 0 }),
  road('ringD', W([[-6.4, 9.8], [-3, 10.9], [.2, 11.5], [4.3, 10.7], [8.9, 10.4], [11.4, 7.6], [11.7, 2], [9.6, -2.3], [6.4, -5.4], [2.4, -6.5], [-2.9, -7.1], [-5.9, -5.2], [-9.2, -1.2], [-10.4, 3.4], [-9, 7.4]]), 30, RoadCls.Exp, { closed: true, ruin: 0 }),
  ...AXES.map((a, i) => road('axis' + i, W(a), 32, RoadCls.Exp, { ruin: 0 })),
];
/** 主轴之间的地面干道：[编号, 折点, 里头一端接到哪条路上]。路是圆滑过的，接头按画出来的线求交点，不留断头，也不穿到对面去 */
const BRANCH: Line[] = ([
  ['b0', [[-3.6, 13.4], [-3.1, 10.9], [-2.5, 6.8], [-1.6, 3.6], [-1.2, 2.2]], 'ringB'], ['b1', [[3.6, 13.4], [3, 10.9], [2.5, 6.4], [1.9, 3.3], [1.3, 2]], 'ringB'], ['b3', [[14.4, .4], [11.6, .7], [6.8, .3], [2.6, .1]], 'ringB'], ['b2', [[14.2, 7.9], [11.5, 7.1], [7.4, 6.8], [3.6, 6.1], [.4, 5]], 'axis0'],
  ['b4', [[8.9, -5.1], [7.4, -3.4], [5.3, -1.9], [2.5, -.7]], 'ringB'], ['b5', [[3.2, -8.7], [2.6, -6.5], [2.2, -4.2], [1.1, -2.1]], 'ringB'], ['b6', [[-5.6, -8.1], [-4.3, -6.1], [-2.6, -4.6], [-1.3, -2]], 'ringB'], ['b7', [[-12.9, 1], [-10, .6], [-6.4, .3], [-2.5, .2]], 'ringB'], ['b8', [[-12, 5.9], [-9.3, 5], [-5.6, 3.2], [-2.4, .8]], 'ringB'],
  ['b9', [[-6.2, 12.6], [-5.6, 10], [-4.5, 6.2], [-4, 4]], 'axis5'], ['b10', [[8.4, 12.7], [7.9, 10.4], [6.4, 7.1], [5.2, 4]], 'axis1'], ['b11', [[11.6, 12.9], [10.4, 9], [9.2, 5.2], [8.9, 2]], 'b3'],
] as [string, [number, number][], string][]).reduce((out: Line[], [id, p, to]) => {
  const l = road(id, W(p), +id.slice(1) % 3 ? 20 : 25, RoadCls.Art, { ruin: 0 }), t = [...TRUNK, ...out].find(q => q.id === to)!, n = l.pts.length, a = l.pts[n - 2], b = l.pts[n - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [...l.pts, [b[0] + (b[0] - a[0]) / L * 1800, b[1] + (b[1] - a[1]) / L * 1800] as P], e = t.closed ? [...t.pts, t.pts[0]] : t.pts;
  for (let i = 1; i < q.length; i++) { const u = q[i - 1], v = q[i], dx = v[0] - u[0], dz = v[1] - u[1]; let k = 2; for (let j = 1; j < e.length; j++) { const c = e[j - 1], ex = e[j][0] - c[0], ez = e[j][1] - c[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-9) continue; const s = ((c[0] - u[0]) * ez - (c[1] - u[1]) * ex) / det, w = ((c[0] - u[0]) * dz - (c[1] - u[1]) * dx) / det; if (s >= 0 && s <= 1 && w >= 0 && w <= 1) k = Math.min(k, s); } if (k <= 1) return [...out, { ...l, pts: [...q.slice(0, i), [u[0] + dx * k, u[1] + dz * k]] }]; }
  return [...out, l];
}, []);
/** 断高架朝城的一头：一直延到离外墙三百米以内，index.ts 的 cutLine 再在半公里处切断。只按坐标估的话，有的停在 1400 米外，有的伸进城里 */
const reach = (p: P[]): P[] => { let [x, z] = p[0]; const out: P[] = []; for (let i = 0; i < 60 && edge(x, z) > 300; i++) { const gx = edge(x + 20, z) - edge(x - 20, z), gz = edge(x, z + 20) - edge(x, z - 20), L = Math.hypot(gx, gz) || 1, s = Math.min(60, edge(x, z) - 280); x -= gx / L * s; z -= gz / L * s; } if (Math.hypot(x - p[0][0], z - p[0][1]) > 200) out.push([x, z]); return [...out, ...p]; };
export const LINES: Line[] = [
  // 环绕中央广场的路：贴在广场边线外面，不压广场
  { id: 'hub', pts: HUB.map(([x, z]): P => [x * 1.0272, z * 1.0272]), hw: 22, cls: RoadCls.Art, closed: true, ruin: 0 },
  ...TRUNK,
  // 外圈大厦背后的内环路
  { id: 'rim', pts: inner, hw: 10, cls: RoadCls.Art, closed: true, ruin: 0 },
  ...BRANCH,
  // 城外：沿外墙的巡逻路，和从闸门出来接上巡逻路的引道（推测）
  { id: 'patrol', pts: OUT.slice(SEAS).concat([OUT[0]]).map((p, i, q): P => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], e = sdPoly(OUT, p[0] + n[0] * 300, p[1] + n[1] * 300) > sdPoly(OUT, p[0] - n[0] * 300, p[1] - n[1] * 300) ? 260 : -260; return [p[0] + n[0] * e, p[1] + n[1] * e]; }), hw: 7, cls: RoadCls.Art, ruin: 0 },
  ...GATES.map(([i, c, n]): Line => ({ id: 'gate' + i, pts: [[c[0] + n[0] * 16, c[1] + n[1] * 16], [c[0] + n[0] * 470, c[1] + n[1] * 470]], hw: 13, cls: RoadCls.Art, ruin: 0 })),
  // 城外断掉的高架：停在离城半公里处（420）
  ...([['old0', [[-1.3, -10.1], [-1.9, -12.4], [-1.2, -16.5]]], ['old1', [[-11.6, -3.7], [-13.6, -4.6], [-17.5, -4.2]]], ['old2', [[6.1, -9.5], [6.6, -11.6], [8.8, -14.6]]], ['old3', [[15.3, 4], [17.2, 3.6], [20.5, 4.6]]]] as [string, [number, number][]][]).map(([id, p]) => road(id, reach(W(p)).reverse(), 30, RoadCls.Exp, { ruin: .55, hang: 'snap' })),
  ...([['old4', [[-12.4, 4.7], [-14.6, 4.4], [-18, 5.6]]], ['old5', [[11.6, -4.9], [13.4, -7.4], [16.4, -9.2]]], ['old6', [[-5.4, -9.1], [-6.9, -11.3], [-9.6, -14]]], ['old7', [[2.4, -9.1], [2.8, -11.4], [2.2, -15.8]]]] as [string, [number, number][]][]).map(([id, p]) => road(id, reach(W(p)), 16, RoadCls.Art, { ruin: .8 })),
];

// ───────── 手工场地 ─────────
/** 边缘机场（518）：起降都是垂直的，用一片抬高的平台；工业区（1061）在上游一侧临水处，和城市之间没有分界 */
export const AIRPORT = W([[-3.05, -9.02], [-.35, -7.98], [-.62, -7.16], [-3.4, -8.16]]);
export const works = (s: number, t: number) => s < -6.2 && t > 7.6 && t > 7.6 + (s + 6.2) * -.35;
/** 取水口：外墙和河岸之间的一条，管子一直伸进天水的河床；聚变电站在工业区里 */
export const INTAKE = W([[-2.75, 14.03], [-1.85, 14.34], [-2.15, 15.21], [-3.05, 14.9]]), FUSION = W([[-9.1, 9.35], [-8.5, 9.47], [-8.62, 10.07], [-9.22, 9.95]]);
// ───────── 巨碑和天街（推测） ─────────
/** 24 座巨碑：[编号, s、t（公里）, 高（米）]。形状取自“如同耸立的方尖石碑”“从外围到中间越来越高”（420）。每座是一个竖着的城区；e、w 两组被天街串起来，i 是紧挨着中央的四座，o 散在外圈 */
export const STELES: [string, number, number, number][] = [
  ['e1', 2.5, -2.6, 1830], ['e2', 3.15, -1.6, 2140], ['e3', 3.35, -.55, 2270], ['e4', 3.2, .6, 2060], ['e5', 3.4, 1.45, 1760], ['w1', -2.8, -2.1, 1790], ['w2', -3.25, -.7, 2180], ['w3', -3.45, .65, 2010], ['w4', -3.35, 2, 2230], ['w5', -2.5, 2.9, 1880],
  ['i1', 1.72, -.05, 2560], ['i2', -.95, -1.6, 2430], ['i3', .5, -2, 2500], ['i4', -.6, 2.15, 2390],
  ['o1', 5, -.7, 1620], ['o2', 3.3, 3.7, 1560], ['o3', .9, 6.1, 1330], ['o4', -1.65, 5.3, 1450], ['o5', -5, 2.25, 1510], ['o6', -4.4, -3.2, 1580], ['o7', -1.9, -4.35, 1490], ['o8', 2.85, -4.9, 1400], ['o9', 7.3, -2, 1260], ['o10', 7.6, 5.9, 1180],
];
/** 天街离地多高（最上面一层的花园）；轨道层在碑的下洞里，离地多高 */ export const SKY_Y = 912, RAIL_Y = 300;
/** 两段天街的中线，每 20 米一个点；at 是经过每座碑的那个点，两头各伸出去一截。曲线穿过每座碑的中心 */
export interface Sky { ids: string[]; p: P[]; at: number[] }
export const SKY: Sky[] = ['e', 'w'].map(k => {
  const g = STELES.filter(q => q[0][0] === k), c = g.map(q => V(q[1], q[2])), ext = (a: P, b: P, d: number): P => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]); return [a[0] + (a[0] - b[0]) / L * d, a[1] + (a[1] - b[1]) / L * d]; }, n = c.length, q = [ext(c[0], c[1], 330), ...c, ext(c[n - 1], c[n - 2], 330)], K = [ext(q[0], q[1], 330), ...q, ext(q[n + 1], q[n], 330)], p: P[] = [], at: number[] = [];
  for (let i = 1; i < K.length - 2; i++) { const [a, b, d, e] = [K[i - 1], K[i], K[i + 1], K[i + 2]], m = Math.max(2, Math.round(Math.hypot(d[0] - b[0], d[1] - b[1]) / 20)); if (i > 1) at.push(p.length); for (let j = 0; j < m; j++) { const t = j / m, f = (k: 0 | 1) => .5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t ** 3); p.push([f(0), f(1)]); } }
  p.push(K[K.length - 2]); return { ids: g.map(q => q[0]), p, at };
});
/** 碑的长边朝哪：天街上的顺着街，其余的宽面朝着城中心，各偏一点 */
const face = ([id, s, t]: (typeof STELES)[number], i: number): number => { for (const k of SKY) { const j = k.ids.indexOf(id); if (j >= 0) { const o = k.at[j], a = k.p[o - 1], b = k.p[o + 1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); } } const [x, z] = V(s, t); return Math.atan2(z, x) + Math.PI / 2 + ((i * 37) % 11 - 5) * .045; };
/** 碑的地块半长、半宽 */ export const PLOT: [number, number] = [218, 192];
/** 地标的地块：[编号, 名字, 城市坐标 s、t（公里）, 半长、半宽（米）, 转角]。都避开了干道，位置按“在正中央”“在核心区”“离大学不远”这类说法排，具体地点是推测 */
export const LOTS: [string, string, number, number, number, number, number][] = [
  ['council', '理事会大厦', .43, -1.34, 210, 165, 0], ['ideal', '理想集团总部', 1.22, -1.5, 170, 140, .5], ['kangmao', '康茂集团大厦', -1.52, 1.72, 165, 135, -.3], ['hospital', '康茂集团医院', -.98, 1.62, 130, 105, -.2], ['yinyi', '银翼集团总部', -1.62, -1.32, 160, 130, .4], ['duandian', '端点集团总部', 1.42, 1.32, 160, 130, -.4], ['changge', '长戈集团总部', -1.95, .12, 150, 130, 0],
  ['uni', '云间大学', 1.72, 4.05, 175, 150, .2], ['nightcity', '夜之城酒吧', 2.02, 4.62, 95, 80, .2], ['ruyue', '如月集团办公大厦', 3.1, 2.62, 140, 115, .5], ['banquet', '核心区宴会厅', .62, 2.02, 130, 115, 0], ['stock', '理想城证券交易所', 2.05, .72, 135, 110, .1], ['skull', '骷髅工作室所在的写字楼', -4.0, 5.55, 110, 90, .3],
  // 补的五处（云间-补漏）：炸鸡店在中央广场西南边的登舰楼那一排里，换掉其中一栋；豪宅、小公寓、咖啡厅各占一整块街坊；工业区贴着外圈大厦的背面，离聚变电站两公里
  ['mansions', '云海豪宅', -0.658, -0.8314, 80, 148, -.888], ['cells', '没有窗户的小公寓', 5.8876, 2.055, 156, 110, -.868], ['cafe', '赛博朋克咖啡厅', .3819, 3.0411, 62, 72, -.888], ['chicken', '肯打鸡理想城首家门店', 0.1044, -0.8477, 47, 62, -.523], ['industry', '理想城工业区', -8.42, 11.63, 420, 290, -.428],
  ...STELES.map((q, i): [string, string, number, number, number, number, number] => ['m' + q[0], '巨碑', q[1], q[2], ...PLOT, face(q, i) - Math.atan2(C[1], C[0])]),
];
const lot = ([, , s, t, a, b, q]: (typeof LOTS)[number]): P[] => { const c = V(s, t), r = Math.atan2(C[1], C[0]) + q, x = Math.cos(r), z = Math.sin(r); return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [c[0] + x * u - z * v, c[1] + z * u + x * v] as P); };
/** 编号 → 四角。场地里的坐标原点用四角的中心 */
export const LOT = Object.fromEntries(LOTS.map(q => [q[0], lot(q)])) as Record<string, P[]>;
/** 工业区在外墙脚下的装船码头：和工业区地块同一套坐标，往海里再伸一段。推测 */
export const QUAY: P[] = (() => { const p = LOT.industry, x = (p[0][0] + p[2][0]) / 2, z = (p[0][1] + p[2][1]) / 2, a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), c = Math.cos(a), d = Math.sin(a); return [[-330, -1130], [330, -1130], [330, -446], [-330, -446]].map(([s, t]) => [x + c * s - d * t, z + d * s + c * t] as P); })();
/** 理事会大厦正面到中央广场的视线走廊：里面的楼压低，站在广场上能看全那面银幕（500） */
export const sight = (() => { const q = LOT.council, L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), ux = (q[1][0] - q[0][0]) / L, uz = (q[1][1] - q[0][1]) / L, cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2; return (x: number, z: number) => { const s = (x - cx) * ux + (z - cz) * uz, t = -(x - cx) * uz + (z - cz) * ux; return t < -60 && t > -760 && Math.abs(s) < 150 - t * .22; }; })();
/** 离天街中线多少米（只在两公里内准） */
export const skyD = (() => { const B = SKY.map(k => ({ p: k.p, b: bbox(k.p) })); return (x: number, z: number) => { let d = 1e9; for (const { p, b } of B) { if (x < b.x0 - 700 || x > b.x1 + 700 || z < b.z0 - 700 || z > b.z1 + 700) continue; for (let i = 1; i < p.length; i++) { const a = p[i - 1], ux = p[i][0] - a[0], uz = p[i][1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } } return d; }; })();
/** 地标四周限高：贴着地块的楼最矮，每离开一米放高一点，远近都认得出地标。[贴边的高度, 每米放高多少] */
const LOW: Record<string, [number, number]> = { council: [260, 1.5], uni: [140, 1.2], hospital: [150, 1.3], banquet: [90, .95], stock: [90, .95], nightcity: [34, .6], skull: [170, 1.6], mansions: [460, 1.1], cells: [300, 2.2], cafe: [400, 6], chicken: [400, 6], industry: [130, 1] };
const RECT = Object.entries(LOT).map(([k, q]) => { const a = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), b = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]); return { x: (q[0][0] + q[2][0]) / 2, z: (q[0][1] + q[2][1]) / 2, ux: (q[1][0] - q[0][0]) / a, uz: (q[1][1] - q[0][1]) / a, a: a / 2, b: b / 2, q: LOW[k] ?? (/^m[ewio]\d/.test(k) ? [430, 1.5] : [300, 1.7]) }; });
export const cap = (x: number, z: number) => { let h = 1e9; { const d = skyD(x, z); /* 天街和轨道底下留一条走廊，两边的楼往外才慢慢高起来 */ if (d < 600) h = d < 95 ? 235 : 235 + (d - 95) * 1.9; } for (const r of RECT) { const X = x - r.x, Z = z - r.z; if (Math.abs(X) > 1500 || Math.abs(Z) > 1500) continue; const s = Math.max(0, Math.abs(X * r.ux + Z * r.uz) - r.a), t = Math.max(0, Math.abs(Z * r.ux - X * r.uz) - r.b); h = Math.min(h, r.q[0] + r.q[1] * Math.hypot(s, t)); } return h; };
const mid = (id: string): P => { const p = LOT[id]; return [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2]; };
export const KANGMAO = mid('kangmao'), LIXIANG = mid('ideal'), YINYI = mid('yinyi'), DUANDIAN = mid('duandian'), CHANGGE = mid('changge');
/** 离城缘的高差：外圈脚下 0，里面 1 */
export const lift = (d: number) => 1 - smooth(-64, -24, d);
