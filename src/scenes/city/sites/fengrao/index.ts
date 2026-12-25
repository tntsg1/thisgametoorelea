import type { SiteDef } from '../../site.ts';
import { oasis } from '../oasis/site.ts';
import { canals, cores } from './core.ts';
import { O, SITE } from './plan.ts';
import { towns } from './town.ts';
import { smoke, wars } from './war.ts';

const places = [...towns, ...cores, ...wars];
export const fengrao: SiteDef = oasis(O, { id: 'fengrao', siteKey: SITE, top: 140, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), patches: [canals], smoke, places: () => places });
