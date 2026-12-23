// 垃圾城各处场地共用的画法：窝棚排、集装箱、废件墙、招牌、摊子。
import { M, PAL, jit, type RGB } from '../../city.ts';
import { hanzi } from '../../hanzi.ts';
import { TIN } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import { laundry } from '../../north/kit.ts';
import type { Layer } from '../../styles.ts';
import { MC, Occ, Site, T, jig, mix, mx, noise2, rng, type P, type Pen } from '../honghe/lib.ts';
import { FADED, heap } from '../honghe/scrap.ts';
import { barrack } from '../honghe/works.ts';
import { toLine } from '../ruigu/lib.ts';
import { BOXC } from './build.ts';

const { alloy, canvas, ceramic, concrete, graphite, hazard, rust, sand, soil, vaultBlue } = MC;
export const DUST: RGB = mx(soil, concrete, .42, .92), CINDER: RGB = mx(mx(soil, graphite, .35), concrete, .2, .8), STEEL: RGB = mx(alloy, graphite, .3), GREASE: RGB = mx(graphite, soil, .4, .7), CHALK: RGB = mx(ceramic, sand, .3);
const ROOF: RGB[] = [mx(alloy, ceramic, .2, .9), mx(rust, concrete, .5, .82), mx(concrete, alloy, .5, .95), mx(rust, soil, .62, .9), mx(alloy, vaultBlue, .14, .85), mx(canvas, concrete, .5, .85), mx(rust, graphite, .3)];
/** 一排窝棚（街区里同一种画法），也登记成房子 */
export const row = (S: Site, s: number, t: number, a: number, b: number, k: number, seed: number, da = 0, lit = .4) => { const r = rng(seed * 61 + 3); S.bld(s, t, a, b, k * 2.6, M.Box, 'shack', (['corrugated', 'rust', 'bark', 'plaster', 'corrugated'] as Layer[])[r() * 5 | 0], jit(r, TIN[r() * TIN.length | 0], .18), { tag: 'slum', roof: r() < .72 ? 'corrugated' : 'rust', rtint: jit(r, ROOF[(seed * 7 + (r() * 2 | 0)) % ROOF.length], .15), wear: .7 + r() * .3, green: 0, soot: r() * .2, lit, seed: seed * 37 & 65535 }, da); };
/** 一垛住人的集装箱 */
export const cubes = (S: Site, s: number, t: number, n: number, k: number, seed: number, da = 0, lit = .45) => { const r = rng(seed * 47 + 11); S.bld(s, t, n * 3.2, 2.1, k * 2.62, M.Box, 'shack', 'corrugated', jit(r, BOXC[seed % 9], .1), { tag: 'stack', roof: 'corrugated', rtint: jit(r, BOXC[(seed + 3) % 9], .15), wear: .8, green: 0, lit, seed: seed * 53 & 65535 }, da); };
/** 登记一栋手工的楼：两公里以内画细的，再远只画一个同样大小、同样颜色的盒子 */
export function big(S: Site, s: number, t: number, da: number, R: number, [a, b, h]: [number, number, number], c: RGB, top: RGB, draw: (p: Pen) => void) { S.put(s, t, da, R, 1, draw); S.put(s, t, da, R, 0, p => { const m = p.f(); m.mat('plain', 'plaster', c, { wear: .5 }); m.box(0, -.5, 0, a, h, b); m.mat('plain', 'concrete_worn', top, { wear: .6 }); m.flat(-a, -b, a, b, h + .05); }, 0); }
/** 一只标准集装箱：角柱、波纹侧板、一头对开门。底面中心在 (s, y, t)，长边沿 s */
export function can(m: Mesh, lod: number, s: number, y: number, t: number, L: number, c: RGB, seed: number, o: { h?: number; b?: number; bottom?: boolean } = {}) {
  const h = o.h ?? 2.59, b = o.b ?? 1.22; m.mat('plain', seed % 6 === 0 ? 'rust' : 'corrugated', c, { seed, wear: .75 + seed % 4 * .08, soot: seed % 3 * .05 }); m.box(s, y, t, L, y + h, b, { bottom: o.bottom ?? y > .3 }); if (lod < 3) return; m.mat('metal', 'rust', jig(c, .72), { seed, wear: .9 }); for (const e of [-1, 1]) { for (const f of [-1, 1]) m.box(s + e * (L - .07), y, t + f * (b - .05), .09, y + h, .09); for (const v of [.08, h - .08]) m.bar([s - L, y + v, t + e * (b + .01)], [s + L, y + v, t + e * (b + .01)], .13, .15); } for (const f of [-.55, -.2, .2, .55]) m.bar([s + L + .03, y + .15, t + f * b], [s + L + .03, y + h - .15, t + f * b], .045); m.mat('plain', 'concrete', T.dark); m.box(s + L + .01, y + .1, t, .012, y + h - .1, .015);
}
/** 靠着的梯子：两根边梁和一根根踏棍 */
export function ladder(m: Mesh, a: number[], b: number[], w: number, n: number) { for (const e of [-1, 1]) m.bar([a[0] + e * w / 2, a[1], a[2]], [b[0] + e * w / 2, b[1], b[2]], .06); for (let i = 1; i < n; i++) { const u = i / n, y = mix(a[1], b[1], u), t = mix(a[2], b[2], u), s = mix(a[0], b[0], u); m.bar([s - w / 2, y, t], [s + w / 2, y, t], .04); } }
/** 招牌：一块旧铁皮，刷白字。写在朝 −t 的一面 */
export function board(p: Pen, txt: string, s: number, y: number, t: number, h: number, c: RGB = mx(graphite, rust, .25), c2: RGB = CHALK, step = 1.3) { const m = p.f(), n = txt.length, w = (n - 1) * h * step / 2 + h * .85; m.mat('plain', 'corrugated', c, { seed: n, wear: .8 }); m.box(s, y - h * .24, t, w, y + h * 1.24, .05, { bottom: true }); m.mat('plain', 'plaster', c2, { wear: .5 }); if (p.lod > 0) hanzi(m, txt, s + (n - 1) * h * step / 2 + h / 2, y, t - .09, h, { step: h * step, back: true, flat: p.lod < 3 }); }
/** 一圈竖管子焊的围栏、旧床架、门板拼的院墙：每家院子都不一样，近看认得出是什么 */
export function scrapFence(S: Site, pts: P[], h: number, seed: number, gap: (s: number, t: number) => boolean = () => false) {
  let q = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 11)), da = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let j = 0; j < n; j++) { const u = (j + .5) / n, s = mix(a[0], b[0], u), t = mix(a[1], b[1], u), w = L / n / 2, k = seed * 50 + q++; if (gap(s, t)) continue; S.put(s, t, da, w + 1, 1, p => { const m = p.f(), r = rng(k * 17 + 1), N = p.lod > 2 ? 8 : p.lod > 1 ? m.far ? 3 : 4 : 1; for (let e = 0; e < N; e++) { const x = -w + (e + .5) * w * 2 / N, g = p.h(x, 0), y = g + h * (.82 + r() * .3), v = r(); m.mat('plain', v < .5 ? 'corrugated' : v < .72 ? 'rust' : v < .88 ? 'bark' : 'plaster', v < .72 ? jig(v < .3 ? TIN[r() * TIN.length | 0] : FADED[r() * FADED.length | 0], .85 + r() * .3) : v < .88 ? T.old : PAL.old[r() * PAL.old.length | 0], { seed: k + e, wear: .8 + r() * .2 }); m.box(x, g - .5, (r() - .5) * .08, w / N + .02, y, .035); if (p.lod > 2) { m.mat('metal', 'rust', T.iron, { wear: 1 }); m.bar([x - w / N, g - .4, .08], [x - w / N, y + .15, .08], .07); } } }); } }
}
/** 自己长出来的窝棚：一排一排，跟着噪声换朝向，让开路和已经占了的地方 */
export function shanty(S: Site, box: [number, number, number, number], n: number, seed: number, lines: P[][], keep: [number, number, number][], ok: (s: number, t: number) => boolean, lit = .4) {
  const r = rng(seed * 71 + 5), Q = new Occ(); for (const l of lines) Q.line(l, 5); for (const k of keep) Q.add(...k); for (let i = 0, c = 0; i < n * 40 && c < n; i++) { const s = mix(box[0], box[2], r()), t = mix(box[1], box[3], r()), dl = lines.length === 1 ? toLine(lines[0], s, t) : Math.min(99, ...lines.map(l => toLine(l, s, t))); if (!ok(s, t) || noise2(s / 42 + seed, t / 42, 92) + .7 * Math.exp(-dl / 30) < r() * .42 - .12) continue; const v = r(), k = seed * 100 + i, da = Math.round(noise2(s / 60, t / 60, 93) * 3) * .35 + (r() < .5 ? 0 : 1.571) + r() * .25;
    if (v < .7) { const a = 4 + r() * 5.5; if (!Q.take(s, t, a * .74 + 1)) continue; row(S, s, t, a, 1.8 + r() * 1.2, r() < .2 ? 2 : 1, k, da, lit); } else if (v < .8) { if (!Q.take(s, t, 5)) continue; S.put(s, t, da, 5, 1, p => barrack(p, 3 + k % 3 * .6, k, lit)); } else if (v < .93) { const R = 1.6 + r() * 2.6; if (!Q.take(s, t, R + .6)) continue; S.put(s, t, da, R + 1, 1, p => heap(p, R, R * .4, k)); } else { if (!Q.take(s, t, 3)) continue; S.put(s, t, da, 4, 2, p => laundry(p, 5, k)); } c++; }
}
export { TIN, hazard };
