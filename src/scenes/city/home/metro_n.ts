// 巨石城外的地铁站：往北通到菱湖湿地公园和曙光城的地下线路，从这里下去。括号里的数字是章号。
// 原文写到的：地铁网早就断了，里面住着异种（184）；联盟打算翻修巨石城到北郊的隧道，封掉岔路，铺电缆、跑电车（361）；从菱湖到巨石城附近挑一条线清理修复（547）；
// 初步清理完成，还捣毁了藏在里面的食人族部落，接着规划和曙光城对接的坡道（550）；大批劳动力在巨石城外隧道里的工地上（551）；一年后子实体从地下通道涌出来（634）；
// 母巢没了以后恢复通车（1061 回顾）；城外的地铁站在 1061 的一年前翻修过，黎明城的特快能直接开到这里（1061）。
// 推测的：站口的位置和样子，明挖的施工口，岛式站台，工地怎么摆，翻修后的站房。
import { rng } from '../../../shared/noise.ts';
import { M } from '../city.ts';
import { TIN, bx, street, type Era } from '../kit.ts';
import { hanzi } from '../hanzi.ts';
import { metro, vent } from '../north/huayuan.ts';
import { Site, T, board, booth, boom, cement, container, crate, digger, face, fire, flag, glow, jersey, jig, junk, lampPost, pile, razor, rebar, sandbags, tent, trees, truck, type Pen } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import { CUT, NA, NMETRO, W } from './cut_n.ts';
import { bollard, joints, planter, stone } from './kit.ts';
import { bench } from '../life.ts';
import { RoadCls } from '../site.ts';
export { nmetroAt } from './cut_n.ts';

