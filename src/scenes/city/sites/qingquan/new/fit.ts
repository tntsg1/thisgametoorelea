// 新城里走近了才看得到的东西：外墙上的停车平台、无人机巢和空中超市，楼与楼之间的空中街，地面的磁悬浮站、步道、小广场。
// 出门的走法：家门口坐电梯到停车平台，上车，驶过短桥汇进外圈车道；去超市就停到另一座楼的平台上。原文写到了楼里的停车场、无人机巢、磁悬浮车站和空中连廊（20、303），具体样子都是推测。
import { mix, rng } from '../../../../../shared/noise.ts';
import type { Bld, RGB } from '../../../city.ts';
import { folk } from '../../../folk.ts';
import type { Mesh } from '../../../mesh.ts';
import { C as MC, mx } from '../../../pal.ts';
import { walks } from '../../../park.ts';
import { bbox, inside, sdPoly, type P } from '../../../poly.ts';
import { CENTER } from '../../../plan.ts';
import { creekD, lakeD, riverD } from '../../../terrain.ts';
import { text } from '../../lixiang/marks/lib.ts';
import { CODE, board, track } from './wares.ts';
import { SKIN, china, coil, grove, isCoarse, lamp, lawn, reg, sheet, solid, type V } from './forms.ts';
import { HW, LEVELS, OFF, lanePt, lanes, levelY, loop } from './lane.ts';
import { HUB, armD, massing, one } from './plan.ts';
import { DECK, avenue, here } from './street.ts';
import { broken, relics } from './relics.ts';
import { age } from './wreck.ts';
import { craterR } from '../../../terrain.ts';
import { placeAt } from '../../../plan.ts';

