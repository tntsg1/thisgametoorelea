// 巨石城的巨壁：水坝一样的断面。括号里的数字是章号。
// 原文写到的：约二十层楼高，像水坝，立在两座大厦之间；墙芯不全是水泥，可能混了废弃的混凝土块（247）；墙上看得见重机枪的枪管（248）；
//   战后重建委员会建的（271），一开始只是够用的高度，后来巨石城自己加高（540）；坐电梯上下（551）；入城税是为修巨壁收的，557 起取消，高度不再增加。
// 推测的：断面尺寸（底宽约 43 米、顶宽约 17 米）；32 米以下是老墙，以上是加高的新墙；里侧一段是台阶宿舍、一段是三层库的库口和货运升降机；
//   四座城门里侧让开一个前院，断面露出来；557 以前东墙有一段正在加高（塔吊、模板、钢筋）。设计见 08 巨石城那张图。
import { mix, rng } from '../../../shared/noise.ts';
import { LOOK, SIGNAL } from '../../../shared/style.ts';
import type { RGB } from '../city.ts';
import { folk } from '../folk.ts';
import type { Item } from '../kit.ts';
import type { Mesh } from '../mesh.ts';
import { Pen, T, container, crane, crate, digits, jig, laundry, rebar, truck } from '../north/kit.ts';
import { C as MC, hexRGB, mx as blend } from '../pal.ts';
import { JUSHI_WALL } from '../plan.ts';
import { centroid, sdPoly, type P } from '../poly.ts';
import type { Layer, StyName } from '../styles.ts';
import { forklift } from './jushi_kit.ts';
import { bastion, gateway, wallTop } from './jushi_wall.ts';

export interface Gate { p: P; n: P; w: number }
/** 墙高、墙顶路面、老墙的高度 */ export const WALL_H = 60; const TOP = WALL_H - 1.6, OLD = 32;
/** 里侧的台阶：级数、每级高、最下一级和墙顶离中线多远 */ const ST = 7, LV = TOP / ST, IN0 = -25.7, IN1 = -8, DK = (IN1 - IN0) / (ST - 1), dk = (k: number) => IN0 + DK * k;
/** 外侧斜面离中线多远：底下 17.4 米，顶上 9.5 米；老墙比新墙凸出 0.8 米 */ const FOOT = 17.4, BROW = 9.5, LIP = .8, ob = (y: number, old = y < OLD) => FOOT + (BROW - FOOT) * y / TOP + (old ? LIP : 0);
/** 三层库：楼面高、库口高 */ const FLOOR = [1.2, 19, 35], OPEN = [8.4, 9, 9], APRON = [0, -19.4, -16.6], BACK = -10.5;
/** 棱堡中心离中线、底半径、顶半径 */ const BAS = 11, B0 = 24, B1 = 17.5;
const CONC: RGB = blend(blend(MC.concrete, MC.graphite, .12), hexRGB(LOOK.jushi.main), .14), MAIN = hexRGB(LOOK.jushi.main), TRIM = hexRGB(LOOK.jushi.trim), DARK: RGB = [.035, .036, .04], STEEL = blend(MC.alloy, MC.graphite, .45, .9), HAZ = blend(TRIM, MC.rust, .38, .8), WARM: RGB = [1, .86, .62], CRATES = [T.plank, T.olive, T.khaki, T.old, T.rust, T.blue];
const jigged = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

interface Seg { x: number; z: number; ux: number; uz: number; L: number; side: 1 | -1; /** 两头沿法线走一米，在局部坐标里是多少 */ a: P; na: P; b: P; nb: P; g?: Gate; /** 哪一头挨着城门 */ end?: 0 | 1; kind: 'gate' | 'bay' | 'dorm'; raise: number }
let memo: Seg[] | undefined;
/** 把城墙切成约 46 米一段；城门占的那一段单独切出来，门洞正好在登记的位置，对着大路 */
export function segments(gates: Gate[]): Seg[] {
  if (memo) return memo; const W = JUSHI_WALL, pts: P[] = []; for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), gs = gates.map(g => ((g.p[0] - a[0]) * (b[0] - a[0]) + (g.p[1] - a[1]) * (b[1] - a[1])) / L).filter((t, k) => t > 24 && t < L - 24 && Math.hypot(mix(a[0], b[0], t / L) - gates[k].p[0], mix(a[1], b[1], t / L) - gates[k].p[1]) < 30).sort((p, q) => p - q), cut = [0, ...gs.flatMap(t => [t - 23, t + 23]), L];
    for (let c = 0; c < cut.length - 1; c++) { const l = cut[c + 1] - cut[c], n = c % 2 ? 1 : Math.max(1, Math.round(l / 46)); for (let k = 0; k < n; k++) { const t = (cut[c] + l * k / n) / L; pts.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } } }
  const n = pts.length, c = centroid(W), nor = pts.map((_, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [z / l, -x / l] as P; }); if ((pts[0][0] - c[0]) * nor[0][0] + (pts[0][1] - c[1]) * nor[0][1] < 0) for (const v of nor) { v[0] *= -1; v[1] *= -1; }
  const S: Seg[] = pts.map((a, i) => { const j = (i + 1) % n, b = pts[j], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, r = (v: P): P => [v[0] * ux + v[1] * uz, -v[0] * uz + v[1] * ux];
    return { x, z, ux, uz, L, side: r(nor[i])[1] > 0 ? 1 : -1, a: [-L / 2, 0], na: r(nor[i]), b: [L / 2, 0], nb: r(nor[j]), g: gates.find(q => Math.hypot(q.p[0] - x, q.p[1] - z) < L / 2 + 1), kind: 'dorm', raise: 0 }; });
  S.forEach((q, i) => { const pre = S[(i + n - 1) % n], nxt = S[(i + 1) % n]; if (pre.g) q.end = 0; else if (nxt.g) q.end = 1; q.kind = q.g ? 'gate' : q.end === undefined && i % 3 === 1 ? 'bay' : 'dorm'; });
  // 正在加高的一段：东墙，远方之风大酒店往南；避开棱堡
  let k = 0; S.forEach((q, i) => { if (q.x > -8000 && q.z > 9560 && q.z < 9840 && i % 6 !== 3) q.raise = ++k; }); return memo = S;
}
/** 墙身占着的地方：窝棚不能盖进墙里 */
export function damAt(gates: Gate[], x: number, z: number, g = 0): boolean {
  const d = sdPoly(JUSHI_WALL, x, z); if (d > B0 + BAS + g + 2 || d < IN0 - g) return false; if (d < FOOT + LIP + g) return true;
  return segments(gates).some((q, i) => { const o: P = [x - q.x, z - q.z], s = o[0] * q.ux + o[1] * q.uz, t = (-o[0] * q.uz + o[1] * q.ux) * q.side; return q.g ? Math.abs(s) < q.g.w + 8 + g && t < 21 + g && t > 0 : i % 6 === 3 && Math.hypot(s, t - BAS) < B0 + g; });
}

