// 猛犸城的港口：深水码头、货仓和铁路，小河口上的老码头。
// 写到的：码头边的教堂和广场（779、780）；教区把港口修到这里，深水港、铁路（785、807）；码头街上人来人往（807、839）；从外面做工回来的人挤满码头，到处有人卖报（953）；港口报亭（1032）；潜艇来访（1035）。
// 推测：四根突堤、吊车、货仓的排法，老码头的样子，教堂的大小。
import type { Place } from '../../kit.ts';
import { place } from '../../kit.ts';
import { RoadCls } from '../../site.ts';
import { pier, netRack, shed } from '../baiyue/kit.ts';
import { sub } from '../beidao/ships.ts';
import { At, boat, boxship, ferry, freighter, jetty, quay, sea, sts } from '../haiya1/lib.ts';
import { consist, depot, goods, track, wagon } from '../luoye/lib.ts';
import { floodMast } from '../xizhou/lib.ts';
import { derrick } from '../xifan/kit.ts';
import { clipper, crescent, dome, gull, skiff } from '../yinyue/kit.ts';
import { goddess, mass } from '../yinyue/marks.ts';
import { lighter } from '../yygang/kit.ts';
import { BRICK, BRICKWAY, CEM, CLOTH, CURB, DIRT, FLAGS, M, MC, NAVY, PI, PTILE, PWALL, PWHITE, Pen, TIN, TT, YARD, abs, awning, container, cos, crane, flag, folk, hash, hypot, jig, lamp3, lampPost, max, min, mix, mx, near2, palm, person, port, portAt, rect, rng, rubble, sin, slim, spot, stall, truck, wood, type Era } from './kit.ts';
import { HS, RAIL, SPUR, T, YQ, creek, floodY, lot, plain, ps, pw, type P } from './plan.ts';

/** 突堤：位置、半宽、长度 */ const PIERS = [{ s: -690, hw: 14, L: 300 }, { s: -230, hw: 14, L: 360 }, { s: 230, hw: 14, L: 360 }, { s: 690, hw: 14, L: 300 }];
const clear = (s: number, m: number): boolean => PIERS.every(q => abs(q.s - s) > q.hw + m), GULLS = (w: ReturnType<typeof portAt>, n: number, a: number, r: () => number): void => { for (let k = 0; k < n; k++) w.put(mix(-a, a, r()), r() * 260 - 20, r() * 6.28, 1, 2, p => gull(new Pen(p.m, p.lf, p.lod, () => 9 + k % 7 * 3, p.x, p.z, p.a, 9 + k % 7 * 3), k)); };

