// 薯条港的街坊。切分各章共用（plan.ts 的 net）：717 是带小院的木屋，753 起换成三层小洋房，之后一圈圈往外长。
import { place, type Built, type Era, type Item, type Place } from '../../kit.ts';
import { inside, type Box, type P } from '../../poly.ts';
import { Recs } from '../../recs.ts';
import { life } from '../../life.ts';
import { RoadCls } from '../../site.ts';
import { lampPost } from '../../north/kit.ts';
import { civicLot, type Front } from '../luoye/town.ts';
import { slim } from '../luoye/lib.ts';
import { lineD } from '../luoye/plan.ts';
import { convoy } from '../xizhou/lib.ts';
import { join, reach, works } from '../xizhou/dawn.ts';
import { shops, sidewalk, strollers } from '../xizhou/shops.ts';
import { Site, neat, rng } from '../haiya1/lib.ts';
import { garden, palm, type Plant } from './flora.ts';
import { LAWN, MUD, PAVE, barLot, yangLot } from './homes.ts';
import { parkLot, woodLot } from './wood.ts';
import { AVE, BEI, CITY, HAI, HAIW, LOT, SHOP, STAGES, T, aveD, beach, beiD, grown, haiD, kindOf, net, ordAt, sdPoly, seaward, shopD, type Lot } from './plan.ts';

