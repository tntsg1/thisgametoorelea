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
import { COOL as LINE, WALK, rr } from '../terrace.ts';
import { NEAR } from './links.ts';
import { RING, ROADS, court, onRing, tile } from './ring.ts';
export { court, tile };
import { BLACK, GREY, SILVER, WHITE, way } from '../towers.ts';
export { LINE, WALK, rr, MC, Pen, Site, face, jig, lattice, mix, mx, rng, walk, type Era, type Mesh, type P, type Place, type RGB };

const CURB = .13;
/** 夜里远看只剩构件本身的颜色，不另加白色的灯头亮点：霓虹、行情屏、红十字 */ export const tinted = (S: Site) => { S.e.items[S.e.items.length - 1].lamps = []; };
/** 整处抬高到和人行道齐平：地形在一百多米外会有几厘米的误差，贴地的石板和标线会被它戳穿 */
export const raise = (e: Era) => { for (const o of e.items) { const b = o.build.bind(o); o.build = (m, y, lod, gy, lf) => { fine = lod > 2; b(m, y + CURB, lod, (x, z) => gy(x, z) + CURB, lf); }; } };
/** 正在做的是哪一处，天桥的墩子要让开它四周的路 */ let here = '';
/** 一处地标：原点在地块中心，s 沿 a 边。at 是换样子的章节 */
export const mark = (id: string, make: (S: Site, e: Era, ch: number) => void, at: number[] = []): Place => place('lx:' + id, LOT[id], at, (ch, e) => { const p = LOT[id], S = new Site(e, [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0])); here = id; make(S, e, ch); if (RING[id]) edgeLamps(S, id); /* 环广场路和接上来的断头路 */ for (const r of ROADS[id] ?? []) e.streets.push(way(r.p, r.hw)); raise(e); });
/** 正在画最近一级。金属板有九米一块的拼缝和色差，近处是细节，几百米外看着像砌石，远的几级换成没有分块的面 */ let fine = true;

// ───────── 颜色 ─────────
export const HUE = {
  white: WHITE[0], pale: WHITE[1], silver: SILVER[1], steel: GREY[0], lead: GREY[1], black: BLACK[0], coal: mx(MC.graphite, MC.asphalt, .35, .62), stone: mx(MC.ceramic, MC.concrete, .45, .9), slate: mx(MC.graphite, MC.alloy, .34), deck: mx(MC.asphalt, MC.alloy, .28), sand: mx(MC.concrete, MC.sand, .25, .95), wood: mx(MC.soil, MC.canvas, .45, 1.05), pool: [.045, .068, .078] as RGB, glass: [.075, .095, .11] as RGB, soil: mx(MC.soil, MC.graphite, .3, .8),
};
/** 广场铺地：冷灰的石板和深色的分格 */ export const PAVE = mx(MC.ceramic, MC.alloy, .16, 1), SEAM = mx(MC.ceramic, MC.alloy, .8, .8);
/** 冷白、暖白灯 */ export const COOL: RGB = [.86, .94, 1], WARM: RGB = [1, .87, .68], /** 全息的淡蓝（424、863） */ HOLO: RGB = [.42, .74, 1], ALARM = enc(EMIT.alarm);

/** 整块地的铺地：贴图给远处，另铺一层石板网格。地形着色器在楼影里只有天光，贴图的灰石板会发蓝，网格和街道同一种材质，颜色一致 */
/** 广场朝环路的边：和街坊一样的圆边路缘，嵌一条光带 */
export function kerb(m: Mesh, id: string, y: number) { if (!RING[id]) return; const Q = court(id); m.loft(Q, Q, -.18, y, { v0: 0, flat: true }); m.mat('seam', 'concrete', LINE, { lit: .5 }); for (let i = 0; i < Q.length; i++) { const u = Q[i], v = Q[(i + 1) % Q.length], l = Math.hypot(v[0] - u[0], v[1] - u[1]), s = (v[0] - u[0]) / l, t = (v[1] - u[1]) / l, h = y + .012, f = (k: number, w: number) => [u[0] + s * k - t * w, h, u[1] + t * k + s * w]; if (l > .5) m.quad([f(0, .6), f(l, .6), f(l, .75), f(0, .75)].reverse(), [0, 1, 0], [[0, 0], [l, 0], [l, .15], [0, .15]]); } }
export function pave(S: Site, id: string, c: RGB, W = 80, G = 42) { const [, , , , a, b] = LOTS.find(q => q[0] === id)!; /* 地块和周围的路不平行，中间会露出大块三角形的地形：地面底图往外多涂 42 米（再宽就要登记 reach.json），近处再铺一圈 80 米宽的石板（地形在楼影里会发蓝），路和街坊都在它上面 */ S.e.areas.push({ p: ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]): P => [0, 1].map(k => { const q = LOT[id], o = (q[0][k] + q[2][k]) / 2; return o + u * (a + G) / a * (q[1][k] - q[0][k]) / 2 + v * (b + G) / b * (q[3][k] - q[0][k]) / 2; }) as P), c }); const Q = court(id); S.put(0, 0, 0, Math.hypot(a, b), 0, p => { const m = p.f(), n = p.lod > 1 ? 4 : 1, y = p.lod > 1 ? .02 : p.lod ? .05 : .12; m.mat('pave', 'concrete', c, { wear: .04 }); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = tile(Q, -a + 2 * a * i / n, -b + 2 * b * j / n, -a + 2 * a * (i + 1) / n, -b + 2 * b * (j + 1) / n); if (q.length > 2) m.cap(q, y); } if (p.lod > 1) kerb(m, id, y); }); if (W) S.put(0, 0, 0, Math.hypot(a + W, b + W), 2, p => { const m = p.f(), y = .03 - CURB; m.mat('pave', 'concrete', c, { wear: .04 }); const A = a - 6, B = b - 6; for (const f of [-1, 1]) { m.flat(-a - W, f > 0 ? B : -b - W, a + W, f > 0 ? b + W : -B, y); m.flat(f > 0 ? A : -a - W, -B, f > 0 ? a + W : -A, B, y); } }); }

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
export const metal = (m: Mesh, c: RGB = HUE.steel, seed = 1): Mesh => m.mat(fine ? 'metal' : 'plain', 'concrete', c, { seed, wear: .05 });
/** 大块的复合壳：干净，只有很细的拼缝 */ export const plate = (m: Mesh, c: RGB = HUE.white, seed = 1): Mesh => m.mat(fine ? 'metal' : 'plain', 'concrete', c, { seed, wear: .05 });
export const flat = (m: Mesh, c: RGB, w = .05): Mesh => m.mat('plain', 'concrete', c, { wear: w });
/** 照明灯。引擎里的灯具一律是暖光，冷白的灯改用发光面，照出来的光才是冷白 */ export const lit = (m: Mesh, c: RGB, k = 1): Mesh => c[2] > c[0] * .95 ? m.mat('glow', 'concrete', c, { lit: k, soot: 1 }) : m.mat('lamp', 'concrete', c, { lit: k });
/** 只发亮、不照明的灯：高处的室内灯用它。灯光照明只按水平距离截断，几十盏灯挂在八百米高处，会把下面整栋楼照成灯的颜色 */ export const spark = (m: Mesh, c: RGB, k = .9): Mesh => m.mat('seam', 'concrete', c, { lit: k, soot: 1 });
/** 屏幕、招牌：白天也看得见，只发亮、不照明（理由同上） */ export const glow = (m: Mesh, c: RGB, k = .4): Mesh => m.mat('seam', 'concrete', c, { lit: k });

