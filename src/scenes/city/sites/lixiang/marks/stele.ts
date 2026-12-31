// 巨碑（推测）：24 座特大方尖碑，围着致远号，越往中间越高（420 写大厦如耸立的方尖石碑、从外围到中间越来越高）。用户 2026-12-31 选的 A 方案。
// 每座是一个竖着的城区：底宽约 370 米，高 1180 到 2560 米。身上的洞都有用处：下洞离地 300 米，是轨道站或者空中公园；中洞离地 912 米，天街从里面穿过；上洞是停机坪，飞行器从洞里起降。
// 每 55 米一道腰线，三道里有一道挑出去种树。宽面中间一条深色竖槽，里面跑外挂电梯。尖顶是玻璃的，里面是天文台和云海住宅。
import { DECK, PLOT, RAIL_Y, SKY_Y, STELES } from '../plan.ts';
import { STY } from '../../../styles.ts';
import { craft } from '../works.ts';
import { GREY, SILVER, WHITE } from '../towers.ts';
import { COOL, HUE, PAVE, WARM, beacon, cham, grove, guest, lerpP, lit, mark, metal, mix, mx, MC, off, padAt, pave, people, plate, podium, porch, post, rect, rim, rng, roofOf, rr, seam, slab, soffit, use, type Mesh, type P, type Pen, type Place, type RGB, type Sk } from './lib.ts';

/** 一个洞：底和顶的高度，宽面上开口的半宽，窄面上开口的半宽（0 是不通），洞顶和洞底圆角的半径 */
interface Hole { y0: number; y1: number; A: number; B: number; R: number; R0: number }
export interface Stele { id: string; H: number; /** 楼身到尖顶根部的高度 */ top: number; A: number; B: number; /** 天街穿不穿过 */ street: boolean; low: Hole; mid?: Hole; up: Hole; holes: Hole[]; i: number; sk: Sk }
export const stele = (id: string): Stele => {
  const i = STELES.findIndex(q => q[0] === id), H = STELES[i][3], k = .76 + .24 * Math.min(1, (H - 1180) / 1200), A = 186 * k, B = 152 * k, top = H - A * 1.75, street = id[0] === 'e' || id[0] === 'w', u = Math.round(H * .67);
  const low: Hole = { y0: RAIL_Y - 2, y1: RAIL_Y + 92, A: 62, B: street ? 36 : 0, R: 34, R0: 0 }, mid: Hole | undefined = H > 1700 ? { y0: SKY_Y, y1: SKY_Y + 128, A: 66, B: street ? 50 : 0, R: 40, R0: 0 } : undefined, up: Hole = { y0: u, y1: u + 172, A: 50, B: 0, R: 48, R0: 48 };
  const sty = (['veil', 'brace', 'wave'] as const)[[0, 1, 0, 2, 0, 1][i % 6]], tint = id[0] === 'o' ? SILVER[i % 2] : WHITE[i % 3];
  return { id, H, top, A, B, street, low, mid, up, holes: [low, ...(mid ? [mid] : []), up], i, sk: { sty, tint, lit: .62, seed: [7, 21, 33, 52, 64, 90][i % 6] } };
};
/** 某个高度上楼身的半长、半宽：直着往上收三成 */
export const half = (q: Stele, y: number): [number, number] => { const k = 1 - .3 * Math.max(0, y) / q.top; return [q.A * k, q.B * k]; };
const cut = (q: Stele, y: number) => half(q, y)[1] * .17;
const sec = (q: Stele, y: number, d = 0): P[] => { const [a, b] = half(q, y); return cham(0, 0, a + d, b + d, cut(q, y) + d * .6); };
/** 洞在某个高度上的半宽 */
const wide = (h: Hole, w: number, y: number) => { if (!w) return 0; const f = (R: number, d: number) => { const r = Math.min(R, w * .96); return !r || d >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2)); }; return w - Math.max(f(h.R, h.y1 - y), f(h.R0, y - h.y0)); };
/** 沿洞的高度取的几个点：圆角处密，直的地方只取两头 */
const steps = (h: Hole, n: number): number[] => { const o = new Set<number>([h.y0, h.y1]), r = (R: number) => Math.min(R, h.A * .96); for (let i = 0; i <= n; i++) { const c = 1 - Math.cos(i / n * Math.PI / 2); if (h.R) o.add(h.y1 - r(h.R) * c); if (h.R0) o.add(h.y0 + r(h.R0) * c); } return [...o].sort((a, b) => a - b); };
/** 楼身四个大面：0 朝 +t、1 朝 −t、2 朝 +s、3 朝 −s。u 是沿面的横坐标，d 是离墙多远 */
const N: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const on = (q: Stele, f: number, u: number, y: number, d: number): number[] => { const [a, b] = half(q, y); return f === 0 ? [u, y, b + d] : f === 1 ? [-u, y, -b - d] : f === 2 ? [a + d, y, -u] : [-a - d, y, u]; };
/** 面上的一条竖带，跟着楼身往里收；两边的横坐标按高度比例缩 */
function strip(m: Mesh, q: Stele, f: number, u0: number, u1: number, y0: number, y1: number, d: number) { const w = Math.abs(u1 - u0); m.quad([on(q, f, u0, y0, d), on(q, f, u1, y0, d), on(q, f, u1, y1, d), on(q, f, u0, y1, d)], [N[f][0], 0, N[f][1]], [[0, y0], [w, y0], [w, y1], [0, y1]]); }
/** 面上凸出来的一块：前面、两侧，cap 时再加顶和底 */
function block(m: Mesh, q: Stele, f: number, u: number, w: number, y0: number, y1: number, d0: number, d1: number, cap = false) {
  strip(m, q, f, u - w / 2, u + w / 2, y0, y1, d1); const T = f < 2 ? [f ? -1 : 1, 0] : [0, f === 2 ? -1 : 1], L = y1 - y0; for (const e of [-1, 1]) { const x = u + e * w / 2; m.quad([on(q, f, x, y0, d0), on(q, f, x, y0, d1), on(q, f, x, y1, d1), on(q, f, x, y1, d0)], [T[0] * e, 0, T[1] * e], [[0, 0], [d1 - d0, 0], [d1 - d0, L], [0, L]], .8); }
  if (cap) for (const [y, n] of [[y0, -1], [y1, 1]]) m.quad([on(q, f, u - w / 2, y, d0), on(q, f, u + w / 2, y, d0), on(q, f, u + w / 2, y, d1), on(q, f, u - w / 2, y, d1)], [0, n, 0], [[0, 0], [w, 0], [w, d1 - d0], [0, d1 - d0]]);
}
const LEAF: RGB[] = [mx(MC.olive, MC.alloy, 0, 1.03), mx(MC.olive, MC.alloy, 0, 1.2), mx(MC.olive, MC.straw, .22, 1.05)];
/** 高处花园里的一棵树：远处看着是一团，十个三角形 */
const shrub = (m: Mesh, s: number, y: number, t: number, h: number, k: number) => { m.mat('crown', 'grass', LEAF[k % 3], { seed: k }); m.tube(s, y + h * .2, t, h * .3, y + h, h * .12, 5); };