// ───────── 深水码头 ─────────
function front(ch: number, e: Era): void {
  const w = portAt(e, sea), d = portAt(e, () => YQ + .04), G = port(e), r = rng(5100);
  if (ch < T.parish + 1) { // 还是一片沙滩：拖上来的渔船、晾着的网
    near2(e, () => { for (let i = 0; i < 44; i++) { const s = mix(-HS, HS, r()); if (i % 3) G.put(s, -12 - r() * 14, PI / 2 + r() * .5, 5, 1, p => skiff(p, i, 5 + r() * 3)); else G.put(s, -34 - r() * 10, r() * .3, 7, 1, p => netRack(p, 12, i)); } GULLS(w, 20, HS, r); }, 1); for (let i = 0; i < 26; i++) { const s = mix(-HS, HS, r()); slim(e, () => G.put(s, -20 - r() * 6, 0, 5, 1, p => palm(p, 9 + i % 5, i))); } folk(G, 40, [-HS, -40, HS, -10], 5110, 'worker'); return;
  }
  const raw = ch < T.port, busy = ch >= T.marble, late = ch >= T.dam, day = ch >= T.red, rush = day && ch < T.siege, tight = ch >= T.law && ch < T.calm;
  quay(w, -HS - 56, raw ? 120 : HS + 56, YQ, 13, 26, 5120, { fender: true }); d.area(rect(-HS - 50, -26, raw ? 116 : HS + 50, 0), jig(CEM, .96), .96);
  if (raw) { // 填石头、打桩、一段一段往前接
    for (const [i, q] of PIERS.entries()) if (i < 2) jetty(w, q.s, 0, q.L, q.hw, 5140 + i * 30, { y: YQ + .04, done: i ? .3 : .7 }); near2(e, () => { for (let i = 0; i < 46; i++) rubble(G, mix(130, HS, r()), -30 + r() * 26, 4 + r() * 3, 3, 1.4 + r(), i, r() * 3); for (let i = 0; i < 18; i++) G.put(mix(-200, HS, r()), -44 - r() * 60, r() * 6, 4, 1, p => i % 3 ? goods(p, 'box', i) : truck(p, { seed: i, load: 'crates' })); }, 1); for (const s of [-500, 150, 560]) G.put(s, -40, 0, 34, 0, p => crane(p, 34, 30, s * .01, 3)); w.put(-330, 60, .1, 40, 0, p => freighter(p, 5, { L: 84, open: true, lit: .4 })); folk(G, 130, [-HS, -110, HS, -6], 5150, 'worker', undefined, .6); return;
  }
  for (const [i, q] of PIERS.entries()) {
    jetty(w, q.s, 0, q.L, q.hw, 5140 + i * 30, { y: YQ + .04, lamps: 2, lit: true }); const g = rng(5200 + i);
    for (let k = 0; k < 2; k++) for (const f of [-1, 1]) { const u = hash(i * 9 + k, f + 5), n = i * 7 + k * 3 + (f > 0 ? 40 : 1), t = 82 + k * 142, turn = n % 2 ? PI / 2 : -PI / 2; if (u > (busy ? .92 : .6)) continue; if (rush && i === 1 && !k) { w.put(q.s + f * (q.hw + 13), t, turn, 66, 0, p => ferry(p, n * 2 + 1, { L: 116, lit: .7 })); continue; }
      const L = 92 + n * 13 % 34; if (late && n % 3 === 0) w.put(q.s + f * (q.hw + 13), t, turn, 74, 0, p => boxship(p, n, { L: 138, load: .8, lit: .5 })); else if (n % 4 === 1 && !day) w.put(q.s + f * (q.hw + 7), t, turn, 36, 0, p => clipper(p, n, { L: 62, lit: .5 })); else w.put(q.s + f * (q.hw + 2 + L * .077), t, turn, L * .56, 0, p => freighter(p, n, { L, lit: .5, open: n % 2 === 0 })); }
    slim(e, () => { for (let k = 0; k < 4; k++) { const f = k % 2 ? 1 : -1; d.put(q.s + f * (q.hw - 2.6), 50 + k * 70, f > 0 ? -PI / 2 : PI / 2, 11, 1, p => derrick(p, k + i * 5, k % 3 > 0)); } });
    near2(e, () => { for (let k = 0; k < (busy ? 34 : 16); k++) { const s = q.s + (g() - .5) * q.hw * 1.5, t = 14 + g() * (q.L - 26), v = k % 7; if (v === 0) d.put(s, t, PI / 2, 4, 2, p => truck(p, { seed: k, load: k % 2 ? 'canvas' : 'crates' })); else if (v < 3 && late) d.put(s, t, PI / 2, 4, 1, p => container(p, { seed: k })); else d.put(s, t, g() * 6, 1.5, 2, p => goods(p, v % 2 ? 'sack' : 'box', k)); } });
    folk(d, busy ? 40 : 18, [q.s - q.hw * .8, 12, q.s + q.hw * .8, q.L - 10], 5300 + i * 90, 'worker', undefined, .55); if (rush && i === 1) folk(d, 210, [q.s - q.hw * .8, 6, q.s + q.hw * .8, 190], 5390, 'civ', undefined, .6);
    w.put(q.s, q.L - 4, 0, 3, 0, p => { const m = p.f(), n = p.lod > 1 ? 12 : 6; m.mat('plain', 'concrete_worn', MC.ceramic, { wear: .4 }); m.tube(0, YQ, 0, .9, YQ + 5, .7, n); m.mat('lamp', 'concrete', i % 2 ? mx(MC.scarlet, MC.hazard, .2) : mx(MC.olive, MC.ceramic, .3), { lit: .8 }); m.tube(0, YQ + 5, 0, .45, YQ + 5.8, .45, n); });
  }
  // 前沿的岸吊：工厂投产以后才有
  if (ch >= T.works) for (const [i, s] of (late ? [-520, -400, 400, 520, 60, -60] : [-460, 460]).entries()) d.put(s, -13.4, 0, 46, 0, p => sts(p, i + 2, { up: i % 3 === 1 ? 1.1 : 0, lit: true })); if (busy) for (const [i, s] of [-460, 460].entries()) w.put(s, 13, i ? 0 : PI, 74, 0, p => late ? boxship(p, 60 + i, { L: 140, load: .7, lit: .5 }) : freighter(p, 60 + i, { L: 112, lit: .5, open: true }));
  if (ch >= 1034 && ch < 1037) w.put(-120, 9, 0, 42, 0, p => sub(p, 5, 76));
  // 码头正中的圆台：照着银月湾立的雕像（807）
  if (busy) { w.put(0, 13, 0, 19, 0, p => { const m = p.f(), n = p.lod > 1 ? 32 : 14; m.mat('plain', 'concrete_worn', CEM, { wear: .4 }); m.tube(0, -10, 0, 15, YQ - .2, 15, n, false); m.mat('plain', 'plaster', MC.ceramic, { wear: .2 }); m.tube(0, YQ - .2, 0, 15.3, YQ + .1, 15.3, n); if (p.lod > 1) for (let i = 0; i < 22; i++) { const v = -.42 + i / 21 * (PI + .84); m.box(cos(v) * 14.7, YQ + .1, sin(v) * 14.7, .14, YQ + 1.1, .14); } }); d.put(0, 13, PI, 14, 0, p => goddess(p)); folk(d, 36, [-9, 2, 9, 24], 5450, 'civ', (s, t) => hypot(s, t - 13) < 6.5 || hypot(s, t - 13) > 14); }
  slim(e, () => { for (let s = -HS + 22, k = 0; s < HS; s += 46, k++) if (clear(s, 4)) d.put(s, -24, 0, 1.6, 1, p => busy ? lamp3(p, true) : lampPost(p, 6.4, true)); });
  near2(e, () => { for (let k = 0; k < (busy ? 250 : 110); k++) { const s = mix(-HS, HS, r()), t = -4 - r() * 16; if (!clear(s, -2)) continue; const v = k % 9; if (v === 0) d.put(s, t, r() * 6, 3, 2, p => wagon(p, k)); else if (v === 1 && late) d.put(s, t, 0, 4, 1, p => container(p, { seed: k })); else if (v === 2) d.put(s, t, r() < .5 ? 0 : PI, 4, 2, p => truck(p, { seed: k, load: (['crates', 'canvas', 'logs'] as const)[k % 3] })); else d.put(s, t, r() * 6, 1.4, 2, p => goods(p, k % 5 < 2 ? 'box' : 'sack', k)); } for (let k = 0; k < 26; k++) { const s = mix(-HS + 20, HS - 20, r()); if (clear(s, 34) && (abs(abs(s) - 460) > 90)) w.put(s, 5 + r() * 6, r() < .5 ? 0 : PI, 10, 1, p => k % 3 ? lighter(p, k, 11) : boat(p, 520 + k, { L: 15, lit: .5 })); } GULLS(w, 34, HS, r); }); folk(d, rush ? 420 : busy ? 230 : 110, [-HS, -22, HS, -3], 5500, rush ? 'civ' : 'worker', undefined, .5);
  for (const [k, s] of [-900, -300, 380, 1010].entries()) if (busy || k % 2) w.put(s, 760 + k * 137 % 300, k * 1.3, 62, 0, p => k % 3 ? freighter(p, 30 + k, { L: 108, lit: .5 }) : clipper(p, 30 + k, { L: 66, lit: .5, set: true })); for (const s of [-840, 0, 840]) d.put(s + 30, -20, 0, 1, 1, p => flag(p, 11, NAVY, MC.ceramic));
  /* 戒严：码头上设了路障和岗哨（958） */ if (tight) near2(e, () => { for (let k = 0; k < 60; k++) d.put(mix(-HS, HS, hash(k, 3)), -20 + hash(3, k) * 6, k, 1, 2, p => person(p, { seed: k, pose: 'stand', kit: 'worker' })); });
}

