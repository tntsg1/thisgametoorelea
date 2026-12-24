// 没有窗户的小公寓（420、903）：理想城里住得越高，地位越高；低层内侧的房间没有窗，二十平方米一间，只有一个吹冷气热气的通风口，住户觉得干一辈子也换不来一扇晒得到太阳的窗。
// 推测：普通居住区里的一栋公寓楼。下半截是四十层小间，外墙光洁，一扇窗也没有，只有一排排通风口；上半截收进去，换成整面的落地窗和花园露台。
// 楼身是完整的，里头的小间在剖面里看（src/vaults/lx/cells.ts，尺寸取自这里的 MAIN）。同样的楼旁边还有两栋。正面朝 +t。
import { folk } from '../../../folk.ts';
import { Marks } from '../../xizhou/lib.ts';
import { mark, HUE, PAVE, LINE, SEAM, pave, off, rr, glow, slab, grove, connect, use, metal, plate, flat, units, beacon, text, shine, post, planter, bench, people, pod, porch, mix, type Mesh, type P, type Pen } from './lib.ts';

/** 一间：宽 4 米、层高 3.1、进深 5，刚好二十平方米。底层是门厅；FL 是没有窗的层数 */
export const W = 4, FH = 3.1, DP = 5, Y0 = 8, FL = 40;
/** 上半截：三层一段，每段多高；从第几成起平面四面再收几米；顶板在最后一段之上 */
export const STEP = 12.6, NECK = .72, IN = 5;
export interface Blk { a: number; b: number; R: number; fl: number; H: number; ta: number; tb: number; seed: number }
export const TOPY = (k: Blk) => Y0 + k.fl * FH, segs = (k: Blk) => Math.round((k.H - TOPY(k)) / STEP);
/** 主楼：原点在地块坐标的 (s, t)。剖面照着它做 */
export const MAIN: Blk & { s: number; t: number } = { s: -34, t: -4, a: 74, b: 44, R: 14, fl: FL, H: 430, ta: 54, tb: 27, seed: 903 };
/** 通风口：每间一个，沿外墙排得整整齐齐。远一些两层合成一条淡淡的横缝 */
function vents(m: Mesh, q: P[], y0: number, n: number, lod: number) {
  if (lod < 2) return; const o = q.reduce((v, a, i) => { const b = q[(i + 1) % q.length]; return v + a[0] * b[1] - a[1] * b[0]; }, 0) > 0 ? -1 : 1; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.round(L / W), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * o, nz = ux * o; if (!c) continue;
    for (let j = 0; j < n; j++) { const y = y0 + j * FH + 1.95; for (let k = 0; k < c; k++) { if (lod < 3 && j % 2) continue; const d = (k + .5) * L / c, s = a[0] + ux * d + nx * .04, t = a[1] + uz * d + nz * .04; const w = lod > 2 ? .42 : .75, h = lod > 2 ? .42 : .7; flat(m, HUE.coal); m.poly([[s - ux * w, y + h, t - uz * w], [s + ux * w, y + h, t + uz * w], [s + ux * w, y, t + uz * w], [s - ux * w, y, t - uz * w]], [nx, 0, nz]); if (lod < 3 || j > 9) continue; flat(m, HUE.silver); const e = .05; m.poly([[s - ux * w + nx * e, y + .26, t - uz * w + nz * e], [s + ux * w + nx * e, y + .26, t + uz * w + nz * e], [s + ux * w + nx * e, y + .16, t + uz * w + nz * e], [s - ux * w + nx * e, y + .16, t - uz * w + nz * e]], [nx, 0, nz]); } } }
}
/** 一栋公寓：门厅、没有窗的四十层、落地窗的上半截 */
function flats(p: Pen, k: Blk) {
  const m = p.f(), { lod } = p, near = lod > 1, n = lod > 2 ? 5 : near ? 4 : lod ? 3 : 2, q = rr(k.a, k.b, k.R, n), yT = TOPY(k); m.aoLo = .74;
  use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: k.seed }); { const g = off(q, -3); m.loft(g, g, 0, Y0 - .6, { v0: 0 }); } if (near) { plate(m, HUE.white, 3); const g = off(q, -1); for (let i = 0; i < g.length; i++) { const a = g[i], b = g[(i + 1) % g.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 9) continue; const c = Math.round(L / 12); for (let j = 0; j <= c; j++) m.tube(mix(a[0], b[0], j / c), 0, mix(a[1], b[1], j / c), .5, Y0 - .5, .62, lod > 2 ? 12 : 6, false); } } slab(m, off(q, .5), Y0, 1, { under: near, seam: lod ? .7 : 0, top: null });
  plate(m, HUE.white, k.seed); m.loft(q, q, Y0, yT, { v0: 0 }); vents(m, q, Y0, k.fl, lod);
  slab(m, off(q, 1), yT + .6, 1.6, { under: near, seam: lod ? .8 : 0, top: HUE.pale }); // 上半截：落地窗，三层一道楼板，越往上越收
  const u = rr(k.ta, k.tb, 13, n), step = STEP, F = segs(k); for (let j = 0; j < F; j++) { const z = off(u, -(j > F * NECK ? IN : 0)), y = yT + j * step; if (!near) { if (j === 0 || j === Math.ceil(F * NECK)) { use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: k.seed + 3 }); m.loft(z, z, y, j ? k.H : yT + Math.ceil(F * NECK) * step, { v0: y }); } if (lod && j % 2 === 0) slab(m, off(z, 1.2), y + step, .8, { under: false, seam: 0, top: HUE.white }); continue; } use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: k.seed + j }); m.loft(z, z, y, y + step - .7, { v0: y }); const out = j % 6 === 4 ? 4.4 : 1.4; slab(m, off(z, out), y + step, .8, { under: true, seam: j % 6 === 4 ? .7 : 0, top: HUE.white }); }
  const tp = off(u, -IN); slab(m, off(tp, 2.4), yT + F * step + .4, 1.8, { under: near, seam: lod ? .8 : 0, top: HUE.white }); if (!lod) return; units(p.at(0, 0, 0, true, yT + F * step + .4), k.ta * .5, k.tb * .45, k.seed); { const e = p.f(); metal(e, HUE.silver); e.tube(0, yT + F * step + .4, 0, .12, yT + F * step + 6, .08, 6, false); beacon(e, 0, yT + F * step + 6, 0, .5, k.seed); }
}

