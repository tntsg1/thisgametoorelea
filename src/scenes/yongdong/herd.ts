// 永东市夜里上街的啃食者：走哪些路、多少只、各自的位置（推测：白天躲在地下和商场里，夜里有一部分沿街游荡）。在 Worker 里算，结果只有几十 KB。
import type { Ground } from '../../../contracts/world.ts';
import { noise2, rng, smooth } from '../../shared/noise.ts';
import { RoadCls } from '../city/site.ts';
import { DIVES, LINES, type Dive, denseAt, lotOf, outAt, railAt, hiveAt } from '../city/sites/yongdong/plan.ts';
import { creekD, ground, lakeD, riverD } from '../city/sites/yongdong/terrain.ts';
import { FAR, HUES, NEAR, body, type Low } from '../city/sites/yongdong/gnawer.ts';
type P = [number, number];

/** 路线上每隔 STEP 米一个点：x、海拔、z、向右每米升高多少 */
export const STEP = 6;
/** 每只八个数：路线、起点（米）、离中线（米，向右为正）、速度（米/秒，0 是站着不动的）、个头、步子相位、毛色、出来的先后 0–1 */
export const SEAT = 8;
export interface Shape { p: Float32Array; n: Int8Array; c: Uint8Array; i: Uint16Array }
export interface Herd { path: Float32Array; /** 每条路线：第一个点、点数 */ runs: Uint32Array; seats: Float32Array; near: Shape; far: Shape }

const G = {} as Ground, hAt = (x: number, z: number) => { ground(x, z, G); return G.h; };
const byte = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v) ** (1 / 2.2)));
function shape(l: Low): Shape {
  const b = body(l), N = b.k.length, n = new Int8Array(N * 4), c = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { for (let j = 0; j < 3; j++) n[i * 4 + j] = Math.round(b.n[i * 3 + j] * 127); const h = HUES[b.k[i]], v = .8 + .4 * noise2(b.v[i * 3] * 9 + b.v[i * 3 + 2] * 7, b.v[i * 3 + 1] * 8, 5) * .5; c.set([byte(h[0] * v), byte(h[1] * v), byte(h[2] * v), b.k[i] ? 190 : 120], i * 4); }
  return { p: b.v.slice(), n, c, i: b.i.slice() };
}
/** 按弧长每 STEP 米取一点 */
function even(l: readonly P[]): P[] { const o: P[] = [l[0]]; let d = STEP; for (let i = 1; i < l.length; i++) { let [ax, az] = l[i - 1]; const [bx, bz] = l[i]; let L = Math.hypot(bx - ax, bz - az); while (L >= d) { const k = d / L; ax += (bx - ax) * k; az += (bz - az) * k; o.push([ax, az]); L -= d; d = STEP; } d -= L; } return o; }

