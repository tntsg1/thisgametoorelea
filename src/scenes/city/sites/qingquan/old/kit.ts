// 北郊战前场地共用的小件：名牌、轨道带子、人、护栏、彩色软地。每处入口都立一块大字名牌，隔着草坪就认得出是做什么的。
import { mix, rng } from '../../../../../shared/noise.ts';
import type { Bld, RGB } from '../../../city.ts';
import { folk } from '../../../folk.ts';
import type { Mesh } from '../../../mesh.ts';
import type { Pen, Site } from '../../../north/kit.ts';
import { C as MC, TURF, mx } from '../../../pal.ts';
import { offsetLine, type P } from '../../../poly.ts';
import { groundOld } from '../../../terrain.ts';
import type { Ground } from '../../../../../../contracts/world.ts';
import { text } from '../../lixiang/marks/lib.ts';
import { COAT } from '../new/fit.ts';
import { SKIN, china, lamp, sheet, type V } from '../new/forms.ts';

const { cos, sin, PI, hypot, max, min, floor } = Math; export const TAU = PI * 2;
export const HUE = { red: mx(MC.rust, MC.hazard, .42, 1.18) as RGB, blue: mx(MC.vaultBlue, MC.ceramic, .3, 1.12) as RGB, gold: mx(MC.hazard, MC.straw, .25, 1.08) as RGB, green: mx(MC.olive, MC.straw, .22, 1.18) as RGB, ivory: mx(MC.ceramic, MC.sand, .3, 1.08) as RGB, slate: mx(MC.vaultBlue, MC.graphite, .38, .92) as RGB, oak: mx(MC.soil, MC.canvas, .55, 1.12) as RGB, path: mx(MC.ceramic, MC.sand, .42, .92) as RGB, lawn: TURF, meadow: mx(TURF, MC.straw, .16, 1.04) as RGB, brass: mx(MC.hazard, MC.canvas, .5, .9) as RGB };
export const PLAY: RGB[] = [HUE.red, HUE.blue, HUE.gold, HUE.green, SKIN.white];
/** 细节档：0 远 … 3 近 */ export const lv = (p: Pen) => max(0, min(3, Math.ceil(p.lod)));
/** fit.ts 里的小件要一条建筑记录来定树的位置 */ export const asB = (p: Pen): Bld => ({ x: p.x, z: p.z, ux: cos(p.a), uz: sin(p.a), y: p.y }) as Bld;
/** 人只在一百五十米内画 */ export const close = (p: Pen) => p.lod > 2.6 && !p.m.mid;
const g0: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 战前的地面海拔 */ export const gOld = (x: number, z: number): number => { groundOld(x, z, g0); return g0.h; };

export function people(p: Pen, n: number, seed: number, at: (r: () => number) => [number, number, number?, number?], kids = .5) {
  if (!close(p)) return; const r = rng(seed * 31 + 7), m = p.f(); for (let i = 0; i < n; i++) { const [s, t, y, a] = at(r), kid = r() < kids; folk(m, s, y ?? p.h(s, t), t, a ?? r() * TAU, floor(r() * 9999), false, { h: kid ? .95 + r() * .4 : undefined, hat: r() < .15, hood: false, pack: r() < .15, coat: COAT[floor(r() * COAT.length)], step: r() < .7 ? .14 + r() * .16 : .03 }); }
}
/** 名牌：一块竖着的白陶瓷板，两面都有大字，脚下一道灯。h 是字高 */
export function name(p: Pen, txt: string, h = .9, c: RGB = HUE.slate) {
  const L = lv(p); if (!L) return; const m = p.f(), n = [...txt].length, H = n * h * 1.18 + 1.1, W = h * .82; china(m, SKIN.white, 6); const R = (a: number, b: number): P[] => Array.from({ length: L > 1 ? 16 : 8 }, (_, i, ) => { const w = i / (L > 1 ? 16 : 8) * TAU, k = (Math.abs(cos(w)) ** 4 + Math.abs(sin(w)) ** 4) ** -.25; return [cos(w) * k * a, sin(w) * k * b]; }); m.loft(R(W, .16), R(W, .16), -.4, H, { flat: true }); m.cap(R(W, .16), H);
  if (L < 2) { m.mat('plain', 'plaster', c); for (const e of [-1, 1]) m.box(0, .8, e * .17, W * .45, H - .4, .01); return; }
  m.mat('plain', 'plaster', c, { wear: .02 }); text(m, txt, 0, H - h - .42, .18, h, { down: true, step: h * 1.18, w: h * .12 }); const q = p.at(0, 0, PI, true), k = q.f(); k.mat('plain', 'plaster', c, { wear: .02 }); text(k, txt, 0, H - h - .42, .18, h, { down: true, step: h * 1.18, w: h * .12 }); lamp(p.f(), SKIN.warm, .8); m.box(0, .3, 0, W + .02, .4, .18);
}
/** 横着的大字，立在 (s, y, t)，朝 +t */
export function words(m: Mesh, txt: string, s: number, y: number, t: number, h: number, c: RGB = HUE.slate, lit = 0) { if (lit) m.mat('seam', 'concrete', c, { lit }); else m.mat('plain', 'plaster', c, { wear: .02 }); text(m, txt, s, y, t, h, { step: h * 1.34, w: h * .085 }); }

