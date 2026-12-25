// 卫府城的场地是裸土和干草，外面是长满荒草的平原。场地边上接一圈过渡：裸土往外两三公里慢慢淡掉，边上参差不齐。
// 用的是场地自己的地面公式，两边的裸土连得上。场地自己在边线以内几百米就淡回了荒草，这一段也补成裸土，不然城外有一圈绿框；场地里的田、路、房子一样不动。宽窄是推测。
import { Surf, type TerrainPatch } from '../../../contracts/world.ts';
import { bank } from '../../shared/basin.ts';
import { site } from '../../shared/geo.ts';
import { mix, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { wn } from '../city/site.ts';
import { BOX, SITE, weightAt } from '../city/sites/weifu/plan.ts';
import { ground } from '../city/sites/weifu/terrain.ts';

const FAR = 3400, F = site(SITE), Q: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
export const ring: TerrainPatch = { id: 'land:jc_ring', siteKey: SITE, bounds: [BOX[0] - FAR, BOX[1] - FAR, BOX[2] + FAR, BOX[3]], order: 23, apply(x, z, _ch, g: GroundX) {
  const dx = Math.max(BOX[0] - x, 0, x - BOX[2]), dz = Math.max(BOX[1] - z, 0), d = Math.hypot(dx, dz); if (d >= FAR || g.water > g.h || d <= 0 && weightAt(x, z) > .995) return;
  const R = 1750 + 1500 * wn(x, z, 1900, 61) + 700 * wn(x, z, 620, 62) + 260 * wn(x, z, 190, 63), k0 = 1 - smooth(0, Math.max(500, Math.min(FAR, R)), d); if (k0 <= .01) return;
  const o = F.toLL(x, z), k = k0 * smooth(.02, .3, bank(o.lon, o.lat).d); if (k <= .01) return;
  ground(x, z, Q); g.veg = Math.min(g.veg, mix(g.veg, Q.veg, k)); const w = Q.surfW * k; if (w > g.surfW) { g.surf = Surf.Dirt; g.surfW = w; }
} };