export function herd(): Herd {
  const path: number[] = [], runs: number[] = [], seats: number[] = [], r = rng(2601);
  const lay = (p: P[], hw: number, y?: (i: number) => number): number => { const k = runs.length / 2; runs.push(path.length / 4, p.length); p.forEach(([x, z], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; if (y) path.push(x, y(i), z, 0); else path.push(x, hAt(x, z) + .1, z, (hAt(x + nx * hw, z + nz * hw) - hAt(x - nx * hw, z - nz * hw)) / 2 / hw); }); return k; };
  /** 一伙：前后拉开十几米，走得差不多快 */
  const pack = (run: number, at: number, n: number, side: () => number, long: number) => { const v = r() < .14 ? 0 : (.45 + r() * .5) * (r() < .5 ? 1 : -1); for (let i = 0; i < n; i++) seats.push(run, at + (r() + r() - 1) * long, side(), v && r() < .08 ? 0 : v, .92 + r() * .16, r() * 6.283, r(), r()); };
  for (const l of LINES) {
    if (l.cls === RoadCls.Exp || l.cls === RoadCls.Lane) continue; const p = even(l.pts), n = Math.max(1, Math.round(l.hw / 3.5)), ok = p.map(([x, z]) => outAt(x, z) < -60 && riverD(x, z) > 26 && creekD(x, z) > 12 && lakeD(x, z) > 8 && railAt(x, z) > 5);
    // 弃车停在车道中间，人就走两条车道之间和路边
    const side = () => { const k = r(); return k < .22 ? (r() < .5 ? -1 : 1) * (l.hw + .5 + r() * .7) : (Math.floor(r() * (2 * n - 1)) - n + 1) * (l.hw / n) + (r() - .5) * .7; };
    for (let a = 0; a < p.length; a++) { if (!ok[a]) continue; let b = a; while (b + 1 < p.length && ok[b + 1]) b++; if (b - a >= 12) { const q = p.slice(a, b + 1), run = lay(q, l.hw), L = (q.length - 1) * STEP; for (let s = 10; s < L - 10; s += 26 + r() * 40) { const c = q[Math.floor(s / STEP)], core = smooth(-200, -2200, outAt(c[0], c[1])), k = .08 + .36 * core * denseAt(c[0], c[1]) + .3 * smooth(.02, .3, hiveAt(c[0], c[1])) + .2 * noise2(c[0] / 420, c[1] / 420, 9); if (r() > k) continue; pack(run, s, 2 + Math.floor(r() ** 2 * (6 + 34 * core)), side, 5 + r() * 14); } } a = b; }
  }
  // 从地下车库和地铁口走上来的
  const well = (d: Dive) => { const q = lotOf(d.lot), c = Math.cos(q.r), s = Math.sin(q.r), x = q.x + d.s * c - d.t * s, z = q.z + d.s * s + d.t * c, C = Math.cos(q.r + d.da), N = Math.sin(q.r + d.da), out = d.hw > 3 ? 24 : 12, n = Math.ceil((d.len + d.in - 1 + out) / STEP) + 1, u = (i: number) => d.len + d.in - 1 - i * STEP, top = hAt(x - C * 2, z - N * 2); return { p: Array.from({ length: n }, (_, i): P => [x + C * u(i), z + N * u(i)]), y: (i: number) => u(i) < 0 ? hAt(x + C * u(i), z + N * u(i)) + .06 : top - d.dep * Math.min(1, u(i) / d.len) + .05 }; };
  for (const d of DIVES) { const w = well(d), run = lay(w.p, d.hw, w.y), L = (w.p.length - 1) * STEP; pack(run, L * .5, d.hw > 3 ? 26 : 9, () => (r() - .5) * 1.7 * (d.hw - .5), L * .6); pack(run, L * .7, d.hw > 3 ? 14 : 5, () => (r() - .5) * 1.5 * d.hw, L * .5); }
  // 广场和步行街
  const yard = (id: string, l: P[], hw: number, n: number) => { const q = lotOf(id), c = Math.cos(q.r), s = Math.sin(q.r), p = even(l).map(([a, b]): P => [q.x + a * c - b * s, q.z + a * s + b * c]), run = lay(p, hw), L = (p.length - 1) * STEP; for (let i = 0; i < n; i++) pack(run, r() * L, 4 + Math.floor(r() * 16), () => (r() - .5) * 2 * hw, 6 + r() * 14); };
  yard('walk', [[-320, 0], [190, 0]], 5, 13); yard('cbd', [[-366, 14], [366, 14]], 11, 9); yard('cbd', [[-196, -310], [-196, 310]], 6, 5); yard('cbd', [[88, -310], [88, 310]], 7, 5); yard('station', [[-120, 98], [128, 98]], 6, 9); yard('expo', [[-250, 40], [180, 40]], 9, 9); yard('drum', [[-84, 60], [84, 60]], 5, 4); yard('hospital', [[-150, 84], [150, 84]], 6, 5); yard('bus', [[-110, -36], [110, -36]], 9, 5); yard('estate', [[-4, -200], [-4, 200]], 4, 5); yard('school', [[-110, -10], [110, 10]], 9, 3); yard('hive', [[-330, 250], [330, 250]], 14, 12);
  return { path: new Float32Array(path), runs: new Uint32Array(runs), seats: new Float32Array(seats), near: shape(NEAR), far: shape(FAR) };
}