export const cells = mark('cells', S => {
  const A: [number, number, Blk][] = [[MAIN.s, MAIN.t, MAIN], [104, -46, { a: 36, b: 48, R: 14, fl: 34, H: 352, ta: 26, tb: 33, seed: 904 }], [-136, -62, { a: 18, b: 40, R: 13, fl: 28, H: 268, ta: 13.6, tb: 30, seed: 905 }]]; connect(S, 'cells', [[104, -46, 36, 48, 14]]);
  for (const [i, [s, t, k]] of A.entries()) { S.put(s, t, 0, Math.hypot(k.a, k.b), 0, p => flats(p, k)); const L = S.e.items[S.e.items.length - 1]; L.lamps = []; { const [x, z] = S.w(s, t + k.b + 2); L.lamps.push(x, z, 6, 6, -26); } grove(S, s, t, 0, rr(k.a - 1.5, k.b - 1.5, k.R - 1.5, 5), TOPY(k) + .6, k.a - k.ta - 4, 420 + i, { h: 5.6, people: i ? 0 : 3, full: i ? .4 : .55 }); if (!i) for (let j = 4; j < 22; j += 6) if (TOPY(k) + (j + 1) * STEP < k.H - 60) grove(S, s, t, 0, rr(k.ta + 3.6, k.tb + 3.6, 16, 5), TOPY(k) + (j + 1) * STEP, 3, 430 + i * 7 + j, { h: 3.4, people: i ? 0 : 1, full: .5 }); }
  // 门口：雨棚、名牌；广场上树池、长椅、送货的小车、来往的人
  porch(S, '', -60, 44, 0, 15); S.put(-60, 41, 0, 14, 1, p => { const m = p.f(); glow(m, LINE, .5); text(m, '居住一区', 0, 8.6, 1.2, 2.6, { step: 3.6, w: .24 }); }); porch(S, '', 104, 6, 0, 10); S.put(104, 3, 0, 14, 1, p => { const m = p.f(); glow(m, LINE, .5); text(m, '居住二区', 0, 8.6, 1.2, 2.2, { step: 3, w: .22 }); });
  for (const [s, t, a, b, k] of [[-118, 66, 20, 4, 2], [-20, 74, 24, 5, 2], [58, 76, 18, 5, 2], [122, 66, 18, 4, 2], [-122, 98, 18, 3, 1], [-58, 100, 20, 3, 2], [30, 102, 22, 3, 2], [104, 98, 20, 3, 2], [54, 10, 3, 22, 1], [148, -20, 3, 30, 2], [-100, -8, 3, 14, 1]] as const) planter(S, s, t, a, b, { trees: k, h: 8, seed: 920 + s }); for (const [s, t] of [[-90, 60], [-46, 82], [26, 84], [90, 78], [-20, 90]]) bench(S, s, t, 0, 1.8); for (const s of [-140, -92, -44, 4, 52, 100, 146]) post(S, s, 89, -1.57, 8);
  S.put(56, 48, 0, 9, 1, p => { const m = p.f(), n = p.lod > 2 ? 24 : p.lod > 1 ? 12 : 6; plate(m, HUE.white, 2); m.tube(0, 0, 0, 2.9, 1.1, 2.7, n, false); m.tube(0, 2.9, 0, 3, 3.7, 4.4, n, true); glow(m, [1, .78, .5], .4); m.tube(0, 3.2, 0, 3.6, 3.4, 3.9, n, false); if (p.lod < 2) return; flat(m, HUE.black); m.tube(0, 1.1, 0, 2.95, 1.18, 2.95, n); m.tube(0, 1.18, 0, .5, 2.9, .5, 8, false); if (p.lod < 3) return; for (let i = 0; i < 3; i++) { folk(m, Math.cos(i * 2.1) * 1.5, .02, Math.sin(i * 2.1) * 1.5, i * 2.1, 9300 + i, false, { step: 0, hat: true, pack: false, coat: HUE.white }); folk(m, Math.cos(i * 2.1 + .5) * 3.7, 0, Math.sin(i * 2.1 + .5) * 3.7, i * 2.1 + 3.6, 9310 + i, false, { step: .04, hat: false, pack: false, coat: [HUE.steel, HUE.black, HUE.pale][i] }); } });
  const M = new Marks(); for (let t = 50; t < 110; t += 12) M.add(SEAM, -156, t, 156, t + .2); for (let s = -150; s < 156; s += 12) M.add(SEAM, s, 46, s + .2, 110); M.put(S); pave(S, 'cells', PAVE); for (let i = 0; i < 8; i++) if (i % 3 !== 1) S.put(-150 + i * 5.4 + (i > 4 ? 228 : 0), 104, Math.PI / 2, 4, 2, p => pod(p, [HUE.white, HUE.black, HUE.silver, HUE.lead][i % 4], 960 + i));
  people(S, [[-60, 56, 5, 8], [-86, 82, 3, 8], [-10, 60, 4, 9], [36, 62, 4, 8], [62, 40, 3, 7], [76, 88, 3, 8], [106, 22, 3, 7], [130, 84, 2, 7], [6, 96, 3, 8], [-120, 40, 2, 7]], 903); shine(S, 4, 2, 9);
});