const { sin, cos, PI, hypot, floor, abs, max, min } = Math, TAU = PI * 2;
type Y = (x: number, z: number) => number;
/** 一个大街区的全部记录：楼、外圈车道；fine 时再加走近才看得到的部分（只在两三公里以内用） */
export function quarter(poly: P[], _e: number[], c: P, seed: number, y: Y, fine: boolean): Bld[] {
  if (hypot(c[0] - CENTER[0], c[1] - CENTER[1]) < HUB) return []; const base = y(c[0], c[1]), big = massing(poly, c, seed, core), out = [...big, ...lanes(poly, seed, base)]; if (!fine) return out;
  const r = rng(seed * 17 + 3), S = big.map(b => { const p = b.ux * b.a, q = b.uz * b.a, s = -b.uz * b.b, t = b.ux * b.b, y0 = b.y = min(y(b.x, b.z), ...[[1, 1], [-1, -1], [1, -1], [-1, 1]].map(([u, v]) => y(b.x + u * p + v * s, b.z + u * q + v * t))); return { b, f: solid(b), y0, R: hypot(b.a, b.b) + 30 }; });
  const hit = (x: number, h: number, z: number) => S.find(o => { const dx = x - o.b.x, dz = z - o.b.z; return dx * dx + dz * dz < o.R * o.R && o.f(dx * o.b.ux + dz * o.b.uz, h - o.y0, -dx * o.b.uz + dz * o.b.ux); }), put = (tag: string, x: number, h: number, z: number, ux: number, uz: number, a: number, b: number, H: number, dir = 0) => { const l = hypot(ux, uz) || 1; out.push({ ...one(x, z, 0, a, b, H, tag, r() * 65535, dir, 0), ux: ux / l, uz: uz / l, y: h }); };
  const q = loop(poly, seed), N = q.length / 2, taken = here(poly) ? avenue(q, base, seed, y, hit, put) : () => false;
  // 停车平台：从车道往里照直走，碰到外墙的地方挑出一块，再用短桥接回车道。上面压着露台、下面紧挨着露台的树，就换一层；旁边已经有平台的也换
  const docks: V[] = []; for (let i = 3; i < N; i += 6) { const [x, z, dx, dz] = lanePt(q, i), k0 = floor(r() * (LEVELS - 2)), s = inside(poly, x - dz * 8, z + dx * 8) && sdPoly(poly, x - dz * 8, z + dx * 8) < sdPoly(poly, x, z) ? 1 : -1, nx = -dz * s, nz = dx * s, out = (d: number, h: number) => hit(x + nx * d, h, z + nz * d); for (let j = 0, ok = false; j < 4 && !ok; j++) { const h = base + levelY(1 + (k0 + j * 2) % (LEVELS - 2)); for (let d = 14; d < 190; d += 3) { if (!out(d, h)) continue; let e = d - 3; while (e < d && !out(e, h)) e += .5; if (ok = e > 24 && !out(e - 5, h + 7) && !out(e - 5, h - 9) && !out(e - 14, h - 9) && !taken(x + nx * e / 2, h, z + nz * e / 2) && !docks.some(p => abs(p[1] - h) < 14 && hypot(p[0] - x - nx * e, p[2] - z - nz * e) < 52)) docks.push([x + nx * e, h, z + nz * e]), put('n_dock', x + nx * e, h, z + nz * e, -nx, -nz, e - HW, 15, 8); break; } } }
  // 空中街：从一座楼里走出来，照直走到对面那座
  const spans: { x: number; h: number; z: number }[] = []; for (let i = 0; i < 40 && spans.length < 4 && S.length > 1; i++) { const A = S[floor(r() * S.length)], flat = A.b.tag === 'q_flow' || A.b.tag === 'q_frame', s = flat ? (r() * 2 - 1) * A.b.a * .75 : 0, w = flat ? (r() < .5 ? 1 : -1) * PI / 2 : r() * TAU, h = base + levelY(1 + floor(r() * 6)) + 22, x0 = A.b.x + A.b.ux * s, z0 = A.b.z + A.b.uz * s, ux = A.b.ux * cos(w) - A.b.uz * sin(w), uz = A.b.uz * cos(w) + A.b.ux * sin(w); let a = -1, e = -1; if (!hit(x0, h, z0)) continue; for (let d = 4; d < 460; d += 4) { const o = hit(x0 + ux * d, h, z0 + uz * d); if (a < 0) { if (!o) a = d - 4; } else if (o) { if (o !== A) e = d; break; } } if (e < 0 || e - a < 54 || e - a > 230) continue; const m = (a + e) / 2, x = x0 + ux * m, z = z0 + uz * m; if (taken(x, h, z) || spans.some(p => hypot(p.x - x, p.z - z) < 110 && abs(p.h - h) < 90)) continue; spans.push({ x, h, z }); put('n_span', x, h, z, ux, uz, (e - a) / 2 + 3, 13, 40); }
  const free = (x: number, z: number, R: number) => inside(poly, x, z) && -sdPoly(poly, x, z) > R + 8 && riverD(x, z) > R + 6 && armD(x, z) > R + 60 && !hit(x, base + 5, z) && Array.from({ length: 8 }, (_, i) => i / 8 * TAU).every(a => !hit(x + cos(a) * R, base + 5, z + sin(a) * R));
  // 地面的磁悬浮站：一根玻璃电梯塔贴着车道，每层都能换乘
  for (let i = 0; i < 3; i++) for (let k = 0; k < 8; k++) { const [x, z, dx, dz] = lanePt(q, floor(N * (i + .3) / 3) + k * 2), s = [1, -1].find(s => free(x - dz * s * 22, z + dx * s * 22, 13)); if (!s || taken(x, base + levelY(DECK), z)) continue; const X = x - dz * s * 22, Z = z + dx * s * 22, h = y(X, Z); put('n_lift', X, h, Z, dz * s, -dx * s, 13, 13, 540, base - h); break; }
  const bb = bbox(poly); let n = 0; for (let i = 0; i < 50 && n < 3; i++) { const x = mix(bb.x0, bb.x1, r()), z = mix(bb.z0, bb.z1, r()); if (!free(x, z, 30) || out.some(o => (o.tag === 'n_plaza' || o.tag === 'n_lift') && hypot(o.x - x, o.z - z) < 90)) continue; put('n_plaza', x, y(x, z), z, r() - .5, r() - .5, 24, 24, 8); n++; }
  for (const w of walks(poly, c, seed)) for (let i = 1; i < w.length; i++) { const a = w[i - 1], b = w[i], L = hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; if (L < 6 || !free(x, z, 3)) continue; put('n_walk', x, y(x, z), z, b[0] - a[0], b[1] - a[1], L / 2, 2.6, 5, (y(b[0], b[1]) - y(a[0], a[1])) / L); }
  return out;
}

/** 市中心样板街区 */ const core = (x: number, z: number, m: number) => placeAt(x, z, m + 20) === 'qq_core';
/** 弹坑和后来的场地：战后这里不留战前的楼 */
const taken = (x: number, z: number, m: number) => { const dx = x - CENTER[0], dz = z - CENTER[1]; return hypot(dx, dz) < craterR(Math.atan2(dz, dx)) * 1.12 + m || !!placeAt(x, z, m + 20) || min(lakeD(x, z), creekD(x, z)) < m; };
const dry = (b: Bld) => min(riverD(b.x, b.z), lakeD(b.x, b.z), creekD(b.x, b.z)) > 12;
/** 同一个大街区，两百年后：还是那几座楼、那一圈车道，各自坏在原地 */
export function remains(poly: P[], _e: number[], c: P, seed: number, y: Y, fine: boolean): Bld[] {
  if (hypot(c[0] - CENTER[0], c[1] - CENTER[1]) < HUB) return []; const base = y(c[0], c[1]), big = massing(poly, c, seed, taken, seed + 40000).map(age), out = [...big, ...lanes(poly, seed, base).filter(b => !taken(b.x, b.z, 60) && dry(b) /* 过河的那几段早就断了 */).map(age)]; if (fine) { for (const b of big) { const p = b.ux * b.a, q = b.uz * b.a, s = -b.uz * b.b, t = b.ux * b.b; b.y = min(y(b.x, b.z), ...[[1, 1], [-1, -1], [1, -1], [-1, 1]].map(([u, v]) => y(b.x + u * p + v * s, b.z + u * q + v * t))); } out.push(...broken(big, seed, base).filter(dry), ...relics(poly, seed, y, big, (x, z, m) => taken(x, z, m) || riverD(x, z) < m)); } return out;
}

