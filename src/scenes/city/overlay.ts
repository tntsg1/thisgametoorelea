// 地面图层：把街坊、道路、屋顶、农田画进地块贴图。颜色是 sRGB 反照率，与建筑网格的底色、屋顶色同源。
// 远处按颜色分批填充，同色街坊合成一条路径，一个地块几十次填充就够。
import type { GroundOverlay } from '../../../contracts/world.ts';
import { clamp, mix, noise2, rng, smooth } from '../../shared/noise.ts';
import { M, Use, blocks, cellsIn, hiveAt, mainRoads, net, records, type Bld, type Block, type RGB, type Street } from './city.ts';
import { places, type Area, type Place } from './places.ts';
import { C as MC, mx as blend } from './pal.ts';
import { CENTER, CREEK, CREEK_W, LAKE, REGION_BOUNDS, RIVER, RIVER_V, RoadCls, SITE, Z, dense, farmed } from './plan.ts';
import { bbox, hitBox, offsetLine, type Box, type P } from './poly.ts';
import type { Recs } from './recs.ts';

type Ctx = OffscreenCanvasRenderingContext2D;
interface View { minX: number; minZ: number; maxX: number; maxZ: number; pxPerM: number; chapter: number }
const css = (c: RGB | number[], a = 1) => `rgba(${c.slice(0, 3).map(v => Math.round(clamp(v) * 255)).join(',')},${a})`;
/** 按颜色归并的填充批次。颜色量化到 5 位，肉眼看不出差别，填充次数降到几十次 */
class Batch { private m = new Map<number, { p: Path2D; c: RGB; a: number }>();
  poly(p: P[], c: RGB, a = 1) { const k = Math.round(c[0] * 40) << 16 | Math.round(c[1] * 40) << 9 | Math.round(c[2] * 40) << 2 | Math.round(a * 6); let q = this.m.get(k); if (!q) this.m.set(k, q = { p: new Path2D(), c, a }); q.p.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) q.p.lineTo(p[i][0], p[i][1]); q.p.closePath(); }
  rect(x: number, z: number, ux: number, uz: number, a: number, b: number, c: RGB, al = 1) { this.poly([[x - ux * a + uz * b, z - uz * a - ux * b], [x + ux * a + uz * b, z + uz * a - ux * b], [x + ux * a - uz * b, z + uz * a + ux * b], [x - ux * a - uz * b, z - uz * a + ux * b]], c, al); }
  flush(g: Ctx) { for (const q of this.m.values()) { g.fillStyle = css(q.c, q.a); g.fill(q.p); } this.m.clear(); } }
const line = (g: Ctx, p: P[]) => { g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); };
const strokes = (g: Ctx, ps: P[][], w: number, c: string, dash?: number[], off = 0) => { if (!ps.length) return; g.beginPath(); for (const p of ps) line(g, p); g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash ?? []); g.lineDashOffset = off; g.stroke(); if (dash) g.setLineDash([]); };

