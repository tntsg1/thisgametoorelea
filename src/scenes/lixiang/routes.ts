// 理想城上空的航线。写到的：载货无人机和按固定轨道巡航的悬浮飞行器在楼宇之间穿行（420），来往不断，夜里像流动的光（421）。
// 推测：航线大体跟着六条主轴、三道环线和地面干道走，靠右行，分几层高度；碰到楼和楼间的连廊就在附近找空档绕过去，弯道上放慢。
import { mix } from '../../shared/noise.ts';
import { M, type Bld } from '../city/city.ts';
import { deckHW } from '../city/roads.ts';
import { RoadCls } from '../city/site.ts';
import { form } from '../city/mega.ts';
import { distLine, type P } from '../city/poly.ts';
import { LOT, LOTS, DECK, LINES, edge } from '../city/sites/lixiang/plan.ts';
import { town } from '../city/town.ts';

/** 路线上相邻两点隔几秒 */ export const DT = .5;
/** 一条闭合路线：每隔半秒一个点（城市坐标 x、海拔、z），所以弯道上的点更密 */
export interface Route { id: string; h: number; p: Float32Array; n: number; /** 全长（米） */ L: number; /** 找不到空档、只能硬穿的地方有几处 */ stuck: number }
/** 折线向右平移 w 米（顺着前进方向看） */
export function shift(p: P[], w: number, closed: boolean): P[] {
  const n = p.length, N = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  return p.map((q, i) => { const a = closed || i ? N(p[(i + n - 1) % n], q) : undefined, b = closed || i < n - 1 ? N(q, p[(i + 1) % n]) : undefined, u = a ?? b!, v = b ?? a!, k = w / Math.max(.35, 1 + u[0] * v[0] + u[1] * v[1]); return [q[0] + (u[0] + v[0]) * k, q[1] + (u[1] + v[1]) * k]; });
}
/** 闭合折线的拐角换成圆弧，半径不超过 R */
export function round(p: P[], R: number): P[] {
  const n = p.length, out: P[] = []; for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]); if (la < .5) continue; const u: P = [(a[0] - b[0]) / la, (a[1] - b[1]) / la], v: P = [(c[0] - b[0]) / (lc || 1), (c[1] - b[1]) / (lc || 1)], cs = u[0] * v[0] + u[1] * v[1], th = Math.acos(Math.max(-1, Math.min(1, cs))); if (th > 3.1 || th < .02) { out.push(b); continue; }
    const t = Math.min(R / Math.tan(th / 2), la * .49, lc * .49), k = Math.max(3, Math.ceil((Math.PI - th) / .16)), s: P = [b[0] + u[0] * t, b[1] + u[1] * t], e: P = [b[0] + v[0] * t, b[1] + v[1] * t], m: P = [(u[0] + v[0]), (u[1] + v[1])], ml = Math.hypot(...m), r = t * Math.tan(th / 2), h = r / Math.sin(th / 2), o: P = [b[0] + m[0] / ml * h, b[1] + m[1] / ml * h], a0 = Math.atan2(s[1] - o[1], s[0] - o[0]); let da = Math.atan2(e[1] - o[1], e[0] - o[0]) - a0; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI; for (let j = 0; j <= k; j++) out.push([o[0] + Math.cos(a0 + da * j / k) * r, o[1] + Math.sin(a0 + da * j / k) * r]);
  } return out;
}
/** 闭合折线每隔 S 米取一点 */
export function every(q: P[], S: number): P[] { const d: P[] = []; let rest = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = rest; for (; s < l; s += S) d.push([mix(a[0], b[0], s / l), mix(a[1], b[1], s / l)]); rest = s - l; } return d; }
/** 从城里往外走，走到离城缘 m 米处为止：外圈的大厦连成一道墙，线路在它们背后掉头 */
export function trim(p: P[], m: number): P[] { const out: P[] = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10); for (let k = 1; k <= n; k++) { const x = mix(a[0], b[0], k / n), z = mix(a[1], b[1], k / n); if (edge(x, z) > -m) { out.push([x, z]); return out; } } out.push(b); } return out; }

