// 理想城的裙房：一层层圆角的白色平板夹着通高玻璃，每层的挑出不一样，板边嵌光带；二层是离街面八米的步行平台，绕楼一圈，
// 过街有天桥。原文只写了街道拥挤、到处是全息光（420、421），形状是推测，按两百年后的乌托邦来做
import { rng } from '../../../../shared/noise.ts';
import type { Bld, Block, RGB } from '../../city.ts';
import { folk } from '../../folk.ts';
import { CUSTOM, arcade } from '../../mass.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { tree } from '../../roads.ts';
import { BLACK, GREY, SILVER, WHITE } from './towers.ts';

/** 步行平台离街面的高度 */ export const WALK = 8;
export const COOL: RGB = [.66, .87, 1];
const LEAF: RGB[] = [mx(MC.olive, MC.alloy, 0, 1.03), mx(MC.olive, MC.alloy, 0, 1.2), mx(MC.olive, MC.straw, .22, 1.05)], COATS: RGB[] = [...WHITE, ...SILVER, ...BLACK];
/** 圆角长方形，角上每个 n 段 */
export const rr = (a: number, b: number, R: number, n: number): P[] => { const r = Math.max(.05, Math.min(R, a * .96, b * .96)), o: P[] = []; for (const [i, j, t] of [[-1, -1, 2], [1, -1, 3], [1, 1, 0], [-1, 1, 1]]) for (let k = 0; k <= n; k++) { const e = (t + k / n) * Math.PI / 2; o.push([i * (a - r) + Math.cos(e) * r, j * (b - r) + Math.sin(e) * r]); } return o; };
/** 向下的面 */ export const under = (m: Mesh, p: P[], y: number) => m.poly([...p].reverse().map(q => [q[0], y, q[1]]), [0, -1, 0]);

