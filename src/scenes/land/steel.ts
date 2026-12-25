// 省界上的钢铁桥（728）：南下铁路在这里跨过一条在山间奔腾的江，过江以后翻丘陵下平原。
// 写到的只有：铁路桥、钢铁的、跨在山间的江上。推测：桥型（中承式钢桁拱）、三百多米的跨度、颜色、两头的塔墩、灯。
// 桥位和跨度按这里的地形定：两岸是陡崖，江面两百来米宽，水急，河床里立不了墩子，用一个拱跨过去。只在 Worker 里跑，纯函数。
import { mix, smooth } from '../../shared/noise.ts';
import type { RGB } from '../city/city.ts';
import type { Mesh } from '../city/mesh.ts';
import { T as K } from '../city/north/kit.ts';
import { C as MC, mx } from '../city/pal.ts';
import type { P } from '../city/poly.ts';
import type { Run, Spot } from './plan.ts';

/** 半跨、分几个节间（偶数）、拱脚和拱顶比桥面高多少、两片拱离中线多远 */
export const ARCH = { half: 158, n: 24, foot: -42, top: 27, u: 6.7, /** 塔墩离跨中多远 */ tower: 163 } as const;
interface Hand { m: Mesh; p(s: number, u: number, dy: number): number[]; zero(): Mesh; cuts(a: number, b: number, step: number): number[]; sweep(prof: number[][], ss: number[], o?: { caps?: boolean }): void; j: { a: number; b: number; lod: number } }
const RED: RGB = mx(MC.rust, MC.concrete, .22, .92), RED2: RGB = mx(MC.rust, MC.graphite, .22, .9), GREY: RGB = mx(MC.alloy, MC.graphite, .3), PIER: RGB = mx(MC.concrete, MC.alloy, .2, .86);
/** 拱轴在离跨中 x 米处的高度，和这里拱有多厚 */
const axis = (x: number) => mix(ARCH.top, ARCH.foot, (x / ARCH.half) ** 2), deep = (x: number) => 6.2 + 5.4 * (x / ARCH.half) ** 2;

