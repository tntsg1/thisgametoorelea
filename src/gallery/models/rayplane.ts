// “电鳐”运输机。依据：企业的双引擎运输机，固定翼和垂直起降可以切换，航程五百公里（389、391）。
// 外形原文没写，按名字和“可切换”推测：扁圆的升力体像电鳐，左右各开一个圆孔，孔里的涵道风扇能翻转。平放时和翼面齐平，向下吹；立起来朝前，就是固定翼。
import { hatch, lamp } from './gear.ts';
import { FLY, air } from './aircraft.ts';
import { flapd, hexsign, port } from './airkit.ts';
import { BIG } from './bigin.ts';
import { along, foil, fuse, gearLeg, off, on, panelWing, wing } from './craft.ts';
import { TAU, body, rect, span, type Surf, type V3 } from './geo.ts';
import { MECH } from './mech.ts';
import type { Model } from './skin.ts';
import { LAMPSR, rayIn } from './rayin.ts';

export const RZ0 = -5.6, RZ1 = 6.4, RU = along(RZ0, RZ1);
export const RAYB = body([[RZ0, .50, .46, .40, 2.42, 2.2, 2.2], [-4.4, 1.05, .84, .84, 2.26, 2.6, 2.8], [-2.8, 1.52, 1.10, 1.14, 2.10, 3, 3.4], [0, 1.68, 1.18, 1.20, 2.06, 3.2, 3.8], [2.6, 1.68, 1.18, 1.20, 2.04, 3, 3.6], [4.2, 1.52, 1.06, 1.08, 1.98, 2.5, 3], [5.4, 1.10, .74, .78, 1.86, 2.2, 2.4], [6.1, .60, .38, .42, 1.76, 2, 2.1], [RZ1, .05, .04, .04, 1.70, 2, 2]]);
const us = [...RU(-5.55, -4.5, -3.3, -2.0, -.7, .6, 1.9, 3.15, 4.15, 5.35, 6.05, 6.38)], vs = [-.09, .07, .16, .25, .34, .43, .59, .75, .91], glass = (i: number, j: number) => i === 8 && j >= 1 && j <= 4;
/** 圆孔中心、孔半径、翼面高度 */
const C: V3 = [4.55, 2.36, -.25], R = 1.92;
/** 从圆孔中心朝 a 方向到圆盘外缘的距离；朝机身那边到机身侧壁为止 */
const rim = (a: number) => { const c = Math.cos(a), s = Math.sin(a), inside = (r: number) => Math.abs((C[0] + c * r) / 7.35) ** 2.3 + Math.abs((C[2] + s * r + .15) / 4.25) ** 2.3 < 1 && C[0] + c * r > 1.665; let lo = 0, hi = 9; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (inside(m)) lo = m; else hi = m; } return lo; };
/** 带圆孔的翼盘：u 绕圆孔一圈，v 绕截面一圈。孔边是圆唇，外缘收薄 */
const disc: Surf = (u, v) => { const a = u * TAU, w = Math.max(.12, rim(a) - R), [x, y] = foil(v, .5, 0), H = .12 + .17 * Math.min(1, Math.max(0, (w - .3) / 1.5)), r = R + x * w; return [C[0] + Math.cos(a) * r, C[1] + y * 4 * H - x * w * .02, C[2] + Math.sin(a) * r]; };
export const rayplane: Record<string, Model> = { v_ray: {
  tol: .0035, view: [36, 24, 1], cut: [-1, 0, 0, 0], lights: LAMPSR, glow: { lo: [-1.85, .85, -8.4], hi: [.10, 3.3, 6.4], h: [.10, .10, .11], reach: 1.8, level: 6 }, inner: { tol: .004, make: rayIn },
  mats: { ...FLY, ...MECH, ...BIG, paint: air('#7d878c', { rough: .42, wear: .35, dust: .28 }), belly: air('#434d53', { rough: .42, dust: .2 }), trim: ['paint', { color: '#4fb2da', rough: .4, chip: .3, dust: .1 }], canopy: ['glass', { opacity: .72, color: '#2f4450' }], icable: ['rubber', { color: '#d07a2c', rough: .7 }] },
  marks: [hexsign([3.0, 2.6, 2.75], [0, 1, 0], .85), { ...hexsign([-3.0, 2.6, 2.75], [0, 1, 0], .85) }].map(q => ({ ...q, up: [0, 0, 1] as V3 })),
  make(b) {
    for (const [m, q] of [['paint', (j: number) => j < 6], ['belly', (j: number) => j >= 6]] as const) fuse(b, RAYB, { us, vs, t: .020, gap: .014, b: .003, skin: m, skip: (i, j) => !q(j) || glass(i, j), ribs: RU(-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.7), ribH: .09 });
    for (let j = 1; j <= 4; j++) { b.m('canopy').tile(RAYB, [us[8], us[9], vs[j], vs[j + 1]], { t: .024, gap: .05, b: .003, nu: 10, nv: 10 }); const mu = .036 / (RZ1 - RZ0), mv = .009, f = (r: [number, number, number, number]) => b.m('frame').tile(RAYB, r, { t: .055, gap: 0, b: .003, lift: .006 }); f([us[8] - mu, us[8] + mu, vs[j], vs[j + 1]]); f([us[9] - mu, us[9] + mu, vs[j], vs[j + 1]]); f([us[8], us[9], vs[j] - mv, vs[j] + mv]); if (j === 4) f([us[8], us[9], vs[5] - mv, vs[5] + mv]); }
    // 翼盘：分板，上浅下深；孔口一圈衬环；外缘一圈除冰条
    b.both(s => { const Us = span(0, 1, 18), Vs = [.03, .16, .30, .42, .485, .515, .58, .70, .84, .97]; b.m('black').loft(off(disc, -.02), 90, 22); b.m('paint').skin(disc, Us, Vs.slice(1, 5), { t: .016, gap: .012, b: .003, tint: .05, nu: 6, nv: 4 }); /* 外缘一圈深色，像电鳐的鳍边 */ b.m('belly').skin(disc, Us, [.03, .16], { t: .016, gap: .012, b: .003, tint: .05, nu: 6, nv: 4 }); b.m('belly').skin(disc, Us, Vs.slice(5), { t: .016, gap: .012, b: .003, tint: .05, nu: 6, nv: 4 }); b.m('dark').skin(disc, Us, [.485, .515], { t: .020, gap: .008, b: .003, nu: 6, nv: 3 }); b.m('dark').skin(disc, Us, [-.03, .03], { t: .020, gap: .006, b: .003, nu: 6, nv: 5 });
      // 两侧转轴座
      for (const q of [-1, 1]) { b.m('dark').cyl([C[0] + q * 1.76, C[1], C[2]], [C[0] + q * 2.02, C[1], C[2]], .17, .19, .01); b.m('steel').cyl([C[0] + q * 1.72, C[1], C[2]], [C[0] + q * 1.78, C[1], C[2]], .21, .21, .008); }
      // 涵道环、固定支臂、电机
      b.part('fan' + s, C, () => { b.m('paint').lathe([[1.60, -.40], [1.74, -.42, .02], [1.80, -.1, .05], [1.80, .22, .05], [1.70, .40, .08], [1.60, .34, .05], [1.55, .10], [1.55, -.2]].map(p => [p[0], p[1], p[2] ?? 0]), { dir: [0, 0, 1], loop: true, seg: 72 }); b.m('dark').lathe([[1.535, -.25], [1.56, -.25], [1.56, .12], [1.535, .12]], { dir: [0, 0, 1], loop: true, seg: 72 }); b.m('trim').ring([0, 0, .36], [0, 0, 1], 1.70, .018, 72, 8); b.m('dark').spin(6, 'z', () => { b.hull([[-.03, .22, -.10], [.03, .22, -.10], [-.02, 1.56, -.16], [.02, 1.56, -.16], [-.03, .22, -.34], [.03, .22, -.34], [-.02, 1.56, -.30], [.02, 1.56, -.30]], .006); }, .26); b.m('belly').lathe([[0, -.62], [.12, -.60, .03], [.27, -.36, .06], [.29, -.04, .02], [.27, .0], [0, .0]].map(p => [p[0], p[1], p[2] ?? 0]), { dir: [0, 0, 1], seg: 40 }); b.m('dark').spin(16, 'z', () => b.box([0, .285, -.22], [.012, .02, .22], .002)); b.m('steel').spin(20, 'z', () => b.bolt([0, 1.67, .40], [0, 0, 1], .012)); });
      b.part('rot' + s, C, () => { b.m('trim').lathe([[0, .02], [.26, .02], [.26, .08, .02], [.17, .26, .06], [0, .34]].map(p => [p[0], p[1], p[2] ?? 0]), { dir: [0, 0, 1], seg: 40 }); b.spin(9, 'z', () => { const S: Surf = (u, v) => { const r = .20 + 1.33 * u, a = 1.02 - .62 * u ** .7, c = .30 * (.72 + .55 * u - .25 * u * u), [x, y] = foil(v, .14 - .08 * u, .03), w = (x - .4) * c, h = y * c, sw = .34 * (u * u - .2 * u); return [Math.cos(a) * w - Math.sin(a) * h + sw, r, .06 - (Math.sin(a) * w + Math.cos(a) * h)]; }; b.m('dark').loft(S, 16, 20, { u1: .9 }); b.m('tip').loft(S, 3, 20, { u0: .9, u1: 1 }); }); });
      // 翼盘后缘的升降副翼、航行灯、起落架
      gearLeg(b, [1.72, 1.55, -1.55], [1.95, .40, -1.65], .40, .26, { twin: true }); b.m('paint').hull([[2.32, 1.92, -1.0], [2.35, 1.92, -1.0], [2.32, 1.92, -2.25], [2.35, 1.92, -2.25], [2.46, 1.15, -1.1], [2.49, 1.15, -1.1], [2.46, 1.15, -2.1], [2.49, 1.15, -2.1]], .006); b.m('lamp').ball([7.30, C[1] - .03, .2], .045, 12); });
    gearLeg(b, [0, 1.35, 4.2], [0, .33, 4.35], .33, .19); b.both(() => b.m('belly').hull([[.30, 1.0, 4.75], [.325, 1.0, 4.75], [.30, 1.0, 3.6], [.325, 1.0, 3.6], [.44, .55, 4.65], [.465, .55, 4.65], [.44, .55, 3.7], [.465, .55, 3.7]], .006));
    // 长尾：尾梁、上下垂尾、平尾
    const T = body([[-9.6, .10, .10, .10, 2.72, 2, 2], [-8.4, .24, .26, .22, 2.66, 2, 2], [-6.6, .38, .38, .32, 2.52, 2.1, 2.1], [-5.3, .54, .50, .44, 2.42, 2.2, 2.2]]); b.m('paint').skin(T, [.005, .16, .34, .52, .70, .86, .99], [0, .125, .25, .375, .5, .625, .75, .875, 1], { t: .014, gap: .012, b: .003 }); b.m('black').loft(off(T, -.016), 14, 28); b.m('liner').loft(off(T, -.024), 14, 28); const V = wing([[0, [0, 2.78, -7.3], 1.75, .10], [1, [0, 4.55, -8.75], .85, .09]], [1, 0, 0]); panelWing(b, V, [0, .34, .68, 1], { t: .010, side: -1, flap: [.06, .94] }); b.both(() => { const H = wing([[0, [.12, 2.74, -7.9], 1.35, .10], [1, [2.05, 2.86, -8.85], .62, .09]]); panelWing(b, H, [0, .36, .70, 1], { t: .009, flap: [.08, .95] }); }); b.m('dark').cyl([0, 2.72, -9.55], [0, 2.72, -9.95], .09, .03, .01); b.m('lamp').ball([0, 4.58, -9.1], .035, 12);
    // 侧门、舷窗、顶部逃生口、机头转塔、口盖、天线
    b.both(() => { on(b, RAYB, RU(3.05)[0], .985, () => { b.m('black').prism(rect(.96, 1.60, .16), -.02, .004); b.m('paint').prism(rect(.92, 1.56, .15), -.01, .022, { b: .004, wear: .006, holes: [rect(.36, .30, .08, 0, .36)] }); b.m('glass').prism(rect(.36, .30, .08, 0, .36), -.004, .012); b.m('dark').box([.28, -.08, .03], [.18, .05, .03], .008); }); flapd(b, RAYB, RU(5.0)[0], .955, .55, .34, 'belly'); on(b, RAYB, RU(5.75)[0], .93, () => lamp(b, [0, 0, 0], [0, 0, 1], .07, false)); port(b, RAYB, RU(-3.55)[0], .055, .36, .26, .09); });
    on(b, RAYB, RU(1.2)[0], .25, () => hatch(b, [0, 0, 0], [0, 0, 1], .33, 'paint')); for (const [z, h] of [[-1.6, .30]]) { const y = RAYB(RU(z)[0], .25)[1]; b.m('frame').hull([[-.014, y - .02, z], [.014, y - .02, z], [-.014, y - .02, z - .4], [.014, y - .02, z - .4], [-.006, y + h, z - .30], [.006, y + h, z - .30], [-.006, y + h, z - .44], [.006, y + h, z - .44]], .004); }
    b.m('dark').cyl([0, 1.10, 5.05], [0, .98, 5.05], .18, .18, .015); b.m('belly').ball([0, .92, 5.05], .175, 24); b.m('lens').cyl([-.05, .90, 5.205], [-.05, .90, 5.235], .052, .050, .004).cyl([.06, .94, 5.19], [.06, .94, 5.22], .03, .028, .003); b.m('dark').cyl([0, 1.70, 6.36], [0, 1.70, 6.95], .014, .006, .002);
    // 腹部散热口
    b.both(() => { for (let i = 0; i < 9; i++) b.m('dark').box([.62, .875, -.6 - i * .11], [.70, .02, .05], .003, [.5, 0, 0]); });
  },
  rows: [['引擎', '双引擎', 389], ['飞行方式', '固定翼和垂直起降可切换', 391], ['航程', '500 公里', 389], ['引擎形式', '可翻转的涵道风扇', undefined, true], ['载员', '12 人或 1.5 吨货物', undefined, true], ['机长', '16 米', undefined, true]],
  parts: [{ name: '可翻转的涵道风扇', at: [4.55, 2.45, .4], dir: [.1, 1, .3], ch: 391 }, { name: '带圆孔的翼盘', at: [6.6, 2.45, 1.4], dir: [.5, 1, .2], guess: true }, { name: '转轴座', at: [2.72, 2.50, -.25], dir: [0, 1, .3], guess: true }, { name: '长尾梁和尾翼', at: [0, 4.0, -8.6], dir: [1, .3, -.3], guess: true }, { name: '侧门', at: [1.66, 2.0, 3.05], dir: [1, 0, .3], guess: true },
    { name: '机头探测器', at: [-.1, 1.75, 5.9], inner: true, r: .7, guess: true }, { name: '驾驶舱', at: [-.5, 2.2, 4.5], inner: true, r: 1.3, guess: true }, { name: '载员舱', at: [-.8, 2.0, 1.4], inner: true, r: 1.7, guess: true }, { name: '救护和储物间', at: [-.7, 2.0, -1.4], inner: true, r: 1.2, guess: true }, { name: '聚变电池', at: [0, 2.3, -3.2], inner: true, r: .9, guess: true }, { name: '风扇变频器', at: [-.5, 1.6, -2.6], inner: true, r: .8, guess: true }, { name: '地板下的电池组', at: [-.5, 1.05, 1.2], inner: true, r: 1.4, guess: true }, { name: '尾梁里的操纵机构', at: [0, 2.55, -6.6], inner: true, r: .9, guess: true }],
  tick(t, n) { const k = .5 - .5 * Math.cos(t * .24), a = -Math.PI / 2 * (1 - Math.min(1, Math.max(0, k * 1.5 - .25))); for (const s of [1, -1]) { const f = n('fan' + s), r = n('rot' + s); if (f) f.rotation.x = a; if (r) { r.rotation.x = a; r.rotation.z = t * 1.8 * s; } } },
} };
