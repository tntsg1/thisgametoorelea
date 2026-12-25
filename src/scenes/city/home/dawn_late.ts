// 曙光城后来才写到的几处：四座充电站、东郊公路旁的泰坦和杂耍班子、军团大使馆楼顶的旗。括号里的数字是章号。
// 原文写到的：市政厅招标建四座充电站，公交换成电动车（523）；东郊公路旁站着一台长满淡红黏菌和锈迹的泰坦，用手掌把旅客和孩子举高，不远处一群打扮古怪的啃食者表演叠罗汉、踩高跷、抛接球（656）；
// 泰坦有六层楼高，装甲四四方方，菌斑像青苔一样爬满全身（635）；军团大使馆在使馆街，三层洋房，前后都有院子，楼顶挂军团旗，776 章时刚建好。
// 推测的：充电站在哪、长什么样；泰坦的关节、头和肩上的样子；军团旗的颜色；泰坦在东郊待到 700 章前。
import { rng } from '../../../shared/noise.ts';
import type { RGB } from '../city.ts';
import { gnaw, HV } from '../sites/yongdong/lib.ts';
import { Site, T, booth, bushes, face, glow, jig, lampPost, truck, type Pen } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import { sign } from './jushi_kit.ts';
import { pave } from './kit.ts';
import { who } from './shopkit.ts';

const PI = Math.PI, E90 = PI / 2, PLATE = blend(MC.graphite, MC.concrete, .38, .95), JOINT = blend(MC.graphite, MC.asphalt, .4, .8), PINK = blend(HV.rope, MC.ceramic, .3, 1.05);
/** 军团旗：黑底红块 */ export const LEGION: [RGB, RGB] = [T.dark, jig(T.red, .95)];

