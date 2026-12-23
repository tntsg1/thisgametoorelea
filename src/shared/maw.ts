// 市中心母巢露出来的部分：巨口、触须、吐出来的土堆、菌塔、凌云战斗机的残骸。只算外形，不管怎么画。
// 地面场景（scenes/city/hive.ts）和地下剖面（vaults/vhive.ts）各用自己的网格工具调用这里，两边才对得上。
// 坐标以井口中心、井口地面为原点，单位米，x 向东，y 向上，z 向南。
// 原文：巨口数十米宽，菌块像食人花的嘴一样从地下伸出并合拢，随后沉回地下，只留凹坑（636）；又钻破土壤，扭曲着往外吐沙土碎石，土方快堆成小山（636、637）；
// 触须从土里钻出，战斗机翻滚着折断了两对前掠翼（636）；第 639 章巨口缩回，留下深不见底的坑，淡红色蔓藤从坑里冲出，缠成十数米高的塔，塔尖是一把座椅。
// 花瓣的片数、弯法、各处的具体尺寸，触须的位置，土堆的形状都是推测。
import { noise2, rng, smooth } from './noise.ts';
export type V3 = [number, number, number];
/** 点阵曲面 P[j][i]。正面朝 i 方向叉乘 j 方向 */
export type Grid = V3[][];
const PI = Math.PI, TAU = PI * 2, { sin, cos, sqrt, abs, min, max, hypot } = Math;

/** 孢子井在清泉市坐标系里的位置（原文只说在弹坑里、燃烧兵团落点正西约六百米，635） */
export const WELL = { x: -380, z: 18060 };
/** 量井口地面高度的点（清泉市坐标）：这里和井口中心一样高，又在塌坑够不着的地方。地面场景和剖面都从这里起算 */
export const BASE_AT: [number, number] = [WELL.x + 36, WELL.z + 110];
/** 巨口的三种样子：shut 收在地下合拢着，up 伸出地面张开，sunk 缩回深处瘫在坑底 */
export type MawState = 'shut' | 'up' | 'sunk';
export const mawAt = (ch: number): MawState => ch >= 639 ? 'sunk' : ch >= 636 ? 'up' : 'shut';
/** 消化室地面、贲门、喉道顶、井口往下的几处高度 */
export const Y = { floor: -150, cardia: -97, neck: -48 } as const;
export const PETALS = 7;

