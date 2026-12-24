// 西洲市的活物，都是不动的摆件：变异老鼠（308、334）、退水以后搁浅的水黾和裂爪蟹（621），还有背着八只机械臂的工程装甲（627）。
// 老鼠满城都是；水黾身长约一米，本来生活在湖岸边。每处摆几只、摆在哪里是推测。
import { crab } from '../../home/linghu.ts';
import { person } from './folk.ts';
import { MC, Site, mix, mx, rng, type Pen, type RGB } from './lib.ts';

const jig = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k], TAU = 6.283185;
/** 变异老鼠：身长半米多，光尾巴 */
export function rat(p: Pen, k: number, seed: number) {
  const m = p.f(), n = p.lod > 2 ? 8 : 5, c = jig(mx(MC.graphite, MC.soil, .35 + (seed % 4) * .14), .62 + (seed % 3) * .12), bare = mx(MC.flesh, MC.soil, .4, .75), up = seed % 5 === 0 ? .16 : 0; m.mat('plain', 'bark', c, { seed, wear: .5 });
  m.limb([[0, .1 * k, .27 * k], [0, .15 * k, .16 * k], [0, (.17 + up * .5) * k, -.04 * k], [0, (.15 + up) * k, -.2 * k], [0, (.12 + up) * k, -.31 * k], [0, (.09 + up) * k, -.4 * k]], [.03 * k, .1 * k, .105 * k, .07 * k, .055 * k, .014 * k], n); if (p.lod < 3) return;
  for (const e of [-1, 1]) { m.limb([[e * .06 * k, .13 * k, .12 * k], [e * .1 * k, .07 * k, .06 * k], [e * .09 * k, 0, .13 * k]], [.045 * k, .03 * k, .014 * k], 5); m.limb([[e * .05 * k, .12 * k, -.14 * k], [e * .075 * k, .05 * k, -.13 * k], [e * .07 * k, 0, -.19 * k]], [.03 * k, .02 * k, .012 * k], 5); }
  m.mat('plain', 'plaster', bare, { wear: .4 }); for (const e of [-1, 1]) m.limb([[e * .04 * k, (.17 + up) * k, -.25 * k], [e * .065 * k, (.225 + up) * k, -.24 * k]], [.012 * k, .03 * k], 6); const w = (seed % 7 - 3) * .05; m.limb([[0, .09 * k, .27 * k], [w * k, .035 * k, .42 * k], [-w * k, .02 * k, .58 * k], [w * 2 * k, .015 * k, .74 * k]], [.022 * k, .017 * k, .011 * k, .004 * k], 5);
  m.mat('plain', 'plaster', [.02, .02, .02], { wear: 0 }); for (const e of [-1, 1]) m.box(e * .034 * k, (.128 + up) * k, -.335 * k, .008 * k, (.142 + up) * k, .008 * k);
}
/** 一窝老鼠：散在 R 米以内，头朝一个大方向 */
export const rats = (S: Site, s: number, t: number, R: number, n: number, seed: number) => { const r = rng(seed * 17 + 3), w = r() * TAU; for (let i = 0; i < n; i++) { const a = r() * TAU, d = R * Math.sqrt(r()); S.put(s + Math.cos(a) * d, t + Math.sin(a) * d, w + (r() - .5) * 2.4, .8, 2, p => rat(p, .85 + (i * 7 + seed) % 10 * .06, seed + i)); } };
/** 变异水黾：细长的身子，前腿短，中腿和后腿又长又细，身长一米 */
export function strider(p: Pen, k: number, seed: number, dead = false) {
  const m = p.f(), y = (dead ? .09 : .26) * k, c = mx(MC.graphite, MC.soil, .45, .55); m.mat('plain', 'bark', c, { seed, wear: .5 }); m.limb([[0, y, -.5 * k], [0, y + .04 * k, -.32 * k], [0, y + .05 * k, 0], [0, y + .02 * k, .34 * k], [0, y - .01 * k, .52 * k]], [.03 * k, .065 * k, .09 * k, .06 * k, .015 * k], p.lod > 2 ? 8 : 5);
  for (const e of [-1, 1]) for (const [z, fz, L] of [[-.12, -.72, 1.05], [.06, .62, 1.15]] as const) { const h = dead ? y + .02 : y + .26 * k; m.limb([[e * .05 * k, y, z * k], [e * L * .46 * k, h, mix(z, fz, .45) * k], [e * L * k, .015, fz * k]], [.026 * k, .02 * k, .01], 4); } if (p.lod < 3) return;
  for (const e of [-1, 1]) { m.limb([[e * .04 * k, y, -.32 * k], [e * .16 * k, y + .04 * k, -.48 * k], [e * .09 * k, .02, -.66 * k]], [.026 * k, .02 * k, .01], 5); m.limb([[e * .02 * k, y + .02 * k, -.5 * k], [e * .1 * k, y + .12 * k, -.7 * k]], [.008, .004], 4); m.mat('plain', 'plaster', [.05, .02, .02], { wear: 0 }); m.box(e * .035 * k, y + .01 * k, -.49 * k, .018 * k, y + .045 * k, .02 * k); m.mat('plain', 'bark', c, { seed, wear: .5 }); }
}
/** 退水以后留在泥坑里的水黾和裂爪蟹 */
export const stranded = (S: Site, pts: [number, number, number][], seed: number) => { const r = rng(seed); pts.forEach(([s, t, n], g) => { S.spot(s, t, 3.6, mx(MC.graphite, MC.vaultBlue, .3, .55), .8, .4, seed + g, .6); for (let i = 0; i < n; i++) { const a = r() * TAU, d = 1 + r() * 3.4; S.put(s + Math.cos(a) * d, t + Math.sin(a) * d, r() * TAU, 1.6, 2, p => (i + g) % 5 < 2 ? crab(p, .55 + r2(seed + g * 9 + i) * .35, seed + i) : strider(p, .85 + r2(seed + g * 5 + i) * .3, seed + i, i % 3 === 0)); } }); };
const r2 = (q: number) => rng(q * 71 + 9)();
/** 工程装甲：人站在骨架里，背上一只箱子，伸出八只机械臂，两只在焊接（627） */
export function octo(p: Pen, seed: number) {
  person(p, { seed, kit: 'worker', pose: 'stand' }); if (p.lod < 2) return; const m = p.f(), Y = mx(MC.hazard, MC.straw, .2), D = mx(MC.graphite, MC.alloy, .25); m.mat('metal', 'concrete', D, { wear: .4 }); for (const e of [-1, 1]) { m.bar([e * .2, .08, .05], [e * .21, .5, -.02], .045); m.bar([e * .21, .5, -.02], [e * .2, .95, .08], .05); m.box(e * .16, 0, -.02, .09, .07, .19); m.bar([e * .2, .95, .08], [e * .24, 1.42, .16], .05); } m.bar([-.24, .95, .14], [.24, .95, .14], .06);
  m.mat('metal', 'concrete', Y, { seed, wear: .35 }); m.box(0, .95, .3, .27, 1.62, .15, { bottom: true }); m.mat('metal', 'concrete', D, { wear: .4 }); m.box(0, 1.05, .47, .16, 1.45, .03, { bottom: true });
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 1.02 + i * .17, a = i / 3, el = [e * (.72 + .22 * Math.sin(a * 3)), y + .1 + .34 * a, .2 - .25 * a], w = [e * (.5 + .34 * (1 - a)), .55 + a * 1.15, -.55 - .32 * Math.sin(a * 3)]; m.mat('metal', 'concrete', i % 2 ? Y : D, { seed: i, wear: .4 }); m.limb([[e * .25, y, .3], el], [.05, .042], 7); m.limb([el, w], [.042, .03], 7); m.mat('metal', 'rust', D); m.box(el[0], el[1] - .055, el[2], .055, el[1] + .055, .055, { bottom: true }); if (p.lod < 3) continue; for (const k of [-1, 1]) m.bar(w, [w[0] + k * .05, w[1] - .1, w[2] - .09], .018); if (i === 1) { m.mat('lamp', 'concrete', [.75, .88, 1], { lit: 1 }); m.box(w[0], w[1] - .14, w[2] - .11, .025, w[1] - .09, .025, { bottom: true }); } }
}
