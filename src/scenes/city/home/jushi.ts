// 巨石城的近景：东门内外、集市、内城废墟工地。城墙、环街和外城楼房在 places.ts。括号里的数字是章号。
// 原文写到的：重型货车一般在城外卸货（14）；进城收入城税（248、552）；集市离正门最近（252）；东门外是贸易站，正对高架路桥，门前有广场（345 前后）；
// 第 544 章巨石大厦倒塌，大家在巨壁内侧门前设救助站（546）；之后拆内城、盖预制板公寓楼安置没房的人（550、555）。
// 推测的：摊位怎么排、收税的岗亭和道闸、卸货场、救助站的帐篷和灶台、废墟上的挖掘机和堆料、预制板厂的位置和大小。
import { noise2, rng } from '../../../shared/noise.ts';
import { M, clip } from '../city.ts';
import { TIN, bx, ell, street, type Era } from '../kit.ts';
import { bench, bikes, goods, life, stall, trike } from '../life.ts';
import { barrow, board, booth, boom, bricks, carcass, cement, container, crane, crate, digger, fire, flag, glow, jersey, jig, junk, lampPost, laundry, Pen, pile, rebar, sandbags, Site, stairs, T, tent, truck } from '../north/kit.ts';
import { C as MC, hexRGB, mx as blend } from '../pal.ts';
import { distLine, sdPoly, type P } from '../poly.ts';
import { RoadCls } from '../site.ts';
import { LOOK } from '../../../shared/style.ts';
import { HOTEL, hotel } from './hotel.ts';
import { canopy } from './kit.ts';
import { nmetro, nmetroAt } from './metro_n.ts';

type R4 = [number, number, number, number]; const inR = (x: number, z: number, [x0, z0, x1, z1]: R4, g = 0) => x > x0 - g && x < x1 + g && z > z0 - g && z < z1 + g, rect = ([x0, z0, x1, z1]: R4): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** 东门内侧，进城大路两边：北边是棚场，南边是露天摊位（546 起一半腾给救助站） */
const HALLS: R4 = [-8118, 9006, -8010, 9070], OPEN: R4 = [-8118, 9124, -8010, 9186];
/** 东门外的广场：北半边货车卸货，南半边是排队进城的人；再往南是远方之风大酒店（hotel.ts） */
const PLAZA: R4 = [-7950, 8992, -7772, 9124], TOWER: P = [-9120, 9920], YARD_R = 132;
const jx = blend(MC.asphalt, MC.sand, .3, 1.02), main = hexRGB(LOOK.jushi.main), trim = hexRGB(LOOK.jushi.trim);
/** 外城楼房不许占的地方 */
export const marketAt = (x: number, z: number, g = 0) => inR(x, z, HALLS, g) || inR(x, z, OPEN, g), siteAt = (x: number, z: number, g = 0) => Math.hypot(x - TOWER[0], z - TOWER[1]) < YARD_R + g, plazaAt = (x: number, z: number, g = 0) => inR(x, z, PLAZA, g) || inR(x, z, HOTEL, g) || nmetroAt(x, z, g);
/** 排好的小街从单独布置的地块里剪掉 */
export function carve(e: Era, s0: number, mask: (x: number, z: number) => boolean) { const cut = e.streets.slice(s0).flatMap(t => clip(t.p, mask, 4).filter(p => Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) > 10).map(p => ({ ...t, p }))); e.streets.length = s0; for (const t of cut) e.streets.push(t); }

