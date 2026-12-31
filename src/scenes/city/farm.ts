// 布朗农庄。括号里的数字是章号。
// 原文写到的：泥路尽头是宽铁门，两侧是不到三米的混凝土石块墙，墙上插着铝合金雨棚板和钢筋；战前是农家乐（36）；沼气池（12）；
// 青麦、羊角薯四季都种，大棚里种蔬果，红肋叶晒干当烟叶，卡姆树的树油当燃料（76）；双头牛拉篷车（128）；
// 实际种植五百多亩、两百多人、生物质油仓库、窝棚；归新联盟后不再有奴隶（288）；拖拉机（526）。
// 推测的：地块怎么分、各种作物占多少、棚里的管道架、筒仓、水塔、水渠、宿舍和大院里的摆放。
import { C as MC, hexRGB, mx } from './pal.ts';
import { mix, noise2, rng } from '../../shared/noise.ts';
import { LOOK } from '../../shared/style.ts';
import { M, type Bld, type RGB, type Street } from './city.ts';
import type { Mesh } from './mesh.ts';
import type { Area, Item } from './places.ts';
import { BROWN, RoadCls } from './plan.ts';
import { inside, type P } from './poly.ts';
import { shrub, tree } from './roads.ts';
import type { Layer, StyName } from './styles.ts';
import { farmyard } from './home/farmyard.ts';
import { Site } from './north/kit.ts';

type GY = (x: number, z: number) => number;
const C: P = [2150, 2060], AN = Math.atan2(240, 500), U: P = [Math.cos(AN), Math.sin(AN)], V: P = [-U[1], U[0]];
/** 农庄坐标 → 场地坐标：s 沿田垄，t 垂直田垄，大门在 t 的正方向 */
const at = (s: number, t: number): P => [C[0] + U[0] * s + V[0] * t, C[1] + U[1] * s + V[1] * t];
const quad = (s0: number, t0: number, s1: number, t1: number): P[] => [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)];
const jig = (c: RGB, v: number): RGB => [c[0] * v, c[1] * v, c[2] * v];

// ───────── 作物 ─────────
type Kind = 'wheat' | 'ripe' | 'yam' | 'beet' | 'leaf' | 'corn' | 'bed' | 'tent' | 'kam' | 'rest';
interface Crop { /** 地面颜色、垄沟颜色 */ c: RGB; d: RGB; /** 垄距 */ s: number; /** 植株高、宽，贴图重复一次的长度 */ h: number; w: number; p: number; tex: Layer; tint: RGB; /** 起垄高度 */ ridge?: number }
const earth: RGB = mx(MC.soil, MC.asphalt, .3, .94);
export const CROPS: Record<Exclude<Kind, 'tent' | 'kam' | 'rest'>, Crop> = {
  /* 青麦，撒播，两三个月一茬（76） */ wheat: { c: mx(MC.olive, MC.alloy, .04, 1.1), d: mx(MC.olive, MC.soil, .35, .8), s: 1, h: .62, w: .9, p: .8, tex: 'foliage', tint: mx(MC.olive, MC.straw, .12, 1.3) },
  /* 快收割的青麦 */ ripe: { c: mx(MC.straw, MC.olive, .25, .98), d: mx(MC.straw, MC.soil, .4, .78), s: 1, h: .72, w: .95, p: .8, tex: 'foliage', tint: mx(MC.straw, MC.olive, .18, 1.25) },
  /* 羊角薯，起垄 */ yam: { c: mx(MC.olive, MC.soil, .42, .95), d: jig(earth, .82), s: .95, h: .34, w: .62, p: .55, tex: 'leaf_a', tint: mx(MC.olive, MC.alloy, 0, 1.12), ridge: .2 },
  /* 甜菜（127） */ beet: { c: mx(MC.olive, MC.soil, .3, .92), d: jig(earth, .86), s: .7, h: .3, w: .5, p: .42, tex: 'leaf_b', tint: mx(MC.olive, MC.rust, .14, 1.12), ridge: .1 },
  /* 红肋叶：高秆大叶，叶脉发红 */ leaf: { c: mx(MC.olive, MC.rust, .24, .98), d: jig(earth, .8), s: 1.25, h: 1.15, w: 1, p: .9, tex: 'leaf_b', tint: mx(MC.olive, MC.rust, .3, 1.22), ridge: .16 },
  /* 收过的玉米地：留茬 */ corn: { c: mx(MC.straw, MC.soil, .45, .95), d: jig(earth, .9), s: .9, h: .3, w: .22, p: .5, tex: 'foliage', tint: mx(MC.straw, MC.canvas, .4, 1.1) },
  /* 菜畦：白菜一类 */ bed: { c: mx(MC.olive, MC.alloy, .12, 1.12), d: jig(earth, .84), s: .8, h: .26, w: .66, p: .58, tex: 'leaf_a', tint: mx(MC.olive, MC.ceramic, .2, 1.22), ridge: .08 },
};
/** 一小块庄稼：每垄是两片张开的长条，从斜上方看不会露出整片空地 */
export function strips(m: Mesh, lf: Mesh | undefined, q: Crop, s0: number, t0: number, s1: number, t1: number, lod: number, gy: GY, seed: number) {
  const near = lod > 2, r = rng(seed), step = near ? q.s : q.s * 3, len = near ? 10 : 20, n = Math.round((s1 - s0) / len); m.frame(C[0], 0, C[1], U[0], U[1]); lf?.frame(C[0], 0, C[1], U[0], U[1]);
  for (let t = Math.ceil((t0 + step * .3) / step) * step; t < t1 - step * .3; t += step) {
    const ys = Array.from({ length: n + 1 }, (_, i) => { const p = at(s0 + (s1 - s0) * i / n, t); return gy(p[0], p[1]); });
    for (let i = 0; i < n; i++) {
      const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, y0 = ys[i], y1 = ys[i + 1], k = q.ridge ?? 0;
      if (near && k) { m.mat('plain', 'dirt', earth, { seed: seed + i, wear: .8 }); for (const e of [1, -1]) m.quad([[a, y0 - .05, t + e * q.s * .4], [b, y1 - .05, t + e * q.s * .4], [b, y1 + k, t], [a, y0 + k, t]], [0, .85, e * .5], [[a, 0], [b, 0], [b, .5], [a, .5]], [.55, .55, .95, .95]); }
      if (!lf || r() < .025) continue; const v = .88 + r() * .24, h = q.h * (.85 + r() * .3), w = q.w * (near ? .5 : 1.1), off = r() * 3; lf.mat('leaf', q.tex, jig(q.tint, v), { seed: r() * 255 | 0 });
      for (const e of [1, -1]) lf.quad([[a, y0 + k, t], [b, y1 + k, t], [b, y1 + k + h, t + e * w], [a, y0 + k + h, t + e * w]], [0, .86, e * .5], [[off, 1], [off + (b - a) / q.p, 1], [off + (b - a) / q.p, .03], [off, .03]], [.5, .5, 1, 1]);
    }
  }
}

