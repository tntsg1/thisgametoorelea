// 香菱街 79 号，瑞谷市立图书馆，也是香菱镇和 79 号避难所的地上入口。
// 写到的：四面混凝土、外观厚重，回字形，至少三层，楼顶是能走人的天台、有护栏；中庭宽约一百米，顶上是交错的钢骨架，没有玻璃，地上种着作物；四周走廊拉着晾衣绳，铁皮棚和木板棚一排排靠着（384）；二楼窗户用木板封住，外面被植物挡着（386）；
// 正门朝南，对着一条只容十来人并排的窄街；背面是停车场和车库，围墙用钢条和木板加固，没有门，靠放下来的梯子进出，里面堆着垃圾和购物车（384、387）；二楼靠墙的书架后面藏着升降梯（385）。
// 384–387 正门外睡着一头死爪；386 起玩家进驻，387 南街挨炮；394 中庭里摆着十七头死爪和一头没有头的母体；396 围墙炸塌、一楼大厅烧黑、人和书搬空。518、612 以后的样子是推测。
// 坐标：原点就是升降梯，s 朝东、t 朝南。外墙尺寸、层高、柱距是推测。
import { hanzi } from '../../hanzi.ts';
import { place, type Place } from '../../kit.ts';
import { plot, stall } from '../../life.ts';
import { container, crate, crater, fire, junk, lampPost, laundry, oil, pile, rubble, sandbags, tent, truck, ruin, Occ, booth } from '../../north/kit.ts';
import { car, shrub } from '../../roads.ts';
import { Marks, floodMast, shine } from '../xizhou/lib.ts';
import { M } from '../../city.ts';
import { MC, Pen, Site, T, W, claw, front, hovel, ivy, jig, mx, noise2, patchWall, rng, roofBits, roofSkin, shelf, trolley, truss, type Era, type P, type RGB, bushes, people, trees } from './lib.ts';
import { LIFT, TURN, lotOf } from './plan.ts';

/** 外墙的四边、一翼的进深、走廊宽、各层楼面（离平场地面） */
const S0 = -3.5, S1 = 127.5, T0 = -38, T1 = 98, D = 15.5, H = D / 2, GAL = 3.55, Y = [.6, 6, 10.6, 15.2], BAY = 4.37, CS = (S0 + S1) / 2, CT = (T0 + T1) / 2;
/** 建成时是浅灰的清水混凝土，两百年以后发暗 */
const WALL: RGB = mx(MC.concrete, MC.graphite, .12, .92), FIN: RGB = mx(MC.concrete, MC.ceramic, .22, .95), MOSS = .42;
interface Era1 { ch: number; town: boolean; camp: boolean; burnt: boolean; open: boolean; lab: boolean }

