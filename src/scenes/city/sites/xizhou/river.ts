// 西洲一带的天水和天水支流。底图里的河道从城南穿过、水位还会倒着爬坡，和原文“天水在城北”“支流在城北、对岸是荒山”不符（329、342、405、416），所以改走这里的线。
// 坐标是 xizhou: 的米，x 向东、z 向南。world/rivers.json 由 tools/xizhou/cli.mjs river 用这份数据改写，地形 patch 也读同一份，两边不会错开。
import type { P } from '../../poly.ts';
import { site } from '../../../../shared/geo.ts';
import { G, gnoise3 } from '../../../../shared/noise.ts';
import { WARP_IN } from '../../../../shared/terrain.ts';

export const SITE = 'xizhou:';
/** 天水主河道：从西边平原折向北，穿过群山成峡谷，再回到原来的线上 */
export const MAIN: P[] = [[-36200, -22600], [-33000, -23500], [-29500, -24200], [-26000, -24500], [-22000, -24300], [-18000, -23800], [-14000, -23100], [-10000, -22300], [-7000, -21700], [-3998, -21293], [0, -20800], [3500, -20400], [7000, -20000], [10000, -19500], [13500, -18200], [17000, -16500], [20000, -14500], [23000, -12000], [25800, -9300], [28000, -6500], [29900, -3600], [31500, -500], [33500, 2700], [35500, 6000], [38200, 9200], [41360, 12142]];
export const MAIN_LV: P = [465.8, 458.5];
/** 天水支流（西洲段）：在西边平原从天水分出，经西洲北面，在东边汇回（分出和汇回的位置是推测；雨季最窄处也有一公里宽，405） */
export const TRIB: P[] = [[-37000, -21900], [-35200, -19700], [-33200, -17900], [-31000, -16000], [-28300, -13900], [-25200, -12700], [-22000, -12450], [-19000, -12150], [-16000, -11500], [-13500, -10900], [-11200, -10550], [-9000, -10150], [-6500, -10350], [-4000, -10650], [-1700, -10550], [700, -9650], [3000, -9950], [5800, -10100], [8800, -10050], [11800, -9950], [14800, -9950], [17800, -10350], [20500, -10850], [23200, -11300]];
export const TRIB_LV: P = [465.2, 460.6], TRIB_HW = 560;
const ease = (p: P[]) => { let q = p.map(e => [...e] as P); for (let k = 0; k < 3; k++) q = q.map((e, i) => i && i < q.length - 1 ? [e[0] * .5 + (q[i - 1][0] + q[i + 1][0]) * .25, e[1] * .5 + (q[i - 1][1] + q[i + 1][1]) * .25] : e); return q; };
const line = ease(TRIB), N = line.length - 1;
/** 与引擎取河道时相同的扭曲（src/shared/terrain.ts 第 1 步），河弯才和引擎画的那一段接得上 */
const F = site(SITE), V: [number, number, number] = [0, 0, 0], Q: [number, number, number] = [0, 0, 0];
function warp(x: number, z: number) { F.dir(x, z, V); const R = 6371000, px = V[0] * R, py = V[1] * R, pz = V[2] * R; let wx = 0, wy = 0, wz = 0; for (let i = 0, wl = 5200, a = 520 * WARP_IN; i < 3; i++, wl *= .29, a *= .3) { const k = 1 / wl; gnoise3(px * k + 31.7, py * k + 11.3, pz * k - 7.9); wx += G.x * a; wy += G.y * a; wz += G.z * a; } V[0] = px + wx; V[1] = py + wy; V[2] = pz + wz; F.toLocal(V, Q); }
export const TR = { d: 1e9, lv: 0, /** 沿河的进度 0–1 */ t: 0, /** 在北岸一侧 */ north: false };
/** 到支流水边的距离（负数在水里），结果写进 TR。离得远时返回 false */
export function trib(x: number, z: number): boolean {
  if (z > -6200 || z < -17000 && x > -24000 || x > 24000 || x < -37000) return false; warp(x, z); const X = Q[0], Z = Q[2]; let m = 1e18, t = 0;
  for (let i = 0; i < N; i++) { const a = line[i], b = line[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], dx = X - a[0], dz = Z - a[1], k = Math.max(0, Math.min(1, (dx * ex + dz * ez) / (ex * ex + ez * ez))), fx = dx - ex * k, fz = dz - ez * k, d = fx * fx + fz * fz; if (d < m) { m = d; t = (i + k) / N; TR.north = ex * dz - ez * dx < 0; } }
  TR.d = Math.sqrt(m) - TRIB_HW; TR.t = t; TR.lv = TRIB_LV[0] + (TRIB_LV[1] - TRIB_LV[0]) * t - 1.5; /* 引擎的水面比给定水位低 1.5 米 */ return true;
}