// ───────── 绕开楼 ─────────
/** 挡路的一块：中心、长轴方向、半长、半宽、底和顶的海拔 */
interface Box5 { x: number; z: number; ux: number; uz: number; a: number; b: number; y0: number; y1: number }
/** 全城的楼和连廊。楼按每一段的底面算，收分的楼越高越细，所以分段登记 */
export class Blocks {
  private f: number[] = []; private g = new Map<number, number[]>(); n = 0; private seen = 0; private mark: Int32Array | undefined;
  add(o: Box5) { const i = this.n++, r = Math.hypot(o.a, o.b); this.f.push(o.x, o.z, o.ux, o.uz, o.a, o.b, o.y0, o.y1); for (let p = Math.floor((o.x - r) / 128); p <= (o.x + r) / 128; p++) for (let q = Math.floor((o.z - r) / 128); q <= (o.z + r) / 128; q++) { const k = p * 4096 + q, L = this.g.get(k); if (L) L.push(i); else this.g.set(k, [i]); } }
  bld(b: Bld, y: number) {
    if (b.h < 24) return; if (b.tag !== 'spire') { this.add({ x: b.x, z: b.z, ux: b.ux, uz: b.uz, a: b.a, b: b.b, y0: y, y1: y + b.h }); return; }
    for (const s of form(b).segs) { const n = Math.max(1, Math.ceil((s.y1 - s.y0) / 90)); for (let k = 0; k < n; k++) { const v = s.p.map((p, j) => p + (s.q[j] - p) * k / n), x = b.x + b.ux * v[0] - b.uz * v[1], z = b.z + b.uz * v[0] + b.ux * v[1]; this.add({ x, z, ux: b.ux, uz: b.uz, a: v[2], b: v[3], y0: y + mix(s.y0, s.y1, k / n), y1: y + mix(s.y0, s.y1, (k + 1) / n) }); } }
  }
  /** 海拔 y 处、离 (x,z) 不到 r 米的东西，逐个交给 f：数组和起始下标 */
  near(x: number, z: number, r: number, y: number, pad: number, f: (q: number[], o: number) => void) {
    if (!this.mark || this.mark.length < this.n) { this.mark = new Int32Array(this.n); this.seen = 0; } const m = this.mark, s = ++this.seen, q = this.f; for (let i = Math.floor((x - r) / 128); i <= (x + r) / 128; i++) for (let j = Math.floor((z - r) / 128); j <= (z + r) / 128; j++) for (const k of this.g.get(i * 4096 + j) ?? []) { if (m[k] === s) continue; m[k] = s; const o = k * 8; if (q[o + 6] < y + pad && q[o + 7] > y - pad) f(q, o); }
  }
  /** (x,z,y) 四周 pad 米内有没有东西 */
  hit(x: number, z: number, y: number, pad: number, tall = 6): boolean { let h = false; this.near(x, z, pad, y, tall, (q, o) => { const dx = x - q[o], dz = z - q[o + 1]; if (Math.abs(dx * q[o + 2] + dz * q[o + 3]) < q[o + 4] + pad && Math.abs(-dx * q[o + 3] + dz * q[o + 2]) < q[o + 5] + pad) h = true; }); return h; }
}
export function blocks(): Blocks {
  const T = town('lixiang'), B = new Blocks(), [x0, z0, x1, z1] = T.def.bounds, box = { x0, z0, x1, z1 }; for (const c of T.cells()) { if (edge(...c.c) > 0) continue; for (const l of T.links(c)) { const dx = l.q[0] - l.p[0], dz = l.q[1] - l.p[1], L = Math.hypot(dx, dz) || 1; B.add({ x: (l.p[0] + l.q[0]) / 2, z: (l.p[1] + l.q[1]) / 2, ux: dx / L, uz: dz / L, a: L / 2 + 2, b: l.w, y0: Math.min(l.ya, l.yb) + DECK - 5, y1: Math.max(l.ya, l.yb) + DECK + l.h + 5 }); } for (const b of T.scan(c, box, false)) if (b.m !== M.Podium || b.h >= 24) B.bld(b, b.y ?? T.y(b.x, b.z)); }
  for (const p of T.s.places) for (const b of p.era(500).blds) B.bld(b, b.y ?? T.y(b.x, b.z));
  // 手工地标是一件件画的，不在楼的名单里：整块地都让开。炸鸡店只有两层，上面可以飞
  for (const [id, , , , a, b] of LOTS) { const p = LOT[id], L = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]); B.add({ x: (p[0][0] + p[2][0]) / 2, z: (p[0][1] + p[2][1]) / 2, ux: (p[1][0] - p[0][0]) / L, uz: (p[1][1] - p[0][1]) / L, a, b, y0: DECK, y1: DECK + (id === 'chicken' ? 64 : 1400) }); } return B;
}
/** 离墙至少多远：车身半宽、左右错开、墙上的屏和凸出的构件加在一起 */ export const CLEAR = 10;
const DS = 8, STEP = 4, LV = 5, UP = 7;
export type P3 = [number, number, number];
export interface Way { stuck: number; p(): P3[] }
/** 沿着大致路线走，在两侧和上下找空档：楼从旁边绕，连廊从上面或下面钻。left、right 是最多能往左、往右让多少米，上下各 14 米。返回硬穿的处数，要用时再 p() 抹圆取点（x、海拔、z） */
export function thread(B: Blocks, q: P[], y: number, left: number, right: number, clear = CLEAR, way = ''): Way {
  const s = every(q, DS), n = s.length, m = Math.round((left + right) / STEP) + 1, zero = Math.round(left / STEP), mv = m * LV, nx = new Float32Array(n), nz = new Float32Array(n), bad = new Uint8Array(n * mv), lev = (v: number) => (v - (LV - 1) / 2) * UP;
  for (let i = 0; i < n; i++) { const a = s[(i + n - 2) % n], b = s[(i + 2) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; nx[i] = -(b[1] - a[1]) / l; nz[i] = (b[0] - a[0]) / l; }
  // 去和回错开 10 米高：窄的地方两股会挤到同一个空档里。变高度的地方铺开一百多米
  let Y = new Float64Array(n).fill(y); if (way) { const g = lanes(way, new Float32Array(s.flatMap(p => [p[0], 0, p[1]])), n); Y = Y.map((v, i) => v + (g[i] ? 5 : -5)); for (let t = 0; t < 2; t++) Y = Y.map((_, i) => { let e = 0; for (let k = -7; k <= 7; k++) e += Y[(i + k + n) % n]; return e / 15; }); }
  const mid = (right - left) / 2, R = (left + right) / 2 + clear, tall = 5; for (let i = 0; i < n; i++) {
    const X = s[i][0], Z = s[i][1], p1 = (i + 1) % n, p0 = (i + n - 1) % n, bend = Math.max(...[[p0, i], [i, p1]].map(([a, b]) => Math.abs(Math.atan2(nx[a] * nz[b] - nz[a] * nx[b], nx[a] * nx[b] + nz[a] * nz[b])))) * Math.sign(nx[p0] * nz[p1] - nz[p0] * nx[p1]);
    for (let j = 0; j < m; j++) if (/* 弯道上让得太远，内侧会倒着走，外侧两站之间隔得太开 */ Math.abs(1 - (j - zero) * STEP * bend / DS - 1.2) > 1.2 || edge(X + nx[i] * (j - zero) * STEP, Z + nz[i] * (j - zero) * STEP) > -118) bad.fill(1, i * mv + j * LV, i * mv + j * LV + LV);
    B.near(X + nx[i] * mid, Z + nz[i] * mid, R, Y[i], lev(LV - 1) + tall, (f, o) => { // 横线和放大一圈的矩形的交集
      const dx = X - f[o], dz = Z - f[o + 1], px = dx * f[o + 2] + dz * f[o + 3], pz = -dx * f[o + 3] + dz * f[o + 2], ux = nx[i] * f[o + 2] + nz[i] * f[o + 3], uz = -nx[i] * f[o + 3] + nz[i] * f[o + 2], a = f[o + 4] + clear, b = f[o + 5] + clear; let lo = -zero * STEP, hi = (m - 1 - zero) * STEP;
      if (Math.abs(ux) < 1e-6) { if (Math.abs(px) > a) return; } else { const t = (-a - px) / ux, v = (a - px) / ux; lo = Math.max(lo, Math.min(t, v)); hi = Math.min(hi, Math.max(t, v)); } if (Math.abs(uz) < 1e-6) { if (Math.abs(pz) > b) return; } else { const t = (-b - pz) / uz, v = (b - pz) / uz; lo = Math.max(lo, Math.min(t, v)); hi = Math.min(hi, Math.max(t, v)); }
      const j0 = Math.max(0, Math.ceil(lo / STEP) + zero), j1 = Math.min(m - 1, Math.floor(hi / STEP) + zero); if (j0 <= j1) for (let v = 0; v < LV; v++) { const h = Y[i] + lev(v); if (f[o + 6] < h + tall && f[o + 7] > h - tall) for (let j = j0; j <= j1; j++) bad[i * mv + j * LV + v] = 1; }
    });
  }
  // 逐站往前推：让得越远越费，拐得越急越费，硬穿最费。首尾都从中线出发，接成一圈
  const c0 = zero * LV + (LV - 1) / 2; let s0 = 0; for (let i = 0; i < n; i++) if (!bad[i * mv + c0]) { s0 = i; break; } const HARD = 4e3, TE = [0, .25, 1.1], TV = [0, .8], fe = new Int8Array(n * mv), fv = new Int8Array(n * mv); let cost = new Float64Array(mv).fill(1e12), next = new Float64Array(mv); const half = new Float64Array(mv); cost[c0] = 0;
  for (let k = 1; k <= n; k++) {
    const i = (s0 + k) % n, r = (k % n) * mv; for (let j = 0; j < m; j++) for (let v = 0; v < LV; v++) { const o = j * LV + v; let t = cost[o], d = 0; if (v && cost[o - 1] + TV[1] < t) { t = cost[o - 1] + TV[1]; d = -1; } if (v < LV - 1 && cost[o + 1] + TV[1] < t) { t = cost[o + 1] + TV[1]; d = 1; } half[o] = t; fv[r + o] = d; }
    for (let j = 0; j < m; j++) { const w = Math.abs(j - zero) * .035; for (let v = 0; v < LV; v++) { const o = j * LV + v; let t = 1e13, d = 0; for (let e = -2; e <= 2; e++) { if (j + e < 0 || j + e >= m) continue; const c = half[o + e * LV] + TE[e < 0 ? -e : e]; if (c < t) { t = c; d = e; } } next[o] = t + w + Math.abs(v - (LV - 1) / 2) * .06 + (bad[i * mv + o] ? HARD : 0); fe[r + o] = d; } }
    [cost, next] = [next, cost];
  }
  const off = new Float64Array(n), alt = new Float64Array(n), stuck: number[] = []; let j = zero, v = (LV - 1) / 2; for (let k = n; k > 0; k--) { const i = (s0 + k) % n, r = (k % n) * mv; off[i] = (j - zero) * STEP; alt[i] = lev(v); if (bad[i * mv + j * LV + v]) stuck.push(i); j += fe[r + j * LV + v]; v += fv[r + j * LV + v]; }
  let groups = 0; stuck.sort((a, b) => a - b).forEach((v, k) => { if (!k || v - stuck[k - 1] > 3) groups++; });
  return { stuck: groups, p: () => {
    // 抹圆：往两边的平均值靠，靠过去会碰到东西就不动
    const free = (i: number, o: number, h: number) => { const t = o / STEP + zero, a = Math.floor(t), b = Math.min(m - 1, Math.ceil(t)), g = h / UP + (LV - 1) / 2, c = Math.floor(g), e = Math.min(LV - 1, Math.ceil(g)), r = i * mv; return !(bad[r + a * LV + c] || bad[r + b * LV + c] || bad[r + a * LV + e] || bad[r + b * LV + e]); };
    for (let k = 0; k < 90; k++) for (let c = 0; c < n; c++) { const i = k % 2 ? n - 1 - c : c, r = k < 30 ? 6 : k < 60 ? 3 : 1, a = (i + n - r) % n, b = (i + r) % n, u = (off[a] + off[b]) / 2, h = (alt[a] + alt[b]) / 2; if (free(i, u, h)) { off[i] = u; alt[i] = h; } else if (free(i, u, alt[i])) off[i] = u; else if (free(i, off[i], h)) alt[i] = h; else { const w = (off[i] + u) / 2; if (free(i, w, alt[i])) off[i] = w; } }
    return s.map((q, i): P3 => [q[0] + nx[i] * off[i], Y[i] + alt[i], q[1] + nz[i] * off[i]]);
  } };
}
/** 闭合折线 → 每半秒一个点。直道速度 v（米/秒），弯道横向加速度不超过 7，加减速不超过 5 */
export function timed(q: P3[], v: number): { p: Float32Array; n: number; L: number } {
  const S = 3, d: P[] = [], H: number[] = []; let rest = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[2] - a[2]); let s = rest; for (; s < l; s += S) { d.push([mix(a[0], b[0], s / l), mix(a[2], b[2], s / l)]); H.push(mix(a[1], b[1], s / l)); } rest = s - l; }
  const n = d.length, sp = new Float64Array(n), K = 5; for (let i = 0; i < n; i++) { const a = d[(i + n - K) % n], b = d[i], c = d[(i + K) % n], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1], k = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) / (S * K); sp[i] = Math.max(6, Math.min(v, Math.sqrt(7 / Math.max(k, 1e-6)))); }
  for (let t = 0; t < 2; t++) { for (let i = 1; i < n * 2; i++) sp[i % n] = Math.min(sp[i % n], Math.sqrt(sp[(i - 1) % n] ** 2 + 2 * 5 * S)); for (let i = n * 2 - 1; i > 0; i--) sp[(i - 1) % n] = Math.min(sp[(i - 1) % n], Math.sqrt(sp[i % n] ** 2 + 2 * 5 * S)); }
  const T = new Float64Array(n + 1); for (let i = 0; i < n; i++) T[i + 1] = T[i] + S * 2 / (sp[i] + sp[(i + 1) % n]); const m = Math.max(8, Math.round(T[n] / DT)), p = new Float32Array(m * 3); let j = 0; for (let i = 0; i < m; i++) { const t = T[n] * i / m; while (T[j + 1] < t) j++; const k = (t - T[j]) / (T[j + 1] - T[j]), a = d[j], b = d[(j + 1) % n]; p[i * 3] = mix(a[0], b[0], k); p[i * 3 + 1] = mix(H[j], H[(j + 1) % n], k); p[i * 3 + 2] = mix(a[1], b[1], k); } return { p, n: m, L: n * S };
}