// ───────── 大棚 ─────────
/** 拱棚：钢管骨架外面蒙塑料膜。卷起侧膜的棚里看得到三层种植管 */
function tent(m: Mesh, lf: Mesh | undefined, s: number, t: number, L: number, lod: number, gy: GY, seed: number) {
  const r = rng(seed), R = 4, H = 3.1, n = lod > 2 ? 12 : lod > 1 ? 8 : 5, p = at(s, t), y = gy(p[0], p[1]) - .1, open = r() < .4, arc = (i: number, k = 1): P => { const a = Math.PI * i / n; return [Math.cos(a) * R * k, Math.sin(a) ** .8 * H * k]; }, film = mx(MC.ceramic, MC.canvas, .12 + r() * .2, 1.02);
  m.frame(p[0], y, p[1], U[0], U[1]); m.aoLo = .8; const N = lod > 1 ? Math.round(L / 6) : 1;
  for (let k = 0; k < N; k++) {
    const a = -L / 2 + L * k / N, b = -L / 2 + L * (k + 1) / N, patch = lod > 1 && r() < .1; m.mat('plain', patch ? 'corrugated' : 'plaster', patch ? mx(MC.canvas, MC.vaultBlue, r() * .6) : jig(film, .94 + r() * .1), { seed: seed + k, wear: patch ? .7 : .22, green: .06 });
    for (let i = open && lod > 1 ? 1 : 0; i < n - (open && lod > 1 ? 1 : 0); i++) { const [x0, h0] = arc(i), [x1, h1] = arc(i + 1), nx = Math.cos(Math.PI * (i + .5) / n), ny = Math.sin(Math.PI * (i + .5) / n), uv = [[a, i], [b, i], [b, i + 1], [a, i + 1]]; m.quad([[a, h0, x0], [b, h0, x0], [b, h1, x1], [a, h1, x1]], [0, ny, nx], uv); if (open && lod > 2) m.quad([[a, h0 - .03, x0 * .99], [b, h0 - .03, x0 * .99], [b, h1 - .03, x1 * .99], [a, h1 - .03, x1 * .99]], [0, -ny, -nx], uv, .55); }
  }
  for (const e of [-1, 1]) { m.mat('plain', 'plaster', film, { seed, wear: .35 }); m.poly(Array.from({ length: n + 1 }, (_, i) => { const [x, h] = arc(e > 0 ? n - i : i); return [e * L / 2, h, x]; }), [e, 0, 0]); m.mat('plain', 'corrugated', mx(MC.alloy, MC.canvas, .5, .7), { seed: seed + 3, wear: .7 }); m.box(e * (L / 2 + .04), 0, 0, .05, 2, .85); }
  if (lod < 3) return; m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .3, .9), { seed, wear: .7 });
  for (let a = -L / 2; a <= L / 2 + .1; a += 3) for (let i = 0; i < n; i++) { const [x0, h0] = arc(i, 1.012), [x1, h1] = arc(i + 1, 1.012), A = Math.PI * (i + .5) / n; m.quad([[a - .035, h0, x0], [a + .035, h0, x0], [a + .035, h1, x1], [a - .035, h1, x1]], [0, Math.sin(A), Math.cos(A)], [[0, 0], [.07, 0], [.07, 1], [0, 1]]); }
  if (!open) return; const q = CROPS.bed;
  for (const x of [-2.4, 0, 2.4]) for (const h of x ? [.45, .95] : [.5, 1.05, 1.6]) { m.mat('plain', 'plaster', mx(MC.ceramic, MC.alloy, .2), { seed, wear: .3 }); m.bar([-L / 2 + .8, h, x], [L / 2 - .8, h, x], .16); lf?.frame(p[0], y, p[1], U[0], U[1]); lf?.mat('leaf', 'leaf_a', jig(q.tint, .9 + r() * .3), { seed: r() * 255 | 0 }); for (const e of [1, -1]) lf?.quad([[-L / 2 + .8, h + .06, x], [L / 2 - .8, h + .06, x], [L / 2 - .8, h + .3, x + e * .34], [-L / 2 + .8, h + .3, x + e * .34]], [0, .8, e * .6], [[0, 1], [L / .5, 1], [L / .5, .04], [0, .04]], .8); }
  for (let a = -L / 2 + 1; a < L / 2; a += 6) for (const x of [-2.4, 0, 2.4]) m.bar([a, 0, x], [a, x ? 1 : 1.65, x], .05);
}

