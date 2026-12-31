// 清泉市新城街区里的公园步道。地面贴图（overlay.ts）和步道边的灯、长椅、行人（sites/qingquan/new/fit.ts）用同一份，位置才对得上。
import { mix, rng } from '../../shared/noise.ts';
import { bbox, inside, type P } from './poly.ts';

/** 六条弯弯的步道，每条十七个点。seed 是街区号 */
export function walks(p: P[], c: P, seed: number): P[][] {
  const r = rng(seed * 91 + 7), b = bbox(p), at = (): P => { for (let i = 0; i < 12; i++) { const q: P = [mix(b.x0, b.x1, r()), mix(b.z0, b.z1, r())]; if (inside(p, q[0], q[1])) return q; } return c; };
  return Array.from({ length: 6 }, () => { const u = at(), v = at(), k = (r() - .5) * 260, L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, n = [-(v[1] - u[1]) / L, (v[0] - u[0]) / L]; return Array.from({ length: 17 }, (_, j) => { const t = j / 16, e = Math.sin(t * Math.PI) * k + 24 * Math.sin(t * 9); return [mix(u[0], v[0], t) + n[0] * e, mix(u[1], v[1], t) + n[1] * e] as P; }); });
}
