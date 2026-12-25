// 二号工业区：复兴法案划出的两个工业区之一，战前全省有两个工业中心（145、448）。书里只有名字，位置、大小、布局全是推测：天水南岸缓坡上的一段，四公里长，冶炼、堆部件、化工、员工区从西往东排开，厂房和一号工业区是同一套。
import { Surf } from '../../../../../contracts/world.ts';
import { mix, smooth } from '../../../../shared/noise.ts';
import { M, add, fit, lots, pick } from '../../city.ts';
import { place, type Place } from '../../kit.ts';
import { Field, inset, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, within, wn, type Line, type Site, type SiteDef } from '../../site.ts';
import { hall } from '../beidao/bits.ts';
import { HUE, Site as Bench, neat } from '../haiya1/lib.ts';
import { dress } from '../haiya29/dress.ts';
import { crew, lane } from '../haiya29/marks.ts';
import { CLEAN, WHITE } from '../lixiang/towers.ts';
import { cooling, pipeRack, stack } from '../xizhou/industry.ts';
import { floodMast, mesh, powerLine } from '../xizhou/lib.ts';
import { fab, yard } from '../yjind1/blocks.ts';
import { trafo } from '../yjrelic/kit.ts';
import { DEM } from './dem.ts';

const dem = DEM[18], X = 1900, Z0 = 200, Z1 = 1880, MID = (Z0 + Z1) / 2, PAD = 15;
/** 厂区的边：一段一段往外扩出来的，不是整整齐齐一个方块 */
const OUT: P[] = [[-1900, 430], [-1275, 430], [-1275, 210], [410, 200], [435, 330], [1255, 320], [1530, 470], [1900, 500], [1900, 1560], [1265, 1575], [1255, 1880], [-435, 1880], [-435, 1710], [-1900, 1700]], out = new Field(-2400, -200, 2400, 2400, 20, (x, z) => sdPoly(OUT, x, z));
/** 到厂区边线的距离，里面是负的 */ const edge = (x: number, z: number): number => z < -190 ? 400 - z : out.at(x, z);
const plain = (x: number, z: number): number => mix(dem(x, z), PAD + (dem(x, z) - PAD) * .06, 1 - smooth(10, 390, edge(x, z)));
/** 哪一段：4 冶炼、2 堆部件、3 化工、5 员工区，编号同 yjind1 */ const part = (x: number): number => x < -840 ? 4 : x < 0 ? 2 : x < 1250 ? 3 : 5;
const POWER: P[] = [[440, 500], [1230, 500], [1230, 1012], [440, 1012]], TOWERS: P[] = [[560, 610], [690, 610], [560, 745], [690, 745]];
const LINES: Line[] = [road('mid', [[-2400, 1040], [-1900, 1040], [1900, 1040], [2400, 1010]], 16, RoadCls.Art, { ruin: 0 }), ...[480, 1560].map((z, i): Line => ({ id: 'h' + i, pts: [[-2380, z], [2380, z]], hw: 10, cls: RoadCls.Art, ruin: 0 })), ...[-1260, -420, 420, 1250].map((x, i): Line => ({ id: 'v' + i, pts: [[x, -320], [x, 2380]], hw: 10, cls: RoadCls.Art, ruin: 0 })), /* 边上的环路最后切，才有路可以接 */ { id: 'rim', pts: inset({ p: OUT, e: OUT.map(() => 0) }, 16)!.p, hw: 9, cls: RoadCls.Art, closed: true, ruin: 0 }];
/** 自备电厂：四座冷却塔、主厂房、两根烟囱、升压站 */
const power: Place = place('y18:power', POWER, [], (_ch, e) => {
  const S = new Bench(e, [835, 756], 0), w = (x: number, z: number): P => [x - 835, z - 756]; TOWERS.forEach(([x, z], i) => S.put(...w(x, z), 0, 46, 0, p => cooling(p.f(), 45, 118, p.lod, i))); hall(S, 110, -90, 96, 26, 34, { c: HUE.white, seed: 181, lit: .85 }); hall(S, 110, -28, 74, 22, 24, { c: HUE.steel, seed: 182, lit: .85 }); for (const s of [250, 300]) S.put(s, -60, 0, 8, 0, p => stack(p.f(), 4.6, 168, p.lod)); hall(S, 290, 40, 54, 30, 20, { c: HUE.white, seed: 183, lit: .8 });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) S.put(40 + i * 24, 120 + j * 30, 0, 4, 1, p => trafo(p, 184 + i + j * 8, 1.5)); mesh(e, [[860, 850], [1070, 850], [1070, 960], [860, 960], [860, 850]], 2.6); pipeRack(e, [[760, 800], [1200, 800]], 8, 18); pipeRack(e, [[460, 870], [840, 870]], 7, 19); powerLine(e, [[960, 1000], [960, 1300], [980, 1850], [1000, 2300]], 34, 300); lane(e, [[450, 830], [1220, 830]], 5); lane(e, [[780, 510], [780, 1005]], 5); for (const [x, z] of [[470, 520], [780, 840], [1200, 520], [1200, 990], [470, 990]]) floodMast(S, ...w(x, z), 26); crew(S, [[...w(900, 836), 5, 40, 'worker'], [...w(1000, 905), 4, 30, 'worker']], 185); dress(e, POWER, 0, 'mill', 186, { fill: .36, cell: 24 }); neat(e, .08);
});
function open(): Site {
  const at = within([['y18:power', POWER]]); return {
    center: [0, MID], plain, weight: (x, z) => 1 - smooth(400, 470, edge(x, z)), region: [[-2380, -320], [2380, -320], [2380, 2380], [-2380, 2380]], lines: LINES, lake: () => 1e4,
    ground(x, z, g) { const e = edge(x, z); g.water = -Infinity; g.h = plain(x, z); if (e < 4) { g.veg = 0; g.surf = Surf.Paving; g.surfW = 1; return; } const k = smooth(4, 34, e + 14 * wn(x, z, 40, 18)); g.veg = k; g.surf = k < .5 ? Surf.Dirt : Surf.Auto; g.surfW = k < .5 ? .7 : 0; },
    cutLine: (l, x, z) => l.id !== 'mid' && l.id !== 'rim' && edge(x, z) > -14, keepOut: (x, z, m) => { const e = edge(x, z); return e > -6 - Math.min(m, 6) && e < 60; }, zone: (x, z) => at(x, z) ? Z.Place : edge(x, z) > 0 ? Z.Wild : Z.Industry, sizes: { [Z.Industry]: [5e5, 7e4], [Z.Wild]: [4e6, 4e6] },
    dense: (x, z) => edge(x, z) < 0 ? 1 : 0, wild: (x, z) => edge(x, z) < 0 ? 0 : .3, belt: (x, z) => edge(x, z) < 0 ? 3 : 6, ruin: () => 0, worn: () => 0, marks: () => 1, turf: (x, z) => edge(x, z) < 0 ? 0 : .5, farm: () => 'none', solid: (x, z) => edge(x, z) < 0, homes: x => part(x) === 5,
    fringe(m, bl, y, lod, here) { if (edge(bl.c[0], bl.c[1]) < 0) yard(m, bl, y, lod, here); },
    build(c) { const [x, z] = c.bl.c; if (edge(x, z) > 0 || c.bl.z !== Z.Industry) return false; const k = part(x); if (k !== 5) return fab(c, k, .82); for (const q of lots(c.bl.lot, 7000, 18, c.r)) { if (c.r() < .2) continue; const f = fit(q, 40, 14 + c.r() * 5, .8); if (f && f.b > 8) add(c, f, 22 + c.r() * c.r() * 60, M.Custom, 'plain', { ...CLEAN, tag: 'fabHome', dir: 5, mat: 'concrete', tint: pick(c.r, WHITE), rtint: WHITE[1], lit: .85, seed: Math.floor(c.r() * 65535) }); } return true; },
    places: [power], place: at,
  };
}
export const ind2: SiteDef = { id: 'yjind2', siteKey: 'll:118.9,32.05', bounds: [-2400, -2200, 2400, 2400], top: 260, changesAt: [], smoke: [{ at: TOWERS.map(([x, z], i): [number, number, number, number, number] => [x, z, 230 + i * 37 % 90, .5, 128]), from: 0, to: 1e9, steam: true, R: 700 }], open };