export function steel(M: Hand, r: Run, track: (ss: number[], lod: number) => void): void {
  const { m, j } = M, lod = j.lod, c = (r.a + r.b) / 2, N = ARCH.n, d = 2 * ARCH.half / N, k = lod ? 1 : 1.5, U = ARCH.u;
  /** 拱桁的节点：第 i 个节间、哪一片、上弦还是下弦 */
  const X = (i: number) => -ARCH.half + i * d, nd = (i: number, f: number, up: number) => { const x = X(i); return M.p(c + x, f * U, axis(x) + up * deep(x) / 2); }, pt = (x: number, u: number, y: number) => M.p(c + x, u, y), red = (seed = 1) => m.mat('metal', 'rust', RED, { wear: .42, seed });
  for (let i = 0; i <= N; i++) { const x = X(i), s = c + x, y = axis(x), D = deep(x), own = s >= j.a && s < j.b, x1 = x + d, seg = i < N && c + (x + x1) / 2 >= j.a && c + (x + x1) / 2 < j.b;
    if (seg) { M.zero(); red(i & 3);
      for (const f of [-1, 1]) { m.bar(nd(i, f, -1), nd(i + 1, f, -1), 1.05 * k, 1.35 * k); m.bar(nd(i, f, 1), nd(i + 1, f, 1), .95 * k, 1.15 * k); /* 斜杆朝着拱顶往上 */ const e = i < N / 2; if (lod) m.bar(nd(e ? i : i + 1, f, -1), nd(e ? i + 1 : i, f, 1), .55, .6); if (lod > 1) { /* 节点板 */ m.mat('metal', 'rust', RED2, { wear: .5, seed: 7 }); for (const up of [-1, 1]) for (const g of [-.6, .6]) { const q = nd(i, f, up), a = pt(x - 1.3, f * U + g, y + up * D / 2 - up * 1.5), b = pt(x + 1.3, f * U + g, y + up * D / 2 - up * 1.5), t0 = pt(x - 1.5, f * U + g, y + up * D / 2 + up * .2), t1 = pt(x + 1.5, f * U + g, y + up * D / 2 + up * .2); void q; const n = [t0[0] - 0, 0, 0]; void n; plate(m, [a, b, t1, t0]); } red(i & 3); } }
      /* 两片拱之间的风撑：让开火车过的地方 */ const free = (y0: number) => y0 > 9.2 || y0 < -3.4; if (lod) for (const up of [-1, 1]) { const ya = y + up * D / 2, yb = axis(x1) + up * deep(x1) / 2; if (free(ya) && free(yb)) { m.bar(nd(i, -1, up), nd(i + 1, 1, up), .4); m.bar(nd(i, 1, up), nd(i + 1, -1, up), .4); } } }
    if (own) { M.zero(); red(i & 3); for (const f of [-1, 1]) m.bar(nd(i, f, -1), nd(i, f, 1), .6 * k, .7 * k);
      for (const up of [-1, 1]) { const ya = y + up * D / 2; if (ya > 8.6 || ya < -2.6) m.bar(nd(i, -1, up), nd(i, 1, up), .6 * k, .9 * k); }
      if (i && i < N) { /* 桥面的横梁；桥面在拱下面的地方用吊杆，在拱上面的地方用立柱 */ const lo = y - D / 2, hi = y + D / 2; m.bar(pt(x, -U, -1.5), pt(x, U, -1.5), .7 * k, 1.5 * k); if (lo > .6) { for (const f of [-1, 1]) m.bar(pt(x, f * U, -1), pt(x, f * U, lo), .34 * k, .5 * k); } else if (hi < -2.4) { for (const f of [-1, 1]) m.bar(pt(x, f * U, hi), pt(x, f * U, -1.2), .7 * k, .8 * k); const H = -2.4 - hi; if (lod && H > 7) { const w = Math.max(1, Math.round(H / 13)); for (let q = 0; q < w; q++) { const y0 = hi + H * q / w, y1 = hi + H * (q + 1) / w; m.bar(pt(x, -U, y0), pt(x, U, y1), .32); m.bar(pt(x, U, y0), pt(x, -U, y1), .32); if (q) m.bar(pt(x, -U, y0), pt(x, U, y0), .45); } } }
        /* 高处的横撑下面再加一道门架，火车从下面过 */ if (lod && lo > 12) { for (const f of [-1, 1]) m.bar(pt(x, f * U, 8.4), pt(x, f * (U - 3), lo), .35); } } }
  }
  // 桥面：两根大纵梁，中间一条装道砟的钢槽，两边走人的格栅和栏杆
  const s0 = Math.max(r.a, j.a), s1 = Math.min(r.b, j.b); if (s1 - s0 < .5) { towers(); return; } const ss = M.cuts(s0, s1, lod > 1 ? 9 : lod ? 20 : 60);
  red(3); if (!lod) M.sweep([[4.6, .5], [4.6, -2], [-4.6, -2], [-4.6, .5], [4.6, .5]], ss); else { for (const f of [-1, 1]) M.sweep([[f * 4.2 + .3, -.1], [f * 4.2 + .3, -2.1], [f * 4.2 - .3, -2.1], [f * 4.2 - .3, -.1], [f * 4.2 + .3, -.1]], ss); m.mat('metal', 'rust', RED2, { wear: .55, seed: 9 }); M.sweep([[3.9, .55], [3.9, -.5], [-3.9, -.5], [-3.9, .55]], ss); M.sweep([[-3.7, .55], [-3.7, .02], [3.7, .02], [3.7, .55]], ss); for (const f of [-1, 1]) M.sweep([[f * 3.8 - .1, .55], [f * 3.8 + .1, .55]], ss); m.mat('plain', 'gravel', mx(MC.asphalt, MC.concrete, .5, 1.02), { wear: .4, seed: 5 }); M.sweep([[-3.7, .05], [3.7, .05]], ss); track(ss, lod);
    m.mat('plain', 'corrugated', GREY, { wear: .6, seed: 4 }); for (const f of [-1, 1]) { const a = f > 0 ? 4.5 : -5.9; M.sweep([[a, .3], [a + 1.4, .3]], ss); M.sweep([[a + 1.4, .2], [a, .2]], ss); } }
  if (lod > 1) { M.zero(); m.mat('metal', 'rust', GREY, { wear: .5, seed: 6 }); const n = Math.max(1, Math.round((s1 - s0) / 2.2)), at = (i: number) => s0 + (s1 - s0) * i / n; for (const f of [-1, 1]) { for (const y of [.85, 1.35]) for (let i = 0; i + 1 < ss.length; i++) m.bar(M.p(ss[i], f * 5.85, y), M.p(ss[i + 1], f * 5.85, y), .06); for (let i = 0; i < n; i++) m.bar(M.p(at(i + .5), f * 5.85, .25), M.p(at(i + .5), f * 5.85, 1.38), .07); for (let i = 0; i < n; i += 2) m.bar(M.p(at(i + .5), f * 4.4, -.5), M.p(at(i + .5), f * 5.9, .18), .09); }
    /* 桥上的灯，隔两个节间一盏 */ for (let i = 1; i < N; i += 2) { const s = c + X(i); if (s < s0 || s >= s1) continue; const f = i % 4 === 1 ? 1 : -1; M.zero(); m.mat('metal', 'rust', GREY, { wear: .5 }); m.bar(M.p(s + 2, f * 5.8, .3), M.p(s + 2, f * 5.8, 4.4), .1); m.bar(M.p(s + 2, f * 5.8, 4.4), M.p(s + 2, f * 4.7, 4.6), .08); m.mat('lamp', 'concrete', [1, .86, .62], { lit: .7 }); const q = M.p(s + 2, f * 4.7, 4.45); m.bar([q[0] - .22, q[1], q[2]], [q[0] + .22, q[1], q[2]], .16, .12); } }
  towers();
  function towers() { /* 拱脚的斜座：半埋在石壁里 */ for (const e of [-1, 1]) { const s = c + e * ARCH.half; if (s < j.a || s >= j.b) continue; M.zero(); m.mat('plain', 'concrete_worn', PIER, { wear: .5, seed: 11, green: .12 }); for (const f of [-1, 1]) m.bar(pt(e * (ARCH.half - 4), f * U, ARCH.foot + 1.5), pt(e * (ARCH.half + 11), f * U, ARCH.foot - 7.5), 5.2, 14); } }
}
/** 一块两面都看得见的薄板 */
function plate(m: Mesh, p: number[][]) { m.poly(p); m.poly([...p].reverse()); }

