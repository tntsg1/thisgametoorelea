// 确定性噪声与随机数。Worker 和主线程结果必须逐位一致，所以只用整数哈希，不用 Math.random。
export function hash3(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
/** 三维值噪声，返回 -1..1。八个角的哈希就地展开成整数加法：函数每返回一次小数都要在堆上装箱，城市线程一个视角要调几千万次。结果与逐角调 hash3 逐位相同 */
export function noise3(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), I = 374761393, J = 668265263, K = 2147483647, M = 1274126177, D = 4294967296; let a = x - X, b = y - Y, c = z - Z;
  a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); c = c * c * c * (c * (c * 6 - 15) + 10);
  let q = Math.imul(X, I) + Math.imul(Y, J) + Math.imul(Z, K) | 0, h = Math.imul(q ^ q >>> 13, M); const n0 = ((h ^ h >>> 16) >>> 0) / D; q = q + I | 0; h = Math.imul(q ^ q >>> 13, M); const n1 = ((h ^ h >>> 16) >>> 0) / D; q = q + J | 0; h = Math.imul(q ^ q >>> 13, M); const n3 = ((h ^ h >>> 16) >>> 0) / D; q = q - I | 0; h = Math.imul(q ^ q >>> 13, M); const n2 = ((h ^ h >>> 16) >>> 0) / D;
  q = q + K | 0; h = Math.imul(q ^ q >>> 13, M); const n6 = ((h ^ h >>> 16) >>> 0) / D; q = q + I | 0; h = Math.imul(q ^ q >>> 13, M); const n7 = ((h ^ h >>> 16) >>> 0) / D; q = q - J | 0; h = Math.imul(q ^ q >>> 13, M); const n5 = ((h ^ h >>> 16) >>> 0) / D; q = q - I | 0; h = Math.imul(q ^ q >>> 13, M); const n4 = ((h ^ h >>> 16) >>> 0) / D;
  const e0 = n0 + (n1 - n0) * a, e1 = n2 + (n3 - n2) * a, e2 = n4 + (n5 - n4) * a, e3 = n6 + (n7 - n6) * a, f0 = e0 + (e1 - e0) * b, f1 = e2 + (e3 - e2) * b; return (f0 + (f1 - f0) * c) * 2 - 1;
}
export const noise2 = (x: number, y: number, seed = 0) => noise3(x, y, seed * 17.31 + .5);
/** 带种子的随机数发生器（mulberry32） */
export function rng(seed: number | string): () => number {
  let s = 0; if (typeof seed === 'string') { for (let i = 0; i < seed.length; i++) s = Math.imul(s ^ seed.charCodeAt(i), 16777619) | 0; } else s = seed | 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ── 带解析导数的梯度噪声（地形专用）。结果写进 G，避免每次分配对象。
const GX = new Float64Array([1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 1, -1, 0, 0]), GY = new Float64Array([1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, 1, -1, -1]), GZ = new Float64Array([0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1, 0, 0, 1, -1]);
const P1 = 374761393, P2 = 668265263, P3 = 1440662683;
/** 32 位整数哈希 */
export const ihash = (x: number, y: number, z: number): number => { let h = Math.imul(x, P1) + Math.imul(y, P2) + Math.imul(z, P3) | 0; h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); return h ^ h >>> 13; };
/** gnoise3 的输出：v 为值（约 -1..1），x y z 为对坐标的偏导 */
export const G = { v: 0, x: 0, y: 0, z: 0 };
export function gnoise3(x: number, y: number, z: number): void {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, a1 = a - 1, b1 = b - 1, c1 = c - 1;
  const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10);
  const du = 30 * a * a * a1 * a1, dv = 30 * b * b * b1 * b1, dw = 30 * c * c * c1 * c1;
  const A = Math.imul(X, P1), BB = Math.imul(Y, P2), CC = Math.imul(Z, P3), M = 0x2c1b3c6d; let q = A + BB + CC | 0; const h0 = Math.imul(q ^ q >>> 15, M) >>> 28; q = q + P1 | 0; const h1 = Math.imul(q ^ q >>> 15, M) >>> 28; q = q + P2 | 0; const h3 = Math.imul(q ^ q >>> 15, M) >>> 28; q = q - P1 | 0; const h2 = Math.imul(q ^ q >>> 15, M) >>> 28;
  q = q + P3 | 0; const h6 = Math.imul(q ^ q >>> 15, M) >>> 28; q = q + P1 | 0; const h7 = Math.imul(q ^ q >>> 15, M) >>> 28; q = q - P2 | 0; const h5 = Math.imul(q ^ q >>> 15, M) >>> 28; q = q - P1 | 0; const h4 = Math.imul(q ^ q >>> 15, M) >>> 28;
  const n0 = GX[h0] * a + GY[h0] * b + GZ[h0] * c, n1 = GX[h1] * a1 + GY[h1] * b + GZ[h1] * c, n2 = GX[h2] * a + GY[h2] * b1 + GZ[h2] * c, n3 = GX[h3] * a1 + GY[h3] * b1 + GZ[h3] * c;
  const n4 = GX[h4] * a + GY[h4] * b + GZ[h4] * c1, n5 = GX[h5] * a1 + GY[h5] * b + GZ[h5] * c1, n6 = GX[h6] * a + GY[h6] * b1 + GZ[h6] * c1, n7 = GX[h7] * a1 + GY[h7] * b1 + GZ[h7] * c1;
  const u1 = 1 - u, v1 = 1 - v, w1 = 1 - w, w0 = u1 * v1 * w1, wa = u * v1 * w1, wb = u1 * v * w1, wc = u * v * w1, wd = u1 * v1 * w, we = u * v1 * w, wf = u1 * v * w, wg = u * v * w;
  G.v = w0 * n0 + wa * n1 + wb * n2 + wc * n3 + wd * n4 + we * n5 + wf * n6 + wg * n7;
  G.x = w0 * GX[h0] + wa * GX[h1] + wb * GX[h2] + wc * GX[h3] + wd * GX[h4] + we * GX[h5] + wf * GX[h6] + wg * GX[h7] + du * ((n1 - n0) * v1 * w1 + (n3 - n2) * v * w1 + (n5 - n4) * v1 * w + (n7 - n6) * v * w);
  G.y = w0 * GY[h0] + wa * GY[h1] + wb * GY[h2] + wc * GY[h3] + wd * GY[h4] + we * GY[h5] + wf * GY[h6] + wg * GY[h7] + dv * ((n2 - n0) * u1 * w1 + (n3 - n1) * u * w1 + (n6 - n4) * u1 * w + (n7 - n5) * u * w);
  G.z = w0 * GZ[h0] + wa * GZ[h1] + wb * GZ[h2] + wc * GZ[h3] + wd * GZ[h4] + we * GZ[h5] + wf * GZ[h6] + wg * GZ[h7] + dw * ((n4 - n0) * u1 * v1 + (n5 - n1) * u * v1 + (n6 - n2) * u1 * v + (n7 - n3) * u * v);
}