/** 一翼：外侧是 −t，内侧（+t）是朝中庭的走廊 */
function wing(p: Pen, L: number, side: 'n' | 's' | 'w' | 'e', E: Era1) {
  const m = p.f(), a = L / 2, sd = { n: 11, s: 23, w: 37, e: 53 }[side], r = rng(sd * 7), smoke = (k: number, u: number) => E.burnt && side === 's' ? Math.max(0, (k === 0 ? .1 : k === 1 ? .85 : k === 2 ? .25 : 0) - Math.abs(u - .5) * 1.9) : 0;
  if (p.lod < 1) { m.mat('castle', 'concrete_worn', WALL, { seed: sd, wear: .9, green: MOSS }); m.box(0, -1.4, 0, a, Y[3] + 1, H); return; }
  for (let k = 0; k < 4; k++) { m.mat('plain', 'concrete_worn', jig(T.conc, .8 + k * .05), { seed: sd + k, wear: .95, green: k === 3 ? .5 : .15 }); m.box(0, k ? Y[k] - .42 : -1.4, k ? .1 : 0, a - .02, Y[k], H - (k ? .3 : 0), { bottom: true }); }
  // 外墙：二楼全用木板封着，一楼钉了铁皮和木板，三楼留着能看出去的窗口
  front(p, [-a, -H], [a, -H], { y: Y, bay: BAY, sill: 1.05, head: 3.25, sill0: 1.7, head0: 4.3, pier: 1, prj: .5, d: .55, c: WALL, pc: FIN, seed: sd, green: MOSS, soot: E.burnt ? smoke : undefined, win: (i, k, n) => { const q = (i * 31 + k * 17 + sd * 5) % 23; if (side === 's' && k === 0 && Math.abs(i + .5 - n / 2) < 3.6) return W.Wall; if (k === 1) return E.lab && side === 'w' && Math.abs(i - n * .36) < 3.5 ? W.Lit : q === 3 && E.burnt ? W.Hole : W.Board; if (k === 0) return q < 9 ? W.Board : q < 14 ? W.Wall : q < 18 ? W.Shut : q < 20 || E.burnt ? W.Hole : W.Glass; return q < 8 ? W.Glass : q < 13 ? W.Board : E.town && q === 14 ? W.Lit : W.Hole; } });
  if (side === 'n' || side === 's') for (const e of [-1, 1]) front(p, [e * a, -e * H], [e * a, e * H], { y: Y, bay: BAY, sill: 1.05, head: 3.25, sill0: 1.7, head0: 4.3, pier: 1, prj: .4, d: .5, c: WALL, pc: FIN, seed: sd + e, green: MOSS, win: (i, k) => k === 1 || (i + k) % 3 === 0 ? W.Board : (i + sd) % 2 ? W.Hole : W.Glass });
  // 走廊里侧的墙：窗和门。升降梯厅在西翼二楼，396 以后书架搬走，门口敞着
  const it = H - GAL;
  front(p, [a, it], [-a, it], { y: Y, bay: BAY, sill: .95, head: 2.6, pier: 1.5, prj: .05, d: .25, c: jig(mx(WALL, MC.ceramic, .22), .96), seed: sd + 5, green: .12, deep: 0, back: 1.6, win: (i, k) => { const q = (i * 13 + k * 29 + sd) % 17; return q < 5 ? W.Hole : q < 9 ? W.Wall : q < 12 ? W.Board : E.town && q < 14 ? W.Lit : W.Glass; } });
  if (p.lod > 1) for (let k = 0; k < 3; k++) for (let i = 0; i < L / BAY / 3; i++) { const s = -a + (i * 3 + 1.5 + (k % 2)) * BAY; if (s > a - 2) continue; m.mat('plain', 'bark', E.burnt && r() < .5 ? T.dark : jig(T.old, .75 + r() * .3), { seed: i, wear: .9 }); m.box(s + BAY / 2, Y[k], it + .03, .52, Y[k] + 2.15, .06); }
  // 走廊的柱子、矮挡墙、钢栏杆
  const n = Math.round(L / BAY / 1.5), w = L / n; m.mat('plain', 'concrete_worn', FIN, { seed: sd + 9, wear: .9, green: .2 }); for (let i = 0; i <= n; i++) if (p.lod > 1 || i % 2 === 0) m.box(Math.max(-a + .3, Math.min(a - .3, -a + i * w)), -.4, H - .5, .27, Y[3], .3); for (const k of [1, 2, 3]) m.box(0, Y[k] - .75, H - .2, a, Y[k] + .26, .16, { bottom: true });
  if (p.lod > 1) { m.mat('metal', 'rust', mx(T.steel, MC.rust, .45), { seed: sd, wear: 1 }); for (const k of [1, 2, 3]) { for (const h of p.lod > 2 ? [.55, .82, 1.08] : [1.08]) m.bar([-a, Y[k] + h, H - .2], [a, Y[k] + h, H - .2], .05); if (p.lod > 2) for (let s = -a + 1; s < a; s += 2.1) m.bar([s, Y[k] + .2, H - .2], [s, Y[k] + 1.1, H - .2], .045); } }
  // 屋面：女儿墙压着一圈护栏，屋顶积土长草
  m.mat('plain', 'concrete_worn', FIN, { seed: sd + 2, wear: .95, green: .45 }); m.box(0, Y[3], -H + .15, a, Y[3] + .75, .2); if (p.lod > 1) { m.mat('metal', 'rust', mx(T.steel, MC.rust, .5), { wear: 1 }); m.bar([-a, Y[3] + 1.2, -H + .15], [a, Y[3] + 1.2, -H + .15], .06); if (p.lod > 2) for (let s = -a + 1; s < a; s += 2.4) m.bar([s, Y[3] + .7, -H + .15], [s, Y[3] + 1.2, -H + .15], .05); }
  // 晾着的衣服：搬空以前每层走廊都有
  if (E.town && p.lod > 1) { const C = [T.white, T.blue, T.khaki, mx(MC.rust, MC.canvas, .4), mx(MC.canvas, MC.ceramic, .5), T.olive, mx(MC.vaultBlue, MC.graphite, .3)]; for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { if (r() < .42) continue; const s0 = -a + i * w + .5, s1 = s0 + w - 1, y = Y[k] + 2.35, t = H - .75 - r() * .5; if (p.lod > 2) { m.mat('plain', 'plaster', T.cut); m.bar([s0, y, t], [s1, y - .05, t], .012); } for (let s = s0 + .4 + r(); s < s1 - .4; s += .55 + r() * 1.1) { const b = .2 + r() * .24, h = .5 + r() * .7; m.mat('plain', 'plaster', jig(C[r() * 7 | 0], .8 + r() * .25), { seed: r() * 99 | 0, wear: .5 }); for (const f of [-1, 1]) m.quad([[s - b, y - .02, t + f * .01], [s + b, y - .02, t + f * .01], [s + b * .92, y - h, t + f * .01 + .05], [s - b * .92, y - h, t + f * .01 + .05]], [0, 0, f], [[0, 1], [.6, 1], [.6, 0], [0, 0]]); } } }
  // 走廊里的旧书堆、箱子
  if (p.lod > 2) for (let i = 0; i < L / 7; i++) { const s = (r() - .5) * L * .94, k = r() * 3 | 0; if (E.town || r() < .4) crate(m, s, it + .55, .3 + r() * .3, .35 + r() * .4, .3, jig(T.plank, .7 + r() * .4), Y[k], i); else { m.mat('plain', 'litter', T.old, { seed: i, wear: 1 }); m.box(s, Y[k], it + 1 + r(), .4 + r(), Y[k] + .06, .5); } }
}
/** 正门：台阶、一排高柱子托着厚重的檐口，馆名是铁字，掉了一个 */
function portal(p: Pen, E: Era1) {
  const m = p.f(), a = 15.6, z = 5.1, top = 18.6, o = { seed: 9, wear: .9, green: .3 }; m.mat('plain', 'concrete_worn', FIN, o); m.box(0, -1.4, z / 2 - .2, a + .6, Y[0], z / 2 + .2); m.box(0, Y[3] - 1.2, z / 2 - .8, a, top, z / 2 + .9, { bottom: true }); m.box(0, top, z / 2 - .8, a + .35, top + .4, z / 2 + 1.2, { bottom: true }); if (p.lod < 1) return;
  for (let i = 0; i < 8; i++) { const s = -a + .7 + i * (2 * a - 1.4) / 7; m.mat('plain', 'concrete_worn', jig(FIN, .96 + i % 3 * .03), { ...o, seed: i, soot: E.burnt ? .35 + (i % 2) * .2 : 0 }); m.box(s, Y[0], z - .6, .42, Y[3] - 1.2, .55); } m.mat('plain', 'concrete_worn', jig(T.conc, .95), o); for (let i = 0; i < 4; i++) m.box(0, -.6, z + .2 + i * .32, a + .6, Y[0] - (i + 1) * .15 + .02, .32);
  if (p.lod < 2) return; m.mat('plain', 'rust', mx(MC.graphite, MC.rust, .3), { wear: 1, seed: 4 }); hanzi(m, '瑞谷市图书馆', -9.9, 15.35, z + .22, 2.1, { step: 3.5, w: .26, d: .16, tilt: [0, .03, 0, -.16, 0, 0] });
  // 门：五樘双扇门，搬空前只开一扇，其余顶着家具和木板；396 以后烧得只剩门框
  for (let i = 0; i < 5; i++) { const s = (i - 2) * 5.6; m.mat('plain', 'plaster', T.dark, { soot: E.burnt ? 1 : 0 }); m.quad([[s - 1.6, Y[0], .32], [s + 1.6, Y[0], .32], [s + 1.6, 4, .32], [s - 1.6, 4, .32]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]); m.mat('metal', 'rust', mx(T.iron, MC.rust, .3), { seed: i, wear: 1, soot: E.burnt ? .7 : 0 }); for (const e of [-1.65, 0, 1.65]) m.bar([s + e, Y[0], .4], [s + e, 4.05, .4], .1); m.bar([s - 1.7, 4.05, .4], [s + 1.7, 4.05, .4], .14); m.bar([s - 1.7, 2.85, .4], [s + 1.7, 2.85, .4], .08); if (E.burnt || i === 2) { if (E.open && i === 2) continue; if (i % 2) continue; } m.mat('plain', 'bark', E.burnt ? T.char : jig(T.old, .8 + i * .06), { seed: i, wear: 1, soot: E.burnt ? .8 : 0 }); if (i === 2) { m.box(s - 1.62, Y[0], 1.1, .05, 2.8, .75); continue; } for (let j = 0; j < (E.burnt ? 3 : 7); j++) m.bar([s - 1.7, Y[0] + .3 + j * .34, .5], [s + 1.7, Y[0] + .3 + j * .34 + Math.sin(i * 3 + j * 5) * .12, .5], .05, .26); }
  if (E.open) for (const s of [-2.8, 2.8]) { m.mat('metal', 'rust', T.steel); m.box(s, 3.9, 3, .3, 4, .14); m.mat('lamp', 'concrete', T.warm, { lit: .9 }); m.box(s, 3.8, 3, .26, 3.9, .1, { bottom: true }); }
}
/** 中庭顶上交错的钢骨架。两个方向的桁架，断了几段，塌下来一榀挂着 */
function roof(p: Pen) {
  const m = p.f(), a = (S1 - S0) / 2 - D, b = (T1 - T0) / 2 - D, y = Y[3] + .3, h = 2.3, w = p.lod < 1 ? .5 : .26, g = p.m.far ? 10 : 3; m.mat('metal', 'rust', mx(T.steel, MC.rust, .55), { seed: 3, wear: 1, green: .06 }); const ns = p.lod < 1 ? 4 : 8, nt = p.lod < 1 ? 5 : 9;
  for (let i = 0; i < ns; i++) { const s = -a + (i + .5) * 2 * a / ns; if (i === 5 && p.lod > 0) { truss(m, p.lod, [s, y, -b - .5], [s, y, b * .12], h, g, w); truss(m, p.lod, [s + .3, y - .4, b * .14], [s + 1.6, y - 7.4, b * .52], h, g, w); continue; } truss(m, p.lod, [s, y, -b - .5], [s, y, b + .5], h, g, w); }
  for (let j = 0; j < nt; j++) { const t = -b + (j + .5) * 2 * b / nt; if (j === 6 && p.lod > 0) { truss(m, p.lod, [-a - .5, y, t], [a * .42, y, t], h, g, w); continue; } truss(m, p.lod, [-a - .5, y, t], [a + .5, y, t], h, g, w); }
  if (p.lod > 1) { const r = rng(5); for (let i = 0; i < (p.m.far ? 14 : 60); i++) { const s = (r() - .5) * 2 * a, t = -b + Math.floor(r() * nt) * 2 * b / nt + b / nt; m.bar([s, y + h, t], [s, y + h, t + 2 * b / nt * (r() < .7 ? 1 : .4)], .1); } }
}
/** 升降梯厅：西翼二楼。朝中庭的墙打通一段，看得见铁栅门的轿厢 */
function liftHall(p: Pen, E: Era1) {
  const m = p.f(), y = Y[1]; m.mat('plain', 'concrete_worn', jig(T.conc, .9), { wear: .8 }); m.box(0, y, 0, 1.7, y + 3.6, 1.6); m.mat('metal', 'rust', T.steel, { wear: .7 }); for (const e of [-1, 1]) m.box(1.75, y, e * 1.15, .1, y + 2.6, .14); m.box(1.75, y + 2.6, 0, .1, y + 2.85, 1.3); if (E.open) { m.mat('lamp', 'concrete', [.95, .98, 1], { lit: .5 }); m.box(1.72, y + .1, 0, .03, y + 2.5, 1); } else { m.mat('plain', 'concrete', T.dark); m.box(1.72, y + .1, 0, .03, y + 2.5, 1); } m.mat('metal', 'rust', T.steel, { wear: .7 }); for (let i = -4; i <= 4; i++) m.bar([1.8, y + .1, i * .25], [1.8, y + 2.5, i * .25], .025);
  if (E.town) { for (const t of [-4.2, 4.2]) shelf(m, p.lod, 2.2, y, t, 3.6, .85, 5 + (t | 0)); }
}
/** 从中庭上到二楼走廊的钢楼梯（推测），居民和玩家都走这里 */
function steelStair(p: Pen) { const m = p.f(), n = 32, r = Y[1] / n; m.mat('metal', 'rust', mx(T.steel, MC.rust, .35), { seed: 5, wear: .9 }); for (const e of [-1, 1]) { m.bar([0, .1, e], [n * .29, Y[1], e], .1, .28); m.bar([0, 1.1, e], [n * .29, Y[1] + 1, e], .05); if (p.lod > 2) for (let i = 1; i < n; i += 4) m.bar([i * .29, i * r, e], [i * .29, i * r + 1.05, e], .04); } if (p.lod > 1) for (let i = 1; i < n; i += p.lod > 2 ? 1 : 3) m.box(i * .29, i * r - .04, 0, .15, i * r, .98, { bottom: true }); for (const e of [-1, 1]) m.bar([n * .16, 0, e], [n * .16, Y[1] * .55, e], .14); }

