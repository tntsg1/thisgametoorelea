// 油条港最外圈的种植园（752）和围着它的铁丝网。种什么、怎么分块是推测：香蕉、甘蔗、木薯、菠萝、椰子，752 章刚种下，越往后长得越高。
import { rng } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { RoadCls } from '../../site.ts';
import { digger, junk, log, stump, tower, woodpile } from '../../north/kit.ts';
import { people } from '../xizhou/folk.ts';
import { shine } from '../xizhou/lib.ts';
import { barrack, plot, shed, type Crop } from '../baiyue/kit.ts';
import { At, T as C, truck } from '../haiya1/lib.ts';
import { fenced } from './camp.ts';
import { ALL, FARM, RIM, T, ang, at, flat, shore, strip } from './plan.ts';

type Group = [number, number, number, number, 'civ' | 'worker' | 'corp'];
const KIND: Crop[] = ['banana', 'cane', 'cassava', 'pine', 'banana', 'coco', 'cane', 'banana', 'cassava', 'cane'];
export const farm: Place = place('yt:farm', strip(-1012, 822, 70, 722), ALL, (ch, e) => {
  if (ch < T.town) return; const S = new At(e, [0, 0], 0, flat, false), r = rng(75), g = ch < T.work ? .16 : ch < T.leave ? .45 : ch < T.port ? .7 : 1, G: Group[] = [], put = (x: number, d: number, da: number, R: number, min: number, f: Parameters<At['put']>[5]) => S.put(x, shore(x) + d, ang(x) + da, R, min, f);
  let n = 0; for (const f of FARM) { const W = f.x1 - f.x0, D = f.d1 - f.d0, nx = Math.round(W / 118), nd = Math.round(D / 82), a = W / nx / 2, b = D / nd / 2; for (let i = 0; i < nx; i++) for (let j = 0; j < nd; j++) { const x = f.x0 + (2 * i + 1) * a, d = f.d0 + (2 * j + 1) * b, k = n++, raw = ch < T.work && k % 4 === 3, c = KIND[(k * 3 + (k >> 2)) % 10]; if (Math.abs(x - 560) < a && j === 0 && f.x0 > 0) { put(x - 30, d - 16, 0, 20, 0, p => shed(p, { a: 13, b: 5.4, h: 3.8, seed: k, lit: 1 })); shine(S as never, 3.4, 2); put(x + 10, d - 18, 0, 13, 0, p => barrack(p, { a: 11, b: 3.2, seed: k, lit: .5 })); put(x - 4, d + 4, .4, 4, 1, p => truck(p, { c: C.olive, load: 'crates', seed: 3 })); put(x + 28, d + 6, 0, 4, 2, p => junk(p, 3.4, 5)); G.push([...at(x - 10, d - 4), 7, 11, 'worker']); continue; }
    if (raw) { /* 刚清出来、还没种的地：树桩和拖到一边的木头 */ for (let q = 0; q < 46; q++) { const u = x + (r() * 2 - 1) * (a - 5), v = d + (r() * 2 - 1) * (b - 5); if (q % 5) put(u, v, r() * 6, .8, 2, p => stump(p, .2 + .24 * (q % 7) / 7, q)); else put(u, v, r() * 6, 5, 1, p => { const m = p.f(); log(m, [-4.6, p.h(-4.6, 0) + .3, 0], [4.4, p.h(4.4, 0) + .24, 0], .3, p.lod > 2 ? 8 : 5, C.log, q); }); } put(x, d, r() * 6, 5, 1, p => digger(p, { seed: k, slew: .5 })); G.push([...at(x + 8, d + 5), 7, 14, 'worker']); continue; }
    plot(S, x, shore(x) + d, a - 3.4, b - 3.4, ang(x), ch < T.work && (c === 'cane' || c === 'cassava') ? 'seedling' : c, g * (.85 + .15 * r()), k + 1); if (c === 'coco') put(x, d, 0, 4, 2, p => woodpile(p, 5, 1, k)); if (k % 2 === 0) G.push([...at(x + a * .3, d - b * .2), ch < T.port ? 6 : 4, 16, 'worker']); }
    /* 田间的路 */ for (let i = 1; i < nx; i++) S.street([at(f.x0 + 2 * i * a, f.d0 - 4), at(f.x0 + 2 * i * a, (f.d0 + f.d1) / 2), at(f.x0 + 2 * i * a, f.d1 + 6)], 2.2, RoadCls.Dirt, { flat: true }); for (let j = 1; j < nd; j++) S.street(Array.from({ length: 9 }, (_, i) => at(f.x0 + W * i / 8, f.d0 + 2 * j * b)), 2.2, RoadCls.Dirt, { flat: true }); }
  const rim = RIM.flatMap(([x, d], i) => { const q = RIM[i + 1]; if (!q) return [at(x, d)]; const m = Math.max(1, Math.round(Math.hypot(q[0] - x, q[1] - d) / 60)); return Array.from({ length: m }, (_, k) => at(x + (q[0] - x) * k / m, d + (q[1] - d) * k / m)); }); fenced(S, rim, () => false); for (const [x, d] of [[-998, 80], [-998, 698], [-330, 706], [330, 706], [806, 698], [806, 80]]) { put(x, d, 0, 4, 0, p => tower(p, { h: 8, lit: true, seed: x + d })); shine(S as never, 9, 3); } people(S as never, G, 75);
});
