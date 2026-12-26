// 绿洲的地面贴图：田、田埂、水渠、田间路、村子的院地。从太空看是一个黄绿相间的大圆盘，走近了看得见一条条垄。
import { Batch, css, line, strokes, type Pic, type View } from '../../paper.ts';
import type { P } from '../../poly.ts';
import { MC, jig, mx, type RGB } from '../honghe/lib.ts';
import { R, STEP, polar } from './dam.ts';
import { CW, Crop, WW, lots, moat, reachOf, spouts, strips, village, type Lot, type Oasis } from './plan.ts';

const { PI, cos, sin, hypot, max, min } = Math;
/** 熟麦的嫩黄：秸秆色提亮，压掉一点蓝 */ export const GOLD: RGB = (([r, g, b]) => [r * 1.34, g * 1.3, b * 1.12] as RGB)(MC.straw);
/** 每种庄稼：底色、垄沟色、垄距。熟麦是嫩黄色（431） */
export const HUES: Record<Crop, [RGB, RGB, number]> = {
  [Crop.Ripe]: [GOLD, mx(GOLD, MC.soil, .35, .95), 1], [Crop.Green]: [mx(MC.olive, MC.straw, .34, 1), mx(MC.olive, MC.soil, .3, .82), 1], [Crop.Alfalfa]: [mx(MC.olive, MC.graphite, .06, .94), mx(MC.olive, MC.soil, .3, .78), 1.6],
  [Crop.Veg]: [mx(MC.olive, MC.ceramic, .14, .95), mx(MC.soil, MC.sand, .3, .88), 1.4], [Crop.Plow]: [mx(MC.soil, MC.sand, .42, .95), mx(MC.soil, MC.asphalt, .2, .86), 1.8], [Crop.Dates]: [mx(MC.soil, MC.olive, .5, .95), mx(MC.olive, MC.graphite, .15, .8), 8], [Crop.Straw]: [mx(GOLD, MC.sand, .5, .97), mx(MC.straw, MC.soil, .5, .9), 1.2],
};
const BUND: RGB = mx(MC.olive, MC.soil, .42, .82), TRACK: RGB = mx(MC.sand, MC.soil, .3, .98), WATER: RGB = mx(MC.vaultBlue, MC.olive, .28, .72), LINING: RGB = mx(MC.concrete, MC.sand, .28, .96), PALM: RGB = mx(MC.olive, MC.graphite, .22, .72), YARD: RGB = mx(MC.sand, MC.soil, .2, 1), ROAD: RGB = mx(MC.concrete, MC.sand, .25, .86), DRY: RGB = mx(MC.sand, MC.soil, .25, 1);
const mean = new Map<string, RGB>();
const hue = (l: Lot, k: Crop): [RGB, RGB, number] => l.o.skin?.hues?.[k] ?? HUES[k];
/** 一大块田远看的平均色 */
function tone(l: Lot): RGB { const k = l.seed + ':' + l.r0, had = mean.get(k); if (had) return had; let A = 0; const c = [0, 0, 0]; for (const s of strips(l)) { const w = s.a * s.b, q = hue(l, s.k)[0]; A += w; for (let i = 0; i < 3; i++) c[i] += q[i] * w; } const v = mx([c[0] / A, c[1] / A, c[2] / A], BUND, .12, .97); if (mean.size > 4000) mean.clear(); mean.set(k, v); return v; }
const ring = (l: Lot, n = 5): P[] => { const p: P[] = []; for (let j = 0; j <= n; j++) p.push(polar(l.a0 + (l.a1 - l.a0) * j / n, l.r0)); for (let j = n; j >= 0; j--) p.push(polar(l.a0 + (l.a1 - l.a0) * j / n, l.r1)); return p; };
const arc = (r: number, a0: number, a1: number): P[] => { const n = max(2, Math.ceil((a1 - a0) / .02)); return Array.from({ length: n + 1 }, (_, i) => polar(a0 + (a1 - a0) * i / n, r)); };
export function paint(g: Pic, v: View, o: Oasis): void {
  const px = v.pxPerM, m = 3 / px, B = new Batch(), see = (x0: number, z0: number, x1: number, z1: number, w = m) => x1 > v.minX - w && x0 < v.maxX + w && z1 > v.minZ - w && z0 < v.maxZ + w, on = lots(o).filter(l => see(l.x0, l.z0, l.x1, l.z1));
  /* 底下先铺一层田埂草，块和块之间不露荒地 */ for (const l of on) if (px < .012 || l.rich > .9) B.poly(ring(l), px < .012 ? tone(l) : BUND, px < .012 ? .94 * l.rich : .9); B.flush(g);
  if (px >= .012) {
    for (const l of on) for (const s of strips(l)) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of s.p) { x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z); } if (!see(x0, z0, x1, z1)) continue; const [c, d, w] = hue(l, s.k), k = .94 + (s.seed % 13) * .01, q = jig(c, k); B.poly(s.p, l.rich < .9 ? mx(q, DRY, .5 * (1 - l.rich)) : q, .97);
      if (px > .3) { /* 垄沟 */ B.flush(g); g.save(); g.beginPath(); line(g, [...s.p, s.p[0]]); g.clip(); const st = w * (px > 1.1 ? 1 : px > .6 ? 2 : 4), R0 = hypot(s.a, s.b) + 2, [ux, uz] = s.u, cx = (max(x0, v.minX) + min(x1, v.maxX)) / 2 - s.c[0], cz = (max(z0, v.minZ) + min(z1, v.maxZ)) / 2 - s.c[1], h = hypot(min(x1, v.maxX) - max(x0, v.minX), min(z1, v.maxZ) - max(z0, v.minZ)) / 2 + 2, e0 = -uz * cx + ux * cz, f0 = ux * cx + uz * cz; g.beginPath(); for (let e = Math.ceil(max(-R0, e0 - h) / st) * st; e < min(R0, e0 + h); e += st) { const x = s.c[0] - uz * e, z = s.c[1] + ux * e; g.moveTo(x + ux * (f0 - h), z + uz * (f0 - h)); g.lineTo(x + ux * (f0 + h), z + uz * (f0 + h)); } g.lineWidth = st * .36; g.strokeStyle = css(d, .5); g.stroke(); g.restore(); } }
    B.flush(g);
  }
  if (px > .006) {
    const inner = moat(o), sp = spouts(o.dam), radial: P[][] = [], arid: P[][] = [], edges: P[][] = [], tr: P[][] = []; for (const l of on) { if (px > .02) { tr.push(arc(l.r1, l.a0, l.a1)); tr.push([polar(l.a0, l.r0), polar(l.a0, l.r1)]); } }
    /* 田间土路 */ if (px > .02) strokes(g, tr, px > .06 ? 5.2 : 6, css(TRACK, .8));
    for (const k of sp) { const a = k * STEP, to = o.dry?.(k) ? arid : radial; to.push([polar(a, inner), polar(a, R - 44)]); to.push([polar(a, R + 44), polar(a, reachOf(o, k))]); } const rg = arc(inner, 0, PI * 2);
    /* 渠边两排树、渠堤、水泥护坡、水 */ if (o.dry?.(-1)) arid.push(rg); else radial.push(rg); const all = radial; if (arid.length) { strokes(g, arid, (CW + 5) * 2, css(TRACK, .7)); strokes(g, arid, max(CW * 1.5, .8 / px), css(mx(LINING, DRY, .6), .9)); } if (px > .012) { for (const p of all) edges.push(p); strokes(g, edges, (CW + 7) * 2, css(PALM, px > .1 ? .35 : .62)); } if (px > .05) strokes(g, all, (CW + 2.4) * 2, css(TRACK, .85)); strokes(g, all, max(CW * 2, 1.1 / px), css(px > .05 ? LINING : WATER, .9)); if (px > .05) strokes(g, all, WW * 2 + 1, css(WATER, .95));
    /* 村子的院地 */ for (const q of village(o)) if (see(q.x - q.R, q.z - q.R, q.x + q.R, q.z + q.R)) for (const [f, al] of [[1.12, .4], [1, .55], [.86, .7]]) B.poly(Array.from({ length: 36 }, (_, i) => { const w = i / 36 * PI * 2, r = q.R * f * (.86 + .1 * sin(w * 3 + q.seed) + .07 * sin(w * 7 + q.seed * 2)); return [q.x + cos(w) * r, q.z + sin(w) * r] as P; }), YARD, al); B.flush(g);
    /* 过门的大道 */ for (const q of o.roads) { const a = q.k * STEP, p = [polar(a, inner - 40), polar(a, R + q.out)]; if (q.palms && px > .012) strokes(g, [p], (q.hw + 15) * 2, css(PALM, px > .1 ? .3 : .6)); strokes(g, [p], (q.hw + 3) * 2, css(DRY, .9)); strokes(g, [p], max(q.hw * 2, 1.2 / px), css(ROAD, .95)); }
  }
  /* 堤脚一圈巡逻路 */ if (px > .01) { const w = arc(R, 0, PI * 2); strokes(g, [w], 132, css(DRY, .8)); strokes(g, [arc(R - 60, 0, PI * 2), arc(R + 62, 0, PI * 2)], max(7, .8 / px), css(TRACK, .95)); } else { strokes(g, [arc(R - 60, 0, PI * 2)], max(90, 1.1 / px), css(mx(MC.graphite, MC.soil, .3), .8)); strokes(g, [arc(R, 0, PI * 2)], max(100, 1.4 / px), css(mx(MC.alloy, MC.ceramic, .35, 1.05), 1)); }
}
