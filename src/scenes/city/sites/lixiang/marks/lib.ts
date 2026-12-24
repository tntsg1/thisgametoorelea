// 理想城地标共用的构件：多边形墙身、分格肋、腰线、开敞的幕墙框、检修吊篮、楼顶设备、入口雨棚、连廊接口、铭牌大字，以及广场上的树池、水池、路灯、行人。
// 局部坐标同地块：s 沿地块的 a 边，t 沿 b 边，y 从楼脚算起，单位米。做法是推测。
import { hanzi } from '../../../hanzi.ts';
import { folk, type Folk } from '../../../folk.ts';
import { place, type Era, type Place } from '../../../kit.ts';
import type { Mesh } from '../../../mesh.ts';
import { Pen, Site, face, jig, lattice, walk } from '../../../north/kit.ts';
import { C as MC, enc, mx } from '../../../pal.ts';
import type { P } from '../../../poly.ts';
import type { RGB } from '../../../city.ts';
import type { Layer, StyName } from '../../../styles.ts';
import { tree } from '../../../roads.ts';
import { EMIT } from '../../../../../shared/style.ts';
import { mix, rng } from '../../../../../shared/noise.ts';
import { LOT, LOTS } from '../plan.ts';
import { pad } from '../rim.ts';
import { BLACK, GREY, SILVER, WHITE } from '../towers.ts';
export { MC, Pen, Site, face, jig, lattice, mix, mx, rng, walk, type Era, type Mesh, type P, type Place, type RGB };

const CURB = .13;
/** 夜里远看只剩构件本身的颜色，不另加白色的灯头亮点：霓虹、行情屏、红十字 */ export const tinted = (S: Site) => { S.e.items[S.e.items.length - 1].lamps = []; };
/** 一处地标：原点在地块中心，s 沿 a 边 */
export const mark = (id: string, make: (S: Site, e: Era) => void): Place => place('lx:' + id, LOT[id], [], (_ch, e) => { const p = LOT[id]; make(new Site(e, [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0])), e); /* 整处抬高到和人行道齐平：地形在一百多米外会有几厘米的误差，贴地的石板和标线会被它戳穿 */ for (const o of e.items) { const b = o.build.bind(o); o.build = (m, y, lod, gy, lf) => b(m, y + CURB, lod, (x, z) => gy(x, z) + CURB, lf); } });

// ───────── 颜色 ─────────
export const HUE = {
  white: WHITE[0], pale: WHITE[1], silver: SILVER[1], steel: GREY[0], lead: GREY[1], black: BLACK[0], coal: mx(MC.graphite, MC.asphalt, .35, .62), stone: mx(MC.ceramic, MC.concrete, .45, .9), slate: mx(MC.graphite, MC.alloy, .34), deck: mx(MC.asphalt, MC.alloy, .28), sand: mx(MC.concrete, MC.sand, .25, .95), wood: mx(MC.soil, MC.canvas, .45, 1.05), pool: [.045, .068, .078] as RGB, glass: [.075, .095, .11] as RGB, soil: mx(MC.soil, MC.graphite, .3, .8),
};
/** 广场铺地：冷灰的石板和深色的分格 */ export const PAVE = mx(MC.ceramic, MC.alloy, .62, .82), SEAM = mx(MC.graphite, MC.alloy, .5, .9);
/** 冷白、暖白灯 */ export const COOL: RGB = [.86, .94, 1], WARM: RGB = [1, .87, .68], /** 全息的淡蓝（424、863） */ HOLO: RGB = [.42, .74, 1], ALARM = enc(EMIT.alarm);

/** 整块地的铺地：贴图给远处，另铺一层石板网格。地形着色器在楼影里只有天光，贴图的灰石板会发蓝，网格和街道同一种材质，颜色一致 */
export function pave(S: Site, id: string, c: RGB) { S.e.areas.push({ p: LOT[id], c }); const [, , , , a, b] = LOTS.find(q => q[0] === id)!; S.put(0, 0, 0, Math.hypot(a, b), 0, p => { const m = p.f(), n = p.lod > 1 ? 4 : 1; m.mat('plain', 'concrete', c, { wear: .22 }); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) m.flat(-a + 2 * a * i / n, -b + 2 * b * j / n, -a + 2 * a * (i + 1) / n, -b + 2 * b * (j + 1) / n, p.lod > 1 ? .02 : p.lod ? .05 : .12); }); }

