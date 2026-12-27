// 塔桑河一段的地面：真实的三角洲平原，河从中间流过。大堤、水渠、蓄洪区、洪水都随章节变，放在一条地形改动里。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { bank } from '../../course.ts';
import type { GroundX } from '../../../../shared/terrain.ts';
import { site } from '../../../../shared/geo.ts';
import { BOX, SITE, T, basinD, canalAt, clamp, cofferAt, crestAt, floodY, hillAt, mix, oldT, plain, riseAt, riverAt, smooth, weightAt, wn } from './plan.ts';

export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; g.veg = clamp(.5 + .4 * wn(x, z, 260, 31) + .2 * wn(x, z, 60, 32)); const r = riverAt(x, z); if (r) { g.h = bank(g.h, r, 26, g, 0); if (r.d < 0) { g.h = Math.min(g.h, r.lv - .4 - 8.6 * smooth(0, -110, r.d)); g.surf = Surf.Mud; } }
}
const F = site(SITE), DIR = ((): number[] => { const a = F.dir(0, 0), b = F.dir(0, 900), v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(v[0], v[1], v[2]); return v.map(q => q / l); })();
const wet = (g: Ground, y: number, still = false): void => { g.water = y; const f = (g as GroundX).flow; if (f) { if (still) [f.x, f.y, f.z] = DIR; f.lv = y; if (still) { f.fall = 2e-4; f.hw = 160; } } };
/** 大堤：离水边 14 米起坡，堤顶宽 9 米；坝头加宽成一块平地 */
const RUN = 14, WIDE = 9;
export const works: TerrainPatch = { id: 'tasang:works', siteKey: SITE, bounds: [...BOX], order: 40, changesAt: [T.flood, T.wet, T.drain, T.work, T.close, T.dam], apply(x, z, ch, g) {
  const k = weightAt(x, z); if (k < .02) return; const r = riverAt(x, z), base = g.h, d = r ? r.d : 1e4;
  if (r && d < 120) {
    const lv = r.lv, up = riseAt(x, z, ch) * k, top = crestAt(z, lv, ch), head = 26 * smooth(70, 22, Math.abs(z - 700)) * (ch >= T.work ? 1 : 0), gap = ch >= T.flood && ch < T.work ? smooth(260, 120, Math.abs(oldT(x, z) - 40)) + smooth(.35, .6, wn(x, z, 420, 33)) : 0, H = mix(top, base, Math.min(1, gap)), hard = ch >= T.dam;
    const inner = lv + .3 + (H - lv - .3) * smooth(-2, RUN, d), outer = H - Math.max(0, d - RUN - WIDE - head) / 2.6, h = d < RUN ? inner : outer; if (d > -2 && h > base) { g.h = mix(base, h, k); if (d < RUN && hard) { g.surf = Math.abs(z - 700) < 90 + 30 * wn(x, z, 60, 37) ? Surf.Concrete : Surf.Gravel; g.surfW = .9; g.veg = 0; } else if (d < RUN + WIDE + head) { g.surf = Surf.Dirt; g.surfW = .8; g.veg = .1; } else { g.surf = Surf.Grass; g.surfW = .7; g.veg = Math.min(g.veg, .35); } }
    if (up > .02 && d < RUN + 2 && g.h < lv + up) wet(g, lv + up);
  }
  const cf = cofferAt(x, z, ch); if (cf < .97 && d < 0) { g.h = .45 + .25 * wn(x, z, 40, 42); g.water = -Infinity; g.surf = Surf.Mud; g.surfW = 1; g.veg = 0; return; }
  if (ch < T.flood || ch >= T.dam) { // 水渠：两边有小土埂，新渠抹了水泥
    const c = canalAt(x, z, ch); if (c < 15 && d > 22) { const lv = 4.55, hard = ch >= T.dam; if (c < 0) { g.h = Math.min(g.h, lv - 1.7 * smooth(0, -3.4, c) - .1); wet(g, mix(g.h - .1, lv, smooth(0, .4, k)), true); g.veg = 0; g.surf = hard ? Surf.Gravel : Surf.Mud; g.surfW = .95; } else { const e = c < 3 ? mix(lv - .1, 5.9, c / 3) : c < 7 ? 5.9 : mix(5.9, base, smooth(7, 15, c)); g.h = mix(g.h, c < 7 ? e : Math.max(e, g.h), k); g.surf = hard && c < 2.6 ? Surf.Gravel : Surf.Dirt; g.surfW = .85 * smooth(15, 7, c); g.veg *= .25; } }
  }
  if (ch >= T.dam) { // 蓄洪区：矮堤，里面挖低半米，最低处常年有水
    const b = basinD(x, z); if (b < 22 && d > 60) { const dyke = 8.1 - Math.max(0, Math.abs(b) - 2.6) / 2.4; if (dyke > base) { g.h = mix(base, dyke, k); g.surf = Math.abs(b) < 2.6 ? Surf.Dirt : Surf.Grass; g.surfW = .7; g.veg = .15; } else if (b < 0) { const low = smooth(-60, -420, b) * smooth(-.15, .3, wn(x, z, 760, 34)); g.h -= (.35 + 1.1 * low) * k; g.veg = clamp(.4 + .3 * wn(x, z, 180, 35)); if (g.h < 4.25) wet(g, 4.25, true); } }
  }
  if (ch >= T.flood && ch < T.drain) { const q = floodY(x, z, ch), e = smooth(3900, 2600, Math.hypot(x - 260, z - 500) + 900 * wn(x, z, 1500, 36) + 420 * wn(x, z, 520, 38) + 130 * wn(x, z, 170, 39)) * k, y = mix(base - 1, q, smooth(.05, .7, e)); if (y > g.h + .03 && y > g.water) { wet(g, y, true); g.veg = Math.min(g.veg, .2); } if (g.h < y + .5 && d > 0) { g.surf = Surf.Mud; g.surfW = Math.max(g.surfW, .85 * e); } }
  if (ch >= T.camp && ch < T.drain && hillAt(x, z) > 3) { g.veg *= .3; g.surf = Surf.Dirt; g.surfW = .7; }
} };
