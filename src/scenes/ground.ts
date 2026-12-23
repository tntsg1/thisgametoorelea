// 场景对地面的改动：地形、河湖、地基（patches）和画进地块贴图的道路、屋顶、农田（overlays）。
// 主线程和 Worker 都会执行这里的代码，必须是纯函数。
import type { GroundOverlay, TerrainPatch } from '../../contracts/world.ts';
import { patches as city } from './city/town.ts';
import { patches as rift } from './rift/terrain.ts';
import { overlays as landO, patches as landP } from './land/terrain.ts';
import { overlays as cityO } from './city/overlay.ts';
export const patches: TerrainPatch[] = [...city, ...rift, ...landP];
export const overlays: GroundOverlay[] = [...cityO, ...landO];
