// 151 号哨所：530 号营地西北二十公里左右的沙脊上，一支十人队守着（430）。
// 写到的：任务有两样：盯住营地西北那条山谷，照看一座转发通讯的信号塔；队里有步枪、对讲机和三轮柴油摩托，越野二十多公里能到营地（430）。
// 推测：具体在哪道沙脊、信号塔的高度和样子、掩体、战壕、什么时候设的；442 章军团往西北撤走以后没有人了，沙子慢慢盖上来。
import { Surf } from '../../../../../contracts/world.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { distLine, type P } from '../../poly.ts';
import { RoadCls, wn, type SiteDef } from '../../site.ts';
import { mix, smooth } from '../../../../shared/noise.ts';
import { DUG, GUN, MC, OLD, PACK, PI, Pen, SLAB, STEEL, Site, T as TT, abs, cast, casemate, conc, cos, dark, flag, hash3, iron, jig, junk, lattice, legion, max, min, mx, near2, nest, paint, razor, sandbags, shells, sin, slim, tent } from '../bisite/kit.ts';
import { bushes } from '../../north/kit.ts';
import { trench } from '../xizhou/war.ts';
import { curve, net, power } from '../_small/bits.ts';
import { small } from '../_small/frame.ts';
import { dem } from './dem.ts';

const { hypot, atan2 } = Math;
const SITE = 'll:102.4327,40.6547', E = 1350, T = { post: 424, left: 442, sand: 520 } as const, H = 42;
/** 沙脊的走向（西北到东南）和朝山谷的方向（西南） */ const RIDGE = .7, VALE = 2.35;
/** 上哨所的便道：从东南边顺着沙脊背风的一面上来；三轮车去 530 号营地走的就是它 */
const TRACK: P[] = curve([[1320, 1180], [980, 900], [700, 560], [420, 330], [230, 130], [110, 60], [56, 22], [36, 14]]);
const raw = (x: number, z: number): number => { const d = hypot(x, z), far = smooth(60, 330, d); return dem(x, z) + 9 * smooth(260, 30, d) + far * (4.2 * wn(x, z, 210, 6) + 1.7 * wn(x, z, 64, 7)) + .22 * wn(x, z, 17, 8); };
/** 哨所脚下铲平的一块，顺着沙脊长 */ const local = (x: number, z: number): P => [x * cos(RIDGE) + z * sin(RIDGE), -x * sin(RIDGE) + z * cos(RIDGE)];
const TOP = raw(0, 0) - .6; function height(x: number, z: number): number { const [s, t] = local(x, z), q = hypot(s * .55, t); let h = mix(TOP + .12 * wn(x, z, 12, 9), raw(x, z), smooth(21, 58, q + 4 * wn(x, z, 40, 10))); const r = distLine(TRACK, x, z); if (r < 16) h -= .35 * smooth(4, 1.6, r); return h; }
const paintAt = (x: number, z: number, ch: number): Surf | undefined => { const n = wn(x, z, 46, 21) + .5 * wn(x, z, 15, 22), live = ch >= T.post && ch < T.sand; if (live && distLine(TRACK, x, z) + 1.6 * n < 2.6) return Surf.Dirt; const [s, t] = local(x, z); if (live && hypot(s * .55, t) + 6 * n < 27) return Surf.Dirt; const v = local(x, z)[1]; return v > 300 + 90 * n && v < 760 && n > .1 ? Surf.Gravel : undefined; };

