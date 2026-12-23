// 场景对地面的改动：地形、河湖、地基（patches）和画进地块贴图的道路、屋顶、农田（overlays）。
// 主线程和 Worker 都会执行这里的代码，必须是纯函数。
import type { GroundOverlay, TerrainPatch } from '../../contracts/world.ts';
export const patches: TerrainPatch[] = [];
export const overlays: GroundOverlay[] = [];
