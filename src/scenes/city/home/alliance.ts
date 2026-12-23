// 联盟大厦（522 起叫联盟行政大楼，536 起叫联盟大厦）。联盟的人自己盖的新楼（1070），所以墙面干净，没有破窗。
// 原文写到的：多层楼，旁边还有别的建筑（1029）；公民接待大厅（1053）；宽敞的走廊（647）；一号、二号会议厅（683、849、971）和摆着圆桌的会议室（652）；
// 外交部办公区（683、812）和外长办公室（700）；管理者办公室和会客室（536、581）；专车停在楼下（813）；大楼南边通主干道（647），市中心在它北边（1053）。
// 推测的：外形、尺寸、层数、各部门在哪一层、门前的台阶和车道。
import { M, type Street } from '../city.ts';
import { hanzi } from '../hanzi.ts';
import { bx, ell, street, type Era } from '../kit.ts';
import { bench } from '../life.ts';
import { flag, glow, lampPost, booth, bushes, jig, Pen, Site, T, trees, truck } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import type { P } from '../poly.ts';
import { RoadCls } from '../site.ts';
import { bollard, joints, pave, planter, stone } from './kit.ts';

const WALL = blend(MC.ceramic, MC.sand, .22, 1.02), FIN = blend(MC.ceramic, MC.concrete, .2, 1.06), BASE = blend(MC.concrete, MC.graphite, .18, 1.02), METAL = blend(MC.alloy, MC.graphite, .35), BRONZE = blend(MC.hazard, MC.graphite, .55, .8), NEW = { wear: .03, green: 0, soot: 0 };
/** 主楼：半长、半宽、切角、南面中间凹进去的半宽；层高和窗间距跟着 ribbon 样式走 */
const A = 24.75, B = 13.5, C = 2.25, SLOT = 4.5, Y0 = 14.4, FH = 3.8, N = 20, TOP = Y0 + FH * N, CT = -2;
const shaft = (e = 0): P[] => [[-A + C - e, -B - e], [A - C + e, -B - e], [A + e, -B + C - e], [A + e, B - C + e], [A - C + e, B + e], [SLOT, B + e], [SLOT, B - 2.2], [-SLOT, B - 2.2], [-SLOT, B + e], [-A + C - e, B + e], [-A - e, B - C + e], [-A - e, -B + C - e]].map(([s, t]) => [s, t + CT] as P);
const ring = (r: number, n: number, x = 0, z = 0): P[] => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.28318) * r, z + Math.sin(i / n * 6.28318) * r] as P);