/** 桥两头的塔墩：从岩石上立起来，两根方柱夹着铁路，出桥面几米，顶上一盏红灯。h 是量过地面的点，y 朝上，s 沿线路 */
export function tower(m: Mesh, h: Spot, lod: number): void {
  const a = Math.atan2(h.tz, h.tx), base = h.h - h.y - 9, top = 9.5; m.frame(h.x, h.y, h.z, Math.cos(a), Math.sin(a)); m.mat('plain', 'concrete_worn', PIER, { seed: 21, wear: .45, green: .12 });
  const H = top - base, rim = (t: number, A: number, B: number): P[] => [[-A, t - B], [A, t - B], [A, t + B], [-A, t + B]]; for (const f of [-1, 1]) { const g = 1 + smooth(10, 70, H) * .5; m.loft(rim(f * 7.6, 2.6 * g, 2.1 * g), rim(f * 7.6, 2.3, 1.75), base, 7.6, { flat: true, v0: 0, ao0: .7 }); m.loft(rim(f * 7.6, 2.75, 2.2), rim(f * 7.6, 2.75, 2.2), 7.6, 8.5, { flat: true, v0: 0 }); m.loft(rim(f * 7.6, 2.75, 2.2), rim(f * 7.6, 1.5, 1.1), 8.5, top, { flat: true, v0: 0 }); m.cap(rim(f * 7.6, 1.5, 1.1), top); }
  /* 桥面下的帽梁和横撑 */ m.box(0, -4.6, 0, 2.2, -2.1, 5.9, { bottom: true }); if (lod) { for (let y = -18; y > base + 14; y -= 15) m.box(0, y, 0, 1.3, y + 2.2, 5.9, { bottom: true }); } m.box(0, base, 0, 4.4, h.h - h.y + 1.2, 11.5); if (lod > 1) { m.mat('metal', 'rust', K.iron, { wear: .7 }); for (const f of [-1, 1]) m.box(0, -2.1, f * 4.2, .6, -1.9, .5); } if (lod) { m.mat('glow', 'concrete', [1, .13, .06], { lit: .8 }); for (const f of [-1, 1]) m.box(0, top, f * 7.6, .22, top + .5, .22); }
}