// ───────── 小件 ─────────
export const COAT: RGB[] = [mx(MC.ceramic, MC.alloy, .1), mx(MC.vaultBlue, MC.ceramic, .35), mx(MC.canvas, MC.ceramic, .4), mx(MC.graphite, MC.alloy, .3), mx(MC.rust, MC.ceramic, .45), mx(MC.olive, MC.ceramic, .45), mx(MC.straw, MC.ceramic, .5)], GOODS: RGB[] = [...COAT, mx(MC.rust, MC.canvas, .3), mx(MC.olive, MC.straw, .4, 1.3), mx(MC.hazard, MC.ceramic, .2)], PAINT: RGB[] = [SKIN.white, SKIN.pearl, SKIN.silver, SKIN.dark, mx(MC.hazard, MC.rust, .2), mx(MC.vaultBlue, MC.graphite, .2)];
/** 人只在一百五十米内画 */ export const near = (m: Mesh, L: number) => L > 2 && !m.mid;
export const crowd = (m: Mesh, n: number, r: () => number, at: () => V, step = .7) => { for (let i = 0; i < n; i++) { const p = at(); folk(m, p[0], p[1], p[2], r() * TAU, floor(r() * 9999), false, { hat: false, hood: false, pack: r() < .2, coat: COAT[floor(r() * COAT.length)], step: r() < step ? .14 + r() * .16 : .03 }); } };
/** 字立在 (s, y, t)，朝着 a 方向（0 是 +s） */
export const sign = (m: Mesh, txt: string, s: number, y: number, t: number, a: number, h: number, c: RGB = SKIN.cool) => { const back = m.sub(s, y, t, sin(a), -cos(a)); m.mat('seam', 'concrete', c, { lit: .75 }); text(m, txt, 0, 0, 0, h); back(); };
/** 一块平台：p 按角度递增排。上面铺面，底下是浅碟形的白壳，边上一圈灯 */
export function plate(m: Mesh, p: P[], y: number, th: number, L: number, glow: RGB = SKIN.warm) {
  let x = 0, z = 0; for (const q of p) { x += q[0] / p.length; z += q[1] / p.length; } const n = p.length, k = (i: number, e: number, y: number): V => { const q = p[i % n]; return [x + (q[0] - x) * e, y, z + (q[1] - z) * e]; }; m.mat('pave', 'concrete', SKIN.pearl, { seed: 3, wear: .03 }); m.cap(p, y);
  china(m, SKIN.white, 4); const R = L > 1 ? [[1, .1], [1.012, 0], [1.012, -.3], [.86, -.72], [.05, -1]] : [[1, 0], [.8, -.8], [.05, -1]]; sheet(m, n, R.length - 1, (i, j) => k(i, R[j][0], y + (R[j][1] > 0 ? R[j][1] : R[j][1] * th)), { loopU: true, ao: () => .85 }); lamp(m, glow, .55); sheet(m, n, 1, (i, j) => k(i, 1.016, y - .1 - j * (L > 1 ? .22 : .8)), { loopU: true });
}
/** 玻璃栏板，沿一串点；k 是朝外的一侧 */
export const rail = (m: Mesh, p: V[], flip = false) => { m.mat('clear', 'concrete', SKIN.silver, { seed: 7, wear: .02 }); sheet(m, p.length - 1, 1, (i, j) => [p[i][0], p[i][1] + j * 1.15, p[i][2]], { flip, uv: (i, j) => [.4 + i * 4, .8 + j * 1.1], ao: () => 1 }); };
export const oval = (s: number, t: number, a: number, b: number, n: number, e = 2.6): P[] => Array.from({ length: n }, (_, i) => { const w = i / n * TAU, c = cos(w), d = sin(w), k = (abs(c) ** e + abs(d) ** e) ** (-1 / e); return [s + c * k * a, t + d * k * b]; });
/** 停着的磁悬浮汽车，车头朝 a */
export function car(m: Mesh, s: number, y: number, t: number, a: number, L: number, c: RGB) {
  const back = m.sub(s, y, t, cos(a), sin(a)), X = L > 2 ? [-2.45, -2.25, -1.3, .1, 1.4, 2.25, 2.45] : [-2.45, -1.3, 1.2, 2.45], N = L > 2 ? 10 : 6, wide = (x: number) => 1.02 * (1 - (abs(x) / 2.62) ** 3.2) ** .5, high = (x: number) => .62 + .86 * (1 - ((x + .3) / 2.9) ** 2) ** .9;
  const ring = (k: number, y0: number) => (i: number, j: number): V => { const f = -j / N * TAU, x = X[i] * k, w = wide(x) * k, h = high(x) - y0; return [x, y0 + h / 2 - sin(f) * h / 2, cos(f) * w]; }; m.mat('plain', 'concrete', c, { seed: 2, wear: .02 }); sheet(m, X.length - 1, N, ring(1, .3), { loopV: true, ao: p => .7 + .3 * min(1, p[1]) });
  if (L > 2) { m.mat('mirror', 'concrete', SKIN.dark, { seed: 1, wear: 0 }); const Z = [-1.6, -.8, 0, .7, 1.2]; sheet(m, 4, 6, (i, j) => { const x = Z[i], f = PI * j / 6, w = wide(x) * (.84 - .16 * (abs(x + .2) / 1.4) ** 2); return [x, .98 + (high(x) + .05 - .98) * sin(f) ** .7, cos(f) * w]; }, { ao: () => 1 }); lamp(m, SKIN.cool, .7); m.box(2.36, .72, 0, .05, .78, .42); lamp(m, SKIN.warm, .6); m.box(-2.38, .74, 0, .04, .8, .46); } back();
}
/** 送货的无人机：扁圆的机身、四个涵道 */
export function drone(m: Mesh, s: number, y: number, t: number, a: number, L: number, box: boolean) {
  const back = m.sub(s, y, t, cos(a), sin(a)); m.mat('plain', 'concrete', SKIN.white, { seed: 2, wear: .02 }); m.tube(0, .34, 0, .42, .62, .22, L > 2 ? 10 : 5); m.tube(0, .3, 0, .2, .34, .42, L > 2 ? 10 : 5, false); if (L > 2) { m.mat('metal', 'concrete', SKIN.dark, { seed: 5, wear: .02 }); for (const u of [-1, 1]) for (const v of [-1, 1]) { m.limb(Array.from({ length: 9 }, (_, i) => { const w = i / 8 * TAU; return [u * .72 + cos(w) * .34, .5, v * .72 + sin(w) * .34]; }), Array(9).fill(.045), 4); m.bar([u * .25, .48, v * .25], [u * .5, .5, v * .5], .08); } } if (box) { m.mat('plain', 'plaster', GOODS[floor(abs(a) * 7) % GOODS.length], { wear: .05 }); m.box(0, .02, 0, .26, .3, .2); } back();
}
/** 亭子：一圈玻璃、一张向外伸的白色薄壳顶。shelf：里面有货架 */
export function hall(m: Mesh, L: number, s: number, t: number, A: number, B: number, y: number, h: number, name: string, r: () => number, shelf: boolean, faces: number[] = [0, PI]) {
  const n = L > 2 ? 36 : L > 1 ? 20 : 10, g = oval(s, t, A, B, n, 3), o = oval(s, t, A + 1.8, B + 1.8, n, 3), dome = (k: number, up: number): (i: number) => V => i => { const q = o[i % n]; return [s + (q[0] - s) * k, y + h + up + 1.5 * (1 - k * k) + .7 * k ** 4 * cos(i / n * TAU * 2), t + (q[1] - t) * k]; }; m.mat('clear', 'concrete', SKIN.silver, { seed: 9, wear: .02, lit: .9 }); sheet(m, n, 1, (i, j) => { const q = g[i % n]; return [q[0], y + j * (h + .6), q[1]]; }, { loopU: true, flip: true, uv: (i, j) => [i * 2.4, j * h], ao: () => 1 });
  china(m, SKIN.white, 9); const K = L > 1 ? 4 : 2; sheet(m, n, K, (i, j) => dome(1 - j / K * .98, .35)(i), { loopU: true, flip: true, ao: () => 1 }); sheet(m, n, 1, (i, j) => dome(1 - j * .3, 0)(i), { loopU: true, ao: () => .8 }); if (L > 1) { sheet(m, n, 1, (i, j) => dome(1, j * .35)(i), { loopU: true, flip: true }); lamp(m, SKIN.warm, .7); sheet(m, n, 1, (i, j) => dome(.9 - j * .03, -.03)(i), { loopU: true }); }
  if (L > 1) for (const a of faces) { const R = 1 / hypot(cos(a) / (A + 1.9), sin(a) / (B + 1.9)); sign(m, name, s + cos(a) * R, y + h + .5, t + sin(a) * R, a, min(1.5, A * .3)); }
  if (L < 3 || !shelf) return; const along = A > B, U = max(A, B) * .74, W = min(A, B) * .62, c = max(3, floor(U / 1.9)); for (let i = 0; i < c; i++) { const u = -U + (i + .5) * 2 * U / c, w = W * (1 - (u / max(A, B)) ** 4) ** .5; m.mat('metal', 'concrete', SKIN.silver, { wear: .02 }); if (along) m.box(s + u, y, t, .34, y + 1.8, w); else m.box(s, y, t + u, w, y + 1.8, .34); if (m.mid) continue; for (let k = 0; k < 3; k++) for (let j = 0; j < 5; j++) { m.mat('plain', 'plaster', GOODS[floor(r() * GOODS.length)], { wear: .05 }); const v = (j - 2) * w * .4, f = y + .25 + k * .55; if (along) m.box(s + u, f, t + v, .4, f + .34, w * .16); else m.box(s + v, f, t + u, w * .16, f + .34, .4); } }
}
export const bench = (m: Mesh, s: number, y: number, t: number, a: number) => { const back = m.sub(s, y, t, cos(a), sin(a)); china(m, SKIN.white, 4); m.box(0, .36, 0, 1.1, .46, .24, { bottom: true }); for (const e of [-1, 1]) m.box(e * .8, 0, 0, .06, .36, .18); back(); };
/** 花池：白色矮边里一片草和灌木 */
export const bed = (m: Mesh, b: Bld, L: number, s: number, y: number, t: number, A: number, B: number, n: number, r: () => number, h0 = 3, h1 = 3) => { const k = L > 2 ? 20 : 10, o = oval(s, t, A, B, k, 2.3), i = oval(s, t, A - .35, B - .35, k, 2.3); china(m, SKIN.white, 4); sheet(m, k, 2, (u, j) => { const q = j > 1 ? i[u % k] : o[u % k]; return [q[0], y + (j ? .5 : -.02), q[1]]; }, { loopU: true, flip: true, ao: () => .95 }); lawn(m); m.cap(i, y + .44); grove(m, b, L, n, r, () => { const a = r() * TAU, k = .75 * r() ** .5; return [s + cos(a) * A * k, y + .4, t + sin(a) * B * k]; }, h0, h1); };

