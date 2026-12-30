// 锦川行省的地下：冠军研究所地下、赵府别馆地下、教堂的地下室和隧道、奇部落的巢、血山山底下的祭坛。规格清单，主线程和 Worker 都用，只有数据。任务和进度见 docs/cloud/进度-锦川-地下.md。
import type { Spec } from '../spec.ts';
import { S1 } from './s1.ts';
import { S2 } from './s2.ts';
import { S3 } from './s3.ts';
import { S4 } from './s4.ts';
import { XUESHAN } from './xs.ts';
export const JIN: Spec[] = [S1, S2, S3, S4, XUESHAN];
