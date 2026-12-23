// 垃圾山的开挖面：一层层压实的垃圾、灰渣、锈铁和覆土（94、333），层序在整座矿里是连着的，中间露出车壳、钢梁、管子。
// 地形在坑壁后面让开（mound.ts 的 FACE、LIP），这里补上坑壁、坡脚的碎料和台阶边。
import { mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import type { RGB } from '../../city.ts';
import type { Item } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import { T, jig } from '../../north/kit.ts';
import { C as MC, mx } from '../../pal.ts';
import type { Layer } from '../../styles.ts';
import { FACE, LIP, floorR, hill, stepR, trackAt, world, type Look, type Mine, type Pit } from './mound.ts';
import { pickKind, piece } from './scrap.ts';
import { base } from './terrain.ts';

const { alloy, asphalt, canvas, ceramic, concrete, graphite, olive, rust, sand, soil, straw, vaultBlue } = MC;
/** 一层：贴图、颜色、往外凸多少 */ type Bed = [Layer, RGB, number];
const cover: Bed = ['dirt', mx(soil, sand, .4, .92), -.25], cover2: Bed = ['mud', mx(soil, asphalt, .3, .85), -.35], ash: Bed = ['gravel', mx(graphite, concrete, .28), -.5], iron: Bed = ['rust', mx(rust, graphite, .15, 1.05), .35], iron2: Bed = ['corrugated', mx(rust, sand, .2, .95), .3], pack: Bed = ['rubble', mx(mx(concrete, rust, .3), soil, .3, .95), .1], plast: Bed = ['litter', mx(ceramic, canvas, .35, .92), .15], plast2: Bed = ['litter', mx(mx(vaultBlue, ceramic, .5), concrete, .45, .88), .1], slag: Bed = ['rubble', mx(graphite, asphalt, .4, .85), .25];
const BEDS: Record<Look, Bed[]> = {
  black: [slag, ash, iron, cover2, slag, pack, ash, plast, iron2, cover, slag, ash, pack, iron],
  pale: [plast, ['gravel', mx(concrete, ceramic, .35), -.4], cover, pack, plast2, iron, ['gravel', mx(concrete, sand, .35, 1.05), -.45], plast, iron2, cover, pack, ash],
  copper: [pack, ['rust', mx(mx(olive, vaultBlue, .45), ceramic, .28, .95), .2], cover, iron, ['rubble', mx(mx(olive, vaultBlue, .35), concrete, .5), 0], ash, plast, cover2, iron2, pack],
  rust: [iron, cover, pack, iron2, plast, cover2, iron, ash, pack, plast2, cover],
  old: [cover, pack, cover2, ['rust', mx(rust, soil, .55), .05], cover, ['litter', mx(canvas, soil, .5), 0], pack, cover, ash],
};
const bedAt = (m: Mine, y: number, x: number, z: number): { b: Bed; i: number } => { const v = (y + 1.9 * noise2(x / 95, z / 95, 73) + .5 * noise2(x / 21, z / 21, 74)) / 1.55, i = Math.floor(v), B = BEDS[m.look], h = Math.sin(i * 12.9898 + m.seed * 78.2) * 43758.5; return { b: B[Math.floor((h - Math.floor(h)) * B.length)], i }; };
/** 一段坑壁，角度从 w0 到 w1 */
function strip(g: Mesh, lod: number, m: Mine, p: Pit, k: number, w0: number, w1: number, gy: (x: number, z: number) => number, seed: number) {
  const R0 = stepR(p, (w0 + w1) / 2, k), arc = R0 * (w1 - w0), step = lod > 2 ? 1.25 : lod > 1 ? 3.1 : lod ? 7 : 14, n = Math.max(1, Math.round(arc / step)), rows = lod > 2 ? 9 : lod > 1 ? 5 : lod ? 3 : 2, old = m.look === 'old', r = rng(seed);
  interface Col { w: number; ok: boolean; bx: number[]; tx: number[]; n: [number, number]; y0: number; y1: number; lip: [number, number, number]; foot: [number, number, number]; u: number }
  const cols: Col[] = []; for (let i = 0; i <= n; i++) {
    const w = mix(w0, w1, i / n), c = Math.cos(w), q = Math.sin(w), R = stepR(p, w, k), at = (d: number) => [p.s + c * (R + d), p.t + q * (R + d)], b = at(0), t = at(FACE), l = at(LIP + .4), f = at(-1.5 - 1.6 * Math.abs(noise2(w * R0 / 7, k * 3.1, 75))), tr = trackAt(m, ...at(1.5) as [number, number]), B = world(m, b[0], b[1]), TT = world(m, t[0], t[1]), LL = world(m, l[0], l[1]), F = world(m, f[0], f[1]), D = [TT[0] - B[0], TT[1] - B[1]], dl = Math.hypot(D[0], D[1]);
    const lv = p.y + p.hb * k, full = Math.min(lv + p.hb, hill(m, t[0], t[1])), up = tr ? mix(lv + .72, full, smooth(tr.hw + 1.6, tr.hw + 9, tr.d)) : full; cols.push({ w, ok: up - lv > .7 && !(tr && tr.d < tr.hw + 1.6), bx: B, tx: TT, n: [-D[0] / dl, -D[1] / dl], y0: base(B[0], B[1]) + lv, y1: base(TT[0], TT[1]) + up, lip: [LL[0], gy(LL[0], LL[1]) + .03, LL[1]], foot: [F[0], gy(F[0], F[1]) - .12, F[1]], u: w * R0 });
  }
  g.frame(0, 0, 0); g.aoLo = .8;
  // 网格点：横向是列，竖向是层；凸出去的多少由层的软硬和噪声决定
  const pt = (c: Col, j: number): number[] => { const f = j / rows, x = mix(c.bx[0], c.tx[0], f), z = mix(c.bx[1], c.tx[1], f), H = c.y1 - c.y0, y = c.y0 - .5 + (H + .5) * f + (j && j < rows ? (.5 * noise2(c.u / 8, j * 1.7 + k * 5, 76) + .34 * noise2(c.u / 1.7, j * 3.1 + k, 80)) * Math.min(1, H / 4) : 0), e = j === rows ? .1 + .5 * noise2(c.u / 2.3, k * 7, 77) : 1.05 * noise2(c.u / 4.2, y / 2.4 + k * 7, 77) + .62 * noise2(c.u / 1.5, y / .9, 78) - .5 * Math.max(0, noise2(c.u / 6.5, k * 3, 81)) * f + bedAt(m, y, x, z).b[2]; return [x + c.n[0] * e, y, z + c.n[1] * e]; };
  const nrm = (a: number[], b: number[], c: number[], d: number[]) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(q[0], q[1], q[2]) || 1; return [q[0] / l, q[1] / l, q[2] / l]; };
  const band = (P: number[][], Q: number[][], on: boolean[], a0: number, a1: number, ref: (i: number) => number[], uv: (i: number, y: number) => [number, number], i0 = 0, i1 = n) => { const N = P.map((_, i) => { if (i < i0 || i > i1) return P[0]; const a = Math.max(0, i - 1), b = Math.min(n, i + 1), q = nrm(P[a], P[b], P[i], Q[i]), f = ref(i); return q[0] * f[0] + q[1] * f[1] + q[2] * f[2] < 0 ? q.map(v => -v) : q; }), A: number[] = [], C: number[] = []; for (let i = 0; i <= n; i++) { if (i < i0 || i > i1) { A.push(0); C.push(0); continue; } const e = N[i]; A.push(g.v(P[i][0], P[i][1], P[i][2], e[0], e[1], e[2], ...uv(i, P[i][1]), a0)); C.push(g.v(Q[i][0], Q[i][1], Q[i][2], e[0], e[1], e[2], ...uv(i, Q[i][1]), a1)); }
    for (let i = i0; i < i1; i++) { if (!on[i]) continue; const f = nrm(P[i], P[i + 1], P[i], Q[i]), e = ref(i); if (f[0] * e[0] + f[1] * e[1] + f[2] * e[2] > 0) { g.tri(A[i], A[i + 1], C[i + 1]); g.tri(A[i], C[i + 1], C[i]); } else { g.tri(A[i], C[i + 1], A[i + 1]); g.tri(A[i], C[i], C[i + 1]); } } };
  const ok = cols.map((c, i) => c.ok && !!cols[i + 1]?.ok); if (!ok.some(Boolean)) return; const grid = Array.from({ length: rows + 1 }, (_, j) => cols.map(c => pt(c, j))), side = (i: number) => [cols[i].n[0], .3, cols[i].n[1]], gr = old ? .4 : .04;
  // 同一层隔几米就断开、错位、换一种料：垃圾是一车一车倒的，不会是整条
  for (let j = 0; j < rows; j++) for (let i0 = 0, q = 0; i0 < n; q++) { const i1 = lod < 1 ? n : Math.min(n, i0 + Math.max(2, Math.round((3.5 + 9 * r() ** 1.6) / step))), c = grid[j][i0 + i1 >> 1], e = grid[j + 1][i0 + i1 >> 1], { b, i } = bedAt(m, (c[1] + e[1]) / 2 + (r() - .5) * (r() < .3 ? 3.4 : .9), c[0], c[2]); g.mat('plain', b[0], jig(mx(b[1], soil, r() * .3), .74 + .46 * r()), { seed: i * 13 + q * 5 + 7, wear: .95, soot: j ? .1 : .24, green: gr }); band(grid[j], grid[j + 1], ok, j ? .8 : .5, 1, side, (c2, y) => [cols[c2].u, y], i0, i1); i0 = i1; }
  // 台阶边：高高低低、宽宽窄窄，一截碎料一截压实的土，往里渐渐埋进台阶面
  const upv = () => [0, 1, 0], wob = cols.map(c => [noise2(c.u / 5.5, k * 11 + 3, 88), noise2(c.u / 1.9, k * 13 + 5, 89)]), lipM = cols.map((c, i) => { const f = .34 + .24 * wob[i][0]; return [mix(c.tx[0], c.lip[0], f), Math.max(mix(c.y1, c.lip[1], f) + .1 + .34 * wob[i][0] + .26 * wob[i][1], c.lip[1] - .1), mix(c.tx[1], c.lip[2], f)]; }), lipE = cols.map((c, i) => { const f = .84 + .2 * wob[i][0] + .14 * wob[i][1], x = mix(c.tx[0], c.lip[0], f), z = mix(c.tx[1], c.lip[2], f); return [x, gy(x, z) - .1, z]; });
  for (let i0 = 0, q = 0; i0 < n; q++) { const i1 = lod < 1 ? n : Math.min(n, i0 + Math.max(1, Math.round((3 + 8 * r()) / step))), v = r(), [L, C]: [Layer, RGB] = v < .4 ? ['rubble', mx(BEDS[m.look][q % BEDS[m.look].length][1], soil, .5)] : v < .7 ? ['gravel', mx(soil, m.look === 'pale' ? concrete : graphite, .35)] : ['dirt', mx(sand, soil, .55)]; g.mat('plain', L, jig(C, .72 + .3 * r()), { seed: q * 7 + 3, wear: .9, green: gr * .6 }); band(grid[rows], lipM, ok, .9, 1, upv, (c, _y) => [cols[c].u, 0], i0, i1); band(lipM, lipE, ok, 1, .9, upv, c => [cols[c].u, 3], i0, i1); i0 = i1; }
  if (lod) { const H = cols.map(c => { const e = .55 + 1.15 * Math.abs(noise2(c.u / 6, k * 9, 79)); return [mix(c.bx[0], c.tx[0], .1) + c.n[0] * .35, c.y0 + e, mix(c.bx[1], c.tx[1], .1) + c.n[1] * .35]; }); g.mat('plain', 'rubble', jig(BEDS[m.look][0][1], .95), { seed: 9, wear: 1, soot: .15, green: gr }); band(cols.map(c => c.foot), H, ok, 1, .8, i => [cols[i].n[0], 1, cols[i].n[1]], (c, y) => [cols[c].u, y]); }
  // 塌下来的碎料坡：从台阶边斜着盖到下一级
  if (lod) for (let q = 0; q < 2; q++) { const i = Math.floor(r() * (n + 1)), c = cols[i], sd = r() * 50, H = c.y1 - c.y0, tp = H * (.22 + .5 * r() ** 1.5), hw = tp * (1.1 + r() * 1.1) + 1.5, run = 1 + tp * 1.35; if (!ok[i] && !ok[i - 1] || r() < .25) continue; const M = lod > 2 ? 11 : lod > 1 ? 7 : 5, K = lod > 2 ? 6 : 3, tan = [-c.n[1], c.n[0]], P = Array.from({ length: K + 1 }, (_, a) => Array.from({ length: M + 1 }, (_, b) => { const f = a / K, v = b / M * 2 - 1, wd = hw * mix(.72, 1.12, f) * (1 + .25 * noise2(sd, f * 3 + v, 83)), o = mix(-1.8, run * (1 - .45 * v * v + .3 * noise2(v * 2 + sd, 5, 84)), f), x = c.bx[0] + c.n[0] * o + tan[0] * wd * v, z = c.bx[1] + c.n[1] * o + tan[1] * wd * v, gr2 = gy(x, z), e = tp * (1 - f) ** 1.1 * (1 - Math.abs(v) ** 2.4) * (1 + .3 * noise2(v * 2.2 + sd, 9, 85)) + (.45 * noise2(v * 4 + sd, f * 4, 82) + .16) * (1 - f) - .12; return [x, a === K || b === 0 || b === M ? gr2 - .15 : Math.max(gr2 - .1, c.y0 + e), z]; }));
    g.mat('plain', r() < .6 ? 'rubble' : 'gravel', jig(mx(BEDS[m.look][Math.floor(r() * BEDS[m.look].length)][1], soil, .4), .8 + r() * .25), { seed: q * 7 + 1, wear: 1, soot: .12, green: gr }); for (let a = 0; a < K; a++) for (let b = 0; b < M; b++) { const e = [P[a][b], P[a][b + 1], P[a + 1][b + 1], P[a + 1][b]], u = [e[1][0] - e[0][0], e[1][1] - e[0][1], e[1][2] - e[0][2]], v = [e[3][0] - e[0][0], e[3][1] - e[0][1], e[3][2] - e[0][2]], N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(N[0], N[1], N[2]) * (N[1] < 0 ? -1 : 1) || 1; g.quad(e, N.map(t => t / l), [[b, a], [b + 1, a], [b + 1, a + 1], [b, a + 1]], [.85, .85, 1, 1]); }
    if (lod > 1) for (let a = 0; a < (lod > 2 ? 16 : 6); a++) { const f = P[1 + Math.floor(r() * K)][1 + Math.floor(r() * (M - 1))]; piece(g, lod, pickKind(r()), [f[0], f[1] + .1, f[2]], { yaw: r() * 6.283, pitch: (r() - .5) * .9, roll: (r() - .5) * .9 }, seed + a * 3, .7 + r() * .4); } }
  if (lod < 2) return; const N = Math.round(arc / (lod > 2 ? .8 : 3)); for (let i = 0; i < N; i++) {
    const v = (i + r()) / N * n, a = Math.min(n - 1, Math.floor(v)); if (!ok[a]) { r(); r(); continue; } const c = cols[a], f = r() < .35 ? 0 : .08 + r() * .84, kd = pickKind(r()), out = Math.atan2(c.n[1], c.n[0]), big = kd === 'car' || kd === 'cabinet' || kd === 'frame';
    if (!f) { const e = r() ** 1.6 * 5.4 - .4, x = mix(c.bx[0], c.foot[0], e), z = mix(c.bx[1], c.foot[2], e); piece(g, lod, kd, [x, gy(x, z) + (e < 1 ? .5 * (1 - e) : 0) - .06, z], { yaw: r() * 6.283, pitch: (r() - .5) * .5, roll: (r() - .5) * .6 }, seed + i, .8 + r() * .4); }
    else { const x = mix(c.bx[0], c.tx[0], f) + c.n[0] * (big ? .25 : .1), z = mix(c.bx[1], c.tx[1], f) + c.n[1] * (big ? .25 : .1), y = mix(c.y0, c.y1, f); piece(g, lod, kd, [x, y, z], { yaw: out + (r() - .5) * (kd === 'pipe' || kd === 'beam' ? 1.3 : 6.2), pitch: (r() - .6) * .8, roll: (r() - .5) * 1.3 }, seed + i, .85 + r() * .35); }
  } void alloy; void straw;
}
/** 一座矿全部的坑壁，每段四十来米 */
export function walls(m: Mine): Item[] {
  const o: Item[] = []; for (const p of m.pits) for (let k = 0; k < p.n; k++) { const n = Math.max(6, Math.round(6.283 * stepR(p, 0, k) / 42)); for (let i = 0; i < n; i++) {
    const w0 = i / n * 6.28318, w1 = (i + 1) / n * 6.28318, w = (w0 + w1) / 2, R = stepR(p, w, k), s = p.s + Math.cos(w) * R, t = p.t + Math.sin(w) * R; let any = false; for (const u of [0, .25, .5, .75, 1]) { const a = mix(w0, w1, u), q = stepR(p, a, k) + FACE; if (hill(m, p.s + Math.cos(a) * q, p.t + Math.sin(a) * q) - p.y - p.hb * k > .7) any = true; } if (!any) continue;
    const [x, z] = world(m, s, t), seed = m.seed * 1000 + p.seed * 100 + k * 40 + i; o.push({ x, z, r: 26, min: 0, small: true, build: (g, _y, lod, gy) => strip(g, lod, m, p, k, w0, w1, gy, seed) });
  } } return o;
}
void floorR; void T;
