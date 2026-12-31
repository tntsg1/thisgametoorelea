// 清泉市北郊战前的场地。规划见 plan.ts。
import { place, type Era, type Place } from '../../../kit.ts';
import { Site } from '../../../north/kit.ts';
import { beite } from './beite.ts';
import { brown } from './brown.ts';
import { bridge, fan, green, signs, stnSite } from './hub.ts';
import { park } from './ward.ts';
import { EAST } from '../east/plan.ts';
import { plaza } from '../east/mall.ts';
import { theatre } from '../east/theatre.ts';
import { works } from '../east/works.ts';
import { zoo } from '../east/zoo.ts';
import { ZONES, oldAt } from './plan.ts';

/** 农庄沿用后来大院的坐标：原点在院子中央，s 沿田垄 */
const MAKE: Record<string, (S: Site) => void> = {
  old_beite: beite, old_brown: brown, old_park: park, old_stn: stnSite, old_fan: fan,
  old_core: zoo, old_plaza: plaza, old_theatre: theatre, old_works: works,
  old_g0: S => { green(S, 0); bridge(S); signs(S, [[2084, 3170, 1.6, '往乐园'], [1196, 3152, 0, '往市区'], [262, 3052, 1.6, '往地铁']]); }, old_g1: S => { green(S, 1); signs(S, [[-50, 2574, 0, '往公园'], [22, 930, 0, '往乐园']]); }, old_g2: S => { green(S, 2); signs(S, [[2160, 3080, 0, '往农庄'], [2094, 2186, 0, '往地铁']]); }, old_g3: S => green(S, 3),
};
const FROM = Object.fromEntries(EAST.map(q => [q.id, q]));
/** 画出边界的：公园的栈道伸到湖里，坡道落地处的顶棚 */
const REACH: Record<string, number> = { old_park: 260, old_fan: 180, old_stn: 20 };
export const olds: Place[] = ZONES.map(z => ({ ...place(z.id, z.p, [], (_ch: number, e: Era) => MAKE[z.id]?.(z.id === 'old_brown' ? new Site(e, [2150, 2060], Math.atan2(240, 500)) : new Site(e, FROM[z.id]?.o ?? [0, 0], FROM[z.id]?.a ?? 0))), trim: true, ...REACH[z.id] && { b: { x0: z.b.x0 - REACH[z.id], z0: z.b.z0 - REACH[z.id], x1: z.b.x1 + REACH[z.id], z1: z.b.z1 + REACH[z.id] } } }));
export { oldAt };