/** 泰坦：约 19 米高的钢铁巨人，正面朝 +s。wave 为真时右手平伸在胸前托着人；live 是还被黏菌操纵的时候，菌斑是猩红的 */
export function titan(p: Pen, o: { lift?: boolean; live?: boolean; seed?: number } = {}) {
  const m = p.f(), L = p.lod, { lift = false, live = false, seed = 1 } = o, r = rng(seed * 97 + 5), n = L > 2 ? 14 : L > 0 ? 9 : 5;
  const plate = (k = 1) => m.mat('metal', 'rust', jig(PLATE, k), { seed, wear: .75, soot: .15 }), joint = () => m.mat('metal', 'rust', JOINT, { seed: seed + 3, wear: .5 });
  /** 一块斜面甲：下底 a×b、上底 c×d */ const slab = (s: number, t: number, y0: number, y1: number, a: number, b: number, c: number, d: number, ds = 0) => { const q = (u: number, v: number, x: number): [number, number][] => [[s + x - u, t - v], [s + x + u, t - v], [s + x + u, t + v], [s + x - u, t + v]]; m.loft(q(a, b, 0), q(c, d, ds), y0, y1, { flat: true }); m.cap(q(c, d, ds), y1); };
  for (const e of [-1, 1]) { // 腿：脚掌、小腿甲、膝、大腿
    const t = e * 2.35, s = e > 0 ? .9 : -.7; plate(.9); slab(s + .5, t, -.5, .9, 2.1, 1.25, 1.75, 1.05); slab(s + 1.6, t, .9, 1.35, .9, 1, .6, .85); joint(); m.limb([[s, 1.1, t], [s, 2.2, t]], [.62, .62], n, true); plate(); slab(s, t, 1.9, 5, .95, .95, 1.3, 1.2, .1); joint(); m.limb([[s + .15, 5.4, t - 1.25], [s + .15, 5.4, t + 1.25]], [.8, .8], n, true); plate(1.06); slab(s + .1, t, 5.7, 8.4, 1.05, 1.02, 1.3, 1.15, -.1 * e); if (L > 1) { plate(1.12); m.box(s + 1.3, 4.7, t, .22, 6.2, .8); m.mat('metal', 'rust', T.steel, { wear: .4 }); for (const f of [-.55, .55]) m.bar([s - 1.05, 2.4, t + f], [s - .8, 7, t + f], .17); }
  }
  joint(); m.box(0, 8.1, 0, 1.3, 9.5, 2.9, { bottom: true }); m.tube(0, 9.4, 0, 1.25, 10.6, 1.35, n, false); plate(.95); slab(.2, 0, 8, 9.3, 1.3, 1.1, 1.6, 1.3); // 胯和腰
  plate(); slab(0, 0, 10.4, 13, 1.9, 2.5, 2.35, 3.3, .15); slab(.15, 0, 13, 15.7, 2.35, 3.3, 1.9, 2.9, -.15); plate(1.1); slab(2.35, 0, 12, 14.4, .32, 1.75, .2, 1.5); joint(); m.box(-2.5, 11.3, 0, .8, 15.4, 2.1); // 躯干和背包
  if (L > 0) { m.mat('metal', 'rust', T.iron, { wear: .7 }); for (const e of [-1, 1]) { m.tube(-2.7, 15.3, e * 1.2, .42, 17, .36, n, false); for (let i = 0; i < 5; i++) m.box(2.42, 10.9 + i * .22, e * 1.15, .1, 11 + i * .22, .75, { bottom: true }); } }
  plate(1.05); slab(.25, 0, 15.9, 17.4, .95, .95, .75, .75, .05); joint(); m.tube(.1, 15.6, 0, .7, 16.1, .7, n, false); m.mat('lamp', 'concrete', live ? T.red : T.warm, { lit: live ? .95 : .7 }); m.box(1.2, 16.5, 0, .04, 16.78, .62); if (L > 1) { plate(1.1); m.box(.5, 17.35, 0, .55, 17.65, .16); } // 头：一条横着的光带，没有脸
  const arm = (e: number, el: number[], w: number[]) => { const sh = [0, 14.4, e * 3.7]; joint(); m.limb([[0, 14.4, e * 2.9], sh], [.85, .85], n, true); plate(1.04); slab(0, e * 4.05, 13.4, 16.1, 1.45, 1.15, 1.2, .9); plate(.96); m.limb([sh.map((v, i) => v + (i === 1 ? -.6 : i === 2 ? e * .3 : 0)), el], [.78, .7], 4, true); joint(); m.limb([[el[0], el[1], el[2] - .85], [el[0], el[1], el[2] + .85]], [.78, .78], n, true); plate(1.02); const d = w.map((v, i) => v - el[i]); m.limb([el.map((v, i) => v + d[i] * .12), el.map((v, i) => v + d[i] * .5), w], [.8, 1.02, .82], 4, true); };
  const fingers = (c: number[], fwd: number, up: number, e: number) => { joint(); for (let i = 0; i < 4; i++) { const t = c[2] + (i - 1.5) * .46; m.bar([c[0], c[1], t], [c[0] + fwd * .9, c[1] + up * .9, t], .34); if (L > 1) m.bar([c[0] + fwd * .9, c[1] + up * .9, t], [c[0] + fwd * 1.55 + (up ? .3 : 0), c[1] + up * 1.5 + (up ? 0 : .18), t], .28); } m.bar([c[0] - fwd * .4, c[1], c[2] - e * .9], [c[0] + fwd * .4, c[1] + up * .5 + (up ? 0 : .3), c[2] - e * 1.35], .34); };
  // 左手垂着；右手托人时小臂前伸、手心朝上
  arm(-1, [-.5, 10.9, -4.9], [.5, 7.6, -5]); plate(.95); m.box(.6, 6.5, -5, .5, 7.7, .95, { bottom: true }); fingers([.6, 6.5, -5], .12, -1, -1);
  if (lift) { arm(1, [.6, 10.9, 4.8], [4.1, 11.4, 4.2]); plate(.95); m.box(5.3, 11, 4, 1.2, 11.5, 1.1, { bottom: true }); fingers([6.4, 11.3, 4], 1, 0, 1); for (const [s, t, k] of [[4.8, 3.6, 3], [5.5, 4.4, 11], [6, 3.7, 27]] as const) who(p, s, t, .3 * k, k, { h: k === 3 ? 1.72 : 1.2 }, L > 2, 11.5); } else { arm(1, [.3, 10.8, 4.9], [2.4, 8.2, 4.8]); plate(.95); m.box(2.9, 7.2, 4.8, .55, 8.3, .95, { bottom: true }); fingers([3, 7.2, 4.8], .4, -1, 1); }
  // 黏菌：贴着甲面的菌斑和几根爬上去的菌索
  if (L < 1) return; const C = live ? jig(HV.rope, 1.05) : PINK, lp = (a: number, b: number, k: number) => a + (b - a) * k; m.mat('plain', 'plaster', C, { seed: seed + 9, wear: .35, hive: live ? .5 : 0 });
  /** 贴在甲面上的一块菌斑：中间略鼓、边缘参差。ax 是法线朝 s 还是朝 t，d 是朝向 */ const patch = (s: number, y: number, t: number, ax: 's' | 't', d: number, R: number, sl = 0) => { const K = L > 1 ? 11 : 6, w = Array.from({ length: K }, () => .55 + r() * .75), P = (i: number) => { const a = i / K * 6.28318, q = R * w[i % K], u = Math.cos(a) * q, v = Math.sin(a) * q; return ax === 's' ? [s + sl * v + d * .02, y + v, t + u] : [s + u, y + v, t + sl * v + d * .02]; }, c = ax === 's' ? [s + d * (.06 + R * .12), y, t] : [s, y, t + d * (.06 + R * .12)], N = ax === 's' ? [d, .1, 0] : [0, .1, d]; for (let i = 0; i < K; i++) face(m, [P(i), P(i + 1), c], N); };
  for (let i = 0; i < (L > 1 ? 74 : 26); i++) { const k = i % 6, e = r() < .5 ? -1 : 1, u = r(), v = r(), R = .22 + r() * r() * .75; if (k === 0) patch(lp(1.9, 2.5, u), lp(10.6, 12, u), e * (1.7 + v * .4), 's', 1, R, .23); else if (k === 1) patch(lp(2.5, 1.75, u), lp(13, 15.6, u), e * (1.9 + v * .6), 's', 1, R, -.28); else if (k === 2) { const up = u > .5, q = (u * 2) % 1; patch((v - .5) * 2.4, up ? lp(13, 15.5, q) : lp(10.5, 13, q), e * (up ? lp(3.3, 2.93, q) : lp(2.5, 3.3, q)), 't', e, R, up ? -e * .15 : e * .31); } else if (k === 3) patch((e > 0 ? .9 : -.7) + (v - .5) * 1.5, lp(2.1, 4.9, u), e * (2.35 + lp(.95, 1.2, u)), 't', e, R * .8, e * .08); else if (k === 4) patch((e > 0 ? .9 : -.7) + lp(.95, 1.4, u), lp(1.9, 4.5, u), e * 2.35 + (v - .5) * 1.4, 's', 1, R * .8, .145); else patch(-3.3, 11.6 + u * 3.5, (v - .5) * 3.6, 's', -1, R); }
  if (L > 1) for (let i = 0; i < 7; i++) { const e = i & 1 ? 1 : -1, q: number[][] = [], w: number[] = []; for (let k = 0; k <= 7; k++) { const y = .3 + k * 2.1; q.push([(e > 0 ? .9 : -.7) + Math.sin(k * 1.3 + i) * .5 + (y > 10 ? 1.5 : 1.15), y, y > 9 ? e * (1.6 - k * .1) + Math.sin(k + i) * .5 : e * 2.35 + Math.sin(k * 1.7 + i) * .8]); w.push(.13 * (1 - k * .1)); } m.limb(q, w, 5); }
}

