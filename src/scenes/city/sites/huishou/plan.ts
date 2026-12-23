// “回收站”和旁边的旧战场：平面和地面。坐标以营地中央的十字路口为原点，x 向东，z 向南，单位米。括号里的数字是章号。
// 原文写到的（438）：河谷行省北境，黄土平原上长着沙棘草，林子里的松树笔直、没有叶子；军团远征军和大裂谷的军队在这里交过手，地上坑坑洼洼、满是烂泥，两条战壕被弹坑截断，从营地边上一眼望不到头。
// 推测的：营地和战场的具体位置、大小、朝向，坑的数目和深浅，战壕怎么走，哪一章开始有战场（145 章远征军北上）和营地（200）。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:109.8,38.86', WAR = 145, CAMP = 200, R = 4200;
/** 战场：长轴略向东偏。返回 0–1，1 是翻烂了的中心 */
export const mudAt = (x: number, z: number): number => { if (x < 200) return 0; const u = (x - 2150 - z * .16) / 1420, v = (z + 700) / 2250; return 1 - smooth(.62, 1.06, Math.hypot(u, v) + .2 * wn(x, z, 620, 11) + .07 * wn(x, z, 140, 12)); };
/** 枯死的松林：营地北面偏西，东边伸到战场边上 */
export const WOOD: P[] = [[-1500, -1750], [-900, -1980], [-150, -1900], [520, -1560], [640, -1050], [330, -640], [-260, -560], [-820, -760], [-1420, -1120]];
export const woodAt = (x: number, z: number): number => { if (x < -1700 || x > 900 || z < -2200 || z > -380) return 0; const u = (x + 420) / 1010, v = (z + 1240 + x * .06) / 660; return 1 - smooth(.74, 1.02, Math.hypot(u, v) + .22 * wn(x, z, 420, 13) + .08 * wn(x, z, 90, 14)); };
/** 路：西南来、东北去的一条土路，穿过营地；北边一条岔路拐进战场 */
export const ROAD: P[] = [[-1720, 3860], [-1180, 2700], [-640, 1500], [-330, 620], [-160, 160], [0, 0], [170, -120], [420, -210], [760, -190]], SPUR: P[] = [[0, 0], [-60, -150], [-40, -330], [60, -470]];

const h2 = (i: number, j: number, k: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
/** 一层弹坑：格子大小、半径范围、每格出现的可能 */
const LAYERS: [number, number, number, number][] = [[27, 2.2, 5.4, .62], [74, 5.5, 13, .66], [330, 16, 30, .5]];
/** 弹坑改了多少高度、坑里水面离原地面多深；后炸的压着先炸的 */
export function pits(x: number, z: number, m: number): { d: number; w: number; rim: number } {
  let d = 0, w = 1e9, rim = 0; for (const [k, [G, r0, r1, q]] of LAYERS.entries()) { const I = Math.floor(x / G), J = Math.floor(z / G); for (let j = J - 1; j <= J + 1; j++) for (let i = I - 1; i <= I + 1; i++) { if (h2(i, j, k) > q * m) continue; const cx = (i + .15 + .7 * h2(i, j, k + 7)) * G, cz = (j + .15 + .7 * h2(i, j, k + 13)) * G, a = r0 + (r1 - r0) * h2(i, j, k + 19) ** 2, e = Math.hypot(x - cx, z - cz) / a; if (e > 1.75) continue; const deep = a * (.3 - .09 * h2(i, j, k + 23)); if (e < 1) { d = Math.min(d, 0) * .55 - deep * (1 - e * e) + deep * .16 * e; if (h2(i, j, k + 29) < .55) w = Math.min(w, deep * .62); } else { const l = deep * .3 * (1 - (e - 1) / .75) ** 2; d += l; rim = Math.max(rim, 1 - (e - 1) / .75); } } } return { d, w, rim };
}
const flat = (x: number, z: number) => dem(x, z) + noise2(x / 74, z / 74, 41) * .4 + noise2(x / 23, z / 23, 42) * .1;
export const weightAt = (x: number, z: number): number => 1 - smooth(3050, 4080, Math.hypot(x, z) + 260 * wn(x, z, 1300, 15));
export const plain = flat;
/** 营地踩实的地：0–1 */
export const campAt = (x: number, z: number): number => Math.abs(x) > 420 || Math.abs(z) > 380 ? 0 : 1 - smooth(.72, 1.12, Math.hypot((x - 10) / 235, (z - 5) / 175) + .22 * wn(x, z, 90, 16));
export function at(x: number, z: number, ch: number, g: Ground): void {
  const h = flat(x, z), n = wn(x, z, 260, 44), n2 = wn(x, z, 64, 45); g.water = -Infinity; g.h = h;
  // 黄土地：大片裸着，低处和迎水的地方有沙棘和草
  const scrub = smooth(.05, .5, n + .4 * n2); g.veg = .05 + .2 * scrub; g.surf = scrub > .55 ? Surf.DryGrass : Surf.Dirt; g.surfW = scrub > .55 ? .55 : .5 + .3 * n2;
  if (ch < WAR) { const w = woodAt(x, z); if (w > 0) { g.veg = mix(g.veg, .95, w); g.surf = Surf.Auto; g.surfW = 0; } return; }
  const w = woodAt(x, z); if (w > .02) { g.veg = mix(g.veg, .03, w); g.surf = Surf.Dirt; g.surfW = .62; }
  const m = mudAt(x, z); if (m > 0) { const q = pits(x, z, m), k = clamp(m * 1.6); g.h = h - .5 * m + q.d + .35 * m * noise2(x / 9, z / 9, 46); g.veg = mix(g.veg, 0, k); if (k > .25) { g.surf = q.rim > .35 && q.d > .2 ? Surf.Dirt : Surf.Mud; g.surfW = .35 + .6 * k; } if (q.w < 1e8 && m > .3 && g.h < h - .5 * m - q.w) { g.water = h - .5 * m - q.w; g.surf = Surf.Mud; g.surfW = 1; } }
  if (ch >= CAMP) { const c = campAt(x, z); if (c > 0) { g.veg = mix(g.veg, 0, c); g.surf = Surf.Dirt; g.surfW = mix(g.surfW, .85, c); } }
}
export const ground = (x: number, z: number, g: Ground): void => at(x, z, 630, g);
const o: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 引擎按第 630 章铺好以后，仗还没打、营地还没有的章在这里改回去 */
export const patch: TerrainPatch = { id: 'scenes:huishou-chapters', siteKey: SITE, bounds: [-R, -R, R, R], order: 1, changesAt: [WAR, CAMP], apply(x, z, ch, g) { if (ch >= CAMP) return; const w = weightAt(x, z); if (w <= 0) return; at(x, z, ch, o); if (w >= 1) { Object.assign(g, o); return; } if (w > .5) { g.h = mix(g.h, o.h, w); g.veg = mix(g.veg, o.veg, w); g.surf = o.surf; g.surfW = o.surfW * w; if (o.water === -Infinity) g.water = -Infinity; } } };