/** 后院的车库：平顶，六个卷帘门，一半拉不下来 */
function garage(p: Pen) {
  const m = p.f(); m.mat('plain', 'concrete_worn', jig(WALL, .95), { seed: 61, wear: .95, green: .4 }); m.box(0, -1, -5.6, 21, 4.4, .25); for (const e of [-1, 1]) m.box(e * 20.8, -1, 0, .25, 4.4, 5.8); m.box(0, 3.9, 0, 21.3, 4.5, 6.2, { bottom: true }); if (p.lod < 1) { m.box(0, -1, 5, 21, 4, .3); return; } for (let i = 0; i <= 6; i++) m.box(-21 + i * 7, -1, 5.4, .4, 4, .4);
  for (let i = 0; i < 6; i++) { const s = -17.5 + i * 7, q = [2.7, .2, 1.2, 3.2, .1, 2][i]; m.mat('plain', 'corrugated', jig(mx(T.tin, MC.rust, .3 + (i % 3) * .2), .9), { seed: i, wear: 1 }); m.box(s, q, 5.4, 3.05, 4, .05, { bottom: true }); m.mat('plain', 'concrete', T.dark); m.quad([[s - 3, 0, -5.2], [s + 3, 0, -5.2], [s + 3, 3.8, -5.2], [s - 3, 3.8, -5.2]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]); if (q > 1 && p.lod > 1) car(m, p.w(s, -.5)[0], p.y + .05, p.w(s, -.5)[1], p.a + 1.57 + (i - 2) * .05, rng(i * 7 + 2), p.lod, .4); }
}
/** 木梯：平时收在墙里，有人进出才放下来 */
const ladder = (p: Pen, h: number) => { const m = p.f(); m.mat('plain', 'bark', T.plank, { wear: .8 }); for (const e of [-.24, .24]) m.bar([e, 0, 1.1], [e, h, 0], .07); for (let y = .35; y < h; y += .33) m.bar([-.24, y, 1.1 * (1 - y / h)], [.24, y, 1.1 * (1 - y / h)], .045); };

