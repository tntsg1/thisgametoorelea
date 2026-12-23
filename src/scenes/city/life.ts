// 有人住的聚落，街面和院子里的日常东西：货摊、货堆、停着的车、晾衣绳、篱笆、菜畦、长凳、补过的路面。
// 楼和路排好以后调一次 life()：只把占地抄成紧凑数组，按 64 米一格登记，格子进到近处两级时才现算，不占常驻内存。
// 怎么摆是推测；东西的种类按各场地的依据挑（见各场地文件开头）。
import { clamp, mix, rng } from '../../shared/noise.ts';
import { M, type RGB } from './city.ts';
import type { Era } from './kit.ts';
import { bagAt, booth, container, crate, face, glow, jig, laundry, log, oil, Pen, T, truck, wheel, woodpile, type GY } from './north/kit.ts';
import { C as MC, mx } from './pal.ts';
import type { Mesh } from './mesh.ts';
import { hash3, noise2 } from '../../shared/noise.ts';
import { blank } from './recs.ts';
import { RoadCls } from './site.ts';
import { lamped, tree } from './roads.ts';

/** 占地索引的格子、登记构件的格子（与街道级区块同边长） */ const CELL = 64, SPAN = 256;
const CLOTH: RGB[] = [mx(MC.rust, MC.ceramic, .25), mx(MC.vaultBlue, MC.ceramic, .35), mx(MC.canvas, MC.ceramic, .3), mx(MC.olive, MC.canvas, .4), mx(MC.hazard, MC.canvas, .6), mx(MC.sand, MC.ceramic, .5)];
const GOODS: RGB[] = [mx(MC.rust, MC.hazard, .35), mx(MC.olive, MC.straw, .3), mx(MC.straw, MC.ceramic, .2), mx(MC.rust, MC.ceramic, .5), mx(MC.soil, MC.canvas, .4), mx(MC.olive, MC.canvas, .2, .8)];