// ───────── 墙身 ─────────
/** 环形的水平面：外圈 o、内圈 i 点数相同 */
export function rim(m: Mesh, i: P[], o: P[], y: number, up = true) { for (let k = 0; k < o.length; k++) { const j = (k + 1) % o.length; m.quad([[o[k][0], y, o[k][1]], [o[j][0], y, o[j][1]], [i[j][0], y, i[j][1]], [i[k][0], y, i[k][1]]], [0, up ? 1 : -1, 0], [[o[k][0], o[k][1]], [o[j][0], o[j][1]], [i[j][0], i[j][1]], [i[k][0], i[k][1]]], up ? 1 : .5); } }
/** 朝下的多边形面（楼板底、雨棚底） */
export const soffit = (m: Mesh, p: P[], y: number) => face(m, p.map(q => [q[0], y, q[1]]), [0, -1, 0]);
/** 嵌在构件里的光带；night 为真时只在夜里亮 */ export const seam = (m: Mesh, k = .5, night = true, c: RGB = LINE): Mesh => m.mat('seam', 'concrete', c, { lit: k, soot: night ? 1 : 0 });
/** 平移、转向 */ export const shift = (p: P[], s: number, t: number, a = 0): P[] => { const c = Math.cos(a), d = Math.sin(a); return p.map(q => [s + q[0] * c - q[1] * d, t + q[0] * d + q[1] * c]); };
/** 圆边平板：y 是板面，t 是厚度。下缘往里收，外沿嵌一条光带 */
export function slab(m: Mesh, p: P[], y: number, t: number, o: { under?: boolean; seam?: number; c?: RGB; top?: RGB | null; seed?: number } = {}) {
  if (p.length <= 12) { plate(m, o.c, o.seed); m.loft(p, p, y - t, y, { v0: 0, flat: true }); if (o.top !== null) m.cap(p, y); return; } /* 最远一级只剩一圈边 */
  const lo = off(p, -t * .85); plate(m, o.c, o.seed); m.loft(lo, p, y - t, y - t * .4, { v0: 0, ao0: .85 }); m.loft(p, p, y - t * .4, y, { v0: 0, flat: true }); if (o.under) soffit(m, lo, y - t); if (o.top !== null) { if (o.top) m.mat('pave', 'concrete', o.top, { wear: .04 }); m.cap(p, y); } if (o.seam) { seam(m, o.seam); const q = off(p, Math.max(.04, t * .03)); m.loft(q, q, y - t * .36, y - t * .2, { v0: 0, flat: true }); }
}
/** 玻璃栏板和扶手 */
export function rail(m: Mesh, p: P[], y: number, fine: boolean) { use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); m.loft(p, p, y, y + 1.05, { v0: .8, flat: true }); if (!fine) return; const i = off(p, -.08); m.loft([...i].reverse(), [...i].reverse(), y, y + 1.05, { v0: .8, flat: true }); metal(m, HUE.silver); m.loft(off(p, .05), off(p, .05), y + 1.05, y + 1.14, { v0: 0, flat: true }); rim(m, off(p, -.12), off(p, .05), y + 1.14); }
/** 裙房：和街坊同一种台地。圆角白板夹着通高玻璃，每层挑出不同；二层是离街 8 米、绕楼一圈的步行平台。返回屋面高度。N 是平台以上的层数 */
export const roofOf = (N: number, lh = 7.6) => WALK + N * lh;
export function podium(p: Pen, a: number, b: number, R: number, N: number, o: { seed?: number; lh?: number; amp?: number; lit?: number; c?: RGB; glass?: RGB; sty?: StyName } = {}): number {
  const m = p.f(), { lod } = p, near = lod > 1, n = lod > 2 ? 8 : near ? 5 : lod ? 4 : 2, sd = o.seed ?? 1, lh = o.lh ?? 7.6, amp = o.amp ?? 6, e = (i: number) => i <= 1 ? 0 : amp * (.5 + .5 * Math.sin(i * 1.4 + sd)), Y = (i: number) => i ? WALK + (i - 1) * lh : 0, q = (d: number) => rr(a - d, b - d, R - d, n), g = { sty: o.sty ?? 'clear' as StyName, tint: o.glass ?? HUE.silver, lit: o.lit ?? .9 }; m.aoLo = .75;
  if (!lod) { use(m, { ...g, seed: sd }); m.loft(q(4), q(4), -2.5, Y(N + 1) - 1, { v0: 0, ao0: .7 }); slab(m, q(0), WALK, 1.3, { c: o.c }); slab(m, q(e(N + 1)), Y(N + 1), 1.4, { c: o.c }); return Y(N + 1); }
  for (let i = 0; i <= N; i++) { const d = i ? Math.max(e(i), e(i + 1)) + 2.8 : 5; use(m, { ...g, seed: sd + i }); m.loft(q(d), q(d), i ? Y(i) : -2.5, Y(i + 1) - .8, { v0: i ? 0 : -2.5, ao0: .62, ao1: .85 }); }
  for (let i = 1; i <= N + 1; i++) { slab(m, q(e(i)), Y(i), i === 1 ? 1.3 : 1.05, { under: near, seam: i === 1 ? .6 : i === N + 1 || i % 2 ? .4 : 0, c: o.c, top: HUE.white, seed: sd }); if (near && i === 1) rail(m, q(.35), Y(i), lod > 2); }
  if (near) { plate(m, o.c, sd); const S = [[1, 0, b - R], [0, 1, a - R]] as const; for (const [u, v, l] of S) for (const f of [-1, 1]) { const L = u ? b - R : a - R, k = Math.max(1, Math.round(L * 2 / 17)); void l; for (let i = 0; i <= k; i++) { const w = -L + 2 * L * i / k, s = u ? f * (a - 1.9) : w, t = v ? f * (b - 1.9) : w; m.tube(s, -.5, t, .34, WALK - 1.2, 1.05, lod > 2 ? 12 : 4, false); } } lit(m, COOL, .75); for (const f of [-1, 1]) { const A = a - R, B = b - R; if (A > 4) m.box(0, WALK - 1.36, f * (b - 3.4), A, WALK - 1.3, .12, { bottom: true, top: false }); if (B > 4) m.box(f * (a - 3.4), WALK - 1.36, 0, .12, WALK - 1.3, B, { bottom: true, top: false }); } }
  return Y(N + 1);
}
/** 空中花园：沿着一圈轮廓的花池，池边一道白沿，里面是草、灌木和树；w 是花池最宽多少，h 是树高上限 */
export function grove(S: Site, s: number, t: number, da: number, O0: P[], y: number, w: number, seed: number, o: { h?: number; full?: number; people?: number } = {}) {
  let R = 0; for (const q of O0) R = Math.max(R, Math.hypot(q[0], q[1])); S.put(s, t, da, R, 1, p => {
    const m = p.f(y), r = rng(seed * 131 + 9), near = p.lod > 2 ? 2 : p.lod > 1 ? 1 : 0, O = off(O0, -1.4), I = off(O0, -1.4 - w), at = (a: P, b: P, k: number): P => [mix(a[0], b[0], k), mix(a[1], b[1], k)], T: [number, number, number][] = [], hm = o.h ?? 9;
    for (let k = 0; k < O.length; k++) { const l = (k + 1) % O.length, L = Math.hypot(O[l][0] - O[k][0], O[l][1] - O[k][1]), c = L < 14 ? 1 : Math.max(1, Math.round(L / 26)), g = L < 14 ? 0 : 1.8 / L;
      for (let i = 0; i < c; i++) { const u = i / c + g, v = (i + 1) / c - g, deep = .55 + r() * .45, keep = r() < (o.full ?? .85), o0 = at(O[k], O[l], u), o1 = at(O[k], O[l], v), i0 = at(o0, at(I[k], I[l], u), deep), i1 = at(o1, at(I[k], I[l], v), deep), q: P[] = [o0, o1, i1, i0], cx = (o0[0] + o1[0] + i0[0] + i1[0]) / 4, cz = (o0[1] + o1[1] + i0[1] + i1[1]) / 4, A = L * (v - u) * w * deep, sh = [r(), r()]; if (!keep || A < 1.5) continue;
        plate(m, HUE.white, seed); m.loft(q, q, 0, .62, { v0: 0, ao0: .7, flat: true }); if (near > 1) m.cap(q, .62); const e = q.map(z => at(z, [cx, cz], .04)); m.mat('crown', 'grass', LEAF[Math.floor(sh[0] * 3)], { seed: seed + k * 7 + i }); m.cap(e, near > 1 ? .66 : .62); if (near && sh[1] < (near > 1 ? .45 : .2) && A > 20) { const h = e.map(z => at(z, [cx, cz], .3)), t2 = h.map(z => at(z, [cx, cz], .12)); m.loft(h, t2, .6, 1.6, { v0: 0, ao0: .6 }); m.cap(t2, 1.6); }
        const N = y > 60 ? Math.min(4, A / 66 + r() * .8) : Math.min(5, A / 50 + r() * .8); for (let j = 0; j < N; j++) { const z = at(at(o0, o1, .1 + r() * .8), at(i0, i1, .1 + r() * .8), .25 + r() * .5); T.push([z[0], z[1], hm * (.55 + r() * .45)]); } } }
    /* 近处每五棵有一棵画全枝叶，其余用中一级的树；高处的花园走不进去，全用中一级：一座楼有几百棵，全画细的单是树就有十几万面 */ if (near) for (const [i, [a, b, h]] of T.entries()) { if (near < 2 && i % 5 > 1) continue; const [x, z] = p.w(a, b); tree(p.m, p.lf, x, p.y + y + .5, z, h, rng(seed * 7 + Math.round(a * 13 + b)), near > 1 ? i % 5 || y > 60 ? 2 : 3 : i % 5 ? 1 : 2); } p.f(y);
    if (near > 1) for (let i = 0; i < (o.people ?? 5); i++) { const k = Math.floor(r() * O.length), q = at(O[k], I[k], 1.5 + r()), e = Math.floor(r() * 9999); guest(m, q[0], 0, q[1], r() * 6.28, e, false, { step: r() < .5 ? .28 : 0, coat: COATS[e % COATS.length] }); }
  });
}
const LEAF: RGB[] = [mx(MC.olive, MC.alloy, 0, 1.03), mx(MC.olive, MC.alloy, 0, 1.2), mx(MC.olive, MC.straw, .22, 1.05)];
/** 天桥经过的地方，桥下不种高树 */ const WAYS = new WeakMap<object, [P, P][]>();
const clear = (S: Site, s: number, t: number, d: number) => (WAYS.get(S.e) ?? []).every(([a, b]) => { const x = b[0] - a[0], y = b[1] - a[1], k = Math.max(0, Math.min(1, ((s - a[0]) * x + (t - a[1]) * y) / (x * x + y * y))); return Math.hypot(a[0] + x * k - s, a[1] + y * k - t) > d; });
/** 8 米高的天桥：微微拱起的白色薄梁、玻璃栏板、腰上一条光带，长的中间立一两根分叉的细墩；end 在对面桥头旁边立一座玻璃电梯筒 */
export function bridge(S: Site, a: P, b: P, seed: number, end = false) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), l = L / 2; if (L < 3) return; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, busy = (s: number, t: number, r: number) => onRing(here, a[0] + ux * (s + l) - uz * t, a[1] + uz * (s + l) + ux * t, r), piers: number[] = [], K = Math.floor(L / 46); /* 桥墩落在路上就沿桥往两边找最近的空处 */ for (let i = 1; i <= K; i++) { const s0 = -l + L * i / (K + 1); for (let d = 0; d < 24; d += 1.5) { const s = [s0 - d, s0 + d].find(s => Math.abs(s) < l - 6 && !busy(s, 0, 1.2)); if (s !== undefined) { piers.push(s); break; } } } let foot = l - 4.6; while (foot > l - 24 && busy(foot, 5.2, 2.6)) foot -= 1.5; if (!WAYS.has(S.e)) WAYS.set(S.e, []); WAYS.get(S.e)!.push([a, b]); S.put((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]), l + 5, 1, p => {
    const m = p.f(), { lod } = p, near = lod > 1, n = Math.max(2, Math.round(L / (lod > 2 ? 4 : near ? 8 : lod ? 16 : 60))), up = Math.min(2.4, L * .025), Y = (s: number) => WALK - .02 + up * (1 - (s / l) ** 2), q = (s: number, t: number, h: number) => [s, Y(s) + h, t], S0 = (i: number) => -l + i / n * L, strip = (t0: number, h0: number, t1: number, h1: number) => { for (let i = 0; i < n; i++) { const s = S0(i), e = S0(i + 1); m.poly([q(s, t0, h0), q(e, t0, h0), q(e, t1, h1), q(s, t1, h1)]); m.poly([q(e, -t0, h0), q(s, -t0, h0), q(s, -t1, h1), q(e, -t1, h1)]); } };
    m.mat('pave', 'concrete', HUE.white, { seed, wear: .04 }); for (let i = 0; i < n; i++) { const s = S0(i), e = S0(i + 1); m.poly([q(s, 2.6, 0), q(e, 2.6, 0), q(e, -2.6, 0), q(s, -2.6, 0)]); if (lod) m.poly([q(s, -.8, -.95), q(e, -.8, -.95), q(e, .8, -.95), q(s, .8, -.95)]); } plate(m, HUE.white, seed); strip(.8, -.95, 2.95, -.12); strip(2.95, -.12, 2.95, .12); if (!lod) return; strip(2.95, .12, 2.6, .12); seam(m, .6); strip(2.98, -.04, 2.98, .06); if (near) { use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); strip(2.72, .12, 2.86, 1.15); strip(2.84, 1.15, 2.7, .12); }
    plate(m, HUE.white, seed); for (const s of piers) { const h = Y(s) - .9, c = lod > 2 ? 10 : 5; m.limb([[s, -.5, 0], [s, h * .5, 0]], [.7, .5], c); for (const e of [-1, 1]) m.limb([[s, h * .46, 0], [s, h * .8, e * .9], [s, h, e * 1.9]], [.46, .34, .42], c); }
    if (end) { const s = foot, t = 5.2, c = lod > 2 ? 16 : 8; use(m, { sty: 'clear', tint: HUE.silver, lit: .9, seed }); m.tube(s, 0, t, 2, WALK + 3.2, 2, c, false); plate(m, HUE.white, seed); m.tube(s, WALK + 3.2, t, 2.5, WALK + 3.6, 2.2, c); m.tube(s, 0, t, 2.3, .35, 2.2, c); m.box(s, WALK - .7, 3.2, 1.4, WALK - .02, .8, { bottom: true }); seam(m, .6); m.tube(s, WALK + 3.02, t, 2.06, WALK + 3.18, 2.06, c, false); }
    if (lod > 2 && !p.m.far) { const r = rng(seed * 17); for (let i = 0; i < L / 11; i++) { const s = (r() * 2 - 1) * l * .92, e = Math.floor(r() * 9999); folk(m, s, Y(s) + .02, (r() - .5) * 3.6, r() < .5 ? 0 : Math.PI, e, false, { step: .3, coat: COATS[e % COATS.length] }); } }
  });
}
/** 一条 8 米高的长平台，中间一排树杈一样分叉的柱子托着：[中心 s、t, 半长, 半宽, 圆角] */
export type Deck = [number, number, number, number, number];
export function deck(S: Site, [s, t, a, b, R]: Deck) {
  S.put(s, t, 0, Math.max(a, b), 0, p => { const m = p.f(), near = p.lod > 1, q = rr(a, b, R, p.lod > 2 ? 8 : near ? 5 : 2), L = Math.max(a, b), w = Math.min(a, b) * .58, long = b > a, at = (u: number, y: number, v: number) => long ? [v, y, u] : [u, y, v]; slab(m, q, WALK, 1.3, { under: near, seam: .6, top: HUE.white }); if (near) rail(m, off(q, -.35), WALK, p.lod > 2); if (!p.lod) return; plate(m, HUE.white, 3); const n = Math.max(2, Math.round(L * 2 / 36)); for (let i = 0; i < n; i++) { const u = -L + (i + .5) * 2 * L / n; m.limb([at(u, -.5, 0), at(u, 3.4, 0)], [.8, .6], p.lod > 2 ? 12 : 6); for (const e of [-1, 1]) m.limb([at(u, 3, 0), at(u, 5.4, e * w * .46), at(u, WALK - 1.2, e * w)], [.55, .42, .6], p.lod > 2 ? 10 : 5); } });
}
/** 正门：步行平台往外鼓出一片圆角的白檐，两根分叉的柱子，檐口上立着楼名，檐下是转门。原点在平台边上，+t 朝外 */
export function porch(S: Site, txt: string, s: number, t: number, da: number, W = 17, c: RGB = COOL) {
  S.put(s, t, da, W + 2, 1, p => { const m = p.f(), near = p.lod > 1, n = p.lod > 2 ? 8 : 4, q = shift(rr(W, 9, 8, n), 0, 1); slab(m, q, WALK + .5, 1.9, { under: near, seam: .8, top: HUE.white }); plate(m, HUE.white, 5); for (const e of [-1, 1]) { m.limb([[e * W * .6, 0, 4], [e * W * .6, 3.6, 4]], [.75, .55], near ? 12 : 5); for (const f of [-1, 1]) m.limb([[e * W * .6, 3.2, 4], [e * W * .6 + f * 1.3, 5.2, 4], [e * W * .6 + f * 3.2, WALK - 1.3, 4]], [.52, .42, .62], near ? 10 : 4); } if (txt) { glow(m, c, .34); const L = [...txt].length, h = Math.min(2.8, W * 1.5 / L / 1.4); text(m, txt, 0, WALK + .8, 8.4, h, { step: h * 1.45, w: h * .11 }); } if (!near) return; doors(p.at(0, -4.5, 0, true), 7, 4); lit(p.f(), COOL, .85); m.tube(0, WALK - 1.5, 2, 3.4, WALK - 1.38, 3.4, 24, false); soffit(m, shift(oval(0, 0, 3.4, 3.4, 24), 0, 2), WALK - 1.5); }); shine(S, 6, 9, 24);
}
/** 平台接到周围裙房的二层平台上（links.ts）。decks 是这处地标的平台：[中心 s、t, 半长, 半宽, 圆角] */
export function connect(S: Site, id: string, decks: [number, number, number, number, number][], max = 120) {
  const ring = (s: number, t: number, a: number, b: number, R: number, w = 0): P[] => { const o = shift(rr(a, b, R, 6), s, t, w), e: P[] = []; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5)); for (let k = 0; k < n; k++) e.push([mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)]); } return e; }, mine = decks.map(d => ring(...d));
  for (const [i, [s, t, a, b, R, w]] of (NEAR[id] ?? []).entries()) { let best = max, A: P | undefined, B: P | undefined; for (const o of ring(s, t, a, b, R, w)) for (const d of mine) for (const q of d) { if (q[1] > 0 && Math.min(Math.abs(q[0]), Math.abs(o[0])) < 28) continue; /* 正门前面不架桥 */ const l = Math.hypot(q[0] - o[0], q[1] - o[1]); if (l < best) { best = l; A = q; B = o; } } if (A && B) { const l = Math.max(1, best), x = (B[0] - A[0]) / l, y = (B[1] - A[1]) / l; bridge(S, [A[0] - x * .8, A[1] - y * .8], [B[0] + x * .8, B[1] + y * .8], 40 + i, true); } }
}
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
export function top(m: Mesh, p: P[], y: number, h = 1.2, c: RGB = HUE.steel, seed = 1) { m.mat('pave', 'concrete', HUE.pale, { seed, wear: .05 }); m.cap(p, y); if (h > 0) { const i = off(p, -.45); metal(m, c, seed); m.loft([...i].reverse(), [...i].reverse(), y, y + h, { v0: 0, ao0: .6, flat: true }); rim(m, i, p, y + h); } }

