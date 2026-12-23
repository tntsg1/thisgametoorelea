// 各种表面的缺省参数：颜色、粗糙度、金属度、细纹尺寸（米）、细纹起伏。展台和离线预览工具共用。
import type { Finish } from './types.ts';
export const FINISH: Record<Finish, [color: string, rough: number, metal: number, grain: number, bump: number]> = {
  steel: ['#8b9095', .42, 1, .012, .35], alloy: ['#a4abb0', .34, 1, .01, .25], paint: ['#5b6168', .48, 0, .02, .2], ceramic: ['#cfd3d2', .3, 0, .02, .1], gold: ['#d0a860', .26, 1, .004, .2], silver: ['#d3d1cb', .22, 1, .004, .2], copper: ['#b0714f', .34, 1, .006, .3],
  rubber: ['#1c1d1e', .82, 0, .004, .6], plastic: ['#33373a', .5, 0, .003, .3], glass: ['#0f1a20', .05, 0, 1, 0], cloth: ['#6b6a5c', .92, 0, .0025, 1], leather: ['#4a3527', .62, 0, .004, .9], skin: ['#6d5b50', .58, 0, .006, .8], bone: ['#cbbfa5', .55, 0, .01, .5], chitin: ['#3d2f2a', .36, 0, .012, .5], wood: ['#6d4f35', .7, 0, .01, .6], paper: ['#c9c3b2', .9, 0, .002, .3], lamp: ['#ffffff', .4, 0, 1, 0],
};