/** 中继信号塔：四脚格构塔身、三层平台、几面天线、爬梯和拉线 */
function relay(p: Pen, live: boolean): void {
  const m = p.f(), L = p.lod, c = live ? STEEL : mx(STEEL, MC.rust, .45); cast(m, OLD[1], 4); for (const x of [-1.9, 1.9]) for (const z of [-1.9, 1.9]) m.box(x, -1.2, z, .55, .35, .55); iron(m, c, .5); lattice(m, L, [0, .3, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], H - 6, 1.9, 15, .13, .5); m.tube(0, H - 6, 0, .16, H, .1, 8); if (L < 1) return;
  for (const [y, a] of [[15, 1.75], [25, 1.35], [H - 6, 1]]) { m.box(0, y, 0, a, y + .09, a, { bottom: true }); for (const e of [-1, 1]) { m.bar([-a, y + 1.05, e * a], [a, y + 1.05, e * a], .035); m.bar([e * a, y + 1.05, -a], [e * a, y + 1.05, a], .035); if (L > 1) for (const f of [-1, 1]) m.bar([e * a, y, f * a], [e * a, y + 1.05, f * a], .035); } }
  /* 抛物面天线：一面朝营地，一面朝西边的指挥部，一面备用 */ for (const [y, a, r] of [[27, .85, 1.35], [23.6, 3.7, 1.35], [17, 2.2, .85]]) { const q = (d: number, k: number): number[] => [cos(a) * d, y + k, sin(a) * d]; paint(m, live ? jig(TT.white, .82) : mx(TT.white, MC.rust, .35, .8), .7, y); m.limb([q(1.6, 0), q(1.85, 0), q(2.1, 0)], [r * .3, r * .8, r], L > 1 ? 18 : 8, true); iron(m, c, .5); m.bar(q(.9, .4), q(1.7, .1), .07); m.bar(q(.9, -.6), q(1.7, -.1), .07); if (L > 1) { for (const e of [-.4, .4]) m.bar(q(2, e * r), q(3, 0), .025); m.limb([q(2.9, 0), q(3.15, 0)], [.13, .1], 8, true); } }
  /* 鞭状天线 */ for (const [x, z, h] of [[.9, .9, 4.6], [-.9, .9, 3.6], [-.9, -.9, 5.2]]) m.bar([x, H - 6, z], [x, H - 6 + h, z], .03); if (L > 1) { for (let y = 1; y < H - 6; y += .4) { const w = mix(1.9, .5, y / (H - 6)); m.bar([-.24, y, -w], [.24, y, -w], .02); } for (const e of [-.24, .24]) m.bar([e, .3, -1.9], [e, H - 6, -.5], .03); }
  /* 拉线和地锚 */ for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; for (const [y, d] of [[24, 17], [H - 6, 25]]) m.bar([cos(a) * .7, y, sin(a) * .7], [cos(a) * d, p.h(cos(a) * d, sin(a) * d) + .3, sin(a) * d], .028); if (L > 1) { cast(m, OLD[2], i); const g = p.h(cos(a) * 25, sin(a) * 25); m.box(cos(a) * 25, g - .4, sin(a) * 25, .5, g + .35, .5); iron(m, c, .5); } }
  /* 塔脚的机柜 */ paint(m, mx(MC.olive, MC.sand, .4), .7, 5); m.box(3.4, 0, .4, .5, 1.9, .9); m.box(3.4, 0, -1.3, .45, 1.5, .55); iron(m); m.bar([2.9, 1.4, .2], [1.6, 2.4, .2], .05); m.mat('glow', 'concrete', [1, .2, .12], { lit: live ? .9 : 0 }); if (live) { m.box(0, H, 0, .16, H + .32, .16); }
}
/** 三轮柴油摩托：前轮、油箱、侧挂的机器、后面一个货斗 */
function trike(p: Pen, seed: number): void {
  const m = p.f(), L = p.lod, n = L > 2 ? 16 : 8, w = (x: number, z: number, r: number): void => { m.mat('plain', 'plaster', MC.graphite, { wear: .6 }); m.limb([[x, r, z - .1], [x, r, z + .1]], [r, r], n, true); if (L > 1) { iron(m, STEEL, .5); m.limb([[x, r, z - .12], [x, r, z + .12]], [r * .5, r * .5], 8, true); } }; w(1.25, 0, .42); w(-.85, -.62, .42); w(-.85, .62, .42); if (L < 1) return;
  iron(m, GUN, .6); m.bar([1.25, .42, .14], [.78, 1.18, .1], .05); m.bar([1.25, .42, -.14], [.78, 1.18, -.1], .05); m.bar([.76, 1.2, -.42], [.76, 1.2, .42], .03); m.bar([.78, 1, 0], [-.6, .5, 0], .07); paint(m, mx(MC.olive, MC.graphite, .3), .7, seed); m.loft([[-.1, -.18], [.66, -.16], [.66, .16], [-.1, .18]], [[0, -.12], [.55, -.1], [.55, .1], [0, .12]], .78, 1.06); m.box(1.25, .84, 0, .26, .9, .13); m.mat('plain', 'plaster', jig(MC.soil, .6), { wear: .7 }); m.box(-.32, .74, 0, .3, .88, .17); iron(m, MC.graphite, .8); m.box(.22, .3, .06, .3, .74, .24); m.bar([.1, .5, .3], [-1.2, .46, .36], .05);
  /* 货斗：油桶、弹药箱、卷起来的帐篷 */ paint(m, mx(MC.olive, MC.sand, .3), .8, seed + 3); m.box(-1.05, .56, 0, .62, .62, .52, { bottom: true }); for (const e of [-1, 1]) { m.box(-1.05, .62, e * .5, .62, .92, .03); m.box(-1.05 + e * .6, .62, 0, .03, .92, .5); } if (L > 1) { m.mat('metal', 'rust', seed % 2 ? mx(MC.rust, MC.graphite, .4) : jig(TT.khaki, .7), { wear: .6 }); m.tube(-.82, .62, -.22, .2, 1.16, .2, 10); m.mat('plain', 'bark', jig(MC.soil, 1.1), { wear: .5 }); m.box(-1.3, .62, .1, .26, .94, .32); m.mat('lamp', 'concrete', TT.warm, { lit: 0 }); m.limb([[1.05, 1, 0], [1.14, 1, 0]], [.11, .12], 9, true); }
}
/** 十个人住的掩体：半截埋在沙里，木板顶上压着沙袋，南头一个门 */
function shelter(p: Pen, live: boolean): void {
  const m = p.f(), L = p.lod; m.mat('plain', 'dirt', DUG, { seed: 3, wear: .5 }); m.loft([[-9.4, -5.6], [9.4, -5.6], [9.4, 5.6], [-9.4, 5.6]], [[-6.8, -3.2], [6.8, -3.2], [6.8, 3.2], [-6.8, 3.2]], -.6, 1.75); conc(m, OLD[2], 7, .7); m.box(0, 1.6, 0, 6.6, 2.2, 3, { bottom: true }); m.box(6.9, -1, 0, .9, 2.4, 1.7); dark(m); m.box(7.83, -.9, 0, .02, 1.25, .62); if (L < 1) return;
  sandbags(p.at(0, -2.9, 0), [[-6.2, 0], [6.2, 0]], 2, 5); sandbags(p.at(0, 2.9, 0), [[-6.2, 0], [6.2, 0]], 2, 6); iron(m, STEEL, .7); m.tube(-4.6, 2.2, 1.2, .11, 3.7, .11, 8); m.tube(-4.6, 3.7, 1.2, .2, 3.85, .2, 8); m.tube(3.2, 2.2, -1.4, .16, 2.8, .16, 8); for (const x of [-4, 0, 4]) { if (live) { m.mat('lamp', 'concrete', TT.warm, { lit: .22 }); m.box(x, 1.75, 3.02, .55, 1.98, .02); } else { dark(m); m.box(x, 1.75, 3.02, .55, 1.98, .02); } }
}
/** 伸出去的瞭望架：木平台、遮阳布、一具大倍率望远镜 */
function lookout(p: Pen, live: boolean): void { const m = p.f(); m.mat('plain', 'bark', jig(MC.soil, 1.15), { seed: 9, wear: .8 }); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) m.bar([x, p.h(x, z) - .4, z], [x, 5.3, z], .1); m.box(0, 3, 0, 1.75, 3.12, 1.75, { bottom: true }); if (p.lod < 1) return; for (const e of [-1, 1]) { m.box(0, 3.12, e * 1.68, 1.7, 4, .05); if (e < 0) m.box(e * 1.68, 3.12, 0, .05, 4, 1.7); m.bar([-1.5, .2, e * 1.5], [1.5, 2.9, e * 1.5], .06); } m.mat('plain', 'plaster', jig(TT.khaki, .8), { seed: 2, wear: .7 }); m.loft([[-1.9, -1.9], [1.9, -1.9], [1.9, 1.9], [-1.9, 1.9]], [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]], live ? 5.25 : 5.2, 5.6); m.mat('plain', 'bark', jig(MC.soil, 1.1), { wear: .8 }); for (let y = .3; y < 3; y += .36) m.bar([-1.8, y, -.3], [-1.8, y, .3], .04); if (live && p.lod > 1) { iron(m, GUN, .4); for (let i = 0; i < 3; i++) m.bar([.9, 4.2, 0], [.9 + cos(i * 2.1) * .4, 3.12, sin(i * 2.1) * .4], .03); m.limb([[.6, 4.2, 0], [1.5, 4.32, 0]], [.09, .12], 9, true); } }

