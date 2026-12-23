// 城东山里和西北山头的地面：二十公里外的山谷、爆炸点、风暴兵团营地、山顶小坟、决战指挥所，和五十二个炮位所在的山头。
// 每处只管一小圈地，高程就是真实地形；圈外完全是底图。随章节变的（砍掉的树、烧黑的山头、弹坑）写成 patch。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { GUNS, LOBE } from './dem.ts';
import { EAST_BOX, GUN_BOX, LOBES, SITE } from './lobes.ts';

export interface Spot { id: string; x: number; z: number; /** 完全归规划管的半径，和接回底图的半径 */ r: number; R: number; h: (x: number, z: number) => number }
const SIZE: Record<string, [number, number]> = { valley: [300, 540], blast: [310, 520], storm: [165, 300], grave: [46, 110], post: [88, 170], balloon: [40, 96] };
export const SPOTS: Spot[] = [...LOBES.map(l => ({ id: l.id, x: l.x, z: l.z, r: SIZE[l.id][0], R: SIZE[l.id][1], h: LOBE[l.id] })), ...GUNS.map(([x, z], i) => ({ id: 'g' + i, x, z, r: 48, R: 118, h: LOBE['g' + i] }))];
export const spotOf = (id: string) => SPOTS.find(s => s.id === id)!;
/** 按 600 米的格子找附近的圈 */
const G = 600, grid = new Map<number, Spot[]>(), key = (x: number, z: number) => Math.floor(x / G) * 512 + Math.floor(z / G); for (const s of SPOTS) for (let i = Math.floor((s.x - s.R) / G); i <= Math.floor((s.x + s.R) / G); i++) for (let j = Math.floor((s.z - s.R) / G); j <= Math.floor((s.z + s.R) / G); j++) { const k = i * 512 + j; grid.set(k, [...grid.get(k) ?? [], s]); }
const near = (x: number, z: number): Spot | undefined => { let b: Spot | undefined, m = 1; for (const s of grid.get(key(x, z)) ?? []) { const d = Math.hypot(x - s.x, z - s.z) / s.R; if (d < m) { m = d; b = s; } } return b; };
export const eastWeight = (x: number, z: number): number => { const s = near(x, z); return s ? 1 - smooth(s.r, s.R, Math.hypot(x - s.x, z - s.z) + 14 * noise2(x / 60, z / 60, 101) * smooth(s.r, s.r + 30, Math.hypot(x - s.x, z - s.z))) : 0; };
/** 山谷里几处天然的空地：石头多，长不成林（377）。相对山谷中心 */
export const GLADES: [number, number, number][] = [[0, 0, 26], [-96, 58, 17], [84, -76, 19], [128, 62, 13], [-52, -124, 15]];
export function eastGround(x: number, z: number, g: Ground): void {
  const s = near(x, z); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; g.veg = 1; g.h = 0; if (!s) return; g.h = s.h(x, z) + noise2(x / 19, z / 19, 102) * .16; const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
  if (s.id === 'valley') { let k = 0; for (const [a, b, R] of GLADES) k = Math.max(k, 1 - smooth(R * .7, R * 1.3, Math.hypot(dx - a, dz - b) + 5 * noise2(x / 9, z / 9, 103))); g.veg = mix(.9, .06, k); if (k > .2) { g.surf = Surf.Grass; g.surfW = .55 * k; } }
  if (s.id === 'grave') { const k = 1 - smooth(9, 21, d + 5 * noise2(x / 8, z / 8, 104)); g.veg = mix(1, .08, k); if (k > .2) { g.surf = Surf.Grass; g.surfW = .6 * k; } }
  if (s.id === 'balloon') { const k = 1 - smooth(22, 48, d + 11 * noise2(x / 15, z / 15, 110)); g.veg = mix(1, .05, k); if (k > .2) { g.surf = Surf.Grass; g.surfW = .6 * k; } }
  if (s.id === 'post') { const k = 1 - smooth(17, 38, Math.hypot(dx, dz * .8 - 6) + 8 * noise2(x / 14, z / 14, 105)); g.veg = mix(1, .08, k); if (k > .2) { g.surf = Surf.Grass; g.surfW = .6 * k; } }
}
/** 云爆弹的弹坑：半径、深（380）。书里只说很大，大小是推测 */
export const PIT = { R: 17, D: 5.4 };
const patch = (id: string, b: [number, number, number, number], changesAt: number[], apply: TerrainPatch['apply']): TerrainPatch => ({ id: 'scenes:ruigu-' + id, siteKey: SITE, bounds: b, order: 30, changesAt, apply });
const box = (s: Spot, k = 1): [number, number, number, number] => [s.x - s.R * k, s.z - s.R * k, s.x + s.R * k, s.z + s.R * k], B = spotOf('blast'), M = spotOf('storm');
export const eastPatches: TerrainPatch[] = [
  // 爆炸点：大坑，坑沿翻起来；一百多米以内的树全倒了，再往外烧焦（379、380）。414 章以后坑底积了水，草和灌木长回来
  patch('blast', box(B), [380, 414], (x, z, ch, g) => { if (ch < 380) return; const dx = x - B.x, dz = z - B.z, d = Math.hypot(dx, dz), w = Math.atan2(dz, dx), q = d / (PIT.R * (1 + .09 * noise2(Math.cos(w) * 1.6, Math.sin(w) * 1.6, 106))), old = ch >= 414; if (q < 1.9) g.h += q < 1 ? -PIT.D * (1 - q * q) + 1.1 * smooth(.72, 1, q) : 1.1 * (1 - smooth(1, 1.9, q)); if (old && q < .8) { const y = B.h(B.x, B.z) - PIT.D + 1.5; if (g.h < y + .05) g.water = y; } const n = 26 * noise2(x / 34, z / 34, 107), k = 1 - smooth(120, 205, d + n); g.veg *= 1 - k * (old ? .72 : .96); if (k > .05) { const burn = d + n * .6 < 88; g.surf = q < 1.5 ? Surf.Dirt : burn && !old ? Surf.Mud : Surf.DryGrass; g.surfW = clamp(k * (old ? q < 1.5 && q > .75 ? .34 : .55 : .85)); } }),
  patch('storm', box(M), [380, 414], (x, z, ch, g) => { if (ch < 380) return; const k = 1 - smooth(48, 80, Math.hypot((x - M.x) * .8, z - M.z) + 12 * noise2(x / 22, z / 22, 108)), old = ch >= 414; g.veg *= 1 - k * (old ? .7 : .95); if (k > .1) { g.surf = old ? Surf.Grass : Surf.Dirt; g.surfW = .65 * k; } }),
  // 炮位：先清出十几米的一块，被还击以后山头烧黑一片（402），414 章以后草长回来一半
  patch('guns', [GUN_BOX[0] - 130, GUN_BOX[1] - 130, GUN_BOX[2] + 130, GUN_BOX[3] + 130], [400, 403, 414], (x, z, ch, g) => { if (ch < 400) return; const s = near(x, z); if (!s || s.id[0] !== 'g' || s.id === 'grave') return; const i = +s.id.slice(1), hit = ch >= 403 && i < 32, old = ch >= 414, d = Math.hypot(x - s.x, z - s.z) + 7 * noise2(x / 13, z / 13, 109), k = 1 - smooth(hit ? 24 : 13, hit ? 46 : 23, d); if (k <= 0) return; g.veg *= 1 - k * (old ? .7 : .94); g.surf = old ? Surf.DryGrass : hit ? Surf.Mud : Surf.Dirt; g.surfW = k * (old ? .5 : .75); }),
];
void EAST_BOX;
