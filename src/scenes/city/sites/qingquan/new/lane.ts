// 街区外圈的磁悬浮车道：每个街区自己一整圈，单向，上下九层，悬在大路上空；隔壁街区那一圈方向相反。原文只写了磁悬浮车道铺满公路和高楼外墙（85），走法和层数是推测。
// 车道的板子（画在这里）和跑在上面的车（new/traffic.ts）用同一圈点，车不会离开板子。
import type { Bld } from '../../../city.ts';
import type { Mesh } from '../../../mesh.ts';
import { every, inside, round, shift, type P } from '../../../poly.ts';
import { SKIN, china, isCoarse, lamp, reg, sheet, type V } from './forms.ts';
import { one } from './plan.ts';

/** 层数、每层离地面多高。0、4、8 层最远就画，单数层走近了才画 */
export const LEVELS = 9, levelY = (k: number) => 46 + 474 * k / (LEVELS - 1);
/** 离街区边界多远；半宽；两点之间大约多远；一条记录管几格 */ export const OFF = 15, HW = 5.2, STEP = 20; const SPAN = 8;
const LOOPS = new Map<number, Float32Array>();
/** 车站的侧线并进车道的地方：这一层靠站台一侧的护栏要断开。键是街区号 */ export const OPEN = new Map<number, { k: number; x: number; z: number }>();
/** 街区的那一圈，点距均匀，x、z 交替。方向一律相同，所以相邻街区在同一条路上正好相反 */
export function loop(poly: P[], seed: number): Float32Array {
  const id = seed & 65535, old = LOOPS.get(id); if (old) return old; let s = 0; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; }); const p = s > 0 ? poly : [...poly].reverse(), n = p.length;
  // 去掉挨得太近的点，留下拐角
  const keep: P[] = [], turn = (i: number) => { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.abs(d - Math.round(d / 6.28319) * 6.28319); }, corner = p.map((_, i) => turn(i) > .5), hot = p.filter((_, i) => corner[i]); let bend = 0;
  p.forEach((q, i) => { bend += turn(i); const l = keep[keep.length - 1], d = l ? Math.hypot(q[0] - l[0], q[1] - l[1]) : 1e9; if (corner[i] ? d > 20 : d > 45 && (bend > .1 || d > 150) && hot.every(h => Math.hypot(h[0] - q[0], h[1] - q[1]) > 45)) { keep.push(q); bend = 0; } });
  let q = shift(keep, OFF, true); const m = q.reduce((c, a, i) => c + (inside(p, (a[0] + q[(i + 1) % q.length][0]) / 2, (a[1] + q[(i + 1) % q.length][1]) / 2) ? 1 : -1), 0); if (m < 0) q = shift(keep, -OFF, true); // 平移以后可能打折：去掉往回走的点，再把尖角磨圆
  for (let k = 0; k < 6; k++) { const w = q.filter((b, i) => { const a = q[(i + q.length - 1) % q.length], c = q[(i + 1) % q.length], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]), t = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])); return !(t > 2.8 && Math.min(lu, lv) < 60 || t > .35 && Math.min(lu, lv) < 30 && lu < lv || lu < 4); }); if (w.length === q.length || w.length < 4) break; q = w; }
  q = round(q, 75);
  let L = 0; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }); const N = Math.max(SPAN, Math.round(L / STEP / SPAN) * SPAN), e = every(q, L / N).slice(0, N); while (e.length < N) e.push(e[e.length - 1]); for (let k = 0; k < 40; k++) { const w = e.map((b, i) => { const a = e[(i + N - 1) % N], c = e[(i + 1) % N], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) > .42; }); if (!w.some(Boolean)) break; const p = e.map(b => [...b] as P); w.forEach((_, i) => { if (!w[i] && !w[(i + 1) % N] && !w[(i + N - 1) % N]) return; const a = p[(i + N - 1) % N], c = p[(i + 1) % N]; e[i] = [(a[0] + 2 * p[i][0] + c[0]) / 4, (a[1] + 2 * p[i][1] + c[1]) / 4]; }); }
  const o = new Float32Array(N * 2); e.forEach((a, i) => { o[i * 2] = a[0]; o[i * 2 + 1] = a[1]; }); LOOPS.set(id, o); return o;
}
/** 已经算过的那一圈 */ export const loopOf = (id: number) => LOOPS.get(id);
/** 第 i 个点、前进方向 */
export const lanePt = (q: Float32Array, i: number): [number, number, number, number] => { const n = q.length / 2, k = (i % n + n) % n, a = ((k + n - 1) % n) * 2, b = (k + 1) % n * 2, x = q[b] - q[a], z = q[b + 1] - q[a + 1], l = Math.hypot(x, z) || 1; return [q[k * 2], q[k * 2 + 1], x / l, z / l]; };
/** base 是街区中心的地面海拔，整圈车道是平的 */
export function lanes(poly: P[], seed: number, base: number): Bld[] { const q = loop(poly, seed), n = q.length / 2, out: Bld[] = []; for (let i = 0; i < n; i += SPAN) { const c = lanePt(q, i + SPAN / 2); out.push({ ...one(c[0], c[1], 0, 70, 70, 520, 'q_lane', seed, i, 0), y: base }); } return out; }