// ───────── 设备 ─────────
/** 航空障碍灯 */ export const beacon = (m: Mesh, s: number, y: number, t: number, k = .5, seed = 1) => { m.mat('glow', 'concrete', ALARM, { lit: .85, green: 1, seed }); m.box(s, y, t, k, y + k * 1.8, k, { bottom: true }); };
/** 冷却风机：圆筒、叶片 */
export function fan(m: Mesh, s: number, y: number, t: number, R: number, h: number, near: boolean, c: RGB = HUE.silver) { metal(m, c); m.tube(s, y, t, R, y + h, R * 1.04, near ? 16 : 8, false); flat(m, HUE.coal); m.cap(oval(s, t, R * .97, R * .97, near ? 12 : 6), y + h * .7); if (near) { metal(m, HUE.lead); for (let i = 0; i < 5; i++) { const a = i * 1.2566; m.frameBox(s + Math.cos(a) * R * .5, y + h * .74, t + Math.sin(a) * R * .5, Math.cos(a), Math.sin(a), R * .44, .06, R * .13); } m.box(s, y + h * .7, t, R * .14, y + h * .84, R * .14); } }
/** 楼顶设备：几只圆角的白色长罩，侧面一圈格栅，顶上一条槽。画笔原点放在屋面中心，a、b 是能用的半长半宽 */
export function units(p: Pen, a: number, b: number, seed: number) {
  const m = p.f(), r = rng(seed), near = p.lod > 2, n = Math.max(1, Math.round(a / 13)), k = Math.max(1, Math.round(b / 9)), da = a * 2 / n, db = b * 2 / k; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { if (n * k > 2 && r() < .2) continue; const w = da * (.3 + r() * .14), d = Math.min(db * .34, 3.6), h = 2.2 + r() * 1.6, q = shift(rr(w, d, d * .9, near ? 5 : 2), -a + (i + .5) * da, -b + (j + .5) * db); if (p.lod > 1) { flat(m, HUE.slate); const g = off(q, -.25); m.loft(g, g, 0, h * .4, { v0: 0, flat: true }); } plate(m, HUE.white, seed); m.loft(q, q, p.lod > 1 ? h * .4 : 0, h * .86, { v0: 0, flat: true }); m.loft(q, off(q, -h * .22), h * .86, h, { v0: 0, flat: true }); m.cap(off(q, -h * .22), h); }
}
/** 屋面擦窗机：轨道、转台、吊臂、钢索和吊篮。画笔放在女儿墙头，+t 朝楼外；H 是吊篮放下去多深 */
export function gondola(p: Pen, H: number, L = 14, reach = 3.2) {
  const m = p.f(); metal(m, HUE.steel, 4); if (p.lod < 2) return; for (const e of [-3.2, -5]) m.box(0, -.6, e, L, -.42, .14); plate(m, HUE.white, 5); m.box(0, -.42, -4.1, 1.7, 1.3, 1.3); m.box(0, 1.3, -4.1, .8, 3.2, .8); m.bar([0, 3, -5.4], [0, 3.6, reach], .55, .7); m.box(0, 3.3, reach, 2.7, 3.8, .22, { bottom: true });
  flat(m, HUE.coal); for (const e of [-2.4, 2.4]) m.bar([e, 3.4, reach], [e, -H + 1.2, reach], p.lod > 2 ? .04 : .09); metal(m, HUE.silver, 6); m.box(0, -H, reach, 2.7, -H + .14, .45, { bottom: true }); for (const f of [-.45, .45]) for (const y of [.55, 1.1]) m.bar([-2.7, -H + y, reach + f], [2.7, -H + y, reach + f], .06); if (p.lod > 2) for (const f of [-.45, .45]) for (let s = -2.7; s < 2.8; s += .9) m.bar([s, -H, reach + f], [s, -H + 1.1, reach + f], .05);
}
/** 连廊接口：楼面上伸出来的一截套筒，法兰、对开门、信号灯；通道以后从这里接出去。+t 朝楼外 */
export function port(p: Pen, w = 5, h = 6) {
  const m = p.f(); plate(m, HUE.white, 9); m.box(0, 0, 1.6, w, h, 2.6, { bottom: true }); m.box(0, -.5, 4.1, w + .7, h + .5, .5, { bottom: true }); if (p.lod < 2) return; flat(m, HUE.coal); m.box(0, .4, 4.62, w - .7, h - .5, .06); metal(m, HUE.steel, 3); for (const e of [-1, 1]) { m.box(e * (w - .7) / 2, .5, 4.72, (w - .9) / 2, h - .6, .06); } for (const e of [-1, 1]) m.bar([e * w * .8, -.4, 3.6], [e * w * .5, -h * .9, -.6], .5);
  lit(m, COOL, .8); m.box(0, h - .35, 4.8, w * .7, h - .15, .1, { bottom: true }); if (p.lod > 2) { beacon(m, w + .3, h + .5, 4.1, .16, 3); metal(m, HUE.silver); for (let k = 0; k < 12; k++) { const a = k / 12, s = (a < .5 ? a * 4 - 1 : 3 - a * 4) * w; m.box(s, a < .5 ? -.42 : h + .12, 4.68, .14, a < .5 ? -.16 : h + .38, .12, { bottom: true }); } }
}
/** 桅杆：一根收尖的白杆，近处看得见三道环 */
export function mast(p: Pen, H: number, w: number, seed = 1) { const m = p.f(); plate(m, HUE.white, seed); m.limb([[0, 0, 0], [0, H * .5, 0], [0, H, 0]], [w * .5, w * .26, w * .05], p.lod > 2 ? 12 : p.lod ? 6 : 3); if (p.lod > 1) for (const k of [.35, .65, 1]) { beacon(m, k < 1 ? w * (.5 - .45 * k) : 0, H * k, 0, Math.max(.3, w * .08), seed); if (k < 1) { seam(m, .7); m.tube(0, H * k - .5, 0, w * (.53 - .46 * k), H * k - .2, w * (.53 - .46 * k), 12, false); } } }

