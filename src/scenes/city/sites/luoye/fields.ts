// 城外的田（457 起）：平原开阔，城里住的人多，周围开成一块块田；城往外长就占掉一块。原文只写了平原开阔、没有废墟隔断（517），田和农舍是推测。
import { M } from '../../city.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { obb } from '../../poly.ts';
import { wn } from '../../site.ts';
import { people } from '../ruigu/lib.ts';
import { bushes, trees } from '../../north/kit.ts';
import { BRICKS, HUE, MC, MUD, Site, TILES, T, jig, mx, rng, slim, truck, type P, type RGB } from './lib.ts';
import { AIR, POND, POW, STAGES, T as C, hwyAt, creekAt, railAt, riverAt } from './plan.ts';
import { at as ground, cityAt } from './terrain.ts';

interface Field { p: P[]; c: P; u: P; a: number; b: number; k: number; seed: number }
const G = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }, high = (x: number, z: number) => { ground(x, z, 457, G); return G.h; };
/** 两片走向不同的田：河北岸、城西。先分成宽窄不一的条，每条各自切段 */
let list: Field[] | undefined; const fields = (): Field[] => {
  if (list) return list; list = []; const box = [-12750, -3480, -5450, 560];
  for (let row = -64; row < 64; row++) { const r = rng(row * 131 + 7717), a = .06 + .1 * Math.sin(row * .11), u: P = [Math.cos(a), Math.sin(a)], b = 27 + r() * 26, y = row * 88 + r() * 6; let x = -4600 + r() * 90; while (x < 4600) { const L = 60 + r() * 95, seed = (row * 197 + Math.round(x)) & 65535, k = Math.floor(r() * 7), cx = x + L, c: P = [-9000 + cx * u[0] - y * u[1], -1500 + cx * u[1] + y * u[0]]; x += L * 2 + (r() < .16 ? 16 : 5);
      if (c[0] < box[0] || c[0] > box[2] || c[1] < box[1] || c[1] > box[3] || wn(c[0], c[1], 780, 91) < -.22 && c[1] > -3000 || c[1] < -2900 && c[0] > -11200) continue;
      const w = (s: number, t: number): P => [c[0] + u[0] * s - u[1] * t, c[1] + u[1] * s + u[0] * t], p = [w(-L + r() * 5, -b), w(L, -b + r() * 3), w(L - r() * 6, b), w(-L, b - r() * 3)], q = [...p, c, w(-L / 2, 0), w(L / 2, 0)];
      if (q.some(([X, Z]) => (riverAt(X, Z)?.d ?? 1e4) < 58 || (creekAt(X, Z)?.d ?? 1e4) < 15 || hwyAt(X, Z) < 24 || (railAt(X, Z)?.d ?? 1e4) < 30 || Math.abs(Z - AIR.z + 60) < 215 && Math.abs(X - AIR.x) < AIR.L + 140 || Math.hypot(X - POW.x, Z - POW.z) < 260 && Math.abs(Z - POW.z) < 180 || Math.hypot(X - POND.x, Z - POND.z) < POND.r + 100)) continue;
      const hs = p.map(v => high(v[0], v[1])); if (Math.max(...hs) - Math.min(...hs) > 9 || Math.max(...hs) > 500) continue; list.push({ p, c, u, a: L, b, k, seed }); } }
  return list;
};
/** 作物：熟麦、青麦、菜、刚翻过的地、羊角薯、草料、休耕 */
const CROP: [RGB, RGB, number][] = [[mx(MC.straw, MC.sand, .3, .92), mx(MC.straw, MC.soil, .35, .85), 1.6], [mx(MC.olive, MC.straw, .32, .95), mx(MC.olive, MC.soil, .4, .8), 1.4], [mx(MC.olive, MC.graphite, .18, .95), mx(MC.soil, MC.sand, .15, .85), 2.4], [mx(MC.soil, MC.sand, .16, .9), mx(MC.soil, MC.graphite, .2, .8), 1.8], [mx(MC.olive, MC.soil, .22, .95), mx(MC.soil, MC.sand, .1, .8), 3], [mx(MC.straw, MC.olive, .5, .95), mx(MC.straw, MC.olive, .7, .85), 5], [mx(MC.sand, MC.olive, .45, .85), mx(MC.soil, MC.olive, .5, .8), 4]];
function farm(ch: number, e: Era) {
  if (ch < C.west) return; const far = ch < C.rail ? 700 : ch < C.boom ? 1250 : 1900, S0 = new Site(e, [0, 0], 0); let house = 0;
  for (const f of fields()) { const d = Math.min(...f.p.map(q => cityAt(q[0], q[1], ch))); if (d < 46 || cityAt(f.c[0], f.c[1], ch) > far + 500 * wn(f.c[0], f.c[1], 700, 92)) continue; const [c, g, s] = CROP[f.k]; e.areas.push({ p: f.p, c: jig(c, .88 + f.seed % 25 * .01), a: .93, rows: { u: f.u, s, c: g, o: f.p[0] } });
    const r = rng(f.seed + 5), S = new Site(e, f.c, Math.atan2(f.u[1], f.u[0])); if (r() < .3) { const n = 2 + Math.floor(r() * 4); trees(S, Array.from({ length: n }, (_, i): [number, number, number] => [-f.a + (i + r() * .8) * f.a * 2 / n, f.b + 1.5, 6 + r() * 5]), f.seed & 255); } else if (r() < .3) bushes(S, (r() - .5) * f.a, f.b + 1, 6, 7, f.seed & 255, .5, .6);
    if (f.k === 0 && r() < .5) slim(e, () => { for (let i = 0; i < 6; i++) S.put(-f.a * .8 + i * f.a * .3, (r() - .5) * f.b, 0, 1.6, 2, p => { const m = p.f(); m.mat('plain', 'dirt', T.hay, { seed: i, wear: .5 }); m.tube(0, 0, 0, 1.3, 1.5, 1, p.lod > 2 ? 12 : 6, false); m.tube(0, 1.5, 0, 1, 2.4, .1, p.lod > 2 ? 12 : 6, false); }); }); if (r() < .14) people(S, [[0, 0, 4, f.b, 'worker']], f.seed & 255);
    // 每隔十来块田一户农家：砖瓦房、木棚、草垛、菜地
    if (f.seed % 11 === 3) { house++; const s = -f.a + 15, t = -f.b + 11; S.area([[s - 13, t - 9], [s + 15, t - 9], [s + 15, t + 9], [s - 13, t + 9]], jig(MUD, 1.12), .92); S.bld(s, t, 5.4, 3.4, 3.4, M.House, 'house', 'brick', BRICKS[f.seed % 4], { roof: 'roof_tile', rtint: TILES[f.seed % 3], lit: .7, wear: .06, green: .02, seed: f.seed }); S.bld(s + 11, t + 1.5, 3, 2.6, 2.7, M.House, 'plain', 'bark', T.plank, { roof: 'corrugated', rtint: HUE.zinc, lit: 0, wear: .07, seed: f.seed ^ 77 }); if (f.seed % 2) S.put(s + 3, t - 6.4, .1, 4, 2, p => truck(p, { kind: 'pickup', c: [HUE.union, HUE.rust, T.khaki][f.seed % 3], load: 'none', seed: f.seed & 255 })); trees(S, [[s - 9, t + 6, 7 + r() * 3], [s - 10, t - 5, 6 + r() * 3]], 3); people(S, [[s + 2, t - 5, 2, 4, 'civ']], f.seed & 255); } }
  void S0; void house; void obb;
}
export const farms: Place[] = [place('ly:farm', [[-12950, -3700], [-5300, -3700], [-5300, 780], [-12950, 780]], STAGES.filter(c => c >= C.west), farm)];
