// 踩出来的空地：边缘随人和车的走动进进出出，往外渐渐淡掉，不是整齐的方块。
import { noise2 } from '../../../shared/noise.ts';
import type { Site } from '../north/kit.ts';
import type { P } from '../poly.ts';
import type { RGB } from '../city.ts';

/** p 是大致范围；amp 是边缘进出的幅度（米） */
export function yard(S: Site, p: P[], c: RGB | number[], a: number, amp = 6, seed = 1) {
  let A = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; A += u[0] * v[1] - v[0] * u[1]; } const w = Math.sign(A) || 1;
  // 先把尖角切圆，再按两种尺度的噪声挪边
  let q = p; for (let k = 0; k < 3; k++) q = q.flatMap((u, i) => { const v = q[(i + 1) % q.length], L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, g = Math.min(.25, 16 / L); return [[u[0] + (v[0] - u[0]) * g, u[1] + (v[1] - u[1]) * g], [v[0] - (v[0] - u[0]) * g, v[1] - (v[1] - u[1]) * g]] as P[]; });
  const out = (d: number, k: number): P[] => q.flatMap((u, i) => { const v = q[(i + 1) % q.length], L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, n = Math.max(1, Math.round(L / 7)), nx = (v[1] - u[1]) / L * w, nz = -(v[0] - u[0]) / L * w; return Array.from({ length: n }, (_, j) => { const s = u[0] + (v[0] - u[0]) * j / n, t = u[1] + (v[1] - u[1]) * j / n, e = d + amp * (noise2(s / 31 + seed * 5, t / 31, 41 + k) + .5 * noise2(s / 11, t / 11 + seed, 47 + k)); return [s + nx * e, t + nz * e] as P; }); });
  S.area(out(amp * .9, 0), c as RGB, a * .3); S.area(out(amp * .15, 1), c as RGB, a * .5); S.area(out(-amp * .7, 2), c as RGB, a * .72);
}