/** 杂耍班子：叠罗汉、踩高跷、抛接球，前面站着报幕的。正面朝 +t */
function troupe(p: Pen) {
  const m = p.f(), C = [T.red, T.hay, T.blue, T.olive, T.white], sash = (s: number, y: number, t: number, i: number) => { m.mat('plain', 'plaster', jig(C[i % 5], 1), { wear: .15 }); m.limb([[s, y + .82, t], [s, y + 1.05, t], [s, y + 1.42, t]], [.34, .27, .3], 7); m.limb([[s, y + 1.78, t], [s, y + 2.2, t]], [.16, .01], 7); };
  m.mat('plain', 'plaster', jig(T.red, .8), { wear: .4 }); m.box(0, -.3, 0, 9, .1, 4.2); for (const [y, xs] of [[.1, [-5.6, -4.6, -3.6]], [1.72, [-5.1, -4.1]], [3.34, [-4.6]]] as [number, number[]][]) xs.forEach((s, i) => { gnaw(p, i + Math.round(y * 7), { s, y, t: 0, a: E90, stride: .02, lean: 0 }); sash(s, y, 0, i + Math.round(y)); });
  for (const [s, t, i] of [[.2, .6, 1], [2, -.8, 2]] as const) { m.mat('plain', 'bark', T.plank, { wear: .4 }); for (const e of [-1, 1]) { m.bar([s + e * .32, 0, t], [s + e * .14, 2.6, t], .09); m.box(s + e * .16, 2, t + .08, .12, 2.08, .16, { bottom: true }); } gnaw(p, 40 + i, { s, y: 2.05, t, a: E90, stride: .06, lean: 0 }); sash(s, 2.05, t, i + 2); }
  for (const [s, i] of [[4.6, 0], [6.6, 3]] as const) { gnaw(p, 60 + i, { s, y: .1, t: .4, a: E90, stride: .05, lean: 0 }); sash(s, .1, .4, i); for (let k = 0; k < 5; k++) { const a = (k + .5) / 5 * PI; m.mat('plain', 'plaster', jig(C[(k + i) % 5], 1.05), { wear: .1 }); const x = s + Math.cos(a) * .75, y = 1.6 + Math.sin(a) * 1.7; m.limb([[x, y - .12, .9], [x, y - .05, .9], [x, y + .05, .9], [x, y + .12, .9]], [.02, .11, .11, .02], 7); } }
  who(p, -1.8, 3.2, E90, 656, { coat: jig(T.red, .9), hat: true }, p.lod > 2);
}