// ───────── 货仓和铁路 ─────────
type R3 = [number, number, number]; const DY = .24;
/** 铁路中线按二十来米一个点取样 */ export const railPts = (L: P[], keep: (x: number, z: number) => boolean): R3[] => { const o: R3[] = []; for (let i = 0; i + 1 < L.length; i++) { const n = max(1, Math.round(Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]) / 22)); for (let k = 0; k < n; k++) { const x = mix(L[i][0], L[i + 1][0], k / n), z = mix(L[i][1], L[i + 1][1], k / n); if (keep(x, z)) o.push([x, z, plain(x, z) + DY]); } } return o; };
function depots(ch: number, e: Era): void {
  const S = port(e), r = rng(5700); if (ch < T.parish + 1) { near2(e, () => { for (let i = 0; i < 60; i++) { const s = mix(-880, 880, r()), t = mix(-158, -46, r()); S.put(s, t, 0, 5, 1, p => i % 3 ? palm(p, 8 + i % 6, i) : netRack(p, 10, i)); } }, 1); return; }
  const raw = ch < T.port, late = ch >= T.dam; S.area(rect(-890, -161, 890, -27), raw ? DIRT : mx(BRICKWAY, YARD, .45), .95); if (raw) { near2(e, () => { for (let i = 0; i < 90; i++) S.put(mix(-880, 880, r()), mix(-155, -40, r()), r() * 6, 3, 2, p => i % 4 ? goods(p, i % 2 ? 'box' : 'sack', i) : truck(p, { seed: i, load: 'logs' })); }); folk(S, 120, [-880, -150, 880, -40], 5710, 'worker', undefined, .6); return; }
  for (const t of [-34, -156]) S.street([[-886, t], [886, t]], 4.6, RoadCls.St, { ruin: .18, lamps: false }); for (const s of [-780, -520, -260, 0, 260, 520, 780]) S.street([[s, -28], [s, -161]], 4.2, RoadCls.St, { ruin: .18, lamps: false });
  for (let i = 0; i < 6; i++) { const s0 = -780 + i * 260; for (let j = 0; j < 3; j++) { const s = s0 + 48 + j * 82, k = i * 4 + j; depot(S, s, -62, 37, 15, 7.2 + hash(k, 3) * 1.6, { c: k % 3 ? jig(BRICK[k % 3], .98) : CEM, roof: k % 2 ? PTILE[k % 4] : TIN[k % 4], brick: k % 3 > 0, dock: [-1, 1], seed: 60 + k, busy: .9 }); if ((i + j) % 4 === 3 && late) near2(e, () => { for (let q = 0; q < 14; q++) S.put(s - 30 + q % 7 * 10, -122 - (q / 7 | 0) * 14, 0, 7, 1, p => { container(p, { seed: q + k }); if (q % 3) container(p.at(0, 0, 0, true, 2.6), { seed: q + k + 5 }); }); }, 1); else S.bld(s, -132, 37, 13, 6.8, M.Shed, 'shed', k % 2 ? 'brick' : 'corrugated', k % 2 ? BRICK[k % 3] : TIN[(k + 1) % 4], { roof: 'corrugated', rtint: TIN[k % 4], wear: .3, green: 0, lit: .5 }); } }
  const R = railPts(RAIL.slice(0, 4), (x, z) => ps(x, z)[0] > -888); track(e, R, { low: DY }); const R2 = Array.from({ length: 60 }, (_, i): R3 => { const q = pw(mix(700, -700, i / 59), -100.5); return [q[0], q[1], plain(q[0], q[1]) + DY]; }); track(e, R2, { low: DY }); consist(e, R, 420, ['loco', 'box', 'box', 'box', 'flat', 'flat', 'tank', 'box'], 1, .43); consist(e, R2, 1080, ['loco', 'coal', 'coal', 'coal', 'box', 'box', 'box', 'flat', 'flat'], -1, .43);
  slim(e, () => { for (let s = -830; s < 860; s += 90) S.put(s, -40.5, 0, 1.6, 1, p => lampPost(p, 6.4, true)); }); for (let s = -650; s < 800; s += 434) floodMast(S, s, -113, 16, true); near2(e, () => { for (let k = 0; k < 90; k++) { const s = mix(-870, 870, r()), t = [-34, -156, -84][k % 3] + (r() - .5) * 5; S.put(s, t, r() < .5 ? 0 : PI, 3, 2, p => k % 5 === 0 ? truck(p, { seed: k, load: (['crates', 'canvas', 'logs'] as const)[k % 3], lights: true }) : k % 5 < 3 ? wagon(p, k) : goods(p, k % 2 ? 'sack' : 'box', k)); } }); folk(S, 190, [-870, -158, 870, -30], 5750, 'worker', (_s, t) => t < -46 && t > -78 || t < -88 && t > -106 || t < -118 && t > -146, .5);
}
/** 货仓以外的铁路：贴着老城出城，还有进厂的支线 */
function rails(ch: number, e: Era): void {
  if (ch < T.port) return; const keep = (x: number, z: number): boolean => x > -7000 && z > -6600, R = railPts(RAIL, (x, z) => { const [s, t] = ps(x, z); return s < -884 && !(s < -1170 && s > -1350 && t < -1112 && t > -1568) && keep(x, z); }), cut = R.findIndex(q => ps(q[0], q[1])[1] < -1560); track(e, R.slice(0, cut), { low: DY }); track(e, R.slice(cut), { low: DY }); if (ch >= T.works) { track(e, railPts(SPUR, (x, z) => ps(x, z)[0] > -1948), { low: DY }); consist(e, R.slice(cut), 900, ['loco', 'coal', 'coal', 'coal', 'coal', 'box', 'box', 'box'], -1, .43); }
}

