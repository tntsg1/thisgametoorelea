import type { Tasks } from '../../../contracts/world.ts';
import { B, snap, type Built, type Chunk } from './geo.ts';
import { bake } from './glow.ts';
import { MODELS } from './list.ts';
import { bins, pack } from './pack.ts';
import type { Model } from './skin.ts';
const eye = (m: Model): [number, number, number, number] | undefined => m.cut && [-m.cut[0], -m.cut[1], -m.cut[2], m.cut[3]];
/** 建一个模型：几何体、内部构造，加上喷字贴到表面的位置 */
export const make = async (id: string, tol?: number): Promise<Built> => {
  const m = MODELS[id], b = new B(id); b.tol = tol ?? m.tol ?? 0; b.fuzz = m.fuzz ?? 1; await m.make(b); const r = b.out(); if (m.marks) r.marks = m.marks.map(q => snap(r, q.at, q.n, q.h));
  if (m.inner) { const i = new B(id + ':in'); i.tol = m.inner.tol; i.eye = eye(m); await m.inner.make(i); const q = i.out(); for (const c of q.chunks) { c.inner = true; r.chunks.push(c); } Object.assign(r.pivots, q.pivots); r.tris += q.tris; } return r;
};
/** 一块舱室的细节，走近才加载 */
export const fine = async (id: string, i: number): Promise<Built> => { const m = MODELS[id], f = m.inner!.fine!, b = new B(id + ':' + i); b.tol = f.tol; b.eye = eye(m); await f.make(b, i); return pack(m, b.out()); };
/** 展台用的成品：合并材质、算舱内受光、分段 */
export const ready = async (id: string): Promise<Built> => { const m = MODELS[id], raw = await make(id), /* 受光表只给有舱室、有灯的模型算；装甲、枪、手持件的格子和甲片一样大，算了反而在外皮上留花纹 */ g = m.cut && m.glow !== false && (m.glow || m.lights) ? bake(raw.chunks, raw.pivots, m.mats, m.cut, m.glow) : undefined, r = pack(m, raw); if (m.cut) bins(m, r, m.cut, m.inner ? 28 : 1); r.glow = g; if (g && m.glow && m.glow.near) r.glowB = bake(raw.chunks, raw.pivots, m.mats, m.cut!, m.glow.near); return r; };
const bufs = (L: Chunk[]) => L.flatMap(c => [c.pos.buffer, c.nor.buffer, c.col.buffer, c.aux.buffer, c.idx.buffer]) as ArrayBuffer[];
export const tasks: Tasks = {
  'gallery:make': async ({ id }: { id: string }) => { const r = await ready(id); return [r, [...bufs(r.chunks), ...[r.glow, r.glowB].flatMap(g => g ? [g.data.buffer] : [])]]; },
  'gallery:fine': async ({ id, i }: { id: string; i: number }) => { const r = await fine(id, i); return [r, bufs(r.chunks)]; },
};
