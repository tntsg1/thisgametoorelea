// 灰狼军的兵、毛石墙和小零件都用石头村那一套；这里只换地面高度和画笔起点。
import type { Era } from '../lima/kit.ts';
import { Site } from '../shitou/kit.ts';
export * from '../shitou/kit.ts';
export { pen } from '../lima/kit.ts';
export const here = (e: Era): Site => new Site(e, [0, 0], 0);
