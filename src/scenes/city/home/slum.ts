// 巨壁外的贫民窟（42–1072）：窝棚长在巨壁脚下，像望不到边的臭水沟（248）；没有通电，夜里只有蜡烛和煤油灯（355）；
// 靠巨壁里流出来的垃圾过活（552）；约二十万人（554）；窝棚到东门还有一百米空地（248）。
// 巷子怎么拐、自己加盖的小楼、旧楼残骸、垃圾堆和水沟的位置都是推测。
// 做法：先从四座城门和墙根长出几十条弯路，再让每一块够不着路的空地就近接一条巷子过来，接完就断头；房子沿巷子两边挤着放，最后往剩下的缝里填。
import { clamp, noise2, rng, smooth } from '../../../shared/noise.ts';
import { M, PAL, jit, pick, type Bld, type RGB } from '../city.ts';
import { TIN, bx, type Era } from '../kit.ts';
import { cistern } from '../life.ts';
import { CUSTOM } from '../mass.ts';
import type { Mesh } from '../mesh.ts';
import { Site, T, fire, jig, junk, laundry, pile, tent, well } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import { bbox, inside, sdPoly, type P } from '../poly.ts';
import { RoadCls, reach } from '../site.ts';
import type { Layer } from '../styles.ts';

// ───────── 一间窝棚 ─────────
const PLY: RGB[] = [blend(MC.rust, MC.soil, .5, .85), blend(MC.soil, MC.canvas, .35, .9), blend(MC.canvas, MC.concrete, .5, .85), blend(MC.soil, MC.concrete, .5, .8)], TARP: RGB[] = [blend(MC.vaultBlue, MC.alloy, .35, .75), blend(MC.olive, MC.canvas, .3, .85), blend(MC.canvas, MC.concrete, .3, .95), blend(MC.rust, MC.canvas, .45, .85), blend(MC.graphite, MC.alloy, .4, .9)];
const LV = 2.6;
/** 一条记录是挤在一起的一排：按三四米一户分开，各盖各的，高矮、进深、墙料都不一样。正门朝 −t，也就是朝巷子。
 *  一面坡的铁皮顶，前檐高、后檐低；往上加的每一层比下面小一圈、歪一点 */
