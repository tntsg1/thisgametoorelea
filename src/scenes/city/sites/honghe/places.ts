// 红河镇一带的手工场地。
import type { Place } from '../../kit.ts';
import { chem } from './chem.ts';
import { garrison } from './garrison.ts';
import { guild } from './guild.ts';
import { mati } from './mati.ts';
import { villages } from './village.ts';
import { hills } from './war.ts';
import { mines } from './mines.ts';
export const places: Place[] = [...mines, mati, garrison, ...guild, chem, ...hills, ...villages];