const { asphalt, concrete, canvas, rust, alloy, graphite, olive, straw, soil, sand, flesh, fleshDark } = MC, mix3 = blend;
const ROAD: Record<number, RGB> = { [RoadCls.Exp]: blend(asphalt, concrete, .45), [RoadCls.Art]: blend(asphalt, concrete, .2), [RoadCls.St]: blend(asphalt, concrete, .15), [RoadCls.Lane]: blend(asphalt, concrete, .22), [RoadCls.Hwy]: blend(asphalt, concrete, .25), [RoadCls.Dirt]: blend(soil, asphalt, .35), [RoadCls.New]: blend(concrete, alloy, .3), [RoadCls.Rail]: blend(soil, asphalt, .4) };
const GREEN: RGB = blend(olive, graphite, .12, .82), DRY: RGB = blend(olive, straw, .3, .9), PAVE: RGB = blend(concrete, asphalt, .5), RUB: RGB = blend(concrete, soil, .35, .8), HIVE: RGB = blend(fleshDark, flesh, .22), WATER: RGB = blend(MC.vaultBlue, MC.ceramic, .3, .72);
/** 作物：麦黄、青苗、菜地、翻耕、休耕 */
const CROP: RGB[] = [blend(MC.olive, MC.alloy, 0, .9), blend(MC.olive, MC.alloy, 0, 1.01), blend(MC.olive, MC.alloy, 0, .78), blend(MC.olive, MC.alloy, 0, 1.08), blend(MC.olive, MC.alloy, 0, .87), blend(MC.straw, MC.alloy, 0, .81), blend(MC.soil, MC.asphalt, .3, .94), blend(MC.canvas, MC.asphalt, .5, .84), blend(MC.olive, MC.alloy, 0, .97)];
/** 城缘程度：越靠近平整区边界，草木越多、颜色越透，城区不会在某条线上突然断掉 */
const rim = (c: P) => 1 - dense(c[0], c[1]);
/** 街坊的整体颜色：屋顶、路面、草木按比例混合。远处只看得到它 */
function tone(b: Block): RGB {
  const r = rng(b.seed ^ 0x3c), t = r(), v = .9 + .2 * r(); let c: RGB = b.z === Z.Industry ? mix3(blend(alloy, concrete, .4, .85), blend(rust, alloy, .6, .75), t) : b.z === Z.Core || b.z === Z.Mega || b.z === Z.Mega4 ? mix3(blend(alloy, asphalt, .55), blend(concrete, asphalt, .35), t) : b.z === Z.Blast ? blend(concrete, soil, .4, .8) : mix3(blend(concrete, asphalt, .4), blend(concrete, asphalt, .2), t);
  if (b.use === Use.Rubble) c = RUB; else if (b.use === Use.Plaza) c = PAVE; c = mix3(c, mix3(GREEN, DRY, .25 + .3 * t), clamp(b.use === Use.Park ? .85 : b.wild * .95 - .1 + .7 * rim(b.c))); const h = hiveAt(b.c[0], b.c[1]); if (h > 0) c = mix3(c, HIVE, h * .75); return [c[0] * v, c[1] * v, c[2] * v];
}
const zoneTone = (z: Z, w: number): RGB => // 与街坊颜色同源
  mix3(z === Z.Industry ? blend(alloy, asphalt, .4) : z === Z.Blast ? blend(concrete, soil, .4, .8) : z <= Z.Mega4 ? blend(alloy, asphalt, .5) : blend(concrete, asphalt, .35), GREEN, clamp(w * .95 - .12));