// ───────── 入口 ─────────
/** 雨棚：前薄后厚的板、下面的肋和筒灯、两侧拉杆。+t 朝外，h 是板底高 */
export function canopy(p: Pen, w: number, d: number, h: number, o: { c?: RGB; rods?: boolean; n?: number } = {}) {
  const m = p.f(), n = o.n ?? Math.max(2, Math.round(w / 4)); plate(m, o.c ?? HUE.white, 2); face(m, [[-w, h + 1.1, 0], [w, h + 1.1, 0], [w, h + .45, d], [-w, h + .45, d]], [0, 1, .08]); m.quad([[-w, h, d], [w, h, d], [w, h + .45, d], [-w, h + .45, d]], [0, 0, 1], [[0, 0], [w * 2, 0], [w * 2, .45], [0, .45]]); for (const e of [-1, 1]) face(m, [[e * w, h, 0], [e * w, h, d], [e * w, h + .45, d], [e * w, h + 1.1, 0]], [e, 0, 0]); metal(m, HUE.steel, 3); face(m, [[-w, h, 0], [w, h, 0], [w, h, d], [-w, h, d]], [0, -1, 0]);
  if (p.lod < 2) return; for (let i = 0; i <= n; i++) m.box(-w + i * 2 * w / n, h - .22, d * .5, .09, h, d * .48, { bottom: true }); lit(m, COOL, .9); for (let i = 0; i < n; i++) for (const e of p.lod > 2 ? [.3, .7] : [.6]) m.box(-w + (i + .5) * 2 * w / n, h - .1, d * e, .22, h - .02, .22, { bottom: true }); if (o.rods) { metal(m, HUE.silver); for (let i = 0; i <= n; i += 2) m.bar([-w + i * 2 * w / n, h + .6, d * .8], [-w + i * 2 * w / n, h + d * .75, .1], .14); }
}
/** 一排玻璃门：旋转门居中，两边平开门；后面是亮着的门厅。+t 朝外 */
export function doors(p: Pen, n: number, h = 3.4) {
  const m = p.f(), near = p.lod > 2; for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 4.4; if (i % 2 === 0) { metal(m, HUE.silver); m.tube(s, h - .5, .4, 1.75, h, 1.75, near ? 16 : 8); m.tube(s, 0, .4, 1.8, .06, 1.8, near ? 16 : 8); use(m, { sty: 'clear', tint: HUE.silver, lit: .4, seed: 5 }); for (let k = 0; k < 4; k++) { const a = k * 1.5708 + i * .4; m.frameBox(s + Math.cos(a) * .8, .06, .4 + Math.sin(a) * .8, Math.cos(a), Math.sin(a), .8, h - .6, .025); } metal(m, HUE.steel); for (let k = 0; k < (near ? 8 : 4); k++) { const a = k / (near ? 8 : 4) * 6.283 + .39; if (Math.abs(Math.sin(a)) > .8) continue; m.box(s + Math.cos(a) * 1.75, 0, .4 + Math.sin(a) * 1.75, .05, h - .5, .05); } } else { metal(m, HUE.silver); for (const e of [-1.9, 0, 1.9]) m.box(s + e, 0, .1, .06, h, .08); m.box(s, h - .2, .1, 1.95, h, .08, { bottom: true }); if (near) { flat(m, HUE.steel); for (const e of [-.25, .25]) m.box(s + e, .9, .22, .02, 1.5, .02, { bottom: true }); } } }
}
/** 台阶：从 0 到 h，沿 +t 往下走。远处合成一个斜面 */
export function steps(p: Pen, a: number, h: number, c: RGB = HUE.stone, run = .36) { const m = p.f(), n = Math.max(2, Math.round(h / .16)), d = n * run; flat(m, c, .2); if (p.lod < 2) { face(m, [[-a, h, 0], [a, h, 0], [a, 0, d], [-a, 0, d]], [0, 1, .4]); return; } const k = p.lod > 2 ? 1 : 3, N = Math.ceil(n / k); for (let i = 0; i < N; i++) { const y = h * (1 - (i + 1) / N) + h / N, t0 = i * d / N; m.box(0, y - h / N - .02, t0 + d / N / 2, a, y, d / N / 2); } if (p.lod > 2 && a > 8) { metal(m, HUE.silver); for (let s = -a; s <= a + .1; s += a / Math.max(1, Math.round(a / 9))) { m.bar([s, h + .95, 0], [s, .95, d], .06); for (let i = 0; i <= 4; i++) m.bar([s, h * (1 - i / 4) - .05, d * i / 4], [s, h * (1 - i / 4) + .95, d * i / 4], .05); } } }

