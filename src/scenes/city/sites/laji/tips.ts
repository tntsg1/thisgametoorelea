// 城外的三座垃圾山（形状见 plan.ts 的 TIPS，由 honghe/mound.ts 堆出来）。全城的饭都从这三座山上刨：天亮上山，天黑背着麻袋回来，山脚就地分拣、过秤、卖掉。
// 三座山堆的东西不一样：东山是报废的车和铁架，东南山是拆楼拆出来的混凝土和管子，北山是炉渣、灰和旧塑料。原文只说这里的人靠垃圾山过活（255、549），怎么分是推测。
import { place, type Era, type Place } from '../../kit.ts';
import { barrow, booth, fire, flag, junk, lampPost, laundry, oil, poles, razor, tent, truck, woodpile } from '../../north/kit.ts';
import { RoadCls } from '../../site.ts';
import { noise2 } from '../../../../shared/noise.ts';
import { CLOTH, MC, Site, T, TRACK, awning, beast, crowd, jig, merc, mix, mx, rng, speck, type P, type Pen, type RGB } from '../honghe/lib.ts';
import { dress } from '../honghe/mines.ts';
import { hill, local, trackAt, type Mine } from '../honghe/mound.ts';
import { PLASTIC, bales, heap, piece, type Kind } from '../honghe/scrap.ts';
import { RAG, SORT, barrack, belt, haul, trommel } from '../honghe/works.ts';
import { toLine } from '../ruigu/lib.ts';
import { CHALK, CINDER, DUST, board, can, cubes, row, shanty } from './lib.ts';
import { LINES, TIPS, weightAt } from './plan.ts';
import { clutter, weigh } from './town.ts';
import { grab, pile } from './works.ts';

