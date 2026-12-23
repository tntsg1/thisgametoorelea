// 瑞谷市手工场地共用的构件：有真实窗洞和柱子的墙面、桁架、加固围墙、棚屋、购物车、死爪。单位米，按真人尺寸。
import { mix, noise2, rng } from '../../../../shared/noise.ts';
import type { RGB } from '../../city.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { Occ, Pen, Site, crater, T, jig, rod, ruin, type Era } from '../../north/kit.ts';
import { shrub, tree } from '../../roads.ts';
import type { Layer } from '../../styles.ts';
import { people as folk } from '../xizhou/folk.ts';
export { MC, Pen, Site, T, jig, mix, mx, noise2, rng, type Era, type Mesh, type P, type RGB };

/** 窗洞的样子 */
export const enum W { Wall = 0, Glass, Board, Hole, Lit, Shut }
export interface Front {
  /** 各层楼面标高，最后一项是屋面 */ y: number[]; /** 开间 */ bay: number; /** 窗台、窗顶离楼面多高；底层可以单独给 */ sill: number; head: number; sill0?: number; head0?: number;
  /** 柱宽、柱子凸出墙面多少、墙厚 */ pier: number; prj?: number; d?: number; /** 墙脚埋深 */ deep?: number;
  c: RGB; pc?: RGB; mat?: Layer; seed?: number; wear?: number; green?: number; /** 每层横带的熏黑程度 */ soot?: (k: number, u: number) => number;
  win: (i: number, k: number, n: number) => W; /** 窗洞后面多深处有内墙；0 表示里面另外画了 */ back?: number; /** 空窗洞里还留着窗框的比例，默认 .55 */ sash?: number;
}
/** 一面真实开窗的墙：横带、柱子、窗洞、玻璃或木板都是实体。从 a 走到 b，外侧在行进方向的左手（和 Mesh.wall 一致：a→b 向 +s 走时外侧是 −t） */
export function front(p: Pen, a: P, b: P, o: Front) {
  const m = p.f(), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / o.bay)), w = L / n, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = dz, nz = -dx, d = o.d ?? .4, K = o.y.length - 1, seed = o.seed ?? 1, mat = o.mat ?? 'concrete_worn', wear = o.wear ?? .85, green = o.green ?? .25, prj = o.prj ?? .25, deep = o.deep ?? 1.4;
  const at = (u: number, y: number, e: number) => [a[0] + dx * u + nx * e, y, a[1] + dz * u + nz * e], lo = (k: number) => o.y[k] + (k ? o.sill : o.sill0 ?? o.sill), hi = (k: number) => o.y[k] + (k ? o.head : o.head0 ?? o.head), slab = (u0: number, u1: number, y0: number, y1: number, e: number, h: number, bot = true) => { const q = at((u0 + u1) / 2, 0, e); m.frameBox(q[0], y0, q[2], dx, dz, (u1 - u0) / 2, y1 - y0, h, bot); };
  const paint = (c: RGB, s: number, k = 0, u = .5) => m.mat('plain', mat, c, { seed: seed + s, wear, green, soot: o.soot?.(k, u) ?? 0 });
  // 横带：下层窗顶到上层窗台。熏黑不均匀的话按六段画
  for (let k = 0; k <= K; k++) { const y0 = k ? hi(k - 1) : o.y[0] - deep, y1 = k < K ? lo(k) : o.y[K]; if (y1 - y0 < .05) continue; const S = o.soot && p.lod > 1 ? Math.min(n, 8) : 1; for (let j = 0; j < S; j++) { paint(jig(o.c, .97 + (k * 7 + j * 3) % 5 * .012), k * 3, k, (j + .5) / S); slab(L * j / S, L * (j + 1) / S, y0, y1, -d / 2, d / 2); } }
  // 柱子
  for (let i = 0; i <= n; i++) { if (p.lod < 2 && i % 2) continue; paint(o.pc ?? jig(o.c, 1.05), 40 + i % 9, 0, i / n); const u = Math.max(o.pier / 2, Math.min(L - o.pier / 2, i * w)); slab(u - o.pier / 2, u + o.pier / 2, o.y[0] - deep, o.y[K], (prj - d) / 2, (prj + d) / 2, false); }
  if (p.lod < 2) { m.mat('plain', 'concrete', T.glass, { wear: .4 }); const q = at(0, 0, -d * .8), r = at(L, 0, -d * .8); m.wall(q[0], q[2], r[0], r[2], o.y[0], o.y[K]); return; }
  for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) {
    const st = o.win(i, k, n), u0 = i * w + o.pier / 2, u1 = (i + 1) * w - o.pier / 2, y0 = lo(k), y1 = hi(k), r = rng(seed * 131 + k * 37 + i * 7), pane = (e: number, ya = y0, yb = y1, ua = u0, ub = u1) => { const A = at(ua, ya, e), B = at(ub, ya, e), C = at(ub, yb, e), D = at(ua, yb, e); m.quad([B, A, D, C], [nx, 0, nz], [[0, 0], [ub - ua, 0], [ub - ua, yb - ya], [0, yb - ya]], .9); };
    if (st === W.Wall) { paint(jig(o.c, .98), i + k * 5, k, i / n); slab(u0, u1, y0, y1, -d * .62, d * .3); continue; }
    if (st === W.Lit) m.mat('lamp', 'concrete', T.warm, { lit: .16 + r() * .2 }); else m.mat('plain', 'concrete', st === W.Hole ? T.dark : T.glass, { wear: .3, seed: i });
    if (st !== W.Hole || o.back) pane(st === W.Hole ? -d - (o.back ?? 2) : -d * .72); if (st === W.Hole && o.back) { m.mat('plain', 'concrete_worn', T.dark); pane(-d - .02, y0, y0 + .02); }
    if (st === W.Board || st === W.Shut) { const N = p.lod > 2 ? Math.max(3, Math.round((y1 - y0) / .3)) : 1; if (N === 1) { m.mat('plain', 'bark', jig(T.old, .8 + r() * .35), { seed: i, wear: .95 }); pane(-d * .3); } else for (let j = 0; j < N; j++) { if (r() < .06) continue; const y = y0 + (j + .5) * (y1 - y0) / N, t = (r() - .5) * .12; m.mat('plain', st === W.Shut ? 'corrugated' : 'bark', jig(st === W.Shut ? T.tin : T.old, .72 + r() * .5), { seed: i * 5 + j, wear: .95, green: .15 }); m.bar(at(u0 - .08, y - t, -d * .3 + r() * .03), at(u1 + .08, y + t, -d * .3 + r() * .03), .04, .26); } }
    if (p.lod > 2 && (st === W.Glass || st === W.Lit || r() < (o.sash ?? .55))) { m.mat('metal', 'rust', mx(T.steel, MC.rust, .3), { seed: i, wear: .9 }); const e = -d * .6; for (const v of u1 - u0 > 2.4 ? [.33, .67] : [.5]) m.bar(at(mix(u0, u1, v), y0, e), at(mix(u0, u1, v), y1, e), .06); m.bar(at(u0, mix(y0, y1, .68), e), at(u1, mix(y0, y1, .68), e), .05); }
  }
}
/** 平面桁架：上下弦加人字腹杆。g 是节间长，h 是高 */
export function truss(m: Mesh, lod: number, a: number[], b: number[], h: number, g: number, w: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(L / (lod > 2 ? g : lod > 1 ? g * 2 : g * 6))), at = (u: number, y: number) => [mix(a[0], b[0], u), mix(a[1], b[1], u) + y, mix(a[2], b[2], u)]; m.bar(at(0, 0), at(1, 0), w); m.bar(at(0, h), at(1, h), w); if (lod < 1) return;
  for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; m.bar(at(u, 0), at((u + v) / 2, h), w * .62); m.bar(at((u + v) / 2, h), at(v, 0), w * .62); if (lod > 2) m.bar(at(u, 0), at(u, h), w * .5); }
}
/** 一段爬满墙的藤：叶片贴着墙往上长，越高越稀。沿局部 s 方向，外侧是 −t */
export function ivy(p: Pen, L: number, H: number, n: number, seed: number, t = -.25) {
  if (!p.lf) return; const r = rng(seed * 57 + 3), near = p.lod > 2 && !p.m.far, N = near ? n : n * .11, big = near ? 1 : 2.5; for (let i = 0; i < N; i++) { const s = (r() - .5) * L, top = H * (.45 + .55 * (.5 + .5 * noise2(s / 2.6 + seed, seed * .7, 61))), y = top * r() ** .8, q = p.w(s, t - r() * .2); shrub(p.lf, q[0], p.y + y - .4, q[1], (.42 + r() * .5) * big, r, false); }
}
/** 加固过的围墙：下半是旧的混凝土墙，上半是钢条、木板和铁皮，里侧有斜撑。每 5 米一段；gone(s, t) 大于 r 的地方已经炸塌 */
export function patchWall(S: Site, pts: P[], h: number, seed: number, gone: (s: number, t: number) => number = () => 0) {
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 5)), w = Math.atan2(b[1] - a[1], b[0] - a[0]), l = L / n;
    for (let k = 0; k < n; k++) { const c: P = [mix(a[0], b[0], (k + .5) / n), mix(a[1], b[1], (k + .5) / n)], sd = seed * 97 + i * 41 + k, g = gone(c[0], c[1]); S.put(c[0], c[1], w, l / 2 + 1, 1, p => {
      const m = p.f(), r = rng(sd), lo = 2.1 + r() * .3, H = h * (.9 + r() * .2); if (g > .75) { m.mat('plain', 'rubble', T.conc, { seed: sd, wear: 1, green: .3 }); m.box(0, -.6, 0, l / 2, .15 + r() * .5, .3); return; }
      m.mat('plain', 'concrete_worn', jig(T.conc, .86 + r() * .16), { seed: sd, wear: .95, green: .3, soot: g * .7 }); m.box(0, -1, 0, l / 2, lo * (g > .4 ? .55 : 1), .12); if (g > .4) return;
      if (p.lod < 3) { for (let i = 0; i < (p.lod > 1 ? 3 : 1); i++) { const n = p.lod > 1 ? 3 : 1, w = l / n, tin = r() < .4, z = -.02 - i * .01; m.mat('plain', tin ? 'corrugated' : 'bark', jig(tin ? mx(T.tin, MC.rust, r() * .6) : T.old, .72 + r() * .35), { seed: sd + i, wear: 1 }); const s0 = -l / 2 + i * w, y1 = H - r() * .5; for (const f of [-1, 1]) m.quad([[s0, lo - .1, z], [s0 + w, lo - .1, z], [s0 + w, y1, z], [s0, y1, z]], [0, 0, f], [[0, 0], [w, 0], [w, 1.4], [0, 1.4]]); } return; }
      m.mat('metal', 'rust', T.rust, { seed: sd, wear: 1 }); for (const s of [-l / 2, -l / 6, l / 6]) m.bar([s, lo - 1, .16], [s + (r() - .5) * .1, H + .35 + r() * .3, .16], .08); for (const y of [lo + .3, H - .4]) m.bar([-l / 2, y, .2], [l / 2, y + (r() - .5) * .1, .2], .06);
      let s = -l / 2; while (s < l / 2 - .1) { const tin = r() < .3, e = Math.min(l / 2, s + (tin ? .9 + r() * .5 : .2 + r() * .1)), y0 = lo - .1 - r() * .5, y1 = H - r() * (tin ? .3 : .75); if (r() > .04) { m.mat('plain', tin ? 'corrugated' : 'bark', jig(tin ? mx(T.tin, MC.rust, r() * .7) : T.old, .7 + r() * .45), { seed: sd + (s * 9 | 0), wear: 1, green: .12 }); if (p.lod > 2 || tin) m.box((s + e) / 2, y0, -.02 - r() * .03, (e - s) / 2 - .012, y1, .02); else { const q = (e - s) / 2; for (const f of [-1, 1]) m.quad([[(s + e) / 2 - q, y0, f * .02], [(s + e) / 2 + q, y0, f * .02], [(s + e) / 2 + q, y1, f * .02], [(s + e) / 2 - q, y1, f * .02]], [0, 0, f], [[0, 0], [.3, 0], [.3, 2], [0, 2]]); } } s = e; }
      if (k % 2) { m.mat('plain', 'bark', T.old, { wear: .9 }); m.bar([0, .1, 2.1], [0, H - .5, .2], .14); }
    }); } }
}
/** 住人的小棚子：木板、铁皮、旧门板拼的，高低深浅各不相同。门朝 −t。old 0–1 是荒废的程度 */
export function hovel(p: Pen, a: number, b: number, seed: number, old = 0, lit = 0) {
  const m = p.f(), r = rng(seed * 79 + 5), H = 1.95 + r() * .55, H2 = H + .25 + r() * .4, tin = r() < .5, C = [T.tin, T.rust, mx(T.blue, MC.concrete, .45, .85), T.plank, T.old, mx(MC.canvas, MC.concrete, .4), mx(T.olive, MC.concrete, .55)], c = jig(tin ? mx(C[seed % 3], MC.rust, r() * .4) : C[3 + seed % 4], .7 + r() * .35), lay: Layer = tin ? 'corrugated' : 'bark', o = { seed, wear: .9, green: old * .4 };
  if (old > .5 && r() < old - .35) { m.mat('plain', lay, jig(c, .75), o); m.quad([[-a, .15, -b], [a, .3, -b], [a * .9, .1, b], [-a, .75, b]], [0, 1, 0], [[0, 0], [3, 0], [3, 3], [0, 3]]); for (let i = 0; i < 4; i++) m.bar([-a + r() * 2 * a, .1, -b + r() * b], [-a + r() * 2 * a, .2 + r() * .9, r() * b], .1); return; }
  m.mat('plain', lay, c, o); const wall = (s0: number, t0: number, s1: number, t1: number, y0: number, y1: number) => { const A = [s0, 0, t0], B = [s1, 0, t1], N = [t1 - t0, 0, s0 - s1], l = Math.hypot(N[0], N[2]), k = [N[0] / l, 0, N[2] / l]; m.quad([B, A, [s0, y0, t0], [s1, y1, t1]], k, [[0, 0], [l, 0], [l, y0], [0, y1]], .9); };
  wall(-a, -b, a, -b, H2, H2); wall(a, -b, a, b, H2, H); wall(a, b, -a, b, H, H); wall(-a, b, -a, -b, H, H2);
  const R = jig(r() < .7 ? mx(T.tin, MC.rust, r() * .8) : mx(T.tarp, MC.concrete, .45), .7 + r() * .4), q = [[-a - .2, H2 + .04, -b - .35], [a + .2, H2 + .04, -b - .35], [a + .2, H + .02, b + .15], [-a - .2, H + .02, b + .15]]; m.mat('plain', 'corrugated', R, { seed: seed + 3, wear: 1, green: old * .3 }); m.quad(q, [0, .97, .2], [[0, 0], [a * 2, 0], [a * 2, b * 2], [0, b * 2]]); m.quad(q.map(v => [v[0], v[1] - .04, v[2]]), [0, -.97, -.2], [[0, 0], [a * 2, 0], [a * 2, b * 2], [0, b * 2]], .5); if (p.lod < 3) { m.mat('plain', 'plaster', T.dark); m.quad([[a * .5, 0, -b - .02], [-a * .1, 0, -b - .02], [-a * .1, 1.75, -b - .02], [a * .5, 1.75, -b - .02]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]); return; }
  // 门：挂布帘或木门；小窗；屋顶压着的砖和轮胎；烟囱
  const ds = (r() - .5) * a, cur = r() < .55; m.mat('plain', 'plaster', cur ? jig(C[(seed * 3) % 7], .9) : T.dark, { seed, wear: .6 }); m.quad([[ds + .42, .05, -b - .03], [ds - .42, .05, -b - .03], [ds - .42, 1.85, -b - .03], [ds + .42, 1.85, -b - .03]], [0, 0, -1], [[0, 0], [1, 0], [1, 2], [0, 2]]); if (!cur) { m.mat('plain', 'bark', T.old, o); m.box(ds + .75, .02, -b - .28, .4, 1.8, .03); }
  if (a > 1.35) { const ws = ds > 0 ? -a * .55 : a * .55; if (lit) m.mat('lamp', 'concrete', T.warm, { lit: lit * .4 }); else m.mat('plain', 'concrete', T.glass, { wear: .4 }); m.box(ws, 1.05, -b - .02, .28, 1.5, .03); m.mat('plain', 'bark', T.old); for (const y of [1.02, 1.5]) m.box(ws, y, -b - .04, .34, y + .06, .03); }
  m.mat('plain', 'bark', T.old, { wear: .9 }); for (const e of [-1, 1]) m.bar([e * (a + .02), 0, -b - .02], [e * (a + .02), H2, -b - .02], .09); m.mat('plain', 'asphalt', T.tire, { seed }); for (let i = 0; i < 2; i++) { const s = (r() - .5) * a * 1.4, t = (r() - .5) * b, y = mix(H2, H, (t + b) / (2 * b)) + .04; if (r() < .5) m.tube(s, y, t, .3, y + .16, .3, 9); else m.box(s, y, t, .12, y + .1, .22); }
  if (r() < .35) { m.mat('metal', 'rust', T.iron, { wear: 1 }); m.tube(a * .7, H, b * .5, .07, H + 1.2, .07, 6); m.tube(a * .7, H + 1.25, b * .5, .13, H + 1.36, .02, 6); }
}
/** 超市的购物车：细铁条焊的篮子、把手、四个轮子。tip 为真时倒在地上 */
export function trolley(p: Pen, tip = false, seed = 1) {
  const m = p.f(), c = mx(T.steel, MC.rust, .25 + (seed * 37 % 11) / 18); if (tip) m.frame(p.x, p.y + .3, p.z, Math.cos(p.a), Math.sin(p.a), 1.45, p.a + 1.57); m.mat('metal', 'rust', c, { seed, wear: 1 });
  const R = (y: number, a: number, b: number, s = 0): number[][] => [[s - a, y, -b], [s + a, y, -b], [s + a, y, b], [s - a, y, b]], lo = R(.48, .36, .2, .04), hi = R(.98, .46, .28); if (p.lod < 3) { m.box(.02, .48, 0, .42, .98, .25); return; }
  for (const q of [lo, hi, R(.73, .41, .24, .02)]) for (let i = 0; i < 4; i++) m.bar(q[i], q[(i + 1) % 4], .02); for (let i = 0; i < 4; i++) { m.bar(lo[i], hi[i], .022); const j = (i + 1) % 4; for (const u of i % 2 ? [.33, .67] : [.2, .4, .6, .8]) rod(m, lo[i].map((v, k) => mix(v, lo[j][k], u)), hi[i].map((v, k) => mix(v, hi[j][k], u)), .012); } for (const t of [-.14, 0, .14]) rod(m, [-.32, .48, t], [.4, .48, t], .012);
  m.bar([-.46, .98, -.28], [-.62, 1.05, -.27], .025); m.bar([-.46, .98, .28], [-.62, 1.05, .27], .025); m.mat('plain', 'plaster', seed % 2 ? T.red : T.blue, { wear: .9 }); m.bar([-.62, 1.05, -.3], [-.62, 1.05, .3], .035); m.mat('metal', 'rust', c, { wear: 1 }); for (const e of [-1, 1]) { m.bar([-.34, .48, e * .2], [-.4, .14, e * .24], .025); m.bar([-.4, .14, e * .24], [.38, .14, e * .18], .025); } m.mat('plain', 'asphalt', T.tire); for (const [s, t] of [[-.4, .24], [-.4, -.24], [.38, .18], [.38, -.18]]) m.limb([[s, .065, t - .015], [s, .065, t + .015]], [.065, .065], 7, true);
}
/** 死爪：站起来近六米，墨绿色鳞片（384）。蜷着睡或者死了摊在地上，k 是大小。头朝 +s */
export function claw(p: Pen, o: { k?: number; dead?: boolean; seed?: number; headless?: boolean } = {}) {
  const m = p.f(), { k = 1, dead, seed = 1 } = o, near = p.lod > 2, n = near ? 9 : 5, V = (v: number[][]) => v.map(q => q.map(x => x * k)), G: RGB = jig(mx(MC.olive, MC.graphite, .5), .82), B: RGB = mx(G, MC.sand, .28), H: RGB = mx(MC.sand, MC.graphite, .45, .8), body = (c: RGB, pts: number[][], rad: number[], q = n) => { m.mat('plain', 'rock_mossy', c, { seed, wear: .5 }); m.limb(V(pts), rad.map(x => x * k), q, true); };
  const f = dead ? 1 : 0, sp = dead ? [[-1.9, .55, .1], [-1.1, .75, 0], [0, .85, 0], [1, .8, .1], [1.7, .62, .25], [2.3, .5, .4]] : [[-1.5, .7, .9], [-1.2, .95, .1], [-.3, 1.15, -.45], [.7, 1.05, -.35], [1.4, .8, .15], [1.7, .55, .85]]; body(G, sp, [.42, .68, .88, .86, .52, .34]);
  body(G, dead ? [[-1.7, .5, .1], [-2.8, .35, .3], [-3.9, .2, .9], [-4.7, .1, 1.7]] : [[-1.4, .6, .8], [-1.5, .4, 1.9], [-.5, .26, 2.7], [.8, .15, 2.8]], [.44, .3, .17, .04]);
  if (!o.headless) { const h = dead ? [2.3, .5, .4] : [1.7, .5, .85], a = dead ? .25 : 1.9, c = Math.cos(a), s = Math.sin(a), at = (u: number, y: number, v = 0) => [h[0] + c * u - s * v, h[1] + y, h[2] + s * u + c * v]; body(G, [at(-.1, 0), at(.35, .05), at(.8, -.04), at(1.12, -.12)], [.34, .4, .28, .14]); body(B, [at(.3, -.24), at(.95, -.28)], [.24, .13]); for (const e of [-1, 1]) body(H, [at(.12, .22, e * .24), at(-.2, .55, e * .5), at(-.5, .62, e * .52), at(-.72, .92, e * .46)], [.12, .1, .07, .015], near ? 6 : 4); }
  // 腿和爪
  for (const e of [-1, 1]) { const arm = dead ? [[1, .7, e * .7], [1.35 + e * .2, .4, e * 1.6], [2 - e * .3, .16, e * 2.2]] : [[.8, .8, e * .7 - .2], [1.6, .35, e * .9], [2.1, .2, e * .4 + .3]], leg = dead ? [[-1.2, .65, e * .6], [-1.4 - e * .3, .42, e * 1.6], [-2.4, .2, e * 1.9]] : [[-1, .8, e * .75], [-.1, .5, e * 1.35], [-.9, .2, e * 1.7]]; body(G, arm, [.34, .22, .16]); body(G, leg, [.48, .32, .17]); if (near) for (const [q, l] of [[arm, .75], [leg, .45]] as [number[][], number][]) { const z = q[2], y = q[1], a = Math.atan2(z[2] - y[2], z[0] - y[0]); for (const u of [-.4, 0, .4]) body(H, [z, [z[0] + Math.cos(a + u) * l * .6, z[1] + .06, z[2] + Math.sin(a + u) * l * .6], [z[0] + Math.cos(a + u) * l, .03, z[2] + Math.sin(a + u) * l]], [.08, .06, .01], 5); } }
  if (near) for (let i = 1; i < sp.length - 1; i++) { const q = sp[i]; m.mat('plain', 'rock_mossy', H, { seed: i, wear: .5 }); m.tube(q[0] * k, (q[1] + .6 - .2 * f) * k, q[2] * k, .12 * k, (q[1] + 1.05 - .25 * f) * k, .01, 5, false); }
}
/** 屋面上的零碎：楼梯间小屋、水箱、通风口、天线、长出来的草 */
export function roofBits(p: Pen, L: number, D: number, seed: number, wild = .5) {
  const m = p.f(), r = rng(seed * 83 + 1); if (p.lod < 1) return; m.mat('plain', 'concrete_worn', jig(T.conc, .95), { seed, wear: .95, green: .35 }); const h = -L * .3 + r() * L * .2; m.box(h, 0, 0, 2.2, 2.6, 1.7); m.box(h, 2.6, 0, 2.5, 2.8, 2, { bottom: true }); m.mat('plain', 'bark', T.dark); m.box(h + 2.22, 0, .2, .02, 2, .45);
  for (let i = 0; i < L / 14; i++) { const s = (r() - .5) * L * .9, t = (r() - .5) * D * .5, k = r(); if (Math.abs(s - h) < 5) continue; if (k < .3) { m.mat('metal', 'rust', mx(T.tin, MC.rust, .2 + r() * .5), { seed: i, wear: 1 }); for (const e of [-.6, .6]) m.box(s + e, 0, t, .08, .7, .7); m.tube(s, .7, t, .95, 2.3, .95, p.lod > 2 ? 12 : 6); } else { m.mat('metal', 'rust', mx(T.steel, MC.rust, .4), { seed: i, wear: 1 }); m.box(s, 0, t, .5, .6 + r() * .5, .5); if (k > .8) m.bar([s, 1, t], [s + .3, 4 + r() * 2, t], .06); } }
  if (p.lf) for (let i = 0; i < L * wild * (p.lod > 2 ? 1.2 : .2); i++) { const q = p.w((r() - .5) * L, (r() - .5) * D); shrub(p.lf, q[0], p.y - .1, q[1], .3 + r() * .5, r, r() < .7); }
}
/** 一排书架：铝合金框、层板、一格格的书。full 是还剩多少书 */
export function shelf(m: Mesh, lod: number, s: number, y: number, t: number, L: number, full: number, seed: number, back = 1) {
  const r = rng(seed * 31 + 7); m.mat('metal', 'rust', mx(MC.alloy, MC.ceramic, .3), { seed, wear: .4 }); if (lod < 3) { m.box(s, y, t, L / 2, y + 2.1, .22); return; } for (let i = 0; i <= Math.round(L / 1.2); i++) m.box(s - L / 2 + i * 1.2, y, t, .025, y + 2.15, .2); for (let k = 0; k < 6; k++) m.box(s, y + .1 + k * .38, t, L / 2, y + .13 + k * .38, .2, { bottom: true }); const C = [T.red, T.blue, T.khaki, T.white, T.olive, T.plank, MC.graphite];
  for (let k = 0; k < 5; k++) for (let u = -L / 2 + .05; u < L / 2 - .1;) { const w = .16 + r() * .34; if (r() < full) { m.mat('plain', 'plaster', jig(C[r() * 7 | 0], .55 + r() * .4), { seed: r() * 99 | 0, wear: .7 }); m.box(s + u + w / 2, y + .13 + k * .38, t + back * .02, w / 2 - .01, y + .33 + k * .38 + r() * .1, .13); } u += w; }
}