CUSTOM.slum = (m, b, y0, lod, fine = lod) => {
  const r = rng(b.seed * 131 + 9), N = Math.max(1, Math.round(b.a * 2 / (m.far ? 6.4 : 4.1))), near = fine > 2.6, mid = fine > 2.2, w: number[] = Array.from({ length: N }, () => .7 + r() * .6), sum = w.reduce((p, c) => p + c, 0), H = Math.max(1, Math.round(b.h / LV)); let x = -b.a; m.frame(b.x, y0, b.z, b.ux, b.uz); m.aoLo = .78;
  const fl = w.map((_, i) => i === b.seed % N ? H : Math.max(1, H - Math.floor(r() * 2.4))), hi = fl.map(f => f * LV - .35 + r() * .5), dp = w.map((_, i) => i && r() < .6 ? [r() * .3, r() * .9] : [0, 0]);
  for (let i = 0; i < N; i++) {
    const a = b.a * w[i] / sum, s0 = x + a, first = N === 1 || i === b.seed % N, sd = b.seed + i * 17, wall = first ? b.tint : jit(r, pick(r, r() < .55 ? TIN : PLY), .16), mat: Layer = first ? b.mat : pick(r, ['corrugated', 'rust', 'bark', 'plaster', 'brick'] as Layer[]), tin = first ? b.rtint : jit(r, r() < .6 ? b.rtint : pick(r, TIN), .22), n = fl[i]; x += a * 2; let A = a, D = b.b - (dp[i][0] + dp[i][1]) / 2, s = s0, t = (dp[i][0] - dp[i][1]) / 2;
    for (let k = 0; k < n; k++) {
      const y = k ? k * LV : -1.2, last = k === n - 1, top = last ? hi[i] : (k + 1) * LV, lo = last ? .3 + r() * .55 : 0, up = k > 0 && r() < .55; m.mat(b.sty, up ? 'bark' : mat, up ? jit(r, pick(r, PLY), .14) : wall, { seed: sd + k, wear: b.wear, green: b.green, lit: b.lit });
      // 前后两面直墙，两侧上沿跟着屋面斜下去；紧挨着的邻居更高时，这一侧看不见，不画
      m.wall(s - A, t - D, s + A, t - D, y, top, { v0: y }); m.wall(s + A, t + D, s - A, t + D, y, top - lo, { v0: y }); for (const e of [-1, 1]) { if (!k && n === 1 && i + e >= 0 && i + e < N && hi[i + e] >= top - (m.far ? .5 : 0)) continue; const l = [[s + e * A, y, t - D], [s + e * A, y, t + D], [s + e * A, top - lo, t + D], [s + e * A, top, t - D]]; m.quad(l, [e, 0, 0], [[0, y], [D * 2, y], [D * 2, top - lo], [0, top]], [.78, .78, 1, 1]); }
      const o = last ? .22 : .06, f = last ? .5 : .06, L = Math.hypot(D * 2 + o + f, lo), g = lo / D / 2; m.mat('plain', r() < .8 ? b.roof : 'rust', k ? jit(r, tin, .12) : tin, { seed: sd + k * 5, wear: b.wear, green: b.green * .6 }); m.quad([[s - A - o, top + g * f, t - D - f], [s + A + o, top + g * f, t - D - f], [s + A + o, top - lo - g * o, t + D + o], [s - A - o, top - lo - g * o, t + D + o]], [0, 1, g], [[0, 0], [A * 2, 0], [A * 2, L], [0, L]]);
      if (mid && last) { const q = r(), at = (u: number, v: number) => [s + u, top - g * (v + D) + .05, t + v]; // 屋顶补丁：换过的铁皮、压着的油布
        if (q < .5) { const c = A * (.3 + r() * .4), u = (r() - .5) * A * .8, v = (r() - .5) * D * .7, e = D * (.3 + r() * .35); m.mat('plain', q < .2 ? 'plaster' : 'corrugated', q < .2 ? jig(TARP[sd % 5], .9) : jit(r, pick(r, TIN), .2), { seed: sd + 3, wear: .9 }); m.quad([at(u - c, v - e), at(u + c, v - e), at(u + c, v + e), at(u - c, v + e)], [0, 1, 0], [[0, 0], [c * 2, 0], [c * 2, e * 2], [0, e * 2]]); }
        if (near) { m.mat('plain', 'rust', T.iron, { wear: 1 }); if (sd % 3 === 0) { const c = at(A * (r() - .5), D * .4); m.bar(c, [c[0], top + .7 + r() * .7, c[2]], .13); } if (sd % 2) { const c = at((r() - .5) * A * 1.5, (r() - .5) * D * 1.4); m.box(c[0], c[1] - .05, c[2], .14 + r() * .14, c[1] + .13, .14); } } }
      // 往上加的一层缩进来，露出的那块屋顶当晒台，外面搭一架木梯
      if (!last) { const k1 = .68 + r() * .32, k2 = .62 + r() * .36; if (near && i === b.seed % N) { const z0 = t - D - .05, u = s - A + .5, y1 = Math.max(0, y); m.mat('plain', 'bark', T.old, { wear: .9 }); for (const e of [-.25, .25]) m.bar([u + e, y1, z0 - 1], [u + e, top + .5, z0], .06); for (let c = 1; c < 7; c++) { const v = c / 7.5; m.bar([u - .25, y1 + (top + .5 - y1) * v, z0 - 1 + v], [u + .25, y1 + (top + .5 - y1) * v, z0 - 1 + v], .04); } } s += A * (1 - k1) * (r() < .5 ? -1 : 1); t += D * (1 - k2) * (r() < .6 ? 1 : -1); A *= k1; D *= k2; }
    }
    if (!mid) continue; const face = -b.b + dp[i][0] - .03, u = s0 + (r() - .5) * a, c = jit(r, pick(r, PLY), .2); m.mat('plain', 'bark', c, { seed: sd, wear: .8 }); m.wall(u - .42, face, u + .42, face, 0, 1.85); // 门：木板拼的
    if (sd % 5 < 2) { const h = Math.min(a * .95, 1 + r() * 1.2), e = .9 + r() * .9, y = 2.05, cloth = sd % 3 < 2, q = [[s0 - h, y + .2, face], [s0 + h, y + .2, face], [s0 + h, y - .15, face - e], [s0 - h, y - .15, face - e]]; m.mat('plain', cloth ? 'plaster' : 'corrugated', cloth ? TARP[sd % 4] : jit(r, pick(r, TIN), .15), { seed: sd, wear: .8 }); m.quad(q, [0, 1, -.2], [[0, 0], [h * 2, 0], [h * 2, e], [0, e]]); if (near) { m.quad([...q].reverse(), [0, -1, .2], [[0, 0], [h * 2, 0], [h * 2, e], [0, e]], .6); m.mat('plain', 'bark', T.old, { wear: .9 }); for (const k of [-1, 1]) m.bar([s0 + k * (h - .08), -.2, face - e + .1], [s0 + k * (h - .08), y - .15, face - e + .1], .07); } }
  }
};

