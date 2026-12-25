// 二到九号定居点的街坊：899 刚有人住，多半是集装箱房和窝棚；907 移民涌进来，边盖边住；960 盖满，主街两边有店。各处盖什么由 spec.ts 的 mix 定。全部是推测。
import type { Era, Place } from '../../kit.ts';
import { inside, type Box, type P } from '../../poly.ts';
import { life } from '../../life.ts';
import { RoadCls } from '../../site.ts';
import { bushes, laundry } from '../../north/kit.ts';
import { celled } from '../cells.ts';
import { DUST, LANE, boxLot, homeLot, timber } from '../haiya1/homes.ts';
import { Site, jig, neat, palm, rng } from '../haiya1/lib.ts';
import { lineD } from '../luoye/plan.ts';
import { slim } from '../luoye/lib.ts';
import { ang, best, cabins, civicLot, flatLot, huts, local, millLot, parkLot, rowLot, wareLot, yardLot, type Front } from '../luoye/town.ts';
import { join, reach, rows, works } from '../xizhou/dawn.ts';
import { people } from '../xizhou/folk.ts';
import { shops, sidewalk, strollers } from '../xizhou/shops.ts';
import type { Lot, Plan } from './plan.ts';
import type { Kind } from './spec.ts';

/** 木屋街坊：一栋栋架空的木房子，院子里种椰树 */
function woodLot(e: Era, l: Lot, fl: number, lit: number): void {
  const r = rng(l.seed * 3 + 11), w = best(l, [[5.2, 6.6, 3.4, 5.4], [4.6, 5.8, 2.6, 4.6, .96], [4.2, 5, 2, 4, .9]], .94); e.areas.push({ p: l.p, c: jig(DUST, .92 + r() * .12), a: .5 }); if (!w) return void bushes(new Site(e, l.c, 0), 0, 0, 7, 16, l.seed); const S = new Site(e, w.l.c, ang(w.l)), L = local(w.l); let i = 0;
  rows(l.p, w.l.ux, w.l.uz, w.a, w.b, w.gs, w.gt, (x, z, _i, j) => { const [s, t] = L(x, z), k = l.seed + i++ * 7; if (r() < .07) return void slim(e, () => S.put(s, t, 0, 7, 2, p => laundry(p, 6, k))); S.put(s, t, (j % 2 ? Math.PI : 0) + (r() - .5) * .08, 9, 0, p => timber(p, w.a - .9, w.b - 2.6, r1(k, fl), k, lit)); if (r() < .4) S.put(s + w.a + 1, t + (r() - .5) * 6, 0, 5, 1, p => palm(p, 6 + k % 5, k & 1023)); }); slim(e, () => people(S, [[0, 0, 4, 18, 'civ']], l.seed));
}
const r1 = (k: number, fl: number): number => 1 + (k * 7919 % 100 < 34 * (fl - 1) ? 1 : 0);
interface Net { p: P[]; hw: number; x0: number; x1: number; z0: number; z1: number }
const span = (p: P[], hw: number): Net => ({ p, hw, x0: Math.min(...p.map(q => q[0])) - hw, x1: Math.max(...p.map(q => q[0])) + hw, z0: Math.min(...p.map(q => q[1])) - hw, z1: Math.max(...p.map(q => q[1])) + hw });
export function towns(pl: Plan): Place {
  const { s, T, grown } = pl; let kept: { ch: number; on: Lot[]; roads: { p: P[]; hw: number; h0: number; h1: number; n: Net; main: boolean }[] } | undefined;
  const layout = (ch: number) => { if (kept?.ch === ch) return kept; const { lots, cuts } = pl.net(), on = lots.filter(l => l.ord < grown(ch)), hw = (c: number) => ch < T.wave ? Math.min(3, c * .7) : ch < T.full ? c * .86 : c; return kept = { ch, on, roads: join(reach(cuts, on), []).map(c => ({ p: c.p, hw: hw(c.hw), h0: c.h0, h1: c.h1, main: c.hw > 4.5, n: span(c.p, hw(c.hw)) })) }; };
  const swap = (l: Lot, ch: number): Kind => { const k = l.kind, t = (l.seed * 5923 % 997) / 997, young = l.ord > grown(ch < T.full ? T.found : T.wave); if (ch < T.wave) return k === 'home' || k === 'flat' ? t < .5 ? 'box' : t < .72 ? 'hut' : 'home' : k === 'park' ? 'hut' : k === 'mill' ? 'yard' : k; if (ch < T.full && young) return k === 'home' || k === 'flat' ? t < .36 ? 'box' : t < .5 ? 'hut' : t < .62 ? 'cabin' : 'home' : k; return k; };
  function town(ch: number, e: Era, sec?: Box): void {
    if (ch < T.found) return; const M0 = 100, full = ch >= T.full, wave = ch >= T.wave, lit = full ? .72 : wave ? .58 : .45, { on: on0, roads: roads0 } = layout(ch), near = (x0: number, z0: number, x1: number, z1: number) => !sec || x1 > sec.x0 - M0 && x0 < sec.x1 + M0 && z1 > sec.z0 - M0 && z0 < sec.z1 + M0;
    const on = on0.filter(l => { const R = Math.sqrt(l.A) * 1.5; return near(l.c[0] - R, l.c[1] - R, l.c[0] + R, l.c[1] + R); }), roads = roads0.filter(c => near(c.n.x0, c.n.z0, c.n.x1, c.n.z1)); if (!on.length || !roads.length) return;
    const over = (own: P[]) => (x: number, z: number) => roads.some(({ n: q }) => q.p !== own && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && lineD(q.p, x, z) < q.hw + .6), busy = (x: number, z: number) => Math.max(.12, Math.min(1, 1.05 - Math.hypot(x - s.heart[0], z - s.heart[1]) / pl.R * .9)) * (full ? 1 : .7);
    for (const c of roads) { const m = c.p[c.p.length >> 1], sd = Math.abs(Math.round(m[0] * 3 + m[1])) & 1023, flat = !wave || !full && !c.main; e.streets.push({ p: c.p, hw: c.hw, h0: c.h0, h1: c.h1, flat, cls: flat ? RoadCls.Dirt : full && c.main ? RoadCls.St : RoadCls.New, seed: sd, ruin: 0, lamps: full && c.main }); if (full && c.main) slim(e, () => sidewalk(e, c.p, c.hw, c.h0, c.h1, over(c.p)), 3); if (sec) slim(e, () => strollers(e, c.p, c.hw + (full && c.main ? 2.6 : .4), (x, z) => busy(x, z) * (c.main ? 1.5 : .8), sd * 3, over(c.p))); }
    if (!sec) for (const l of on) { const k = swap(l, ch); if (k === 'park') continue; e.areas.push({ p: l.p.map(([x, z]): P => { const L = Math.hypot(x - l.c[0], z - l.c[1]) || 1; return [x + (x - l.c[0]) / L * 8, z + (z - l.c[1]) / L * 8]; }), c: full ? LANE : DUST, a: full ? .7 : .6 }); }
    const fr: Front[] = [], shut: Lot[] = []; let n = 0; for (const l of on) {
      if (!(++n & 31)) { neat(e, full ? .12 : .18); e.pack(); } const k = swap(l, ch), B = busy(l.c[0], l.c[1]), t = (l.seed * 4421 % 991) / 991, raw = full ? .12 : .55, [lo, hi] = s.fl, core = l.ord < .3;
      if (k !== 'home' && k !== 'box' && k !== 'flat') shut.push(l); if (wave && !full && k === 'home' && t < .1) { shut.push(l); works(e, l, hi, s.n + 900); continue; }
      if (k === 'box') boxLot(e, l, full ? 2 : 1.4, lit); else if (k === 'hut') huts(e, l, .75, s.n); else if (k === 'cabin') cabins(e, l, full ? 2 : 1); else if (k === 'ware') wareLot(e, l, false, B); else if (k === 'yard') yardLot(e, l, B); else if (k === 'mill') millLot(e, l, B); else if (k === 'park') parkLot(e, l); else if (k === 'civic') civicLot(e, l, 0, fr); else if (k === 'wood') woodLot(e, l, hi, lit);
      else if (k === 'flat' || full && core && hi > 3 && t < .4) flatLot(e, l, 3, hi + 1, fr); else if (full && (s.n === 4 || s.n === 9) && t < .5) rowLot(e, l, Math.min(3, hi), fr, core); else homeLot(e, l, full ? lo : 1, full ? hi + (core ? .6 : 0) : wave ? Math.max(1.6, hi - 1.2) : 1.2, lit, fr, raw);
    }
    slim(e, () => { for (const [l, b] of fr) shops(e, l.p, b, (l.seed + Math.abs(Math.round(b.x))) & 65000, Math.max(.1, busy(b.x, b.z) * (full ? .8 : .35))); }, 2); neat(e, full ? .12 : .18);
    const Q = shut.map(l => ({ l, R: Math.sqrt(l.A) * 1.3 })); slim(e, () => life(e, { seed: 800 + s.n, busy: (x, z) => pl.town.at(x, z) < -4 && pl.dem(x, z) > 2 ? busy(x, z) * .8 : 0, keep: (x, z) => Q.some(q => Math.abs(q.l.c[0] - x) < q.R && Math.abs(q.l.c[1] - z) < q.R && inside(q.l.p, x, z)), cars: full ? .28 : .16, yards: s.n === 4 || s.n === 9 ? .6 : .36, trees: full ? .36 : .2 })); neat(e, full ? .12 : .18);
  }
  return celled(`d${s.n}:town`, s.town, [T.found, T.wave, T.full].filter(c => c > 1), T.found, town, () => { kept = undefined; });
}
