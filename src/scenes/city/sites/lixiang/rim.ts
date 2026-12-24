// 理想城的外圈（420）：没有城墙，最外面一排大厦连成一体，外墙像一整面绝壁，比巨石城二十层楼高的巨壁高出许多；楼顶架着电磁加速炮，边上几栋有停机坪。
// 楼从平原起，城市的地面在它们背后，垫高几十米。每隔几百米立一根更高的碑、炮和停机坪的样子是推测
import { rng } from '../../../../shared/noise.ts';
import { M, jit, pick } from '../../city.ts';
import { bx, place, type Era, type Item, type Place } from '../../kit.ts';
import { C as MC, mx } from '../../pal.ts';
import { inset, type P } from '../../poly.ts';
import { SHELL } from '../../roads.ts';
import { crest } from './crest.ts';
import { AIRPORT, DECK, GATES, OUT, RIM } from './plan.ts';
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
    m.mat('armor', 'concrete_panel', WHITE[1], { seed, wear: .15 }); for (let d = -2; d < L - 6; d += 7.5) m.bar(at(d, 0, 0), at(d + 3.6, 0, 0), 6.4, 6.4); m.mat('metal', 'concrete', BLACK[0], { seed, wear: .1 }); for (let d = 3; d < L - 6; d += 7.5) m.bar(at(d, 0, 0), at(d + 1.6, 0, 0), 5.4, 5.4);
    m.mat('metal', 'concrete', GREY[0], { seed, wear: .2 }); for (const e of [-1, 1]) { m.box(-14, 0, e * 17, 5, 6.5, 3.4); m.bar([-14, 4, e * 13.6], [-6, 4, e * 9], 1.1); } m.box(-24, 0, 0, 4, 9, 6);
  } };
}
/** 楼顶停机坪：六边形台面、边灯、升降口 */
export function pad(x: number, y: number, z: number, ux: number, uz: number, R: number, seed: number): Item {
  return { x, z, r: R * 1.2, min: 1, build(m, _y, lod) {
    m.frame(x, y, z, ux, uz); const h = (k: number): P[] => Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * 6.28318; return [Math.cos(a) * k, Math.sin(a) * k]; }); m.mat('armor', 'concrete_panel', SILVER[1], { seed, wear: .15 }); m.loft(h(R * .5), h(R), 0, 7, { v0: 0, flat: true }); m.loft(h(R), h(R), 7, 9, { v0: 0, flat: true }); m.mat('plain', 'concrete', mx(MC.graphite, MC.alloy, .18), { seed, wear: .2 }); m.cap(h(R), 9);
    if (lod < 2) return; m.mat('plain', 'concrete', WHITE[0], { wear: .1 }); for (let i = 0; i < 6; i++) { const a = h(R * .62)[i], b = h(R * .62)[(i + 1) % 6]; m.bar([a[0], 9.06, a[1]], [b[0], 9.06, b[1]], .7, .1); } for (const e of [-1, 1]) m.box(e * R * .16, 9.02, 0, .5, 9.12, R * .2); m.box(0, 9.02, 0, R * .16, 9.12, .5);
    m.mat('lamp', 'concrete', [.74, .87, 1], { lit: 1 }); for (const q of h(R * .97)) for (const k of [0, .5]) { const n = [q[0] * Math.cos(k) - q[1] * Math.sin(k), q[0] * Math.sin(k) + q[1] * Math.cos(k)]; m.box(n[0] * .96, 9, n[1] * .96, .35, 9.5, .35); }
  } };
}

