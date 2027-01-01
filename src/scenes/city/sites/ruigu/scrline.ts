// 防沙屏的走线：从北边山脚到南郊，横过走廊，约十公里长。只有算术，不引别的规划文件，地面和场地都从这里取。
// 依据：沙漠的边界一直在移动（373），隔壁省沙尘暴很多（418、426、432、435），瑞谷市是南部走廊的西大门（375、382）。屏本身是推测。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';

/** 每一千米一个控制点的 x，z 从 −6000 到 5000 */
const KX = [-4640, -4800, -4985, -4960, -4870, -4930, -5000, -4960, -4800, -4740, -4850, -5010], Z0 = -6000, DZ = 1000;
export const ZN = -5850, ZS = 4900;
export function lineX(z: number): number {
  const u = clamp((z - Z0) / DZ, 0, KX.length - 1.0001), i = Math.floor(u), f = u - i, q = (k: number) => KX[Math.max(0, Math.min(KX.length - 1, k))], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2);
  return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}
const slope = (z: number) => (lineX(z + 4) - lineX(z - 4)) / 8;
/** 门洞：铁路（517）、河、省道、南一路。hw 是两边立柱中心到路中的距离 */
export type GateKind = 'rail' | 'river' | 'main' | 'south';
export const GATES: { id: GateKind; z: number; hw: number }[] = [{ id: 'rail', z: -5164, hw: 45 }, { id: 'river', z: -3382, hw: 56 }, { id: 'main', z: -458, hw: 50 }, { id: 'south', z: 1212, hw: 46 }];
/** 塌掉的三段：绕城路（422）从北边这段穿过 */
export const FALLS: { z: number; r: number }[] = [{ z: -3930, r: 250 }, { z: 655, r: 215 }, { z: 3060, r: 430 }];
/** 小街从肋骨之间穿过，肋骨不能立在路上 */
const LANES = [-2165, -1133, 376];
/** 塌的程度：0 完好，1 全塌 */
export const fallen = (z: number): number => { let d = 0; for (const f of FALLS) d = Math.max(d, 1 - smooth(f.r * .78, f.r * 1.3, Math.abs(z - f.z))); return d; };
/** 屏的高度：省道大门两边最高，往两头的山脚和旷野矮下去 */
export const highAt = (z: number): number => 94 + 72 * Math.exp(-(((z + 440) / 2700) ** 2)) + 6 * Math.sin(z / 640);

export interface Rib { i: number; x: number; z: number; /** 走向（南） */ a: number; H: number; /** 断在多高，没断等于 H */ top: number; gate?: GateKind; /** 这根到下一根之间是门洞 */ span?: GateKind }
const hash = (i: number, k: number): number => { let h = (i * 73856093 ^ (k + 3) * 19349663) >>> 0; h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) >>> 0; return ((h ^ h >>> 13) >>> 0) / 4294967296; };
export const rnd = hash;
export const RIBS: Rib[] = (() => {
  const o: Rib[] = [], put = (z: number, gate?: GateKind, span?: GateKind) => { const i = o.length, H = highAt(z), d = gate ? 0 : fallen(z), h = hash(i, 1); o.push({ i, x: lineX(z), z, a: Math.atan2(1, slope(z)), H, top: d > .5 ? H * (.07 + .3 * h * h) : d > .12 ? H * (.5 + .3 * h) : h < .035 && !gate ? H * .74 : H, gate, span }); };
  let z = ZN; for (const g of [...GATES, undefined]) {
    const end = g ? g.z - g.hw : ZS, n = Math.max(1, Math.round((end - z) / 72)); for (let k = g === GATES[0] ? 0 : 1; k < n; k++) { let q = z + (end - z) * k / n; for (const l of LANES) if (Math.abs(q - l) < 16) q = l + (q < l ? -17 : 17); if (Math.abs(q + 3930) < 30) q = -3930 + (q < -3930 ? -34 : 34); put(q); }
    if (!g) { put(end); break; } put(g.z - g.hw, g.id, g.id); put(g.z + g.hw, g.id); z = g.z + g.hw;
  }
  return o;
})();

/** 离屏的中线多远：正数在西边（迎风面），负数在城里这边。很远的返回 1e4 */
export function offAt(x: number, z: number): number { if (x < -5330 || x > -4480 || z < ZN - 90 || z > ZS + 90) return 1e4; const k = slope(z); return (lineX(z) - x) / Math.hypot(1, k); }
/** 通用的楼不许盖进来的地方：脚下一条带子，塌口那边再宽一些 */
export function clearAt(x: number, z: number, m: number): boolean { const t = offAt(x, z); return t < 1e3 && t < 64 + m + (GATES.some(g => (g.id === 'main' || g.id === 'south') && z > g.z + 40 && z < g.z + 190) ? 42 : 0) && t > -72 - m - 62 * fallen(z); }
/** 迎风面堆起来的沙，和风从屏脚下刮出来的一道浅沟。路口、河边、两头不堆 */
export function duneAt(x: number, z: number): number {
  const t = offAt(x, z); if (t < -30 || t > 96) return 0; let k = smooth(0, 120, z - ZN) * smooth(0, 120, ZS - z); for (const g of GATES) k *= smooth(g.hw - 8, g.hw + 46, Math.abs(z - g.z)); for (const l of [...LANES, -3930]) k *= smooth(10, 46, Math.abs(z - l)); if (k <= 0) return 0;
  const n = noise2(x / 90, z / 90, 71), h = 4.6 + 2.6 * noise2(z / 210, 3.7, 72), up = smooth(20, 42 + 6 * n, t) * (1 - smooth(50 + 10 * n, 94, t)); return k * (h * up * (1 + .25 * n) - .9 * smooth(-28, -6, t) * (1 - smooth(8, 24, t)));
}
/** 世界坐标换成某根肋骨的局部坐标 */
export const local = (r: Rib, x: number, z: number): P => { const c = Math.cos(r.a), d = Math.sin(r.a); return [(x - r.x) * c + (z - r.z) * d, (z - r.z) * c - (x - r.x) * d]; };
