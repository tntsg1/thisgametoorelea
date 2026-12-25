// 南部海域各座岛上的城的生成：街、街坊、人行道、街上的人、城外的菜地、炸平又重建的一片。规划（切分、排序、每块地盖什么）由各岛的 plan.ts 给，房子见 ../beidao/homes.ts。
import { M } from '../../city.ts';
import { rng } from '../../../../shared/noise.ts';
import { inside, obb, sdPoly, type Box, type Cut, type P } from '../../poly.ts';
import { life } from '../../life.ts';
import { RoadCls } from '../../site.ts';
import { digger, junk, laundry, tent } from '../../north/kit.ts';
import { ang, cabins, civicLot, wareLot, type Front } from '../luoye/town.ts';
import { celled } from '../cells.ts';
import { blaze, slim } from '../luoye/lib.ts';
import { lineD } from '../luoye/plan.ts';
import { span, type Net } from '../haiya1/town.ts';
import { convoy } from '../xizhou/lib.ts';
import { join, reach, works } from '../xizhou/dawn.ts';
import { sidewalk, strollers } from '../xizhou/shops.ts';
import { people } from '../xizhou/folk.ts';
import { parkLot } from '../shutiao/wood.ts';
import { garden, type Plant } from '../shutiao/flora.ts';
import { MC, Site, T as TT, jig, lampPost, mx, truck, type RGB } from '../haiya1/lib.ts';
import type { Era, Place } from '../../kit.ts';
import { build, WALL, type Sort } from '../beidao/homes.ts';
import type { Kind, Lot } from '../beidao/plan.ts';
import { crop, type Crop } from '../shutiao/fields.ts';

