// 图鉴 id → 模型。id 见 data/gallery.json。
import type { Exhibit } from '../types.ts';
import { MODELS } from './list.ts';
import { exhibit } from './skin.ts';
export const EXHIBITS: Record<string, () => Exhibit | Promise<Exhibit>> = Object.fromEntries(Object.entries(MODELS).map(([id, m]) => [id, () => exhibit(id, m)]));
