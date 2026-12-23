// 图鉴 id → 模型说明。主线程和 Worker 都从这里取。
import { armor } from './armor.ts';
import { armor2 } from './armor2.ts';
import { armor3 } from './armor3.ts';
import { aircraft } from './aircraft.ts';
import { ships } from './ships.ts';
import { beasts } from './beasts.ts';
import { money } from './money.ts';
import { mutants } from './mutants.ts';
import { orion } from './orion.ts';
import { pioneer } from './pioneer.ts';
import { fauna } from './fauna.ts';
import type { Model } from './skin.ts';
import { tanks } from './tanks.ts';
import { trains } from './train.ts';
import { weapons } from './weapons.ts';
export const MODELS: Record<string, Model> = { ...weapons, ...tanks, ...aircraft, ...trains, ...ships, pioneer, orion, ...beasts, ...mutants, ...fauna, ...money, ...armor, ...armor2, ...armor3 };