function build(ch: number, e: Era) {
  const S = new Site(e, LIFT, TURN), E: Era1 = { ch, town: ch < 396, camp: ch >= 386 && ch < 396, burnt: ch >= 396, open: ch >= 518, lab: ch >= 612 }, r = rng(7979), occ = new Occ(), A = S1 - S0, B = T1 - T0 - 2 * D, pave = mx(mx(MC.concrete, MC.graphite, .36, .82), MC.olive, .16);
  // 地面：中庭的土、门前的石板、后院的旧沥青
  S.area([[S0 + D, T0 + D], [S1 - D, T0 + D], [S1 - D, T1 - D], [S0 + D, T1 - D]], mx(T.dirt, MC.concrete, .25), 1); S.area([[S0 - 5, T1 - 1], [S1 + 5, T1 - 1], [S1 + 6, 109], [S0 - 6, 109]], pave, .92); S.area([[-28, -152], [150, -150], [150, T0 - 1], [-28, T0 - 1]], mx(MC.asphalt, MC.concrete, .3, .95), .92);
  // 主楼
  S.put(CS, T0 + H, 0, 67, 0, p => wing(p, A, 'n', E)); S.put(CS, T1 - H, Math.PI, 67, 0, p => wing(p, A, 's', E)); S.put(S0 + H, CT, -Math.PI / 2, 54, 0, p => wing(p, B, 'w', E)); S.put(S1 - H, CT, Math.PI / 2, 54, 0, p => wing(p, B, 'e', E)); S.put(CS, T1, 0, 20, 0, p => portal(p, E)); S.put(CS, CT, 0, 75, 0, roof); S.put(0, 0, 0, 6, 2, p => liftHall(p, E));
  for (const [s, t, a, l, k] of [[CS, T0 + H, 0, 130, 11], [CS, T1 - H, 0, 130, 12], [S0 + H, CT, 1.571, T1 - T0 - 2 * D, 13], [S1 - H, CT, 1.571, T1 - T0 - 2 * D, 14]]) S.put(s, t, a, l / 2, 1, p => roofSkin(p.at(0, 0, 0, true, Y[3]), -l / 2 + .7, -H + .7, l / 2 - .7, H - .7, k));
  for (const [s, t, a, l, k] of [[CS - 25, T0 + H, 0, 62, 1], [CS + 38, T0 + H, 0, 40, 2], [CS - 34, T1 - H, 0, 50, 3], [CS + 36, T1 - H, 0, 48, 4], [S0 + H, CT - 20, 1.571, 50, 5], [S0 + H, CT + 32, 1.571, 34, 6], [S1 - H, CT, 1.571, 90, 7]]) S.put(s, t, a, l / 2, 1, p => { const q = p.at(0, 0, 0, true, Y[3]); roofBits(new Pen(p.m, p.lf, p.lod, p.gy, q.x, q.z, q.a, p.y + Y[3]), l, D, k, .6); });
  // 外墙的藤：东、西、北三面最密，南面被人扯过
  for (let i = 0; i < 30; i++) { const k = i % 10, side = i / 10 | 0, L = 10 + (k * 7 % 5) * 1.6; if (noise2(i * 1.7, 3, 77) < -.25) continue; if (side === 0) S.put(S0 - .5, T0 + 8 + k * 13.4, -Math.PI / 2, L / 2, 2, p => ivy(p, L, 13 + k % 4 * 2, 90, i)); else if (side === 1) S.put(S1 + .5, T0 + 8 + k * 13.4, Math.PI / 2, L / 2, 2, p => ivy(p, L, 12 + k % 3 * 3, 90, i)); else S.put(S0 + 7 + k * 13, T0 - .5, 0, L / 2, 2, p => ivy(p, L, 10 + k % 5 * 2, 80, i)); }
  for (const [s, l, h] of [[8, 14, 12], [32, 9, 7], [96, 12, 9], [118, 15, 14]]) S.put(s, T1 + .5, Math.PI, l / 2, 2, p => ivy(p, l, h, 80, s));
  S.put(24, 38, Math.PI, 9, 1, steelStair); occ.bar(19, 38, 0, 8, 3, 0);
  neighbours(S, E); courtyard(S, E, occ, r); yard(S, E, r); street(S, E, r);
}

