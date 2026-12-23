// 给 tools/rift_look.ts 用：某个机位该画哪些区块，同步生成。正式画面走 stream.ts，选级规则相同。
import type { Geo } from '../city/mesh.ts';
import type { Rock } from './kit.ts';
import { snap } from './rock.ts';
import { FIELD, HALF, heap, heaps } from './crater.ts';
import { BOX } from './energy.ts';
import { fortPiece, forts } from './fort.ts';
import { powerPiece, powerSpots, roadPiece, roadSpots } from './track.ts';
import { STORE, gap, make, roots, type Node } from './tree.ts';
export { BOX, FIELD };
export interface Part { x: number; y: number; z: number; /** 岩面网格的原点 */ rx: number; rz: number; geo: Geo[]; rock: Rock[]; lamps: Float32Array; id: string; ms: number }
export function visible(site: string, eye: [number, number, number], _ch: number, store = false, at?: (x: number, z: number) => number): Part[] {
  const o: Part[] = [], go = (n: Node) => { if (n.kids.length && gap(n.box, ...eye) < n.near) { n.kids.forEach(go); return; } const m = make(n); o.push({ x: m.x, y: m.y, z: m.z, rx: snap(m.x), rz: snap(m.z), geo: m.geo ? [m.geo] : [], rock: m.rock ? [m.rock] : [], lamps: m.lamps ?? new Float32Array(), id: n.id, ms: m.ms }); }; if (site === 'daliegu:') roots().forEach(go); if (store) STORE.forEach(go);
  if (site === FIELD && at) for (const q of heaps()) { const d = Math.hypot(q.x - eye[0], q.z - eye[2]); if (d > 5200) continue; const b = at(q.x, q.z), k = make({ id: 'pit' + q.id, lod: d < 620 ? 3 : 1, near: 0, kids: [], box: [-HALF, -40, -HALF, HALF, 40, HALF], gen: u => heap(u, q.id, (x, z) => at(q.x + x, q.z + z) - b) }); o.push({ x: q.x, y: b, z: q.z, rx: q.x, rz: q.z, geo: k.geo ? [k.geo] : [], rock: [], lamps: new Float32Array(), id: 'pit' + q.id, ms: k.ms }); }
  if (site === 'daliegu:' && at) { const near = (x: number, z: number) => Math.hypot(x - eye[0], z - eye[2]), put = (id: string, x: number, z: number, b: number, lod: number, gen: Node['gen']) => { const k = make({ id, lod, near: 0, kids: [], box: [-150, -40, -150, 150, 40, 150], gen }); o.push({ x, y: b, z, rx: x, rz: z, geo: k.geo ? [k.geo] : [], rock: [], lamps: k.lamps ?? new Float32Array(), id, ms: k.ms }); };
    for (const q of forts()) { const d = near(q.x, q.z); if (d < 5200) { const b = at(q.x, q.z); put('fort' + q.id, q.x, q.z, b, d < 420 ? 3 : 1, u => fortPiece(u, q.id, (x, z) => at(q.x + x, q.z + z) - b)); } }
    for (const q of roadSpots()) { const d = near(q.x, q.z); if (d < 6500) { const b = at(q.x, q.z); put('road' + q.id, q.x, q.z, b, d < 480 ? 3 : 1, u => roadPiece(u, q.id, (x, z) => at(q.x + x, q.z + z) - b, b)); } } const P = powerSpots(); for (const [i, q] of P.entries()) { const d = near(q.x, q.z); if (d < 9000) { const b = at(q.x, q.z), n = P[i + 1]; put('power' + q.id, q.x, q.z, b, d < 700 ? 3 : 1, u => powerPiece(u, q.id, n ? at(n.x, n.z) - b : 0, (x, z) => at(q.x + x, q.z + z) - b)); } } }
  return o;
}
