// 往地面贴图上画的东西：坝后露出来的黑土地（618）。引擎的淤泥材质偏黄，这里按原来的淹没线染成深色湿土，边缘一层比一层淡，像水退下去留下的印子。
import type { Pic, View } from '../../paper.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { noise2 } from '../../../../shared/noise.ts';
import { LV, T } from './plan.ts';
import { base, drained } from './terrain.ts';

/** 等高线：把低于 lv 的格子描成闭合折线（行进方格） */
function contour(x0: number, z0: number, x1: number, z1: number, s: number, f: (x: number, z: number) => number): P[][] {
  const nx = Math.round((x1 - x0) / s), nz = Math.round((z1 - z0) / s), V = new Float32Array((nx + 1) * (nz + 1)); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) V[j * (nx + 1) + i] = i && j && i < nx && j < nz ? f(x0 + i * s, z0 + j * s) : 1;
  const next = new Map<string, [string, P]>(), at = (i: number, j: number) => V[j * (nx + 1) + i], H = (i: number, j: number): [string, P] => { const a = at(i, j), b = at(i + 1, j); return [`h${i},${j}`, [x0 + (i + a / (a - b)) * s, z0 + j * s]]; }, W = (i: number, j: number): [string, P] => { const a = at(i, j), b = at(i, j + 1); return [`v${i},${j}`, [x0 + i * s, z0 + (j + a / (a - b)) * s]]; };
  const pt = new Map<string, P>(), link = (a: [string, P], b: [string, P]) => { pt.set(a[0], a[1]); next.set(a[0], b); pt.set(b[0], b[1]); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = (at(i, j) < 0 ? 1 : 0) | (at(i + 1, j) < 0 ? 2 : 0) | (at(i + 1, j + 1) < 0 ? 4 : 0) | (at(i, j + 1) < 0 ? 8 : 0); if (!k || k === 15) continue; const n = () => H(i, j), q = () => H(i, j + 1), w = () => W(i, j), e = () => W(i + 1, j);
    switch (k) { case 1: link(n(), w()); break; case 2: link(e(), n()); break; case 3: link(e(), w()); break; case 4: link(q(), e()); break; case 5: link(n(), w()); link(q(), e()); break; case 6: link(q(), n()); break; case 7: link(q(), w()); break; case 8: link(w(), q()); break; case 9: link(n(), q()); break; case 10: link(e(), n()); link(w(), q()); break; case 11: link(e(), q()); break; case 12: link(w(), e()); break; case 13: link(n(), e()); break; case 14: link(w(), n()); break; } }
  const out: P[][] = []; while (next.size) { const [k0] = next.keys(); let k = k0; const p: P[] = []; for (let n = 0; n < 2e4; n++) { const e = next.get(k); if (!e) break; next.delete(k); p.push(pt.get(k)!); k = e[0]; if (k === k0) break; } if (p.length > 4) out.push(p); } return out;
}
let rings: Path2D[] | undefined;
const css = (c: readonly number[], a: number) => `rgba(${c.map(v => Math.round(v * 255)).join()},${a})`;
export function blackLand(g: Pic, v: View) {
  if (v.chapter < T.dam1 || v.maxX < -9700 || v.minX > -1500 || v.maxZ < -9200 || v.minZ > 3400) return;
  rings ??= [.9, .1, -1, -3].map(d => { const path = new Path2D(); for (const p of contour(-9800, -9400, -1400, 3600, 60, (x, z) => (drained(x, z) ? base(x, z) - LV.flood - d + 1.3 * noise2(x / 260, z / 260, 301) + .7 * noise2(x / 95, z / 95, 302) : 5))) { p.forEach((q, i) => i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1])); path.closePath(); } return path; });
  const old = v.chapter >= 900, c = [mx(MC.soil, MC.graphite, .35, .74), mx(MC.soil, MC.graphite, .4, .66), mx(MC.soil, MC.graphite, .5, .6), mx(MC.soil, MC.graphite, .55, .56)]; rings.forEach((p, i) => { g.fillStyle = css(old ? mx(c[i], MC.olive, .3) : c[i], [.4, .5, .5, .45][i]); g.fill(p, 'evenodd'); });
}
