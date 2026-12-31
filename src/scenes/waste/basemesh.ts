// 基座的一块：按清单把构件一个个画出来。只在 Worker 里跑。
import { SITE } from './plan.ts';
import { hash3 } from '../../shared/noise.ts';
import { Mesh } from '../city/mesh.ts';
import { bound, inCell, listOf, there } from './base.ts';
import * as B from './blocks.ts';
import * as K from './core.ts';
import * as Z from './zoneblocks.ts';
import * as ZW from './zonewest.ts';
import * as ZO from './zonenorth.ts';
import * as ZE from './zoneeast.ts';
import * as ZS from './zonesouth.ts';
import type { Cx } from './kit.ts';
const DRAW: Record<string, (c: Cx) => void> = { well: K.well, stub: K.stub, leg: K.leg, ring: K.ring, brace: K.brace, crown: K.crown, fell: K.fell, fring: K.fring, fcrown: K.fcrown, bay: K.bay, plinth: B.plinth, bld: B.bld, yard: B.yard, gantry: B.gantry, via: B.via, vab: B.vab, keel: B.keel, cool: B.cool, hall: B.hallP, tanks: B.tanksP, dome: B.dome, sub: B.sub, pond: B.pond, rect: B.rect, silo: B.silo, smelt: B.smelt, ore: B.ore, belt: B.belt, forum: B.forum, plaza: B.plaza, monu: B.monu, term: B.term, exch: B.exch, bunker: B.bunker, radar: B.radar, hatch: B.hatch, laser: B.laser, runway: B.runway, bowl: B.bowl, fel: B.fel, wall: B.wall, road: B.road, lounge: B.lounge, dvia: Z.dvia, rack: Z.rack, mill: Z.mill, chem: Z.chem, fins: Z.fins, slag: Z.slag, salt: Z.salt, canal: Z.canal, deck: Z.deck, asrs: Z.asrs, hub: Z.hub, maze: Z.maze, tube: Z.tube, dport: Z.dport, clean: Z.clean, bridge: Z.bridge, fab: Z.fab, lot: Z.lot, lawn: Z.lawn, valve: Z.valve, h2: Z.h2, main: Z.main, pool: Z.pool, ship: Z.ship, stack: ZW.stack, skyway: ZW.skyway, vrack: ZW.vrack, brick: ZW.brick, cargo: ZO.cargo, hbar: ZO.hbar, spire: ZO.spire, knot: ZO.knot, air: ZE.air, lock: ZE.lock, press: ZE.press, apron: ZE.apron, leaf: ZS.leaf, farm: ZS.farm, steps: ZS.steps };
/** 第 lv 级第 i、j 格。whole：繁荣纪元，电梯完好 */
export function baseMesh(q: { s: number; lv: number; i: number; j: number; lod: number; whole: boolean }): { m: Mesh; x: number; y: number; z: number } | undefined {
  const c = bound(q.s, q.lv, q.i, q.j, q.whole); if (!c) return; const Y = SITE[q.s].y, y = Y + c[1], m = new Mesh(c[0], c[2], y), P = listOf(q.s); m.far = q.lod < 2; m.mid = q.lod === 2; m.snag = !q.whole;
  for (const n of inCell(q.s, q.lv, q.i, q.j)) { const p = P[n]; if (!there(p, q.whole) || !q.lod && !p.far) continue; m.frame(0, Y, 0); m.aoLo = .7; DRAW[p.t]?.({ m, p, Y, lod: q.lod, W: q.whole, k: q.whole ? 1 : p.keep, H: hash3 }); }
  return { m, x: c[0], y, z: c[2] };
}
