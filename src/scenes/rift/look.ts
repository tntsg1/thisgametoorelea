// 给 tools/rift_look.ts 用：某个机位该画哪些区块，同步生成。正式画面走 stream.ts，选级规则相同。
import type { Geo } from '../city/mesh.ts';
import type { Rock } from './kit.ts';
import { snap } from './rock.ts';
import { gap, make, roots, type Node } from './tree.ts';
export interface Part { x: number; y: number; z: number; /** 岩面网格的原点 */ rx: number; rz: number; geo: Geo[]; rock: Rock[]; lamps: Float32Array; id: string; ms: number }
export function visible(site: string, eye: [number, number, number], _ch: number): Part[] {
  const o: Part[] = [], go = (n: Node) => { if (n.kids.length && gap(n.box, ...eye) < n.near) { n.kids.forEach(go); return; } const m = make(n); o.push({ x: m.x, y: m.y, z: m.z, rx: snap(m.x), rz: snap(m.z), geo: m.geo ? [m.geo] : [], rock: m.rock ? [m.rock] : [], lamps: m.lamps ?? new Float32Array(), id: n.id, ms: m.ms }); }; if (site === 'daliegu:') roots().forEach(go); return o;
}