export function jushiNear(ch: number, e: Era, o: { wall: P[]; inner: P[]; avenues: { p: P[]; hw: number }[]; rings: P[][] }) {
  const S = new Site(e, [0, 0]), after = ch >= 544; market(S, e, after); outside(S, e); hotel(ch, e); nmetro(ch, e); if (after) works(S, e, ch >= 550);
  e.yard = [blend(MC.concrete, MC.asphalt, .4, .95), blend(MC.concrete, MC.sand, .4, .82), blend(MC.asphalt, MC.sand, .35, 1.02), blend(MC.soil, MC.concrete, .5, .88), blend(MC.concrete, MC.graphite, .3, .85), blend(MC.rust, MC.concrete, .7, .72)];
  const [A] = o.avenues, gate = A.p[0];
  life(e, { seed: 2480 + (after ? 1 : 0), cars: .55, trees: .12, yards: .35, walls: .9, infill: .5, keep: (x, z) => marketAt(x, z, 1) || plazaAt(x, z, 4) || after && siteAt(x, z, 4) || Math.hypot(x - gate[0], z - gate[1]) < 34 || !after && sdPoly(o.inner, x, z) < 0,
    busy: (x, z) => { const d = sdPoly(o.wall, x, z); if (d > 0) return x > -7960 && Math.abs(z - 9090) < 420 ? .42 : .22; if (d > -40) return .16; if (after && sdPoly(o.inner, x, z) < 0) return noise2(x / 34, z / 34, 77) > .02 ? .14 : 0; /* 内城住的人少：杂物一片一片地有 */ const a = distLine(A.p, x, z), b = Math.min(...o.rings.map(q => distLine(q, x, z))), g = Math.hypot(x - gate[0], z - gate[1]); return Math.min(1, .3 + .55 * Math.max(0, 1 - a / 60) + .3 * Math.max(0, 1 - b / 50) + .35 * Math.max(0, 1 - g / 420)); } });
}
/** 集市 */
function market(S: Site, e: Era, relief: boolean) {
  e.areas.push({ p: rect(HALLS), c: blend(MC.concrete, MC.sand, .35, .84) }, { p: rect(OPEN), c: blend(MC.concrete, MC.soil, .35, .86) }); const r = rng(252);
  // 北边：三道长棚，棚下码着货；棚与棚之间留车道
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const x = -8104 + j * 26.5, z = HALLS[1] + 11 + i * 21, k = i * 4 + j; S.put(x, z, 0, 14, 1, p => {
    canopy(p, 12, 4.6, 4, jig(TIN[(k * 3 + 1) % TIN.length], .95), k); if (p.lod < 2) return; const q = rng(k * 37 + 5), m = p.f(); for (const t of [-3, 3]) for (let n = 0; n < 6; n++) { const s = -10 + n * 4 + q(); if (q() < .5) goods(p.at(s, t, t > 0 ? Math.PI : 0), 3.1, k * 9 + n + (t > 0 ? 40 : 0)); else if (q() < .6) { const h = .6 + q() * .4; m.frame(p.x, p.y, p.z); for (const d of [-.8, .1, 1]) crate(m, s + d, t, .4, h, .5, d > 0 ? T.plank : T.olive, 0, n); if (q() < .6) crate(m, s - .3, t, .4, .5, .42, T.plank, h, n + 3); } else stall(p.at(s, t, t > 0 ? Math.PI : 0), { w: 1.4, seed: k * 11 + n, lit: .5 }); }
    m.frame(p.x, p.y, p.z); for (const s of [-8, 0, 8]) glow(m, s, 3.6, 0, .3, .12, .1, .8); }); }
  // 南边：背靠背的露天摊位，546 起西头换成救助站
  for (let row = 0; row < 4; row++) for (let i = 0; i < 22; i++) { const x = OPEN[0] + 8 + i * 4.5, z = OPEN[1] + 7 + row * 15; if (relief && x < -8062 || i % 8 === 7) continue; for (const f of [0, 1]) if (r() < .84) { const sd = r() * 9999 | 0, w = 1.35 + r() * .5; S.put(x + (r() - .5) * .5, z + f * 2.9, f ? Math.PI : 0, 3, 2, p => stall(p, { w, seed: sd, lit: sd % 3 ? .6 : 0 })); } }
  if (relief) S.put(-8090, 9156, 0, 34, 1, p => { // 救助站：六顶大帐篷、施粥棚、登记桌、告示牌
    for (let i = 0; i < 6; i++) tent(p.at(-20 + (i % 3) * 13, i < 3 ? 6 : 21, 1.571), { w: 7, d: 10, wallH: 1.7, h: 3.4, c: i % 2 ? T.white : T.khaki, seed: i + 3, lit: .5 }); canopy(p.at(-4, -16), 9, 2.6, 3.2, T.tarp, 9); if (p.lod < 2) return; const m = p.f();
    for (const s of [-10, -6.5, -3]) fire(p.at(s, -16), true, true, 3 + s | 0); m.frame(p.x, p.y, p.z); m.mat('plain', 'bark', T.plank, { wear: .6 }); for (let i = 0; i < 5; i++) { const s = -18 + i * 6.4; m.box(s, .7, -7.5, 1.7, .76, .42, { bottom: true }); for (const a of [-1.5, 1.5]) m.box(s + a, 0, -7.5, .05, .7, .36); for (const b of [-.85, .85]) m.box(s, .4, -7.5 + b, 1.7, .45, .14, { bottom: true }); }
    board(p.at(18, -20), { w: 2, h: 1.4, c: T.blue, lines: 5, seed: 6 }); for (const s of [21, 23.5, 26]) flag(p.at(s, -22), 8, s === 23.5 ? T.red : T.blue, T.white); for (let i = 0; i < 4; i++) cement(p.at(-24 + i * 1.7, -24), 5, i, i === 1); if (p.lod > 2) { laundry(p.at(8, 14, 1.571), 8, 4); laundry(p.at(-7, 14, 1.571), 8, 7); bikes(p.at(22, -10), 5, 3); } });
  for (const [x, z] of [[-8112, 9074], [-8064, 9074], [-8016, 9074], [-8112, 9121], [-8064, 9121], [-8016, 9121], [-8064, 9154], [-8088, 9038], [-8036, 9038]]) S.put(x, z, 0, 3, 1, p => lampPost(p, 7, true));
  for (const [i, x] of [-8100, -8078, -8052, -8030].entries()) S.put(x, 9076, 0, 4, 2, p => truck(p, { kind: i % 2 ? 'pickup' : 'cargo', c: jig([T.olive, T.blue, T.khaki, T.red][i], .8), load: i % 2 ? 'none' : 'crates', seed: i + 5 })); for (let i = 0; i < 6; i++) S.put(-8108 + i * 17, 9119.5, i % 2 ? .1 : 3.1, 2, 2, p => trike(p, i + 20));
}
/** 东门外：收税关卡、卸货场、等着进城的车队 */
function outside(S: Site, e: Era) {
  const gz = 9088; e.areas.push({ p: rect(PLAZA), c: jx }, { p: rect([-7946, 8996, -7800, 9072]), c: blend(MC.concrete, MC.asphalt, .5, .92) }); e.streets.push(street([[-7880, gz], [-7762, gz]], 9, RoadCls.New, { lamps: true }));
  // 门洞前：水泥墩隔出三条道，两座岗亭带道闸，两边沙包掩体；收入城税的长桌和告示牌
  S.put(-7936, gz, 0, 34, 1, p => { for (const t of [-3.1, 3.1]) jersey(p.at(4, t), 7, t > 0 ? 3 : 1); for (const t of [-11.4, 11.4]) { booth(p.at(-2, t, t > 0 ? Math.PI : 0), { c: jig(T.white, .85), lit: true, seed: t > 0 ? 2 : 5 }); if (p.lod > 1) boom(p.at(1, t * .8, t > 0 ? -1.571 : 1.571), 5.6, t > 0); jersey(p.at(6, t), 5, t > 0 ? 8 : 6); }
    if (p.lod < 2) return; sandbags(p.at(-3, -19), [[-4, 2], [-4, -2], [3, -2], [3, 1]], 5, 3); sandbags(p.at(-3, 19), [[-4, -2], [-4, 2], [3, 2], [3, -1]], 5, 4); board(p.at(12, -15, 0), { w: 2.4, h: 1.7, c: jig(main, .9), lines: 6, seed: 2 }); board(p.at(12, 15, Math.PI), { w: 1.8, h: 1.3, c: jig(trim, .85), lines: 4, seed: 9 }); for (const t of [-14, 14]) flag(p.at(-6, t), 10, main, trim);
    const m = p.f(); m.mat('plain', 'bark', T.plank, { wear: .7 }); for (const t of [-15.5, 15.5]) { m.box(7, .72, t, 1.6, .78, .45, { bottom: true }); for (const s of [5.5, 8.5]) m.box(s, 0, t, .06, .72, .4); } m.mat('metal', 'rust', T.iron, { wear: .7 }); for (const t of [-13.2, -11.6, 11.6, 13.2]) { for (let i = 0; i < 9; i++) m.bar([14 + i * 2.4, 0, t], [14 + i * 2.4, 1.1, t], .05); m.bar([14, 1.1, t], [33.2, 1.1, t], .05); m.bar([14, .6, t], [33.2, .6, t], .035); } });
  for (const [x, z] of [[-7944, 9070], [-7944, 9106], [-7900, 9068], [-7850, 9068], [-7800, 9068], [-7900, 9014], [-7836, 9014], [-7780, 9014]]) S.put(x, z, 0, 3, 1, p => lampPost(p, 8, true));
  // 北边卸货场：两座带站台的货棚，倒车靠台的货车，货箱和集装箱
  for (const [i, x] of [-7912, -7846].entries()) { e.blds.push(bx(x, 9004, 26, 8.5, 7.4, 'shed', 'corrugated', jig(TIN[i ? 7 : 6], 1), { m: M.Shed, roof: 'corrugated', rtint: jig(TIN[i ? 3 : 0], 1.05), seed: 31 + i, wear: .6, lit: .7 }));
    S.put(x, 9020, 0, 34, 1, p => { const m = p.f(), q = rng(140 + i); m.mat('plain', 'concrete_worn', T.conc, { wear: .8 }); m.box(0, -.4, -5, 25, 1.1, 2.4); for (let n = 0; n < 6; n++) truck(p.at(-20 + n * 8, 3.4 + q() * .8, 1.571), { c: jig([T.olive, T.khaki, T.blue, T.red, T.rust][(n + i * 2) % 5], .8), load: (['canvas', 'crates', 'logs'] as const)[n % 3], seed: n + i * 9 });
      if (p.lod < 2) return; m.frame(p.x, p.y, p.z); for (let n = 0; n < 16; n++) { const s = -23 + n * 3 + q(), h = .6 + q() * .4; crate(m, s, -5.4 + q(), .5, h, .45, n % 3 ? T.plank : T.olive, 1.1, n); } }); }
  for (let i = 0; i < 7; i++) S.put(-7936 + (i % 4) * 7.4, 9052 + (i > 3 ? 3.4 : 0), 0, 5, 1, p => container(p, { c: jig([T.blue, T.rust, T.olive, T.khaki][(i * 3 + 1) % 4], .85), seed: i })); S.put(-7936, 9052, 0, 5, 1, p => container(p, { c: jig(T.red, .7), seed: 9, y: 2.75 }));
  for (let i = 0; i < 9; i++) for (const z of [9034, 9041]) { const x = -7930 + i * 16 + (z & 3); S.put(x, z, i % 2 ? 0 : .08, 6, 1, p => { const g = rng(i * 13 + z), m = p.f(); if (g() < .22) return; if (g() < .4) { m.mat('plain', 'plaster', jig([T.tarp, T.khaki, T.blue, T.hay][i % 4], .8), { seed: i, wear: .8 }); m.loft([[-3.2, -1.3], [3.2, -1.3], [3.2, 1.3], [-3.2, 1.3]], [[-2.6, -.8], [2.6, -.8], [2.6, .8], [-2.6, .8]], 0, 1.5); m.cap([[-2.6, -.8], [2.6, -.8], [2.6, .8], [-2.6, .8]], 1.5); return; } for (let k = 0; k < (p.lod > 1 ? 12 : 4); k++) { const h = .6 + g() * .4, s = -3 + (k % 6) * 1.15, t = k > 5 ? .6 : -.5; crate(m, s, t, .5, h, .45, k % 4 ? T.plank : T.olive, 0, k); if (g() < .6) crate(m, s, t, .46, .55, .42, T.plank, h, k + 5); } }); }
  for (let i = 0; i < 8; i++) S.put(-7888 + i * 11.5, 9056 + (i % 3), (i % 2 ? .06 : -.05) + (i % 4 === 3 ? Math.PI : 0), 5, 1, p => truck(p, { c: jig([T.khaki, T.olive, T.rust, T.blue][i % 4], .8), load: (['crates', 'canvas', 'none', 'logs'] as const)[i % 4], seed: 50 + i }));
  // 南边：等着进城的人搭的棚子和帐篷，卖吃食的摊，牲口车
  for (let i = 0; i < 12; i++) S.put(-7912 + i * 5.2, 9104.5, Math.PI, 3, 2, p => stall(p, { w: 1.5, seed: 70 + i, lit: i % 3 ? .6 : 0 })); for (let i = 0; i < 6; i++) S.put(-7940 + i * 9.5, 9193, 1.571 + (i % 2) * .12, 5, 1, p => tent(p, { w: 3.6, d: 5.4, c: i % 2 ? T.tarp : T.khaki, seed: i, lit: i % 3 ? 0 : .5 })); for (const [i, x] of [-7936, -7916, -7898].entries()) S.put(x, 9183, 0, 2, 2, p => fire(p, true, i === 1, i + 4)); for (let i = 0; i < 5; i++) S.put(-7830 + i * 12, 9100.5, .2 * (i - 2), 2, 2, p => trike(p, i + 7));
}
/** 内城废墟：一圈围挡里分拣碎料、装车，550 起一边盖预制板楼 */
function works(S: Site, e: Era, build: boolean) {
  const [X, Z] = TOWER, W = (a: number, d: number): P => [X + Math.cos(a) * d, Z + Math.sin(a) * d]; e.areas.push({ p: ell(X, Z, YARD_R, YARD_R, 40, .04, 5), c: blend(MC.concrete, MC.soil, .45, .82) }, { p: ell(X + 8, Z + 4, 104, 96, 30, .16, 8), c: blend(MC.concrete, MC.soil, .3, .74), a: .7 });
  e.streets.push(street(Array.from({ length: 41 }, (_, i) => W(i / 40 * 6.28318, YARD_R + 8)), 5, RoadCls.New, { lamps: true }), street([W(1.9, YARD_R + 4), W(2.05, 92), W(2.6, 80), W(3.4, 78), W(4.2, 86), W(4.6, 100), W(4.7, YARD_R + 4)], 4, RoadCls.Dirt));
  // 围挡：铁皮板，隔一段一块换过的颜色，进出口装道闸
  for (let i = 0; i < 48; i++) { const a = (i + .5) / 48 * 6.28318; if ([1.9, 4.7].some(v => Math.abs(a - v) < .09)) continue; const q = W(a, YARD_R - 2); S.put(q[0], q[1], a + 1.571, 11, 1, p => { const m = p.f(), n = p.lod > 2 ? 4 : 1, L = 6.28318 * (YARD_R - 2) / 48; for (let k = 0; k < n; k++) { const s = -L / 2 + (k + .5) * L / n; m.mat('plain', 'corrugated', jig(TIN[(i * 5 + k * 3) % TIN.length], .95), { seed: i * 7 + k, wear: .6 }); m.box(s, p.h(s, 0) - .1, 0, L / n / 2 - .03, p.h(s, 0) + 2.2, .04); } if (p.lod > 1) { m.mat('metal', 'rust', T.iron); for (let k = 0; k < 4; k++) { const s = -L / 2 + k * L / 4; m.bar([s, 0, -.1], [s, 2.35, -.1], .07); } } }); }
  for (const a of [1.9, 4.7]) { const q = W(a, YARD_R); S.put(q[0], q[1], a + 1.571, 10, 2, p => { boom(p.at(-6, 1), 10, a > 3); booth(p.at(9, 2.4), { lit: true, seed: a > 3 ? 4 : 1 }); board(p.at(-10, -1), { w: 1.8, h: 1.3, c: T.hay, lines: 4, seed: 5 }); }); }
  // 倒塌时散开的碎料，大小不一，越靠近大厦越密；中间让出运料路
  const r = rng(544); for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = W(a, 40 + r() * 82); S.spot(q[0], q[1], 7 + r() * 19, jig([blend(MC.concrete, MC.sand, .3), blend(MC.soil, MC.concrete, .45), blend(MC.asphalt, MC.concrete, .5)][i % 3], .78 + r() * .2), .34, .4, i, .55 + r() * .4); }
  for (let i = 0; i < 32; i++) { const a = r() * 6.283, d = 70 + r() ** .8 * 52, q = W(a, d), R = 2.2 + r() * r() * 7, h = R * (.34 + .2 * r()), sd = i + 1; if ([[2.75, 100], [3.95, 100], [.25, 105], [1.35, 102], [4.95, 108]].some(([v, k]) => build || v === 1.35 || v === 4.95 ? Math.hypot(...[0, 1].map(j => W(v, k)[j] - q[j]) as P) < 21 + R : false)) continue; S.put(q[0], q[1], a, R + 2, 1, p => { pile(p, R, h, i % 3 ? 'rubble' : 'gravel', jig(i % 3 ? blend(MC.concrete, MC.soil, .3, .84) : blend(MC.concrete, MC.asphalt, .35, 1), .9 + .02 * (i % 8)), sd); if (p.lod < 2) return; const m = p.f(), g = rng(sd * 77); for (let k = 0; k < (p.lod > 2 ? 4 : 1); k++) { const w = g() * 6.283, e = R * (.5 + .8 * g()), s = Math.cos(w) * e, t = Math.sin(w) * e, L = .4 + g() * 1.5, y = Math.max(.1, h * (1 - e / R) * .8); m.mat('plain', 'concrete_worn', jig(T.conc, .75 + g() * .25), { seed: k + sd, wear: 1 }); m.bar([s, y, t], [s + (g() - .5) * L * 2, y + g() * L * .7, t + (g() - .5) * L * 2], .5 + g() * 1, .18 + g() * .2); if (p.lod > 2 && k % 3 === 0) { m.mat('metal', 'rust', T.rust, { wear: 1 }); for (let n = 0; n < 3; n++) m.bar([s, y, t], [s + (g() - .5) * 2.4, y + .5 + g() * 1.4, t + (g() - .5) * 2.4], .028); } } }); }
  for (let i = 0; i < 6; i++) { const a = 1.95 + i * .44, q = W(a, 96 + (i % 2) * 3); S.put(q[0], q[1], a + 1.6 + (i % 2 ? 3.14 : 0), 5, 1, p => truck(p, { c: jig([T.olive, T.khaki, T.rust, T.blue, T.red][i % 5], .8), load: i % 3 === 1 ? 'crates' : 'none', seed: i + 120 })); }
  // 挖掘机站在碎料堆边上装车
  for (const [i, [a, d]] of ([[.8, 92], [2.25, 84], [3.35, 88], [5.7, 94]] as P[]).entries()) { const q = W(a, d); S.put(q[0], q[1], a + 2.4, 16, 1, p => { digger(p, { slew: i * .9 - .8, seed: i }); truck(p.at(-1, 8.4, .1), { c: jig([T.olive, T.khaki, T.rust, T.blue][i], .85), load: 'none', seed: i + 3 }); pile(p.at(9, -3), 5.5, 3, 'rubble', blend(MC.concrete, MC.soil, .3, .86), i + 2); pile(p.at(10, 7), 3.4, 1.8, 'gravel', blend(MC.concrete, MC.asphalt, .35, 1), i + 12); }); }
  // 分拣场：钢筋、整砖、楼梯段、废铁各堆各的
  const c = W(1.35, 102); S.put(c[0], c[1], 1.35, 26, 1, p => { for (let i = 0; i < 6; i++) rebar(p.at(-14 + i * 3, -9, 1.571), 9, 18, i); junk(p.at(12, -9), 4.4, 2); junk(p.at(17, -2), 3.4, 6); if (p.lod < 2) return; for (let i = 0; i < 24; i++) bricks(p.at(-15 + (i % 8) * 1.7, 2 + Math.floor(i / 8) * 1.6), i % 5 ? blend(MC.rust, MC.concrete, .3) : T.conc, 5 + i % 4, i); for (let i = 0; i < 4; i++) stairs(p.at(4 + i * 3.4, 3, 1.571), 9, i); for (let i = 0; i < 3; i++) barrow(p.at(-4 + i * 3, 8, i), i); });
  const o = W(4.95, 110); S.put(o[0], o[1], 4.95 + 1.571, 22, 1, p => { for (let i = 0; i < 5; i++) container(p.at(-13 + i * 6.5, 0), { c: jig(i % 2 ? T.white : T.blue, .85), office: true, lit: i % 2 === 0, seed: i }); for (let i = 0; i < 3; i++) tent(p.at(-10 + i * 8, 8, 1.571), { w: 4.4, d: 6, wallH: 1.6, h: 3, c: T.olive, seed: i, lit: .4 }); if (p.lod > 1) { bench(p.at(-3, 3.4), 2); bikes(p.at(8, 3.6), 6, 5); } });
  for (let i = 0; i < 10; i++) { const q = W(i * .628 + .2, YARD_R - 9); S.put(q[0], q[1], 0, 3, 1, p => lampPost(p, 9, i % 3 !== 1)); }
  if (!build) return;
  // 预制板厂：模台、立着码放的墙板、龙门吊；旁边两栋正在吊装的楼
  const y = W(2.75, 104); S.put(y[0], y[1], 2.75 + 1.571, 34, 1, p => { const m = p.f(); m.mat('metal', 'rust', blend(MC.hazard, MC.rust, .35), { wear: .7 }); for (const s of [-12, 12]) for (const t of [-9, 9]) for (const k of [-1.3, 1.3]) m.bar([s + k, 0, t], [s, 9, t], .28); for (const t of [-9, 9]) m.bar([-13.5, 9.2, t], [13.5, 9.2, t], .4, .6); for (const s of [-1.5, 1.5]) m.bar([s, 9.7, -11], [s, 9.7, 11], .34, .6); m.box(0, 9.9, 3, 1.4, 10.8, 1);
    m.mat('plain', 'concrete_worn', T.conc, { wear: .8 }); for (const t of [-9, 9]) m.box(0, -.3, t, 26, .1, .5); const N = p.lod > 2 ? 9 : 4; for (const s0 of [-22, -8, 6]) for (let i = 0; i < N; i++) { m.mat('panelwall', 'concrete_panel', jig(blend(MC.concrete, MC.ceramic, .45), .9 + .02 * (i % 5)), { seed: i + (s0 & 15), wear: .3 }); const t = -6 + i * (p.lod > 2 ? .62 : 1.3); m.box(s0 + 2, .15, t, 3, 2.95, .1); }
    for (let i = 0; i < 4; i++) { m.mat('metal', 'rust', T.steel, { wear: .6 }); m.box(-20 + i * 8, .1, 4.5, 3.4, .55, 1.8); m.mat('plain', 'concrete', i % 2 ? blend(MC.concrete, MC.asphalt, .3) : T.conc, { wear: .1 }); m.box(-20 + i * 8, .55, 4.5, 3.1, .62, 1.6); } if (p.lod > 1) { cement(p.at(20, 6), 6, 2, true); cement(p.at(22, 6), 6, 3); pile(p.at(24, -4), 4, 2.1, 'gravel', blend(MC.asphalt, MC.sand, .5, 1.1), 7); } });
  for (const [i, [a, d]] of ([[3.95, 102], [.25, 106]] as P[]).entries()) { const q = W(a, d); S.put(q[0], q[1], a + 1.571, 30, 0, p => { carcass(p, { nx: 6, nz: 2, fl: i ? 6 : 3, seed: 61 + i, scaf: i > 0 }); /* 塔吊的格构杆很细，降一级细节看不出差别 */ if (p.lod > 0) crane(new Pen(p.m, p.lf, Math.max(1, p.lod - 1), p.gy, ...p.w(-4, 13), p.a), i ? 44 : 36, 32, i ? 2.2 : 4.1, i + 2); if (p.lod > 1) { rebar(p.at(14, 10), 9, 16, i + 7); cement(p.at(8, 10), 6, i + 5, i > 0); } }); }
}
