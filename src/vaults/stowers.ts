// 地面上的楼：规格在这里登记，几何在 btowers.ts 登记。每座楼一个目录里的两个文件：lx/<编号>.spec.ts 只放数据，lx/<编号>.ts 画每一层。
import type { Spec } from './spec.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { HOSPITAL } from './lx/hospital.spec.ts';
import { POWERSTATION } from './lx/fusion.spec.ts';
import { WATERWORKS } from './lx/intake.spec.ts';
import { CHANGGE } from './lx/changge.spec.ts';
import { AIRFIELD } from './lx/airport.spec.ts';
export const TOWERS: Spec[] = [KANGMAO, HOSPITAL, POWERSTATION, WATERWORKS, CHANGGE, AIRFIELD];
