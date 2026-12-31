// 地面图层：把街坊、道路、屋顶、农田画进地块贴图。颜色是 sRGB 反照率，与建筑网格的底色、屋顶色同源。
// 远处按颜色分批填充，同色街坊合成一条路径，一个地块几十次填充就够。
import { walks } from './park.ts';
import { EDGE, reaches } from './reach.ts';
import type { GroundOverlay } from '../../../contracts/world.ts';
import { clamp, mix, noise2, rng } from '../../shared/noise.ts';
import { M, Use, tarred, type Bld, type Block, type RGB, type Street, clip } from './city.ts';
import type { Area, Built, Place } from './kit.ts';
import { sweep } from './mem.ts';
import { TURF, APRON, C as MC, COURT, EARTH, mx as blend } from './pal.ts';
import { Batch, DRY, GREEN, HIVE, PAVE, RUB, css, line, strokes, type Pic, type View } from './paper.ts';
import { bbox, hitBox, inside, offsetLine, type Box, type P } from './poly.ts';
import type { Recs } from './recs.ts';
import { RoadCls, THIN, Z, isBuilt } from './site.ts';
import { SITES } from './sites/index.ts';
import { town, type Town } from './town.ts';

type Ctx = Pic;
const { asphalt, concrete, rust, alloy, soil } = MC, mix3 = blend;
const ROAD: Record<number, RGB> = { [RoadCls.Exp]: blend(asphalt, concrete, .45), [RoadCls.Art]: blend(asphalt, concrete, .2), [RoadCls.St]: blend(asphalt, concrete, .15), [RoadCls.Lane]: blend(asphalt, concrete, .22), [RoadCls.Hwy]: blend(asphalt, concrete, .25), [RoadCls.Dirt]: EARTH, [RoadCls.New]: blend(concrete, alloy, .3), [RoadCls.Rail]: blend(EARTH, asphalt, .4) };
/** 作物：麦黄、青苗、菜地、翻耕、休耕 */
const CROP: RGB[] = [blend(MC.olive, MC.alloy, 0, .9), blend(MC.olive, MC.alloy, 0, 1.01), blend(MC.olive, MC.alloy, 0, .78), blend(MC.olive, MC.alloy, 0, 1.08), blend(MC.olive, MC.alloy, 0, .87), blend(MC.straw, MC.alloy, 0, .81), blend(MC.soil, MC.asphalt, .3, .94), blend(MC.canvas, MC.asphalt, .5, .84), blend(MC.olive, MC.alloy, 0, .97)];
/** 城缘程度：越靠近平整区边界，草木越多、颜色越透，城区不会在某条线上突然断掉 */
const rim = (T: Town, c: P) => 1 - T.s.dense(c[0], c[1]);
/** 把多边形的直边直角磨成不规则的边：沿边加点，按噪声推拉，角收圆。grow 是整体外扩的米数 */
function soft(p: P[], grow: number, amp: number, step: number, round = 0): P[] {
  let cx = 0, cz = 0; for (const q of p) cx += q[0] / p.length, cz += q[1] / p.length; const o: P[] = []; let R = 0; for (const q of p) R += Math.hypot(q[0] - cx, q[1] - cz) / p.length;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step))); for (let k = 0; k < n; k++) { const x = mix(a[0], b[0], k / n), z = mix(a[1], b[1], k / n), d = Math.hypot(x - cx, z - cz) || 1, e = mix(d, Math.min(d, R * .86), round) + grow + amp * (noise2(x / (step * 1.7), z / (step * 1.7), 77) + .6 * noise2(x / (step * .6), z / (step * .6), 78)); o.push([cx + (x - cx) / d * e, cz + (z - cz) / d * e]); } } return o;
}
/** 城缘的一格：建成密度往外降到零，画成一片片大小不一的房前屋后，不画整块多边形 */
function fringe(T: Town, B: Batch, c: { p: P[]; seed: number }, col: (x: number, z: number) => RGB, px: number) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of c.p) x0 = Math.min(x0, x), z0 = Math.min(z0, z), x1 = Math.max(x1, x), z1 = Math.max(z1, z); const s = Math.max(110, 2.2 / px), r = rng(c.seed);
  for (let x = x0 - s; x < x1 + s; x += s) for (let z = z0 - s; z < z1 + s; z += s) { const u = x + r() * s, v = z + r() * s, k = T.s.dense(u, v), t = r(), q = r(); if (t > k * 1.25 || !inside(c.p, clamp(u, x0 + 1, x1 - 1), clamp(v, z0 + 1, z1 - 1)) && t > k * .6) continue; const R = s * (.45 + .5 * k) * (.7 + .6 * q), a0 = q * 6.3, o: P[] = []; for (let i = 0; i < 7; i++) { const a = a0 + i * .898, d = R * (.62 + .55 * r()); o.push([u + Math.cos(a) * d, v + Math.sin(a) * d * .8]); } B.poly(o, col(u, v), .35 + .5 * k); }
}
/** 住宅、办公街坊的院内地面：老化的铺面混着沙土，和 roads.ts 的 slab、glsl.ts 的院内地面同一个平均色，拉近时不变色 */
const YARD: RGB = mix3(blend(PAVE, MC.sand, .2, .97), EARTH, .3);
/** 地面长草的程度 */
const turf = (T: Town, b: Block) => Math.max(b.wild, T.s.turf?.(b.c[0], b.c[1]) ?? 0);
/** 清泉市新城的地面：整块街区是一片公园，草地、林子、水面和弯弯的白色步道 */
function garden(g: Ctx, B: Batch, p: P[], c: P, seed: number, px: number) {
  B.poly(p, blend(MC.olive, MC.straw, .13, .96), .97); if (px < .004) return; const r = rng(seed * 57 + 5), b = bbox(p), at = (): P => { for (let i = 0; i < 12; i++) { const q: P = [mix(b.x0, b.x1, r()), mix(b.z0, b.z1, r())]; if (inside(p, q[0], q[1])) return q; } return c; }, blob = (q: P, R: number): P[] => { const a = r() * 6.28, k = r() * 6.28; return Array.from({ length: 16 }, (_, i) => { const t = i / 16 * 6.283, d = R * (1 + .3 * Math.sin(2 * t + a) + .16 * Math.sin(3 * t + k)); return [q[0] + Math.cos(t) * d, q[1] + Math.sin(t) * d * .7] as P; }); };
  for (let i = 0; i < 9; i++) B.poly(blob(at(), 60 + 90 * r()), LEAVES[1], .55); for (let i = 0; i < 3; i++) B.poly(blob(at(), 45 + 60 * r()), blend(MC.vaultBlue, MC.graphite, .35, .8), .95); B.flush(g); if (px < .02) return;
  strokes(g, walks(p, c, seed), 5, css(blend(MC.ceramic, MC.sand, .2), .9));
}
/** 街坊的整体颜色：屋顶、路面、草木按比例混合。远处只看得到它 */
function tone(T: Town, b: Block): RGB {
  if (T.s.fresh && garden2(b.z)) return mix3(TURF, NEAT, b.use === Use.Park ? .08 : b.use === Use.Plaza ? .7 : .24 + .16 * ((b.seed & 63) / 63));
  const r = rng(b.seed ^ 0x3c), t = r(), v = .9 + .2 * r(); let c: RGB = b.z === Z.Industry ? mix3(blend(alloy, concrete, .4, .85), blend(rust, alloy, .6, .75), t) : b.z === Z.Core || b.z === Z.Mega || b.z === Z.Mega4 ? mix3(blend(alloy, asphalt, .55), blend(concrete, asphalt, .35), t) : b.z === Z.Blast ? blend(concrete, soil, .4, .8) : mix3(YARD, blend(concrete, asphalt, .3), .3 + .3 * t);
  if (b.use === Use.Rubble) c = RUB; else if (b.use === Use.Plaza) c = PAVE; c = mix3(c, mix3(GREEN, DRY, .25 + .3 * t), clamp(b.use === Use.Park ? .85 : turf(T, b) * .95 - .1 + .7 * rim(T, b.c))); if (T.s.turf && b.use < Use.Field) c = mix3(c, LEAVES[1], clamp(.3 + b.wild * .62)); /* 树冠已经小得画不出来，合进底色 */ const h = T.carpet(b.c[0], b.c[1]); if (h > 0) c = mix3(c, HIVE, h * .75); return [c[0] * v, c[1] * v, c[2] * v];
}
/** 战前四环以外的花园街坊 */
const garden2 = (z: Z) => z > Z.Mega4 && z !== Z.Industry && z !== Z.Blast;
const zoneTone = (z: Z, w: number): RGB => // 与街坊颜色同源
  mix3(z === Z.Industry ? blend(alloy, asphalt, .4) : z === Z.Blast ? blend(concrete, soil, .4, .8) : z <= Z.Mega4 ? blend(alloy, asphalt, .5) : blend(concrete, asphalt, .35), GREEN, clamp(w * .95 - .12));

