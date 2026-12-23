// 场景对地面的改动：地形、河湖、地基（patches）和画进地块贴图的道路、屋顶、农田（overlays）。
// 主线程和 Worker 都会执行这里的代码，必须是纯函数。
import type { TerrainPatch } from '../../contracts/world.ts';
import { patches as city } from './city/terrain.ts';
import { patches as rift } from './rift/terrain.ts';
export const patches: TerrainPatch[] = [...city, ...rift];
export { overlays } from './city/overlay.ts';