/** 一段墙的画笔：f 是沿墙的位置（0 到 1），d 是离中线多远（正数朝城外），拐角处自动按两边的角平分线接上 */
class Wall {
  /** 最近一级才画小件：人、栏杆立柱、晾的衣服 */ readonly fine: boolean; /** 500 米以内 */ readonly close: boolean;
  constructor(readonly m: Mesh, readonly q: Seg, readonly lod: number) { this.fine = lod > 2 && !m.far && !m.mid; this.close = lod > 1 && !m.far; }
  at(f: number, d: number, y: number): number[] { const q = this.q; return [mix(q.a[0] + q.na[0] * d, q.b[0] + q.nb[0] * d, f), y, mix(q.a[1] + q.na[1] * d, q.b[1] + q.nb[1] * d, f)]; }
  /** 顺着墙的一面：从 (d0,y0) 到 (d1,y1)，o = 1 朝城外、−1 朝城里 */
  face(f0: number, f1: number, d0: number, y0: number, d1: number, y1: number, o: number, u: { v0?: number; k?: number; ao?: number } = {}) { if (f1 - f0 < 1e-4) return; const l = Math.hypot(y1 - y0, d1 - d0) || 1, U = Math.round(this.q.L / 6) * 6, v0 = u.v0 ?? y0, v1 = v0 + l * (u.k ?? 1), a = u.ao ?? 1; this.m.quad([this.at(f0, d0, y0), this.at(f1, d0, y0), this.at(f1, d1, y1), this.at(f0, d1, y1)], [0, o * (d0 - d1) / l, this.q.side * o * (y1 - y0) / l], [[f0 * U, v0], [f1 * U, v0], [f1 * U, v1], [f0 * U, v1]], [a * .75, a * .75, a, a]); }
  /** 平面，n = 1 朝上 */
  top(f0: number, f1: number, d0: number, d1: number, y: number, n = 1, ao = .95) { const U = this.q.L; this.m.quad([this.at(f0, d0, y), this.at(f1, d0, y), this.at(f1, d1, y), this.at(f0, d1, y)], [0, n, 0], [[f0 * U, d0], [f1 * U, d0], [f1 * U, d1], [f0 * U, d1]], ao); }
  /** 横着切过墙的一面，n 是朝哪一头 */
  cross(f: number, d0: number, y0: number, d1: number, y1: number, n: number, d2 = d1, d3 = d0, ao = .9) { if (Math.abs(d1 - d0) < .01 && Math.abs(d2 - d3) < .01 || y1 - y0 < .01) return; this.m.quad([this.at(f, d0, y0), this.at(f, d1, y0), this.at(f, d2, y1), this.at(f, d3, y1)], [n, 0, 0], [[d0, y0], [d1, y0], [d2, y1], [d3, y1]], ao); }
  mat(k = 1, s: StyName = 'bigwall', l: Layer = 'concrete_worn', o: { wear?: number; green?: number; soot?: number; lit?: number; seed?: number } = {}) { this.m.mat(s, l, jigged(CONC, k), { wear: .7, ...o }); }
}

