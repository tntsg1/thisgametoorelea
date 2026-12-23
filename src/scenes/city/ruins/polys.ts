// 清泉市废城里写到名字的废墟：范围、朝向、林草、挖填。只有数据，plan.ts 和 terrain.ts 都要用，不能引用它们。
import { noise2, smooth } from '../../../shared/noise.ts';
import type { NorthSite } from '../north/polys.ts';
import { bbox, type P } from '../poly.ts';

const site = (id: string, o: P, a: number, p: P[], veg: (s: number, t: number) => number, dig?: (s: number, t: number) => number): NorthSite => { const c = Math.cos(a), d = Math.sin(a), l = (x: number, z: number): P => [c * (x - o[0]) + d * (z - o[1]), -d * (x - o[0]) + c * (z - o[1])]; return { id, p, b: bbox(p), veg: (x, z) => { const v = l(x, z); return veg(v[0], v[1]); }, dig: dig && ((x, z) => { const v = l(x, z); return dig(v[0], v[1]); }) }; };
const n2 = (s: number, t: number, k: number, i: number) => noise2(s / k, t / k, i);
/** 斜坡道：t0 处和街面平，往 t1 去越来越深，到 t2 为止。s 是中线，b 是半宽 */
export interface Ramp { s: number; b: number; t0: number; t1: number; t2: number; d: number }
export const rampY = (q: Ramp, t: number) => q.d * Math.max(0, Math.min(1, (t - q.t0) / (q.t1 - q.t0)));
const cut = (q: Ramp, s: number, t: number) => { const lo = Math.min(q.t0, q.t2), hi = Math.max(q.t0, q.t2), e = Math.max(Math.abs(s - q.s) - q.b, lo - t, t - hi), D = rampY(q, t); return e > 1.6 || D < .12 ? 0 : -(D + .35) * Math.min(1, (1.6 - e) / 1.4); };

/** 废弃剧院（297）：装配厂到生态园车站之间的一个街坊，正门朝南 */
export const THEATRE_O: P = [18621.5, 9416.5], THEATRE_A = -.1662;
/** 推进器装配厂（297）：下到地下仓库的坡道朝南开 */
export const THRUST_O: P = [17663.5, 10221], THRUST_A = -.184, STORE: Ramp = { s: -52, b: 3.6, t0: 88, t1: 58, t2: 50, d: 4.8 };
/** 坍塌的商业广场（289） */
export const PLAZA_O: P = [19144, 7736], PLAZA_A = -.0743;
/** 金色沙丘电影院（370）：西五环边的一个街坊，正门朝南 */
export const DUNE_O: P = [-15141.5, 8543], DUNE_A = .188;
/** 二环线医院（642）：楼前塌出一个大坑，露出地下停车场 */
export const HOSP_O: P = [-5232, 13556], HOSP_A = .2439, HOLE = { s: 34, t: 34, a: 46, b: 27, d: 5.6 }, HRAMP: Ramp = { s: 98, b: 4, t0: 78, t1: 48, t2: 34, d: 5.4 };
export const holeD = (s: number, t: number) => Math.hypot((s - HOLE.s) / HOLE.a, (t - HOLE.t) / HOLE.b) + .1 * n2(s, t, 15, 231) + .05 * n2(s, t, 5, 232);

/** 北二环边的地铁站口（635、639）：环线南侧的一个街坊，正面朝北对着环线 */
export const RING2_O: P = [497, 13396], RING2_A = -.098;

export const RUINS: NorthSite[] = [
  site('dongqu_theatre', THEATRE_O, THEATRE_A, [[18529, 9325], [18678, 9300], [18713, 9507], [18566, 9534]], (s, t) => Math.abs(s) < 34 && t > -40 && t < 62 ? .03 : t > 62 && Math.abs(s) < 60 ? .12 : .35 + .4 * smooth(0, .5, n2(s, t, 29, 211))),
  site('dongqu_thruster', THRUST_O, THRUST_A, [[17771, 10318], [17603, 10347], [17554, 10126], [17726, 10094]], (s, t) => Math.abs(s) < 66 && t > -58 && t < -4 ? .02 : t < 70 && t > -8 ? .1 : .2 + .4 * smooth(.05, .5, n2(s, t, 27, 212)), (s, t) => cut(STORE, s, t)),
  site('dongqu_plaza', PLAZA_O, PLAZA_A, [[19266, 7618], [19287, 7831], [19026, 7858], [18997, 7638]], (s, t) => Math.abs(s) < 78 && Math.abs(t + 12) < 62 ? .08 : .22 + .45 * smooth(0, .5, n2(s, t, 25, 213))),
  site('zone5_cinema', DUNE_O, DUNE_A, [[-15240, 8591], [-15213, 8464], [-15045, 8496], [-15068, 8622]], (s, t) => Math.abs(s) < 56 && t > -46 && t < 56 ? 0 : .12 + .35 * smooth(.05, .5, n2(s, t, 23, 214))),
  site('ring2_hospital', HOSP_O, HOSP_A, [[-5015, 13492], [-5052, 13640], [-5111, 13678], [-5135, 13695], [-5476, 13629], [-5421, 13391]], (s, t) => holeD(s, t) < 1.35 ? 0 : Math.abs(s) < 120 && t > -80 && t < 80 ? .06 : .2 + .4 * smooth(.05, .5, n2(s, t, 31, 215)), (s, t) => Math.min(cut(HRAMP, s, t), -HOLE.d * smooth(1.06, .9, holeD(s, t)))),
  site('qq_ring2', RING2_O, RING2_A, [[293, 13523], [300, 13324], [368, 13319], [536, 13303], [694, 13287], [675, 13370], [646, 13495], [637, 13535]], (s, t) => t < -26 && Math.abs(s) < 122 ? .02 : .12 + .3 * smooth(.05, .5, n2(s, t, 27, 216))),
];