/** 屋面防水层：一条条旧油毡、补过的块、积水和苔，边缘不规则。不画的话大屋面是一整张白纸。(s0,t0)-(s1,t1) 是屋面，skip 是天井和小屋 */
export function roofSkin(p: Pen, s0: number, t0: number, s1: number, t1: number, seed: number, skip: (s: number, t: number, r: number) => boolean = () => false) {
  if (p.lod < 1) return; const m = p.f(), r = rng(seed * 191 + 7), W = s1 - s0, D = t1 - t0, C: RGB[] = [mx(MC.concrete, MC.graphite, .55, .8), mx(MC.asphalt, MC.concrete, .35), mx(MC.concrete, MC.rust, .22, .72), mx(MC.concrete, MC.soil, .5, .8), mx(MC.asphalt, MC.graphite, .2)];
  const cap = (s: number, t: number, a: number, b: number, c: RGB, y: number, round: boolean, sd: number, g: number) => { if (s - a < s0 || s + a > s1 || t - b < t0 || t + b > t1 || skip(s, t, Math.max(a, b))) return; m.mat('plain', 'concrete_worn', c, { seed: sd, wear: 1, green: g }); if (!round) { m.poly([[s - a, y, t - b], [s - a, y, t + b], [s + a, y, t + b], [s + a, y, t - b]], [0, 1, 0]); return; } const n = p.lod > 1 ? 13 : 8, q = Array.from({ length: n }, (_, i) => { const w = -i / n * 6.28318, k = 1 + .34 * noise2(Math.cos(w) * 1.7 + sd, Math.sin(w) * 1.7, 97); return [s + Math.cos(w) * a * k * .85, y, t + Math.sin(w) * b * k * .85]; }); m.poly(q, [0, 1, 0]); };
  // 油毡：一米宽一条，成片铺，颜色一批一批不同
  const w = p.lod > 1 ? 2.4 : 6; for (let s = s0 + w; s < s1 - w; s += w * 2) for (let t = t0; t < t1;) { const l = 3 + r() * 9; if (noise2(s / 17 + seed, t / 13, 98) > -.12) cap(s, t + l, w * .97, l * .98, jig(C[Math.floor((noise2(s / 26, t / 21 + seed, 99) + 1) * 2.4) % 5], .86 + r() * .26), .02, false, seed + (s | 0), .25); t += l * 2; }
  // 积水、苔、灰
  const n = W * D / (p.lod > 1 ? 70 : 240); for (let i = 0; i < n; i++) { const a = 1 + r() * r() * 6, k = r(); cap(s0 + r() * W, t0 + r() * D, a, a * (.4 + r() * .7), k < .3 ? mx(MC.graphite, MC.olive, .3, .62) : k < .66 ? mx(MC.olive, MC.soil, .35, .62) : mx(MC.concrete, MC.soil, .55, .66), .034 + (i % 7) * .003, true, i + seed, .7); }
}

