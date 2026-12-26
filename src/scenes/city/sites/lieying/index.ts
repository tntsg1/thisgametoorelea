import type { SiteDef } from '../../site.ts';
import { oasis } from '../oasis/site.ts';
import { castles, mound } from './castle.ts';
import { O, SITE } from './plan.ts';
import { smoke, towns } from './town.ts';

const places = [...castles, ...towns];
export const lieying: SiteDef = oasis(O, { id: 'lieying', siteKey: SITE, top: 140, town: mound, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), smoke, places: () => places });