// ───────── 多边形 ─────────
export const rect = (s: number, t: number, a: number, b: number): P[] => [[s - a, t - b], [s + a, t - b], [s + a, t + b], [s - a, t + b]];
/** 切角矩形 */ export const cham = (s: number, t: number, a: number, b: number, c: number): P[] => [[s - a + c, t - b], [s + a - c, t - b], [s + a, t - b + c], [s + a, t + b - c], [s + a - c, t + b], [s - a + c, t + b], [s - a, t + b - c], [s - a, t - b + c]];
export const oval = (s: number, t: number, a: number, b: number, n: number, turn = 0, k = 1): P[] => Array.from({ length: n }, (_, i) => { const w = (i + .5) / n * 6.283185 + turn, C = Math.cos(w), D = Math.sin(w), q = k === 1 ? 1 : (Math.abs(C) ** (2 / k) + Math.abs(D) ** (2 / k)) ** (-k / 2); return [s + C * a * q, t + D * b * q]; });
export const lerpP = (p: P[], q: P[], k: number): P[] => p.map((v, i) => [mix(v[0], q[i][0], k), mix(v[1], q[i][1], k)]);
/** 凸多边形整体往外推 d 米 */
export const off = (p: P[], d: number): P[] => p.map((b, i) => { const n = p.length, a = p[(i + n - 1) % n], c = p[(i + 1) % n], u = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, v = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, x = [(b[1] - a[1]) / u, -(b[0] - a[0]) / u], y = [(c[1] - b[1]) / v, -(c[0] - b[0]) / v], k = Math.max(.3, 1 + x[0] * y[0] + x[1] * y[1]); return [b[0] + (x[0] + y[0]) * d / k, b[1] + (x[1] + y[1]) * d / k]; });

// ───────── 材质 ─────────
export interface Sk { sty: StyName; tint: RGB; lit?: number; seed?: number; mat?: Layer; wear?: number }
export const use = (m: Mesh, k: Sk): Mesh => m.mat(k.sty, k.mat ?? 'concrete', k.tint, { seed: k.seed ?? 1, wear: k.wear ?? .05, lit: k.lit ?? 0 });
export const metal = (m: Mesh, c: RGB = HUE.steel, seed = 1): Mesh => m.mat('metal', 'concrete', c, { seed, wear: .12 });
export const plate = (m: Mesh, c: RGB = HUE.pale, seed = 1): Mesh => m.mat('armor', 'concrete_panel', c, { seed, wear: .1 });
export const flat = (m: Mesh, c: RGB, w = .1): Mesh => m.mat('plain', 'concrete', c, { wear: w });
export const lit = (m: Mesh, c: RGB, k = 1): Mesh => m.mat('lamp', 'concrete', c, { lit: k });
export const glow = (m: Mesh, c: RGB, k = .4): Mesh => m.mat('glow', 'concrete', c, { lit: k });

// ───────── 墙身 ─────────
/** 环形的水平面：外圈 o、内圈 i 点数相同 */
export function rim(m: Mesh, i: P[], o: P[], y: number, up = true) { for (let k = 0; k < o.length; k++) { const j = (k + 1) % o.length; m.quad([[o[k][0], y, o[k][1]], [o[j][0], y, o[j][1]], [i[j][0], y, i[j][1]], [i[k][0], y, i[k][1]]], [0, up ? 1 : -1, 0], [[o[k][0], o[k][1]], [o[j][0], o[j][1]], [i[j][0], i[j][1]], [i[k][0], i[k][1]]], up ? 1 : .5); } }
/** 朝下的多边形面（楼板底、雨棚底） */
export const soffit = (m: Mesh, p: P[], y: number) => face(m, p.map(q => [q[0], y, q[1]]), [0, -1, 0]);
/** 腰线：绕楼一圈往外挑 d 米的板 */
export function belt(m: Mesh, p: P[], y: number, h: number, d: number, under = true) { const o = off(p, d); m.loft(o, o, y, y + h, { v0: 0, ao0: .9, flat: true }); rim(m, p, o, y + h); if (under) rim(m, p, o, y, false); }
/** 一面墙上的竖肋：a→b 是墙脚，A→B 是墙头，外侧在右手边。n 根，宽 w，挑出 d */
export function fins(m: Mesh, a: P, b: P, A: P, B: P, y0: number, y1: number, n: number, w: number, d: number, ends = false) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[0] - a[0]) / L, ez = (b[1] - a[1]) / L, nx = ez, nz = -ex;
  for (let i = 0; i < n; i++) { const k = ends ? n === 1 ? .5 : i / (n - 1) : (i + .5) / n, g: P = [mix(a[0], b[0], k), mix(a[1], b[1], k)], h: P = [mix(A[0], B[0], k), mix(A[1], B[1], k)], q = (p: P, y: number, e: number, o: number) => [p[0] + ex * e * w / 2 + nx * o, y, p[1] + ez * e * w / 2 + nz * o], H = y1 - y0; m.quad([q(g, y0, -1, d), q(g, y0, 1, d), q(h, y1, 1, d), q(h, y1, -1, d)], [nx, 0, nz], [[0, 0], [w, 0], [w, H], [0, H]]); for (const e of [-1, 1]) m.quad([q(g, y0, e, 0), q(g, y0, e, d), q(h, y1, e, d), q(h, y1, e, 0)], [ex * e, 0, ez * e], [[0, 0], [d, 0], [d, H], [0, H]], .8); }
}
/** 四周都加竖肋 */
export const ribs = (m: Mesh, p: P[], q: P[], y0: number, y1: number, step: number, w: number, d: number) => { for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length, L = Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]); if (L > step * .7) fins(m, p[i], p[j], q[i], q[j], y0, y1, Math.max(1, Math.round(L / step)), w, d); } };
/** 一圈扁环，里外两面：井道的圈梁、栏杆扶手 */
export const hoop = (m: Mesh, s: number, t: number, R: number, y: number, h: number, n: number) => { const o = oval(s, t, R, R, n); m.loft(o, o, y, y + h, { v0: 0, flat: true, ao0: 1 }); o.reverse(); m.loft(o, o, y, y + h, { v0: 0, flat: true, ao0: .8 }); };
/** 没有玻璃的幕墙框：从外面直接看进室内。cols 竖梃数，rows 横档高度 */
export function frame(m: Mesh, a: P, b: P, y0: number, y1: number, cols: number, rows: number[], w = .3, d = .5) {
  const n = [(b[1] - a[1]), -(b[0] - a[0])], L = Math.hypot(n[0], n[1]) || 1, o = (p: P): P => [p[0] - n[0] / L * d / 2, p[1] - n[1] / L * d / 2], A = o(a), B = o(b); for (let i = 0; i <= cols; i++) { const k = i / cols, s = mix(A[0], B[0], k), t = mix(A[1], B[1], k); m.frameBox(s, y0, t, (b[0] - a[0]) / L, (b[1] - a[1]) / L, w / 2, y1 - y0, d / 2); }
  for (const y of rows) m.bar([A[0], y, A[1]], [B[0], y, B[1]], d * .8, w);
}
/** 平屋面：防水层、女儿墙内侧和压顶。墙身要比 y 高出 h */
export function top(m: Mesh, p: P[], y: number, h = 1.2, c: RGB = HUE.steel, seed = 1) { m.mat('roof', 'concrete', mx(MC.concrete, MC.alloy, .5, .8), { seed, wear: .15 }); m.cap(p, y); if (h > 0) { const i = off(p, -.45); metal(m, c, seed); m.loft([...i].reverse(), [...i].reverse(), y, y + h, { v0: 0, ao0: .6, flat: true }); rim(m, i, p, y + h); } }