// ───────── 大字 ─────────
const BONE = [[1.2, 9.6, 3.8, 9.6, 3.8, 7], [1.2, 9.6, 1.2, 7], [2.4, 8.4, 3.8, 8.4], [.3, 6, .3, 7, 4.8, 7, 4.6, 6.1], [1, 5.4, 1, 0], [1, 5.4, 4, 5.4, 4, .3, 3.2, .5], [1, 3.8, 4, 3.8], [1, 2.2, 4, 2.2]];
/** 公用字库里没有的字，写法同 hanzi.ts */
const G: Record<string, number[][]> = {
  云: [[2, 9, 8, 9], [.4, 6, 9.6, 6], [4.6, 6, 2.4, 1.4, 7.8, 1.9], [6.6, 3.6, 8.6, .3]],
  间: [[1.6, 9.9, 2.4, 8.8], [1, 7.8, 1, 0], [3.4, 9.2, 9, 9.2, 9, .4, 7.8, .6], [3.2, 6.8, 6.8, 6.8, 6.8, 1.8, 3.2, 1.8, 3.2, 6.8], [3.2, 4.3, 6.8, 4.3]],
  6: [[7, 9, 4.6, 9, 3, 6.6, 3, 1.8, 4.2, .6, 6, .6, 7.2, 1.8, 7.2, 4, 6, 5.2, 4.2, 5.2, 3, 4]],
  避: [[1, 9.4, 1.9, 8.3], [.3, 6.4, 1.9, 6.4, 1.5, 2.2], [.2, .6, 1.6, 1.9, 3.4, .6, 9.9, .3], [3, 9.2, 5.6, 9.2, 5.6, 7.2, 3, 7.2], [3, 9.2, 3, 4.6, 2.4, 2.4], [3.5, 5.6, 5.6, 5.6, 5.6, 2.8, 3.5, 2.8, 3.5, 5.6], [7.8, 9.9, 8.1, 9], [6.2, 8.8, 9.8, 8.8], [7, 8.4, 7.3, 7], [9, 8.4, 8.6, 7], [6, 6.7, 9.9, 6.7], [6.3, 4.4, 9.7, 4.4], [8, 6.7, 8, 1.4]],
  难: [[.4, 8.4, 4.2, 8.4, 2.6, 4, .3, .8], [.8, 6.6, 4.4, 1.4], [5.9, 9.9, 4.6, 6.6], [5.4, 8, 5.4, 0], [7.2, 9.8, 7.8, 8.7], [5.4, 7.9, 9.7, 7.9], [5.4, 5.6, 9.3, 5.6], [5.4, 3.3, 9.3, 3.3], [5.4, .7, 9.9, .7], [7.5, 7.9, 7.5, .7]],
  致: [[.4, 9.2, 5, 9.2], [2.8, 9.2, 1, 6.6, 4.4, 7], [3.6, 8.2, 4.8, 6.2], [.7, 4.5, 4.7, 4.5], [2.7, 6.2, 2.7, 1.3], [.2, .9, 5, 1.7], [6.9, 9.9, 5.4, 6.2], [6.2, 7.9, 9.8, 7.9], [8.8, 7.9, 7.6, 3, 5, .2], [6.2, 5.6, 7.6, 2.4, 9.9, .3]],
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
  肯: [[5, 9.9, 5, 6.9], [5, 8.6, 8.2, 8.6], [2.2, 9, 2.2, 6.9], [.6, 6.9, 9.4, 6.9], [2.4, .2, 2.4, 5.4, 7.8, 5.4, 7.8, .3, 6.7, .5], [2.4, 3.8, 7.8, 3.8], [2.4, 2.2, 7.8, 2.2]],
  打: [[.2, 7.4, 3.9, 7.4], [2.2, 9.9, 2.2, .4, 1.1, .8], [.1, 3.4, 3.9, 4.9], [4.7, 8.6, 9.9, 8.6], [7.4, 8.6, 7.4, .4, 6, .8]],
  鸡: [[.4, 8.8, 4, 8.8, 2.8, 4.6, .3, .8], [.8, 6.8, 4.2, 1.2], [6.8, 9.9, 6.2, 8.8], [5.2, 8.7, 8.8, 8.7, 8.8, 5.6, 7.9, 5.8], [5.2, 8.7, 5.2, 4.4, 9.6, 4.4, 9.4, .4, 8.3, .7], [6.8, 7.6, 7.6, 6.8], [4.8, 2.4, 8.2, 2.4]],
  咖: [[.4, 7.6, 2.4, 7.6, 2.4, 2.8, .4, 2.8, .4, 7.6], [3.1, 7.2, 6.4, 7.2, 6.2, .8, 5.4, 1], [4.7, 9.6, 4.5, 3.6, 3, .4], [7.2, 7.6, 9.8, 7.6, 9.8, 1.4, 7.2, 1.4, 7.2, 7.6]],
  啡: [[.4, 7.6, 2.4, 7.6, 2.4, 2.8, .4, 2.8, .4, 7.6], [5.6, 9.7, 5.4, 3, 4, .3], [3.4, 8, 5.6, 8], [3.4, 5.8, 5.6, 5.8], [3.2, 3.4, 5.5, 3.8], [7.4, 9.7, 7.4, .2], [7.4, 8, 9.8, 8], [7.4, 5.8, 9.8, 5.8], [7.4, 3.6, 9.9, 3.6]],
  居: [[1.6, 9.3, 9, 9.3, 9, 7.2, 1.6, 7.2], [1.6, 9.3, 1.5, 4, .3, .4], [2.6, 5.4, 9.8, 5.4], [6, 6.8, 6, 3.4], [3.4, 3.4, 8.8, 3.4, 8.8, .3, 3.4, .3, 3.4, 3.4]],
  住: [[2.8, 9.9, .3, 5.8], [2, 7.2, 2, .1], [6, 9.9, 7, 8.7], [3.9, 7.7, 9.8, 7.7], [4.3, 4.3, 9.5, 4.3], [3.5, .5, 10, .5], [6.9, 7.7, 6.9, .5]],
};
/** 一行大字，(s, y) 是整行底边的中点。默认朝 +t，back 朝 −t；down 竖排时 (s, y) 是第一个字的底边中点。材质由外面先定好 */
export function text(m: Mesh, txt: string, s: number, y: number, t: number, h: number, o: { step?: number; w?: number; back?: boolean; down?: boolean } = {}) {
  const f = o.back ? -1 : 1, step = o.step ?? h * 1.22, w = o.w ?? h * .1, C = [...txt], k = h / 10; C.forEach((c, i) => { const mid = o.down ? s : s + f * (i - (C.length - 1) / 2) * step, y0 = o.down ? y - i * step : y, g = G[c]; if (!g) { hanzi(m, c, mid - f * h / 2, y0, t, h, { w, d: w, back: o.back, flat: m.far && h < 8 }); return; } const at = (u: number, v: number) => [mid + f * (u - 5) * k, y0 + v * k, t]; for (const l of g) for (let j = 0; j + 3 < l.length; j += 2) m.bar(at(l[j], l[j + 1]), at(l[j + 2], l[j + 3]), w, w); });
}

