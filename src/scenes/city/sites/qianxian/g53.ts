// 53 号防区第七段（G53-7）和它后面的野战医院：穿山甲那支百人队守的地方，隔壁就是第四万人队的地段（460–473）。
// 写到的：战壕里只有一挺重机枪，后来被土炮掀掉（461、462）；对面五百米外的人借着高低坡刨散兵坑（461）；营房外路边停着十几辆弹药卡车（461）；
//   一公里外的沙丘坡下立着十几支三角架，空钢管朝着这边（462）；打过来的是煤气罐弹，阵地前留下一排坑（461、462）；野战医院是帐篷，伤员从前线用车送过来（464、472）；
//   第四万人队垮了以后，军团放弃 3 号绿洲，往 2 号绿洲撤（472）。
// 推测：阵地的具体位置、战壕走向、医院离前线多远、帐篷数目；473 章撤空。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { distLine, type P } from '../../poly.ts';
import { RoadCls, wn, type SiteDef } from '../../site.ts';
import { DUG, MC, PI, Site, T as TT, abs, casemate, flag, hash3, jig, junk, lattice, legion, max, mx, near2, person, shells, sin, slim, tent, truck } from '../bisite/kit.ts';
import { bushes } from '../../north/kit.ts';
import { trench } from '../xizhou/war.ts';
import { curve, fill, net, power } from '../_small/bits.ts';
import { small } from '../_small/frame.ts';
import { LEGION, ammo, bags, foxhole, pocks, pot, section, stretcher, tube, ward } from './kit.ts';
import { dem } from './dem_g53.ts';

const { hypot } = Math;
const SITE = 'll:98.1,40.163', E = 1700, T = { post: 456, fox: 460, tubes: 462, left: 473, sand: 560 } as const, FX = 40, HX = -900, HZ = 260;
const ROAD: P[] = curve([[-1680, -60], [-1200, 60], [-800, 130], [-420, 40], [-240, 30], [-120, 34]]), LANE: P[] = curve([[-860, 118], [-880, 170], [HX, HZ - 40], [HX, HZ + 60]]);
/** 东边一公里的沙丘：西面缓、东面陡，发射管立在东面坡脚 */ const crestX = (z: number): number => 985 + 60 * sin(z / 330) + 24 * sin(z / 121 + 2);
const dune = (x: number, z: number): number => { const d = x - crestX(z), k = smooth(1080, 700, abs(z)); return 17 * k * (d < 0 ? smooth(-190, 0, d) ** 1.5 : smooth(46, 0, d) ** 1.2); };
function height(x: number, z: number): number { const c = x - FX, far = smooth(40, 260, abs(c)), fold = c > 0 ? smooth(150, 420, c) : .5; return dem(x, z) + far * (2.6 * fold * wn(x, z, 150, 11) + 1.4 * wn(x, z, 60, 12) + 4 * wn(x, z, 420, 14)) + .16 * wn(x, z, 19, 13) + dune(x, z); }
const paintAt = (x: number, z: number, ch: number): Surf | undefined => { const n = wn(x, z, 60, 21) + .5 * wn(x, z, 19, 22), live = ch >= T.post && ch < T.sand; if (distLine(ROAD, x, z) + 2.5 * n < 5 || distLine(LANE, x, z) + 2 * n < 3.4) return Surf.Dirt; if (live) { const k = max(smooth(24, 7, abs(x - FX)) * (abs(z) < 820 ? 1 : 0), smooth(20, 7, abs(x + 170)) * (abs(z) < 520 ? 1 : 0), smooth(74, 40, hypot((x - HX) * .8, z - HZ)), smooth(130, 90, hypot((x + 330) * .9, z * .55 - 10)), ch >= T.fox ? .75 * smooth(90, 40, abs(x - 545)) * smooth(300, 220, abs(z)) : 0); if (k + .34 * n > .56) return Surf.Dirt; } return dune(x, z) < 2 && wn(x, z, 210, 23) + .5 * n > .45 ? Surf.Gravel : undefined; };