export function nmetro(ch: number, e: Era) {
  const S = new Site(e, NMETRO, NA), dig = ch >= 547 && ch < 1010, done = ch >= 1010, r = rng(547);
  if (dig || done) S.area([[-64, -38], [64, -38], [64, 38], [-64, 38]], done ? blend(MC.concrete, MC.sand, .25, .92) : blend(MC.concrete, MC.soil, .5, .84));
  if (done) return station(S, e);
  // 两个旧站口：西南头那个能下去，东北头那个塌了半边
  S.put(-44, 25, 0, 11, 0, p => metro(p, { open: dig, lit: dig, seed: 5 })); S.put(46, -27, Math.PI, 11, 0, p => metro(p, { open: false, lit: false, seed: 9 })); S.put(56, 26, .2, 4, 1, p => vent(p, 4.8, 3)); S.put(46, -21, 0, 8, 1, p => pile(p, 5, 1.7, 'rubble', T.conc, 4));
  if (!dig) { // 废着：碎石、栅栏、一条踩出来的路，旁边靠着几间窝棚
    for (let i = 0; i < 9; i++) { const s = -30 + i * 11 + r() * 6, t = (r() - .5) * 50; S.put(s, t, r() * 6, 5, 1, p => pile(p, 2 + r() * 2.4, .7 + r() * .8, 'rubble', jig(T.conc, .8 + i * .02), i + 20)); S.put(s + 5, t + 6, r() * 6, 3, 2, p => junk(p, 2.4, i + 3)); }
    S.put(-53, 25, 1.571, 5, 1, p => { jersey(p.at(-2, -1), 3, 2); jersey(p.at(2.2, -1.3), 3, 5); if (p.lod > 1) razor(p.at(0, -2), 8, 3); }); S.put(-52, 15, 0, 3, 1, p => fire(p, true, true, 6)); return;
  }
  e.streets.push(street([W(-64, -30), W(20, -31), W(33, -22), W(34, 24), W(20, 32), W(-26, 32)], 3.6, RoadCls.Dirt));
  S.put(0, 0, 0, 34, 1, cutting); S.put(-6, 0, 0, 16, 1, gantry);
  // 围挡：铁皮板，两个门
  const ring: [number, number, number, number][] = [[-64, -38, 64, -38], [64, -38, 64, 38], [64, 38, -64, 38], [-64, 38, -64, -38]]; let k = 0;
  for (const [s0, t0, s1, t1] of ring) { const L = Math.hypot(s1 - s0, t1 - t0), n = Math.round(L / 9.5), a = Math.atan2(t1 - t0, s1 - s0); for (let i = 0; i < n; i++) { const u = (i + .5) / n, s = s0 + (s1 - s0) * u, t = t0 + (t1 - t0) * u; k++; if (Math.hypot(s + 64, t + 30) < 7 || Math.hypot(s + 64, t - 25) < 6) continue; const id = k; S.put(s, t, a, 6, 1, p => { const m = p.f(), w = L / n, q = p.lod > 2 ? 4 : 1; for (let j = 0; j < q; j++) { m.mat('plain', 'corrugated', jig(TIN[(id * 5 + j * 3) % TIN.length], .95), { seed: id * 7 + j, wear: .55 }); m.box(-w / 2 + (j + .5) * w / q, -.2, 0, w / q / 2 - .03, 2.2, .04); } if (p.lod > 1) { m.mat('metal', 'rust', T.iron); for (let j = 0; j < 4; j++) m.bar([-w / 2 + j * w / 4, 0, -.1], [-w / 2 + j * w / 4, 2.35, -.1], .07); } }); } }
  S.put(-64, -30, 1.571, 9, 1, p => { boom(p.at(-4.4, .6), 7, true); booth(p.at(6.4, -2), { lit: true, seed: 3 }); if (p.lod > 1) { board(p.at(9.6, .4), { w: 2.6, h: 1.8, c: T.blue, lines: 6, seed: 4 }); flag(p.at(8.6, -3.4), 9, T.blue, T.white); } });
  // 材料：钢轨、轨枕、电缆盘、支撑钢管、水泥、钢筋、拱片
  S.put(-22, -20, 0, 12, 1, p => rails(p, 4)); S.put(2, -20, 0, 12, 1, p => rails(p, 3)); S.put(-42, -18, 0, 7, 1, p => sleepers(p, 6)); S.put(-52, -17, 0, 7, 1, p => sleepers(p, 4)); for (let i = 0; i < 5; i++) S.put(18 + i * 3.1, -17 - (i & 1) * 2.4, .1 * i, 2, 1, p => drum(p, 1.1 + (i % 3) * .2, i)); S.put(-8, 19, 0, 8, 1, p => rings(p)); S.put(12, 18, 0, 6, 1, p => rebar(p, 9, 16, 3)); S.put(12, 21.5, 0, 4, 2, p => { for (let i = 0; i < 4; i++) cement(p.at(-3 + i * 1.8, 0), 5, i, i === 2); });
  // 出土：渣土堆、挖掘机、等着装土的卡车
  S.put(46, 6, 0, 13, 1, p => { pile(p, 9.5, 4.6, 'dirt', blend(MC.soil, MC.concrete, .35, .8), 7); pile(p.at(-8, 8), 5, 2.2, 'gravel', blend(MC.concrete, MC.asphalt, .4, .95), 8); }); S.put(37, -6, 2.5, 7, 1, p => digger(p, { c: jig(T.hay, .9), slew: .6, seed: 4 })); for (const [i, q] of ([[33, 12, 1.5], [14, 31, .1], [-20, -31, 0]] as const).entries()) S.put(q[0], q[1], q[2], 5, 1, p => truck(p, { c: jig([T.olive, T.khaki, T.blue][i], .85), load: i === 2 ? 'crates' : 'none', seed: i + 60 }));
  // 工棚、发电机、换气风机
  for (let i = 0; i < 3; i++) S.put(-27 + i * 7.2, 34.6, 0, 5, 1, p => container(p, { c: jig([T.white, T.blue, T.khaki][i], .9), office: true, lit: true, seed: i + 2 })); S.put(-55, -10, 1.571, 7, 1, p => tent(p, { w: 3.6, d: 2.8, wallH: 1.6, h: 3.1, c: T.khaki, seed: 4, lit: .5 })); S.put(-55, 0, 1.571, 7, 1, p => tent(p, { w: 3.6, d: 2.8, wallH: 1.6, h: 3.1, c: T.olive, seed: 5, lit: .5 })); S.put(-55, 10, 1.571, 7, 1, p => tent(p, { w: 3.6, d: 2.8, wallH: 1.6, h: 3.1, c: T.olive, seed: 6, lit: .5 }));
  S.put(27, -11, 0, 5, 1, p => { const m = p.f(); m.mat('plain', 'corrugated', jig(T.olive, .95), { seed: 3, wear: .4 }); m.box(0, .3, 0, 2.4, 2.2, 1.1); m.mat('metal', 'rust', T.iron); m.box(0, 0, 0, 2.5, .3, 1.15); m.tube(1.6, 2.2, .5, .09, 3.2, .09, 6); if (p.lod > 1) for (let i = 0; i < 3; i++) m.tube(-1.2 + i * .9, 0, 2, .3, .9, .3, 8); });
  S.put(30, 15, .3, 6, 1, p => { const m = p.f(); m.mat('metal', 'concrete', T.steel, { wear: .4 }); m.tube(0, .4, 0, 1.1, 2.5, 1.1, p.lod > 1 ? 14 : 8); m.mat('plain', 'rust', T.hay); for (let i = 0; i < 6; i++) m.bar([-1 - i * 1.9, 1.3 - i * .04, -.3 - i * .5], [-2.9 - i * 1.9, 1.26 - i * .04, -.8 - i * .5], 1, 1); });
  // 站口前的沙包掩体：枪口朝着台阶，防里面的东西跑出来
  S.put(-57.5, 25, 0, 7, 1, p => { sandbags(p, [[1.5, -4], [-1, -2], [-1, 2], [1.5, 4]], 6, 4); if (p.lod > 1) { const m = p.f(); m.mat('metal', 'rust', T.iron, { wear: .3 }); for (const t of [-1.2, 1.2]) { m.bar([-1.2, 1.35, t], [.9, 1.3, t], .07, .1); m.bar([-1, .6, t], [-1, 1.3, t], .06); } } });
  for (const [s, t] of [[-30, -11], [-10, -11], [12, -11], [30, -28], [-30, 11.5], [-10, 11.5], [12, 11.5], [-54, 33], [-50, -34], [40, 30], [58, -8]]) S.put(s, t, 0, 3, 1, p => lampPost(p, 7, true));
}

