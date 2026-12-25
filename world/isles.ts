// 南部海域的岛：每座岛一张几十米一格的地形，加上小溪。轮廓和山脊在 isles.data.ts。
// 步骤：山体沿山脊慢慢抬起来，同时让流水切割（隐式的河流下切加坡面蠕动），得到山脊和溪谷；海面上升，谷口淹成海湾；谷底和海边淤平；修平城址、机场，挖深港湾；
// 最后按离岸远近长出礁盘、潟湖、外坡，接回真实的深海。写出 assets/earth/isles.bin，引擎启动时读一次，每个 Worker 各存一份（src/shared/isles.ts）。
//   npx esbuild world/isles.ts --bundle --platform=node --format=esm --outfile=assets_src/isles.mjs && node assets_src/isles.mjs [--only=beidao] [--out=assets/earth] [--dump=目录]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { clamp, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { decodeHeights, sampleGrid } from '../src/shared/terrain.ts';
import { blur, MY } from './kit.ts';
import { isleH } from '../src/scenes/city/sites/beidao/isle.ts';
import { BOX as BD } from '../src/scenes/city/sites/beidao/plan.ts';
import { SPECS, type IsleSpec } from './isles.data.ts';
import { lerp, near, noise, sd, type P } from './shape.ts';

const arg = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, OUT = arg('out', 'assets/earth'), DUMP = arg('dump', ''), ONLY = arg('only', '').split(',').filter(Boolean);
const t0 = Date.now(), log = (...a: unknown[]) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's', ...a);
const load = async (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return decodeHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); }, hi = await load('height_hi'), lo = await load('height_lo');
const DX = [-1, 0, 1, -1, 1, -1, 0, 1], DY = [-1, -1, -1, 0, 0, 1, 1, 1], SC = .2, KM2 = 1e6;

/** 闭合折线磨圆：每个角切两次 */ const round = (p: readonly P[]): P[] => { let o = [...p]; for (let k = 0; k < 2; k++) o = o.flatMap((a, i) => { const b = o[(i + 1) % o.length]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]] as P[]; }); return o; };
/** 折线总长（公里） */ const lenOf = (p: readonly P[]) => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
/** 到集合的距离（格），两遍精确变换（Felzenszwalb） */
function edt(w: number, h: number, on: (c: number) => boolean): Float32Array {
  const INF = 1e12, f = new Float64Array(w * h), o = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), d = new Float64Array(n); for (let c = 0; c < w * h; c++) f[c] = on(c) ? 0 : INF;
  const line = (m: number) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); while (k > 0 && s <= z[k]) { k--; s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } if (s <= z[k]) { v[k] = q; z[k + 1] = INF; } else { k++; v[k] = q; z[k] = s; z[k + 1] = INF; } } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) g[y] = f[y * w + x]; line(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) g[x] = f[y * w + x]; line(w); for (let x = 0; x < w; x++) o[y * w + x] = Math.sqrt(Math.min(d[x], 1e9)); } return o;
}
/** 离岸线多远（格，陆上为正），磨平半格的台阶 */
const shoreOf = (w: number, h: number, land: Uint8Array): Float32Array => { const a = edt(w, h, c => !land[c]), b = edt(w, h, c => !!land[c]), o = new Float32Array(w * h); for (let c = 0; c < o.length; c++) o[c] = land[c] ? a[c] - .5 : .5 - b[c]; const s = blur(o, w, h, 1, 1); for (let c = 0; c < o.length; c++) { const k = 1 - smooth(1.5, 5, Math.abs(o[c])); o[c] += (s[c] - o[c]) * k; } return o; };

