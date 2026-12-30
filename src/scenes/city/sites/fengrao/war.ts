// 丰饶之都的战场（431–442）。
// 写到的：上千门 97 毫米滑膛炮推上河堤，近百门 230 毫米铸铁臼炮，三十门 100 毫米榴弹炮，还有煤气罐做的火箭；敌人三面围住，在五公里以内挖战壕（431）；439 章从西面、北面强攻，堤面起火冒烟，堤上开门放坦克进来；442 章钢铁之心号压制，围城的阵线瓦解，战壕里的人看得到河堤。
// 推测：火炮怎么排、战壕的走向、弹坑的位置。446 章以后填平，只留下颜色深一点的印子，堤上留几十门炮守着。
import { place, type Era, type Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import type { Fire } from '../../fx.ts';
import { crate, crater, flag, sandbags, tent, truck } from '../../north/kit.ts';
import { airship } from '../luoye/airship.ts';
import { nomad, slim, wagon, wire } from '../luoye/lib.ts';
import { GW, H, N, R, STEP, polar } from '../oasis/dam.ts';
import { lift } from '../oasis/land.ts';
import { dugout, gun, trench, wreck } from '../xizhou/war.ts';
import { rank } from '../xiongshi/quarter.ts';
import { IRON, MC, PI, RED, Site, T as TT, abs, balls, cannon, cos, floor, hypot, max, min, mortar, mx, pennant, rng, round, sin } from './kit.ts';
import { GATE, T, TAU, level } from './plan.ts';

const near2 = (e: Era, f: () => void) => slim(e, f, 2), wrap = (a: number) => ((a + PI) % TAU + TAU) % TAU - PI;
const ring = (r0: number, r1: number, a0: number, a1: number, n = 24): P[] => [...Array.from({ length: n + 1 }, (_, i) => polar(a0 + (a1 - a0) * i / n, r1)), ...Array.from({ length: n + 1 }, (_, i) => polar(a1 + (a0 - a1) * i / n, r0))];
/** 三面：西、北、南；东面朝着王都，没有被围 */ const SIDES: [number, number][] = [[PI, .27], [-PI / 2, .24], [PI / 2, .2]];
const facing = (a: number): number => min(...SIDES.map(q => abs(wrap(a - q[0]))));
/** 堤顶的炮位。s 朝外 */
const guns: Place = place('fr:guns', ring(R - 60, R + 60, 0, TAU, 96), [T.siege, T.win, T.calm], (ch, e) => {
  const full = ch >= T.siege && ch < T.calm, busy = ch >= T.siege && ch < T.win; for (let k = 0; k < N; k++) {
    const a0 = k * STEP, f = facing(a0); if (f > .86 || !full && k % 8 !== 3) continue; const gate = Object.values(GATE).includes(k as never); for (let i = 0; i < (full ? 6 : 1); i++) {
      const a = a0 + ((i + .5) / (full ? 6 : 1) - .5) * STEP, S = new Site(e, polar(a, R + 23), a), sd = k * 7 + i, up = 100; void gate; if (busy && (sd * 37) % 100 < 9) { S.put(0, 0, 0, 4, 1, p => { const m = lift(p, up).f(); m.mat('metal', 'rust', IRON, { soot: .8, wear: 1 }); m.box(0, 0, 0, 1.4, .3, .8); m.bar([-1, .2, .3], [1.6, .9, -.4], .3); }); continue; }
      const how = f < .3 && (k + i) % 9 === 4 && abs(wrap(a - PI)) < .5; S.put(0, 0, 0, 5, 1, p => { const q = lift(p, up); if (how) gun(q, { seed: sd, el: .5 }); else cannon(q, sd); }); if (!full) continue;
      S.put(0, 0, 0, 6, 2, p => { const q = lift(p, up); sandbags(q, [[-1, -4.2], [2.6, -3.4], [3.3, -1.1]], 4, sd); sandbags(q, [[3.3, 1.1], [2.6, 3.4], [-1, 4.2]], 4, sd + 1); balls(q.at(-2, 3.1, 0, true), .11, sd); }); if (busy) for (let j = 0; j < 3; j++) S.put(-2 - j * .7, (j - 1) * 1.4, sd + j, 1, 2, p => nomad(lift(p, up), sd * 3 + j));
      if (i % 3 === 1 && k % 2) { const M = new Site(e, polar(a, R - 6), a); M.put(0, 0, 0, 6, 1, p => mortar(lift(p, up), sd)); M.put(-3.4, 0, 0, 3, 2, p => { const q = lift(p, up); balls(q, .16, sd); const m = q.f(); for (let j = 0; j < 4; j++) crate(m, -1.8, -1.8 + j * 1.2, .5, .42, .34, TT.plank, 0, j); }); }
      /* 煤气罐火箭架（431） */ if (busy && i === 5 && k % 3 === 0) new Site(e, polar(a, R - 16), a).put(0, 0, 0, 5, 2, p => { const m = lift(p, up).f(); m.mat('plain', 'bark', TT.old, { wear: .8 }); for (const t of [-1.6, 0, 1.6]) { m.bar([-1.6, .3, t], [1.4, 1.9, t], .16); m.bar([1.1, 0, t], [1.1, 1.7, t], .14); } m.mat('metal', 'rust', mx(MC.vaultBlue, MC.rust, .3), { wear: .6 }); for (const t of [-1.6, 0, 1.6]) m.limb([[-1.2, .8, t], [-1.1, .86, t], [.2, 1.56, t], [.4, 1.66, t]], [.1, .26, .26, .08], 10, true); });
    }
    /* 堤顶中线：弹药堆、帐篷、大车、歇着的人和伤员棚 */ if (full) { const M = new Site(e, polar(a0, R + 4), a0 + PI / 2); near2(e, () => { for (let j = 0; j < 8; j++) { const s = -112 + j * 32 + (k * 7) % 9, sd = k * 11 + j; if (busy || j % 3 === 0) M.put(s, 6 - j % 2 * 14, 0, 5, 2, p => { const q = lift(p, 100); if (sd % 3 === 0) tent(q, { w: 3.2, d: 2.6, c: [TT.khaki, TT.olive, TT.tarp][sd % 7 % 3], seed: sd }); else if (sd % 3 === 1) { const m = q.f(); for (let i = 0; i < 10; i++) crate(m, (i % 5 - 2) * 1.25, floor(i / 5) * 1.1, .55, .45, .38, i % 4 ? TT.plank : TT.old, 0, sd + i); for (let i = 0; i < 4; i++) crate(m, (i - 1.5) * 1.25, .5, .55, .45, .38, TT.plank, .78, sd + i); balls(q.at(4.4, .5, 0, true), .16, sd); } else wagon(q, sd); }); if (busy) for (let i = 0; i < 3; i++) M.put(s + 5 + i * 1.7, (sd * 3 + i * 5) % 9 - 4, sd + i, 1, 2, p => nomad(lift(p, 100), sd * 5 + i)); } }); if (busy) for (let j = 0; j < 4; j++) M.put(-96 + j * 64, 17, 0, 8, 1, p => sandbags(lift(p, 100), [[-7, .4], [-2.5, -.3], [2.5, .4], [7, -.2]], 5, k + j)); }
    if (full && k % 4 === 2) new Site(e, polar(a0, R + 28), a0).put(0, 0, PI / 2, 5, 1, p => { const q = lift(p, 100); k % 8 === 2 ? pennant(q, 12, 1.3, k) : flag(q, 12, RED, MC.sand); });
  } void H; void GW; });
/** 围城的战壕。三面各两道主壕，之间有交通壕；外头是炮位和营地 */
const lines: Place = place('fr:lines', [[-17000, -17000], [17000, -17000], [17000, 17000], [-17000, 17000]], [T.siege, T.storm, T.win, T.calm, 470], (ch, e) => {
  if (ch < T.siege || ch >= 470) return; const W = new Site(e, [0, 0], 0), fresh = ch < T.calm, rout = ch >= T.win, burnt = ch >= T.storm, soil = mx(MC.soil, MC.sand, .4, .82); for (const [side, [am, half]] of SIDES.entries()) {
    const zig = (r: number, a0: number, a1: number, seed: number): P[] => { const n = round((a1 - a0) * r / 34); return Array.from({ length: n + 1 }, (_, i) => polar(a0 + (a1 - a0) * i / n, r + (i % 2 ? 13 : -13) + 60 * sin(i * .21 + seed))); };
    const main = [zig(13300, am - half, am + half, side), zig(13900, am - half * .9, am + half * .9, side + 2)]; for (const [j, L] of main.entries()) for (let i = 0; i < L.length - 1; i += 12) { const c = L.slice(i, i + 13); W.area([...c.map(q => { const k = 1 - 5 / hypot(q[0], q[1]); return [q[0] * k, q[1] * k] as P; }), ...c.slice().reverse().map(q => { const k = 1 + 5 / hypot(q[0], q[1]); return [q[0] * k, q[1] * k] as P; })], soil, fresh ? .9 : .4); if (fresh) trench(W, c, 1, side * 40 + j * 9 + i); }
    /* 交通壕和往前挖的坑道 */ for (let i = 0; i < 10; i++) { const a = am + half * (i / 4.5 - 1) * .86, L: P[] = Array.from({ length: 9 }, (_, k) => polar(a + (k % 2 ? 1 : -1) * 13 / 13000, 12700 + k * 150)); W.area([...L.map(q => [q[0] - 4 * sin(a), q[1] + 4 * cos(a)] as P), ...L.slice().reverse().map(q => [q[0] + 4 * sin(a), q[1] - 4 * cos(a)] as P)], soil, fresh ? .85 : .35); if (fresh) trench(W, L, i % 2 ? 1 : -1, side * 50 + i); }
    /* 弹坑：越靠近河堤越密 */ const r = rng(439 + side), n = burnt ? 520 : 90; for (let i = 0; i < n; i++) { const a = am + (r() * 2 - 1) * half * 1.15, q = 10130 + r() * 3450, c = polar(a, q), k = 2.5 + r() ** 2 * 11; if (Object.values(GATE).some(g => abs(wrap(a - g * STEP)) * q < 24)) continue; if (fresh) crater(W, c[0], c[1], k, i + side * 300, burnt && !rout ? .8 : .4); else W.spot(c[0], c[1], k * 1.4, soil, .4, .3, i); }
    if (!fresh) continue; /* 烧焦的麦田 */ if (burnt) for (let i = 0; i < 16; i++) { const c = polar(am + (r() * 2 - 1) * half, 10300 + r() * 2700); W.spot(c[0], c[1], 40 + r() * 90, mx(MC.graphite, MC.soil, .45, .7), .55, .4, i + side * 20); }
    /* 炮位、营地、铁丝网、翻倒的车 */ for (let i = 0; i < 14; i++) { const a = am + half * (i / 6.5 - 1) * .92, S = new Site(e, polar(a, 14800 + (i % 3) * 60), a); if (!(rout && i % 3)) S.put(0, 0, PI, 7, 1, p => gun(p, { seed: i, c: TT.khaki, el: .5 })); S.put(0, 0, PI, 7, 1, p => sandbags(p, Array.from({ length: 9 }, (_, j) => [cos(-1.6 + j * .4) * 5.2, sin(-1.6 + j * .4) * 5.2] as P), 5, i)); if (i % 2) dugout(new Site(e, polar(a, 14060), a + PI / 2), 0, 0, 0, i, !rout); } for (let i = 0; i < 60; i++) { const a = am + half * (i / 29.5 - 1), S = new Site(e, polar(a, 13210), a + PI / 2); S.put(0, 0, 0, 14, 2, p => wire(p, 13, i)); }
    near2(e, () => { for (let g = 0; g < 4; g++) { const a = am + half * (g / 1.5 - 1) * .7, S = new Site(e, polar(a, 15700), a + PI / 2); for (let i = 0; i < 48; i++) { if (rout && i % 3) continue; S.put(((i % 12) - 5.5) * 15, floor(i / 12) * 16, 0, 6, 2, p => tent(p, { w: 3.4, d: 2.8, c: [TT.khaki, TT.olive, TT.tarp][i % 3], seed: i + g * 50 })); } for (let i = 0; i < 9; i++) S.put(-70 + i * 17, 76, PI / 2, 5, 2, p => truck(p, { kind: 'cargo', load: i % 2 ? 'crates' : 'canvas', seed: i, c: TT.khaki })); if (!rout) for (let i = 0; i < 6; i++) S.put(-60 + i * 24, -20, 0, 7, 2, p => rank(p, Array.from({ length: 30 }, (_, q) => [(q % 10 - 4.5) * 1.4, (floor(q / 10) - 1) * 1.6]), { seed: i + g })); S.put(0, -34, 0, 3, 2, p => flag(p, 11, MC.sand, MC.graphite)); } });
    if (burnt) for (let i = 0; i < 12; i++) { const c = polar(am + (r() * 2 - 1) * half, 10260 + r() * 2300); wreck(W, c[0], c[1], r() * TAU, i + side * 13); }
  } void max; });
/** 439–441：堤面起火，堤外也在烧；442–445 只剩几处残烟 */
export const smoke: Fire[] = [
  ...SIDES.slice(0, 2).map(([am, half]): Fire => ({ at: Array.from({ length: 8 }, (_, i): [number, number, number, number, number] => { const q = polar(am + half * (i / 3.5 - 1) * 1.25 + (i % 3) * .013, R + (i % 2 ? 14 : -12)); return [q[0], q[1], 230 + i % 3 * 90, .95, 101]; }), from: T.storm, to: T.win, black: true, R: 6500 })),
  ...SIDES.slice(0, 2).map(([am, half]): Fire => ({ at: Array.from({ length: 9 }, (_, i): [number, number, number, number, number] => { const q = polar(am + half * (i / 4 - 1), 10500 + (i * 577) % 2300); return [q[0], q[1], 150 + i % 4 * 50, .7, 2]; }), from: T.storm, to: T.calm, black: true, R: 6500 })),
];
/** 442：钢铁之心号在云层底下巡航，压着城西的围城阵线。高度和航向是推测 */
const ship: Place = place('fr:ship', [[-2700, -1000], [-1500, -1000], [-1500, 200], [-2700, 200]], [T.win, T.calm], (ch, e) => { if (ch >= T.win && ch < T.calm) airship(e, 400, level(-2100, -420), { x: -2100, z: -420, a: .42, H: 860, ours: true, fly: true }); });
export const wars: Place[] = [guns, lines, ship];
