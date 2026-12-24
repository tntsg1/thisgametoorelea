// 端点云首页那座“用线画的理想城”的数据：城缘、道路、海岸、地标和殖民舰都取自城市自己的平面；普通楼按同一条高度算式撒点，一点一条竖线。在 Worker 里跑。
import { rng } from '../../shared/noise.ts';
import { HUB, LINES, LOT, OUT, V, cap, edge, shoreT } from '../city/sites/lixiang/plan.ts';
import { section } from '../city/sites/lixiang/shipform.ts';
import { heightAt } from '../city/sites/lixiang/towers.ts';
import { sdPoly } from '../city/poly.ts';
import { Mesh } from '../city/mesh.ts';
import { build } from '../city/mass.ts';
import { MARKS } from '../city/sites/lixiang/marks/index.ts';

export interface CityLines { /** 每栋楼四个数：x、z、高、随机数 */ t: Float32Array; /** 地面上的线段：每端 x、z、深浅 */ g: Float32Array; /** 殖民舰的线段：每端 x、y、z、沿圈的位置 */ s: Float32Array; /** 殖民舰的实心外壳：三角形 */ h: Float32Array }
export function cityLines(): CityLines {
  const r = rng(20211), T: number[] = [], G: number[] = [], S: number[] = [], H: number[] = [], STEP = 172, lots = Object.values(LOT);
  for (let X = -15500; X < 15500; X += STEP) for (let Z = -17500; Z < 15500; Z += STEP) {
    const x = X + (r() - .5) * STEP * .82, z = Z + (r() - .5) * STEP * .82, k = r(); if (edge(x, z) > -40 || sdPoly(HUB, x, z) < 60 || lots.some(q => Math.abs(x - q[0][0]) < 900 && Math.abs(z - q[0][1]) < 900 && sdPoly(q, x, z) < 25)) continue;
    T.push(x, z, Math.max(60, Math.min(heightAt(x, z, r), cap(x, z))), k);
  }
  const seg = (a: number[], b: number[], w: number, d = 260) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / d)); for (let i = 0; i < n; i++) G.push(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, w, a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n, w); };
  const poly = (p: readonly (readonly number[])[], w: number, shut = false) => { for (let i = 1; i < p.length + (shut ? 1 : 0); i++) seg(p[i - 1] as number[], p[i % p.length] as number[], w); };
  poly(OUT, 1, true); poly(HUB, 1, true); for (const l of LINES) poly(l.pts, l.id.startsWith('old') ? .45 : l.hw > 28 ? .8 : .5, !!l.closed); for (const q of lots) poly(q, 1, true);
  // 海：一排顺着岸线的平行线，越往外越疏
  for (let k = 0; k < 26; k++) { const o = .25 + k * .34 + k * k * .026; let p: number[] | undefined; for (let s = -26; s <= 30; s += .5) { const t = shoreT(s) + o + Math.sin(s * 1.3 + k) * .05, q = V(s, t); if (p && edge(q[0], q[1]) > 90) seg(p, q, .34 - k * .008, 900); p = q; } }
  // 殖民舰：每个面十几条竖线，每两百米一圈
  const at = (y: number, e: number, u: number) => { const p = section(y), a = p[e], b = p[(e + 1) % 6], c = Math.cos(.358), s = Math.sin(.358), X = a[0] + (b[0] - a[0]) * u, Z = a[1] + (b[1] - a[1]) * u; return [X * c - Z * s, y, X * s + Z * c]; };
  const Y = Array.from({ length: 41 }, (_, i) => i * 147), NV = 9; for (let e = 0; e < 6; e++) { for (let v = 0; v < NV; v++) for (let i = 1; i < Y.length; i++) if (!v || (v * 7 + i * (3 + v)) % 11 > 2) S.push(...at(Y[i - 1], e, v / NV), v ? .35 : 1, ...at(Y[i], e, v / NV), v ? .35 : 1); for (let i = 0; i < Y.length; i++) S.push(...at(Y[i], e, 0), i % 5 ? .4 : 1, ...at(Y[i], e, 1), i % 5 ? .4 : 1);
    for (let i = 1; i < Y.length; i++) { const a = at(Y[i - 1], e, 0), b = at(Y[i - 1], e, 1), c = at(Y[i], e, 0), d = at(Y[i], e, 1); H.push(...a, ...b, ...c, ...c, ...b, ...d); } }
  { const p = Array.from({ length: 6 }, (_, e) => at(Y[Y.length - 1], e, 0)); for (let i = 1; i < 5; i++) H.push(...p[0], ...p[i], ...p[i + 1]); }
  return { t: new Float32Array(T), g: new Float32Array(G), s: new Float32Array(S), h: new Float32Array(H) };
}

/** 一处地标的真实轮廓：取城里那栋楼的网格，只留转折处的边。边按长短排，最多留 cap 条 */
export function outline(id: string, limit = 9000): { l: Float32Array; h: Float32Array } | undefined {
  const p = MARKS.find(q => q.id === 'lx:' + id); if (!p) return; const x = (p.b.x0 + p.b.x1) / 2, z = (p.b.z0 + p.b.z1) / 2, e = p.era(650), m = new Mesh(x, z, 0, true); for (const b of e.blds) build(m, b, 0, 1, true); for (const it of e.items) if (it.min === 0) it.build(m, 0, 1, () => 0);
  const S = m.outline(), n = S.pos.length / 4, P = new Float32Array(n * 3), I = S.idx, H = new Float32Array(I.length * 3), N = new Float32Array(I.length); for (let i = 0; i < n; i++) { P[i * 3] = S.pos[i * 4] / 32767 * S.sx + x; P[i * 3 + 1] = S.pos[i * 4 + 1] / 32767 * S.sy; P[i * 3 + 2] = S.pos[i * 4 + 2] / 32767 * S.sx + z; }
  const E = new Map<number, number>(), out: [number, number, number][] = []; const len = (a: number, b: number) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]]; for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) H[(t + k) * 3 + j] = P[v[k] * 3 + j]; const o = t * 3, a = [H[o + 3] - H[o], H[o + 4] - H[o + 1], H[o + 5] - H[o + 2]], b = [H[o + 6] - H[o], H[o + 7] - H[o + 1], H[o + 8] - H[o + 2]], c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], L = Math.hypot(...c) || 1; N[t] = c[0] / L; N[t + 1] = c[1] / L; N[t + 2] = c[2] / L;
    for (let k = 0; k < 3; k++) { const a = Math.min(v[k], v[(k + 1) % 3]), b = Math.max(v[k], v[(k + 1) % 3]), key = a * n + b, u = E.get(key); if (u === undefined) E.set(key, t); else { E.delete(key); if (N[u] * N[t] + N[u + 1] * N[t + 1] + N[u + 2] * N[t + 2] < .8) out.push([a, b, len(a, b)]); } } }
  for (const k of E.keys()) { const b = k % n, a = (k - b) / n; out.push([a, b, len(a, b)]); }
  const Q = out.filter(q => q[2] > 5).sort((a, b) => b[2] - a[2]).slice(0, limit), l = new Float32Array(Q.length * 8); Q.forEach(([a, b, d], i) => { for (const [k, v] of [[0, a], [1, b]] as const) { l.set(P.subarray(v * 3, v * 3 + 3), i * 8 + k * 4); l[i * 8 + k * 4 + 3] = Math.min(1, d / 60); } }); return { l, h: H };
}