// ───────── 围墙、大门 ─────────
const G0 = -28, G1 = -16, W: P[] = [[G1, 72], [84, 72], [97, 60], [97, -58], [84, -72], [-84, -72], [-97, -58], [-97, 60], [-84, 72], [G0, 72]]; // 大门开在 s = −28 到 −16
const stone: RGB = mx(MC.concrete, MC.sand, .18, 1.02), sheet: RGB = mx(MC.alloy, MC.concrete, .25, 1);
/** 混凝土碎块垒的墙，顶上插雨棚板和钢筋（36） */
function wall(m: Mesh, a: P, b: P, lod: number, gy: GY, seed: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dt = (b[1] - a[1]) / L, r = rng(seed), p0 = at(a[0], a[1]), ux = U[0] * dx + V[0] * dt, uz = U[1] * dx + V[1] * dt, y = gy(p0[0] + ux * L / 2, p0[1] + uz * L / 2); m.frame(p0[0], y, p0[1], ux, uz); m.aoLo = .7;
  m.mat('plain', 'concrete_worn', stone, { seed, wear: .8, green: .12 }); if (lod < 2) { m.box(L / 2, -1, 0, L / 2, 2.6, .3); m.mat('plain', 'corrugated', sheet, { seed, wear: .7 }); m.box(L / 2, 2.6, .1, L / 2, 3.5, .04); return; }
  const near = lod > 2; if (!near) m.box(L / 2, -1, 0, L / 2, 2.5, .3); else { m.box(L / 2, -1, 0, L / 2, 2.2, .2); for (let c = 0; c < 4; c++) for (let s = c % 2 ? -.4 : 0; s < L;) { const w = .9 + r() * 1.1, e = Math.min(L, s + w), v = .84 + r() * .28; if (e - Math.max(0, s) > .25) { m.mat('plain', r() < .2 ? 'concrete_panel' : 'concrete_worn', jig(r() < .12 ? mx(MC.rust, MC.concrete, .5) : stone, v), { seed: seed + c * 31 + (s * 7 | 0), wear: .6 + r() * .4, green: c ? .05 : .22, soot: r() * .3 }); m.box((Math.max(0, s) + e) / 2, c * .63 - .02, (r() - .5) * .12, (e - Math.max(0, s)) / 2 - .015, c * .63 + .6 + r() * .06, .27 + r() * .07); } s = e; } }
  for (let s = .2; s < L - .8;) { const w = 1.3 + r() * 1.2, h = .7 + r() * .75, k = (r() - .5) * .5, z = (r() - .5) * .16; if (r() < .8) { m.mat('plain', 'corrugated', jig(r() < .3 ? mx(MC.canvas, MC.rust, .4) : sheet, .8 + r() * .35), { seed: seed + (s * 9 | 0), wear: .5 + r() * .5 }); for (const e of [1, -1]) m.quad([[s, 2.25, z], [s + w, 2.25, z], [s + w + (r() - .5) * .1, 2.45 + h, z + k], [s, 2.45 + h, z + k]], [0, -k * e * .5, e], [[s, 0], [s + w, 0], [s + w, h], [s, h]]); } s += w * .96; }
  if (near) { m.mat('plain', 'rust', mx(MC.rust, MC.graphite, .3), { seed, wear: 1 }); for (let s = .5; s < L; s += .7 + r() * 1.3) m.bar([s, 2.2, 0], [s + (r() - .5) * .5, 3.2 + r() * .8, (r() - .35) * .9], .035); }
}
function gate(m: Mesh, y: number, lod: number, freed: boolean) {
  const g = at((G0 + G1) / 2, 72), H = 3.3; m.frame(g[0], y, g[1], U[0], U[1]); for (const e of [-1, 1]) { m.mat('panelwall', 'concrete_worn', stone, { seed: 9 + e, wear: .8 }); m.box(e * 6.3, -1, 0, .55, 3.9, .55); }
  // 新联盟接管后大门敞开
  for (const e of [-1, 1]) { const o = freed ? 1.35 : 0, cx = Math.cos(o), sx = -Math.sin(o), hx = e * 5.7, p = (d: number, h: number, z = 0): number[] => [hx - e * d * cx - z * sx * e, h, d * sx + z * cx]; m.mat('plain', 'rust', mx(MC.rust, MC.graphite, .35, .95), { seed: 40 + e, wear: 1 }); for (const f of [1, -1]) m.quad([p(0, .12, f * .04), p(5.6, .12, f * .04), p(5.6, H, f * .04), p(0, H, f * .04)], [f * sx * e * -1, 0, f * cx], [[0, 0], [5.6, 0], [5.6, H], [0, H]]); if (lod > 1) { m.mat('metal', 'rust', mx(MC.graphite, MC.rust, .3), { wear: .9 }); for (const h of [.16, 1.7, H]) m.bar(p(0, h), p(5.6, h), .13); for (const d of [0, 2.8, 5.6]) m.bar(p(d, .12), p(d, H), .11); m.bar(p(0, .2), p(5.6, 1.7), .08); } }
  // 战前农家乐的门头：两根立柱挑着一块旧招牌
  m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .45, .9), { wear: .9 }); for (const e of [-1, 1]) m.bar([e * 6.3, 3.8, 0], [e * 6.3, 6.4, 0], .16); m.bar([-6.3, 6.4, 0], [6.3, 6.4, 0], .16); m.bar([-6.3, 4.9, 0], [6.3, 4.9, 0], .12); m.mat('sign', 'plaster', mx(MC.canvas, MC.rust, .25, 1.05), { seed: 21, wear: 1 }); m.box(0, 5, 0, 3.6, 6.3, .06, { bottom: true });
}

// ───────── 院里的东西 ─────────
const wheel = (m: Mesh, s: number, t: number, R: number, w: number, n = 12) => m.limb([[s, R, t - w / 2], [s, R, t + w / 2]], [R, R], n, true);
/** 双头牛（128） */
export function cow(m: Mesh, s: number, t: number, a: number, seed: number) {
  const p = [s, t], ca = Math.cos(a), sa = Math.sin(a), q = (x: number, h: number, z: number) => [p[0] + ca * x - sa * z, h, p[1] + sa * x + ca * z]; m.mat('plain', 'mud', jig(seed % 3 ? mx(MC.soil, MC.graphite, .35, .9) : mx(MC.canvas, MC.concrete, .5, 1.1), 1), { seed, wear: .4 });
  m.limb([q(-1.15, 1.12, 0), q(-.7, 1.18, 0), q(.1, 1.12, 0), q(.75, 1.24, 0), q(1.05, 1.22, 0)], [.2, .45, .5, .44, .2], 9, true); for (const [x, z] of [[-.85, .26], [-.85, -.26], [.7, .24], [.7, -.24]]) m.limb([q(x, 1, z), q(x + .04, .5, z), q(x, 0, z)], [.17, .09, .08], 6, true); m.limb([q(-1.2, 1.35, 0), q(-1.38, .7, 0)], [.05, .03], 4);
  for (const e of [1, -1]) { m.limb([q(.9, 1.3, e * .12), q(1.3, 1.5, e * .3), q(1.45, 1.52, e * .36), q(1.85, 1.28, e * .42)], [.24, .19, .2, .1], 7, true); m.mat('plain', 'plaster', mx(MC.sand, MC.ceramic, .4), { seed, wear: .6 }); for (const f of [1, -1]) m.limb([q(1.42, 1.66, e * .36 + f * .12), q(1.5, 1.86, e * .36 + f * .24)], [.035, .012], 4); m.mat('plain', 'mud', mx(MC.soil, MC.graphite, .4, .85), { seed, wear: .4 }); }
}
/** 篷车（128） */
export function wagon(m: Mesh, lod: number, seed: number) {
  m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .35), { seed, wear: .8 }); m.box(0, .85, 0, 2, 1.45, .95, { bottom: true }); m.bar([2, .95, 0], [4.1, .7, 0], .12); m.mat('plain', 'plaster', mx(MC.canvas, MC.ceramic, .35, 1.05), { seed, wear: .6 }); const n = 8, f = (i: number): P => { const a = Math.PI * i / n; return [Math.cos(a) * .98, 1.45 + Math.sin(a) * 1.15]; };
  for (let i = 0; i < n; i++) { const [z0, y0] = f(i), [z1, y1] = f(i + 1), a = Math.PI * (i + .5) / n; m.quad([[-2, y0, z0], [1.9, y0, z0], [1.9, y1, z1], [-2, y1, z1]], [0, Math.sin(a), Math.cos(a)], [[0, i * .4], [4, i * .4], [4, i * .4 + .4], [0, i * .4 + .4]]); m.quad([[-2, y0 - .03, z0 * .97], [1.9, y0 - .03, z0 * .97], [1.9, y1 - .03, z1 * .97], [-2, y1 - .03, z1 * .97]], [0, -Math.sin(a), -Math.cos(a)], [[0, 0], [4, 0], [4, .4], [0, .4]], .4); }
  m.mat('plain', 'bark', mx(MC.soil, MC.graphite, .3), { seed, wear: .9 }); for (const s of [-1.25, 1.25]) for (const t of [-1.08, 1.08]) wheel(m, s, t, .6, .12, lod > 2 ? 14 : 8);
}
/** 拖拉机（526） */
export function tractor(m: Mesh, seed: number) {
  const c = seed % 2 ? mx(MC.rust, hexRGB(LOOK.union.main), .7, 1.05) : mx(MC.rust, MC.canvas, .2, 1.3); m.mat('plain', 'plaster', c, { seed, wear: .5 }); m.box(.75, .75, 0, .95, 1.45, .36, { bottom: true }); m.box(-.75, .7, 0, .55, 1.15, .5, { bottom: true }); for (const e of [1, -1]) m.box(-.8, 1.15, e * .72, .62, 1.24, .2, { bottom: true }); m.mat('metal', 'rust', MC.graphite, { seed, wear: .6 });
  for (const [s, t] of [[-1.35, .5], [-1.35, -.5], [-.1, .5], [-.1, -.5]]) m.bar([s, 1.1, t], [s, 2.35, t], .06); m.box(-.72, 2.35, 0, .85, 2.42, .68, { bottom: true }); m.bar([1.1, 1.45, .2], [1.1, 2.2, .2], .07); m.box(-.85, 1.15, 0, .22, 1.35, .24); m.mat('plain', 'asphalt', jig(MC.graphite, .55), { seed, wear: .7 }); for (const e of [1, -1]) { wheel(m, -.8, e * .72, .78, .36, 16); wheel(m, 1.25, e * .55, .42, .22, 12); }
}
const lamp = (m: Mesh, s: number, y: number, t: number) => { m.mat('lamp', 'concrete', [1, 1, 1], { lit: 1 }); m.box(s, y, t, .13, y + .13, .13, { bottom: true }); };

