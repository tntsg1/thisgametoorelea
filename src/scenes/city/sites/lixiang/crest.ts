// 城缘连体大厦的楼顶（推测）：绕城一圈的空中花园。白色铺地、圆角的草坪和树、玻璃凉亭、浅水池；朝城外一侧是一排斜着的光伏板。
// 原文只说楼顶有停机坪、边上架着炮（420），花园是按两百年后的乌托邦加的
import { rng } from '../../../../shared/noise.ts';
import type { RGB } from '../../city.ts';
import { folk } from '../../folk.ts';
import type { Item } from '../../kit.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { tree } from '../../roads.ts';
import { COOL, rr, under } from './terrace.ts';
import { BLACK, GREY, SILVER, WHITE } from './towers.ts';

const LEAF: RGB[] = [mx(MC.olive, MC.alloy, 0, 1.03), mx(MC.olive, MC.alloy, 0, 1.2), mx(MC.olive, MC.straw, .22, 1.05)], COATS: RGB[] = [...WHITE, ...SILVER, ...BLACK], POOL: RGB = mx(MC.vaultBlue, MC.ceramic, .35, .8);
const at = (s: number, t: number, a: number, b: number, R: number, n: number): P[] => rr(a, b, R, n).map(q => [q[0] + s, q[1] + t]);

