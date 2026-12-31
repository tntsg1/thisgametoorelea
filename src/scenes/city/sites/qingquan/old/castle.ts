// 贝特街正中的古典城堡，战前完好的样子。写到的：五层高、很有童话感（4）；一楼是大厅，有电梯通到顶层，有壁炉和书房（118）；两百年后朝市中心的一面垮了大半，剩下北边半座和一座孤塔（4）。
// 尺寸和后来的废墟（home/beite.ts 的 castle）对得上：北楼、两翼、四角的塔都在原处。南楼和主塔的样子、塔身上的滑道、院子是推测。
import { rng } from '../../../../../shared/noise.ts';
import type { RGB } from '../../../city.ts';
import type { Mesh } from '../../../mesh.ts';
import { face, type Pen, type Site } from '../../../north/kit.ts';
import { C as MC, mx } from '../../../pal.ts';
import type { P } from '../../../poly.ts';
import { bed } from '../new/fit.ts';
import { SKIN, china, grove, lamp, sheet, type V } from '../new/forms.ts';
import { HUE, TAU, asB, close, lv, people, soft, words, ell } from './kit.ts';
import { CASTLE } from './plan.ts';

const { cos, sin, PI } = Math, H = 16.5, WALL = HUE.ivory, STONE: RGB = mx(MC.sand, MC.concrete, .5, 1.04), ROOF = HUE.slate;
const wall = (m: Mesh, seed = 1) => m.mat('castle', 'plaster', WALL, { seed, wear: .06, lit: .7 }), stone = (m: Mesh, seed = 2) => m.mat('plain', 'concrete', STONE, { seed, wear: .1 }), tiles = (m: Mesh, seed = 3) => m.mat('plain', 'roof_tile', ROOF, { seed, wear: .08 }), brass = (m: Mesh) => m.mat('metal', 'concrete', HUE.brass, { seed: 4, wear: .04 });