/** 有洞的一段：四角（或两边）的腿，洞的内壁、洞顶、地面和一圈白框 */
function pierce(m: Mesh, q: Stele, h: Hole, lod: number) {
  const Y = steps(h, lod > 1 ? 6 : lod ? 4 : 2), bay = STY[q.sk.sty].bay, U = (L: number) => Math.max(1, Math.round(L / bay)) * bay;
  const [a0, b0] = half(q, h.y0), c0 = cut(q, h.y0), Us = U(2 * (a0 - c0)), Ut = U(2 * (b0 - c0)), Uc = U(c0 * 1.414);
  for (let i = 0; i + 1 < Y.length; i++) {
    const y0 = Y[i], y1 = Y[i + 1], E = [y0, y1].map(y => { const [a, b] = half(q, y); return { y, a, b, c: cut(q, y), A: wide(h, h.A, y), B: wide(h, h.B, y) }; }), [p, r] = E;
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      use(m, q.sk); // 外墙：横向贴图坐标和整面墙一样算，窗格上下对得齐
      const us = (x: number, e: typeof p) => Us * (t * x + (e.a - e.c)) / (2 * (e.a - e.c)), ut = (z: number, e: typeof p) => Ut * ((e.b - e.c) - s * z) / (2 * (e.b - e.c));
      m.quad([[s * p.A, y0, t * p.b], [s * (p.a - p.c), y0, t * p.b], [s * (r.a - r.c), y1, t * r.b], [s * r.A, y1, t * r.b]], [0, 0, t], [[us(s * p.A, p), y0], [us(s * (p.a - p.c), p), y0], [us(s * (r.a - r.c), r), y1], [us(s * r.A, r), y1]]);
      m.quad([[s * p.a, y0, t * p.B], [s * p.a, y0, t * (p.b - p.c)], [s * r.a, y1, t * (r.b - r.c)], [s * r.a, y1, t * r.B]], [s, 0, 0], [[ut(t * p.B, p), y0], [ut(t * (p.b - p.c), p), y0], [ut(t * (r.b - r.c), r), y1], [ut(t * r.B, r), y1]]);
      m.quad([[s * (p.a - p.c), y0, t * p.b], [s * p.a, y0, t * (p.b - p.c)], [s * r.a, y1, t * (r.b - r.c)], [s * (r.a - r.c), y1, t * r.b]], [s * .707, 0, t * .707], [[0, y0], [Uc, y0], [Uc, y1], [0, y1]]);
      // 洞的内壁：玻璃窗朝着洞里
      const wall = (A: number[], B: number[], C: number[], D: number[], n: number[], w: number) => { const cv = Math.abs(n[1]) > .3; if (cv) plate(m, HUE.white, 5); else use(m, { sty: 'clear', tint: HUE.silver, lit: .85, seed: q.i * 7 + 3 }); m.quad([A, B, C, D], n, [[0, y0], [w, y0], [w, y1], [0, y1]], .8); };
      { const g = Math.hypot(y1 - y0, r.A - p.A) || 1; wall([s * p.A, y0, t * p.B], [s * p.A, y0, t * p.b], [s * r.A, y1, t * r.b], [s * r.A, y1, t * r.B], [-s * (y1 - y0) / g, (r.A - p.A) / g, 0], p.b - p.B); }
      if (h.B) { const g = Math.hypot(y1 - y0, r.B - p.B) || 1; wall([s * p.A, y0, t * p.B], [s * p.a, y0, t * p.B], [s * r.a, y1, t * r.B], [s * r.A, y1, t * r.B], [0, (r.B - p.B) / g, -t * (y1 - y0) / g], p.a - p.A); }
    }
  }
  const [a1, b1] = half(q, h.y1), A1 = wide(h, h.A, h.y1), B1 = wide(h, h.B, h.y1); plate(m, HUE.white, 6); soffit(m, rect(0, 0, A1, b1), h.y1); if (B1) for (const e of [-1, 1]) soffit(m, rect(e * (a1 + A1) / 2, 0, (a1 - A1) / 2, B1), h.y1);
  m.mat('pave', 'concrete', PAVE, { wear: .04 }); m.cap(sec(q, h.y0), h.y0 + .02);
  if (lod && !h.R0) for (const e of [-1, 1]) { use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); const t = e * (half(q, h.y0)[1] - 1.4); for (const n of [-1, 1]) m.quad([[-h.A, h.y0, t], [h.A, h.y0, t], [h.A, h.y0 + 1.4, t], [-h.A, h.y0 + 1.4, t]], [0, 0, n], [[0, 0], [2 * h.A, 0], [2 * h.A, 1.4], [0, 1.4]]); }
  // 洞口一圈白框，框里一道光带：远处夜里也看得出洞
  for (const f of h.B ? [0, 1, 2, 3] : [0, 1]) { const w = f < 2 ? h.A : h.B, L: [number, number][] = [...Y.map((y): [number, number] => [-wide(h, w, y), y]), ...[...Y].reverse().map((y): [number, number] => [wide(h, w, y), y])]; if (h.R0) L.push(L[0]);
    for (let k = 0; k + 1 < L.length; k++) { const [u0, y0] = L[k], [u1, y1] = L[k + 1]; if (Math.hypot(u1 - u0, y1 - y0) < .5) continue; if (lod) { plate(m, HUE.white, 4); m.bar(on(q, f, u0, y0, 2.2), on(q, f, u1, y1, 2.2), 6.5, 6.5); } seam(m, .85, true, COOL); const z = lod ? 5.8 : 2.4; m.bar(on(q, f, u0, y0, z), on(q, f, u1, y1, z), lod > 1 ? 1 : lod ? 3.4 : 6, lod > 1 ? 1.2 : lod ? 3.4 : 6); } }
}