/** 架在楼顶的停机坪，y 是屋面离地高 */
export const padAt = (S: Site, s: number, t: number, y: number, R: number, seed: number) => { const [x, z] = S.w(s, t), c = Math.cos(S.a), d = Math.sin(S.a); S.e.items.push({ ...pad(x, 0, z, c, d, R, seed), min: 1, build: (m, g, lod, gy) => { const n = m.lamps.length; pad(x, g + y, z, c, d, R, seed).build(m, g, lod, gy); plate(m); /* 坪边的灯只发亮，不照明 */ m.lamps.length = n; } }); };
/** 楼名牌：深色底板上的亮字，(原点) 是字的底边中点。朝 +t */
export const sign = (p: Pen, txt: string, h: number, w: number, c: RGB = COOL) => { const m = p.f(); metal(m, HUE.slate, 3); m.box(0, -h * .35, 0, w, h * 1.35, .5, { bottom: true }); m.mat('seam', 'concrete', c, { lit: .34 }); text(m, txt, 0, 0, .8, h, { step: h * 1.4, w: h * .072 }); };

// ───────── 广场 ─────────
/** 照亮地面的灯：最近登记的那件构件上加一盏 */
export const shine = (S: Site, h: number, I: number, R = h * 2, warm = false) => { const i = S.e.items[S.e.items.length - 1]; (i.lamps ??= []).push(i.x, i.z, h, I, warm ? R : -R); /* 半径取负数是冷白灯 */ };
/** 路灯：细杆，顶上一片薄灯头 */
export function post(S: Site, s: number, t: number, da = 0, h = 8, c: RGB = COOL) { S.put(s, t, da, 4, 1, p => { const m = p.f(); if (p.lod > 0) { plate(m, HUE.white); m.limb([[0, 0, 0], [-.1, h * .62, 0], [.3, h * .9, 0], [1.6, h + .06, 0]], [.15, .11, .09, .05], p.lod > 2 ? 8 : 4); } lit(m, c, 1); const k = p.lod > 1 ? 0 : p.lod ? .4 : .9; m.box(.8, h - .05 - k, 0, .9 + k * .5, h, .17 + k, { bottom: true }); }); shine(S, h, 5, h * 2, c === WARM); }
/** 广场沿边的一圈灯：细杆托着一片圆盘，隔三十来米一盏，照亮广场的边和外面的环路。原来街上亮、广场全黑。碰到停着的车、花池和接进来的路就往旁边挪 */
function edgeLamps(S: Site, id: string) {
  const Q = off(court(id), -3), L = Q.map((a, i) => { const b = Q[(i + 1) % Q.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); }), all = L.reduce((a, b) => a + b, 0), n = Math.round(all / 33), at = (d: number): [P, number] => { let k = ((d % all) + all) % all, i = 0; while (k > L[i] && i < L.length - 1) k -= L[i++]; const a = Q[i], b = Q[(i + 1) % Q.length], u = (b[0] - a[0]) / L[i], v = (b[1] - a[1]) / L[i]; return [[a[0] + u * k, a[1] + v * k], Math.atan2(v, u)]; };
  const near = S.e.items.filter(i => i.r < 30), clear = (q: P) => { const [x, z] = S.w(q[0], q[1]); return !onRing(id, q[0], q[1], 1) && !near.some(i => Math.hypot(i.x - x, i.z - z) < (i.lamps?.length ? 12 : Math.min(i.r, 4) + 2)); };
  for (let i = 0; i < n; i++) for (const e of [0, 4, -4, 8, -8]) { const [q, a] = at((i + .5) / n * all + e); if (!clear(q)) continue; S.put(q[0], q[1], a, 5, 1, p => { const m = p.f(), k = p.lod > 2 ? 16 : 8; if (p.lod > 0) { plate(m, HUE.white); m.limb([[0, 0, 0], [0, 5, 0], [0, 8.6, 0]], [.16, .11, .07], p.lod > 2 ? 8 : 4); m.tube(0, 8.7, 0, 1.15, 8.86, 1.05, k); } lit(m, COOL, 1); p.lod > 1 ? (soffit(m, oval(0, 0, 1, 1, k), 8.62), m.tube(0, 8.62, 0, 1, 8.7, 1, k, false)) : m.box(0, 8.2, 0, .9, 8.7, .9, { bottom: true }); }); shine(S, 8.6, 5, 20); break; }
}
/** 树池：石边、种植土、修剪过的绿篱和一排树 */
export function planter(S: Site, s: number, t: number, a: number, b: number, o: { trees?: number; h?: number; seed?: number; da?: number; y?: number; wall?: number } = {}) {
  const Y = o.y ?? 0, w = o.wall ?? .5; S.put(s, t, o.da ?? 0, Math.max(a, b), 1, p => { const m = p.f(Y), r = rng((o.seed ?? 1) * 53 + 7); plate(m, HUE.white, 3); if (p.lod < 2) m.box(0, 0, 0, a, w, b, { top: false }); else { for (const e of [-1, 1]) { m.box(0, 0, e * (b - .2), a, w, .2); m.box(e * (a - .2), 0, 0, .2, w, b - .4); } } m.mat('crown', 'grass', mx(MC.olive, MC.straw, .15, .95), { seed: o.seed ?? 1 }); if (p.lod < 2) m.cap(rect(0, 0, a, b), w); else { m.cap(rect(0, 0, a - .4, b - .4), w - .08); if (p.lod > 2) { const n = Math.max(1, Math.round(a / 1.4)); for (let i = 0; i < n; i++) { const x = -a + (i + .5) * 2 * a / n; m.box(x, w - .1, 0, a / n * .92, w + .35 + r() * .16, Math.max(.3, b - .75)); } } else m.box(0, w - .1, 0, a - .6, w + .42, Math.max(.3, b - .75)); }
    const n = o.trees ?? 0, H = o.h ?? 7; for (let i = 0; i < n; i++) { const L = Math.max(a, b), k = -L + (i + .5) * 2 * L / n + (r() - .5) * 1.2, u = a >= b ? k : 0, v = a >= b ? 0 : k, [x, z] = p.w(u, v), e = o.da ?? 0; if (Y < 1 && !clear(S, s + u * Math.cos(e) - v * Math.sin(e), t + u * Math.sin(e) + v * Math.cos(e), 6)) continue; tree(p.m, p.lf, x, p.y + Y + w - .1, z, H * (.85 + r() * .3), rng((o.seed ?? 1) * 91 + i), p.lod); } });
}
/** 浅水池：石沿、黑底 */
export const pool = (S: Site, s: number, t: number, a: number, b: number, h = .45) => S.put(s, t, 0, Math.hypot(a, b), 1, p => { const m = p.f(); plate(m, HUE.white, 4); if (p.lod < 2) m.box(0, 0, 0, a, h, b, { top: false }); else for (const e of [-1, 1]) { m.box(0, 0, e * (b - .3), a, h, .3); m.box(e * (a - .3), 0, 0, .3, h, b - .6); } m.mat('metal', 'concrete', HUE.pool, { seed: 5, wear: 0 }); m.cap(rect(0, 0, a - (p.lod < 2 ? 0 : .6), b - (p.lod < 2 ? 0 : .6)), p.lod < 2 ? h - .02 : h - .1); });
export const bench = (S: Site, s: number, t: number, da = 0, L = 1.6) => S.put(s, t, da, L + 1, 2, p => { const m = p.f(); plate(m, HUE.white); const q = rr(L, .3, .28, p.lod > 2 ? 5 : 2); m.loft(off(q, -.12), q, 0, .34, { v0: 0, flat: true }); m.loft(q, q, .34, .46, { v0: 0, flat: true }); m.cap(q, .46); });
/** 一排防撞柱 */
export function bollards(S: Site, a: P, b: P, step = 2.4) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step / 8)); for (let k = 0; k < n; k++) S.put(mix(a[0], b[0], (k + .5) / n), mix(a[1], b[1], (k + .5) / n), Math.atan2(b[1] - a[1], b[0] - a[0]), 12, 2, p => { const m = p.f(); for (let i = 0; i < 8; i++) { const s = (i - 3.5) * L / n / 8; plate(m, HUE.white); m.tube(s, 0, 0, .13, .72, .1, p.lod > 2 ? 10 : 4); if (p.lod > 2) { seam(m, .7); m.tube(s, .6, 0, .125, .66, .12, 10, false); } } }); }
const COATS: RGB[] = [HUE.pale, HUE.silver, HUE.steel, HUE.lead, HUE.black, mx(MC.ceramic, MC.concrete, .3), mx(MC.graphite, MC.vaultBlue, .2), mx(MC.graphite, MC.alloy, .5)];
/** 高处的人：引擎在一百来米外就不画小于 0.03 平方米的三角形，人全由小面拼成，会整个消失。衣服里面藏四根大面的杆子，远了还剩一个人影 */
export function guest(m: Mesh, s: number, y: number, t: number, a: number, seed: number, near: boolean, o: Folk = {}) {
  folk(m, s, y, t, a, seed, near, o); const h = (o.h ?? 1.56 + rng(seed * 97 + 13)() * .26) / 1.75, c = Math.cos(a), d = Math.sin(a), at = (f: number, u: number, w: number) => [s + (c * f - d * w) * h, y + u * h, t + (d * f + c * w) * h], st = o.step ?? .1;
  m.mat('plain', 'plaster', o.coat ?? HUE.slate, { seed }); m.bar(at(0, .9, 0), at(0, 1.42, 0), .15); m.mat('plain', 'plaster', HUE.black, { seed }); for (const e of [-1, 1]) m.bar(at(e * st * .9, .1, e * .1), at(0, .92, e * .09), .085); m.mat('plain', 'plaster', mx(MC.canvas, MC.sand, .5), { seed }); m.bar(at(-.012, 1.25, 0), at(-.012, 1.745, 0), .125);
}
/** 市民：衣服是银、白、灰、黑（420）。每组 [s, t, 人数, 半径, 离地高]，每组合成一件 */
export function people(S: Site, g: [number, number, number, number, number?][], seed: number, o: Partial<Folk> = {}) {
  const r = rng(seed * 7 + 1); for (const [s, t, n, R, y] of g) { const w = Array.from({ length: n }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * R; return [Math.cos(a) * d, Math.sin(a) * d, r() * 6.283, Math.floor(r() * 9999), r() < .6 ? .1 + r() * .24 : .05]; }); S.put(s, t, 0, Math.min(14, R + 1), 2, p => { if (p.m.far) return; const m = p.f(y ?? 0); for (const [i, [x, z, a, k, st]] of w.entries()) folk(m, x, 0, z, a, k, p.lod > 2 && i < 2, { coat: COATS[k % COATS.length], pack: k % 9 === 0, hat: false, step: st, ...o }); }); }
}
/** 磁悬浮汽车（420）：停着，离地一掌高。车头朝 +s */
export function pod(p: Pen, c: RGB, seed = 1) {
  const m = p.f(.22), n = p.lod > 2; m.mat('plain', 'concrete', c, { seed, wear: .05 }); const S = [[-2.25, .3, .66, .62], [-1.9, .16, .92, .86], [-.7, .12, .98, .95], [1, .12, .98, .92], [1.95, .2, .74, .84], [2.3, .34, .5, .5]] as const, q = (k: (typeof S)[number]): number[][] => [[k[0], k[1], -k[3]], [k[0], k[1] + (k[2] - k[1]) * .45, -k[3] - .05], [k[0], k[2], -k[3] * .86], [k[0], k[2], k[3] * .86], [k[0], k[1] + (k[2] - k[1]) * .45, k[3] + .05], [k[0], k[1], k[3]]]; for (let i = 0; i + 1 < S.length; i++) { const A = q(S[i]), B = q(S[i + 1]); for (let j = 0; j < 6; j++) { const u = (j + 1) % 6, d = [0, (A[j][1] + A[u][1]) / 2 - .5, (A[j][2] + A[u][2]) / 2], l = Math.hypot(d[1], d[2]) || 1; face(m, [A[j], A[u], B[u], B[j]], [0, d[1] / l, d[2] / l]); } } face(m, q(S[0]), [-1, 0, 0]); face(m, q(S[5]), [1, 0, 0]);
  flat(m, HUE.glass, 0); const C = [[-1.5, .92, .78], [-.8, 1.36, .6], [.4, 1.38, .6], [1.45, .9, .74]]; for (let i = 0; i < 3; i++) { const [a, y, w] = C[i], [b, z, v] = C[i + 1]; face(m, [[a, y, -w], [b, z, -v], [b, z, v], [a, y, w]], [i === 0 ? -.5 : i === 2 ? .5 : 0, .85, 0]); for (const e of [-1, 1]) if (i === 1) face(m, [[a, y, e * w], [b, z, e * v], [1.45, .9, e * .74], [-1.5, .92, e * .78]], [0, .3, e]); } if (!n) return; lit(m, COOL, .6); for (const e of [-1, 1]) m.box(2.22, .46, e * .42, .06, .52, .2, { bottom: true }); m.mat('seam', 'concrete', ALARM, { lit: .2 }); m.box(-2.25, .52, 0, .03, .56, .55, { bottom: true });
}