/** 从海往上淹（桶队列），得到没有洼地的流向和从低到高的次序，再累加汇水面积 */
class Flow {
  rec: Int32Array; order: Int32Array; A: Float32Array; private next: Int32Array; private head = new Int32Array(24000); private tail = new Int32Array(24000); private seen: Uint8Array; n = 0;
  constructor(readonly w: number, readonly h: number, readonly cell: number) { const N = w * h; this.rec = new Int32Array(N); this.order = new Int32Array(N); this.A = new Float32Array(N); this.next = new Int32Array(N); this.seen = new Uint8Array(N); }
  run(z: Float32Array, out: (c: number) => boolean, seed: number): void {
    const { w, h, rec, order, A, next, head, tail, seen, cell } = this, NB = head.length, bk = (v: number) => Math.max(0, Math.min(NB - 1, (v + 60) * 8 | 0)); head.fill(-1); seen.fill(0); let cnt = 0; const rank = new Int32Array(w * h).fill(-1);
    const push = (c: number, b: number) => { next[c] = -1; if (head[b] < 0) head[b] = c; else next[tail[b]] = c; tail[b] = c; };
    for (let c = 0; c < w * h; c++) { const x = c % w, y = c / w | 0; if (out(c) || !x || !y || x === w - 1 || y === h - 1) { seen[c] = 1; rec[c] = c; push(c, bk(z[c])); } }
    for (let b = 0; b < NB; b++) while (head[b] >= 0) { const c = head[b]; head[b] = next[c]; rank[c] = cnt; order[cnt++] = c; const x = c % w, y = c / w | 0;
      if (rec[c] !== c) { let bs = 0, br = rec[c]; const q = Math.imul(c + seed, 0x9e3779b1) >>> 0; for (let i = 0; i < 8; i++) { const e = c + DY[i] * w + DX[i]; if (rank[e] < 0) continue; const s = (z[c] - z[e]) / (DX[i] && DY[i] ? 1.4142 : 1) * (.65 + .35 * ((q >>> i * 3 & 7) / 7)); if (s > bs) { bs = s; br = e; } } rec[c] = br; }
      for (let i = 0; i < 8; i++) { const X = x + DX[i], Y = y + DY[i]; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const e = Y * w + X; if (seen[e]) continue; seen[e] = 1; rec[e] = c; push(e, Math.max(b, bk(z[e]))); } }
    this.n = cnt; A.fill(cell * cell); for (let i = cnt - 1; i >= 0; i--) { const c = order[i], r = rec[c]; if (r !== c) A[r] += A[c]; }
  }
}
interface Line { x: number[]; y: number[]; lv: number[]; hw: number[] }
export interface Isle { s: IsleSpec; w: number; h: number; z: Float32Array; shore: Float32Array; op: Float32Array; rock: Float32Array; rel: Float32Array; /** 岸有多陡：背后三百米内平均多高，0 平地 – 1 山直接落进海里 */ hard: Float32Array; lines: Line[] }

/** 已经有城的岛：场地里的地面归场地，这里照它的高程铺，出了场地两公里内换成自己的。x 向东、z 向南，米 */
const HOST: Record<string, { box: readonly [number, number, number, number]; h: (x: number, z: number) => number }> = { beidao: { box: BD, h: isleH } };

