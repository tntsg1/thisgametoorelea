// 40 号防区第一段（G40-1）：军团在 3 号绿洲东面的防线，第四万人队第四十千人队守着（462–475）。
// 写到的：防炮洞门口支着大锅，旁边架子上放面包；洞里有观察口和全队唯一一部电台；沟里有沙袋、机枪；没料到这里会挨打，弹药都先给了 53 号（465）。
//   十二发 155 毫米炮弹先落下来，上百辆坦克、上百辆焊着钢板的卡车跟着冲，二十多辆卡车直接开到沟边，不到三分钟拿下第一段（465）；丘陵山脊上的高炮阵地同时被飞弹炸掉（466）；
//   坦克没有停，俘虏集中到防炮洞，雄狮王国的军队接手（465）；二十公里外的军团炮兵又打来两百发（467）；到 330 号高地直线不到一百五十公里，公路要绕（466）；万人队的正面宽二十公里（472）。
// 推测：阵地的具体位置、战壕走向、第二道沟、营房、高炮位数目；474 章以后战线西移，没有人了。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { distLine, type P } from '../../poly.ts';
import { RoadCls, wn, type SiteDef } from '../../site.ts';
import { DUG, MC, PI, Site, T as TT, abs, captive, casemate, cos, flak, flag, hash3, jig, junk, legion, mx, near2, person, shells, sin, slim, tankVeh, tent, truck } from '../bisite/kit.ts';
import { bushes } from '../../north/kit.ts';
import { trench } from '../xizhou/war.ts';
import { curve, fill, net } from '../_small/bits.ts';
import { small } from '../_small/frame.ts';
import { ALLY, LEGION, ROYAL, ammo, bags, plated, pocks, pot, section } from './kit.ts';
import { dem } from './dem_g40.ts';

const { hypot, max, min } = Math;
const SITE = 'll:98.16,39.93', E = 1700, T = { post: 456, hit: 465, taken: 466, left: 474, sand: 560 } as const;
/** 通往后方的大路，从两座山中间穿过来，过了防线往东去 */ const ROAD: P[] = curve([[-1680, 250], [-1250, 130], [-880, -30], [-520, 40], [-200, 6], [40, 0], [420, -46], [980, 10], [1680, -60]]);
/** 高炮阵地占的两座山头 */ const HILLS = [[-820, -640, 330, 46], [-900, 600, 350, 52]] as const, FX = 60;
const raw = (x: number, z: number): number => { let h = dem(x, z); const c = abs(x - FX), far = smooth(60, 380, c); h += far * (7 * wn(x, z, 340, 11) + 3 * wn(x, z, 120, 12)) + .3 * wn(x, z, 23, 13); for (const [a, b, R, H] of HILLS) { const r = hypot(x - a, z - b) * (1 + .15 * wn(x, z, 260, 7)); h += H * smooth(R, R * .2, r) ** 1.2; } return h; };
const TOPS = HILLS.map(([a, b]) => raw(a, b) - 2); let RY: number[] | undefined, RQ: P[] = [];
/** 路面的标高先算好再抹匀，两边各让十几米过渡 */ const roadY = (x: number, z: number): [number, number] => { if (!RY) { for (let i = 0; i + 1 < ROAD.length; i++) { const [a, b] = [ROAD[i], ROAD[i + 1]], n = max(1, Math.round(hypot(b[0] - a[0], b[1] - a[1]) / 20)); for (let j = i ? 1 : 0; j <= n; j++) RQ.push([mix(a[0], b[0], j / n), mix(a[1], b[1], j / n)]); } const h = RQ.map(q => raw(q[0], q[1])); RY = h.map((_, i) => { let s = 0, k = 0; for (let j = max(0, i - 6); j <= min(h.length - 1, i + 6); j++) { s += h[j]; k++; } return s / k; }); } let d = 1e9, y = 0; for (let i = 0; i + 1 < RQ.length; i++) { const [a, b] = [RQ[i], RQ[i + 1]], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)), q = hypot(x - a[0] - ex * t, z - a[1] - ez * t); if (q < d) { d = q; y = mix(RY[i], RY[i + 1], t); } } return [d, y]; };
function height(x: number, z: number): number { let h = raw(x, z); HILLS.forEach(([a, b], i) => { h = mix(TOPS[i], h, smooth(48, 96, hypot(x - a, z - b))); }); const [d, y] = roadY(x, z); return d < 22 ? mix(y, h, smooth(5, 22, d)) : h; }
const trod = (x: number, z: number, ch: number): number => { if (ch < T.post || ch >= T.sand || abs(z) > 1010) return 0; let k = max(smooth(26, 8, abs(x - FX)), smooth(22, 7, abs(x + 190))); for (const [a, b] of HILLS) k = max(k, smooth(62, 34, hypot(x - a, z - b))); if (hypot((x + 400) * .8, z * .5) < 130) k = max(k, .8); if (ch >= T.hit && x > FX && x < 1300) k = max(k, .85 * smooth(520, 330, abs(z + 20 * wn(x, z, 200, 5)))); return k; };
const paintAt = (x: number, z: number, ch: number): Surf | undefined => { const n = wn(x, z, 60, 21) + .5 * wn(x, z, 19, 22); if (distLine(ROAD, x, z) + 2.5 * n < 5) return Surf.Dirt; if (trod(x, z, ch) + .34 * n > .56) return Surf.Dirt; return wn(x, z, 210, 23) + .5 * n > .35 ? Surf.Gravel : undefined; };

