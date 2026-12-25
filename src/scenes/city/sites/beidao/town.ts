// 北岛的街坊。切分见 plan.ts，房子见 homes.ts，排布见 ../nanhai/town.ts。同一块地各章盖的是同一种楼，被炸平的那一片（774）先是废墟，再是工地，804 章起是新楼。
// 依据：722 晚上宵禁、街上没人；774 从军港到聚居地边上被舰炮犁平；776–777 停战后有店铺、餐厅、超市开着；781 五万外来的工人；1043 工业区。哪一章铺到多大是推测。
import { townOf } from '../nanhai/town.ts';
import { BIN, CITY, FARMS, LOT, STAGES, T, axisD, binD, fanD, grown, hitD, kindOf, net, ordAt } from './plan.ts';

/** 热闹的程度：港口区、轴线、两条斜街 */
export const busyAt = (x: number, z: number): number => Math.max(.12, Math.min(1, 1.12 - Math.min(axisD(x, z) / 460, binD(x, z) / 420, fanD(x, z) / 360, Math.hypot(x, z - 1300) / 1500)));
export const towns = townOf({ id: 'bd:town', CITY, BIN, binW: 7, STAGES, chs: [...new Set([...STAGES, T.night, T.war, T.ruin])].sort((a, b) => a - b), FARMS, SHUT: Object.values(LOT), seed: 722, net, grown, ordAt, kindOf, busyAt, binD, hitD,
  mood: ch => ch >= T.night && ch < T.war ? 'curfew' : ch >= T.war && ch < T.ruin ? 'war' : ch >= T.ruin && ch < T.build ? 'ruin' : ch >= T.build && ch < T.done ? 'busy' : 'calm', up: (ch, h) => ch >= T.heavy ? 3 : ch >= T.big ? 2 : ch >= T.done && h < 40 ? 2 : 0, redo: (sort, h, t, ch) => ch >= T.done && h < 0 && (sort === 'row' || sort === 'arcade' && t > .4) ? 'slab' : undefined });
