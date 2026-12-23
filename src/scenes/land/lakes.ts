// 清泉市以西的平原湖泊。原文只说往西走有湖有河，以平原和森林为主（304），没有写名字和位置，位置和大小都是推测，所以不标地名。
// 湖面海拔取当地地面的低处，由 world/corridor.ts 的平原面算出；改了平原面要重算（tools 里没有单独的脚本，按每处椭圆内地面的两成分位减一米）。
import type { TerrainPatch } from '../../../contracts/world.ts';
import { clamp, noise2, smooth } from '../../shared/noise.ts';

const MUD = 6, GRASS = 1;
/** x、z（公里，相对 404）、长短半径（公里）、转角、水位 */
export const LAKES: readonly (readonly [number, number, number, number, number, number])[] = [
  [-62, 18.4, 3.1, 1.6, .35, 359], [-77.5, 17.6, 2.3, 1.1, -.5, 391.4], [-46.4, 6.4, 2.3, 1.3, .9, 364], [-104, 13, 3.4, 1.7, -.2, 398.3], [-128.4, 7.6, 3, 2, .7, 440.2], [-56, 27.4, 1.7, 1, -.9, 371.9], [-86, 21.6, 2.5, 1.2, .15, 407], [-42, 27, 1.9, 1.15, .5, 360.4],
];
/** 到岸线的距离（米），负数在水里。湖湾和岬角是几层噪声叠出来的 */
function shore(l: (typeof LAKES)[number], x: number, z: number): number {
  const dx = x / 1000 - l[0], dz = z / 1000 - l[1], c = Math.cos(l[4]), s = Math.sin(l[4]), u = (dx * c + dz * s) / l[2], v = (-dx * s + dz * c) / l[3], r = Math.hypot(u, v), k = l[3] * 1000;
  return (r - 1) * k * .82 + (noise2(x / 1900, z / 1900, 91) * .62 + noise2(x / 760, z / 760, 92) * .3) * k * .62 + noise2(x / 260, z / 260, 93) * 62 + noise2(x / 85, z / 85, 94) * 21 + noise2(x / 27, z / 27, 95) * 6;
}
export const patches: TerrainPatch[] = LAKES.map((l, i): TerrainPatch => { const R = (l[2] * 1.55 + 1) * 1000, X = l[0] * 1000, Z = l[1] * 1000, lv = l[5]; return { id: `land:lake${i}`, siteKey: 'qingquan:', order: 4, bounds: [X - R, Z - R, X + R, Z + R], apply(x, z, _c, g) {
  const d = shore(l, x, z); if (d > 1000) return; const rim = 1 - smooth(R - 700, R, Math.max(Math.abs(x - X), Math.abs(z - Z))); if (rim <= 0) return;
  if (d < 0) { g.h = lv - .15 - Math.min(6, -d / 26); g.water = lv; g.veg = 0; g.surf = MUD; g.surfW = 1; return; }
  const wasWet = g.water > -1e8; g.h += (lv + .15 + Math.min(d, 50) * .018 + d * .008 - g.h) * (1 - smooth(60, 1000, d)) * rim; if (d < 5) g.water = lv; else if (wasWet && g.h > g.water) g.water = -Infinity;
  const mud = 1 - smooth(3, 16, d + 5 * noise2(x / 14, z / 14, 96)), reed = 1 - smooth(20, 110, d + 40 * noise2(x / 60, z / 60, 97)); if (mud > .05) { g.surf = MUD; g.surfW = clamp(mud); } else if (reed > .05) { g.surf = GRASS; g.surfW = Math.max(g.surfW, reed * .8); } g.veg = Math.min(g.veg, smooth(6, 90, d + 30 * noise2(x / 45, z / 45, 98)));
} }; });