/** 一块圆边平板：下缘往里收，外沿一条光带。e 是相对楼边收进去多少 */
function plate(m: Mesh, a: number, b: number, R: number, e: number, y: number, n: number, t: number, near: number, seam: boolean, seed: number) {
  const P = (w: number) => rr(a - e - w, b - e - w, R - e - w, n), o = { seed, wear: .05 }; m.mat('metal', 'concrete', WHITE[0], o); m.loft(P(t * .9), P(0), y - t, y - t * .42, { v0: 0 }); m.loft(P(0), P(.12), y - t * .42, y, { v0: 0 }); if (near) under(m, P(t * .9), y - t); if (!seam) return; m.mat('seam', 'concrete', COOL, { lit: .5 }); const q = P(-.03); m.loft(q, q, y - t * .44, y - t * .3, { v0: 0, flat: true });
}
/** 顶上的空中花园（推测）：绕楼一圈的花池，池边一道白沿，里面是草、灌木和树，中间留出走道和坐的地方 */
function garden(m: Mesh, b: Bld, a: number, B: number, R: number, y0: number, y: number, n: number, near: number, r: () => number) {
  const w = Math.min(Math.min(a, B) * .17, 9.5); if (w < 2.4) return; const O = rr(a - 1.5, B - 1.5, R - 1.5, n), I = rr(a - 1.5 - w, B - 1.5 - w, R - 1.5 - w, n), at = (p: P, q: P, k: number): P => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], trees: [number, number, number][] = [];
  for (let k = 0; k < O.length; k++) { const l = (k + 1) % O.length, len = Math.hypot(O[l][0] - O[k][0], O[l][1] - O[k][1]), c = len < 14 ? 1 : Math.max(1, Math.round(len / 27)), g = len < 14 ? 0 : 1.9 / len;
    for (let i = 0; i < c; i++) { const u = i / c + g, v = (i + 1) / c - g, deep = .55 + r() * .45, o0 = at(O[k], O[l], u), o1 = at(O[k], O[l], v), i0 = at(o0, at(I[k], I[l], u), deep), i1 = at(o1, at(I[k], I[l], v), deep), p = [o0, o1, i1, i0], cx = (o0[0] + o1[0] + i0[0] + i1[0]) / 4, cz = (o0[1] + o1[1] + i0[1] + i1[1]) / 4, s = p.map(q => at(q, [cx, cz], .035)) as P[], area = len * (v - u) * w * deep; if (area < 1.5) continue;
      m.mat('metal', 'concrete', WHITE[0], { seed: b.seed, wear: .05 }); m.loft(p, p, y, y + .62, { v0: 0, ao0: .7, flat: true }); if (near > 1) m.cap(p, y + .62); m.mat('crown', 'grass', LEAF[Math.floor(r() * 3)], { seed: b.seed + k * 7 + i }); m.cap(s, y + (near > 1 ? .66 : .62)); if (r() < .4 && area > 20) { const h = s.map(q => at(q, [cx, cz], .3)) as P[], t = h.map(q => at(q, [cx, cz], .12)) as P[]; m.loft(h, t, y + .6, y + 1.5, { v0: 0, ao0: .6 }); m.cap(t, y + 1.5); }
      if (near) for (let j = 0, N = Math.min(near > 1 ? 7 : 4, area / 34 + r() * .8); j < N; j++) { const e = at(at(o0, o1, .1 + r() * .8), at(i0, i1, .1 + r() * .8), .25 + r() * .5); trees.push([e[0], e[1], 3.6 + r() * 4.4]); } } }
  if (near > 1) for (let i = 0; i < 9; i++) { const s = (r() < .5 ? -1 : 1), k = r() < .5, e = Math.floor(r() * 65535); folk(m, k ? s * (a - w - 3 - r() * 2) : (r() * 2 - 1) * a * .7, y, k ? (r() * 2 - 1) * B * .7 : s * (B - w - 3 - r() * 2), r() * 6.28, e, false, { step: r() < .5 ? .3 : 0, coat: COATS[e % COATS.length] }); }
  for (const [s, t, h] of trees) tree(m, m.leaves, b.x + b.ux * s - b.uz * t, y0 + y + .5, b.z + b.uz * s + b.ux * t, h, r, near > 1 ? 3 : 2); m.frame(b.x, y0, b.z, b.ux, b.uz); if (m.leaves) m.leaves.frame(0, 0, 0);
}
CUSTOM.neat = (m: Mesh, b: Bld, y0: number, _lod: number, fine = 3) => {
  const r = rng(b.seed * 131 + 5), near = fine > 2.8 ? 2 : fine > 2 ? 1 : 0, n = near > 1 ? 6 : near ? 4 : 3, { a, b: B } = b, R = Math.min(a, B) * (.3 + r() * .5), N = Math.max(1, Math.round((b.h - WALK) / 7.6)), lh = (b.h - WALK) / N, ph = r() * 6.28, fr = .7 + r() * 1.1, amp = Math.min(6.5, Math.min(a, B) * .16), out = (i: number) => i <= 1 ? 0 : amp * (.5 + .5 * Math.sin(i * fr + ph)) + (i > N ? 1.2 : .6), Y = (i: number) => i ? WALK + (i - 1) * lh : 0, glass = r() < .75 ? SILVER[0] : GREY[0];
  m.frame(b.x, y0, b.z, b.ux, b.uz); m.aoLo = .75;
  for (let i = 0; i <= N; i++) { const e = i ? Math.max(out(i), out(i + 1)) + 2.4 : 5, q = rr(a - e, B - e, R - e, n), lo = Y(i), hi = Y(i + 1); if (i === N + 1) break; m.mat('clear', 'concrete', glass, { seed: b.seed + i, wear: .05, lit: b.lit }); m.loft(q, q, i ? lo : -2.5, hi - .6, { v0: i ? 0 : -2.5, ao0: i ? .7 : .55, ao1: .8 }); }
  for (let i = 1; i <= N + 1; i++) { const e = out(i), y = Y(i); plate(m, a, B, R, e, y, n, i === 1 ? 1.25 : .95, near, i === 1 || i === N + 1 || (i + b.seed) % 2 === 0, b.seed); const inner = i > N ? Math.min(a, B) : Math.max(out(i), out(i + 1)) + 2.4; m.mat('pave', 'concrete', WHITE[1], { seed: b.seed, wear: .05 }); m.cap(rr(a - e - .12, B - e - .12, R - e - .12, n), y); // 露台
    if (i === 1) { m.mat('clear', 'concrete', SILVER[0], { wear: .03, lit: 0 }); const g = rr(a - .3, B - .3, R - .3, n); m.loft(g, g, y, y + 1.05, { v0: .8, flat: true }); m.mat('metal', 'concrete', SILVER[0], { wear: .05 }); if (near) { const u = rr(a - .24, B - .24, R - .24, n); m.loft(u, u, y + 1.05, y + 1.13, { v0: 0, flat: true }); m.loft([...g].reverse(), [...g].reverse(), y, y + 1.13, { v0: 0, flat: true }); } }
    else if (i > N) garden(m, b, a - e, B - e, R - e, y0, y, n, near, r);
    else if (inner - e > 3.6 && r() < .62) { const w = .7, h = .85, d = Math.min(1.5, inner - e - 2.6), p = rr(a - e - w, B - e - w, R - e - w, n), t = rr(a - e - w - .2, B - e - w - .2, R - e - w - .2, n); m.mat('crown', 'grass', LEAF[b.seed % 3], { seed: b.seed + i }); m.loft(p, t, y, y + h, { v0: 0 }); { const u = rr(a - e - w - d, B - e - w - d, R - e - w - d, n); for (let k = 0; k < t.length; k++) { const l = (k + 1) % t.length; m.poly([[t[k][0], y + h, t[k][1]], [u[k][0], y + h, u[k][1]], [u[l][0], y + h, u[l][1]], [t[l][0], y + h, t[l][1]]], [0, 1, 0]); } } } }
  const L: [number, number, number, number][] = [[2 * (a - R), 0, B, 0], [2 * (a - R), 0, -B, Math.PI], [2 * (B - R), 1, a, 0], [2 * (B - R), 1, -a, Math.PI]];
  for (const [l, k, d] of L) { if (l < 10) continue; const s = d > 0 ? 1 : -1, x = k ? d - s * 5 : 0, z = k ? 0 : d - s * 5; // 每面墙：s 沿墙，t 朝外
    const nx = k ? s : 0, nz = k ? 0 : s, ux = nz, uz = -nx, back = m.sub(x - ux * l / 2, 0, z - uz * l / 2, ux, uz); arcade(m, b, l, 4.7, r, near, false); m.mat('metal', 'concrete', WHITE[0], { seed: b.seed, wear: .05 }); const c = Math.max(1, Math.round(l / 15)); if (near) for (let i = 0; i <= c; i++) m.tube(l * i / c, -.5, 3.6, .3, WALK - 1.1, .95, near > 1 ? 10 : 5, false);
    if (near > 1) for (let i = 0; i < l / 9; i++) { const e = Math.floor(r() * 65535), up = r() < .6; folk(m, r() * l, up ? WALK + .02 : .18, up ? 2.6 + r() * 1.8 : 1.4 + r() * 2.6, r() < .7 ? (r() < .5 ? 0 : Math.PI) : r() * 6.28, e, false, { step: r() < .7 ? .3 : 0, coat: COATS[e % COATS.length] }); }
    back(); }
};

