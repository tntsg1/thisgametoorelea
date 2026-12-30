// 沙漠底下的断口：塌开的洞、沙堆、积水、断掉的管片、沙虫和它的洞道；后面是没断的一段主管。形状函数见 dk.plan.ts，着色见 tube.ts 里带 brk() 的部分。
// 这一层的坐标：y = 0 是管底。形状函数用的 y 是离地面多高，画的时候减去 Y3。
import { M, type Kit, type RGB } from '../kit.ts';
import type { Level } from '../spec.ts';
import { ball, quiet, rng, shade } from '../hy/frame.ts';
import { ground } from './dk.ground.ts';
import { BAY, HX, HZ, NR, PA, PW, R, RO, SB, ST, SX, SZ, TR, TUN, WL, WORM, WR, Y3, YC, ZB, ZE, cave, hollow, kept, sand, span, wallAt } from './dk.plan.ts';
import { DK0, DK1, LA, PI, TAU, YD, abs, atan2, cos, floor, hypot, max, min, mix, round, sin } from './yl.plan.ts';
import { ALLOY, arc, at, bay, carBody, crown, crownNear, decks, decksNear, half, ribs, ribsNear, ring } from './yl1.ts';
const W = WL - Y3, D = YD - Y3, RIB: RGB = [.4, .42, .435], CORE: RGB = [.50, .49, .47], SKIN: RGB = [.44, .42, .40], RUST: RGB = [.34, .19, .11];
type V3 = [number, number, number]; const acosClamp = (v: number): number => Math.acos(max(-1, min(1, v)));

// ───────── 洞壁 ─────────
/** 从形状函数抽出表面（surface nets）：小于 0 是空的，面朝空的一侧 */
function nets(f: (x: number, y: number, z: number) => number, lo: V3, hi: V3, s: number, quad: (a: V3, b: V3, c: V3, d: V3) => void): void {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s)), [nx, ny, nz] = [n[0] + 1, n[1] + 1, n[2] + 1], F = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number): number => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const P = new Map<number, V3>(), at8 = (i: number, j: number, k: number): V3 => { const q = id(i, j, k), old = P.get(q); if (old) return old; let x = 0, y = 0, z = 0, c = 0; const e = (a: number[], b: number[]): void => { const u = F[id(i + a[0], j + a[1], k + a[2])], v = F[id(i + b[0], j + b[1], k + b[2])]; if (u < 0 === v < 0) return; const t = u / (u - v); x += mix(a[0], b[0], t); y += mix(a[1], b[1], t); z += mix(a[2], b[2], t); c++; }; for (let p = 0; p < 2; p++) for (let r = 0; r < 2; r++) { e([0, p, r], [1, p, r]); e([p, 0, r], [p, 1, r]); e([p, r, 0], [p, r, 1]); } const v: V3 = [lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s]; P.set(q, v); return v; };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = F[id(i, j, k)] < 0; if (a !== F[id(i + 1, j, k)] < 0) quad(at8(i, j - 1, k - 1), at8(i, j, k - 1), at8(i, j, k), at8(i, j - 1, k)); if (a !== F[id(i, j + 1, k)] < 0) quad(at8(i - 1, j, k - 1), at8(i, j, k - 1), at8(i, j, k), at8(i - 1, j, k)); if (a !== F[id(i, j, k + 1)] < 0) quad(at8(i - 1, j - 1, k), at8(i, j - 1, k), at8(i, j, k), at8(i - 1, j, k)); }
}
function walls(k: Kit): void {
  k.at('c'); k.lod(0); k.live(31, () => { k.m(M.Rock, .5); const seen = new Map<V3, number>(), e = .7;
    const vert = (p: V3): number => { let q = seen.get(p); if (q !== undefined) return q; const z = min(p[2], 0), g = [hollow(p[0] + e, p[1], z) - hollow(p[0] - e, p[1], z), hollow(p[0], p[1] + e, z) - hollow(p[0], p[1] - e, z), hollow(p[0], p[1], z + e) - hollow(p[0], p[1], z - e)], l = -(hypot(g[0], g[1], g[2]) || 1), n = g.map(v => v / l), o = max(0, min(1, -hollow(p[0] + n[0] * 7, p[1] + n[1] * 7, z + n[2] * 7) / 7)); q = k.v(p[0], p[1] - Y3, z, n[0], n[1], n[2], p[0] + z, p[1], .34 + .66 * o); seen.set(p, q); return q; };
    nets((x, y, z) => hollow(x, y, min(z, 0)), [-62, -200, -114], [128, -36, 3.4], 1.7, (a, b, c, d) => {
      const m = [0, 1, 2].map(i => (a[i] + b[i] + c[i] + d[i]) / 4); if (min(a[2], b[2], c[2], d[2]) > -.02 || m[1] > max(SB - 4, ground(m[0], min(0, m[2]))) + .2) return; if (m[1] < sand(m[0], m[2]) - 3) return;
      const u = [0, 1, 2].map(i => c[i] - a[i]), v = [0, 1, 2].map(i => d[i] - b[i]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(N[0], N[1], N[2]) || 1, h = 1.2, up = hollow(m[0] + N[0] / l * h, m[1] + N[1] / l * h, m[2] + N[2] / l * h) < hollow(m[0] - N[0] / l * h, m[1] - N[1] / l * h, m[2] - N[2] / l * h), q = [a, b, c, d].map(vert); up ? k.tris(q[0], q[1], q[2], q[0], q[2], q[3]) : k.tris(q[0], q[2], q[1], q[0], q[3], q[2]);
    }); }, 0);
}
/** 剖开的洞道再往外的一截：贴着剖面，只有后半边 */
function tunnel(k: Kit): void {
  k.live(31, () => { k.m(M.Rock, .5); const P = curve(TUN, 2.2).filter(p => p[0] > 124.5); k.grid(P.map((p, j) => { const a = P[max(0, j - 1)], b = P[min(P.length - 1, j + 1)], l = hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, q = acosClamp(-p[2] / TR), wob = .12 * sin(j * 1.3); return Array.from({ length: 19 }, (_, i) => { const f = mix(q, TAU - q, i / 18), r = TR + wob * sin(f * 3); return [p[0] - ty * sin(f) * r, p[1] + tx * sin(f) * r - Y3, min(-.01, p[2] + cos(f) * r)]; }); }), { crease: 70 }); }, 0);
}
/** 平滑的曲线，每隔 s 米一个点 */
function curve(pts: number[][], s: number): number[][] {
  const L: number[][] = []; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(pts.length - 1, i + 2)]; for (let j = 0; j < 24; j++) { const t = j / 24, t2 = t * t, t3 = t2 * t; L.push([0, 1, 2].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3))); } } L.push(pts[pts.length - 1]);
  const out = [L[0]]; let left = s; for (let i = 1; i < L.length; i++) { let a = L[i - 1]; const b = L[i]; let d = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); while (d >= left) { const t = left / d; a = [0, 1, 2].map(e => mix(a[e], b[e], t)); out.push(a); d -= left; left = s; } left -= d; } return out;
}