// ───────── 排布 ─────────
/** 占没占：一米一格的位图 */
class Bits { private u: Uint32Array; readonly w: number; readonly h: number; constructor(readonly x0: number, readonly z0: number, x1: number, z1: number) { this.w = Math.ceil(x1 - x0); this.h = Math.ceil(z1 - z0); this.u = new Uint32Array(Math.ceil(this.w * this.h / 32)); }
  get(x: number, z: number) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); if (i < 0 || j < 0 || i >= this.w || j >= this.h) return true; const k = j * this.w + i; return (this.u[k >>> 5] >>> (k & 31) & 1) > 0; }
  set(x: number, z: number) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); if (i < 0 || j < 0 || i >= this.w || j >= this.h) return; const k = j * this.w + i; this.u[k >>> 5] |= 1 << (k & 31); }
  /** 斜放的长方形逐格过一遍；f 返回 true 就停 */
  rect(x: number, z: number, ux: number, uz: number, a: number, b: number, f: (x: number, z: number) => boolean | void): boolean { const n = Math.max(1, Math.ceil(a * 2 / .9)), m = Math.max(1, Math.ceil(b * 2 / .9)); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = -a + i * 2 * a / n, t = -b + j * 2 * b / m; if (f(x + ux * s - uz * t, z + uz * s + ux * t)) return true; } return false; }
  hit(x: number, z: number, ux: number, uz: number, a: number, b: number) { return this.rect(x, z, ux, uz, a, b, (u, v) => this.get(u, v)); }
  fill(x: number, z: number, ux: number, uz: number, a: number, b: number) { this.rect(x, z, ux, uz, a, b, (u, v) => this.set(u, v)); }
  line(p: P[], hw: number) { for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > .01) this.fill((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / L, (b[1] - a[1]) / L, L / 2 + hw * .5, hw); } }
}
export interface Slum { site: string; area: P[]; wall: P[]; /** 城门：位置、朝外的方向 */ gates: { p: P; n: P }[]; /** 另外布置过的地方 */ keep(x: number, z: number): boolean; seed: number }
const REACH = 230;
/** 屋顶一片一片地颜色相近：同一车废铁皮拆开分着用 */
const HOOD: RGB[] = [blend(MC.alloy, MC.ceramic, .2, .95), blend(MC.rust, MC.concrete, .5, .85), blend(MC.concrete, MC.alloy, .5), blend(MC.rust, MC.soil, .62, .95), blend(MC.alloy, MC.vaultBlue, .12, .9), blend(MC.canvas, MC.concrete, .5, .92), blend(MC.olive, MC.concrete, .55, .95)];
/** 深浅只分五档：地面贴图按颜色成批画屋顶，每间一个颜色会慢一倍 */
const shade = (r: () => number, c: RGB): RGB => jig(c, .8 + Math.floor(r() * 5) * .09);
/** 往外能蔓延多远：一股一股地钻进废楼之间，有的地方退回来 */
const spill = (x: number, z: number) => 26 + 205 * smooth(-.12, .62, noise2(x / 210, z / 210, 911) + .35 * noise2(x / 70, z / 70, 912));
/** 挤的程度 0–1：有的地方密不透风，有的地方留着空场 */
const crowd = (x: number, z: number, d: number) => clamp(.8 + .42 * noise2(x / 95, z / 95, 921) + .25 * noise2(x / 33, z / 33, 922) - .5 * smooth(-60, 150, d));

