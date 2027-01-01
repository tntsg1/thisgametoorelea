// 夜里从高处看：楼和楼之间的街面被路灯、招牌照亮。远处不逐盏算光，按灯的位置摊成一张底图，贴着地面画一层（楼会挡住它）。
/** 底图边长（格）、覆盖的半宽（米）、地面格网每边的点数 */
export const N = 288, HALF = 5760, G = 49;
export interface Haze { rgb: Uint8Array; y: Float32Array }
/** pts 每八个数一盏灯（见 lights.ts）；cx、cz 是城的中心 */
export function haze(pts: number[], cx: number, cz: number, ground: (x: number, z: number) => number): Haze {
  const f = new Float32Array(N * N * 3), S = 2 * HALF / N; for (let i = 0; i < pts.length; i += 8) {
    const k = pts[i + 7], I = k === 0 ? 5.5 : k === 1 ? pts[i + 3] * .16 : Math.min(60, pts[i + 3]) * .22, u = (pts[i] - cx + HALF) / S - .5, v = (pts[i + 2] - cz + HALF) / S - .5, a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b;
    for (let e = 0; e < 4; e++) { const x = a + (e & 1), z = b + (e >> 1); if (x < 0 || z < 0 || x >= N || z >= N) continue; const w = I * (e & 1 ? p : 1 - p) * (e >> 1 ? q : 1 - q), j = (z * N + x) * 3; for (let c = 0; c < 3; c++) f[j + c] += w * (k === 2 ? .45 * pts[i + 4 + c] + .25 : pts[i + 4 + c]); }
  }
  const rgb = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const m = Math.max(f[i * 3], f[i * 3 + 1], f[i * 3 + 2], 1e-6), k = 255 * Math.sqrt(m / (m + 14)); for (let c = 0; c < 3; c++) rgb[i * 4 + c] = f[i * 3 + c] / m * k; rgb[i * 4 + 3] = 255; }
  const y = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) y[j * G + i] = ground(cx - HALF + 2 * HALF * i / (G - 1), cz - HALF + 2 * HALF * j / (G - 1)); return { rgb, y };
}
