// 致远号：立在理想城正中央的殖民舰。写到的：一座黑色、棱角分明的金属“巨塔”，高到云里，体量抵得上周围上百栋楼（420）；全城最高的楼在它旁边细得像筷子（849）；
// 殖民舰是六棱柱，真理号长 6.7 公里，比它长得多也粗得多（1074）。推测：长约 6 公里（用户定的，比真理号短一截）、粗约 1 公里、微微倾斜、舰尾埋在地下；舱段、装甲板、舱口、登舰廊桥的样子。
import { rng } from '../../../../shared/noise.ts';
import type { Item } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { BLACK, SILVER } from './towers.ts';

/** 露出地面的长度、横截面的半长和半宽、倾角（弧度）和倒向。用户若要改大小，只动这一行 */
export const SHIP = { H: 6000, A: 540, B: 464, lean: .05, dir: 2.1, turn: .358 }; const R = (SHIP.A + SHIP.B) / 2, /** 装甲分段、龙骨按 3.8 公里长定的尺寸，跟着舰长放大 */ S = SHIP.H / 3800;
/** 舰身的轮廓：[占全长的比例, 半长倍率, 半宽倍率]。中部收腰，舰首收成一道斜刃 */
const HULLS: [number, number, number][] = [[-.03, 1, 1], [.05, 1, 1], [.29, 1.05, 1.06], [.335, .93, .9], [.6, .95, .94], [.64, 1.03, 1.02], [.8, 1, .95], [.93, .74, .56], [1, .4, .13]];
const six = (a: number, b: number): P[] => [[a, 0], [a * .56, b], [-a * .56, b], [-a, 0], [-a * .56, -b], [a * .56, -b]];
const hex = (R: number): P[] => Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * 6.283185; return [Math.cos(a) * R, Math.sin(a) * R]; });
const HULL = mx(MC.graphite, MC.asphalt, .3, .62), PLATE = [mx(MC.graphite, MC.alloy, .07, .8), mx(MC.graphite, MC.alloy, .03, .66), mx(MC.graphite, MC.alloy, .16, .88), mx(MC.graphite, MC.vaultBlue, .1, .8)], DEEP = mx(MC.graphite, MC.asphalt, .5, .36);
const RINGS = HULLS.map(([k, a, b]) => ({ y: k * SHIP.H, p: six(SHIP.A * a, SHIP.B * b) }));
/** 第 f 面、第 k 段舰壳上的点：u 从 -1 到 1，d 是离壳的距离 */
const NORM = RINGS.slice(1).map((q, k) => q.p.map((_, f) => { const a = RINGS[k].p[f], b = RINGS[k].p[(f + 1) % 6], c = q.p[f], e = [b[0] - a[0], 0, b[1] - a[1]], g = [(c[0] + q.p[(f + 1) % 6][0] - a[0] - b[0]) / 2, q.y - RINGS[k].y, (c[1] + q.p[(f + 1) % 6][1] - a[1] - b[1]) / 2], n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...n) * (n[0] * (a[0] + b[0]) + n[2] * (a[1] + b[1]) < 0 ? -1 : 1); return n.map(v => v / l); }));
const on = (k: number, f: number, u: number, y: number, d: number): number[] => { const A = RINGS[k], B = RINGS[k + 1], t = (y - A.y) / (B.y - A.y), g = (f + 1) % 6, v = (u + 1) / 2, n = NORM[k][f], x = (p: P[], i: number) => p[f][i] + (p[g][i] - p[f][i]) * v; return [x(A.p, 0) + (x(B.p, 0) - x(A.p, 0)) * t + n[0] * d, y + n[1] * d, x(A.p, 1) + (x(B.p, 1) - x(A.p, 1)) * t + n[2] * d]; };
/** 第 f 面、海拔 y 处面有多宽 */
const wide = (f: number, y: number): number => { const k = Math.max(0, Math.min(RINGS.length - 2, RINGS.findIndex(q => q.y > y) - 1)), a = on(k, f, -1, y, 0), b = on(k, f, 1, y, 0); return Math.hypot(a[0] - b[0], a[2] - b[2]); };
/** 舰壳上的一块装甲：跨过轮廓的转折时分成几片，只在自己的两端收斜角。d0 是底面离壳的距离 */
function slab(m: Mesh, f: number, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, bev: number) {
  for (let k = 0; k < RINGS.length - 1; k++) {
    const a = Math.max(y0, RINGS[k].y), b = Math.min(y1, RINGS[k + 1].y); if (b - a < .3) continue; const w = wide(f, (a + b) / 2) / 2, e = Math.min(bev / w, (u1 - u0) * .3), lo = a === y0 ? Math.min(bev, (b - a) * .3) : 0, hi = b === y1 ? Math.min(bev, (b - a) * .3) : 0, n = NORM[k][f], A = [on(k, f, u0, a, d0), on(k, f, u1, a, d0), on(k, f, u1, b, d0), on(k, f, u0, b, d0)], B = [on(k, f, u0 + e, a + lo, d1), on(k, f, u1 - e, a + lo, d1), on(k, f, u1 - e, b - hi, d1), on(k, f, u0 + e, b - hi, d1)];
    const uv = [[u0 * w, a], [u1 * w, a], [u1 * w, b], [u0 * w, b]], t = [B[1][0] - B[0][0], 0, B[1][2] - B[0][2]], l = Math.hypot(t[0], t[2]) || 1, tx = t[0] / l, tz = t[2] / l, j = .62, q = 1 - j; m.quad(B, n, uv, 1); if (a === y0) m.quad([A[0], A[1], B[1], B[0]], [n[0] * q, -j, n[2] * q], uv, .72); if (b === y1) m.quad([A[3], A[2], B[2], B[3]], [n[0] * q, j, n[2] * q], uv, 1);
    m.quad([A[0], A[3], B[3], B[0]], [n[0] * q - tx * j, n[1] * q, n[2] * q - tz * j], uv, .82); m.quad([A[1], A[2], B[2], B[1]], [n[0] * q + tx * j, n[1] * q, n[2] * q + tz * j], uv, .82);
  }
}
export const ship: Item = {
  x: 0, z: 0, r: 1200, min: 0,
  build(m, y, lod) {
    const { H } = SHIP, r = rng(420), arm = (c: readonly number[], w = .3) => m.mat('armor', 'concrete_panel', c as number[], { seed: Math.floor(r() * 255), wear: w, soot: .12 }); m.frame(0, y - 6, 0, Math.cos(SHIP.turn), Math.sin(SHIP.turn), SHIP.lean, SHIP.dir); m.aoLo = .55;
    arm(HULL); for (let k = 0; k < RINGS.length - 1; k++) m.loft(RINGS[k].p, RINGS[k + 1].p, RINGS[k].y, RINGS[k + 1].y, { v0: RINGS[k].y, ao0: .6, ao1: .6, flat: true }); m.cap(RINGS[RINGS.length - 1].p, H);
    for (let f = 0; f < 6; f++) {
      const t = rng(f * 13 + 77), n = 3 + (f % 3 === 1 ? 2 : Math.floor(t() * 2)), cut = [-1]; for (let c = 1; c < n; c++) cut.push(-1 + 2 * (c + (t() - .5) * .5) / n); cut.push(1);
      // 每列装甲板各分各的段，长短、厚薄都不同，相邻两列的接缝不对齐
      for (let c = 0; c < n; c++) { const deep = t() < .24; let v = 74 + t() * 60; while (v < H * .985) {
        const big = t(), h = Math.min(H * .985 - v, (big < .3 ? 420 + t() * 520 : big < .75 ? 170 + t() * 230 : 60 + t() * 90) * S), g = lod ? 7 + t() * 7 : 5, w = wide(f, v + h / 2) / 2, u0 = cut[c] + 7 / w, u1 = cut[c + 1] - 7 / w, bay = !deep && t() < .13 && h > 110 && v > 300 && v < H * .78, d = deep ? 4 + t() * 5 : 14 + t() * 26, v1 = v + h - g;
        if (lod < 1 && h < 100 * S) { v += h; continue; } if (bay && lod) { // 舱口：凹进去的门洞，里面透出白灯
          arm(PLATE[0]); const e = 11 / w, D = d + 8; slab(m, f, u0, u1, v, v + 11, 0, D, 3); slab(m, f, u0, u1, v1 - 11, v1, 0, D, 3); slab(m, f, u0, u0 + e, v + 11, v1 - 11, 0, D, 2); slab(m, f, u1 - e, u1, v + 11, v1 - 11, 0, D, 2); m.mat('plain', 'concrete', DEEP, { wear: .4 }); slab(m, f, u0 + e, u1 - e, v + 11, v1 - 11, 0, .8, 0);
          if (lod > 1) { m.mat('glow', 'concrete', [.74, .87, 1], { lit: .5 }); for (let q = v + 30; q < v1 - 24; q += 38) slab(m, f, u0 + e * 1.6, u1 - e * 1.6, q, q + 2.4, .8, 1.5, .2); m.mat('metal', 'concrete', PLATE[2], { wear: .3 }); for (let q = u0 + e * 2.2; q < u1 - e * 2; q += 27 / w) slab(m, f, q, q + 3 / w, v + 11, v1 - 11, .8, 5, .6); }
        } else {
          arm(PLATE[Math.floor(t() * 4)], .2 + t() * .35); slab(m, f, u0, u1, v, v1, 0, d, deep ? 3 : 8);
          if (lod) { const k = h > 380 ? 3 : h > 160 ? 2 : 1, W = (u1 - u0) * w; for (let i = 0; i < k; i++) { if (t() < .3) continue; const s0 = v + (v1 - v) * (i + .1 + t() * .1) / k, s1 = v + (v1 - v) * (i + .62 + t() * .28) / k, side = t(), p0 = u0 + (side < .4 ? .1 : side < .7 ? .46 : .22) * (u1 - u0), p1 = p0 + (.34 + t() * .18) * (u1 - u0); arm(PLATE[Math.floor(t() * 4)], .3); slab(m, f, p0, Math.min(p1, u1 - 9 / w), s0, s1, d, d + 5 + t() * 7, 4); } if (lod > 1) for (let i = 0; i < Math.max(1, Math.round(W * h / 14000)); i++) detail(m, f, d, u0 + 9 / w, u1 - 9 / w, v + 9, v1 - 9, w, t, lod); }
        } v += h; } }
    }
    // 六道棱：外包护角，每隔一段断开
    if (lod) for (let e = 0; e < 6; e++) { const t = rng(e * 31 + 9); let v = 74; while (v < H * .97) { const h = Math.min(H * .97 - v, (160 + t() * 420) * S), k = Math.max(0, RINGS.findIndex(q => q.y > v + h / 2) - 1); arm(PLATE[t() < .5 ? 2 : 0]); const a = on(k, e, -1, Math.max(v, RINGS[k].y), 4), b = on(k, e, -1, Math.min(v + h - 12, RINGS[k + 1].y), 4); m.bar(a, b, 30, 30); v += h; } }
    // 夜里亮的灯：六道棱上断续的光带，几处收腰的横线，再加零散的舷窗。白天看不出来
    { const t = rng(861), glow = (c: number[], lit: number) => m.mat('seam', 'concrete', c, { lit, soot: 1 }), at = (y: number) => Math.max(0, Math.min(RINGS.length - 2, RINGS.findIndex(q => q.y > y) - 1)), w0 = lod > 1 ? 2.4 : lod ? 4 : 7;
      glow([.5, .8, 1], .6); for (let e = 0; e < 6; e++) { let v = 120; while (v < H * .93) { const h = (150 + t() * 380) * S; for (let k = at(v); k <= at(Math.min(H * .95, v + h)); k++) { const a = Math.max(v, RINGS[k].y), b = Math.min(v + h, H * .95, RINGS[k + 1].y); if (b - a > 4) m.bar(on(k, e, -1, a, 21), on(k, e, -1, b, 21), w0, w0); } v += h + 40 + t() * 160; } }
      for (const y of [.052, .292, .333, .602, .638, .802]) for (let f = 0; f < 6; f++) slab(m, f, -.97, .97, H * y, H * y + w0 * 1.3, 36, 38, .2);
      if (lod) { glow([1, .8, .55], .42); for (let f = 0; f < 6; f++) for (let i = 0; i < (lod > 1 ? 190 : 95); i++) { const y = 90 + t() * H * .82, w = wide(f, y) / 2, u = -.9 + t() * 1.7, l = 5 + t() * 34; slab(m, f, u, Math.min(.94, u + l / w), y, y + 2.6, 36, 37.4, .2); } } }
    keels(m, H, lod, arm); mastsOf(m, H, lod); if (lod) foot(m, R, lod);
  },
};
/** 两道龙骨：贴在宽面两侧的棱上，像刀背一样伸出去；上段是舰桥，下段是停靠平台 */
function keels(m: Mesh, H: number, lod: number, arm: (c: readonly number[], w?: number) => unknown) {
  for (const e of [1, -1]) for (const [k0, k1, out, th] of e > 0 ? [[.09, .53, 210, 58], [.66, .87, 140, 44]] : [[.12, .3, 170, 50], [.38, .72, 240, 56]]) {
    const y0 = H * k0, y1 = H * k1, x = e * SHIP.A * .86, X = e * (SHIP.A + out), sl = out * 1.5, p: P[] = [[x, y0], [X, y0 + sl], [X, y1 - sl * .8], [x, y1]]; arm(PLATE[1]); for (const s of [1, -1]) m.quad(p.map(q => [q[0], q[1], s * th]), [0, 0, s], p.map(q => [q[0], q[1]]), .95); for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; if (i === 3) continue; const nx = (b[1] - a[1]) * e, ny = -(b[0] - a[0]) * e, l = Math.hypot(nx, ny); m.quad([[a[0], a[1], -th], [a[0], a[1], th], [b[0], b[1], th], [b[0], b[1], -th]], [nx / l, ny / l, 0], [[-th, a[1]], [th, a[1]], [th, b[1]], [-th, b[1]]], .95); }
    if (!lod) continue; arm(PLATE[2]); for (let v = y0 + sl + 30; v < y1 - sl - 60; v += 168) for (const s of [1, -1]) m.box(X - e * out * .45, v, s * (th + 5), out * .36, v + 128, 5, { bottom: true }); if (lod > 1) { m.mat('glow', 'concrete', [.74, .87, 1], { lit: .5 }); for (let v = y0 + sl + 176; v < y1 - sl - 60; v += 168) for (const s of [1, -1]) m.box(X - e * out * .45, v, s * (th + 1), out * .3, v + 2.2, 1.6, { bottom: true }); }
    // 停靠平台（推测）
    const Y = y1 - sl * .8 - 40; arm(PLATE[2]); m.box(X + e * 40, Y, 0, 74, Y + 9, 92, { bottom: true }); for (const s of [-1, 1]) m.bar([X + e * 92, Y, s * 62], [X - e * 6, Y - 96, s * 30], 9); if (lod > 1) { m.mat('lamp', 'concrete', [.74, .87, 1], { lit: 1 }); for (let s = -84; s <= 84; s += 21) m.box(X + e * 112, Y + 9, s, .6, Y + 10.2, .6); }
  }
  if (lod) { m.mat('glow', 'concrete', [1, .12, .02], { lit: 1 }); for (const [k, x] of [[.46, SHIP.A + 213], [.82, SHIP.A + 143], [.64, -SHIP.A - 243]] as const) m.box(x, H * k, 0, 2.4, H * k + 5, 2.4, { bottom: true }); }
}
/** 装甲板上的散热格栅、管沟、检修口 */
function detail(m: Mesh, f: number, d: number, a: number, b: number, v: number, v1: number, w: number, t: () => number, lod: number) {
  const W = b - a, h = v1 - v, k = t(), c = a + W * (.15 + t() * .7), y = v + h * (.08 + t() * .84); m.mat('metal', 'concrete', DEEP, { seed: Math.floor(k * 255), wear: .4 }); if (k < .4) { const n = lod > 2 ? 8 : 5, s = 5; if (y + n * 9 > v1) return; for (let i = 0; i < n; i++) slab(m, f, Math.max(a, c - 30 / w), Math.min(b, c + 30 / w), y + i * 9, y + i * 9 + s, d, d + 1.8, .4); } else if (k < .68) { slab(m, f, c - 2.4 / w, c + 2.4 / w, v, v1, d, d + 3.4, .8); if (lod > 2) for (let g = v + 12; g < v1 - 8; g += 30) slab(m, f, c - 5 / w, c + 5 / w, g, g + 3.4, d, d + 5, .6); } else { const s = 10 + t() * 14; if (c - s / w < a || c + s / w > b || y + 2 * s > v1) return; slab(m, f, c - s / w, c + s / w, y, y + 2 * s, d, d + 2.6, 1); m.mat('armor', 'concrete_panel', PLATE[2] as number[], { wear: .3 }); slab(m, f, c - s * .7 / w, c + s * .7 / w, y + s * .3, y + s * 1.7, d + 2.6, d + 4, .8); }
  if (lod > 2) { m.mat('glow', 'concrete', [.74, .87, 1], { lit: .5 }); for (let i = 0; i < 3; i++) if (t() < .5) { const u = a + W * (.1 + t() * .8), q = v + h * (.1 + t() * .8); slab(m, f, u - 1.7 / w, u + 1.7 / w, q, q + .7, d, d + .5, .1); } }
}
/** 舰首：斜刃背后的观测塔和天线 */
function mastsOf(m: Mesh, H: number, lod: number) {
  if (!lod) return; m.mat('armor', 'concrete_panel', PLATE[2] as number[], { wear: .3, seed: 9 }); m.box(-SHIP.A * .2, H - 90, 0, 74, H + 62, 40); m.box(-SHIP.A * .2, H + 62, 0, 40, H + 96, 58, { bottom: true }); m.mat('pane', 'concrete', PLATE[0] as number[], { wear: .06, lit: .7 }); m.box(-SHIP.A * .2, H + 72, 0, 41, H + 82, 59); m.mat('metal', 'concrete', PLATE[0] as number[], { wear: .3 }); for (const [s, t, h] of [[70, 6, 170], [130, -8, 110], [-86, 30, 236], [-100, -34, 150]]) m.limb([[s, H - 30, t], [s, H + h, t]], [4, .6], lod > 1 ? 8 : 4); if (lod > 1) { m.mat('glow', 'concrete', [1, .12, .02], { lit: 1 }); m.box(-86, H + 236, 30, 1.6, H + 239, 1.6); }
}
/** 舰脚：把埋进地里的一圈裹起来的斜坡基座，六面各一座登舰门，和伸到四周楼上的廊桥 */
function foot(m: Mesh, R: number, lod: number) {
  m.mat('panelwall', 'concrete', SILVER[1], { wear: .15, seed: 4 }); m.loft(hex(R * 1.3), hex(R * 1.1), -30, 62, { v0: 0, flat: true }); m.loft(hex(R * 1.1), hex(R * 1.06), 62, 76, { v0: 0, flat: true }); m.cap(hex(R * 1.06), 76); for (let f = 0; f < 6; f++) {
    const a = (f + 1) / 6 * 6.283185, c = Math.cos(a), s = Math.sin(a), ap = R * .866, at = (d: number, e: number): [number, number] => [c * d - s * e, s * d + c * e]; m.mat('armor', 'concrete_panel', BLACK[0], { wear: .15, seed: f }); for (const e of [-1, 1]) { const p = at(ap * 1.27, e * 58); m.frameBox(p[0], -20, p[1], c, s, 34, 92, 13); } { const p = at(ap * 1.27, 0); m.frameBox(p[0], 58, p[1], c, s, 34, 18, 71, true); }
    m.mat('glow', 'concrete', [.74, .87, 1], { lit: .8 }); { const p = at(ap * 1.3, 0); m.frameBox(p[0], 54.6, p[1], c, s, 12, 1.4, 42, true); } if (lod > 1) { m.mat('metal', 'concrete', DEEP, { wear: .3 }); const p = at(ap * 1.245, 0); m.frameBox(p[0], -20, p[1], c, s, 18, 74, 44); }
    // 廊桥：四层，从登舰楼的方向伸过来，插进舰身
    for (const [Y, e, L] of [[150, -120, 520], [236, 96, 470], [330, -40, 430], [98, 150, 560]] as const) { if (lod < 2 && Y === 98) continue; const p = at(ap, e), q = at(ap + L * .82, e * 1.25); m.mat('pane', 'concrete', SILVER[0], { lit: .8, wear: .06, seed: f * 7 + Y }); m.bar([p[0], Y, p[1]], [q[0], Y, q[1]], 13, 9); m.mat('panelwall', 'concrete', SILVER[1], { wear: .1 }); const g = at(ap + L * .8, e * 1.25); m.frameBox(g[0], -10, g[1], c, s, 11, Y + 12, 11); const h = at(ap + L * .4, e * 1.12); if (Y > 200) m.frameBox(h[0], 40, h[1], c, s, 5, Y - 44, 5); }
  }
}
