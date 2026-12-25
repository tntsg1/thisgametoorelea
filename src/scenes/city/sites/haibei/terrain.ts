// 海北市的地面：真实高程整平一部分，加上旧战争的弹坑。城里没有菌毯，表土是两百年风化的混凝土渣（792）。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { LOTS, local, outAt, pitAt, plain, poolY, razed, wildAt } from './plan.ts';
export { plain };
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z), p = pitAt(x, z), n = wn(x, z, 210, 44); let h = plain(x, z) + p.k; g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0;
  const w = wildAt(x, z), city = 1 - smooth(-420, 60, o + 240 * n + 90 * wn(x, z, 70, 49)); g.veg = mix(clamp(.55 + .4 * wn(x, z, 640, 45)), clamp(.03 + .3 * w + .14 * n), city);
  if (city > .02) { const k = razed(x, z); g.surf = k + .3 * n > .5 ? Surf.Rubble : wn(x, z, 90, 46) > .1 ? Surf.Gravel : Surf.Dirt; g.surfW = city * clamp(.45 + .4 * k + .25 * wn(x, z, 60, 47)); }
  if (p.d < 30) { g.veg *= smooth(-4, 30, p.d); g.surf = p.d < -10 ? Surf.Mud : Surf.Rubble; g.surfW = Math.max(g.surfW, .9 * (1 - smooth(4, 30, p.d))); if (p.d < 0) { const y = poolY(p.i); if (h < y) g.water = y; } }
  for (const q of LOTS) { const [s, t] = local(q.id, x, z), d = Math.max(Math.abs(s) - q.a, Math.abs(t) - q.b); if (d < 40) { const k = 1 - smooth(-4, 40, d); g.veg = mix(g.veg, q.id === 'fort' ? .02 : .1, k); if (q.id === 'fort') { g.surf = Surf.Rubble; g.surfW = Math.max(g.surfW, .8 * k); } } }
  g.h = h;
}
/** 坑底的水当作湖：路和楼都绕开 */
export const lakeD = (x: number, z: number) => { const p = pitAt(x, z); return p.d > 60 ? 1e4 : p.d + 26; };
