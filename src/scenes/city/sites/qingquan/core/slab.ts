// 样板的板楼：墙身、退台、风洞、花园一侧的波浪形露台、车流一侧的停靠口、楼顶。每三个开间一件，远近用同一套位置。做法是推测。
import { noise2, rng } from '../../../../../shared/noise.ts';
import type { Mesh } from '../../../mesh.ts';
import { C as MC, mx } from '../../../pal.ts';
import type { P } from '../../../poly.ts';
import { tree } from '../../../roads.ts';
import type { RGB } from '../../../city.ts';
import { Pen, Site } from '../../../north/kit.ts';
import { BAY, FH, LANES, ZONE, face, hollow, row, slabs, type Slab } from './form.ts';

export const INK = { white: mx(MC.ceramic, MC.alloy, .12), pale: mx(MC.ceramic, MC.concrete, .4), silver: mx(MC.alloy, MC.ceramic, .35), steel: mx(MC.alloy, MC.graphite, .45), dark: mx(MC.graphite, MC.alloy, .22), green: mx(MC.olive, MC.straw, .22, 1.22), warm: [1, .86, .64] as RGB, cool: [.8, .92, 1] as RGB, grow: [.93, .42, .86] as RGB, amber: [1, .62, .22] as RGB };
const SKIN: RGB[] = [INK.white, INK.pale, INK.silver, mx(MC.ceramic, MC.canvas, .22), INK.steel, INK.white];
export const hash = (a: number, b: number, c = 0) => { let h = a * 374761393 + b * 668265263 + c * 2147483647 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** 开间线上的层数。荒废以后有的楼顶塌掉一截 */
export const tops = (q: Slab, dead: boolean): number[] => !dead || hash(q.id, 5) > .5 ? q.top : q.top.map((n, i) => Math.max(LANES + 2, n - 12 - 44 * (.5 + .5 * noise2(i * .35 + q.id * 9, 3, 7)) - 16 * hash(i, q.id)));
/** 第 i 间里完整的层数 */ const whole = (T: number[], i: number) => Math.floor(Math.min(T[i], T[i + 1]));
/** 每三十层一道空中街层，那两层是通高的玻璃 */ const LOBBY = 2;
const look = (q: Slab, dead: boolean, o = 0) => ({ seed: q.seed + o, wear: dead ? .82 : .05, green: dead ? .42 : 0, soot: dead ? .3 : 0, lit: dead ? 0 : .8 });
/** 露台挑出多远：沿楼面和高度缓缓起伏 */
const ledge = (q: Slab, s: number, f: number) => 1.6 + 2.5 * (1 + Math.sin(s * .021 + f * .085 + q.id)) + 1.3 * Math.sin(s * .055 - f * .19 + q.id * 2);

export function slabItems(S: Site, dead: boolean) {
  for (const q of slabs) { const T = tops(q, dead); for (let i = 0; i < q.n; i += 3) piece(S, q, T, i, Math.min(q.n, i + 3), dead); }
}
function piece(S: Site, q: Slab, T: number[], i0: number, i1: number, dead: boolean) {
  const s0 = (q.b0 + (i0 + i1) / 2) * BAY, t0 = row(q.k) + q.e * 50, sAt = (i: number) => (q.b0 + i) * BAY - s0, I = (i: number) => face(q, sAt(i) + s0, false) - t0, X = (i: number) => face(q, sAt(i) + s0, true) - t0, skin = dead ? mx(SKIN[q.id * 5 % SKIN.length], mx(MC.concrete, MC.soil, .4), .5, .86) : SKIN[q.id * 5 % SKIN.length], night = mx(MC.graphite, MC.alloy, .42 + .3 * hash(q.id, 8)), L = look(q, dead), Hl = (u: number) => { const i = Math.max(0, Math.min(q.n - 1, Math.floor(u))); return (T[i] + (T[i + 1] - T[i]) * (u - i)) * FH; };
  S.put(s0, t0, 0, 46, 0, p => {
    const { m, lod } = { m: p.f(), lod: p.lod }, cutOf = (i: number) => q.holes.filter(h => i >= h[0] && i < h[1] && h[3] + 4 < whole(T, i)).sort((a, b) => a[2] - b[2]);
    /** 一块墙：u0、u1 是开间位置，上沿可以是斜的。out 是朝车流的一面 */
    const wall = (u0: number, u1: number, out: boolean, y0: number, a1: number, b1: number) => { const F = out ? X : I, a = sAt(u0), b = sAt(u1), w = (u1 - u0) * BAY, x0 = (u0 - Math.floor(u0)) * BAY, za = F(u0), zb = F(u1), l = Math.hypot(b - a, zb - za), g = out ? q.e : -q.e; m.quad([[a, y0, za], [b, y0, zb], [b, b1, zb], [a, a1, za]], [-(zb - za) / l * g, 0, (b - a) / l * g], [[x0, y0], [x0 + w, y0], [x0 + w, b1], [x0, a1]], y0 ? 1 : .8); };
    const skinOf = (out: boolean, lobby: boolean) => lobby ? m.mat('clear', 'concrete', INK.silver, { ...L, lit: dead ? 0 : .75 }) : out ? m.mat('laneW', 'concrete', night, { ...L, seed: q.seed + 7, lit: dead ? 0 : .5 }) : m.mat('homeW', 'concrete', skin, { ...L, lit: dead ? 0 : .52 });
    const steps = lod >= 2 ? 4 : 1, lawn = () => m.mat('roofGarden', 'concrete', dead ? mx(MC.concrete, MC.olive, .4) : mx(INK.pale, INK.green, .72), { seed: q.seed, wear: dead ? .8 : .05, green: dead ? .7 : .45 });
    const plate = (u0: number, u1: number, y0: number, y1: number, up: boolean) => m.quad([[sAt(u0), y0, I(u0)], [sAt(u1), y1, I(u1)], [sAt(u1), y1, X(u1)], [sAt(u0), y0, X(u0)]], [0, up ? 1 : -1, 0], [[0, 0], [(u1 - u0) * BAY, 0], [(u1 - u0) * BAY, 34], [0, 34]], up ? 1 : .6);
    for (let i = i0; i < i1; i++) {
      const W = whole(T, i), hs = cutOf(i); for (const out of [false, true]) { let y = 0; const run = (f1: number) => { while (y < f1) { const k = y % ZONE, lobby = y >= ZONE && k < LOBBY, e = Math.min(f1, lobby ? y - k + LOBBY : y - k + ZONE); skinOf(out, lobby); wall(i, i + 1, out, y * FH, e * FH, e * FH); y = e; } }; for (const h of hs) { run(h[2]); y = h[3]; } run(W);
        // 最上面的一截跟着屋顶的弧线，近处是一级级台阶
        skinOf(out, false); for (let k = 0; k < steps; k++) { const u = i + k / steps, v = i + (k + 1) / steps, h = lod >= 2 ? Hl((u + v) / 2) : 0; wall(u, v, out, W * FH, h || Hl(u), h || Hl(v)); } }
      lawn(); for (let k = 0; k < steps; k++) { const u = i + k / steps, v = i + (k + 1) / steps, h = lod >= 2 ? Hl((u + v) / 2) : 0; plate(u, v, h || Hl(u), h || Hl(v), true); }
      if (lod >= 2) for (let k = 0; k <= steps; k++) { const u = i + k / steps, a = Hl(Math.max(0, u - .5 / steps)), b = Hl(Math.min(q.n, u + .5 / steps)); if (Math.abs(a - b) < .05 || u === 0 || u === q.n) continue; m.mat('plain', 'concrete', skin, { seed: q.seed, wear: dead ? .8 : .05, green: dead ? .4 : 0 }); m.quad([[sAt(u), Math.min(a, b), I(u)], [sAt(u), Math.min(a, b), X(u)], [sAt(u), Math.max(a, b), X(u)], [sAt(u), Math.max(a, b), I(u)]], [a > b ? 1 : -1, 0, 0], [[0, 0], [34, 0], [34, 5], [0, 5]]); }
      for (const h of hs) { lawn(); plate(i, i + 1, h[2] * FH, h[2] * FH, true); m.mat('plain', 'concrete', INK.silver, { seed: 3, wear: dead ? .8 : .05 }); plate(i, i + 1, h[3] * FH, h[3] * FH, false); if (!dead && lod > 0) { m.mat('seam', 'concrete', INK.warm, { lit: .5, soot: 1 }); const c = (I(i) + X(i)) / 2; m.flat(sAt(i) + 2, c - .5, sAt(i + 1) - 2, c + .5, h[3] * FH - .15, 1, true); } }
      // 两头的侧墙，和风洞两边
      const side = (u: number, right: boolean, y0: number, y1: number, end: boolean) => { m.mat(end ? 'nestW' : 'homeW', 'concrete', end ? night : skin, { ...L, seed: q.seed + 3 }); const a = I(u), b = X(u), w = Math.abs(b - a), f = (z: number) => [sAt(u), z]; m.quad([[f(0)[0], y0, a], [f(0)[0], y0, b], [f(0)[0], y1, b], [f(0)[0], y1, a]], [right ? 1 : -1, 0, 0], [[0, y0], [w, y0], [w, y1], [0, y1]]); };
      if (i === 0) side(0, false, 0, Hl(lod >= 2 ? .125 : 0), true); if (i === q.n - 1) side(q.n, true, 0, Hl(lod >= 2 ? q.n - .125 : q.n), true); for (const h of hs) { if (i === h[0]) side(i, true, h[2] * FH, h[3] * FH, false); if (i === h[1] - 1) side(i + 1, false, h[2] * FH, h[3] * FH, false); }
    }
    if (lod < 1) return;
    terraces(p, m, q, T, i0, i1, sAt, I, s0, dead, skin); shafts(m, q, T, i0, i1, sAt, I, dead, lod); if (lod >= 2) docks(m, q, T, i0, i1, sAt, X, dead, lod); crown(p, m, q, T, i0, i1, sAt, I, X, dead, skin, Hl);
  });
}
/** 花园一侧每三层一条种着树的露台。种植塔不住人，露台换成补光灯带 */
function terraces(p: Pen, m: Mesh, q: Slab, T: number[], i0: number, i1: number, sAt: (i: number) => number, I: (i: number) => number, s0: number, dead: boolean, skin: RGB) {
  const { lod } = p, close = lod > 2 && !m.mid, n = lod > 2 ? 2 : 1, e = -q.e, r = rng(q.seed * 31 + i0); for (let f = 3; f < 260; f += 3) for (let i = i0; i < i1; i++) {
    if (f >= whole(T, i) || f % ZONE < LOBBY && f >= ZONE || hollow(q, i, f) || hollow(q, i, f - 1)) continue; const gone = dead && hash(i + q.id * 40, f) < .36, y = f * FH, kept = r(); if (gone) continue;
    if (q.farm) { if (!dead) { m.mat('seam', 'concrete', INK.grow, { lit: .42, soot: 0 }); m.quad([[sAt(i) + .4, y - .8, I(i) + e * .15], [sAt(i + 1) - .4, y - .8, I(i + 1) + e * .15], [sAt(i + 1) - .4, y + .1, I(i + 1) + e * .15], [sAt(i) + .4, y + .1, I(i) + e * .15]], [0, 0, e], [[0, 0], [1, 0], [1, 1], [0, 1]]); } continue; }
    for (let k = 0; k < n; k++) {
      if (n > 1 && k === 0 && lifts(q).includes(i)) continue; const u = i + k / n, v = i + (k + 1) / n, a = sAt(u), b = sAt(v), ia = I(u), ib = I(v), da = Math.max(.7, ledge(q, a + s0, f)), db = Math.max(.7, ledge(q, b + s0, f)), P0 = [a, ia], P1 = [b, ib], Q0 = [a, ia + e * da], Q1 = [b, ib + e * db];
      m.mat('plain', 'concrete', skin, { seed: q.seed, wear: dead ? .7 : .05, green: dead ? .4 : 0 }); const nz: number[] = [0, 0, e];
      m.quad([[Q0[0], y - .5, Q0[1]], [Q1[0], y - .5, Q1[1]], [Q1[0], y + .55, Q1[1]], [Q0[0], y + .55, Q0[1]]], nz, [[0, 0], [10, 0], [10, 1], [0, 1]]);
      if (lod > 1) m.quad([[P0[0], y - .5, P0[1]], [P1[0], y - .5, P1[1]], [Q1[0], y - .5, Q1[1]], [Q0[0], y - .5, Q0[1]]], [0, -1, 0], [[0, 0], [10, 0], [10, 4], [0, 4]], .6);
      m.mat('plain', 'grass', mx(INK.green, MC.olive, kept * .6), { seed: q.seed + f, wear: .3, green: .5 }); const g = lod > 1 ? .35 : 0; m.quad([[P0[0], y + g, P0[1]], [P1[0], y + g, P1[1]], [Q1[0], y + .5, Q1[1]], [Q0[0], y + .5, Q0[1]]], [0, 1, 0], [[0, 0], [10, 0], [10, 4], [0, 4]]);
      if (lod > 2 && hash(i * 2 + k + q.id * 70, f, 6) < .5) { /* 垂下来的藤 */ const h = .7 + 1.7 * hash(i * 2 + k, f, q.id); m.quad([[Q0[0], y + .62, Q0[1] + e * .12], [Q1[0], y + .62, Q1[1] + e * .12], [Q1[0], y + .5 - h, Q1[1] + e * .16], [Q0[0], y + .5 - h * .55, Q0[1] + e * .16]], nz, [[0, 0], [10, 0], [10, h], [0, h]]); }
      if (!dead && lod > 2 && f % 6 === 3) { m.mat('seam', 'concrete', INK.warm, { lit: .34, soot: 1 }); m.quad([[Q0[0], y - .62, Q0[1] - e * .25], [Q1[0], y - .62, Q1[1] - e * .25], [Q1[0], y - .5, Q1[1] - e * .05], [Q0[0], y - .5, Q0[1] - e * .05]], [0, -.5, e], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    }
    if (lod > 1 && kept < (close ? .42 : lod > 2 ? .26 : .13) * (dead ? 1.3 : 1)) { const u = i + .2 + r() * .6, s = sAt(u), d = ledge(q, s + s0, f); if (d > 2.4) { const w = p.w(s, I(u) + e * (d - 1.3)); tree(m, lod > 2 ? p.lf : undefined, w[0], p.y + y + .4, w[1], 2.6 + r() * 3.2, r, close ? 2 : 1); p.f(); } }
  }
}
/** 电梯井在哪两间 */ const lifts = (q: Slab) => [3, q.n - 4];
/** 花园一侧的玻璃电梯井：轿厢没有缆绳，由井壁上的磁轨推着走，一口井里能同时跑很多个（265） */
function shafts(m: Mesh, q: Slab, T: number[], i0: number, i1: number, sAt: (i: number) => number, I: (i: number) => number, dead: boolean, lod: number) {
  const e = -q.e; for (const i of lifts(q)) { if (i < i0 || i >= i1) continue; const s = sAt(i + .25), z = I(i + .25), H = whole(T, i) * FH - 4, n = lod > 2 ? 7 : 3, R = 4.6, ring = Array.from({ length: n + 1 }, (_, k): P => { const a = k / n * 3.14159; return [s + Math.cos(a) * R, z + e * (Math.sin(a) * R + 1.4)]; });
    let y = 0; const hs = q.holes.filter(h => i >= h[0] && i < h[1]); void hs; m.mat('clear', 'concrete', INK.white, { seed: 4, wear: dead ? .8 : .04, green: dead ? .4 : 0, lit: 0 }); while (y < H) { const t = Math.min(H, y + (dead && lod > 1 ? 30 : 150)); for (let k = 0; k < n; k++) { if (dead && hash(k + i * 9, y, q.id) < (lod > 1 ? .68 : .4)) continue; const a = ring[k], b = ring[k + 1], x = (a[0] + b[0]) / 2 - s, w = (a[1] + b[1]) / 2 - z - e * 1.4, l = Math.hypot(x, w); m.quad([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], t, b[1]], [a[0], t, a[1]]], [x / l, 0, w / l], [[k * 2, y], [k * 2 + 2, y], [k * 2 + 2, t], [k * 2, t]]); } y = t; }
    if (dead && lod > 1) { /* 玻璃碎了，剩两根磁轨和一圈圈箍 */ m.mat('plain', 'concrete', mx(INK.steel, MC.rust, .3), { wear: .8 }); for (const u of [-1.6, 1.6]) m.box(s + u, 0, z + e * 1.2, .16, H, .22); for (let y = 30; y < H; y += lod > 2 ? 15 : 30) for (let k = 0; k < n; k++) if (hash(k, y, i) < .8) { const a = ring[k], b = ring[k + 1]; m.quad([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + .4, b[1]], [a[0], y + .4, a[1]]], [(a[0] + b[0]) / 2 > s ? .7 : -.7, 0, e * .7], [[0, 0], [2, 0], [2, .4], [0, .4]]); } }
    if (dead || lod < 2) continue; for (let k = 0; k < H / 46; k++) { const h = (k + hash(k, q.id, i)) * 46; if (h > H - 6) continue; m.mat('plain', 'concrete', INK.white, { wear: .04 }); m.box(s, h, z + e * 3.4, 1.7, h + .4, 1.5, { bottom: true }); m.box(s, h + 2.9, z + e * 3.4, 1.7, h + 3.2, 1.5, { bottom: true }); m.mat('seam', 'concrete', INK.warm, { lit: .6 }); m.box(s, h + .4, z + e * 3.4, 1.5, h + 2.9, 1.3); } }
}
/** 车流一侧的停靠口：一小块平台、一道亮着的门。门牌的灯色分开住户和铺面 */
function docks(m: Mesh, q: Slab, T: number[], i0: number, i1: number, sAt: (i: number) => number, X: (i: number) => number, dead: boolean, lod: number) {
  const e = q.e; for (let f = 2; f <= LANES; f++) for (let i = i0; i < i1; i++) { const shop = f % ZONE < 2, h = hash(i + q.id * 53, f, 9); if (f >= whole(T, i) || hollow(q, i, f) || h > (shop ? 1 : lod > 2 && !m.mid ? .3 : .1)) continue;
    const y = f * FH, s = sAt(i + .5) + (h * 37 % 1 - .5) * 9, t = X(i + .5); m.mat('metal', 'concrete', INK.steel, { seed: 2, wear: dead ? .8 : .05 }); if (lod > 2) m.box(s, y - .45, t + e * .75, shop ? 8 : 3.2, y - .12, .8, { bottom: true });
    if (dead) continue; const z = t + e * .16, g = (a: number, b: number, y0: number, y1: number) => m.quad([[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]], [0, 0, e], [[0, 0], [1, 0], [1, 1], [0, 1]]); if (shop) { /* 铺面的停靠口：门楣上一条细灯，下面几扇门 */ m.mat('seam', 'concrete', INK.amber, { lit: .6 }); g(s - 7.6, s + 7.6, y + 2.9, y + 3.15); m.mat('seam', 'concrete', INK.warm, { lit: .34 }); for (const k of [-5, 0, 5]) g(s + k - .8, s + k + .8, y - .05, y + 2.4); } else { m.mat('seam', 'concrete', h < .1 ? INK.cool : INK.warm, { lit: .4 }); g(s - .55, s + .55, y - .05, y + 2.3); } }
}
/** 楼顶：一级级往下走的花园；最高的一头有日光反射镜、无人机蜂巢或散热塔 */
function crown(p: Pen, m: Mesh, q: Slab, T: number[], i0: number, i1: number, sAt: (i: number) => number, I: (i: number) => number, X: (i: number) => number, dead: boolean, skin: RGB, Hl: (u: number) => number) {
  const max = Math.max(...T), r = rng(q.seed + i0 * 77), { lod } = p; for (let i = i0; i < i1; i++) {
    const flat = Math.abs(T[i] - T[i + 1]) * FH < 3 && T[i] > max - 3, y = Math.min(T[i], T[i + 1]) * FH, a = sAt(i), c = (I(i + .5) + X(i + .5)) / 2, wear = dead ? .8 : .05, kind = flat ? 1 + q.id % 3 : 0;
    if (kind === 1 && !dead) { /* 日光反射镜：把阳光打进花园峡谷 */ for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { const s = a + 3.5 + k * 7, t = c + (j - 1) * 9; m.mat('mirror', 'concrete', INK.silver, { seed: 1, wear: .02 }); m.quad([[s - 2.8, y + 1.6, t - 3], [s + 2.8, y + 1.6, t - 3], [s + 2.8, y + 6.6, t + 2.4], [s - 2.8, y + 6.6, t + 2.4]].map(v => q.e > 0 ? v : [v[0], v[1], 2 * t - v[2]]), [0, .7, -.7 * q.e], [[0, 0], [5, 0], [5, 7], [0, 7]]); if (lod > 1) { m.mat('plain', 'concrete', INK.steel, { wear: .1 }); m.box(s, y, t, .25, y + 4, .25); } } }
    else if (kind === 2) { /* 无人机蜂巢：一格格的停机舱 */ m.mat('nestW', 'concrete', INK.steel, { seed: q.seed, wear, lit: dead ? 0 : .5 }); m.box(a + BAY / 2, y, c, 9.4, y + 26, 11); if (!dead) { m.mat('seam', 'concrete', INK.cool, { lit: .5, soot: 1 }); m.box(a + BAY / 2, y + 26, c, 9.6, y + 26.6, 11.2); } }
    else if (kind === 3) { /* 散热塔：楼芯里的热气从这里出去 */ m.mat('plain', 'concrete', skin, { seed: q.seed, wear }); m.tube(a + BAY / 2, y, c, 9, y + 34, 6.4, lod > 1 ? 24 : 10, false); m.mat('plain', 'concrete', INK.dark, { wear: .5 }); m.tube(a + BAY / 2, y + 34, c, 6.4, y + 33, 5.8, lod > 1 ? 24 : 10, true); }
    else if (lod > 1) for (let k = 0; k < (lod > 2 ? 7 : 3); k++) { const u = i + (Math.floor(r() * 4) + .5) / 4, w = p.w(sAt(u) + (r() - .5) * 3, c + (r() - .5) * 28); tree(m, lod > 2 ? p.lf : undefined, w[0], p.y + Hl(u), w[1], 4 + r() * 5, r, lod > 2 ? 2 : 1); p.f(); }
    // 女儿墙
    if (lod > 1) { m.mat('plain', 'concrete', skin, { seed: q.seed, wear }); for (let k = 0; k < 4; k++) { const u = i + k / 4, v = u + .25, h = Hl(u + .125); for (const [F, g] of [[I, -q.e], [X, q.e]] as const) m.quad([[sAt(u), h - .1, F(u)], [sAt(v), h - .1, F(v)], [sAt(v), h + 1.2, F(v)], [sAt(u), h + 1.2, F(u)]], [0, 0, g], [[0, 0], [5, 0], [5, 1], [0, 1]]); } }
  }
}