const zoneTone2 = (T: Town, z: Z, w: number): RGB => T.s.fresh && garden2(z) ? mix3(TURF, NEAT, .26) : zoneTone(z, w);

/** 农田：地块按道路方向再切成条，各条作物不同；近处画垄沟 */
function field(T: Town, g: Ctx, B: Batch, b: Block, px: number, ch: number) {
  const r = rng(b.seed ^ 0x91), box = b.b, a = Math.atan2(b.curb[1][1] - b.curb[0][1], b.curb[1][0] - b.curb[0][0]), base = CROP[Math.floor(r() * CROP.length)], farm = T.s.farm(b.c[0], b.c[1], ch); if (farm === 'none') return;
  if (farm === 'idle') { const t = r(); B.poly(b.curb, mix3(blend(MC.olive, MC.alloy, 0, .88), blend(MC.olive, MC.sand, .3, .84), t), px < .1 ? .22 : .5); if (px > .06) { B.flush(g); g.beginPath(); line(g, [...b.curb, b.curb[0]]); g.lineWidth = 2.6; g.strokeStyle = css(blend(MC.olive, MC.alloy, 0, .63), .8); g.stroke(); } return; } // 荒掉的旧田：只剩田埂和灌木带
  if (px < .03) { B.poly(b.curb, base); return; }
  g.save(); g.beginPath(); g.moveTo(b.curb[0][0], b.curb[0][1]); for (const p of b.curb) g.lineTo(p[0], p[1]); g.clip(); g.translate(b.c[0], b.c[1]); g.rotate(a); const R = Math.hypot(box.x1 - box.x0, box.z1 - box.z0) / 2 + 4;
  for (let y = -R; y < R;) { const w = 14 + r() * 46, c = r() < .6 ? base : CROP[Math.floor(r() * CROP.length)], v = .93 + r() * .14; g.fillStyle = css([c[0] * v, c[1] * v, c[2] * v]); g.fillRect(-R, y, R * 2, w + .3);
    if (px > .35) { const s = px > 1.2 ? .9 : 2.7; g.beginPath(); for (let k = y + s / 2; k < y + w; k += s) { g.moveTo(-R, k); g.lineTo(R, k); } g.lineWidth = s * .42; g.strokeStyle = css([c[0] * .62, c[1] * .64, c[2] * .6], .5); g.stroke(); }
    y += w; g.fillStyle = css(blend(MC.olive, MC.rust, .25, 1.07)); if (px > .1) { g.fillRect(-R, y - .7, R * 2, 1.4); } }
  g.restore();
}
/** 城外的荒村：宅地边界早就模糊了，草、灌丛、露土和塌掉的院墙基混在一起，还看得出几块旧菜地 */
function hamlet(B: Batch, b: Block, px: number, k0 = 1) {
  const r = rng(b.seed ^ 0x1b), w = b.b.x1 - b.b.x0, h = b.b.z1 - b.b.z0; for (const [g, a] of px > .05 ? [[4, .1], [-4, .14], [-11, .2]] : [[-3, .34]]) B.poly(soft(b.curb, g, 9, 22, .35), mix3(DRY, EARTH, .42), a * k0); if (px < .05) return;
  const n = Math.min(160, Math.round(w * h / 300)); for (let i = 0; i < n; i++) { const x = b.b.x0 + w * r(), z = b.b.z0 + h * r(), t = r(), k = r() * 6.3, s = 1.6 + r() * r() * 9, e = .5 + r() * .5; if (!inside(b.curb, x, z) || s * px < .5) continue; const q: P[] = [];
    if (t < .1) { const u = 5 + r() * 7, v = 3.5 + r() * 5, C = Math.cos(k), S = Math.sin(k); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.push([x + C * i * u - S * j * v, z + S * i * u + C * j * v]); B.poly(q, mix3(EARTH, GREEN, .35 + .3 * r()), .4); continue; }
    for (let j = 0; j < 11; j++) { const a = j * .5712, d = s * (.7 + .3 * Math.sin(a * 3 + k) + .16 * Math.sin(a * 5 + t * 40)), u = Math.cos(a) * d, o = Math.sin(a) * d * e; q.push([x + Math.cos(k) * u - Math.sin(k) * o, z + Math.sin(k) * u + Math.cos(k) * o]); } B.poly(q, t < .5 ? mix3(GREEN, MC.olive, r() * .5) : t < .78 ? mix3(DRY, MC.straw, r() * .3) : t < .92 ? EARTH : RUB, .34 + .2 * r()); }
}
function ground(T: Town, g: Ctx, B: Batch, b: Block, px: number, ch: number) {
  if (b.z === Z.Field || b.use === Use.Field) return field(T, g, B, b, px, ch); if (b.use === Use.Wild) return; if (b.use === Use.Wood) { const r = rng(b.seed ^ 0x3c); B.poly(soft(b.curb, 9, 9, 34, .25), mix3(mix3(GREEN, DRY, .2 + .3 * r()), EARTH, .18), px > .07 ? .56 : .7); return; } // 林子长过了旧街道，边是乱的
  if (T.raw(b.c[0], b.c[1], ch)) return; // 裸地，留给地表
  if (T.s.fresh && b.z === Z.Village) { B.poly(b.curb, TURF, .8); return; }
  if (b.z === Z.Village && T.s.dense(b.c[0], b.c[1]) <= (T.s.turf ? .6 : 0)) return hamlet(B, b, px, T.s.turf ? .45 : 1);
  if (b.z === Z.Village) { if (px > .05) B.poly(b.curb, mix3(DRY, blend(MC.canvas, MC.alloy, 0, .72), .4), .55); else B.poly(b.curb, mix3(DRY, GREEN, .5), .6); return; }
  if (1 - rim(T, b.c) < THIN) return hamlet(B, b, px); // 城缘最外面几排：铺面早被草盖住，只剩房前屋后
  if (T.s.solid?.(b.c[0], b.c[1])) { const g = clamp(turf(T, b)), n = b.z !== Z.Industry ? NEAT : T.s.homes?.(b.c[0], b.c[1]) ? COURT : APRON, c = mix3(n, mix3(GREEN, DRY, .22), g * .85); B.poly(b.curb, mix3(n, c, .35), 1); B.poly(b.lot, c, 1); return; } // 有人打扫的街坊：浅色铺地，种草的按草地画
  if (px < .045) { const e = rim(T, b.c); B.poly(e > .12 ? soft(b.curb, -4 * e, 5 + 16 * e, 40, .6 * e) : b.curb, tone(T, b), 1 - e ** .85 * .97); return; }
  if (T.s.buried?.(b.c[0], b.c[1])) { B.poly(soft(b.curb, -6, 12, 18, .4), mix3(RUB, YARD, .5), .3); B.poly(soft(b.curb, -16, 14, 18, .5), RUB, .3); return; } // 半埋在沙里的街坊，边已经看不清
  if (T.s.fresh && b.z !== Z.Industry) { B.poly(b.curb, NEAT); if (b.use !== Use.Plaza) B.poly(b.lot, TURF); return; }
  const w = clamp(turf(T, b) * 1.1 - .1), c = mix3(b.use === Use.Rubble || b.z === Z.Blast ? RUB : b.z === Z.Industry || b.use === Use.Plaza ? PAVE : YARD, mix3(mix3(GREEN, DRY, .4), EARTH, T.s.turf ? .4 - .32 * w : .4), .12 + w * .76), h = T.carpet(b.c[0], b.c[1]); const e = rim(T, b.c), al = 1 - e ** 1.6 * .92; B.poly(b.curb, mix3(blend(MC.alloy, MC.sand, .5, .76), c, .5), al); B.poly(b.lot, h > 0 ? mix3(c, HIVE, h * .7) : mix3(c, GREEN, e * .5), b.use === Use.Park ? .35 : al);
}
/** 理想城一家的铺地 */ const NEAT: RGB = blend(MC.ceramic, MC.alloy, .34, .92);
/** 林子底下：落叶、露土、枯草、苔藓一片一片的，大小不一，边缘互相叠着；树荫浓的地方发暗 */
const FLOOR: [RGB, number][] = [[blend(MC.soil, MC.rust, .22, .82), .5], [EARTH, .42], [blend(MC.olive, MC.straw, .55, .98), .5], [blend(MC.olive, MC.graphite, .35, .62), .5], [blend(MC.olive, MC.vaultBlue, .1, .8), .42], [blend(MC.soil, MC.graphite, .3, .72), .45], [blend(MC.concrete, MC.soil, .45, .72), .34]];
function litter(B: Batch, p: P[], seed: number, v: View) {
  const b = bbox(p), r = rng(seed * 977 + 0x6d), W = b.x1 - b.x0, H = b.z1 - b.z0, n = Math.min(14000, Math.round(W * H / 95)), px = v.pxPerM;
  for (let i = 0; i < n; i++) { const x = b.x0 + W * r(), z = b.z0 + H * r(), s = 1.1 + r() ** 3 * 17, t = r(), k = r() * 6.3, e = .45 + r() * .55, f = r(); if (s * px < .8 || x < v.minX - 20 || x > v.maxX + 20 || z < v.minZ - 20 || z > v.maxZ + 20) continue; const [c, a] = FLOOR[Math.floor((t * .55 + (noise2(x / 46, z / 46, 83) * .5 + .5) * .45) * 6.99)], q: P[] = [], N = s > 5 ? 11 : 7, C = Math.cos(k), S = Math.sin(k); for (let j = 0; j < N; j++) { const w = j / N * 6.283, d = s * (.5 + .7 * ((Math.sin(w * 3 + f * 40) + Math.sin(w * 5 + f * 97)) * .25 + .5)), u = Math.cos(w) * d, o = Math.sin(w) * d * e; q.push([x + u * C - o * S, z + u * S + o * C]); } if (!inside(p, x, z)) continue; B.poly(q, c, a * (s > 8 ? .6 : 1)); }
}
/** 荒城街坊里的树冠：一公里外网格里的树收掉了，由贴图接着画。取数的次序和 roads.ts 的 greenery 一样，每棵都落在真树的位置上 */
const LEAVES: RGB[] = [blend(MC.olive, MC.graphite, .34, .6), blend(MC.olive, MC.graphite, .22, .7), blend(MC.olive, MC.straw, .16, .7)];
function crowns(T: Town, B: Batch, b: Block, v: View) {
  const wood = b.use === Use.Wood, px = v.pxPerM; if (b.use >= Use.Field && !wood || b.z === Z.Village || T.dead || T.s.solid?.(b.c[0], b.c[1]) /* 铺满的街坊近处也没有这些树 */) return; const r = rng(b.seed ^ 0x6d1), A = (b.b.x1 - b.b.x0) * (b.b.z1 - b.b.z0), n = Math.min(wood ? 420 : 130, Math.round(A * (wood ? 1 / 185 : b.use === Use.Park ? 1 / 120 : b.use === Use.Rubble || b.use === Use.Plaza ? 1 / 420 : 1 / 260) * (wood ? 1 : clamp(b.wild * 1.6 + .28, .3, 1.7))));
  for (let i = 0; i < n; i++) { const x = mix(b.b.x0, b.b.x1, r()), z = mix(b.b.z0, b.b.z1, r()), h = wood ? 8 + r() * 11 : 5 + r() * r() * 13, s = r(); r(); const R = h * (.38 + .12 * s); if (R * px < .62 || x < v.minX - R || x > v.maxX + R || z < v.minZ - R || z > v.maxZ + R || noise2(x / 38, z / 38, 19) < (wood ? -.42 : -.15) || !inside(b.curb, x, z) || T.s.river(x, z) < 2 || T.s.lake(x, z) < 1 || T.s.creek(x, z) < 1 || T.s.place(x, z, 1) || T.burnt?.(x, z)) continue; const q: P[] = [], N = R * px > 2 ? 8 : R * px > 1.1 ? 6 : 4; for (let j = 0; j < N; j++) { const w = j / N * 6.283 + s * 6, d = R * (.86 + .22 * Math.sin(w * 3 + s * 40)); q.push([x + Math.cos(w) * d, z + Math.sin(w) * d]); } B.poly(q, LEAVES[Math.floor(s * 2.99)], .82); }
}
/** 街坊里的草木斑块、裂缝、瓦砾、停车位 */
function patches2(T: Town, B: Batch, b: Block, v: View) {
  if (b.use >= Use.Field || b.z === Z.Village || T.s.fresh || T.s.solid?.(b.c[0], b.c[1])) return; const r = rng(b.seed ^ 0x2f), A = (b.b.x1 - b.b.x0) * (b.b.z1 - b.b.z0), wd = turf(T, b), n = Math.min(260, Math.round(A / 260 * (.3 + wd)));
  for (let i = 0; i < n; i++) { const x = mix(b.b.x0, b.b.x1, r()), z = mix(b.b.z0, b.b.z1, r()), s = 1.5 + r() * r() * (b.use === Use.Built ? 11 : 26), t = r(), k = r() * 6.3; if (x < v.minX - 12 || x > v.maxX + 12 || z < v.minZ - 12 || z > v.maxZ + 12) continue; const c = t < wd * .9 ? mix3(GREEN, DRY, r() * .8) : t < .8 ? mix3(RUB, PAVE, r()) : blend(MC.asphalt, MC.sand, .2, 1.06) as RGB, q: P[] = []; for (let j = 0; j < 7; j++) { const a = k + j * .898, d = s * (.6 + .5 * r()); q.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); } B.poly(q, c, .67); }
}
const upTo = (b: Bld, ch: number) => (b.from === undefined || ch >= b.from) && (b.to === undefined || ch < b.to);
function roofs(g: Ctx, B: Batch, rs: Recs[], v: View, clean: boolean) {
  const px = v.pxPerM, vb: Box = { x0: v.minX, z0: v.minZ, x1: v.maxX, z1: v.maxZ }, vis = function* () { for (const r of rs) for (const b of r.near(vb, 6)) if (upTo(b, v.chapter) && (px > .12 || b.a * b.b * 4 * px * px > 1.1)) yield b; };
  // 楼脚的遮蔽：近处渐变两圈，远处一圈
  if (px > .08) { for (const [e, a] of px > .5 ? [[5, .16], [2.2, .22]] : [[3.5, .3]]) { const by = new Map<number, Batch>(); /* 128 米一格分开填：几万个方块塞进一条路径，填一次要十几秒。按位置分，相邻两张贴图分得一样，接缝处不会深浅不同 */ for (const b of vis()) if (b.m !== M.Rubble && b.m !== M.Custom && !b.fallen) { const k = Math.floor(b.x / 128) * 65536 + Math.floor(b.z / 128); let q = by.get(k); if (!q) by.set(k, q = new Batch()); q.rect(b.x, b.z, b.ux, b.uz, b.a + e, b.b + e, blend(MC.graphite, MC.canvas, .45, .35), a); } for (const q of by.values()) q.flush(g); } }
  for (const b of vis()) { if (b.m === M.Custom || b.fallen) continue; const w = clamp(b.green * 1.1 - .35), k = b.keep < .3 || b.m === M.Rubble ? mix3(RUB, GREEN, b.green * .6) : mix3(b.rtint, GREEN, w * .7), c = b.hive > .05 && !clean ? mix3(k, HIVE, b.hive * .7) : k; B.rect(b.x, b.z, b.ux, b.uz, b.a, b.b, c); }
  B.flush(g);
}
/** 没人走的土路：两百年下来长满了草，只剩一条颜色略浅的痕迹。聚落里和手工画的土路 ruin 低，不算 */
const TAR = blend(asphalt, concrete, .22);
const lost = (s: Street) => s.cls === RoadCls.Dirt && (s.ruin ?? 0) > .3, OVERGROWN = mix3(EARTH, mix3(GREEN, DRY, .5), .5);
const roadOn = (s: Street, ch: number) => (s.from === undefined || ch >= s.from) && (s.to === undefined || ch < s.to);
/** 这条街的标线还剩几成（0–3 档，按街的中点取，相邻两张贴图才一致）。和 roads.ts 的 strip 一个规矩：有人维护的不褪 */
const mark3 = (s: Street, f: (x: number, z: number) => number) => { if (s.cls === RoadCls.New || (s.ruin ?? .4) < .15) return 3; const q = s.p[s.p.length >> 1]; return Math.round(f(q[0], q[1]) * 3); };
/** 道路：深色路肩、路面、标线。环线和高架在地面上投下的是桥下空间，画得更暗 */
const LUMEN = blend(MC.ceramic, MC.alloy, .55, .74);
export function roads(g: Ctx, S: Street[], v: View, weeds = 0, marks?: (x: number, z: number) => number) {
  const px = v.pxPerM, min = .9 / px; g.lineJoin = 'round'; g.lineCap = 'butt'; const by = new Map<string, Street[]>();
  for (const s of S) if (roadOn(s, v.chapter) && (px > .045 || s.hw > 5 || s.cls === RoadCls.New)) { const k = s.cls + '_' + Math.round(s.hw * 2) + (s.lume ? 'l' : '') + (lost(s) ? 'x' : '') + (s.flat ? 'f' : '') + (weeds && s.cls === RoadCls.Dirt && !s.id ? 'w' : '') + (marks && px > .12 ? mark3(s, marks) : ''); let q = by.get(k); if (!q) by.set(k, q = []); q.push(s); }
  // 同一类里窄的先画，宽的压在上面：相邻两张贴图各自取街，次序也必须一样
  const order = [RoadCls.Dirt, RoadCls.Lane, RoadCls.St, RoadCls.Hwy, RoadCls.Art, RoadCls.Exp, RoadCls.New, RoadCls.Rail], ks = [...by.entries()].sort((a, b) => order.indexOf(a[1][0].cls) - order.indexOf(b[1][0].cls) || a[1][0].hw - b[1][0].hw);
  for (const [, q] of ks) { const s = q[0], ps = q.map(e => e.p), faint = weeds > 0 && s.cls === RoadCls.Dirt && !s.id /* 荒城的田间小路没人走，只剩草里一道印子 */, old = lost(s) || faint, c = s.lume ? LUMEN : old ? OVERGROWN : tarred(s) ? TAR : weeds && s.cls !== RoadCls.New && s.cls !== RoadCls.Rail ? mix3(ROAD[s.cls], mix3(GREEN, DRY, .3), weeds * (s.hw > 9 ? .55 : 1)) : ROAD[s.cls], w = Math.max(s.hw * (old ? 1.7 : 2), s.cls === RoadCls.Dirt ? min * .7 : min), exp = s.cls === RoadCls.Exp; if (s.flat && px > .1) { const d = blend(MC.soil, MC.concrete, .3, .8); for (const [k, a] of [[1.3, .22], [1.05, .3], [.8, .35]]) strokes(g, ps, w * k, css(d, a)); continue; }
    if (px > .2 && s.cls !== RoadCls.Dirt && s.cls !== RoadCls.Rail) strokes(g, ps, w + 1.2, css([c[0] * .7, c[1] * .7, c[2] * .68], .8)); strokes(g, ps, w, css(exp && px > .02 && !s.lume ? blend(MC.asphalt, MC.ceramic, .15, .94) : c, faint ? .16 + .3 * clamp(px * 2) : old ? .5 : s.cls === RoadCls.Dirt ? .85 : 1)); }
  if (px > .12) for (const [, q] of ks) { const s = q[0], ps = q.map(e => e.p); if (s.cls === RoadCls.Dirt) { if (s.flat) { if (px > .3) for (const o of s.hw > 4.5 ? [-s.hw * .45, s.hw * .45] : [0]) for (const d of [-.95, .95]) for (const [k, a] of [[.8, .22], [.4, .3]]) strokes(g, q.map(e => offsetLine(e.p, o + d)), k, css(blend(MC.soil, MC.graphite, .35, .72), a)); continue; } if (px > .5) for (const d of [-.85, .85]) strokes(g, q.map(e => offsetLine(e.p, d)), lost(s) ? .4 : .55, css(blend(MC.soil, MC.olive, lost(s) ? .4 : .1, 1.02), lost(s) ? .4 : .6)); continue; }
    if (s.cls === RoadCls.Rail) { if (px > .4) { strokes(g, ps, 2.6, css(blend(MC.soil, MC.graphite, .15, .9)), [.35, .35]); for (const d of [-.72, .72]) strokes(g, q.map(e => offsetLine(e.p, d)), .16, css(blend(MC.concrete, MC.rust, .5, 1.08))); } continue; }
    if (s.lume || s.cls === RoadCls.Lane && s.hw < 4) continue; const n = Math.max(1, Math.round(s.hw / 3.6)), al = s.cls === RoadCls.New ? .9 : .42 * (marks ? mark3(s, marks) / 3 : 1); if (s.hw > 12) strokes(g, ps, s.hw > 22 ? 3 : .5, s.hw > 22 ? css(mix3(GREEN, PAVE, .35)) : css(blend(MC.straw, MC.sand, .4, 1.25), al)); else if (px > .3) strokes(g, ps, .18, css(blend(MC.straw, MC.sand, .4, 1.25), al), s.cls === RoadCls.New ? [4, 5] : undefined);
    if (px > .3) for (let k = 1; k < n; k++) for (const e of [1, -1]) strokes(g, q.map(t => offsetLine(t.p, e * k * s.hw / n)), .16, css(blend(MC.ceramic, MC.sand, .4, .97), al), [4, 6]);
  }
}
/** 田垄：从同一个起算点数过去，和立体的庄稼对齐。远处看不清单条，合并成几垄一条，颜色也更淡 */
function rows(g: Ctx, { p, rows: q }: Area, v: View) {
  const { u, s, c, o } = q!; let k = 1; while (s * k * v.pxPerM < 3) k *= 3; if (k > 9) return; let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9; const box = (x: number, z: number): P => [(x - o[0]) * u[0] + (z - o[1]) * u[1], (z - o[1]) * u[0] - (x - o[0]) * u[1]], P0 = p.map(e => box(e[0], e[1])), V = [box(v.minX, v.minZ), box(v.maxX, v.minZ), box(v.maxX, v.maxZ), box(v.minX, v.maxZ)];
  for (const e of P0) { s0 = Math.min(s0, e[0]); s1 = Math.max(s1, e[0]); t0 = Math.min(t0, e[1]); t1 = Math.max(t1, e[1]); } s0 = Math.max(s0, Math.min(...V.map(e => e[0]))); s1 = Math.min(s1, Math.max(...V.map(e => e[0]))); t0 = Math.max(t0, Math.min(...V.map(e => e[1]))); t1 = Math.min(t1, Math.max(...V.map(e => e[1]))); if (s0 >= s1 || t0 >= t1) return;
  const S = s * k; g.beginPath(); for (let t = (Math.ceil(t0 / S - .5) + .5) * S; t < t1; t += S) { g.moveTo(o[0] + u[0] * s0 - u[1] * t, o[1] + u[1] * s0 + u[0] * t); g.lineTo(o[0] + u[0] * s1 - u[1] * t, o[1] + u[1] * s1 + u[0] * t); } g.lineWidth = S * .42; g.strokeStyle = css(c, k > 1 ? .5 / k ** .5 : .72); g.stroke();
}
/** 人住的街区：楼脚一圈院地（土、碎石、砖、水泥）、正门通到街上的小路，街两边的人行道和砖缝 */
function yards(g: Ctx, B: Batch, e: Built, v: View) {
  const px = v.pxPerM, vb: Box = { x0: v.minX, z0: v.minZ, x1: v.maxX, z1: v.maxZ }, Y = e.yard!, walk = blend(MC.concrete, MC.sand, .35, .86), S = e.near(vb, 9).filter(s => s.cls !== RoadCls.Dirt && s.cls !== RoadCls.Rail && s.hw > 2 && roadOn(s, v.chapter));
  for (const b of e.recs.near(vb, 14)) { if (b.lit < .05 || b.m === M.Custom || b.tag === 'slum' || !upTo(b, v.chapter)) continue; const k = b.seed, c = Y[k % Y.length], t = .82 + (k * 7 % 23) / 80, e0 = 1.4 + (k * 13 % 17) / 7, e1 = 1.8 + (k * 5 % 19) / 4.4, c1: RGB = [c[0] * t, c[1] * t, c[2] * t]; const d = (k * 3 % 7) / 3 - 1; B.rect(b.x - b.uz * d + b.ux * d, b.z + b.ux * d + b.uz * d, b.ux, b.uz, b.a + e0, b.b + e1, c1, .82); if (px < .4) continue; const L = 4 + k % 5, s = ((k * 11 % 13) / 13 - .5) * b.a, D = b.b + L; B.rect(b.x + b.ux * s + b.uz * D, b.z + b.uz * s - b.ux * D, b.ux, b.uz, .75, L, blend(MC.concrete, MC.soil, (k % 4) * .2, .9), .8); }
  B.flush(g); const by = new Map<string, Street[]>(); for (const s of S) { const k = s.hw + '_' + (s.seed & 1), q = by.get(k); if (q) q.push(s); else by.set(k, [s]); }
  for (const q of [...by.values()].sort((a, b) => a[0].hw - b[0].hw)) { const { hw, seed } = q[0], w = hw > 5 ? 2.6 : 1.6, W = (hw + w) * 2, tile = seed & 1, ps = q.map(s => s.p); strokes(g, ps, W, css(tile ? walk : blend(MC.rust, MC.concrete, .74, .8))); if (px > 1.4) { strokes(g, ps, W, css(MC.graphite, .2), [.07, tile ? 1.13 : .53]); for (const d of [-1, 1]) strokes(g, q.map(s => offsetLine(s.p, d * (hw + w * .5))), .06, css(MC.graphite, .22)); } }
  if (px > .35) for (const q of by.values()) strokes(g, q.map(s => s.p), q[0].hw * 2 + 1.5, css(blend(MC.concrete, MC.ceramic, .35, .85))); // 路缘石：先画，路面压在上面，路口就不会被它横穿
}
/** 路面一块一块地换过：新旧水泥板深浅不一，有的整段铺成沥青，板缝灌了沥青，车轮压出两道深色 */
function worn(g: Ctx, e: Built, v: View) {
  const px = v.pxPerM, vb: Box = { x0: v.minX, z0: v.minZ, x1: v.maxX, z1: v.maxZ }; for (const s of e.near(vb, 3)) { if (s.cls === RoadCls.Dirt || s.cls === RoadCls.Rail || s.hw < 1.8 || !roadOn(s, v.chapter)) continue; const r = rng(s.seed * 31 + 7), W = s.hw * 2, p = [s.p], n = Math.max(1, Math.round(s.hw / 3.4));
    const q0 = r(), tar = s.cls === RoadCls.New ? tarred(s) : q0 < (s.hw > 5 ? .55 : .3), c = MC.asphalt; strokes(g, p, W - .1, css(tar ? blend(c, MC.concrete, .25) : blend(MC.concrete, MC.sand, .2, .82), tar ? .8 : .45)); for (let i = 0; i < 4; i++) { const a = 4 + r() * 13, b = 16 + r() * 60, o = (r() * 2 - 1) * s.hw * .5; strokes(g, [offsetLine(s.p, o)], s.hw * (.6 + r() * .4), css(i % 2 ? blend(c, MC.graphite, .3) : blend(MC.concrete, MC.sand, .3, .95), (.12 + r() * .22) * (s.cls === RoadCls.New ? .35 : 1)), [a, b], r() * 80); }
    if (px > .35) { for (let k = -n; k <= n; k++) for (const d of [-.8, .8]) if (k % 2) strokes(g, [offsetLine(s.p, k * s.hw / n / 1.05 + d)], .5, css(MC.graphite, .13)); if (!tar && px > .9) { strokes(g, p, W - .2, css(MC.graphite, .42), [.09, 5.4]); for (let k = 1; k < n * 2; k++) strokes(g, [offsetLine(s.p, -s.hw + k * s.hw / n)], .07, css(MC.graphite, .35)); } if (s.hw > 5) strokes(g, p, .16, css(blend(MC.straw, MC.sand, .4, 1.2), .6), [4, 5]);} }
}
/** 手工场地：地面色块 → 道路 → 屋顶 */
function scene(g: Ctx, B: Batch, p: Place, v: View, clean: boolean) {
  if (v.pxPerM < .004 && p.poly) { if (p.poly.length) B.poly(p.poly, blend(MC.concrete, MC.asphalt, .4), .5); B.flush(g); return; } // 一个像素盖住两百五十米以上：街和楼都看不见，不为它把整个场地排一遍
  const e = p.era(v.chapter); for (const a of e.paint.near({ x0: v.minX, z0: v.minZ, x1: v.maxX, z1: v.maxZ }, .7 / v.pxPerM)) { B.poly(a.p, a.c, a.a ?? 1); B.flush(g); if (a.rows) rows(g, a, v); } if (e.yard && v.pxPerM > .05) yards(g, B, e, v); roads(g, e.near({ x0: v.minX, z0: v.minZ, x1: v.maxX, z1: v.maxZ }, 3 + 1 / v.pxPerM), v); if (e.yard && v.pxPerM > .12) worn(g, e, v); if (v.pxPerM >= .015) roofs(g, B, [e.recs], v, clean); }

