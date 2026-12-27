// 集市和乡下的牲口、板车，从别处借来的，凑在一起方便引用。
import { cow } from '../../farm.ts';
import type { Pen } from './kit.ts';
export { camel, goods, hearth, wagon } from '../luoye/lib.ts';
export const cow2 = (p: Pen, seed: number): void => cow(p.f(), 0, 0, 0, seed);
