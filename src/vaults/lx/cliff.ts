// 外围连体大厦：把三份楼层画法合到一起。楼层表和依据见 cliff.spec.ts。
import type { Draw } from '../raise.ts';
import { deep } from './cliffdeep.ts';
import { guards } from './cliffguard.ts';
import { halls } from './cliffhall.ts';
import { dwell } from './cliffhome.ts';
export const cliff: Record<string, Draw> = { ...dwell, ...halls, ...guards, ...deep };
