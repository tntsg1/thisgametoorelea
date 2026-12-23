import type { Tasks } from '../../../contracts/world.ts';
import { B, snap, type Built, type Chunk } from './geo.ts';
import { keep, recall } from './cache.ts';
import { bake, type Glow } from './glow.ts';
import { MODELS } from './list.ts';
import { bins, pack } from './pack.ts';
import { pace } from './sdf.ts';
import type { Model } from './skin.ts';
const eye = (m: Model): [number, number, number, number] | undefined => m.cut && [-m.cut[0], -m.cut[1], -m.cut[2], m.cut[3]];
/** 建一个模型：几何体、内部构造，加上喷字贴到表面的位置 */
export const make = async (id: string, tol?: number): Promise<Built> => {
  const m = MODELS[id], b = new B(id); b.tol = tol ?? m.tol ?? 0; b.fuzz = m.fuzz ?? 1; await m.make(b); const r = b.out(); if (m.marks) r.marks = m.marks.map(q => snap(r, q.at, q.n, q.h));
  if (m.inner) { const i = new B(id + ':in'); i.tol = m.inner.tol; i.eye = eye(m); await m.inner.make(i); const q = i.out(); for (const c of q.chunks) { c.inner = true; r.chunks.push(c); } Object.assign(r.pivots, q.pivots); r.tris += q.tris; } return r;
};
/** 一块舱室的细节，走近才加载 */
export const fine = async (id: string, i: number): Promise<Built> => { const m = MODELS[id], f = m.inner!.fine!, b = new B(id + ':' + i); b.tol = f.tol; b.eye = eye(m); await f.make(b, i); return pack(m, b.out()); };
/** 受光表只给有舱室、有灯的模型算；装甲、枪、手持件的格子和甲片一样大，算了反而在外皮上留花纹 */
export const lit = (m: Model) => !!m.cut && m.glow !== false && !!(m.glow || m.lights);
/** 整件模型和舱室近处的两张受光表 */
export type Glows = [Glow | undefined, Glow | undefined];
const glows = (m: Model, raw: Built): Glows => { if (!lit(m)) return [undefined, undefined]; const o = m.glow || undefined, g = bake(raw.chunks, raw.pivots, m.mats, m.cut!, o); return [g, g && o?.near && bake(raw.chunks, raw.pivots, m.mats, m.cut!, o.near)]; };
const form = (m: Model, raw: Built) => { const r = pack(m, raw); if (m.cut) bins(m, r, m.cut, m.inner ? 28 : 1); return r; };
/** 展台用的成品：合并材质、算舱内受光、分段。测试和工具用；页面上分步要，见 tasks */
export const ready = async (id: string): Promise<Built> => { const m = MODELS[id], raw = await make(id), [g, gB] = glows(m, raw), r = form(m, raw); r.glow = g; r.glowB = gB; return r; };
/** 先出的外形：体素放粗、没有内部构造，1–2 秒内能看到 */
export const draft = async (id: string): Promise<Built> => { const m = MODELS[id], b = new B(id); b.tol = m.tol ?? 0; b.fuzz = m.fuzz ?? 1; let p: void | Promise<void>; pace.k = 3; pace.t = performance.now(); try { p = m.make(b); } finally { pace.k = 1; } await p; const r = b.out(); if (m.marks) r.marks = m.marks.map(q => snap(r, q.at, q.n, q.h)); return form(m, r); };
const bufs = (L: Chunk[]) => L.flatMap(c => [c.pos.buffer, c.nor.buffer, c.col.buffer, c.aux.buffer, c.idx.buffer]) as ArrayBuffer[], size = (L: ArrayBuffer[]) => L.reduce((s, b) => s + b.byteLength, 0), maps = (g: Glows) => g.flatMap(q => q ? [q.data.buffer] : []);
/** 本地存着的一份：几何，和算好的受光表（可能还没存上） */
export interface Kept { r?: Built; g?: Glows }
export const tasks: Tasks = {
  'gallery:get': async ({ id }: { id: string }) => { const [r, g] = await Promise.all([recall<Built>(id), recall<Glows>(id + '|glow')]); return [{ r, g } satisfies Kept, [...r ? bufs(r.chunks) : [], ...g ? maps(g) : []]]; },
  'gallery:draft': async ({ id }: { id: string }) => { const r = await draft(id); return [r, bufs(r.chunks)]; },
  'gallery:make': async ({ id }: { id: string }) => { const m = MODELS[id], r = form(m, await make(id)), t = bufs(r.chunks); await keep(id, r, size(t)); return [r, t]; },
  'gallery:glow': async ({ id }: { id: string }) => { const g = glows(MODELS[id], await make(id)), t = maps(g); await keep(id + '|glow', g, size(t)); return [g, t]; },
  'gallery:fine': async ({ id, i }: { id: string; i: number }) => { const r = await fine(id, i); return [r, bufs(r.chunks)]; },
};
