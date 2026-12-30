// 清泉市的楼高和菌毯分布
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { CENTER, sdRing4 } from '../../plan.ts';
import { rootAt } from './roots.ts';

/** 战前楼高（米）。第 85、264、382 章：四环内最矮的也基本在六百米以上，往市中心普遍过千米；外围数百米。
 *  节奏：大多数楼贴着本地基准，七分之一左右是成簇的超高楼，簇与簇之间留出低谷 */
export function heightAt(x: number, z: number, belt: number, r: () => number): number {
  const d = Math.hypot(x - CENTER[0], z - CENTER[1]), n = noise2(x / 1700, z / 1700, 61), m = noise2(x / 560, z / 560, 62), t = r(), k = smooth(.1, .75, n + m * .4), sup = t > .93 - .2 * k, u = r();
  if (belt <= 2) { const b = mix(980, 720, smooth(2200, 6400, d)); return sup ? b * (1.28 + .42 * u) + 120 * k : b * (.72 + .36 * u) + 190 * n + 70 * m; }
  if (belt === 3) { const b = mix(800, 640, smooth(5800, 10800, d)); return sup ? b * (1.3 + .36 * u) : b * (.84 + .26 * u) + 130 * n + 50 * m; }
  if (belt === 4) return sup && k > .2 ? 780 + 260 * u : 575 + 120 * u * u + 110 * Math.max(0, n) + (1 - smooth(9500, 13500, d)) * 60 + 40 * m;
  if (belt === 5) { const e = 1 - smooth(-200, 2900, sdRing4(x, z) + 900 * n); return sup ? 330 + 300 * u + 120 * e : clamp(135 + 200 * n + 130 * m + 160 * u * u + 290 * e * (.55 + .6 * u), 42, 600); } // 四环外先是几百米的缓坡，再落到普通城区
  const o = clamp(1 - (d - 14300) / 5200); return 34 + 62 * u + 150 * o * clamp(.35 + n + m * .5) + (t > .93 ? 190 * o : 0);
}
/** 菌毯覆盖程度：以市中心为根，沿西北、东北、南三个方向伸出，不越过二环太多（633、635） */
export const hiveAt = (x: number, z: number): number => Math.max(mat(x, z), rootAt(x, z));
function mat(x: number, z: number): number { const dx = x - CENTER[0], dz = z - CENTER[1], r = Math.hypot(dx, dz), a = Math.atan2(dz, dx), L = 5000 + 1300 * Math.cos(a + 2.2) + 900 * Math.cos(3 * a + .8) + 1100 * noise2(x / 1300, z / 1300, 81); return r > L ? 0 : smooth(0, .42, 1 - r / L); }