// ───────── 老码头：小河口的渔船码头、广场和教堂 ─────────
/** 小教堂：白墙、三座银色小圆顶（779） */
export function oldChurch(p: Pen, lit: number): void {
  const m = p.f(), L = p.lod, W = PWALL[0]; m.mat('plain', 'plaster', W, { wear: .35 }); m.box(0, -1, 0, 9, 10.5, 17); m.mat('panelwall', 'concrete', mx(MC.concrete, MC.ceramic, .4), { wear: .4 }); m.box(0, -1, 0, 9.4, 1.3, 17.4, { top: true }); m.box(0, 10.3, 0, 9.5, 11, 17.5, { bottom: true }); dome(m, 0, 11, 4, 6.4, 3.4, L, mx(MC.alloy, MC.ceramic, .35), W, { win: 8 }); crescent(m, 0, 26.6, 4, 1.4, L); for (const f of [-1, 1]) { m.mat('plain', 'plaster', W, { wear: .35 }); m.box(f * 7.4, 0, -15.6, 2.6, 16, 2.6); dome(m, f * 7.4, 16, -15.6, 2.7, .8, L, mx(MC.alloy, MC.ceramic, .35), W); crescent(m, f * 7.4, 21.6, -15.6, .7, L); }
  if (L < 1) return; wood(m, mx(MC.soil, MC.rust, .3, .7)); m.box(0, 0, -17.1, 1.5, 4.2, .1); m.mat(lit > .3 ? 'curtain' : 'plain', 'concrete', lit > .3 ? TT.warm : NAVY, { lit: .6 }); m.tube(0, 7.4, -17.05, 1.5, 7.45, 1.5, 14); for (const f of [-1, 1]) for (const t of [-9, -4, 1, 6, 11]) m.box(f * 9.05, 3, t, .06, 7.6, .8);
}
function wharf(ch: number, e: Era): void {
  const { S, a, b } = spot(e, 'wharf'), C = pw(1255, -235), wet = ch >= T.flood && ch < T.drain, old = ch < T.marble, W = portAt(e, wet ? (x, z) => max(0, floodY(x, z, ch)) : sea), r = rng(5900), way = old ? DIRT : BRICKWAY; void C;
  S.area(rect(-a, -b, a, b), way, .94); S.area(rect(-70, -80, 110, 120), old ? mx(DIRT, FLAGS, .5) : FLAGS, .95); if (!old) S.area(rect(-74, -84, 114, -80), CURB, .96); S.put(-128, -40, -PI / 2, 24, 0, p => oldChurch(p, .7)); mass(S, -128, 40, 12, 7, { fl: 2, seed: 71, c: PWALL[1], y: plain(...S.w(-128, 40)) + .1, tile: PTILE[1] }, -PI / 2); // 教堂和神父的房子
  // 沿河的木码头：河面在东边，从岸边伸出去
  const bank = (t: number): number => { let s = 1400; while (s < 1700 && creek(...pw(s, t)) > 3) s += 2; return s; }; for (let i = 0; i < 6; i++) { const t = -410 + i * 62, s = bank(t); if (s > 1690) continue; const X = new At(e, pw(s - 6, t), -.692 - PI / 2, wet ? (x: number, z: number) => max(0, floodY(x, z, ch)) : sea); pier(X, 0, 0, 34, 2.2, 5910 + i, { y: wet ? 1.2 : 2.6, rail: i % 2, done: wet && i % 2 ? .5 : 1 }); near2(e, () => { for (let k = 0; k < 5; k++) X.put((k % 2 ? 1 : -1) * (4.6 + r() * 2), 6 + k * 6, PI / 2 + r() * .4 - .2, 6, 1, p => skiff(p, i * 7 + k, 5 + r() * 3)); }, 1); }
  // 渔棚、晾网架、鱼摊
  for (let i = 0; i < 7; i++) S.put(150, -170 + i * 52, PI / 2, 12, 1, p => shed(p, { a: 9, b: 5, h: 3.8, seed: i + 3, lit: .4, roof: i % 2 ? 'tin' : 'thatch' })); near2(e, () => { for (let i = 0; i < 9; i++) S.put(122, -180 + i * 40, PI / 2, 7, 1, p => netRack(p, 12, i)); if (!wet) for (let i = 0; i < 22; i++) S.put(-60 + i % 8 * 22, [-110, -96, 132][i % 3], i % 3 === 2 ? PI : 0, 3, 1, p => awning(p, { seed: i, thatch: old && i % 2 === 0, what: 'goods', c: CLOTH[i % 6] })); });
  for (let i = 0; i < 8; i++) slim(e, () => S.put(-80 + i * 27, 150, 0, 5, 1, p => palm(p, 10 + i % 4, i + 60)));
  if (ch >= T.drain && ch < T.parish) { // 公审：木板搭的高台、长桌、一圈士兵、满广场的人（780）
    S.put(20, -52, 0, 17, 0, p => { const m = p.f(); wood(m, mx(MC.sand, MC.soil, .4, .86), 3); m.box(0, 1.5, 0, 15, 1.7, 5, { bottom: true }); for (let i = -6; i <= 6; i++) for (const f of [-1, 1]) m.box(i * 2.4, -.2, f * 4.6, .12, 1.5, .12); m.box(0, 1.7, 2.4, 6, 2.5, .5); m.box(-11, 1.7, -1, 1.1, 2.7, .08); m.box(-11, 1.7, 1.2, 1.1, 2.7, .08); for (const f of [-1, 1]) m.box(-11 + f * 1.1, 1.7, .1, .05, 2.7, 1.1); for (const f of [-1, 0, 1]) m.box(f * 3, 1.7, 3.6, .5, 2.9, .4); m.mat('plain', 'plaster', PWHITE, { wear: .4 }); m.quad([[-9, 3, 4.9], [9, 3, 4.9], [9, 4.8, 4.9], [-9, 4.8, 4.9]], [0, 0, -1], [[0, 0], [18, 0], [18, 1.8], [0, 1.8]]); m.quad([[9, 3, 4.9], [-9, 3, 4.9], [-9, 4.8, 4.9], [9, 4.8, 4.9]], [0, 0, 1], [[0, 0], [18, 0], [18, 1.8], [0, 1.8]]); wood(m, mx(MC.sand, MC.soil, .4, .8), 5); for (const f of [-1, 1]) m.box(f * 9.1, 1.7, 4.9, .08, 5, .08); });
    near2(e, () => { for (let i = 0; i < 30; i++) S.put(-14 + i * 2.4, -61, 0, 1, 2, p => person(p, { seed: i, pose: 'stand' })); }); S.e; folk(S, 900, [-50, -42, 90, 34], 5960, 'civ', undefined, .04); folk(S, 420, [-68, 34, 108, 118], 5961, 'civ', undefined, .1);
  } else folk(S, wet ? 0 : old ? 90 : 190, [-90, -b + 20, 130, b - 20], 5970, old ? 'worker' : 'civ', undefined, .4);
  if (!wet && !old) { near2(e, () => { for (let i = 0; i < 18; i++) S.put(-58 + i % 6 * 32, 20 + (i / 6 | 0) * 26, 0, 3, 1, p => stall(p, i, CLOTH[i % 6])); }); for (const [s, t] of [[-66, -70], [20, -70], [104, -70], [-66, 110], [104, 110]]) S.put(s, t, 0, 1.6, 1, p => lamp3(p, true)); } if (wet) near2(e, () => { for (let i = 0; i < 24; i++) W.put(1255 + mix(-160, 160, r()), -235 + mix(-170, 170, r()), r() * 6, 4, 1, p => i % 3 ? raft(p, i) : skiff(p, i, 6)); }, 1);
}
/** 几根木头绑成的筏子，上面坐着人（779） */
export function raft(p: Pen, seed: number, men = 3): void { const m = p.f(), n = p.lod > 1 ? 7 : 3; for (let i = 0; i < n; i++) { wood(m, jig(mx(MC.sand, MC.soil, .5, .8), .85 + hash(i, seed) * .3), seed + i); m.limb([[-2.4, .1, (i - (n - 1) / 2) * 3.2 / n], [2.4, .1, (i - (n - 1) / 2) * 3.2 / n]], [1.5 / n, 1.4 / n], 7, true); } wood(m, mx(MC.sand, MC.soil, .3, .8)); for (const s of [-1.7, 1.7]) m.box(s, .26, 0, .1, .36, 1.7); if (p.lod > 1) for (let i = 0; i < men; i++) person(p.at(-1.4 + i * 1.3, (i % 2 - .5) * .8, i * 2, true, .32), { seed: seed * 3 + i, pose: i ? 'stand' : 'talk' }); }

const strip = (L: P[], w: number): P[] => { const n = L.map((q, i) => { const a = L[max(0, i - 1)], b = L[min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w]; }); return [...L.map((q, i): P => [q[0] + n[i][0], q[1] + n[i][1]]), ...L.map((q, i): P => [q[0] - n[i][0], q[1] - n[i][1]]).reverse()]; };
export const PORT_PLACES: Place[] = [
  place('mm:front', lot('front'), [T.parish + 1, T.port, T.marble, T.works, T.dam, T.red, T.siege, T.law, T.calm, 1034, 1037], front), place('mm:depots', lot('depots'), [T.parish + 1, T.port, T.dam], depots),
  place('mm:rails', strip(RAIL.slice(2), 12), [T.port, T.works], rails), place('mm:wharf', lot('wharf'), [T.flood, T.drain, T.parish, T.marble], wharf),
];
