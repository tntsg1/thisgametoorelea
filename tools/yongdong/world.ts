// 和引擎里一样的地面：真实高程、省级高程、河网。patches 传空就是没有任何场景改动的原地形。
import { readFileSync } from 'node:fs';
import type { TerrainPatch } from '../../contracts/world.ts';
import { decodeHeights, prominence, Terrain, warpLL as warp } from '../../src/shared/terrain.ts';
import { buildRivers, decodeStreams, Rivers, type RiverData, type RiverSrc } from '../../src/shared/water.ts';
export async function world(patches: TerrainPatch[] = []): Promise<{ t: Terrain; q: RiverData }> {
  const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; }, read = (n: string) => decodeHeights(raw(n)), t = new Terrain(await read('height_lo'), await read('height_hi'), patches);
  const q = buildRivers(JSON.parse(readFileSync('world/rivers.json', 'utf8')) as RiverSrc[], (a, b) => t.raw(a, b), await decodeStreams(raw('streams'))); t.pv = await read('province'); t.tp = prominence(t.pv); t.rivers = new Rivers(q); return { t, q };
}
/** 一点实际取样的经纬度：河道按它写进河网，弯才和地面对得上。永东市在有精细地形的省外面，扭曲是全量的 */
export const warpLL = (dir: ArrayLike<number>): [number, number] => warp(dir, 1);