/** 整座碑。原点在碑脚正中 */
export function body(m: Mesh, q: Stele, lod: number) {
  const near = lod > 1, cuts = [-2.5, ...q.holes.flatMap(h => [h.y0, h.y1]), q.top], inHole = (y: number, a = 9, b = 9) => q.holes.some(h => y > h.y0 - a && y < h.y1 + b); m.aoLo = .92;
  for (let i = 0; i < cuts.length; i += 2) { const y0 = cuts[i], y1 = cuts[i + 1]; use(m, q.sk); m.loft(sec(q, y0), sec(q, y1), y0, y1, { v0: y0, ao0: i ? .95 : .7 });
    // 宽面中间的竖槽：深色玻璃，两边白肋；窄面上窄一些
    for (let f = 0; f < 4; f++) { const w = f < 2 ? 26 : 16; use(m, { sty: 'clear', tint: GREY[1], lit: .5, seed: q.i + f * 5 }); strip(m, q, f, -w / 2, w / 2, y0, y1, .5); if (!lod) continue; plate(m, HUE.white, 3); for (const e of [-1, 1]) block(m, q, f, e * (w / 2 + 1.6), 3.2, y0, y1, 0, 5.2); if (near) { metal(m, HUE.lead, 2); for (const e of [-.5, 0, .5]) block(m, q, f, e * w * .5, .7, y0, y1, .4, 1.6); } }
    // 四条切角正中一道光带，从地面通到顶
    seam(m, .8, true, COOL); const w = lod > 1 ? 1.3 : lod ? 3.6 : 6; /* 远的几级画宽一些，不然几公里外细过一个像素 */ for (const s of [-1, 1]) for (const t of [-1, 1]) { const g = (y: number, k: number): number[] => { const [a, b] = half(q, y), c = cut(q, y); return [s * (a - c / 2 + k * .707 + .3), y, t * (b - c / 2 - k * .707 + .3)]; }; m.quad([g(y0, -w / 2), g(y0, w / 2), g(y1, w / 2), g(y1, -w / 2)], [s * .707, 0, t * .707], [[0, y0], [w, y0], [w, y1], [0, y1]]); }
  }
  for (const h of q.holes) pierce(m, q, h, lod);
  // 腰线：每 55 米一层公共层，一道通长的玻璃，上面一块白板；每三道里有一道挑出去九米，种着树
  const r = rng(q.i * 41 + 7); for (let k = 1, y = 100; y < q.top - 20; k++, y += 55) {
    const green = k % 3 === 0; if (inHole(y, 14, 12)) continue; if (!lod) { if (green || k % 3 === 1) { plate(m, HUE.white, 2); const o = sec(q, y, green ? 7 : 2.6); m.loft(o, o, y, y + 4, { v0: 0, flat: true }); } continue; }
    use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: k }); const g = sec(q, y - 8, .6), g1 = sec(q, y, .6); m.loft(g, g1, y - 8, y, { v0: 0 }); const d = green ? 9 : 3, o = sec(q, y, d), i = sec(q, y, .2); plate(m, HUE.white, 2); m.loft(near ? off(o, -1.2) : o, o, y, y + 1.4, { v0: 0, flat: true }); m.loft(o, o, y + 1.4, y + 2.6, { v0: 0, flat: true }); if (near || green) { rim(m, i, o, y + 2.6); if (near) rim(m, i, o, y, false); }
    if (near) { seam(m, .55, true); const e = off(o, .06); m.loft(e, e, y + 1.6, y + 1.95, { v0: 0, flat: true }); }
    if (!green) continue; const [a, b] = half(q, y); for (let f = 0; f < 4; f++) { const L = (f < 2 ? a : b) - cut(q, y), n = Math.floor(L * 2 / (near ? 11 : 26)); for (let j = 0; j < n; j++) { const u = -L + (j + .3 + r() * .4) * 2 * L / n, z = r(), p = on(q, f, u, y + 2.6, 5.2 + z * 2); if (Math.abs(u) < (f < 2 ? 18 : 12)) continue; shrub(m, p[0], p[1], p[2], (near ? 6 : 8) + z * 5, j + k); } }
  }
  // 外挂电梯：竖槽里上下跑的玻璃舱，每个能坐四十人
  if (near) for (let f = 0; f < 4; f++) for (let k = 0; k < (f < 2 ? 14 : 7); k++) { const y = 60 + r() * (q.top - 120); if (inHole(y, 10, 6)) continue; use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: k }); block(m, q, f, ((k % 4) - 1.5) * (f < 2 ? 6.3 : 3.6), 3.4, y, y + 7, .5, 4, true); }
  crown(m, q, lod);
}
/** 尖顶：根部一圈挑出去的平台，上面是玻璃的四棱锥，八条白棱收到一点；里面是天文台和云海住宅 */
function crown(m: Mesh, q: Stele, lod: number) {
  const y0 = q.top, h = q.H - y0, L = sec(q, y0, -1.5), at = (k: number, d = 0): P[] => off(L.map(p => [p[0] * (1 - k), p[1] * (1 - k)] as P), d), near = lod > 1; use(m, q.sk); m.cap(sec(q, y0), y0); plate(m, HUE.white, 2); { const o = sec(q, y0, 3); m.loft(o, o, y0 - 2, y0 + 3, { v0: 0, flat: true }); if (lod) { rim(m, L, o, y0 + 3); rim(m, sec(q, y0), o, y0 - 2, false); } }
  const S = [0, .34, .37, .66, .69, .97]; for (let i = 0; i + 1 < S.length; i++) { const a = S[i], b = S[i + 1], gap = i % 2; if (gap) { seam(m, .7, false, COOL); m.loft(at(a, -1.5), at(b, -1.5), y0 + h * a, y0 + h * b, { v0: 0, flat: true }); continue; } m.mat('lantern', 'concrete', mx(MC.ceramic, MC.alloy, .25), { seed: q.i, wear: .04, lit: .75 }); m.loft(at(a), at(b), y0 + h * a, y0 + h * b, { v0: 0 }); }
  plate(m, HUE.white, 3); const tip = at(.97); m.loft(tip, tip.map(() => [0, 0] as P), y0 + h * .97, q.H, { v0: 0, flat: true }); if (lod) for (let i = 0; i < 8; i++) { const p = at(0, .4)[i], e = at(.97, .4)[i]; m.bar([p[0], y0 + 4, p[1]], [e[0], y0 + h * .97, e[1]], near ? 2.2 : 3); }
  seam(m, .9, true, COOL); for (let i = 1; i < 8; i += 2) { const p = at(0, near ? 1.4 : 2.2)[i], e = at(.97, near ? 1.4 : 2.2)[i]; m.bar([p[0], y0 + 6, p[1]], [e[0], y0 + h * .97, e[1]], near ? .8 : lod ? 3 : 5); }
  if (near) for (let k = .06; k < .95; k += .045) { if (k > .33 && k < .38 || k > .65 && k < .7) continue; const o = at(k, .5); m.loft(o, o, y0 + h * k, y0 + h * k + .9, { v0: 0, flat: true }); }
  m.mat('metal', 'concrete', HUE.black, { seed: 2, wear: .03 }); m.limb([[0, q.H - 2, 0], [0, q.H + 34, 0]], [1.4, .3], near ? 8 : 3); if (lod) { beacon(m, 0, q.H + 33, 0, 1.6, 1); const o = sec(q, y0, 3); for (let i = 0; i < 8; i += 2) beacon(m, o[i][0], y0 + 3, o[i][1], 1.4, i); }
}

