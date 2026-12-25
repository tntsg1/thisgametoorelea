// 奇点城的方块（617 起）：一格一格排得整整齐齐的预制板楼，一格住一区一千人。每片五格见方，同一片用一样的排法和色带，片和片之间不同。
// 写到的：十人一组、十组一队、十队一区，住成一个个“方块”（617）；902 年二十万人，整齐的板楼一格一格排开，一条宽敞的公路从入口直通赵府，两边是一样的路灯和绿化带，食堂很宽敞。学校、门诊、供销社、球场和晾衣架是推测。
import { M } from '../../city.ts';
import type { Era, Place } from '../../kit.ts';
import type { Box } from '../../poly.ts';
import { RoadCls } from '../../site.ts';
import { bushes, flag, trees } from '../../north/kit.ts';
import { celled } from '../cells.ts';
import { slim } from '../luoye/lib.ts';
import { people } from '../xizhou/folk.ts';
import { convoy } from '../xizhou/lib.ts';
import { join, works } from '../xizhou/dawn.ts';
import { sidewalk, stop, strollers } from '../xizhou/shops.ts';
import { HUE, MC, Site, jig, mx, neat, rng, type P, type RGB } from '../haiya1/lib.ts';
import { rowTrees } from '../yongdong/lib.ts';
import { cabins } from '../luoye/town.ts';
import { BAND, COURT, COURT2, DIRT, LAWN, PATH, PAVE, ROOFS, WALLS, bikeShed, canteen, dryers, gable, hoop, lamp2, notice, porch, seat, site, word } from './kit.ts';
import { ANG, AVE, PS, PT, RING, STAGES, T, T0, at, cellOf, cells, grown, line, rect, sdPoly, type Cell, type Lot } from './plan.ts';