function lane(m: Mesh, b: Bld, L: number) {
  const q = LOOPS.get(b.seed); if (!q) return; const far = isCoarse(), K = far ? 2 : [2, 4, 8, 8][L], G = Array.from({ length: K + 1 }, (_, j) => { const c = lanePt(q, b.dir + j * SPAN / K); return [c[0] - b.x, c[1] - b.z, -c[3], c[2]]; }), len = STEP * SPAN, pt = (j: number, t: number, y: number): V => [G[j][0] + G[j][2] * t, y, G[j][1] + G[j][3] * t], h = L > 1 ? .55 : 1;
  for (let k = 0; k < LEVELS; k += far ? 4 : [4, 2, 1, 1][L]) {
    const y = levelY(k), u = (j: number) => (b.dir / SPAN + j / K) * len % 6400; m.mat('lumeC', 'concrete', SKIN.dark, { seed: b.seed * 4 + k * 8 + (k % 2 ? 1 : 0) & 255, wear: .02, lit: 1 }); sheet(m, K, 1, (j, v) => pt(j, (v * 2 - 1) * HW, y), { flip: true, uv: (j, v) => [(v * 2 - 1) * 5, u(j)], ao: () => 1 }); if (far) continue;
    china(m, SKIN.white, 6); if (L < 2) { sheet(m, K, 1, (j, v) => pt(j, (v * 2 - 1) * HW, y - h), { ao: () => .8 }); continue; }
    // 板子底下是一条鱼腹形的浅梁，两边各一道护栏，护栏里嵌灯
    sheet(m, K, 4, (j, v) => { const f = v / 4 * Math.PI; return pt(j, -Math.cos(f) * (HW + .35), y - .1 - 1.5 * Math.sin(f)); }, { ao: () => .85 }); for (const e of [-1, 1]) { const gate = OPEN.get(b.seed), skip = gate && gate.k === k ? (j: number) => { const p = pt(j, e * HW, 0), q = pt(j + 1, e * HW, 0), x = b.x + (p[0] + q[0]) / 2 - gate.x, z = b.z + (p[2] + q[2]) / 2 - gate.z; return e > 0 && Math.hypot(x, z) < 72; } : undefined; china(m, SKIN.white, 6); sheet(m, K, 1, (j, v) => pt(j, e * (HW + .35), y - .1 + v * .9), { flip: e < 0, skip }); sheet(m, K, 1, (j, v) => pt(j, e * HW, y + .8 - v * .8), { flip: e < 0, skip }); lamp(m, k % 2 ? SKIN.warm : SKIN.cool, .45); sheet(m, K, 1, (j, v) => pt(j, e * (HW + .4), y + .1 + v * .14), { flip: e < 0 }); }
  }
  if (!L || far) return; // 每一百六十米一根桅杆，立在外侧，每层伸一只手托住车道
  const s = G[K / 2], at = (t: number, y: number): V => [s[0] + s[2] * t, y, s[1] + s[3] * t]; china(m, SKIN.white, 6); m.limb([at(-8.2, -14), at(-8.2, 270), at(-7.6, 552)], [2.1, 1.5, .5], L > 1 ? 10 : 5); if (L > 1) for (let k = 0; k < LEVELS; k++) m.limb([at(-8, levelY(k) - 9), at(-6.4, levelY(k) - 3), at(0, levelY(k) - 1.5)], [.5, .55, .35], 6);
}
reg('q_lane', lane);
