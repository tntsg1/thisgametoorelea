// 给 tools/rift_look.ts 用：某个机位该画哪些区块，同步生成。正式画面走 stream.ts，选级规则相同。
import type { Geo } from '../city/mesh.ts';
import type { Rock } from './kit.ts';
import { snap } from './rock.ts';
import { FIELD, HALF, heap, heaps } from './crater.ts';
import { BOX } from './energy.ts';
import { STORE, gap, make, roots, type Node } from './tree.ts';
export { BOX, FIELD };
export interface Part { x: number; y: number; z: number; /** 岩面网格的原点 */ rx: number; rz: number; geo: Geo[]; rock: Rock[]; lamps: Float32Array; id: string; ms: number }
export function visible(site: string, eye: [number, number, number], _ch: number, store = false, at?: (x: number, z: number) => number): Part[] {
  const o: Part[] = [], go = (n: Node) => { if (n.kids.length && gap(n.box, ...eye) < n.near) { n.kids.forEach(go); return; } const m = make(n); o.push({ x: m.x, y: m.y, z: m.z, rx: snap(m.x), rz: snap(m.z), geo: m.geo ? [m.geo] : [], rock: m.rock ? [m.rock] : [], lamps: m.lamps ?? new Float32Array(), id: n.id, ms: m.ms }); }; if (site === 'daliegu:') roots().forEach(go); if (store) STORE.forEach(go);
  if (site === FIELD && at) for (const q of heaps()) { const d = Math.hypot(q.x - eye[0], q.z - eye[2]); if (d > 5200) continue; const b = at(q.x, q.z), k = make({ id: 'pit' + q.id, lod: d < 620 ? 3 : 1, near: 0, kids: [], box: [-HALF, -40, -HALF, HALF, 40, HALF], gen: u => heap(u, q.id, (x, z) => at(q.x + x, q.z + z) - b) }); o.push({ x: q.x, y: b, z: q.z, rx: q.x, rz: q.z, geo: k.geo ? [k.geo] : [], rock: [], lamps: new Float32Array(), id: 'pit' + q.id, ms: k.ms }); }
  return o;
}
