// 云下市的地面：高程照真实地形，低处垫到高过江面；江边是石砌的防洪堤，湖边是缓坡，水巷两岸是直立的石驳岸（都是推测）。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';
import { PIT, pitR } from './pit.ts';
import { HIVE, LV, canalD, lakeD, lotD, outAt, riverD, side, wildAt } from './plan.ts';

/** 电视塔脚下的山头削平一块 */ const TOP = 78;
/** 不含江河湖的地面 */
export function plain(x: number, z: number): number {
  const h0 = dem(x, z), h = Math.max(h0, LV + 2.9 + .1 * h0) + noise2(x / 90, z / 90, 41) * .3 + noise2(x / 26, z / 26, 42) * .07, d = riverD(x, z); if (z > 9600 && x > 100 && x < 1300) { const k = lotD('tower', x, z); if (k < 90) return mix(TOP, h, smooth(0, 90, k)); }
  return d < 140 ? Math.max(h, LV + 6.4 - 2.2 * smooth(20, 140, d)) : h + 9 * (1 - smooth(480, 1700, Math.hypot(x - HIVE[0], z - HIVE[1])));
}
/** 城里一侧砌了石堤的江段：0 是土岸，1 是石堤 */
const quay = (x: number, z: number) => smooth(250, -500, outAt(x, z)) * (side(x, z) > 0 ? 1 : smooth(-.35, -.1, wn(x, z, 1400, 43)));
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z), n = wn(x, z, 260, 44), w = wildAt(x, z); let h = plain(x, z); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0;
  g.veg = o < -60 ? Math.max(.1 + .3 * w * smooth(-.1, .5, n), smooth(-700, -200, o + 100 * n) * (.45 + .5 * smooth(-.4, .1, wn(x, z, 130, 48)))) : clamp(.6 + .4 * n + .25 * wn(x, z, 900, 45));
  const d = riverD(x, z), l = lakeD(x, z), c = canalD(x, z), q = d < 160 ? quay(x, z) : 0;
  if (l < 90) { if (l < 0) { g.water = LV + .5; g.veg = 0; g.surf = Surf.Mud; g.surfW = 1; h = LV + .5 - Math.min(3.6, .3 - l / 26); } else { const k = smooth(0, 60, l); h = mix(LV + .75, h, k); g.veg *= smooth(1, 14, l); if (l < 10) { g.surf = l < 3 ? Surf.Mud : Surf.Grass; g.surfW = .8; } } }
  if (c < 26 && l > 0) { if (c < 0) { g.water = LV + .5; g.veg = 0; g.surf = Surf.Mud; g.surfW = 1; h = LV - 1.5; } else { h = mix(LV + 2.5, h, smooth(1, 24, c)); g.veg *= smooth(3, 20, c); g.surf = Surf.Paving; g.surfW = 1 - smooth(3, 12, c); } }
  if (d < 160) {
    if (d < 0) { g.water = LV; g.veg = 0; g.surf = d > -12 ? Surf.Mud : Surf.Gravel; g.surfW = 1; h = LV - Math.min(9, .4 - d / 11); }
    else { // 石堤：水边一条窄滩，八米宽的石坡升到堤顶；土岸：四十米缓坡
      const dirt = mix(LV + .25, h, smooth(0, 60, d)), dyke = mix(LV + .3, h, smooth(4, 15, d)), k = q; h = mix(dirt, dyke, k); g.veg *= smooth(4, mix(46, 26, k), d); if (d < mix(26, 17, k)) { g.surf = k > .5 ? Surf.Concrete : d < 6 ? Surf.Mud : Surf.Grass; g.surfW = .9; }
    }
  }
  const e = Math.hypot(x - HIVE[0], z - HIVE[1]); if (e < 1900) g.veg *= smooth(700, 1900, e);
  if (e < 130) { const k = 1 - smooth(-9, 1, e - pitR(Math.atan2(z - HIVE[1], x - HIVE[0]))); h -= PIT * k; if (k > 0) { g.water = LV + 1.2; g.veg = 0; g.surf = Surf.Mud; g.surfW = k; } }
  g.h = h;
}
