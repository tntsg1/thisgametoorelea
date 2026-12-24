// 一号定居点的街坊。街坊的切分各章共用（plan.ts 的 net），同一块地能看着它从集装箱房、工地长成楼。
// 依据：819 居民多半住集装箱，箱子一直堆进居民区，路灯很少；904 人口十万出头，像二线城市的城乡结合部，沿海公路边是木头海景别墅；916 以后移民还在涌进来。
// 850 前后、960、1066 的城区大小和每块地造什么是推测。
import { place, type Built, type Era, type Item, type Place } from '../../kit.ts';
import { inside, type Box, type P } from '../../poly.ts';
import { Recs } from '../../recs.ts';
import { life } from '../../life.ts';
import { RoadCls } from '../../site.ts';
import { lampPost } from '../../north/kit.ts';
import { cabins, civicLot, flatLot, huts, millLot, parkLot, wareLot, yardLot, type Front } from '../luoye/town.ts';
import { slim } from '../luoye/lib.ts';
import { lineD } from '../luoye/plan.ts';
import { convoy } from '../xizhou/lib.ts';
import { join, reach, works } from '../xizhou/dawn.ts';
import { shops, sidewalk, strollers } from '../xizhou/shops.ts';
import { DUST, LANE, boxLot, homeLot, villaLot } from './homes.ts';
import { Site, neat, rng } from './lib.ts';
import { AVE, BEIP, CITY, HAI, HAIW, HENGP, LOT, STAGES, T, aveD, beach, grown, hengD, kindOf, net, ordAt, rect, sdPoly, side, spots, type Lot } from './plan.ts';

