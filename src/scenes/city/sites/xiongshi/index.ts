import type { SiteDef } from '../../site.ts';
import { oasis } from '../oasis/site.ts';
import { palace, plaza, terraces } from './palace.ts';
import { norths, shape, works } from './north.ts';
import { HIT, O, SITE, T } from './plan.ts';
import { lake, quarters } from './quarter.ts';
import { towns } from './town.ts';

const places = [...towns, plaza, palace, ...quarters, ...norths];
/** 空袭以后冒了几十章的烟（428–451） */
const smoke = [{ at: HIT.slice(0, 7).map(([x, z, r]): [number, number, number, number, number] => [x, z, 110 + r * 1.3, .5 + r / 260, 5]), from: T.war, to: T.win, black: true, R: 3200 }];
export const xiongshi: SiteDef = oasis(O, { id: 'xiongshi', siteKey: SITE, top: 130, shape, changesAt: [...new Set([...places.flatMap(p => p.changesAt), T.gone, T.port, T.rail])].sort((a, b) => a - b), patches: [terraces, lake, works], smoke, places: () => places });
