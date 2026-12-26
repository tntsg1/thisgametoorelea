import type { SiteDef } from '../../site.ts';
import { oasis } from '../oasis/site.ts';
import { castles } from './fort.ts';
import { O, SITE, mound } from './plan.ts';
import { smoke as fires, towns } from './town.ts';
import { smoke, wars } from './war.ts';
import { pad, smoke as stacks, works } from './works.ts';

const places = [...castles, ...towns, ...wars, works];
export const mihuan: SiteDef = oasis(O, { id: 'mihuan', siteKey: SITE, top: 200, town: mound, shape: pad, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), smoke: [...fires, ...smoke, ...stacks], places: () => places });