/** (x,y,z) 是楼顶中心，ux、uz 沿楼的长边，a、b 半长半宽；out 是局部 t 轴上朝城外的方向（±1）；hole 是中间留给炮、停机坪或高塔的半长，没有就写 0 */
export function crest(x: number, y: number, z: number, ux: number, uz: number, a: number, b: number, out: number, hole: number, seed: number): Item {
  return { x, z, r: Math.hypot(a, b), min: 1, build(m, _y, lod, _g, leaves) {
    const r = rng(seed * 57 + 11), n = lod > 2 ? 6 : lod > 1 ? 4 : 2, o = { seed, wear: .04 }, trees: [number, number, number][] = []; m.frame(x, y, z, ux, uz);
    const E = at(0, 0, a + .5, b + .5, .6, 1); m.mat('metal', 'concrete', WHITE[0], o); m.loft(E, E, -1.6, 1.1, { v0: 0, flat: true }); m.mat('seam', 'concrete', COOL, { lit: .5 }); { const q = at(0, 0, a + .54, b + .54, .6, 1); m.loft(q, q, -.9, -.6, { v0: 0, flat: true }); }
    if (lod > 1) { const I = at(0, 0, a - .1, b - .1, .5, 1); m.mat('metal', 'concrete', WHITE[0], o); m.loft([...I].reverse(), [...I].reverse(), .3, 1.1, { v0: 0, flat: true }); for (const e of [-1, 1]) { m.box(0, 1.05, e * (b + .2), a + .5, 1.12, .32); m.box(e * (a + .2), 1.05, 0, .32, 1.12, b); } }
    m.mat('pave', 'concrete', WHITE[1], o); m.cap(at(0, 0, a, b, .5, 1), .3);
    // 光伏：朝外一侧，板子向外斜，底下有白腿
    const w = 5.2, pt = out * (b - 8.5); for (const [p, q] of hole ? [[-a + 4, -hole], [hole, a - 4]] : [[-a + 4, a - 4]]) { if (q - p < 14) continue; const c = Math.max(1, Math.floor((q - p) / 17)), l = (q - p) / c; for (let i = 0; i < c; i++) { const s0 = p + i * l + .5, s1 = p + (i + 1) * l - .5, t0 = pt - out * w, t1 = pt + out * w, y0 = 4.9, y1 = 1.7, up = (s: number, t: number, h: number) => [s, h, t];
      m.mat('metal', 'concrete', mx(MC.graphite, MC.vaultBlue, .3, .6), { seed: seed + i, wear: 0 }); const f = [up(s0, t0, y0), up(s1, t0, y0), up(s1, t1, y1), up(s0, t1, y1)]; m.poly(out > 0 ? [...f].reverse() : f); m.mat('metal', 'concrete', SILVER[1], o); m.poly((out > 0 ? f : [...f].reverse()).map(v => [v[0], v[1] - .12, v[2]]));
      if (lod > 1) { for (const s of [s0 + 1.4, s1 - 1.4]) { m.bar([s, .3, t0 + out * .5], [s, y0 - .35, t0 + out * .5], .28); m.bar([s, .3, t1 - out * .5], [s, y1 - .1, t1 - out * .5], .28); } if (lod > 2) for (let k = 1; k < 4; k++) { const s = s0 + (s1 - s0) * k / 4; m.bar(up(s, t0, y0 + .02), up(s, t1, y1 + .02), .07); } } } }
    // 花园：一条主步道贯通，两边是大小不一的圆角草坪，隔几块换成凉亭或水池
    const lo = -b + (out < 0 ? 17 : 4), hi = b - (out > 0 ? 17 : 4), mid = (lo + hi) / 2 + (r() - .5) * 8;
    for (const [p, q] of hole ? [[-a + 4, -hole], [hole, a - 4]] : [[-a + 4, a - 4]]) { if (q - p < 12) continue; let s = p; while (s < q - 9) { let l = 18 + r() * 26; if (q - s - l < 14) l = q - s; for (const [t0, t1] of [[lo, mid - 3.2], [mid + 3.2, hi]]) {
      const cs = s + l / 2, ct = (t0 + t1) / 2, h = (t1 - t0) / 2, w = l / 2 - 1.8, k = r(); if (h < 4 || w < 4) continue; const R = Math.min(w, h) * (.35 + r() * .6);
      if (k < .15 && w > 9 && h > 8) { const g = [w * .62, h * .62], G = at(cs, ct, g[0], g[1], R * .62, n + 1), D = (e: number) => at(cs, ct, g[0] + e, g[1] + e, R * .62 + e, n + 1), H = 5.4 + r() * 2.4; m.mat('clear', 'concrete', SILVER[0], { seed: seed + cs, wear: .03, lit: .75 }); m.loft(G, G, .3, H, { v0: 0, flat: lod < 2 }); m.mat('metal', 'concrete', WHITE[0], o); m.loft(D(2.6), D(3.2), H, H + .5, { v0: 0 }); m.loft(D(3.2), D(3), H + .5, H + .9, { v0: 0 }); m.cap(D(3), H + .9); if (lod > 1) under(m, D(2.6), H); m.mat('crown', 'grass', LEAF[1], { seed }); m.cap(D(-1.4), H + .95); continue; }
      if (k < .27 && w > 7) { m.mat('metal', 'concrete', WHITE[0], o); m.loft(at(cs, ct, w, h * .7, R, n), at(cs, ct, w, h * .7, R, n), .3, .75, { v0: 0 }); m.cap(at(cs, ct, w, h * .7, R, n), .75); m.mat('metal', 'concrete', POOL, { seed: 5, wear: 0 }); m.cap(at(cs, ct, w - .7, h * .7 - .7, R - .7, n), .78); continue; }
      const B = at(cs, ct, w, h, R, n); m.mat('metal', 'concrete', WHITE[0], o); m.loft(B, B, .3, .95, { v0: 0, ao0: .75 }); if (lod > 1) m.cap(B, .95); { const q = at(cs, ct, w + .04, h + .04, R, n); m.mat('seam', 'concrete', COOL, { lit: .8 }); m.loft(q, q, .34, .56, { v0: 0, flat: true }); } m.mat('crown', 'grass', LEAF[Math.floor(r() * 3)], { seed: seed * 7 + Math.floor(cs) }); m.cap(at(cs, ct, w - .5, h - .5, R - .5, n), 1); if (r() < .6 && w > 8) { const g = at(cs + (r() - .5) * w * .5, ct + (r() - .5) * h * .4, w * .4, h * .42, R * .4, n), v = g.map(e => [cs + (e[0] - cs) * .82, ct + (e[1] - ct) * .82] as P); m.mat('crown', 'grass', LEAF[Math.floor(r() * 3)], { seed: seed * 3 + Math.floor(cs) }); m.loft(g, v, .95, 2, { v0: 0, ao0: .6 }); m.cap(v, 2); }
      if (lod > 1) for (let i = 0, N = Math.min(lod > 2 ? 11 : 6, w * h / 26); i < N; i++) trees.push([cs + (r() * 2 - 1) * w * .8, ct + (r() * 2 - 1) * h * .75, 4.5 + r() * 5]);
    } if (lod > 1) { for (let e = s + 5; e < s + l; e += 11) for (const t of [mid - 2.7, mid + 2.7]) { m.mat('metal', 'concrete', WHITE[0], o); m.box(e, .3, t, .09, 1.05, .09); m.mat('lamp', 'concrete', [1, .87, .68], { lit: 1 }); m.box(e, 1.05, t, .13, 1.3, .13); } }
    if (lod > 2) for (let i = 0; i < 4; i++) { const e = Math.floor(r() * 65535); folk(m, s + r() * l, .32, mid + (r() - .5) * 4.6, r() < .5 ? Math.PI / 2 : -Math.PI / 2, e, false, { step: r() < .7 ? .3 : 0, coat: COATS[e % COATS.length] }); } s += l; } }
    if (hole && lod > 1) { m.mat('pave', 'concrete', GREY[0], o); m.cap(at(0, 0, Math.min(hole - 1, a - 2), b - 2.5, 4, n), .33); }
    if (leaves) for (const [s, t, h] of trees) tree(m, leaves, x + ux * s - uz * t, y + .9, z + uz * s + ux * t, h, r, lod > 2 ? 3 : 2);
  } };
}
