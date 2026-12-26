// 银月大教堂：各层的几何汇总。
import type { Draw } from '../raise.ts';
import { nave } from './jiao1.ts';
import { crypt, loft } from './jiao2.ts';
import { tower } from './jiao3.ts';
export const church: Record<string, Draw> = { 钟楼: tower, 阁楼: loft, 正堂: nave, 地下室: crypt };
