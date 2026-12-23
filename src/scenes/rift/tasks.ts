// 大裂谷的 Worker 任务：按编号生成一个区块。
import type { Tasks } from '../../../contracts/world.ts';
import { heap, type Job } from './crater.ts';
import { out } from './kit.ts';
import { fortPiece } from './fort.ts';
import { powerPiece, roadPiece } from './track.ts';
import { find, make, type Made } from './tree.ts';
export const riftTasks: Tasks = {
  'scenes:riftpit': ({ kind, id, lod, h, base, dy, half, d, n }: Job) => {
    const t = performance.now(), N = n, D = d, at = (x: number, z: number) => { const u = Math.max(0, Math.min(N - 1.001, (x + half) / D)), v = Math.max(0, Math.min(N - 1.001, (z + half) / D)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b - base; };
    const o = out(0, 0, 0, lod); if (kind === 'road') roadPiece(o, id, at, base); else if (kind === 'fort') fortPiece(o, id, at); else if (kind === 'power') powerPiece(o, id, dy, at); else heap(o, id, at); const L = (kind === 'road' || kind === 'fort') && o.lamps.length ? Float32Array.from(o.lamps) : undefined, U = (kind === 'road' || kind === 'fort') && o.pools.length ? Float32Array.from(o.pools) : undefined; const geo = o.m.done(); o.m.free(); let r = 0; for (let i = 0; i < geo.pos.length; i += 4) r = Math.max(r, Math.hypot(geo.pos[i] / 32767 * geo.sx, geo.pos[i + 1] / 32767 * geo.sy, geo.pos[i + 2] / 32767 * geo.sx));
    const m: Made = { x: 0, y: 0, z: 0, r: r + 1, geo, lamps: L, pools: U, ms: performance.now() - t }, tr = new Set<ArrayBuffer>(); for (const a of Object.values(geo)) if (ArrayBuffer.isView(a)) tr.add(a.buffer as ArrayBuffer); for (const a of [L, U]) if (a) tr.add(a.buffer as ArrayBuffer); return [m, [...tr]];
  },
  'scenes:rift': ({ id }: { id: string }) => {
    const n = find(id); if (!n) throw new Error('没有这个区块：' + id); const m = make(n, true), t = new Set<ArrayBuffer>(); for (const g of [m.geo, m.rock, m.sh, m.rs]) if (g) for (const a of Object.values(g)) if (ArrayBuffer.isView(a)) t.add(a.buffer as ArrayBuffer); for (const a of [m.lamps, m.pools]) if (a) t.add(a.buffer as ArrayBuffer); return [m, [...t]];
  },
};
