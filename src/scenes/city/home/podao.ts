// 曙光城南的隧道坡道：巨石城来的地下线路在这里出地面，接上铁路。括号里的数字是章号。
// 原文写到的：隧道初步清理完以后，曙光城市政厅规划一条坡道，把隧道和曙光城接起来，巨石城就能并进联盟的铁路网（550）；隧道里铺电缆、跑电车（361）；
// 子实体从地下通道涌出来（634），母巢没了以后恢复通车（1061 回顾）。
// 推测的：坡道的位置、长度和坡度，隧道口的样子，信号楼、变电站、车棚，施工时的摆法，634 前后把隧道口封上。
import { rng } from '../../../shared/noise.ts';
import { M } from '../city.ts';
import { TIN, bx } from '../kit.ts';
import { Site, T, board, booth, boom, cement, container, crane, crate, digger, face, flag, glow, jersey, jig, lampPost, pile, razor, rebar, sandbags, tent, truck, type Era, type Pen } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import type { P } from '../poly.ts';
import { RoadCls } from '../site.ts';
import { DECK, PA, PODAO, RAMP, rampDepth } from './cut_n.ts';

const TR = 2.35, B = RAMP.b, CW = blend(MC.concrete, MC.ceramic, .35, .98);
export function podao(ch: number, e: Era) {
  if (ch < 550) return; const S = new Site(e, PODAO, PA), work = ch < 600, shut = ch >= 634 && ch < 641, r = rng(550);
  S.area([[-112, -9], [100, -9], [118, -11], [118, 8], [60, 34], [-40, 40], [-112, 30]], blend(MC.concrete, MC.soil, work ? .65 : .4, work ? .8 : .9), .85);
  for (let i = 0; i < 4; i++) S.put(-75 + i * 50, 0, 0, 27, 0, p => ramp(p, -75 + i * 50, work)); S.put(RAMP.s0, 0, 0, 16, 0, p => portal(p, work, shut));
  S.street([[-128, 22], [-60, 21], [20, 19], [70, 16], [112, 12], [150, 24], [262, 40]], 3, work ? RoadCls.Dirt : RoadCls.New, { lamps: !work });
  if (!work) { // 出了坡道：两股道先并成一股，再往西并进铁路
    const c = (f: number) => f * f * (3 - 2 * f); S.street(Array.from({ length: 24 }, (_, i): P => { const s = 100 + i * 7; return [s, -TR - (15 - TR) * c(Math.min(1, i / 23))]; }), 2.4, RoadCls.Rail); S.street(Array.from({ length: 9 }, (_, i): P => [100 + i * 6, TR - 2 * TR * c(i / 8)]), 2.4, RoadCls.Rail);
    S.put(116, 0, 0, 4, 1, signal); S.put(-60, -9.5, 0, 3, 1, signal);
    // 信号楼、变电站、停电车的棚子、道口
    e.blds.push(bx(...S.w(66, 13), 5, 3.6, 7.4, 'office', 'concrete_panel', CW, { m: M.Slab, wear: .05, lit: .9, seed: 31, roof: 'concrete' }, PA), bx(...S.w(-30, 31), 19, 6, 6.4, 'shed', 'corrugated', jig(TIN[2], 1.02), { m: M.Shed, roof: 'corrugated', rtint: jig(TIN[5], 1), seed: 7, wear: .12, lit: .6 }, PA));
    S.put(-72, 30, 0, 13, 1, substation); S.put(1, 30, 0, 9, 1, p => { for (let i = 0; i < 3; i++) crate(p.f(), -5 + i * 2, -1, .8, .8, .8, i % 2 ? T.olive : T.plank, 0, i); truck(p.at(4, 0, .1), { c: jig(T.blue, .9), load: 'canvas', seed: 4 }); });
    for (const [s, k] of [[-46, 0], [8, 2], [74, 1]] as const) S.put(s, k & 1 ? TR : -TR, 0, 9, 1, p => tram(p, s, k)); for (let i = 0; i < 9; i++) S.put(-104 + i * 26, i & 1 ? 14.5 : -9.6, 0, 3, 1, p => lampPost(p, 7, true));
    if (shut) { S.put(-86, 0, 0, 9, 1, p => { const y = p.h(0, 0) - rampDepth(-86); sandbags(p.at(0, 0, 0, true, y), [[-1, -4.8], [1, -2], [1, 2], [-1, 4.8]], 7, 2); }); for (const t of [-8.5, 8.5]) S.put(-90, t, 0, 5, 1, p => sandbags(p, [[-3, 1], [-3, -1.4], [3, -1.4]], 5, t > 0 ? 3 : 6)); S.put(-70, 13, 0, 6, 1, p => truck(p, { c: jig(T.olive, .8), load: 'crates', seed: 634 })); }
    return;
  }
  // 施工：渣土堆在东边，西边挨着铁路卸料
  S.put(-70, 25, .3, 15, 0, p => { pile(p, 11, 5, 'dirt', blend(MC.soil, MC.concrete, .3, .82), 5); pile(p.at(14, 3), 6, 2.6, 'gravel', blend(MC.concrete, MC.asphalt, .35, .95), 6); }); S.put(-52, 12, 2.6, 7, 1, p => digger(p, { c: jig(T.hay, .9), slew: .4, seed: 3 })); S.put(112, -3, .2, 7, 1, p => digger(p, { c: jig(T.hay, .85), slew: -.7, seed: 8 }));
  S.put(24, 17, 0, 30, 0, p => crane(p, 26, 24, 2.3, 5)); for (let i = 0; i < 5; i++) S.put(-104 + i * 13, 17.5 + (i & 1), i % 2 ? 0 : .06, 5, 1, p => truck(p, { c: jig([T.olive, T.khaki, T.blue, T.rust][i % 4], .85), load: i === 3 ? 'crates' : 'none', seed: i + 40 }));
  for (let i = 0; i < 4; i++) S.put(44 + i * 9, 27 - i * 1.4, 0, 6, 1, p => rebar(p, 9, 15, i)); for (let i = 0; i < 6; i++) S.put(34 + (i % 3) * 2, 31 + (i > 2 ? 2 : 0), 0, 2, 2, p => cement(p, 5, i, i === 4)); for (let i = 0; i < 3; i++) S.put(-20 + i * 7.4, 34, 0, 5, 1, p => container(p, { c: jig([T.white, T.blue, T.rust][i], .9), office: i < 2, lit: i < 2, seed: i }));
  for (let i = 0; i < 4; i++) S.put(6 + i * 8, 40, 1.571, 5, 1, p => tent(p, { w: 4.6, d: 7, c: i % 2 ? T.khaki : T.olive, seed: i + 2, lit: i % 2 ? .5 : 0 })); S.put(-126, 22, 0, 9, 1, p => { boom(p.at(0, 1), 7, true); booth(p.at(2, 6), { lit: true, seed: 5 }); board(p.at(3, -7, -1.571), { w: 2.6, h: 1.8, c: T.blue, lines: 6, seed: 7 }); flag(p.at(5, -6), 9, T.blue, T.white); });
  for (let i = 0; i < 8; i++) S.put(-104 + i * 28, i & 1 ? 13.6 : -9.4, 0, 3, 1, p => lampPost(p, 7, true)); for (let i = 0; i < 12; i++) S.put(-60 + r() * 150, 10 + r() * 3, r() * 6, 2, 2, p => crate(p.f(), 0, 0, .6, .5 + r() * .4, .5, r() < .5 ? T.plank : T.olive, 0, i)); for (let i = 0; i < 7; i++) S.put(-92 + i * 3.4, -8, 0, 2, 2, p => jersey(p, 3, i));
}
/** 坡道的一段，长 50 米。c 是这一段中点的 s */
function ramp(p: Pen, c: number, work: boolean) {
  const m = p.f(), L = 25, fine = p.lod > 1, n = p.lod > 2 ? 10 : p.lod > 1 ? 5 : 2, Y = (s: number) => p.h(s, 0) - rampDepth(c + s), G = (s: number, t: number) => p.h(s, t), laid = !work || c < -20; if (c > 80 && work) return;
  for (let i = 0; i < n; i++) { const a = -L + i * 2 * L / n, b = a + 2 * L / n, ya = Y(a), yb = Y(b); m.mat('plain', laid ? 'gravel' : 'concrete', laid ? blend(MC.asphalt, MC.concrete, .45, .84) : jig(T.conc, .9), { seed: i + 3, wear: .5 }); face(m, [[a, ya, -B], [b, yb, -B], [b, yb, B], [a, ya, B]], [0, 1, 0]);
    for (const e of [-1, 1]) { const t = e * (B - .3), ga = G(a, t) + .95, gb = G(b, t) + .95, form = work && c + a > 10 && ((i + (e > 0 ? 1 : 0)) % 3 === 0);
      m.mat('plain', form ? 'bark' : 'concrete', form ? jig(T.plank, .9) : jig(CW, .9 + ((i * 7 + (e > 0 ? 3 : 0)) % 4) * .03), { seed: i * 3 + e + 9, wear: .35 }); face(m, [[a, ya - .1, t], [b, yb - .1, t], [b, gb, t], [a, ga, t]], [0, 0, -e]); m.mat('plain', 'concrete', CW, { seed: i, wear: .2 }); face(m, [[a, ga, t], [b, gb, t], [b, gb, t + e * .5], [a, ga, t + e * .5]], [0, 1, 0]); face(m, [[a, ga - 1.3, t + e * .5], [b, gb - 1.3, t + e * .5], [b, gb, t + e * .5], [a, ga, t + e * .5]], [0, 0, e]);
      face(m, [[a, ga - .72, t + e * .5], [b, gb - .72, t + e * .5], [b, gb - .84, t + e * 2.9], [a, ga - .84, t + e * 2.9]], [0, 1, 0]); face(m, [[a, ga - .84, t + e * 2.9], [b, gb - .84, t + e * 2.9], [b, gb - 1.5, t + e * 2.9], [a, ga - 1.5, t + e * 2.9]], [0, 0, e]);
      if (fine && !form) { m.box(a + .25, ya - .1, t - e * .12, .25, ga - .25, .14); m.mat('metal', 'rust', T.iron, { wear: .3 }); m.bar([a, ya + 1.5, t - e * .16], [b, yb + 1.5, t - e * .16], .1); m.bar([a, ya + 1.9, t - e * .16], [b, yb + 1.9, t - e * .16], .1); } } }
  if (laid) { const q = p.lod > 2 ? 72 : p.lod > 1 ? 36 : 0; for (const t of [-TR, TR]) { m.mat('plain', 'concrete', jig(T.conc, .82), { wear: .4 }); for (let i = 0; i < q; i++) { const s = -L + (i + .5) * 2 * L / q; m.box(s, Y(s) - .05, t, .13, Y(s) + .15, 1.25); } m.mat('metal', 'rust', blend(MC.alloy, MC.rust, .2), { wear: .35 }); for (const g of [-.72, .72]) for (let i = 0; i < n; i++) { const a = -L + i * 2 * L / n, b = a + 2 * L / n; m.bar([a, Y(a) + .23, t + g], [b, Y(b) + .23, t + g], .075, .16); } } }
  if (work) { if (fine && c > 0) { m.mat('metal', 'rust', T.rust, { wear: 1 }); for (let i = 0; i < 40; i++) for (const e of [-1, 1]) { const s = -L + i * 1.25, y = G(s, e * B); m.bar([s, y + .8, e * (B - .08)], [s, y + 1.9, e * (B - .08)], .03); } } return; }
  // 接触网：25 米一座门架
  m.mat('metal', 'rust', T.steel, { wear: .25 }); for (const s of [-12.5, 12.5]) { const g = Math.max(G(s, 0), G(s, 0) + 0), top = g + 6.4; for (const e of [-1, 1]) m.bar([s, G(s, e * (B + .6)), e * (B + .6)], [s, top, e * (B + .6)], .22, .22); m.bar([s, top, -B - .6], [s, top, B + .6], .2, .26); if (fine) for (const t of [-TR, TR]) { m.bar([s, top, t], [s, g + 5.35, t], .06); m.bar([s - .5, g + 5.7, t], [s + .5, g + 5.7, t], .07); } }
  if (fine) { m.mat('metal', 'rust', T.dark); for (const t of [-TR, TR]) { m.bar([-L, G(-L, 0) + 5.3, t], [L, G(L, 0) + 5.3, t], .025); const w = [-L, -12.5, 0, 12.5, L]; for (let i = 0; i < 4; i++) { const y = (s: number) => G(s, 0) + (Math.abs(s) === 12.5 ? 6.2 : 5.75); m.bar([w[i], y(w[i]), t], [w[i + 1], y(w[i + 1]), t], .025); } }
    m.mat('metal', 'rust', jig(T.hay, .9), { wear: .3 }); for (const e of [-1, 1]) { const t = e * (B - .05); m.bar([-L, G(-L, t) + 1.55, t], [L, G(L, t) + 1.55, t], .05); for (let i = 0; i <= 16; i++) { const s = -L + i * 3.125; m.bar([s, G(s, t) + .9, t], [s, G(s, t) + 1.55, t], .045); } } for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { const s = -20 + i * 10; if (rampDepth(c + s) > 1.6) glow(m, s, Y(s) + Math.min(2.6, rampDepth(c + s) - .2), e * (B - .42), .3, .09, .07, 1); } }
}
/** 隧道口：两孔箱涵、挡墙、可以合上的钢门 */
function portal(p: Pen, work: boolean, shut: boolean) {
  const m = p.f(), fine = p.lod > 1, F = p.h(0, 0) - RAMP.d, H = F + 5.6, top = p.h(0, 0) + 1.7, D = DECK - .6; m.mat('plain', 'concrete', CW, { seed: 2, wear: .3 });
  // 门脸：横梁、中墙、两边的墙
  m.box(-.5, H, 0, .5, top, B + 1.1, { bottom: true }); m.box(-.5, F - .3, 0, .5, H, .32); for (const e of [-1, 1]) m.box(-.5, F - .3, e * (B + .2), .5, H, .55); m.box(-.5, top, 0, .72, top + .28, B + 1.5, { bottom: true }); m.box(-D / 2 - .5, top - 1.95, 0, D / 2 + .5, top - 1.4, B + 2.8); 
  for (const e of [-1, 1]) for (const [s, h] of [[.6, 1.2], [2.4, .8]]) m.box(s, p.h(s, 0) - .2, e * (B + .45), .9, p.h(s, 0) + h, .32);
  for (const e of [-1, 1]) { const t = e * 2.72, w = 2.38, k = p.lod > 2 ? 5 : 2; for (let j = 0; j < k; j++) { const a = -1 - j * (D - 1) / k, b = a - (D - 1) / k, d = Math.max(.14, 1 - (j + .6) / k * .95); m.mat('plain', 'concrete', jig(CW, .85 * d), { seed: j, wear: .5 }); face(m, [[a, F, t - w], [b, F, t - w], [b, H, t - w], [a, H, t - w]], [0, 0, 1]); face(m, [[a, F, t + w], [b, F, t + w], [b, H, t + w], [a, H, t + w]], [0, 0, -1]); face(m, [[a, H, t - w], [b, H, t - w], [b, H, t + w], [a, H, t + w]], [0, -1, 0]); m.mat('plain', 'gravel', jig(blend(MC.asphalt, MC.concrete, .4), .8 * d)); face(m, [[a, F, t - w], [b, F, t - w], [b, F, t + w], [a, F, t + w]], [0, 1, 0]); if (fine) glow(m, (a + b) / 2, H - .16, t, .35, .08, .08, 1); }
    m.mat('plain', 'concrete', T.dark); face(m, [[-D, F, t - w], [-D, H, t - w], [-D, H, t + w], [-D, F, t + w]], [1, 0, 0]); m.mat('metal', 'rust', blend(MC.alloy, MC.rust, .25)); for (const g of [-.72, .72]) m.bar([-D, F + .23, e * TR + g], [.2, F + .23, e * TR + g], .075, .16);
    // 钢门：平时推到两边，封洞时合上
    if (!work) { m.mat('metal', 'rust', jig(T.olive, .95), { seed: 14, wear: .35 }); const x = .2, c0 = shut ? t : e * (B + 1.4), hw = shut ? w - .05 : .5; m.box(x, F + .05, c0, .1, H - .05, hw); if (shut) for (let i = 0; i < 5; i++) m.box(x + .14, F + .5 + i * 1.1, c0, .06, F + .68 + i * 1.1, hw - .1, { bottom: true }); else for (let i = 0; i < 4; i++) m.box(x + .02, F + .4 + i * 1.3, e * (B - .06), .3, F + .52 + i * 1.3, .06, { bottom: true }); }
    if (fine) { m.mat('lamp', 'concrete', shut ? T.red : T.warm, { lit: 1 }); m.box(.55, H + .5, t, .06, H + .78, .16, { bottom: true }); m.mat('plain', 'plaster', jig(T.hay, .95), { wear: .3 }); for (let i = 0; i < 6; i++) m.box(.51, H + .06, t - 2 + i * .8, .02, H + .3, .2, { bottom: true }); } }
  if (fine) { m.mat('metal', 'rust', T.steel, { wear: .3 }); for (let i = 0; i <= 8; i++) m.bar([-.5, top + .28, -B - 1 + i * (2 * B + 2) / 8], [-.5, top + 1.35, -B - 1 + i * (2 * B + 2) / 8], .05); for (const y of [.8, 1.35]) m.bar([-.5, top + y, -B - 1], [-.5, top + y, B + 1], .05); if (shut) razor(p.at(-.5, 0, 1.571, true, top + .3), 11, 4); }
}
/** 色灯信号机 */
function signal(p: Pen) { const m = p.f(); m.mat('metal', 'rust', T.steel, { wear: .3 }); m.tube(0, 0, 0, .09, 4.6, .07, 6); m.mat('metal', 'rust', T.dark); m.box(.08, 3.3, 0, .12, 4.6, .2, { bottom: true }); m.mat('lamp', 'concrete', T.warm, { lit: 1 }); m.box(.22, 3.62, 0, .02, 3.82, .09, { bottom: true }); if (p.lod > 1) { m.mat('metal', 'rust', T.iron); for (let i = 0; i < 8; i++) m.bar([-.12, .4 + i * .36, -.18], [-.12, .4 + i * .36, .18], .03); } }
/** 变电站：围栏里两台变压器、门架和绝缘子 */
function substation(p: Pen) {
  const m = p.f(), fine = p.lod > 1; m.mat('plain', 'concrete', jig(T.conc, 1), { wear: .2 }); m.box(0, -.3, 0, 11, .12, 6.5); for (const s of [-4.5, 3]) { m.mat('metal', 'rust', jig(T.olive, 1), { seed: 3, wear: .25 }); m.box(s, .4, 0, 1.5, 2.6, 1); m.mat('metal', 'rust', jig(T.olive, .85), { wear: .3 }); if (fine) for (const e of [-1, 1]) for (let i = 0; i < 8; i++) m.box(s - 1.2 + i * .34, .6, e * 1.35, .05, 2.3, .32); m.mat('plain', 'plaster', jig(T.rust, .8)); for (let i = 0; i < 3; i++) m.tube(s - .9 + i * .9, 2.6, 0, .13, 3.5, .08, 6); }
  m.mat('metal', 'rust', T.steel, { wear: .3 }); for (const s of [-8, 0, 7]) { for (const t of [-4, 4]) m.bar([s, 0, t], [s, 6.4, t], .2, .2); m.bar([s, 6.4, -4.4], [s, 6.4, 4.4], .22, .2); } if (fine) { m.mat('metal', 'rust', T.dark); for (const t of [-2.6, 0, 2.6]) m.bar([-8, 6, t], [7, 6, t], .03); m.mat('metal', 'rust', T.iron); for (const [a, b, c, d] of [[-11, -6.5, 11, -6.5], [11, -6.5, 11, 6.5], [11, 6.5, -11, 6.5], [-11, 6.5, -11, -6.5]]) { for (const y of [.3, 1.1, 1.9]) m.bar([a, y, b], [c, y, d], .035); const n = Math.round(Math.hypot(c - a, d - b) / 2); for (let i = 0; i < n; i++) m.bar([a + (c - a) * i / n, 0, b + (d - b) * i / n], [a + (c - a) * i / n, 2, b + (d - b) * i / n], .05); } }
}
/** 有轨电车：一节，两端都有驾驶室，车顶一架受电弓。坡上的车跟着坡度抬头 */
function tram(p: Pen, s0: number, k: number) {
  const m = p.f(), fine = p.lod > 1, Y = (s: number) => p.h(s, 0) - rampDepth(s0 + s) + .24, L = 7.4, body = jig([T.blue, T.olive, T.red][k % 3], .95), n = fine ? 6 : 1, q = (a: number, b: number, y0: number, y1: number, hw: number) => { const A = Y(a), C = Y(b); for (const e of [-1, 1]) face(m, [[a, A + y0, e * hw], [b, C + y0, e * hw], [b, C + y1, e * hw], [a, A + y1, e * hw]], [0, 0, e]); face(m, [[a, A + y1, -hw], [b, C + y1, -hw], [b, C + y1, hw], [a, A + y1, hw]], [0, 1, 0]); face(m, [[a, A + y0, -hw], [b, C + y0, -hw], [b, C + y0, hw], [a, A + y0, hw]], [0, -1, 0]); face(m, [[a, A + y0, -hw], [a, A + y0, hw], [a, A + y1, hw], [a, A + y1, -hw]], [-1, 0, 0]); face(m, [[b, C + y0, -hw], [b, C + y0, hw], [b, C + y1, hw], [b, C + y1, -hw]], [1, 0, 0]); };
  m.mat('metal', 'rust', T.dark, { wear: .4 }); q(-L + 1, L - 1, .15, .75, 1); m.mat('metal', 'rust', body, { seed: k, wear: .3 }); q(-L, L, .75, 1.75, 1.24); m.mat('metal', 'rust', jig(T.white, .92), { seed: k + 4, wear: .25 }); q(-L + .1, L - .1, 2.72, 3.1, 1.2); m.mat('metal', 'rust', T.steel, { wear: .3 }); q(-L + .5, L - .5, 3.1, 3.24, .95);
  m.mat('plain', 'concrete', T.dark); q(-L + .16, L - .16, 1.75, 2.72, 1.12); m.mat('lamp', 'concrete', T.warm, { lit: .7 }); for (let i = 0; i < n; i++) { const a = -L + 1.1 + i * (2 * L - 2) / n, b = a + (2 * L - 2) / n - .45; for (const e of [-1, 1]) face(m, [[a, Y(a) + 1.84, e * 1.15], [b, Y(b) + 1.84, e * 1.15], [b, Y(b) + 2.62, e * 1.15], [a, Y(a) + 2.62, e * 1.15]], [0, 0, e]); }
  if (!fine) return; m.mat('metal', 'rust', jig(T.white, .92), { wear: .25 }); for (let i = 0; i <= n; i++) { const s = -L + .88 + i * (2 * L - 2) / n; for (const e of [-1, 1]) m.bar([s, Y(s) + 1.7, e * 1.2], [s, Y(s) + 2.76, e * 1.2], .2, .06); } for (const e of [-1, 1]) for (const f of [-1, 1]) m.bar([e * (L - .1), Y(e * L) + 1.7, f * 1.1], [e * (L - .1), Y(e * L) + 2.76, f * 1.1], .12, .14);
  for (const e of [-1, 1]) for (const f of [-.75, .75]) glow(m, e * (L + .02), Y(e * L) + 1.15, f, .04, .17, .13, 1); m.mat('metal', 'rust', T.dark, { wear: .5 }); for (const s of [-4.8, -3, 3, 4.8]) for (const e of [-.74, .74]) m.limb([[s, Y(s) + .36, e - .07], [s, Y(s) + .36, e + .07]], [.36, .36], 12, true);
  const g = p.h(-2, 0) + 5.3; m.mat('metal', 'rust', T.iron); for (const f of [-.5, .5]) { m.bar([-2.8, Y(-2.8) + 3.24, f], [-1.5, (Y(-2) + 3.24 + g) / 2, f], .05); m.bar([-1.5, (Y(-2) + 3.24 + g) / 2, f], [-2.3, g, f], .05); } m.bar([-2.3, g, -.85], [-2.3, g, .85], .07);
}