// ───────── 路线 ─────────
const line = (id: string) => LINES.find(l => l.id === id)!.pts;
/** 六条主轴从广场边上到外圈背后的中线 */
const spokes = (m: number): P[][] => [0, 1, 2, 3, 4, 5].map(i => trim(line('axis' + i), m));
export const axes = spokes(215);
/** 主轴连成一整圈：从一条主轴飞进来，绕着致远号转六分之一圈，从旁边那条飞出去，到外圈背后掉头 */
function trunk(w: number, m: number): P[] { const axes = spokes(m), ang = axes.map(a => Math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0])), ord = [0, 1, 2, 3, 4, 5].sort((a, b) => ang[b] - ang[a]) /* 靠右行：进来以后往右拐到下一条 */; return ord.flatMap(i => [...shift(axes[i], w, false), ...shift([...axes[i]].reverse(), w, false)]); }
/** 来回：右侧去、另一侧回，两头掉头 */
const there = (p: P[], w: number): P[] => [...shift(p, w, false), ...shift([...p].reverse(), w, false)];
export const enum Kind { /** 飞行车 */ Car = 0, /** 空中巴士 */ Bus = 1, /** 货运无人机 */ Drone = 2, /** 列车的一节车厢 */ Train = 3, /** 贴着路面跑的磁悬浮汽车 */ Glide = 4 }
/** 一层航线：跟哪条路、离地多高、直道速度（米/秒）、平均隔多远一辆、哪种飞行器。各条路的高度错开，在交叉口不会撞上 */
export interface Layer { way: string; h: number; v: number; gap: number; kind: Kind }
export const LAYERS: Layer[] = [
  ...([[84, 40, 62, Kind.Car], [106, 46, 80, Kind.Car], [148, 52, 90, Kind.Car], [170, 34, 230, Kind.Bus], [214, 56, 130, Kind.Car], [270, 60, 180, Kind.Car], [345, 62, 120, Kind.Car], [430, 66, 150, Kind.Car]] as [number, number, number, Kind][]).map(([h, v, gap, kind]): Layer => ({ way: 'axis', h, v, gap, kind })),
  ...['ringB', 'ringC', 'ringD'].flatMap(r => ([['+', 118, 42, 74, Kind.Car], ['-', 129, 42, 74, Kind.Car], ['+', 183, 50, 130, Kind.Car], ['-', 194, 50, 130, Kind.Car], ['+', 234, 34, 340, Kind.Bus], ['-', 246, 34, 340, Kind.Bus], ['+', 306, 54, 120, Kind.Car], ['-', 320, 54, 120, Kind.Car]] as [string, number, number, number, Kind][]).map(([d, h, v, gap, kind]): Layer => ({ way: r + d, h, v, gap, kind }))),
  ...LINES.filter(l => /^b\d/.test(l.id)).flatMap((l, i): Layer[] => [{ way: l.id, h: 66 + i % 3 * 7, v: 19, gap: 50, kind: Kind.Drone }, { way: l.id, h: 140 - i % 2 * 2, v: 24, gap: 76, kind: Kind.Drone }]),
];
/** 去掉折线开头的 m 米 */
const skip = (p: P[], m: number): P[] => { for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > m) return [[mix(a[0], b[0], m / l), mix(a[1], b[1], m / l)], ...p.slice(i)]; m -= l; } return p; };
const fits = (B: Blocks, p: P3[]): boolean => p.every((a, i) => { const b = p[(i + 1) % p.length]; return !B.hit(a[0], a[2], a[1], 6.5, 4) && !B.hit((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, (a[1] + b[1]) / 2, 6.5, 4); });
/** 先在近处找空档，找不到再放宽范围；几种走法里挑硬穿最少的。way 写了就让去、回错开高度，不行整条升降几米再试，最后才不错开 */
function seek(B: Blocks, ways: (() => P[])[], y: number, room: [number, number][], way = '', clear = CLEAR): Way { let best: Way | undefined; for (const [g, dy] of (way ? [[way, 0], [way, 7], [way, -6], [way, 14], ['', 5]] : [['', 0]]) as [string, number][]) for (const [l, r] of room) for (const w of ways) { const t = thread(B, w(), y + dy, l, r, clear, g); if (!best || t.stuck < best.stuck) best = t; if (!t.stuck || t.stuck < 3 && /* 只是余量不到 10 米，没有真碰上 */ fits(B, t.p())) return t; } return best!; }
/** 分几份算：全部算完要四十多秒，拆给几个 Worker */ export const PARTS = 6;
/** part 是第几份，不写就算全部 */
export function routes(B: Blocks, part = -1): Route[] {
  return LAYERS.filter((_, k) => part < 0 || k % PARTS === part).map((l): Route => {
    const y = DECK + l.h, out = (t: Way): Route => ({ id: l.way, h: l.h, stuck: t.stuck, ...timed(t.p(), l.v) }); if (l.way === 'axis') return out(seek(B, [215, 260, 310, 370, 440, 520].map(m => () => round(trunk(15, m), 60)), y, [[40, 160], [120, 320], [240, 480]], l.way));
    if (l.way.startsWith('ring')) { const p = line(l.way.slice(0, 5)); const go = (W: number[], room: [number, number][]) => seek(B, W.map(w => () => round(shift(l.way.endsWith('+') ? p : [...p].reverse(), w, true), 110)), y, room), a = go([12, 50, 90, -40, -80], [[100, 100], [220, 220], [400, 400]]); /* 还是有硬穿的地方：往外多挪一些再找一轮 */ return out(!a.stuck || fits(B, a.p()) ? a : go([140, -130, 200, -190, 270], [[220, 220], [400, 400]])); }
    // 干道两头断在街区里，掉头的地方换几处试试
    const p = trim([...line(l.way)].reverse(), 185), cut = (a: number, b: number) => () => round(there(skip(skip(p, a).reverse(), b).reverse(), 11), 11); return out(seek(B, ([[0, 0], [70, 80], [150, 150], [260, 80], [80, 260], [380, 200], [200, 420], [420, 420], [600, 300]] as const).map(([a, b]) => cut(a, b)), y, [[32, 120], [110, 260], [240, 440]], l.way));
  });
}

// ───────── 地面车流 ─────────
/** 磁悬浮公路（778）和地面干道上跑的磁悬浮汽车（420：街道相当拥挤，磁悬浮汽车只在城里跑）。沿主轴、环线和干道靠右行，各走各的车道；路上没有东西要绕，按路面高度贴着走。车道数、车速、间距是推测。
 * 换掉路线或加减层数时不用动 LAYERS：它只管天上的，要分给几个 Worker 找空档 */
export interface Ground extends Layer { r: Route; /** 各车道离路线中线多远，负的靠里 */ lanes: number[] }
const RISE = 7 * 40;
export function ground(): Ground[] {
  const out: Ground[] = []; for (const s of town('lixiang').mainRoads({ x0: -1e6, z0: -1e6, x1: 1e6, z1: 1e6 })) {
    const id = s.id ?? '', exp = s.cls === RoadCls.Exp; if (!/^(axis|ring|b)\d*/.test(id) || !s.lume) continue; const p = s.p, n = p.length - 1, closed = Math.hypot(p[0][0] - p[n][0], p[0][1] - p[n][1]) < 1, W = exp ? deckHW(s.hw) : s.hw; let L = 0; const cum = [0]; for (let i = 1; i <= n; i++) cum.push(L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); if (L < 700) continue;
    // 车道 3.75 米一条；高架中间立着灯柱。干道最外一条停着车，让开
    const m = Math.floor((W - (exp ? .6 : 3.6)) / 3.75), mid = m * 1.875, lanes = Array.from({ length: m }, (_, k) => (k + .5) * 3.75 - mid), y0 = DECK + (exp ? .06 : .1), hi = id.startsWith('ring') ? 11.5 : 18.5;
    const up = (x: number, z: number): number => { if (!exp) return y0; if (closed) return y0 + hi; let best = 1e18, at = 0; for (let i = 1; i <= n; i++) { const a = p[i - 1], ux = p[i][0] - a[0], uz = p[i][1] - a[1], q = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / q)), e = (x - a[0] - ux * t) ** 2 + (z - a[1] - uz * t) ** 2; if (e < best) { best = e; at = cum[i - 1] + Math.sqrt(q) * t; } } const k = Math.max(0, Math.min(1, Math.min(at, L - at) / RISE)); return y0 + hi * k * k * (3 - 2 * k); };
    for (const d of closed ? ['+', '-'] : ['']) { const c = closed ? p.slice(0, n) : p, q = every(closed ? shift(d === '+' ? c : [...c].reverse(), mid, true) : round(there(trimEnds(c, 16), mid), mid), 12), v = exp ? 34 : 19, gap = exp ? 46 : 38; out.push({ way: id + d, h: exp ? hi : 0, v, gap, kind: Kind.Glide, lanes, r: { id: id + d, h: exp ? hi : 0, stuck: 0, ...timed(q.map(([x, z]): P3 => [x, up(x, z), z]), v) } }); }
  } return out;
}
/** 两头各收 m 米 */
const trimEnds = (p: P[], m: number): P[] => skip(skip(p, m).reverse(), m).reverse();