// ───────── 设备 ─────────
/** 航空障碍灯 */ export const beacon = (m: Mesh, s: number, y: number, t: number, k = .5, seed = 1) => { m.mat('glow', 'concrete', ALARM, { lit: .85, green: 1, seed }); m.box(s, y, t, k, y + k * 1.8, k, { bottom: true }); };
/** 冷却风机：圆筒、叶片 */
export function fan(m: Mesh, s: number, y: number, t: number, R: number, h: number, near: boolean, c: RGB = HUE.silver) { metal(m, c); m.tube(s, y, t, R, y + h, R * 1.04, near ? 16 : 8, false); flat(m, HUE.coal); m.cap(oval(s, t, R * .97, R * .97, near ? 12 : 6), y + h * .7); if (near) { metal(m, HUE.lead); for (let i = 0; i < 5; i++) { const a = i * 1.2566; m.frameBox(s + Math.cos(a) * R * .5, y + h * .74, t + Math.sin(a) * R * .5, Math.cos(a), Math.sin(a), R * .44, .06, R * .13); } m.box(s, y + h * .7, t, R * .14, y + h * .84, R * .14); } }
/** 楼顶设备：机组、风机、风管、检修步道。画笔原点放在屋面中心，a、b 是能用的半长半宽 */
export function units(p: Pen, a: number, b: number, seed: number) {
  const m = p.f(), r = rng(seed), near = p.lod > 2, n = Math.max(2, Math.round(a / 7)), rows = Math.max(1, Math.round(b / 9)), da = a * 2 / n, db = b * 2 / rows; if (p.lod < 2) { metal(m, HUE.silver, seed); for (let i = 0; i < Math.min(3, n); i++) m.box((i - 1) * a * .6, 0, (r() - .5) * b, a * .2, 3 + r() * 3, b * .4); return; }
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const s = -a + (i + .5) * da, t = -b + (j + .5) * db, k = r(), w = da * .36, d = db * .3; if (k < .16) continue; if (k < .52) { m.mat('plant', 'concrete_panel', jig(HUE.silver, .9 + r() * .15), { seed: i * 7 + j, wear: .15 }); m.box(s, .35, t, w, 2.4 + r() * 1.4, d, { bottom: true }); metal(m, HUE.lead, i); if (near) for (const e of [-1, 1]) m.box(s + e * w * .8, 0, t, .15, .35, d); } else if (k < .8) { metal(m, HUE.steel, i); m.box(s, .5, t, w, 1.5, d, { bottom: true }); for (const e of w > 2.6 ? [-1, 1] : [0]) fan(m, s + e * w * .5, 1.5, t, Math.min(d, w * (w > 2.6 ? .45 : .9)) * .9, 1.1, near); } else { metal(m, mx(HUE.silver, HUE.white, .3), i); m.limb([[s, 0, t], [s, 1.8 + k, t], [s + w, 1.8 + k, t], [s + w, 0, t]], [.42, .42, .42, .42], near ? 8 : 5); } }
  if (near) { metal(m, HUE.lead, 3); for (let j = 1; j < rows; j++) { const t = -b + j * db; m.box(0, .3, t, a, .36, .45, { bottom: true }); } }
}
/** 屋面擦窗机：轨道、转台、吊臂、钢索和吊篮。画笔放在女儿墙头，+t 朝楼外；H 是吊篮放下去多深 */
export function gondola(p: Pen, H: number, L = 14, reach = 3.2) {
  const m = p.f(); metal(m, HUE.steel, 4); if (p.lod < 2) return; for (const e of [-3.2, -5]) m.box(0, -.6, e, L, -.42, .14); flat(m, mx(MC.hazard, MC.graphite, .25), .3); m.box(0, -.42, -4.1, 1.7, 1.3, 1.3); m.box(0, 1.3, -4.1, .8, 3.2, .8); metal(m, HUE.silver, 5); m.bar([0, 3, -5.4], [0, 3.6, reach], .55, .7); m.box(0, 3.3, reach, 2.7, 3.8, .22, { bottom: true });
  flat(m, HUE.coal); for (const e of [-2.4, 2.4]) m.bar([e, 3.4, reach], [e, -H + 1.2, reach], p.lod > 2 ? .04 : .09); metal(m, HUE.silver, 6); m.box(0, -H, reach, 2.7, -H + .14, .45, { bottom: true }); for (const f of [-.45, .45]) for (const y of [.55, 1.1]) m.bar([-2.7, -H + y, reach + f], [2.7, -H + y, reach + f], .06); if (p.lod > 2) for (const f of [-.45, .45]) for (let s = -2.7; s < 2.8; s += .9) m.bar([s, -H, reach + f], [s, -H + 1.1, reach + f], .05);
}
/** 连廊接口：楼面上伸出来的一截套筒，法兰、对开门、信号灯；通道以后从这里接出去。+t 朝楼外 */
export function port(p: Pen, w = 5, h = 6) {
  const m = p.f(); plate(m, HUE.silver, 9); m.box(0, 0, 1.6, w, h, 2.6, { bottom: true }); metal(m, HUE.lead, 9); m.box(0, -.5, 4.1, w + .7, h + .5, .5, { bottom: true }); if (p.lod < 2) return; flat(m, HUE.coal); m.box(0, .4, 4.62, w - .7, h - .5, .06); metal(m, HUE.steel, 3); for (const e of [-1, 1]) { m.box(e * (w - .7) / 2, .5, 4.72, (w - .9) / 2, h - .6, .06); } for (const e of [-1, 1]) m.bar([e * w * .8, -.4, 3.6], [e * w * .5, -h * .9, -.6], .5);
  lit(m, COOL, .8); m.box(0, h - .35, 4.8, w * .7, h - .15, .1, { bottom: true }); if (p.lod > 2) { beacon(m, w + .3, h + .5, 4.1, .16, 3); metal(m, HUE.silver); for (let k = 0; k < 12; k++) { const a = k / 12, s = (a < .5 ? a * 4 - 1 : 3 - a * 4) * w; m.box(s, a < .5 ? -.42 : h + .12, 4.68, .14, a < .5 ? -.16 : h + .38, .12, { bottom: true }); } }
}
/** 格构桅杆 */
export function mast(p: Pen, H: number, w: number, seed = 1) { const m = p.f(); metal(m, HUE.silver, seed); if (p.lod < 1) { m.bar([0, 0, 0], [0, H, 0], w * .8); return; } lattice(m, p.lod, [0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], H * .82, w / 2, Math.max(4, Math.round(H / w / 1.6)), w * .12, w * .2); m.bar([0, H * .8, 0], [0, H, 0], w * .16); if (p.lod > 1) for (const k of [.35, .6, .82, 1]) beacon(m, k < 1 ? w * .4 : 0, H * k, 0, Math.max(.3, w * .08), seed); }

