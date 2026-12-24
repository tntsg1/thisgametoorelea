// 云上市、云下市、永东市的内部：规格清单（主线程和 Worker 都用，只有数据）。清单和进度见 docs/cloud/进度-云间-内部.md。
import type { Spec } from '../spec.ts';
import { HUB } from './shub.ts';
export const YUN: Spec[] = [HUB];
