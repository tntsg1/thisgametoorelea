// 卫府荒原上的混凝土堆：塌平以后又被土埋了两百年的楼。只在 Worker 里跑，纯函数；地面贴图里的灰斑也在这里画。
// 依据见 jc.plan.ts。
import { hash3, rng } from '../../shared/noise.ts';
import type { RGB } from '../city/city.ts';
import { Pen, jig } from '../city/north/kit.ts';
import { C as MC, mx } from '../city/pal.ts';
import type { P } from '../city/poly.ts';
import { broken, stubs } from '../city/ruins/bits.ts';
import { chunks, OLDC } from '../city/sites/xizhou/bits.ts';
import type { Sea } from './by.sea.ts';
import { heaps } from './jc.plan.ts';
import type { Link, Local } from './links.ts';
import { at } from './plan.ts';

const MOSS: RGB = mx(mx(MC.soil, MC.concrete, .35), MC.olive, .35, .82);
export function heap(j: Sea): void {
  const { m, q, l, a, b, lod } = j, G = j.hs.filter(e => e.kind === 'mark'); let g = 0;
  for (const h of heaps(l)) { if (h.s < a || h.s >= b) continue; const gy = G[g++]?.h ?? 0, e = at(q, h.s), x = e.x - e.tz * h.u, z = e.z + e.tx * h.u, r = rng(h.seed), y = (X: number, Z: number) => gy + h.H * Math.max(0, 1 - ((X - x) ** 2 + (Z - z) ** 2) / (h.R * h.R)), p = new Pen(m, undefined, lod, y, x, z, r() * 6.283, gy), N = lod > 2 ? 16 : 9;
    if (h.H > .5) { const ring = (R: number, k: number): P[] => Array.from({ length: N }, (_, i) => { const w = i / N * 6.283, c = R * (.78 + .44 * hash3(i, h.seed, k)); return [Math.cos(w) * c, Math.sin(w) * c]; }), A = [ring(h.R * 1.05, 1), ring(h.R * .74, 2), ring(h.R * .36, 3)], f = p.f(); f.mat('plain', 'dirt', jig(MOSS, .85 + r() * .3), { seed: h.seed & 255, green: .7, wear: .8 }); f.loft(A[0], A[1], -.7, h.H * .5); f.loft(A[1], A[2], h.H * .5, h.H * .9); f.cap(A[2], h.H * .9); }
    chunks(p, h.R * .82, Math.round((h.kind === 1 ? 7 : 9) + h.R * (lod > 2 ? .9 : .5)), h.seed & 1023, 1.25 + h.R * .05);
    if (h.kind === 2) { const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const c = p.at((r() - .5) * h.R * 1.2, (r() - .5) * h.R * 1.2, r()), w = .26 + r() * .14, t = 1.2 + r() * 2.6, k = (r() - .5) * .5; m.frame(c.x, c.y, c.z, Math.cos(c.a), Math.sin(c.a), k, c.a + 1); m.mat('plain', 'concrete_worn', jig(OLDC, .8 + r() * .25), { seed: i + h.seed % 97, wear: 1, green: .35 }); m.box(0, -1, 0, w, t, w); if (lod > 2) stubs(m, -w, t, -w, 4, r, .7); }
      const f = p.f(), L = h.R * .55, t = 1 + r() * 1.8; f.mat('plain', 'concrete_worn', jig(OLDC, .85), { seed: h.seed & 127, wear: 1, green: .4 }); broken(f, [-L, h.R * .3], [L * .4, h.R * .42], .14, -.5, u => h.H * .5 + t * (.35 + .65 * Math.abs(Math.sin(u * 7 + h.seed))), lod > 2 ? 9 : 4); } }
}
/** 远看是荒草里一块块灰斑 */
export function heapPaint(q: Local, l: Link, c: OffscreenCanvasRenderingContext2D, v: { minX: number; minZ: number; maxX: number; maxZ: number; pxPerM: number }): void {
  const a = l.s[q.i0] - 1, b = l.s[q.i0 + q.x.length - 1] + 1, col = mx(mx(MC.concrete, MC.soil, .5), MC.olive, .3, .78).map(e => Math.round(Math.min(1, e) * 255)).join(); for (const h of heaps(l)) { if (h.s < a || h.s > b) continue; const e = at(q, h.s), x = e.x - e.tz * h.u, z = e.z + e.tx * h.u; if (x < v.minX - 30 || x > v.maxX + 30 || z < v.minZ - 30 || z > v.maxZ + 30) continue;
    for (let i = 0; i < 7; i++) { const w = i * 2.4 + h.seed, d = i ? h.R * (.35 + .75 * hash3(i, h.seed, 9)) : 0, R = i ? h.R * (.3 + .3 * hash3(i, h.seed, 8)) : h.R * .62; c.fillStyle = `rgba(${col},${i ? .22 : .3})`; c.beginPath(); c.arc(x + Math.cos(w) * d, z + Math.sin(w) * d, R, 0, 6.3); c.fill(); } }
}
