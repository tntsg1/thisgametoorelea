// 飞艇周围的飞机残骸：376 章的螺旋桨攻击机，402 章的四发运输机。原文只写了数目和大概的远近，每架摔成什么样是推测。
import { place, type Place } from '../../kit.ts';
import { bushes, crater, pile, trees } from '../../north/kit.ts';
import { attacker, barrel, nacelle, wing } from '../ruigu/wreck.ts';
import { MC, MUD, Site, T, jig, mx, rng, type Era, type P, type Pen, type RGB } from './lib.ts';
import { T as C } from './plan.ts';
import { WRECKS, type Wreck } from './wreckplan.ts';

const OD: RGB = mx(MC.alloy, MC.olive, .3, .72), TAN: RGB = mx(MC.olive, MC.alloy, .35, .7), ASH: RGB = mx(T.char, MUD, .25), SKID: RGB = mx(T.mud, T.char, .35);
/** 尾段：机身收细，垂尾和平尾还连着 */
function tail(p: Pen, k: number, seed: number, soot: number, green: number): void {
  barrel(p, 10.5, .5, 1.6, k, seed, { c: OD, soot, sink: .15, green }); const m = p.f(); m.mat('plain', 'rust', jig(OD, .95), { wear: 1, soot: soot * .5, green }); for (const f of [-1, 1]) { const q = [[-4.9, 1.7, f * .06], [-1.5, 2.3, f * .06], [-3.7, 6.3, f * .06], [-5.4, 6.3, f * .06]]; m.poly(f > 0 ? q : q.reverse(), [0, 0, f]); m.bar([-4.5, 1.6, f * .4], [-5, 1.8 + (f > 0 ? .8 : -.7), f * 4.4], 1.8, .12); }
}
/** 蒙皮和框架的碎片，沿着滑过来的方向撒开 */
const bits = (S: Site, n: number, L: number, W: number, c: RGB, soot: number, seed: number) => { const r = rng(seed * 17 + 3); for (let i = 0; i < n; i++) { const s = (r() + r() - 1) * L, t = (r() + r() - 1) * W, l = .35 + r() * r() * 1.5; S.put(s, t, r() * 6.28, l + .4, 2, p => { const m = p.f(), q = rng(seed + i * 7); m.mat('plain', 'rust', jig(c, .7 + q() * .4), { seed: i, wear: 1, soot: soot * q() }); m.bar([-l, .05, 0], [l, .08 + q() * .4, (q() - .5) * .6], .3 + q() * .7, .035); }); } };
/** 四发上单翼运输机。四种摔法：断成三截、机腹着地、烧成架子、一头扎进地里 */
function lift(S: Site, w: Wreck, old: boolean): void {
  const v = w.seed % 4, r = rng(w.seed * 31 + 7), g = old ? .42 : 0, soot = (v === 2 ? .95 : .55) * (old ? .5 : 1), k = (v === 2 ? .3 : v === 1 ? .94 : .8) * (old ? .45 : 1), f = r() < .5 ? -1 : 1, sc = old ? .4 : .85;
  S.area([[-38, -2.6], [-14, -4], [12, -4.6], [19, -1], [14, 4.4], [-12, 3.6], [-38, 2]], SKID, sc); if (v === 2) { S.spot(2, 0, 13, ASH, sc, .3, w.seed); S.spot(-7, 5 * f, 8, ASH, sc * .9, .35, w.seed + 1); }
  const eng = (s: number, t: number, i: number) => { if (!old || i % 2 === 0) S.put(s, t, r() * 6, 3, 1, p => nacelle(p, 3.2, .62, 2, w.seed + i, { soot })); };
  if (v === 0) { S.put(1, .4, .08 * f, 9, 0, p => barrel(p, 12, 1.75, 1.75, k, w.seed, { c: OD, soot, sink: .5, green: g })); S.put(13, 3 * f, .5 * f, 5, 1, p => barrel(p, 6.6, 1.7, .55, k, w.seed + 4, { c: OD, soot, sink: .7, green: g })); S.put(-16, -2.4 * f, -.4 * f, 8, 0, p => tail(p, k, w.seed + 8, soot, g)); S.put(12, -13 * f, .9 * f, 9, 0, p => wing(p, 14, 3.6, 2.2, .75, k, w.seed + 2, { c: OD, soot, roll: .12, green: g, step: 1.4 })); S.put(-3, 9 * f, 1.4, 7, 0, p => wing(p, 10, 3.8, 3, .75, k, w.seed + 5, { c: OD, soot, roll: -.2, green: g, step: 1.4 })); eng(20, 13, 1); eng(18, -7, 2); eng(-10, 12, 3); }
  else if (v < 3) { S.put(3, 0, 0, 13, 0, p => barrel(p, 17, 1.75, v === 2 ? 1.5 : 1.2, k, w.seed, { c: OD, soot, sink: .7, green: g })); S.put(-10.6, .3 * f, .03 * f, 8, 0, p => tail(p, k, w.seed + 8, soot, g)); for (const e of [-1, 1]) { const da = Math.PI / 2 + (v === 2 ? .35 : .1) * e * f; S.put(3 - (e === f ? 1.4 : 0), e * 9.2, da, 9, 0, p => wing(p, 14.5, e > 0 ? 3.8 : 2.2, e > 0 ? 2.2 : 3.8, .72, k, w.seed + 2 + e, { c: OD, soot, dy: v === 1 ? 1.5 : .3, roll: .05 * e, green: g, step: 1.4 })); } eng(6.6, 5.4, 0); eng(6.2, -5.8, 1); eng(v === 1 ? 5.4 : 12, 10.5, 2); eng(17, -9, 3); }
  else { crater(S, 6, 0, old ? 5 : 6, w.seed, old ? .1 : .9); S.put(6.6, 1, .3, 4, 1, p => barrel(p, 5, 1.7, 1.3, k * .5, w.seed, { c: OD, soot: 1, sink: 1.5, green: g })); S.put(-9, -3 * f, -.25 * f, 8, 0, p => tail(p, k, w.seed + 8, soot * .5, g)); S.put(5, 13 * f, .4, 8, 0, p => wing(p, 12, 3.6, 2.2, .75, k, w.seed + 2, { c: OD, soot, roll: .3, green: g, step: 1.4 })); S.put(14, -9 * f, 2, 6, 0, p => wing(p, 8.5, 3, 2.4, .7, k * .8, w.seed + 5, { c: OD, soot, roll: -.25, green: g, step: 1.4 })); eng(11, 7, 0); eng(-4, -11, 1); eng(17, 3, 2); }
  bits(S, old ? 9 : 24, 27, 15, OD, soot, w.seed); if (!old) { S.put(-6, 8 * f, 1, 2, 2, p => pile(p, 1.6, .55, 'rust', jig(OD, .6), w.seed)); return; } bushes(S, 1, 2.5 * f, 6, 26, w.seed, .7, .9); bushes(S, -13, -2, 5, 20, w.seed + 1, .7, .8); trees(S, [[-6, 6.5 * f, 4], [8, -5 * f, 5]], w.seed);
}
/** 单发攻击机：扎在一条短沟的尽头，甩掉一截机翼 */
function strike(S: Site, w: Wreck, old: boolean): void {
  const r = rng(w.seed * 23 + 9), f = r() < .5 ? -1 : 1, sc = old ? .35 : .8; S.area([[-15, -1], [-3, -1.7], [6, -2], [8, 1], [3, 2], [-15, 1]], SKID, sc); if (w.seed % 3 === 0) S.spot(0, 0, 6, ASH, sc, .3, w.seed);
  S.put(0, 0, 0, 7, 0, p => attacker(p, w.seed, old ? 1 : 0)); S.put(-7 - r() * 4, (4 + r() * 4) * f, r() * 3, 3.6, 1, p => wing(p, 5.6, 2.2, 1.4, .34, old ? .5 : .85, w.seed + 3, { c: TAN, soot: .4, roll: .14, green: old ? .4 : 0 })); if (w.seed % 2) crater(S, 6, 0, 2.2, w.seed, old ? .1 : .7); bits(S, old ? 4 : 11, 13, 7, TAN, .5, w.seed); if (old) bushes(S, -1, 2 * f, 4, 16, w.seed, .6, .8);
}
const poly = (w: Wreck): P[] => { const c = Math.cos(w.a), s = Math.sin(w.a), a = w.lift ? 40 : 20, b = w.lift ? 24 : 13; return [[-a, -b], [a * .8, -b], [a * .8, b], [-a, b]].map(([u, v]) => [w.x + u * c - v * s, w.z + u * s + v * c]); };
export const wrecks: Place[] = WRECKS.map(w => place(w.id, poly(w), [w.from, C.works], (ch: number, e: Era) => { const old = ch >= C.works; if (ch < w.from || old && !w.keep) return; const S = new Site(e, [w.x, w.z], w.a); (w.lift ? lift : strike)(S, w, old); }));
