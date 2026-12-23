// 清泉市北郊的体育馆。括号里的数字是章号。
// 原文写到的（96）：开战那天这里正打区域篮球赛，比赛到了最后决胜的时候，广播响起核打击警报；有人跑进地下室，躺进放在那里的休眠舱，三年多以后才推开舱门出来。
// 推测的：馆在北郊的哪个街坊、外形、看台、塌掉的屋面、停车场，还有地下室朝外开的下沉小院。舱的样子照原文别处写的冷冻休眠设备来做。
import { rng } from '../../../shared/noise.ts';
import type { RGB } from '../city.ts';
import { bus } from '../home/gonglu.ts';
import { hanzi as glyph } from '../hanzi.ts';
import type { Mesh } from '../mesh.ts';
import { C as MC, mx } from '../pal.ts';
import { RoadCls } from '../plan.ts';
import type { P } from '../poly.ts';
import { car } from '../roads.ts';
import { Site, T, bushes, crate, face, fence, jig, junk, lampPost, rubble, trees, type Era, type Pen } from './kit.ts';
import { GYM_O, GYM_PIT as PIT } from './polys.ts';

const A = 48, B = 36, FL = 1.2, H = 13.5, RISE = 7.5, WALL = mx(MC.ceramic, MC.concrete, .4), BAND = mx(MC.vaultBlue, MC.ceramic, .2), COURT = mx(MC.sand, MC.rust, .3, 1.05), SEAT = [mx(MC.vaultBlue, MC.graphite, .15), mx(MC.rust, MC.ceramic, .12)];
/** 贴在 +t 面上的大字，居中 */
function hanzi(p: Pen, txt: string, y: number, h: number, o: { ink: RGB; seed: number; wear: number }) { if (p.lod < 1) return; const m = p.f(); m.mat('plain', 'plaster', o.ink, { seed: o.seed, wear: o.wear }); glyph(m, txt, -([...txt].length * h * 1.18 - h * .18) / 2, y, .05, h, { d: .08 }); }
const arch = (t: number) => H + RISE * (1 - (t / B) ** 2);
/** 屋面塌掉的范围：东南角一大块，和零星几张板 */
const gone = (s: number, t: number, k: number) => Math.hypot((s - 14) / 27, (t - 8) / 19) < 1 + .16 * Math.sin(s * .7 + t * .4) || k < .07;

