// 最小的场地：山间盆地里的一座县城。docs/cloud/场地写法.md 里逐段讲解；测试也用它，所以这里的写法一定能跑。
import { Surf } from '../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../src/shared/noise.ts';
import { M } from '../../../src/scenes/city/city.ts';
import { GRASS, bx, lampRow, place, street } from '../../../src/scenes/city/kit.ts';
import { C as MC, mx } from '../../../src/scenes/city/pal.ts';
import { Path, curve, type P } from '../../../src/scenes/city/poly.ts';
import { RoadCls, Z, road, within, wn, type Site, type SiteDef } from '../../../src/scenes/city/site.ts';
import { dem } from './dem.ts';

function open(): Site {
  // 平面：东西向的河，两条干道在桥头相交，外面一条土路；北边一座手工水厂
  const W: P[] = curve([[-5200, 900], [-2600, 500], [-300, 700], [1900, 250], [5200, 600]], 120), bank = new Path([W], 1500), hw = 34;
  const YARD: P[] = [[600, -1500], [1000, -1500], [1000, -1180], [600, -1180]];
  const river = (x: number, z: number) => (bank.near(x, z)?.d ?? 1e4) - hw + wn(x, z, 260, 5) * 9, place2 = within([['works', YARD]]);
  // 离中心多远算出城：半径 2.3 公里左右，边界进进退退
  const out = (x: number, z: number) => Math.hypot(x, z * 1.15) / 2300 + .28 * wn(x, z, 1500, 3), flat = (x: number, z: number) => mix(dem(x, z), 205, .8), LV = 200;
  return {
    center: [0, -200],
    weight: (x, z) => 1 - smooth(1.3, 1.9, out(x, z)), plain: flat,
    ground(x, z, g) {
      const d = river(x, z), h = flat(x, z) + wn(x, z, 190, 8) * 1.2; g.water = d < 14 ? LV : -Infinity; g.h = d < 0 ? LV - Math.min(4, .4 - d / 9) : mix(LV + .3, h, smooth(0, 90, d));
      g.veg = clamp(out(x, z) - .7) * .8; g.surf = d < 8 ? Surf.Mud : g.veg > .1 ? Surf.Auto : Surf.Grass; g.surfW = d < 8 ? 1 : .5;
    },
    river, region: [[-4600, -4300], [4600, -4300], [4600, 4300], [-4600, 4300]],
    lines: [road('main', [[-4400, -350], [-1500, -250], [800, -420], [4400, -300]], 13, RoadCls.Art, { ruin: .25 }), road('bridge', [[150, -4200], [0, -1500], [-80, 300], [250, 2200], [200, 4200]], 11, RoadCls.Art, { ruin: .3 }), road('lane', [[-3900, 1900], [-1200, 1500], [1500, 1800], [3900, 1500]], 4, RoadCls.Dirt)],
    zone(x, z) { const e = out(x, z); if (place2(x, z)) return Z.Place; return e > 1.25 ? Z.Wild : e > .95 ? Z.Field : z > 900 && x > 0 ? Z.Industry : e < .35 ? Z.Urban : Z.OldRes; },
    dense: (x, z) => 1 - smooth(.7, 1, out(x, z)), wild: (x, z) => clamp(.25 + out(x, z) * .4), height: (_x, _z, _b, r) => 12 + 22 * r() * r(), farm: (_x, _z, ch) => ch < 300 ? 'idle' : 'crop',
    places: [place('works', YARD, [300], (ch, e) => { // 第 300 章修好的水厂：清水池、机房、一圈路灯（推测）
      e.areas.push({ p: YARD, c: GRASS }); e.streets.push(street([[600, -1190], [1000, -1190]], 4)); e.blds.push(bx(720, -1400, 26, 11, 9, 'shed', 'concrete', mx(MC.concrete, MC.ceramic, .3)), bx(880, -1330, 34, 34, 4, 'plain', 'concrete', MC.concrete, { m: M.Tank, lit: 0 })); if (ch >= 300) lampRow(e.items, [[610, -1200], [990, -1200]], 40);
    })], place: place2,
  };
}
export const demo: SiteDef = { id: 'demo', siteKey: 'll:111.2,33.1', bounds: [-4900, -4600, 4900, 4600], top: 40, changesAt: [300], open };