// ───────── 停车平台 ─────────
const SHOP = ['空中超市', '市场', '水果', '花店'];
/** 原点在外墙上，+s 朝外。a 是短桥到车道的距离 */
function dock(m: Mesh, b: Bld, L: number) {
  if (!L) return; const r = rng(b.seed * 7 + 1), g = b.seed % 10, kind = g < 6 ? 'park' : g < 8 ? 'hive' : 'shop', D = min(b.a - 4, kind === 'shop' ? 30 : 22), W = kind === 'shop' ? 23 : 16, n = [0, 10, 18, 30][L]; if (D < 12) return;
  const front = (k: number): P[] => Array.from({ length: n + 1 }, (_, i) => { const a = -PI / 2 + PI * i / n, c = max(0, cos(a)), d = sin(a); return [-7 + (D + 7) * c ** .5 * k, Math.sign(d) * W * abs(d) ** .5 * k]; }); plate(m, front(1), 0, 3, L, kind === 'park' ? SKIN.cool : SKIN.warm);
  // 接到车道的短桥
  if (b.a > D + 2) { const s0 = D - 1.5, s1 = b.a + .8, w = (j: number) => 3.6 + 3.2 * (j / 6) ** 3, J = L > 1 ? 6 : 1, at = (j: number, v: number, y: number): V => { const q = j * 6 / J; return [mix(s0, s1, q / 6), y, v * w(q)]; }; m.mat('pave', 'concrete', SKIN.dark, { seed: 6, wear: .03 }); sheet(m, J, 1, (j, v) => at(j, v * 2 - 1, .02), { flip: true, ao: () => 1 }); china(m, SKIN.white, 4); sheet(m, J, L > 1 ? 4 : 1, (j, v) => { const M = L > 1 ? 4 : 1, f = v / M * PI; return at(j, -cos(f), -.02 - 1.3 * sin(f)); }, { ao: () => .85 }); if (L > 1) for (const e of [-1, 1]) { lamp(m, SKIN.cool, .6); sheet(m, J, 1, (j, v) => { const p = at(j, e * .9, .05); return [p[0], p[1], p[2] + (v - .5) * .16]; }, { flip: true }); rail(m, Array.from({ length: J + 1 }, (_, j) => at(j, e, 0)), e < 0); } }
  if (L > 1) { const p = front(.985).filter(q => q[0] > 0), a = p.filter(q => q[1] < -7.4), c = p.filter(q => q[1] > 7.4); for (const s of [a, c]) if (s.length > 1) rail(m, s.map(q => [q[0], 0, q[1]] as V), true); }
  // 磁轨：从车道一直铺到每个车位，车离了轨道走不了（420）
  if (L > 1 && kind !== 'hive') { const s0 = kind === 'shop' ? 24 : 8.6; track(m, L, Array.from({ length: 9 }, (_, i) => [mix(s0, b.a + .6, i / 8), .03, 0] as V), 1.5); if (kind === 'park') for (let i = 0; i < 7; i++) { const e = i % 2 ? 1 : -1, s = 9.6 + floor(i / 2) * 3.4; if (s <= D - 4) track(m, L, [[s, .03, e * 1.6], [s, .03, e * (W - 3.6)]], 1.05); } else for (const e of [-1, 1]) track(m, L, [[25, .03, e * 1.6], [25, .03, e * 8], [24.6, .03, e * 14.6]], 1.1); }
  // 门厅：贴着外墙的半个玻璃泡
  { const R = kind === 'shop' ? 5 : 7, N = L > 2 ? 18 : L > 1 ? 10 : 5, K = L > 1 ? 5 : 2; m.mat('clear', 'concrete', SKIN.silver, { seed: 9, wear: .02, lit: .9 }); sheet(m, N, K, (i, j) => { const a = -PI / 2 + PI * i / N, f = j / K * PI / 2; return [cos(a) * R * cos(f) ** .6 - .4, 5 * sin(f), sin(a) * R * 1.2 * cos(f) ** .6]; }, { flip: true, uv: (i, j) => [i * 1.7, j * 1.6], ao: () => 1 }); china(m, SKIN.white, 3); if (L > 1) m.limb(Array.from({ length: N + 1 }, (_, i) => { const a = -PI / 2 + PI * i / N; return [cos(a) * R - .3, .15, sin(a) * R * 1.2]; }), Array(N + 1).fill(.22), 5); }
  if (kind === 'park') { const c = L > 2 ? 7 : 5; for (let i = 0; i < c; i++) { const e = i % 2 ? 1 : -1, s = 9.6 + floor(i / 2) * 3.4, t = e * (W - 6.2 + (r() - .5) * .3); if (s > D - 4) continue; if (L > 1) { lamp(m, SKIN.cool, .5); for (const u of [-1.55, 1.55]) m.flat(s + u - .04, t - 2.7, s + u + .04, t + 2.7, .12); } if (r() < .8) car(m, s, 0, t, e * PI / 2, L, PAINT[floor(r() * r() * PAINT.length)]); } if (L > 1) { board(m, L, '停车平台', 6.9, 3.1, 0, 0, 1.15, CODE.metro, false); if (b.a > D + 12 && r() < .6) car(m, D + 5 + r() * (b.a - D - 10), .1, 1.4, PI, L, PAINT[floor(r() * PAINT.length)]); } }
  if (kind === 'hive') { // 墙上一片六角格子，格子里停着无人机
    const Rh = 1.5, col = 7, row = L > 2 ? 5 : 5, at = (i: number, k: number): [number, number] => [(i - (col - 1) / 2) * Rh * 1.56, 8.4 + k * Rh * 1.8 + (i & 1 ? Rh * .9 : 0)]; china(m, SKIN.white, 8); m.box(-1.4, 6.2, 0, 2.6, 8.4 + row * Rh * 1.8 + .6, col * Rh * .84, { bottom: true }); const face = (y: number, t: number, R: number, x: number) => { const f = m.n; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.v(x, y + sin(a) * R, t + cos(a) * R, 1, 0, 0, cos(a) * R, sin(a) * R); } for (let i = 1; i < 5; i++) m.tri(f, f + i, f + i + 1); };
    for (let i = 0; i < col; i++) for (let k = 0; k < row; k++) { const [t, y] = at(i, k), on = r() < .55; m.mat('plain', 'concrete', SKIN.dark, { seed: 1, wear: .02 }); face(y, t, Rh * .86, 1.24); if (L > 1) { lamp(m, on ? SKIN.cool : SKIN.warm, .45); m.box(1.24, y - Rh * .66, t, .05, y - Rh * .6, Rh * .4); if (on && L > 2) drone(m, 1.5, y - .6, t, r() * 6, m.mid ? 1 : L, false); } }
    if (L > 1) { for (const [s, t] of [[12, -8], [12, 8], [18, 0]]) { if (s > D - 2) continue; lamp(m, SKIN.cool, .6); sheet(m, 20, 1, (i, j) => { const a = i / 20 * TAU, R = 2 + j * .14; return [s + cos(a) * R, .13, t + sin(a) * R]; }, { loopU: true }); drone(m, s, r() < .4 ? 4 + r() * 5 : .05, t, r() * 6, L, true); } sign(m, '无人机巢', 1.4, 6.4 + row * Rh * 1.8 + 3, 0, 0, 1.5); } }
  if (kind === 'shop') { const name = SHOP[b.seed % 40 / 10 | 0]; hall(m, L, 15, 0, 7.4, 13.5, 0, 5.4, name, r, true, [0, PI / 2, -PI / 2]); if (L > 1) for (const e of [-1, 1]) { car(m, 25, 0, e * 14, e * .5, L, PAINT[floor(r() * PAINT.length)]); bed(m, b, L, 6, 0, e * 17.5, 4.4, 2.4, 3, r); } }
  else if (L > 1) for (const e of [-1, 1]) bed(m, b, L, 2.6, 0, e * (W - 2.6), 3, 1.7, 2, r);
  if (near(m, L)) { const s1 = min(D - 3, 20); crowd(m, kind === 'shop' ? 10 : 5, r, () => kind === 'shop' ? [7.6 + r() * (s1 - 7.6), 0, (r() - .5) * 24] : [min(s1, 7.9 + floor(r() * 4) * 3.4), 0, (r() < .5 ? -1 : 1) * (2.3 + r() * 7)] /* 站在两条停车轨道之间，不踩轨道 */); }
}

