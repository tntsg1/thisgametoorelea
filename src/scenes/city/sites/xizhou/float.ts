// 四新区泡在水里的年头里，楼墙边长的和漂来的东西：水面以上一圈潮痕、贴着墙的浮萍、荷叶、挺出水面的草、木板和油桶。
// 618 章退水以后全部没有，换成 wet.ts 的水线和淤泥。哪里多哪里少是推测的：迎风的西墙和墙角积得最多。
import { noise2, rng } from '../../../../shared/noise.ts';
import { reach } from '../../site.ts';
import type { Mesh } from '../../mesh.ts';
import { HUE, MC, mx, type Era, type P, type RGB } from './lib.ts';
import { LV, SIXIN } from './plan.ts';
import { groundY } from './terrain.ts';
import { inside } from '../../poly.ts';
import { M } from '../../city.ts';

const TILE = 120, GREEN: RGB[] = [mx(MC.olive, MC.straw, .22, .95), mx(MC.olive, MC.glass, .18, .85), mx(MC.olive, MC.soil, .3, .8)], PAD: RGB = mx(MC.olive, MC.glass, .3, 1.05), SCUM: RGB = mx(MC.olive, MC.asphalt, .45, .6), WOOD: RGB = mx(MC.canvas, MC.soil, .5, .85);
/** 一簇浮萍：中间几片大的，边上散开许多小片，没有整齐的边 */
function raft(m: Mesh, u: number, v: number, a: number, b: number, seed: number, lod: number) {
  const r = rng(seed * 13 + 1), piece = (x: number, z: number, ra: number, rb: number, y: number, n: number, k: number) => { m.poly(Array.from({ length: n }, (_, i) => { const w = (n - i) / n * 6.28318, q = 1 + .75 * noise2(Math.cos(w) * 1.9 + k * 3.7, Math.sin(w) * 1.9 + k, 91); return [x + Math.cos(w) * ra * q, y, z + Math.sin(w) * rb * q]; }), [0, 1, 0]); };
  const near = lod > 2, N = near ? 4 + Math.round((a + b) * 5) : 3; for (let i = 0; i < N; i++) { const w = r() * 6.28318, d = near ? Math.sqrt(r()) * 1.15 : r() * .5, k = near ? (i < 3 ? .5 : .1 + .22 * r() * (1.3 - d)) : .6; const g = .78 + r() * .4; if (near && i % 5 === 0 || i === 0) m.mat('plain', 'grass', GREEN[(seed + i) % 3].map(c => c * g) as RGB, { seed: (seed + i) & 255, green: .3, wear: .3 }); piece(u + Math.cos(w) * a * d, v + Math.sin(w) * b * d, Math.max(.12, a * k), Math.max(.12, b * k), .05 + (i % 4) * .008, near ? (i < 3 ? 13 : 7) : 8, seed + i * 1.7); }
}
function pads(m: Mesh, u: number, v: number, R: number, n: number, r: () => number) { m.mat('plain', 'grass', PAD, { green: .2, wear: .2 }); for (let i = 0; i < n; i++) { const w = r() * 6.28318, q = Math.sqrt(r()) * R, x = u + Math.cos(w) * q, z = v + Math.sin(w) * q, k = .14 + r() * .2, y = .08 + r() * .03, o = r() * 6.28; m.poly(Array.from({ length: 8 }, (_, j) => { const e = o + (8 - j) / 8 * 5.9; return [x + Math.cos(e) * k, y, z + Math.sin(e) * k]; }).concat([[x, y - .01, z]]), [0, 1, 0]); } }
function sprigs(m: Mesh, u: number, v: number, a: number, b: number, n: number, r: () => number) { for (let i = 0; i < n; i++) { const x = u + (r() * 2 - 1) * a, z = v + (r() * 2 - 1) * b, h = .18 + r() * r() * .7; m.mat('plain', 'grass', GREEN[i % 3], { seed: i, green: .5 }); for (let j = 0; j < 3; j++) { const w = r() * 6.28318, c = Math.cos(w) * .06, e = Math.sin(w) * .06, lx = (r() - .5) * .3, lz = (r() - .5) * .3; m.quad([[x - c, 0, z - e], [x + c, 0, z + e], [x + c * .3 + lx, h, z + e * .3 + lz], [x - c * .3 + lx, h, z - e * .3 + lz]], [0, .8, .6], [[0, 0], [.2, 0], [.2, h], [0, h]], .8); } } }