/** 明挖口：钢板桩、压顶、横撑，下面是站台和两股道，两头是隧道口 */
function cutting(p: Pen) {
  const m = p.f(), { a, b, d } = CUT, fine = p.lod > 1, F = -d; m.mat('plain', 'concrete', jig(T.conc, .95), { seed: 3, wear: .4 });
  for (const e of [-1, 1]) { m.box(0, -.7, e * (b + 1.7), a + 3.4, .28, 1.75); m.box(e * (a + 7.4), -.7, 0, 7.4, .28, b); }
  // 两头的临时路面板：一块块钢板铺在隧道上面，车能开过去
  if (fine) for (const e of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { m.mat('metal', 'rust', jig(blend(MC.graphite, MC.rust, .3), .85 + ((i * 3 + j) % 4) * .06), { seed: i + j * 7, wear: .6 }); m.box(e * (a + 1.6 + i * 2.3), .28, -5.2 + j * 2.6, 1.12, .32, 1.27); }
  // 板桩墙：一凹一凸
  m.mat('plain', 'rust', blend(MC.rust, MC.graphite, .45, .85), { seed: 5, wear: .8 }); const n = p.lod > 2 ? 40 : 12; for (const e of [-1, 1]) for (let i = 0; i < n; i++) m.box(-a + (i + .5) * 2 * a / n, F - .3, e * (b + (i & 1 ? .12 : -.02)), a / n + .02, .2, .1);
  // 底：道床、排水沟、岛式站台（旧瓷砖边，立柱锯断后留的茬）
  m.mat('plain', 'gravel', blend(MC.asphalt, MC.concrete, .4, .8)); m.box(0, F - .3, 0, a, F + .05, b); m.mat('plain', 'concrete_worn', jig(T.conc, .9), { seed: 8, wear: .9 }); m.box(0, F, 0, a, F + 1.15, 1.9); m.mat('plain', 'plaster', jig(T.white, .8), { seed: 9, wear: .9 }); for (const e of [-1, 1]) m.box(0, F + 1.0, e * 1.92, a, F + 1.17, .05); m.mat('plain', 'plaster', jig(T.hay, .85), { wear: .7 }); for (const e of [-1, 1]) m.box(0, F + 1.15, e * 1.5, a, F + 1.165, .09);
  if (fine) { m.mat('plain', 'concrete_worn', T.conc, { seed: 4, wear: 1 }); for (let i = 0; i < 6; i++) { const s = -20 + i * 8, h = i % 3 ? .5 + (i % 2) * .5 : 4.2; m.box(s, F + 1.15, 0, .34, F + 1.15 + h, .34); } }
  for (const e of [-1, 1]) { const t = e * 4.2; m.mat('plain', 'bark', T.old, { wear: .8 }); const q = p.lod > 2 ? 64 : 20; for (let i = 0; i < q; i++) { const s = -a + (i + .5) * 2 * a / q; if (e < 0 && s > 6 && i % 3) continue; m.box(s, F + .02, t, .13, F + .2, 1.25); } m.mat('metal', 'rust', blend(MC.alloy, MC.rust, e > 0 ? .2 : .55), { wear: .5 }); for (const g of [-.72, .72]) m.bar([-a, F + .29, t + g], [e < 0 ? 6 : a, F + .29, t + g], .075, .17); }
  // 接触网和电缆桥架：361 说要铺电缆跑电车
  if (fine) { m.mat('metal', 'rust', T.iron); for (const e of [-1, 1]) for (const y of [2.1, 2.5, 2.9]) m.bar([-a, F + y, e * (b - .25)], [a, F + y, e * (b - .25)], .07); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) m.box(-a + 3 + i * 5.2, F + 1.9, e * (b - .18), .05, F + 3.1, .14); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) glow(m, -a + 3 + i * 5.2, F + 3.35, e * (b - .2), .34, .09, .08, 1); }
  // 横撑：两道钢管，留出吊装的空
  m.mat('metal', 'rust', jig(T.hay, .82), { seed: 6, wear: .6 }); for (const s of [-22, -15.5, 4.5, 11, 17.5, 22.5]) m.bar([s, -1.5, -b], [s, -1.5, b], .5, .5); for (const e of [-1, 1]) m.bar([-a, -1.5, e * (b - .22)], [a, -1.5, e * (b - .22)], .4, .45);
  // 两头：端墙和四个隧道口，管片一环一环往里
  for (const e of [-1, 1]) for (const g of [-1, 1]) { const cy = F + 2.55, ct = g * 3.95, R = 2.62, N = p.lod > 2 ? 24 : 12, at = (i: number, x: number, k = 1): number[] => { const w = i / N * 6.28318; return [e * x, cy + Math.sin(w) * R * k, ct + Math.cos(w) * R * k]; };
    m.mat('plain', 'concrete', jig(T.conc, .9), { seed: 12 + g, wear: .5 }); const box = (i: number) => { const w = i / N * 6.28318, c = Math.cos(w), s = Math.sin(w), z = Math.min((g * c > 0 ? b - Math.abs(ct) : Math.abs(ct)) / Math.max(1e-3, Math.abs(c)), (s > 0 ? 9.9 : 2.85) / Math.max(1e-3, Math.abs(s))); return [e * (a - .1), cy + s * z, ct + c * z]; };
    for (let i = 0; i < N; i++) face(m, [at(i, a - .1), at(i + 1, a - .1), box(i + 1), box(i)], [-e, 0, 0]); const L = p.lod > 2 ? 12 : 4; for (let j = 0; j < L; j++) { const x0 = a - .1 + j * 14 / L, x1 = x0 + 14 / L - .05, k = Math.max(.12, 1 - j / L * .9); m.mat('plain', 'concrete', jig(T.conc, .85 * k), { seed: j, wear: .5 }); for (let i = 0; i < N; i++) { const w = (i + .5) / N * 6.28318; face(m, [at(i, x0), at(i + 1, x0), at(i + 1, x1), at(i, x1)], [0, -Math.sin(w), -Math.cos(w)]); } }
    m.mat('plain', 'concrete', T.dark); face(m, [[e * (a + 13.8), cy - R, ct - R], [e * (a + 13.8), cy - R, ct + R], [e * (a + 13.8), cy + R, ct + R], [e * (a + 13.8), cy + R, ct - R]], [-e, 0, 0]); if (fine) for (const x of [2.5, 7]) glow(m, e * (a + x), cy + R - .35, ct, .3, .07, .07, 1); }
  // 电动平板车拉着轨枕，停在通了轨的那一股
  { const t = 4.2, c = m; c.mat('metal', 'rust', jig(T.olive, .95), { seed: 21, wear: .5 }); for (const [s, l] of [[-12, 3.4], [-4.2, 3.4]] as const) { c.box(s, F + .72, t, l, F + .95, 1.2, { bottom: true }); c.mat('metal', 'rust', T.dark); for (const w of [-2.2, 2.2]) for (const g of [-.72, .72]) c.box(s + w, F + .36, t + g, .38, F + .74, .08); c.mat('metal', 'rust', jig(T.olive, .95), { seed: 22, wear: .5 }); } c.mat('plain', 'corrugated', jig(T.hay, .9), { seed: 23, wear: .5 }); c.box(-14.3, F + .95, t, 1, F + 2.5, 1.1); c.mat('plain', 'concrete', T.dark); c.box(-13.28, F + 1.65, t, .02, F + 2.3, .9); glow(c, -13.26, F + 1.2, t + .7, .03, .16, .12, 1); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.mat('plain', 'bark', T.old, { seed: i, wear: .6 }); c.box(-4.2, F + .97 + j * .3, t - .9 + i * .6, 2.9, F + 1.23 + j * .3, .24, { bottom: true }); } crate(c, -10.6, t, .8, .8, .8, T.plank, F + .95, 3); }
  // 上下的梯子和围栏
  if (fine) { m.mat('metal', 'rust', jig(T.hay, .9), { wear: .4 }); for (const e of [-1, 1]) { for (const y of [.7, 1.2]) m.bar([-a - 3.2, y, e * (b + 3.2)], [a + 3.2, y, e * (b + 3.2)], .05); for (let i = 0; i <= 18; i++) m.bar([-a - 3.2 + i * (2 * a + 6.4) / 18, .25, e * (b + 3.2)], [-a - 3.2 + i * (2 * a + 6.4) / 18, 1.2, e * (b + 3.2)], .05); }
    // 折返钢梯，六跑
    for (let i = 0; i < 6; i++) { const y0 = -i * 2, s0 = i & 1 ? 16.5 : 20.5, s1 = i & 1 ? 20.5 : 16.5, t = b - .75; for (const g of [-.45, .45]) m.bar([s0, y0 + .2, t + g], [s1, y0 - 1.8, t + g], .08, .2); for (let k = 0; k < 8; k++) m.box(s0 + (s1 - s0) * (k + .5) / 8, y0 + .1 - (k + .5) / 8 * 2, t, .16, y0 + .14 - (k + .5) / 8 * 2, .44, { bottom: true }); m.box(s1 + (i & 1 ? .5 : -.5), y0 - 1.86, t, .5, y0 - 1.8, .5, { bottom: true }); } }
}
/** 跨在明挖口上的门式起重机，吊着一捆钢轨往下放 */
function gantry(p: Pen) {
  const m = p.f(), H = 8.6, B = CUT.b + 2.6; m.mat('metal', 'rust', jig(T.hay, .9), { seed: 31, wear: .5 }); for (const e of [-1, 1]) { for (const s of [-2.6, 2.6]) m.bar([s, .5, e * B], [s * .45, H, e * B], .3, .34); m.box(0, .3, e * B, 3.4, .75, .24); m.bar([-1.9, 3.4, e * B], [1.9, 3.4, e * B], .16); } for (const s of [-1.05, 1.05]) m.box(s, H, 0, .2, H + .95, B + 2, { bottom: true });
  m.mat('metal', 'rust', T.dark); for (const e of [-1, 1]) for (const s of [-2.4, 2.4]) m.box(s, .02, e * B, .3, .42, .14); m.mat('metal', 'rust', T.steel); for (const e of [-1, 1]) m.bar([-22, .33, e * B], [30, .33, e * B], .09, .12); m.mat('plain', 'corrugated', jig(T.blue, .9), { wear: .4 }); m.box(0, H + .95, 2.6, .9, H + 1.9, .8, { bottom: true }); m.mat('metal', 'rust', T.dark); m.bar([0, H, 2.6], [0, -3.4, 2.6], .05); for (const s of [-3.4, 3.4]) m.bar([0, -3.4, 2.6], [s, -5.6, 2.6], .035); m.mat('metal', 'rust', blend(MC.alloy, MC.rust, .4)); for (let i = 0; i < 5; i++) m.bar([-6, -5.75 + (i % 2) * .16, 2.3 + i * .15], [6, -5.75 + (i % 2) * .16, 2.3 + i * .15], .075, .15);
  if (p.lod > 1) { m.mat('plain', 'corrugated', T.white, { wear: .5 }); m.box(1.7, 2.2, -B - .5, .8, 4.2, .7, { bottom: true }); m.mat('plain', 'concrete', T.dark); m.box(1.7, 3.1, -B + .22, .6, 3.95, .02); glow(m, -1, H - .12, -3, .3, .1, .14, 1); glow(m, -1, H - .12, 3.6, .3, .1, .14, 1); }
}
function rails(p: Pen, k: number) { const m = p.f(), n = p.lod > 1 ? 9 : 3; m.mat('plain', 'bark', T.old); for (let i = 0; i < 4; i++) m.box(-8 + i * 5.3, -.1, 0, .14, .16, 1.7); m.mat('metal', 'rust', blend(MC.alloy, MC.rust, .45), { seed: k, wear: .7 }); for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) m.bar([-10, .26 + j * .2, -1.4 + i * 2.8 / n], [10, .26 + j * .2, -1.4 + i * 2.8 / n], p.lod > 1 ? .09 : .26, .17); }
function sleepers(p: Pen, k: number) { const m = p.f(); for (let j = 0; j < k; j++) for (let i = 0; i < (p.lod > 1 ? 8 : 1); i++) { m.mat('plain', 'bark', jig(T.old, .85 + ((i * 7 + j * 3) % 5) * .06), { seed: i + j * 9, wear: .6 }); const w = p.lod > 1 ? .115 : 1.2, u = p.lod > 1 ? -1.05 + i * .3 : 0; if (j & 1) m.box(u, j * .2, 0, w, j * .2 + .18, 1.25); else m.box(0, j * .2, u, 1.25, j * .2 + .18, w); } }
function drum(p: Pen, R: number, seed: number) { const m = p.f(), N = p.lod > 1 ? 16 : 8, disk = (s: number, w: number, q: number, dark: boolean) => { m.mat('plain', dark ? 'rust' : 'bark', dark ? T.dark : jig(T.plank, .9), { seed, wear: .5 }); const at = (i: number, x: number) => { const a = i / N * 6.28318; return [x, R + Math.sin(a) * q, Math.cos(a) * q]; }; for (let i = 0; i < N; i++) { const a = (i + .5) / N * 6.28318; face(m, [at(i, s - w), at(i + 1, s - w), at(i + 1, s + w), at(i, s + w)], [0, Math.sin(a), Math.cos(a)]); for (const e of [-1, 1]) face(m, [at(i, s + e * w), at(i + 1, s + e * w), [s + e * w, R, 0], [s + e * w, R, 0]], [e, 0, 0]); } }; disk(-.55, .05, R, false); disk(.55, .05, R, false); disk(0, .5, R * .72, true); }
/** 码着的混凝土管片 */
function rings(p: Pen) { const m = p.f(), n = p.lod > 1 ? 7 : 3; for (let c = 0; c < 4; c++) for (let j = 0; j < 3; j++) { m.mat('plain', 'concrete', jig(T.conc, .92 + ((c + j) % 3) * .05), { seed: c * 5 + j, wear: .3 }); const at = (i: number, k: number, t: number) => { const a = -.55 + i / n * 1.1; return [-7.5 + c * 5 + Math.sin(a) * 2.7 * k, .1 + j * .42 + (1 - Math.cos(a)) * 2.7 * k + (k > 1 ? -.02 : .3), t]; }; for (let i = 0; i < n; i++) { const a = -.55 + (i + .5) / n * 1.1; face(m, [at(i, 1, -.7), at(i + 1, 1, -.7), at(i + 1, 1, .7), at(i, 1, .7)], [-Math.sin(a), Math.cos(a), 0]); for (const e of [-1, 1]) face(m, [at(i, 1, e * .7), at(i + 1, 1, e * .7), at(i + 1, 1.11, e * .7), at(i, 1.11, e * .7)], [0, 0, e]); } } }

