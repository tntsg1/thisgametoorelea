// 环形岛场地里的地面：全是填出来的硬地，边上一圈碎混凝土（661），西北是直岸壁的货运码头。做法在 nanhai/ground.ts。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { landOf, near0 } from '../nanhai/ground.ts';
import { isle } from './isle.ts';
import { BOX, PORTQ, SITE, WALL_Y, wallD } from './plan.ts';

const { shore } = isle;
export const land = landOf({ id: 'huanxing', site: SITE, isle, box: BOX, flats: [], quays: [PORTQ], wall: wallD, wallY: WALL_Y, town: () => -200, farms: 0, open: () => 1e3, hard: () => -40, eras: [],
  also: (x, z, _ch, g) => { if (g.h < -.4) return; const d = shore(x, z), n = wn(x, z, 60, 31), m = wn(x, z, 14, 32); g.veg = 0; g.surf = Surf.Concrete; g.surfW = clamp(.88 + .1 * n - .16 * smooth(.3, .8, m) - .14 * near0(d, 6, 16)); } });