/** 从点 (x,z) 朝 (dx,dz) 看，对面第一条街坊边有多远 */
function across(all: Block[], me: Block, x: number, z: number, dx: number, dz: number): number { let best = 1e9; for (const o of all) { if (o === me || o.curb.length < 3) continue; const p = o.curb; for (let i = 0; i < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], ex = bx - ax, ez = bz - az, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue; const t = ((ax - x) * ez - (az - z) * ex) / D, u = ((ax - x) * dz - (az - z) * dx) / D; if (t > 2 && u >= .04 && u <= .96 && t < best) best = t; } } return best; }
/** 过街天桥：一道微微拱起的白色薄梁，两头各一座玻璃电梯筒 */
export function overpass(m: Mesh, all: Block[], me: Block, x: number, z: number, nx: number, nz: number, y: (x: number, z: number) => number, here: (q: { x: number; z: number }) => boolean, lod: number, seed: number, /** 电梯筒不能站的地方 */ bad?: (x: number, z: number) => boolean) {
  const d = across(all, me, x, z, nx, nz); if (d < 14 || d > 42 || !here({ x: x + nx * d / 2, z: z + nz * d / 2 }) || bad && [-4.3, d + 4.3].some(k => bad(x + nx * k, z + nz * k))) return; const g = y(x, z) + .16, r = rng(seed), l = d / 2 + 2.6, near = lod > 2.8 ? 2 : lod > 2 ? 1 : 0, n = near > 1 ? 14 : near ? 8 : 5, Y = (s: number) => WALK + 1.1 * (1 - (s / l) ** 2); m.frame(x + nx * d / 2, g, z + nz * d / 2, nx, nz);
  const q = (s: number, t: number, h: number) => [s, Y(s) + h, t], strip = (t0: number, h0: number, t1: number, h1: number) => { for (let i = 0; i < n; i++) { const s = -l + i / n * l * 2, e = -l + (i + 1) / n * l * 2; m.poly([q(s, t0, h0), q(e, t0, h0), q(e, t1, h1), q(s, t1, h1)]); m.poly([q(e, -t0, h0), q(s, -t0, h0), q(s, -t1, h1), q(e, -t1, h1)]); } };
  m.mat('pave', 'concrete', WHITE[1], { seed, wear: .04 }); for (let i = 0; i < n; i++) { const s = -l + i / n * l * 2, e = -l + (i + 1) / n * l * 2; m.poly([q(s, 2.2, 0), q(e, 2.2, 0), q(e, -2.2, 0), q(s, -2.2, 0)]); m.poly([q(s, -.7, -.75), q(e, -.7, -.75), q(e, .7, -.75), q(s, .7, -.75)]); } m.mat('metal', 'concrete', WHITE[0], { seed, wear: .05 }); strip(2.5, .1, 2.2, .1); strip(.7, -.75, 2.5, -.1); strip(2.5, -.1, 2.5, .1); m.mat('seam', 'concrete', COOL, { lit: .6 }); strip(2.52, -.03, 2.52, .06);
  if (near) { m.mat('clear', 'concrete', SILVER[0], { wear: .03, lit: 0 }); strip(2.3, .1, 2.42, 1.15); strip(2.4, 1.15, 2.28, .1); }
  for (const e of [-1, 1]) { const s = e * (l + 1.7); m.mat('clear', 'concrete', SILVER[0], { seed, wear: .04, lit: .9 }); m.tube(s, 0, 0, 2, WALK + 3.2, 2, near > 1 ? 16 : 8, false); m.mat('metal', 'concrete', WHITE[0], { seed, wear: .05 }); m.tube(s, WALK + 3.2, 0, 2.5, WALK + 3.5, 2.3, near > 1 ? 16 : 8); m.tube(s, 0, 0, 2.3, .35, 2.2, near > 1 ? 16 : 8); m.mat('seam', 'concrete', COOL, { lit: .6 }); m.tube(s, WALK + 3.05, 0, 2.06, WALK + 3.2, 2.06, near > 1 ? 16 : 8, false); }
  if (near > 1) for (let i = 0; i < 5; i++) { const s = (r() * 2 - 1) * l * .9, e = Math.floor(r() * 65535); folk(m, s, Y(s) + .02, (r() - .5) * 3, r() < .5 ? 0 : Math.PI, e, false, { step: .3, coat: COATS[e % COATS.length] }); }
}
