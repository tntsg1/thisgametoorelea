// 地面上的楼：几何登记，由 tasks.ts 用。规格见 stowers.ts。
import { raise } from './raise.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { kangmao } from './lx/kangmao.ts';
import { HOSPITAL } from './lx/hospital.spec.ts';
import { hospital } from './lx/hospital.ts';
import { POWERSTATION } from './lx/fusion.spec.ts';
import { powerstation } from './lx/fusion.ts';
import { WATERWORKS } from './lx/intake.spec.ts';
import { waterworks } from './lx/intake.ts';
export const TBUILD: Record<string, ReturnType<typeof raise>> = { kangmao: raise(KANGMAO, kangmao, 3), hospital: raise(HOSPITAL, hospital, 5), fusion: raise(POWERSTATION, powerstation, 7), intake: raise(WATERWORKS, waterworks, 11) };