// ───────── 中庭 ─────────
/** 豆角架：一排排人字竹竿，爬着藤 */
function trellis(p: Pen, a: number, b: number, seed: number) { const m = p.f(), r = rng(seed * 17), n = Math.max(1, Math.floor(b / .85)); for (let j = 0; j < n; j++) { const t = -b + (j + .5) * 2 * b / n; m.mat('plain', 'bark', T.cut, { seed: j }); m.bar([-a, 1.75, t], [a, 1.75, t], .04); const near = p.lod > 2 && !p.m.far; if (near) for (let s = -a; s <= a; s += .7) for (const e of [-1, 1]) m.bar([s, 0, t + e * .32], [s, 1.85, t - e * .05], .03); if (p.lf) for (let s = -a + (near ? 0 : .5); s < a; s += near ? .55 : 2.2) { const q = p.w(s, t); shrub(p.lf, q[0], p.y + .1 + r() * .7, q[1], near ? .42 + r() * .25 : 1.1, r, false); } } }
/** 菜畦：近处一棵棵画，两百米外只画带颜色的垄 */
function crop(p: Pen, a: number, b: number, seed: number) {
  if (p.lod > 2 && !p.m.far) return plot(p, a, b, seed, .8); const m = p.f(), n = Math.max(2, Math.floor(b * 2 / 1.5)), C = [mx(MC.olive, MC.straw, .1, 1.05), mx(MC.olive, MC.vaultBlue, .12), mx(MC.olive, MC.straw, .45)]; for (let i = 0; i < n; i++) { const t = -b + (i + .5) * 2 * b / n, h = .26 + ((seed + i) % 3) * .1; m.mat('crown', 'grass', jig(C[(seed + (i >> 1)) % 3], .9), { seed: i }); for (const e of [-1, 1]) m.quad([[-a, .02, t + e * .42], [a, .02, t + e * .42], [a, h, t], [-a, h, t]], [0, .8, e * .6], [[0, 0], [a * 2, 0], [a * 2, .5], [0, .5]]); }
}
function courtyard(S: Site, E: Era1, occ: Occ, r: () => number) {
  const s0 = S0 + D, s1 = S1 - D, t0 = T0 + D, t1 = T1 - D, old = E.town ? 0 : E.lab ? .95 : E.open ? .85 : .55;
  // 靠四面走廊的棚子，每间宽窄深浅都不一样，隔几间留一条进走廊的过道
  const row = (L: number, at: (u: number, v: number) => P, a: number, seed: number) => { let u = 3 + r() * 2, i = 0; while (u < L - 4) { const w = 1.25 + r() * 1.05, d = 1.15 + r() * .75; if (r() < .13 || i % 7 === 6) { u += 2 + r() * 2; i++; continue; } const q = at(u + w, 1.4 + d + r() * .5), sd = seed + i, k = (r() - .5) * .1; i++; u += w * 2 + .15 + r() * .5; const lit = E.town && r() < .4 ? 1 : 0; if (!occ.free(q[0], q[1], w)) continue; if (E.open && r() < .45) continue; occ.add(q[0], q[1], Math.max(w, d)); S.put(q[0], q[1], a + k, w + .6, 1, p => hovel(p, w, d, sd, old, lit)); if (lit) shine(S, 1.3, .25); } };
  row(s1 - s0, (u, v) => [s0 + u, t0 + v], Math.PI, 100); row(s1 - s0, (u, v) => [s1 - u, t1 - v], 0, 200); row(t1 - t0, (u, v) => [s0 + v, t1 - u], Math.PI / 2, 300); row(t1 - t0, (u, v) => [s1 - v, t0 + u], -Math.PI / 2, 400);
  // 第二排：东、北两面更挤
  row(56, (u, v) => [s0 + 30 + u, t0 + v + 7], Math.PI, 500); row(48, (u, v) => [s1 - v - 6.8, t0 + 34 + u], -Math.PI / 2, 600);
  // 菜地：大小不一的几块，中间留路；搬空以后长成荒草
  const beds: [number, number, number, number][] = []; for (let u = 27; u < 96;) { const a = 3.4 + r() * 5; for (let v = -9 + r() * 5; v < 66;) { const b = 2.6 + r() * 7; if (r() > .16 && u + a * 2 < 101) beds.push([u + a + (r() - .5), v + b, a * (.86 + r() * .14), b]); v += b * 2 + 1.2 + r() * 1.6; } u += a * 2 + 1.3 + r() * 2; }
  const dead = E.ch >= 394 && E.ch < 396; beds.forEach(([s, t, a, b], i) => { if (t + b > t1 - 7 || !occ.free(s, t, Math.min(a, b)) || Math.abs(s - CS) < a + 1.6 && t > 58 || E.lab && s - a < 67 && t + b > 32) return; const Q: P[] = [[s - a, t - b], [s + a, t - b], [s + a, t + b], [s - a, t + b]]; S.area(Q, jig(T.mud, .9 + r() * .2), dead ? .7 : .9); if (E.town && !dead) { const turn = r() < .45, x = turn ? b - .3 : a - .3, z = turn ? a - .3 : b - .3; S.put(s, t, turn ? Math.PI / 2 : 0, 9, 2, p => i % 6 === 2 ? trellis(p, x, z, i) : crop(p, x, z, i + 3)); } else if (!E.town) { bushes(S, s, t, Math.min(a, b), 34, i + 40, .75, .8); if (i % 5 === 1) trees(S, [[s, t, 5 + r() * 5]], i); } });
  for (const [s, t, k] of [[30, -8, 1], [96, 60, 2]] as const) S.put(s, t, 0, 2, 2, p => { const m = p.f(); m.mat('metal', 'rust', T.iron, { wear: 1 }); for (const x of [-.9, .9]) for (const z of [-.9, .9]) m.bar([x, -.2, z], [x, 2.6, z], .1); m.mat('plain', 'corrugated', jig(T.tin, .9), { seed: k, wear: .9 }); m.tube(0, 2.6, 0, 1.2, 4.6, 1.2, p.lod > 2 ? 14 : 7); });
  if (E.town) { for (const [s, t, on] of [[26, 66, 1], [100, 24, 1], [60, -13, 0]] as const) { S.put(s, t, 0, 2, 2, p => fire(p, !!on, true, s & 7)); if (on) shine(S, .6, 1.1); } for (let i = 0; i < 9; i++) S.put(22 + r() * 80, -8 + r() * 80, r() * 3, 3.4, 2, p => laundry(p, 5 + (i % 3) * 1.5, i + 3)); people(S, [[27, 66, 5, 3, 'civ'], [62, 76, 5, 6, 'civ'], [98, 26, 4, 3, 'civ'], [44, 10, 3, 6, 'civ'], [80, 40, 3, 8, 'civ'], [22, 30, 3, 5, 'civ']], 384); for (let i = 0; i < 3; i++) S.put(52 + i * 6, 75, Math.PI, 2, 2, p => stall(p, { seed: i + 4 })); }
  // 394：十七头死爪摆成几排，旁边是没有头的母体
  if (dead) { for (let i = 0; i < 17; i++) S.put(36 + (i % 6) * 9.5 + (r() - .5), 6 + (i / 6 | 0) * 12 + (r() - .5), 1.571 + (r() - .5) * .16, 6, 1, p => claw(p, { dead: true, seed: i, k: .84 + (i * 7 % 5) * .07 })); S.put(66, 56, .1, 14, 1, p => claw(p, { dead: true, seed: 40, k: 2.1, headless: true })); }
  // 612 以后：联盟在中庭搭的工作点（推测）
  if (E.lab) { const cc = [mx(MC.ceramic, MC.concrete, .3), mx(MC.vaultBlue, MC.alloy, .4)]; for (const [s, t, a, k] of [[34, 52, 1.65, 0], [38.5, 52.5, 1.65, 1], [47, 22, .06, 0]]) S.put(s, t, a, 7, 1, p => container(p, { c: cc[k], office: true, lit: k === 0, seed: s })); floodMast(S, 30, 30, 12); S.area([[21, 32], [66, 34], [67, 82], [59, 82], [58, 44], [21, 42]], mx(MC.concrete, MC.sand, .25), .9); people(S, [[30, 43, 3, 4, 'worker'], [56, 60, 3, 6, 'worker'], [44, 40, 2, 3, 'civ']], 630); for (let i = 0; i < 5; i++) S.put(43 + i * 2.1, 30 + (i % 2) * 1.8, .1 * i, 1, 2, p => crate(p.f(), 0, 0, .7, .9, .6, mx(T.olive, MC.alloy, .3), 0, i)); }
  else if (E.open) { S.area([[21, 34], [60, 36], [66, 40], [66, 82], [59, 82], [58, 44], [21, 42]], mx(MC.concrete, MC.sand, .4), .8); people(S, [[40, 40, 4, 8, 'civ'], [62, 70, 3, 5, 'civ']], 518); }
}