/** 农田：地块按道路方向再切成条，各条作物不同；近处画垄沟 */
function field(g: Ctx, B: Batch, b: Block, px: number, ch: number) {
  const r = rng(b.seed ^ 0x91), box = b.b, a = Math.atan2(b.curb[1][1] - b.curb[0][1], b.curb[1][0] - b.curb[0][0]), base = CROP[Math.floor(r() * CROP.length)], north = b.c[1] < -1500 && b.c[0] < 0, live = north ? ch >= 200 : true; if (!live) return;
  if (!farmed(b.c[0], b.c[1])) { const t = r(); B.poly(b.curb, mix3(blend(MC.olive, MC.alloy, 0, .88), blend(MC.olive, MC.sand, .3, .84), t), .67); if (px > .06) { B.flush(g); g.beginPath(); line(g, [...b.curb, b.curb[0]]); g.lineWidth = 2.6; g.strokeStyle = css(blend(MC.olive, MC.alloy, 0, .63), .8); g.stroke(); } return; } // 荒掉的旧田：只剩田埂和灌木带
  if (px < .03) { B.poly(b.curb, base); return; }
  g.save(); g.beginPath(); g.moveTo(b.curb[0][0], b.curb[0][1]); for (const p of b.curb) g.lineTo(p[0], p[1]); g.clip(); g.translate(b.c[0], b.c[1]); g.rotate(a); const R = Math.hypot(box.x1 - box.x0, box.z1 - box.z0) / 2 + 4;
  for (let y = -R; y < R;) { const w = 14 + r() * 46, c = r() < .6 ? base : CROP[Math.floor(r() * CROP.length)], v = .93 + r() * .14; g.fillStyle = css([c[0] * v, c[1] * v, c[2] * v]); g.fillRect(-R, y, R * 2, w + .3);
    if (px > .35) { const s = px > 1.2 ? .9 : 2.7; g.beginPath(); for (let k = y + s / 2; k < y + w; k += s) { g.moveTo(-R, k); g.lineTo(R, k); } g.lineWidth = s * .42; g.strokeStyle = css([c[0] * .62, c[1] * .64, c[2] * .6], .5); g.stroke(); }
    y += w; g.fillStyle = css(blend(MC.olive, MC.rust, .25, 1.07)); if (px > .1) { g.fillRect(-R, y - .7, R * 2, 1.4); } }
  g.restore();
}
function ground(g: Ctx, B: Batch, b: Block, px: number, ch: number) {
  if (b.z === Z.Field || b.use === Use.Field) return field(g, B, b, px, ch); if (b.use === Use.Wild) return; if (b.use === Use.Wood) { const r = rng(b.seed ^ 0x3c); B.poly(b.curb, mix3(GREEN, DRY, .2 + .5 * r()), .9); return; }
  if (b.z === Z.Village) { if (px > .05) B.poly(b.curb, mix3(DRY, blend(MC.canvas, MC.alloy, 0, .72), .4), .55); else B.poly(b.curb, mix3(DRY, GREEN, .5), .6); return; }
  if (px < .045) { B.poly(b.curb, tone(b), 1 - rim(b.c) ** 1.6 * .92); return; }
  const w = clamp(b.wild * 1.1 - .1), c = mix3(b.use === Use.Rubble || b.z === Z.Blast ? RUB : PAVE, mix3(GREEN, DRY, .4), w * .8), h = hiveAt(b.c[0], b.c[1]); const e = rim(b.c), al = 1 - e ** 1.6 * .92; B.poly(b.curb, mix3(blend(MC.alloy, MC.sand, .5, .76), c, .5), al); B.poly(b.lot, h > 0 ? mix3(c, HIVE, h * .7) : mix3(c, GREEN, e * .5), b.use === Use.Park ? .35 : al);
}
/** 街坊里的草木斑块、裂缝、瓦砾、停车位 */
function patches2(B: Batch, b: Block, v: View) {
  if (b.use >= Use.Field || b.z === Z.Village) return; const r = rng(b.seed ^ 0x2f), A = (b.b.x1 - b.b.x0) * (b.b.z1 - b.b.z0), n = Math.min(260, Math.round(A / 260 * (.3 + b.wild)));
  for (let i = 0; i < n; i++) { const x = mix(b.b.x0, b.b.x1, r()), z = mix(b.b.z0, b.b.z1, r()), s = 1.5 + r() * r() * (b.use === Use.Built ? 11 : 26), t = r(), k = r() * 6.3; if (x < v.minX - 12 || x > v.maxX + 12 || z < v.minZ - 12 || z > v.maxZ + 12) continue; const c = t < b.wild * .9 ? mix3(GREEN, DRY, r() * .8) : t < .8 ? mix3(RUB, PAVE, r()) : blend(MC.asphalt, MC.sand, .2, 1.06) as RGB, q: P[] = []; for (let j = 0; j < 7; j++) { const a = k + j * .898, d = s * (.6 + .5 * r()); q.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); } B.poly(q, c, .67); }
}
const upTo = (b: Bld, ch: number) => (b.from === undefined || ch >= b.from) && (b.to === undefined || ch < b.to);
function roofs(g: Ctx, B: Batch, rs: Recs[], v: View) {
  const px = v.pxPerM, vb: Box = { x0: v.minX, z0: v.minZ, x1: v.maxX, z1: v.maxZ }, vis = function* () { for (const r of rs) for (const b of r.near(vb, 6)) if (upTo(b, v.chapter) && (px > .12 || b.a * b.b * 4 * px * px > 1.1)) yield b; };
  // 楼脚的遮蔽：近处渐变两圈，远处一圈
  if (px > .08) { for (const [e, a] of px > .5 ? [[5, .16], [2.2, .22]] : [[3.5, .3]]) { for (const b of vis()) if (b.m !== M.Rubble && b.m !== M.Custom && !b.fallen) B.rect(b.x, b.z, b.ux, b.uz, b.a + e, b.b + e, blend(MC.graphite, MC.canvas, .45, .35), a); B.flush(g); } }
  for (const b of vis()) { if (b.m === M.Custom || b.fallen) continue; const w = clamp(b.green * 1.1 - .35), k = b.keep < .3 || b.m === M.Rubble ? mix3(RUB, GREEN, b.green * .6) : mix3(b.rtint, GREEN, w * .7), c = b.hive > .05 ? mix3(k, HIVE, b.hive * .7) : k; B.rect(b.x, b.z, b.ux, b.uz, b.a, b.b, c); }
  B.flush(g);
}
const roadOn = (s: Street, ch: number) => (s.from === undefined || ch >= s.from) && (s.to === undefined || ch < s.to);
/** 道路：深色路肩、路面、标线。环线和高架在地面上投下的是桥下空间，画得更暗 */
export function roads(g: Ctx, S: Street[], v: View) {
  const px = v.pxPerM, min = .9 / px; g.lineJoin = 'round'; g.lineCap = 'butt'; const by = new Map<string, Street[]>();
  for (const s of S) if (roadOn(s, v.chapter) && (px > .045 || s.hw > 5 || s.cls === RoadCls.New)) { const k = s.cls + '_' + Math.round(s.hw * 2); let q = by.get(k); if (!q) by.set(k, q = []); q.push(s); }
  const order = [RoadCls.Dirt, RoadCls.Lane, RoadCls.St, RoadCls.Hwy, RoadCls.Art, RoadCls.Exp, RoadCls.New, RoadCls.Rail], ks = [...by.entries()].sort((a, b) => order.indexOf(a[1][0].cls) - order.indexOf(b[1][0].cls));
  for (const [, q] of ks) { const s = q[0], ps = q.map(e => e.p), c = ROAD[s.cls], w = Math.max(s.hw * 2, s.cls === RoadCls.Dirt ? min * .7 : min), exp = s.cls === RoadCls.Exp;
    if (px > .2 && s.cls !== RoadCls.Dirt && s.cls !== RoadCls.Rail) strokes(g, ps, w + 1.2, css([c[0] * .7, c[1] * .7, c[2] * .68], .8)); strokes(g, ps, w, css(exp && px > .02 ? blend(MC.asphalt, MC.ceramic, .15, .94) : c, s.cls === RoadCls.Dirt ? .85 : 1)); }
  if (px > .12) for (const [, q] of ks) { const s = q[0], ps = q.map(e => e.p); if (s.cls === RoadCls.Dirt) { if (px > .5) for (const d of [-.85, .85]) strokes(g, q.map(e => offsetLine(e.p, d)), .55, css(blend(MC.soil, MC.olive, .1, 1.02), .6)); continue; }
    if (s.cls === RoadCls.Rail) { if (px > .4) { strokes(g, ps, 2.6, css(blend(MC.soil, MC.graphite, .15, .9)), [.35, .35]); for (const d of [-.72, .72]) strokes(g, q.map(e => offsetLine(e.p, d)), .16, css(blend(MC.concrete, MC.rust, .5, 1.08))); } continue; }
    if (s.cls === RoadCls.Lane && s.hw < 4) continue; const n = Math.max(1, Math.round(s.hw / 3.6)), al = s.cls === RoadCls.New ? .9 : .42; if (s.hw > 12) strokes(g, ps, s.hw > 22 ? 3 : .5, s.hw > 22 ? css(mix3(GREEN, PAVE, .35)) : css(blend(MC.straw, MC.sand, .4, 1.25), al)); else if (px > .3) strokes(g, ps, .18, css(blend(MC.straw, MC.sand, .4, 1.25), al), s.cls === RoadCls.New ? [4, 5] : undefined);
    if (px > .3) for (let k = 1; k < n; k++) for (const e of [1, -1]) strokes(g, q.map(t => offsetLine(t.p, e * k * s.hw / n)), .16, css(blend(MC.ceramic, MC.sand, .4, .97), al), [4, 6]);
  }
}
/** 水面由引擎画；极远处一格大于河宽，水面网格会断成虚线，所以补一条与水同色的线 */
function water(g: Ctx, v: View) {
  const px = v.pxPerM; if (px > .022 || v.maxZ < 19000 || v.minZ > 38000) return; const L: P[] = [], R: P[] = []; RIVER.forEach((q, i) => { const a = RIVER[Math.max(0, i - 1)], b = RIVER[Math.min(RIVER.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1, w = Math.max(RIVER_V.hw[i], .4 / px); L.push([q[0] - z / l * w, q[1] + x / l * w]); R.push([q[0] + z / l * w, q[1] - x / l * w]); }); g.fillStyle = css(WATER); g.beginPath(); line(g, [...L, ...R.reverse()]); g.closePath(); g.fill();
}
/** 弹坑和爆心周围：沙土底色与放射状冲击痕迹 */
function crater(g: Ctx, v: View) {
  const R = 3500; if (v.maxX < -R || v.minX > R || v.maxZ < CENTER[1] - R || v.minZ > CENTER[1] + R) return; const q = g.createRadialGradient(CENTER[0], CENTER[1], 300, CENTER[0], CENTER[1], R); q.addColorStop(0, css(blend(MC.soil, MC.alloy, .45, .9))); q.addColorStop(.38, css(blend(MC.soil, MC.alloy, .4, .99))); q.addColorStop(.5, css(blend(MC.asphalt, MC.sand, .2, 1.22), .95)); q.addColorStop(.72, css(blend(MC.soil, MC.alloy, .45, .83), .55)); q.addColorStop(1, css(blend(MC.asphalt, MC.sand, .4, 1.02), 0)); g.fillStyle = q; g.fillRect(-R, CENTER[1] - R, R * 2, R * 2);
  const r = rng(6351); g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const a = r() * 6.283, d0 = 1250 + r() * 600, d1 = d0 + 200 + r() * 1500, w = 6 + r() * 46; g.beginPath(); g.moveTo(CENTER[0] + Math.cos(a) * d0, CENTER[1] + Math.sin(a) * d0); g.lineTo(CENTER[0] + Math.cos(a + .02) * d1, CENTER[1] + Math.sin(a + .02) * d1); g.lineWidth = w; g.strokeStyle = r() < .5 ? css(blend(MC.sand, MC.graphite, .1, .96), .16) : css(blend(MC.soil, MC.graphite, .45, .99), .16); g.stroke(); }
}
/** 菌毯：沿街铺开的深色菌丝网 */
function carpet(g: Ctx, v: View) {
  if (v.chapter >= 660 || v.pxPerM < .004) return; const step = clamp(5 / v.pxPerM, 9, 170), x0 = Math.max(v.minX, -6500), x1 = Math.min(v.maxX, 6500), z0 = Math.max(v.minZ, CENTER[1] - 6500), z1 = Math.min(v.maxZ, CENTER[1] + 6500); if (x0 > x1 || z0 > z1) return; const dead = v.chapter >= 640, B = new Batch();
  for (let i = Math.floor(x0 / step); i <= x1 / step; i++) for (let j = Math.floor(z0 / step); j <= z1 / step; j++) { const x = (i + .5) * step, z = (j + .5) * step, h = hiveAt(x, z); if (h <= .02) continue; const n = noise2(x / 60, z / 60, 7) * .5 + noise2(x / 210, z / 210, 8) * .6; if (n > h * 1.5 - .55) continue; const t = noise2(x / 35, z / 35, 9) * .5 + .5, q: P[] = []; for (let k = 0; k < 6; k++) { const a = k * 1.047 + i, d = step * (.62 + .3 * noise2(i + k, j, 10)); q.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); } B.poly(q, dead ? mix3(blend(concrete, soil, .5, .7), blend(soil, graphite, .4), t) : mix3(blend(fleshDark, graphite, .2, .85), blend(fleshDark, flesh, .5), t * t), .67); }
  B.flush(g);
}