// ───────── 楼间列车 ─────────
/** 轨道上相邻两点隔几米 */ export const RS = 8;
/** 一列几节、节距（米）、平均隔多远一列 */ const CARS = 6, PITCH = 18.4, APART = 2600, BENDS = 100;
/** 轨道：点的写法和航线一样，但按长度均匀取点；clock 是开到每个点用几秒，最后一个是一整圈；feet 是下面能不能立桥墩 */
export interface Rail { p: Float32Array; n: number; clock: Float32Array; feet: Uint8Array; stuck: number }
/** 横贯楼间的轨道交通（420）。推测：沿六条主轴架空，走在高架路两侧，连成一整圈；离地约 40 米，在高架的路灯上面、车流下面 */
export function rail(B: Blocks): Rail {
  // 铺好以后逐点复查：捋弯时会蹭到楼。碰了就换一个掉头的地方再铺
  let best: Rail | undefined, worst = 1e9; for (const T of [[215, 260, 310, 370, 440, 520], [440], [310], [520], [600], [690], [260]]) { const K = lay(B, seek(B, T.map(m => () => round(trunk(22, m), 60)), DECK + 40, [[18, 40], [18, 120], [60, 240], [160, 420], [240, 540]], '', 6)); let bad = K.stuck * 9; for (let i = 0; i < K.n; i++) if (B.hit(K.p[i * 3], K.p[i * 3 + 2], K.p[i * 3 + 1] + 1, 3, 3)) bad++; if (bad < worst) { worst = bad; best = K; } if (!bad) break; } return best!;
}
function lay(B: Blocks, t: Way): Rail {
  const q = t.p(), d: number[] = [], m = q.length;
  // 列车拐不了小弯：再把弯捋顺一遍，压的是曲率的变化，所以掉头的圆弧不会越缩越小。每挪一点都查一次碰撞
  for (let k = 0; k < BENDS; k++) { const r = [4, 3, 2, 1][Math.min(3, Math.floor(k / BENDS * 4))]; for (let c = 0; c < m; c++) { const i = k % 2 ? m - 1 - c : c, e = q[i], g = (j: number, d: number) => q[(i + j * r + m) % m][d], h = [0, 1, 2].map(d => mix(e[d], (4 * (g(-1, d) + g(1, d)) - g(-2, d) - g(2, d)) / 6, .6)) as P3; const mid = (j: number) => { const v = q[(i + j + m) % m]; return B.hit((h[0] + v[0]) / 2, (h[2] + v[2]) / 2, (h[1] + v[1]) / 2 + 1, 4, 4); }; if (!B.hit(h[0], h[2], h[1] + 1, 6, 4) && !mid(-1) && !mid(1)) q[i] = h; } }
  // 还剩下的死弯（半径不到 15 米）：离楼的余量放小一点，只把弯尖往里收，直到车厢能贴着轨道走
  const turn = (i: number) => { const a = q[(i - 1 + m) % m], b = q[i], c = q[(i + 1) % m], ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - b[0], vz = c[2] - b[2]; return Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) / Math.max(.5, (Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2); };
  for (let k = 0, left = 1; k < 400 && left; k++) { left = 0; for (let i = 0; i < m; i++) if (turn(i) > 1 / 15) { left++; for (const j of [i, (i + 1) % m, (i - 1 + m) % m]) { const a = q[(j - 1 + m) % m], b = q[(j + 1) % m], h = q[j].map((v, c) => mix(v, (a[c] + b[c]) / 2, .5)) as P3, ok = (o: P3) => !B.hit((h[0] + o[0]) / 2, (h[2] + o[2]) / 2, (h[1] + o[1]) / 2 + 1, 3.6, 3.2); if (ok(h) && ok(a) && ok(b)) q[j] = h; } } }
  let L = 0; for (let i = 0; i < m; i++) { const a = q[i], b = q[(i + 1) % m]; L += Math.hypot(b[0] - a[0], b[2] - a[2]); }
  const n = Math.round(L / RS / 2) * 2, step = L / n; let rest = 0; for (let i = 0; i < m && d.length < n * 3; i++) { const a = q[i], b = q[(i + 1) % m], l = Math.hypot(b[0] - a[0], b[2] - a[2]); let s = rest; for (; s < l && d.length < n * 3; s += step) for (let c = 0; c < 3; c++) d.push(mix(a[c], b[c], s / l)); rest = s - l; }
  while (d.length < n * 3) d.push(...d.slice(-3)); const p = new Float32Array(d), sp = new Float64Array(n), at = (i: number, c: number) => p[(i + n) % n * 3 + c];
  for (let i = 0; i < n; i++) { const ux = at(i, 0) - at(i - 3, 0), uz = at(i, 2) - at(i - 3, 2), vx = at(i + 3, 0) - at(i, 0), vz = at(i + 3, 2) - at(i, 2), k = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) / (step * 3); sp[i] = Math.max(9, Math.min(44, Math.sqrt(3 / Math.max(k, 1e-6)))); }
  for (let t = 0; t < 2; t++) { for (let i = 1; i < n * 2; i++) sp[i % n] = Math.min(sp[i % n], Math.sqrt(sp[(i - 1) % n] ** 2 + 2 * 1.4 * step)); for (let i = n * 2 - 1; i > 0; i--) sp[(i - 1) % n] = Math.min(sp[(i - 1) % n], Math.sqrt(sp[i % n] ** 2 + 2 * 1.4 * step)); }
  const clock = new Float32Array(n + 1); let T = 0; for (let i = 0; i < n; i++) clock[i + 1] = T += 2 * step / (sp[i] + sp[(i + 1) % n]);
  // 桥墩不落在横穿的路上，也不立在楼里
  const cross = LINES.filter(l => !l.id.startsWith('axis')).map(l => ({ p: l.closed ? [...l.pts, l.pts[0]] : l.pts, w: Math.min(l.hw, 17) + 3 })), feet = new Uint8Array(n); for (let i = 0; i < n; i += 2) { const x = p[i * 3], z = p[i * 3 + 2]; feet[i] = cross.some(l => distLine(l.p, x, z) < l.w) ? 0 : 1; }
  return { p, n, clock, feet, stuck: t.stuck };
}

