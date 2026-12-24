// 地面上的楼：规格在这里登记，几何在 btowers.ts 登记。每座楼一个目录里的两个文件：lx/<编号>.spec.ts 只放数据，lx/<编号>.ts 画每一层。
import type { Spec } from './spec.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { ZHIYUAN } from './lx/zhiyuan.spec.ts';
import { HANGTIAN } from './lx/hangtian.spec.ts';
import { JIQI } from './lx/jiqi.spec.ts';
import { SHUNIU } from './lx/shuniu.spec.ts';
import { HOSPITAL } from './lx/hospital.spec.ts';
import { POWERSTATION } from './lx/fusion.spec.ts';
import { WATERWORKS } from './lx/intake.spec.ts';
import { COUNCIL } from './lx/council.spec.ts';
import { UNIV } from './lx/uni.spec.ts';
import { RY } from './lx/ruyue.spec.ts';
import { SKULL } from './lx/skull.spec.ts';
import { STOCK } from './lx/stock.spec.ts';
import { BANQUET } from './lx/banquet.spec.ts';
import { NIGHT } from './lx/nightcity.spec.ts';
export const TOWERS: Spec[] = [ KANGMAO, ZHIYUAN, HANGTIAN, JIQI, SHUNIU, HOSPITAL, POWERSTATION, WATERWORKS, COUNCIL, UNIV, RY, SKULL, STOCK, BANQUET, NIGHT ];
