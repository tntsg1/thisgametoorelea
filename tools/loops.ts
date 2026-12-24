// 理想城地标四周的环广场路：量路网，算出每处要修哪几段，打印成 marks/ring.ts 里的表。用法见 loops.mjs。
import { LOT, LOTS } from '../src/scenes/city/sites/lixiang/plan.ts';
import { OUT, RW, corners, runs, type Ring } from '../src/scenes/city/sites/lixiang/marks/ring.ts';
import type { P } from '../src/scenes/city/poly.ts';
import { town } from '../src/scenes/city/town.ts';

const T = town('lixiang').at(630), F = (v: number) => Math.round(v * 10) / 10, len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]), to = (a: P, b: P): P => { const l = len(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, go = (a: P, u: P, d: number): P => [a[0] + u[0] * d, a[1] + u[1] * d];
const dist = (p: P[], x: number, z: number) => { let d = 1e9, u: P = [1, 0]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], v = to(a, p[i]), l = len(a, p[i]), k = Math.max(0, Math.min(l, (x - a[0]) * v[0] + (z - a[1]) * v[1])), e = Math.hypot(x - a[0] - v[0] * k, z - a[1] - v[1] * k); if (e < d) { d = e; u = v; } } return { d, u }; };
/** 射线碰到线段：离起点多远 */
const hit = (o: P, u: P, a: P, b: P): number => { const ex = b[0] - a[0], ez = b[1] - a[1], q = u[0] * ez - u[1] * ex; if (Math.abs(q) < 1e-6) return 1e9; const x = a[0] - o[0], z = a[1] - o[1], t = (x * ez - z * ex) / q, k = (x * u[1] - z * u[0]) / q; return t > 0 && k >= 0 && k <= 1 ? t : 1e9; };
for (const [id, , , , a, b] of LOTS) {
  const L = LOT[id], cx = (L[0][0] + L[2][0]) / 2, cz = (L[0][1] + L[2][1]) / 2, U = to(L[0], L[1]), D = Math.hypot(a, b) + 90, bx = { x0: cx - D, z0: cz - D, x1: cx + D, z1: cz + D };
  const R = [...T.cellsIn(bx).flatMap(c => T.streets(c, bx)), ...T.mainRoads(bx)].map(r => ({ hw: r.hw, p: r.p.map(([x, z]): P => [(x - cx) * U[0] + (z - cz) * U[1], (z - cz) * U[0] - (x - cx) * U[1]]) })), C = corners(id, OUT), I = corners(id, OUT - RW), E = corners(id, 0), next = (k: number) => (k + 1) % 4;
  // 已经有街道顺着走的边不修
  const on = [0, 1, 2, 3].filter(k => { const l = len(E[k], E[next(k)]), u = to(E[k], E[next(k)]), n = Math.ceil(l / 10); let c = 0; for (let i = 0; i <= n; i++) { const q = go(E[k], u, l * i / n); if (R.some(r => { const h = dist(r.p, q[0], q[1]); return h.d < r.hw + 13 && Math.abs(h.u[0] * u[0] + h.u[1] * u[1]) > .96; })) c++; } return c < n * .6; });
  const s: number[][] = [], bad: string[] = []; for (const r of R) {
    const n = r.p.length - 1; if (len(r.p[0], r.p[n]) < 1) continue; for (const [e, f] of [[0, 1], [n, n - 1]]) {
      // 断头：离地块边不远、还没有搭上环路或别的路的端点
      const p = r.p[e], u = to(r.p[f], p), d = Math.max(Math.abs(p[0]) - a, Math.abs(p[1]) - b); if (d < OUT - RW || d > 34 || R.some(o => o !== r && dist(o.p, ...go(p, u, 2)).d < o.hw + 1.5)) continue;
      // 正对着就直着接；和环路快平行的拐过去，往前错开一点；再不行就接到前面的别的街上。接上的那一头要伸到环路里侧，斜着接的再多伸一点，免得缺一角（多出来的压在广场铺地下面）
      const meet = (o: P, v: P, k: number, t: number) => { const w = to(C[k], C[next(k)]), c = Math.abs(v[0] * w[0] + v[1] * w[1]), z = Math.sqrt(1 - c * c); return go(o, v, t + Math.min(20, r.hw * c / Math.max(.05, z))); };
      const back = go(p, u, -Math.min(8, len(p, r.p[f]) * .5)), sides = on.map(k => ({ k, t: hit(p, u, I[k], I[next(k)]) })).sort((x, y) => x.t - y.t), T2 = Math.min(...R.filter(o => o !== r).flatMap(o => o.p.slice(1).map((q, i) => hit(p, u, o.p[i], q)))), g = sides[0]; const out = (...q: P[]) => s.push([r.hw, ...[back, ...q].flat()]);
      const steep = (k: number) => { const w = to(C[k], C[next(k)]); return Math.abs(u[0] * w[0] + u[1] * w[1]) < .8; }; if (g && g.t < 45 && g.t <= T2 && steep(g.k)) out(meet(p, u, g.k, g.t)); else if (T2 < 60 && T2 < (g?.t ?? 1e9)) out(go(p, u, T2)); else {
        let best: { q: P; k: number } | undefined, bd = 45; for (const k of on) { const w = to(I[k], I[next(k)]), l = len(I[k], I[next(k)]), h = (p[0] - I[k][0]) * w[0] + (p[1] - I[k][1]) * w[1], q = go(I[k], w, Math.max(16, Math.min(l - 16, h + (u[0] * w[0] + u[1] * w[1]) * Math.max(8, Math.abs((p[0] - I[k][0]) * w[1] - (p[1] - I[k][1]) * w[0]) * .8)))), m = len(p, q); if (m < bd) { bd = m; best = { q, k }; } }
        const edge = best ? undefined : [0, 1, 2, 3].filter(k => !on.includes(k)).map(k => ({ k, t: hit(p, u, E[k], E[next(k)]) })).sort((x, y) => x.t - y.t)[0];
        if (best) out(p, meet(p, to(p, best.q), best.k, bd)); else if (edge && edge.t < 45) out(meet(p, u, edge.k, edge.t)); /* 这一边没有环路：伸到广场边上为止 */ else bad.push(p.map(F).join(',')); } } }
  if (!s.length) { console.log(`  // ${id}：没有断头路${bad.length ? `，接不上：${bad.join('  ')}` : ''}`); continue; }
  const reach = (o: P, q: P): P => { const u = to(q, o), t = Math.min(...R.flatMap(r => r.p.slice(1).map((v, i) => hit(o, u, r.p[i], v)))); return t < 55 ? go(o, u, t) : o; }, g: Ring = { on, e: runs(on).map(k => { const x = k[0], y = next(k[k.length - 1]); return [...reach(C[x], C[next(x)]), ...reach(C[y], C[(y + 3) % 4])]; }), s }, tab = (q: number[][]) => `[${q.map(r => `[${r.map(F).join(', ')}]`).join(', ')}]`;
  console.log(`  ${id}: { on: [${on.join(', ')}], e: ${tab(g.e)}, s: ${tab(s)} },${bad.length ? ` // 接不上：${bad.join('  ')}` : ''}`);
}