// ───────── 沙和水 ─────────
function sands(k: Kit): void {
  k.at('c'); k.lod(0); k.live(32, () => { k.m(M.Dirt, .5); const s = 1.5, X0 = -54, X1 = 120, Z = -150, nx = round((X1 - X0) / s), nz = round(-Z / s), I = new Map<number, number>(), H = (i: number, j: number): [number, number, number] => { const x = X0 + i * s, z = -j * s; return [x, sand(x, z), z]; }, ok = (p: number[]): boolean => p[2] > ZB ? hollow(p[0], p[1], p[2]) < 1.6 && p[1] > YC - RO : hypot(p[0], p[1] - YC) < R + 1;
    const vert = (i: number, j: number): number => { const q = j * (nx + 1) + i, o = I.get(q); if (o !== undefined) return o; const [x, y, z] = H(i, j), e = .8, a = sand(x + e, z) - sand(x - e, z), b = sand(x, z + e) - sand(x, z - e), l = hypot(a, 2 * e, b), v = k.v(x, y - Y3, z, -a / l, 2 * e / l, -b / l, x, z, 1); I.set(q, v); return v; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (![H(i, j), H(i + 1, j), H(i + 1, j + 1), H(i, j + 1)].some(ok)) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); k.tris(a, b, c, a, c, d); } }, 0);
}
function pool(k: Kit): void {
  k.at('c水'); k.lod(0); k.live(19, () => { k.m(M.Plain, [.1, .2, .22]); const s = 2; for (let z = ZB; z < 0; z += s) for (let x = -52; x < 52; x += s) { const q = [[x, z], [x + s, z], [x, z + s], [x + s, z + s]]; if (q.every(([a, b]) => sand(a, b) > WL + .5 || hypot(a, WL - YC) > R + .8 && hollow(a, WL, b) > .6)) continue; k.quad([x, W, z + s], [s, 0, 0], [0, 0, -s]); } }, 0);
}

