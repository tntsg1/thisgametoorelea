import type { Tasks } from '../../contracts/world.ts';
import { tasks as atlas } from '../atlas/tasks.ts';
import { buffers, Kit } from './kit.ts';
import { layers, LAYER_SIZE } from './layers.ts';
import { rockFloor, rockWall, type Bench, type Dig } from './rock.ts';
import { build as b101 } from './v101.ts';
import { build as b100 } from './v100.ts';
import { build as b117 } from './v117.ts';
import { build as b6 } from './v6.ts';
import { build as b401 } from './v401.ts';
import { build as b404 } from './v404.ts';
import { build as b79 } from './v79.ts';
import { build as bhive } from './vhive.ts';
import { build as bws } from './wenshi.ts';
import { build as bxw } from './xiwang.ts';
import { build as metro } from './vmetro.ts';
import { build as cellar } from './cellar.ts';
import { CELLARS } from './scellar.ts';
import { TBUILD } from './btowers.ts';
import { YBUILD } from './yun/build.ts';
import { HBUILD } from './hy/build.ts';
import { JBUILD } from './jc/build.ts';
import { LBUILD } from './lxs/build.ts';
import { HMBUILD } from './ws/build.ts';
import { JTBUILD } from './jt/build.ts';
import type { Chunk } from './kit.ts';
import type { Baked } from './bake.ts';
export const BUILD: Record<string, (level: number, /** 只要几何，不烘灯光 */ bare?: boolean) => { chunks: Chunk[]; baked: Baked[] }> = { 404: b404, 101: b101, 100: b100, 117: b117, 79: b79, 401: b401, 6: b6, hive: bhive, xiwang: bxw, wenshi: bws, m1: metro('m1'), m2: metro('m2'), m3: metro('m3'), m4: metro('m4'), ...Object.fromEntries(CELLARS.map(s => [s.id, cellar(s.id)])), ...TBUILD, ...YBUILD, ...HBUILD, ...JBUILD, ...LBUILD, ...JTBUILD, ...HMBUILD };
export const tasks: Tasks = {
  ...atlas,
  'vault:build': ({ id, level }: { id: string; level: number }) => { const r = BUILD[id](level); return [r, [...buffers(r.chunks), ...r.baked.flatMap(m => [m.map.buffer, m.v0.buffer, m.v1.buffer])]]; },
  /** 图纸用的几何：不烘灯光，去掉人和草，只留画线要用的数据 */
  'vault:lines': ({ id, level }: { id: string; level: number }) => { Kit.solid = true; let made; try { made = BUILD[id](level, true).chunks; } finally { Kit.solid = false; } const r = made.filter(c => !/^\*?(man|android|草)/.test(c.key.split('|')[1] ?? '')).map(c => ({ zone: c.key.split('|')[1] ?? '', lod: c.lod, glass: !!c.glass, pos: c.pos, nor: c.nor, col: c.col, idx: c.idx.slice(0, c.base), inst: c.inst, centre: c.centre, radius: c.radius, size: c.size, same: c.same })); return [r, [...new Set(r.flatMap(c => [c.pos.buffer, c.nor.buffer, c.col.buffer, c.idx.buffer, ...c.inst ? [c.inst.buffer] : []]))]]; },
  'vault:tex': async (q: { files: Record<string, ArrayBuffer> }) => { const r = await layers(q.files); return [{ ...r, size: LAYER_SIZE }, [r.colour.buffer, r.detail.buffer, r.sign.buffer]]; },
  'vault:rock': (q: { side: number; bench?: Bench[]; clear?: number; dig?: Dig }) => { const r = q.side < 4 ? rockWall(q.side, q.dig) : rockFloor(q.side === 4, q.bench, q.clear, q.dig); return [r, r.flatMap(p => [p.pos.buffer, p.nor.buffer, p.uv.buffer, p.col.buffer, p.idx.buffer])]; },
};
