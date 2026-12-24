// 和引擎里一样的地面：真实高程、省级高程、河网。patches 传空就是没有任何场景改动的原地形。
import { readFileSync } from 'node:fs';
import type { TerrainPatch } from '../../contracts/world.ts';
import { G, gnoise3 } from '../../src/shared/noise.ts';
import { decodeHeights, prominence, Terrain } from '../../src/shared/terrain.ts';
import { buildRivers, decodeStreams, Rivers, type RiverData, type RiverSrc } from '../../src/shared/water.ts';
export async function world(patches: TerrainPatch[] = []): Promise<{ t: Terrain; q: RiverData }> {
  const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; }, read = (n: string) => decodeHeights(raw(n)), t = new Terrain(await read('height_lo'), await read('height_hi'), patches);
  const q = buildRivers(JSON.parse(readFileSync('world/rivers.json', 'utf8')) as RiverSrc[], (a, b) => t.raw(a, b), await decodeStreams(raw('streams'))); t.pv = await read('province'); t.tp = prominence(t.pv); t.rivers = new Rivers(q); return { t, q };
}
/** 一点实际取样的经纬度：河道按它写进河网，弯才和地面对得上。terrain.ts 的 warpLL 是省级高程范围里用的（扭曲减半），永东市在范围以外，扭曲是全量的 */
export function warpLL(dir: ArrayLike<number>): [number, number] {
  const R = 6371000, D = Math.PI / 180, p = [dir[0] * R, dir[1] * R, dir[2] * R], w = [0, 0, 0]; for (let i = 0, wl = 5200, a = 520; i < 3; i++, wl *= .29, a *= .3) { const k = 1 / wl; gnoise3(p[0] * k + 31.7, p[1] * k + 11.3, p[2] * k - 7.9); w[0] += G.x * a; w[1] += G.y * a; w[2] += G.z * a; }
  const x = dir[0] + w[0] / R, y = dir[1] + w[1] / R, z = dir[2] + w[2] / R; return [Math.atan2(x, z) / D, Math.asin(y / Math.hypot(x, y, z)) / D];
}
