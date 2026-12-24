// 几座地标的轮廓：外观（marks/*.ts）和整栋楼剖面（src/vaults/lx/*.spec.ts）共用，两边对得上。只放数据和算式，不引用任何建模代码。坐标是每座楼自己的 (s, t)，正门朝 +t。
type P = [number, number];

// ───────── 云间大学 ─────────
/** 六本“书”：左边、右边、t 的中心和半深、底、顶。右边对齐，留给电梯；左边参差 */
export const UNI: [number, number, number, number, number, number][] = [[-106, 78, -32, 52, 62, 282], [-48, 78, -18, 46, 298, 436], [-66, 78, -40, 46, 456, 640], [-132, 78, -22, 41, 654, 830], [-58, 78, -46, 42, 842, 966], [-94, 78, -36, 39, 982, 1180]];
/** 空中操场：台面高、中心、半长半宽 */ export const FIELD = { y: 446, s: -112, t: -28, a: 60, b: 44 };
/** 一本书的平面：前六个点是右边两只小圆角，后面 n+1 个点是左端鼓起来的书脊。d 是往外放多少 */
export const page = ([s0, s1, t, b]: readonly [number, number, number, number, ...unknown[]], n: number, d = 0): P[] => { const o: P[] = [], arc = (s: number, z: number, a: number, r: number, a0: number, w: number, k: number) => { for (let i = 0; i <= k; i++) { const u = a0 + w * i / k; o.push([s + Math.cos(u) * a, z + Math.sin(u) * r]); } }, h = Math.PI / 2, r = 6 + d; arc(s1 - 6, t - b + 6, r, r, -h, h, 2); arc(s1 - 6, t + b - 6, r, r, 0, h, 2); arc(s0 + 18, t, 18 + d, b + d, h, Math.PI, n); return o; };
/** 观景电梯：三根导轨的中心 */ export const LIFT = 85, TUBES = [-50, -32, -14];

// ───────── 如月集团 ─────────
/** 半长、半厚；楼头挖掉的大圆弧（圆心和半径）；两头的楼顶高度 */ export const RUYUE = { A: 52, B: 15, CUT: { s: 10, y: 1040, R: 56 }, TOP: [1064, 1000] };
/** s 处的楼顶高度 */ export const lid = (s: number) => { const { A, CUT, TOP } = RUYUE, h = TOP[0] + (TOP[1] - TOP[0]) * (s + A) / (2 * A), d = s - CUT.s; return Math.abs(d) < CUT.R ? Math.min(h, CUT.y - Math.sqrt(CUT.R ** 2 - d * d)) : Math.min(h, 1039); };
/** s 处的半厚 */ export const thick = (s: number) => RUYUE.B * (.42 + .58 * Math.sqrt(Math.max(0, 1 - (s / RUYUE.A) ** 2)));
/** 楼身上重复的月弧：[弧底的高度, 半径] */ export const MOONS = [1, 2, 3, 4, 5].map(k => [RUYUE.CUT.y - 56 - k * 158, 56 + k * 9] as const);

// ───────── 核心区宴会厅 ─────────
/** 楼身从 y0 到 y1；宴会厅楼面 fl；穹顶的中心 t、半长、半宽、高（底下还有 9 米直墙）；顶层露台往外挑 out 米 */ export const BALL = { y0: 28, y1: 262, fl: 268, t: 2, a: 58, b: 47, h: 33, wall: 9, out: 13 };
/** 楼身在 k（0 到底、1 到顶）处的平面：两头略尖的椭圆，越往上越大 */ export const ballBody = (k: number, d = 0, n = 28): P[] => { const a = 56 + 10 * k ** 3 + d, b = 48 + 9 * k ** 3 + d; return Array.from({ length: n }, (_, i) => { const w = (i + .5) / n * 6.283185, C = Math.cos(w), D = Math.sin(w), q = (Math.abs(C) ** 1.25 + Math.abs(D) ** 1.25) ** -.8; return [C * a * q, D * b * q]; }); };

// ───────── 云海豪宅 ─────────
/** 底座半宽、半深、高；矮塔和高塔的高度、尖顶高；塔中心离中线、塔的半宽和半深（底下和顶上）；四座连桥的底面标高、层高、半长、半宽。原点在两座塔正中 */
export const VILLA = { t: -14, a: 46, b: 38, base: 52.8, foot: 62.4, low: 748.8, high: 940.8, tip: 41.34, x0: 24.38, x1: 23, a0: 19.78, a1: 14.61, b0: 34.96, b1: 25.83, bridge: [148.8, 278.4, 412.8, 542.4], bh: 9.6, ba: 18.4, bb: 9.88 } as const;
/** 高塔 e=1、矮塔 e=−1 在 y 米高处的中心和半宽、半深 */
export const villaSec = (e: number, y: number) => { const V = VILLA, t = Math.min(1, Math.max(0, (y - V.base) / ((e > 0 ? V.high : V.low) - V.base))), m = (p: number, q: number) => p + (q - p) * t; return { x: e * m(V.x0, V.x1), a: m(V.a0, V.a1), b: m(V.b0, V.b1) }; };
/** 高塔顶上那一户的四片露台：楼面标高、朝向（从 +s 往 +t 转）、挑出多长、半宽、用途。绕着塔转上去 */
export interface Petal { y: number; w: number; L: number; W: number; k: 'pad' | 'pool' | 'garden' | 'suite' }
export const PETALS: Petal[] = [{ y: 893.2, w: -Math.PI / 2, L: 29, W: 14, k: 'pad' }, { y: 907.2, w: Math.PI, L: 28, W: 17, k: 'pool' }, { y: 921.6, w: Math.PI / 2, L: 28, W: 14, k: 'garden' }, { y: 934.2, w: 0, L: 22, W: 16, k: 'suite' }];
/** 云台伸向矮塔那边的平台 */ export const DECK: Petal = { y: VILLA.low, w: Math.PI, L: 15, W: 13, k: 'suite' };
/** 露台连着的那面墙离塔中心多远 */ export const petalFace = (q: Petal) => { const s = villaSec(1, q.y); return Math.abs(Math.cos(q.w)) > .5 ? s.a : s.b; };
/** 露台的平面：+u 朝外，v 是横向，原点在塔中心。d 往外放多少，u0 从离墙多远的地方开始，k 是往根部缩到几成（板底用） */
export const petal = (q: Petal, n: number, d = 0, u0 = -1, k = 1): P[] => { const f = petalFace(q), r = q.W + d, c = f + q.L - q.W, o: P[] = []; for (let i = 0; i <= n; i++) { const g = -Math.PI / 2 + Math.PI * i / n; o.push([c + Math.cos(g) * r, Math.sin(g) * r]); } const w = u0 > 0 ? r : r * .74; o.push([f + u0, w], [f + u0, -w]); return o.map(([u, v]) => [f - 1 + (u - f + 1) * k, v * (.5 + .5 * k)]); };