function make(s: IsleSpec): Isle {
  const cell = s.cell, w = Math.round(s.box[0] * 2000 / cell / 2) * 2, h = Math.round(s.box[1] * 2000 / cell / 2) * 2, N = w * h, X = (c: number) => ((c % w) + .5 - w / 2) * cell / 1000, Y = (c: number) => (h / 2 - (c / w | 0) - .5) * cell / 1000, S = s.seed * 7.13, ro = s.rough ?? .3, cos = Math.cos(s.lat * D2R);
  const n = (x: number, y: number, wl: number, k: number) => noise(x / wl, y / wl, S + k), wob = (x: number, y: number, a: number): P => [x + a * (n(x, y, ro * 9, 1) * 1.15 + n(x, y, ro * 3.6, 2) * .55 + n(x, y, ro * 1.4, 3) * .25 + n(x, y, ro * .55, 4) * .11), y + a * (n(x, y, ro * 9, 5) * 1.15 + n(x, y, ro * 3.6, 6) * .55 + n(x, y, ro * 1.4, 7) * .25 + n(x, y, ro * .55, 8) * .11)];
  // ── 山体 ──
  const inl = new Float32Array(N).fill(-99); for (const poly of s.land.map(p => p.map(q => [q[0] * (s.size ?? 1), q[1] * (s.size ?? 1)] as P))) for (let c = 0; c < N; c++) { const [x, y] = wob(X(c), Y(c), ro * 2.5); inl[c] = Math.max(inl[c], (s.grow ?? 0) - sd(poly, x, y)); }
  const z = new Float32Array(N), sea = (c: number) => inl[c] <= 0;
  if (s.age > 0) {
    const U = new Float32Array(N), K = new Float32Array(N), F = new Flow(w, h, cell), base = s.swell ?? .1; for (let c = 0; c < N; c++) { if (sea(c)) continue; const x = X(c), y = Y(c), [a, b] = wob(x, y, ro * 2.4); let u = 0; for (const r of s.ridges ?? []) { const [d, t] = near(r.p, a, b); u = Math.max(u, lerp(r.h, t) * Math.exp(-((d / r.w) ** 2) * .9)); } U[c] = (base * (.7 + .5 * n(x, y, 3.1, 9)) + (1 - base * .5) * u * (1 + .55 * n(x, y, 2.3, 43) + .3 * n(x, y, 1.0, 44))) * smooth(0, .55, inl[c]) + .02; K[c] = 1 + .75 * n(x, y, 1.9, 10) + .5 * n(x, y, .7, 11); z[c] = U[c] * s.top * .25 + 6 * n(x, y, .5, 12) + 3 * n(x, y, .21, 13); }
    const T = new Float32Array(N), dt = 1; let k = s.top / 55; const LIM = .74 * cell; for (let it = 0; it < s.age; it++) {
      F.run(z, sea, it * 131); let hiZ = 0; for (let i = 0; i < F.n; i++) { const c = F.order[i], r = F.rec[c]; if (r === c) { if (sea(c)) z[c] = 0; continue; } const diag = (c % w !== r % w) && ((c / w | 0) !== (r / w | 0)) ? 1.4142 : 1, a = F.A[c] / KM2, f = dt * K[c] * 1.15 * Math.pow(a, .46) * (a / (a + .055)) * (75 / cell) / diag * .9, v = (z[c] + dt * U[c] * k + f * z[r]) / (1 + f), m = z[r] + LIM * diag * (.85 + .3 * K[c] / 2); z[c] = Math.max(z[r] + .03, Math.min(v, m)); if (z[c] > hiZ) hiZ = z[c]; }
      for (let t = 0; t < 2; t++) { T.set(z); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const c = y * w + x; if (sea(c)) continue; const g = (T[c - 1] + T[c + 1] + T[c - w] + T[c + w]) * .25 - T[c]; z[c] += g * .17 * (60 / cell) ** 2 / (1 + F.A[c] / 6e4); } }
      k *= clamp((s.top + (s.drown ?? 0)) / Math.max(1, hiZ), .8, 1.25) ** .6;
    }
    let m = 0; for (let c = 0; c < N; c++) m = Math.max(m, z[c]); const q = (s.top + (s.drown ?? 0)) / m; for (let c = 0; c < N; c++) z[c] = sea(c) ? -30 - 40 * smooth(0, .8, -inl[c]) : z[c] * q - (s.drown ?? 0);
  } else for (let c = 0; c < N; c++) { const x = X(c), y = Y(c), d = inl[c]; if (d <= 0) { z[c] = -30; continue; }
    if (s.mesa) { const e = d + .10 * n(x, y, .5, 14) + .05 * n(x, y, .19, 15), t = s.mesa * (.82 + .25 * n(x, y, 2.6, 16)); z[c] = Math.max(2 + 14 * d, t * smooth(.10, .20, e) * .62 + t * .38 * smooth(.42, .55, e + .1 * n(x, y, .8, 17)) + 5 * n(x, y, .33, 18) * smooth(.3, .6, d)); }
    else z[c] = .8 + (s.low ?? 3) * (.35 + .65 * smooth(.02, .16, d)) * (1 + .35 * Math.sin(d * 26 + 2 * n(x, y, 1.1, 14))) * (.8 + .5 * n(x, y, 1.3, 15)); }
  if (s.low && s.age > 0) for (let c = 0; c < N; c++) if (!sea(c)) z[c] = Math.max(z[c], .7 + s.low * smooth(0, .5, inl[c]) * (.75 + .5 * n(X(c), Y(c), 1.7, 19)));
  // ── 礁上的沙洲（环礁、堡礁） ──
  const e = new Float32Array(N).fill(1e6), R = s.reef; if (R.edge) { const E = round(R.edge); for (let c = 0; c < N; c++) { const [x, y] = wob(X(c), Y(c), ro * 2.1); e[c] = sd(E, x, y) * 1000; } }
  if (R.edge && R.motu) for (let c = 0; c < N; c++) { const x = X(c), y = Y(c), t = -e[c], v = n(x, y, 2.3, 21) * .75 + n(x, y, .9, 22) * .35 + (R.motu - .5) * .9, wd = 60 + 420 * clamp(v), q = Math.abs(t - 330 - 90 * n(x, y, 1.4, 23)); if (v > 0 && q < wd * .5) z[c] = Math.max(z[c], .7 + 2.6 * smooth(wd * .5, wd * .18, q)); }
  // ── 挖港湾和水道 ──
  for (const g of s.digs ?? []) for (let c = 0; c < N; c++) { const x0 = X(c), y0 = Y(c), [x, y] = wob(x0, y0, .38), [d, u] = near(g.p, x, y), hw = typeof g.w === 'number' ? g.w : lerp(g.w, u); if (d > hw + 1.5) continue; const t = -g.d + (d < hw ? 3 * smooth(hw * .5, hw, d) : 0) + Math.max(0, d - hw) * 1000 * .10 + Math.max(0, d - hw - .15) * 1000 * .22; if (t < z[c]) z[c] = t; }
  const host = HOST[s.id], hk = new Float32Array(N), hh = new Float32Array(N), adopt = () => { for (let c = 0; c < N; c++) if (hk[c] > 0) z[c] += (hh[c] - z[c]) * hk[c]; }; if (host) { const [x0, z0, x1, z1] = host.box; for (let c = 0; c < N; c++) { const x = X(c) * 1000, y = -Y(c) * 1000, d = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - y, y - z1)); hk[c] = 1 - smooth(350, 2300, d + 260 * n(X(c), Y(c), 1.6, 51)); if (hk[c] > 0) hh[c] = host.h(x, y); } adopt(); }
  const land = new Uint8Array(N), op = new Float32Array(N), mark = () => { for (let c = 0; c < N; c++) land[c] = z[c] > 0 ? 1 : 0; };
  mark(); tidy(w, h, land, z, cell);
  // 窄的水道让溪流带下来的泥沙填平：只有放得下一个半径 fill 米的圆的水面才留着，成为海湾；填出来的是谷底平原，往里缓缓抬高
  if (s.age > 0) { const r = (s.fill ?? 330) / cell, a = edt(w, h, c => !!land[c]), core = new Uint8Array(N); for (let c = 0; c < N; c++) core[c] = !land[c] && a[c] > r * (1 + .5 * n(X(c), Y(c), 2.7, 41)) ? 1 : 0; const b = edt(w, h, c => !!core[c]), was = land.slice(); for (let c = 0; c < N; c++) if (!land[c] && b[c] > r * 1.12) land[c] = 1; tidy(w, h, land, z, cell); const d = edt(w, h, c => !land[c]); for (let c = 0; c < N; c++) if (land[c] && !was[c]) z[c] = .8 + Math.min(14, d[c] * cell * .0052) + .3 * n(X(c), Y(c), .4, 42); }
  // ── 谷底和湾头淤平 ──
  const F = new Flow(w, h, cell); if (s.age > 0) { const old = z.slice(); F.run(z, c => !land[c], 7); const Ac = .35 * KM2, src = new Int32Array(N).fill(-1), dist = new Float32Array(N).fill(1e9), q: number[] = [];
    // 沿溪往下，海拔不升；近海的一段坡度放缓成冲积平原
    const lv = z.slice(); for (let i = F.n - 1; i >= 0; i--) { const c = F.order[i], r = F.rec[c]; if (r !== c && land[r] && lv[r] > lv[c]) lv[r] = lv[c]; } for (let c = 0; c < N; c++) if (land[c] && F.A[c] > Ac) { src[c] = c; dist[c] = 0; q.push(c); }
    for (let a = 0; a < q.length; a++) { const c = q[a], x = c % w, y = c / w | 0, o = src[c], ox = o % w, oy = o / w | 0; for (let i = 0; i < 8; i++) { const Xx = x + DX[i], Yy = y + DY[i]; if (Xx < 0 || Yy < 0 || Xx >= w || Yy >= h) continue; const b = Yy * w + Xx, d = Math.hypot(Xx - ox, Yy - oy) * cell; if (d < dist[b] - 1 && d < 900) { dist[b] = d; src[b] = o; q.push(b); } } }
    for (let c = 0; c < N; c++) { const o = src[c]; if (o < 0 || !land[c]) continue; const a = F.A[o] / KM2, v = lv[o], W = (28 + 42 * Math.sqrt(a)) * (1 + 2.6 * Math.exp(-Math.max(0, v) / 14)), d = dist[c], f = v + .8 + d * .006, k = 1 - smooth(W * .55, W * 1.7, d); if (old[c] > f) z[c] = old[c] + (Math.min(old[c], f + Math.max(0, d - W) * .12) - old[c]) * k; } }
  for (const f of s.flats ?? []) { const a = (f.a ?? 0) * D2R, ca = Math.cos(a), sa = Math.sin(a), fd = f.fade ?? 1; for (let c = 0; c < N; c++) { if (!land[c]) continue; const x = X(c) - f.at[0], y = Y(c) - f.at[1], u = (x * ca + y * sa) / f.r[0], v = (y * ca - x * sa) / f.r[1], r = Math.hypot(u, v) * (1 + .16 * n(X(c), Y(c), 2.1, 25)), o = (r - 1) * Math.min(f.r[0], f.r[1]); if (o > fd) continue; const p = f.h + x * 1000 * (f.sx ?? 0) + y * 1000 * (f.sy ?? 0) + 1.2 * n(X(c), Y(c), 1.1, 26), k = 1 - smooth(0, fd, o); z[c] += (p + (z[c] - p) * .05 - z[c]) * k; } }
  if (host) { adopt(); mark(); tidy(w, h, land, z, cell); }
  for (let c = 0; c < N; c++) if (land[c] && z[c] < .7) z[c] = .7;
  // ── 开阔程度、起伏 ──
  let shore = shoreOf(w, h, land); { const M = 32, step = 3; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const c = y * w + x; if (Math.abs(shore[c]) * cell > 1400) { op[c] = -1; continue; } let sx = x, sy = y; if (land[c]) { let b = 1e9; const r = Math.ceil(shore[c]) + 2; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h || land[yy * w + xx]) continue; const d = i * i + j * j; if (d < b) { b = d; sx = xx; sy = yy; } } }
      let t = 0; const far = 7000 / cell; for (let k = 0; k < M; k++) { const dx = Math.cos(k / M * 6.2832), dy = Math.sin(k / M * 6.2832); let d = 0; while (d < far) { const xx = Math.round(sx + dx * d), yy = Math.round(sy + dy * d); if (xx < 0 || yy < 0 || xx >= w || yy >= h) { d = far; break; } if (land[yy * w + xx]) break; d += step; } t += Math.min(1, d / far); } op[c] = clamp(t / M * 2.2 + (s.open ?? 0)); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) op[y * w + x] = op[(y & ~1) * w + (x & ~1)]; }
  const rel = (() => { const r = Math.max(2, Math.round(900 / cell)), p = Float32Array.from(z, v => Math.max(-20, v)), m = blur(p, w, h, r, 2), q = blur(Float32Array.from(p, v => v * v), w, h, r, 2); return Float32Array.from(p, (_, c) => Math.sqrt(Math.max(0, q[c] - m[c] * m[c])) * 1.5); })();
  const hard = (() => { const r = Math.max(2, Math.round(210 / cell)), a = blur(Float32Array.from(z, (v, c) => land[c] ? v : 0), w, h, r, 2), b = blur(Float32Array.from(land), w, h, r, 2); return a.map((v, c) => b[c] > .02 ? smooth(9, 44, v / b[c]) : 0); })();
  // ── 溪口的淡水：礁长不起来，留出水道 ──
  const mouth: { x: number; y: number; a: number }[] = []; if (s.age > 0) { F.run(z, c => !land[c], 11); for (let i = 0; i < F.n; i++) { const c = F.order[i], r = F.rec[c]; if (land[c] && !land[r] && F.A[c] > (s.top > 80 ? 2.5 : 9) * KM2) mouth.push({ x: X(c), y: Y(c), a: F.A[c] / KM2 }); } }
  for (const g of s.digs ?? []) for (let i = 0; i < g.p.length; i++) mouth.push({ x: g.p[i][0], y: g.p[i][1], a: 60 });
  // ── 礁盘、潟湖、外坡 ──
  const rock = new Float32Array(N), deep = R.deep ?? 0; for (let c = 0; c < N; c++) { if (land[c]) { rock[c] = 0; continue; } const x = X(c), y = Y(c), D = -shore[c] * cell; let fr = 0; for (const m of mouth) { const q = Math.hypot(x - m.x, y - m.y), r = .07 + .075 * Math.sqrt(m.a); if (q < r * 3) fr = Math.max(fr, 1 - smooth(r * .7, r * 2.2, q)); }
    const o = op[c] < 0 ? .8 : op[c], v = n(x, y, 3.4, 31) + .5 * n(x, y, 1.2, 32), p = n(x, y, .42, 33) * .6 + n(x, y, .16, 34) * .4, sand = R.sandy ?? 0; let E = e[c]; if (!R.edge) E = D - R.width * 1000 * (.34 + .66 * smooth(.15, .6, o)) * clamp(1 + .75 * v, .3, 2.1) * (1 - .8 * fr) - 60 * n(x, y, .3, 35);
    const raw = Math.min(-60, sampleGrid(s.lat < -1.5 ? lo : hi, s.lon + x / (MY / 1000 * cos), s.lat + y / (MY / 1000))); let t = 0, k = 0;
    if (E <= 0) { // 礁盘和潟湖
      const b = -E, crest = -.45 - .5 * clamp(.5 + p), back = 1 - smooth(260 + 120 * v, 620 + 160 * v, b); const pool = smooth(.12, .5, n(x, y, 1.1, 45) + .35 * n(x, y, .33, 46)); let flat = -(1.1 + 1.3 * clamp(.5 + v * .6) + .6 * p + 3.4 * pool * smooth(120, 330, b)) - sand * D * .0016; if (R.edge) { const bot = -deep * (.7 + .5 * clamp(.5 + v)), patch = smooth(.22, .42, p + .15 * v) * .9; flat = back * crest + (1 - back) * (bot + (-1.6 - bot) * patch); k = Math.max(back * .55, (1 - back) * patch * .9); const sh = D < 140 ? -(.5 + D * .008) : -(1.6 + (D - 140) * .13); if (sh > flat) { flat = sh; k = D < 160 ? .25 : .5; } }
      else { flat += (crest - flat) * (1 - smooth(60, 190, b)); k = smooth(.0, .34, p + .3 * v) * .7 * (1 - .8 * pool) + .4 * (1 - smooth(60, 200, b)); if (D < 90) flat = Math.max(flat, -(.35 + D * .014)); }
      t = flat; k *= 1 - sand * .8; }
    else { /* 湾里是沙底缓坡，岬角外面才陡 */ const g = .16 + .84 * smooth(.42, .8, o); t = -1 - 10 * smooth(0, 110, E) * (.4 + .6 * g) - .07 * E * g - (.17 * Math.max(0, E - 450) + .42 * Math.max(0, E - 1300)) * g - (3 * p + 2) * smooth(20, 120, E); k = (.95 - .5 * smooth(250, 900, E)) * (1 - sand * .75); }
    if (fr > 0 && z[c] > -29) t = Math.min(t, Math.max(z[c], -14)); /* 淹在水里的谷：湾里是泥底，往外渐深 */ if (fr > 0) { t = Math.min(t, t + (-(2.2 + D * .011) - t) * fr * (E > 0 ? 0 : 1)); k *= 1 - fr; } const bay = 1 - smooth(.25, .5, o); if (bay > 0) { t = t + (Math.min(t, Math.max(-22, -(.5 + D * .02))) - t) * bay; k *= 1 - bay * .8; }
    // 挖出来的港湾照原样留着
    for (const g of s.digs ?? []) { const [d, u] = near(g.p, x, y), hw = typeof g.w === 'number' ? g.w : lerp(g.w, u); if (d < hw + .7) { const f = 1 - smooth(hw * .7, hw + .7, d), out = Math.max(0, u / (g.p.length - 1) - (g.mouth ?? .4)) * lenOf(g.p) * 1000; t = Math.min(t, -g.d + Math.max(0, d - hw * .8) * 1000 * .05); /* 口门以里照设计水深，出了口门慢慢接到外坡 */ t += (Math.max(t, -g.d - 2 * p - out * (.02 + out * .00005)) - t) * f; k *= smooth(hw, hw + .4, d); } }
    { const i = c % w, j = c / w | 0, m = Math.min(i, j, w - 1 - i, h - 1 - j) * cell; if (E > 0) t += (raw - t) * (1 - smooth(1200, 5200, m)) * smooth(300, 2200, E); /* 快到网格边了，先落到真实水深，边上接缝才缓 */ } z[c] = Math.max(t, raw); if (hk[c] > 0) { z[c] += (hh[c] - z[c]) * hk[c]; k *= 1 - .5 * hk[c]; } if (z[c] > -.3) z[c] = -.3; rock[c] = clamp(k); }
  // 离边两公里起接回真实水深
  for (let c = 0; c < N; c++) { const x = c % w, y = c / w | 0, m = Math.min(x, y, w - 1 - x, h - 1 - y) * cell; if (m < 2000 && z[c] > -40 && land[c]) log('!!', s.id, '陆地贴到了网格边上'); }
  // ── 小溪 ──
  const lines: Line[] = []; if (s.age > 0) { const Ac = (s.top > 200 ? .7 : s.top > 80 ? .45 : 2.2) * KM2, used = new Uint8Array(N), /* 流进场地的溪不画：那里的地面归场地 */ bad = new Uint8Array(N), heads: number[] = [], up = new Uint8Array(N); if (host) for (let i = 0; i < F.n; i++) { const c = F.order[i]; bad[c] = land[c] && (hk[c] > .97 || F.rec[c] !== c && bad[F.rec[c]]) ? 1 : 0; } for (let c = 0; c < N; c++) if (land[c] && F.A[c] >= Ac && !bad[c]) up[F.rec[c]] = 1; for (let c = 0; c < N; c++) if (land[c] && F.A[c] >= Ac && !up[c] && !bad[c]) heads.push(c); const len = (c: number) => { let k = 0; while (land[c] && F.rec[c] !== c && k < 4000) { c = F.rec[c]; k++; } return k; }; heads.sort((a, b) => len(b) - len(a));
    for (const c0 of heads) { const p: number[] = []; let c = c0; for (;;) { p.push(c); if (used[c] || !land[c]) break; used[c] = 1; const r = F.rec[c]; if (r === c) break; c = r; } if (p.length < 7) continue; const end = p.at(-1)!, toSea = !land[end]; if (toSea) { let e2 = end; for (let k = 0; k < 2; k++) { let b = -1, bd = 0; for (let i = 0; i < 8; i++) { const q = e2 + DY[i] * w + DX[i]; if (q >= 0 && q < N && !land[q] && -shore[q] > bd) { bd = -shore[q]; b = q; } } if (b < 0) break; p.push(b); e2 = b; } }
      let x = p.map(X), y = p.map(Y); let lv = p.map(q => land[q] ? z[q] - .5 : 0); for (let i = 1; i < lv.length; i++) lv[i] = Math.min(lv[i], lv[i - 1]); for (let i = lv.length - 2; i >= 0; i--) lv[i] = Math.max(lv[i], lv[i + 1]); lv = lv.map(v => Math.max(0, v)); let hw = p.map((q, i) => { const a = F.A[land[q] ? q : p[Math.max(0, p.findIndex(k => !land[k]) - 1)]] / KM2, v = .9 + 1.35 * Math.pow(a, .5); return Math.min(v * (1 + 1.4 * Math.exp(-lv[i] / 1.4)), 60); });
      for (let k = 0; k < 4; k++) { const f = (a: number[]) => a.map((v, i) => i && i < a.length - 1 ? v * .5 + (a[i - 1] + a[i + 1]) * .25 : v); x = f(x); y = f(y); hw = f(hw); }
      const keep = x.map((_, i) => i % 2 === 0 || i === x.length - 1), pick = (a: number[]) => a.filter((_, i) => keep[i]); lines.push({ x: pick(x), y: pick(y), lv: pick(lv), hw: pick(hw) }); } }
  let hiZ = 0, area = 0; for (let c = 0; c < N; c++) { hiZ = Math.max(hiZ, z[c]); area += land[c]; } log(s.id, `${w}×${h}`, '最高', hiZ.toFixed(0), '米，陆地', (area * cell * cell / KM2).toFixed(1), '平方公里，溪', lines.length);
  return { s, w, h, z, shore: Float32Array.from(shore, v => v * cell), op, rock, rel, hard, lines };
}
/** 去掉几格大的碎岛和内陆小水坑 */
function tidy(w: number, h: number, land: Uint8Array, z: Float32Array, cell: number): void {
  const N = w * h, id = new Uint8Array(N); for (let c0 = 0; c0 < N; c0++) { if (id[c0]) continue; const v = land[c0], q = [c0]; id[c0] = 1; let edge = false; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % w, y = c / w | 0; if (!x || !y || x === w - 1 || y === h - 1) { edge = true; continue; } for (const e of [c - 1, c + 1, c - w, c + w]) if (!id[e] && land[e] === v) { id[e] = 1; q.push(e); } }
    if (edge) continue; const a = q.length * cell * cell; if (v && a < 25000) for (const c of q) { land[c] = 0; z[c] = -2; } else if (!v && a < 4e6) for (const c of q) { land[c] = 1; z[c] = Math.max(1.2, 2.2 + z[c] * .02); } }
}

