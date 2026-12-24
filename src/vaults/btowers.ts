// 地面上的楼：几何登记，由 tasks.ts 用。规格见 stowers.ts。
import { raise } from './raise.ts';
import { DUANDIAN } from './lx/duandian.spec.ts';
import { duandian } from './lx/duandian.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { kangmao } from './lx/kangmao.ts';
export const TBUILD: Record<string, ReturnType<typeof raise>> = { kangmao: raise(KANGMAO, kangmao, 3), duandian: raise(DUANDIAN, duandian, 5, { cast: [3, 1, 4, 3, 4] }) };