const { alloy, asphalt, canvas, ceramic, concrete, graphite, hazard, rust, sand, soil, vaultBlue } = MC, HP = Math.PI / 2, YEL = mx(hazard, rust, .35, .85), GRAB = mx(rust, graphite, .15, 1.2);
interface Rig { S: Site; m: Mine; r: () => number }
/** 朝 w 方向从山顶往外走，坡面高度降到 lv 的那一点 */
const down = (m: Mine, w: number, lv: number): P => { const c = Math.cos(w), q = Math.sin(w); let R = Math.max(m.a, m.b) * 1.3; while (R > 40 && hill(m, c * R, q * R) < lv) R -= 5; return [c * R, q * R]; };
/** 城外的土路换成山的坐标 */
const roadOf = (m: Mine, id: string): P[] => LINES.find(l => l.id === id)!.pts.map(([x, z]) => local(m, x, z));
/** 山皮：一堆一堆露在外面的东西。同一车倒下来的东西差不多，所以几十米内种类相近；让开上山的路 */
function skin({ S, m, r }: Rig, n: number, kinds: Kind[][], c: RGB) {
  for (let i = 0, k = 0; i < n * 6 && k < n; i++) { const w = r() * 6.283, q = Math.sqrt(r()) * 1.08, s = Math.cos(w) * m.a * q, t = Math.sin(w) * m.b * q, h = hill(m, s, t), d = trackAt(m, s, t); if (h < .5 && r() < .75 || d && d.d < d.hw + 5) continue; if (noise2(s / 70 + m.seed, t / 70, 94) < -.35 + r() * .3) continue; k++; const g = kinds[Math.floor((.5 + .5 * noise2(s / 95, t / 95 + m.seed, 95)) * kinds.length * .999)], R = 2.4 + r() * r() * 6.5; S.put(s, t, r() * 6.283, R + 1, 0, p => heap(p, R, R * (.16 + r() * .12), m.seed * 1000 + i, { kinds: r() < .85 ? g : undefined, c: jig(c, .8 + (i % 5) * .1), n: Math.round(R * 3.4) })); }
}
/** 坡面上散着的单件：半埋在土里，走近了才画 */
function litter({ S, m, r }: Rig, n: number, kinds: Kind[][]) {
  for (let i = 0, k = 0; i < n * 5 && k < n; i++) { const w = r() * 6.283, q = Math.sqrt(r()) * 1.1, s = Math.cos(w) * m.a * q, t = Math.sin(w) * m.b * q, h = hill(m, s, t), d = trackAt(m, s, t); if (h < .5 && r() < .6 || d && d.d < d.hw + 18) continue; k++; const g = kinds[Math.floor((.5 + .5 * noise2(s / 95, t / 95 + m.seed, 95)) * kinds.length * .999)]; S.put(s, t, 0, 18, 3, p => { const x = rng(m.seed * 500 + i), M = p.m; for (let j = 0; j < 28; j++) { const a = x() * 6.283, b = Math.sqrt(x()) * 17, o = p.w(Math.cos(a) * b, Math.sin(a) * b), y = p.y + p.h(Math.cos(a) * b, Math.sin(a) * b), kd = x() < .55 ? g[x() * g.length | 0] : (['sheet', 'pipe', 'tub', 'coil', 'slab', 'tyre'] as Kind[])[x() * 6 | 0]; piece(M, p.lod, kd, [o[0], y - .08 - x() * .14, o[1]], { yaw: x() * 6.283, pitch: (x() - .5) * .55, roll: (x() - .5) * .5 }, m.seed * 700 + i * 28 + j, .7 + x() * .5); } }); }
}
/** 倾倒面：车在坡顶掀斗，一车一车顺坡铺成一条舌头，越往下越散。u 从上到下 */
function tongue({ S, m, r }: Rig, w: number, top: number, len: number, seed: number, kinds: Kind[], c: RGB) {
  const [s0, t0] = down(m, w, top), L = Math.hypot(s0, t0), x = s0 / L, z = t0 / L; for (let i = 0; i * 7 < len; i++) { const u = i * 7 / len, b = 3 + u * 9; for (const e of u > .45 ? [-1, 1] : [0]) { const s = s0 + x * i * 7 - z * (e * b * .6 + (r() - .5) * 3), t = t0 + z * i * 7 + x * (e * b * .6 + (r() - .5) * 3), R = 4.4 + u * 2.2 + r() * 1.6; S.put(s, t, r() * 6.28, R + 1, 0, p => heap(p, R, R * (.3 - u * .12), seed * 40 + i * 2 + (e > 0 ? 1 : 0), { kinds, c, n: Math.round(R * 5) })); } S.spot(s0 + x * i * 7, t0 + z * i * 7, 7 + u * 9, jig(c, .8), .35, .5, seed + i); }
}
/** 背着麻袋的人。大的那种压得人弯腰，露出绳子 */
function porter(p: Pen, seed: number) { if (p.m.far) return speck(p, seed, RAG); merc(p, seed, seed % 3 ? RAG : CLOTH[seed % 8]); const m = p.f(), b = .3 + seed % 4 * .05; m.mat('plain', 'plaster', seed % 2 ? T.bag : mx(canvas, PLASTIC[seed % 6], .3, .8), { seed, wear: .8 }); m.loft([[-b * .8, .16], [b * .8, .16], [b * .8, .5 + b * .3], [-b * .8, .5 + b * .3]], [[-b * .5, .14], [b * .5, .14], [b * .45, .4], [-b * .45, .4]], .82, 1.36 + b); m.cap([[-b * .5, .14], [b * .5, .14], [b * .45, .4], [-b * .45, .4]], 1.36 + b); }
/** 上山的小路：被脚踩出来的，窄，一路有人上下 */
function trail({ S, r }: Rig, l: P[], n: number, seed: number) {
  const q = (d: number) => l.map((v, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [v[0] - (b[1] - a[1]) / L * d, v[1] + (b[0] - a[0]) / L * d] as P; }); for (const [d, a] of [[1.7, .35], [.8, .5]]) S.area([...q(d), ...q(-d).reverse()], jig(mx(TRACK, sand, .3), 1.05), a);
  for (let i = 0; i < n; i++) { const u = (i + r() * .8) / n * (l.length - 1), k = Math.min(l.length - 2, Math.floor(u)), a = l[k], b = l[k + 1], f = u - k, up = r() < .4, da = Math.atan2(b[1] - a[1], b[0] - a[0]) + (up ? HP : -HP); S.put(mix(a[0], b[0], f) + (r() - .5) * 1.4, mix(a[1], b[1], f) + (r() - .5) * 1.4, da, 1, 2, p => up ? p.m.far ? speck(p, seed + i, RAG) : merc(p, seed + i, RAG) : porter(p, seed + i)); }
}
/** 盘山路上的车：u 从山脚到山顶，满车上山，空车下山 */
function trucks({ S, m }: Rig, l: [number, number][], seed: number) { const p = m.tracks[0].p; l.forEach(([u, full], i) => { const v = u * (p.length - 1), k = Math.min(p.length - 2, Math.floor(v)), a = p[k], b = p[k + 1], f = v - k, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = full ? 1.7 : -1.7; S.put(mix(a[0], b[0], f) - (b[1] - a[1]) / L * e, mix(a[1], b[1], f) + (b[0] - a[0]) / L * e, Math.atan2(b[1] - a[1], b[0] - a[0]) + (full ? 0 : Math.PI), 6, 1, p => haul(p, seed + i, !!full)); }); }
/** 折着往上走的一条线：从山脚 w0 走到 w1，高度从 0 到 top */
const zigzag = (m: Mine, w0: number, w1: number, top: number, n: number): P[] => Array.from({ length: n * 5 + 1 }, (_, i) => { const u = i / (n * 5), k = Math.floor(u * n), f = u * n - k; return down(m, k % 2 ? mix(w1, w0, f) : mix(w0, w1, f), 1 + u * top); });
/** 分拣棚：顶棚下一张长台，两边坐着人，脚边是分好的几筐 */
function bench(p: Pen, seed: number, n = 5) {
  const m = p.f(), A = n * 1.2; m.mat('plain', 'bark', T.old, { seed, wear: .9 }); for (const s of [-A, 0, A]) for (const t of [-1.9, 1.9]) m.bar([s, -.3, t], [s, t < 0 ? 2.5 : 3.1, t], .12); m.mat('plain', seed % 2 ? 'corrugated' : 'plaster', seed % 2 ? jig(T.tin, .8) : CLOTH[seed % 8], { seed, wear: .8 }); m.quad([[-A - .4, 2.5, -2.4], [A + .4, 2.5, -2.4], [A + .4, 3.15, 2.4], [-A - .4, 3.15, 2.4]], [0, 1, -.13], [[0, 0], [A * 2, 0], [A * 2, 5], [0, 5]]); m.quad([[-A - .4, 2.48, -2.4], [-A - .4, 3.13, 2.4], [A + .4, 3.13, 2.4], [A + .4, 2.48, -2.4]], [0, -1, .13], [[0, 0], [0, 5], [A * 2, 5], [A * 2, 0]], .6);
  m.mat('plain', 'bark', T.plank, { seed, wear: .9 }); m.box(0, .7, 0, A - .4, .78, .55, { bottom: true }); if (p.lod < 2) return; for (const s of [-A + .8, 0, A - .8]) m.box(s, -.1, 0, .06, .7, .4); if (p.lod > 2) { const r = rng(seed); for (let i = 0; i < n * 3; i++) piece(m, 2, (['tub', 'pipe', 'coil', 'sheet'] as Kind[])[i % 4], (g => [g[0], p.y + .79, g[1]])(p.w((r() - .5) * (A * 2 - 1.4), (r() - .5) * .7)), { yaw: r() * 6, pitch: 0, roll: 0 }, seed * 9 + i, .34); p.f(); } for (let i = 0; i < n; i++) { const s = -A + 1.2 + i * 2 * (A - 1.2) / (n - 1), e = i % 2 ? 1 : -1; if (p.m.far) speck(p.at(s, e * 1), seed + i, RAG); else merc(p.at(s, e * 1, e > 0 ? 0 : Math.PI), seed * 7 + i, i % 3 ? RAG : CLOTH[(seed + i) % 8]); }
}
/** 过秤的地方：磅秤、票房、招牌、排队的人 */
function scale(S: Site, s: number, t: number, da: number, seed: number, txt: string, n: number) {
  const c = Math.cos(da), q = Math.sin(da), at = (a: number, b: number): P => [s + a * c - b * q, t + a * q + b * c]; S.put(...at(0, 0), da, 4, 1, p => { weigh(p, seed); }); S.put(...at(5.5, 3), da, 7, 0, p => { const m = p.f(); can(m, p.lod, 0, 0, 0, 3.03, [YEL, mx(vaultBlue, rust, .3), mx(rust, graphite, .2)][seed % 3], seed); board(p, txt, 0, 2.7, -.8, 1.05, mx(graphite, soil, .3), CHALK); }); for (let i = 0; i < n; i++) S.put(...at(-2.4 - i * 1.25, .5 + Math.sin(i * .8) * .7), da + HP, 1, 2, p => i % 4 === 3 ? (p.m.far ? speck(p, i) : (merc(p, seed + i, CLOTH[i % 8]), barrow(p.at(0, 1.1), i))) : porter(p, seed * 3 + i));
}
/** 山脚的院子：把同一种东西堆在一起 */
const sorted = (S: Site, l: [number, number, number, number][], seed: number) => l.forEach(([s, t, R, k], i) => S.put(s, t, seed + i * 1.3, R + 1, 0, p => heap(p, R, R * (.36 + i % 3 * .05), seed * 9 + i, { kinds: SORT[k], n: Math.round(R * 5.5) })));