// ───────── 剖面 ─────────
/** 把 f < 0 的部分画在 z 平面上：靠近边线的格子分得细 */
function face(k: Kit, f: (x: number, y: number) => number, box: number[], s0: number, s1: number, z: number): void {
  const memo = new Map<number, number>(), F = (x: number, y: number): number => { const q = round(x * 64) * 1048576 + round(y * 64); let v = memo.get(q); if (v === undefined) memo.set(q, v = f(x, y)); return v; }, V = (p: number[]): number => k.v(p[0], p[1] - Y3, z, 0, 0, 1, p[0], p[1]);
  const tri = (P: number[][]): void => { const o: number[][] = []; for (let i = 0; i < 3; i++) { const a = P[i], b = P[(i + 1) % 3]; if (a[2] < 0) o.push(a); if (a[2] < 0 !== b[2] < 0) { const t = a[2] / (a[2] - b[2]); o.push([mix(a[0], b[0], t), mix(a[1], b[1], t), 0]); } } if (o.length < 3) return; const q = o.map(V); for (let i = 1; i + 1 < q.length; i++) k.tris(q[0], q[i], q[i + 1]); };
  const cell = (x: number, y: number, s: number): void => { const m = F(x + s / 2, y + s / 2); if (abs(m) < s * 1.3 + 3 && s > s1 * 1.01) { const h = s / 2; for (const [a, b] of [[0, 0], [h, 0], [0, h], [h, h]]) cell(x + a, y + b, h); return; } const c = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]].map(([a, b]) => [a, b, F(a, b)]); if (c.every(p => p[2] >= 0)) return; if (c.every(p => p[2] < 0)) { const q = c.map(V); k.tris(q[0], q[1], q[2], q[0], q[2], q[3]); return; } tri([c[0], c[1], c[2]]); tri([c[0], c[2], c[3]]); };
  for (let y = box[1]; y < box[3]; y += s0) for (let x = box[0]; x < box[2]; x += s0) cell(x, y, s0);
}
function section(k: Kit): void {
  k.at('c水'); k.lod(0); quiet(k, () => {
    k.live(22, () => { k.m(M.Rock, .5); const top = new Map<number, number>(), T = (x: number): number => { let v = top.get(x); if (v === undefined) top.set(x, v = ground(x, 0)); return v; }; face(k, (x, y) => max(y - T(x), -hollow(x, y, 0) - .3), [-400, YC - RO - 10, 400, 34], 16, 1, -.01); }, 0);
    k.live(36, () => { k.m(M.Dirt, .5); face(k, (x, y) => max(hollow(x, y, 0), y - sand(x, 0)), [-64, -200, 128, -104], 8, 1, -.06); }, 0);
    k.live(26, () => { k.m(M.Plain, .5); face(k, (x, y) => max(hollow(x, y, 0), y - WL, sand(x, 0) - y), [-64, -200, 128, -136], 8, 1, -.08); }, 0);
    /* 还在的管片：内外两层合金，中间是填料 */ for (let i = -11; i <= 11; i++) if (kept(0, i)) { const [a0, a1] = span(0, i); if (a0 > PI - .02) continue; for (const [r0, r1, c] of [[R, R + .9, [.86, .88, .89]], [R + .9, RO - .7, [.52, .53, .53]], [RO - .7, RO, [.34, .36, .38]]] as [number, number, RGB][]) k.live(21, () => { k.m(M.Metal, c); arc(k, [[r0, -.03], [r1, -.03]], a0, min(a1, a0 + TAU), 8); }, 0); }
  });
}