/** 外侧：老墙和新墙两截，三个浇筑块一段，缝、泄水口和水渍、两排射孔、伸出来的重机枪 */
function outer(w: Wall, i: number, y0: number, f0 = 0, f1 = 1) {
  const { m, lod, q } = w, side = q.side, r = rng(i * 57 + 11), n = lod > 0 && f1 - f0 > .5 ? 3 : 1, y1 = 55; for (let k = 0; k < n; k++) { const a = mix(f0, f1, k / n), b = mix(f0, f1, (k + 1) / n), j = .95 + r() * .1; w.mat(.74 * j, 'bigwall', 'concrete_worn', { seed: i * 5 + k, wear: .95, green: .16, soot: .3 }); if (y0 < OLD) w.face(a, b, ob(y0, true), y0, ob(OLD, true), OLD, 1); w.mat(1.05 * (.97 + r() * .06), 'bigwall', 'concrete_worn', { seed: i * 5 + k + 90, wear: .55, green: .02, soot: .06 }); w.face(a, b, ob(OLD, false), OLD, ob(y1, false), y1, 1); }
  w.mat(.9, 'plain'); w.top(f0, f1, ob(OLD, false), ob(OLD, true), OLD); if (lod < 1) return; const L = q.L, e = .16 / L;
  for (let k = f0 > 0 ? 1 : 0; k < n; k++) { const f = mix(f0, f1, k / n) + e; m.mat('plain', 'concrete_worn', jigged(CONC, .34), { wear: .9 }); w.face(f - e, f + e, ob(y0, true) + .05, y0, ob(OLD, true) + .05, OLD, 1); w.face(f - e, f + e, ob(OLD, false) + .05, OLD, ob(y1, false) + .05, y1, 1); }
  // 泄水口和它下面的水渍
  for (let k = 0; k < 4; k++) { const f = mix(f0, f1, (k + .3 + r() * .4) / 4), hi = k % 2 > 0, y = hi ? 53.5 : 30.4, h = 9 + r() * 13, u = (.5 + r() * .7) / L; m.mat('plain', 'concrete_worn', jigged(CONC, hi ? .72 : .5), { seed: i + k, wear: 1, soot: .5, green: hi ? 0 : .3 }); w.m.quad([w.at(f - u * .4, ob(y - h, !hi) + .07, y - h), w.at(f + u * .4, ob(y - h, !hi) + .07, y - h), w.at(f + u, ob(y, !hi) + .07, y), w.at(f - u, ob(y, !hi) + .07, y)], [0, .13, side], [[0, 0], [1, 0], [1, h], [0, h]], .95); if (w.close) { const p = w.at(f, ob(y, !hi), y); m.mat('plain', 'rust', T.rust, { wear: 1 }); m.box(p[0], y - .1, p[2] + side * .2, .28, y + .5, .5, { bottom: true }); } }
  // 射孔：上下两排，每 12 米一个
  const N = Math.max(1, Math.round(L * (f1 - f0) / 12)); for (const y of [19, 46]) { if (y < y0 + 4) continue; for (let k = 0; k < N; k++) { const f = mix(f0, f1, (k + .5) / N), p = w.at(f, ob(y) + .09, y), sl = (FOOT - BROW) / TOP, ring = (R: number, o: number, c: number) => Array.from({ length: c }, (_, v) => { const a = v / c * 6.2832 + .39; return [p[0] + Math.cos(a) * R * side, y + Math.sin(a) * R, p[2] + side * (o - Math.sin(a) * R * sl)]; }), nn = [0, sl, side];
    if (w.close) { m.mat('plain', 'concrete_worn', jigged(CONC, y < OLD ? .7 : .95), { wear: .6 }); m.poly(ring(1.08, 0, 8), nn); } m.mat('plain', 'concrete', DARK); m.poly(ring(w.close ? .78 : .95, .03, w.close ? 8 : 4), nn); if (w.close && y < 30 && (k + i) % 3 === 0) { m.mat('metal', 'rust', STEEL, { wear: .5 }); m.bar([p[0], y - .1, p[2] - side * .3], [p[0], y + .1, p[2] + side * 1.7], .16); } } }
}
/** 段号：漆在新墙上，十米高 */
function number(w: Wall, txt: string, y: number, h: number) {
  const { m, q } = w, SEG: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }, W = h * .5, k = h * .075, V: Record<string, number[]> = { a: [0, h, W / 2 + k, k], b: [W / 2, h * .75, k, h * .25], c: [W / 2, h * .25, k, h * .25], d: [0, 0, W / 2 + k, k], e: [-W / 2, h * .25, k, h * .25], f: [-W / 2, h * .75, k, h * .25], g: [0, h / 2, W / 2, k] };
  m.mat('plain', 'plaster', blend(MC.graphite, MC.concrete, .12, .9), { wear: .8 }); [...txt].forEach((c, i) => { for (const e of SEG[c] ?? '') { const v = V[e], x = ((i - (txt.length - 1) / 2) * W * 1.75 + v[0]) * q.side, f = .5 + x / q.L, a = v[2] / q.L, y0 = y + v[1] - v[3], y1 = y + v[1] + v[3]; w.face(f - a, f + a, ob(y0) + .09, y0, ob(y1) + .09, y1, 1); } });
}
/** 墙顶：路面、两边的胸墙，外边挑出去两米 */
function crest(w: Wall) {
  w.mat(.82, 'plain', 'concrete_worn', { wear: .8 }); w.top(0, 1, -9.1, 10.5, TOP); w.mat(.93); w.face(0, 1, 11.5, 55, 11.5, WALL_H, 1); w.face(0, 1, -9.5, 56.9, -9.5, WALL_H, -1); if (w.lod < 1) return; w.mat(.7, 'plain'); w.top(0, 1, ob(55), 11.5, 55, -1, .5); w.top(0, 1, -9.5, -8, 56.9, -1, .5); w.mat(1, 'plain'); w.top(0, 1, 10.5, 11.5, WALL_H); w.top(0, 1, -9.5, -9.1, WALL_H); w.face(0, 1, 10.5, TOP, 10.5, WALL_H, -1); w.face(0, 1, -9.1, TOP, -9.1, WALL_H, 1);
}
/** 里侧的台阶宿舍：七级，每级两层；级面是走道，有矮墙、外楼梯、晾衣绳 */
function dorm(w: Wall, i: number, p: Pen) {
  const { m, lod, q } = w, L = q.L, side = q.side, r = rng(i * 131 + 5), TINTS = [blend(MC.sand, MC.concrete, .55, 1.02), blend(MC.concrete, MC.ceramic, .4), blend(MC.canvas, MC.concrete, .5, .98), blend(MC.concrete, MC.graphite, .15, 1.02), blend(MC.rust, MC.concrete, .72, .95)], base = TINTS[(i * 7 + (i / 5 | 0)) % TINTS.length];
  for (let k = 0; k < ST; k++) {
    const y0 = k * LV, y1 = y0 + LV, d = dk(k); m.mat('cell', k % 3 ? 'concrete_worn' : 'plaster', jig(base, .94 + (k * 5 + i * 3) % 7 * .02), { seed: i * 9 + k, wear: .6, soot: .12, lit: .55 }); w.face(0, 1, d, k ? y0 : -3, d, y1, -1, { v0: k ? k * 8.2 : -3 * 8.2 / LV, k: 8.2 / LV });
    if (k < ST - 1) { w.mat(.86, 'plain', 'concrete_worn', { wear: .8, green: .1 }); w.top(0, 1, d - (lod ? .5 : 0), dk(k + 1), y1, 1, .85); if (lod) { w.mat(.98, 'plain', 'concrete_worn', { wear: .75, green: .12, soot: .1 }); w.face(0, 1, d - .5, y1 - .45, d - .5, y1 + 1, -1); if (w.close) { w.face(0, 1, d - .26, y1, d - .26, y1 + 1, 1); w.top(0, 1, d - .5, d - .26, y1 + 1); w.top(0, 1, d - .5, d, y1 - .45, -1, .5); } } }
    if (lod < 2) continue; w.mat(.9, 'plain'); if (w.close) for (const f of [1 / 3, 2 / 3]) { const v = w.at(f, d - .3, 0); m.box(v[0], k ? y0 + .02 : -2, v[2], .22, y1 - .45, .32); } // 分户墙
    m.mat('lamp', 'concrete', WARM, { lit: .75 }); for (const f of [.17, .5, .83].filter((_, e) => w.close ? (e + k + i) % 2 === 0 : (e + k * 2 + i) % 6 === 0)) { const v = w.at(f, d - .14, 0); m.box(v[0], y0 + 2.9, v[2], .3, y0 + 3.15, .14, { bottom: true }); }
    if (k < ST - 1) { const u = k % 2 ? 1 : -1, c = ((i + k) % 3 - 1) * 9, t = side * (d - .85), run = 5.4; m.mat('metal', 'rust', STEEL, { wear: .7 }); m.bar([c - u * run, y0, t], [c + u * run, y1, t], .16, 1); if (w.close) m.box(c + u * (run + .7), y1 - .12, t, .8, y1, .55, { bottom: true }); if (w.fine) for (const e of [0, 1]) m.bar([c - u * run, y0 + 1, t - side * .5 * (1 - e * 2)], [c + u * run, y1 + 1, t - side * .5 * (1 - e * 2)], .05); }
    if (!w.fine || q.end !== undefined && k % 3) continue; const walk = k ? side * (d - 1.6) : side * (d - 1.3), y = k ? y0 : 0;
    for (let n = 0; n < (q.end === undefined ? 4 : 2); n++) { const s = (r() - .5) * (L - 5), c = r(), v = side * d; if (c < .3) { m.mat('plain', 'plaster', T.white, { seed: n, wear: .7 }); m.box(s, y + 5.1, v - side * .28, .42, y + 5.7, .26, { bottom: true }); } else if (c < .55) { crate(m, s, walk + side * .9, .5, .5 + r() * .3, .4, CRATES[n], y, n); } else if (c < .68 && k && q.end === undefined) { laundry(p.at(s, walk - side * .4, 0, true, y), 4, n + k); p.f(); } else if (c < .9) { m.mat('plain', 'corrugated', jig(T.blue, .8), { seed: n, wear: .6 }); m.tube(s, y, walk + side * .8, .5, y + 1.3, .5, 9); } }
    if (r() < .3 && q.end === undefined) folk(m, (r() - .5) * (L - 8), y, walk - side * .3, r() * 6.28, i * 31 + k, true, { step: r() < .5 ? .25 : 0 }); }
}
/** 一间库：地面、顶、后墙、两边墙，里面码着货，顶上一条灯。库口朝 −d 方向，宽 s0 到 s1 */
function hall(w: Wall, s0: number, s1: number, y0: number, h: number, seed: number) {
  const { m, lod, q } = w, L = q.L, side = q.side, f0 = .5 + s0 / L, f1 = .5 + s1 / L, D = 3, r = rng(seed * 17 + 3), sc = (s0 + s1) / 2; w.mat(.7, 'plain', 'concrete_worn', { wear: .6 }); w.top(f0, f1, BACK, D, y0, 1, .8); w.mat(.62, 'panelwall'); w.face(f0, f1, D, y0, D, y0 + h, -1, { ao: .75 }); w.top(f0, f1, BACK, D, y0 + h, -1, .55); w.cross(f0, BACK, y0, D, y0 + h, 1, D, BACK, .7); w.cross(f1, BACK, y0, D, y0 + h, -1, D, BACK, .7);
  m.mat('lamp', 'concrete', WARM, { lit: .9 }); for (const d of w.fine ? [-8, -2] : [-8]) m.box(sc, y0 + h - .35, side * d, 2.2, y0 + h - .2, .22, { bottom: true });
  // 靠后墙是三层货架，前面散着托盘；柱子上刷着黄线
  const n = w.fine ? 8 : lod > 2 ? 5 : w.close ? 3 : 1, W = (s1 - s0 - 1.6) / n; for (let k = 0; k < n; k++) for (let e = 0; e < (lod > 2 ? 3 : w.close ? 2 : 1); e++) { if (r() < .16) continue; const c = CRATES[(k * 3 + e + seed) % 6], v = s0 + .8 + (k + .5) * W; m.mat('plain', r() < .5 ? 'bark' : 'corrugated', jig(c, .8 + r() * .4), { seed: k + e, wear: .6 }); m.box(v, y0 + .15 + e * 2.7, side * 1.2, W * .42, y0 + .15 + e * 2.7 + 1.5 + r() * .8, 1.2); }
  if (!w.close) return; m.mat('metal', 'rust', HAZ, { wear: .6 }); for (let e = 1; e < 3; e++) m.box(sc, y0 + e * 2.7, side * 1.2, (s1 - s0) / 2 - .6, y0 + e * 2.7 + .14, 1.4, { bottom: true }); if (!w.fine) return;
  for (let k = 0; k < 3; k++) { const v = s0 + 1.6 + r() * (s1 - s0 - 3.2); crate(m, v, side * (-4 - r() * 4.5), .8, .7 + r() * .9, .7, CRATES[k], y0, k); } m.mat('plain', 'corrugated', jig(STEEL, .9), { wear: .6 }); m.box(sc, y0 + h - .9, side * (BACK + .3), (s1 - s0) / 2, y0 + h, .35, { bottom: true });
}
/** 库口：两边是阶梯形的厚墩，中间三层库、出挑的装卸台、货运升降机 */
function bay(w: Wall, i: number, p: Pen) {
  const { m, lod, q } = w, L = q.L, side = q.side, r = rng(i * 77 + 9), fin = 1.4, hw = L / 2 - fin * 2 - 1.2, mid = 2.8, F = (s: number) => .5 + s / L;
  // 两边的厚墩
  for (const e of [-1, 1]) { const s = e * (L / 2 - fin); if (!lod) { w.mat(.92); const f = .5 + (e * (L / 2 - fin * 2)) / L; w.cross(f, dk(0), -3, BACK, TOP, -e, BACK, dk(6)); w.face(Math.min(f, .5 + e / 2), Math.max(f, .5 + e / 2), dk(0), -3, dk(6), TOP, -1); continue; }
    for (let k = 0; k < ST; k++) { const d0 = dk(k) - .5, d1 = BACK + 1; w.mat(.9 + (k % 2) * .04, 'bigwall', 'concrete_worn', { seed: i + k, wear: .7, soot: .12, green: .05 }); if (!w.close && d1 - d0 > 0) { const g = F(e * (L / 2 - fin * 2)), h = F(e * L / 2), y0 = k ? k * LV : -3; w.cross(g, d0, y0, d1, (k + 1) * LV, -e); w.face(Math.min(g, h), Math.max(g, h), d0, y0, d0, (k + 1) * LV, -1); w.top(Math.min(g, h), Math.max(g, h), d0, d1, (k + 1) * LV); } else if (d1 - d0 > 0) m.box(s, k ? k * LV : -3, side * (d0 + d1) / 2, fin, (k + 1) * LV, (d1 - d0) / 2); else m.box(s, k * LV, side * -9.6, fin, (k + 1) * LV, 1); } }
  // 后墙，留出六个库口
  w.mat(.8, 'panelwall', 'concrete_worn', { seed: i, wear: .7, soot: .15 }); if (lod < 2) { w.face(0, 1, BACK, -3, BACK, TOP, -1); if (lod) for (const [k, y] of FLOOR.entries()) for (const e of [-1, 1]) { m.mat('plain', 'concrete', blend(WARM, MC.graphite, .82, .5)); w.face(F(e < 0 ? -hw : mid), F(e < 0 ? -mid : hw), BACK - .06, y, BACK - .06, y + OPEN[k], -1); } }
  else { const ys = [-3, ...FLOOR.flatMap((y, k) => [y, y + OPEN[k]]), TOP]; for (let k = 0; k < ys.length; k += 2) w.face(0, 1, BACK, ys[k], BACK, ys[k + 1], -1); for (const [k, y] of FLOOR.entries()) for (const [a, b] of [[-L / 2, -hw], [-mid, mid], [hw, L / 2]]) w.face(F(a), F(b), BACK, y, BACK, y + OPEN[k], -1);
    for (const [k, y] of FLOOR.entries()) for (const e of [-1, 1]) { const a = e < 0 ? -hw : mid, b = e < 0 ? -mid : hw; if (r() < .22) { m.mat('plain', 'corrugated', jig([STEEL, T.olive, T.rust][(i + k) % 3], .9), { seed: i + k, wear: .8 }); w.face(F(a), F(b), BACK - .02, y, BACK - .02, y + OPEN[k], -1); m.mat('plain', 'plaster', HAZ, { wear: .7 }); w.face(F(a), F(b), BACK - .06, y, BACK - .06, y + .7, -1); } else hall(w, a, b, y, OPEN[k], i * 7 + k * 2 + (e > 0 ? 1 : 0)); }
    if (w.close) for (const [k, y] of FLOOR.entries()) digits(m, String(k + 1), 0, y + 3.2, side * (BACK - .1), 3, blend(MC.ceramic, MC.concrete, .3), side); }
  // 装卸台：地面一层是倒车靠的站台，上面两层是挑出去的平台
  w.mat(.95, 'plain', 'concrete_worn', { wear: .8 }); w.top(F(-hw), F(hw), -16, BACK, FLOOR[0]); w.face(F(-hw), F(hw), -16, -2, -16, FLOOR[0], -1); for (const k of [1, 2]) { const d = APRON[k], y = FLOOR[k]; w.mat(.95, 'plain', 'concrete_worn', { wear: .75, soot: .1 }); w.top(F(-hw - 1.2), F(hw + 1.2), d, BACK, y, 1, .9); w.face(F(-hw - 1.2), F(hw + 1.2), d, y - .8, d, y, -1); if (!lod) continue; w.top(F(-hw - 1.2), F(hw + 1.2), d, BACK, y - .8, -1, .5); if (lod < 2) continue; w.mat(.85, 'plain'); if (w.close) for (let s = -hw + 2; s < hw; s += 8) m.bar([s, y - 6, side * (BACK - .2)], [s, y - .8, side * (d + 1.4)], .7, .5); if (!w.close) continue; m.mat('metal', 'rust', HAZ, { wear: .6 }); for (const h of [.55, 1.1]) for (const e of [-1, 1]) m.bar([e * 3, y + h, side * (d + .2)], [e * (hw + 1), y + h, side * (d + .2)], .07); if (w.fine) for (let s = 3; s < hw; s += 2.6) for (const e of [-1, 1]) m.bar([e * s, y, side * (d + .2)], [e * s, y + 1.1, side * (d + .2)], .07); }
  // 货运升降机：四根立柱、斜撑、轿厢、卷扬机房，顶上一座桥通到墙顶
  const T0 = -19.6, T1 = -24.6, H = TOP + 4, RUST = blend(MC.graphite, MC.rust, .45, 1); m.mat('metal', 'rust', RUST, { wear: .9 }); if (!lod) { m.box(0, -1, side * (T0 + T1) / 2, 1.6, H + 3, 1.8); return; }
  for (const s of [-2.6, 2.6]) for (const t of [T0, T1]) m.bar([s, -1, side * t], [s, H, side * t], .5); const st = w.close ? 6.24 : 20.8; for (let y = 0; y < H - 1; y += st) { for (const e of [-2.6, 2.6]) { m.bar([e, y, side * T0], [e, y + st, side * T1], .22); m.bar([e, y + st, side * T0], [e, y + st, side * T1], .24); } m.bar([-2.6, y + st, side * T1], [2.6, y + st, side * T1], .24); if (w.close) m.bar([-2.6, y, side * T1], [2.6, y + st, side * T1], .2); }
  const cy = [FLOOR[1], FLOOR[2], 8, 46][i % 4]; m.mat('plain', 'corrugated', jig(HAZ, .85), { wear: .6 }); m.box(0, cy, side * (T0 + T1) / 2, 2.2, cy + 3.4, 2.1, { bottom: true }); m.mat('plain', 'corrugated', jig(STEEL, 1.05), { wear: .5 }); m.box(0, H, side * (T0 + T1) / 2, 3.4, H + 3.4, 3.1, { bottom: true }); w.mat(.9, 'plain'); m.box(0, TOP - .5, side * (T0 - 8) / 2, 1.8, TOP, (-T0 - 8) / 2 + .4, { bottom: true }); m.box(0, FLOOR[2] - .7, side * (T0 + APRON[2]) / 2, 2.4, FLOOR[2], (APRON[2] - T0) / 2 + .1, { bottom: true });
  if (lod < 2) return; m.mat('metal', 'rust', HAZ, { wear: .6 }); if (w.close) for (const e of [-1.7, 1.7]) m.bar([e, TOP + 1.1, side * T0], [e, TOP + 1.1, side * -9.3], .08); m.mat('metal', 'rust', T.iron); if (w.close) for (const e of [-.8, .8]) m.bar([e, cy + 3.4, side * (T0 + T1) / 2], [e, H, side * (T0 + T1) / 2], .08); if (w.close) m.mat('lamp', 'concrete', WARM, { lit: .9 }); if (w.close) for (const [s, y] of [[-hw + 2, 9.4], [hw - 2, 9.4], [-hw + 2, 27.8], [hw - 2, 27.8]]) m.box(s, y, side * (BACK - .6), .6, y + .25, .3, { bottom: true });
  // 倒在站台边的货车，台上的叉车、集装箱和人
  const cars = [-14.5, -9, 9, 14.5].filter(s => Math.abs(s) < hw - 1); for (const [n, s] of cars.entries()) if (r() < (lod > 2 ? .7 : w.close ? .4 : 0)) truck(p.at(s, side * -20.4, side * Math.PI / 2 * -1, true), { c: jig([T.olive, T.khaki, T.blue, T.rust][(n + i) % 4], .8), load: (['canvas', 'crates', 'none'] as const)[(n + i) % 3], seed: i + n });
  if (w.close) for (const k of [1, 2]) for (const e of [-1, 1]) if (r() < .75) container(p.at(e * (hw - 5 - r() * 3), side * (BACK - 2.6), .04, true, FLOOR[k]), { c: jig([T.blue, T.rust, T.olive, T.khaki][(i + k + (e > 0 ? 1 : 0)) % 4], .85), seed: i + k }); p.f(); if (!w.fine) return;
  for (const k of [0, 1, 2]) { forklift(p.at((r() - .5) * hw, side * (BACK - 2.4), r() * 6.28, true, FLOOR[k]), undefined, i + k); p.f(); for (let n = 0; n < 2; n++) { const s = (r() - .5) * 2 * (hw - 2), t = side * (BACK - 1 - r() * 3.4); folk(m, s, FLOOR[k], t, r() * 6.28, i * 13 + n + k * 5, true, { step: r() < .5 ? .25 : 0, hat: r() < .5 }); crate(m, (r() - .5) * 2 * (hw - 2), side * (BACK - 4 + r()), .6, .8, .6, CRATES[(n + k) % 6], FLOOR[k], n); } } p.f();
}
/** 城门前院两边露出来的断面：一级一级收上去，地面和二层各有一个库口，看得见里面的货 */
function section(w: Wall, i: number) {
  const { m, lod, q } = w, f = q.end!, n = f ? 1 : -1, L = q.L, side = q.side, holes: (number[] | undefined)[] = [[-21.6, -12.6, 0, 7.4], undefined, [-18, -11.8, 17.6, 23.8], undefined, [-13, -10.9, 35.4, 39]], S = (f ? 1 : -1) * L / 2;
  for (let k = 0; k < ST - 1; k++) { const d0 = dk(k) - .4, y0 = k ? k * LV : -3, y1 = (k + 1) * LV, h = lod ? holes[k] : undefined; w.mat(.8 + (k % 2) * .05, 'bigwall', 'concrete_worn', { seed: i + k, wear: .8, soot: .15, green: .05 }); if (!h) { w.cross(f, d0, y0, -8, y1, n); continue; }
    const [a, b, u, v] = h; w.cross(f, d0, y0, a, y1, n); w.cross(f, b, y0, -8, y1, n); w.cross(f, a, y0, b, u, n); w.cross(f, a, v, b, y1, n); const g = f - n * 13 / L, lo = Math.min(f, g), hi = Math.max(f, g); w.mat(.66, 'plain'); w.top(lo, hi, a, b, u, 1, .8); w.top(lo, hi, a, b, v, -1, .5); w.mat(.6, 'panelwall'); w.cross(g, a, u, b, v, n, b, a, .7); w.face(lo, hi, a, u, a, v, 1, { ao: .65 }); w.face(lo, hi, b, u, b, v, -1, { ao: .65 });
    m.mat('lamp', 'concrete', WARM, { lit: .95 }); const c = (a + b) / 2; m.box(S - n * 5, v - .3, side * c, 1.6, v - .15, .22, { bottom: true }); if (lod < 2) continue; const r = rng(i * 7 + k); for (let e = 0; e < (w.close ? 4 : 2); e++) { const t = a + .9 + r() * (b - a - 1.8), z = .5 + r() * .5; crate(m, S - n * (3 + e * 2.3), side * t, z, .8 + r() * 1.3, z * .8, CRATES[e % 6], u, e); if (e % 2) crate(m, S - n * (3 + e * 2.3), side * t, z * .7, .8, z * .6, CRATES[(e + 2) % 6], u + 1.6, e + 9); }
    m.mat('plain', 'plaster', HAZ, { wear: .8 }); for (const t of [a, b]) m.box(S + n * .05, Math.max(u, 0), side * t, .12, v, .18); m.box(S + n * .05, v, side * c, .12, v + .4, (b - a) / 2 + .18); }
}
/** 城门：两座门塔从地面一直高过墙顶，中间是门洞；里侧让开，不做台阶 */
function gate(w: Wall, i: number) {
  const { m, lod, q } = w, g = q.g!, L = q.L, side = q.side, f0 = .5 - g.w / L, f1 = .5 + g.w / L, Y = 17; outer(w, i, Y); if (lod < 2) { w.mat(.8, 'bigwall', 'concrete_worn', { soot: .3, wear: .9 }); }
  w.mat(.78, 'bigwall', 'concrete_worn', { seed: i, wear: .95, soot: .3, green: .1 }); for (const [a, b] of [[0, f0], [f1, 1]]) { w.face(a, b, ob(-3, true), -3, ob(Y, true), Y, 1); w.face(a, b, -10, -3, -9.4, Y, -1); } w.face(0, 1, -9.4, Y, -8, 57, -1); w.mat(.6, 'panelwall'); w.cross(f0, -10, -3, ob(-3, true), Y, 1, ob(Y, true), -9.4, .7); w.cross(f1, -10, -3, ob(-3, true), Y, -1, ob(Y, true), -9.4, .7); w.top(f0, f1, -9.4, ob(Y, true), Y, -1, .4);
  // 门塔
  for (const e of [-1, 1]) { const s = e * (g.w + 4.2), box = (a: number, b0: number, b1: number): P[] => [[s - a, side * b0], [s + a, side * b0], [s + a, side * b1], [s - a, side * b1]].sort((p, r) => p[1] - r[1]).map(v => v as P), ccw = (p: P[]): P[] => [p[0][0] < p[1][0] ? p[0] : p[1], p[0][0] < p[1][0] ? p[1] : p[0], p[2][0] > p[3][0] ? p[2] : p[3], p[2][0] > p[3][0] ? p[3] : p[2]]; w.mat(.86, 'bigwall', 'concrete_worn', { seed: i + e, wear: .8, soot: .18 }); m.loft(ccw(box(3.9, 8, 20.6)), ccw(box(3.3, 7, 14.4)), -3, 62); w.mat(.96, 'bigwall'); m.box(s, 62, side * 10.7, 4.1, 67, 4.5, { bottom: true });
    if (lod < 1) continue; m.mat('ribbon', 'concrete', T.glass, { lit: .8 }); m.box(s, 63.4, side * 10.7, 4.16, 65.4, 4.56, { top: false }); m.mat('plain', 'rust', STEEL, { wear: .6 }); m.bar([s, 67, side * 10.7], [s, 76, side * 10.7], .3); m.mat('glow', 'concrete', hexRGB(SIGNAL.alarm), { seed: i, lit: .5, green: 1 }); m.box(s, 76, side * 10.7, .4, 76.8, .4, { bottom: true });
    m.mat('plain', 'plaster', blend(MAIN, MC.graphite, .2), { seed: i, wear: .6 }); m.quad([[s - 2.2, 26, side * 17.95], [s + 2.2, 26, side * 17.95], [s + 2.2, 54, side * 15.3], [s - 2.2, 54, side * 15.3]], [0, .1, side], [[0, 0], [4, 0], [4, 28], [0, 28]]); m.mat('plain', 'plaster', TRIM, { wear: .6 }); m.quad([[s - 2.2, 24.2, side * 18.16], [s + 2.2, 24.2, side * 18.16], [s + 2.2, 26, side * 18], [s - 2.2, 26, side * 18]], [0, .1, side], [[0, 0], [4, 0], [4, 2], [0, 2]]); }
  w.mat(.9); m.box(0, Y, side * 14.6, g.w + 1, 22.4, 3.6, { bottom: true }); gateway(m, lod, g.w, side);
}
/** 正在加高的墙顶：一块一块往上浇，钢模板、钢筋、塔吊；557 起停工，只剩浇好的几块 */
function raising(w: Wall, i: number, p: Pen, on: boolean) {
  const { m, lod, q } = w, L = q.L, side = q.side, hs = [[3, 6, 6], [6, 6, 9], [9, 6, 6], [6, 3, 3], [3, 3, 0]][q.raise % 5], c = side * 1.4, b = 7.6; hs.forEach((h, k) => { if (!h) return; const s = (k - 1) * L / 3, a = L / 6 - .15; for (let y = 0; y < h; y += 3) { w.mat(1.2 + y * .012, 'panelwall', 'concrete', { seed: i + k + y, wear: .25 }); m.box(s, TOP + y, c, a, TOP + y + 2.94, b - y * .09); } if (!on || lod < 1) return; const Y = TOP + h;
    m.mat('panelwall', 'bark', blend(T.plank, MC.graphite, .25, .95), { seed: k, wear: .7 }); for (const e of [-1, 1]) { m.box(s, Y - 1.4, c + e * (b - h * .09 + .3), a, Y + 2.8, .2, { bottom: true }); } m.box(s - a + .1, Y, c, .15, Y + 2.8, b); if (lod < 2) return; m.mat('metal', 'rust', T.rust, { wear: 1 }); const n = w.fine ? 14 : 7; for (const e of [-1, 0, 1]) for (let v = 0; v < n; v++) { const x = s - a + .6 + v * (2 * a - 1.2) / (n - 1); m.bar([x, Y - .2, c + e * (b - 2)], [x + (v % 3 - 1) * .06, Y + 3.6 + (v * 7 % 5) * .25, c + e * (b - 2)], w.fine ? .07 : .14); }
    m.mat('plain', 'bark', T.plank, { wear: .8 }); for (const e of [-1, 1]) m.box(s, Y - 1.7, c + e * (b + 1), a, Y - 1.6, .7, { bottom: true }); m.mat('metal', 'rust', STEEL, { wear: .7 }); for (const e of [-1, 1]) m.bar([s - a, Y - .6, c + e * (b + 1.6)], [s + a, Y - .6, c + e * (b + 1.6)], .06); if (lod > 2) for (let v = 0; v < (w.fine ? 3 : 2); v++) folk(m, s + (v - 1) * 4, Y - 1.6, c - side * (b + 1), v * 2.1, i * 9 + v + k * 3, w.fine, { hat: true }); });
  if (!on) return; if (q.raise % 2) crane(p.at(L / 2 - 1, side * -5.6, 0, true, TOP), 34, 48, q.raise * 1.3 + (side > 0 ? .4 : 3.4), i); if (lod > 1) { rebar(p.at(-L / 2 + 6, side * -7.2, 0, true, TOP), 9, 14, i); } m.frame(q.x, p.y, q.z, q.ux, q.uz);
}