export interface Life {
  seed: number;
  /** 热闹程度 0–1：0 不摆，1 是闹市 */ busy(x: number, z: number): number;
  /** 不许摆的地方：广场、操场、另外专门布置过的院子 */ keep?(x: number, z: number): boolean;
  /** 路边有没有机动车；早期只有手推车 */ cars?: number;
  /** 私家院子：篱笆、菜畦、晾衣绳 */ yards?: number;
  /** 行道树 */ trees?: number;
  /** 院子用砖墙围的比例，其余是篱笆 */ walls?: number;
  /** 楼和楼之间的空地拿来用的比例：杂物棚、菜地、晾衣绳、煤堆、鸡笼、树 */ infill?: number;
}
/** 货摊：四根杆撑起来的布篷，桌上按格码着货。朝 −t 卖东西 */
export function stall(p: Pen, o: { w?: number; c?: RGB; seed?: number; lit?: number; goods?: number } = {}) {
  const m = p.f(), { w = 1.5, seed = 1 } = o, r = rng(seed * 71 + 9), c = o.c ?? CLOTH[seed % CLOTH.length], H = 2.45, L = 2.05, d = 1.15, near = p.lod > 2;
  m.mat('plain', 'bark', T.old, { seed, wear: .8 }); if (near) for (const e of [-1, 1]) { m.bar([e * w, -.2, -d], [e * w, L, -d], .06); m.bar([e * w, -.2, d], [e * w, H, d], .06); m.bar([e * w, L, -d], [e * w, H, d], .05); }
  const N = near ? 6 : 1; for (let i = 0; i < N; i++) { const a = -w - .15 + (2 * w + .3) * i / N, b = a + (2 * w + .3) / N, z = near ? .05 : 0; m.mat('plain', 'plaster', i % 2 && near ? jig(mx(c, MC.ceramic, .7), 1) : c, { seed, wear: .5 }); const q = [[a, L - z, -d - .3], [b, L - z, -d - .3], [b, H, d + .15], [a, H, d + .15]]; m.quad(q, [0, .97, -.2], [[a, 0], [b, 0], [b, 3], [a, 3]]); m.quad(q.map(v => [v[0], v[1] - .02, v[2]]), [0, -.97, .2], [[a, 0], [b, 0], [b, 3], [a, 3]], .5); if (near) m.quad([[a, L - z, -d - .3], [b, L - z, -d - .3], [b, L - .3, -d - .32], [a, L - .3, -d - .32]], [0, 0, -1], [[a, 0], [b, 0], [b, .3], [a, .3]]); }
  m.mat('plain', 'bark', T.plank, { seed, wear: .8 }); m.box(0, .72, -.45, w * .92, .8, .5, { bottom: true }); for (const e of [-1, 1]) m.box(e * w * .8, -.2, -.45, .05, .72, .42); if (!near) return;
  const n = Math.floor(w * 1.84 / .5); for (let i = 0; i < n; i++) for (const t of [-.7, -.22]) { const s = -w * .92 + .27 + i * .5, g = GOODS[Math.floor(r() * GOODS.length)], k = r(); if (r() < .12) continue; m.mat('plain', 'bark', jig(T.cut, .9)); m.box(s, .8, t, .22, .9, .2); m.mat('plain', 'plaster', g, { seed: r() * 99 | 0, wear: .5 }); if (k < .55) for (let j = 0; j < 3; j++) m.tube(s - .1 + (j % 2) * .2, .88, t - .08 + (j >> 1) * .17, .1, 1.02 + r() * .06, .03, 5); else m.box(s, .9, t, .18, .96 + r() * .16, .15); }
  for (const e of [-1, 1]) if (r() < .7) bagAt(m, e * w * .55, .16, .55, .28, .05, .2, .16); if (r() < .6) crate(m, -w * .3, .6, .3, .45, .25, T.plank, 0, seed); if (r() < .5) oil(m, w * .75, .75, T.blue, seed);
  if (o.lit) glow(m, 0, L - .12, -.5, .08, .12, .08, o.lit);
}
/** 手推车：两个大轮子，车把朝 −s，可以装货 */
export function cart(p: Pen, seed = 1) {
  const m = p.f(); if (p.lod < 3) { m.mat('plain', 'bark', T.plank, { seed, wear: .8 }); m.box(0, .3, 0, .98, .8, .58); return; } const r = rng(seed * 13 + 1), n = 10; for (const e of [-1, 1]) wheel(m, 0, e * .62, .42, .07, n); m.mat('plain', 'bark', T.plank, { seed, wear: .8 }); m.box(.05, .5, 0, .95, .57, .52, { bottom: true }); for (const e of [-1, 1]) { m.box(.05, .57, e * .52, .95, .8, .025); m.bar([-.9, .54, e * .4], [-1.75, .72, e * .34], .05); }
  m.bar([-1.72, .72, -.34], [-1.72, .72, .34], .045); m.bar([-.95, .5, 0], [-.98, 0, 0], .05); const k = r(); if (k < .4) for (let i = 0; i < 4; i++) bagAt(m, -.5 + i * .36, .7 + (i % 2) * .05, (i % 2 ? .18 : -.18), .3, .08, .19, .13); else if (k < .75) for (const s of [-.45, .15, .65]) crate(m, s, (r() - .5) * .3, .25, .34, .28, T.plank, .57, seed);
}
/** 拉货的三轮：前面一个轮子，后面货斗 */
function trike(p: Pen, seed: number) {
  const m = p.f(), c = CLOTH[seed % 4], n = 9; if (p.lod < 3) { m.mat('plain', 'concrete', c, { seed, wear: .7 }); m.box(-.8, .3, 0, .68, .85, .54); m.mat('metal', 'rust', T.iron, { wear: .7 }); m.box(.5, .1, 0, .75, .7, .07); return; } wheel(m, 1.15, 0, .3, .1, n); for (const e of [-1, 1]) wheel(m, -.75, e * .52, .3, .12, n); m.mat('metal', 'rust', T.iron, { wear: .7 }); m.bar([1.15, .3, 0], [.85, 1.02, 0], .06); m.bar([.85, 1.02, -.32], [.85, 1.02, .32], .04); m.bar([1, .5, 0], [-.2, .42, 0], .08); m.bar([.05, .44, 0], [.05, .78, 0], .05);
  m.mat('plain', 'plaster', T.dark); m.box(.02, .76, 0, .2, .84, .14); m.mat('plain', 'concrete', c, { seed, wear: .7 }); m.box(-.8, .42, 0, .68, .5, .54, { bottom: true }); for (const e of [-1, 1]) m.box(-.8, .5, e * .52, .68, .82, .025); for (const s of [-1.46, -.14]) m.box(s, .5, 0, .025, .82, .52); if (seed % 3) for (const s of [-1.1, -.55]) crate(m, s, 0, .24, .36, .36, T.plank, .5, seed);
}
/** 补过的路面：不规则的一块新料或旧料。贴在路面上 */
function patch(p: Pen, a: number, b: number, c: RGB, seed: number, dy: number) { const m = p.f(), r = rng(seed * 7 + 5), n = 7; m.mat('plain', 'asphalt', c, { seed, wear: .5 }); m.cap(Array.from({ length: n }, (_, i) => { const w = i / n * 6.283, k = .78 + r() * .3; const q = (v: number) => Math.sign(v) * Math.abs(v) ** .6; return [q(Math.cos(w)) * a * k, q(Math.sin(w)) * b * k] as [number, number]; }), dy, 1, (s, t) => p.h(s, t)); }
/** 长凳和垃圾桶 */
function bench(p: Pen, seed: number) { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { seed, wear: .7 }); for (const e of [-.65, .65]) m.box(e, -.2, 0, .08, .4, .2); m.mat('plain', 'bark', T.plank, { seed, wear: .7 }); for (const t of [-.14, 0, .14]) m.box(0, .4, t, .85, .45, .055, { bottom: true }); m.mat('plain', 'rust', T.olive, { wear: .7 }); m.tube(1.4, 0, 0, .2, .72, .24, 9); m.tube(1.4, .72, 0, .25, .76, .25, 9); }
/** 自行车靠在架子上 */
function bikes(p: Pen, n: number, seed: number) { const m = p.f(), r = rng(seed); m.mat('metal', 'rust', T.steel, { wear: .6 }); m.bar([-n * .3, .45, -.4], [n * .3, .45, -.4], .04); for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * .55, c = CLOTH[(seed + i) % 5], a = (r() - .5) * .1; for (const t of [-.5, .55]) wheel(m, s, t, .33, .04, 7); m.mat('metal', 'rust', jig(c, .7), { wear: .5 }); m.bar([s, .33, -.5], [s + a, .9, -.35], .035); m.bar([s, .33, .55], [s + a, .85, .3], .035); m.bar([s + a, .8, -.36], [s + a, .75, .3], .035); m.bar([s, .3, .05], [s + a, .85, .3], .035); m.bar([s, .3, .05], [s + a, .75, -.38], .035); m.bar([s + a - .25, .98, -.36], [s + a + .25, .98, -.36], .03); m.box(s + a, .86, .3, .07, .92, .12); } }
/** 靠墙的货：木箱、油桶、麻袋、煤气罐 */
function goods(p: Pen, L: number, seed: number) {
  const m = p.f(), r = rng(seed * 19 + 3); let s = -L / 2; if (p.lod < 3) { const h = .45 + r() * .35, w = L * (.25 + r() * .15); m.mat('plain', 'bark', T.plank, { seed, wear: .7 }); m.box(-L / 2 + w, 0, 0, w, h, .34); m.mat('plain', 'plaster', [T.blue, T.olive, T.rust, T.bag][seed & 3], { seed, wear: .8 }); m.box(L / 2 - (L / 2 - w), 0, 0, Math.max(.2, L / 2 - w - .1), h * 1.15, .3); return; } while (s < L / 2 - .4) { const k = r(), w = .3 + r() * .25; s += w; if (k < .42) { const h = .4 + r() * .3; crate(m, s, 0, w * .95, h, .34, r() < .3 ? T.olive : T.plank, 0, s * 9 | 0); if (r() < .5) crate(m, s + (r() - .5) * .1, 0, w * .75, h * .85, .28, T.plank, h, 3); } else if (k < .68) oil(m, s, 0, [T.blue, T.olive, T.red, T.rust][Math.floor(r() * 4)], seed + (s * 5 | 0), 9); else if (k < .88) { m.mat('plain', 'plaster', T.bag, { seed, wear: .8 }); for (let y = 0; y < 2 + (seed & 1); y++) bagAt(m, s + (y % 2) * .08, .14 + y * .24, 0, .3, 0, .22, .14); } else { m.mat('plain', 'rust', mx(MC.alloy, MC.olive, .4), { seed, wear: .5 }); m.tube(s, 0, 0, .16, 1.05, .16, 9); m.tube(s, 1.05, 0, .16, 1.18, .05, 9); } s += w + .06; }
}
/** 木桩篱笆：从 a 到 b，隔 gap 处留门 */
function fenceTo(p: Pen, a: number[], b: number[], h: number, seed: number, gap?: number) {
  const m = p.f(), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (p.lod > 2 ? 2 : 4))), at = (k: number) => [mix(a[0], b[0], k), mix(a[1], b[1], k)], open = (i: number) => gap !== undefined && Math.abs((i + .5) / n - gap) < .5 / n + .001, g = Array.from({ length: n + 1 }, (_, i) => { const q = at(i / n); return p.h(q[0], q[1]); }), kind = seed % 3;
  m.mat('plain', 'bark', kind ? T.old : T.plank, { seed, wear: .8 }); for (let i = 0; i <= n; i++) { const q = at(i / n); if (p.lod > 2) m.bar([q[0], g[i] - .3, q[1]], [q[0], g[i] + h + .08, q[1]], .08); if (i < n && !open(i)) { const e = at((i + 1) / n); if (kind === 2 && p.lod > 2) { const k = 6; for (let j = 0; j < k; j++) { const f = at((i + (j + .5) / k) / n), y = mix(g[i], g[i + 1], (j + .5) / k); m.bar([f[0], y, f[1]], [f[0], y + h - (j * 7 % 3) * .04, f[1]], .13, .025); } } for (const y of p.lod > 2 ? [.35, .85] : [.7]) m.bar([q[0], g[i] + h * y, q[1]], [e[0], g[i + 1] + h * y, e[1]], p.lod > 2 ? .045 : .09); } }
}
/** 菜畦：一垄一垄的土和菜。step 是株距；大片田里取一米以上，每株也只画一层 */
function plot(p: Pen, a: number, b: number, seed: number, step = .68) {
  const m = p.f(), r = rng(seed * 5 + 2), n = Math.max(2, Math.floor(b * 2 / .75)); for (let i = 0; i < n; i++) { const t = -b + (i + .5) * 2 * b / n, g = (s: number) => p.h(s, t); m.mat('plain', 'dirt', T.dirt, { seed: i, wear: .3 }); m.quad([[-a, g(-a) + .02, t - .28], [a, g(a) + .02, t - .28], [a, g(a) + .16, t], [-a, g(-a) + .16, t]], [0, .9, -.42], [[0, 0], [a * 2, 0], [a * 2, .3], [0, .3]]); m.quad([[-a, g(-a) + .16, t], [a, g(a) + .16, t], [a, g(a) + .02, t + .28], [-a, g(-a) + .02, t + .28]], [0, .9, .42], [[0, 0], [a * 2, 0], [a * 2, .3], [0, .3]], .85);
    const c = [mx(MC.olive, MC.straw, .1, 1.05), mx(MC.olive, MC.vaultBlue, .12), mx(MC.olive, MC.straw, .45)][(seed + (i >> 1)) % 3], h = .16 + ((seed + (i >> 1)) % 3) * .13; for (let s = -a + .25; s < a; s += step) { if (r() < .08) continue; const y = g(s) + .14, w = .15 + r() * .07; m.mat('crown', 'grass', jig(c, .85 + r() * .3), { seed: r() * 99 | 0 }); if (step > .8) { m.tube(s, y, t, w * 1.5, y + h * 1.2, w * .5, 5); continue; } m.tube(s, y, t, w * 1.15, y + h, w * .35, 4); } }
}
/** 砖砌的院墙：抹灰掉了一块一块的，顶上一道压顶，隔几米一个墩子，gap 处留门洞和木门 */
function wallTo(p: Pen, a: number[], b: number[], h: number, seed: number, gap?: number) {
  const m = p.f(), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (p.lod > 2 ? 3 : 5))), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, w = L / n, C = [mx(MC.rust, MC.concrete, .45, .85), mx(MC.concrete, MC.sand, .3, .85), mx(MC.ceramic, MC.canvas, .45, .85)][seed % 3], mat = seed % 3 ? 'plaster' : 'brick', hole = gap === undefined ? -1 : Math.min(n - 1, Math.floor(gap * n));
  for (let i = 0; i <= n; i++) { const s = a[0] + dx * w * i, t = a[1] + dz * w * i, y = p.h(s, t); if (p.lod > 2) { m.mat('plain', mat, jig(C, .92), { seed, wear: 1, green: .1 }); m.frameBox(s, y - .4, t, dx, dz, .17, h + .5, .17); } if (i === n) break; const s1 = s + dx * w / 2, t1 = t + dz * w / 2, y1 = p.h(s1, t1); if (i === hole) { m.mat('plain', 'bark', T.old, { seed, wear: .9 }); m.frameBox(s1, y1 + .06, t1, dx, dz, Math.min(w / 2, 1.1), h - .15, .035); continue; } m.mat('plain', mat, C, { seed: seed + i, wear: 1, green: .12 }); m.frameBox(s1, y1 - .5, t1, dx, dz, w / 2, h + .5, .11); if (p.lod < 3) continue; m.mat('plain', 'concrete_worn', T.conc, { wear: .9 }); m.frameBox(s1, y1 + h, t1, dx, dz, w / 2, .08, .17, true); }
}
/** 杂物棚：木板或铁皮的矮棚，单坡铁皮顶，门朝 −t */
function shed(p: Pen, a: number, b: number, seed: number) {
  const m = p.f(), k = seed % 3, h = 1.9; m.mat('plain', k ? 'corrugated' : 'bark', k === 1 ? jig(T.tin, .85) : k ? T.rust : T.old, { seed, wear: 1 }); m.box(0, -.3, 0, a, h, b); if (p.lod > 2) { m.mat('plain', 'bark', T.old, { seed, wear: .9 }); m.box(a * .2, .02, -b - .02, .42, 1.7, .03); } const y0 = h + .02, y1 = h + .5, q = [[-a - .2, y0, b + .25], [a + .2, y0, b + .25], [a + .2, y1, -b - .3], [-a - .2, y1, -b - .3]]; m.mat('plain', 'corrugated', jig([T.rust, T.tin, T.tin][seed % 3], .8), { seed, wear: 1 }); m.quad(q, [0, .97, .2], [[0, 0], [a * 2, 0], [a * 2, b * 2], [0, b * 2]]); if (p.lod > 2) m.quad([q[3], q[2], q[1], q[0]], [0, -.97, -.2], [[0, 0], [a * 2, 0], [a * 2, b * 2], [0, b * 2]]); m.quad([[a, h, -b], [-a, h, -b], [-a, y1, -b], [a, y1, -b]], [0, 0, -1], [[0, 0], [a * 2, 0], [a * 2, .5], [0, .5]]); if (p.lod > 2) for (let i = 0; i < 3; i++) m.box(-a * .5 + i * .6, y0 + .16 + (i & 1) * .1, .1, .12, y0 + .34 + (i & 1) * .1, .16);
}
/** 鸡笼：架起来的木笼子，前面铁丝网 */
function coop(p: Pen, seed: number) { const m = p.f(); m.mat('plain', 'bark', T.old, { seed, wear: .9 }); for (const s of [-1, 1]) for (const t of [-.4, .4]) m.bar([s, -.2, t], [s, 1.1, t], .07); m.box(-.55, .45, 0, .45, 1.1, .4, { bottom: true }); m.box(.45, .42, 0, .55, .47, .4, { bottom: true }); if (p.lod > 2) { m.mat('metal', 'rust', T.steel, { wear: .5 }); for (let i = 0; i <= 6; i++) for (const t of [-.4, .4]) m.bar([-.1 + i * .18, .47, t], [-.1 + i * .18, 1.1, t], .015); for (const y of [.7, .9]) for (const t of [-.4, .4]) m.bar([-.1, y, t], [1, y, t], .015); } m.mat('plain', 'corrugated', T.tin, { seed, wear: .9 }); m.box(0, 1.1, 0, 1.12, 1.15, .52, { bottom: true }); }
/** 储水桶架：四条腿上的铁皮水箱 */
function cistern(p: Pen, seed: number) { const m = p.f(); m.mat('metal', 'rust', T.iron, { wear: .8 }); for (const x of [-.6, .6]) for (const z of [-.6, .6]) m.bar([x, -.2, z], [x * .9, 2.2, z * .9], .07); for (const e of [-1, 1]) { m.bar([-.58, .3, e * .59], [.56, 2, e * .55], .035); m.bar([e * .59, .3, -.58], [e * .55, 2, .56], .035); } m.mat('plain', 'corrugated', mx(MC.alloy, MC.ceramic, .3), { seed, wear: .7 }); m.tube(0, 2.2, 0, .78, 3.5, .78, p.lod > 2 ? 14 : 8, false); m.tube(0, 3.5, 0, .82, 3.75, .08, p.lod > 2 ? 14 : 8); m.mat('metal', 'rust', T.steel); m.bar([.5, 2.2, 0], [.5, .8, 0], .05); }