/** 每个场地一层贴图，只在镜头附近的地块上画 */
export const overlays: GroundOverlay[] = SITES.map(d => ({ id: d.id === 'qingquan' ? 'scenes:city' : 'scenes:' + d.id, siteKey: d.siteKey, bounds: d.bounds, order: 20, changesAt: d.changesAt,
  draw(g: Ctx, v: View) {
    sweep(); const T = town(d.id, v.chapter).at(v.chapter), s = T.s, px = v.pxPerM, vb: Box = { x0: v.minX, z0: v.minZ, x1: v.maxX, z1: v.maxZ }, B = new Batch(), cs = T.cellsIn(vb); s.under?.(g, v);
    /* 一整圈河堤、一整片战壕：地面图里已经画了田，再填成灰的，从太空看就是个灰盘子 */ const scenes = () => { for (const p of s.places) if (!(s.under && px < .004 && p.b.x1 - p.b.x0 > 12e3) && (hitBox(p.b, vb, EDGE) || reaches(d.id, p.id, vb, 40))) scene(g, B, p, v, T.clean); };
    if (px < .0075) { for (const c of cs) { if (isBuilt(c.z) || c.z === Z.Wild && c.poly.p.some(q => isBuilt(s.zone(q[0], q[1])))) { const e = rim(T, c.c); if (e > .05 || c.poly.p.some(q => rim(T, q) > .3)) { fringe(T, B, { p: c.poly.p, seed: c.i * 131 + 7 }, (x, z) => zoneTone2(T, c.z, clamp(.35 + noise2(x / 3100, z / 3100, 71) * .3 + .5 * rim(T, [x, z]))), px); continue; } B.poly(c.poly.p, zoneTone2(T, c.z, clamp(.35 + noise2(c.c[0] / 3100, c.c[1] / 3100, 71) * .3 + .6 * e)), 1 - e ** 1.3); } else if (c.z === Z.Field) { const k = s.farm(c.c[0], c.c[1], v.chapter); if (k === 'crop') B.poly(c.poly.p, CROP[c.i % 4], .8); else if (k === 'idle') B.poly(c.poly.p, blend(MC.olive, MC.sand, .15, .85), .5); } } B.flush(g); if (s.mono) { for (const c of cs) if (isBuilt(c.z) && s.mono(c.c[0], c.c[1])) garden(g, B, c.poly.p, c.c, c.i, px); B.flush(g); } s.water?.(g, v); roads(g, T.mainRoads(vb), v); s.far?.(g, v); scenes(); return; }
    const st: Street[] = [];
    // 街坊之间露出来的就是街道，先铺一层路面色；野地留空，交给引擎的地表
    if (px >= .02) { for (const c of cs) if (!T.raw(c.c[0], c.c[1], v.chapter) && (isBuilt(c.z) || s.solid?.(c.c[0], c.c[1])) && rim(T, c.c) < .05 && !c.poly.p.some(q => rim(T, q) > .25)) B.poly(c.poly.p, s.solid?.(c.c[0], c.c[1]) ? LUMEN /* 整座城铺满的理想城：路口的边角也是铺面，不露草 */ : s.turf ? mix3(ROAD[RoadCls.St], mix3(GREEN, DRY, .35), .8) : mix3(ROAD[RoadCls.St], GREEN, .2), .9); /* 城缘的格子不垫底，不然露出一整块直边；荒城垫草色，铁路和河边断掉的街才不会留下一条路面色 */ B.flush(g); }
    const woods: typeof cs = []; for (const c of cs) { const q = T.net(c); let wood = false; for (const b of q.blocks(vb)) { ground(T, g, B, b, px, v.chapter); wood ||= b.use === Use.Wood; } if (wood && px > .07) woods.push(c); if (px > .02) for (const e of q.streets(vb, 3 + 1 / px)) st.push(T.worn(e, v.chapter)); } B.flush(g); if (s.mono) { for (const c of cs) if (isBuilt(c.z) && s.mono(c.c[0], c.c[1])) garden(g, B, c.poly.p, c.c, c.i, px); B.flush(g); } for (const c of woods) litter(B, c.poly.p, c.i, v); B.flush(g); s.water?.(g, v); const main = s.pave ? T.mainRoads(vb).map(e => T.worn(e, v.chapter)) : T.mainRoads(vb), dk = s.deck; /* 桥下的沟里不画路面 */ roads(g, [...st, ...dk && px > .02 ? main.flatMap(l => clip(l.p, (x, z) => !!dk(x, z), 6).map(p => ({ ...l, p }))) : main], v, s.turf ? .34 * clamp(1.25 - px) : 0, s.marks) /* 荒城的路面远看带一层路缝里长出来的草色，近处由路面材质自己画 */;
    if (px > .07) { for (const c of cs) for (const b of T.blocks(c, vb)) if (!T.raw(b.c[0], b.c[1], v.chapter) && !s.mono?.(b.c[0], b.c[1]) && (px > .3 || b.use === Use.Plaza || b.use === Use.Rubble || b.use === Use.Park)) patches2(T, B, b, v); B.flush(g); } if (s.turf && px > .055 && px < .7) { for (const c of cs) for (const b of T.blocks(c, vb)) crowns(T, B, b, v); B.flush(g); } s.over?.(g, v);
    if (px >= .03) roofs(g, B, cs.map(c => T.records(c)), v, T.clean);
    scenes();
  } }));
