import type { Fire } from '../../fx.ts';
import { place, type Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { ASH, Site, floor, hash, jig, rng, type Era } from './kit.ts';
import { T, burntAt, lotAt, riverD, wallAt } from './plan.ts';
import { CIVIC_PLACES } from './civic.ts';
import { PALACE_PLACES } from './palace.ts';
import { RAIL_PLACES } from './rail.ts';
import { WALL_PLACES } from './wall.ts';
import { WAR_PLACES, WAR_SMOKE } from './war.ts';

/** 从一点往四周找，烧过的地方到哪里为止：连成一圈，边缘参差 */
function scar(c: P, cut: number, seed: number): P[] { const n = 150; return Array.from({ length: n }, (_, i): P => { const a = i / n * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a); let r = 60, last = 60; for (; r < 3600; r += 45) { const x = c[0] + ux * r, z = c[1] + uz * r; if (riverD(x, z) < 45 || wallAt(x, z) > -24) break; if (burntAt(x, z) > cut) last = r; else if (r - last > 260) break; } last = Math.max(40, last - 70 * hash(seed, i) - 40 * hash(i >> 2, seed)); return [c[0] + ux * last, c[1] + uz * last]; }); }
const WEST: P = [820, 3500], EAST: P = [4100, 4300]; let scars: P[][] | undefined;
/** 烧黑的地面：867 章开始淡下去，930 章前后看不出来 */
function ash(ch: number, e: Era): void {
  const k = ch < T.fire ? 0 : ch < T.hold ? 1.45 : ch < 870 ? 1.1 : ch < 885 ? .74 : ch < 905 ? .42 : ch < 930 ? .18 : 0; if (!k) return; const S = new Site(e, [0, 0], 0); scars ??= [scar(WEST, .3, 1), scar(WEST, .62, 2), scar(EAST, .3, 3), scar(EAST, .62, 4)]; scars.forEach((p, i) => S.area(p, jig(ASH[i % 2], i % 2 ? .72 : .84), (i % 2 ? .5 : .46) * k));
  /* 深一块浅一块：位置和大小都是乱的 */ const r = rng(8620); for (let i = 0; i < 900; i++) { const x = -520 + r() * 6200, z = 800 + r() * 4700, b = burntAt(x, z), R = 18 + r() * r() * 96, q = r(); if (b < .35 || riverD(x, z) < R + 30 || lotAt(x, z, R)) continue; S.area(Array.from({ length: 8 }, (_, j): P => { const a = j / 8 * Math.PI * 2, d = R * (.6 + .7 * hash(i, j)); return [x + Math.cos(a) * d * 1.3, z + Math.sin(a) * d]; }), jig(ASH[floor(q * 3)], .72 + .5 * r()), (.12 + .3 * r()) * k); }
}
export const places: Place[] = [place('sz:ash', [[-520, 700], [5700, 700], [5700, 5500], [-520, 5500]], [T.fire, T.hold, 870, 885, 905, 930], ash), ...WALL_PLACES, ...PALACE_PLACES, ...CIVIC_PLACES, ...RAIL_PLACES, ...WAR_PLACES];
export const smoke: Fire[] = [...WAR_SMOKE];
