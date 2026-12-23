// 红河镇一带的手工场地。
import type { Place } from '../../kit.ts';
import { garrison } from './garrison.ts';
import { guild } from './guild.ts';
import { mati } from './mati.ts';
import { mines } from './mines.ts';
export const places: Place[] = [...mines, mati, garrison, ...guild];
