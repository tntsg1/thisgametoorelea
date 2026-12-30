// 天上物体的 Worker 任务
import type { Tasks } from '../../contracts/world.ts';
import { buffers, type Mesh } from '../scenes/city/mesh.ts';
import type { Made } from '../scenes/rift/tree.ts';
import type { Era } from './lagrange.ts';
import { arkModel, armModel, cabinModel, fleetModel, yardModel, platformModel, ringModel, swarmModel } from './models.ts';
export interface SkyJob { kind: 'cabin' | 'ring' | 'arm' | 'tip' | 'platform' | 'swarm' | 'yard' | 'ark' | 'fleet'; lod: number; i?: number; grow?: number; /** 空间站是哪个时期，见 lagrange.ts */ era?: Era }
const pack = (m: Mesh, t: number): [Made | undefined, Transferable[]] => { if (!m.ni) { m.free(); return [undefined, []]; } const r = Math.sqrt(m.reach().r) + 1, geo = m.done(); m.free(); return [{ x: 0, y: 0, z: 0, r, geo, ms: performance.now() - t }, buffers(geo)]; };
export const make = (j: SkyJob): Mesh => j.kind === 'cabin' ? cabinModel(j.lod) : j.kind === 'ring' ? ringModel(j.lod) : j.kind === 'platform' ? platformModel(j.lod) : j.kind === 'swarm' ? swarmModel(j.i ?? 0, j.lod, j.grow ?? 1) : j.kind === 'yard' ? yardModel(j.i ?? 0, j.lod, j.era ?? 'dark') : j.kind === 'ark' ? arkModel(j.lod, j.grow ?? 1) : j.kind === 'fleet' ? fleetModel(j.lod, j.i ?? 0) : armModel(j.lod, j.kind === 'tip');
export const spaceTasks: Tasks = { 'space:model': (j: SkyJob) => { const t = performance.now(); return pack(make(j), t); } };
