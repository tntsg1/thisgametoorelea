// 摔在飞艇周围的飞机，各在哪儿。375–377 章联盟约三十架螺旋桨攻击机被飞艇打下来，残骸散在四周；402 章二十二架运输机在离飞艇约一公里处被击落。
// 每种各有一架落在瑞谷市一侧（crash、plane 两处），其余在这里。具体落点是推测：避开营地、驻地、河和路，落在离飞艇半公里到两公里的林子和荒地里，都在南面和东面（北面山坡不归这份规划画）。422 章起被拆走当材料，只有溪谷东边几架没人去动，也是推测。
import { Surf, type TerrainPatch } from '../../../../../contracts/world.ts';
import { mix, smooth } from '../../../../shared/noise.ts';
import { sdPoly } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';
import { BASE, CITY, FENCE, POW, SITE, STONE, T, creekAt, hwyAt, nanAt, railAt, riverAt, weightAt } from './plan.ts';

export interface Wreck { id: string; x: number; z: number; a: number; lift: boolean; keep: boolean; seed: number; from: number }
const far = (x: number, z: number): boolean => { if ([[0, 0], [44, 0], [-44, 0], [0, 44], [0, -44]].some(q => weightAt(x + q[0], z + q[1]) < 1)) return false; const a = creekAt(x, z), r = riverAt(x, z), q = railAt(x, z); return !(a && a.d < 26) && !(r && r.d < 40) && !(q && q.d < 46) && hwyAt(x, z) > 40 && nanAt(x, z) > 40 && Math.hypot(x - POW.x, z - POW.z) > 260 && Math.hypot(x - STONE[0], z - STONE[1]) > 90 && sdPoly(FENCE, x, z) > 60 && Math.hypot(x - BASE.x, z - BASE.z) > BASE.r + 120; };
const flat = (x: number, z: number, d: number): boolean => { const h = [[d, 0], [-d, 0], [0, d], [0, -d]].map(q => dem(x + q[0], z + q[1])); return Math.max(...h) - Math.min(...h) < d * .42; };
/** 按黄金角一圈圈往外找，落不下的跳过 */
function scatter(n: number, r0: number, r1: number, seed: number, lift: boolean, keeps: number, had: Wreck[]): Wreck[] {
  const o: Wreck[] = []; let kept = 0; for (let i = 0; i < 900 && o.length < n; i++) {
    const w = i * 2.39996 + seed, u = (i * .75488 + seed * .37) % 1, R = r0 + (r1 - r0) * Math.sqrt(u), x = BASE.x + Math.cos(w) * R, z = BASE.z + Math.sin(w) * R, gap = lift ? 105 : 80; if (x > -5385 || !far(x, z) || !flat(x, z, lift ? 26 : 14) || [...had, ...o].some(q => Math.hypot(q.x - x, q.z - z) < gap)) continue;
    const keep = kept < keeps && sdPoly(CITY, x, z) > 330 && z < -3000; if (keep) kept++; o.push({ id: `ly:${lift ? 'lift' : 'att'}${o.length}`, x, z, a: Math.atan2(BASE.z - z, BASE.x - x) + Math.sin(i * 5.3 + seed) * 1.1 + (lift ? 0 : i % 3 * 2), lift, keep, seed: o.length + (lift ? 400 : 0), from: lift ? 402 : 376 });
  } return o;
}
const lifts = scatter(21, 560, 1420, 4.02, true, 3, []);
export const WRECKS: Wreck[] = [...lifts, ...scatter(29, 460, 2150, 3.76, false, 3, lifts)];
/** 到最近一架残骸的距离，机身方向上放长一倍。树在残骸周围断掉一片 */
export function wreckAt(x: number, z: number, ch: number): number {
  if (ch < 376 || x > -5300 || x < -8300 || z < -7000 || z > -2500) return 1e4; let d = 1e4; for (const q of WRECKS) { if (ch < q.from || ch >= T.works && !q.keep) continue; const X = x - q.x, Z = z - q.z; if (Math.abs(X) > 90 || Math.abs(Z) > 90) continue; const c = Math.cos(q.a), s = Math.sin(q.a), k = q.lift ? 1 : 1.9; d = Math.min(d, Math.hypot((X * c + Z * s) * .5, Z * c - X * s) * k); } return d;
}
const BX: [number, number, number, number] = [-8300, -7000, -5320, -2500];
/** 残骸周围断掉的树、烧过的草。只改草木，不动高程 */
export const wreckPatch: TerrainPatch = { id: 'scenes:luoye-wrecks', siteKey: SITE, bounds: BX, order: 32, changesAt: [376, 402, T.works], apply(x, z, ch, g) {
  const d = wreckAt(x, z, ch); if (d > 44) return; const n = wn(x, z, 21, 57), n2 = wn(x, z, 6.5, 58), k = 1 - smooth(13, 34, d + 13 * n + 4 * n2), old = ch >= T.works; if (k <= .02) return;
  // 林子断掉，草还在：盖上草皮，只有滑过来的那一条和几处烧过的地方翻出土
  g.veg = Math.min(g.veg, mix(g.veg, .1, k)); if (g.water > -1e8) return; const raw = old ? 0 : 1 - smooth(3, 11, d + 6 * n + 4 * n2); if (raw > .5) { g.surf = Surf.Dirt; g.surfW = .55 * raw; } else if (k > .15) { g.surf = n2 > .25 && !old ? Surf.DryGrass : Surf.Grass; g.surfW = .62 * k; }
} };
