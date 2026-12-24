// 堡垒镇的规划数据（米：x 向东、z 向南，原点在镇中心的广场）。只放数据和几何，不画东西。
// 依据（资料-海涯行省.md，787–789）：离登陆点约六公里，藏在两座丘陵中间的密林里。外圈排屋连成高墙，一层窗户从六米高开始，装防盗网，最高的窗二十多米，屋顶是带掩体的射击平台；排屋之间只有三五步宽，架着歪歪扭扭的廊桥，远看像城门楼。
// 里面巷子很窄，中心是广场；广场北侧一整片楼被机炮打垮（788）。广场公共厕所下面是 182 号避难所入口。最多时住过两万人。
// 镇子的大小、形状、每栋楼的层数、丘陵多高，是按这些推测的。
import { inside, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';

export const SITE = 'll:108.384536,21.704078', BOX: [number, number, number, number] = [-1400, -1400, 1400, 1270];
/** 被联盟攻下；避难所清理完、人撤走；荒了十来年 */
export const T = { fall: 788, calm: 790, leave: 797, wild: 850 } as const;
/** 镇里地面的标高 */
export const LV = 14;
/** 镇子的外沿 */
export const rim = (w: number): number => 188 + 44 * noise2(Math.cos(w) * 1.25 + 3, Math.sin(w) * 1.25, 182) + 13 * Math.cos(2 * w - .5) + 9 * noise2(Math.cos(w) * 3.1, Math.sin(w) * 3.1, 183);
export const RIM: P[] = Array.from({ length: 72 }, (_, i) => { const w = i / 72 * Math.PI * 2, r = rim(w); return [Math.cos(w) * r, Math.sin(w) * r]; });
export const HUB: P = [6, -4];
/** 广场：不太方正的一块空地 */
export const SQUARE: P[] = [[-34, -27], [-6, -31], [30, -28], [43, -10], [39, 20], [18, 31], [-20, 29], [-38, 10]];
/** 公共厕所 */
export const LOO = { s: 14, t: -13, a: 5.2, b: 3.3 } as const;
/** 四条稍宽一点的巷子，从大门和三个豁口通到广场 */
export const LANES: P[][] = [[[4, 215], [8, 150], [-6, 104], [6, 62], [2, 28]], [[218, 30], [150, 18], [96, 30], [38, 6]], [[-216, -26], [-150, -10], [-92, -24], [-36, -8]], [[-46, -210], [-30, -150], [-44, -92], [-12, -30]]];
export const laneD = (x: number, z: number): number => { let d = 1e9; for (const l of LANES) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], u = b[0] - a[0], v = b[1] - a[1], k = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a[0] - u * k, z - a[1] - v * k)); } return d; };
/** 广场北边被机炮打垮的那一片，1 是正中 */
export const razed = (x: number, z: number): number => z > -24 ? 0 : smooth(118, 62, Math.abs(x - 14 + 26 * noise2(z / 60, 1, 184)) + 18 * noise2(x / 22, z / 22, 185)) * smooth(-24, -40, z) * smooth(-226, -168, z);