const R0 = (l: Lot) => ((l.seed * 5923) % 997) / 997;
interface Net { p: P[]; hw: number; x0: number; x1: number; z0: number; z1: number }
const span = (p: P[], hw: number): Net => ({ p, hw, x0: Math.min(...p.map(q => q[0])) - hw, x1: Math.max(...p.map(q => q[0])) + hw, z0: Math.min(...p.map(q => q[1])) - hw, z1: Math.max(...p.map(q => q[1])) + hw });
let kept: { ch: number; q: ReturnType<typeof layout> } | undefined; const planOf = (ch: number) => (kept?.ch === ch ? kept : kept = { ch, q: layout(ch) }).q;
function layout(ch: number) {
  const { lots, cuts } = net(), stage = STAGES.filter(c => c <= ch).length - 1, R = grown(ch), born = (l: Lot) => STAGES.findIndex(c => l.ord < grown(c)), city = ch >= T.city, sp = spots(), on = lots.filter(l => l.ord < R || sp.get(l.seed) === 'bar' || sp.get(l.seed) === 'coach');
  const wide: Net[] = city ? [span(side(HAI, HAIW), 4), span(side(HAI, -HAIW), 4), span(HENGP, 7), span(BEIP, 5.6), span(AVE, 7.4)] : [span(BEIP, 4.2)], hwOf = (c: { hw: number }) => city ? Math.min(c.hw, 6) : Math.min(ch < T.grow ? 3 : 3.6, c.hw * .74), more: [P[], number][] = city ? [[side(HAI, HAIW), 4], [side(HAI, -HAIW), 4], [HENGP, 7], [BEIP, 5.6], [AVE, 7.4]] : [[BEIP, 4.2]];
  const roads = join(reach(cuts, on), more).map(c => ({ ...c, n: span(c.p, hwOf(c)) }));
  return { on: on.map(l => ({ l, x0: Math.min(...l.p.map(q => q[0])), x1: Math.max(...l.p.map(q => q[0])), z0: Math.min(...l.p.map(q => q[1])), z1: Math.max(...l.p.map(q => q[1])) })), roads, wide, hwOf, stage, R, born, city };
}
/** 离码头和站前大街越近越热闹 */
const busy = (x: number, z: number, ch: number): number => Math.max(.12, Math.min(1, (ch < T.city ? .8 : 1.1) - Math.min(aveD(x, z) / 620, hengD(x, z) / 700, Math.hypot(x + 150, z + 40) / 900)));
/** sec 给了就只算这一格里的小件（近处才画的），楼和街也只排这一格周围的 */
function town(ch: number, e: Era, sec?: Box): void {
  if (ch < T.box) return; const M0 = 100, { on: on0, roads: roads0, wide, hwOf, stage, R, born, city } = planOf(ch), near = (q: Box) => !sec || q.x1 > sec.x0 - M0 && q.x0 < sec.x1 + M0 && q.z1 > sec.z0 - M0 && q.z0 < sec.z1 + M0, on = on0.filter(near).map(q => q.l), roads = roads0.filter(c => near(c.n)), sp = spots(), full = ch >= T.light, lit = ch < T.city ? .4 : full ? .74 : .55; if (!on.length || !roads.length) return;
  const nets = [...roads.map(c => c.n), ...wide], over = (own: P[]) => (x: number, z: number) => nets.some(q => q.p !== own && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && lineD(q.p, x, z) < q.hw + .6), crowd = (x: number, z: number) => busy(x, z, ch) * (city ? 2.4 : 1.5);
  for (const c of roads) { const a = c.p[0], b = c.p[c.p.length - 1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, hw = hwOf(c), edge = ordAt(x, z) > R - 200, flat = !city && (ch < T.grow || edge), sd = Math.abs(Math.round(x + z)) & 1023; e.streets.push({ p: c.p, hw, h0: c.h0, h1: c.h1, flat, cls: flat ? RoadCls.Dirt : edge || !city ? RoadCls.New : RoadCls.St, seed: sd, ruin: 0, lamps: full && hw > 3.4 ? true : false }); if (city && !edge && hw > 3.4) slim(e, () => sidewalk(e, c.p, hw, c.h0, c.h1, over(c.p)), 3); if (sec) slim(e, () => strollers(e, c.p, hw + (city ? 2.6 : .4), crowd, sd * 3, over(c.p))); }
  if (city) { slim(e, () => sidewalk(e, AVE, 7.4, 0, 0, over(AVE)), 3); if (sec) slim(e, () => strollers(e, AVE, 10.4, crowd, 91, over(AVE))); const seg = HENGP.filter(p => p[0] < 2100 && ordAt(p[0], p[1]) < R + 200); if (seg.length > 2) { slim(e, () => sidewalk(e, seg, 7, 0, 0, over(HENGP)), 3); if (sec) slim(e, () => strollers(e, seg, 10, crowd, 93, over(HENGP))); convoy(e, seg, 66, 3.2, 41, { lights: true }); } convoy(e, AVE, 58, 3.2, 43, { lights: true }); for (const d of [HAIW, -HAIW]) convoy(e, side(HAI, d), 92, d > 0 ? 1.8 : -1.8, 45 + d, { lights: true }); }
  if (full && !sec) for (const [l, w] of [[HENGP.filter(p => p[0] < 2300 && ordAt(p[0], p[1]) < R + 160), 8.4]] as const) { let d = 0; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor((d + L) / 38), g = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let k = 1; k <= n; k++) { const u = (k * 38 - d) / L, q = k % 2 ? 1 : -1; new Site(e, [a[0] + (b[0] - a[0]) * u - Math.sin(g) * w * q, a[1] + (b[1] - a[1]) * u + Math.cos(g) * w * q], g + (q > 0 ? -Math.PI / 2 : Math.PI / 2)).put(0, 0, 0, 1.6, 1, p => lampPost(p, 8.5, true)); } d = (d + L) % 38; } }
  /* 街坊和路之间踩实的土、铺过的边，先垫在最下面 */ if (!sec) { const wide1 = (q: P[], c: P, d: number): P[] => q.map(([x, z]) => { const L = Math.hypot(x - c[0], z - c[1]) || 1; return [x + (x - c[0]) / L * d, z + (z - c[1]) / L * d]; }); if (city) for (const q of [LOT.hall, LOT.police, LOT.bank]) e.areas.push({ p: wide1(q, [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], 48), c: LANE, a: .8 }); for (const l of on) { const k = kindOf(l); if (city && k === 'villa' || k === 'park') continue; e.areas.push({ p: wide1(l.p, l.c, city ? 9 : 11), c: city ? LANE : DUST, a: city ? .72 : .6 }); } }
  let n = 0; const fr: Front[] = [], shut: Lot[] = []; for (const l of on) {
    if (!(++n & 63)) { neat(e, .1); e.pack(); } if (sp.has(l.seed) && !(sp.get(l.seed) === 'breakfast' && ch < T.city)) { shut.push(l); continue; }
    const k = kindOf(l), age = stage - born(l), t = R0(l), B = busy(l.c[0], l.c[1], ch), r = rng(l.seed + stage);
    if (!city) { // 集装箱小镇
      if (k === 'ware' || k === 'yard' || k === 'works' || k === 'villa' && t < .5) { shut.push(l); if (k === 'villa') continue; if (t < .62) yardLot(e, l, .7); else if (t < .8) wareLot(e, l, false, .5); else works(e, l, 2, 819); continue; } if (k === 'park') { shut.push(l); huts(e, l, .5, 8); continue; }
      if (ch >= T.grow && age > 0 && t < .4) { homeLot(e, l, 1.4, 3, lit, fr, .6); continue; } if (t > .9) { shut.push(l); yardLot(e, l, .6); continue; } if (t > .82) { shut.push(l); works(e, l, 3, 820); continue; } if (t > .72) { homeLot(e, l, 1, 2.2, lit, fr, .9); continue; } if (t > .64) { shut.push(l); cabins(e, l, 2); continue; } if (l.ord > R - 90 && t < .3) { shut.push(l); huts(e, l, .6, 5); continue; } boxLot(e, l, 1.5 + B * .9, lit); continue;
    }
    if (!age && ch < T.space && (k === 'home' || k === 'flat')) { if (t < .13) { shut.push(l); works(e, l, 4, stage); continue; } if (t < .3) { boxLot(e, l, 1.5, lit); continue; } if (t < .36) { shut.push(l); cabins(e, l, 2); continue; } }
    if (k === 'villa') { shut.push(l); villaLot(e, l, lit, beach); } else if (k === 'park') parkLot(e, l); else if (k === 'civic') civicLot(e, l, 0, fr); else if (k === 'ware') wareLot(e, l, false, B); else if (k === 'yard') yardLot(e, l, B); else if (k === 'works') millLot(e, l, B);
    else if (k === 'flat') flatLot(e, l, ch >= T.space ? 6 : 4, ch >= T.space ? 11 : 6, fr); else if (stage === 2 && t > .93) boxLot(e, l, 1.8, lit); else homeLot(e, l, ch >= T.space ? 3 : 2.4 + B * .7, ch >= T.space ? 6 : 4 + B, lit, fr, age ? .1 : .5); void r;
  }
  slim(e, () => { for (const [l, b] of fr) shops(e, l.p, b, (l.seed + Math.abs(Math.round(b.x))) & 65000, Math.max(city ? .26 : .12, busy(b.x, b.z, ch) * (city ? .95 : .5))); }, 2); neat(e, city ? .1 : .16);
  const Q = shut.map(l => ({ l, R: Math.sqrt(l.A) * 1.3 })), closed = Object.values(LOT); slim(e, () => life(e, { seed: 819, busy: (x, z) => ordAt(x, z) < R + 40 && beach(x, z) > 20 ? busy(x, z, ch) * .9 : 0, keep: (x, z) => city && closed.some(s => sdPoly(s, x, z) < 12) || Q.some(q => Math.abs(q.l.c[0] - x) < q.R && Math.abs(q.l.c[1] - z) < q.R && inside(q.l.p, x, z)), cars: city ? .4 : .22, yards: .3, trees: city ? .34 : .1 })); neat(e, city ? .1 : .16);
}
/** 常驻的只有楼、街、地面和 250 米外也看得见的构件；近处的小件按 512 米一格现算，只留最近几格（和落叶城一样，为了省内存） */
const CHS = [...STAGES, T.light].sort((a, b) => a - b), poly = [...CITY.slice(0, 10), ...rect(2020, -1300, 2020, -100).slice(0, 1), ...CITY.slice(11)], whole = place('h1:town', poly, CHS, (ch, e) => { const o: Item[] = []; e.items = Object.assign(o, { push(...a: Item[]) { for (const i of a) if (i.min < 2) o[o.length] = i; return o.length; } }); town(ch, e); e.items = e.items.filter(i => i.min < 2); kept = undefined; }), G = 512, cells = new Map<string, Item[]>();
function cellAt(ch: number, i: number, j: number): Item[] {
  const k = ch + ',' + i + ',' + j, had = cells.get(k); if (had) { cells.delete(k); cells.set(k, had); return had; } const b: Box = { x0: i * G, z0: j * G, x1: (i + 1) * G, z1: (j + 1) * G }, packed = new Recs([], 64), e: Era = { blds: [], streets: [], areas: [], items: [], packed, pack() { for (const q of e.blds) packed.push(q); e.blds.length = 0; } };
  town(ch, e, b); packed.free(); const o = e.items.filter(q => q.min > 1 && q.x >= b.x0 && q.x < b.x1 && q.z >= b.z0 && q.z < b.z1); e.items = []; e.streets = []; e.areas = []; cells.set(k, o); if (cells.size > 4) cells.delete(cells.keys().next().value!); return o;
}
export const towns: Place[] = [{ ...whole, era(n) {
  const e = whole.era(n) as Built & { far?: Item[] }; if (e.far) return e; const far = e.far = e.items, ch = CHS.filter(c => c <= n).pop() ?? 0, all = (b: Box) => { const o: Item[] = []; for (let i = Math.floor(b.x0 / G); i * G < b.x1; i++) for (let j = Math.floor(b.z0 / G); j * G < b.z1; j++) o.push(...cellAt(ch, i, j)); return o; };
  e.within = (b, lod) => lod < 2 || ch < T.box ? far : [...far, ...all(b)]; Object.defineProperty(e, 'items', { get: () => ch < T.box ? far : [...far, ...all(whole.b)] }); return e;
}, free() { cells.clear(); kept = undefined; whole.free?.(); } }];