/** 外墙的一段连体构件。l 半长；gate：陆地一侧每条边正中开一座货运闸门（推测） */
function band(x: number, z: number, ux: number, uz: number, nx: number, nz: number, l: number, seed: number, gate: boolean): Item {
  const f = -uz * nx + ux * nz > 0 ? 1 : -1; // 局部 t 轴朝里为正
  return { x, z, r: l + 20, min: 0, build(m, _y, lod) {
    m.frame(x, FOOT - 3, z, ux, uz); const T = (w0: number, w1: number): [number, number] => f > 0 ? [w0, w1] : [-w1, -w0], prism = (s0: number, s1: number, lo: [number, number], hi: [number, number], y0: number, y1: number) => { const a = T(...lo), b = T(...hi); m.loft([[s0, a[0]], [s1, a[0]], [s1, a[1]], [s0, a[1]]], [[s0, b[0]], [s1, b[0]], [s1, b[1]], [s0, b[1]]], y0, y1, { v0: 0, flat: true }); m.cap([[s0, b[0]], [s1, b[0]], [s1, b[1]], [s0, b[1]]], y1); };
    m.mat('panelwall', 'concrete', GREY[1], { seed, wear: .16 }); if (gate) { prism(-l, -46, [-15, 6], [-7, 6], 0, 40); prism(46, l, [-15, 6], [-7, 6], 0, 40); } else prism(-l, l, [-15, 6], [-7, 6], 0, 40);
    const y = DECK + 74; m.mat('maglev', 'concrete_panel', SILVER[1], { seed, wear: .1, lit: .7 }); { const [a, b] = T(-11, 5); m.box(0, y, (a + b) / 2, l, y + 7, 8, { bottom: true }); } if (!lod) return;
    m.mat('armor', 'concrete_panel', GREY[0], { seed, wear: .1 }); const n = Math.max(2, Math.round(l / 34)); for (let i = 0; i < n; i++) { const s = -l + (i + .5) / n * l * 2; if (gate && Math.abs(s) < 60) continue; prism(s - 3.6, s + 3.6, [-13, 4], [-5, 4], 0, DECK + 108); }
    if (lod > 1) { const [a] = f > 0 ? [-11] : [11]; m.mat('metal', 'concrete', BLACK[0], { wear: .1 }); for (const e of [2.4, 5]) m.bar([-l, y + 7.5, a + f * e], [l, y + 7.5, a + f * e], .5, .8); m.mat('lamp', 'concrete', [.74, .87, 1], { lit: 1 }); for (let s = -l + 12; s < l; s += 24) m.box(s, y - .5, a + f * 1.2, 1.2, y, .3, { bottom: true }); }
    if (gate) { m.mat('armor', 'concrete_panel', BLACK[1], { seed, wear: .12 }); prism(-58, -44, [-26, 6], [-22, 6], 0, 62); prism(44, 58, [-26, 6], [-22, 6], 0, 62); prism(-58, 58, [-26, 6], [-26, 6], 48, 64); m.mat('plain', 'concrete', [.03, .035, .04], { wear: .2 }); { const [a, b] = T(-4, 2); m.box(0, 0, (a + b) / 2, 44, 48, 3); } if (lod > 1) { m.mat('metal', 'concrete', SILVER[1], { seed, wear: .15 }); const [a, b] = T(-7, -4.4); for (let k = 0; k < 6; k++) m.box(-37 + k * 14.8, 3, (a + b) / 2, 7, 46 - (k % 3) * 9, 1.2); m.mat('lamp', 'concrete', [.74, .87, 1], { lit: 1 }); const [c, d] = T(-25, -23); for (let k = -36; k <= 36; k += 12) m.box(k, 47.4, (c + d) / 2, 3, 48, .5, { bottom: true }); m.mat('glow', 'concrete', [1, .3, .06], { lit: .8 }); for (const q of [-51, 51]) m.box(q, 30, f > 0 ? -26.4 : 26.4, .7, 44, .3); } }
  } };
}

/** 外圈大厦背后到内环路的人行道，和街坊的铺面同一种材质、同一个高度 */
function walk(q: [P, P, P, P], seed: number): Item {
  const x = (q[0][0] + q[2][0]) / 2, z = (q[0][1] + q[2][1]) / 2; return { x, z, r: Math.hypot(q[0][0] - x, q[0][1] - z), min: 1, build(m, _y, _lod, gy) { m.frame(x, 0, z); m.mat('pave', 'concrete', SHELL, { seed, wear: .04 }); m.quad(q.map(p => [p[0] - x, gy(p[0], p[1]) + .16, p[1] - z]), [0, 1, 0], q.map(p => [p[0] % 512, p[1] % 512])); } };
}

