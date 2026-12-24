// 废弃的航天研究所，和它周围的平原：一条荒了的旧公路、撂荒田、一个倒光了的职工村。
// 原文只有一句话（366）：企业远行队从东海岸往西走，进去找补给，在里面找到一根避难所能用的聚变燃料棒。在哪里、什么样都没有写，位置和布局全是推测，见 yard.ts。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { RoadCls, Z, road, within, wn, type Site, type SiteDef } from '../../site.ts';
import { dem } from './dem.ts';
import { LOT, institute } from './yard.ts';

const HAMLET: P = [-700, 400];
function open(): Site {
  const out = (x: number, z: number) => Math.hypot(x, z) / 1500 + .16 * wn(x, z, 1300, 3), flat = (x: number, z: number) => dem(x, z) + wn(x, z, 340, 8) * .8 + wn(x, z, 90, 9) * .25, place = within([['institute', LOT]]), ham = (x: number, z: number) => Math.hypot(x - HAMLET[0], z - HAMLET[1]) / 330 + .3 * wn(x, z, 160, 12), field = (x: number, z: number) => wn(x, z, 520, 14) > -.05, inner = (x: number, z: number) => Math.hypot(x / 205, z / 165);
  return {
    center: [0, 0], weight: (x, z) => 1 - smooth(1, 1.62, out(x, z)), plain: flat,
    ground(x, z, g) {
      const k = smooth(.85, 1.6, inner(x, z)), w = wn(x, z, 60, 18); g.water = -Infinity; g.h = mix(dem(0, 0) + wn(x, z, 120, 8) * .12, flat(x, z), k);
      /* 院里从砖缝长出来的草，院外是荒地和成片的林子 */ g.veg = clamp(mix(.34 + .2 * w, .3 + .6 * smooth(-.15, .45, wn(x, z, 300, 15)) + .14 * w, k)); g.surf = Surf.Auto; g.surfW = 0;
    },
    region: [[-2500, -2500], [2500, -2500], [2500, 2500], [-2500, 2500]],
    lines: [road('old', [[-2700, 250], [-1300, 236], [-420, 214], [8, 209], [520, 214], [1400, 250], [2700, 330]], 5.5, RoadCls.Hwy, { ruin: .8 }), road('spur', [[8, 209], [12, 170], [14, 129]], 4.4, RoadCls.Hwy, { ruin: .7 }), road('farm', [[-900, -2700], [-780, -900], [-660, 215], [-560, 900], [-300, 2700]], 3, RoadCls.Dirt, { raw: true })],
    zone: (x, z) => place(x, z) ? Z.Place : ham(x, z) < 1 ? Z.Village : inner(x, z) > 1.6 && field(x, z) ? Z.Field : Z.Wild,
    dense: (x, z) => .9 * (1 - smooth(.7, 1.05, ham(x, z))), wild: (x, z) => clamp(.62 + .3 * wn(x, z, 260, 17)), ruin: () => .95, worn: () => .95, marks: () => .1, farm: () => 'idle',
    places: [institute], place,
  };
}
export const hangtian: SiteDef = { id: 'hangtian', siteKey: 'll:112.24,32.63', bounds: [-4200, -4200, 4200, 4200], top: 36, changesAt: [352, 358], open };
