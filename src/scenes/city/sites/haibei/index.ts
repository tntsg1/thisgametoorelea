// 海北市遗址：海涯行省中部的死城。规划见 plan.ts，堡垒见 fort.ts，四处营地见 base.ts，依据见 docs/cloud/资料-海涯行省.md。
import { place, type Era, type Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { Z, cutBy, within, type Site as Def, type SiteDef } from '../../site.ts';
import { Site } from '../yunshang/bits.ts';
import { M, Use, estateBlock, filled, jit, oldBlock, rubble, urbanBlock, type Ctx } from '../../city.ts';
import { base, camp, legionCamp, post } from './base.ts';
import { CON, digPatch, fort } from './fort.ts';
import { BOX, LAND, LINES, LOTS, RAILS, SITE, T, denseAt, lotOf, mid, outAt, pitAt, plain, railAt, razed, weightAt, wildAt, zoneAt } from './plan.ts';
import { ground, lakeD } from './terrain.ts';

const site = (id: string, at: number[], f: (ch: number, e: Era, S: Site) => void): Place => { const q = lotOf(id); return place('hb:' + id, q.p, at, (ch, e) => f(ch, e, new Site(e, [q.x, q.z], q.r))); };
const places: Place[] = [
  site('fort', [T.drop, 795, T.taken, 799, T.rail], fort), site('base', [T.pave, T.run, T.ship, T.town], base),
  site('camp', [T.camp, T.ship], (ch, _e, S) => camp(ch, S)), site('legion', [T.taken, T.ship, 818, 830, 960], (ch, _e, S) => legionCamp(ch, S)), site('post', [T.rail], (ch, _e, S) => post(ch, S)),
];
const at = within(LOTS.map(q => [q.id, q.p])), REGION = LAND.map(([x, z]): P => { const l = Math.hypot(x, z); return [x + x / l * 620, z + z / l * 620]; });
/** 炸过的街坊：一半只剩瓦砾，另一半在瓦砾堆里立着几栋楼壳 */
const build = (c: Ctx) => filled(() => ruins(c));
function ruins(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c, k = razed(x, z); if (bl.z !== Z.Urban && bl.z !== Z.OldRes && bl.z !== Z.Estate) return false; if (bl.use !== Use.Built) return false;
  if (r() < k * .72) { rubble(c); const n = c.out.length; if (r() < .7) { (bl.z === Z.Urban ? urbanBlock : oldBlock)(c); for (const b of c.out.slice(n)) { if (r() < .55) b.keep = 0; else b.keep = Math.min(b.keep, .12 + r() * .5); b.soot = Math.max(b.soot, r() * .7); } c.out.splice(0, c.out.length, ...c.out.filter(b => b.keep > 0)); } return true; }
  if (bl.z === Z.Urban) urbanBlock(c); else if (bl.z === Z.Estate) estateBlock(c, true); else oldBlock(c); for (const b of c.out) { if (b.m === M.Rubble || b.m === M.House || b.m === M.Podium) continue; if (r() < .30 + .3 * k && b.h > 12) Object.assign(b, { m: M.Frame, sty: 'frame', mat: 'concrete_worn', h: Math.max(1, Math.round(b.h / 3.2)) * 3.2, tint: jit(r, CON[b.seed & 3], .08), fallen: false }); else if (b.sty === 'curtain' || b.sty === 'curtainG') { b.sty = 'grid'; b.mat = 'concrete_worn'; b.tint = jit(r, CON[b.seed & 3], .1); } if (r() < .62) b.keep = Math.min(b.keep, .3 + r() * .6); b.soot = Math.max(b.soot, r() < k ? .3 + r() * .5 : 0); } return true;
}
const open = (): Def => ({
  center: [60, -180], weight: weightAt, ground, plain, lake: lakeD, core: (x, z) => outAt(x, z) < 400 ? weightAt(x, z) : 0, region: REGION, lines: LINES, rail: RAILS, split: () => LINES.filter(l => !l.from && l.id !== 'junlu').reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  zone: (x, z) => zoneAt(x, z, at(x, z)), dense: denseAt, wild: wildAt, turf: (x, z) => wildAt(x, z) * .5, marks: () => .12, ruin: (x, z) => Math.min(.98, .62 + .34 * razed(x, z)), worn: () => .85,
  height: (x, z, _b, r) => { const k = mid(x, z), u = r(), v = r(); return 14 + 24 * u + k * (22 + 118 * v * v); }, build, lit: (_id, ch) => ch >= T.taken,
  buried: (x, z) => pitAt(x, z).d < 34, keepOut: (x, z, m) => railAt(x, z) < 9 + Math.min(m, 12), trail: (x, z, id) => (id === 'dajie' || id === 'zhonglu') && outAt(x, z) > 260, farm: () => 'none',
  sizes: { [Z.Urban]: [3.2e5, 1.6e4], [Z.OldRes]: [3e5, 1.3e4], [Z.Estate]: [4e5, 3.4e4], [Z.Unfinished]: [4e5, 3.4e4], [Z.Industry]: [5e5, 5.4e4], [Z.Village]: [6e5, 2.8e4], [Z.Wild]: [7e5, 2.4e5], [Z.Place]: [3.4e5, 1.7e4] },
  places, place: at,
});
export const haibei: SiteDef = { id: 'haibei', siteKey: SITE, bounds: BOX, top: 150, changesAt: [...new Set([...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => l.from ? [l.from] : [])])].sort((a, b) => a - b), patches: [digPatch], open,
  smoke: [{ at: [[-250, -500, 150], [150, -600, 150], [420, -420, 150], [300, -180, 150], [60, -260, 150], [-120, -330, 150]], from: T.drop, to: 795, black: true }, { at: [[320, -120, 150], [40, -480, 150]], from: 795, to: 798 }] };
