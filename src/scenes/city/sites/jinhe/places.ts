import type { Place } from '../../kit.ts';
import { den } from './den.ts';
import { ferments } from './ferment.ts';
import { inst } from './inst.ts';
import { mall } from './mall.ts';
import { metro, stops } from './metro.ts';
import { oldq, outposts } from './oldq.ts';
import { store } from './store.ts';
import { cross, drop, fights } from './war.ts';
/** 先放切街坊的场地，再放盖在街上的布置 */
export const places: Place[] = [inst, ...ferments, mall, den, oldq, metro, store, drop, ...stops, cross, ...outposts, ...fights];
