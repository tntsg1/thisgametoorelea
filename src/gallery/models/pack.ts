// 把一件模型的各材质并成少数几次绘制（纯计算，在 Worker 里跑）。每个顶点带材质编号，材质参数由 skin.ts 放进一张小表里查。
// 只有必须分开画的才分开：可动部件、透明件、剖开时不切的整件设备。
import type { Finish } from '../types.ts';
import type { Built, Chunk } from './geo.ts';
import type { Model, Skin } from './skin.ts';

/** 一件模型最多这么多三角形和绘制调用，见 docs/cloud/图鉴.md */
export const LIMIT = { tris: 250000, calls: 12 };
/** 材质的绘制类别：s 不透明，w 不透明且剖开时保持完整，g 透明，v 透明且保持完整 */
export const kind = ([f, o]: readonly [Finish, Skin?]) => { const glass = f === 'glass' || o?.opacity !== undefined; return glass ? o?.whole ? 'v' : 'g' : o?.whole ? 'w' : 's'; };
export const pack = (m: Pick<Model, 'mats'>, r: Built): Built => {
  const id = new Map(Object.keys(m.mats).map((k, i) => [k, i])), G = new Map<string, Chunk[]>();
  for (const c of r.chunks) { const s = m.mats[c.mat]; if (!s) throw new Error('模型没有定义材质 ' + c.mat); const k = c.node + '|' + kind(s), g = G.get(k); if (g) g.push(c); else G.set(k, [c]); }
  const chunks = [...G].sort((a, b) => a[0].split('|')[1] < b[0].split('|')[1] ? -1 : 1).map(([k, L]): Chunk => {
    const [node, mat] = k.split('|'), n = L.reduce((s, c) => s + c.pos.length / 3, 0), q = L.reduce((s, c) => s + c.idx.length, 0), o: Chunk = { node, mat, pos: new Float32Array(n * 3), nor: new Int16Array(n * 4), col: new Uint16Array(n * 4), aux: new Uint8Array(n * 4), idx: new Uint32Array(q) }; let v = 0, w = 0;
    for (const c of L) { const e = id.get(c.mat)!; o.pos.set(c.pos, v * 3); o.nor.set(c.nor, v * 4); o.col.set(c.col, v * 4); o.aux.set(c.aux, v * 4); for (let i = v, z = v + c.pos.length / 3; i < z; i++) o.aux[i * 4 + 2] = e; for (let i = 0; i < c.idx.length; i++) o.idx[w + i] = c.idx[i] + v; v += c.pos.length / 3; w += c.idx.length; } return o;
  });
  // 完全相同的可动部件（成排的螺旋桨、轮子）只留一份，用实例一次画完
  const same = (a: Chunk, c: Chunk) => a.node && c.node && a.mat === c.mat && a.pos.length === c.pos.length && a.idx.length === c.idx.length && a.pos.every((v, i) => Math.abs(v - c.pos[i]) < 1e-5) && a.aux.every((v, i) => v === c.aux[i]) && a.col.every((v, i) => v === c.col[i]), one: Chunk[] = []; for (const c of chunks) { const a = one.find(q => same(q, c)); if (a) (a.also ??= []).push(c.node); else one.push(c); }
  return { ...r, chunks: one };
};
/** 绘制调用数：网格块数，喷字合成一张贴图算一次 */
export const calls = (m: Pick<Model, 'marks'>, r: Built) => r.chunks.length + (m.marks?.length ? 1 : 0);