function line(ch: number, e: Era): void {
  if (ch < T.post) return; const S = new Site(e, [0, 0], 0), live = ch < T.left, old = ch >= T.sand ? .95 : live ? 0 : .5, blown = ch >= T.tubes;
  e.streets.push({ p: ROAD, hw: 3.6, h0: 0, h1: 0, cls: RoadCls.Dirt, seed: 8, ruin: ch >= T.sand ? .35 : 0, lamps: false } as never, { p: LANE, hw: 2.4, h0: 0, h1: 0, cls: RoadCls.Dirt, seed: 9, ruin: .35, lamps: false } as never);
  section(S, { x: FX, z0: -800, z1: 800, seed: 71, old, live, wire: 60, guns: [-640, -320, 0, 330, 650], holes: [-720, -540, -370, -180, -34, 44, 210, 390, 560, 730], lost: blown ? z => abs(z) < 46 : undefined }); section(S, { x: -170, z0: -500, z1: 500, seed: 91, old, live, guns: [-260, 250], holes: [-330, -90, 130, 360], gap: [20, 46] });
  for (const [i, z] of [-440, -110, 90, 460].entries()) trench(S, Array.from({ length: 18 }, (_, k): P => [FX - 16 - k * 11.4, z + (k & 1 ? 3 : -3) + 5 * sin(k * .5 + i)]), 1, 100 + i, old);
  for (const [i, z] of [-420, 150, 520].entries()) S.put(FX + 6, z, 0, 10, 0, p => casemate(p, 60 + i, { lit: live, dead: !live })); if (live) for (const [i, z] of [-180, 44, 390].entries()) S.put(FX - 24, z + 5, i, 3.4, 1, p => pot(p, false));
  /* 机枪位那一片：煤气罐弹炸出来的一排坑 */ if (ch >= 461) pocks(S, 6, 700, i => [FX + 26 + hash3(i, 1, 3) * 50, -70 + hash3(i, 2, 3) * 150, 2.1 + hash3(i, 3, 3)], live ? .5 : .1); if (blown) { pocks(S, 15, 720, i => [FX + 15 + hash3(i, 4, 3) * 9, -62 + i * 8.8, 2.4 + hash3(i, 5, 3) * 1.5], live ? .75 : .1); S.put(FX + 10, 0, 0, 3, 1, p => junk(p, 2.4, 6)); }
  if (live) {
    /* 营房：路边十几辆弹药卡车 */ for (let i = 0; i < 13; i++) S.put(-470 + i * 17.5, 52 + (i & 1) * 1.2, .02, 4.4, 1, p => truck(p, { c: LEGION, load: i % 4 ? 'crates' : 'canvas', seed: i })); if (blown) S.put(-250, 66, 1.1, 4.4, 1, p => truck(p, { c: LEGION, load: 'none', burn: true, seed: 4 }));
    for (let i = 0; i < 32; i++) { const x = -430 + (i % 8) * 24, z = -128 + (i / 8 | 0) * 34; S.put(x, z, .05 * (i % 3), 5, 1, p => tent(p, { w: 4.6, d: 3, h: 3, wallH: 1.5, c: i % 3 ? LEGION : TT.khaki, seed: i, lit: .25 })); } S.put(-236, 6, 0, 1.4, 1, p => flag(p, 9, mx(MC.scarlet, MC.graphite, .25))); for (let i = 0; i < 4; i++) S.put(-420 + i * 44, 92, .1, 7, 1, p => net(p, i + 3));
    S.put(-400, -166, 0, 6, 0, p => { const m = p.f(); lattice(m, p.lod, [0, -.3, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], 16, .5, 10, .05, .24); if (p.lod > 0) for (let i = 0; i < 3; i++) m.bar([0, 13, 0], [Math.cos(i * 2.094) * 8, 0, sin(i * 2.094) * 8], .03); }); near2(e, () => { for (let i = 0; i < 16; i++) S.put(-460 + (i % 8) * 8, 74 + (i / 8 | 0) * 6, 0, 2, 2, p => ammo(p, i + 1)); });
    near2(e, () => { for (let i = 0; i < 96; i++) { const z = -780 + i * 16.3; S.put(FX - 3.2 - hash3(i, 2, 5) * 3, z, hash3(i, 3, 5) * 1.4 - .7, .7, 2, p => legion(p, { seed: i + 30, rifle: i % 4 > 0, kneel: i % 5 === 0 })); } for (let i = 0; i < 20; i++) S.put(-450 + hash3(i, 4, 5) * 220, 58 + hash3(i, 5, 5) * 14, i, .7, 2, p => legion(p, { seed: i + 260 })); for (let i = 0; i < 22; i++) S.put(FX - 7, -760 + i * 72, i, 1.8, 2, p => shells(p, i)); });
    fill(e, { box: [-500, -170, -215, 130], step: 26, seed: 9, k: .4, kind: 'army', lit: .2, kinds: [6, 9, 10, 11], ground: mx(DUG, MC.sand, .55, 1.12), ok: (x, z) => distLine(ROAD, x, z) > 26 });
  }
}
/** 对面的散兵坑和沙丘后面的发射管 */
function foes(ch: number, e: Era): void {
  if (ch < T.fox) return; const S = new Site(e, [0, 0], 0), live = ch < T.left, old = ch >= T.sand ? .95 : live ? 0 : .5; slim(e, () => { for (let i = 0; i < 116; i++) { const x = 545 - (i % 4) * 13 - hash3(i, 1, 6) * 11, z = -220 + i * 3.8 + hash3(i, 2, 6) * 5; foxhole(S, x, z, PI + (hash3(i, 3, 6) - .5) * .5, i, old); } }, 1); if (ch >= T.tubes) trench(S, Array.from({ length: 22 }, (_, i): P => [566 + (i & 1) * 5, -118 + i * 11]), 1, 130, old);
  if (live) near2(e, () => { for (let i = 0; i < 40; i++) { const k = i * 2 + 1; S.put(547 - (k % 4) * 13 - hash3(k, 1, 6) * 11, -220 + k * 3.8 + hash3(k, 2, 6) * 5, PI, .7, 2, p => person(p, { seed: i + 800, kit: 'worker' })); } });
  if (ch < T.tubes) return; for (let i = 0; i < 14; i++) { const z = -78 + i * 12, x = crestX(z) + 50 + (i & 1) * 3; if (live) S.put(x, z, PI, 1.8, 0, p => tube(p, i)); S.spot(x - 1, z, 2.4, jig(TT.dark, 1.5), .4, .3, i); } if (!live) return;
  for (let i = 0; i < 4; i++) S.put(crestX(0) + 78, -60 + i * 34, .2 - i * .1, 4.4, 1, p => truck(p, { c: mx(MC.olive, MC.sand, .3), load: i % 2 ? 'crates' : 'none', seed: i + 20 })); bags(S, crestX(-130) - 4, -130, PI, 2.6, 4, 3); near2(e, () => { for (let i = 0; i < 16; i++) S.put(crestX(0) + 54 + hash3(i, 5, 6) * 16, -80 + i * 11, i * 1.9, .7, 2, p => person(p, { seed: i + 900, kit: i % 2 ? 'worker' : 'civ', pose: i % 5 === 0 ? 'carry' : 'stand' })); });
}
/** 野战医院：两排长帐篷围着一块空地 */
function clinic(ch: number, e: Era): void {
  if (ch < T.post || ch >= T.sand) return; const S = new Site(e, [HX, HZ], 0), live = ch < T.left; S.spot(0, 0, 52, DUG, .3, .3, 4); if (!live) { for (let i = 0; i < 5; i++) S.put(-30 + i * 15, 12 - (i & 1) * 26, i, 2.4, 1, p => junk(p, 1.8, i)); return; }
  for (let i = 0; i < 8; i++) S.put(-31 + (i % 4) * 21, i < 4 ? -22 : 24, i < 4 ? PI / 2 : -PI / 2, 9, 0, p => ward(p, i, true, 7.4)); S.put(58, -6, PI, 7, 0, p => ward(p, 9, true, 5)); for (let i = 0; i < 6; i++) S.put(-64 + (i & 1) * 12, -34 + (i >> 1) * 12, .05, 4, 1, p => tent(p, { w: 3.8, d: 2.5, h: 2.7, wallH: 1.2, c: LEGION, seed: i, lit: .3 }));
  S.put(52, 34, 0, 4.4, 1, p => power(p, true)); for (let i = 0; i < 4; i++) S.put(-6 + i * 13, 1 + (i & 1) * 2, .1 - i * .05, 4.4, 1, p => truck(p, { c: i === 1 ? TT.white : LEGION, load: 'canvas', seed: i + 40 })); S.put(32, 9, 0, 1.4, 1, p => flag(p, 8, TT.white));
  near2(e, () => { for (let i = 0; i < 18; i++) S.put(-34 + (i % 6) * 13 + hash3(i, 1, 7) * 2, i < 6 ? -9 : i < 12 ? 11.5 : 14, hash3(i, 2, 7) * .5, 1.3, 2, p => stretcher(p, i)); for (let i = 0; i < 20; i++) S.put(-36 + hash3(i, 3, 7) * 78, -9 + hash3(i, 4, 7) * 20, i * 1.4, .7, 2, p => i % 3 ? person(p, { seed: i + 500, kit: 'corp', pose: i % 4 ? 'walk' : 'stand' }) : legion(p, { seed: i + 500 })); });
}
const scrub = (e: Era): void => { const S = new Site(e, [0, 0], 0); slim(e, () => { for (let i = 0; i < 560; i++) { const x = (hash3(i, 1, 53) - .5) * 3300, z = (hash3(i, 2, 53) - .5) * 3300; if (abs(x - FX) < 110 && abs(z) < 830 || distLine(ROAD, x, z) < 24 || hypot(x - HX, z - HZ) < 95 || x < -150 && x > -540 && abs(z) < 200 || dune(x, z) > 5 || x > 470 && x < 580 && abs(z) < 260 || wn(x, z, 190, 31) < .04) continue; bushes(S, x, z, 2.5 + hash3(i, 3, 53) * 5, 4, i, .3, 1.1); } }, 1); };

const poly: P[] = [[-1100, -900], [1200, -900], [1200, 900], [-1100, 900]];
const places: Place[] = [place('g53:line', poly, [T.post, 461, T.tubes, T.left, T.sand], line), place('g53:foes', poly, [T.fox, T.tubes, T.left, T.sand], foes), place('g53:clinic', poly, [T.post, T.left, T.sand], clinic), place('g53:scrub', poly, [], (_c, e) => scrub(e))]; void clamp; void mix;
export const fg53: SiteDef = small({ id: 'fg53', siteKey: SITE, E, top: 40, places, base: T.post, at: [T.post, T.fox, T.sand], veg: .12, height, paint: paintAt, lit: (_i, ch) => ch >= T.post && ch < T.left, town: (x, z, m) => abs(z) < 810 + m && x > -500 - m && x < 130 + m || hypot(x - HX, z - HZ) < 90 + m });