/** 平常、宵禁（街上没人）、正在打（炸平的一片在烧）、刚停战、到处是工地 */
export type Mood = 'calm' | 'curfew' | 'war' | 'ruin' | 'busy';
export interface TownPlan {
  id: string; CITY: P[]; /** 海滨大道和它的半宽 */ BIN: P[]; binW: number; /** 城往外长的几个章号 */ STAGES: readonly number[]; /** 样子会变的全部章号 */ chs: number[]; /** 城外菜地圈的宽度 */ FARMS: number; /** 单独做的几块地 */ SHUT: P[][]; seed: number;
  net(): { lots: Lot[]; cuts: Cut[] }; grown(ch: number): number; ordAt(x: number, z: number): number; kindOf(l: Lot): Kind; /** 热闹的程度 0–1 */ busyAt(x: number, z: number): number; binD(x: number, z: number): number; /** 离炸平的一片多远，里面是负数 */ hitD(x: number, z: number): number;
  /** 自己盖的街坊（叠起来的房子、工厂）：盖了就返回 true */ lot?(e: Era, l: Lot, ch: number, o: { lit: number; open: number; busy: number; sec: boolean }): boolean;
  mood(ch: number): Mood; /** 这一章比平时高几层 */ up?(ch: number, h: number): number; /** 重建时换一种楼 */ redo?(sort: Sort, h: number, t: number, ch: number): Sort | undefined;
}
const CROPS: Crop[] = ['veg', 'banana', 'veg', 'coco', 'veg', 'mango', 'cane'];
const PAVE: RGB = mx(MC.concrete, MC.sand, .3, .9), ASH: RGB = mx(MC.graphite, MC.concrete, .5, .8);
interface Plan { out: Lot[]; on: { l: Lot; b: Box }[]; roads: { p: P[]; hw: number; h0: number; h1: number; n: Net; k: number }[]; stage: number; R: number }
/** 炸平的街坊：几堵没倒的墙、一堆堆碎砖。old 是停战以后清过的 */
function flattened(e: Era, l: Lot, old: boolean, sec: boolean): void {
  const r = rng(l.seed * 5 + 774), o = obb(l.p), S = new Site(e, l.c, ang(l)), at = (): P | undefined => { for (let i = 0; i < 6; i++) { const s = (r() * 2 - 1) * o.a, t = (r() * 2 - 1) * o.b, w = S.w(s, t); if (sdPoly(l.p, w[0], w[1]) < -5) return [s, t]; } return; }; e.areas.push({ p: l.p, c: jig(ASH, .85 + r() * .3), a: .82 }); const n = Math.round(l.A / (old ? 900 : 480));
  for (let i = 0; i < n; i++) { const q = at(); if (!q) continue; const k = r(), c = jig(mx(WALL[Math.floor(r() * 7)], MC.graphite, .4), .8 + r() * .2); if (k < .6) S.bld(q[0], q[1], 4 + r() * 6, 3 + r() * 4, 1.2 + r() * 3, M.Rubble, 'plain', 'rubble', mx(MC.concrete, MC.graphite, .3, .8 + r() * .25), { wear: 1, green: 0, soot: .4, tag: 'hit' }, r() * 3); else if (k < .86) S.bld(q[0], q[1], 5 + r() * 5, 4 + r() * 2, 6 + r() * 9, M.Frame, 'frame', 'concrete_worn', c, { keep: .35 + r() * .3, wear: 1, green: 0, soot: .6, tag: 'hit' }, Math.floor(r() * 2) * 1.57); else S.bld(q[0], q[1], 5 + r() * 6, .3, 3 + r() * 4, M.Box, 'flatOld', 'plaster', c, { keep: .5, wear: 1, green: 0, soot: .7, tag: 'hit' }, Math.floor(r() * 2) * 1.57); }
  if (!old) { if (r() < .3) { const q = at(); if (q) S.put(q[0], q[1], 0, 4, 1, p => blaze(p, 2.6, 4, l.seed)); } } else { if (r() < .34) { const q = at(); if (q) { S.put(q[0], q[1], r() * 6, 6, 1, p => digger(p, { seed: l.seed, slew: r() })); S.put(q[0] + 9, q[1], r() * 6, 5, 1, p => truck(p, { load: 'none', c: TT.olive, seed: l.seed })); if (sec) people(S, [[q[0], q[1] + 6, 5, 7, 'worker']], l.seed); } } else if (r() < .3) { const q = at(); if (q) { for (let i = 0; i < 6; i++) S.put(q[0] + (i % 3 - 1) * 7, q[1] + (i > 2 ? 4.4 : -4.4), i > 2 ? Math.PI : 0, 4, 1, p => tent(p, { w: 2.5, d: 2.16, h: 3, c: i % 2 ? TT.tarp : TT.olive, seed: i })); if (sec) { people(S, [[q[0], q[1], 8, 8, 'civ']], l.seed); S.put(q[0] + 12, q[1], 0, 3, 3, p => laundry(p, 5, l.seed)); } } } if (sec) S.put(o.a * .3, o.b * .2, 0, 4, 3, p => junk(p, 3, l.seed)); }
}
/** 南部海域各座岛上的城：给一份规划，排出街、楼、人行道、菜地和街上的人。北岛、沙洲岛、安乐岛、巴威岛共用 */
export function townOf(C: TownPlan): Place[] {
let last: { ch: number; q: Plan } | undefined; const { BIN, binD, hitD, ordAt, grown, busyAt, kindOf, FARMS } = C;
function lay(ch: number): Plan {
  if (last?.ch === ch) return last.q; const { lots, cuts } = C.net(), R = grown(ch), on = lots.filter(l => l.ord < R), stage = C.STAGES.filter(c => c <= ch).length - 1;
  const roads = join(reach(cuts, on), [[BIN, C.binW]], 14).map(c => { const a = c.p[0], b = c.p[c.p.length - 1]; return { p: c.p, hw: c.hw, h0: c.h0, h1: c.h1, n: span(c.p, c.hw), k: Math.abs(Math.round(a[0] * 3 + a[1] * 7 + (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 1 : 0))) & 1023 }; });
  const q = { out: lots.filter(l => l.ord >= R && l.ord < R + FARMS), on: on.map(l => ({ l, b: { x0: Math.min(...l.p.map(q => q[0])), x1: Math.max(...l.p.map(q => q[0])), z0: Math.min(...l.p.map(q => q[1])), z1: Math.max(...l.p.map(q => q[1])) } })), roads, stage, R }; last = { ch, q }; return q;
}
function town(ch: number, e: Era, sec?: Box): void {
  const M0 = 100, { on: all, roads: every, R } = lay(ch), near = (b: Box) => !sec || b.x1 > sec.x0 - M0 && b.x0 < sec.x1 + M0 && b.z1 > sec.z0 - M0 && b.z0 < sec.z1 + M0, on = all.filter(q => near(q.b)).map(q => q.l), roads = every.filter(c => near(c.n)); if (!on.length && !roads.length) return;
  const mood = C.mood(ch), curfew = mood === 'curfew', war = mood === 'war', ruin = mood === 'ruin', busy = mood === 'busy', lit = curfew ? .13 : war ? .02 : ruin ? .3 : .72, open = curfew ? .1 : war ? 0 : ruin ? .35 : busy ? .75 : .8, crowd = curfew || war ? 0 : ruin ? .8 : busy ? 2.2 : 1.9;
  const over = (own: P[]) => (x: number, z: number) => roads.some(({ n: q }) => q.p !== own && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && lineD(q.p, x, z) < q.hw + .6) || own !== BIN && binD(x, z) < 8;
  for (const c of roads) {
    const a = c.p[0], b = c.p[c.p.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], hit = war && hitD(mid[0], mid[1]) < 0; e.streets.push({ p: c.p, hw: c.hw, h0: c.h0, h1: c.h1, cls: hit ? RoadCls.Lane : c.hw > 10 ? RoadCls.Art : c.hw > 4 ? RoadCls.St : RoadCls.New, seed: c.k, ruin: hit ? .7 : 0, lamps: !hit && c.hw > 3.3 && !curfew && !war });
    if (!hit) slim(e, () => sidewalk(e, c.p, c.hw, c.h0, c.h1, over(c.p)), 3); if (sec && crowd) slim(e, () => strollers(e, c.p, c.hw + 2.6, (x, z) => busyAt(x, z) * crowd, c.k * 3, over(c.p)));
    if (c.hw > 7.5 && L > 90 && !war && !curfew) convoy(e, c.p, ruin ? 170 : 74, c.hw * .42, c.k, { lights: true }); if (L < 60 || hit) continue; const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
    if (c.hw > 3.3 && !sec) { const G: Plant[] = [], step = c.hw > 10 ? 10 : 15; for (let d = 12, i = 0; d < L - 10; d += step, i++) for (const f of c.hw > 6 ? [-1, 1] : [i % 2 ? 1 : -1]) { const t = d / L, x = a[0] + (b[0] - a[0]) * t + nx * (c.hw + 1.8) * f, z = a[1] + (b[1] - a[1]) * t + nz * (c.hw + 1.8) * f; if (over(c.p)(x, z)) continue; if (c.hw > 6 && i % 3 === 1) new Site(e, [x, z], Math.atan2(b[1] - a[1], b[0] - a[0]) + (f > 0 ? -Math.PI / 2 : Math.PI / 2)).put(0, 0, 0, 1.6, 2, p => lampPost(p, 8.5, !war && !curfew)); else G.push([x, z, c.hw > 10 || c.k % 3 === 0 ? 0 : 2, (c.k + i * 7) & 1023]); } for (let i = 0; i < G.length; i += 12) garden(e, G.slice(i, i + 12), 1); }
  }
  if (!sec) for (const l of on) if (kindOf(l) !== 'park') e.areas.push({ p: l.p.map(([x, z]): P => { const L = Math.hypot(x - l.c[0], z - l.c[1]) || 1; return [x + (x - l.c[0]) / L * 6, z + (z - l.c[1]) / L * 6]; }), c: PAVE, a: .74 });
  /* 城外的菜地、果园：城长到哪儿就占到哪儿 */ for (const l of lay(ch).out) { if (hitD(l.c[0], l.c[1]) < 0 && (war || ruin || busy) || sec && (Math.abs(l.c[0] - (sec.x0 + sec.x1) / 2) > 420 || Math.abs(l.c[1] - (sec.z0 + sec.z1) / 2) > 420)) continue; const o = obb(l.p), k = l.seed * 5923 % 997 / 997; if (k > .9) { build(e, l, 'villa', { lit, open }); continue; } if (l.A > 2600) crop(e, { p: l.p, c: l.c, ux: o.ux, uz: o.uz, a: o.a, b: o.b, k: CROPS[Math.floor(k / .9 * CROPS.length)], seed: l.seed }); }
  let n = 0; const fr: Front[] = [], own: Lot[] = []; for (const l of on) {
    if (!(++n & 63)) e.pack(); const k = kindOf(l), h = hitD(l.c[0], l.c[1]), B = busyAt(l.c[0], l.c[1]), t = (l.seed * 5923 % 997) / 997, born = C.STAGES.findIndex(c => l.ord < grown(c)), fresh = born > 0 && C.STAGES[born] === C.STAGES.filter(c => c <= ch).pop();
    if (h < 0 && (war || ruin)) { own.push(l); flattened(e, l, ruin, !!sec); continue; }
    if (C.lot?.(e, l, ch, { lit, open, busy: B, sec: !!sec })) { own.push(l); continue; }
    if (busy && (h < 0 || fresh) && t < .72) { own.push(l); if (t < .46) works(e, l, k === 'office' ? 8 : 5, 1); else cabins(e, l, 3); continue; }
    if (k === 'park') { own.push(l); parkLot(e, l, false); continue; } if (k === 'civic') { own.push(l); const i0 = e.items.length; civicLot(e, l, 0, fr); if (curfew || war) e.items.length = i0; continue; } if (k === 'ware') { wareLot(e, l, false, curfew || war ? .1 : B); continue; }
    const sort: Sort = k === 'garden' ? 'villa' : k; build(e, l, C.redo?.(sort, h, t, ch) ?? sort, { lit, open: open * (.45 + .55 * B), up: C.up?.(ch, h) ?? 0, torn: (war || ruin) && h < 170 ? (1 - h / 170) * (ruin ? .7 : 1) : 0 });
  }
  for (const b of e.blds) if (b.tag !== 'hit') { if (b.green > .05) b.green = .04; if (b.wear > .5) b.wear = .4; if (b.lit > lit) b.lit = lit; }
  if (sec || !crowd) { /* 停着的车、摊子、井盖这些小件 */ } if (crowd) { const Q = own.map(l => ({ l, R: Math.sqrt(l.A) * 1.3 })); slim(e, () => life(e, { seed: C.seed, busy: (x, z) => ordAt(x, z) < R + 30 && sdPoly(C.CITY, x, z) < -4 ? busyAt(x, z) * (ruin ? .4 : .85) : 0, keep: (x, z) => C.SHUT.some(s => sdPoly(s, x, z) < 8) || Q.some(q => Math.abs(q.l.c[0] - x) < q.R && Math.abs(q.l.c[1] - z) < q.R && inside(q.l.p, x, z)), cars: ruin ? .12 : .34, yards: .2, trees: .05 })); }
}
return [celled(C.id, C.CITY, C.chs, 1, town, () => { last = undefined; })];
}