/** 一条边：一段段外墙紧挨着，脸齐、顶不齐 */
const side = (i: number): Place => place(EDGES[i][0], EDGES[i][1], [], (_ch, e: Era) => {
  const a = OUT[i], b = OUT[(i + 1) % OUT.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, q = IN[i], sg = (q[0] - a[0]) * -uz + (q[1] - a[1]) * ux > 0 ? 1 : -1, nx = -uz * sg, nz = ux * sg, r = rng(i * 911 + 5), ang = Math.atan2(uz, ux);
  const at = (d: number, w: number): P => [a[0] + ux * d + nx * w, a[1] + uz * d + nz * w], low = (x: number, z: number) => Math.hypot(x - AIRPORT[0][0], z - AIRPORT[0][1]) < 3600 && Math.min(...AIRPORT.map(v => Math.hypot(x - v[0], z - v[1]))) < 1500;
  let d = 30, k = 0, run = 0, s = skin(r), gun = 120 + r() * 160, next = 260 + r() * 200; while (d < L - 40) {
    const w = Math.min(L - 40 - d, 74 + r() * 74), mid = d + w / 2, dep = 44 + r() * 9, p = at(mid, dep + r() * 3.4 + .4), near = low(p[0], p[1]), h = DECK + (near ? 88 + r() * 24 : 128 + r() * 92);
    if (run-- <= 0) { s = skin(r); run = 3 + Math.floor(r() * 5); }
    e.blds.push(bx(p[0], p[1], w / 2 + .6, dep, h, s.sty, s.mat, jit(r, s.tint, .035), { ...CLEAN, tag: 'crest', rtint: WHITE[1], y: FOOT, lit: .6 + r() * .3, seed: Math.floor(r() * 65535) }, ang)); let hole = 0;
    if (mid > next && w > 60) { const g = at(mid, 52), t = skin(r); hole = near ? 34 : Math.min(w / 2 - 3, 44) + 3; if (near) e.items.push(pad(p[0], FOOT + h, p[1], ux, uz, 32, k)); else e.blds.push(bx(g[0], g[1], Math.min(w / 2 - 3, 44), 40, h + 90 + r() * 170, t.sty, t.mat, t.tint, { ...CLEAN, m: M.Mega, tag: 'spire', y: FOOT, lit: .8, seed: Math.floor(r() * 65535) }, ang)); next = mid + 330 + r() * 330; }
    else if (mid > gun) { hole = 22; e.items.push(railgun(p[0] - nx * dep * .3, FOOT + h, p[1] - nz * dep * .3, -nx, -nz, i * 97 + k)); gun = mid + 260 + r() * 240; } else if (r() < .16) { hole = Math.min(34, w / 2) + 2; e.items.push(pad(p[0], FOOT + h, p[1], ux, uz, Math.min(34, w / 2), i * 31 + k)); }
    e.items.push(crest(p[0], FOOT + h, p[1], ux, uz, w / 2 + .6, dep, -sg, hole, i * 101 + k));
    d += w; k++;
  }
  for (let v = 0, n = Math.max(1, Math.round(L / 60)); v < n; v++) { const g = (d: number, w: number) => at(Math.min(L - 40, Math.max(40, d)), w), s = v / n * L, t = (v + 1) / n * L, c = [g(s, 86), g(t, 86), g(t, 114.4), g(s, 114.4)] as [P, P, P, P]; e.items.push(walk(sg > 0 ? [c[3], c[2], c[1], c[0]] : c, i * 53 + v)); }
  // 整圈连成一体：墙脚的斜基座、半腰一道外挑的检修轨道、通高的扶壁
  for (let v = 0, n = Math.max(1, Math.round(L / 220)); v < n; v++) { const c = at((v + .5) / n * L, 0); e.items.push(band(c[0], c[1], ux, uz, nx, nz, L / n / 2, i * 41 + v, GATES.some(g => g[0] === i) && v === Math.floor(n / 2))); }
  // 拐角：一根粗碑把两面墙咬在一起
  const c: P = [(a[0] + IN[i][0]) / 2, (a[1] + IN[i][1]) / 2], t = skin(r); e.blds.push(bx(c[0], c[1], 62, 58, DECK + 260 + r() * 130, t.sty, t.mat, jit(r, pick(r, r() < .5 ? WHITE : BLACK), .04), { ...CLEAN, m: M.Mega, tag: 'spire', y: FOOT, lit: .8, seed: Math.floor(r() * 65535) }, ang));
});
export const RIMS: Place[] = OUT.map((_, i) => side(i));