/** 沿路 v、离中线 u 处的路灯光，和着色器里路面的算法一致：灯隔 36 米一盏、两边交错，正下方是 1 */
const lampAt = (v: number, u: number, hw: number) => { const L = hw - .7, d = (a: number) => (((v + a) % 72) + 72) % 72 - 36, f = (x: number, y: number) => (42 / (x * x + y * y + 42)) ** 1.5; return Math.min(1, f(d(36), u + L) + f(d(0), u - L)); };
/** 把占地抄下来，按格登记构件。必须在这一章的楼和路都排完以后调用 */
export function life(e: Era, o: Life): void {
  const B = new Float32Array((e.packed.n + e.blds.length) * 9), seg: number[] = [], bt: [number, number][] = [], st: [number, number][] = []; let i0 = 1e9, j0 = 1e9, i1 = -1e9, j1 = -1e9; const c = (v: number) => Math.floor(v / CELL);
  const over = (q: [number, number][], n: number, x0: number, z0: number, x1: number, z1: number) => { for (let i = c(x0); i <= c(x1); i++) for (let j = c(z0); j <= c(z1); j++) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; q.push([i * 65536 + j + 32768, n]); } };
  e.pack(); const Q = e.packed, one = blank(); for (let i = 0; i < Q.n; i++) { const b = Q.read(i, one); B.set([b.x, b.z, b.ux, b.uz, b.a, b.b, b.h, b.lit, b.m === M.House ? 1 : b.sty === 'shack' ? 2 : b.m === M.Shed ? 3 : 0], i * 9); const R = Math.hypot(b.a, b.b) + 3; over(bt, i, b.x - R, b.z - R, b.x + R, b.z + R); }
  for (const s of e.streets) { let L = 0; for (let i = 0; i < s.p.length - 1; i++) { const a = s.p[i], b = s.p[i + 1], n = seg.length / 8, l = Math.hypot(b[0] - a[0], b[1] - a[1]), R = s.hw + 4; if (l < .01) continue; seg.push(a[0], a[1], b[0], b[1], s.hw, s.cls + (lamped(s) ? .5 : 0), L, s.seed); L += l; over(st, n, Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R); } }
  // 每格碰得到的楼和路段：前缀和加一条编号表，全是紧凑数组
  const S = new Float32Array(seg), W = i1 - i0 + 1, H = j1 - j0 + 1, none = new Uint16Array(0), index = (q: [number, number][]) => { const at = new Uint32Array(W * H + 1), cell = (k: number) => (Math.floor(k / 65536) - i0) * H + (k & 65535) - 32768 - j0; for (const [k] of q) at[cell(k) + 1]++; for (let i = 0; i < W * H; i++) at[i + 1] += at[i]; const li = new Uint16Array(q.length), n = at.slice(); for (const [k, v] of q) li[n[cell(k)]++] = v; return (i: number, j: number) => i < i0 || i > i1 || j < j0 || j > j1 ? none : li.subarray(at[(i - i0) * H + j - j0], at[(i - i0) * H + j - j0 + 1]); }; if (e.packed.n > 65535 || S.length > 524280) throw new Error('这处场地的楼或路段超过 65535，索引要换成 32 位');
  const bAt = index(bt), sAt = index(st); bt.length = st.length = seg.length = 0;
  const hitB = (x: number, z: number, r: number) => { for (const i of bAt(c(x), c(z))) { const k = i * 9, dx = x - B[k], dz = z - B[k + 1]; if (Math.abs(dx * B[k + 2] + dz * B[k + 3]) < B[k + 4] + r && Math.abs(-dx * B[k + 3] + dz * B[k + 2]) < B[k + 5] + r) return true; } return false; };
  const hitS = (x: number, z: number, r: number) => { for (const i of sAt(c(x), c(z))) { const k = i * 8, dx = S[k + 2] - S[k], dz = S[k + 3] - S[k + 1], t = clamp(((x - S[k]) * dx + (z - S[k + 1]) * dz) / (dx * dx + dz * dz)); if (Math.hypot(x - S[k] - dx * t, z - S[k + 1] - dz * t) < S[k + 4] + r) return true; } return false; };
  const { keep, cars = .5, yards = 1, trees = .3, walls = 0, infill = 0 } = o;
  const K = SPAN / CELL, calm = (x: number, z: number) => o.busy(x + 32, z + 32) <= 0 && o.busy(x, z) <= 0 && o.busy(x + 64, z + 64) <= 0;
  for (let I = Math.floor(i0 / K); I <= Math.floor(i1 / K); I++) for (let J = Math.floor(j0 / K); J <= Math.floor(j1 / K); J++) {
    const each = (f: (i: number, j: number) => void) => { for (let i = I * K; i < I * K + K; i++) for (let j = J * K; j < J * K + K; j++) if ((bAt(i, j).length || sAt(i, j).length) && !calm(i * CELL, j * CELL)) f(i, j); }; let any = false; each(() => any = true); if (!any) continue;
    e.items.push({ x: (I + .5) * SPAN, z: (J + .5) * SPAN, r: 182, min: 2, build: (m, _y, lod, gy, lf) => each((i, j) => cell(i, j, m, lod, gy, lf)) });
  }
  function cell(ci: number, cj: number, m: Mesh, lod: number, gy: GY, lf?: Mesh) {
      const x0 = ci * CELL, z0 = cj * CELL, here = (x: number, z: number) => x >= x0 && x < x0 + CELL && z >= z0 && z < z0 + CELL;
      const took: number[] = [], near = lod > 2, pen = (x: number, z: number, a: number) => new Pen(m, lf, lod, gy, x, z, a), clear = (x: number, z: number, r: number) => { for (let i = 0; i < took.length; i += 3) if (Math.hypot(took[i] - x, took[i + 1] - z) < took[i + 2] + r) return false; return true; }, take = (x: number, z: number, r: number, road = false) => { if (keep?.(x, z) || hitB(x, z, r * .8) || !road && hitS(x, z, r * .7) || !clear(x, z, r)) return false; took.push(x, z, r); return true; };
      // ── 路边和路面 ──
      for (const i of sAt(ci, cj)) {
        const k = i * 8, ax = S[k], az = S[k + 1], l = Math.hypot(S[k + 2] - ax, S[k + 3] - az), dx = (S[k + 2] - ax) / l, dz = (S[k + 3] - az) / l, hw = S[k + 4], cls = Math.floor(S[k + 5]) as RoadCls, glow = S[k + 5] % 1 > 0, dirt = cls === RoadCls.Dirt, a = Math.atan2(dz, dx), step = 5.5;
        for (let j = Math.ceil(S[k + 6] / step); j * step < S[k + 6] + l; j++) { const d = j * step - S[k + 6], px = ax + dx * d, pz = az + dz * d; if (!here(px, pz)) continue; const w = o.busy(px, pz); if (w <= 0 || keep?.(px, pz)) continue; const lift = dirt ? .05 : .1;
          for (const e of [-1, 1]) { const r = rng(hash3(j, e + 5, S[k + 7]) * 1e9 | 0), t = r(), v = r(), sd = r() * 65535 | 0, u = (q: number): [number, number] => { m.amb = glow ? lampAt(j * step, q * e, hw) : 0; return [px - dz * q * e, pz + dx * q * e]; }, face = e > 0 ? a : a + Math.PI; // 朝路的一面是 −t
            if (hw > 5 && w > .55 && t < (w - .4) * .5) { const q = u(hw + 1.7); if (take(q[0], q[1], 1.9)) stall(pen(q[0], q[1], face), { w: 1.2 + v * .7, seed: sd, lit: v > .4 ? .6 : 0 }); }
            else if (t < .3 * w + .08) { const q = u(hw + .9); if (take(q[0], q[1], .9)) { const g = pen(q[0], q[1], face); if (v < .3) { if (near) bench(g, sd); } else if (v < .62) goods(g, 1.6 + v, sd); else if (v < .8) cart(pen(q[0], q[1], face + (r() - .5) * .5), sd); else if (near) bikes(g, 2 + (sd & 3), sd); } }
            else if (t > 1 - .16 * cars * w && hw > 3) { const q = u(hw - 1.35); if (take(q[0], q[1], 2.2, true) && !hitB(q[0], q[1], 1)) { const g = pen(q[0], q[1], a + (e > 0 ? 0 : Math.PI)); if (hw > 5 && v < .55) truck(g, { kind: v < .3 ? 'pickup' : 'cargo', c: CLOTH[sd % 5].map(c => c * .8) as RGB, load: (['canvas', 'crates', 'none', 'logs'] as const)[sd % 4], seed: sd & 255 }); else trike(g, sd & 255); } }
            else if (lf && trees && hw > 4.4 && t > .5 && t < .5 + trees * .28) { const q = u(hw + 1.3); if (take(q[0], q[1], 1.2)) { const h = 4.5 + v * 3.5; tree(m, lf, q[0], gy(q[0], q[1]), q[1], h, rng(sd), lod, 0); if (near) { m.frame(q[0], gy(q[0], q[1]), q[1]); m.mat('plain', 'concrete_worn', T.conc, { wear: .8 }); for (const s of [-.6, .6]) { m.box(s, -.2, 0, .07, .16, .67); m.box(0, -.2, s, .55, .16, .07); } } } }
            if (near && e > 0 && !dirt) { const n = r(), t1 = (r() * 2 - 1) * (hw - 1.4); m.amb = glow ? lampAt(j * step, t1, hw) : 0; const g = pen(px - dz * t1, pz + dx * t1, a); if (n < .28) patch(g, .8 + r() * 2.2, .5 + r() * .8, n < .16 ? mx(MC.asphalt, MC.concrete, .3, .98) : mx(MC.concrete, MC.sand, .3, .82), sd, lift + .035); else if (n < .36) { const q = g.f(); q.mat('metal', 'rust', T.iron, { seed: sd, wear: .8 }); q.tube(0, lift - .05, 0, .36, lift + .035, .36, 12); } }
            m.amb = 0; } }
      }
      // ── 房前屋后 ──
      for (const i of bAt(ci, cj)) {
        const k = i * 9, x = B[k], z = B[k + 1]; if (!here(x, z) || B[k + 7] < .05) continue; const w = o.busy(x, z); if (w <= 0) continue; const ux = B[k + 2], uz = B[k + 3], A = B[k + 4], D = B[k + 5], kind = B[k + 8], a = Math.atan2(uz, ux), r = rng(hash3(Math.round(x * 3), Math.round(z * 3), o.seed) * 1e9 | 0), at = (s: number, t: number): [number, number] => [x + ux * s - uz * t, z + uz * s + ux * t], sd = r() * 65535 | 0;
        for (const e of [-1, 1]) { const t = r(), v = r(), s = (v * 1.4 - .7) * A, L = Math.min(A * .8, 1.2 + r() * 2.4), q = at(s, e * (D + .55)); if (t < .55 && !hitS(q[0], q[1], .5) && !keep?.(q[0], q[1]) && Math.abs(Math.abs(s) - A * .5) > L * .5 + .8 && clear(q[0], q[1], L * .5)) { took.push(q[0], q[1], L * .5 + .3); const g = pen(q[0], q[1], e > 0 ? a + Math.PI : a); if (kind === 1 && v > .5) woodpile(g, L, .8 + r() * .6, sd & 255); else goods(g, L, sd & 255); } }
        if (kind === 3) { const q = at(-A * .4, -(D + 6.5)); if (r() < .5 * w + .3 && take(q[0], q[1], 3.6)) { if (sd % 3) truck(pen(q[0], q[1], a), { c: CLOTH[sd % 5].map(c => c * .75) as RGB, load: sd % 2 ? 'crates' : 'canvas', seed: sd & 255 }); else container(pen(q[0], q[1], a), { c: jig(CLOTH[sd % 5], .7), seed: sd & 255 }); } continue; }
        if (!yards || kind === 0 && A > 12) continue; const M0 = 2.6 + r() * 3.4;
        // 院子：先看后院放不放得下，放得下就围篱笆、种菜、晾衣服
        const p = pen(x, z, a), e = r() < .5 ? -1 : 1, X = A + .9, Y0 = D, Y1 = D + M0 + 2; let ok = r() < yards * (kind === 1 ? .85 : kind === 2 ? .3 : .45); for (let s = -X; ok && s <= X + .01; s += X / 3) for (let t = Y0 + 1.2; ok && t <= Y1 + .01; t += (Y1 - Y0 - 1.2) / 2) { const q = at(s, e * t); if (hitS(q[0], q[1], .4) || keep?.(q[0], q[1]) || !clear(q[0], q[1], .4)) ok = false; for (const j of bAt(c(q[0]), c(q[1]))) if (j !== i) { const h = j * 9, ex = q[0] - B[h], ez = q[1] - B[h + 1]; if (Math.abs(ex * B[h + 2] + ez * B[h + 3]) < B[h + 4] + .5 && Math.abs(-ex * B[h + 3] + ez * B[h + 2]) < B[h + 5] + .5) ok = false; } }
        if (ok) { const c = at(0, e * (Y0 + Y1) / 2); took.push(c[0], c[1], Math.min(X, (Y1 - Y0) / 2)); const brick = r() < walls, f = brick ? 1.5 + (sd & 3) * .2 : 1 + (sd & 3) * .12, go = brick ? wallTo : fenceTo; go(p, [-X, e * Y0], [-X, e * Y1], f, sd); go(p, [-X, e * Y1], [X, e * Y1], f, sd, .3 + r() * .4); go(p, [X, e * Y1], [X, e * Y0], f, sd); if (brick && near && Y1 - Y0 > 5) shed(p.at((X - 1.5) * (sd & 2 ? 1 : -1), e * (Y1 - 1.3), e > 0 ? 0 : Math.PI), 1.2, .9, sd); const half = X * .48, mid = (Y0 + Y1) / 2 + .4; if (near && r() < .7) plot(p.at(half * (sd & 1 ? 1 : -1), e * mid), half * .8, (Y1 - Y0) / 2 - .9, sd & 255); if (near && r() < .7) laundry(p.at(-half * (sd & 1 ? 1 : -1), e * mid, 0), Math.min(half * 1.6, 5), sd & 255); else if (r() < .4) cistern(p.at(-half * (sd & 1 ? 1 : -1), e * mid), sd & 255); }
        else if (near && r() < .4 && kind !== 0) { const q = at(X + 1.4, 0); if (take(q[0], q[1], 1.6)) laundry(pen(q[0], q[1], a + 1.571), Math.min(D * 1.5, 4), sd & 255); }
      }
      // ── 楼和楼之间的空地 ──
      if (infill) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
        const r = rng(hash3(ci * 9 + i, cj * 9 + j, o.seed + 77) * 1e9 | 0), x = x0 + (i + .15 + r() * .7) * CELL / 9, z = z0 + (j + .15 + r() * .7) * CELL / 9, w = o.busy(x, z); if (w <= 0 || r() > infill || !hitB(x, z, 15) || !take(x, z, 2.7)) continue; let a = r() * 6.283, d0 = 1e9; for (const n of bAt(ci, cj)) { const k = n * 9, d = Math.hypot(x - B[k], z - B[k + 1]); if (d < d0) d0 = d, a = Math.atan2(B[k + 3], B[k + 2]) + (r() < .5 ? 0 : 1.571); }
        const g = pen(x, z, a), k = r(), sd = r() * 65535 | 0; if (k < .2) { shed(g, 1.5 + r() * .8, 1.1 + r() * .4, sd); if (near) goods(g.at(0, -2), 2.4, sd & 255); } else if (k < .42) { if (near) plot(g, 2.4, 1.7, sd & 255); fenceTo(g, [-2.7, -2], [2.7, -2], .7, sd, .5); fenceTo(g, [2.7, -2], [2.7, 2], .7, sd); fenceTo(g, [2.7, 2], [-2.7, 2], .7, sd); fenceTo(g, [-2.7, 2], [-2.7, -2], .7, sd); }
        else if (k < .56) { if (near) laundry(g, 4.4, sd & 255); } else if (k < .66) { woodpile(g, 2.2, 1.1, sd & 255); if (near) goods(g.at(0, 1.5), 2.6, sd & 255); } else if (k < .72) coop(g, sd); else if (k < .76) cistern(g, sd & 255); else if (k < .8) (sd & 1 ? cart : trike)(g, sd & 255); else if (k < .86) { if (near) { bench(g, sd); patch(g, 2.2, 1.5, mx(MC.concrete, MC.sand, .4, .8), sd, .05); } } else if (lf) { const h = 4 + r() * 4; tree(m, lf, x, gy(x, z), z, h, rng(sd), lod, 0); }
      }
  }
}
export { booth, cistern, trike, bench, bikes, goods, plot, patch, fenceTo, face, log, noise2 };
