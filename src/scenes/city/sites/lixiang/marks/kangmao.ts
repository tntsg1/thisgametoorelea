// 康茂集团大厦：做仿生学和医药的大企业，办公室简约轻奢（408、616）。
// 推测：高约 1240 米，白色椭圆高楼，整个楼身往上拧过去一百来度，外面两条互相缠绕的骨架肋（取双螺旋的样子），伸出楼顶成一对弯角；楼身上切出五道前后贯通的绿化中庭；大厅里挂着一具仿生骨架。正门朝 +t。
import { Marks } from '../../xizhou/lib.ts';
import { pad } from '../rim.ts';
import { mark, HUE, PAVE, pave, rr, seam, shift, slab, rail, podium, roofOf, grove, bridge, connect, SEAM, COOL, WARM, oval, off, use, metal, plate, flat, lit, frame, top, beacon, gondola, port, canopy, doors, text, shine, post, planter, pool, bench, bollards, people, pod, MC, face, jig, mix, mx, type P, type Pen, type Site } from './lib.ts';

const GREEN = mx(MC.olive, MC.straw, .12, .95), H = 1240;
/** 椭圆平面随高度的胖瘦：下面收一点，三分之一处最鼓，往上越来越细 */
const swell = (y: number) => { const k = y / H; return k < .3 ? mix(.9, 1, Math.sin(k / .3 * 1.5708)) : mix(1, .56, ((k - .3) / .7) ** 1.7); };
/** 楼身拧过去的角度：楼名那一层正对广场 */ const turn = (y: number) => (y - 324) / H * 1.9;
const plan = (y: number, n: number, d = 0, c = -8): P[] => { const w = swell(y); return shift(oval(0, 0, 74 * w + d, 54 * w + d, n), 0, c, turn(y)); };
/** 椭圆墙面上的一点（相对楼中心）和朝外的转角，a 是绕圈的角度 */ const on = (a: number, y: number): [number, number, number] => { const w = swell(y), k = turn(y), s = Math.cos(a) * 74 * w, t = Math.sin(a) * 54 * w; return [s * Math.cos(k) - t * Math.sin(k), s * Math.sin(k) + t * Math.cos(k), Math.atan2(Math.sin(a) / 54, Math.cos(a) / 74) + k - Math.PI / 2]; };
/** 螺旋肋在高度 y 的位置：两条，相差半圈，从下到上转将近一圈半 */
const helix = (y: number, k: number, d: number): P => { const w = swell(y), a = y / H * 8.6 + k * Math.PI + .6, z = turn(y), s = Math.cos(a) * (74 * w + d), t = Math.sin(a) * (54 * w + d); return [s * Math.cos(z) - t * Math.sin(z), -8 + s * Math.sin(z) + t * Math.cos(z)]; };
/** 绿化中庭：楼身上切出来的开敞层，[底, 顶] */ const ATR: [number, number][] = [[176, 212], [400, 438], [620, 660], [836, 876], [1040, 1076]];