/** 田垄：从同一个起算点数过去，和立体的庄稼对齐。远处看不清单条，合并成几垄一条，颜色也更淡 */
function rows(g: Ctx, { p, rows: q }: Area, v: View) {
  const { u, s, c, o } = q!; let k = 1; while (s * k * v.pxPerM < 3) k *= 3; if (k > 9) return; let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9; const box = (x: number, z: number): P => [(x - o[0]) * u[0] + (z - o[1]) * u[1], (z - o[1]) * u[0] - (x - o[0]) * u[1]], P0 = p.map(e => box(e[0], e[1])), V = [box(v.minX, v.minZ), box(v.maxX, v.minZ), box(v.maxX, v.maxZ), box(v.minX, v.maxZ)];
  for (const e of P0) { s0 = Math.min(s0, e[0]); s1 = Math.max(s1, e[0]); t0 = Math.min(t0, e[1]); t1 = Math.max(t1, e[1]); } s0 = Math.max(s0, Math.min(...V.map(e => e[0]))); s1 = Math.min(s1, Math.max(...V.map(e => e[0]))); t0 = Math.max(t0, Math.min(...V.map(e => e[1]))); t1 = Math.min(t1, Math.max(...V.map(e => e[1]))); if (s0 >= s1 || t0 >= t1) return;
  const S = s * k; g.beginPath(); for (let t = (Math.ceil(t0 / S - .5) + .5) * S; t < t1; t += S) { g.moveTo(o[0] + u[0] * s0 - u[1] * t, o[1] + u[1] * s0 + u[0] * t); g.lineTo(o[0] + u[0] * s1 - u[1] * t, o[1] + u[1] * s1 + u[0] * t); } g.lineWidth = S * .42; g.strokeStyle = css(c, k > 1 ? .5 / k ** .5 : .72); g.stroke();
}
/** 手工场地：地面色块 → 道路 → 屋顶 */
function scene(g: Ctx, B: Batch, p: Place, v: View) { const e = p.era(v.chapter); for (const a of e.areas) { B.poly(a.p, a.c, a.a ?? 1); B.flush(g); if (a.rows) rows(g, a, v); } roads(g, e.streets, v); if (v.pxPerM >= .015) roofs(g, B, [e.recs], v); }

