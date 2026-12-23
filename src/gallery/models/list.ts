// 图鉴 id → 模型说明。主线程和 Worker 都从这里取。
import type { Model } from './skin.ts';
import { weapons } from './weapons.ts';
export const MODELS: Record<string, Model> = { ...weapons };
