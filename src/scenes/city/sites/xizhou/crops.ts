// 庄稼地：地面色块带垄纹，走近了每一垄是两片张开的叶丛。撂荒的地旧垄还看得出来，草一块一块地长。
import { rng } from '../../../../shared/noise.ts';
import { bushes } from '../../north/kit.ts';
import type { Layer } from '../../styles.ts';
import { MC, Site, jig, mx, noise2, type P, type RGB } from './lib.ts';
interface Crop { c: RGB; d: RGB; s: number; h: number; w: number; p: number; tex: Layer; tint: RGB; ridge: number }
const earth: RGB = mx(MC.soil, MC.asphalt, .3, .94);
export const CROP = {
  wheat: { c: mx(MC.olive, MC.straw, .1, 1.05), d: mx(MC.olive, MC.soil, .35, .8), s: 1, h: .6, w: .9, p: .8, tex: 'foliage', tint: mx(MC.olive, MC.straw, .16, 1.25), ridge: 0 },
  ripe: { c: mx(MC.straw, MC.olive, .25, .95), d: mx(MC.straw, MC.soil, .4, .78), s: 1, h: .72, w: .95, p: .8, tex: 'foliage', tint: mx(MC.straw, MC.olive, .18, 1.22), ridge: 0 },
  yam: { c: mx(MC.olive, MC.soil, .42, .95), d: jig(earth, .82), s: .95, h: .34, w: .62, p: .55, tex: 'leaf_a', tint: mx(MC.olive, MC.alloy, 0, 1.12), ridge: .2 },
  bed: { c: mx(MC.olive, MC.alloy, .12, 1.08), d: jig(earth, .84), s: .8, h: .26, w: .66, p: .58, tex: 'leaf_a', tint: mx(MC.olive, MC.ceramic, .2, 1.2), ridge: .08 },
  stub: { c: mx(MC.straw, MC.soil, .45, .95), d: jig(earth, .9), s: .9, h: .3, w: .22, p: .5, tex: 'foliage', tint: mx(MC.straw, MC.canvas, .4, 1.1), ridge: 0 },
} satisfies Record<string, Crop>;
export type CropId = keyof typeof CROP;
/** 一块田：中心 (s, t)、朝向 da、半长 a（沿垄）、半宽 b。fallow 为撂荒 */
export function field(S: Site, s: number, t: number, da: number, a: number, b: number, id: CropId, seed: number, fallow = false) {
  const q: Crop = CROP[id], r = rng(seed * 71 + 9), c = Math.cos(da), d = Math.sin(da), at = (u: number, v: number): P => [s + u * c - v * d, t + u * d + v * c], ring = (m: number): P[] => { const o: P[] = [], n = 7; for (const [u0, v0, u1, v1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (let i = 0; i < n; i++) { const k = i / n, u = (u0 + (u1 - u0) * k) * (a + m), v = (v0 + (v1 - v0) * k) * (b + m), e = 1.6 * noise2(u * .11 + seed, v * .11, 21); o.push(at(u + e, v + e * .8)); } return o; };
  const base = fallow ? mx(mx(MC.straw, MC.olive, .35 + r() * .35, .86), MC.soil, .1 + r() * .35) : jig(q.c, .92 + r() * .16); S.area(ring(1.4), mx(MC.olive, MC.straw, .3, .72), .7); S.area(ring(0), base, .96, { u: [c, d], s: q.s * (fallow ? 1.2 : 1), c: fallow ? jig(base, .84) : q.d });
  if (fallow) { for (let i = 0; i < a * b / 160; i++) { const k = at((r() * 2 - 1) * (a - 4), (r() * 2 - 1) * (b - 4)); S.spot(k[0], k[1], 3 + r() * 7, i % 2 ? mx(MC.olive, MC.straw, .2, .72) : mx(MC.soil, MC.olive, .3, .8), .5, .6, seed + i, .5 + r() * .6); bushes(S, k[0], k[1], 5 + r() * 4, 10, seed + i, .8, .9); } return; }
  const L = 24; for (let i = 0; i < Math.ceil(a * 2 / L); i++) for (let j = 0; j < Math.ceil(b * 2 / L); j++) { const u0 = -a + i * L, u1 = Math.min(a, u0 + L), v0 = -b + j * L, v1 = Math.min(b, v0 + L), m = at((u0 + u1) / 2, (v0 + v1) / 2); S.put(m[0], m[1], da, 17.5, 2, p => { const near = p.lod > 2, g = p.f(), lf = p.lf, k = rng(seed * 13 + i * 31 + j), A = (u1 - u0) / 2, B = (v1 - v0) / 2, step = near ? q.s : q.s * 3, n = near ? 3 : 1; lf?.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a)); for (let v = -B + step * .5; v < B; v += step) for (let e = 0; e < n; e++) { const x0 = -A + e * 2 * A / n, x1 = x0 + 2 * A / n, y0 = p.h(x0, v), y1 = p.h(x1, v), R = q.ridge; if (near && R) { g.mat('plain', 'dirt', earth, { seed: e, wear: .8 }); for (const o of [1, -1]) g.quad([[x0, y0 - .05, v + o * q.s * .4], [x1, y1 - .05, v + o * q.s * .4], [x1, y1 + R, v], [x0, y0 + R, v]], [0, .85, o * .5], [[x0, 0], [x1, 0], [x1, .5], [x0, .5]], [.55, .55, .95, .95]); } if (!lf || k() < .03) continue; const h = q.h * (.85 + k() * .3), w = q.w * (near ? .5 : 1.1), off = k() * 3; lf.mat('leaf', q.tex, jig(q.tint, .88 + k() * .24), { seed: k() * 255 | 0 }); for (const o of [1, -1]) lf.quad([[x0, y0 + R, v], [x1, y1 + R, v], [x1, y1 + R + h, v + o * w], [x0, y0 + R + h, v + o * w]], [0, .86, o * .5], [[off, 1], [off + (x1 - x0) / q.p, 1], [off + (x1 - x0) / q.p, .03], [off, .03]], [.5, .5, 1, 1]); } }); }
}