/** 东垃圾山：报废的车、梁、机柜。最大的一座，机器也最多，压块厂和冶炼厂的料都从这里来 */
function dongshan(q: Rig) {
  const { S, m, r } = q, C = mx(mx(rust, soil, .5), asphalt, .25), RD = roadOf(m, 'd_dong'), K: Kind[][] = [['car', 'car', 'sheet'], ['beam', 'frame', 'pipe'], ['sheet', 'cabinet', 'sheet'], ['car', 'frame', 'beam', 'tyre'], ['tyre', 'drum', 'sheet'], ['car', 'cabinet', 'coil']];
  skin(q, 950, K, C); litter(q, 560, K); for (const [i, w] of [1.2, 1.44, 1.72, 2.2, 2.46, 2.8, .75, .4, 3.3].entries()) tongue(q, w, 58 - i % 3 * 7, 62 + i % 4 * 14, 11 + i, K[i % 6], jig(C, .85 + i % 3 * .12));
  // 山顶：倒车的平台、抓料机、排着队的车
  for (const [s, t, a, k] of [[-190, 60, 2.6, 1], [-60, 90, 1.7, 2], [110, 60, 1.1, 3], [-250, -40, 3.4, 4]] as const) S.put(s, t, 0, 11, 1, p => grab(p, { slew: a, seed: k, c: k % 2 ? YEL : GRAB })); for (const [s, t, R] of [[-176, 78, 11], [-44, 108, 10], [126, 78, 12], [-262, -24, 10], [20, -60, 14], [190, -40, 11]]) S.put(s, t, r() * 6, R + 1, 0, p => heap(p, R, R * .42, 200 + R * 7 + (s & 31), { kinds: K[R % 6], c: C, n: R * 7 }));
  trucks(q, [[.06, 1], [.17, 0], [.3, 1], [.42, 0], [.55, 1], [.67, 0], [.9, 1], [.94, 1], [.98, 1]], 300); S.put(-90, 10, .3, 13, 0, p => barrack(p, 9, 47, .4)); S.put(-60, 30, 0, 3, 0, p => flag(p, 9, mx(rust, graphite, .2), CHALK));
  for (const [i, [a, b, h]] of ([[1.95, 2.3, 44], [2.5, 2.9, 52], [1.35, 1.6, 40]] as const).entries()) trail(q, zigzag(m, a, b, h, 3 + i % 2), 16, 700 + i * 40);
  crowd(S, [[...down(m, 1.5, 20), 9, 26], [...down(m, 1.85, 32), 12, 30], [...down(m, 2.35, 14), 12, 28], [...down(m, 2.7, 40), 8, 24], [...down(m, 2.15, 50), 9, 22], [...down(m, 1.1, 12), 7, 24]], 141, RAG);
  // 山脚：分拣场、过秤、来拉料的车
  S.area([[-250, 470], [-40, 440], [60, 470], [40, 560], [-120, 600], [-280, 570]], mx(CINDER, TRACK, .4), .6); S.street([[-120, 480], [-20, 498], [60, 480], [150, 440]], 3.4, RoadCls.Dirt); S.street([[-120, 500], [-220, 520], [-330, 500], [-430, 430]], 3.2, RoadCls.Dirt); sorted(S, [[-205, 486, 8, 5], [-182, 540, 10, 5], [-150, 560, 7, 2], [-70, 556, 9, 2], [-30, 530, 8, 1], [18, 520, 9, 0], [44, 498, 6, 4], [-250, 538, 9, 1], [-6, 556, 7, 3]], 151);
  for (const [i, [s, t, a]] of ([[-96, 528, .1], [-60, 520, -.05], [-216, 552, .3], [6, 494, -.2], [-262, 500, .5]] as const).entries()) S.put(s, t, a, 7, 1, p => bench(p, 21 + i, 4 + i % 3)); scale(S, -150, 508, .1, 5, '过秤', 14); for (const [i, [s, t, a]] of ([[-170, 582, .2], [-184, 590, .22], [-198, 597, .24], [-92, 590, 3.3], [30, 540, 1.7]] as const).entries()) S.put(s, t, a, 6, 1, p => i % 2 ? haul(p, 340 + i, i > 2) : truck(p, { kind: 'cargo', c: [YEL, mx(vaultBlue, rust, .4), mx(rust, graphite, .2)][i % 3], load: 'canvas', seed: 480 + i })); for (let i = 0; i < 6; i++) S.put(-300 + i % 3 * 9, 540 + (i / 3 | 0) * 11, .3, 5, 0, p => bales(p, 5, 3, 2 + i % 3, 160 + i)); for (const [s, t] of [[-130, 536], [-40, 556], [-230, 510], [20, 548]]) S.put(s, t, 0, 1.4, 2, p => fire(p, true, true, s & 7)); for (let i = 0; i < 6; i++) S.put(-120 - i * 6, 616 + i % 2 * 2, Math.PI + .1, 3, 1, p => awning(p, { w: 2.1, seed: 170 + i, ware: (['food', 'water', 'tool', 'cloth', 'sack', 'scrap'] as const)[i], lit: .5, man: true }));
  crowd(S, [[-140, 530, 16, 34], [-20, 530, 10, 26], [-240, 530, 9, 24]], 143, RAG); for (const s of [-226, -120, -10]) S.put(s, 574, 0, 1, 1, p => lampPost(p, 7, true)); poles(S, RD.slice(0, 4), 7.5, 44); laundries(S, [[-340, 560], [-80, 640]], 3);
  clutter(S, [-280, 456, 70, 600], 120, 77, [RD, [[-120, 480], [-20, 498], [60, 480], [150, 440]], [[-120, 500], [-220, 520], [-330, 500]]], (s, t) => hill(m, s, t) < .5);
  // 山脚的窝棚：贴着坡脚一溜，越靠路越密
  shanty(S, [-600, 380, 260, 720], 560, 61, [[...RD], [[-120, 480], [-20, 498], [60, 480], [150, 440]], [[-120, 500], [-220, 520], [-330, 500], [-430, 430]]], [[-140, 530, 74], [-230, 530, 50], [-10, 520, 52], [-184, 590, 24], [-290, 545, 22], [-134, 616, 26], [-92, 590, 10]], (s, t) => hill(m, s, t) < .6 && toLine(RD, s, t) < 230, .5); for (let i = 0; i < 5; i++) cubes(S, -390 + i * 24, 548 - i * 7, 2 + i % 3, 1 + i % 3, 70 + i, -.25 + i * .06);
}
/** 晾衣绳 */
const laundries = (S: Site, l: P[], n: number) => l.forEach(([s, t], j) => { for (let i = 0; i < n; i++) S.put(s + i * 9, t + i % 2 * 4, .2 * i, 4, 2, p => laundry(p, 6, j * 9 + i)); });

