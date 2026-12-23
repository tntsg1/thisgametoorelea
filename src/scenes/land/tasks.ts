// 城际线路的 Worker 任务：一小段线路，或者一节车。
import type { Tasks } from '../../../contracts/world.ts';
import { buffers, type Mesh } from '../city/mesh.ts';
import type { Made } from '../rift/tree.ts';
import { build, type LandJob } from './build.ts';
import { vehicle, type CarKind } from './cars.ts';
const pack = (m: Mesh, x: number, y: number, z: number, t: number): [Made | undefined, Transferable[]] => { if (!m.ni) { m.free(); return [undefined, []]; } const r = Math.sqrt(m.reach().r) + 1, geo = m.done(); m.free(); return [{ x, y, z, r, geo, ms: performance.now() - t }, buffers(geo)]; };
export const landTasks: Tasks = {
  'scenes:land': (j: LandJob) => { const t = performance.now(), o = build(j); return pack(o.m, o.x, o.y, o.z, t); },
  'scenes:landcar': ({ kind, lod }: { kind: CarKind; lod: number }) => pack(vehicle(kind, lod), 0, 0, 0, performance.now()),
};