export interface Row { x: number; z: number; g: number; a: number; b: number; h: number; seed: number }
/** 外圈的排屋：一段一段，中间留三五步宽的缝。g 是沿墙的方向，+t 朝外 */
export const WALLROWS: Row[] = (() => {
  const o: Row[] = [], L: number[] = [0]; for (let i = 0; i < 72; i++) { const a = RIM[i], b = RIM[(i + 1) % 72]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const all = L[72], at = (s: number): P => { s = ((s % all) + all) % all; let i = 0; while (L[i + 1] < s) i++; const k = (s - L[i]) / (L[i + 1] - L[i]), a = RIM[i], b = RIM[(i + 1) % 72]; return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; };
  /* 从南边的大门起，顺时针一圈 */ const s0 = L[18] + 4; let s = 5.6, k = 0; while (s < all - 12) { const rest = all - 5.6 - s, len = rest < 46 ? rest > 33 ? (rest - 3.4) / 2 : rest : 22 + ((k * 7) % 11) * 1.3, a = at(s0 + s), b = at(s0 + s + len), g = Math.atan2(b[1] - a[1], b[0] - a[0]), D = 5.4 + (k % 3) * .3; o.push({ x: (a[0] + b[0]) / 2 + Math.sin(g) * D, z: (a[1] + b[1]) / 2 - Math.cos(g) * D, g, a: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, b: D, h: 23.4 + [0, 3.4, -3.2, 5.2, 1.2, 7.6, -1.4, 2.4, -4.2][(k * 5) % 9], seed: 182 + k * 13 }); s += len + 3.4 + ((k * 5) % 7) * .3; k++; }
  return o;
})();
export interface Hut { x: number; z: number; g: number; a: number; b: number; h: number; seed: number }
/** 里面的楼：一圈一圈贴着排，巷子两三米宽 */
export const HUTS: Hut[] = (() => {
  const o: Hut[] = []; const at = (w: number, d: number): P => { const r = rim(w) - d, k = smooth(20, 90, r) * smooth(12, 46, d), x = Math.cos(w) * r, z = Math.sin(w) * r; return [x + k * 21 * noise2(x / 88, z / 88, 186) + HUB[0] * (1 - r / 200), z + k * 21 * noise2(x / 88, z / 88, 187) + HUB[1] * (1 - r / 200)]; };
  let d = 11.4 + 1.6, k = 0; while (d < 172) { const D = 8.2 + ((k * 5) % 4) * .9, n0 = at(0, d + D / 2), R = Math.hypot(n0[0], n0[1]); let w = k * .7; const end = w + Math.PI * 2; let i = 0; while (w < end) { const r = Math.max(24, rim(w) - d - D / 2), l = 8.4 + ((i * 7 + k * 3) % 9) * .75, dw = l / r; if (w + dw > end) break; const [x, z] = at(w + dw / 2, d + D / 2), p = at(w, d + D / 2), q = at(w + dw, d + D / 2), g = Math.atan2(q[1] - p[1], q[0] - p[0]), sd = k * 100 + i, cut = (i * 5 + k * 7) % 13 === 0; i++; w += dw + (cut ? 2.1 : .16) / r; if (sdPoly(SQUARE, x, z) < D * .62 || laneD(x, z) < D * .5 + 1.6 || (sd * 37) % 29 === 0) continue; const f = Math.max(2, Math.min(8, 3 + Math.floor(5 * (.45 + 1.2 * noise2(x / 46, z / 46, 188)) + ((sd * 13) % 17) / 8))); o.push({ x, z, g, a: l / 2, b: D / 2 - ((sd * 3) % 5) * .12, h: f * 2.6 + .4, seed: sd * 11 + 5 }); } void R; d += D + 2.1 + ((k * 3) % 4) * .3; k++; } return o;
})();
export const inTown = (x: number, z: number): boolean => inside(RIM, x, z);
/** 林子里踩出来的路：从大门往东南，接一号定居点北边的林道 */
export const LINES: Line[] = [road('lin', [[5, 203], [16, 262], [70, 420], [190, 640], [430, 900], [700, 1090], [890, 1260]], 2.3, RoadCls.Dirt, { from: T.fall, ruin: .1, lamps: false })];
const TR = LINES[0].pts; export const trackD = (x: number, z: number): number => { let d = 1e9; for (let i = 1; i < TR.length; i++) { const a = TR[i - 1], b = TR[i], u = b[0] - a[0], v = b[1] - a[1], k = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1)); d = Math.min(d, Math.hypot(x - a[0] - u * k, z - a[1] - v * k)); } return d; };
/** 两座丘陵 */
export const hills = (x: number, z: number): number => { const f = (cx: number, cz: number, a: number, b: number, w: number, h: number) => { const c = Math.cos(w), s = Math.sin(w), u = ((x - cx) * c + (z - cz) * s) / a, v = (-(x - cx) * s + (z - cz) * c) / b, d = Math.hypot(u, v) + .16 * wn(x, z, 260, 189); return h * smooth(1, .12, d) ** 1.25; }; return f(-660, -60, 640, 400, 1.32, 62) + f(680, 40, 620, 390, 1.75, 71); };
export const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
export const weightAt = (x: number, z: number): number => smooth(12, 260, edge(x, z) + 14 * wn(x, z, 160, 190) * smooth(12, 120, edge(x, z)));
export { sdPoly };