/** 三座百人队的防炮洞各守一段；正中间这段就是写到的那支百人队 */
const GUNS = [-820, -500, -150, 170, 500, 830], HOLES = [-900, -760, -560, -400, -230, -90, 92, 240, 420, 580, 740, 900], COMM = [-700, -300, 60, 360, 700];
const near0 = (z: number): boolean => abs(z) < 330;
function line(ch: number, e: Era): void {
  if (ch < T.post) return; const S = new Site(e, [0, 0], 0), mine = ch < T.taken, live = ch < T.left, hit = ch >= T.hit, old = ch >= T.sand ? .95 : live ? 0 : .55;
  e.streets.push({ p: ROAD, hw: 4, h0: 0, h1: 0, cls: RoadCls.Dirt, seed: 7, ruin: ch >= T.sand ? .35 : 0, lamps: false } as never);
  section(S, { x: FX, z0: -980, z1: 980, seed: 11, old, live, wire: 74, guns: GUNS, holes: HOLES, gap: [-11, 11], lost: hit ? near0 : undefined }); section(S, { x: -190, z0: -640, z1: 640, seed: 31, old, live, guns: [-420, -60, 330], holes: [-520, -240, 140, 470], gap: [-10, 14] });
  for (const [i, z] of COMM.entries()) trench(S, Array.from({ length: 21 }, (_, k): P => [FX - 16 - k * 11.5, z + (k & 1 ? 3 : -3) + 5 * sin(k * .5 + i)]), 1, 60 + i, old);
  for (const [i, z] of [-620, 128, 610].entries()) S.put(FX + 6, z, 0, 10, 0, p => casemate(p, 40 + i, { lit: live && mine && !(hit && i === 1), dead: !live || hit && i === 1 }));
  /* 路口的拒马和沙袋 */ for (const f of [-1, 1]) for (let i = 0; i < 3; i++) bags(S, FX + 14 + i * 9, f * (12 + i * 5), f * .5, 2.4, 4, i + 3);
  /* 每座防炮洞外一口大锅 */ if (live) for (const [i, z] of HOLES.entries()) if (i % 3 === 0 || z === 92) S.put(FX - 24, z + 5, .4 * i, 3.4, 1, p => pot(p, hit && near0(z)));
  /* 后面的营房、伪装网、卡车、弹药 */ if (live) { for (let i = 0; i < 40; i++) { const x = -470 + (i % 5) * 19, z = -230 + (i / 5 | 0) * 62 + (i % 5 & 1) * 7; if (abs(z) < 16) continue; S.put(x, z, .06 * (i % 3), 5, 1, p => tent(p, { w: 4.6, d: 3, h: 3, wallH: 1.5, c: i % 3 ? LEGION : TT.khaki, seed: i, lit: hit && mine ? 0 : .25 })); } for (let i = 0; i < 9; i++) S.put(-320 + (i % 3) * 17, 60 + (i / 3 | 0) * 26, .1, 7, 1, p => net(p, i)); for (let i = 0; i < 8; i++) S.put(-300 + i * 11, 17, 0, 4.4, 1, p => truck(p, { c: LEGION, load: i % 3 ? 'canvas' : 'crates', seed: i, burn: hit && i % 3 === 0 })); near2(e, () => { for (let i = 0; i < 12; i++) S.put(-322 + (i % 4) * 9, -34 - (i / 4 | 0) * 9, 0, 2, 2, p => ammo(p, i)); }); }
  if (live) S.put(-250, -30, 0, 1.4, 1, p => flag(p, 9, mine ? mx(MC.scarlet, MC.graphite, .25) : mx(MC.hazard, MC.rust, .25)));
  /* 山头的高炮：465 章前是好的，466 章被飞弹炸成废铁 */ HILLS.forEach(([a, b], h) => { for (let i = 0; i < 5; i++) { const w = i * 1.257 + h, x = a + cos(w) * 27, z = b + sin(w) * 27; bags(S, x, z, w, 3.6, live ? 5 : 2, i + h * 5); if (ch >= T.sand) continue; if (hit) S.put(x, z, w, 3, 1, p => { flak(p, i, { dead: true }); junk(p, 2.2, i + h); }); else S.put(x, z, i - .6, 3, 1, p => flak(p, i + h * 3)); } if (live) for (let i = 0; i < 3; i++) S.put(a - 8 + i * 8, b + (h ? 4 : -4), .2, 4, 1, p => tent(p, { w: 3.4, d: 2.4, h: 2.6, wallH: 1.2, c: LEGION, seed: i })); trench(S, Array.from({ length: 12 }, (_, i): P => { const w = -1.1 + i * .2; return [a + cos(w) * (56 + (i & 1) * 4), b + sin(w) * (56 + (i & 1) * 4)]; }), 1, 80 + h, old); if (hit) pocks(S, 9, 300 + h * 20, i => [a + (hash3(i, 1, h) - .5) * 84, b + (hash3(i, 2, h) - .5) * 84, 1.8 + hash3(i, 3, h) * 2.2], live ? .6 : .1); });
  /* 弹坑：先是重炮和坦克打的，467 章军团自己的炮兵又补了两百发 */ if (hit) { pocks(S, 12, 500, i => [FX - 22 + hash3(i, 1, 9) * 50, -290 + i * 52 + hash3(i, 2, 9) * 24, 3.2 + hash3(i, 3, 9) * 1.4], live ? .7 : .1); slim(e, () => pocks(S, 74, 540, i => [FX - 26 + hash3(i, 4, 9) * 46, (hash3(i, 5, 9) - .5) * 720, 1.1 + hash3(i, 6, 9) * 1.1], live ? .6 : .1), 1); } if (ch >= 467) slim(e, () => pocks(S, 96, 640, i => [FX + (hash3(i, 7, 9) + hash3(i, 8, 9) - 1) * 170, (hash3(i, 9, 9) + hash3(i, 10, 9) - 1) * 420, 1.7 + hash3(i, 11, 9) * 1.6], live ? .4 : .1), 1);
  if (live) { near2(e, () => { for (let i = 0; i < 90; i++) { const z = -960 + i * 21.6 + hash3(i, 1, 4) * 9; if (hit && near0(z) || abs(z) < 14) continue; const x = FX - 3.4 - hash3(i, 2, 4) * 3; S.put(x, z, hash3(i, 3, 4) * 1.4 - .7, .7, 2, p => mine ? legion(p, { seed: i, rifle: i % 4 > 0, kneel: i % 5 === 0 }) : person(p, { seed: i, pose: i % 3 ? 'stand' : 'walk' })); } /* 端着饭盒排队的 */ if (!hit) for (let i = 0; i < 11; i++) S.put(FX - 25.5 - i * 1.1, 94 - (i & 1) * .3, 0, .7, 2, p => legion(p, { seed: i + 400 })); for (let i = 0; i < 26; i++) S.put(FX - 7 + (hash3(i, 5, 4) - .5) * 6, -940 + i * 74, i, 1.8, 2, p => shells(p, i)); });
    /* 俘虏集中到防炮洞外，雄狮王国的兵看着 */ if (!mine) near2(e, () => { for (const [h, z] of [-90, 92, 240].entries()) { for (let i = 0; i < 24; i++) S.put(FX - 30 - (i % 6) * 1.5, z - 4 + (i / 6 | 0) * 1.6, PI * hash3(i, h, 6), .7, 2, p => captive(p, i + h * 24)); for (let i = 0; i < 5; i++) S.put(FX - 41 + (i % 3) * 7, z + (i & 1 ? 8 : -9), i * 1.7, .7, 2, p => person(p, { seed: i + h * 9 + 60 })); } }); }
  if (live && !mine) for (let i = 0; i < 5; i++) S.put(-120 + i * 15, 28, .04 * i, 4.4, 1, p => truck(p, { c: ROYAL, load: 'canvas', seed: i + 3 }));
  if (live) fill(e, { box: [-540, -270, -230, 300], step: 26, seed: 5, k: .5, kind: 'army', lit: .2, kinds: [6, 9, 10, 11], ground: mx(DUG, MC.sand, .55, 1.12), ok: (x, z) => distLine(ROAD, x, z) > 9 });
}
/** 465 章的冲锋：坦克排成五线，焊钢板的卡车跟在后面，二十多辆冲到最前头 */
function charge(ch: number, e: Era): void {
  if (ch < T.hit || ch >= T.taken) return; const S = new Site(e, [0, 0], 0); slim(e, () => {
    for (let i = 0; i < 105; i++) { const r = i / 21 | 0, k = i % 21, x = 230 + r * 84 + hash3(i, 1, 8) * 26 + abs(k - 10) * 3, z = (k - 10) * 41 + (r & 1) * 18 + hash3(i, 2, 8) * 10; if (distLine(ROAD, x, z) < 5) continue; S.put(x, z, PI + (hash3(i, 3, 8) - .5) * .24, 5, 0, p => tankVeh(p, { c: jig(ALLY, .82 + hash3(i, 4, 8) * .2), seed: i })); }
    for (let i = 0; i < 88; i++) { const x = 690 + (i / 22 | 0) * 62 + hash3(i, 5, 8) * 24, z = (i % 22 - 10.5) * 40 + hash3(i, 6, 8) * 16; S.put(x, z, PI + (hash3(i, 7, 8) - .5) * .2, 4.6, 0, p => plated(p, i)); }
    for (let i = 0; i < 22; i++) { const z = -286 + i * 27; S.put(FX + 22 + hash3(i, 8, 8) * 16, z, PI + (hash3(i, 9, 8) - .5) * .5, 4.6, 0, p => plated(p, i + 90)); }
  }, 1); near2(e, () => { for (let i = 0; i < 90; i++) S.put(FX + 9 + hash3(i, 10, 8) * 16, -290 + (i / 4 | 0) * 27 + (i % 4) * 2.4, PI + hash3(i, 11, 8) - .5, .7, 2, p => person(p, { seed: i + 700, pose: 'walk', kit: 'worker' })); });
}
const scrub = (e: Era): void => { const S = new Site(e, [0, 0], 0); slim(e, () => { for (let i = 0; i < 620; i++) { const x = (hash3(i, 1, 40) - .5) * 3300, z = (hash3(i, 2, 40) - .5) * 3300; if (x > FX - 40 && x < 1050 && abs(z) < 1010 || distLine(ROAD, x, z) < 8 || x < -200 && x > -560 && abs(z) < 340 || HILLS.some(([a, b]) => hypot(x - a, z - b) < 75) || wn(x, z, 190, 31) < 0) continue; bushes(S, x, z, 2.5 + hash3(i, 3, 40) * 5, 4, i, .3, 1.1); } }, 1); };