// ───────── 轨道 ─────────
/** 轨道上的一点：位置、右手、朝上的方向、走过的路程 */ export interface Knot { p: V; r: V; u: V; d: number }
/** 按一串点算出每一点的朝向。v 是车速：转弯的地方往里倾，坐着的人才不会往外甩 */
export function track(p: V[], closed: boolean, v: number): Knot[] {
  const n = p.length, g = (i: number) => p[closed ? (i % n + n) % n : max(0, min(n - 1, i))]; let d = 0; return p.map((q, i) => { const a = g(i - 1), b = g(i + 1), l = [q[0] - a[0], q[1] - a[1], q[2] - a[2]], o = [b[0] - q[0], b[1] - q[1], b[2] - q[2]], A = hypot(...l) || 1, B = hypot(...o) || 1; if (i) d += A;
    const T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], TL = hypot(...T) || 1, t = T.map(e => e / TL), c = o.map((e, k) => (e / B - l[k] / A) / ((A + B) / 2) * v * v), U = [c[0], c[1] + 9.8, c[2]], e = U[0] * t[0] + U[1] * t[1] + U[2] * t[2], w = U.map((x, k) => x - e * t[k]), W = hypot(...w) || 1, u = w.map(x => x / W) as V; return { p: q, u, r: [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]] as V, d }; });
}
/** 沿轨道每 k 个点切一件登记。坐标是场地坐标和海拔；f 里的 at(j, t, y) 给出第 j 点往右 t、往上 y 的局部坐标 */
export function along(S: Site, K: Knot[], closed: boolean, k: number, min0: number, f: (p: Pen, at: (j: number, t: number, y: number) => V, n: number, i: number, k: Knot[]) => void) {
  const N = K.length, end = closed ? N : N - 1; for (let i = 0; i < end; i += k) { const n = min(k, end - i), c = K[(i + (n >> 1)) % N], Q = Array.from({ length: n + 1 }, (_, j) => K[(i + j) % N]), R = max(...Q.map(q => hypot(q.p[0] - c.p[0], q.p[2] - c.p[2]))) + 8; S.put(c.p[0], c.p[2], 0, R, min0, p => f(p, (j, t, y) => { const q = Q[j]; return [q.p[0] - p.x + q.r[0] * t + q.u[0] * y, q.p[1] - p.y + q.r[1] * t + q.u[1] * y, q.p[2] - p.z + q.r[2] * t + q.u[2] * y]; }, n, i, Q)); }
}
/** 一段磁悬浮轨道：白色鱼腹梁，顶面 top 上色，两边嵌灯 */
export function beam(m: Mesh, L: number, n: number, at: (j: number, t: number, y: number) => V, W: number, deep: number, top: (m: Mesh) => void, glow: RGB, d: (j: number) => number, curb = .3) {
  top(m); sheet(m, n, 1, (j, v) => at(j, (v * 2 - 1) * W, 0), { flip: true, uv: (j, v) => [(v * 2 - 1) * 5, d(j)], ao: () => 1 }); china(m, SKIN.white, 6); const B = L > 1 ? 4 : 2; sheet(m, n, B, (j, v) => { const f = v / B * PI; return at(j, -cos(f) * (W + .1), -.05 - deep * sin(f)); }, { ao: () => .85 }); if (!L) return;
  for (const e of [-1, 1]) { china(m, SKIN.white, 6); sheet(m, n, 1, (j, v) => at(j, e * (W + .1), -.05 + v * (curb + .05)), { flip: e < 0 }); sheet(m, n, 1, (j, v) => at(j, e * W, curb - v * curb), { flip: e < 0 }); if (L > 1) { lamp(m, glow, .5); sheet(m, n, 1, (j, v) => at(j, e * (W + .13), v * curb * .5), { flip: e < 0 }); } }
}

