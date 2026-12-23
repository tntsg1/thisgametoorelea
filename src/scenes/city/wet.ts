// 泡过水的楼：水线、墙脚淤泥、挂在窗沿和墙根的水草。楼的 tag 写成 wet 加水深（半米一档），例如 wet11 是 5.5 米。
import { mix, noise2 } from '../../shared/noise.ts';
import type { Bld, RGB } from './city.ts';
import type { Mesh } from './mesh.ts';
import { C as MC, mx } from './pal.ts';

const LINE: RGB = mx(MC.sand, MC.ceramic, .35, .9), MUD: RGB = mx(MC.soil, MC.asphalt, .45, .8), WEED: RGB = mx(MC.olive, MC.graphite, .45, .62), SLIME: RGB = mx(MC.olive, MC.soil, .5, .7);
export const wetTag = (depth: number) => depth > .4 ? 'wet' + Math.min(24, Math.max(1, Math.round(depth * 2))) : undefined;
/** q：底层体块的中心和半尺寸；top：残存高度 */
export function wet(m: Mesh, b: Bld, q: { s: number; t: number; a: number; b: number }, top: number, lod: number, r: () => number) {
  const D = Number(b.tag!.slice(3)) / 2; if (!(D > 0)) return; const { s, t, a, b: d } = q, o = { seed: b.seed, wear: 1 }, side = [[s - a, t - d, 1, 0, a * 2], [s + a, t - d, 0, 1, d * 2], [s + a, t + d, -1, 0, a * 2], [s - a, t + d, 0, -1, d * 2]];
  const strip = (u0: number, u1: number, y0: number, y1: number, k: number[], e: number, ao = 1) => { const [x, z, ux, uz] = k, nx = uz, nz = -ux, P = (u: number, y: number, f: number) => [x + ux * u + nx * f, y, z + uz * u + nz * f]; m.quad([P(u1, y0, e), P(u0, y0, e), P(u0, y1, e * .6), P(u1, y1, e * .6)], [nx, .1, nz], [[u1, y0], [u0, y0], [u0, y1], [u1, y1]], ao); };
  for (const k of side) { const L = k[4], n = Math.max(2, Math.round(L / (lod > 2 ? 2.2 : 5)));
    // 几道水线：反复倒灌留下的
    for (const [f, h] of [[1, .32], [.86, .16], [.7, .12]]) { const y = D * f; if (y + h > top || lod < 2 && f < 1) continue; m.mat('plain', 'concrete_worn', f === 1 ? LINE : mx(LINE, MUD, .4), o); strip(0, L, y - h / 2, y + h / 2, k, .045); }
    // 墙脚的淤泥，上沿起伏
    m.mat('plain', 'dirt', MUD, { ...o, green: .15 }); for (let i = 0; i < n; i++) { const u0 = i * L / n, u1 = (i + 1) * L / n, h = .5 + .6 * (noise2(b.seed + i * .7, 3, 41) + .5); strip(u0, u1, -.6, Math.min(h, top), k, .3 + .3 * h); }
    if (lod < 2) continue;
    // 挂着的水草：从窗沿和水线往下垂
    const N = Math.min(lod > 2 ? 40 : 9, Math.round(L * (lod > 2 ? 1.5 : .35))); for (let i = 0; i < N; i++) { const u = r() * L, fl = Math.floor(r() * D / 3) * 3 + .95, y = r() < .6 ? Math.min(fl, D) : D * (.75 + .25 * r()); if (y > top) continue; const w = .12 + r() * .34, h = .35 + r() * r() * 1.7; m.mat('plain', 'grass', r() < .5 ? WEED : SLIME, { seed: i, green: .4 }); strip(u, u + w, Math.max(-.1, y - h), y, k, .07 + r() * .05, [.7, .7, 1, 1] as unknown as number); }
  }
  if (lod > 2) for (let i = 0; i < Math.min(26, (a + d) * .9); i++) { const k = side[Math.floor(r() * 4)], u = r() * k[4], f = .4 + r() * 1.1, x = k[0] + k[2] * u + k[3] * f, z = k[1] + k[3] * u - k[2] * f, h = .25 + r() * .6; m.mat('plain', 'grass', mix(0, 1, r()) < .6 ? WEED : SLIME, { seed: i, green: .5 }); for (let j = 0; j < 3; j++) { const w = r() * 6.28, c = Math.cos(w) * .22, e = Math.sin(w) * .22; m.quad([[x - c, 0, z - e], [x + c, 0, z + e], [x + c * .4 + e * .6, h, z + e * .4 - c * .6], [x - c * .4 + e * .6, h, z - e * .4 - c * .6]], [0, .8, .6], [[0, 0], [.4, 0], [.4, h], [0, h]], .8); } }
}
