// 电梯外壳的碎片和共用的颜色。只在 Worker 里跑，纯函数。
import { hash3, rng } from '../../shared/noise.ts';
import type { RGB } from '../city/city.ts';
import type { Mesh } from '../city/mesh.ts';
import { C as MC, mx } from '../city/pal.ts';
export const jig = (c: RGB, k: number): RGB => c.map(v => Math.min(.98, v * k)) as RGB;
export const unit = (n: number[]) => { const l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
export const HULL = mx(MC.graphite, MC.alloy, .34, 1.02), DARK: RGB = [.050, .050, .055], RIB = mx(MC.graphite, MC.rust, .28, 1.1), INNER = mx(MC.rust, MC.alloy, .42, .92), RUST = mx(MC.rust, MC.graphite, .3), DUST = mx(MC.sand, MC.rust, .25, .8);

// ───────── 电梯外壳的碎片 ─────────
/** 一块弧形的外壳：半径一百五十米的圆筒上撕下来的一片，斜插在沙里。外面是一块块蒙板，里面露着环肋和纵梁，边上撕成锯齿。air：嵌在楼里，不埋 */
export function shard(m: Mesh, x: number, y: number, z: number, L: number, lod: number, seed: number, air = false) {
  const r = rng(seed * 17 + 3), R = 60 + 95 * r(), W = Math.min(L * (.55 + .5 * r()), R * 1.7), arc = W / R, yaw = r() * 6.283, tilt = air ? (r() - .5) * .7 : .55 + .95 * r(), cw = Math.cos(yaw), sw = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
  /* s 轴沿圆筒，往上斜；t 轴横着；y 轴是外面 */ const S = [cw * ct, st, sw * ct], T = [-sw, 0, cw], N = [-cw * st, ct, -sw * st], nu = lod > 1 ? 14 : lod ? 7 : 4, nv = lod > 1 ? 12 : lod ? 6 : 4, th = 1.3 + L * .012; m.axes([x - S[0] * L * (air ? .5 : .34), y - (air ? S[1] * L * .5 : S[1] * L * .34), z - S[2] * L * (air ? .5 : .34)], S, N, T);
  const e = (i: number, j: number, k: number) => (hash3(i, j, seed + k) - .5), P = (i: number, j: number, d: number): number[] => { const edge = i === 0 || i === nu || j === 0 || j === nv, a = (j / nv - .5) * arc + (edge ? e(i, j, 1) * arc / nv * 1.3 : 0), s = i / nu * L + (edge ? e(i, j, 2) * L / nu * 1.5 : 0); return [s, (R + d) * (Math.cos(a) - 1), (R + d) * Math.sin(a)]; }, NN = (j: number, f: number) => { const a = ((j + .5) / nv - .5) * arc; return [0, Math.cos(a) * f, Math.sin(a) * f]; };
  const gone = (i: number, j: number) => i < 0 || j < 0 || i >= nu || j >= nv || (i === nu - 1 || j === 0 || j === nv - 1) && hash3(i, j, seed + 5) < .34 || hash3(i, j, seed + 6) < .05, c = jig(mx(HULL, MC.alloy, .25 * r()), .95 + .3 * r());
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (gone(i, j)) continue; const u0 = i / nu * L, u1 = (i + 1) / nu * L, v0 = j / nv * W, v1 = (j + 1) / nv * W, uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    m.mat('metal', 'concrete_worn', jig(c, .86 + .3 * hash3(i, j, seed + 7)), { seed: seed + i * 5 + j, wear: 1, soot: .3 }); m.quad([P(i, j, th), P(i + 1, j, th), P(i + 1, j + 1, th), P(i, j + 1, th)], NN(j, 1), uv); m.mat('plain', 'rust', INNER, { seed: seed + i, wear: 1, soot: .15 }); m.quad([P(i, j, 0), P(i + 1, j, 0), P(i + 1, j + 1, 0), P(i, j + 1, 0)], NN(j, -1), uv, .85);
    for (const [di, dj, p, q, n] of [[-1, 0, [i, j], [i, j + 1], [-1, 0, 0]], [1, 0, [i + 1, j], [i + 1, j + 1], [1, 0, 0]], [0, -1, [i, j], [i + 1, j], [0, 0, -1]], [0, 1, [i, j + 1], [i + 1, j + 1], [0, 0, 1]]] as [number, number, number[], number[], number[]][]) if (gone(i + di, j + dj)) m.quad([P(p[0], p[1], 0), P(q[0], q[1], 0), P(q[0], q[1], th), P(p[0], p[1], th)], n, [[0, 0], [5, 0], [5, th], [0, th]], .8); }
  if (lod < 2) return; m.mat('metal', 'rust', RIB, { seed, wear: 1 }); for (let i = 1; i < nu; i += 2) for (let j = 0; j < nv; j++) if (!gone(i, j) && !gone(i - 1, j)) { const a = P(i, j, -1.2), b = P(i, j + 1, -1.2); m.bar(a, b, .7, 2.2); } for (let j = 2; j < nv; j += 3) for (let i = 0; i < nu; i++) if (!gone(i, j) && !gone(i, j - 1)) m.bar(P(i, j, -.9), P(i + 1, j, -.9), .6, 1.6);
}
