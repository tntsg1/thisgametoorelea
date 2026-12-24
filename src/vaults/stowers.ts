// 地面上的楼：规格在这里登记，几何在 btowers.ts 登记。每座楼一个目录里的两个文件：lx/<编号>.spec.ts 只放数据，lx/<编号>.ts 画每一层。
import type { Spec } from './spec.ts';
import { CELLS } from './lx/cells.spec.ts';
import { CHICKEN } from './lx/chicken.spec.ts';
import { DUANDIAN } from './lx/duandian.spec.ts';
import { IDEAL } from './lx/ideal.spec.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { MANSIONS } from './lx/mansions.spec.ts';
import { YINYI } from './lx/yinyi.spec.ts';
export const TOWERS: Spec[] = [KANGMAO, DUANDIAN, YINYI, IDEAL, MANSIONS, CELLS, CHICKEN];