// ───────── 管片 ─────────
interface Faces { inn?: boolean; out?: boolean; a0?: boolean; a1?: boolean; z0?: boolean; z1?: boolean; /** 在原位：内面按管壁的样子画 */ home?: boolean }
/** 一块管片：四米厚、四米宽、十四米长的弧形块。内外两层合金，中间的填料露在断面上 */
function block(k: Kit, a0: number, a1: number, z0: number, z1: number, f: Faces): void {
  const n = max(1, round((a1 - a0) / .07)), q = (r: number, a: number, z: number): number[] => at(r, a, z), row = (r: number, z: number): number[][] => Array.from({ length: n + 1 }, (_, i) => q(r, mix(a0, a1, i / n), z)), L: [number, number, M, RGB][] = [[R, R + .32, M.Metal, SKIN], [R + .32, RO - .3, M.Worn, CORE], [RO - .3, RO, M.Metal, shade(SKIN, .7)]];
  if (f.inn) { const draw = (): void => { k.m(M.Panel, ALLOY); k.grid([row(R, z0), row(R, z1)], { crease: 60 }); }; if (f.home) k.live(20, draw, 0); else { k.m(M.Metal, SKIN); k.grid([row(R, z0), row(R, z1)], { crease: 60 }); } }
  if (f.out) { k.m(M.Worn, [.36, .34, .31]); k.grid([row(RO, z1), row(RO, z0)], { crease: 60 }); }
  for (const [r0, r1, m, c] of L) { k.m(m, c); if (f.z1) k.grid([row(r0, z1), row(r1, z1)], { crease: 60 }); if (f.z0) k.grid([row(r1, z0), row(r0, z0)], { crease: 60 }); if (f.a0) k.grid([[q(r0, a0, z0), q(r0, a0, z1)], [q(r1, a0, z0), q(r1, a0, z1)]]); if (f.a1) k.grid([[q(r0, a1, z1), q(r0, a1, z0)], [q(r1, a1, z1), q(r1, a1, z0)]]); }
}
/** 掉下来的管片：落在 p，转过 r */
const fallen = (k: Kit, p: number[], r: number[], len = 1): void => { const w = PA * len / 2; k.pose([p[0], p[1] - Y3, p[2]], r, () => k.pose([0, -(R + 52), 0], [0, 0, 0], () => { block(k, -w, w, -PW / 2, PW / 2, { inn: true, out: true, a0: true, a1: true, z0: true, z1: true }); if (len < 1) k.near(() => { k.m(M.Rust, RUST); for (let i = 0; i < 9; i++) { const y = R + .7 + (i % 3) * 1.25, z = -1.5 + floor(i / 3) * 1.5, s = w + .008 + .018 * (i * .37 % 1), b = at(y, w - .01, z), c = at(y + .25 * sin(i * 2.1), s + .012, z + .3 * cos(i * 1.7)); k.pipe([b, c], .07, 5); } }); })); };
function lining(k: Kit): void {
  k.at('c'); k.lod(0); const on = (r: number, i: number): boolean => kept(r, i), r0 = rng(5291);
  for (let r = 0; r < NR; r++) { const z1 = -PW * r, z0 = z1 - PW; for (let i = -11; i <= 11; i++) { const [a0, a1] = span(r, i); if (a0 > PI - .02 || !on(r, i)) continue; const mid = (a0 + a1) / 2, wet = cos(mid) < -.55 /* 水底和沙底下的看不到断面 */, near = (q: number): boolean => q < NR && [a0 + .05, mid, a1 - .05].every(a => wallAt(a, -PW * (q + .5)));
    const open = !wet && [a0 + .06, mid, a1 - .06].some(a => cave(sin(a) * (RO + .8), YC + cos(a) * (RO + .8), (z0 + z1) / 2) < .8), edge = !wet && (!near(r + 1) || r > 0 && !near(r - 1) || !on(r, i - 1) || !on(r, i + 1)), g = .02 / R; block(k, a0 + (edge ? g : 0), a1 - (edge ? g : 0), z0, z1, { inn: true, home: true, ...!wet && { out: edge || open, a0: !on(r, i - 1), a1: !on(r, i + 1), z0: !near(r + 1), z1: r > 0 && !near(r - 1) } }); } }
  /* 环肋：管片没了的地方也跟着断，断头伸出去一点、往下弯 */ for (let j = 1; j <= 8; j++) { const z = -12 * j; let from: number | undefined; for (let i = -55; i <= 56; i++) { const a = i * .036, live = i <= 55 && wallAt(a, z - 1) && wallAt(a, z + 1); if (live && from === undefined) from = a; if (!live && from !== undefined) { const b = a - .036; if (b - from > .1) { k.m(M.Metal, shade(RIB, .8)); arc(k, [[R, z - .34], [49.15, z - .34], [49.15, z - .82], [48.72, z - .82], [48.72, z + .82], [49.15, z + .82], [49.15, z + .34], [R, z + .34]], from, b, max(3, round((b - from) / .05))); for (const [e, s] of [[from, -1], [b, 1]] as const) if (abs(e) < 1.9) { const p = [0, 1, 2, 3].map(t => at(R - .6 - .10 * t * t, e + s * t * .022, z + .12 * t * t * (r0() - .3))); k.m(M.Metal, RUST); k.pipe(p, .42, 6); k.pipe(p.map(v => [v[0], v[1] - .5, v[2] + .7]), .1, 5); } } from = undefined; } } }
}
/** 掉下来的管片、扭弯的检修道、翻倒的检修车、挂下来的电缆 */
function wreck(k: Kit): void {
  const s = (x: number, z: number, up: number): number[] => [x, sand(x, z) + up, z]; k.at('c'); k.lod(0);
  fallen(k, s(4, -9, .6), [.3, .5, -.62]); fallen(k, s(-17, -15, 1.4), [-.5, 1.2, .35], .62); fallen(k, s(47, -62, 1.2), [.4, -.4, .5]); fallen(k, s(18, -57, .4), [.9, .2, -.3], .7); fallen(k, s(-6, -64, .8), [.2, 2.1, .5]); fallen(k, [-26, WL - .6, -76], [.35, .3, .5]); fallen(k, s(58, -14, .3), [-.7, .9, .4], .5); fallen(k, s(26, -74, 1), [.1, -1, .75], .8); fallen(k, s(71, -52, .5), [1.2, .3, .2], .45);
  const r = rng(77), bits = (n: number, c: RGB, m: M): void => { for (let i = 0; i < n; i++) { const x = -20 + r() * 90, z = -4 - r() * 74, e = .3 + r() * r() * 1.5, y = sand(x, z); if (y < WL - 1 || hollow(x, y + 1, z) > 0 || hypot(x - HX, z - HZ) < 9) continue; k.m(m, shade(c, .7 + r() * .5)); k.pose([x, y - Y3 - e * .25, z], [r() * 3, r() * 3, r() * 3], () => k.box(0, -e / 2, 0, e * (1 + r()), e, e * (.7 + r() * .6), { bottom: true, b: .05 })); } }; bits(70, CORE, M.Worn); bits(60, [.42, .34, .26], M.Rock);
  /* 左边的检修道还剩一半，断头垂下去 */ k.at('c'); quiet(k, () => { for (const z of [ZB, ZB + BAY]) { k.inst('左检修道', 0, 0, z, 0, () => decks(k, [-1])); } const z = ZB + BAY * 2, x = -(DK0 + DK1) / 2; k.pose([x, D, z], [.17, -.03, -.05], () => k.pose([-x, -D, 0], [0, 0, 0], () => decks(k, [-1]))); });
  k.lod(1); quiet(k, () => { const p = s(-3, -23, 1.9); k.pose([p[0], p[1] - Y3, p[2]], [0, 1.02, 0], () => k.pose([0, 0, 0], [.40, 0, 1.18], () => k.pose([0, -1.5, 0], [0, 0, 0], () => carBody(k, 1, false)))); });
  /* 管顶断头上挂下来的管线和灯架 */ quiet(k, () => { const q = rng(41), z = -92; for (const [a, rad, len, c] of [[-.66, .13, 24, [.09, .09, .1]], [-.64, .09, 15, [.13, .12, .1]], [-.68, .11, 31, [.09, .09, .1]], [-.62, .08, 19, [.3, .17, .09]], [.12, .1, 21, [.09, .09, .1]], [.1, .07, 34, [.12, .11, .1]], [.7, .12, 26, [.09, .09, .1]], [.72, .09, 12, [.13, .12, .1]], [-.842, .4, 6, [.40, .30, .22]], [-.78, .62, 4.5, [.42, .42, .42]]] as [number, number, number, RGB][]) { const p = at(47.7, a, z); k.m(rad > .3 ? M.Metal : M.Plain, c); const o = q() * 2 - 1; k.pipe([[p[0], p[1], z - 4], [p[0], p[1], z], [p[0] + o * .4, p[1] - len * .12, z + min(4, len * .16)], [p[0] + o, p[1] - len * .45, z + min(6, len * .24)], [p[0] + o * 1.6, p[1] - len, z + min(5.5, len * .2) + o]], rad, rad > .3 ? 12 : 6); }
    const p = at(R - 1, LA, -86); k.pose(p, [-1.02, 0, -.12], () => { k.m(M.Metal, [.24, .25, .26]); k.box(0, -.3, 5, 2.3, .62, 10, { bottom: true, b: .04 }); k.m(M.Plain, [.16, .17, .18]); k.quad([-.9, -.32, 9.6], [0, 0, -9.2], [1.8, 0, 0]); }); });
}

