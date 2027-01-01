// 摆好的钢铁之心号：艇身、两片翼、十二台引擎、尾桨、雷达各自能动。地图（index.ts）和“跳伞抢飞艇”（battle/index.ts）共用。
// 局部坐标：+x 朝艇首，y 向上，+z 朝右舷，原点在艇身中线。
import * as THREE from 'three';
import type { World } from '../../../contracts/world.ts';
import type { CityMaterial } from '../city/material.ts';
import { AXIS, PROP, RADAR, SHIP, TAIL, type ShipPart } from '../city/hulk.ts';
import { assemble } from '../rift/stream.ts';
import type { Made } from '../rift/tree.ts';

export type Parts = Map<ShipPart, Made>;
/** 生成一档精度的全部零件 */
export const build = async (w: World, q: number, signal?: AbortSignal, priority = 30): Promise<Parts> => new Map(await Promise.all(SHIP.map(async k => [k, await w.jobs.run<Made>('scenes:ship', [k, q], { priority, signal })] as const)));
export class Rig {
  readonly o = new THREE.Group(); readonly right = new THREE.Group(); private slots: [ShipPart, THREE.Group][] = []; private kit = new Map<number, { g: Map<ShipPart, THREE.Group>; list: (THREE.BufferGeometry | undefined)[] }>(); private engines: { o: THREE.Group; prop: THREE.Group; g: number; i: number }[] = []; private tails: THREE.Group[] = []; private dish: THREE.Group; /** 正在用的精度，没有就是 -1 */ q = -1;
  private named = new Map<ShipPart, THREE.Group>();
  constructor(private w: World, private mat: CityMaterial, private pts: THREE.Material) {
    const slot = (k: ShipPart, to: THREE.Group) => { const g = new THREE.Group(); this.slots.push([k, g]); this.named.set(k, g); to.add(g); return g; }; for (const k of ['hull', 'name', 'union', 'bay', 'burnt', 'stump', 'left'] as const) slot(k, this.o); slot('right', this.right); this.o.add(this.right); this.right.matrixAutoUpdate = false;
    for (const g of [-1, 1]) for (let i = 0; i < 6; i++) { const q = AXIS(i), o = new THREE.Group(); o.position.set(q[0], q[1], q[2] * g); slot('nacelle', o); const prop = slot('prop', o); prop.position.x = PROP; (g > 0 ? this.right : this.o).add(o); this.engines.push({ o, prop, g, i }); }
    for (const g of [-1, 1]) { const p = slot('tprop', this.o); p.position.set(TAIL[0], TAIL[1], TAIL[2] * g); this.tails.push(p); } this.dish = slot('radar', this.o); this.dish.position.set(...RADAR); this.state(false, false, false);
  }
  has(q: number) { return this.kit.has(q); }
  /** 收下一档精度的零件 */ take(q: number, made: Parts) { if (this.kit.has(q)) return; const g = new Map<ShipPart, THREE.Group>(), list: (THREE.BufferGeometry | undefined)[] = []; for (const [k, v] of made) { const a = assemble(v, this.mat.get(1, 'solid'), undefined, this.pts, undefined); list.push(...a.list); this.w.prime(...a.list); g.set(k, a.g); } this.kit.set(q, { g, list }); }
  /** 换到这一档 */ use(q: number) { const k = this.kit.get(q); if (!k || q === this.q) return; this.q = q; for (const [n, s] of this.slots) { s.clear(); s.add(k.g.get(n)!.clone()); } }
  /** 放掉别的精度 */ drop(keep = this.q) { for (const [q, k] of this.kit) if (q !== keep) { for (const g of k.list) g?.dispose(); this.kit.delete(q); } }
  /** 右翼断没断，前炮舱炸没炸，是不是联盟的 */ state(broken: boolean, burnt: boolean, ours: boolean) { this.named.get('union')!.visible = ours; this.named.get('stump')!.visible = broken; this.named.get('burnt')!.visible = burnt; this.named.get('bay')!.visible = !burnt; }
  /** 引擎仰起的角度（0 朝前，1 朝天）和桨的转角，左右两侧分开给 */ engine(f: (g: number, i: number) => [number, number]) { for (const e of this.engines) { const [k, a] = f(e.g, e.i); e.o.rotation.z = k * Math.PI / 2; e.prop.rotation.x = a; } }
  spin(tail: number, dish: number) { this.tails.forEach((p, i) => { p.rotation.x = i ? tail : -tail; }); this.dish.rotation.y = dish; }
  dispose() { this.drop(-9); this.q = -1; for (const [, s] of this.slots) s.clear(); }
}