/** 按章节摆出整个农庄。ch 为 0、288 或 526：之前最近一次变化 */
export function farm(ch: number, e: { blds: Bld[]; streets: Street[]; areas: Area[]; items: Item[] }): void {
  const freed = ch >= 288, r = rng(3617), { areas, items, blds, streets } = e, item = (s: number, t: number, R: number, min: number, build: Item['build']) => { const p = at(s, t); items.push({ x: p[0], z: p[1], r: R, min, build }); };
  /** 以 (s, t) 为原点、转 a 度摆一件东西 */
  const put = (s: number, t: number, a: number, R: number, min: number, f: (m: Mesh, lod: number) => void) => item(s, t, R, min, (m, y, lod) => { const p = at(s, t), k = AN + a; m.frame(p[0], y, p[1], Math.cos(k), Math.sin(k)); m.aoLo = .7; f(m, lod); });
  /** 刚摆的那件东西上有一盏灯，登记给远处的夜景：离地高度、强度 */
  const far = (h: number, I: number) => { const q = items[items.length - 1]; q.lamps = [q.x, q.z, h, I, h * 2]; };
  const bld = (s: number, t: number, a: number, b: number, h: number, sty: StyName, mat: Layer, tint: RGB, o: Partial<Bld> = {}, turn = 0) => { const p = at(s, t), k = AN + turn; blds.push({ x: p[0], z: p[1], ux: Math.cos(k), uz: Math.sin(k), a, b, h, m: M.Box, sty, mat, tint, roof: 'concrete', rtint: mx(MC.concrete, MC.soil, .15), seed: Math.abs(Math.round(s * 13 + t * 7)) & 65535, keep: 1, lean: 0, dir: 0, lit: .8, hive: 0, wear: .6, green: .05, soot: .1, ...o }); };

  /** 地上的一片斑：q 是一圈控制点，连成平滑的边，由外到里分四层变浓，看不出边线 */
  const blot = (q: P[], c: Area['c'], a: number) => { const n = q.length, cx = q.reduce((v, p) => v + p[0], 0) / n, cz = q.reduce((v, p) => v + p[1], 0) / n, edge = Array.from({ length: n * 4 }, (_, i): P => { const k = i >> 2, t = (i & 3) / 4, at4 = (d: number) => q[(k + d + n) % n], f = (j: 0 | 1) => { const [A, B, D, E] = [at4(-1)[j], at4(0)[j], at4(1)[j], at4(2)[j]]; return B + t * (D - A + t * (2 * A - 5 * B + 4 * D - E + t * (3 * (B - D) + E - A))) / 2; }; return [f(0), f(1)]; }); for (const g of [1, .86, .72, .56]) areas.push({ p: edge.map(([x, z]) => [cx + (x - cx) * g, cz + (z - cz) * g]), c, a: 1 - (1 - a) ** .25 }); };
  // 田埂和荒草是底色，地块画在上面
  /* 地表的耕地材质比边界多出十几米，露出来是一圈沙色毛边，底色往外多铺两圈，由浓到淡 */ const mid: P = [0, 1].map(k => BROWN.reduce((n, p) => n + p[k], 0) / BROWN.length) as P, grow = (m: number): P[] => BROWN.map(([x, z]) => { const k = 1 + m / Math.hypot(x - mid[0], z - mid[1]); return [mid[0] + (x - mid[0]) * k, mid[1] + (z - mid[1]) * k]; }), ground = mx(MC.olive, MC.straw, .38, .84);
  areas.push({ p: grow(38), c: mx(MC.olive, MC.straw, .2, .72), a: .5 }, { p: grow(24), c: mx(MC.olive, MC.straw, .28, .76), a: .8 }, { p: BROWN, c: ground }); const road: P[] = [at(-359, 61), at(-250, 84), at(-100, 136), at(20, 186), at(104, 216), at(210, 292)], clear = (p: P) => { for (let i = 0; i < road.length - 1; i++) { const a = road[i], b = road[i + 1], x = b[0] - a[0], z = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z))); if (Math.hypot(p[0] - a[0] - x * k, p[1] - a[1] - z * k) < 15) return false; } return true; };
  // 五百多亩：120×56 米一块，约十亩，离大院近的先种
  const PS = 126, PT = 62, plots: { s: number; t: number; d: number }[] = []; for (let i = -7; i <= 7; i++) for (let j = -13; j <= 13; j++) { const s = i * PS, t = (j + .5) * PT, ok = [-1, -.33, .33, 1].every(a => [-1, 0, 1].every(b => { const p = at(s + a * 60, t + b * 28); return inside(BROWN, p[0], p[1]) && clear(p); })); if (ok && !(Math.abs(s) < 160 && Math.abs(t) < 101) && !(s > -90 && s < 40 && t > 0 && t < 190)) plots.push({ s, t, d: Math.hypot(s, t * 1.25) + r() * 60 }); } plots.sort((a, b) => a.d - b.d);
  const order: Kind[] = ['tent', 'tent', 'bed', 'tent', 'leaf', 'wheat', 'tent', 'bed', 'yam', 'tent', 'wheat', 'leaf', 'beet', 'tent', 'yam', 'ripe', 'wheat', 'leaf', 'bed', 'wheat', 'kam', 'yam', 'ripe', 'wheat', 'corn', 'kam', 'leaf', 'wheat', 'yam', 'beet', 'wheat', 'kam', 'ripe', 'corn', 'wheat', 'kam', 'yam', 'wheat', 'leaf', 'beet', 'wheat', 'ripe', 'kam', 'yam', 'wheat', 'corn', 'wheat', 'kam', 'yam', 'wheat'];
  plots.forEach(({ s, t }, i) => {
    const k: Kind = order[i] ?? 'rest', S0 = s - 60, S1 = s + 60, T0 = t - 28, T1 = t + 28, sd = 1000 + i * 17;
    if (k === 'rest') { // 撂荒的地：长草、留茬、露土、返青四种，旧垄还看得出，草和裸土一片一片的
      const w = r(), g0 = rng(sd ^ 0x5a), f = g0(), c = f < .34 ? mx(MC.olive, MC.straw, .22, .8) : f < .62 ? mx(MC.straw, MC.soil, .4, .8) : f < .82 ? mx(MC.soil, MC.olive, .45, .86) : mx(MC.olive, MC.soil, .12, .66); areas.push({ p: quad(S0, T0, S1, T1 - 1.5), c: jig(mx(c, MC.soil, w * .15), .92 + g0() * .16), a: .85, rows: { u: U, s: 1.8, c: mx(c, MC.soil, .35, .8), o: C } });
      for (let q = 0; q < 6; q++) { const x = S0 + 14 + g0() * 92, z = T0 + 9 + g0() * 38, R = 5 + g0() * 11, dry = g0() < .4; blot(Array.from({ length: 9 }, (_, n) => { const e = .6 + g0() * .6; return at(Math.max(S0, Math.min(S1, x + Math.cos(n * .698) * R * 1.6 * e)), Math.max(T0, Math.min(T1, z + Math.sin(n * .698) * R * .8 * e))); }), dry ? mx(MC.soil, MC.sand, .3, .95) : mx(MC.olive, MC.soil, .2, .6), dry ? .4 : .5); }
      for (let q = 0; q < 3; q++) { const x = s - 40 + q * 40; item(x, t, 34, 3, (_m, _y, _l, gy, lf) => { if (!lf) return; const g = rng(sd + q); for (let n = 0; n < 60; n++) { const p = at(x + (g() - .5) * 38, t + (g() - .5) * 54); if (noise2(p[0] / 14, p[1] / 14, 5) > -.1) shrub(lf, p[0], gy(p[0], p[1]), p[1], .4 + g() * .6, g, g() < .75); } }); } return; }
    if (k === 'tent') { areas.push({ p: quad(S0, T0, S1, T1), c: mx(MC.soil, MC.sand, .3, .9) }); for (const a of [-30.5, 30.5]) for (let j = 0; j < 6; j++) { const x = s + a, z = T0 + 5 + j * 9.2; areas.push({ p: quad(x - 28, z - 4, x + 28, z + 4), c: mx(MC.ceramic, MC.canvas, .15 + r() * .15, .98) }); item(x, z, 30, 1, (m, _y, lod, gy, lf) => tent(m, lf, x, z, 56, lod, gy, sd + j * 3 + (a > 0 ? 50 : 0))); } return; }
    if (k === 'kam') { // 卡姆树：行距六米，黄绿色的果子（76）
      areas.push({ p: quad(S0, T0, S1, T1), c: mx(MC.olive, MC.soil, .35, .82) }); for (const a of [-30, 30]) for (const b of [-14, 14]) item(s + a, t + b, 36, 1, (m, _y, lod, gy, lf) => { const g = rng(sd + a + b * 3); for (let x = -27; x <= 27; x += 6) for (let z = -11.5; z <= 12; z += 5.8) { if (g() < .06) continue; const p = at(s + a + x + (g() - .5), t + b + z + (g() - .5) * .8), y = gy(p[0], p[1]), h = 4.4 + g() * 1.4; tree(m, lf, p[0], y, p[1], h, rng(g() * 1e9 | 0), Math.min(lod, 2)); if (lod < 3) continue; m.mat('plain', 'plaster', mx(MC.straw, MC.olive, .3, 1.35), { seed: 7, wear: .2 }); for (let n = 0; n < 5; n++) { const w = g() * 6.28; m.tube(Math.cos(w) * h * .3, h * (.42 + g() * .22), Math.sin(w) * h * .3, .05, h * .56 + .12, .07, 5); } } }); return;
    }
    // 庄稼地：分三四条，深浅略有不同；近处画垄
    const q = CROPS[k], n = 3 + (r() * 2 | 0); for (let j = 0; j < n; j++) { const v = .92 + r() * .16; areas.push({ p: quad(S0, T0 + 56 * j / n, S1, T0 + 56 * (j + 1) / n - .4), c: jig(q.c, v), rows: { u: U, s: q.s, c: jig(q.d, v), o: C } }); }
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { const s0 = S0 + a * 40, t0 = T0 + b * 28; item(s0 + 20, t0 + 14, 26, 2, (m, _y, lod, gy, lf) => strips(m, lf, q, s0, t0, s0 + 40, t0 + 28, lod, gy, sd + a * 2 + b)); }
    if (k === 'corn') for (let j = 0; j < 7; j++) { const x = S0 + 10 + r() * 100, z = T0 + 6 + r() * 44; put(x, z, 0, 1.4, 2, (m, lod) => { m.mat('plain', 'foliage', mx(MC.straw, MC.canvas, .35, 1.1), { seed: j, wear: .5 }); m.tube(0, -.1, 0, .95, 1.5, .4, lod > 2 ? 9 : 5); m.tube(0, 1.5, 0, .4, 2.05, .62, lod > 2 ? 9 : 5); }); }
    if (k === 'ripe' || k === 'corn') for (let j = 0; j < 5; j++) put(S0 + 6 + r() * 108, T1 + 1.4, r() * .5, 1.2, 2, m => { m.mat('plain', 'grass', mx(MC.straw, MC.sand, .3, 1.15), { seed: j * 9, wear: .5 }); m.limb([[-.6, .72, 0], [.6, .72, 0]], [.75, .75], 12, true); }); // 草捆
    if (i % 5 === 0) put(s + 18, t + 6, r() * 6, 1.2, 3, m => { m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .4), { wear: .9 }); m.bar([0, 0, 0], [0, 1.9, 0], .07); m.bar([0, 1.45, -.8], [0, 1.45, .8], .06); m.mat('plain', 'plaster', mx(MC.vaultBlue, MC.canvas, .5), { seed: i, wear: .9 }); m.box(0, .85, 0, .1, 1.55, .34, { bottom: true }); m.box(0, 1.35, 0, .08, 1.52, .75, { bottom: true }); m.mat('plain', 'plaster', MC.canvas, { wear: .8 }); m.tube(0, 1.62, 0, .13, 1.9, .11, 7); m.tube(0, 1.86, 0, .3, 1.9, .28, 9); m.tube(0, 1.9, 0, .15, 2.06, .1, 7); }); // 稻草人
  });

  // 紧挨院墙的小块地：院墙到机耕道外侧，种费工的菜、烟叶、甜菜和羊角薯
  const by: [Exclude<Kind, 'tent' | 'kam' | 'rest'>, number, number, number, number][] = [['leaf', 115, -82, 184, -30], ['bed', 115, -26, 184, 24], ['yam', 117, 28, 184, 82], ['beet', -184, -82, -113, -34], ['corn', -184, -30, -111, 20], ['leaf', -184, 24, -118, 70], ['bed', 0, 96, 62, 140], ['yam', 66, 96, 112, 160], ['wheat', -14, 144, 60, 164]]; by.forEach(([k, s0, t0, s1, t1], i) => { const q = CROPS[k], n = Math.max(1, Math.round((t1 - t0) / 17)); for (let j = 0; j < n; j++) { const v = .92 + r() * .16; areas.push({ p: quad(s0, mix(t0, t1, j / n), s1, mix(t0, t1, (j + 1) / n) - .5), c: jig(q.c, v), rows: { u: U, s: q.s, c: jig(q.d, v), o: C } }); } const A = Math.ceil((s1 - s0) / 40), B = Math.ceil((t1 - t0) / 30); for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) { const x0 = mix(s0, s1, a / A), x1 = mix(s0, s1, (a + 1) / A), z0 = mix(t0, t1, b / B), z1 = mix(t0, t1, (b + 1) / B); item((x0 + x1) / 2, (z0 + z1) / 2, 26, 2, (m, _y, lod, gy, lf) => strips(m, lf, q, x0, z0, x1, z1, lod, gy, 4000 + i * 37 + a * 5 + b)); } });

  // 泥路：大门 → 公路，田间两条机耕道
  const S = (p: P[], hw: number): Street => ({ p, hw, cls: RoadCls.Dirt, seed: Math.abs(Math.round(p[0][0] * 7 + p[0][1])), ruin: 0 }); streets.push(S([at(-22, 60), at(-22, 90), at(-26, 128), at(-34, 160)], 3), S([at(-300, 101), at(-180, 98), at(-110, 86), at(-104, 0), at(-106, -84), at(0, -86), at(110, -84), at(106, 0), at(112, 86), at(20, 90), at(-22, 92)], 2.2), S([at(106, -84), at(190, -92), at(400, -92)], 2), S([at(-106, -84), at(-190, -92), at(-420, -92)], 2), S([at(62, -86), at(63, -250), at(63, -430)], 2), S([at(-62, -86), at(-63, -250), at(-63, -430)], 2));

  // ── 大院 ──
  areas.push({ p: W.map(([s, t]) => at(s, t)), c: mx(MC.soil, MC.sand, .34, .98) }); for (let i = 0; i < 26; i++) { const s = (r() - .5) * 176, t = (r() - .5) * 128, a = 4 + r() * 11, p = Array.from({ length: 8 }, (_, k) => at(s + Math.cos(k * .785) * a * (.7 + r() * .5), t + Math.sin(k * .785) * a * (.5 + r() * .4))); blot(p, mx(MC.soil, r() < .4 ? MC.olive : MC.asphalt, .3 + r() * .3, .95), .42); }
  for (let i = 0; i < W.length - 1; i++) { const a = W[i], b = W[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 24)); for (let k = 0; k < n; k++) { const p: P = [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)], q: P = [mix(a[0], b[0], (k + 1) / n), mix(a[1], b[1], (k + 1) / n)]; item((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, L / n / 2 + 2, 1, (m, _y, lod, gy) => wall(m, p, q, lod, gy, 300 + i * 40 + k)); } }
  item(-22, 72, 9, 1, (m, y, lod) => gate(m, y, lod, freed));
  for (const [s, t] of [[88, 63], [88, -63], [-88, -63], [-88, 63], [-9, 66]]) { put(s, t, 0, 4, 1, (m, lod) => { // 岗台
    m.mat('metal', 'rust', mx(MC.graphite, MC.rust, .45), { seed: s, wear: .9 }); for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) m.bar([a * 1.15, -.5, b * 1.15], [a, 6.6, b], .13); if (lod > 1) for (const h of [.4, 2.2]) for (const f of [1, -1]) { m.bar([-1.4, h, f * 1.42], [1.4, h + 1.7, f * 1.36], .07); m.bar([f * 1.42, h, 1.4], [f * 1.36, h + 1.7, -1.4], .07); } m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .3), { wear: .9 }); m.box(0, 4.1, 0, 1.6, 4.25, 1.6, { bottom: true }); m.mat('plain', 'corrugated', sheet, { seed: t, wear: .8 }); for (const f of [1, -1]) { m.box(0, 4.25, f * 1.55, 1.6, 5.2, .03); m.box(f * 1.55, 4.25, 0, .03, 5.2, 1.6); } m.box(0, 6.6, 0, 1.9, 6.68, 1.9, { bottom: true }); lamp(m, 0, 6.42, 0); }); far(6.4, 3); }
  // 农家乐主楼：两层坡顶，侧翼带廊；院里一棵老树
  const brick: RGB = mx(MC.ceramic, MC.canvas, .32, .98), tile: RGB = mx(MC.rust, MC.graphite, .32, 1.12); bld(30, -38, 13, 6, 6.6, 'house', 'plaster', brick, { m: M.House, roof: 'roof_tile', rtint: tile, wear: .55 }); bld(49, -28, 5, 9, 3.4, 'house', 'brick', mx(MC.rust, MC.concrete, .5), { m: M.House, roof: 'roof_tile', rtint: tile, wear: .7 }); bld(12, -38, 5, 4.6, 3.3, 'house', 'plaster', brick, { m: M.House, roof: 'roof_tile', rtint: jig(tile, .92), wear: .65 });
  put(30, -28.6, 0, 14, 1, (m, lod) => { m.mat('plain', 'paving', mx(MC.concrete, MC.sand, .3), { wear: .6 }); m.box(0, -.3, 0, 12.4, .22, 3.2); m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .3), { wear: .8 }); for (let s = -12; s <= 12; s += 4) m.bar([s, .2, 2.9], [s, 2.8, 2.9], .16); m.bar([-12.4, 2.85, 2.9], [12.4, 2.85, 2.9], .16); if (lod > 1) for (let s = -12; s <= 12; s += .8) m.bar([s, 3.05, -3.1], [s, 2.98, 3.4], .07); lamp(m, 0, 2.6, 2.8); }); far(2.6, 1.5); item(8, -18, 7, 1, (m, y, lod, _g, lf) => { const p = at(8, -18); tree(m, lf, p[0], y, p[1], 11, rng(88), lod); });
  put(38, -38, 0, 2, 1, m => { m.mat('plain', 'brick', mx(MC.rust, MC.graphite, .3), { soot: .6, wear: .8 }); m.box(0, 5, 0, .55, 10.6, .45); });
  // 粮仓、油料仓、发电机房、牛棚、农具棚
  bld(-58, -44, 16, 9, 7.5, 'shed', 'corrugated', mx(MC.canvas, MC.rust, .35, .95), { m: M.Shed, roof: 'corrugated', rtint: mx(MC.rust, MC.concrete, .4, .95) }); bld(-22, -54, 11, 7, 5.6, 'shed', 'corrugated', mx(MC.alloy, MC.rust, .3), { m: M.Shed, roof: 'corrugated', rtint: mx(MC.alloy, MC.graphite, .35) }); bld(-22, -36, 5, 3.6, 3.4, 'plant', 'brick', mx(MC.rust, MC.concrete, .35), { roof: 'corrugated', rtint: mx(MC.graphite, MC.rust, .3), soot: .6 }); bld(74, 12, 7, 12, 4.6, 'shed', 'corrugated', mx(MC.canvas, MC.alloy, .4, .9), { m: M.Shed, roof: 'corrugated', rtint: mx(MC.rust, MC.canvas, .3) }, 0);
  put(-15.5, -36, 0, 2, 1, m => { m.mat('plain', 'rust', mx(MC.graphite, MC.rust, .5), { soot: .8, wear: 1 }); m.tube(0, 0, 0, .3, 9, .24, 10); });
  put(-4, -53, 0, 9, 1, (m, lod) => { for (let i = 0; i < 4; i++) { const t = -6 + i * 3.6; m.mat('metal', 'rust', i % 2 ? mx(MC.alloy, MC.rust, .3) : mx(MC.rust, MC.canvas, .3), { seed: i, wear: .7 }); m.limb([[-3.4, 1.75, t], [-3.1, 1.75, t], [3.1, 1.75, t], [3.4, 1.75, t]], [.7, 1.35, 1.35, .7], lod > 1 ? 14 : 8, true); m.mat('plain', 'concrete_worn', stone, { wear: .7 }); for (const s of [-2, 2]) m.box(s, -.3, t, .25, .75, 1.1); } if (lod < 2) return; m.mat('metal', 'rust', mx(MC.graphite, MC.alloy, .3), { wear: .7 }); m.bar([3.9, 1, -6.4], [3.9, 1, 5.4], .12); for (let i = 0; i < 4; i++) m.bar([3.3, 1.2, -6 + i * 3.6], [3.9, 1, -6 + i * 3.6], .1); }); // 生物质油罐（288）
  const heap = rng(91); for (let i = 0; i < 22; i++) { const s = -40.4 + (i % 6) * 1.05 + heap() * .2, t = -47 - (i / 6 | 0) * 1.1, c = heap(); put(s, t, 0, .7, 2, (m, lod) => { m.mat('metal', 'rust', c < .4 ? mx(MC.vaultBlue, MC.rust, .45, 1.1) : mx(MC.rust, MC.canvas, .25), { seed: i * 5, wear: .8 }); m.tube(0, 0, 0, .42, 1.15, .42, lod > 2 ? 12 : 7); }); }
  put(58, 14, 0, 16, 2, (m, lod) => { // 牛圈
    m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .35), { wear: .9 }); const f = (a: P, b: P) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 2.4); for (let i = 0; i <= n; i++) m.bar([mix(a[0], b[0], i / n), -.3, mix(a[1], b[1], i / n)], [mix(a[0], b[0], i / n), 1.35, mix(a[1], b[1], i / n)], .12); for (const h of [.5, .85, 1.2]) m.bar([a[0], h, a[1]], [b[0], h, b[1]], .07); }; f([-9, -12], [8, -12]); f([-9, -12], [-9, 12]); f([-9, 12], [8, 12]); if (lod < 3) return; m.mat('plain', 'concrete_worn', stone, { wear: .7 }); m.box(4, 0, 0, .5, .55, 5); const q = rng(128); for (let i = 0; i < 9; i++) cow(m, -6.5 + (i % 3) * 4 + q(), -8 + (i / 3 | 0) * 7 + q() * 2, q() * 6.28, i); });
  for (const [s, t, a] of [[-34, 26, .15], [-41, 34, -.1], [-52, 28, 1.2]]) put(s, t, a, 4.5, 2, (m, lod) => wagon(m, lod, s));
  // 沼气池（12）、堆肥、水井
  for (const [i, s] of [-80, -71, -62].entries()) put(s, 40, 0, 4, 1, (m, lod) => { m.mat('panelwall', 'concrete_worn', jig(stone, .9), { seed: i, wear: .8, green: .3 }); m.tube(0, -.5, 0, 3.6, .9, 3.6, lod > 1 ? 18 : 9); m.mat('plain', 'rust', mx(MC.graphite, MC.rust, .4), { seed: i, wear: .9 }); m.tube(0, .9, 0, 3.1, 1.9, 2.3, lod > 1 ? 18 : 9, false); m.tube(0, 1.9, 0, 2.3, 2.4, .2, lod > 1 ? 18 : 9); m.bar([0, 2.3, 0], [0, 3, 0], .12); m.bar([0, 3, 0], [4.5, 3, -4], .1); });
  for (let i = 0; i < 6; i++) put(-84 + i * 5.5, 54, r(), 3, 2, (m, lod) => { m.mat('plain', 'mud', mx(MC.soil, MC.graphite, .3, .85), { seed: i, wear: .7 }); m.tube(0, -.2, 0, 2.3, 1.5, .3, lod > 2 ? 11 : 6); });
  put(-4, 4, 0, 2, 2, m => { m.mat('plain', 'concrete_worn', stone, { wear: .8, green: .2 }); m.tube(0, -.4, 0, 1, .85, 1, 14, false); m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .3), { wear: .8 }); for (const f of [1, -1]) m.bar([0, 0, f * 1.05], [0, 2.3, f * 1.05], .13); m.bar([0, 2.2, -1.2], [0, 2.2, 1.2], .16); });
  // 晾红肋叶的架子
  for (let i = 0; i < 5; i++) put(-70 + i * 5, 2, 1.5708, 9, 2, (m, lod) => { m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .35), { wear: .8 }); for (const s of [-7, -2.3, 2.3, 7]) m.bar([s, 0, 0], [s, 2.5, 0], .1); m.bar([-7.2, 2.4, 0], [7.2, 2.4, 0], .08); m.bar([-7.2, 1.3, 0], [7.2, 1.3, 0], .06); m.mat('plain', 'foliage', mx(MC.rust, MC.straw, .45, .95), { seed: i, wear: .6 }); for (const h of [2.35, 1.25]) for (const f of [1, -1]) if (lod > 1) m.quad([[-7, h - .85, f * .05], [7, h - .85, f * .05], [7, h, 0], [-7, h, 0]], [0, .1, f], [[0, 0], [28, 0], [28, 1], [0, 1]]); });
  // 住人的地方：之前是挤在西北角的窝棚，接管后改成两排宿舍，窝棚拆掉大半
  const hut = rng(200); for (let i = 0; i < 44; i++) { const s = -90 + (i % 11) * 4.6 + hut() * 1.2, t = -36 + (i / 11 | 0) * 4.8 + hut(), c = hut(); if (Math.abs(s + 58) < 18 && t < -32 || t > -14) continue; if (freed ? c > .6 || t > -30 : s > -60 && t > -32) continue; bld(s, t, 1.7 + hut() * .5, 1.3 + hut() * .4, 2 + hut() * .5, 'shack', c < .5 ? 'corrugated' : 'rust', jig(mx(MC.canvas, MC.rust, hut()), .9), { roof: 'corrugated', rtint: mx(MC.rust, MC.canvas, hut()), wear: .9, soot: .4, lit: .25 }, (hut() - .5) * .3); }
  if (!freed) { for (let i = 0; i < 26; i++) { const s = 6 + (i % 9) * 5, t = 34 + (i / 9 | 0) * 6.4; bld(s + hut(), t + hut(), 1.9, 1.5, 2.1, 'shack', hut() < .5 ? 'corrugated' : 'plaster', mx(MC.canvas, MC.rust, hut()), { roof: 'corrugated', rtint: mx(MC.rust, MC.canvas, hut()), wear: .95, lit: .2 }, (hut() - .5) * .4); } put(-38, 84, .2, 3, 2, m => { m.mat('plain', 'bark', mx(MC.soil, MC.graphite, .4), { wear: 1 }); for (const s of [-2, 2]) m.bar([s, -.4, 0], [s, 4, 0], .2); m.bar([-2.5, 3.9, 0], [2.5, 3.9, 0], .2); for (const s of [-1, 1]) m.bar([s, 2.7, 0], [s, 3.85, 0], .03); }); } // 大门外的绞架（36）
  else {
    for (const t of [34, 50]) bld(32, t, 21, 3.6, 5.8, 'panel', 'plaster', mx(MC.ceramic, MC.concrete, .3), { roof: 'corrugated', rtint: mx(MC.alloy, MC.graphite, .3), wear: .2, lit: .8 });
    for (const [i, s] of [-88, -81, -74].entries()) put(s, -20 + i * .2, 0, 4, 1, (m, lod) => { const n = lod > 1 ? 20 : 10; m.mat('metal', 'corrugated', mx(MC.alloy, MC.ceramic, .35), { seed: i, wear: .25 }); m.tube(0, -.4, 0, 3, 9.5, 3, n, false); m.tube(0, 9.5, 0, 3.12, 11.4, .5, n); if (lod > 1) { m.mat('metal', 'rust', MC.graphite, { wear: .4 }); for (let h = 0; h < 9; h += .45) m.bar([3.1, h, -.2], [3.1, h, .2], .04); for (const f of [-.22, .22]) m.bar([3.1, 0, f], [3.1, 9.8, f], .05); } }); // 筒仓
    put(-56, 60, 0, 6, 0, (m, lod) => { m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .3), { wear: .3 }); for (const a of [-2, 2]) for (const b of [-2, 2]) m.bar([a * 1.3, -.5, b * 1.3], [a, 12, b], .24); if (lod > 1) for (const h of [1, 4.6, 8.2]) for (const f of [1, -1]) { m.bar([-2.5, h, f * 2.4], [2.4, h + 3.4, f * 2.2], .09); m.bar([f * 2.4, h, 2.5], [f * 2.2, h + 3.4, -2.4], .09); } m.mat('panelwall', 'concrete', mx(MC.ceramic, MC.concrete, .25), { wear: .25 }); m.tube(0, 11.6, 0, 2.6, 12.4, 3.4, lod > 1 ? 18 : 8, false); m.tube(0, 12.4, 0, 3.4, 16, 3.4, lod > 1 ? 18 : 8, false); m.mat('plain', 'plaster', hexRGB(LOOK.union.main), { wear: .3 }); m.tube(0, 14.6, 0, 3.44, 15.2, 3.44, lod > 1 ? 18 : 8, false); m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .4), { wear: .3 }); m.tube(0, 16, 0, 3.6, 17.2, .3, lod > 1 ? 18 : 8); }); // 水塔
    put(6, 58, 0, 3, 1, m => { m.mat('metal', 'rust', mx(MC.alloy, MC.ceramic, .3), { wear: .2 }); m.tube(0, -.4, 0, .1, 9, .06, 8); m.mat('plain', 'plaster', hexRGB(LOOK.union.main), { wear: .15 }); for (const f of [1, -1]) m.quad([[0, 7.2, f * .01], [2.7, 7.1, .15 + f * .01], [2.7, 8.8, .15 + f * .01], [0, 8.9, f * .01]], [0, 0, f], [[0, 0], [2.7, 0], [2.7, 1.7], [0, 1.7]]); });
    // 水渠：沿机耕道，混凝土槽
    for (const [s0, t0, t1] of [[-68, -90, -430], [68, -90, -430]]) for (let k = 0; k < 17; k++) { const a = mix(t0, t1, k / 17), b = mix(t0, t1, (k + 1) / 17), p = at(s0, (a + b) / 2); if (!inside(BROWN, p[0], p[1])) continue; areas.push({ p: quad(s0 - .7, b, s0 + .7, a), c: mx(MC.concrete, MC.ceramic, .2) }); put(s0, (a + b) / 2, 0, 11, 2, (m, lod) => { const L = (a - b) / 2; m.mat('panelwall', 'concrete', mx(MC.concrete, MC.ceramic, .25), { wear: .4, green: .1 }); for (const f of [1, -1]) m.box(f * .62, -.5, 0, .1, .32, L); if (lod > 1) { m.mat('metal', 'concrete', mx(MC.vaultBlue, MC.olive, .4, .55), { wear: 0 }); m.flat(-.52, -L, .52, L, .14); } }); }
  }
  if (ch >= 526) for (const [s, t, a] of [[56, 40, .3], [61, 46, .2], [120, 95, 1.2], [-130, -91, 3.1], [63, -210, 1.6]]) put(s, t, a, 3, 2, m => tractor(m, Math.abs(s) | 0));
  // 电线杆：公路 → 大院
  const pole: P[] = [[-36, 158], [-31, 126], [-13, 98], [-8, 60], [-10, 24], [-14, -10], [-16, -30]]; pole.forEach((p, i) => { put(p[0], p[1], 0, 18, 1, (m, lod) => { m.mat('plain', 'bark', mx(MC.soil, MC.graphite, .3), { seed: i, wear: .8 }); m.tube(0, -1, 0, .16, 7.6, .11, lod > 1 ? 8 : 4); m.bar([-.9, 7, 0], [.9, 7, 0], .1); const n = pole[i + 1]; if (!n || lod < 2) return; m.mat('metal', 'rust', jig(MC.graphite, .6), { wear: .3 }); for (const e of [-.8, .8]) { let a = [e, 7.1, 0]; for (let k = 1; k <= 5; k++) { const u = k / 5, b = [e + (n[0] - p[0]) * u, 7.1 - 1.1 * 4 * u * (1 - u), (n[1] - p[1]) * u]; m.bar(a, b, .025); a = b; } } if (i > 2) lamp(m, .7, 6.7, .1); }); if (i > 2) far(6.7, 4); });
  farmyard(new Site(e, C, AN), freed, ch >= 526);
  // 路边的旧路牌（36）
  put(-48, 162, -.2, 3, 2, m => { m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .4), { wear: .9 }); for (const s of [-1.1, 1.1]) m.bar([s, -.4, 0], [s, 3.3, 0], .09); m.mat('sign', 'plaster', mx(MC.vaultBlue, MC.canvas, .35), { seed: 77, wear: 1 }); m.box(0, 1.9, 0, 1.5, 3.3, .04, { bottom: true }); });
}