// ───────── 活的东西 ─────────
/** 圆身子：pts 是中心线，r 是半径（按长度），u 从肚子底下起算。节纹按 v（米）画，和半径的起伏对得上 */
function body(k: Kit, pts: number[][], step: number, r: (s: number) => number, n: number): void {
  let old: number[] | undefined; pts.forEach((p, j) => { const a = pts[max(0, j - 1)], b = pts[min(pts.length - 1, j + 1)], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), t = [0, 1, 2].map(i => (b[i] - a[i]) / l), h = hypot(t[0], t[2]), S = [-t[2] / h, 0, t[0] / h], U = [S[1] * t[2] - S[2] * t[1], S[2] * t[0] - S[0] * t[2], S[0] * t[1] - S[1] * t[0]], up = U[1] < 0 ? -1 : 1, s = j * step, w = r(s), dr = (r(s + .1) - r(s - .1)) / .2;
    const row = Array.from({ length: n + 1 }, (_, i) => { const f = i / n * TAU, c = -cos(f) * up, d = sin(f) * up, N = [0, 1, 2].map(e => U[e] * c + S[e] * d); return k.v(p[0] + N[0] * w, p[1] + N[1] * w - Y3, min(-.05, p[2] + N[2] * w), N[0] - t[0] * dr, N[1] - t[1] * dr, N[2] - t[2] * dr, i / n * TAU * WR, s, .62 + .38 * (.5 - .5 * c * up * -1)); }); if (old) for (let i = 0; i < n; i++) k.tris(old[i], row[i], row[i + 1], old[i], row[i + 1], old[i + 1]); old = row; });
}
function worm(k: Kit): void {
  k.at('c'); k.lod(0); const step = .36, P = curve(WORM, step), L = P.length * step, seg = (s: number): number => { const q = ((s / 1.9) % 1 + 1) % 1; return q < .84 ? (q / .84) ** 1.5 * .17 - .03 : .14 - (q - .84) / .16 * .17; }; k.live(33, () => { k.m(M.Flesh, .5); body(k, P, step, s => WR * (1 + .05 * sin(s * .11) + .02 * sin(s * .37)) * min(1, .55 + (L - s) / 26) + seg(s), 30); }, 0); k.tally.沙虫 = 1;
  /* 每一节两侧一对气门，近处才看得到 */ k.lod(2); for (let s = 150; s < L - 14; s += 1.9) { const i = round((s + .9) / step), p = P[i], q = P[i + 1]; if (!q) break; const t = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], h = hypot(t[0], t[2]); for (const e of [-1, 1]) { const n = [-t[2] / h * e, .12, t[0] / h * e], c = [p[0] + n[0] * (WR + .02), p[1] + .3 - Y3, p[2] + n[2] * (WR + .02)]; k.m(M.Plain, [.09, .055, .045]); k.pose(c, [0, atan2(n[0], n[2]), 0], () => k.pose([0, 0, 0], [PI / 2, 0, 0], () => { k.cyl(0, 0, 0, .17, .05, { n: 10 }); k.m(M.Plain, [.30, .19, .13]); k.lathe([[.17, .0], [.25, .05], [.19, .1], [.15, .03]], 12); })); } }
}
/** 辐射蝎：一米多长 */
function scorpion(k: Kit): void {
  const C: RGB = [.30, .25, .13], E: RGB = [.42, .35, .17]; k.lod(1); k.m(M.Plain, C); k.pose([0, .34, 0], [0, 0, 0], () => { for (let i = 0; i < 6; i++) { const w = .35 - abs(i - 2) * .03; k.pose([0, 0, .42 - i * .17], [0, 0, 0], () => ball(k, 0, 0, 0, .19, 12), [w / .19, .92, .78]); } k.pose([0, .02, .62], [0, 0, 0], () => ball(k, 0, 0, 0, .19, 12), [1.6, .85, 1.05]); });
  k.m(M.Plain, E); const tail = Array.from({ length: 18 }, (_, i) => { const t = i / 17, a = t * 3.5; return [0, .36 + .62 * (1 - cos(a)) * .72, -.52 - .55 * sin(a) + (t > .8 ? .12 : 0)]; }); tail.slice(0, 17).forEach((p, i) => ball(k, p[0], p[1], p[2], .102 - i * .0022, 10)); const [, ty, tz] = tail[16]; k.pipe([[0, ty, tz], [0, ty - .02, tz + .16], [0, ty - .2, tz + .24]], .035, 6);
  for (const s of [-1, 1]) { k.m(M.Plain, E); k.pipe([[s * .18, .34, .66], [s * .5, .42, .86], [s * .46, .34, 1.12]], .06, 7); k.pose([s * .43, .34, 1.24], [0, s * -.2, 0], () => ball(k, 0, 0, 0, .13, 10), [.9, .7, 1.4]); k.pipe([[s * .5, .34, 1.36], [s * .52, .34, 1.52], [s * .42, .34, 1.64]], .035, 6); k.pipe([[s * .36, .34, 1.36], [s * .33, .34, 1.5], [s * .39, .34, 1.62]], .03, 6); k.m(M.Plain, C); for (let i = 0; i < 4; i++) { const z = .46 - i * .2, o = .16 - i * .12; k.pipe([[s * .2, .32, z], [s * .55, .56, z + o], [s * .82, .3, z + o * 1.6], [s * .95, .0, z + o * 2]], .028, 5); } }
}
function life(k: Kit): void {
  const put = (name: string, x: number, z: number, rot: number, sc: number, fn: () => void): void => k.inst(name, x, sand(x, z) - Y3, z, rot, fn, sc); k.at('c'); quiet(k, () => { for (const [x, z, a, s] of [[-9, -13, 2.3, 1.2], [-5, -34, .6, 1], [2, -47, 4.1, 1.35], [12, -8, 3.4, 1.1], [-13, -28, 1.2, .9], [64, -24, 5, 1.2]]) put('辐射蝎', x, z, a, s, () => scorpion(k));
    /* 水边长着芦苇一类的草，天光照得到的地方才有 */ const r = rng(404); let n = 0; for (let i = 0; i < 1600 && n < 150; i++) { const x = -26 + r() * 46, z = -3 - r() * 60, y = sand(x, z); if (y < WL - .5 || y > WL + 1.6 || r() < hypot(x - 4, z + 22) / 52 || hollow(x, y + 2, z) > -1) continue; n++; put(`苇${n % 4}`, x, z, r() * TAU, .8 + r() * .7, () => { const q = rng(n % 4 + 9); k.lod(1); for (let j = 0; j < 9; j++) { const a = q() * TAU, h = 1.3 + q() * 1.5, b = .12 + q() * .5, o = [cos(a) * .12, 0, sin(a) * .12], c = .035; k.m(M.Leaf, [.26 + q() * .12, .33 + q() * .08, .14]); k.leaf(o, [o[0] + cos(a) * b * .4 - sin(a) * c, h * .6, o[2] + sin(a) * b * .4 + cos(a) * c], [o[0] + cos(a) * b * .4 + sin(a) * c, h * .6, o[2] + sin(a) * b * .4 - cos(a) * c], [o[0] + cos(a) * b, h, o[2] + sin(a) * b]); } }); }
    /* 洞口垂下来的根须 */ k.lod(1); for (let i = 0; i < 46; i++) { const a = PI + r() * PI, x = SX + cos(a) * 12.5, z = SZ + sin(a) * 12.5 * (z0(a)), y = ST + 10 - r() * 9, l = 2 + r() * r() * 11; if (z > -1) continue; k.m(M.Wood, [.22, .16, .10]); const o = r() - .5; k.pipe([[x, y - Y3, z], [x + o * .5, y - l * .5 - Y3, z + .2], [x + o, y - l - Y3, z + o * .6]], .03 + r() * .05, 4); } });
}
const z0 = (a: number): number => .7 + .3 * abs(sin(a));

