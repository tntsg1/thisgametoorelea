// 卫府城的街坊。各章共用一套切分（plan.ts 的 net），同一块地能看着它从帐篷、板房、工地长成楼。
// 依据：752 定名；764 五万人；907 年移民从无到有建起来的城，十七万人，干净整齐的楼沿着笔直的街，每个街区、每条街的样子都不一样；沿公路和铁路往外还有一片片新区（910）。800、860 两个阶段的大小和每块地造什么是推测。
import type { Era, Place } from '../../kit.ts';
import { inside, type Box, type P } from '../../poly.ts';
import { life } from '../../life.ts';
import { RoadCls } from '../../site.ts';
import { lampPost } from '../../north/kit.ts';
import { cabins, civicLot, flatLot, huts, millLot, parkLot, rowLot, wareLot, yardLot, type Front } from '../luoye/town.ts';
import { celled } from '../cells.ts';
import { homeLot } from '../haiya1/homes.ts';
import { span, type Net } from '../haiya1/town.ts';
import { slim } from '../luoye/lib.ts';
import { lineD } from '../luoye/plan.ts';
import { convoy } from '../xizhou/lib.ts';
import { join, reach, works } from '../xizhou/dawn.ts';
import { shops, sidewalk, strollers } from '../xizhou/shops.ts';
import { HUE, MC, Site, jig, mx, neat, type RGB } from '../haiya1/lib.ts';
import { rowTrees } from '../yongdong/lib.ts';
import { CITY, KUN, LOT, STAGES, T, boxD, grown, kindOf, kunD, mainD, midD, net, ordAt, sdPoly, type Lot } from './plan.ts';

