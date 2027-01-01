// 把一件模型的各材质并成少数几次绘制（纯计算，在 Worker 里跑）。每个顶点带材质编号，材质参数由 skin.ts 放进一张小表里查。
// 只有必须分开画的才分开：可动部件、透明件、只在剖开时画的内部构造。
import type { Finish } from '../types.ts';
import type { Built, Chunk, V3 } from './geo.ts';
import type { Model, Skin } from './skin.ts';

/** 一件模型最多这么多三角形和绘制调用，见 docs/cloud/图鉴.md */
export const LIMIT = { tris: 250000, calls: 12 };
/** 材质的绘制类别：s 不透明，g 透明。剖开时要不要切写在材质参数表里，由着色器判断 */
export const kind = ([f, o]: readonly [Finish, Skin?]) => f === 'glass' || o?.opacity !== undefined ? 'g' : 's';
export const pack = (m: Pick<Model, 'mats'>, r: Built): Built => {
  const id = new Map(Object.keys(m.mats).map((k, i) => [k, i])), G = new Map<string, Chunk[]>();
  for (const c of r.chunks) { const s = m.mats[c.mat]; if (!s) throw new Error('模型没有定义材质 ' + c.mat); const k = c.node + '|' + kind(s) + (c.inner && kind(s) === 's' ? '|i' : ''), g = G.get(k); if (g) g.push(c); else G.set(k, [c]); }
  const chunks = [...G].sort((a, b) => a[0].split('|')[1] < b[0].split('|')[1] ? -1 : 1).map(([k, L]): Chunk => {
    const [node, mat, inner] = k.split('|'), n = L.reduce((s, c) => s + c.pos.length / 3, 0), q = L.reduce((s, c) => s + c.idx.length, 0), o: Chunk = { node, mat, ...inner ? { inner: true } : {}, pos: new Float32Array(n * 3), nor: new Int16Array(n * 4), col: new Uint16Array(n * 4), aux: new Uint8Array(n * 4), idx: new Uint32Array(q) }; let v = 0, w = 0;
    /* 可动部件按材质表排好，同样的部件才认得出是同样的 */ if (node && mat === 's') L.sort((a, b) => id.get(a.mat)! - id.get(b.mat)!);
    for (const c of L) { const e = id.get(c.mat)!; o.pos.set(c.pos, v * 3); o.nor.set(c.nor, v * 4); o.col.set(c.col, v * 4); o.aux.set(c.aux, v * 4); for (let i = v, z = v + c.pos.length / 3; i < z; i++) o.aux[i * 4 + 2] = e; for (let i = 0; i < c.idx.length; i++) o.idx[w + i] = c.idx[i] + v; v += c.pos.length / 3; w += c.idx.length; } return o;
  });
  // 完全相同的可动部件（成排的螺旋桨、轮子）只留一份，用实例一次画完
  const same = (a: Chunk, c: Chunk) => a.node && c.node && !a.inner === !c.inner && a.mat === c.mat && a.pos.length === c.pos.length && a.idx.length === c.idx.length && a.pos.every((v, i) => Math.abs(v - c.pos[i]) < 1e-5) && a.aux.every((v, i) => v === c.aux[i]) && a.col.every((v, i) => v === c.col[i]), one: Chunk[] = []; for (const c of chunks) { const a = one.find(q => same(q, c)); if (a) (a.also ??= []).push(c.node); else one.push(c); }
  return { ...r, chunks: one };
};
/** 把不动的网格沿剖面的长轴排成一段一段，会被切掉的一侧排在最后：剖开后只画留下的一侧，走近后只画镜头附近几段。太长的三角在经过的每一段都记一次 */
export const bins = (m: Pick<Model, 'mats' | 'slide'>, r: Built, cut: readonly number[], n = 28) => {
  const at0 = (c: Chunk): readonly number[] | undefined => c.node ? m.slide?.to[c.node] : [0, 0, 0];
  const keep = Object.values(m.mats).map(q => !!q[1]?.whole);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of r.chunks) { const o = at0(c); if (o) for (let i = 0; i < c.pos.length; i++) { const j = i % 3, v = c.pos[i] + o[j]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; } } let ax = 0; { let m = -1; for (let j = 0; j < 3; j++) { const s = (hi[j] - lo[j]) * (1 - Math.abs(cut[j])); if (s > m) { m = s; ax = j; } } } const h = (hi[ax] - lo[ax]) / n;
  for (const c of r.chunks) {
    const o = at0(c); if (!o || c.also || c.mat === 'g') continue; const L: number[][] = Array.from({ length: n + 1 }, () => []), P = c.pos, I = c.idx, d0 = cut[0] * o[0] + cut[1] * o[1] + cut[2] * o[2] + cut[3], side = (v: number) => cut[0] * P[v * 3] + cut[1] * P[v * 3 + 1] + cut[2] * P[v * 3 + 2] + d0;
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], d = I[t + 2]; if (!keep[c.aux[a * 4 + 2]] && side(a) < 0 && side(b) < 0 && side(d) < 0) { L[n].push(a, b, d); continue; } const x = P[a * 3 + ax] + o[ax], y = P[b * 3 + ax] + o[ax], z = P[d * 3 + ax] + o[ax], q0 = Math.min(x, y, z), q1 = Math.max(x, y, z), k = (v: number) => Math.min(n - 1, Math.max(0, Math.floor((v - lo[ax]) / h))); if (q1 - q0 > h * 2) for (let i = k(q0), e = k(q1); i <= e; i++) L[i].push(a, b, d); else L[k((q0 + q1) / 2)].push(a, b, d); }
    const at = new Uint32Array(n + 1); let q = 0; for (let i = 0; i <= n; i++) { at[i] = q; q += L[i].length; } const idx = new Uint32Array(q); q = 0; for (const l of L) { idx.set(l, q); q += l.length; } c.idx = idx; c.bins = { ax: ax as 0 | 1 | 2, lo: lo[ax], h, at };
  } return r;
};
/** 走近时最多同时载入几块细节、几个三角。远看那一档不太满的模型可以在 inner.fine.near 里放宽 */
export const NEAR = { tiles: 4, tris: 105000 };
/** 三个状态各画多少三角：合上、剖开、走近每一块舱室（连同旁边的几块，不超过 NEAR） */
export const load = (r: Built, fine: number[] = [], tiles: { lo: V3; hi: V3 }[] = [], lim = NEAR, gone: readonly string[] = []) => {
  const T = (c: Chunk) => c.idx.length / 3, many = (c: Chunk) => 1 + (c.also?.length ?? 0), sum = (f: (c: Chunk) => number) => r.chunks.reduce((s, c) => s + f(c), 0), kept = (c: Chunk) => c.bins ? c.bins.at[c.bins.at.length - 1] / 3 : T(c) * many(c);
  return { shut: sum(c => c.inner ? 0 : T(c) * many(c)), open: sum(c => gone.includes(c.node) ? 0 : kept(c)), near: tiles.map((t, i) => { const mid = t.lo.map((v, j) => (v + t.hi[j]) / 2), L = tiles.map((q, k) => ({ k, d: Math.hypot(...q.lo.map((v, j) => Math.max(0, v - mid[j], mid[j] - q.hi[j]))) })).sort((a, b) => a.d - b.d); let n = 0, m = 0; for (const { k } of L) { if (n >= lim.tiles || k !== i && m + fine[k] > lim.tris) break; m += fine[k]; n++; }
    return m + sum(c => { if (gone.includes(c.node)) return 0; if (!c.bins) return T(c) * many(c); const b = c.bins, e = b.at.length - 1, w = Math.max(12, t.hi[b.ax] - t.lo[b.ax]), k = (v: number) => Math.min(e, Math.max(0, v)); return (b.at[k(Math.floor((mid[b.ax] + w - b.lo) / b.h) + 2)] - b.at[k(Math.floor((mid[b.ax] - w - b.lo) / b.h) - 1)]) / 3; }); }) };
};
/** 绘制调用数：网格块数，喷字合成一张贴图算一次 */
export const calls = (m: Pick<Model, 'marks'>, r: Built) => r.chunks.length + (m.marks?.length ? 1 : 0);
/** 剖开时的绘制调用数：整组都在切掉那一侧的重复部件（比如一侧的螺旋桨）不画 */
export const callsOpen = (m: Pick<Model, 'marks' | 'cut' | 'slide'>, r: Built) => { const c = m.cut; if (!c) return calls(m, r); const off = (q: Chunk) => { let R = 0; for (let i = 0; i < q.pos.length; i += 3) R = Math.max(R, Math.hypot(q.pos[i], q.pos[i + 1], q.pos[i + 2])); return [q.node, ...q.also!].every(n => { const p = r.pivots[n] ?? [0, 0, 0]; return c[0] * p[0] + c[1] * p[1] + c[2] * p[2] + c[3] < -R; }); }; return calls(m, r) - r.chunks.filter(q => q.also ? off(q) : m.slide?.gone?.includes(q.node)).length; };
