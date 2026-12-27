// 基座的一块：按清单把构件一个个画出来。只在 Worker 里跑。
import { LEVEL } from '../../shared/anchor.ts';
import { hash3 } from '../../shared/noise.ts';
import { Mesh } from '../city/mesh.ts';
import { bound, inCell, parts, there } from './base.ts';
import * as B from './blocks.ts';
import * as K from './core.ts';
import type { Cx } from './kit.ts';
const DRAW: Record<string, (c: Cx) => void> = { well: K.well, stub: K.stub, leg: K.leg, ring: K.ring, brace: K.brace, crown: K.crown, fell: K.fell, fring: K.fring, fcrown: K.fcrown, bay: K.bay, plinth: B.plinth, bld: B.bld, yard: B.yard, gantry: B.gantry, via: B.via, vab: B.vab, keel: B.keel, cool: B.cool, hall: B.hallP, tanks: B.tanksP, dome: B.dome, sub: B.sub, pond: B.pond, rect: B.rect, silo: B.silo, smelt: B.smelt, ore: B.ore, belt: B.belt, forum: B.forum, plaza: B.plaza, monu: B.monu, term: B.term, exch: B.exch, bunker: B.bunker, radar: B.radar, hatch: B.hatch, laser: B.laser, runway: B.runway, bowl: B.bowl, fel: B.fel, wall: B.wall, road: B.road, lounge: B.lounge };
/** 第 lv 级第 i、j 格。whole：繁荣纪元，电梯完好 */
export function baseMesh(q: { lv: number; i: number; j: number; lod: number; whole: boolean }): { m: Mesh; x: number; y: number; z: number } | undefined {
  const c = bound(q.lv, q.i, q.j, q.whole); if (!c) return; const y = LEVEL + c[1], m = new Mesh(c[0], c[2], y), P = parts(); m.far = q.lod < 2; m.mid = q.lod === 2; m.snag = !q.whole;
  for (const n of inCell(q.lv, q.i, q.j)) { const p = P[n]; if (!there(p, q.whole) || !q.lod && !p.far) continue; m.frame(0, LEVEL, 0); m.aoLo = .7; DRAW[p.t]?.({ m, p, lod: q.lod, W: q.whole, k: q.whole ? 1 : p.keep, H: hash3 }); }
  return { m, x: c[0], y, z: c[2] };
}
