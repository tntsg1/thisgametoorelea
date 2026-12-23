// 铁路通车以后（517）的平交道口：铺板、警示标、栏杆、道口房。铁路本身由 src/scenes/land 画，街面在 terrain.ts 里接到轨面。道口的样子是推测。
import { place, type Place } from '../../kit.ts';
import { booth, crate } from '../../north/kit.ts';
import { shine } from '../xizhou/lib.ts';
import { MC, Site, T, jig, mx, people, rng, type Era, type P, type Pen } from './lib.ts';
import { XING, type Xing } from './plan.ts';

/** 警示标：水泥墩、镀锌管、两块交叉的白板红边、两盏红灯。gate 是升起来的栏杆，arm 米长 */
function sign(p: Pen, seed: number, arm = 0) {
  const m = p.f(), r = rng(seed), lean = (r() - .5) * .08; m.mat('plain', 'concrete_worn', T.conc, { seed, wear: .7 }); m.box(0, -.5, 0, .3, .22, .3); m.mat('metal', 'rust', mx(MC.alloy, MC.concrete, .3), { seed, wear: .45 }); m.limb([[0, .2, 0], [lean, 3.3, 0]], [.055, .05], p.lod > 2 ? 8 : 4);
  for (const e of [-1, 1]) { m.mat('metal', 'concrete', mx(MC.ceramic, MC.rust, .7), { wear: .5, seed: seed + e }); m.bar([lean - .07, 3 - .48, -.48 * e], [lean - .07, 3 + .48, .48 * e], .23, .025); m.mat('metal', 'concrete', T.white, { wear: .4, seed: seed + e }); m.bar([lean - .09, 3 - .42, -.42 * e], [lean - .09, 3 + .42, .42 * e], .15, .03); }
  if (p.lod > 2) { m.mat('metal', 'rust', T.dark, { wear: .5 }); m.box(lean, 2.12, 0, .05, 2.2, .34); for (const e of [-1, 1]) { m.mat('metal', 'rust', T.dark); m.box(lean - .06, 2, e * .26, .1, 2.28, .12); m.mat('metal', 'concrete', mx(MC.rust, MC.graphite, .35), { wear: .3 }); m.box(lean - .17, 2.06, e * .26, .015, 2.22, .08); } }
  if (!arm) return; m.mat('metal', 'corrugated', mx(MC.ceramic, MC.rust, .25), { seed, wear: .6 }); m.box(.1, .2, .75, .22, 1.15, .2); m.mat('metal', 'rust', T.iron, { wear: .7 }); m.box(.1, .5, 1.45, .18, 1.1, .12); m.bar([.1, 1.02, .75], [.1, .86, 1.5], .09); // 传动箱、配重
  const a = 1.36, n = p.lod > 2 ? 8 : 4; for (let i = 0; i < n; i++) { const u = i / n * arm, v = (i + 1) / n * arm; m.mat('metal', 'concrete', i % 2 ? mx(MC.rust, MC.ceramic, .15) : T.white, { wear: .5, seed: seed + i }); m.bar([.1, 1.05 + Math.sin(a) * u, .7 - Math.cos(a) * u], [.1, 1.05 + Math.sin(a) * v, .7 - Math.cos(a) * v], .1, .05); }
}
const xing = (q: Xing, i: number) => (ch: number, e: Era) => {
  if (ch < 517) return; const S = new Site(e, [q.x, q.z], q.a), f = q.w - q.a, sn = Math.abs(Math.sin(f)), W = q.hw / sn + .5, big = q.id === 'shengdao', R = rng(i * 31 + 517);
  // 铺板：钢轨里外各一条，旧枕木和水泥板混着用，一块一块不齐
  S.put(0, 0, 0, W + 2, 1, p => { const m = p.f(), L = p.lod > 2 ? 2.4 : 6, n = Math.round(2 * W / L), r = rng(i + 60); for (const [t0, t1] of [[-.62, .62], [.84, 1.6], [-1.6, -.84]]) for (let k = 0; k < n; k++) { const s = -W + (k + .5) * 2 * W / n, y = .15 + (r() - .5) * .03, wood = r() < .55; m.mat('plain', wood ? 'bark' : 'concrete_worn', wood ? jig(T.old, .7 + r() * .3) : jig(mx(T.conc, MC.asphalt, .55), .8 + r() * .25), { seed: k + i * 9, wear: .8 }); m.box(s, -.1, (t0 + t1) / 2, W / n - .025, y, (t1 - t0) / 2); } });
  const u: P = [Math.cos(f), Math.sin(f)], v: P = [-Math.sin(f), Math.cos(f)]; for (const e1 of [-1, 1]) { const d = 4.6 / sn + (big ? 1.5 : 0), k = -e1 * (q.hw + 1); S.put(u[0] * d * e1 + v[0] * k, u[1] * d * e1 + v[1] * k, f + (e1 < 0 ? 0 : Math.PI), big ? 12 : 3.5, 1, p => sign(p, i * 7 + e1 + 3, big ? 9 : 0)); }
  if (!big) return; const s = v[0] * (q.hw + 7) + u[0] * 9, t = v[1] * (q.hw + 7) + u[1] * 9; S.put(s, t, f + 1.57, 3, 1, p => booth(p, { c: mx(MC.concrete, MC.straw, .3), lit: true, seed: 8 })); shine(S, .5, .55); S.put(s + 3.2, t + 1.4, .6, 2, 2, p => { const m = p.f(); for (let k = 0; k < 3; k++) crate(m, (k % 2) * .9, (k >> 1) * .62, .8, .3, .4, jig(T.plank, .7 + R() * .3), 0, k); }); people(S, [[s - 1.5, t + 2.2, 2, 1.6, 'worker']], 517);
};
export const rail: Place[] = XING.map((q, i) => place('xing_' + q.id, [[q.x - 34, q.z - 34], [q.x + 34, q.z - 34], [q.x + 34, q.z + 34], [q.x - 34, q.z + 34]], [517], xing(q, i)));