/** 洞口照进来的光柱、漏下来的沙 */
function beam(k: Kit): void {
  k.at('c'); k.lod(0); const sheet = (anim: 34 | 35, x: number, z: number, y0: number, y1: number, w0: number, w1: number, lean: number[], e: number): void => k.clear(() => k.live(anim, () => { k.m(M.Plain, 1, e); const n = 6, q: number[] = []; for (let j = 0; j <= n; j++) { const t = j / n, y = mix(y0, y1, t), w = mix(w0, w1, t) / 2, X = x + (y0 - y) * lean[0], Z = z + (y0 - y) * lean[1]; for (const u of [0, 1]) q.push(k.v(X + (u * 2 - 1) * w, y - Y3, Z, 0, 0, 1, u, 1 - t)); } for (let j = 0; j < n; j++) k.tris(q[j * 2 + 2], q[j * 2 + 3], q[j * 2 + 1], q[j * 2 + 2], q[j * 2 + 1], q[j * 2]); }, 0));
  for (const [d, w] of [[-9, 11], [-5, 18], [-1.5, 21], [2, 20]]) sheet(34, SX, SZ + d, SB - 8, -124, w * 1.1, w * 1.5, [.10, -.42], .3); for (const [x, z, w, e] of [[30, HZ + 2, 1.5, .8], [31.4, HZ - 1, .8, .7], [39, HZ + 4, .7, .5]]) sheet(35, x, z, ST + 9, sand(x, z) - 1, w, w * 3.2, [0, 0], e);
}