/** 充电站：一排充电桩、长雨棚、配电箱和一块牌子。车头朝 +t，路在 +t 那边 */
function charge(S: Site, x: number, z: number, a: number, seed: number) {
  const c = Math.cos(a), d = Math.sin(a), at = (s: number, t: number): [number, number] => [x + c * s - d * t, z + d * s + c * t]; S.area([at(-13.5, -8), at(13.5, -8), at(13.5, 9), at(-13.5, 9)], pave, .95);
  S.put(x, z, a, 15, 0, p => { const m = p.f(), L = p.lod; m.mat('metal', 'rust', T.white, { wear: .12 }); for (let i = 0; i < 4; i++) { const s = -10.5 + i * 7; m.box(s, -.6, -4.6, .22, 4.3, .22); m.bar([s, 4.1, -4.6], [s, 4.75, 1.6], .22, .3); } m.mat('plain', 'corrugated', blend(MC.ceramic, MC.alloy, .25), { seed, wear: .08 }); for (const f of [-1, 1]) face(m, [[-12.4, 4.32 + f * .06, -5.4], [12.4, 4.32 + f * .06, -5.4], [12.4, 5 + f * .06, 2.2], [-12.4, 5 + f * .06, 2.2]], [0, f, 0]); m.mat('plain', 'plaster', jig(T.blue, 1.05), { wear: .1 }); m.box(0, 4.75, 2.25, 12.5, 5.25, .08, { bottom: true });
    if (L > 0) { for (let i = 0; i < 7; i++) { const s = -10.5 + i * 3.5; m.mat('metal', 'concrete', T.white, { wear: .12 }); m.box(s, -.1, -3.7, .32, 1.75, .24); m.mat('lamp', 'concrete', [.25, .85, .55], { lit: .8 }); m.box(s, 1.25, -3.45, .2, 1.5, .02); if (L > 1) { m.mat('plain', 'plaster', T.dark); m.limb([[s + .33, 1.2, -3.7], [s + .5, .55, -3.4], [s + .42, .3, -3], [s + .36, 1, -3.45]], [.03, .03, .03, .03], 5); } } m.mat('plain', 'plaster', T.white, { wear: .3 }); for (let i = 0; i <= 7; i++) m.box(-12.25 + i * 3.5, -.05, -.2, .06, .03, 2.9); for (let i = 0; i < 4; i++) glow(m, -9 + i * 6, 4.35, -1.4, .7, .06, .1, .8); }
    m.mat('metal', 'rust', jig(T.olive, 1.1), { seed, wear: .2 }); m.box(-11.6, -.4, -6.7, 1.3, 2.2, .7); m.box(-8.4, -.4, -6.7, 1.1, 1.9, .7); sign(p, '充电站', { s: 9, y: 5.35, t: 2.2, h: 1.2, c: jig(T.blue, .9), ink: T.white, lit: .6, step: 1.05, pad: .4 }); });
  for (const [i, k] of [[0, 'pickup'], [2, 'pickup'], [5, 'pickup']] as const) S.put(...at(-10.5 + i * 3.5 + .1, -.2), a + E90, 4, 1, p => truck(p, { kind: k, c: jig([T.white, T.blue, T.hay, T.dark, T.olive, T.red][(i + seed) % 6], .92), seed: seed + i, load: 'none' })); S.put(...at(12, 5), a, 3, 1, p => booth(p, { c: T.white, lit: true, seed })); S.put(...at(-13, 6.5), a, 3, 1, p => lampPost(p, 7, true)); bushes(S, ...at(0, -9.4), 6, 20, seed, .5, .8);
}
/** 四座充电站的位置和朝向：城东北、城西、城东南、城西南的大路边（推测） */
const STATIONS: [number, number, number][] = [[836, -11060, .085], [-748, -10580, -.095], [1148, -8936, E90], [-1288, -9140, .462]];
export const TITAN: [number, number] = [4050, -10218];
export function late(ch: number, S: Site) {
  if (ch >= 525) STATIONS.forEach(([x, z, a], i) => charge(S, x, z, a, i * 13 + 5));
  if (ch >= 656 && ch < 700) { const [x, z] = TITAN; S.spot(x + 14, z + 4, 26, blend(MC.sand, MC.soil, .4, .95), .7, .6, 656, .8); S.put(x, z, .5, 14, 0, p => titan(p, { lift: true, seed: 6 })); S.put(x + 34, z + 6, 0, 11, 0, troupe);
    // 围着看的旅客和孩子
    const r = rng(6561); for (const [cx, cz, n, fx, fz] of [[x + 13, z + 10, 22, x, z], [x + 34, z + 17, 26, x + 34, z + 6]] as const) { const l = Array.from({ length: n }, (_, i) => [(r() - .5) * 15, (r() - .5) * 6, i * 17 + Math.floor(r() * 90), r() < .35 ? 1.15 + r() * .25 : 1.7] as const); S.put(cx, cz, 0, 10, 1, p => { for (const [s, t, sd, h] of l) who(p, s, t, Math.atan2(fz - cz - t, fx - cx - s), sd, { step: .05, h }, p.lod > 2); }); }
    S.put(x + 60, z + 4, .06, 5, 1, p => truck(p, { c: jig(T.khaki, .9), load: 'canvas', seed: 77 })); S.put(x - 22, z + 6, .05, 5, 1, p => truck(p, { kind: 'pickup', c: jig(T.blue, .9), seed: 78 })); }
}
/** 楼顶的大旗：y 是屋脊标高，旗杆 9 米，旗面 4.2×2.6 米 */
export function roofFlag(p: Pen, y: number) {
  const m = p.at(0, 0, 0, true, y).f(), n = p.lod > 1 ? 12 : 6, z = (s: number) => Math.sin(s * 1.5) * .3 * Math.min(1, s), H = 9; m.mat('metal', 'concrete', T.steel, { wear: .2 }); m.tube(0, -1.2, 0, .11, H, .06, 8); m.tube(0, H, 0, .16, H + .25, .05, 8);
  const strip = (s0: number, s1: number, y0: number, y1: number, c: RGB, o: number) => { m.mat('plain', 'plaster', c, { wear: .15 }); for (const f of [-1, 1]) face(m, [[s0, y1 - s0 * .1, z(s0) + f * o], [s1, y1 - s1 * .1, z(s1) + f * o], [s1, y0 - s1 * .1, z(s1) + f * o], [s0, y0 - s0 * .1, z(s0) + f * o]], [0, 0, f]); };
  for (let i = 0; i < n; i++) { const a = .1 + i * 4.2 / n, b = .1 + (i + 1) * 4.2 / n, mid = (a + b) / 2; strip(a, b, H - 2.8, H - .2, LEGION[0], .012); if (mid > 1.2 && mid < 3) strip(a, b, H - 2.2, H - .8, LEGION[1], .022); }
}