/** 东南垃圾山：拆楼的混凝土块、断梁、水泥管。没什么油水，来的人用锤子砸开水泥抽里面的钢筋 */
function dongnan(q: Rig) {
  const { S, m, r } = q, C = mx(mx(concrete, sand, .4), soil, .25, .9), RD = roadOf(m, 'd_dongnan'), K: Kind[][] = [['slab', 'slab', 'beam'], ['slab', 'pipe', 'slab'], ['slab', 'slab', 'sheet'], ['pipe', 'pipe', 'frame'], ['slab', 'cabinet', 'tub']];
  skin(q, 520, K, C); litter(q, 290, K); for (const [i, w] of [3, 3.3, 3.62, 2.6, 2.2, 4.1].entries()) tongue(q, w, 38 - i % 3 * 5, 48 + i % 3 * 14, 31 + i, K[i % 3], jig(C, .9 + i % 3 * .1)); for (const [s, t, R] of [[60, 40, 12], [140, -30, 11], [-40, -20, 13]]) S.put(s, t, r() * 6, R + 1, 0, p => heap(p, R, R * .4, 230 + R, { kinds: K[R % 3], c: C, n: R * 7 })); S.put(20, 70, 0, 11, 1, p => grab(p, { slew: 2.4, seed: 21, c: mx(alloy, rust, .5) })); trucks(q, [[.12, 1], [.36, 0], [.62, 1], [.93, 1]], 360);
  // 整块的楼板、水泥管、断柱，滚到坡脚
  for (let i = 0; i < 34; i++) { const [s, t] = down(m, 1.9 + r() * 2.6, .5 + r() * 7); S.put(s, t, r() * 6.28, 5, 0, p => { const k = 2 + r() * 1.6; piece(p.f(), p.lod, i % 3 ? 'slab' : 'pipe', [p.x, p.y - .3, p.z], { yaw: p.a, pitch: (i % 5 - 2) * .12, roll: (i % 3 - 1) * .15 }, 900 + i, k); }); }
  trail(q, zigzag(m, 2.75, 3.2, 30, 3), 13, 820); trail(q, zigzag(m, 3.75, 4.05, 26, 2), 8, 860); crowd(S, [[...down(m, 3.1, 10), 10, 24], [...down(m, 3.5, 20), 8, 24], [...down(m, 2.5, 8), 7, 22]], 161, RAG);
  // 抽钢筋的院子：砸碎的料堆成小丘，钢筋一捆一捆码着
  S.area([[-560, -110], [-470, -130], [-436, 0], [-470, 90], [-570, 70]], mx(C, TRACK, .4), .6); S.street([[-460, -60], [-500, 20], [-540, 120]], 3, RoadCls.Dirt); sorted(S, [[-478, -96, 7, 2], [-540, -70, 8, 2], [-552, 34, 6, 2]], 163); for (const [s, t, R, H] of [[-484, 40, 8, 3.6], [-520, 60, 6, 2.6], [-470, 74, 9, 3.4], [-556, -20, 5, 2.4]]) S.put(s, t, 0, R + 1, 0, p => pile(p, R, H, mx(concrete, sand, .3, .95), 41 + R, .9)); for (let i = 0; i < 7; i++) S.put(-532 + i % 4 * 7, -36 + (i >> 2) * 5, .1, 4, 1, p => { const g = p.f(), n = p.lod > 2 && !p.m.far ? 9 : 2; g.mat('metal', 'rust', jig(T.rust, .9 + i % 3 * .15), { seed: i, wear: 1 }); for (let j = 0; j < n; j++) g.bar([-3 + j % 3 * .12, .1 + (j % 4) * .1, (j - (n - 1) / 2) * (1.1 / n)], [3 + j % 4 * .15, .1 + (j % 4) * .1, (j - (n - 1) / 2) * (1.1 / n)], n > 2 ? .06 : .4, n > 2 ? .06 : .3); });
  for (const [i, [s, t, a]] of ([[-506, -84, .1], [-500, 84, .4]] as const).entries()) S.put(s, t, a, 7, 1, p => bench(p, 41 + i, 4)); scale(S, -524, -8, -1.4, 8, '收废铁', 9); S.put(-476, -20, .4, 10, 0, p => trommel(p, 61)); S.put(-560, 86, 1.3, 6, 1, p => haul(p, 371, true)); crowd(S, [[-500, 10, 15, 40], [-476, 60, 7, 12]], 165, RAG); for (const [s, t] of [[-510, 32], [-534, -56]]) S.put(s, t, 0, 1.4, 2, p => fire(p, true, true, s & 7)); S.put(-512, -46, 0, 1, 1, p => lampPost(p, 7, true)); poles(S, RD.slice(1), 7.2, 46);
  clutter(S, [-570, -130, -436, 90], 70, 78, [RD, [[-460, -60], [-500, 20], [-540, 120]]], (s, t) => hill(m, s, t) < .5);
  shanty(S, [-760, -330, -400, 300], 330, 67, [RD, [[-460, -60], [-500, 20], [-540, 120]]], [[-505, -20, 78], [-500, 70, 40], [-540, -70, 24]], (s, t) => hill(m, s, t) < .6, .45);
}
/** 北垃圾山：炉渣和灰，夹着塑料和破布。冒着热气的新渣倒在南坡，捡煤核的多是老人和孩子 */
function beishan(q: Rig) {
  const { S, m, r } = q, C = mx(graphite, soil, .35, .85), RD = roadOf(m, 'd_bei'), K: Kind[][] = [['tub', 'tub', 'coil'], ['tyre', 'tub', 'sheet'], ['drum', 'tub', 'pipe'], ['tub', 'coil', 'tyre'], ['sheet', 'drum', 'coil']]; skin(q, 560, K, C); litter(q, 310, K);
  // 倒渣的坡：一道一道黑色的渣舌头，几乎没有大件
  for (const [i, w] of [1.9, 2.15, 2.4, 2.66, 1.62, 3, 1.3].entries()) { const [s0, t0] = down(m, w, 42 - i % 3 * 5), L = Math.hypot(s0, t0); for (let j = 0; j < 8; j++) { const R = 6 + j * .9 + r() * 2, s = s0 + s0 / L * j * 8 + (r() - .5) * 5, t = t0 + t0 / L * j * 8 + (r() - .5) * 5; S.put(s, t, r() * 6, R + 1, 0, p => pile(p, R, 1.5 + r(), jig(mx(graphite, [soil, rust, concrete][i % 3], .18), .7 + j % 3 * .12), i * 11 + j)); S.spot(s, t, R + 3, jig(C, .6), .4, .5, i * 8 + j); } }
  trucks(q, [[.1, 1], [.33, 0], [.58, 1], [.9, 1], [.95, 1]], 380); S.put(150, -10, .2, 13, 0, p => barrack(p, 8, 57, .4)); S.put(60, 60, 0, 11, 1, p => grab(p, { slew: 1.2, seed: 31, c: YEL })); trail(q, zigzag(m, 2.1, 2.55, 34, 3), 14, 900); trail(q, zigzag(m, 1.4, 1.75, 28, 3), 10, 930);
  crowd(S, [[...down(m, 2, 10), 14, 26], [...down(m, 2.5, 22), 9, 22], [...down(m, 1.55, 8), 10, 24], [...down(m, 2.8, 6), 8, 22]], 171, RAG);
  // 山脚：洗塑料的池子、按颜色堆的塑料、压块
  const [a, b] = [-556, 292]; S.area([[a - 110, b - 60], [a + 90, b - 40], [a + 110, b + 60], [a - 60, b + 80], [a - 130, b + 30]], mx(CINDER, soil, .4), .62); S.street([[-604, 40], [-640, 150], [a - 20, b], [a + 90, b + 30]], 3.2, RoadCls.Dirt); for (let i = 0; i < 6; i++) S.put(a - 84 + i * 26, b + 44 + i % 2 * 10, i, 8, 0, p => heap(p, 6 + i % 3, 2.8 + i % 3 * .5, 720 + i, { kinds: ['tub', 'tub', 'drum'], c: jig(mx(PLASTIC[i], soil, .55), .8), n: 46 }));
  for (let i = 0; i < 3; i++) S.put(a + 6 + i * 15, b - 26, .05, 8, 0, p => { const g = p.f(); g.mat('plain', 'concrete_worn', T.conc, { seed: i, wear: .9 }); for (const e of [-1, 1]) { g.box(e * 6, -.4, 0, .25, 1, 4.2); g.box(0, -.4, e * 4, 6, 1, .25); } g.mat('plain', 'asphalt', mx(graphite, [vaultBlue, soil, MC.olive][i], .3, .8), { wear: .1 }); g.flat(-5.8, -3.8, 5.8, 3.8, .7); if (p.lod > 2 && !p.m.far) { const k = rng(i + 5); for (let j = 0; j < 22; j++) piece(g, 2, 'tub', (w => [w[0], p.y + .6, w[1]])(p.w((k() - .5) * 11, (k() - .5) * 7)), { yaw: k() * 6, pitch: k(), roll: k() * 2 }, j + i * 30, .8); } });
  S.put(a - 60, b - 10, .3, 10, 0, p => trommel(p, 71)); S.put(a - 42, b - 24, -.4, 16, 0, p => belt(p, 22, 7, 72, true, 1.2, mx(PLASTIC[1], soil, .4))); for (let i = 0; i < 5; i++) S.put(a - 104 + i * 9, b + 20, .1, 5, 0, p => bales(p, 4, 3, 2 + i % 3, 190 + i, PLASTIC[i])); for (const [i, [s, t]] of ([[a + 60, b + 16], [a - 14, b + 24]] as const).entries()) S.put(s, t, .1 + i * .2, 7, 1, p => bench(p, 61 + i, 5)); scale(S, a + 74, b - 12, .2, 11, '煤核', 11); for (const [s, t] of [[a, b + 14], [a + 44, b + 34], [a - 76, b + 6]]) S.put(s, t, 0, 1.4, 2, p => fire(p, true, true, s & 7)); crowd(S, [[a, b + 10, 18, 46], [a + 60, b, 8, 20]], 173, RAG); S.put(a + 20, b + 8, 0, 1, 1, p => lampPost(p, 7, true)); S.put(a - 100, b - 10, .4, 6, 1, p => truck(p, { kind: 'cargo', c: mx(vaultBlue, rust, .4), load: 'canvas', seed: 490 }));
  clutter(S, [a - 120, b - 60, a + 100, b + 76], 85, 79, [RD, [[-604, 40], [-640, 150], [a - 20, b], [a + 90, b + 30]]], (s, t) => hill(m, s, t) < .5);
  shanty(S, [-900, -170, -330, 560], 330, 73, [RD, [[-604, 40], [-640, 150], [a - 20, b], [a + 90, b + 30]]], [[a, b, 92], [a - 80, b + 10, 56], [a + 70, b + 20, 50]], (s, t) => hill(m, s, t) < .6 && Math.min(toLine(RD, s, t), Math.hypot(s - a, t - b) - 60) < 150, .45); poles(S, RD.slice(-3), 7.2, 46);
}
const MAKE: Record<string, (q: Rig) => void> = { dongshan, dongnan, beishan };
/** 三座山的轮廓外扩一圈，把山脚的院子和窝棚一起包进来 */
const around = (m: Mine): P[] => Array.from({ length: 26 }, (_, i) => { const w = i / 26 * 6.28318, c = Math.cos(w), q = Math.sin(w), [s, t] = down(m, w, .3), R = Math.hypot(s, t) + (m.id === 'dongshan' ? q > 0 ? 170 : 30 : c < -.3 ? 190 : 40), x = Math.cos(m.r), z = Math.sin(m.r); return [m.x + (c * x - q * z) * R, m.z + (c * z + q * x) * R]; });
/** 山脚一圈踩实的灰土，把山和外面的院子连起来，不留草缝 */
function apron(S: Site, m: Mine) { const c = m.look === 'rust' ? mx(mx(rust, soil, .5), TRACK, .6) : m.look === 'pale' ? mx(DUST, TRACK, .5) : mx(CINDER, TRACK, .4), n = Math.round((m.a + m.b) * 3.14 / 34); for (let i = 0; i < n; i++) { const w = i / n * 6.283, [s, t] = down(m, w, 1), L = Math.hypot(s, t), d = 14 + 12 * noise2(i * .7, m.seed, 61); S.spot(s + s / L * d, t + t / L * d, 30 + i % 4 * 4, jig(c, .94 + i % 3 * .05), .5, .4, m.seed * 50 + i); } }
export const tips: Place[] = TIPS.map(m => place('lj:' + m.id, around(m), [], (_, e: Era) => { const S = new Site(e, [m.x, m.z], m.r); dress(S, m); apron(S, m); MAKE[m.id]({ S, m, r: rng(m.seed * 97) }); }));