const poly: P[] = [[-1100, -1100], [1200, -1100], [1200, 1100], [-1100, 1100]], F = T.taken;
const places: Place[] = [place('g40:line', poly, [T.post, T.hit, F, 467, T.left, T.sand], line), place('g40:charge', poly, [T.hit, F], charge), place('g40:scrub', poly, [], (_c, e) => scrub(e))];
export const fg40: SiteDef = small({ id: 'fg40', siteKey: SITE, E, top: 46, places, base: T.post, at: [T.post, T.hit, T.sand], veg: .12, height, paint: paintAt, lit: (_i, ch) => ch >= T.post && ch < T.left, town: (x, z, m) => abs(z) < 990 + m && x > -520 - m && x < 170 + m,
  smoke: [{ at: [[FX - 20, 96, 46, 1.3, 0], [FX + 4, -150, 38, 1, 0], [-300, 18, 40, 1.1, 0], [FX, 260, 30, .9, 0]], from: T.hit, to: 468, black: true }, { at: HILLS.map(([a, b]) => [a + 6, b, 70, 1.8, 0] as [number, number, number, number, number]), from: T.hit, to: 469, black: true }, { at: [[330, -210, 16, 1.6, 0], [390, 60, 16, 1.6, 0], [350, 300, 16, 1.6, 0], [800, 0, 18, 1.8, 0]], from: T.hit, to: T.taken }] });
