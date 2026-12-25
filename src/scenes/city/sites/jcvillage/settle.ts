// 锦川几座小聚居地共用的排布：围墙里先走几条手画的主街，再切出巷子，房子一栋挨一栋朝着最近的路。田按坡向一排排切。只算位置，不画东西。
import { rng } from '../../../../shared/noise.ts';
import { Path, bbox, distLine, sdPoly, split, subdivide, type Box, type Cut, type P, type Poly } from '../../poly.ts';
import { wn } from '../../site.ts';

/** 每隔 step 米取一点 */
export function resample(p: P[], step: number, closed = false): P[] { const o: P[] = [], q = closed ? [...p, p[0]] : p; for (let i = 0; i + 1 < q.length; i++) { const a = q[i], b = q[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } if (!closed) o.push(q[q.length - 1]); return o; }
/** 把直线、方格揉弯：老镇子的墙和街没有一条是直的 */
export const warper = (seed: number, k: number, s = 170) => ([x, z]: P): P => [x + k * wn(x, z, s, seed) + k * .3 * wn(x, z, s * .3, seed + 3), z + k * wn(x + 311, z - 97, s, seed + 1) + k * .3 * wn(x - 53, z, s * .3, seed + 4)];
export interface Road { p: P[]; hw: number; main: boolean }
/** 房子：a 半宽（沿街）、b 半深，正门朝 +t；front 是临主街的铺面；d 是离镇中心多远 */
export interface House { x: number; z: number; g: number; a: number; b: number; fl: number; k: number; front: boolean; d: number }
/** 房子之间的空地 */ export interface Yard { x: number; z: number; g: number; a: number; b: number; k: number }
export interface Layout { ring: P[]; roads: Road[]; houses: House[]; yards: Yard[] }
export interface Spec {
  /** 围墙，和主街（揉弯以前） */ ring: P[]; mains: [P[], number][]; /** 广场、公所这些自己占地的（实际坐标） */ holes: P[][];
  /** 街坊多大、巷子半宽 */ lot: number; lane: number; seed: number; /** 最多几栋 */ n: number; /** 住家的半宽、半深：[小, 大] */ a: [number, number]; b: [number, number]; /** 铺面 */ fa: [number, number]; fb: [number, number];
  /** 两层的比例：住家、铺面 */ two: [number, number]; warp?: number; /** 房子离街多远 */ set?: [number, number]; /** 房子之间最少空多少 */ gap?: number;
}
type Rect = readonly [number, number, number, number, number];
/** 两个斜放的矩形碰不碰 */
const hit = (p: Rect, q: Rect): boolean => { const dx = q[0] - p[0], dz = q[1] - p[1], R = Math.hypot(p[3], p[4]) + Math.hypot(q[3], q[4]); if (dx * dx + dz * dz > R * R) return false; for (const g of [p[2], p[2] + Math.PI / 2, q[2], q[2] + Math.PI / 2]) { const c = Math.cos(g), s = Math.sin(g), w = (r: Rect) => Math.abs(Math.cos(r[2]) * c + Math.sin(r[2]) * s) * r[3] + Math.abs(-Math.sin(r[2]) * c + Math.cos(r[2]) * s) * r[4]; if (Math.abs(dx * c + dz * s) > w(p) + w(q)) return false; } return true; };
export function settle(o: Spec): Layout {
  const r = rng(o.seed), W = warper(o.seed, o.warp ?? 11), cuts: Cut[] = [], ring = resample(o.ring, 14, true).map(W); let ps: Poly[] = [{ p: o.ring, e: o.ring.map(() => 0) }];
  const far = (l: P[]): P[] => { const a = l[0], b = l[1], y = l[l.length - 1], x = l[l.length - 2], u = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1; return [[a[0] + (a[0] - b[0]) / u * 60, a[1] + (a[1] - b[1]) / u * 60], ...l, [y[0] + (y[0] - x[0]) / v * 60, y[1] + (y[1] - x[1]) / v * 60]]; };
  for (const [l, hw] of o.mains) ps = ps.flatMap(q => split(q, far(l), hw)); for (const q of ps) subdivide(q, () => o.lot, () => o.lane, r, cuts);
  const hole = (x: number, z: number, m: number) => o.holes.some(h => sdPoly(h, x, z) < m), roads: Road[] = o.mains.map(([p, hw]) => ({ p: resample(p, 10).map(W), hw, main: true }));
  /* 巷子碰到广场就断开 */ for (const c of cuts) { let run: P[] = []; const end = () => { if (run.length > 2) roads.push({ p: run, hw: o.lane, main: false }); run = []; }; for (const q of resample(c.p, 9).map(W)) { if (hole(q[0], q[1], .5) || sdPoly(ring, q[0], q[1]) > -4) end(); else run.push(q); } end(); }
  const net = new Path(roads.map(q => q.p), 90, undefined, 96), hw: number[] = [], c0: P = [0, 0]; for (const q of roads) for (let i = 0; i + 1 < q.p.length; i++) hw.push(q.hw); const houses: House[] = [], bins = new Map<number, Rect[]>(), gap = o.gap ?? .7, [s0, s1] = o.set ?? [.7, 2.2];
  const put = (x: number, z: number, g: number, a: number, b: number, front: boolean, yard?: Yard[]): boolean => {
    /* 先查和别的房子碰不碰（便宜），再查路、墙、广场 */ const R = Math.hypot(a, b), e: Rect = [x, z, g, a + gap / 2, b + gap / 2]; for (let i = Math.floor((x - R) / 24); i <= Math.floor((x + R) / 24); i++) for (let j = Math.floor((z - R) / 24); j <= Math.floor((z + R) / 24); j++) for (const q of bins.get(i * 4096 + j) ?? []) if (hit(e, q)) return false;
    const rim = sdPoly(ring, x, z); if (rim > -b - 2 || hole(x, z, b + .8)) return false; const C = Math.cos(g), S = Math.sin(g), deep = rim < -R - 1.6; for (const [i, j] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { const X = x + C * a * i - S * b * j, Z = z + S * a * i + C * b * j; if (!deep && sdPoly(ring, X, Z) > -1.6 || hole(X, Z, .6)) return false; const q = net.near(X, Z); if (q && q.d < hw[q.i] + .45) return false; }
    for (let i = Math.floor((x - R) / 24); i <= Math.floor((x + R) / 24); i++) for (let j = Math.floor((z - R) / 24); j <= Math.floor((z + R) / 24); j++) { const k = i * 4096 + j, q = bins.get(k); if (q) q.push(e); else bins.set(k, [e]); }
    if (yard) { yard.push({ x, z, g, a, b, k: yard.length }); return true; }
    houses.push({ x, z, g, a, b, fl: r() < o.two[front ? 1 : 0] ? 2 : 1, k: houses.length, front, d: Math.hypot(x - c0[0], z - c0[1]) }); return true;
  };
  for (const q of roads) for (const e of [-1, 1]) { let L = 0; for (let i = 0; i + 1 < q.p.length; i++) L += Math.hypot(q.p[i + 1][0] - q.p[i][0], q.p[i + 1][1] - q.p[i][1]); for (let d = 3 + r() * 5; d < L - 3 && houses.length < o.n * 5;) { const [A, B] = q.main ? [o.fa, o.fb] : [o.a, o.b], a = A[0] + r() * (A[1] - A[0]), b = B[0] + r() * (B[1] - B[0]); let t = d + a, i = 0; while (i + 2 < q.p.length) { const l = Math.hypot(q.p[i + 1][0] - q.p[i][0], q.p[i + 1][1] - q.p[i][1]); if (t <= l) break; t -= l; i++; } const u = q.p[i], v = q.p[i + 1], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, g = Math.atan2(v[1] - u[1], v[0] - u[0]), off = (q.hw + s0 + r() * (q.main ? .5 : s1 - s0) + b) * e; put(u[0] + (v[0] - u[0]) * t / l - Math.sin(g) * off, u[1] + (v[1] - u[1]) * t / l + Math.cos(g) * off, g + (e > 0 ? Math.PI : 0) + (r() - .5) * .05, a, b, q.main); d += a * 2 + gap + r() * (q.main ? 1.2 : 5); } }
  /* 街坊中间的空地：一户一户插进去，朝着最近的路 */ const B = bbox(ring); for (let i = 0; i < o.n * 5 && houses.length < o.n * 1.5; i++) { const x = B.x0 + r() * (B.x1 - B.x0), z = B.z0 + r() * (B.z1 - B.z0), q = net.near(x, z); if (!q) continue; const u = net.a[q.i], v = net.b[q.i], g = Math.atan2(v[1] - u[1], v[0] - u[0]), side = (x - u[0]) * -Math.sin(g) + (z - u[1]) * Math.cos(g) > 0; put(x, z, g + (side ? Math.PI : 0) + (r() - .5) * .14, o.a[0] + r() * (o.a[1] - o.a[0]) * .7, o.b[0] + r() * (o.b[1] - o.b[0]) * .6, false); }
  /* 先铺满，再按人口均匀地抽掉多出来的：空出来的地方就是菜地和晒场，不会挤在一头。铺面最后才抽 */ const over = houses.length - o.n; if (over > 0) { const w = houses.map(h => (h.front ? 1 : 0) + (h.k * 7919 % 1013) / 1013), cutAt = [...w].sort((x, y) => x - y)[over - 1]; houses.splice(0, houses.length, ...houses.filter((_, i) => w[i] > cutAt)); }
  /* 剩下的空地分成一块块菜地、晒场；院子（正门前三米多）要让开 */ bins.clear(); for (const h of houses) { const R = Math.hypot(h.a, h.b) + 4, e: Rect = [h.x - Math.sin(h.g) * 1.9, h.z + Math.cos(h.g) * 1.9, h.g, h.a + .9, h.b + 2.2]; for (let i = Math.floor((h.x - R) / 24); i <= Math.floor((h.x + R) / 24); i++) for (let j = Math.floor((h.z - R) / 24); j <= Math.floor((h.z + R) / 24); j++) { const k = i * 4096 + j, q = bins.get(k); if (q) q.push(e); else bins.set(k, [e]); } }
  const yards: Yard[] = []; for (let i = 0; i < o.n * 14; i++) { const x = B.x0 + r() * (B.x1 - B.x0), z = B.z0 + r() * (B.z1 - B.z0), q = net.near(x, z); if (!q) continue; const u = net.a[q.i], v = net.b[q.i], k = 1 - i / (o.n * 14); put(x, z, Math.atan2(v[1] - u[1], v[0] - u[0]), 2.6 + 6 * k * (.5 + r() * .5), 2.2 + 4 * k * (.5 + r() * .5), false, yards); }
  return { ring, roads, houses, yards };
}
/** 只算一次，没人用就让它回收 */
export function lazy<T extends object>(f: () => T): () => T { let w: WeakRef<T> | undefined; return () => { const h = w?.deref(); if (h) return h; const v = f(); w = new WeakRef(v); return v; }; }

/** 一块田：四个角、中心、长边方向、半长半宽、种类用的随机数 */
export interface Plot { p: P[]; c: P; u: P; a: number; b: number; seed: number }
/** 田块：顺着 ang 方向一排排，每排切成长短不一的段，整体随 bend 弯。ok 判断能不能开成田（m 是要空出的米数） */
export function plots(o: { box: Box; seed: number; ang: number; row: number; b: [number, number]; a: [number, number]; bend?: number; path?: number; ok: (x: number, z: number) => boolean }): Plot[] {
  const out: Plot[] = [], { x0, z0, x1, z1 } = o.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = Math.hypot(x1 - x0, z1 - z0) / 2, C = Math.cos(o.ang), S = Math.sin(o.ang), bend = o.bend ?? 60; let v = -R, row = 0;
  while (v < R) { const r = rng(o.seed + row++ * 197), b = o.b[0] + r() * (o.b[1] - o.b[0]), mid = v + b; v += b * 2 + o.row + (row % 5 ? 0 : o.path ?? 3); let s = -R + r() * o.a[1]; while (s < R) { const a = o.a[0] + r() * (o.a[1] - o.a[0]), m = s + a; s += a * 2 + (r() < .2 ? 5 : 1.6); const w = (q: number, t: number): P => { const h = t + bend * wn(q, mid, 1400, o.seed & 63) + bend * .24 * wn(q, mid, 420, (o.seed & 63) + 1); return [cx + C * q - S * h, cz + S * q + C * h]; }, c = w(m, mid); if (c[0] < x0 || c[0] > x1 || c[1] < z0 || c[1] > z1) continue;
    const n = Math.max(1, Math.round(a / 26)), top: P[] = [], bot: P[] = []; for (let i = 0; i <= n; i++) { const q = m - a + a * 2 * i / n; top.push(w(q, mid - b)); bot.push(w(q, mid + b)); } const p = [...top, ...bot.reverse()]; if (![...p, c, w(m - a, mid), w(m + a, mid)].every(q => o.ok(q[0], q[1]))) continue; const e = w(m + 8, mid), l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1; out.push({ p, c, u: [(e[0] - c[0]) / l, (e[1] - c[1]) / l], a, b, seed: (o.seed * 31 + row * 211 + Math.round(m)) & 65535 }); } }
  return out;
}
export const near = (l: P[], x: number, z: number): number => distLine(l, x, z);