/** 折线到点的距离 */
export const toLine = (l: P[], s: number, t: number) => { let d = 1e9; for (let i = 0; i < l.length - 1; i++) { const a = l[i], x = l[i + 1][0] - a[0], z = l[i + 1][1] - a[1], k = Math.max(0, Math.min(1, ((s - a[0]) * x + (t - a[1]) * z) / (x * x + z * z || 1))); d = Math.min(d, Math.hypot(s - a[0] - x * k, t - a[1] - z * k)); } return d; };
/** 折线往一侧平移 d 米 */
export const offset = (l: P[], d: number): P[] => l.map((v, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [v[0] - (b[1] - a[1]) / L * d, v[1] + (b[0] - a[0]) / L * d]; });
/** 场地里把穿过去的街重新描一遍：路面、两边的人行道。街道本身由引擎画，院地的色块会盖住它的远景 */
export function lane(S: Site, l: P[], hw: number, walk = 3.6) { const q = (d: number, e: number): P[] => [...offset(l, d), ...offset(l, e).reverse()]; if (walk > 0) S.area(q(-hw - walk, hw + walk), mx(MC.concrete, MC.graphite, .2, .84), .95); S.area(q(-hw, hw), mx(MC.asphalt, MC.concrete, .22), .97); }
/** 荒了两百年的院地：土里露着旧铺装、碎砖、墙基，草从缝里长到成片，灌木和自己长出来的树。clear 小于 0 的地方不放 */
export function overgrown(S: Site, occ: Occ, a: number, b: number, seed: number, green: number, clear: (s: number, t: number) => number = () => 99) {
  const r = rng(seed * 811 + 5), A = a * b * 4, C: RGB[] = [mx(T.grass, T.dirt, .25), T.grass, mx(MC.straw, MC.soil, .4, .8), mx(T.dirt, MC.graphite, .2), mx(MC.rust, MC.concrete, .6, .7), mx(MC.concrete, MC.soil, .3, .85)];
  for (let i = 0; i < A / 190; i++) { const s = (r() * 2 - 1) * a, t = (r() * 2 - 1) * b, R = 3 + r() * r() * 13, k = r(); if (clear(s, t) < R * .3) continue; S.spot(s, t, R, k < green ? C[r() * 3 | 0] : C[3 + (r() * 3 | 0)], .3 + r() * .35, .55, i + seed, .45 + r() * .55); }
  for (let i = 0; i < A / 900; i++) { const s = (r() * 2 - 1) * a * .95, t = (r() * 2 - 1) * b * .95, u = 2.5 + r() * 6, v = 2 + r() * 4, w = r() < .7 ? 0 : r() * 1.5, c = Math.cos(w), d = Math.sin(w); if (clear(s, t) < 5) continue; S.area(([[-u, -v], [u, -v], [u, v], [-u, v]] as P[]).map(([x, z]) => [s + x * c - z * d, t + x * d + z * c]), jig(r() < .5 ? mx(T.conc, MC.soil, .3) : mx(MC.asphalt, MC.concrete, .4), .6 + r() * .22), .5); }
  for (let i = 0; i < A / 260 * (.4 + green); i++) { const s = (r() * 2 - 1) * a, t = (r() * 2 - 1) * b, R = .8 + r() * r() * 3.4; if (clear(s, t) < R * .6 || !occ.free(s, t, R * .5)) continue; bushes(S, s, t, R, 7 + R * 7 | 0, i + seed, .6, .7 + r() * .6); }
  const tr: [number, number, number][] = []; for (let i = 0; i < A / 620 * green; i++) { const s = (r() * 2 - 1) * a, t = (r() * 2 - 1) * b; if (clear(s, t) < 2.4 || !occ.free(s, t, 2.4)) continue; occ.add(s, t, 1.6); tr.push([s, t, 5 + r() * r() * 10]); } trees(S, tr, seed);
}
/** 沿街两边一栋挨一栋地排旧楼：开间、层数、进退、隔断都不同；off 返回 true 的地方空着 */
export function rowsAlong(S: Site, occ: Occ, l: P[], hw: number, seed: number, o: { sides?: number[]; fl?: [number, number]; kinds?: ('shop' | 'flat' | 'office' | 'house')[]; skip?: (s: number, t: number) => boolean; look?: (s: number, t: number, i: number) => Partial<import('../../city.ts').Bld>; gap?: number } = {}) {
  const r = rng(seed * 677 + 3), [f0, f1] = o.fl ?? [2, 5], kinds = o.kinds ?? ['shop', 'shop', 'flat']; let n = 0; for (const e of o.sides ?? [-1, 1]) for (let i = 0; i < l.length - 1; i++) { const p = l[i], q = l[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, w = Math.atan2(uz, ux); for (let u = 2 + r() * 3; u < L - 5;) { const a = 5 + r() * 7, b = 5.6 + r() * 4, d = e * (hw + 4.2 + b + r() * 1.4), s = p[0] + ux * (u + a) - uz * d, t = p[1] + uz * (u + a) + ux * d; u += a * 2 + (r() < (o.gap ?? .2) ? 3 + r() * 7 : .15); if (u > L + 3 || o.skip?.(s, t) || toLine(l, s, t) < hw + b * .9 + 2) continue; let ok = true; for (const v of [-a * .7, 0, a * .7]) if (!occ.free(s + ux * v, t + uz * v, b * .8)) ok = false; if (!ok) continue; const add: P[] = []; for (let v = -a + b * .6; v <= a - b * .5 + .1; v += b) add.push([s + ux * v, t + uz * v]); ruin(S, s, t, a, b, f0 + Math.floor(r() * (f1 - f0 + 1)), kinds[r() * kinds.length | 0], seed * 31 + n++, w + (e > 0 ? Math.PI : 0), { green: .25 + r() * .45, ...o.look?.(s, t, n) }); for (const v of add) occ.add(v[0], v[1], b * .98); } }
}

/** 一丛灌木和草。近处一棵棵画，两百米以外换成少而大的几片 */
export function bushes(S: Site, s: number, t: number, R: number, n: number, seed = 1, grass = .5, size = 1) { S.put(s, t, 0, R + 1, 2, p => { if (!p.lf) return; const r = rng(seed * 37 + 11), near = p.lod > 2 && !p.m.far, N = near ? n : Math.max(2, n * .26), big = near ? 1 : 1.7; for (let i = 0; i < N; i++) { const a = r() * 6.283, d = R * Math.sqrt(r()), q = p.w(Math.cos(a) * d, Math.sin(a) * d), g = r() < grass; const z = (g ? .5 + r() * .5 : .8 + r() * 1.1) * size * big, y = p.gy(q[0], q[1]); if (g || !near) { shrub(p.lf, q[0], y, q[1], z, r, g); continue; }
    for (let j = 0; j < 4; j++) { const w = j * 2.1 + r(), e = j ? z * (.3 + r() * .25) : 0; leafy(p.lf, q[0] + Math.cos(w) * e, y + (j ? r() * z * .3 : z * .35), q[1] + Math.sin(w) * e, z * (.42 + r() * .16), r, 5); } } }); } // 近处一丛分成几小团，叶片才不会比巴掌大几倍
/** 人群：近处用细的，两百多米外只有几个像素，换成两截方块 */
export const people: typeof folk = (S, groups, seed) => folk(Object.create(S, { put: { value: (s: number, t: number, da: number, r: number, min: number, make: (p: Pen) => void) => S.put(s, t, da, r, min, p => { if (p.lod > 2) return make(p); const m = p.f(), k = Math.abs(Math.round(s * 13 + t * 7)) % 5; m.mat('plain', 'concrete', mx(MC.graphite, MC.soil, k * .2), { wear: .4 }); m.box(0, 0, 0, .15, .85, .13); m.mat('plain', 'concrete', [T.khaki, T.olive, T.bag, MC.graphite, T.plank][k], { wear: .4 }); m.box(0, .85, 0, .2, 1.7, .14); }) } }) as Site, groups, seed);
/** 山里的大树：一根粗干分几枝，枝头是几十团小叶丛。城里的树模型放大到这么高，叶片会大得离谱，只给远处用 */
export const trees = (S: Site, pts: [number, number, number][], seed = 1) => pts.forEach(([s, t, h], i) => S.put(s, t, 0, h * .5, 1, p => {
  const r = rng(seed * 193 + i * 7 + 1); if (p.lod < 3 || !p.lf) return tree(p.m, p.lf, p.x, p.y, p.z, h, r, p.lod); const m = p.f(), k = h / 20, lean = (r() - .5) * 2 * k, y1 = h * (.34 + r() * .1), top = [lean, y1, lean * .4]; m.mat('plain', 'bark', mx(MC.soil, MC.graphite, .3 + r() * .3), { seed: i, wear: .9, green: .3 }); m.limb([[0, -.5, 0], [0, .5, 0], [lean * .5, y1 * .5, 0], top], [.95 * k, .62 * k, .46 * k, .4 * k], 10);
  const B = 5 + (r() * 3 | 0), far = p.m.far; for (let b = 0; b < B; b++) { const w = b / B * 6.283 + r() * .7, up = b === 0 ? .92 : .5 + r() * .32, d = (b === 0 ? .06 : .2 + r() * .16) * h, e = [lean + Math.cos(w) * d, h * up, lean * .4 + Math.sin(w) * d]; m.mat('plain', 'bark', mx(MC.soil, MC.graphite, .4), { seed: b, wear: .9 }); m.limb([top, [mix(top[0], e[0], .55), mix(top[1], e[1], .42), mix(top[2], e[2], .55)], e], [.3 * k, .2 * k, .07 * k], 6);
    const n = far ? 3 : h > 13 ? 12 : 8, R = h * (.13 + r() * .05); for (let j = 0; j < n; j++) { const a = r() * 6.283, y = (r() - .45) * 1.3, q = R * Math.sqrt(Math.max(.1, 1 - y * y * .6)) * (.45 + .6 * r()), c = p.w(e[0] + Math.cos(a) * q, e[2] + Math.sin(a) * q); leafy(p.lf, c[0], p.y + e[1] + y * R - R * .4, c[1], (far ? 2.2 : 1.3) * (.8 + r() * .5) * Math.sqrt(k), r); } }
}));
/** 战壕：隔十来米折一下，两侧是翻上来的土埂，沟壁有木板。old 是荒了一两年的样子：土埂塌矮，长满草，木板缺一截少一截 */
export function ditch(S: Site, pts: P[], seed = 1, old = false) {
  const q: P[] = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 9)); for (let k = 1; k <= n; k++) { const e = k === n ? 0 : (k % 2 ? 1 : -1) * (.7 + 1.1 * Math.abs(noise2(k * 1.7, seed + i, 6))); q.push([mix(a[0], b[0], k / n) - (b[1] - a[1]) / L * e, mix(a[1], b[1], k / n) + (b[0] - a[0]) / L * e]); } }
  for (let i = 0; i < q.length - 1; i++) { const [a, b] = [q[i], q[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) + .5, w = Math.atan2(b[1] - a[1], b[0] - a[0]); S.put((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, w, L / 2 + 2, 1, p => {
    const m = p.f(), r = rng(seed * 71 + i), n = p.lod > 2 ? Math.max(2, Math.round(L / 1.8)) : 2, at = (s: number, t: number, y: number) => [s, p.h(s, t) + y, t], up = (k: number) => old ? k * .62 : k, H = (e: number, j: number) => up(.62 + .42 * noise2((i * n + j) * .55 * (3 / n), seed * 3 + e, 5)), W = (e: number, j: number) => (old ? 2.7 : 2.3) + .7 * noise2((i * n + j) * .7, seed * 5 + e, 8);
    for (const e of [-1, 1]) for (let j = 0; j < n; j++) { const s0 = -L / 2 + L * j / n, s1 = s0 + L / n + .02, h0 = H(e, j), h1 = H(e, j + 1), A = e * (old ? .85 : .72), B = e * 1.3, g = old ? .3 + .4 * noise2((i * n + j) * .8, seed + e, 9) : 0; m.mat('plain', g > .42 ? 'grass' : 'dirt', jig(mx(mx(T.dirt, MC.soil, .35), mx(MC.olive, MC.straw, .35), g * 1.2), .88 + .24 * r()), { seed: j, wear: .7, green: g });
      hill(m, [at(s0, A, h0 * .72), at(s1, A, h1 * .72), at(s1, B, h1), at(s0, B, h0)], e, .2); hill(m, [at(s0, B, h0), at(s1, B, h1), at(s1, e * W(e, j + 1), -.06), at(s0, e * W(e, j), -.06)], e, .45); if (!old || r() < .55) { m.mat('plain', 'bark', old ? T.old : T.plank, { seed: j, wear: .9, green: old ? .3 : 0 }); hill(m, [at(s0, A, -.02), at(s1, A, -.02), at(s1, A, h1 * .72), at(s0, A, h0 * .72)], -e, 20); } }
    m.mat('plain', 'mud', old ? mx(T.dark, MC.olive, .25) : T.dark, { wear: .3 }); hill(m, [at(-L / 2, -.86, .05), at(L / 2, -.86, .05), at(L / 2, .86, .05), at(-L / 2, .86, .05)], 1, 0); if (p.lod > 2) { for (let s = -L / 2 + .5; s < L / 2; s += 1.7) for (const e of [-1, 1]) if (!old || r() < .5) { m.mat('plain', 'bark', old ? T.old : T.plank, { seed: i }); m.bar(at(s, e * .68, 0), at(s + (old ? (r() - .5) * .4 : 0), e * .68, up(.75) + .1), .09); } if (!old && i % 2) { m.mat('plain', 'bark', T.plank, { seed: i }); hill(m, [at(-L * .3, -.4, .09), at(L * .3, -.4, .09), at(L * .3, .4, .09), at(-L * .3, .4, .09)], 1, 0); } }
    if (old && p.lf && p.lod > 2) for (let k = 0; k < L * 1.3; k++) { const s = (r() - .5) * L, e = r() < .5 ? -1 : 1, t = e * (.9 + r() * 1.9), c = p.w(s, t); shrub(p.lf, c[0], p.gy(c[0], c[1]) + .1, c[1], .28 + r() * .5, r, r() < .82); } }); }
}
/** 一块斜面：法线朝上、向 e 那一侧偏 k */
function hill(m: Mesh, p: number[][], e: number, k: number) { const l = Math.hypot(1, k), n = [0, 1 / l, e * k / l]; let y = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; y += (a[2] - b[2]) * (a[0] + b[0]); } let z = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; z += (a[0] - b[0]) * (a[1] + b[1]); } m.poly(y * n[1] + z * n[2] < 0 ? p.slice().reverse() : p, n); }
/** 弹坑：打完那几章是新翻的焦土；old 是过了一两年，坑沿塌平长满草，只有坑底和坡上几道冲沟还露着土 */
export function hole(S: Site, s: number, t: number, R: number, seed: number, old: boolean, fresh = .85) {
  if (!old) return crater(S, s, t, R, seed, fresh); S.spot(s, t, R * .8, jig(mx(T.mud, MC.olive, .3), .8), .7, .3, seed + 3);
  S.put(s, t, seed, R * 2, 2, p => { const m = p.f(), n = p.lod > 2 ? 18 : 7, ring: [number, number][] = p.lod > 2 ? [[.55, -.04], [.86, .02 + R * .02], [1.12, R * .085], [1.42, R * .03], [1.8, -.12]] : [[.6, -.04], [1.1, R * .085], [1.8, -.12]], at = (i: number, k: number) => { const w = i / n * 6.28318, [q, h] = ring[k], e = R * q * (1 + .17 * noise2(Math.cos(w) * 2 + seed, Math.sin(w) * 2 + k * .3, 35)), a = Math.cos(w) * e, c = Math.sin(w) * e; return [a, p.h(a, c) + h * (1 + .7 * noise2(Math.cos(w) * 3 + seed, Math.sin(w) * 3, 36)), c]; };
    for (let i = 0; i < n; i++) { const w = (i + .5) / n * 6.283, c = Math.cos(w), d = Math.sin(w), bare = noise2(c * 2.6 + seed, d * 2.6, 37); for (let k = 0; k < ring.length - 1; k++) { const g = k === 0 ? .25 : k === 1 && ring.length > 3 ? .62 + .5 * bare : .9 + .3 * bare, q = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], o = k < ring.length / 2 - 1 ? -1 : 1; m.mat('plain', g > .5 ? 'grass' : 'dirt', jig(mx(mx(T.mud, MC.soil, .4), mx(MC.olive, MC.straw, .38), Math.max(0, Math.min(1, g))), .86 + .2 * r2k(seed + i * 5 + k)), { seed: seed + k, wear: .6, green: .3 }); m.poly(q, [c * o * .35, .94, d * o * .35]); } } });
  bushes(S, s, t, R * 1.5, Math.round(R * 6), seed + 7, .86, .66);
}
const r2k = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
/** 城缘和野地里的场地地面：两圈边缘不齐的底子，不留方框；场地边长 2a × 2b */
export function sod(S: Site, a: number, b: number, c: RGB, k: number, seed: number) {
  for (const [g, u] of [[2, .4], [-5, .5], [-13, .62]] as const) { const q: P[] = [], n = 40; for (let i = 0; i < n; i++) { const w = i / n * 6.28318, C = Math.cos(w), Z = Math.sin(w), l = Math.min((a + g) / Math.max(1e-6, Math.abs(C)), (b + g) / Math.max(1e-6, Math.abs(Z))), e = l * (.9 - .06 * Math.abs(C * Z) * 2) + 9 * noise2(C * 3.1 + seed, Z * 3.1 + g, 61); q.push([C * e, Z * e]); } S.area(q, c, k * u); }
}
/** 一小团叶子：和 roads.ts 的 shrub 一样是几张交叉的卡片，但贴图按尺寸平铺，叶片始终十几厘米大，走到跟前也不会变成一人高的叶子 */
const HUES: RGB[] = [mx(MC.olive, MC.straw, .22, 1.02), mx(MC.olive, MC.straw, .1, .96), mx(MC.olive, MC.graphite, .14, .98), mx(MC.olive, MC.vaultBlue, .07, .95), mx(MC.olive, MC.rust, .07, 1), mx(MC.olive, MC.straw, .34, 1)];
export function leafy(lf: Mesh, x: number, y: number, z: number, s: number, r: () => number, n = 6) {
  const c = HUES[Math.floor(r() * HUES.length)], k = Math.max(1, Math.min(5, s * 2 / .62)); lf.frame(x, y, z); lf.mat('leaf', r() < .5 ? 'leaf_a' : 'leaf_b', c, { seed: r() * 255 | 0 });
  for (let i = 0; i < n; i++) { const px = (r() - .5) * s * 1.2, py = s * (.5 + r() * .5), pz = (r() - .5) * s * 1.2, a = r() * 6.283, t = (r() - .5) * 1.5 + .5, C = Math.cos(a), Z = Math.sin(a), ct = Math.cos(t), st = Math.sin(t), V = [-Z * st, ct, C * st], nx = r() - .5, nz = r() - .5, l = Math.hypot(nx, 1.15, nz), o = r(), q = (u: number, v: number, U: number, W: number) => lf.v(px + (C * u + V[0] * v) * s, py + V[1] * v * s, pz + (Z * u + V[2] * v) * s, nx / l, 1.15 / l, nz / l, U + o, W + o, .8), A = q(-1, -1, 0, k), B = q(1, -1, k, k), D = q(1, 1, k, 0), E = q(-1, 1, 0, 0); lf.tri(A, B, D); lf.tri(A, D, E); }
}