// ───────── 紧挨着的旧楼 ─────────
/** 东西两侧隔一条小巷就是别的楼，二楼的窗正好被它们和藤蔓挡着（386） */
function neighbours(S: Site, E: Era1) {
  const L: [number, number, number, number, number, 'shop' | 'flat' | 'house' | 'office', number][] = [[-20.5, 86, 7.5, 9.5, 4, 'shop', 1], [-19, 63, 9.4, 9, 5, 'flat', 2], [-22, 41, 7.2, 8.6, 3, 'shop', 3], [-18.5, 21, 9, 8.2, 4, 'flat', 4], [-21, 2, 8, 7.4, 2, 'shop', 5], [-19, -17, 9.6, 8, 5, 'flat', 6], [144, 85, 8.6, 10, 4, 'shop', 7], [146.5, 61, 9.4, 10.4, 6, 'office', 8], [143, 38, 7.4, 9.2, 3, 'shop', 9], [145.5, 15, 9, 10, 5, 'flat', 10], [143.5, -9, 7.6, 9.4, 4, 'shop', 11], [146, -30, 9, 7.6, 2, 'house', 12]];
  for (const [s, t, a, b, fl, k, sd] of L) { const hit = E.ch >= 387 && (sd === 1 || sd === 7 || sd === 11); ruin(S, s, t, b - .6, a, fl, k, sd * 7 + 2, Math.PI / 2 + ((sd * 37 % 11) - 5) * .006, hit ? { keep: .52 + sd * .02, soot: .6, wear: 1, m: M.Box } : { keep: sd === 5 ? .7 : 1, green: .35 + (sd % 4) * .12, m: k === 'house' ? M.House : sd % 5 === 2 ? M.Ell : M.Box }); if (hit) rubble(S, s + (s < 0 ? -1 : 1) * 2, t + b, a * .8, 3, 1.6, sd + 40); }
}

