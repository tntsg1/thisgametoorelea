// 地面上的楼：几何登记，由 tasks.ts 用。规格见 stowers.ts。
import { raise } from './raise.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { kangmao } from './lx/kangmao.ts';
import { ZHIYUAN } from './lx/zhiyuan.spec.ts';
import { zhiyuan } from './lx/zhiyuan.ts';
export const TBUILD: Record<string, ReturnType<typeof raise>> = { kangmao: raise(KANGMAO, kangmao, 3), zhiyuan: raise(ZHIYUAN, zhiyuan, 5) };
