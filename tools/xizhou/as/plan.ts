// 预览用替身：把清泉市引擎里 plan.ts 的名字换成西洲的数据。多场地接口合并后删除。
import { REGION_BOUNDS as _b } from '../../../src/scenes/city/plan.ts';
import { RAILS, SITE, RoadCls, Z, dense, wildness, type Line } from '../../../src/scenes/city/sites/xizhou/plan.ts';
import { now } from './now.ts';
export { SITE, RoadCls, Z, dense, wildness }; void _b;
export const REGION_BOUNDS: [number, number, number, number] = [-24000, -13500, 18500, 28500], CENTER: [number, number] = [1e6, 1e6], CREEK: [number, number][] = [], CREEK_W = () => 5, LAKE: [number, number][] = [[1e6, 1e6], [1e6 + 1, 1e6], [1e6, 1e6 + 1]], RIVER: [number, number][] = [[1e6, 1e6], [1e6, 1e6 + 1]], RIVER_V = { lv: [0, 0], hw: [1, 1] };
export const farmed = (_x: number, _z: number) => false;
/** 按当前章号给出已经通车的线路 */
export const RAIL = { *[Symbol.iterator](): Generator<Line> { for (const l of RAILS) if ((l.from ?? 0) <= now.ch && (l.to ?? 1e9) > now.ch) yield l; } } as unknown as Line[];
