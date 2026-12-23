// 图鉴 id → 模型说明。主线程和 Worker 都从这里取。
import { aircraft } from './aircraft.ts';
import { ships } from './ships.ts';
import type { Model } from './skin.ts';
import { tanks } from './tanks.ts';
import { trains } from './train.ts';
import { weapons } from './weapons.ts';
export const MODELS: Record<string, Model> = { ...weapons, ...tanks, ...aircraft, ...trains, ...ships };