const CH = [200, 213, 242, 286, 415, 640, 660];
export const overlays: GroundOverlay[] = [{ id: 'scenes:city', siteKey: SITE, bounds: REGION_BOUNDS, order: 20, changesAt: [...new Set([...CH, ...places.flatMap(p => p.changesAt)])].sort((a, b) => a - b),
  draw(g, v) {
    const px = v.pxPerM, vb: Box = { x0: v.minX, z0: v.minZ, x1: v.maxX, z1: v.maxZ }, B = new Batch(), cs = cellsIn(vb); crater(g, v);
    if (px < .0075) { for (const c of cs) { if (c.z >= Z.Blast && c.z <= Z.Unfinished) { const e = rim(c.c); B.poly(c.poly.p, zoneTone(c.z, clamp(.35 + noise2(c.c[0] / 3100, c.c[1] / 3100, 71) * .3 + .6 * e)), 1 - e ** 1.3); } else if (c.z === Z.Field) farmed(c.c[0], c.c[1]) ? B.poly(c.poly.p, CROP[c.i % 4], .8) : B.poly(c.poly.p, blend(MC.olive, MC.sand, .15, .85), .5); } B.flush(g); water(g, v); roads(g, mainRoads(vb), v); for (const p of places) if (hitBox(p.b, vb)) scene(g, B, p, v); return; }
    const hold = cs.length <= 60, st: Street[] = []; // 大地块要扫过几百格，逐格画、画完就丢
    // 街坊之间露出来的就是街道，先铺一层路面色；野地留空，交给引擎的地表
    if (px >= .02) { for (const c of cs) if (c.z >= Z.Blast && c.z <= Z.Unfinished) { const e = rim(c.c); B.poly(c.poly.p, mix3(ROAD[RoadCls.St], GREEN, .2 + .5 * e), .9 * (1 - e)); } B.flush(g); }
    for (const c of cs) { const q = net(c, hold); for (const b of q.blocks) if (hitBox(b.b, vb)) ground(g, B, b, px, v.chapter); if (px > .02) st.push(...q.streets); } B.flush(g); water(g, v); roads(g, [...st, ...mainRoads(vb)], v);
    if (px > .07) { for (const c of cs) for (const b of blocks(c, vb)) if (px > .3 || b.use === Use.Plaza || b.use === Use.Rubble || b.use === Use.Park) patches2(B, b, v); B.flush(g); } carpet(g, v);
    if (px >= .03) roofs(g, B, cs.map(c => records(c)), v);
    for (const p of places) if (hitBox(p.b, vb)) scene(g, B, p, v);
  } }];
