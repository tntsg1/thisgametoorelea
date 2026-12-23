// 街面陈设要查附近的街道和楼，但场地文件不能反过来引用城市引擎的 town.ts（会循环引用）。由 lights.ts 在加载时把 town 放进来。
import type { town as Town } from '../city/town.ts';
export const link: { town?: typeof Town } = {};