/** 出城的路边：等着搭车的、歇脚的、摆茶摊的，路两边零零散散的窝棚 */
const WAYS: [string, [number, number, number][]][] = [['d_bei', [[.2, 1, 5], [.36, -1, 7], [.52, 1, 6], [.68, -1, 8], [.84, 1, 7]]], ['d_dongnan', [[.22, 1, 6], [.45, -1, 5], [.7, 1, 7]]], ['d_nan', [[.2, 1, 6], [.4, -1, 7], [.6, 1, 8]]]];
export const ways: Place[] = WAYS.map(([id, at], j) => { const l = LINES.find(q => q.id === id)!.pts, len = l.slice(1).map((v, i) => Math.hypot(v[0] - l[i][0], v[1] - l[i][1])), L = len.reduce((a, b) => a + b, 0), pos = (u: number): [P, number] => { let d = u * L, i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++]; const f = d / len[i]; return [[mix(l[i][0], l[i + 1][0], f), mix(l[i][1], l[i + 1][1], f)], Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0])]; }, [mid] = pos(.5);
  const poly: P[] = Array.from({ length: 10 }, (_, i) => { const w = i / 10 * 6.283; return [mid[0] + Math.cos(w) * 20, mid[1] + Math.sin(w) * 20]; });
  return place('lj:way' + j, poly, [], (_, e: Era) => { const r = rng(j * 77 + 9); for (const [k, [u, side, n]] of at.entries()) { const [o, a] = pos(u), S = new Site(e, o, side > 0 ? a : a + Math.PI), sd = j * 100 + k * 10; if (![[-34, 6], [68, 6], [-34, 40], [68, 40]].every(([x, y]) => weightAt(...S.w(x, y)) > .995)) continue; // 出了规划地形的地方不盖房子
      S.spot(6, 14, 22, mx(TRACK, DUST, .4), .5, .5, sd);
    for (let i = 0; i < n; i++) row(S, -26 + i * 9.5 + r() * 3, 15 + (i % 3) * 7 + r() * 3, 3.4 + r() * 2.6, 1.8 + r(), 1, 5000 + sd + i, (r() - .5) * .5, .5); S.put(2, 7.5, Math.PI, 3, 1, p => awning(p, { w: 2.4, seed: sd, ware: k % 2 ? 'water' : 'food', lit: .6, man: true })); S.put(8, 8, .4, 1.4, 2, p => fire(p, true, true, sd)); S.put(-9, 8, r() * 6, 3, 1, p => junk(p, 2.6, sd)); S.put(15, 8, .1, 3, 2, p => woodpile(p, 3, 1, sd)); if (k % 2) S.put(-16, 7, .1, 5, 1, p => haul(p, sd, false)); else S.put(-14, 7, .3, 3, 1, p => beast(p, { seed: sd, load: true })); if (k % 3 === 1) S.put(24, 9, 0, 6, 0, p => tent(p, { w: 3, d: 4, seed: sd, lit: .5 })); if (k % 3 === 2) S.put(24, 9, .3, 3, 1, p => { const g = p.f(); for (let i = 0; i < 7; i++) oil(g, i % 4 * .8 - 1.2, (i >> 2) * .8, [T.rust, T.blue, T.olive][i % 3], i); }); S.put(32, 7, Math.PI, 2, 1, p => booth(p, { c: BOOTH[k % 3], seed: sd, lit: true })); S.put(-3, 9, 0, 1, 1, p => lampPost(p, 6, true)); for (let i = 0; i < 5; i++) S.put(-20 + r() * 44, 3 + r() * 6, r() * 6.28, 1, 2, p => i % 2 ? porter(p, sd + i) : merc(p, sd + i, CLOTH[(k + i) % 8])); }
    for (let i = 0; i < Math.round(L / 60); i++) { const [o, a] = pos((i + r() * .9) / Math.round(L / 60)), S = new Site(e, o, a), out = r() < .4; if (weightAt(...o) < .995) continue; S.put(0, (r() - .5) * 5, out ? HP : -HP, 1, 2, p => out ? merc(p, 5200 + i, RAG) : porter(p, 5300 + i)); if (i % 5 === 2) S.put(4, 2 * (i % 2 ? 1 : -1), i % 2 ? 0 : Math.PI, 6, 1, p => haul(p, 5400 + i, i % 2 > 0)); }
  }); });
const BOOTH: RGB[] = [mx(vaultBlue, rust, .3), mx(ceramic, rust, .3, .9), mx(rust, soil, .3)]; void alloy; void razor;