// ───────── 入口 ─────────
/** 雨棚：前薄后厚的板、下面的肋和筒灯、两侧拉杆。+t 朝外，h 是板底高 */
export function canopy(p: Pen, w: number, d: number, h: number, o: { c?: RGB; rods?: boolean; n?: number } = {}) {
  const m = p.f(), n = o.n ?? Math.max(2, Math.round(w / 4)); plate(m, o.c ?? HUE.white, 2); face(m, [[-w, h + 1.1, 0], [w, h + 1.1, 0], [w, h + .45, d], [-w, h + .45, d]], [0, 1, .08]); m.quad([[-w, h, d], [w, h, d], [w, h + .45, d], [-w, h + .45, d]], [0, 0, 1], [[0, 0], [w * 2, 0], [w * 2, .45], [0, .45]]); for (const e of [-1, 1]) face(m, [[e * w, h, 0], [e * w, h, d], [e * w, h + .45, d], [e * w, h + 1.1, 0]], [e, 0, 0]); metal(m, HUE.steel, 3); face(m, [[-w, h, 0], [w, h, 0], [w, h, d], [-w, h, d]], [0, -1, 0]);
  if (p.lod < 2) return; for (let i = 0; i <= n; i++) m.box(-w + i * 2 * w / n, h - .22, d * .5, .09, h, d * .48, { bottom: true }); lit(m, COOL, .9); for (let i = 0; i < n; i++) for (const e of p.lod > 2 ? [.3, .7] : [.6]) m.box(-w + (i + .5) * 2 * w / n, h - .1, d * e, .22, h - .02, .22, { bottom: true }); if (o.rods) { metal(m, HUE.silver); for (let i = 0; i <= n; i += 2) m.bar([-w + i * 2 * w / n, h + .6, d * .8], [-w + i * 2 * w / n, h + d * .75, .1], .14); }
}
/** 一排玻璃门：旋转门居中，两边平开门；后面是亮着的门厅。+t 朝外 */
export function doors(p: Pen, n: number, h = 3.4) {
  const m = p.f(), near = p.lod > 2; for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 4.4; if (i % 2 === 0) { metal(m, HUE.silver); m.tube(s, h - .5, .4, 1.75, h, 1.75, near ? 16 : 8); m.tube(s, 0, .4, 1.8, .06, 1.8, near ? 16 : 8); flat(m, HUE.glass); for (let k = 0; k < 4; k++) { const a = k * 1.5708 + i * .4; m.frameBox(s + Math.cos(a) * .8, .06, .4 + Math.sin(a) * .8, Math.cos(a), Math.sin(a), .8, h - .6, .025); } metal(m, HUE.steel); for (let k = 0; k < (near ? 8 : 4); k++) { const a = k / (near ? 8 : 4) * 6.283 + .39; if (Math.abs(Math.sin(a)) > .8) continue; m.box(s + Math.cos(a) * 1.75, 0, .4 + Math.sin(a) * 1.75, .05, h - .5, .05); } } else { metal(m, HUE.silver); for (const e of [-1.9, 0, 1.9]) m.box(s + e, 0, .1, .06, h, .08); m.box(s, h - .2, .1, 1.95, h, .08, { bottom: true }); if (near) { flat(m, HUE.steel); for (const e of [-.25, .25]) m.box(s + e, .9, .22, .02, 1.5, .02, { bottom: true }); } } }
}
/** 台阶：从 0 到 h，沿 +t 往下走。远处合成一个斜面 */
export function steps(p: Pen, a: number, h: number, c: RGB = HUE.stone, run = .36) { const m = p.f(), n = Math.max(2, Math.round(h / .16)), d = n * run; flat(m, c, .2); if (p.lod < 2) { face(m, [[-a, h, 0], [a, h, 0], [a, 0, d], [-a, 0, d]], [0, 1, .4]); return; } const k = p.lod > 2 ? 1 : 3, N = Math.ceil(n / k); for (let i = 0; i < N; i++) { const y = h * (1 - (i + 1) / N) + h / N, t0 = i * d / N; m.box(0, y - h / N - .02, t0 + d / N / 2, a, y, d / N / 2); } if (p.lod > 2 && a > 8) { metal(m, HUE.silver); for (let s = -a; s <= a + .1; s += a / Math.max(1, Math.round(a / 9))) { m.bar([s, h + .95, 0], [s, .95, d], .06); for (let i = 0; i <= 4; i++) m.bar([s, h * (1 - i / 4) - .05, d * i / 4], [s, h * (1 - i / 4) + .95, d * i / 4], .05); } } }

