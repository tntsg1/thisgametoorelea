// 地面上的楼：几何登记，由 tasks.ts 用。规格见 stowers.ts。
import { raise } from './raise.ts';
import { CELLS } from './lx/cells.spec.ts';
import { cells } from './lx/cells.ts';
import { CHICKEN } from './lx/chicken.spec.ts';
import { chicken } from './lx/chicken.ts';
import { DUANDIAN } from './lx/duandian.spec.ts';
import { duandian } from './lx/duandian.ts';
import { IDEAL } from './lx/ideal.spec.ts';
import { ideal } from './lx/ideal.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { kangmao } from './lx/kangmao.ts';
import { MANSIONS } from './lx/mansions.spec.ts';
import { mansions } from './lx/mansions.ts';
import { YINYI } from './lx/yinyi.spec.ts';
import { yinyi } from './lx/yinyi.ts';
export const TBUILD: Record<string, ReturnType<typeof raise>> = { kangmao: raise(KANGMAO, kangmao, 3), duandian: raise(DUANDIAN, duandian, 5, { cast: [3, 1, 4, 3, 4] }), yinyi: raise(YINYI, yinyi, 7, { cast: [0, 1, 4, 3, 4] }), ideal: raise(IDEAL, ideal, 9, { cast: [0, 1, 4, 3, 4] }), mansions: raise(MANSIONS, mansions, 11, { cast: [4, 1, 2, 1, 4] }), cells: raise(CELLS, cells, 13, { cast: [0, 1, 4, 3, 4] }), chicken: raise(CHICKEN, chicken, 15, { cast: [0, 1, 4, 2, 4] }) };
