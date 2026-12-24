// 地面上的楼：几何登记，由 tasks.ts 用。规格见 stowers.ts。
import { raise } from './raise.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { kangmao } from './lx/kangmao.ts';
import { ZHIYUAN } from './lx/zhiyuan.spec.ts';
import { zhiyuan } from './lx/zhiyuan.ts';
import { HANGTIAN } from './lx/hangtian.spec.ts';
import { hangtian } from './lx/hangtian.ts';
import { JIQI } from './lx/jiqi.spec.ts';
import { jiqi } from './lx/jiqi.ts';
import { SHUNIU } from './lx/shuniu.spec.ts';
import { shuniu } from './lx/shuniu.ts';
export const TBUILD: Record<string, ReturnType<typeof raise>> = { kangmao: raise(KANGMAO, kangmao, 3), zhiyuan: raise(ZHIYUAN, zhiyuan, 5), hangtian: raise(HANGTIAN, hangtian, 7), jiqi: raise(JIQI, jiqi, 9), shuniu: raise(SHUNIU, shuniu, 11) };