const YARD: RGB = mx(MC.soil, MC.sand, .42, .9), PAVE: RGB = mx(MC.concrete, MC.sand, .22, .9), pick = (l: Lot, k: number) => (l.seed * k % 997) / 997, boxOf = (p: P[]): Box => ({ x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) });
/** 昆镇、站前大道和市中心最热闹 */
const busy = (x: number, z: number): number => Math.max(.12, Math.min(1, 1.1 - Math.min(mainD(x, z) / 420, midD(x, z) / 900, Math.max(0, kunD(x, z)) / 380)));
interface Plan { on: { l: Lot; b: Box }[]; roads: { p: P[]; hw: number; h0: number; h1: number; n: Net; dirt: boolean; k: number }[]; stage: number; R: number }
let last: { ch: number; q: Plan } | undefined;
function lay(ch: number): Plan {
  if (last?.ch === ch) return last.q; const { lots, cuts } = net(), R = grown(ch), on = lots.filter(l => l.ord < R), stage = STAGES.filter(c => c <= ch).length - 1;
  const roads = join(reach(cuts, on), [], 10.5).map(c => { const a = c.p[0], b = c.p[c.p.length - 1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, main = c.hw > 6.5, dirt = ch < T.late && !main && (ch < T.grow || ordAt(x, z) > R - 180), hw = main ? ch < T.late ? c.hw * .6 : c.hw : dirt ? Math.min(3, c.hw * .7) : c.hw; return { p: c.p, hw, h0: c.h0, h1: c.h1, n: span(c.p, hw), dirt, k: Math.abs(Math.round(a[0] * 3 + a[1] * 7 + (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 1 : 0))) & 1023 }; });
  const q = { on: on.map(l => ({ l, b: boxOf(l.p) })), roads, stage, R }; last = { ch, q }; return q;
}
/** 一条街一种树、一种间距（910：每条街的样子都不一样） */
const TREES: [number, number][] = [[11, 9], [16, 7], [9, 5.5], [22, 11], [13, 8]];
function town(ch: number, e: Era, sec?: Box): void {
  if (ch < T.found) return; const M0 = 100, { on: all, roads: every, stage, R } = lay(ch), near = (b: Box) => !sec || b.x1 > sec.x0 - M0 && b.x0 < sec.x1 + M0 && b.z1 > sec.z0 - M0 && b.z0 < sec.z1 + M0, on = all.filter(q => near(q.b)).map(q => q.l), roads = every.filter(c => near(c.n)); if (!on.length && !roads.length) return;
  const big = ch >= T.big, city = ch >= T.city, lit = ch < T.late ? .55 : .74, over = (own: P[]) => (x: number, z: number) => roads.some(({ n: q }) => q.p !== own && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && lineD(q.p, x, z) < q.hw + .6) || boxD(KUN, x, z) < 1;
  for (const c of roads) {
    e.streets.push({ p: c.p, hw: c.hw, h0: c.h0, h1: c.h1, flat: c.dirt, cls: c.dirt ? RoadCls.Dirt : big && c.hw > 4 ? RoadCls.St : RoadCls.New, seed: c.k, ruin: 0, lamps: !c.dirt && c.hw > 3.4 }); if (c.dirt) { if (sec) slim(e, () => strollers(e, c.p, c.hw + .6, (x, z) => busy(x, z) * 1.2, c.k, over(c.p))); continue; }
    slim(e, () => sidewalk(e, c.p, c.hw, c.h0, c.h1, over(c.p)), 3); if (sec) slim(e, () => strollers(e, c.p, c.hw + 2.8, (x, z) => busy(x, z) * (city ? 2.6 : 1.8), c.k * 3, over(c.p)));
    const a = c.p[0], b = c.p[c.p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (c.hw > 6.5 && L > 90) convoy(e, c.p, city ? 62 : 110, c.hw * .42, c.k, { lights: true }); if (L < 60 || ch < T.late) continue; const [step, h] = TREES[c.k % TREES.length], nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, W = new Site(e, [0, 0], 0); if (c.hw > 3.4) for (const f of [-1, 1]) { const o = c.hw + 1.7, u = 14 / L, q = (t: number): P => [a[0] + (b[0] - a[0]) * t + nx * o * f, a[1] + (b[1] - a[1]) * t + nz * o * f]; rowTrees(W, q(u), q(1 - u), step * (city ? 1 : 1.3), c.k + f, h * (city ? 1 : .6)); }
    if (c.hw > 6.5 && !sec) for (let d = 20, i = 0; d < L - 12; d += 34, i++) { const f = i % 2 ? 1 : -1, t = d / L, x = a[0] + (b[0] - a[0]) * t + nx * (c.hw + 1.1) * f, z = a[1] + (b[1] - a[1]) * t + nz * (c.hw + 1.1) * f; new Site(e, [x, z], Math.atan2(b[1] - a[1], b[0] - a[0]) + (f > 0 ? -Math.PI / 2 : Math.PI / 2)).put(0, 0, 0, 1.6, 1, p => lampPost(p, 9, true)); }
  }
  /* 街坊和路之间铺过或踩实的边，先垫在最下面 */ if (!sec) for (const l of on) if (kindOf(l) !== 'park') e.areas.push({ p: l.p.map(([x, z]): P => { const L = Math.hypot(x - l.c[0], z - l.c[1]) || 1; return [x + (x - l.c[0]) / L * 7, z + (z - l.c[1]) / L * 7]; }), c: big ? PAVE : YARD, a: .72 });
  let n = 0; const fr: Front[] = [], shut: Lot[] = []; for (const l of on) {
    if (!(++n & 63)) { neat(e, .08); e.pack(); } const k = kindOf(l), born = STAGES.findIndex(c => l.ord < grown(c)), age = stage - born, t = pick(l, 5923), B = busy(l.c[0], l.c[1]), raw = (f: () => void) => { shut.push(l); f(); };
    if (k === 'ware') { wareLot(e, l, false, B); continue; } if (k === 'yard') { yardLot(e, l, B); continue; } if (k === 'works') { if (age > 0 || city) millLot(e, l, B); else raw(() => works(e, l, 2, stage)); continue; }
    /* 五万人刚来的时候，多半住帐篷和板房（764） */ if (stage < 2) { if (stage && age && k === 'inn') { rowLot(e, l, 2, fr, true); continue; } if (stage && age && t < .5) { flatLot(e, l, 3, 4, fr); continue; } raw(() => t < .34 ? cabins(e, l, stage ? 3 : 2) : t < .5 ? works(e, l, 4, stage) : t < .58 ? yardLot(e, l, .6) : huts(e, l, stage ? .9 : .6, l.seed & 7)); continue; }
    if (!age && !city && k !== 'park' && k !== 'civic') { if (t < .2) { raw(() => works(e, l, k === 'core' ? 7 : 4, stage)); continue; } if (t < .42) { raw(() => cabins(e, l, 3)); continue; } }
    if (k === 'park') parkLot(e, l); else if (k === 'civic') civicLot(e, l, city ? 9999 : 0, fr); else if (k === 'inn') rowLot(e, l, city ? 3 : 2, fr, true); else if (k === 'core') flatLot(e, l, city ? 6 : 4, city ? 13 : 7, fr); else if (k === 'panel') flatLot(e, l, city ? 5 : 4, city ? 8 : 5, fr); else if (k === 'home') homeLot(e, l, 2, city ? 4 : 3, lit, fr, 0); else rowLot(e, l, city ? 3 : 2, fr, B > .45);
  }
  if (ch >= T.grow) slim(e, () => { for (const [l, b] of fr) shops(e, l.p, b, (l.seed + Math.abs(Math.round(b.x))) & 65000, Math.max(.2, busy(b.x, b.z) * (big ? 1 : .7))); }, 2); for (const b of e.blds) b.lit = Math.min(b.lit, lit); neat(e, .08);
  const Q = shut.map(l => ({ l, R: Math.sqrt(l.A) * 1.3 })), own = [KUN, ...Object.values(LOT)]; slim(e, () => life(e, { seed: 907, busy: (x, z) => ordAt(x, z) < R + 30 && sdPoly(CITY, x, z) < -4 ? busy(x, z) * .85 : 0, keep: (x, z) => own.some(s => boxD(s, x, z) < 8) || Q.some(q => Math.abs(q.l.c[0] - x) < q.R && Math.abs(q.l.c[1] - z) < q.R && inside(q.l.p, x, z)), cars: big ? .4 : .2, yards: .3, trees: big ? .3 : .1 })); neat(e, .08); void jig; void HUE;
}
export const towns: Place[] = [celled('wf:town', CITY, STAGES, T.found, town, () => { last = undefined; })];