export function tower(p: Pen) {
  const m = p.f(), L = p.lod, near = L > 2, S = 7; m.aoLo = .85;
  // 裙楼：三层，南面整面玻璃是公民接待大厅
  m.mat('plain', 'concrete', BASE, { seed: S, wear: .12 }); m.box(0, -2.4, -1, 37, .9, 22.4); m.box(0, -2.4, 24.6, 37, .9, 3.6);
  m.mat('grid', 'concrete', WALL, { seed: S, lit: .85, ...NEW }); const a = 35.7, W = (s0: number, t0: number, s1: number, t1: number) => m.wall(s0, t0, s1, t1, .9, Y0, { v0: 0 }); W(-a, -22, a, -22); W(a, -22, a, 20); W(-a, 20, -a, -22);
  m.mat('curtain', 'concrete', METAL, { seed: S + 1, lit: 1, ...NEW }); m.wall(a, 20, -a, 20, .9, 13.2, { v0: 0 });
  m.mat('plain', 'concrete', FIN, { seed: S, ...NEW }); m.box(0, 13.2, 23.2, 37.2, 15, 4.1, { bottom: true }); m.box(0, Y0, -1, 36.4, 15, 21.6);
  m.mat('roof', 'concrete', blend(MC.concrete, MC.ceramic, .3), { seed: S, wear: .1 }); m.flat(-36, -22.2, 36, 27, 15.02);
  // 门廊的九根柱子
  m.mat('plain', 'concrete', FIN, { seed: S + 2, ...NEW }); for (let i = 0; i < 9; i++) { const s = -33.6 + i * 8.4; if (L < 1) { m.box(s, .9, 25.6, .55, 13.2, .55); continue; } m.tube(s, .9, 25.6, .62, 13.2, .54, near ? 18 : 8, false); if (L > 1) { m.box(s, .9, 25.6, .85, 1.25, .85); m.box(s, 12.8, 25.6, .8, 13.2, .8, { bottom: true }); } }
  // 两座会议厅：东边一号，西边二号
  for (const e of [1, -1]) { const x = e * 46, n = near ? 40 : L > 0 ? 20 : 12; m.mat('plain', 'concrete', BASE, { seed: S, wear: .12 }); m.loft(ring(14.2, n, x, -2), ring(14.2, n, x, -2), -2.4, .9); m.mat('curtain', 'concrete', METAL, { seed: S + 3 + e, lit: .8, ...NEW }); m.loft(ring(12.6, n, x, -2), ring(12.6, n, x, -2), .9, 9.6, { v0: 0, flat: true });
    m.mat('plain', 'concrete', FIN, { seed: S, ...NEW }); m.loft(ring(14, n, x, -2), ring(14, n, x, -2), 9.6, 11.2); m.loft(ring(12.4, n, x, -2), ring(14, n, x, -2), 9.5, 9.6); if (L > 0) for (let i = 0; i < 20; i++) { const w = i / 20 * 6.28318; m.frameBox(x + Math.cos(w) * 13.3, .9, -2 + Math.sin(w) * 13.3, Math.cos(w), Math.sin(w), .55, 8.7, .16); }
    m.mat('metal', 'concrete', blend(MC.vaultBlue, MC.alloy, .55, .9), { seed: S, wear: .08 }); for (let k = 0; k < 3; k++) m.loft(ring([13.2, 9.6, 5.2][k], n, x, -2), ring([9.6, 5.2, 1.6][k], n, x, -2), 11.2 + [0, 1.5, 2.5][k], 11.2 + [1.5, 2.5, 2.9][k]); m.cap(ring(1.6, n, x, -2), 14.1); m.cap(ring(14, n, x, -2), 11.2);
    m.mat('grid', 'concrete', WALL, { seed: S, lit: .85, ...NEW }); m.box(e * 35.6, .9, -2, 2.6, 7.4, 4.4); }
  // 主楼：窗带一层层连着，外面是贴着柱网的竖肋；中间一层是机电层
  const q = shaft(), mid = Y0 + FH * 10; m.mat('ribbon', 'concrete', WALL, { seed: S, lit: .95, ...NEW }); const face = (y0: number, y1: number) => { for (let i = 0; i < q.length; i++) { if (i === 6 || i === 5 || i === 7) continue; const c = q[i], d = q[(i + 1) % q.length], l = Math.hypot(d[0] - c[0], d[1] - c[1]); m.wall(c[0], c[1], d[0], d[1], y0, y1, { u1: Math.max(1, Math.round(l / 4.5)) * 4.5, v0: 5.5 }); } }; face(Y0, mid); face(mid + FH, TOP);
  m.mat('curtain', 'concrete', METAL, { seed: S + 9, lit: 1, ...NEW }); for (const [y0, y1] of [[Y0, mid + FH], [mid + FH, TOP + 5.6]]) { m.wall(SLOT, B - 2.2 + CT, -SLOT, B - 2.2 + CT, y0, y1, { v0: 6 }); } m.mat('plain', 'concrete', WALL, { seed: S, ...NEW }); m.wall(SLOT, B + CT, SLOT, B - 2.2 + CT, Y0, TOP + .9); m.wall(-SLOT, B - 2.2 + CT, -SLOT, B + CT, Y0, TOP + .9);
  m.mat('metal', 'rust', METAL, { seed: S, wear: .06 }); m.loft(q.map(([s, t]) => [s * .985, (t - CT) * .985 + CT] as P), q.map(([s, t]) => [s * .985, (t - CT) * .985 + CT] as P), mid, mid + FH); if (near) for (let k = 0; k < 7; k++) { const y = mid + .5 + k * .46; for (const [t, d] of [[-B + CT - .02, -1], [B + CT + .02, 1]]) for (const [s0, s1] of d < 0 ? [[-22, 22]] : [[-22, -SLOT - .4], [SLOT + .4, 22]]) m.box((s0 + s1) / 2, y, t, (s1 - s0) / 2, y + .1, .16, { bottom: true }); }
  m.mat('plain', 'concrete', FIN, { seed: S + 4, ...NEW }); if (L > 0) { for (let i = -5; i <= 5; i++) { m.box(i * 4.5, Y0, -B + CT - .35, .17, TOP + .9, .42); if (Math.abs(i) > 0) m.box(i * 4.5, Y0, B + CT + .35, .17, TOP + .9, .42); } for (const e of [-1, 1]) for (const t of [-11.25, 11.25]) m.box(e * (A + .35), Y0, t + CT, .42, TOP + .9, .17); }
  // 两头的电梯井和楼梯间，比主楼高出一截
  m.mat('panelwall', 'concrete', blend(FIN, MC.sand, .12), { seed: S + 5, ...NEW }); for (const e of [-1, 1]) { m.box(e * (A + .9), Y0, CT, 1.9, TOP + 9.4, 7); } m.mat('stair', 'concrete', blend(FIN, MC.sand, .12), { seed: S + 6, lit: .7, ...NEW }); if (L > 0) for (const e of [-1, 1]) m.wall(...(e > 0 ? [A + 2.82, CT - 3, A + 2.82, CT + 3] : [-A - 2.82, CT + 3, -A - 2.82, CT - 3]) as [number, number, number, number], Y0, TOP + 5, { v0: 0 });
  // 顶层：管理者办公室和会客室退进去一圈，外面是露台，上面一整块出挑的屋顶
  m.mat('roof', 'concrete', blend(MC.concrete, MC.ceramic, .3), { seed: S, wear: .1 }); m.flat(-A, -B + CT, A, B - 2.2 + CT, TOP + .02); for (const e of [-1, 1]) m.flat(e > 0 ? SLOT : -A + C, B - 2.2 + CT, e > 0 ? A - C : -SLOT, B + CT, TOP + .02); m.mat('plain', 'concrete', FIN, { seed: S, ...NEW }); for (let i = 0; i < q.length; i++) { if (i === 5 || i === 6 || i === 7) continue; const c = q[i], d = q[(i + 1) % q.length], l = Math.hypot(d[0] - c[0], d[1] - c[1]); m.frameBox((c[0] + d[0]) / 2, TOP - .3, (c[1] + d[1]) / 2, (d[0] - c[0]) / l, (d[1] - c[1]) / l, l / 2 + .2, 1.2, .22); }
  m.mat('curtain', 'concrete', METAL, { seed: S + 12, lit: 1, ...NEW }); m.box(0, TOP, CT - 1.2, 19, TOP + 5.6, 8.6, { ao: 1 }); m.mat('plain', 'concrete', FIN, { seed: S, ...NEW }); m.box(0, TOP + 5.6, CT - .6, 23.4, TOP + 6.7, 12.6, { bottom: true }); m.mat('metal', 'rust', BRONZE, { seed: S, wear: .05 }); m.box(0, TOP + 5.75, CT - .6, 23.5, TOP + 6.0, 12.7);
  if (L > 0) { m.mat('metal', 'rust', METAL, { wear: .05 }); for (const s of [-21.5, -10.75, 10.75, 21.5]) for (const t of [-11, 9.6]) m.box(s, TOP, t + CT, .16, TOP + 5.6, .16); }
  // 屋顶：机房、冷却塔、天线
  const R = TOP + 6.7; m.mat('metal', 'concrete', blend(MC.ceramic, MC.alloy, .35), { seed: S + 7, wear: .08 }); m.box(0, R, CT - 4, 9, R + 3.2, 4.4); if (L > 0) { for (const s of [-15.5, 15.5]) { m.box(s, R + .5, CT - 4, 3.6, R + 2.9, 2.6); for (const o of [-1.7, 1.7]) { m.tube(s + o, R + 2.9, CT - 4, 1.35, R + 3.35, 1.35, near ? 16 : 8); if (near) { m.mat('plain', 'concrete', MC.graphite); m.cap(ring(1.2, 14, s + o, CT - 4), R + 3.37); m.mat('metal', 'concrete', blend(MC.ceramic, MC.alloy, .35), { seed: S + 7, wear: .08 }); for (let k = 0; k < 4; k++) m.bar([s + o - Math.cos(k * .785) * 1.2, R + 3.42, CT - 4 - Math.sin(k * .785) * 1.2], [s + o + Math.cos(k * .785) * 1.2, R + 3.42, CT - 4 + Math.sin(k * .785) * 1.2], .07); } } }
    m.mat('metal', 'rust', METAL, { wear: .08 }); for (const [s, h] of [[-5, 13], [5, 9]]) { m.tube(s, R + 3.2, CT - 4, .22, R + 3.2 + h, .07, 8); if (L > 1) for (let k = 1; k < 4; k++) m.bar([s - .9 / k, R + 3.2 + h * k / 4, CT - 4], [s + .9 / k, R + 3.2 + h * k / 4, CT - 4], .06); }
    for (const [s, w] of [[-8.5, 2.2], [8.5, .7]]) { const y = R + 1.9, t = CT + 5; m.bar([s, R, t], [s, y, t], .22); const X = [Math.cos(w), .55, Math.sin(w)], l = Math.hypot(...X), d = X.map(v => v / l), u = [-d[2], 0, d[0]], ul = Math.hypot(u[0], u[2]), U = u.map(v => v / ul), V = [d[1] * U[2] - d[2] * U[1], d[2] * U[0] - d[0] * U[2], d[0] * U[1] - d[1] * U[0]], n = near ? 18 : 9, rim = (r: number, o: number) => Array.from({ length: n }, (_, i) => { const g = i / n * 6.28318; return [0, 1, 2].map(k => [s, y, t][k] + (U[k] * Math.cos(g) + V[k] * Math.sin(g)) * r + d[k] * o); }), r0 = rim(.25, .05), r1 = rim(1.7, .75); for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.poly([r0[i], r0[j], r1[j], r1[i]]); m.poly([r1[i], r1[j], r0[j], r0[i]]); } m.bar([s, y, t], [s + d[0] * 1.5, y + d[1] * 1.5, t + d[2] * 1.5], .06); } }
  if (L > 0) { m.mat('metal', 'rust', BRONZE, { seed: S, wear: .04 }); hanzi(m, '联盟大厦', -5.4, 13.35, 27.42, 1.45, { step: 3.1, w: .2, d: .12 }); }
  if (L < 2) return;
  // 台阶、扶手、旋转门、门廊灯
  m.mat('plain', 'concrete', blend(stone, MC.ceramic, .3), { seed: S, wear: .15 }); for (let i = 0; i < 6; i++) m.box(0, -1.2, 28.2 + (i + 1) * .19, 24, .9 - i * .15, .2 + i * .19); m.mat('metal', 'rust', BRONZE, { wear: .05 }); for (const s of [-16, -5.6, 5.6, 16]) { m.bar([s, 1.85, 28.2], [s, .95, 30.6], .07); for (const [t, y] of [[28.2, .9], [30.6, 0]]) m.bar([s, y, t], [s, y + .95, t], .07); }
  for (const s of [-8.4, 0, 8.4]) { const n = near ? 20 : 10; m.mat('metal', 'rust', BRONZE, { wear: .05 }); m.tube(s, 3.7, 20.6, 1.75, 4.2, 1.75, n); m.tube(s, .9, 20.6, 1.75, 1.0, 1.75, n); for (let i = 0; i < 8; i++) { const w = i / 8 * 6.283 + .39; m.bar([s + Math.cos(w) * 1.68, 1, 20.6 + Math.sin(w) * 1.68], [s + Math.cos(w) * 1.68, 3.7, 20.6 + Math.sin(w) * 1.68], .06); } for (const w of [.6, 1.65]) m.box(s, 1, 20.6, w > 1 ? .04 : 1.55, 3.6, w > 1 ? 1.55 : .04); }
  for (let i = 0; i < 8; i++) glow(m, -29.4 + i * 8.4, 13.06, 23.4, .34, .12, .34, .8);
  if (!near) return; m.mat('metal', 'rust', METAL, { wear: .05 }); for (const [s0, t0, s1, t1] of [[-21, -14.6, 21, -14.6], [-23.6, -12, -23.6, 8], [23.6, -12, 23.6, 8]]) { m.bar([s0, TOP + 1.35, t0], [s1, TOP + 1.35, t1], .06); }
}

