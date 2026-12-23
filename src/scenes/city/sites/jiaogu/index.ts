// 嚼骨部落的老营，和它周围的平原：一条荒了的旧公路、几片撂荒田、一个被抢空的小村。
// 原文只写了嚼骨部落在河谷中西部起家，没有写营地在哪、什么样，位置和布局都是推测，见 camp.ts。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { RoadCls, Z, road, within, wn, type Site, type SiteDef } from '../../site.ts';
import { A, B, LOT, camp } from './camp.ts';
import { dem } from './dem.ts';

const HAMLET: P = [905, 520];
function open(): Site {
  const out = (x: number, z: number) => Math.hypot(x, z) / 1450 + .16 * wn(x, z, 1300, 3), flat = (x: number, z: number) => dem(x, z) + wn(x, z, 340, 8) * 1.1 + wn(x, z, 90, 9) * .3, place = within([['camp', LOT]]), ham = (x: number, z: number) => Math.hypot(x - HAMLET[0], z - HAMLET[1]) / 250 + .3 * wn(x, z, 160, 12), field = (x: number, z: number) => wn(x, z, 520, 14) > .12;
  const inner = (x: number, z: number) => Math.hypot(x / (A + 30), z / (B + 30));
  return {
    center: [0, 0], weight: (x, z) => 1 - smooth(1, 1.62, out(x, z)), plain: flat,
    ground(x, z, g) {
      const k = smooth(.92, 1.5, inner(x, z)); g.water = -Infinity; g.h = mix(dem(x, z) + wn(x, z, 340, 8) * .5, flat(x, z), k);
      // 营地周围的树早被砍光了，往外才慢慢有林子
      g.veg = clamp((.16 + .62 * smooth(-.1, .5, wn(x, z, 300, 15)) + .14 * wn(x, z, 70, 16)) * smooth(1, 2.6, inner(x, z)) + .05); /* 墙外直接是平原自己的颜色，只有贴着墙的一圈踩成了土 */ const t = 1 - smooth(.98, 1.16 + .08 * wn(x, z, 60, 18), inner(x, z)); g.surf = t > 0 ? Surf.Dirt : Surf.Auto; g.surfW = .7 * t;
    },
    region: [[-2500, -2500], [2500, -2500], [2500, 2500], [-2500, 2500]],
    lines: [road('old', [[-2700, 1010], [-1300, 640], [-300, 512], [620, 640], [1500, 760], [2700, 610]], 5.5, RoadCls.Hwy, { ruin: .75 }), road('spur', [[-62, 330], [-84, 410], [-140, 545]], 4, RoadCls.Dirt, { raw: true }), road('north', [[-1500, -2700], [-900, -1100], [-620, -200], [-560, 380], [-700, 560]], 3.4, RoadCls.Dirt, { raw: true })],
    zone: (x, z) => place(x, z) ? Z.Place : ham(x, z) < 1 ? Z.Village : inner(x, z) > 1.5 && field(x, z) ? Z.Field : Z.Wild,
    dense: (x, z) => .82 * (1 - smooth(.6, 1.05, ham(x, z))), wild: (x, z) => clamp(.6 + .3 * wn(x, z, 260, 17)), ruin: () => .9, worn: () => .9, marks: () => .12, farm: () => 'idle', lit: () => true,
    places: [camp], place,
  };
}
export const jiaogu: SiteDef = { id: 'jiaogu', siteKey: 'll:109,34.4', bounds: [-4200, -4200, 4200, 4200], top: 42, changesAt: [188, 332, 345, 600], open };