export function floats(e: Era, ch: number) {
  const xs = SIXIN.map(p => p[0]), zs = SIXIN.map(p => p[1]);
  for (let i = Math.floor(Math.min(...xs) / TILE); i <= Math.max(...xs) / TILE; i++) for (let j = Math.floor(Math.min(...zs) / TILE); j <= Math.max(...zs) / TILE; j++) { const x = (i + .5) * TILE, z = (j + .5) * TILE; if (!inside(SIXIN, x, z)) continue;
    e.items.push({ x, z, r: TILE * .75, min: 2, build(m, _y, lod) {
      const T = reach.town!('xizhou'), B = { x0: i * TILE, z0: j * TILE, x1: (i + 1) * TILE, z1: (j + 1) * TILE }, Y = LV.flood, r = rng(i * 991 + j * 37 + 5);
      const all = [...T.cellsIn(B)].flatMap(c => [...T.scan(c, B, true)]).concat(T.s.places.filter(p => p.b.x1 > B.x0 && p.b.x0 < B.x1 && p.b.z1 > B.z0 && p.b.z0 < B.z1).flatMap(p => [...p.era(ch).recs.in(B)]));
      for (const b of all) { if (b.from !== undefined && ch < b.from || b.to !== undefined && ch >= b.to || b.m === M.Rubble || b.x < B.x0 || b.x >= B.x1 || b.z < B.z0 || b.z >= B.z1) continue; const y0 = groundY(b.x, b.z), top = y0 + b.h * b.keep - Y; if (Y - y0 < .8 || top < .3 || b.fallen) continue;
        m.frame(b.x, Y, b.z, b.ux, b.uz); const q = rng(b.seed * 7 + 11), side: [number, number, number, number, number][] = [[-b.a, -b.b, 1, 0, b.a * 2], [b.a, -b.b, 0, 1, b.b * 2], [b.a, b.b, -1, 0, b.a * 2], [-b.a, b.b, 0, -1, b.b * 2]];
        for (const [s, t, ux, uz, L] of side) { const nx = uz, nz = -ux, west = -(b.ux * nx - b.uz * nz), at = (u: number, v: number): P => [s + ux * u + nx * v, t + uz * u + nz * v];
          // 潮痕：浪打湿的一圈，上沿起伏
          const n = Math.max(2, Math.round(L / (lod > 2 ? 1.1 : 3))); m.mat('plain', 'concrete_worn', SCUM, { seed: b.seed & 255, wear: 1, green: .35 }); let h0 = 0; for (let k = 0; k <= n; k++) { const h = Math.min(top, .16 + .75 * Math.max(0, noise2(b.seed * .37 + k * .45, 7, 43) + .35)); if (k) { const A = at((k - 1) * L / n, .035), C = at(k * L / n, .035); m.quad([[C[0], -.5, C[1]], [A[0], -.5, A[1]], [A[0], h0, A[1]], [C[0], h, C[1]]], [nx, .05, nz], [[k * L / n, 0], [(k - 1) * L / n, 0], [(k - 1) * L / n, h0 + .5], [k * L / n, h + .5]], .8); } h0 = h; }
          // 浮萍和草
          const N = Math.round(L / 4 * (.55 + .75 * Math.max(0, west)) * (.5 + q())); for (let k = 0; k < N; k++) { const u = q() < .3 ? (q() < .5 ? 1.5 : L - 1.5) : q() * L, a = 1 + q() * q() * 4.5, d = .5 + q() * 1.5, v = d * .7 + q() * q() * q() * 4, p = at(u, v), along = Math.abs(ux) > .5; raft(m, p[0], p[1], along ? a : d, along ? d : a, Math.floor(q() * 997), lod); if (lod > 2) { if (q() < .55) pads(m, p[0], p[1], a * .9, 5 + Math.floor(q() * 12), q); if (q() < .7) sprigs(m, p[0], p[1], along ? a * .7 : d * .6, along ? d * .6 : a * .7, 5 + Math.floor(q() * 9), q); } }
          // 漂来的木板和油桶，靠在墙边
          if (lod > 2 && q() < .5) for (let k = 0; k < 2 + q() * 4; k++) { const p = at(q() * L, .5 + q() * 1.6), w = q() * 6.28; if (q() < .8) { m.mat('plain', 'bark', WOOD, { wear: .8, seed: k }); m.bar([p[0], .03, p[1]], [p[0] + Math.cos(w) * (.7 + q() * 1.4), .07, p[1] + Math.sin(w) * 1.2], .1 + q() * .08); } else { m.mat('metal', 'rust', q() < .5 ? HUE.rust : HUE.union, { wear: .8 }); m.limb([[p[0], .1, p[1]], [p[0] + Math.cos(w) * .86, .12, p[1] + Math.sin(w) * .86]], [.29, .29], 10, true); } }
        } }
      // 开阔水面上零散漂着的大片
      m.frame(x, Y, z, 1, 0); for (let k = 0; k < 5; k++) { const u = (r() - .5) * TILE, v = (r() - .5) * TILE; if (noise2((x + u) / 90, (z + v) / 90, 77) < .12 || Y - groundY(x + u, z + v) < .6) continue; const a = 1.6 + r() * 5, d = 1 + r() * 2.4; raft(m, u, v, a, d, Math.floor(r() * 997), lod); if (lod > 2) { pads(m, u, v, d, 14, r); sprigs(m, u, v, a * .7, d * .6, 14, r); } }
    } }); }
}
