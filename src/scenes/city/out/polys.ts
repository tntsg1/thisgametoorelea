// 清泉市外围几处写到名字、原文没给准确位置的地方：范围、朝向、林草。只有数据，plan.ts 和 terrain.ts 都要用，不能引用它们。
import { noise2, smooth } from '../../../shared/noise.ts';
import type { NorthSite } from '../north/polys.ts';
import { bbox, type P } from '../poly.ts';

/** 场地局部坐标 (s, t) 上的一处：原点、朝向、外框、林草 */
const out = (id: string, o: P, a: number, p: P[], veg: (s: number, t: number) => number, dig?: (s: number, t: number) => number): NorthSite => {
  const c = Math.cos(a), d = Math.sin(a), q = p.map(([s, t]) => [o[0] + c * s - d * t, o[1] + d * s + c * t] as P), l = (x: number, z: number): P => [c * (x - o[0]) + d * (z - o[1]), -d * (x - o[0]) + c * (z - o[1])];
  return { id, p: q, b: bbox(q), veg: (x, z) => { const v = l(x, z); return veg(v[0], v[1]); }, dig: dig && ((x, z) => { const v = l(x, z); return dig(v[0], v[1]); }) };
};
const box = (s0: number, s1: number, t0: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
const n2 = (s: number, t: number, k: number, i: number) => noise2(s / k, t / k, i);
/** 椭圆外面慢慢长回林子 */
const wood = (s: number, t: number, a: number, b: number, k = .75) => k * smooth(1, 1.3, Math.hypot(s / a, t / b) + .14 * n2(s, t, 37, 201));

/** 废弃游乐园：中洲航天生态实验基地以北约十公里（201） */
export const FUN_O: P = [5200, -25200];
const fun = out('youleyuan', FUN_O, 0, box(-230, 230, -200, 220), (s, t) => Math.max(wood(s, t - 6, 205, 178), t > 128 && Math.abs(s) < 95 || Math.hypot(s, t - 78) < 26 || Math.abs(s) < 7 && t > -40 ? .04 : .16 + .55 * smooth(.02, .5, n2(s, t, 31, 202))), (s, t) => -1.5 * smooth(1.05, .82, Math.hypot(s / 38, (t + 22) / 24) + .1 * n2(s, t, 17, 203)));
/** 石碑镇：离布朗农庄三十多公里（199），抢掠者从中部往南来，所以放在正北通西洲的公路东边。−t 一侧伸出去的一条是进镇的路 */
export const STELE_O: P = [-3454, -28369], STELE_A = -1.65;
const stele = out('shibei', STELE_O, STELE_A, [[-26, -352], [26, -352], [26, -186], [206, -186], [206, 186], [-206, 186], [-206, -186], [-26, -186]], (s, t) => t < -150 ? (Math.abs(s) < 6 ? 0 : .55) : Math.max(wood(s, t, 176, 160, .7), .05 + .22 * smooth(.1, .5, n2(s, t, 29, 204))));
/** 晨风社区：北郊的幸存者聚居地（199、201），放在绕城高速边一处旧小区里 */
export const DAWNWIND_O: P = [12250, -8750], DAWNWIND_A = .34;
const wind = out('chenfeng', DAWNWIND_O, DAWNWIND_A, box(-132, 132, -112, 118), (s, t) => Math.max(wood(s, t, 118, 100, .8), .04 + .16 * smooth(.2, .6, n2(s, t, 23, 205))));
/** 红火车驿站：跑红河镇和清泉市这条线的行商歇脚的地方（199），放在省际公路南边 */
export const TRAIN_O: P = [14222, -15331], TRAIN_A = -.469;
const train = out('honghuoche', TRAIN_O, TRAIN_A, box(-168, 168, -72, 112), (s, t) => t < -46 ? .1 : Math.max(wood(s, t - 10, 150, 84, .7), .03 + .14 * smooth(.2, .6, n2(s, t, 21, 206))));
/** 歌剧院废镇：商队下了省际公路往东南走，望得见的一座旧镇（257） */
export const OPERA_O: P = [21600, -5200], OPERA_A = -.42;
const opera = out('gejuyuan', OPERA_O, OPERA_A, box(-236, 236, -190, 196), (s, t) => Math.max(wood(s, t, 212, 172, .75), Math.hypot(s, t + 20) < 66 ? .05 : .18 + .5 * smooth(-.05, .45, n2(s, t, 33, 207))));
/** 省 1704 号公路出城段（412–431）：曙光城以西，+s 朝瑞谷市 */
export const R1704_O: P = [-8060, -12498.6], R1704_A = Math.atan2(-174, -950);
const r1704 = out('gonglu1704', R1704_O, R1704_A, box(-150, 150, -58, 62), (s, t) => .75 * smooth(26, 46, Math.abs(t - 6) + 7 * n2(s, t, 19, 208)));
/** 红杉林伐木场（237、254）：巨石城以西的高速南边，北面靠路 */
export const MILL_O: P = [-19478, 11527], MILL_A = -.147;
const mill = out('famuchang', MILL_O, MILL_A, box(-190, 190, -112, 170), (s, t) => { const yard = Math.hypot((s + 20) / 128, (t - 4) / 92) + .1 * n2(s, t, 30, 209); return yard < 1 ? 0 : t < -78 ? .25 : Math.min(.95, .06 + .9 * smooth(1.12, 1.62, yard)); });

/** 新时代数据中心：五环线和四环线之间的一座百层大厦（264、265），站在密集高楼区的北沿。西边一块是大楼，东边一块是架过枪的那栋 */
export const NDATA_O: P = [106, 5536], NDATA_A = -.05;
const data = out('shuju', NDATA_O, NDATA_A, box(-146, 156, -100, 112), (s, t) => Math.abs(s) < 9 || t > 94 ? .02 : .1 + .4 * smooth(.05, .5, n2(s, t, 27, 264)));

export const OUT: NorthSite[] = [fun, stele, wind, train, opera, r1704, mill, data];