// ───────── 地面 ─────────
export const ell = (s: number, t: number, a: number, b: number, n = 40, turn = 0): P[] => Array.from({ length: n }, (_, i) => { const w = i / n * TAU, c = cos(w) * a, d = sin(w) * b; return [s + c * cos(turn) - d * sin(turn), t + c * sin(turn) + d * cos(turn)]; });
/** 沿折线铺一条等宽的路 */ export const band = (l: P[], w: number): P[] => [...offsetLine(l, w), ...offsetLine(l, -w).reverse()];
/** 路：浅边、暖灰的面 */ export function path(S: Site, l: P[], w: number, c: RGB = HUE.path) { S.e.areas.push({ p: band(l, w + .45), c: SKIN.white, a: 1 }, { p: band(l, w), c, a: 1 }); }
/** 软地：孩子摔下来会变软接住。鲜艳的圆块，一看就是玩的地方 */ export function soft(S: Site, p: P[], c: RGB) { S.e.areas.push({ p, c: mx(c, MC.ceramic, .18), a: 1 }); }
/** 沿折线的路灯和长椅 */
export function lights(S: Site, l: P[], w: number, step = 26) { let d = 0, k = 0; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], L = hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[1] - a[1], b[0] - a[0]); for (; d < L; d += step, k++) { const e = k % 2 ? 1 : -1, x = mix(a[0], b[0], d / L) - sin(h) * e * w, z = mix(a[1], b[1], d / L) + cos(h) * e * w; glow(S, x + sin(h) * e * 1.3, z - cos(h) * e * 1.3, 4.6, 4.5, 13, true); S.put(x, z, h, 2, 2, p => { const m = p.f(), Q = lv(p); china(m, SKIN.white, 6); m.limb([[0, -.4, 0], [0, 3, 0], [0, 4.3, -e * .4], [0, 4.7, -e * 1.5]], [.1, .08, .07, .06], Q > 2 ? 6 : 3); lamp(m, SKIN.warm, .9); m.box(0, 4.54, -e * 1.35, .12, 4.64, .5, { bottom: true }); if (k % 3 === 0 && Q > 2) { china(m, SKIN.white, 4); m.box(3, .36, 0, 1.1, .46, .24, { bottom: true }); for (const q of [-1, 1]) m.box(3 + q * .8, 0, 0, .06, .36, .18); } }); } d -= L; } }
/** 照亮一片地面的灯：细杆顶上一只圆灯盘。x、z 是场地坐标；bare 只画灯头，灯杆由别处画。近处的地面只认画出来的灯头，远处用 lamps 这份数据，两边要对得上 */
export function glow(S: Site, x: number, z: number, h = 5, I = 5, R = 16, bare = false) { S.e.items.push({ x, z, r: 2, min: 1, lamps: [x, z, h, I, R], build(m, y, lod) { m.frame(x, y, z); if (!bare && lod > 1) { china(m, SKIN.white, 6); m.limb([[0, -.4, 0], [0, h, 0]], [.09, .05], lod > 2 ? 6 : 3); if (lod > 2) m.tube(0, h + .05, 0, .62, h + .16, .1, 14); } m.mat('lamp', 'concrete', [1, .86, .62], { lit: 1 }); if (lod > 1) m.tube(0, h - .04, 0, bare ? .3 : .6, h + .04, bare ? .3 : .6, lod > 2 ? 14 : 6); else m.box(0, h - .1, 0, .5, h + .1, .5, { bottom: true }); } }); }
/** 一圈修剪过的矮树篱 */
export function hedge(S: Site, l: P[], h: number, w: number, open: (x: number, z: number) => boolean = () => false) { for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], L = hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; if (L < .2 || open(x, z)) continue; S.put(x, z, Math.atan2(b[1] - a[1], b[0] - a[0]), L / 2 + 1, h > 1.5 ? 1 : 2, p => { const m = p.f(); m.mat('plain', 'grass', mx(MC.olive, MC.graphite, .22, .92), { seed: i & 255, wear: .2, green: .8 }); m.box(0, -.4, 0, L / 2 + w * .4, h, w); }); } }