// ───────── 大字 ─────────
const BONE = [[1.2, 9.6, 3.8, 9.6, 3.8, 7], [1.2, 9.6, 1.2, 7], [2.4, 8.4, 3.8, 8.4], [.3, 6, .3, 7, 4.8, 7, 4.6, 6.1], [1, 5.4, 1, 0], [1, 5.4, 4, 5.4, 4, .3, 3.2, .5], [1, 3.8, 4, 3.8], [1, 2.2, 4, 2.2]];
/** 公用字库里没有的字，写法同 hanzi.ts */
const G: Record<string, number[][]> = {
  云: [[2, 9, 8, 9], [.4, 6, 9.6, 6], [4.6, 6, 2.4, 1.4, 7.8, 1.9], [6.6, 3.6, 8.6, .3]],
  间: [[1.6, 9.9, 2.4, 8.8], [1, 7.8, 1, 0], [3.4, 9.2, 9, 9.2, 9, .4, 7.8, .6], [3.2, 6.8, 6.8, 6.8, 6.8, 1.8, 3.2, 1.8, 3.2, 6.8], [3.2, 4.3, 6.8, 4.3]],
  康: [[5, 10, 5.2, 9], [1.4, 8.9, 9.6, 8.9], [1.6, 8.9, 1.4, 3.4, .3, .1], [3.2, 7.4, 8.2, 7.4, 8.2, 4.4, 3.2, 4.4], [2.4, 5.9, 9.6, 5.9], [5.6, 8.3, 5.6, .3, 4.6, .6], [3, 3.4, 4.4, 2.6], [2.4, .9, 4.8, 2], [8.4, 3.6, 6.2, 2.4], [6, 2.6, 9.4, .4]],
  茂: [[.5, 8.7, 9.5, 8.7], [3.2, 9.9, 3.2, 7.7], [6.8, 9.9, 6.8, 7.7], [1.6, 6.6, 9.6, 6.6], [1.8, 6.6, 1.6, 2.8, .4, .1], [5, 7.6, 6, 3.2, 9, .1, 9.6, 1.8], [8.2, 5.2, 6.2, 2, 3.2, .2], [7.4, 7.8, 8.6, 7]],
  集: [[3.4, 9.9, .6, 6.4], [2.2, 8.2, 2.2, 4.2], [5.4, 9.9, 6, 8.8], [2.2, 8.6, 9, 8.6], [2.2, 7.2, 8.6, 7.2], [2.2, 5.8, 8.6, 5.8], [2.2, 4.3, 9.4, 4.3], [5.6, 8.6, 5.6, 4.3], [.5, 3, 9.5, 3], [5, 4, 5, 0], [4.8, 2.9, 1, .4], [5.2, 2.9, 9.2, .4]],
  翼: [[.8, 9.5, 4.4, 9.5, 4.4, 6.4, 3.4, 6.6], [1.6, 8.6, 2.6, 7.9], [.6, 6.6, 3.6, 7.6], [5.6, 9.5, 9.2, 9.5, 9.2, 6.4, 8.2, 6.6], [6.4, 8.6, 7.4, 7.9], [5.4, 6.6, 8.4, 7.6], [2.2, 5.8, 7.8, 5.8, 7.8, 3.4, 2.2, 3.4, 2.2, 5.8], [2.2, 4.6, 7.8, 4.6], [5, 5.8, 5, 3.4], [1.6, 2.4, 8.4, 2.4], [3.6, 3.4, 3.6, 1.2], [6.4, 3.4, 6.4, 1.2], [.5, 1.2, 9.5, 1.2], [3.6, 1, 1.4, 0], [6.4, 1, 8.8, 0]],
  长: [[8, 9.4, 3.6, 6.4], [.4, 5.2, 9.6, 5.2], [2.8, 9.8, 2.8, .6, 5, 1.6], [5, 5.2, 6.8, 2.4, 9.8, .2]],
  戈: [[1, 6.6, 9.2, 7.4], [4.2, 9.8, 5, 4.4, 7.4, .8, 9.4, .2, 9.6, 2], [8.4, 4.8, 5.6, 1.8, 2, .2], [6.4, 9.6, 7.8, 8.6]],
  如: [[2.6, 9.8, 1, 4, 4.4, .4], [4.4, 7.2, 3.4, 3, .4, .2], [.3, 7.2, 4.8, 7.2], [6, 7.6, 9.4, 7.6, 9.4, 1.6, 6, 1.6, 6, 7.6]],
  月: [[2.4, 9.4, 2.4, 3.6, .8, .2], [2.4, 9.4, 8, 9.4, 8, .4, 6.6, .7], [2.4, 6.6, 8, 6.6], [2.4, 3.9, 8, 3.9]],
  骷: [...BONE, [5.4, 7.6, 9.9, 7.6], [7.6, 9.9, 7.6, 4.6], [5.8, 4.6, 9.4, 4.6, 9.4, .5, 5.8, .5, 5.8, 4.6]],
  髅: [...BONE, [7.6, 9.9, 7.6, 5.8], [5.4, 7.9, 9.8, 7.9], [6, 9.4, 6.8, 8.5], [9.2, 9.4, 8.4, 8.5], [7.4, 7.7, 5.6, 6], [7.8, 7.7, 9.7, 6], [7, 5.4, 6, 2.6, 9.4, .2], [8.8, 4.2, 7.8, 1.6, 5.4, .1], [5.2, 4.2, 9.9, 4.2]],
  吧: [[.6, 7.8, 3.2, 7.8, 3.2, 2.6, .6, 2.6, .6, 7.8], [4.6, 9, 9, 9, 9, 4.8, 4.6, 4.8], [6.8, 9, 6.8, 4.8], [4.6, 9, 4.6, .8, 9.6, .8, 9.8, 2.6]],
};
/** 一行大字，(s, y) 是整行底边的中点。默认朝 +t，back 朝 −t；down 竖排时 (s, y) 是第一个字的底边中点。材质由外面先定好 */
export function text(m: Mesh, txt: string, s: number, y: number, t: number, h: number, o: { step?: number; w?: number; back?: boolean; down?: boolean } = {}) {
  const f = o.back ? -1 : 1, step = o.step ?? h * 1.22, w = o.w ?? h * .1, C = [...txt], k = h / 10; C.forEach((c, i) => { const mid = o.down ? s : s + f * (i - (C.length - 1) / 2) * step, y0 = o.down ? y - i * step : y, g = G[c]; if (!g) { hanzi(m, c, mid - f * h / 2, y0, t, h, { w, d: w, back: o.back, flat: m.far && h < 8 }); return; } const at = (u: number, v: number) => [mid + f * (u - 5) * k, y0 + v * k, t]; for (const l of g) for (let j = 0; j + 3 < l.length; j += 2) m.bar(at(l[j], l[j + 1]), at(l[j + 2], l[j + 3]), w, w); });
}