export function slum(e: Era, o: Slum): void {
  const B = bbox(o.area), X0 = B.x0 - REACH, Z0 = B.z0 - REACH, X1 = B.x1 + REACH, Z1 = B.z1 + REACH, r = rng(o.seed), U = new Bits(X0, Z0, X1, Z1), S = new Site(e, [0, 0]);
  // 十四米一格存到场地边、到墙的距离和蔓延的范围，中间插值
  const G = 14, W = Math.ceil((X1 - X0) / G) + 1, H = Math.ceil((Z1 - Z0) / G) + 1, dA = new Float32Array(W * H), dW = new Float32Array(W * H), dS = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + i * G, z = Z0 + j * G; dA[j * W + i] = sdPoly(o.area, x, z); dW[j * W + i] = sdPoly(o.wall, x, z); dS[j * W + i] = spill(x, z); }
  const at = (f: Float32Array, x: number, z: number) => { const u = clamp((x - X0) / G, 0, W - 1.001), v = clamp((z - Z0) / G, 0, H - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * W + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + W] * (1 - a) + f[k + W + 1] * a) * b; }, far = (x: number, z: number) => at(dA, x, z), off = (x: number, z: number) => at(dW, x, z), room = (x: number, z: number) => at(dS, x, z);
  const lawn = (x: number, z: number) => o.gates.some((g, i) => { const dx = x - g.p[0], dz = z - g.p[1]; if (dx * dx + dz * dz > 22e3) return false; const u = dx * g.n[0] + dz * g.n[1], v = Math.abs(-dx * g.n[1] + dz * g.n[0]); return u > -24 && u < (i ? 58 : 112) && v < (i ? 26 : 74) + 9 * noise2(x / 22, z / 22, 5); });
  // 压在场地边上的街坊整块让了出来（Place.whole），场地外面那一半没有主，也归棚户区
  const town = reach.town?.(o.site), own = new Uint8Array(W * H), box = { x0: X0, z0: Z0, x1: X1, z1: Z1 }; if (town) for (const c of town.cellsIn(box)) for (const q of town.blocks(c, box)) for (let j = Math.max(0, Math.floor((q.b.z0 - Z0) / G)); j < H && Z0 + j * G < q.b.z1; j++) for (let i = Math.max(0, Math.floor((q.b.x0 - X0) / G)); i < W && X0 + i * G < q.b.x1; i++) if (inside(q.curb, X0 + i * G, Z0 + j * G)) own[j * W + i] = 1;
  const bare = (x: number, z: number) => !!town && !own[Math.round((z - Z0) / G) * W + Math.round((x - X0) / G)];
  const ok = (x: number, z: number) => { const w = off(x, z); return w > 8 && (w > 22 || w > 15 + 7 * noise2(x / 30, z / 30, 7)) && (far(x, z) < room(x, z) || far(x, z) < 200 && bare(x, z)); }; for (let z = Z0 + .5; z < Z1; z += 2) for (let x = X0 + .5; x < X1; x += 2) if (!ok(x, z) || lawn(x, z) || o.keep(x, z)) { U.set(x, z); U.set(x + 1, z); U.set(x, z + 1); U.set(x + 1, z + 1); }
  // 外围废楼、街道、水面：窝棚绕着它们走
  if (town) { const v = box; for (const c of town.cellsIn(v)) { const b = c.b; if (far((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) > 1200) continue; for (const q of town.scan(c, v, false)) if (far(q.x, q.z) < REACH + 60) U.fill(q.x, q.z, q.ux, q.uz, q.a + 1.2, q.b + 1.2); for (const s of town.streets(c, v)) U.line(s.p, s.hw * .72); } for (const s of town.mainRoads(v)) U.line(s.p, s.hw + 1.5); }
  for (const b of e.blds) U.fill(b.x, b.z, b.ux, b.uz, b.a + 3, b.b + 3);
  for (const s of e.streets) if (off(s.p[0][0], s.p[0][1]) > -40) U.line(s.p, s.hw + 1);

  // ── 旧楼残骸：城塌下来以后剩的半截楼，人就住在下面几层，窝棚贴着它搭 ──
  const stumps: P[] = []; for (let k = 0; k < 900 && stumps.length < 46; k++) { const x = X0 + r() * (X1 - X0), z = Z0 + r() * (Z1 - Z0), a = 9 + r() * 11, b = 6.5 + r() * 4, w = r() * 6.283, ux = Math.cos(w), uz = Math.sin(w), h = r() < .3 ? 44 + r() * 34 : 15 + r() * 24, t = r(); if (off(x, z) < 60 || far(x, z) > 40 || stumps.some(q => Math.hypot(q[0] - x, q[1] - z) < 150) || U.hit(x, z, ux, uz, a + 3, b + 3)) continue; stumps.push([x, z]); U.fill(x, z, ux, uz, a + .4, b + .4);
    e.blds.push(bx(x, z, a, b, h, t < .5 ? 'flatOld' : t < .8 ? 'slumflat' : 'office', t < .4 ? 'brick' : 'concrete_worn', jit(r, pick(r, t < .4 ? PAL.brick : PAL.old), .1), { m: r() < .25 ? M.Ell : M.Slab, keep: .42 + r() * .5, dir: r() * 6.283, wear: .85, soot: .3 + r() * .4, green: .12 + r() * .2, lit: .1 }, w)); }

  // ── 巷子 ──
  const C = 26, near = new Map<number, number[]>(), pts: number[] = [], key = (x: number, z: number) => (Math.floor(x / C) + 2048) * 4096 + Math.floor(z / C) + 2048, ways: { p: P[]; hw: number }[] = [], note = (x: number, z: number, a: number, w: number) => { const k = key(x, z); let q = near.get(k); if (!q) near.set(k, q = []); q.push(pts.length / 4); pts.push(x, z, a, w); };
  const nearest = (x: number, z: number, R: number, skip = -1): [number, number] => { let d = R, n = -1; for (let m = 0; m <= Math.ceil(R / C) && d > (m - 1) * C; m++) for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j += Math.abs(i) === m ? 1 : m * 2 || 1) { const q = near.get(key(x + i * C, z + j * C)); if (q) for (const k of q) { if (pts[k * 4 + 3] === skip) continue; const dx = pts[k * 4] - x, dz = pts[k * 4 + 1] - z, l = Math.sqrt(dx * dx + dz * dz); if (l < d) d = l, n = k; } } return [n, d]; }; // 一圈一圈往外找，找到比下一圈还近的就停
  const lay = (p: P[], hw: number) => { const id = ways.length; ways.push({ p, hw }); for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 6)); for (let k = 0; k < n; k++) note(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, Math.atan2(b[1] - a[1], b[0] - a[0]), id); } const z = p[p.length - 1]; note(z[0], z[1], 0, id); };
  /** 从一点出发弯着往前走，撞到东西绕一下，绕不开就停 */
  const roam = (x: number, z: number, a0: number, len: number, hw: number, hold: number) => { const p: P[] = [[x, z]]; let a = a0, s = r() * 900; for (let d = 0; d < len; d += 7) { a = a0 + (a - a0) * hold + noise2(s + d / 46, s, 31) * .62 + noise2(s + d / 15, s, 32) * .24; let go = 0; for (const t of [0, .4, -.4, .85, -.85, 1.3, -1.3]) { const u = x + Math.cos(a + t) * 7, v = z + Math.sin(a + t) * 7; if (!U.get(u, v) && !U.get((x + u) / 2, (z + v) / 2)) { x = u; z = v; a += t; go = 1; break; } } if (!go) break; p.push([x, z]); a0 += (a - a0) * .12; if (d > 30) { const [k, l] = nearest(x, z, 8); if (k >= 0 && l < 7) { p[p.length - 1] = [pts[k * 4], pts[k * 4 + 1]]; break; } } } if (p.length > 3) lay(p, hw); };
  for (const [i, g] of o.gates.entries()) { const a = Math.atan2(g.n[1], g.n[0]), D = i ? 60 : 108; for (const t of i ? [-.5, .35] : [-.75, -.1, .7]) roam(g.p[0] + Math.cos(a + t * .5) * D, g.p[1] + Math.sin(a + t * .5) * D, a + t, 900, 2.3 + r() * .6, .8); }
  { const w = o.wall, per: P[] = []; for (let i = 0; i < w.length; i++) { const a = w[i], b = w[(i + 1) % w.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < L; d += 150 + r() * 120) per.push([a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]); } const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2; for (const q of per) { const a = Math.atan2(q[1] - cz, q[0] - cx) + (r() - .5) * 1.1, d = 26 + r() * 20, side = r() < .4; if (side) { const m = 60 + r() * 200; roam(q[0] + Math.cos(a) * m, q[1] + Math.sin(a) * m, a + (r() < .5 ? 1.45 : -1.45), 200 + r() * 420, 1.7 + r() * .8, .9); } else roam(q[0] + Math.cos(a) * d, q[1] + Math.sin(a) * d, a, 260 + r() * 340, 1.5 + r() * 1.1, .85); } }
  // 够不着路的空地就近接一条过来。先粗后细：头几遍接出支巷，最后一遍全是死胡同
  for (const [gap, hw, back] of [[38, 1.15, .55], [28, .85, .3], [23, .62, .12]]) { const c: P[] = []; for (let x = X0; x < X1; x += gap * .8) for (let z = Z0; z < Z1; z += gap * .8) { const u = x + r() * gap * .8, v = z + r() * gap * .8; if (!U.get(u, v)) c.push([u, v]); } for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    let left = c; for (let turn = 0; turn < 5 && left.length; turn++) { const next: P[] = []; for (const q of left) { const [k, d] = nearest(q[0], q[1], 74); if (k < 0) { if (turn > 1 && r() < .3) roam(q[0], q[1], r() * 6.283, 60 + r() * 160, hw + .3, .85); /* 被大路隔开的小块，自己长出巷子来 */ next.push(q); continue; } if (d < gap * .72) continue; const s: P = [pts[k * 4], pts[k * 4 + 1]], link = (a: P, b: P): P[] | undefined => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 6)), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, w = (r() - .5) * L * .34, y = (r() - .5) * L * .22, p: P[] = [a]; for (let i = 1; i < n; i++) { const t = i / n, m = Math.sin(t * Math.PI) * w + Math.sin(t * 6.283) * y; p.push([a[0] + (b[0] - a[0]) * t + nx * m, a[1] + (b[1] - a[1]) * t + nz * m]); } p.push(b); for (let i = 1; i < p.length; i++) if (U.get(p[i][0], p[i][1])) return; return p; };
        const p = link(s, q); if (!p) continue; if (r() < back) { const id = pts[k * 4 + 3], [k2, d2] = nearest(q[0], q[1], gap * 1.7, id); if (k2 >= 0 && d2 > 6) { const t = link(q, [pts[k2 * 4], pts[k2 * 4 + 1]]); if (t) p.push(...t.slice(1)); } } lay(p, hw * (.85 + r() * .35)); } left = next; } }
  for (const w of ways) U.line(w.p, w.hw + .15);

  // ── 房子 ──
  const put = (x: number, z: number, a: number, A: number, D: number, big: number): boolean => { const ux = Math.cos(a), uz = Math.sin(a); if (U.hit(x, z, ux, uz, A - .55, D - .55)) return false; const d = far(x, z), t = r(), g = off(x, z), tall = big * smooth(-.25, .5, noise2(x / 120, z / 120, 941) + .3 * smooth(260, 60, g)); U.fill(x, z, ux, uz, A - .3, D - .3); const f = r() < tall * .55 ? 2 + (r() < tall * .5 ? 1 : 0) + (r() < tall * .22 ? 1 : 0) : r() < .1 ? 2 : 1, solid = f > 2 || f > 1 && t < .5; // 砖砌的、水泥抹的能往上加，铁皮和木板的只有一层
    e.blds.push(bx(x, z, A, D, f * 2.6, f > 2 ? 'slumflat' : 'shack', pick(r, solid ? ['brick', 'plaster', 'concrete_worn', 'brick'] as Layer[] : ['corrugated', 'corrugated', 'rust', 'bark', 'bark', 'plaster'] as Layer[]), solid ? jit(r, pick(r, t < .25 ? PAL.brick : PAL.old), .12) : jit(r, pick(r, t < .62 ? TIN : PLY), .18), { m: M.Box, tag: 'slum', roof: r() < .74 ? 'corrugated' : 'rust', rtint: shade(r, r() < .07 ? pick(r, TARP) : r() < .66 ? HOOD[Math.floor(clamp(noise2(x / 130, z / 130, 961) * .8 + .5, 0, .999) * HOOD.length)] : pick(r, TIN)), seed: Math.floor(r() * 65535), wear: .65 + r() * .35, green: .04 * r(), soot: r() * .25, lit: d > 60 ? .08 : .1 + .1 * r() } as Partial<Bld>, a)); return true; };
  const order = ways.map((w, i) => [w.hw + (i % 7) * .01, i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { const { p, hw } = ways[i]; let acc = r() * 3; for (let k = 0; k < p.length - 1; k++) { const a = p[k], b = p[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]); if (L < .5) continue;
      for (; acc < L; acc += 1.7) { const x = a[0] + (b[0] - a[0]) * acc / L, z = a[1] + (b[1] - a[1]) * acc / L; for (const e of [1, -1]) { if (r() > crowd(x, z, far(x, z))) continue; const big = hw > 1.6 ? 1 : .55, A = 2.6 + r() * (hw > 1.6 ? 7 : 5.8), D = 2 + r() * 1.5 + (hw > 1.6 ? r() * 1.2 : 0), g = hw + .3 + (r() < .25 ? r() * 1.4 : r() * .3) + D, y = w + (e > 0 ? 0 : Math.PI) + (r() - .5) * .16; put(x - Math.sin(w) * g * e, z + Math.cos(w) * g * e, y, A, D, big); } } acc -= L; } }
  // 第二、三排：贴着前面一排的后墙往里挤
  for (const [, i] of order) { const { p, hw } = ways[i]; let acc = r() * 3; for (let k = 0; k < p.length - 1; k++) { const a = p[k], b = p[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]); if (L < .5) continue; for (; acc < L; acc += 3.1) { const x = a[0] + (b[0] - a[0]) * acc / L, z = a[1] + (b[1] - a[1]) * acc / L; for (const e of [1, -1]) { if (r() > crowd(x, z, far(x, z)) * .92) continue; const A = 2.6 + r() * 5, D = 2 + r() * 1.7, y = w + (e > 0 ? 0 : Math.PI) + (r() - .5) * .3; for (let g = hw + 4 + D; g < hw + 17; g += 1.1) if (put(x - Math.sin(w) * g * e, z + Math.cos(w) * g * e, y, A, D, .6)) break; } } acc -= L; } }
  for (let x = X0; x < X1; x += 7) for (let z = Z0; z < Z1; z += 7) { const u = x + r() * 7, v = z + r() * 7; if (U.get(u, v)) continue; const d = far(u, v); if (r() > crowd(u, v, d) * 1.05 - .22) continue; const [k, l] = nearest(u, v, 30); if (k < 0) continue; put(u, v, pts[k * 4 + 2] + (r() < .5 ? 0 : 1.571) + (r() - .5) * .3, 2.4 + r() * 4, 2 + r() * 1.6, l < 12 ? .5 : .25); }
  e.pack();
  for (const [i, w] of ways.entries()) e.streets.push({ p: w.p, hw: w.hw, h0: 0, h1: 0, cls: w.hw > 2.2 && w.p.length > 14 ? RoadCls.Lane : RoadCls.Dirt, seed: 5000 + i, ruin: 0, lamps: false });

  // ── 地面 ──
  // 踩实的土、煤渣、烂泥、菜叶一片一片地叠着；场地外面也铺，盖住原来街坊的直边
  const blob = (x: number, z: number, R: number, k: number): P[] => Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.283, d = R * (.62 + .5 * r()) * (1 + .3 * Math.sin(a * 2 + k)); return [x + Math.cos(a) * d, z + Math.sin(a) * d] as P; }), mud = blend(MC.soil, MC.graphite, .42, .78), dust = blend(MC.soil, MC.sand, .42, .92), ash = blend(MC.asphalt, MC.soil, .35, .9), moss = blend(MC.olive, MC.soil, .55, .82), KIND: [RGB, number][] = [[mud, .5], [dust, .45], [ash, .42], [blend(MC.soil, MC.concrete, .5, .86), .4], [moss, .32]];
  for (let x = X0; x < X1; x += 42) for (let z = Z0; z < Z1; z += 42) { const u = x + r() * 42, v = z + r() * 42, d = far(u, v); if (off(u, v) < 4 || d > room(u, v) + 6 || o.keep(u, v)) continue; const edge = d > -50, R = edge ? 27 + r() * 18 : 15 + r() * r() * 34; if (edge) e.areas.push({ p: blob(u, v, R * 1.15, v), c: blend(MC.soil, MC.asphalt, .4, .95), a: .5 }); const [c, a] = KIND[Math.floor(clamp(noise2(u / 80, v / 80, 951) * .7 + .5 + (r() - .5) * .6, 0, .999) * 5)]; e.areas.push({ p: blob(u, v, R, u), c, a }); }

  // ── 臭水沟：巨壁排水口流出来的脏水，顺着低处往外淌，越走越散 ──
  for (let k = 0; k < 9; k++) { const w = o.wall, i = Math.floor(k * w.length / 9), a = w[i], b = w[(i + 1) % w.length], t = .3 + r() * .4; let x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); let nx = dz / L, nz = -dx / L; if (sdPoly(w, x + nx * 9, z + nz * 9) < 0) nx = -nx, nz = -nz; if (o.gates.some(g => Math.hypot(g.p[0] - x, g.p[1] - z) < 150) || o.keep(x + nx * 40, z + nz * 40)) continue; const line: P[] = [], a0 = Math.atan2(nz, nx), s = r() * 500; x += nx * 13; z += nz * 13; drain(S, x, z, a0, k); for (let d = 0; d < 260 && far(x, z) < 20; d += 6) { line.push([x, z]); const q = a0 + noise2(s + d / 60, s, 41) * 1.3; x += Math.cos(q) * 6; z += Math.sin(q) * 6; if (!d) continue; e.areas.push({ p: blob(x, z, 5.5 + r() * 3, d), c: mud, a: .55 }); } ditch(S, line, k); }

  // ── 巷口、空场上的东西 ──
  const spare = (R: number, n: number, want: (x: number, z: number) => boolean, f: (x: number, z: number, a: number, i: number) => void) => { for (let k = 0, i = 0; k < n * 60 && i < n; k++) { const x = X0 + r() * (X1 - X0), z = Z0 + r() * (Z1 - Z0); if (U.get(x, z) || !want(x, z) || U.hit(x, z, 1, 0, R, R)) continue; U.fill(x, z, 1, 0, R, R); f(x, z, r() * 6.283, i++); } };
  spare(5, 40, (x, z) => far(x, z) < 30, (x, z, a, i) => S.put(x, z, a, 5, 1, p => { pile(p, 3.2 + i % 4 * .5, 1.1 + i % 3 * .5, 'litter', jig(blend(MC.concrete, MC.soil, .5), .8), i); if (p.lod > 1) junk(p.at(1.5, 1), 2.6, i); }));
  spare(2, 34, () => true, (x, z, _a, i) => S.put(x, z, 0, 2, 1, p => cistern(p, i))); spare(1.8, 26, () => true, (x, z, a) => S.put(x, z, a, 2, 2, p => well(p)));
  spare(3, 60, (x, z) => far(x, z) > -70, (x, z, a, i) => S.put(x, z, a, 4, 1, p => tent(p, { w: 2.8 + i % 3 * .4, d: 3.6 + i % 2, c: jig(TARP[i % 5], .9), seed: i, lit: i % 4 ? 0 : .3 }))); spare(1.2, 70, () => true, (x, z, _a, i) => S.put(x, z, 0, 1.5, 2, p => fire(p, i % 3 === 0, i % 2 > 0, i))); spare(2.4, 90, () => true, (x, z, a, i) => S.put(x, z, a, 3, 2, p => laundry(p, 4 + i % 3, i)));
}
/** 墙根的排水口：半截水泥管，底下淌出一滩 */
function drain(S: Site, x: number, z: number, a: number, k: number) { S.put(x, z, a - 1.571, 6, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', jig(T.conc, .8), { seed: k, wear: 1, green: .3 }); m.box(-2.3, -1, 3, .35, 2.4, 6); m.box(2.3, -1, 3, .35, 2.4, 6); m.box(0, 2, 3, 2.6, 2.6, 6, { bottom: true }); }); }
/** 明沟：两边垒土埂，水面发黑，隔一段搭几块木板 */
function ditch(S: Site, l: P[], k: number) {
  for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], c = l[Math.min(l.length - 1, i + 2)], w = 1.5 - i / l.length * .8, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; S.put(x, z, 0, 5, 2, p => { const m = p.f(), dir = (u: P, v: P) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / L, (v[0] - u[0]) / L]; }, n0 = dir(i ? l[i - 1] : a, b), n1 = dir(a, c), at = (q: P, n: number[], o: number, y: number) => { const s = q[0] + n[0] * o - x, t = q[1] + n[1] * o - z; return [s, p.h(s, t) + y, t]; };
      m.mat('plain', 'mud', blend(MC.graphite, MC.soil, .35, .6), { seed: k, green: .1 }); m.quad([at(a, n0, -w, .05), at(b, n1, -w, .05), at(b, n1, w, .05), at(a, n0, w, .05)], [0, 1, 0], [[0, 0], [6, 0], [6, w * 2], [0, w * 2]]); m.mat('plain', 'dirt', blend(MC.soil, MC.concrete, .25, .8), { seed: k }); for (const e of [-1, 1]) { m.quad([at(a, n0, e * w, .04), at(b, n1, e * w, .04), at(b, n1, e * (w + .5), .4), at(a, n0, e * (w + .5), .4)], [0, 1, 0], [[0, 0], [6, 0], [6, .7], [0, .7]]); m.quad([at(a, n0, e * (w + .5), .4), at(b, n1, e * (w + .5), .4), at(b, n1, e * (w + 1.3), -.1), at(a, n0, e * (w + 1.3), -.1)], [0, 1, 0], [[0, 0], [6, 0], [6, 1], [0, 1]]); }
      if (i % 5 === 2 && p.lod > 1) { m.mat('plain', 'bark', T.plank, { seed: i, wear: .9 }); for (const o of [-.35, 0, .35]) { const g = (e: number) => { const q = at(a, n0, e * (w + 1), .5); return [q[0] + n0[1] * o, q[1], q[2] - n0[0] * o]; }; m.bar(g(-1), g(1), .3, .06); } } }); }
}