type Quad = [number, number, number, number];
const big5 = (k: number): boolean => ((k % 5) + 5) % 5 === 0, HW = (k: number): number => big5(k) ? 5.4 : 3.6;
interface Lane { p: P[]; hw: number; h0: number; h1: number; k: number; main: boolean }
let last: { ch: number; q: { on: Cell[]; R: number; lanes: Lane[] } } | undefined;
/** 街：方块四周都有。南北向的一整条画到底，东西向的在路口接上去。压在旧城环路里面的一段不画 */
function lay(ch: number) {
  if (last?.ch === ch) return last.q; const R = grown(ch), on = cells().filter(c => c.ord < R), has = (i: number, j: number) => { const c = cellOf(i, j); return !!c && c.ord < R; }, lanes: Lane[] = [], V = new Set<string>(), H = new Set<string>();
  /* 竖线 i 是第 i 列左边那条；大道两边没有另外的街 */ for (const c of on) { if (c.i !== 0) V.add(c.i + ',' + c.j); if (c.i !== -1) V.add(c.i + 1 + ',' + c.j); H.add(c.i + ',' + c.j); H.add(c.i + ',' + (c.j + 1)); }
  const vs = (i: number): number => (i <= -1 ? -AVE.w : AVE.w) + (i === 0 ? 0 : i * PS) + (i <= -1 ? 0 : 0), clip = (a: P, b: P, hw: number, h0: number, h1: number, k: number, main: boolean) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 3)); let run: number[] = []; const end = () => { if (run.length > 6) { const u = run[0] / n, v = run[run.length - 1] / n; lanes.push({ p: line([[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]]), hw, h0: u > 0 ? 5 : h0, h1: v < 1 ? 5 : h1, k, main }); } run = []; };
    for (let i = 0; i <= n; i++) { const u = i / n; if (sdPoly(RING, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u) < -1) end(); else run.push(i); } end(); };
  const cols = new Map<number, number[]>(); for (const v of V) { const [i, j] = v.split(',').map(Number); if (!cols.has(i)) cols.set(i, []); cols.get(i)!.push(j); }
  for (const [i, js] of cols) { js.sort((a, b) => a - b); for (let a = 0; a < js.length;) { let b = a; while (b + 1 < js.length && js[b + 1] === js[b] + 1) b++; const s = vs(i); clip([s, T0 + js[a] * PT - (H.has(i + ',' + js[a]) || H.has(i - 1 + ',' + js[a]) ? HW(js[a]) : 0)], [s, T0 + (js[b] + 1) * PT + HW(js[b] + 1)], HW(i), 0, 0, i * 31 + js[a], big5(i)); a = b + 1; } }
  for (const v of H) { const [i, j] = v.split(',').map(Number), t = T0 + j * PT, inner = t > 500 ? AVE.hw : 5.4, s0 = i === 0 ? inner : vs(i), s1 = i === -1 ? -inner : vs(i + 1); clip([s0, t], [s1, t], HW(j), i === 0 ? 0 : HW(i), i === -1 ? 0 : HW(i + 1), i * 17 + j * 5, big5(j)); }
  void has; const q = { on, R, lanes }; last = { ch, q }; return q;
}
/** 街上的热闹程度 */
const busy = (s: number, t: number): number => Math.max(.16, Math.min(1, 1.05 - Math.min(Math.abs(s) / 700, Math.hypot(s, t - 560) / 1400)));
const TREES: [number, number][] = [[12, 8], [10, 7], [14, 9], [9, 6]];
/** 一种排法：板楼中心、半长、半宽、转角；食堂；空场 */
interface Form { slabs: [number, number, number, number][]; hall: [number, number]; court: Quad; dry: [number, number][] }
const FORMS: Form[] = [
  { slabs: [[-40, -48, 0, 0], [40, -48, 0, 0], [-40, -4, 0, 0], [-40, 40, 0, 0], [40, 40, 0, 0]], hall: [40, -6], court: [9, 13, 73, 20], dry: [[-40, -26], [-40, 18], [40, 60]] },
  { slabs: [[-40, -55, 0, 0], [40, -55, 0, 0], [-40, 52, 0, 0], [40, 52, 0, 0], [-72, 0, 1, 0]], hall: [52, -2], court: [-40, -20, 12, 14], dry: [[-40, -36], [30, -36], [0, 33]] },
  { slabs: [[-40, 48, 0, 0], [40, 48, 0, 0], [40, 4, 0, 0], [-40, -40, 0, 0], [40, -40, 0, 0]], hall: [-40, 4], court: [-73, 14, -9, 24], dry: [[40, 26], [40, -18], [-40, -62]] },
];
/** 住宅方块 */
function dorm(e: Era, c: Cell, sec: boolean, stage: number, lit: number): void {
  const di = Math.floor(c.i / 5), dj = Math.floor(c.j / 5), v = ((di * 2 + dj * 3) % 4 + 4) % 4, F = FORMS[((di + dj * 2) % 3 + 3) % 3], col = BAND[v], wall = WALLS[(v + 1) % 4], roof = ROOFS[v], S = site(e, c.s, c.t), r = rng(c.seed), free = (s: number, t: number, a: number, b: number): boolean => !c.cut || [[-a, -b], [a, -b], [a, b], [-a, b], [0, -b], [0, b], [-a, 0], [a, 0]].every(([x, z]) => sdPoly(RING, c.s + s + x, c.t + t + z) > 11), hx = PS / 2 - 9, hz = PT / 2 - 9;
  const near = Math.abs(c.i + .5) < 1 ? 1 : 0, fl = 5 + near + (v % 2), H = fl * 2.8 + 1, on = F.slabs.map((q, k) => ({ s: q[0], t: q[1], a: q[2] ? 6.3 : 34, b: q[2] ? 34 : 6.3, g: q[2] ? Math.PI / 2 : 0, k })).filter(q => free(q.s, q.t, q.a, q.b)), hall = free(F.hall[0], F.hall[1], 19, 13);
  if (!sec) {
    if (!c.cut) { S.area(rect(-hx - 2, -hz - 2, hx + 2, hz + 2), LAWN, 1); S.area(rect(-2.6, -hz - 4, 2.6, hz + 4), PATH, 1); } for (const q of on) S.area(q.g ? rect(q.s + q.a + 1.6, q.t - 36, q.s + q.a + 5.2, q.t + 36) : rect(q.s - 37, q.t + q.b + 1.6, q.s + 37, q.t + q.b + 5.2), PATH, 1);
    if (hall) { S.area(rect(F.hall[0] - 24, F.hall[1] - 13, F.hall[0] + 24, F.hall[1] + 19), PAVE, 1); } if (!c.cut) { const [a, b, x, y] = F.court; S.area(rect(a, b, x, y), v % 2 ? COURT : COURT2, 1); }
  }
  for (const q of on) {
    S.bld(q.s, q.t, 34, 6.3, H, M.Slab, 'panel', 'concrete_panel', jig(wall, .97 + (q.k % 3) * .02), { roof: 'concrete_worn', rtint: jig(roof, .96 + q.k % 2 * .06), lit, wear: .1, green: 0, soot: 0, seed: (c.seed + q.k * 97) & 65535 }, q.g); if (c.cut && q.k % 2) continue;
    /* 山墙上的区号朝着街 */ const w = (s: number, t: number): P => q.g ? [q.s - t, q.t + s] : [q.s + s, q.t + t], f = q.g ? (q.t < 0 ? -1 : 1) : q.s < 0 ? -1 : 1, [gs, gt] = w(34 * f, 0); S.put(gs, gt, q.g - Math.PI / 2 * f, 9, 1, p => gable(p, c.no, 6.3, H, col));
    if (sec) for (const u of [-17, 17]) { const [ps, pt] = w(u, 7.5), no = q.k * 2 + (u > 0 ? 2 : 1); S.put(ps, pt, q.g, 3.5, 2, p => porch(p, no, col, .8)); }
  }
  if (hall) canteen(S, F.hall[0], F.hall[1], 18, 8, col, jig(wall, 1.03), roof, (c.seed + 11) & 65535, .85); if (c.cut) { trees(S, Array.from({ length: 12 }, (): [number, number, number] => [(r() * 2 - 1) * hx, (r() * 2 - 1) * hz, 6 + r() * 4]).filter(q => free(q[0], q[1], 3, 3) && on.every(b => Math.abs(q[0] - b.s) > b.a + 4 || Math.abs(q[1] - b.t) > b.b + 4) && (!hall || Math.abs(q[0] - F.hall[0]) > 24)), c.seed & 1023); return; }
  /* 树：楼和楼之间一排，沿街一排 */ const T1: [number, number, number][] = []; for (const q of on) if (!q.g) for (let i = 0; i < 6; i++) T1.push([q.s - 30 + i * 12, q.t - 10.6, 5.5 + (c.seed + i * 7) % 5 * .5]); else for (let i = 0; i < 5; i++) T1.push([q.s - 10.4, q.t - 28 + i * 14, 6]); trees(S, T1.filter(q => Math.abs(q[1]) < hz && Math.abs(q[0]) < hx && (Math.abs(q[0] - F.hall[0]) > 25 || Math.abs(q[1] - F.hall[1]) > 20)), c.seed & 1023);
  if (!sec) return; const [a, b, x, y] = F.court, cw = x - a, cd = y - b, cx = (a + x) / 2, cz = (b + y) / 2; if (cd > 12) for (const g of [-1, 1]) S.put(cx + g * (cw / 2 - 1.4), cz, g > 0 ? Math.PI / 2 : -Math.PI / 2, 2, 2, p => hoop(p)); else for (let i = 0; i < 4; i++) S.put(a + 8 + i * 16, cz, 0, 2, 2, p => seat(p));
  F.dry.forEach(([s, t], i) => S.put(s, t + 1.5, 0, 9, 2, p => dryers(p, 3, 8, c.seed + i))); for (const q of on.slice(0, 3)) if (!q.g) S.put(q.s, q.t + 8.6, 0, 6, 2, p => bikeShed(p, 5, col, c.seed + q.k)); S.put(6, 4, Math.PI / 2, 2, 2, p => notice(p, c.seed, col)); for (const t of [-30, -8, 22, 60]) S.put(-4.4, t, Math.PI / 2, 1.4, 2, p => seat(p));
  for (let i = 0; i < 5; i++) S.put((i % 2 ? 1 : -1) * 4, -62 + i * 30, 0, 1, 2, p => lamp2(p, 5)); bushes(S, -40, -hz + 3, 5, 6, c.seed & 255, .8, .7); bushes(S, 40, hz - 3, 5, 6, c.seed + 1 & 255, .8, .7);
  slim(e, () => people(S, [[F.hall[0], F.hall[1] + 14, 7, 14, 'civ'], [cx, cz, 5, Math.min(cw, cd) * .5 + 2, 'civ'], [0, 0, 6, 34, 'civ'], [-40, 24, 3, 20, 'civ'], [F.hall[0] - 10, F.hall[1] + 12, 1, 2, 'droid']], c.seed)); void stage;
}
/** 学校：U 形的三层教学楼、跑道和球场、旗杆 */
function school(e: Era, c: Cell, sec: boolean, lit: number): void {
  const S = site(e, c.s, c.t), W = WALLS[1], col = BAND[1]; if (!sec) { S.area(rect(-84, -70, 84, 70), LAWN, 1); S.area(rect(-80, -66, 80, -4), PAVE, 1); const R = (a: number, b: number): P[] => Array.from({ length: 40 }, (_, i) => { const w = i / 40 * 6.28318, x = Math.cos(w), z = Math.sin(w); return [Math.sign(x) * (a - b) + x * b - 14, 33 + z * b]; }); S.area(R(56, 31), COURT, 1); S.area(R(48, 23), LAWN, 1); S.area(rect(50, 6, 80, 34), COURT2, 1); S.area(rect(50, 38, 80, 64), COURT2, 1); }
  S.bld(0, -54, 46, 7, 13.2, M.Slab, 'flat', 'plaster', W, { roof: 'concrete_worn', rtint: ROOFS[0], lit, wear: .08, green: 0, soot: 0, seed: c.seed }); for (const f of [-1, 1]) S.bld(f * 52, -36, 6.6, 25, 10.2, M.Box, 'flat', 'plaster', jig(W, .97), { roof: 'concrete_worn', rtint: ROOFS[0], lit, wear: .08, green: 0, soot: 0, seed: c.seed + 7 }); S.bld(0, -30, 11, 6, 7, M.Box, 'suite', 'plaster', jig(W, 1.03), { roof: 'concrete', rtint: col, lit, wear: .08, green: 0, seed: c.seed + 9 });
  S.put(0, -47, 0, 40, 1, p => { const m = p.f(); m.mat('plain', 'plaster', col, { wear: .15 }); m.box(0, 13.2, -7, 47, 14, 7.6, { bottom: true }); m.mat('metal', 'concrete', HUE.union); word(m, '第' + '一二三四五六七八九十'[(c.no + c.i + 9) % 10] + '小学', 9.4, .3, 2.4, p.lod); }); S.put(0, -12, 0, 2, 1, p => flag(p, 11, HUE.union, HUE.white)); trees(S, Array.from({ length: 18 }, (_, i): [number, number, number] => [-80 + i * 9.4, 67, 6 + i % 3]), c.seed & 511); if (!sec) return;
  for (const [s, t] of [[65, 8], [65, 40]] as P[]) { S.put(s, t, 0, 2, 2, p => hoop(p)); S.put(s, t + 23, Math.PI, 2, 2, p => hoop(p)); } slim(e, () => people(S, [[-14, 33, 14, 30, 'civ'], [65, 20, 7, 9, 'civ'], [0, -16, 12, 20, 'civ']], c.seed));
}
/** 门诊部和供销社：一栋四层主楼，前面一块广场 */
function civic(e: Era, c: Cell, sec: boolean, lit: number): void {
  const S = site(e, c.s, c.t), shop = c.kind === 'mart', col = shop ? BAND[3] : BAND[0], W = WALLS[shop ? 3 : 1]; if (!sec) { S.area(rect(-84, -70, 84, 70), PAVE, 1); for (const f of [-1, 1]) S.area(rect(f * 46 - 22, 30, f * 46 + 22, 62), LAWN, 1); }
  S.bld(0, -30, 58, 17, shop ? 10.4 : 15.6, M.Box, shop ? 'podium' : 'hotel', 'plaster', W, { roof: 'concrete', rtint: ROOFS[shop ? 1 : 2], lit, wear: .06, green: 0, soot: 0, seed: c.seed }); S.bld(-46, -58, 30, 8, 7, M.Box, 'flat', 'plaster', jig(W, .97), { roof: 'concrete', rtint: ROOFS[0], lit, wear: .08, green: 0, seed: c.seed + 3 }); S.bld(44, -58, 26, 8, 10, M.Box, 'flat', 'plaster', jig(W, .97), { roof: 'concrete', rtint: ROOFS[0], lit, wear: .08, green: 0, seed: c.seed + 5 });
  S.put(0, -13, 0, 50, 1, p => { const m = p.f(), H = shop ? 10.4 : 15.6; m.mat('plain', 'plaster', col, { wear: .12 }); m.box(0, H, -17, 59, H + .9, 18, { bottom: true }); m.mat('plain', 'concrete', PAVE, { wear: .2 }); m.box(0, 4.4, 3.4, 20, 4.9, 3.6, { bottom: true }); for (let i = 0; i < 6; i++) m.box(-18 + i * 7.2, -.2, 6.2, .28, 4.4, .28); m.box(0, -.3, 3.4, 21, .16, 4); m.mat('plain', 'plaster', HUE.white); const t = shop ? '供销社' : '门诊部'; m.box(0, 5, 6.4, 8.4, 8, .15, { bottom: true }); m.mat('metal', 'concrete', shop ? BAND[1] : HUE.union); word(m, t, 5.3, 6.62, 2.4, p.lod); });
  for (const f of [-1, 1]) trees(S, Array.from({ length: 6 }, (_, i): [number, number, number] => [f * 46 - 17 + (i % 3) * 17, 36 + (i > 2 ? 20 : 0), 6 + i % 3]), c.seed + f & 511); if (!sec) return; for (let i = 0; i < 8; i++) S.put(-70 + i * 20, 24, 0, 1.4, 2, p => seat(p)); S.put(30, 8, 0, 6, 2, p => bikeShed(p, 8, col, c.seed)); S.put(-30, 8, 0, 6, 2, p => bikeShed(p, 8, col, c.seed + 1)); slim(e, () => people(S, [[0, 4, 16, 26, 'civ'], [0, 40, 10, 40, 'civ'], [0, -4, 2, 6, 'droid']], c.seed));
}
function park(e: Era, c: Cell, sec: boolean): void {
  const S = site(e, c.s, c.t), r = rng(c.seed); if (!sec) { S.area(rect(-84, -70, 84, 70), LAWN, 1); for (const q of [rect(-84, -2, 84, 2), rect(-2, -70, 2, 70)]) S.area(q, PATH, 1); S.area(Array.from({ length: 28 }, (_, i): P => [Math.cos(i * .2244) * 17, Math.sin(i * .2244) * 17]), PAVE, 1); S.area(rect(-70, 16, -26, 56), COURT, 1); }
  trees(S, Array.from({ length: 46 }, (): [number, number, number] => [(r() * 2 - 1) * 80, (r() * 2 - 1) * 66, 6 + r() * 5]).filter(([s, t]) => Math.hypot(s, t) > 22 && Math.abs(s) > 5 && Math.abs(t) > 5 && !(s < -20 && t > 10)), c.seed & 1023); if (!sec) return; for (let i = 0; i < 10; i++) { const w = i * .628; S.put(Math.cos(w) * 14, Math.sin(w) * 14, w + Math.PI / 2, 1.4, 2, p => seat(p)); } for (const s of [-66, -30]) S.put(s, 36, s < -40 ? -Math.PI / 2 : Math.PI / 2, 2, 2, p => hoop(p)); for (let i = 0; i < 8; i++) bushes(S, (r() * 2 - 1) * 70, (r() * 2 - 1) * 56, 4, 10, i + c.seed & 255, .8, .8); slim(e, () => people(S, [[0, 0, 12, 14, 'civ'], [-48, 36, 7, 14, 'civ'], [40, 0, 5, 30, 'civ']], c.seed));
}
const lotOf = (c: Cell): Lot => ({ p: line(rect(c.s - 80, c.t - 66, c.s + 80, c.t + 66)), c: at(c.s, c.t), A: 21120, ord: c.ord, seed: c.seed, ux: Math.cos(ANG), uz: Math.sin(ANG), s: c.s, t: c.t });
/** 入口大道：双向四车道，两边是绿化带、行道树、统一的路灯和人行道 */
function avenue(e: Era, ch: number, sec: Box | undefined, hit: (s0: number, t0: number, s1: number, t1: number) => boolean): void {
  const S = site(e), end = ch < T.second ? 1290 : AVE.t1, done = ch >= T.second, k0 = Math.floor((end - T0) / PT); if (!sec) { S.street([[0, AVE.t0], [0, 540]], AVE.hw, RoadCls.St, { lamps: false, h0: 0, h1: 0 }); S.street([[0, 540], [0, AVE.t1 + 70]], AVE.hw, RoadCls.St, { lamps: false, h0: 0, h1: 7.6 }); }
  if (done) convoy(e, line([[0, 200], [0, AVE.t1]]), ch >= T.city ? 74 : 130, AVE.hw * .46, 902, { lights: true });
  for (let k = -3; k <= Math.max(k0, 6); k++) { const a = k < 0 ? [172, 330, 440][k + 3] : T0 + k * PT + HW(k) + 3, b = k < 0 ? [322, 432, 520][k + 3] : T0 + (k + 1) * PT - HW(k + 1) - 3; if (!hit(-34, a, 34, b)) continue; for (const f of [-1, 1]) {
    if (!sec) { S.area(rect(Math.min(f * 12, f * 21), a, Math.max(f * 12, f * 21), b), LAWN, 1); S.area(rect(Math.min(f * 21, f * 29), a - 2, Math.max(f * 21, f * 29), b + 2), PAVE, 1); }
    trees(S, Array.from({ length: Math.floor((b - a) / 12) }, (_, i): [number, number, number] => [f * 18.6, a + 6 + i * 12, done ? 8.5 : 4.5]), k * 5 + f + 40); for (let t = a + 4; t < b; t += 28) S.put(f * 13.2, t, f > 0 ? Math.PI / 2 : -Math.PI / 2, 3, 1, p => lamp2(p, 9.6, true)); if (!sec) continue;
    S.put(f * 14.8, (a + b) / 2, Math.PI / 2, (b - a) / 2, 2, p => { const m = p.f(), L = (b - a) / 2, n = p.lod > 2 ? Math.round(L) : 6; for (let i = 0; i < n; i++) { m.mat('plain', 'grass', jig(LAWN, .72 + (i * 7 % 5) * .05), { green: .5, seed: i }); const s = -L + (i + .5) * 2 * L / n; m.box(s, 0, 0, L / n + .02, .68 + (i * 3 % 4) * .02, .5); } }); for (let t = a + 18; t < b - 6; t += 56) S.put(f * 22.4, t, f > 0 ? Math.PI / 2 : -Math.PI / 2, 1.4, 2, p => seat(p));
  } }
  if (sec) for (const t of [820, 1290]) for (const f of [-1, 1]) if (hit(-30, t - 8, 30, t + 8)) stop(e, at(f * 20, t + f * 20), ANG + f * Math.PI / 2, t + f); if (sec) slim(e, () => { for (const f of [-1, 1]) strollers(e, line([[f * 12, 180], [f * 12, AVE.t1]]), 11, () => ch >= T.city ? 2.4 : 1.4, 902 + f); });
}
function town(ch: number, e: Era, sec?: Box): void {
  if (ch < T.square) return; const { on, lanes } = lay(ch), stage = STAGES.filter(c => c <= ch).length - 1, lit = ch < T.line ? .55 : .74, M0 = 110, hitB = (x: number, z: number, r: number) => !sec || x + r > sec.x0 - 20 && x - r < sec.x1 + 20 && z + r > sec.z0 - 20 && z - r < sec.z1 + 20, hit = (s0: number, t0: number, s1: number, t1: number) => { const c = at((s0 + s1) / 2, (t0 + t1) / 2); return hitB(c[0], c[1], Math.hypot(s1 - s0, t1 - t0) / 2); };
  const W = new Site(e, [0, 0], 0); for (const c of lanes) {
    const a = c.p[0], b = c.p[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), near = !sec || Math.min(a[0], b[0]) < sec.x1 + 30 && Math.max(a[0], b[0]) > sec.x0 - 30 && Math.min(a[1], b[1]) < sec.z1 + 30 && Math.max(a[1], b[1]) > sec.z0 - 30; if (!near) continue; const mid = at(0, 0), over = (x: number, z: number) => lanes.some(q => q !== c && segD(q.p, x, z) < q.hw + .6);
    if (!sec) { e.streets.push({ p: c.p, hw: c.hw, h0: c.h0, h1: c.h1, cls: ch < T.line && !c.main ? RoadCls.New : RoadCls.St, seed: Math.abs(c.k) & 1023, ruin: 0, lamps: true }); } slim(e, () => sidewalk(e, c.p, c.hw, c.h0, c.h1, over), 3); const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, [step, h] = TREES[Math.abs(c.k) % 4]; if (L > 60) for (const f of [-1, 1]) { const o = c.hw + 1.8, u = 12 / L, q = (t: number): P => [a[0] + (b[0] - a[0]) * t + nx * o * f, a[1] + (b[1] - a[1]) * t + nz * o * f]; if (c.main || ch >= T.line) rowTrees(W, q(u), q(1 - u), step * 1.35, Math.abs(c.k) + f + 1, h * (stage > 2 ? 1 : .6)); }
    if (sec) slim(e, () => strollers(e, c.p, c.hw + 2.6, (x, z) => busy(x, z) * (ch >= T.city ? 1.9 : 1.3), Math.abs(c.k) * 3 + 1, over)); if (c.main && L > 90 && ch >= T.line) convoy(e, c.p, 96, c.hw * .42, Math.abs(c.k), { lights: true }); void mid;
  }
  if (!sec) W.street(line([...RING, RING[0]]), 4.6, RoadCls.St, { lamps: true });
  let n = 0; for (const c of on) {
    if (!hit(c.s - PS / 2, c.t - PT / 2, c.s + PS / 2, c.t + PT / 2)) continue; if (!(++n & 15)) { neat(e, .1); e.pack(); }
    /* 刚开始的时候一格一格还在盖：有的是板房，有的是工地（617） */ const age = stage - STAGES.findIndex(q => c.ord < grown(q)); if (!age && ch < T.city && c.kind !== 'park') { const k = c.seed % 7; if (k < 2 && !c.cut) { works(e, lotOf(c) as never, 5, stage); continue; } if (k < 4 && ch < T.line && !c.cut) { cabins(e, lotOf(c) as never, 2); continue; } }
    if (c.kind === 'school') school(e, c, !!sec, lit); else if (c.kind === 'park') park(e, c, !!sec); else if (c.kind === 'dorm') dorm(e, c, !!sec, stage, lit); else civic(e, c, !!sec, lit);
  }
  avenue(e, ch, sec, hit); neat(e, .1); void M0; void DIRT; void MC; void mx; void join;
}
const segD = (p: P[], x: number, z: number): number => { const [a, b] = p, dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u); };
export const HULL: P[] = line([[-2900, -1200], [1960, -1200], [1960, 2320], [-2900, 2320]]);
export const towns: Place[] = [celled('qd:town', HULL, [T.square, T.second, T.line, T.big, T.city], T.square, town, () => { last = undefined; })];
export type { RGB };