/** 一座楼：石头勒脚、每层一道线脚、檐口、垛口、四坡顶。w、d 是半长半宽 */
function wing(m: Mesh, L: number, s: number, t: number, w: number, d: number, h: number, up: number, seed: number, long = w > d) {
  wall(m, seed); m.box(s, -1, t, w, h, d, { top: false }); stone(m, seed); m.box(s, -1, t, w + .3, 1.1, d + .3); m.box(s, h - .5, t, w + .55, h + .1, d + .55, { bottom: true });
  if (L > 1) { for (let y = 3.4; y < h - 2; y += 3.35) m.box(s, y, t, w + .14, y + .2, d + .14, { bottom: true }); for (const e of [-1, 1]) { for (let i = 0; i < w * 2 / 1.7; i++) m.box(s - w + .6 + i * 1.7, h + .1, t + e * (d + .4), .5, h + 1.05, .18); for (let i = 1; i < d * 2 / 1.7; i++) m.box(s + e * (w + .4), h + .1, t - d + i * 1.7, .18, h + 1.05, .5); for (const g of [-1, 1]) for (let y = 1.3, k = 0; y < h - 1; y += 1.05, k++) m.box(s + e * (w - .1), y, t + g * (d - .1), .3 + k % 2 * .22, y + .82, .3 + (k + 1) % 2 * .22, { bottom: true }); } }
  tiles(m, seed); const y0 = h + .15, y1 = h + up, r = long ? [w - d * .8, 0] : [0, d - w * .8], A: V[] = [[s - w, y0, t - d], [s + w, y0, t - d], [s + w, y0, t + d], [s - w, y0, t + d]], R: V[] = [[s - r[0], y1, t - r[1]], [s + r[0], y1, t + r[1]]];
  if (long) { face(m, [A[0], A[1], R[1], R[0]], [0, .8, -.6]); face(m, [A[2], A[3], R[0], R[1]], [0, .8, .6]); face(m, [A[1], A[2], R[1]], [.6, .8, 0]); face(m, [A[3], A[0], R[0]], [-.6, .8, 0]); } else { face(m, [A[1], A[2], R[1], R[0]], [.6, .8, 0]); face(m, [A[3], A[0], R[0], R[1]], [-.6, .8, 0]); face(m, [A[0], A[1], R[0]], [0, .8, -.6]); face(m, [A[2], A[3], R[1]], [0, .8, .6]); }
  if (L < 1) return; brass(m); m.bar(R[0], R[1], .22); if (L > 1) for (const q of R) m.limb([q, [q[0], q[1] + 1.6, q[2]]], [.12, .03], 5); // 老虎窗
  if (L > 1) { const n = Math.floor((long ? w : d) / 3.6); for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const k = (i + .5 - n / 2) * 5.4, u = long ? s + k : s + e * w * .62, v = long ? t + e * d * .62 : t + k, y = h + up * .32, back = m.sub(u, y, v, long ? 1 : 0, long ? 0 : 1); wall(m, seed + i); m.box(0, -.8, 0, .85, 1.5, .85); tiles(m, seed); face(m, [[-1.1, 1.45, -1.1], [1.1, 1.45, -1.1], [0, 2.9, 0]], [0, .6, -.8]); face(m, [[1.1, 1.45, 1.1], [-1.1, 1.45, 1.1], [0, 2.9, 0]], [0, .6, .8]); face(m, [[1.1, 1.45, -1.1], [1.1, 1.45, 1.1], [0, 2.9, 0]], [.8, .6, 0]); face(m, [[-1.1, 1.45, 1.1], [-1.1, 1.45, -1.1], [0, 2.9, 0]], [-.8, .6, 0]); lamp(m, SKIN.warm, .8); for (const g of [-1, 1]) m.box(0, .1, g * .87, .4, 1.2, .02); back(); } }
}
/** 圆塔：石座、挑出去的走廊、尖顶、铜尖和三角旗 */
function tower(m: Mesh, L: number, s: number, t: number, R: number, h: number, cone: number, seed: number, flag: RGB) {
  const n = [8, 12, 20, 28][L]; wall(m, seed); m.tube(s, -1, t, R, h, R, n, false); stone(m, seed); m.tube(s, -1, t, R + .5, 1.2, R + .3, n, false); m.tube(s, h - 1.7, t, R, h, R + .95, n, false); m.tube(s, h, t, R + .95, h + 1.25, R + .95, n); if (L > 1) { for (let i = 0; i < n; i += 2) { const a = (i + .5) / n * TAU, back = m.sub(s + cos(a) * (R + .82), h + 1.25, t + sin(a) * (R + .82), -sin(a), cos(a)); m.box(0, 0, 0, .34, .7, .16); back(); } for (let y = 3.4; y < h - 3; y += 3.35) m.tube(s, y, t, R + .12, y + .2, R + .12, n); }
  wall(m, seed + 1); m.tube(s, h + 1.25, t, R - .5, h + 3.9, R - .5, n, false); tiles(m, seed); m.tube(s, h + 3.6, t, R + .35, h + 4.9, R - .7, n, false); m.tube(s, h + 4.9, t, R - .7, h + 4.9 + cone, .08, n); const top = h + 4.9 + cone; brass(m); m.limb([[s, top - .5, t], [s, top + 2.6, t]], [.12, .04], 5); if (!L) return; m.tube(s, top, t, .28, top + .3, .28, 6);
  m.mat('plain', 'plaster', flag, { wear: .04 }); for (const e of [1, -1]) face(m, [[s, top + 2.5, t], [s, top + 1.3, t], [s + 2.6, top + 1.75, t + .5]], [0, 0, e]);
}
function build(p: Pen) {
  const m = p.f(), L = lv(p), r = rng(118); wing(m, L, 0, -13, 21, 8.5, H, 6.4, 1); wing(m, L, -15, 7, 6, 11.5, H, 5.6, 2, false); wing(m, L, 15.5, 7, 5.5, 11.5, H, 5.4, 3, false); wing(m, L, 0, 21, 21, 6.5, H, 5.6, 4);
  tower(m, L, -21, -20, 3.4, 17.4, 7.6, 5, HUE.red); tower(m, L, 21, -20, 3.4, 17.4, 7.6, 6, HUE.blue); tower(m, L, -21, 26, 3.6, 19.6, 8.2, 7, HUE.gold); tower(m, L, 21, 26, 3.6, 19.6, 8.2, 8, HUE.green);
  // 主塔：城堡最高的地方，顶上能看到市区
  wall(m, 11); m.box(0, H, 21, 5.6, 27, 5.6); stone(m, 11); m.box(0, 26, 21, 6.4, 27.6, 6.4, { bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) tower(m, min2(L), a * 5.8, 21 + b * 5.8, 1.25, 25.4, 3.4, 12, SKIN.white); tiles(m, 12); { const q = 5.4, Y = 40.5; for (const [a, b, c, d] of [[-q, -q, q, -q], [q, -q, q, q], [q, q, -q, q], [-q, q, -q, -q]]) face(m, [[a, 27.6, 21 + b], [c, 27.6, 21 + d], [0, Y, 21]], [(a + c) / 2 / q * .8, .4, (b + d) / 2 / q * .8]); brass(m); m.limb([[0, Y - .6, 21], [0, Y + 3.4, 21]], [.16, .05], 6); m.mat('plain', 'plaster', HUE.red, { wear: .04 }); for (const e of [1, -1]) face(m, [[0, Y + 3.3, 21], [0, Y + 1.5, 21], [3.8, Y + 2.2, 21.7]], [0, 0, e]); }
  for (const [e, x] of [[-1, 0], [1, 0]] as P[]) { const back = m.sub(x, 22.6, 21 + e * 5.68, -e, 0), n = L > 1 ? 28 : 12; china(m, SKIN.white, 4); m.limb([[0, 0, 0], [0, 0, -.18 * 1]], [1.9, 1.9], n, true); brass(m); m.limb(Array.from({ length: n + 1 }, (_, i) => [cos(i / n * TAU) * 1.95, sin(i / n * TAU) * 1.95, -.1]), Array(n + 1).fill(.13), 4); if (L > 1) { m.mat('plain', 'plaster', HUE.slate); m.bar([0, 0, -.24], [.5, .95, -.24], .13); m.bar([0, 0, -.24], [-1.1, .75, -.24], .1); } back(); }
  if (L < 1) return; // 正门：台阶、两根柱、尖拱大门，两扇木门朝里敞开，看得见一楼大厅的灯
  stone(m, 9); for (let i = 0; i < 6; i++) m.box(0, -.6, -21.7 - (5 - i) * .42, 5.4 - i * .1, .18 + i * .17, .24); for (const e of [-1, 1]) { m.box(e * 3.6, -.6, -22, .8, 7.2, .9); m.box(e * 3.6, 7.2, -22, 1.05, 7.7, 1.1, { bottom: true }); m.tube(e * 3.6, 7.7, -22, .6, 9.6, .04, L > 1 ? 10 : 5); } { const n = L > 1 ? 14 : 6, A = Array.from({ length: n + 1 }, (_, i) => { const a = PI * i / n; return [cos(a) * 2.75, 4.2 + sin(a) ** .8 * 2.7] as P; }); lamp(m, SKIN.warm, 1); m.poly([[2.75, .9, -21.64], ...A.map(q => [q[0], q[1], -21.64]), [-2.75, .9, -21.64]].reverse(), [0, 0, -1]); stone(m, 9); m.limb([[2.75, .9, -21.75], ...A.map(q => [q[0], q[1], -21.75]), [-2.75, .9, -21.75]], Array(n + 3).fill(.34), L > 1 ? 6 : 4); m.mat('plain', 'bark', HUE.oak, { wear: .1 }); for (const e of [-1, 1]) m.box(e * 2.95, .9, -23.1, .1, 5.2, 1.3); }
  stone(m, 14); m.box(0, 9.4, -22.3, 4.4, 9.8, 1.2, { bottom: true }); brass(m); if (L > 1) for (let i = 0; i < 15; i++) m.bar([-4.2 + i * .6, 9.8, -23.3], [-4.2 + i * .6, 10.8, -23.3], .06); m.bar([-4.3, 10.85, -23.3], [4.3, 10.85, -23.3], .12); // 阳台
  if (L > 1) { for (const [i, s] of [-15, -9, 9, 15].entries()) { m.mat('plain', 'plaster', [HUE.red, HUE.gold, HUE.gold, HUE.blue][i], { wear: .04 }); m.quad([[s + .8, 13.4, -21.72], [s - .8, 13.4, -21.72], [s - .8, 7.4, -21.72], [s + .8, 7.4, -21.72]], [0, 0, -1], [[0, 0], [1, 0], [1, 4], [0, 4]]); face(m, [[s + .8, 7.4, -21.72], [s - .8, 7.4, -21.72], [s, 6.4, -21.72]], [0, 0, -1]); } m.mat('plain', 'grass', SKIN.leaf, { seed: 8, green: .8 }); for (const [s, t, w, h] of [[-18.6, -21.72, 1.8, 6.5], [18.2, -21.72, 2.2, 8]]) for (let i = 0; i < 9; i++) m.box(s + (r() - .5) * w * 1.6, r() * h * .7, t, .5 + r() * w * .5, r() * h * .3 + h * .7, .1); }
  // 院子：喷泉和一棵老树
  if (L > 1) { m.mat('pave', 'concrete', STONE, { seed: 3 }); m.flat(-9, -4.5, 10, 14.5, .12); stone(m, 5); m.tube(0, .1, 5, 2.6, .8, 2.6, 20, false); m.tube(0, .1, 5, .4, 2, .3, 10, false); m.tube(0, 1.9, 5, .3, 2.2, 1.2, 14); m.mat('mirror', 'concrete', SKIN.water); m.cap(ell(0, 5, 2.4, 2.4, 20).map(q => q), .62); }
  slide(m, L); if (L > 1) { const b = asB(p); for (const e of [-1, 1]) { bed(m, b, L, e * 12, 0, -27, 5.4, 2, 4, r, 2.4, 1.6); bed(m, b, L, e * 29, 0, 3, 2, 9, 5, r, 4, 3); } grove(p.f(), b, L, 6, r, () => [(r() < .5 ? -1 : 1) * (30 + r() * 6), 0, -20 + r() * 44], 7, 6); }
}
const min2 = (L: number) => Math.min(L, 2);
/** 绕着西南塔的透明滑道：从塔顶的走廊一路转到草坪，下面是缓冲的软地 */
function slide(m: Mesh, L: number) {
  const U = [0, 26, 60, 96][L], at = (i: number): V => { const k = i / U, a = 2.4 + k * TAU * 2.35, y = 18.4 * (1 - k) ** 1.12 + .75, R = 5.1 + 2.6 * k ** 2; return [-21 + cos(a) * R, y, 26 + sin(a) * R]; }, V0 = L > 1 ? 10 : 6, frame = (i: number) => { const a = at(Math.max(0, i - .5)), b = at(Math.min(U, i + .5)), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return { p: at(i), r: [-d[2] / l, 0, d[0] / l] as V, u: [0, 1, 0] as V }; };
  m.mat('clear', 'concrete', SKIN.sky, { seed: 9, wear: .02, lit: .7 }); sheet(m, U, V0, (i, j) => { const f = frame(i), a = j / V0 * TAU, c = cos(a) * .78, s = sin(a) * .78; return [f.p[0] + f.r[0] * c, f.p[1] + s, f.p[2] + f.r[2] * c]; }, { loopV: true, flip: true, uv: (i, j) => [i * .8, j * .5], ao: () => 1 });
  m.mat('plain', 'plaster', HUE.gold, { wear: .03 }); for (let i = 0; i <= U; i += L > 1 ? 8 : 13) { const f = frame(i), n = 10; m.limb(Array.from({ length: n + 1 }, (_, j) => { const a = j / n * TAU; return [f.p[0] + f.r[0] * cos(a) * .84, f.p[1] + sin(a) * .84, f.p[2] + f.r[2] * cos(a) * .84]; }), Array(n + 1).fill(.07), 4); if (L > 1 && f.p[1] > 2) m.bar([f.p[0], f.p[1] - .8, f.p[2]], [-21 + (f.p[0] + 21) * .62, f.p[1] - .5, 26 + (f.p[2] - 26) * .62], .12); }
}
export function castle(S: Site) {
  S.e.areas.push({ p: ell(CASTLE[0], CASTLE[1] + 2, 50, 54, 56), c: HUE.path, a: 1 }, { p: ell(CASTLE[0], CASTLE[1] + 2, 38, 43, 48), c: HUE.lawn, a: 1 }, { p: ([[-7, -62], [7, -62], [7, -20], [-7, -20]] as P[]).map(q => [q[0] + CASTLE[0], q[1] + CASTLE[1]]), c: HUE.path, a: 1 }); soft(S, ell(CASTLE[0] - 24, CASTLE[1] + 28, 13, 13, 30), HUE.blue);
  S.put(CASTLE[0], CASTLE[1], 0, 46, 0, build); S.e.items[S.e.items.length - 1].lamps = [CASTLE[0], CASTLE[1], 14, 1, 40];
  S.put(CASTLE[0], CASTLE[1] - 38, 0, 24, 2, p => { people(p, 18, 41, r => [(r() - .5) * 26, (r() - .5) * 26, undefined, r() < .6 ? PI / 2 : undefined], .6); if (close(p)) return; });
}
export { words };
