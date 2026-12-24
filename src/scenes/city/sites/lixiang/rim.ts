// 理想城的外圈（420）：没有城墙，最外面一排大厦连成一体，外墙像一整面绝壁，比巨石城二十层楼高的巨壁高出许多；楼顶架着电磁加速炮，边上几栋有停机坪。
// 楼从平原起，城市的地面在它们背后，垫高几十米。每隔几百米立一根更高的碑、炮和停机坪的样子是推测
import { rng } from '../../../../shared/noise.ts';
import { M, jit, pick } from '../../city.ts';
import { bx, place, type Era, type Item, type Place } from '../../kit.ts';
import { C as MC, mx } from '../../pal.ts';
import { inset, type P } from '../../poly.ts';
import { AIRPORT, DECK, OUT, RIM } from './plan.ts';
import { BLACK, CLEAN, GREY, SILVER, WHITE, skin } from './towers.ts';

const IN = inset({ p: OUT, e: OUT.map(() => RIM) })!.p; if (IN.length !== OUT.length) throw new Error('外圈内缩以后折点数对不上');
/** 楼脚海拔：平原两三米 */ const FOOT = 1;
export const EDGES = OUT.map((a, i): [string, P[]] => ['lx:rim' + i, [a, OUT[(i + 1) % OUT.length], IN[(i + 1) % OUT.length], IN[i]]]);

/** 电磁加速炮：转台、一对导轨、一圈圈线圈，炮口朝城外、略微上扬 */
export function railgun(x: number, y: number, z: number, nx: number, nz: number, seed: number): Item {
  return { x, z, r: 46, min: 1, build(m, _y, lod) {
    const r = rng(seed), el = .16 + r() * .22, C = Math.cos(el), S = Math.sin(el), L = 58, at = (d: number, w: number, h: number): number[] => [d * C - h * S, 13 + d * S + h * C, w];
    m.frame(x, y, z, nx, nz); m.mat('armor', 'concrete_panel', BLACK[1], { seed, wear: .2 }); m.tube(0, 0, 0, 12, 5, 10.5, lod > 1 ? 16 : 8); m.mat('armor', 'concrete_panel', SILVER[1], { seed, wear: .2 }); for (const e of [-1, 1]) m.box(-2, 5, e * 5.4, 7, 15, 1.3);
    m.mat('metal', 'concrete', MC.graphite, { seed, wear: .2 }); for (const e of [-1, 1]) m.bar(at(-20, e * 1.7, 0), at(L, e * 1.7, 0), 1.5, 3.2); m.bar(at(-22, 0, 0), at(-6, 0, 0), 8.6, 7.4); if (lod < 2) { m.bar(at(4, 0, 0), at(L * .8, 0, 0), 4.6, 4.6); return; }
    m.mat('armor', 'concrete_panel', WHITE[1], { seed, wear: .15 }); for (let d = -2; d < L - 6; d += 7.5) m.bar(at(d, 0, 0), at(d + 3.6, 0, 0), 6.4, 6.4); m.mat('metal', 'rust', mx(MC.rust, MC.alloy, .35), { seed, wear: .2 }); for (let d = 3; d < L - 6; d += 7.5) m.bar(at(d, 0, 0), at(d + 1.6, 0, 0), 5.4, 5.4);
    m.mat('metal', 'concrete', GREY[0], { seed, wear: .2 }); for (const e of [-1, 1]) { m.box(-14, 0, e * 17, 5, 6.5, 3.4); m.bar([-14, 4, e * 13.6], [-6, 4, e * 9], 1.1); } m.box(-24, 0, 0, 4, 9, 6);
  } };
}
/** 楼顶停机坪：六边形台面、边灯、升降口 */
export function pad(x: number, y: number, z: number, ux: number, uz: number, R: number, seed: number): Item {
  return { x, z, r: R * 1.2, min: 1, build(m, _y, lod) {
    m.frame(x, y, z, ux, uz); const h = (k: number): P[] => Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * 6.28318; return [Math.cos(a) * k, Math.sin(a) * k]; }); m.mat('armor', 'concrete_panel', SILVER[1], { seed, wear: .15 }); m.loft(h(R * .5), h(R), 0, 7, { v0: 0, flat: true }); m.loft(h(R), h(R), 7, 9, { v0: 0, flat: true }); m.mat('plain', 'concrete', mx(MC.asphalt, MC.alloy, .25), { seed, wear: .2 }); m.cap(h(R), 9);
    if (lod < 2) return; m.mat('plain', 'concrete', WHITE[0], { wear: .1 }); for (let i = 0; i < 6; i++) { const a = h(R * .62)[i], b = h(R * .62)[(i + 1) % 6]; m.bar([a[0], 9.06, a[1]], [b[0], 9.06, b[1]], .7, .1); } for (const e of [-1, 1]) m.box(e * R * .16, 9.02, 0, .5, 9.12, R * .2); m.box(0, 9.02, 0, R * .16, 9.12, .5);
    m.mat('lamp', 'concrete', [.74, .87, 1], { lit: 1 }); for (const q of h(R * .97)) for (const k of [0, .5]) { const n = [q[0] * Math.cos(k) - q[1] * Math.sin(k), q[0] * Math.sin(k) + q[1] * Math.cos(k)]; m.box(n[0] * .96, 9, n[1] * .96, .35, 9.5, .35); }
  } };
}