function post(ch: number, e: Era): void {
  if (ch < T.post) return; const S = new Site(e, [0, 0], RIDGE), live = ch < T.left, sand = ch >= T.sand ? .9 : live ? 0 : .5;
  e.streets.push({ p: TRACK, hw: 1.7, h0: 0, h1: 0, cls: RoadCls.Dirt, seed: 3, ruin: .35 /* 只在地面上画两道车辙 */, lamps: false } as never);
  S.put(-9, -3, 0, 5, 0, p => relay(p, live)); S.put(14, -2, 0, 10, 0, p => shelter(p, live));
  /* 朝山谷：观察哨、瞭望架、两挺机枪，一道战壕连着 */ S.put(0, 27, PI / 2, 9, 0, p => casemate(p, 151, { lit: live, dead: !live })); S.put(-27, 17, PI / 2, 3, 0, p => lookout(p, live)); for (const [i, [s, t, a]] of ([[-46, 22, 1.9], [34, 26, 1.2]] as [number, number, number][]).entries()) S.put(s, t, a, 3.4, 1, p => nest(p, i + 3, !live));
  const tr = Array.from({ length: 15 }, (_, i): P => [-46 + i * 5.8, 19 + (i & 1) * 2.6 + 2 * sin(i * .7)]); trench(S, tr, 1, 15, sand); trench(S, [[14, 7], [10, 12], [13, 17], [9, 21]], 1, 16, sand);
  /* 背风的一面：发电机、油桶、水箱、三轮车、炉灶、旱厕 */ if (live) { S.put(-23, -15, 0, 4.4, 1, p => power(p, true)); for (let i = 0; i < 6; i++) S.put(32 + i * 3.1, -14 - (i & 1), -PI / 2 + .1 * (i - 2), 1.8, 1, p => trike(p, i)); S.put(40, -14.5, 0, 7, 1, p => net(p, 5)); S.put(27, 14, 0, 1.4, 1, p => flag(p, 8, mx(MC.scarlet, MC.graphite, .25))); for (const [s, t, a] of [[3, -17, .1], [-1, -26, -.1]]) S.put(s, t, a, 4, 1, p => tent(p, { w: 3.6, d: 2.3, h: 2.5, wallH: 1.1, c: mx(MC.olive, MC.sand, .55), seed: t & 7, lit: .2 })); }
  S.put(-15, -21, 0, 2.6, 1, p => { const m = p.f(); for (let i = 0; i < 9; i++) { m.mat('metal', 'rust', i % 3 ? mx(MC.olive, MC.graphite, .3) : mx(MC.rust, MC.graphite, .3), { seed: i, wear: live ? .5 : 1 }); m.tube(-1.5 + (i % 5) * .72, 0, i > 4 ? .7 : 0, .3, .9, .3, p.lod > 1 ? 12 : 6); } }); S.put(20, -17, 0, 2.2, 1, p => { const m = p.f(); iron(m, STEEL, .6); for (const x of [-1, 1]) for (const z of [-.7, .7]) m.bar([x, 0, z], [x, 1.8, z], .07); paint(m, jig(TT.white, live ? .75 : .55), .8, 3); m.limb([[-1.3, 2.6, 0], [1.3, 2.6, 0]], [.8, .8], p.lod > 1 ? 14 : 8, true); });
  S.put(58, -4, .3, 1.4, 1, p => { const m = p.f(); m.mat('plain', 'bark', jig(MC.soil, 1.2), { wear: .9, seed: 4 }); m.box(0, 0, 0, .7, 2.1, .7); m.mat('plain', 'corrugated', mx(MC.rust, MC.graphite, .3), { wear: .8 }); m.box(0, 2.1, 0, .85, 2.17, .85, { bottom: true }); });
  /* 一圈铁丝网，便道口留着 */ for (let i = 0; i < 34; i++) { const a = i / 34 * 2 * PI, s = cos(a) * 82, t = sin(a) * 47, [x, z] = [s * cos(RIDGE) - t * sin(RIDGE), s * sin(RIDGE) + t * cos(RIDGE)]; if (distLine(TRACK, x, z) < 9 || !live && hash3(i, 3, 5) < .3) continue; S.put(s, t, atan2(cos(a) * 47, -sin(a) * 82), 5.6, 1, p => razor(p, 10.6, i)); }
  S.spot(0, -4, 34, PACK, live ? .5 : .25, .4, 6); S.put(-15, 6, 0, 1.6, 1, p => { sandbags(p, Array.from({ length: 9 }, (_, k): P => [cos(k * .6) * 1.4, sin(k * .6) * 1.4]), 3, 8); });
  if (live) { near2(e, () => { for (let i = 0; i < 9; i++) { const [s, t] = ([[-27, 13], [-3, 15], [31, 20], [-44, 17], [8, -11], [12, -13], [34, -9], [-19, -11], [24, 4]] as P[])[i]; S.put(s, t, i < 4 ? PI / 2 : i * 1.9, .7, 2, p => legion(p, { seed: i + 151, rifle: i % 3 < 2, armor: i === 3 })); } for (let i = 0; i < 7; i++) S.put(-41 + i * 12 + hash3(i, 1, 2) * 3, 14, i, 1.2, 2, p => shells(p, i)); }); }
  else S.put(33, -14, .4, 3, 1, p => junk(p, 2.4, 9)); void SLAB;
}
/** 沙坡和谷地里的梭梭、骆驼刺 */
const scrub = (e: Era): void => { const S = new Site(e, [0, 0], 0); slim(e, () => { for (let i = 0; i < 420; i++) { const x = (hash3(i, 1, 151) - .5) * 2300, z = (hash3(i, 2, 151) - .5) * 2300, d = local(x, z)[1]; if (hypot(x, z) < 95 || distLine(TRACK, x, z) < 6 || wn(x, z, 190, 31) + (d > 250 ? .35 : -.12) < .1) continue; bushes(S, x, z, 3 + hash3(i, 3, 151) * 5, 5, i, .32, 1.2); } }, 1); };

const poly: P[] = [[-120, -120], [120, -120], [120, 120], [-120, 120]];
const places: Place[] = [place('s151:post', poly, [T.post, T.left, T.sand], post), place('s151:scrub', poly, [], (_c, e) => scrub(e))];
export const shao151: SiteDef = small({ id: 'shao151', siteKey: SITE, E, top: 52, places, base: T.post, at: [T.post, T.sand], height, paint: paintAt, lit: (_i, ch) => ch >= T.post && ch < T.left, town: (x, z, m) => hypot(x, z) < 90 + m });
void [VALE, abs, max, min];
