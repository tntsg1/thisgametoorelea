// 大荒漠的剖面：规格清单，主线程和 Worker 都用，只有数据。
import type { Spec } from '../spec.ts';
import { JIZUO } from './base.spec.ts';
import { S0 } from './v0.ts';
import { LETU } from './v13.ts';
import { YY } from './yy.ts';
export const HUANGMO: Spec[] = [JIZUO, S0, YY, LETU];