// ───────── 洞里 ─────────
/** 一间玻璃亭子：店铺、候车厅。a、b 半长半宽 */
function kiosk(m: Mesh, s: number, y: number, t: number, a: number, b: number, h: number, seed: number, near: boolean, c: RGB = WARM) { use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed }); const q = rr(a, b, Math.min(a, b) * .7, near ? 5 : 2).map(p => [p[0] + s, p[1] + t] as P); m.loft(q, q, y, y + h, { v0: 0 }); slab(m, off(q, 1.6), y + h + .7, .7, { under: near, seam: near ? .6 : 0, top: HUE.white }); if (near) { lit(m, c, .5); m.box(s, y + h - .12, t, a * .6, y + h, .12, { bottom: true }); } }
/** 洞里的路灯：一根细杆，顶上一块平的暖光灯 */
const pole = (m: Mesh, s: number, y: number, t: number, h = 5, c: RGB = WARM) => { metal(m, HUE.lead, 2); m.box(s, y, t, .09, y + h, .09); lit(m, c, .6); m.box(s, y + h, t, .8, y + h + .16, .2, { bottom: true }); };
/** 天街穿过碑身的地方，两边各一片广场：树、水池、咖啡亭，边上是玻璃栏杆 */
function plaza(p: Pen, q: Stele, h: Hole, seed: number) {
  const m = p.f(), near = p.lod > 1, y = h.y0, b = half(q, y)[1], A = h.A - 4, T0 = 45, T1 = b - 5, D = (T1 - T0) / 2, C = (T0 + T1) / 2, r = rng(seed); for (const e of [-1, 1]) {
    plate(m, HUE.white, 3); m.box(0, y, e * C, 24, y + .7, D * .36); m.mat('metal', 'concrete', HUE.pool, { seed: 5, wear: 0 }); m.flat(-23.4, e * C - D * .36 + .6, 23.4, e * C + D * .36 - .6, y + .74);
    for (const s of [-1, 1]) { kiosk(m, s * (A - 14), y, e * (T0 + 8), 9, 5, 4.4, seed + s * 3 + e, near); for (let i = 0; i < 5; i++) { const t = e * (T0 + 18 + i * (T1 - T0 - 22) / 4), S = s * (A - 7 - i % 2 * 9); plate(m, HUE.white, 6); m.box(S, y, t, 2.4, y + .6, 2.4); shrub(m, S, y + .5, t, 8 + r() * 4, i + seed); } if (near) for (let i = 0; i < 3; i++) pole(m, s * 30, y, e * (T0 + 10 + i * (T1 - T0 - 14) / 2.4)); }
    if (p.lod > 2) for (let i = 0; i < 26; i++) { const s = (r() * 2 - 1) * (A - 4), t = T0 + 2 + r() * (T1 - T0 - 4); if (Math.abs(s) < 26 && Math.abs(t - C) < D * .4) continue; guest(m, s, y + .02, e * t, r() * 6.28, Math.floor(r() * 9999), false, { step: r() < .5 ? .28 : 0 }); } }
}
/** 一节磁悬浮车厢，长 2l，车头朝 +s：圆角白壳，腰上通长的窗 */
export function coach(m: Mesh, l: number, near: boolean) { plate(m, HUE.white, 5); m.box(0, .3, 0, l, 1.5, 1.6, { bottom: true, top: false }); m.box(0, 2.8, 0, l, 3.6, 1.5); use(m, { sty: 'mall', tint: HUE.slate, lit: 1, seed: 4 }); m.box(0, 1.5, 0, l, 2.8, 1.58, { top: false }); if (near) { seam(m, .8, true, COOL); m.box(0, 1.1, 0, l + .02, 1.22, 1.63, { top: false }); } }
/** 不通车的下洞和中洞做空中公园：草坡、水池、树和亭子。洞的两头通风，风先被树挡一道 */
function park(p: Pen, q: Stele, h: Hole, seed: number) {
  const m = p.f(), near = p.lod > 1, y = h.y0, [, b] = half(q, y), r = rng(seed), A = h.A - 5; for (const e of [-1, 1]) { const g = rr(A * .92, b * .34, 20, near ? 6 : 2).map(v => [v[0], v[1] + e * b * .55] as P), g2 = lerpP(g, g.map(() => [0, e * b * .55] as P), .35); m.mat('crown', 'grass', LEAF[1], { seed }); m.loft(g, g2, y, y + 3.4, { v0: 0, ao0: .8 }); m.cap(g2, y + 3.4); for (let i = 0; i < (near ? 26 : 10); i++) shrub(m, (r() * 2 - 1) * A * .7, y + 2.2, e * b * .55 + (r() * 2 - 1) * b * .25, 7 + r() * 8, i); }
  plate(m, HUE.white, 3); m.box(0, y, 0, A * .7, y + .8, 9); m.mat('metal', 'concrete', HUE.pool, { seed: 5, wear: 0 }); m.flat(-A * .7 + .6, -8.4, A * .7 - .6, 8.4, y + .84); for (const s of [-1, 1]) kiosk(m, s * A * .5, y, 14 * s, 8, 4, 4.4, seed + s, near); if (near) for (let i = 0; i < 6; i++) pole(m, (i % 3 - 1) * A * .62, y, i < 3 ? -12 : 12);
  if (p.lod > 2) for (let i = 0; i < 24; i++) guest(m, (r() * 2 - 1) * A * .8, y + .02, (r() < .5 ? -1 : 1) * (10 + r() * 6), r() * 6.28, Math.floor(r() * 9999), false, { step: r() < .5 ? .28 : 0 });
}
const railing = (m: Mesh, o: P[], y: number) => { use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); m.loft(o, o, y, y + 1.3, { v0: .8, flat: true }); };