/** 沿折线的 Catmull-Rom 插值 */
export function along(P: number[][], t: number): number[] {
  const n = P.length - 1, q = min(n - 1e-6, max(0, t * n)), k = Math.floor(q), f = q - k, a = P[max(0, k - 1)], b = P[k], c = P[k + 1], d = P[min(n, k + 2)];
  return b.map((_, i) => .5 * (2 * b[i] + (c[i] - a[i]) * f + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * f * f + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * f * f * f));
}
/** 花瓣中线：[离轴距离, 高度]，从根到尖 */
const SPINE: Record<MawState, number[][]> = {
  shut: [[9, -48], [14.2, -41], [16.4, -33], [13.6, -24.5], [7.6, -18.5], [3.1, -15.4]],
  up: [[9.2, 2.6], [10.8, 7.4], [14.2, 12], [18.6, 14.6], [22.4, 13.6], [24.4, 9.4]],
  sunk: [[9.5, -98], [12.4, -92.6], [16.4, -91.2], [20, -94], [21.6, -99.5]],
};
/** 伸出地面时脖子是扭着的：y 高度上轴线偏开多少 */
export const bend = (s: MawState, y: number): [number, number] => s !== 'up' || y < -26 ? [0, 0] : [.0042 * (y + 26) ** 2, 1.1 * sin((y + 26) * .11)];
/** 第 k 片花瓣的里外两面。nu 是横向格数，nv 是纵向格数 */
export function petal(state: MawState, k: number, nu: number, nv: number): { inn: Grid; out: Grid } {
  const S = SPINE[state], up = state === 'up', a0 = k / PETALS * TAU + .16 * sin(k * 2.3), q = 1 + .11 * sin(k * 4.1 + 1), lift = up ? 2.2 * sin(k * 1.9 + .6) : 0, tw = state === 'shut' ? .42 : .1 * sin(k * 3.3), inn: Grid = [], out: Grid = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, [r0, y0] = along(S, t), [r1, y1] = along(S, min(1, t + .01)), [r2, y2] = along(S, max(0, t - .01)), l = hypot(r1 - r2, y1 - y2) || 1, or = (y1 - y2) / l, oy = -(r1 - r2) / l, r = r0 * (state === 'shut' ? 1 + (k % 2 ? .035 : -.03) : 1 + (q - 1) * t), tip = t > .52 ? sqrt(max(0, 1 - ((t - .52) / .48) ** 2.4)) : 1;
    const wa = max(.05, tip) * (state === 'shut' ? PI / PETALS * 1.26 : min(PI / PETALS * 1.24, (4.9 + 1.9 * sin(PI * min(1, t * 1.15))) / r)), A: V3[] = [], B: V3[] = [];
    for (let i = 0; i <= nu; i++) {
      const s = -1 + 2 * i / nu, e = abs(s), th = a0 + tw * t + s * wa, thick = (1.75 - 1.15 * t) * (1 - .86 * e ** 4) + .1, curl = -1.15 * e * e * (up ? .4 + t : .35) * (state === 'sunk' ? -.8 : 1), wave = .62 * sin(s * 6.5 + k * 2 + t * 10) * e ** 3 * (.3 + t);
      const rib = .3 * (1 - t * .7) * cos(s * 12.5) ** 2 + .2 * max(0, noise2(s * 5 + k * 9, t * 13, 71)) + .16 * noise2(s * 11 + k * 5, t * 31, 72), at = (off: number): V3 => { const R = r + or * off, y = y0 + oy * off + lift * t * t, [bx, bz] = bend(state, y); return [cos(th) * R + bx, y, sin(th) * R + bz]; };
      A.push(at(curl + wave - rib)); B.push(at(curl + wave + thick + .22 * noise2(s * 3 + k * 4, t * 9, 73)));
    }
    inn.push(A); out.push(B);
  }
  return { inn, out };
}
/** 花瓣边上一排往里弯的硬刺：每根从根到尖四个点 */
export function thorns(state: MawState, k: number, n = 8): V3[][] {
  const { inn, out } = petal(state, k, 8, 40), o: V3[][] = []; for (const e of [0, 8]) for (let i = 0; i < n; i++) { const j = 9 + Math.round((i + .5) / n * 28), a = inn[j][e], b = out[j][e], c = inn[j][4], d = inn[min(40, j + 3)][e], u = [0, 1, 2].map(q => (a[q] - c[q]) * .16 + (d[q] - a[q]) * .5), p = a.map((v, q) => (v + b[q]) / 2) as V3, L = 1 + .5 * sin(i * 2.1 + k), nrm = a.map((v, q) => v - b[q]), nl = hypot(...nrm) || 1; o.push([0, .35, .7, 1].map(t => p.map((v, q) => v + (u[q] * t + nrm[q] / nl * t * t * 1.5) * L) as V3)); }
  return o;
}
/** 环绕井轴的管壁：rad(角度, 高度) 是半径，y0 到 y1。inside 为真时正面朝轴 */
export function shaft(rad: (a: number, y: number) => number, y0: number, y1: number, n: number, m: number, state: MawState = 'shut'): Grid {
  return Array.from({ length: m + 1 }, (_, j) => { const y = y0 + (y1 - y0) * j / m, [bx, bz] = bend(state, y); return Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU, r = rad(a, y); return [cos(a) * r + bx, y, sin(a) * r + bz]; }); });
}
/** 喉道内壁：纵向褶皱加一圈圈的环肌 */
export const gullet = (a: number, y: number) => { const g = smooth(Y.cardia + 1, Y.cardia + 12, y), ring = .5 + .5 * sin(y * 1.45 + .5 * sin(a * 2)); return 3.1 + 5.3 * g + .75 * g * ring + .5 * cos(a * 9 + y * .06) * (.5 + .5 * g) + .4 * noise2(a * 3, y / 4, 74); };
/** 喉道外壁 */
export const hide = (a: number, y: number) => gullet(a, y) * .25 + 9 + .5 * sin(y * .9 + 1.7 * sin(a)) + .7 * noise2(cos(a) * 2.4 + 9, sin(a) * 2.4 + y / 7, 75) - 1.4 * (1 - smooth(Y.cardia, Y.cardia + 14, y));