const R0 = (l: Lot) => ((l.seed * 5923) % 997) / 997;
interface Net { p: P[]; hw: number; x0: number; x1: number; z0: number; z1: number }
const span = (p: P[], hw: number): Net => ({ p, hw, x0: Math.min(...p.map(q => q[0])) - hw, x1: Math.max(...p.map(q => q[0])) + hw, z0: Math.min(...p.map(q => q[1])) - hw, z1: Math.max(...p.map(q => q[1])) + hw });
let kept: { ch: number; q: ReturnType<typeof layout> } | undefined; const planOf = (ch: number) => (kept?.ch === ch ? kept : kept = { ch, q: layout(ch) }).q;
/** 大街和出城的路只铺到长到的地方 */
const till = (l: P[], R: number): P[] => l.filter(p => ordAt(p[0], p[1]) < R + 130);
function layout(ch: number) {
  const { lots, cuts } = net(), stage = STAGES.filter(c => c <= ch).length - 1, R = grown(ch), born = (l: Lot) => STAGES.findIndex(c => l.ord < grown(c)), city = ch >= T.city, on = lots.filter(l => l.ord < R), hwOf = (c: { hw: number }) => city ? Math.min(c.hw, 5.4) : Math.min(2.8, c.hw * .62);
  const big: [P[], number][] = city ? [[HAI, HAIW], [AVE, 7], [BEI, 5]] : [[HAI, 2.6], [AVE, 2.8]], roads = join(reach(cuts, on), big).map(c => ({ ...c, n: span(c.p, hwOf(c)) }));
  return { on: on.map(l => ({ l, x0: Math.min(...l.p.map(q => q[0])), x1: Math.max(...l.p.map(q => q[0])), z0: Math.min(...l.p.map(q => q[1])), z1: Math.max(...l.p.map(q => q[1])) })), roads, wide: big.map(([p, h]) => span(p, h)), hwOf, stage, R, born, city };
}
/** 老码头、商业街、沿海大街最热闹 */
export const busyAt = (x: number, z: number, ch: number): number => Math.max(.1, Math.min(1, (ch < T.city ? .8 : 1.05) - Math.min(aveD(x, z) / 520, shopD(x, z) / 460, haiD(x, z) / 420 + Math.abs(x + 50) / 3600, .1 + beiD(x, z) / 520, Math.hypot(x + 60, z - 60) / 900)));
/** sec 给了就只算这一格里的小件（近处才画的），楼和街也只排这一格周围的 */
function town(ch: number, e: Era, sec?: Box): void {
  if (ch < T.town) return; const M0 = 100, { on: on0, roads: roads0, wide, hwOf, stage, R, born, city } = planOf(ch), near = (q: Box) => !sec || q.x1 > sec.x0 - M0 && q.x0 < sec.x1 + M0 && q.z1 > sec.z0 - M0 && q.z0 < sec.z1 + M0, on = on0.filter(near).map(q => q.l), roads = roads0.filter(c => near(c.n)), lit = city ? .74 : .5; if (!on.length || !roads.length) return;
  const nets = [...roads.map(c => c.n), ...wide], over = (own: P[]) => (x: number, z: number) => nets.some(q => q.p !== own && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && lineD(q.p, x, z) < q.hw + .6), crowd = (x: number, z: number) => busyAt(x, z, ch) * (city ? 2.6 : 1.4);
  for (const c of roads) { const a = c.p[0], b = c.p[c.p.length - 1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, hw = hwOf(c), edge = ordAt(x, z) > R - 140, sd = Math.abs(Math.round(x + z)) & 1023, flat = !city; e.streets.push({ p: c.p, hw, h0: c.h0, h1: c.h1, flat, cls: flat ? RoadCls.Dirt : edge || hw < 3.6 ? RoadCls.New : RoadCls.St, seed: sd, ruin: 0, lamps: city && !edge && hw > 3.4 }); if (city && !edge && hw > 3.4) slim(e, () => sidewalk(e, c.p, hw, c.h0, c.h1, over(c.p)), 3); if (sec) slim(e, () => strollers(e, c.p, hw + (city ? 2.4 : .4), crowd, sd * 3, over(c.p))); }
  if (city && !sec) for (const c of roads) { /* 行道树：两边错开，棕榈和阔叶树混着 */ const G: Plant[] = [], hw = hwOf(c); let d = 9; for (let j = 1, u0 = 0; j < c.p.length; j++) { const a = c.p[j - 1], b = c.p[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (; d < u0 + L; d += 13) { const u = d - u0, s = Math.round(d / 13) % 2 ? 1 : -1, x = a[0] + ux * u - uz * (hw + 2.1) * s, z = a[1] + uz * u + ux * (hw + 2.1) * s, sd = Math.abs(Math.round(x * 3 + z * 7)) & 1023; if (sd % 7 === 0 || over(c.p)(x, z)) continue; G.push([x, z, sd % 5 < 2 ? 0 : 2, sd]); } u0 += L; } garden(e, G, 1); }
  if (city) for (const [l, hw, sd] of [[till(HAI, R), HAIW, 91], [AVE, 7, 92], [till(BEI.slice(1), R), 5, 93]] as [P[], number, number][]) { if (l.length < 3) continue; slim(e, () => sidewalk(e, l, hw, 0, 0, over(l)), 3); if (sec) slim(e, () => strollers(e, l, hw + 2.6, crowd, sd, over(l))); convoy(e, l, sd === 91 ? 88 : 70, hw * .45, sd, { lights: true }); }
  /* 街坊和路之间：早年是踩实的土，后来铺了砖或者种了草 */ if (!sec) { const wide1 = (q: P[], c: P, d: number): P[] => q.map(([x, z]) => { const L = Math.hypot(x - c[0], z - c[1]) || 1; return [x + (x - c[0]) / L * d, z + (z - c[1]) / L * d]; }); for (const l of on) { const k = kindOf(l); if (k === 'park') continue; e.areas.push({ p: wide1(l.p, l.c, city ? 5 : 8), c: city ? k === 'yard' || k === 'home' ? LAWN : PAVE : MUD, a: city ? .75 : .55 }); } }
  let n = 0; const fr: Front[] = [], shut: Lot[] = []; for (const l of on) {
    if (!(++n & 63)) { neat(e, .1); e.pack(); } const k = kindOf(l), age = stage - born(l), t = R0(l), B = busyAt(l.c[0], l.c[1], ch), late = ch >= T.big ? .16 : 0;
    if (!city) { if (k === 'park') { shut.push(l); parkLot(e, l, true); continue; } shut.push(l); woodLot(e, l, k, B, lit); continue; }
    if (!age && ch < T.farm && k !== 'bar' && k !== 'park' && t < .14) { shut.push(l); if (t < .06) woodLot(e, l, 'yard', B, lit); else works(e, l, 3, stage); continue; } /* 正在往外盖的那一圈 */
    if (k === 'bar') { shut.push(l); barLot(e, l, seaward(l.c[0], l.c[1]), { lit, busy: Math.max(.5, 1 - Math.abs(l.c[0] + 60) / 2400), fl: 3 }); } else if (k === 'park') { shut.push(l); parkLot(e, l, false); } else if (k === 'civic') civicLot(e, l, 0, fr); else yangLot(e, l, { kind: k, lit, busy: B, fl: 3, late: k === 'shop' ? late * 1.6 : late * .5 });
  }
  slim(e, () => { for (const [l, b] of fr) shops(e, l.p, b, (l.seed + Math.abs(Math.round(b.x))) & 65000, busyAt(b.x, b.z, ch) * .5); }, 2); neat(e, .1);
  if (city && !sec) { /* 沿海大街临海一侧的棕榈和路灯，市政厅前那条大路两边也是 */ const R1 = R + 100, row = (l: P[], off: number, step: number, sides: number[], lamp: number) => { let d = 0, i = 0; for (let j = 1; j < l.length; j++) { const a = l[j - 1], b = l[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; while (i * step < d + L) { const u = i * step - d; for (const s of sides) { const x = a[0] + ux * u - uz * off * s, z = a[1] + uz * u + ux * off * s, sd = (i * 7 + s * 3 + 400) & 1023; if (ordAt(x, z) > R1 || over(l)(x, z)) continue; if (i % lamp === 1) new Site(e, [x, z], Math.atan2(uz, ux) + (s > 0 ? -Math.PI / 2 : Math.PI / 2)).put(0, 0, 0, 1.6, 1, p => lampPost(p, 7, true)); else new Site(e, [x, z], 0).put(0, 0, 0, 4, 1, p => palm(p, 8 + sd % 5, sd)); } i++; } d += L; } }; row(till(HAI, R), HAIW + 3.2, 11, [1], 3); row(AVE, 9.6, 11, [1, -1], 3); }
  const Q = shut.map(l => ({ l, R: Math.sqrt(l.A) * 1.3 })), closed = Object.values(LOT); slim(e, () => life(e, { seed: 753, busy: (x, z) => ordAt(x, z) < R + 30 && beach(x, z) > 100 ? busyAt(x, z, ch) * (city ? .75 : .8) : 0, keep: (x, z) => closed.some(s => sdPoly(s, x, z) < 10) || Q.some(q => Math.abs(q.l.c[0] - x) < q.R && Math.abs(q.l.c[1] - z) < q.R && inside(q.l.p, x, z)), cars: city ? .42 : .15, yards: 0, trees: city ? .2 : .05 })); neat(e, .1);
}
const poly: P[] = [...CITY.slice(0, 21), ...HAI.slice().reverse().map((p): P => [p[0] + 6, p[1] + 34])];
/** 常驻的只有楼、街、地面和 250 米外也看得见的构件；近处的小件按 512 米一格现算，只留最近几格（和一号定居点一样，为了省内存） */
const CHS = [...STAGES], whole = place('st:town', poly, CHS, (ch, e) => { const o: Item[] = []; e.items = Object.assign(o, { push(...a: Item[]) { for (const i of a) if (i.min < 2) o[o.length] = i; return o.length; } }); town(ch, e); e.items = e.items.filter(i => i.min < 2); kept = undefined; }), G = 512, cells = new Map<string, Item[]>();
function cellAt(ch: number, i: number, j: number): Item[] {
  const k = ch + ',' + i + ',' + j, had = cells.get(k); if (had) { cells.delete(k); cells.set(k, had); return had; } const b: Box = { x0: i * G, z0: j * G, x1: (i + 1) * G, z1: (j + 1) * G }, packed = new Recs([], 64), e: Era = { blds: [], streets: [], areas: [], items: [], packed, pack() { for (const q of e.blds) packed.push(q); e.blds.length = 0; } };
  town(ch, e, b); packed.free(); const o = e.items.filter(q => q.min > 1 && q.x >= b.x0 && q.x < b.x1 && q.z >= b.z0 && q.z < b.z1); e.items = []; e.streets = []; e.areas = []; cells.set(k, o); if (cells.size > 4) cells.delete(cells.keys().next().value!); return o;
}
export const towns: Place[] = [{ ...whole, era(n) {
  const e = whole.era(n) as Built & { far?: Item[] }; if (e.far) return e; const far = e.far = e.items, ch = CHS.filter(c => c <= n).pop() ?? 0, all = (b: Box) => { const o: Item[] = []; for (let i = Math.floor(b.x0 / G); i * G < b.x1; i++) for (let j = Math.floor(b.z0 / G); j * G < b.z1; j++) o.push(...cellAt(ch, i, j)); return o; };
  e.within = (b, lod) => lod < 2 || ch < T.town ? far : [...far, ...all(b)]; Object.defineProperty(e, 'items', { get: () => ch < T.town ? far : [...far, ...all(whole.b)] }); return e;
}, free() { cells.clear(); kept = undefined; whole.free?.(); } }];
void SHOP; void rng; export type { Plant };