// ───────── 登记 ─────────
const place = (id: string): Place => { const q = stele(id); return mark('m' + id, S => {
  pave(S, 'm' + id, PAVE); S.put(0, 0, 0, 235, 0, p => body(p.f(), q, p.lod));
  // 楼脚：六层裙房，屋面是花园；朝宽面两头开正门
  S.put(0, 0, 0, 250, 0, p => { podium(p, PLOT[0] - 16, PLOT[1] - 16, 54, 5, { seed: 200 + q.i, lit: .9 }); }); grove(S, 0, 0, 0, rr(PLOT[0] - 22, PLOT[1] - 22, 48, 5), roofOf(5), 11, 300 + q.i, { people: 8, full: .9 }); for (const f of [0, Math.PI]) porch(S, '', 0, (f ? -1 : 1) * (PLOT[1] - 17), f, 30);
  for (let i = 0; i < 12; i++) { const e = i % 2 ? 1 : -1, s = (Math.floor(i / 2) - 2.5) * 62; post(S, s, e * (PLOT[1] - 5), e > 0 ? -Math.PI / 2 : Math.PI / 2, 9); }
  people(S, Array.from({ length: 6 }, (_, i): [number, number, number, number] => [(i % 3 - 1) * 90, (i < 3 ? -1 : 1) * (PLOT[1] - 7), 26, 3]), 500 + q.i * 3);
  // 三个洞
  const high = (y: number) => { S.e.items[S.e.items.length - 1].hi = y; }; if (!q.street) { S.put(0, 0, 0, 170, 1, p => park(p, q, q.low, 60 + q.i)); high(q.low.y0 + 6); } if (q.mid) { S.put(0, 0, 0, 160, 1, p => (q.street ? plaza : park)(p, q, q.mid!, 90 + q.i)); high(q.mid.y0 + 6); } // 车站跟着轨道的弯走，在 skyway.ts
  { const y = q.up.y0 + 20, [, b] = half(q, y), w = 43, d = b + 58; S.put(0, 0, 0, d, 0, p => { const m = p.f(), near = p.lod > 1, o = rr(w, d, 26, near ? 7 : 3); slab(m, o, y, 6, { under: true, seam: .9, top: mx(MC.asphalt, MC.alloy, .45) }); if (!p.lod) return; railing(m, off(o, -.6), y); plate(m, HUE.white, 3); for (const e of [-1, 1]) for (const s of [-1, 1]) m.bar([s * 34, y - 5, e * (d - 14)], [s * 34, y - 52, e * (b - 2)], 3.2); for (const e of [-1, 1]) kiosk(m, e * 30, y, 0, 8, 26, 6, e + 4, near, COOL); if (near) for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { m.mat('seam', 'concrete', COOL, { lit: .8 }); m.box(e * (w - 2), y + .02, (i - 4) * d / 4.6, .3, y + .3, .3); } });
    for (const e of [-1, 1]) { padAt(S, 0, e * (b + 28), y + .1, 19, 40 + q.i + e); const c = S.w(e * 9, e * (b - 14)), [ux, uz] = [Math.cos(S.a + Math.PI / 2 * e), Math.sin(S.a + Math.PI / 2 * e)]; S.e.items.push(craft(c[0], DECK + .13 + y + .1, c[1], ux, uz, q.i + (e > 0 ? 2 : 0), e > 0 ? 0 : 1)); } { const c = S.w(0, b + 28); S.e.items.push(craft(c[0], DECK + .13 + y + 1, c[1], Math.cos(S.a + .6), Math.sin(S.a + .6), q.i + 1)); } }
}); };
export const STELE_MARKS: Record<string, Place> = Object.fromEntries(STELES.map(q => ['m' + q[0], place(q[0])]));