/** 一根触须：从 p 出发，yaw 是水平朝向，pitch 是仰角，L 长度，r0 根部半径。wild 是弯曲的幅度，droop 是往下垂多少 */
export function tendril(p: V3, yaw: number, pitch: number, L: number, r0: number, seed: number, n = 14, wild = 1, droop = 0): { pts: V3[]; rad: number[] } {
  const r = rng(seed), f1 = 3 + r() * 3, f2 = 2.5 + r() * 3, s1 = r() * 6, s2 = r() * 6, h = (r() - .5) * 2.2, pts: V3[] = [p], rad = [r0]; let [x, y, z] = p;
  for (let i = 1; i <= n; i++) { const t = i / n, b = pitch + wild * (.75 * sin(t * f1 + s1) - .75 * sin(s1)) * t ** .5 - droop * t, a = yaw + wild * (.8 * (sin(t * f2 + s2) - sin(s2)) + h * t * t), d = L / n; x += cos(b) * cos(a) * d; y += sin(b) * d; z += cos(b) * sin(a) * d; pts.push([x, y, z]); rad.push(r0 * (1 - t) ** .72 * (1 + .07 * sin(i * 2.1)) + .012); }
  return { pts, rad };
}
/** 第 636–638 章破土而出的触须：离井的方位、距离、长度、根部半径。cut 是被机翼削断的那根 */
export const TENDRILS: { a: number; d: number; L: number; r: number; seed: number; yaw: number; cut?: boolean }[] = [
  { a: .35, d: 37, L: 27, r: 1.25, seed: 11, yaw: 3.3 }, { a: 1.2, d: 31, L: 19, r: .95, seed: 12, yaw: 4.6 }, { a: 1.95, d: 44, L: 31, r: 1.4, seed: 13, yaw: 5 }, { a: 2.7, d: 33, L: 22, r: 1.05, seed: 14, yaw: 5.7 }, { a: 3.35, d: 52, L: 25, r: 1.15, seed: 15, yaw: .4 }, { a: 4, d: 35, L: 17, r: .9, seed: 16, yaw: 1.2 },
  { a: 4.75, d: 47, L: 29, r: 1.3, seed: 17, yaw: 1.5 }, { a: 5.5, d: 33, L: 21, r: 1, seed: 18, yaw: 2.6 }, { a: 5.95, d: 58, L: 15, r: .85, seed: 19, yaw: 2.9 }, { a: .82, d: 74, L: 8, r: 1.1, seed: 20, yaw: 5.4, cut: true },
];
export const tendrilAt = (q: (typeof TENDRILS)[number], y = 0, n = 18) => tendril([cos(q.a) * q.d, y - 1.5, sin(q.a) * q.d], q.yaw, 1.45, q.L, q.r, q.seed, n, q.cut ? .5 : 1);

/** 吐出来的土方：离井 (x, z) 处比原地面高多少。东南侧被铲出一道坡（637），所以那里低一些 */
export function heap(x: number, z: number): number {
  const d = hypot(x, z), a = Math.atan2(z, x); if (d > 62) return 0; const lobe = .66 + .3 * sin(a * 1 + 2.4) + .16 * sin(a * 3 + 1) + .1 * sin(a * 5), far = 45 + 9 * sin(a * 2 + 1.1) + 4 * sin(a * 5 + 2), ramp = 1 - .55 * Math.exp(-(((a - .78 + PI * 3) % TAU - PI) ** 2) / .05);
  return 8.6 * lobe * ramp * smooth(9.5, 18.5, d) * (1 - smooth(19, far, d)) * (1 + .16 * noise2(x / 6, z / 6, 76)) + .5 * noise2(x / 3.1, z / 3.1, 77) * smooth(9.5, 14, d) * (1 - smooth(34, far + 4, d));
}
/** 塌坑和井：离井 d 米处的地面比原来高多少（负数是低）。635 及以前井底就是合拢的巨口；639 起是巨口缩回以后留下的深坑，坑底是瘫下去的花瓣 */
export const DROP = { well: { R: 13, D: 18.5 }, pit: { R: 44, D: 96 } } as const;
export const drop = (d: number, o: { R: number; D: number }) => -o.D * (1 - smooth(o.R * .55, o.R, d)) + o.R * .1 * smooth(o.R * 2.4, o.R, d) * (d < o.R * 2.4 ? 1 : 0);

