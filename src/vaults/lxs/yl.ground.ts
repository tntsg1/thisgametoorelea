// 剖面沿线的地面有多高：直接用丰饶之都场地的地形函数算，断面的上沿才和地面接得上。只在 Worker 里用。
import type { Ground } from '../../../contracts/world.ts';
import { fengrao } from '../../scenes/city/sites/fengrao/index.ts';
import { AT, toSite } from './yl.plan.ts';
/** 返回函数：剖面坐标 (x, z) 处的地面，相对剖面中心的地面高多少米 */
export function ground(ch = 500): (x: number, z: number) => number {
  const S = fengrao.open!(), h = (x: number, z: number): number => { const g = { h: 0, water: -Infinity, surf: 0, surfW: 0, veg: 0 } as unknown as Ground; S.ground(x, z, g); for (const p of fengrao.patches ?? []) p.apply(x, z, ch, g); return g.h; }, h0 = h(AT.x, AT.z); return (x, z) => { const [a, b] = toSite(x, z); return h(a, b) - h0; };
}