/** 整道巨壁 */
export function greatWall(items: Item[], gates: Gate[], ch: number) {
  segments(gates).forEach((q, i) => { const side = q.side, B = !q.g && i % 6 === 3; items.push({ x: q.x, z: q.z, r: q.L / 2 + 26, min: 0, build(m, _y, lod, gy, lf) {
    const y = gy(q.x, q.z), w = new Wall(m, q, lod), p = new Pen(m, lf, lod, gy, q.x, q.z, Math.atan2(q.uz, q.ux), y), back = () => { m.frame(q.x, y, q.z, q.ux, q.uz); m.aoLo = .62; }; back(); crest(w);
    if (q.g) gate(w, i); else { outer(w, i, -3); if (q.kind === 'bay') bay(w, i, p); else dorm(w, i, p); back(); if (q.end !== undefined) section(w, i); }
    if (!q.g && !B && i % 4 === 0 && !q.raise) { const f = 5 / q.L, f2 = f * .94; m.mat('plain', 'plaster', blend(MAIN, MC.graphite, .25), { seed: i, wear: .7, soot: .2 }); w.face(.5 - f, .5 + f, ob(OLD, false) + .3, OLD, ob(54) + .3, 54, 1); m.mat('plain', 'plaster', TRIM, { seed: i, wear: .7 }); w.face(.5 - f, .5 + f, ob(OLD, false) + .32, OLD, ob(OLD + 3) + .32, OLD + 3, 1); w.face(.5 - f2 * .3, .5 + f2 * .3, ob(OLD + 8) + .33, OLD + 8, ob(50) + .33, 50, 1); }
    if (!q.g && !B && i % 4 === 2) number(w, String((i / 4 | 0) + 1).padStart(2, '0'), 34, 8.6);
    if (B) { const d = side * BAS, hh = WALL_H + 17; w.mat(.9, 'bigwall', 'concrete_worn', { seed: i, wear: .85, soot: .2, green: .08 }); m.tube(0, -3, d, B0, WALL_H - 6, B1, lod ? 14 : 8, false); w.mat(.86); m.tube(0, WALL_H - 6, d, B1, WALL_H - 3, B1 + 3, lod ? 14 : 8, false); m.tube(0, WALL_H - 3, d, B1 + 3, WALL_H + 1, B1 + 3, lod ? 14 : 8); w.mat(1); m.tube(0, WALL_H + 1, d, 15, hh, 12.8, lod ? 14 : 8, false); w.mat(.82); m.tube(0, hh, d, 14.6, hh + 2.2, 14.6, lod ? 14 : 8);
      if (lod > 0) { m.mat('plain', 'concrete', blend(MC.graphite, MC.asphalt, .5)); for (const e of [-6, 0, 6]) m.box(e, WALL_H - 2.2, d + side * 18.6, 1.9, WALL_H - .6, .3); m.mat('plain', 'rust', blend(MC.alloy, MC.graphite, .4), { wear: .7 }); m.tube(4, hh + 2.2, d, .6, hh + 19, .3, 6); m.mat('glow', 'concrete', hexRGB(SIGNAL.alarm), { seed: i, lit: .5, green: 1 }); m.box(4, hh + 19, d, .5, hh + 20, .5, { bottom: true }); } } // 棱堡：每隔约 280 米一座，比墙高 17 米
    if (q.raise) { raising(w, i, p, ch < 557); return; } wallTop(m, lod, i, q.L, side, WALL_H, { gate: !!q.g }); if (B) bastion(m, WALL_H + 19.2, side * BAS, side, lod, i);
  } }); });
}