/** 路线贴图一行放几个点 */ export const PW = 512;
/** 这一点是顺着路的方向走（1）还是逆着（0）。夜里两个方向的灯一边冷白、一边品红，靠它分 */
function lanes(way: string, p: Float32Array, n: number): Uint8Array {
  const L = way === 'axis' ? axes : [line(way.startsWith('ring') ? way.slice(0, 5) : way)], o = new Uint8Array(n), K = 4; for (let i = 0; i < n; i += K) {
    const x = p[i * 3], z = p[i * 3 + 2], j = (i + 2) % n * 3; let best = 1e18, d = 0; for (const l of L) for (let k = 1; k < l.length; k++) { const a = l[k - 1], ux = l[k][0] - a[0], uz = l[k][1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))), e = (x - a[0] - ux * t) ** 2 + (z - a[1] - uz * t) ** 2; if (e < best) { best = e; d = (p[j] - x) * ux + (p[j + 2] - z) * uz; } }
    o.fill(d > 0 ? 1 : 0, i, Math.min(n, i + K));
  } return o;
}

/** 每辆八个数：路线起点（第几个点）、点数、起始位置（第几个点）、钟的编号（见 clocks）、比路线高多少米、左右偏多少米、种类、种子（车厢是第几节） */
export const SEATS = 8;
export interface Fleet {
  /** 每点四个数：x、海拔、z、车道（1 是去，0 是回）。首尾相接，补齐到 PW 的整数倍，直接当贴图用 */ path: Float32Array; seats: Float32Array; n: number; /** 各条航线的点数 */ laps: number[];
  /** 轨道从第几个点开始、有几个点、时刻表、能不能立桥墩、每列车错开多少秒 */ rail: { a: number; n: number; clock: Float32Array; feet: Uint8Array; late: number[] };
}
export function fleet(sky: Route[], K: Rail, low: Ground[] = ground()): Fleet {
  const R = [...sky, ...low.map(g => g.r)], all: Layer[] = [...LAYERS, ...low];
  const at: number[] = []; let n = 0; for (const r of R) { at.push(n); n += r.n; } const ra = n, path = new Float32Array(PW * Math.ceil((n + K.n) / PW) * 4), put = (p: Float32Array, m: number, o: number, g?: Uint8Array) => { for (let k = 0; k < m; k++) { for (let j = 0; j < 3; j++) path[(o + k) * 4 + j] = p[k * 3 + j]; path[(o + k) * 4 + 3] = g ? g[k] : 1; } };
  R.forEach((r, i) => put(r.p, r.n, at[i], lanes(r.id, r.p, r.n))); put(K.p, K.n, ra); let s = 12345; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647, out: number[] = [];
  all.forEach((l, k) => { const r = R[k], m = Math.floor(r.L / l.gap), lanes = low[k - LAYERS.length]?.lanes; let was = -1; for (let i = 0; i < m; i++) { /* 间距不等，但同一层里不会贴到一起；偶尔空一段 */ if (rnd() < .13) continue; const j = (i + (rnd() - .5) * .62) / m * r.n; if (lanes) { let c = Math.floor(rnd() * lanes.length); if (c === was) c = (c + 1) % lanes.length; was = c; out.push(at[k], r.n, (j + r.n) % r.n, k, 0, lanes[c], l.kind, Math.floor(rnd() * 4096)); continue; } out.push(at[k], r.n, (j + r.n) % r.n, k, (rnd() - .5) * 4, (rnd() - .5) * 4, l.kind, Math.floor(rnd() * 4096)); } });
  const N = Math.round(K.n * RS / APART), lap = K.clock[K.n], late: number[] = []; for (let i = 0; i < N; i++) { late.push((i + (rnd() - .5) * .3) / N * lap); for (let c = 0; c < CARS; c++) out.push(ra, K.n, K.n - c * PITCH / RS, R.length + i, 0, 0, Kind.Train, c); }
  return { path, seats: new Float32Array(out), n: out.length / SEATS, laps: R.map(r => r.n), rail: { a: ra, n: K.n, clock: K.clock, feet: K.feet, late } };
}
/** t 秒时每只钟走到第几个点。前面是各条航线（每半秒一个点），后面是每列车（查时刻表） */
export function clocks(F: Fleet, t: number, o: Float32Array | number[] = []): Float32Array | number[] {
  F.laps.forEach((n, i) => { o[i] = t / DT % n; }); const { clock: C, n, late } = F.rail; late.forEach((e, i) => { const q = (t + e) % C[n]; let a = 0, b = n; while (b - a > 1) { const c = (a + b) >> 1; if (C[c] <= q) a = c; else b = c; } o[F.laps.length + i] = a + (q - C[a]) / (C[a + 1] - C[a]); }); return o;
}
/** 各只钟走到 at 时第 i 辆在哪（城市坐标 x、海拔、z）。和着色器同一算法：四个点的 Catmull-Rom */
export function where(F: Fleet, i: number, at: ArrayLike<number>, o: number[] = [0, 0, 0]): number[] {
  const q = F.seats, k = i * SEATS, a = q[k], n = q[k + 1], s = (q[k + 2] + at[q[k + 3]]) % n, j = Math.floor(s), f = s - j, P = F.path, g = (e: number, c: number) => P[(a + (j + e + n) % n) * 4 + c], f2 = f * f, f3 = f2 * f, w0 = -.5 * f3 + f2 - .5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + .5 * f, w3 = .5 * f3 - .5 * f2;
  const x = w0 * g(-1, 0) + w1 * g(0, 0) + w2 * g(1, 0) + w3 * g(2, 0), y = w0 * g(-1, 1) + w1 * g(0, 1) + w2 * g(1, 1) + w3 * g(2, 1), z = w0 * g(-1, 2) + w1 * g(0, 2) + w2 * g(1, 2) + w3 * g(2, 2), dx = g(1, 0) - g(0, 0), dz = g(1, 2) - g(0, 2), l = Math.hypot(dx, dz) || 1; o[0] = x - dz / l * q[k + 5]; o[1] = y + q[k + 4]; o[2] = z + dx / l * q[k + 5]; return o;
}