/** 架在楼顶的停机坪，y 是屋面离地高 */
export const padAt = (S: Site, s: number, t: number, y: number, R: number, seed: number) => { const [x, z] = S.w(s, t), c = Math.cos(S.a), d = Math.sin(S.a); S.e.items.push({ ...pad(x, 0, z, c, d, R, seed), min: 1, build: (m, g, lod, gy) => pad(x, g + y, z, c, d, R, seed).build(m, g, lod, gy) }); };
/** 楼名牌：深色底板上的亮字，(原点) 是字的底边中点。朝 +t */
export const sign = (p: Pen, txt: string, h: number, w: number, c: RGB = COOL) => { const m = p.f(); m.mat('plant', 'concrete_panel', HUE.black, { seed: 3, wear: .04 }); m.box(0, -h * .35, 0, w, h * 1.35, .5, { bottom: true }); m.mat('glow', 'concrete', c, { lit: .34 }); text(m, txt, 0, 0, .8, h, { step: h * 1.4, w: h * .11 }); };

// ───────── 广场 ─────────
/** 照亮地面的灯：最近登记的那件构件上加一盏 */
export const shine = (S: Site, h: number, I: number, R = h * 2) => { const i = S.e.items[S.e.items.length - 1]; (i.lamps ??= []).push(i.x, i.z, h, I, R); };
/** 路灯：细杆，顶上一片薄灯头 */
export function post(S: Site, s: number, t: number, da = 0, h = 8, c: RGB = COOL) { S.put(s, t, da, 4, 0, p => { const m = p.f(); if (p.lod > 0) { metal(m, HUE.lead); m.tube(0, 0, 0, .13, h, .08, p.lod > 2 ? 8 : 4, false); m.box(.7, h, 0, 1, h + .09, .16, { bottom: true }); if (p.lod > 2) m.tube(0, 0, 0, .22, .5, .2, 8); } lit(m, c, .9); const k = p.lod > 1 ? 0 : p.lod ? .4 : .9; m.box(.8, h - .05 - k, 0, .7 + k * .5, h, .11 + k, { bottom: true }); }); shine(S, h, 5, h * 1.9); }
/** 树池：石边、种植土、修剪过的绿篱和一排树 */
export function planter(S: Site, s: number, t: number, a: number, b: number, o: { trees?: number; h?: number; seed?: number; da?: number; y?: number; wall?: number } = {}) {
  const Y = o.y ?? 0, w = o.wall ?? .5; S.put(s, t, o.da ?? 0, Math.max(a, b), 1, p => { const m = p.f(Y), r = rng((o.seed ?? 1) * 53 + 7); flat(m, HUE.stone, .2); if (p.lod < 2) m.box(0, 0, 0, a, w, b, { top: false }); else { for (const e of [-1, 1]) { m.box(0, 0, e * (b - .2), a, w, .2); m.box(e * (a - .2), 0, 0, .2, w, b - .4); } } m.mat('crown', 'grass', mx(MC.olive, MC.straw, .15, .95), { seed: o.seed ?? 1 }); if (p.lod < 2) m.cap(rect(0, 0, a, b), w); else { m.cap(rect(0, 0, a - .4, b - .4), w - .08); if (p.lod > 2) { const n = Math.max(1, Math.round(a / 1.4)); for (let i = 0; i < n; i++) { const x = -a + (i + .5) * 2 * a / n; m.box(x, w - .1, 0, a / n * .92, w + .35 + r() * .16, Math.max(.3, b - .75)); } } else m.box(0, w - .1, 0, a - .6, w + .42, Math.max(.3, b - .75)); }
    const n = o.trees ?? 0, H = o.h ?? 7; for (let i = 0; i < n; i++) { const L = Math.max(a, b), k = -L + (i + .5) * 2 * L / n + (r() - .5) * 1.2, [x, z] = p.w(a >= b ? k : 0, a >= b ? 0 : k); tree(p.m, p.lf, x, p.y + Y + w - .1, z, H * (.85 + r() * .3), rng((o.seed ?? 1) * 91 + i), p.lod); } });
}
/** 浅水池：石沿、黑底 */
export const pool = (S: Site, s: number, t: number, a: number, b: number, h = .45) => S.put(s, t, 0, Math.hypot(a, b), 1, p => { const m = p.f(); flat(m, HUE.stone, .15); if (p.lod < 2) m.box(0, 0, 0, a, h, b, { top: false }); else for (const e of [-1, 1]) { m.box(0, 0, e * (b - .3), a, h, .3); m.box(e * (a - .3), 0, 0, .3, h, b - .6); } m.mat('metal', 'concrete', HUE.pool, { seed: 5, wear: 0 }); m.cap(rect(0, 0, a - (p.lod < 2 ? 0 : .6), b - (p.lod < 2 ? 0 : .6)), p.lod < 2 ? h - .02 : h - .1); });
export const bench = (S: Site, s: number, t: number, da = 0, L = 1.6) => S.put(s, t, da, L + 1, 2, p => { const m = p.f(); flat(m, HUE.stone, .2); for (const e of [-.7, .7]) m.box(e * L, 0, 0, .12, .42, .24); flat(m, HUE.wood, .3); for (const e of p.lod > 2 ? [-.17, 0, .17] : [0]) m.box(0, .42, e, L, .47, p.lod > 2 ? .07 : .25, { bottom: true }); });
/** 一排防撞柱 */
export function bollards(S: Site, a: P, b: P, step = 2.4) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step / 8)); for (let k = 0; k < n; k++) S.put(mix(a[0], b[0], (k + .5) / n), mix(a[1], b[1], (k + .5) / n), Math.atan2(b[1] - a[1], b[0] - a[0]), 12, 2, p => { const m = p.f(); for (let i = 0; i < 8; i++) { const s = (i - 3.5) * L / n / 8; metal(m, HUE.steel); if (p.lod > 2) m.tube(s, 0, 0, .1, .9, .1, 10); else m.box(s, 0, 0, .1, .9, .1); } }); }
const COATS: RGB[] = [HUE.pale, HUE.silver, HUE.steel, HUE.lead, HUE.black, mx(MC.ceramic, MC.concrete, .3), mx(MC.graphite, MC.vaultBlue, .2), mx(MC.graphite, MC.alloy, .5)];
/** 市民：衣服是银、白、灰、黑（420）。每组 [s, t, 人数, 半径, 离地高]，每组合成一件 */
export function people(S: Site, g: [number, number, number, number, number?][], seed: number, o: Partial<Folk> = {}) {
  const r = rng(seed * 7 + 1); for (const [s, t, n, R, y] of g) { const w = Array.from({ length: n }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * R; return [Math.cos(a) * d, Math.sin(a) * d, r() * 6.283, Math.floor(r() * 9999), r() < .6 ? .1 + r() * .24 : .05]; }); S.put(s, t, 0, Math.min(14, R + 1), 2, p => { if (p.m.far) return; const m = p.f(y ?? 0); for (const [i, [x, z, a, k, st]] of w.entries()) folk(m, x, 0, z, a, k, p.lod > 2 && i < 4, { coat: COATS[k % COATS.length], pack: k % 9 === 0, hat: false, step: st, ...o }); }); }
}
/** 磁悬浮汽车（420）：停着，离地一掌高。车头朝 +s */
export function pod(p: Pen, c: RGB, seed = 1) {
  const m = p.f(.22), n = p.lod > 2; m.mat('plain', 'concrete', c, { seed, wear: .05 }); const S = [[-2.25, .3, .66, .62], [-1.9, .16, .92, .86], [-.7, .12, .98, .95], [1, .12, .98, .92], [1.95, .2, .74, .84], [2.3, .34, .5, .5]] as const, q = (k: (typeof S)[number]): number[][] => [[k[0], k[1], -k[3]], [k[0], k[1] + (k[2] - k[1]) * .45, -k[3] - .05], [k[0], k[2], -k[3] * .86], [k[0], k[2], k[3] * .86], [k[0], k[1] + (k[2] - k[1]) * .45, k[3] + .05], [k[0], k[1], k[3]]]; for (let i = 0; i + 1 < S.length; i++) { const A = q(S[i]), B = q(S[i + 1]); for (let j = 0; j < 6; j++) { const u = (j + 1) % 6, d = [0, (A[j][1] + A[u][1]) / 2 - .5, (A[j][2] + A[u][2]) / 2], l = Math.hypot(d[1], d[2]) || 1; face(m, [A[j], A[u], B[u], B[j]], [0, d[1] / l, d[2] / l]); } } face(m, q(S[0]), [-1, 0, 0]); face(m, q(S[5]), [1, 0, 0]);
  flat(m, HUE.glass, 0); const C = [[-1.5, .92, .78], [-.8, 1.36, .6], [.4, 1.38, .6], [1.45, .9, .74]]; for (let i = 0; i < 3; i++) { const [a, y, w] = C[i], [b, z, v] = C[i + 1]; face(m, [[a, y, -w], [b, z, -v], [b, z, v], [a, y, w]], [i === 0 ? -.5 : i === 2 ? .5 : 0, .85, 0]); for (const e of [-1, 1]) if (i === 1) face(m, [[a, y, e * w], [b, z, e * v], [1.45, .9, e * .74], [-1.5, .92, e * .78]], [0, .3, e]); } if (!n) return; lit(m, COOL, .6); for (const e of [-1, 1]) m.box(2.22, .46, e * .42, .06, .52, .2, { bottom: true }); m.mat('glow', 'concrete', ALARM, { lit: .2 }); m.box(-2.25, .52, 0, .03, .56, .55, { bottom: true });
}
