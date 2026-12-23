// 图鉴 id → 模型。id 见 data/gallery.json。
import type { Exhibit } from '../types.ts';
import { silver } from './money.ts';
export const EXHIBITS: Record<string, () => Exhibit | Promise<Exhibit>> = { m_silver: silver };