// ───────── 空中街 ─────────
const NAMES = ['茶馆', '书店', '面馆', '咖啡', '花店', '图书馆', '小吃', '诊所'];
function span(m: Mesh, b: Bld, L: number) {
  if (isCoarse()) return; const A = b.a, r = rng(b.seed * 11 + 5), J = [4, 8, 16, 24][L], w = (s: number) => b.b * (.7 + .3 * (s / A) ** 2), bow = (r() - .5) * 14, c = (s: number) => bow * cos(s / A * PI / 2), S = (j: number) => -A + 2 * A * j / J, pt = (j: number, t: number, y: number): V => { const s = S(j); return [s, y, c(s) + t * w(s)]; }, strip = (t0: number, t1: number, y: number) => sheet(m, J, 1, (j, v) => pt(j, v ? t1 : t0, y), { flip: true, uv: (j, v) => [S(j), (v ? t1 : t0) * b.b], ao: () => 1 });
  m.mat('pave', 'concrete', SKIN.pearl, { seed: 3, wear: .03 }); strip(-1, 1, 0); china(m, SKIN.white, 5); const M = [2, 4, 8, 10][L]; sheet(m, J, M, (j, q) => { const f = q / M * PI; return pt(j, -cos(f) * 1.03, -.05 - (2.4 + 4.6 * (S(j) / A) ** 2) * sin(f) ** .8); }, { ao: () => .85 }); for (const e of [-1, 1]) { lamp(m, SKIN.warm, .75); sheet(m, J, 1, (j, v) => pt(j, e * 1.035, -.5 + v * (L > 1 ? .3 : 1.4)), { flip: e < 0 }); } if (!L) return;
  for (const e of [-1, 1]) { lawn(m); strip(e > 0 ? .5 : -.92, e > 0 ? .92 : -.5, .25); if (L > 1) { china(m, SKIN.white, 4); for (const k of [.5, .92]) sheet(m, J, 1, (j, v) => pt(j, e * k, v * .3), { flip: (e < 0) === (k > .6) }); rail(m, Array.from({ length: J + 1 }, (_, j) => pt(j, e * .99, 0)), e < 0); } }
  const park = b.seed % 3 === 0, k = park ? 0 : A > 70 ? 2 : 1; for (let i = 0; i < k; i++) { const s = k > 1 ? (i ? 1 : -1) * A * .45 : 0; hall(m, L, s, c(s), 9, w(s) * .5, 0, 4.6, NAMES[(b.seed + i * 3) % NAMES.length], r, true, [0, PI]); }
  if (park && L > 1) { m.mat('mirror', 'concrete', SKIN.water, { seed: 2, wear: .02 }); m.cap(oval(0, c(0), A * .28, 3, 24, 2.2), .1); china(m, SKIN.white, 4); const o = oval(0, c(0), A * .28, 3, 24, 2.2); m.limb([...o, o[0]].map(q => [q[0], .1, q[1]]), Array(25).fill(.22), 5); }
  grove(m, b, L, round2(A / 3.4), r, () => { const s = (r() * 2 - 1) * A * .9; return [s, .25, c(s) + (r() < .5 ? -1 : 1) * (.56 + .3 * r()) * w(s)]; }, 4, 5); if (L < 2) return;
  for (let i = 0; i < floor(A / 14); i++) { const s = (r() * 2 - 1) * A * .85, e = r() < .5 ? -1 : 1; bench(m, s, 0, c(s) + e * w(s) * .44, 0); } if (near(m, L)) crowd(m, 12, r, () => { const s = (r() * 2 - 1) * A * .92; return [s, 0, c(s) + (r() - .5) * w(s) * .8]; });
}
const round2 = (v: number) => Math.round(v);