function tower(p: Pen) {
  const m = p.f(), { lod } = p, near = lod > 1, n = lod > 2 ? 36 : near ? 28 : lod ? 18 : 10; m.aoLo = .7;
  const cut = [36, ...ATR.flat(), H - 24]; for (let i = 0; i < cut.length; i += 2) { const y0 = cut[i], y1 = cut[i + 1], ks = lod > 2 ? 6 : lod ? 4 : 2; for (let k = 0; k < ks; k++) { const a = mix(y0, y1, k / ks), b = mix(y0, y1, (k + 1) / ks); use(m, { sty: 'wave', tint: HUE.white, lit: .85, seed: 31 }); m.loft(plan(a, n), plan(b, n), a, b, { v0: a, ao0: .72 + .28 * a / H }); } }
  // 中庭：上下两块圆边厚板，中间只留一只玻璃筒和八根张开的柱子，前后看得穿
  for (const [y0, y1] of ATR) { slab(m, plan(y0, n, 3.4), y0 + 1, 4.2, { under: near, seam: lod ? .6 : 0, top: HUE.white }); slab(m, plan(y1, n, 2.4), y1 + 2, 4, { under: lod > 0, seam: lod ? .6 : 0, top: null }); const w = swell(y0), c = shift(oval(0, 0, 25 * w, 18 * w, near ? 20 : 8), 0, -8, turn(y0)); use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: 33 }); m.loft(c, c, y0 + 1, y1 - 2, { v0: 0, ao0: .7 }); if (!lod) continue; plate(m, HUE.white, 33); for (let k = 0; k < 8; k++) { const u = (k + .5) / 8 * 6.2832, A = on(u, y0), B = on(u, y1), z = .74; m.limb([[A[0] * z, y0 + .8, -8 + A[1] * z], [(A[0] + B[0]) / 2 * z, (y0 + y1) / 2, -8 + (A[1] + B[1]) / 2 * z], [B[0] * z, y1 - 1.8, -8 + B[1] * z]], [2.3 * w + .4, 1.3 * w + .3, 3.4 * w], lod > 2 ? 12 : near ? 7 : 4); } }
  // 楼名后面一圈深色的设备层，字才看得清
  { const a = plan(306, n, .8), b = plan(342, n, .8); metal(m, HUE.slate, 38); m.loft(a, b, 306, 342, { v0: 0, ao0: 1 }); if (lod) for (const y of [306, 344]) slab(m, plan(y, n, 2.6), y, 3, { under: near, seam: .5, top: HUE.white }); }
  // 双螺旋肋和横在两肋之间的梯级
  const N = lod > 2 ? 96 : near ? 44 : lod ? 28 : 18, R = 4.4; plate(m, HUE.white, 34); for (const k of [0, 1]) { const pts: number[][] = [], rad: number[] = []; for (let i = 0; i <= N; i++) { const y = i / N * (H + 84), q = helix(y, k, 5.6); pts.push([q[0], y, q[1]]); rad.push(R * (y < 30 ? 1.7 - y / 43 : y > H ? 1 - .8 * (y - H) / 84 : 1)); } m.limb(pts, rad, lod > 2 ? 8 : near ? 6 : lod ? 4 : 3, true); if (near) { metal(m, HUE.silver, 35); for (let i = 1; i < N; i++) { const y = i / N * (H + 84); if (y > H - 10 || y < 30) continue; const a = helix(y, k, 4), b = helix(y, k, -.5); if (i % 2) continue; m.bar([a[0], y, a[1]], [b[0], y, b[1]], 1.5); } plate(m, HUE.white, 34); } }
  // 楼顶：斜切的冠，里面是玻璃顶的空中花园
  const c0 = plan(H - 24, n), hi = c0.map(q => [q[0], H - 24 + 26 + 22 * (q[0] / 44), q[1]]); use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: 36 }); for (let i = 0; i < n; i++) { const j = (i + 1) % n, d = [c0[j][1] - c0[i][1], 0, c0[i][0] - c0[j][0]], l = Math.hypot(d[0], d[2]); m.quad([[c0[i][0], H - 24, c0[i][1]], [c0[j][0], H - 24, c0[j][1]], hi[j], hi[i]], [d[0] / l, 0, d[2] / l], [[0, 0], [l, 0], [l, hi[j][1] - H + 24], [0, hi[i][1] - H + 24]]); } if (lod) { metal(m, HUE.white, 37); for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.bar(hi[i], hi[j], 1.3); m.bar([c0[i][0], H - 24, c0[i][1]], hi[i], near ? .5 : .9); } m.mat('pave', 'concrete', HUE.white, { wear: .04 }); m.cap(c0, H - 14); } else { metal(m, HUE.white); face(m, hi, [-.4, .9, 0]); }
  if (lod < 1) return; slab(m, off(c0, 2), H - 23, 3.4, { under: near, seam: .6, top: null });
}
/** 中庭里绕楼一圈的花园、玻璃栏板和人；楼顶玻璃冠里还有一座 */
const atria = (S: Site) => { ATR.forEach(([y0], i) => { grove(S, 0, -8, 0, plan(y0, 24, 2.4, 0), y0 + 1.05, 12, 616 + i, { h: 13, full: .9, people: 8 }); S.put(0, -8, 0, 90, 2, p => rail(p.f(), plan(y0, 28, 2.8, 0), y0 + 1.05, p.lod > 2)); }); grove(S, 0, -8, 0, plan(H - 24, 20, -1, 0), H - 13.9, 9, 630, { h: 12 }); };
/** 大厅：两层高的玻璃鼓座，里面有接待台、绿墙和一具悬挂着的仿生骨架 */
function lobby(p: Pen) {
  const m = p.f(), { lod } = p, near = lod > 1, n = lod > 2 ? 32 : near ? 24 : 14, o = oval(0, -8, 72, 53, n), h = 34; slab(m, off(o, 10), h + 1.6, 3.6, { under: near, seam: lod ? .7 : 0, top: HUE.white }); if (!near) { use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: 41 }); m.loft(o, o, -2.5, h, { v0: -2.5 }); return; }
  metal(m, HUE.white, 42); for (let i = 0; i < n; i++) frame(m, o[i], o[(i + 1) % n], 0, h, 3, [11, 23], .2, .55); flat(m, HUE.white, .05); m.cap(o, .15); const c = oval(0, -8, 30, 20, n); use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: 43 }); m.loft(c, c, 0, h, { v0: 0 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; plate(m, HUE.white); m.limb([[Math.cos(a) * 56, 0, -8 + Math.sin(a) * 39], [Math.cos(a) * 50, h * .6, -8 + Math.sin(a) * 34], [Math.cos(a) * 58, h - 1, -8 + Math.sin(a) * 41]], [1, .7, 1.5], near ? 8 : 5); }
  m.mat('crown', 'grass', GREEN, { seed: 5 }); m.frameBox(0, .2, 12.8, 1, 0, 17, h * .7, .5); flat(m, HUE.wood, .1); m.box(0, .15, 22, 9, 1.2, .8); flat(m, HUE.white); m.box(0, 1.2, 22, 9.3, 1.3, 1.1, { bottom: true }); lit(m, WARM, .9); for (let i = 0; i < (lod > 2 ? 24 : 12); i++) { const a = i / (lod > 2 ? 24 : 12) * 6.283; m.box(Math.cos(a) * 45, h - 1.4, -8 + Math.sin(a) * 30, 1, h - 1.1, 1, { bottom: true }); }
  // 仿生骨架：脊柱、肋、四肢，挂在大厅正中
  if (lod > 2) { metal(m, HUE.silver, 44); const z = 32, y = 9; m.limb([[0, y, z], [0, y + 4, z - .4], [0, y + 8, z], [0, y + 9.4, z + .2]], [.4, .34, .3, .24], 8, true); for (let k = 0; k < 6; k++) for (const e of [-1, 1]) m.limb([[0, y + 7.4 - k * .75, z], [e * (1.7 - k * .08), y + 7.2 - k * .75, z + .3], [e * .9, y + 6.8 - k * .75, z + 1.5]], [.13, .12, .08], 5); for (const e of [-1, 1]) { m.limb([[e * 2, y + 7.8, z], [e * 2.6, y + 4.8, z - .2], [e * 2.4, y + 2, z + .6]], [.3, .22, .16], 7, true); m.limb([[e * .9, y, z], [e * 1.1, y - 3.6, z + .3], [e * 1, y - 7, z]], [.42, .32, .18], 7, true); m.bar([0, y + 7.9, z], [e * 2, y + 7.8, z], .3); m.bar([0, y, z], [e * .9, y, z], .4); m.bar([e * 2, y + 8, z], [e * 3, h - 1, z], .05); } m.limb([[0, y + 9.4, z], [0, y + 10.1, z], [0, y + 11.1, z], [0, y + 11.7, z]], [.3, .8, .85, .3], 10, true); }
  canopy(p.at(0, 45, 0, true), 20, 11, 6.2); doors(p.at(0, 44.9, 0, true), 7, 3.8);
}
export const kangmao = mark('kangmao', (S, e) => {
  S.put(0, 0, 0, 200, 0, tower); S.put(0, -8, 0, 100, 0, p => lobby(p.at(0, 8, 0, true))); atria(S);
  // 楼名：中庭之间的白墙上，正反两面
  S.put(0, 0, 0, 70, 1, p => { for (const f of [1, -1]) { const y = 316, w = swell(y); for (const [i, c] of [...'康茂集团'].entries()) { const [s, t, a] = on(f * Math.PI / 2 - (i - 1.5) * 29 / (74 * w), y), q = p.at(s, t - 8, a, true).f(); q.mat('glow', 'concrete', COOL, { lit: .34 }); text(q, c, 0, y, 3, 21, { w: 2.4 }); } } });
  S.put(0, -8, 0, 40, 1, p => { const [s, t, a] = on(1.57, H - 24); gondola(p.at(s, t, a, true, H - 24), 120, 10); for (const k of [0, 1]) { const q = helix(H + 84, k, 5.6); beacon(p.f(), q[0], H + 85, q[1] + 8, .9, 4 + k); } });
  for (const [y, a] of [[268, 2.2], [438, -.4], [610, 3.6]] as const) S.put(0, -8, 0, 90, 1, p => { const [s, t, d] = on(a, y); port(p.at(s * .985, t * .985, d, true, y), 5, 6.5); });
  // 裙楼：两翼的实验楼，和街坊一样的台地，屋顶是花园；两翼之间在楼后用一道桥连起来
  for (const f of [-1, 1]) { const N = f > 0 ? 4 : 3; S.put(f * 114, -36, 0, 90, 0, p => { podium(p, 40, 82, 36, N, { seed: 45 + f }); }); grove(S, f * 114, -36, 0, rr(37, 79, 33, 5), roofOf(N), 8, 616 + f); } bridge(S, [-75, -86], [75, -86], 7); connect(S, 'kangmao', [[-114, -36, 40, 82, 36], [114, -36, 40, 82, 36]]);
  { const [x, z] = S.w(-112, -88), c = Math.cos(S.a), d = Math.sin(S.a), q = pad(x, 0, z, c, d, 17, 8); e.items.push({ ...q, min: 1, build: (m, y, lod, gy) => pad(x, y + 31, z, c, d, 17, 8).build(m, y, lod, gy) }); }
  // 广场
  const M = new Marks(), dark = SEAM; for (const R of [62, 78, 94, 110]) M.path(dark, Array.from({ length: 21 }, (_, i): P => { const a = .5 + i / 20 * (Math.PI - 1); return [Math.cos(a) * R * 1.35, -8 + Math.sin(a) * R * 1.15]; }), .6); M.put(S); pave(S, 'kangmao', jig(PAVE, 1.12));
  for (const f of [-1, 1]) { pool(S, f * 44, 96, 24, 9); for (let i = 0; i < 3; i++) { planter(S, f * (84 + i * 26), 84 + (i % 2) * 20, 10, 5, { trees: 3, h: 9, seed: 630 + i + f * 4 }); post(S, f * (74 + i * 26), 106, f > 0 ? 0 : Math.PI); bench(S, f * (32 + i * 14), 82, 0, 2); } for (let i = 0; i < 4; i++) post(S, f * 18, 58 + i * 20, f > 0 ? Math.PI : 0); planter(S, f * 160, 10, 2.4, 40, { trees: 6, h: 9, seed: 640 + f }); planter(S, f * 80, -126, 40, 4, { trees: 6, h: 9, seed: 644 + f }); }
  bollards(S, [-60, 131], [60, 131], 2.6); shine(S, 6, 6, 20); for (let i = 0; i < 4; i++) S.put(-140 + i * 7, 122, Math.PI / 2, 4, 2, p => pod(p, [HUE.white, HUE.silver, HUE.black][i % 3], 50 + i)); people(S, [[0, 70, 8, 9], [-24, 104, 6, 7], [20, 118, 6, 8], [80, 104, 5, 7], [0, 34, 7, 14, .2], [-84, 100, 4, 6]], 408);
});