/** 翻修后的车站：拱形玻璃站厅、站前广场（1061，外形推测） */
function station(S: Site, e: Era) {
  e.streets.push(street([W(-64, -30), W(64, -30)], 5, RoadCls.New, { lamps: true })); e.blds.push(bx(...W(-6, 26), 30, 8, 7, 'office', 'concrete_panel', blend(MC.concrete, MC.sand, .3, 1.02), { m: M.Slab, wear: .03, lit: .9, seed: 61 }, NA));
  S.put(0, 0, 0, 44, 0, p => { const m = p.f(), L = 34, B = 12, H = 11, N = p.lod > 1 ? 14 : 8, R = p.lod > 1 ? 13 : 7, at = (i: number, s: number, k = 0): number[] => { const w = Math.PI * i / N; return [s, 1.2 + Math.sin(w) * (H + k), -Math.cos(w) * (B + k)]; };
    m.mat('plain', 'concrete', jig(T.conc, 1.05), { seed: 2, wear: .1 }); m.box(0, -.5, 0, L + 3, .3, B + 3); for (const f of [-1, 1]) m.box(0, 0, f * B, L, 1.3, .4); m.mat('metal', 'concrete', T.steel, { wear: .1 }); for (let j = 0; j <= R; j++) { const s = -L + j * 2 * L / R; for (let i = 0; i < N; i++) m.bar(at(i, s), at(i + 1, s), .22, .34); } for (let i = 1; i < N; i += 2) m.bar(at(i, -L), at(i, L), .12);
    for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const s0 = -L + j * 2 * L / R, s1 = s0 + 2 * L / R, w = Math.PI * (i + .5) / N; m.mat('curtain', 'concrete', blend(MC.vaultBlue, MC.alloy, .6), { seed: 7, wear: .02, lit: .5 }); for (const f of [1, -1]) face(m, [at(i, s0), at(i, s1), at(i + 1, s1), at(i + 1, s0)], [0, f * Math.sin(w), -f * Math.cos(w)]); }
    m.mat('plain', 'concrete', jig(T.white, 1), { wear: .05 }); m.box(-L - .6, 5.6, 0, .35, 7.8, 7.5, { bottom: true }); m.mat('lamp', 'concrete', T.warm, { lit: 1 }); hanzi(m, '地铁站', -L - 1.1, 5.9, 0, 1.5, { step: 2.4, w: .13, d: .1, back: true }); if (p.lod > 1) for (let j = 0; j < 7; j++) glow(m, -L + 5 + j * 9.6, 9.4, 0, .8, .12, .12, 1); });
  for (let i = 0; i < 8; i++) for (const t of [-22, 38]) if (t < 0 || i > 5) S.put(-56 + i * 16, t, 0, 3, 1, p => lampPost(p, 7, true)); for (let i = 0; i < 4; i++) S.put(-54 + i * 7, -23, .02, 4, 1, p => truck(p, { kind: 'pickup', c: jig([T.blue, T.white, T.khaki, T.red][i], .9), seed: i + 90 }));
  // 广场收边：路缘石、花池、树、长凳、挡车桩
  const kerb = (s: number, t: number, a: number, L: number) => S.put(s, t, a, L + 1, 1, p => { const m = p.f(), n = Math.max(1, Math.round(L / 6)); m.mat('plain', 'concrete', stone, { wear: .15 }); for (let i = 0; i < n; i++) { const u = -L + (i + .5) * 2 * L / n, y = p.h(u, 0); m.box(u, y - .5, 0, L / n - .02, y + .16, .16); } }); kerb(0, 38, 0, 64); kerb(64, 4, 1.571, 34); kerb(-64, 7, 1.571, 31);
  S.put(-50, 6, 1.571, 34, 2, p => joints(p, 30, 13, () => false)); for (const [s, t] of [[-56, -10], [-56, 4], [-56, 18], [-56, 32], [52, -8], [52, 8], [52, 24]]) { S.put(s, t, 1.571, 3, 1, p => planter(p, (s + t) & 15)); trees(S, [[s, t, 5.5 + ((s + t) & 3) * .5]], (s * 3 + t) & 31); } for (const t of [-3, 11, 25]) S.put(-53, t, 1.571, 3, 2, p => bench(p, t & 7)); for (let i = 0; i < 12; i++) S.put(-40 + i * 2.2, -23.6 + 4, 0, 1, 3, bollard);
}
