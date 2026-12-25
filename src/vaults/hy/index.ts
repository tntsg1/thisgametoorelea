// 海涯行省的地下：20 号、182 号避难所，海北市下面的坑道和遗址；南部海域的珊瑚城。规格清单，主线程和 Worker 都用，只有数据。任务和进度见 docs/cloud/进度-海涯-地下.md。
import type { Spec } from '../spec.ts';
import { PHARMA_SPEC } from './pharma.plan.ts';
import { S20 } from './s20.ts';
import { S182 } from './s182.ts';
import { S70 } from './s70.ts';
import { S70B } from './s70b.ts';
import { SHANHU } from './shanhu.plan.ts';
import { SYAN } from './syan.ts';
import { V20S } from './sv20s.ts';
export const HAIYA: Spec[] = [S20, PHARMA_SPEC, S182, SYAN, V20S, SHANHU, S70, S70B];