export function breach(k: Kit, l: Level): void {
  void l; k.cell = 96; k.long = 384; k.apart.push('c水'); walls(k); tunnel(k); quiet(k, () => sands(k)); pool(k); lining(k); wreck(k); worm(k); life(k); beam(k); section(k);
  /* 天光：洞口一大片，照亮的沙堆再把暖色反上来 */ k.at('c'); for (const [x, y, z, i, r] of [[SX - 1, -72, -16, 1500, 230], [SX - 5, -82, -26, 700, 190], [SX, -56, -7, 120, 60]]) k.shine(x, y - Y3, z, [.84, .92, 1], i, r); k.shine(HX - 1, -101 - Y3, HZ + 6, [1, .84, .60], 800, 170); k.shine(6, -120 - Y3, -34, [1, .86, .66], 160, 90); k.shine(70, -108 - Y3, -34, [1, .86, .66], 140, 80); for (const [x, y] of [[106, -112], [128, -105], [156, -97], [190, -84]]) k.shine(x, y - Y3, 3, [1, .86, .66], 26, 34);
}

/** 断口后面没断的一段：和丰饶之都底下那根用同样的部件 */
export function brokenPipe(k: Kit, l: Level): void {
  void l; k.cell = 96; k.long = 384; k.apart.push('c水'); const b0 = round(ZE / BAY), b1 = round(ZB / BAY);
  quiet(k, () => { for (let b = b0; b < b1; b++) { const z = b * BAY; k.at('c'); k.inst('管壁', 0, 0, z, 0, () => bay(k)); k.inst('管肋', 0, 0, z, 0, () => ribs(k)); k.inst('管肋近', 0, 0, z, 0, () => ribsNear(k)); k.inst('管顶', 0, 0, z, 0, () => crown(k)); k.inst('管顶近', 0, 0, z, 0, () => crownNear(k)); k.inst('检修道', 0, 0, z, 0, () => decks(k)); k.inst('检修道近', 0, 0, z, 0, () => decksNear(k)); }
    for (let z = ZE; z < ZB; z += 96) { const d = min(96, ZB - z), n = round(d / 4), h = half(W) + .4; k.at('c水'); k.inst(d < 96 ? '水面尾' : '水面', 0, W, z, 0, () => { k.lod(0); k.live(19, () => { k.m(M.Plain, [.1, .2, .22]); k.grid(Array.from({ length: n + 1 }, (_, j) => Array.from({ length: 27 }, (_, i) => [mix(-h, h, i / 26), 0, d - j * 4])), { crease: 90, plan: true }); }, 0); }); }
    k.at('c水'); k.live(29, () => { k.m(M.Plain, .5); arc(k, [[.01, ZE + .5], [R, ZE + .5]], 0, TAU, 48); }, 0); for (const z of [-180, -780]) { k.at('c'); k.inst('净化环', 0, 0, z, 0, () => ring(k)); } });
  k.at('c'); for (let b = -5; b <= 5; b++) for (const s of [-1, 1]) { for (const z of [4, 12, 20]) { const p = at(R - 1.4, s * LA, b * BAY + z); k.shine(p[0], p[1], p[2], [.86, .95, 1], 112, 170); if (abs(b) < 3) k.shine(s * (DK0 - .3), D - 1.3, b * BAY + z, [.8, .93, 1], 11, 44); } if (abs(b) < 3) k.shine(s * 47.6, D + 3.9, b * BAY + 12, [1, .84, .6], 17, 26, 1); }
}
