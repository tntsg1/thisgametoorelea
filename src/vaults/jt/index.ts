// 军团行省的剖面：规格清单，主线程和 Worker 都用，只有数据。进度见 docs/cloud/进度-军团行省.md。
import type { Spec } from '../spec.ts';
import { COUNCIL, HALL } from './gry.spec.ts';
import { S17V } from './s17.ts';
import { TOWER } from './ta.spec.ts';
import { V3 } from './v3.ts';
export const JUNTUAN: Spec[] = [V3, HALL, COUNCIL, TOWER, S17V];