// ───────── 地面 ─────────
/** 磁悬浮站：地面一座圆厅，玻璃电梯塔从中间升上去，每层车道伸出一座换乘台。+s 朝车道，dir 是车道基准面比这里高多少 */
function lift(m: Mesh, b: Bld, L: number) {
  if (isCoarse()) return; const H = levelY(LEVELS - 1) + b.dir + 14, r = rng(b.seed * 5 + 3), n = [5, 8, 14, 20][L], R = 3.6, edge = 22 - HW; m.mat('clear', 'concrete', SKIN.silver, { seed: 9, wear: .02, lit: .75 }); sheet(m, n, L > 1 ? 24 : 6, (i, j) => { const a = i / n * TAU; return [cos(a) * R, H * j / (L > 1 ? 24 : 6), sin(a) * R]; }, { loopU: true, flip: true, uv: (i, j) => [i / n * TAU * R, H * j / (L > 1 ? 24 : 6)], ao: () => 1 }); china(m, SKIN.white, 6); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; m.limb([[cos(a) * R, -2, sin(a) * R], [cos(a) * R, H + 3, sin(a) * R]], [.7, .5], L > 1 ? 6 : 4); } m.tube(0, H, 0, R + 1, H + 1.4, R * .5, n); if (!L) return; coil(m, L, 0, H, 0, 16, 4);
  for (let k = 0; k < LEVELS; k += L > 1 ? 1 : 2) { const y = levelY(k) + b.dir, N = L > 2 ? 24 : L > 1 ? 14 : 8; plate(m, Array.from({ length: N }, (_, i): P => { const a = i / N * TAU, g = max(0, cos(a)) ** 3; return [cos(a) * (6.6 + g * (edge - 6.6)), sin(a) * (6.6 - g)]; }), y, 1.4, L, SKIN.cool); if (L > 2 && !m.mid) crowd(m, 2, r, () => { const a = r() * TAU; return [cos(a) * 5, y, sin(a) * 5]; }, .2); if (L > 1) { const t = L > 2 ? 16 : 8; rail(m, Array.from({ length: t + 1 }, (_, i) => { const a = .55 + (TAU - 1.1) * i / t, g = max(0, cos(a)) ** 3; return [cos(a) * (6.4 + g * (edge - 6.6)), y, sin(a) * (6.4 - g)] as V; }), true); } }
  plate(m, oval(0, 0, 15, 15, L > 2 ? 40 : L > 1 ? 24 : 12, 2), .25, .8, L); hall(m, L, 0, 0, 9.5, 9.5, .25, 5, '磁悬浮站', r, false, [0, PI, PI / 2, -PI / 2]); if (L < 2) return; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .4; bench(m, cos(a) * 12.6, .25, sin(a) * 12.6, a + PI / 2); } if (near(m, L)) crowd(m, 12, r, () => { const a = r() * TAU, R = 11.5 + r() * 9; return [cos(a) * R, R < 14.5 ? .25 : .02, sin(a) * R]; });
}
/** 小广场：一圈浅水、中间一座环形雕塑，三个小亭子，几个花池 */
function plaza(m: Mesh, b: Bld, L: number) {
  if (L < 1) return; const r = rng(b.seed * 3 + 7), n = [0, 16, 32, 48][L]; plate(m, oval(0, 0, 24, 24, n, 2), .2, .7, L); m.mat('mirror', 'concrete', SKIN.water, { seed: 2, wear: .02 }); m.cap(oval(0, 0, 7.4, 7.4, n, 2), .52); china(m, SKIN.white, 4); sheet(m, n, 2, (i, j) => { const a = i / n * TAU, R = [8, 7.9, 7.3][j]; return [cos(a) * R, [.2, .66, .6][j], sin(a) * R]; }, { loopU: true, flip: true, ao: () => 1 });
  { const N = L > 1 ? 40 : 16; china(m, SKIN.white, 9); m.limb(Array.from({ length: N + 1 }, (_, i) => { const a = i / N * TAU; return [cos(a) * 3.6, 4.6 + sin(a) * 4 + .8 * cos(a * 2), sin(a * 2) * 1.2]; }), Array(N + 1).fill(L > 1 ? .34 : .5), L > 1 ? 8 : 4); } if (L < 2) return;
  lamp(m, SKIN.cool, .55); sheet(m, n, 1, (i, j) => { const a = i / n * TAU, R = 14.2 + j * .16; return [cos(a) * R, .23, sin(a) * R]; }, { loopU: true }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .3; hall(m, L, cos(a) * 18.4, sin(a) * 18.4, 2.5, 2.5, .2, 2.7, NAMES[(b.seed + i) % NAMES.length], r, false, [a + PI]); bed(m, b, L, cos(a + 1.05) * 18, .2, sin(a + 1.05) * 18, 3.2, 3.2, 4, r, 4, 4); for (const e of [-.42, .42]) bench(m, cos(a + 1.05 + e) * 14.8, .2, sin(a + 1.05 + e) * 14.8, a + 1.05 + e + PI / 2); }
  if (near(m, L)) crowd(m, 14, r, () => { const a = r() * TAU, R = 9 + r() * 6.5; return [cos(a) * R, .2, sin(a) * R]; });
}
/** 一段步道边上的灯、长椅和行人；路面画在地面贴图上 */
function walk(m: Mesh, b: Bld, L: number) {
  if (L < 2) return; const r = rng(b.seed + 9), k = max(1, Math.round(b.a / 12)); for (let i = 0; i < k; i++) { const s = -b.a + (i + .5) * 2 * b.a / k, e = (i + b.seed) & 1 ? 1 : -1, y = b.dir * s, t = e * 3.3; china(m, SKIN.white, 6); m.limb([[s, y - .6, t], [s, y + 3, t], [s, y + 4.3, t - e * .4], [s, y + 4.7, t - e * 1.5]], [.1, .08, .07, .06], L > 2 ? 6 : 3); lamp(m, SKIN.warm, .9); m.box(s, y + 4.54, t - e * 1.35, .12, y + 4.64, .5, { bottom: true }); }
  if (L > 2 && r() < .35) { const s = (r() - .5) * b.a; bench(m, s, b.dir * s, (r() < .5 ? -1 : 1) * 3.4, 0); } if (near(m, L)) { const n = floor(r() * 3); for (let i = 0; i < n; i++) { const s = (r() * 2 - 1) * b.a, a = r() < .5 ? 0 : PI; folk(m, s, b.dir * s, (r() - .5) * 3.6, a + (r() - .5) * .3, floor(r() * 9999), false, { hat: false, hood: false, pack: r() < .25, coat: COAT[floor(r() * COAT.length)], step: .14 + r() * .16 }); } }
}
reg('n_dock', dock); reg('n_span', span); reg('n_lift', lift); reg('n_plaza', plaza); reg('n_walk', walk);
/** 车道离街区边界的距离，给测试用 */ export { OFF };
