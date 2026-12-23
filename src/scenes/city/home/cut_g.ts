// 百货大楼门前下地库的坡道（120）。只有数据，地形和模型都用它。
import type { P } from '../poly.ts';

/** 大楼的中心和朝向：-t 是门面，朝西南 */
export const STORE: P = [62, -4076], STORE_A = Math.PI * 1.25;
/** 坡道：中线在 s 处，从 t0 降到 t1，再平着伸进楼底到 t2；半宽 b，深 d */
export const GARAGE = { s: -27.3, t0: -34, t1: -14.5, t2: -8, b: 2.4, d: 3.5 };
const c = Math.cos(STORE_A), k = Math.sin(STORE_A);
export const garageAt = (): P => { const s = GARAGE.s, t = (GARAGE.t0 + GARAGE.t2) / 2; return [STORE[0] + c * s - k * t, STORE[1] + k * s + c * t]; };
/** 台地上给坡道留的洞 */
export const garageHole = (): P[] => { const { s, t0, t1, b } = GARAGE; return ([[-b - .3, t0 - .5], [b + .3, t0 - .5], [b + .3, t1 + .7], [-b - .3, t1 + .7]] as P[]).map(([u, t]) => [STORE[0] + c * (s + u) - k * t, STORE[1] + k * (s + u) + c * t]); };
export const garageDepth = (t: number) => GARAGE.d * Math.max(0, Math.min(1, (t - GARAGE.t0) / (GARAGE.t1 - GARAGE.t0)));
export const garageCut = (x: number, z: number) => { const dx = x - STORE[0], dz = z - STORE[1], s = dx * c + dz * k, t = -dx * k + dz * c, e = Math.max(Math.abs(s - GARAGE.s) - GARAGE.b, t - GARAGE.t2), D = garageDepth(t); return e > 1.8 || D < .12 ? 0 : (D + .4) * Math.min(1, (1.8 - e) / 1.6); };