// ── 写文件 ──
const u16 = (v: number) => v & 0xffff;
/** 一层：两个方向各减一次前一个，再按字节分开压 */
function plane(a: Int16Array, w: number, h: number): Uint8Array { const N = w * h, u = new Uint8Array(N * 2); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const p = !y ? x ? a[i - 1] : 0 : !x ? a[i - w] : a[i - 1] + a[i - w] - a[i - w - 1], d = u16(a[i] - p); u[i] = d & 255; u[i + N] = d >> 8; } return u; }
function pack(q: Isle): Buffer[] {
  const { s, w, h } = q, cos = Math.cos(s.lat * D2R), dl = w * s.cell / 2 / (MY * cos), da = h * s.cell / 2 / MY, box = [s.lon - dl, s.lon + dl, s.lat - da, s.lat + da], w2 = w / 2, h2 = h / 2, A = Int16Array.from(q.z, v => Math.round(clamp(v, -6000, 6000) / SC)), B = new Int16Array(w2 * h2), C = new Int16Array(w2 * h2), D = new Int16Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const c = (y * 2) * w + x * 2, m = (a: Float32Array) => (a[c] + a[c + 1] + a[c + w] + a[c + w + 1]) / 4; B[y * w2 + x] = Math.round(clamp(m(q.shore), -8000, 8000)); const o = q.op[c]; D[y * w2 + x] = Math.round(m(q.hard) * 15); C[y * w2 + x] = (o < 0 ? 0 : 1 + Math.round(o * 14)) | Math.round(m(q.rock) * 15) << 4 | Math.min(127, Math.round(m(q.rel) / 3)) << 8; }
  const L = q.lines, n = L.reduce((k, l) => k + l.x.length, 0), col = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)]; let i = 0; for (const l of L) for (let k = 0; k < l.x.length; k++, i++) { col[0][i] = s.lon + l.x[k] / (MY / 1000 * cos); col[1][i] = s.lat + l.y[k] / (MY / 1000); col[2][i] = l.lv[k]; col[3][i] = l.hw[k]; }
  const R = new Uint8Array(n * 8), enc = (k: number, a: number, st: number) => { let v = 0; for (let i = 0; i < n; i++) { const t = Math.round((col[k][i] - a) / st), d = u16(t - v); v = t; const j = k * n + i; R[j] = d & 255; R[j + n * 4] = d >> 8; } }; enc(0, box[0], (box[1] - box[0]) / 65535); enc(1, box[2], (box[3] - box[2]) / 65535); enc(2, -100, .1); enc(3, 0, .1);
  const head = Buffer.from(JSON.stringify({ id: s.id, name: s.name, box, w, h, scale: SC, beach: s.beach ?? 1, len: L.map(l => l.x.length) })), body = deflateSync(Buffer.concat([plane(A, w, h), plane(B, w2, h2), plane(C, w2, h2), plane(D, w2, h2), R]), { level: 9 }), l = Buffer.alloc(8); l.writeUInt32LE(head.length, 0); l.writeUInt32LE(body.length, 4); return [l, head, body];
}
const list = SPECS.filter(s => !ONLY.length || ONLY.includes(s.id)).map(make), out: Buffer[] = [Buffer.from('ISL1')]; for (const q of list) { const p = pack(q); out.push(...p); log(q.s.id, (p[2].length / 1024).toFixed(0), 'KB'); }
if (DUMP) { mkdirSync(DUMP, { recursive: true }); for (const q of list) { writeFileSync(`${DUMP}/${q.s.id}.json`, JSON.stringify({ w: q.w, h: q.h, cell: q.s.cell, lines: q.lines })); writeFileSync(`${DUMP}/${q.s.id}.f32`, Buffer.concat([q.z, q.op, q.rock, q.shore].map(a => Buffer.from(a.buffer)))); } }
if (!ONLY.length) { mkdirSync(OUT, { recursive: true }); const b = Buffer.concat(out); writeFileSync(`${OUT}/isles.bin`, b); log('isles.bin', (b.length / 1024).toFixed(0), 'KB'); }