/** 菌塔：一根根淡红色藤蔓从坑底拧着往上，到塔尖散开编成座椅。y0 是从哪个高度画起 */
export const SEAT = 12.4;
export function tower(y0: number = Y.floor, n = 46): { pts: V3[]; rad: number[] }[] {
  const o: { pts: V3[]; rad: number[] }[] = []; for (let k = 0; k < 11; k++) {
    const r = rng(300 + k), a0 = k / 11 * TAU + r() * .3, w = k < 7 ? 1 : .55, dir = k % 3 ? 1 : -1, turn = (.05 + .03 * r()) * dir, wide = k < 7 ? 1 : 1.25, pts: V3[] = [], rad: number[] = [], top = SEAT - .5 - r() * .5;
    for (let i = 0; i <= n; i++) { const t = i / n, y = y0 + (top - y0) * (1 - (1 - t) ** 1.5), up = smooth(-104, -8, y), R = (5.5 * (1 - smooth(-150, -108, y)) + 5.4 * (1 - up) ** 1.3 + 1.55 - .55 * smooth(-4, 9, y) + .9 * smooth(8.6, SEAT, y)) * wide * (1 + .12 * sin(y * .21 + k * 2)), a = a0 + turn * (y + 150) + .5 * sin(y * .11 + k); pts.push([cos(a) * R, y, sin(a) * R]); rad.push(w * (.34 + .55 * (1 - up) + .2 * (1 - smooth(-20, 6, y))) * (1 + .06 * sin(y * 1.7 + k))); } o.push({ pts, rad });
  }
  return o;
}
/** 塔尖的座椅：细藤编成的座面、扶手和扇形靠背，正面朝 +x */
export function throne(): { pts: V3[]; rad: number[] }[] {
  const o: { pts: V3[]; rad: number[] }[] = [], add = (pts: number[][], r: number, tip = .4) => o.push({ pts: Array.from({ length: 13 }, (_, i) => along(pts, i / 12) as V3), rad: Array.from({ length: 13 }, (_, i) => r * (1 - (1 - tip) * i / 12)) }), S = SEAT;
  for (let i = 0; i < 9; i++) { const z = -.92 + i * .23; add([[1, S - .3, z * .8], [.8, S + .02, z], [0, S - .06 + .03 * (i % 2), z], [-.75, S + .02, z], [-1, S + .3, z]], .085, .9); } for (let i = 0; i < 6; i++) { const x = -.7 + i * .29; add([[x, S - .1, -1.05], [x + .04, S + .06 * (i % 2 ? 1 : -1), 0], [x, S - .1, 1.05]], .07, 1); }
  for (const s of [-1, 1]) { add([[.7, S - 1.2, s * .7], [.98, S - .2, s * 1.05], [.95, S + .62, s * 1.08], [.3, S + .78, s * 1.12], [-.5, S + .7, s * 1.06], [-1, S + .95, s * .9]], .13, .7); add([[.2, S - .9, s * .9], [.35, S + .1, s * 1.12], [.2, S + .74, s * 1.12]], .09, .8); add([[-.4, S - .9, s * .9], [-.3, S + .1, s * 1.14], [-.42, S + .7, s * 1.08]], .09, .8); }
  for (let i = 0; i < 11; i++) { const u = (i - 5) / 5, h = 3.5 - 1.7 * u * u + .25 * sin(i * 2.7); add([[-.7, S - .8, u * .6], [-1, S + .3, u * .95], [-1.22, S + h * .55, u * 1.3], [-1.3 - .25 * abs(u), S + h * .85, u * 1.62], [-1.05 - .2 * abs(u), S + h, u * 1.9]], .12, .12); } for (const [h, w] of [[.7, 1.05], [1.35, 1.28], [1.95, 1.3]]) add([[-.95, S + h - .1, -w], [-1.2, S + h, -w * .5], [-1.24, S + h + .08, 0], [-1.2, S + h, w * .5], [-.95, S + h - .1, w]], .065, 1);
  return o;
}

/** 凌云战斗机削掉机翼以后剩下的机身：不锈钢外壳，机头朝 +x，[离机头的距离, 半径, 中线高度]。外形和尺寸是推测，原文只写了不锈钢、前掠翼、四五吨重 */
export const HULL_JET: [number, number, number][] = [[0, .03, -.06], [.5, .2, -.03], [1.2, .39, 0], [2.1, .55, .04], [3.2, .68, .08], [4.6, .77, .08], [6.2, .79, .05], [7.8, .74, .04], [9, .62, .04], [9.7, .52, .04]];
/** 座舱盖：[离机头的距离, 半宽, 顶高] */
export const CANOPY: [number, number, number][] = [[1.75, .02, .5], [2.15, .26, .78], [2.7, .37, .97], [3.3, .38, 1.02], [3.9, .32, .96], [4.5, .16, .86], [4.8, .02, .8]];
/** 前掠翼的平面轮廓：[顺机身方向（朝机头为正）, 往外]，翼根在 0 */
export const WING: [number, number][] = [[-1.5, 0], [1.1, 0], [3.1, 4.3], [2.3, 4.45]];
/** 第 636 章战机坠地后机身的位置和朝向，断翼散落的地方，翻滚划出的沟 */
export const WRECK = { x: 27, z: 27, yaw: 2.5, roll: .5, trail: [[104, 78], [86, 66], [66, 51], [46, 38], [31, 29]] as [number, number][], wings: [[91, 74, .8, 0], [73, 49, 3.4, 1], [58, 57, 5.1, 0], [40, 26, 1.9, 1]] as [number, number, number, number][] };
