// 清泉市。规划在 ../../plan.ts，地形在 ../../terrain.ts，手工场地在 ../../places.ts（以后搬进本目录）。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { alive, ruined } from './core/index.ts';
import { heightAt, hiveAt } from './height.ts';
import { M } from '../../city.ts';
import { garageHole } from '../../home/cut_g.ts';
import { ECO_O } from '../../north/polys.ts';
import { places } from '../../places.ts';
import { CENTER, LINES, RAIL, REGION, REGION_BOUNDS, SITE, Z, beltAt, dense, farmed, placeAt, wildness, zoneAt } from '../../plan.ts';
import { C as MC, mx } from '../../pal.ts';
import { css, strokes } from '../../paper.ts';
import { offsetLine, type P } from '../../poly.ts';
import { RoadCls, cutBy, type Site, type SiteDef } from '../../site.ts';
import { craterR, creekD, extra, ground, groundOld, lakeD, plain, regionW, riverD } from '../../terrain.ts';
import './new/forms.ts';
import { canals, landmark } from './new/landmark.ts';
import { quarter, remains } from './new/fit.ts';
import { kindAt } from './new/plan.ts';
import { oldAt, olds } from './old/index.ts';
import { BROOK_END, sunCap } from './old/plan.ts';
import { basin, carpet, crater, water } from './paint.ts';

/** 整块由新城的规划来盖的大街区。中心落在巨石城这样的场地里的不算，落在样板街区里的算：楼让开样板 */ const big = (x: number, z: number) => !!kindAt(x, z) && (placeAt(x, z) ?? 'qq_core') === 'qq_core';
const away = (x: number, z: number) => Math.hypot(x - CENTER[0], z - CENTER[1]);
/** 后来的场地，加上市中心样板的废墟 */ const all = [...places, ruined];
const site: Site = {
  center: CENTER, weight: regionW, ground, plain, lake: lakeD, river: riverD, creek: creekD,
  region: REGION, lines: LINES, rail: RAIL,
  split() { // 先沿南北主轴切开，再按环线从外到内切，最后是其余干道
    const by = (id: string) => LINES.find(l => l.id === id)!, axis: P[] = [...by('north').pts.slice().reverse(), ...by('changling').pts.slice().reverse(), [60, 18000], ...by('south').pts];
    let ps = cutBy([{ p: REGION, e: REGION.map(() => 0) }], { id: 'axis', pts: axis, hw: 24, cls: RoadCls.Exp, raw: true }); for (const id of ['ring5', 'ring4', 'ring3', 'ring2', 'ring1', 'ring0']) ps = cutBy(ps, by(id));
    for (const l of LINES) if (!l.closed && !['north', 'changling', 'south', 'parkroad'].includes(l.id)) ps = cutBy(ps, l); return ps;
  },
  buried: (x, z) => { const d = away(x, z); return d < 2300 && d < craterR(Math.atan2(z - CENTER[1], x - CENTER[0])) * 1.3; },
  cutLine: (l, x, z) => l.cls === RoadCls.Art && away(x, z) < 1750, keepOut: (x, z, m) => away(x, z) < craterR(Math.atan2(z - CENTER[1], x - CENTER[0])) + m,
  zone: zoneAt, dense, wild: wildness, belt: beltAt, height: heightAt, hive: hiveAt,
  // 北郊几乎未受战略武器直接打击（31），越往市中心毁得越重
  // 东区（646、648）：保护园一带的旧高楼由黏菌一栋栋修起来。先从离巨蛋近的开始、膜从楼脚往上包、修过的不再缺顶，是推测
  turn: { b: { x0: ECO_O[0] - 2300, z0: ECO_O[1] - 2300, x1: ECO_O[0] + 2300, z1: ECO_O[1] + 2300 }, from: 646, run(q) {
    const d = Math.hypot(q.x - ECO_O[0], q.z - ECO_O[1]) / 2300, k = (q.seed * 7919 & 1023) / 1023; if (q.h < 36 || q.fallen || q.m === M.Rubble || d > 1 || k > .72 * (1 - d * d)) return;
    const v = (q.seed * 104729 & 255) / 255; q.hive = Math.max(q.hive, .16 + .2 * v); q.keep = Math.min(1, q.keep + (1 - q.keep) * (.6 + .4 * v)); q.lean = 0; q.wear *= .55; q.soot = 0; q.green *= .7; } },
  ruin(x, z, wild) { const d = away(x, z); return clamp(.3 + wild * .3 + (1 - smooth(3500, 12000, d)) * .3 + noise2(x / 700, z / 700, 91) * .22 + hiveAt(x, z) * .2 - (d > 16000 ? .1 : 0), .1, 1); },
  // 没人管的街，标线只剩断续的残痕。曙光城的路是新修的，或损毁写 0，不受影响
  marks: (x, z) => clamp(.34 + .24 * noise2(x / 640, z / 640, 93)),
  farm: (x, z, ch) => z < -1500 && x < 0 && ch < 200 ? 'none' : farmed(x, z) ? 'crop' : 'idle',
  /** 四环以内还是战前那套大街区，楼各自坏在原地 */ mono: big, quarter: remains,
  places: all, place: placeAt, pits: [garageHole()], under: crater, water, over(g, v) { basin(g, v); carpet(g, v); }, far: carpet,
};
/** 战争开始以前的城。同一套环线、干道和街区，没有弹坑、菌毯、积水和后来的场地，楼都是好的、亮着灯。街面和周围楼的样子照现在的规划往回推，是推测 */
/** 战前五条绿谷：草坡、两道白堤、当中一条运河 */
let cut: P[][] | undefined;
const valleys = (g: Parameters<NonNullable<Site['over']>>[0]): void => { cut ??= canals(); for (const l of cut) { strokes(g, [l], 330, css(mx(MC.olive, MC.straw, .16, .95))); strokes(g, [l], 96, css(MC.ceramic)); strokes(g, [l], 80, css(mx(MC.vaultBlue, MC.graphite, .35, .8))); for (const e of [-118, 118]) strokes(g, [offsetLine(l, e)], 7, css(MC.ceramic)); } };
const PAST = -1, past: Site = { ...site,  lines: LINES.filter(l => l.id !== 'beite_n' && l.id !== 'brown').map(l => ({ ...l, ruin: 0 })), rail: RAIL.map(l => ({ ...l, ruin: 0 })), ground: groundOld, zone: (x, z) => oldAt(x, z) ? Z.Place : zoneAt(x, z, true), wild: () => .04, hive: () => 0, ruin: () => 0, worn: () => 0, marks: () => 1, creek: (x, z) => z > BROOK_END ? 999 : creekD(x, z), buried: undefined, cutLine: undefined, keepOut: () => false, turn: undefined, fresh: true, farm: () => 'crop', mono: big, quarter, places: [alive, landmark, ...olds], place: (x, z, m = 0) => placeAt(x, z, m) === 'qq_core' ? 'qq_core' : oldAt(x, z, m), height: (...a) => Math.min(heightAt(...a), sunCap(a[0], a[1])), pits: [], under: undefined, over: g => valleys(g), far: g => valleys(g) };
export const qingquan: SiteDef = { id: 'qingquan', siteKey: SITE, bounds: REGION_BOUNDS, top: 1700, changesAt: [...new Set([200, 213, 242, 286, 415, 640, 660, ...places.flatMap(p => p.changesAt), PAST])].sort((a, b) => a - b), patches: extra, open: () => site, past: { until: PAST, open: () => past } };