// ───────── 后院 ─────────
function yard(S: Site, E: Era1, r: () => number) {
  const wall: P[] = [[S0, T0 - 3], [-29, -56], [-31, -108], [-24, -150], [40, -156], [108, -152], [152, -148], [156, -92], [150, -50], [S1, T0 - 3]], blast: [number, number, number][] = [[-31, -90, 17], [60, -156, 12], [154, -110, 14]], gone = (s: number, t: number) => { if (!E.burnt) return 0; let g = 0; for (const [x, z, R] of blast) g = Math.max(g, 1.5 - Math.hypot(s - x, t - z) / R); return g; };
  patchWall(S, wall, 4.3, 3, gone); if (E.burnt) blast.forEach(([s, t, R], i) => { crater(S, s + 3 - i * 2, t + 5, R * .34, i + 21, E.open ? .1 : .5); rubble(S, s + (i === 0 ? 7 : i === 2 ? -7 : 2), t + (i === 1 ? 7 : 0), R * .5, R * .32, 1.3, i + 31, r() * 3); });
  S.put(96, -47.5, Math.PI, 23, 0, garage); if (E.town) { S.put(20, -153, 0, 2, 2, p => ladder(p, 4.6)); S.put(-29, -76, -Math.PI / 2, 2, 2, p => ladder(p, 4.4)); }
  // 车位线、两百年没动过的车
  const q = new Occ(), K = new Marks(true), line = mx(MC.ceramic, MC.concrete, .55, .92); for (let j = 0; j < 4; j++) { const t = -66 - j * 21; for (let i = 0; i < 34; i++) { const s = -18 + i * 4.6; if (s > 144 || E.lab && s > -20 && s < 30 && j < 3) continue; const e = noise2(s / 15, t / 13, 71); if (e > -.35) K.add(line, s - 2.36, t - 2.6 * (e < .1 ? .5 : 1), s - 2.25, t + 2.6 * (e < 0 ? .3 : 1)); if (r() < .72 || t > -70 && s > 70 && s < 122) continue; q.add(s, t, 2.6); S.put(s, t, 1.571 + (r() - .5) * .14, 3, 1, p => car(p.m, p.x, p.y, p.z, p.a, rng(i * 31 + j * 7), p.lod, .8)); } }
  K.put(S); for (let i = 0; i < 26; i++) { const s = -22 + r() * 168, t = -146 + r() * 100; S.spot(s, t, 4 + r() * 10, [mx(MC.asphalt, MC.sand, .4), mx(MC.concrete, MC.asphalt, .35), mx(T.dirt, MC.asphalt, .4), mx(MC.asphalt, MC.graphite, .3)][i % 4], .4 + r() * .25, .8, i + 300, .4 + r() * .6); }
  // 垃圾堆和购物车：越靠近后门越多
  for (let i = 0; i < 15; i++) { const s = -10 + r() * 90, t = -48 - r() * r() * 70, R = 2.2 + r() * 3.2; if (!q.take(s, t, R)) continue; if (E.lab && s < 40) continue; S.spot(s, t, R * 1.6, T.mud, .7, .4, i); S.put(s, t, r() * 6, R + 1, 1, p => { pile(p, R, .8 + R * .28, 'litter', jig(mx(T.old, MC.concrete, .4), .8), i, .8); junk(p, R * 1.1, i + 5); }); }
  for (let g = 0; g < 9; g++) { const s = -8 + r() * 110, t = -46 - r() * 62, n = 3 + r() * 8 | 0, a = r() * 6.28; if (E.lab && s < 36 && t > -110) continue; for (let i = 0; i < n; i++) { const nest = g % 3 === 0, x = s + (nest ? Math.cos(a) * i * .34 : (r() - .5) * 7), z = t + (nest ? Math.sin(a) * i * .34 : (r() - .5) * 7); if (!q.free(x, z, .4)) continue; const tip = !nest && r() < .4; S.put(x, z, nest ? a : r() * 6.28, 1, 2, p => trolley(p, tip, g * 9 + i)); } }
  // 后门和雨棚
  S.put(CS, T0, 0, 5, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', FIN, { wear: .9, green: .3 }); m.box(0, 3.4, -1.6, 4.4, 3.75, 1.7, { bottom: true }); m.box(0, -.5, -1.4, 4, .6, 1.5); m.mat('plain', 'plaster', T.dark); m.box(0, .6, -.56, 1.5, 3.1, .04); if (E.open) { m.mat('lamp', 'concrete', T.warm, { lit: .8 }); m.box(0, 3.3, -1.6, .3, 3.38, .1, { bottom: true }); } });
  if (E.camp) { // 玩家的营地：387 章以后一百多人，空地上生火烤肉
    for (let i = 0; i < 16; i++) { const s = 4 + (i % 6) * 7.4 + (r() - .5) * 2, t = -128 - (i / 6 | 0) * 7.6 + (r() - .5) * 2; S.put(s, t, r() * .5 + (i % 2) * 3.1, 3, 1, p => tent(p, { w: 2 + r() * .1, d: 1.3 + (i % 3) * .2, wallH: 0, h: 1.75 + (i % 4) * .1, c: [T.khaki, T.olive, T.tarp, T.bag, T.blue][i % 5], seed: i, lit: i % 3 ? 0 : .5 })); } for (const [s, t] of [[14, -118], [34, -120], [56, -126]]) { S.put(s, t, 0, 2, 2, p => fire(p, true, true, s)); shine(S, .6, 1.4); } people(S, [[14, -118, 6, 3.5, 'civ'], [34, -120, 5, 3.5, 'civ'], [56, -126, 5, 4, 'civ'], [CS, -48, 3, 6, 'civ']], 387); }
  if (E.lab) { // 推测：炸塌的西墙口改成车道，停着卡车
    S.area([[-34, -98], [-34, -84], [16, -80], [30, -60], [36, T0 - 1], [48, T0 - 1], [46, -66], [24, -94]], mx(MC.concrete, MC.sand, .22), .92); for (const [s, t, a, k] of [[4, -72, .2, 0], [14, -58, .15, 1]]) S.put(s, t, a, 5, 1, p => truck(p, { load: k ? 'crates' : 'canvas', seed: s, c: mx(T.olive, MC.graphite, .15) })); S.put(-22, -80, -.1, 3, 1, p => booth(p, { lit: true, seed: 5 })); shine(S, 2.2, .7); floodMast(S, 30, -52, 14); floodMast(S, -18, -98, 14); people(S, [[-20, -86, 2, 2, 'worker'], [8, -64, 4, 4, 'worker']], 631); for (let i = 0; i < 8; i++) S.put(22 + (i % 4) * 1.5, -46 - (i >> 2) * 1.4, .05 * i, 1, 2, p => (i % 3 ? crate(p.f(), 0, 0, .6, .8 + (i % 2) * .3, .55, mx(T.olive, MC.alloy, .3), 0, i) : oil(p.f(), 0, 0, T.blue, i))); }
  // 开裂的沥青里长出来的草和树
  for (let i = 0; i < 60; i++) { const s = -26 + r() * 174, t = -148 + r() * 104; if (E.lab && s < 40 && t > -105) continue; if (q.free(s, t, 1)) { S.spot(s, t, .8 + r() * r() * 4.5, r() < .7 ? T.grass : T.dirt, .6 + r() * .3, .7, i, .4 + r() * .6); if (i % 3 === 0) bushes(S, s, t, 1.6 + r() * 2.6, 16, i + 90, .7, .9); } } trees(S, [[146, -58, 11], [140, -140, 13], [118, -146, 9], [-20, -142, 12], [-24, -62, 9], [70, -148, 8], [132, -100, 7]], 79);
  trees(S, [[-8, 51.5, 8], [-9, -7.5, 9], [132, 49, 9], [133, 2.5, 7], [-29, 31, 8], [157, 50, 9]], 80); for (let i = 0; i < 30; i++) { const w = i % 2, s = w ? S1 + 2 + r() * 5 : S0 - 1.6 - r() * 5, t = -36 + r() * 132; bushes(S, s, t, 1.1 + r() * 1.5, 14, i + 160, .6, 1); }
}

// ───────── 香菱街 ─────────
function street(S: Site, E: Era1, r: () => number) {
  const T2 = 113; for (const [s, on] of [[-22, 0], [14, 0], [50, 0], [88, 0], [134, 0]] as const) S.put(s, 107.6, -Math.PI / 2 + (r() - .5) * .1, 3, 1, p => lampPost(p, 6.2, E.open && s > 40 && s < 100 || !!on)); if (E.open) { for (const s of [50, 88]) shineAt(S, s, 107.6); }
  if (E.ch >= 384 && E.ch < 388) S.put(66, T2 - .6, .12, 8, 0, p => claw(p, { k: 1.18, seed: 4 }));
  // 387 南街挨的炮；到 630 坑里已经长草、积水
  if (E.ch >= 387) for (const [s, t, R, k] of [[38, 112.6, 3.2, 1], [92, 111, 2.6, 2], [112, 113.6, 3.4, 3], [10, 110.5, 2.2, 4]]) { if (!E.open) crater(S, s, t, R, k + 50, E.ch < 396 ? .7 : .15); else { S.spot(s, t, R * 1.35, mx(MC.asphalt, MC.sand, .4, .95), .7, .25, k + 50); S.spot(s, t, R, mx(MC.asphalt, MC.graphite, .35, .85), .85, .12, k + 54); } } /* 改成研究基地以后，门前路上的弹坑用碎石和沥青补平了 */
  if (E.camp) { S.put(44, 104.5, 0, 6, 2, p => sandbags(p, [[-5, 1], [-4.6, 0], [4.6, 0], [5, 1]], 5, 3)); S.put(82, 104.5, 0, 6, 2, p => sandbags(p, [[-5, 1], [-4.6, 0], [4.6, 0], [5, 1]], 5, 4)); people(S, [[62, 105.5, 5, 5, 'civ']], 388); }
  // 门前的废车、垃圾，走动的人
  for (const [s, t, a, k] of [[-14, 111, .2, 1], [27, 115.4, 3.3, 2], [126, 110.8, .1, 3], [144, 114.8, 3, 4]]) S.put(s, t, a, 3, 1, p => car(p.m, p.x, p.y, p.z, p.a, rng(k * 91), p.lod, .8)); for (let i = 0; i < 26; i++) { const s = -28 + r() * 180, t = 102 + r() * 6; if (Math.abs(s - CS) < 18) continue; S.spot(s, t, .7 + r() * 1.8, r() < .7 ? T.grass : T.dirt, .7, .6, i + 7, .5); if (i % 2) bushes(S, s, t, 1.2 + r() * 1.4, 10, i + 260, .75, .8); }
  if (E.open) { S.put(80.5, 104.6, 0, 3, 1, p => booth(p, { lit: true, seed: 3 })); shine(S, 2.2, .7); people(S, [[62, 105, 4, 5, 'civ'], [78, 106.6, 2, 1.6, 'worker'], [30, 112, 2, 3, 'civ']], 632); }
}
const shineAt = (S: Site, s: number, t: number) => { S.put(s, t, 0, 1, 3, () => {}); shine(S, 5.8, 1); };

export const library: Place = place('library', lotOf('library').p, [384, 386, 387, 388, 394, 396, 518, 612], build);