/** 一条边：一段段外墙紧挨着，脸齐、顶不齐 */
const side = (i: number): Place => place(EDGES[i][0], EDGES[i][1], [], (_ch, e: Era) => {
  const a = OUT[i], b = OUT[(i + 1) % OUT.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, q = IN[i], sg = (q[0] - a[0]) * -uz + (q[1] - a[1]) * ux > 0 ? 1 : -1, nx = -uz * sg, nz = ux * sg, r = rng(i * 911 + 5), ang = Math.atan2(uz, ux);
  const at = (d: number, w: number): P => [a[0] + ux * d + nx * w, a[1] + uz * d + nz * w], low = (x: number, z: number) => Math.hypot(x - AIRPORT[0][0], z - AIRPORT[0][1]) < 3600 && Math.min(...AIRPORT.map(v => Math.hypot(x - v[0], z - v[1]))) < 1500;
  let d = 30, k = 0, gun = 120 + r() * 160, next = 260 + r() * 200; while (d < L - 40) {
    const w = Math.min(L - 40 - d, 74 + r() * 74), mid = d + w / 2, dep = 44 + r() * 9, p = at(mid, dep + r() * 3.4 + .4), near = low(p[0], p[1]), h = DECK + (near ? 88 + r() * 24 : 128 + r() * 92), s = skin(r);
    e.blds.push(bx(p[0], p[1], w / 2 + .6, dep, h, s.sty, s.mat, s.tint, { ...CLEAN, y: FOOT, lit: .6 + r() * .3, seed: Math.floor(r() * 65535) }, ang));
    if (mid > next && w > 60) { const g = at(mid, 52), t = skin(r); if (near) e.items.push(pad(p[0], FOOT + h, p[1], ux, uz, 32, k)); else e.blds.push(bx(g[0], g[1], Math.min(w / 2 - 3, 44), 40, h + 90 + r() * 170, t.sty, t.mat, t.tint, { ...CLEAN, m: M.Mega, tag: 'spire', y: FOOT, lit: .8, seed: Math.floor(r() * 65535) }, ang)); next = mid + 330 + r() * 330; }
    else if (mid > gun) { e.items.push(railgun(p[0] - nx * dep * .3, FOOT + h, p[1] - nz * dep * .3, -nx, -nz, i * 97 + k)); gun = mid + 260 + r() * 240; } else if (r() < .16) e.items.push(pad(p[0], FOOT + h, p[1], ux, uz, Math.min(34, w / 2), i * 31 + k));
    d += w; k++;
  }
  // 拐角：一根粗碑把两面墙咬在一起
  const c: P = [(a[0] + IN[i][0]) / 2, (a[1] + IN[i][1]) / 2], t = skin(r); e.blds.push(bx(c[0], c[1], 62, 58, DECK + 260 + r() * 130, t.sty, t.mat, jit(r, pick(r, r() < .5 ? WHITE : BLACK), .04), { ...CLEAN, m: M.Mega, tag: 'spire', y: FOOT, lit: .8, seed: Math.floor(r() * 65535) }, ang));
});
export const RIMS: Place[] = OUT.map((_, i) => side(i));