export function gym(_ch: number, e: Era) {
  const S = new Site(e, GYM_O), r = rng(96), PAVE = mx(MC.concrete, MC.sand, .3, .95), seam = mx(MC.concrete, MC.asphalt, .4);
  S.area([[-112, -110], [110, -110], [110, 122], [-112, 122]], mx(MC.soil, T.grass, .6), .6); S.area([[-56, 40], [56, 40], [56, 118], [-56, 118]], PAVE, .93); S.area([[-56, -44], [60, -44], [60, 42], [-56, 42]], PAVE, .9); S.area([[-104, -104], [100, -104], [100, -50], [-104, -50]], mx(MC.asphalt, MC.concrete, .3), .93); S.area([[62, -44], [104, -44], [104, 112], [62, 112]], mx(MC.asphalt, MC.concrete, .35), .9);
  for (let i = 0; i < 70; i++) { const s = -104 + r() * 208, t = -104 + r() * 218; if (Math.abs(s) < A + 2 && Math.abs(t) < B + 2) continue; S.spot(s, t, 1.5 + r() * 5, r() < .55 ? jig(T.grass, .85) : seam, .55, .5, i + 96); }
  S.put(0, 0, 0, 62, 0, p => hall(p)); S.put(PIT.s, PIT.t + PIT.b + 6, 0, 16, 1, p => pit(p.at(0, -PIT.b - 6, 0, true))); S.street([[-112, -47], [100, -47]], 3.2, RoadCls.St, { ruin: .7 });
  // 广场：售票亭、铁马、旗杆、球馆立柱
  for (const s of [-30, 30]) S.put(s, 56, 0, 4, 1, p => { const m = p.f(); m.mat('plain', 'plaster', T.white, { wear: .9, green: .2 }); m.box(0, 0, 0, 3, 2.9, 1.7); m.mat('plain', 'plaster', BAND, { wear: .8 }); m.box(0, 2.9, 0, 3.4, 3.4, 2.1, { bottom: true }); m.mat('plain', 'concrete', T.glass); for (const x of [-1.9, 0, 1.9]) m.box(x, 1.1, 1.72, .7, 2.2, .03, { bottom: true }); m.mat('plain', 'concrete_worn', T.conc); m.box(0, 1, 1.9, 2.8, 1.08, .25, { bottom: true }); });
  for (let i = 0; i < 26; i++) { const s = -26 + (i % 13) * 4.3, t = i < 13 ? 50 : 62; if (r() < .25) continue; S.put(s, t + r(), (r() - .5) * .8, 1.4, 2, p => { const m = p.f(); m.mat('metal', 'rust', T.steel, { wear: .9 }); m.bar([-1.1, .15, 0], [1.1, .15, 0], .05); m.bar([-1.1, 1.05, 0], [1.1, 1.05, 0], .05); for (let k = 0; k <= 8; k++) m.bar([-1.1 + k * .275, .15, 0], [-1.1 + k * .275, 1.05, 0], .025); for (const x of [-.8, .8]) m.bar([x, .02, -.35], [x, .02, .35], .05); }); }
  for (let i = 0; i < 5; i++) S.put(-46 + i * 3, 104, 0, 5, 1, p => { const m = p.f(); m.mat('metal', 'concrete', T.steel, { wear: .6 }); m.tube(0, 0, 0, .09, 11, .05, 7); m.mat('plain', 'concrete_worn', T.conc); m.box(0, 0, 0, .5, .35, .5); });
  S.put(34, 104, 0, 7, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', jig(T.conc, 1.05), { wear: .8 }); m.box(0, 0, 0, 6.4, 1.9, .5); hanzi(p.at(0, .52, 0, true), '体育馆', .5, 1.05, { ink: BAND, seed: 96, wear: .9 }); });
  for (const [s, t] of [[-50, 60], [50, 60], [-50, 96], [50, 96], [0, 114], [70, 0], [70, 60], [-60, -52], [0, -52], [60, -52]]) S.put(s, t, s > 0 ? Math.PI : 0, 2, 1, p => lampPost(p, 7, false));
  // 西边两块露天球场
  for (const t of [-16, 46]) { S.area([[-100, t - 28], [-66, t - 28], [-66, t + 28], [-100, t + 28]], mx(MC.rust, MC.concrete, .45), .9); S.area([[-91, t - 14.4], [-75, t - 14.4], [-75, t + 14.4], [-91, t + 14.4]], mx(MC.olive, MC.concrete, .45), .9); S.put(-83, t, Math.PI / 2, 18, 1, p => { const m = p.f(); lines(m, .04); for (const e of [-1, 1]) hoop(p.at(e * 14.6, 0, e > 0 ? Math.PI : 0), e > 0 && t > 0); }); fence(S, [[-101, t - 29], [-65, t - 29], [-65, t + 29], [-101, t + 29], [-101, t - 29]], { h: 3.6, rails: 2, wire: true, seed: t, step: 4 }); }
  // 开赛那天来的车：再没人开走
  for (const t of [-100, -86, -72, -58]) for (let s = -98; s < 96; s += 2.75) { if (r() < .42) continue; S.put(s, t + (r() - .5) * .7, Math.PI / 2 + (r() < .5 ? Math.PI : 0) + (r() - .5) * .08, 2.6, 1, p => car(p.m, p.x, p.y, p.z, p.a, rng((s * 9 + t) | 0), p.lod, .6)); }
  for (let t = -38; t < 108; t += 2.75) for (const s of [70, 95]) { if (r() < .5 || s < 80 && Math.abs(t - PIT.t) < 13) continue; S.put(s, t, (r() < .5 ? Math.PI : 0) + (r() - .5) * .08, 2.6, 1, p => car(p.m, p.x, p.y, p.z, p.a, rng((t * 9 + s) | 0), p.lod, .6)); }
  S.put(-40, 80, 1.57, 6, 0, p => bus(p, jig(T.blue, .9), 3, false)); S.put(-44.5, 81, 1.55, 6, 0, p => bus(p, jig(T.white, .9), 5, false));
  trees(S, [[-60, 108, 9], [-60, 84, 8], [58, 108, 9], [58, 84, 7], [-108, 100, 10], [-108, 10, 9], [-108, -40, 11], [106, -70, 9], [106, 20, 8], [106, 80, 10], [-20, 112, 8], [22, 112, 7], [-58, -46, 7]], 96); for (const [s, t, R] of [[-58, 96, 7], [58, 96, 7], [-107, 60, 6], [0, 116, 9], [-54, -20, 5], [54, 34, 5], [106, -20, 6]]) bushes(S, s, t, R, 16, s + 200, .6, .9);
  rubble(S, 53, 14, 3.4, 9, 1.6, 9, .1); S.put(42, 46, .3, 5, 1, p => junk(p, 3, 96));
}
/** 球场线：长轴沿 s，28 米 × 15 米 */
function lines(m: Mesh, y: number) {
  m.mat('plain', 'plaster', T.white, { wear: .8 }); const L = (s0: number, t0: number, s1: number, t1: number) => { const a = Math.hypot(s1 - s0, t1 - t0) / 2; m.frameBox((s0 + s1) / 2, y, (t0 + t1) / 2, (s1 - s0) / 2 / a, (t1 - t0) / 2 / a, a, .015, .04); }, arc = (s: number, R: number, a0: number, a1: number, n: number) => { for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; L(s + Math.cos(p) * R, Math.sin(p) * R, s + Math.cos(q) * R, Math.sin(q) * R); } };
  for (const e of [-1, 1]) { L(-14, e * 7.5, 14, e * 7.5); L(e * 14, -7.5, e * 14, 7.5); L(e * 14, -2.45, e * 8.2, -2.45); L(e * 14, 2.45, e * 8.2, 2.45); L(e * 8.2, -2.45, e * 8.2, 2.45); if (!m.far) { arc(e * 8.2, 1.8, e > 0 ? 1.57 : -1.57, e > 0 ? 4.71 : 1.57, 10); arc(e * 12.4, 6.75, e > 0 ? 1.9 : -1.25, e > 0 ? 4.38 : 1.25, 18); } } L(0, -7.5, 0, 7.5); if (!m.far) arc(0, 1.8, 0, 6.283, 20);
}
/** 篮球架：底座、斜臂、篮板、篮圈，朝 +s 伸出 */
function hoop(p: Pen, fallen: boolean) {
  const m = p.f(); if (fallen) m.frame(p.x, p.y + .3, p.z, Math.cos(p.a), Math.sin(p.a), 1.4, 1.57); m.mat('metal', 'rust', BAND, { wear: .8 }); m.box(-1.2, 0, 0, .9, .55, .55); m.bar([-1.2, .5, 0], [-.2, 2.9, 0], .16); m.bar([-1.7, .5, 0], [.9, 3.2, 0], .1); m.mat('plain', 'plaster', T.white, { wear: .8 }); m.box(.95, 2.9, 0, .03, 3.95, .9, { bottom: true }); m.mat('metal', 'rust', T.red, { wear: .7 }); for (const e of [-.3, .3]) m.box(1, 3.12, e, .012, 3.56, .025, { bottom: true }); for (let i = 0; i < 10; i++) { const a = i * .628, b = a + .628; m.bar([1.28 + Math.cos(a) * .23, 3.05, Math.sin(a) * .23], [1.28 + Math.cos(b) * .23, 3.05, Math.sin(b) * .23], .025); }
}
/** 主馆：台基、柱廊和玻璃、看台、球场、拱形钢桁架、屋面板 */
function hall(p: Pen) {
  const m = p.f(), r = rng(960), lod = p.lod, st = { seed: 96, wear: .9, green: .18 };
  m.mat('plain', 'concrete_worn', T.conc, st); m.wall(-A - 2, -B - 2, A + 2, -B - 2, -1, FL); m.wall(A + 2, -B - 2, A + 2, B + 2, -1, FL); m.wall(A + 2, B + 2, -A - 2, B + 2, -1, FL); m.wall(-A - 2, B + 2, -A - 2, -B - 2, -1, FL); // 台基侧面
  for (const [a, b, c, d] of [[-A - 2, -B - 2, A + 2, -19], [-A - 2, 19, A + 2, B + 2], [-A - 2, -19, -24, 19], [24, -19, A + 2, 19]]) m.flat(a, b, c, d, FL); m.mat('plain', 'bark', COURT, { seed: 5, wear: .75 }); m.flat(-24, -19, 24, 19, FL); lines(p.f(FL), .02);
  if (lod > 1) { for (const e of [-1, 1]) hoop(p.at(e * 14.6, 0, e > 0 ? Math.PI : 0, true, FL), e > 0); p.f(); }
  // 台阶：正面整排
  m.mat('plain', 'concrete_worn', jig(T.conc, 1.06), st); p.f(); for (let i = 0; i < 8; i++) m.box(0, -.5, B + 2 + .45 * i + .22, 26, FL - .15 * (i + 1) + .15 * .0, .23);
  // 看台：四面往上收
  const n = lod > 2 ? 15 : lod > 1 ? 8 : 4, w = 15 / n; for (let i = 0; i < n; i++) { const d = (i + .5) * w * 1.12, y = FL + 1 + (i + .5) * w * .52, h = w * .56; m.mat('plain', 'concrete_worn', jig(T.conc, .9), { seed: 7, wear: .8 }); for (const e of [-1, 1]) { m.box(0, y - .3, e * (12.6 + d), 24 + d * .6, y + h / 2, h); m.box(e * (21 + d), y - .3, 0, h, y + h / 2, 12 + d * .55); }
    if (lod > 1) { const c = SEAT[+(i > n * .55)]; m.mat('plain', 'plaster', c, { seed: 9, wear: .9 }); for (const e of [-1, 1]) { for (let k = 0; k < 6; k++) { const L = (24 + d * .6) / 6; if (r() < .08) continue; m.box(-24 - d * .6 + (k * 2 + 1) * L, y + h / 2, e * (12.6 + d + .12), L - .65, y + h / 2 + .42, .2, { bottom: true }); } for (let k = 0; k < 3; k++) { const L = (12 + d * .55) / 3; if (r() < .08) continue; m.box(e * (21 + d + .12), y + h / 2, -12 - d * .55 + (k * 2 + 1) * L, .2, y + h / 2 + .42, L - .65, { bottom: true }); } } } }
  // 外墙：一圈混凝土柱，柱间上半截实墙、下半截玻璃，碎了一多半
  const side = (L: number, f: (u: number) => P, dx: number, dz: number, front: boolean, seed: number) => { const N = Math.round(L / 4), q = rng(seed); for (let i = 0; i <= N; i++) { const c = f(-L + i * 8 * (L / 4 / N)); m.mat('plain', 'concrete_worn', T.conc, { ...st, seed: seed + i }); m.frameBox(c[0], 0, c[1], dx, dz, .4, H + .4, .6); if (i === N) break; const g = f(-L + (i + .5) * 8 * (L / 4 / N)), hw = L / N - .4;
      m.mat('plain', 'concrete', WALL, { ...st, seed: seed + i }); m.frameBox(g[0], 7.2, g[1], dx, dz, hw, H - 7.2, .22, true); m.mat('plain', 'plaster', BAND, { seed: i, wear: .9 }); m.frameBox(g[0], 6.5, g[1], dx, dz, hw, .7, .3, true); if (!front || i % 2) { m.mat('plain', 'concrete_worn', T.conc, st); m.frameBox(g[0], FL, g[1], dx, dz, hw, .8, .2); }
      if (lod < 1) { m.mat('curtain', 'concrete', mx(MC.vaultBlue, MC.graphite, .5), { wear: .9, seed }); m.frameBox(g[0], FL, g[1], dx, dz, hw, 5.3, .06); continue; } m.mat('metal', 'rust', T.steel, { wear: .9 }); for (let k = 0; k <= 4; k++) { const u = (k / 2 - 1) * hw; m.frameBox(g[0] + dx * u, FL, g[1] + dz * u, dx, dz, .05, 5.3, .08); } for (const y of [3, 4.8]) m.frameBox(g[0], y, g[1], dx, dz, hw, .09, .08, true);
      m.mat('plain', 'concrete', jig(T.glass, 1.4), { wear: .5 }); for (let k = 0; k < 4; k++) for (const [y, h] of [[2, .95], [3.1, 1.65], [4.9, 1.55]]) { if (q() < .58) continue; const u = (k / 2 - .75) * hw; m.frameBox(g[0] + dx * u, y, g[1] + dz * u, dx, dz, hw / 4 - .06, h, .015, true); } } };
  side(A, u => [u, B], 1, 0, true, 1); side(A, u => [u, -B], 1, 0, false, 2); side(B, u => [A, u], 0, 1, false, 3); side(B, u => [-A, u], 0, 1, false, 4);
  for (const e of [-1, 1]) { m.mat('plain', 'corrugated', mx(MC.alloy, MC.canvas, .35), { seed: 4, wear: .9 }); const K = 12; for (let i = 0; i < K; i++) { const a = -B + i * 2 * B / K, b = a + 2 * B / K; if (e > 0 && i > 5 && i < 10) continue; face(m, [[e * A, H, a], [e * A, H, b], [e * A, arch(b), b], [e * A, arch(a), a]], [e, 0, 0]); face(m, [[e * A, H, a], [e * A, H, b], [e * A, arch(b), b], [e * A, arch(a), a]], [-e, 0, 0]); } }
  // 屋架：每 8 米一榀，塌口里的几榀断了挂下来
  const K = lod > 2 ? 14 : 8; for (let i = 0; i <= 12; i++) { const s = -A + i * 8, cut = Math.abs(s - 14) < 21; m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .35), { seed: i, wear: 1 }); if (lod < 1) continue; for (let k = 0; k < K; k++) { const a = -B + k * 2 * B / K, b = a + 2 * B / K; if (cut && gone(s, (a + b) / 2, 1)) continue; const ya = arch(a) - .2, yb = arch(b) - .2; m.bar([s, ya, a], [s, yb, b], .2); m.bar([s, ya - 1.8, a], [s, yb - 1.8, b], .16); m.bar([s, ya, a], [s, ya - 1.8, a], .1); m.bar([s, k % 2 ? ya : ya - 1.8, a], [s, k % 2 ? yb - 1.8 : yb, b], .1); }
    if (cut) { const t = 8 - 19 * Math.sqrt(Math.max(0, 1 - ((s - 14) / 27) ** 2)), y = arch(t); for (const d of [0, 1.8]) m.bar([s, y - .2 - d, t], [s + 1.5, Math.max(FL + 7 - d, y - 9 - d), t + 5 + r() * 3], .16); } }
  if (lod > 0) { m.mat('metal', 'rust', T.steel, { wear: 1 }); for (let k = 1; k < 8; k++) { const t = -B + k * 9; for (let i = 0; i < 12; i++) { const s = -A + i * 8; if (gone(s + 4, t, 1)) continue; m.bar([s, arch(t) - .1, t], [s + 8, arch(t) - .1, t], .12); } } }
  const nt = lod > 0 ? 12 : 8, ns = 12; for (let i = 0; i < ns; i++) for (let k = 0; k < nt; k++) { const s0 = -A - .6 + i * (2 * A + 1.2) / ns, s1 = s0 + (2 * A + 1.2) / ns, t0 = -B - .6 + k * (2 * B + 1.2) / nt, t1 = t0 + (2 * B + 1.2) / nt; if (gone((s0 + s1) / 2, (t0 + t1) / 2, r())) continue; const y = (t: number) => arch(Math.max(-B, Math.min(B, t))) + .12, sk = k === 3 || k === nt - 4; m.mat('plain', 'corrugated', sk ? mx(MC.canvas, MC.alloy, .4) : jig(mx(MC.alloy, MC.vaultBlue, .22), .9 + r() * .15), { seed: i * 13 + k, wear: .85, green: .12 }); const q = [[s0, y(t0), t0], [s1, y(t0), t0], [s1, y(t1), t1], [s0, y(t1), t1]]; face(m, q, [0, 1, 0]); face(m, q, [0, -1, 0]); }
  m.mat('plain', 'concrete_worn', T.conc, st); for (const e of [-1, 1]) m.box(0, H, e * B, A + .6, H + .5, .7, { bottom: true });
  // 掉下来的屋面板和断桁架压在球场和看台上
  if (lod > 0) for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()), s = 14 + Math.cos(a) * d * 25, t = 8 + Math.sin(a) * d * 17, y = FL + (Math.abs(t) > 12.6 ? (Math.abs(t) - 12.6) * .46 + 1.4 : .05), w = r() * 3, c = Math.cos(w), z = Math.sin(w), l = 1.6 + r() * 2.4, b = 1.4 + r() * 1.4, u = (r() - .5) * 1.4, v = (r() - .5) * .9; m.mat('plain', 'corrugated', jig(mx(MC.alloy, MC.vaultBlue, .22), .85), { seed: i, wear: 1 }); const q = [[-l, -b], [l, -b], [l, b], [-l, b]].map(([x, h]) => [s + c * x - z * h, y + .25 + Math.max(0, x / l * u) + Math.max(0, h / b * v), t + z * x + c * h]); face(m, q, [0, 1, 0]); face(m, q, [0, -1, 0]); if (i % 3 === 0) { m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .35), { wear: 1 }); m.bar([s - c * 4, y + .3, t - z * 4], [s + c * 4, y + 1.6, t + z * 4], .18); } }
  // 记分屏：还吊在没塌的那几榀上
  if (lod > 0) { m.mat('metal', 'rust', T.steel, { wear: .8 }); for (const a of [-1.6, 1.6]) for (const b of [-1.6, 1.6]) m.bar([-10 + a, 12, b], [-10 + a, arch(0) - 2, b], .06); m.mat('plain', 'plaster', T.white, { wear: .8 }); m.box(-10, 9, 0, 2.3, 12, 2.3, { bottom: true }); m.mat('plain', 'concrete', T.dark); for (const e of [-1, 1]) { m.box(-10 + e * 2.32, 9.4, 0, .02, 11.6, 2, { bottom: true }); m.box(-10, 9.4, e * 2.32, 2, 11.6, .02, { bottom: true }); } }
  // 正门：雨棚、馆名
  m.mat('plain', 'concrete_worn', T.conc, st); m.box(0, 6.6, B + 3, 18, 7.1, 3.4, { bottom: true }); for (const s of [-15, -5, 5, 15]) m.box(s, FL, B + 5.6, .35, 6.6, .35); hanzi(p.at(0, B + .3, 0, true), '清泉市体育馆', 8.4, 3.4, { ink: BAND, seed: 97, wear: .85 });
}
/** 下沉小院：楼梯下到地下室门口，门里就是那台舱盖推开着的休眠舱 */
function pit(p: Pen) {
  const m = p.f(), { a, b, d } = PIT, C = (k: number) => ({ seed: k, wear: .9, green: .25 }), IN = -5; m.mat('plain', 'concrete_worn', T.conc, C(1)); m.flat(-a, -b, a, b, -d + .04);
  face(m, [[-a, .1, -b], [a, .1, -b], [a, -d, -b], [-a, -d, -b]], [0, 0, 1]); face(m, [[-a, .1, b], [a, .1, b], [a, -d, b], [-a, -d, b]], [0, 0, -1]); face(m, [[a, .1, -b], [a, .1, b], [a, -d, b], [a, -d, -b]], [-1, 0, 0]); face(m, [[-a, .1, -b], [-a, .1, b], [-a, -d, b], [-a, -d, -b]], [1, 0, 0]);
  m.mat('plain', 'concrete', jig(WALL, .8), C(2)); m.box(IN, -d + 2.7, 0, .15, .1, b, { bottom: true }); m.box(-1 + (IN - a) / 2 + 1, -.2, 0, (IN + a) / 2, .1, b, { bottom: true }); for (const t of [-b, b]) m.box(IN, -d, t * .72, .15, -d + 2.7, b * .28);
  m.mat('plain', 'concrete_worn', jig(T.conc, 1.05), C(3)); const N = 24; for (let i = 0; i < N; i++) m.box(a - 1.05, -d, -b + .3 + i * .3, 1, -.17 * (N - i) * (d / 4.08) + .1, .16); // 楼梯沿东墙下
  m.mat('metal', 'rust', T.steel, { wear: .9 }); for (const [q, w] of [[[-3.4, 1.1, b], [a, 1.1, b]], [[a, 1.1, -b + .6], [a, 1.1, b]], [[-3.4, 1.1, -b], [a, 1.1, -b]]] as [number[], number[]][]) { m.bar(q, w, .06); m.bar([q[0], .6, q[2]], [w[0], .6, w[2]], .04); for (let k = 0; k <= 6; k++) m.bar([q[0] + (w[0] - q[0]) * k / 6, 0, q[2] + (w[2] - q[2]) * k / 6], [q[0] + (w[0] - q[0]) * k / 6, 1.1, q[2] + (w[2] - q[2]) * k / 6], .04); }
  m.mat('plain', 'concrete_worn', jig(T.conc, 1.02), C(4)); for (const e of [-1, 1]) m.box(1.9, -.5, e * (b + 1.75), a - 1.9, .09, 1.7); m.box(a + 1.6, -.5, 0, 1.55, .09, b + 3.45); // 小院四周的水泥沿
  hanzi(p.at(IN + .17, 0, -Math.PI / 2, true), '地下室', -d + 2.95, .6, { ink: T.white, seed: 5, wear: .9 });
  // 休眠舱：底座、舱体、推开的弧形盖、管线、门上的机械表
  const q = p.at(IN + 2.2, .3, 1.35, true, -d + .05), k = q.f(), n = q.lod > 2 ? 16 : 8; k.mat('plain', 'plaster', T.white, { seed: 3, wear: .7 }); k.box(0, 0, 0, 1.35, .45, .62); k.loft([[-1.3, -.55], [1.3, -.55], [1.3, .55], [-1.3, .55]], [[-1.2, -.42], [1.2, -.42], [1.2, .42], [-1.2, .42]], .45, .95); k.mat('plain', 'plaster', BAND, { wear: .6 }); k.box(0, .3, 0, 1.38, .4, .65, { bottom: true }); k.mat('plain', 'concrete', T.dark); k.box(0, .9, 0, 1.08, .97, .34, { bottom: true });
  k.mat('metal', 'concrete', mx(MC.alloy, MC.vaultBlue, .3), { wear: .4 }); for (let i = 0; i < n / 2; i++) { const u = i / (n / 2) * 1.5, v = (i + 1) / (n / 2) * 1.5, P2 = (w: number) => [.95 + Math.sin(w) * .85, -.42 - .5 * (1 - Math.cos(w))]; for (const f of [-1, 1]) face(k, [[-1.15, P2(u)[0], P2(u)[1]], [1.15, P2(u)[0], P2(u)[1]], [1.15, P2(v)[0], P2(v)[1]], [-1.15, P2(v)[0], P2(v)[1]]], [0, 0, f]); } k.mat('metal', 'concrete', T.steel); k.tube(1.6, 0, .1, .22, 1.3, .22, n); k.tube(1.6, 1.3, .1, .17, 1.42, .1, n); for (const z of [-.2, .25]) k.limb([[1.6, .5, .1], [1.45, .25, z], [1.3, .3, z]], [.05, .05, .05], 6);
  crate(p.at(IN + .9, -2, .3, true, -d + .05).f(), 0, 0, .5, .7, .4, T.plank, 0, 3); m.mat('plain', 'dirt', T.dirt); for (let i = 0; i < 5; i++) { p.f(-d + .05); m.cap(Array.from({ length: 9 }, (_, j) => { const w = -j * .698, R = (.5 + (i % 3) * .3) * (1 + .3 * Math.sin(j * 2.3 + i)); return [-2.4 + i * 1.1 + Math.cos(w) * R, -1.6 + (i % 2) * 2.4 + Math.sin(w) * R] as P; }), .01 + i * .002); }
}
