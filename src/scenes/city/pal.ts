// 城市用色：全部由 src/shared/style.ts 的材质色混合得到，这里只决定比例。
import { MAT } from '../../shared/style.ts';
import type { RGB } from './city.ts';
const s = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
export const C = Object.fromEntries(Object.entries(MAT).map(([k, v]) => [k, s(v)])) as Record<keyof typeof MAT, RGB>;
export const hexRGB = s;
export const mx = (a: RGB, b: RGB, t: number, k = 1): RGB => [0, 1, 2].map(i => Math.min(.98, (a[i] + (b[i] - a[i]) * t) * k)) as RGB;
/** 线性颜色 → 顶点色用的 2.2 次方编码 */
export const enc = (c: readonly number[]): RGB => c.map(v => Math.max(0, v) ** (1 / 2.2)) as RGB;
const { alloy, graphite, ceramic, concrete, rust, canvas, vaultBlue } = C;
/** 晒干的泥土：土路、荒地。只用 soil 掺沥青会偏紫，所以掺帆布黄和水泥灰 */ export const EARTH: RGB = mx(mx(C.soil, canvas, .5), concrete, .22, .86);
/** 新厂区的堆场：中灰的沥青混凝土，白厂房才显得出来 */ export const APRON: RGB = mx(C.asphalt, alloy, .38, 1);
/** 新厂区里住宅街坊的铺地：比堆场浅一截，比理想城的街坊深，从高空看不会整块跳出来 */ export const COURT: RGB = mx(APRON, mx(ceramic, alloy, .34, .92), .27);
export const PAL = {
  /** 战前巨楼：陶瓷白、合金灰、石墨黑为主 */ mega: [mx(ceramic, alloy, .15), mx(ceramic, concrete, .35), alloy, mx(alloy, graphite, .3), mx(alloy, graphite, .55), mx(graphite, alloy, .2, 1.15), mx(alloy, ceramic, .4)],
  res: [mx(concrete, ceramic, .35), mx(concrete, ceramic, .55), concrete, mx(concrete, canvas, .3), mx(ceramic, alloy, .4), mx(concrete, alloy, .5), mx(ceramic, canvas, .2)],
  old: [mx(concrete, canvas, .35), mx(concrete, rust, .15), mx(concrete, ceramic, .25), mx(concrete, graphite, .22), mx(canvas, concrete, .4)],
  off: [mx(concrete, alloy, .5), alloy, mx(alloy, ceramic, .45), mx(concrete, graphite, .2), mx(ceramic, concrete, .4), mx(alloy, graphite, .25)],
  dark: [mx(graphite, alloy, .3), mx(graphite, alloy, .45), mx(graphite, concrete, .3), mx(graphite, vaultBlue, .12)],
  glass: [mx(alloy, graphite, .35), mx(alloy, graphite, .5), mx(alloy, vaultBlue, .18, .85), mx(alloy, ceramic, .2, .9)],
  roof: [mx(concrete, graphite, .35), mx(concrete, graphite, .2), mx(alloy, graphite, .4), mx(concrete, alloy, .5, .92), mx(graphite, concrete, .4)],
  brick: [mx(rust, concrete, .5), mx(rust, graphite, .28), mx(mx(rust, canvas, .4), concrete, .42)],
  shed: [mx(alloy, graphite, .25), mx(alloy, graphite, .4), mx(concrete, alloy, .4, .9), mx(alloy, rust, .25), mx(alloy, vaultBlue, .15, .85)],
};
/** 人物的头、颈、手：时装店模特的浅灰白，全世界一致（人和仿生人都不画五官） */
export const PALE = mx(C.ceramic, C.concrete, .25, .96);
/** 战前修剪过的草地。近处的街坊、远处的地面贴图、北郊的草坪用同一个颜色 */
export const TURF: RGB = mx(C.olive, [.2, .56, .2], .34, 1.02);
