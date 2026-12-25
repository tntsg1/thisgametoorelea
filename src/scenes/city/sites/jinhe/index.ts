// 锦河市：锦川行省的废城（525–902）。没有母巢、没挨过核弹，楼大多还站着，窗户全空（559、561、574）。598 章联盟从北边打进来，612 章冠军研究所主楼倾倒，614 章以后没有人住。
// 规划见 plan.ts，房子见 town.ts，资料见 docs/cloud/资料-锦川行省.md。
import { clamp } from '../../../../shared/noise.ts';
import { Z, cutBy, within, wn, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { BOX, LAND, LINES, LOTS, RAILS, SITE, SOUTH, denseAt, gapAt, lakeAt, outAt, railAt, rect, weightAt, wildAt, zoneAt } from './plan.ts';
import { places } from './places.ts';
import { ground, patches, plain, riverD } from './terrain.ts';
import { build, ruinAt } from './town.ts';
import { smoke } from './war.ts';

const place = within(LOTS.map(q => [q.id, rect(q)])), grow = (l: P[], cx: number, cz: number, d: number): P[] => l.map(([x, z]): P => { const L = Math.hypot(x - cx, z - cz); return [x + (x - cx) / L * d, z + (z - cz) / L * d]; }), REGION = grow(LAND, 200, 0, 640), REG2 = grow(SOUTH, 900, 12250, 420), ALL: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
/** 切街坊用的线：引擎只认完整穿过一片地的折线。通到城外的一头往外伸到范围以外，城里的一头伸过它接的那条路；画出来的路不变 */
const CUTS = LINES.map(l => { const n = l.pts.length, tip = (a: P, b: P): P => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, d = outAt(a[0], a[1]) > -900 ? 2400 : 220; return [a[0] + (a[0] - b[0]) / L * d, a[1] + (a[1] - b[1]) / L * d]; }; return { ...l, raw: true, pts: [tip(l.pts[0], l.pts[1]), ...l.pts, tip(l.pts[n - 1], l.pts[n - 2])] }; });
/** 城外有公路接上来的干道（world/links-jinchuan.json）：路面一直铺到地盘边上，不收成车辙 */ const OUTWARD = new Set(['zhong', 'jiefang', 'beidajie', 'nanhuan', 'nanjiao']);
const open = (): Site => ({
  center: [-150, -700], wetland: (x, z) => outAt(x, z) > -30, weight: weightAt, ground, plain, river: riverD, lake: lakeAt, core: (x, z) => outAt(x, z) < 500 ? weightAt(x, z) : 0, region: ALL, lines: LINES, rail: RAILS, split: () => CUTS.reduce(cutBy, RAILS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }, { p: REG2, e: REG2.map(() => 0) }])),
  zone: (x, z) => zoneAt(x, z, place(x, z)), dense: denseAt, wild: wildAt, belt: (x, z) => gapAt(x, z) > -30 && outAt(x, z) < 0 ? 5 : 6, turf: (x, z) => clamp(wildAt(x, z) + .22 + .25 * wn(x, z, 260, 65)), marks: (x, z) => clamp(.32 + .24 * wn(x, z, 520, 64)), ruin: ruinAt, cars: 1.75, worn: (x, z) => clamp(.44 + .3 * wildAt(x, z)), keepOut: (x, z, m) => railAt(x, z) < 11 + Math.min(m, 14),
  sizes: { [Z.Urban]: [7e5, 1.6e4], [Z.OldRes]: [8e5, 1.3e4], [Z.Estate]: [8e5, 2.6e4], [Z.Industry]: [9e5, 5e4], [Z.Village]: [6e5, 2.8e4], [Z.Field]: [1.6e6, 2.6e5], [Z.Place]: [7e5, 1.6e4] },
  trail: (x, z, id) => !OUTWARD.has(id ?? '') && outAt(x, z) > 260 + 200 * wn(x, z, 210, 47), farm: () => 'none', build, places, place, lit: () => false,
});
const at = new Set<number>([...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to])]);
export const jinhe: SiteDef = { id: 'jinhe', siteKey: SITE, bounds: BOX, top: 430, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches, smoke, open };