/** 大厦连同门前的院子、环着广场的车道 */
export function alliance(ch: number, e: Era, S: Site, [x, z]: P, [qx, qz]: P) {
  if (ch < 522) return; const { areas, blds, streets } = e, rect = (a: number, b: number, c: number, d: number): P[] => [[x + a, z + b], [x + c, z + b], [x + c, z + d], [x + a, z + d]];
  areas.push({ p: ell(x, z, 66, 52, 48, 0), c: blend(pave, MC.concrete, .3, .97) }, { p: rect(-62, 28, 62, 52), c: pave }, { p: rect(-27, 28, 27, 52), c: blend(pave, MC.sand, .3, 1.03) });
  for (const k of [-1, 1]) { areas.push({ p: rect(k * 45 - 13, 32, k * 45 + 13, 44), c: blend(MC.olive, MC.straw, .16, 1.02) }); bushes(S, x + k * 45, z + 38, 11, 40, k + 9, .6, .55); }
  const lane = (p: P[], o: Partial<Street> = {}) => streets.push(street(p, 4.4, RoadCls.New, { lamps: false, ruin: 0, ...o })), R = ell(qx, qz, 72.5, 66.5, 44, 0); lane([...R, R[0]]); lane([[60, qz], [qx - 72.5, qz]]); lane([[60, z + 2], [x - 66, z + 2]]);
  blds.push(bx(x, z, 37, 22.4, TOP, 'plain', 'concrete', WALL, { m: M.Custom, lit: 0, tag: 'alliance' }), bx(x - 46, z - 2, 13, 13, 11, 'plain', 'concrete', WALL, { m: M.Custom, lit: 0 }), bx(x + 46, z - 2, 13, 13, 11, 'plain', 'concrete', WALL, { m: M.Custom, lit: 0 })); // 占位：树和行人避开，画由 tower 画
  S.put(x, z, 0, 62, 0, tower); S.put(x, z + 40, 0, 62, 2, p => joints(p, 60, 11, (s, t) => Math.abs(Math.abs(s) - 45) < 14 && Math.abs(t + 2) < 7));
  for (const [i, s] of [-9, 0, 9].entries()) S.put(x + s, z + 47, 0, 3, 1, p => flag(p, i === 1 ? 15 : 13, i === 1 ? T.red : T.blue, T.white)); for (const s of [-58, -30, 30, 58]) for (const t of [31, 49]) S.put(x + s, z + t, 0, 3, 1, p => lampPost(p, 6.5, true));
  for (let i = 0; i < 24; i++) { const s = -27 + i * 2.35; if (Math.abs(s) > 5) S.put(x + s, z + 51.5, 0, 1, 3, bollard); } for (const s of [-22, 22]) { S.put(x + s, z + 38, 0, 3, 2, p => planter(p, s & 31)); S.put(x + s, z + 43.5, Math.PI, 3, 2, p => bench(p, s & 15)); }
  for (const s of [-61, 61]) S.put(x + s, z + 27, s > 0 ? Math.PI : 0, 4, 2, p => booth(p, { lit: true, seed: s & 7 }));
  for (const [i, s] of [-50, -46.6, -43.2, 40, 47].entries()) S.put(x + s, z + 27.5, 1.571, 4, 2, p => truck(p, { kind: 'pickup', c: jig([T.dark, T.blue, T.dark, T.olive, T.dark][i], .8), load: 'none', seed: i + 6 }));
  trees(S, [[-60, -26, 8], [-52, -32, 7], [-38, -36, 8.5], [-24, -38, 7], [24, -38, 7.5], [38, -36, 8], [52, -32, 7.5], [60, -26, 8.5], [-36, 47, 6.5], [-54, 47, 7], [36, 47, 7], [54, 47, 6.5]].map(([s, t, h]) => [x + s, z + t, h] as [number, number, number]), 63);
}
