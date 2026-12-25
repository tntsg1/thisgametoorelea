// 云间行省书里只提过一两句的八处小地方：见 spec.ts 开头和 ind2.ts。
import type { SiteDef } from '../../site.ts';
import { def } from '../haiya29/index.ts';
import { DEM } from './dem.ts';
import { ind2 } from './ind2.ts';
import { marks } from './marks.ts';
import { SPECS } from './spec.ts';

const ID = ['yjup', 'yjdown', 'yjcoast', 'yjtide', 'yjsilver', 'yjlab', 'yjfood'], TOP = [110, 80, 80, 40, 60, 80, 120];
export const YJTOWNS: SiteDef[] = [...SPECS.map((s, i) => def(s, ID[i], marks, { top: TOP[i], ...(s.n === 15 ? { changesAt: [391, 392] } : {}), ...(s.n === 17 ? { smoke: [{ at: [[112, -40, 120, .4, 46]], from: 0, to: 1e9, steam: true, R: 260 }] } : {}) }, DEM[s.n])), ind2];
