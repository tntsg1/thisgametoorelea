// 理事会大厦：除致远号以外全城最高的楼（863），立在正中央，正面一整面墙是银幕，全城都看得见（500、514）；听证会的会场宽阔，中央悬着立方体全息屏，前面站着人形的全息影像（863）。
// 推测：高 1450 米；两片墙柱夹着银幕，底下架空成一道门，会场横架在银幕上方，整体像一座门楼。正面朝中央广场（−t）。
// 前排的普通大楼有一千两百来米高，银幕放低了从哪边都看不见，所以挂在 540 米以上，会场再往上。
import { LOT } from '../plan.ts';
import { pad } from '../rim.ts';
import { tree } from '../../../roads.ts';
import { Marks } from '../../xizhou/lib.ts';
import { mark, HUE, PAVE, pave, SEAM, COOL, WARM, HOLO, rect, cham, oval, off, use, metal, plate, flat, lit, glow, rim, soffit, belt, fins, ribs, frame, top, beacon, units, gondola, port, mast, canopy, doors, text, shine, post, planter, pool, bench, bollards, people, pod, MC, face, jig, mix, mx, rng, type Mesh, type P, type Pen } from './lib.ts';

/** 正面的银幕：编号、局部坐标的左右边、下沿和上沿离地高、墙面的 t，朝 −t。动画由 src/scenes/lixiang/ 画，贴在墙外半米到两米 */
export const SCREEN = { id: 'lx:council:screen', s0: -94, s1: 94, y0: 540, y1: 1178, t: -84 };
/** 银幕四角的城市坐标：左下、右下、右上、左上（站在广场上看），和朝外的法线 */
export function screenAt(d = 0): { p: [number, number, number][]; n: P } {
  const q = LOT.council, L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), ux = (q[1][0] - q[0][0]) / L, uz = (q[1][1] - q[0][1]) / L, cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2, at = (s: number, y: number): [number, number, number] => [cx + ux * s - uz * (SCREEN.t - d), y, cz + uz * s + ux * (SCREEN.t - d)];
  return { p: [at(SCREEN.s1, SCREEN.y0), at(SCREEN.s0, SCREEN.y0), at(SCREEN.s0, SCREEN.y1), at(SCREEN.s1, SCREEN.y1)], n: [uz, -ux] };
}

/** 门洞顶、门楣顶、会场底、会场地面、会场顶、楼顶 */ const GATE = 148, SILL = 172, HALL0 = 1192, FLOOR = 1220, HALL1 = 1306, ROOF = 1374;
/** 墙柱：e 是左右，k 是高度比例。内侧竖直，外侧和背面往里收 */
const TOPS = { [-1]: 1394, 1: 1438 } as Record<number, number>;
const pier = (e: number, y: number): P[] => { const k = y / 1438, x0 = 96, x1 = 138 - 21 * k, z0 = -98, z1 = 58 - 20 * k, c = 7, p: P[] = [[x0, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0, z1]]; return e > 0 ? p : p.map(([s, t]): P => [-s, t]).reverse(); };
/** 背面三层空中花园把楼身后半截切成四段，越往上越薄：[底, 顶, 背面的 t] */
const BACK: [number, number, number][] = [[GATE + 2, 392, 50], [416, 660, 46], [684, 926, 42], [950, HALL0 + 6, 38]];
const WALL = { sty: 'shellV', tint: HUE.pale, lit: .8, seed: 41 } as const, BODY = { sty: 'pane', tint: HUE.silver, lit: .85, seed: 57 } as const;

function shaft(p: Pen) {
  const m = p.f(), { lod } = p, near = lod > 1; m.aoLo = .6;
  // 两片墙柱
  for (const e of [-1, 1]) {
    const H = TOPS[e], Y = [-2.5, 26, GATE + 24, HALL0 - 8, HALL1 + 6, H - 60]; for (let i = 0; i < 5; i++) { const a = pier(e, Y[i]), b = pier(e, Y[i + 1]); if (i === 0) m.mat('armor', 'concrete_panel', HUE.slate, { seed: 3, wear: .06 }); else if (i === 3) /* 穿过会场的一段包实墙 */ plate(m, HUE.pale, 4); else use(m, WALL); m.loft(a, b, Y[i], Y[i + 1], { v0: Y[i], ao0: .6 + .4 * Y[i] / 1438, ao1: .6 + .4 * Y[i + 1] / 1438 }); }
    // 顶：朝中间斜切，露出里面的灯室
    const a = pier(e, H - 60), hi = a.map(([s, t]) => [s, H - 60 + 60 * (1 - Math.abs(e * s - 96) / 40) * (1 - Math.max(0, t + 60) / 260), t]); plate(m, HUE.white, 5); for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length, n = [a[j][1] - a[i][1], 0, a[i][0] - a[j][0]], l = Math.hypot(n[0], n[2]); m.quad([[a[i][0], H - 60, a[i][1]], [a[j][0], H - 60, a[j][1]], hi[j], hi[i]], [n[0] / l, 0, n[2] / l], [[0, 0], [l, 0], [l, 40], [0, 40]]); } metal(m, HUE.steel, 5); face(m, hi, [e * .5, .8, .2]);
    if (!lod) continue; // 正面两道通高的肋，中间夹一条竖缝，擦窗机的导轨走在缝里
    const f0 = pier(e, 26), f1 = pier(e, H - 62), fr = (q: P[], u: number): P => [mix(e * 97, e * (Math.abs(q[e > 0 ? 1 : 4][0]) - 1), u), -98], A = (u: number) => [fr(f0, u), fr(f1, u)]; for (const [u0, u1, w, d] of [[.06, .06, 3.4, 3.2], [.94, .94, 3.4, 3.2], [.44, .44, 1.2, 2.2], [.58, .58, 1.2, 2.2]]) { plate(m, HUE.white, 7); const [q] = A(u0), [, h] = A(u1), w2 = w / 2; m.quad([[q[0] - w2, 26, -98 - d], [q[0] + w2, 26, -98 - d], [h[0] + w2, H - 62, -98 - d], [h[0] - w2, H - 62, -98 - d]], [0, 0, -1], [[0, 0], [w, 0], [w, 1400], [0, 1400]]); for (const g of [-1, 1]) m.quad([[q[0] + g * w2, 26, -98], [q[0] + g * w2, 26, -98 - d], [h[0] + g * w2, H - 62, -98 - d], [h[0] + g * w2, H - 62, -98]], [g, 0, 0], [[0, 0], [d, 0], [d, 1400], [0, 1400]], .8); }
    const s0 = pier(e, 26), s1 = pier(e, H - 62), i0 = e > 0 ? 2 : 2, j = i0 + 1; use(m, { sty: 'metal', tint: HUE.white, seed: 8 }); fins(m, s0[i0], s0[j], s1[i0], s1[j], 26, H - 62, near ? 9 : 5, near ? 1.6 : 2.4, 2.6);
    // 设备层：四周一圈深色百叶带，外面压一道腰线
    for (const y of [394, 662, 928, HALL1 + 40]) { const q = pier(e, y); m.mat('plant', 'concrete_panel', HUE.lead, { seed: 9, wear: .08 }); const o = off(q, .5); m.loft(o, o, y - 9, y, { v0: 0, ao0: 1, flat: true }); plate(m, HUE.white, 6); belt(m, q, y, 2.6, 3.4, near); }
  }
  // 银幕：一整面平墙，四周收边。远近都是同一张面
  m.mat('metal', 'concrete', HUE.coal, { seed: 63, wear: .04 }); m.quad([[SCREEN.s0 - 2, SCREEN.y0, SCREEN.t], [SCREEN.s1 + 2, SCREEN.y0, SCREEN.t], [SCREEN.s1 + 2, SCREEN.y1 + 4, SCREEN.t], [SCREEN.s0 - 2, SCREEN.y1 + 4, SCREEN.t]], [0, 0, -1], [[0, 0], [192, 0], [192, 642], [0, 642]], 1);
  plate(m, HUE.white, 14); m.box(0, SCREEN.y1 + 3, -81, 97, HALL0 + 2, 5, { bottom: true });
  // 银幕下面一段是办公楼的正面，比银幕退进去六米
  use(m, { ...BODY, seed: 55 }); m.wall(-97, -78, 97, -78, SILL, SCREEN.y0, { v0: SILL, ao0: .75 }); plate(m, HUE.white, 12); m.box(0, SCREEN.y0 - 5, -81, 97, SCREEN.y0, 4, { bottom: true }); if (lod) { metal(m, HUE.white, 12); fins(m, [-97, -78], [97, -78], [-97, -78], [97, -78], SILL, SCREEN.y0 - 5, lod > 2 ? 25 : near ? 17 : 9, lod > 2 ? .7 : near ? 1 : 1.4, near ? 1.6 : 2); if (near) for (let y = SILL + 25.2; y < SCREEN.y0 - 16; y += 25.2) { metal(m, HUE.silver, 3); m.box(0, y, -78.9, 97, y + .9, 1, { bottom: true }); } }
  // 门楣：楼名
  plate(m, HUE.white, 11); m.box(0, GATE, -88, 97, SILL, 5, { bottom: true });
  // 背面楼身
  BACK.forEach(([y0, y1, t], i) => { const P0 = [[-97, -80], [97, -80], [97, t], [-97, t]] as P[]; use(m, { ...BODY, seed: 57 + i }); m.wall(97, t, -97, t, y0, y1 + 1.4, { v0: y0, ao0: .7 }); if (i < 3) top(m, P0, y1, lod > 1 ? 1.2 : 0, HUE.steel, i); if (i) { metal(m, HUE.lead, 4); soffit(m, P0, y0); } });
  // 空中花园里面退进去的那面墙
  for (let i = 0; i < 3; i++) { use(m, { sty: 'curtain', tint: HUE.steel, lit: .9, seed: 77 + i }); m.wall(97, 18, -97, 18, BACK[i][1], BACK[i + 1][0], { v0: 0, ao0: .55, ao1: .7 }); if (lod) { plate(m, HUE.white, 3); for (const s of [-97, -48, 0, 48, 97]) m.box(s * .97, BACK[i][1], BACK[i][2] - 5, 1.3, BACK[i + 1][0], 1.3, { top: false }); } }
  if (lod) BACK.forEach(([y0, y1, t], i) => { metal(m, HUE.white, 12); fins(m, [97, t], [-97, t], [97, t], [-97, t], y0, y1, lod > 2 ? 25 : near ? 17 : 9, lod > 2 ? .7 : near ? 1 : 1.4, near ? 1.6 : 2); plate(m, HUE.white, 13); for (const y of [y0, y1 - 1]) m.box(0, y, t - 1, 98, y + 2.6, 3.4, { bottom: near }); if (near) for (let y = y0 + 25.2; y < y1 - 12; y += 25.2) { metal(m, HUE.silver, i); m.box(0, y, t + .9, 97, y + .9, 1, { bottom: true }); } });
  // 会场：横架在墙柱上的大箱子，前后左右都挑出去
  const B1 = cham(0, -30, 152, 96, 14); plate(m, HUE.white, 14); const lo = cham(0, -22, 128, 68, 14); m.loft(lo, B1, HALL0, FLOOR - 4, { v0: 0, flat: true, ao0: .7 }); soffit(m, lo, HALL0); plate(m, HUE.white, 15); m.loft(B1, B1, FLOOR - 4, FLOOR, { v0: 0, flat: true });
  const inner = off(B1, -2.5); if (!near) { use(m, { sty: 'pane', tint: HUE.silver, lit: 1, seed: 90 }); m.loft(inner, inner, FLOOR, HALL1, { v0: 0, ao0: .9 }); } else hall(p, m, inner);
  plate(m, HUE.white, 16); const roof = off(B1, 3); m.loft(roof, roof, HALL1, HALL1 + 7, { v0: 0, flat: true, ao0: 1 }); rim(m, inner, roof, HALL1, false); top(m, roof, HALL1 + 6, near ? 1 : 0); if (lod) { metal(m, HUE.white, 17); ribs(m, inner, inner, FLOOR, HALL1, near ? 9 : 24, near ? .8 : 1.6, near ? 2.6 : 3.4); }
  // 会场以上：墙柱之间退后的一段办公楼，三层退台
  const up: [number, number, number, number, number][] = [[HALL1 + 6, HALL1 + 42, 95, -58, 32], [HALL1 + 42, ROOF, 95, -44, 18]]; up.forEach(([y0, y1, a, t0, t1], i) => { use(m, { ...BODY, seed: 70 + i }); const q: P[] = [[-a, t0], [a, t0], [a, t1], [-a, t1]]; m.loft(q, q, y0, y1 + 1.2, { v0: y0, ao0: .85 }); top(m, q, y1, near ? 1.2 : 0); if (lod) { metal(m, HUE.white, i); for (const t of [t0, t1]) fins(m, t < 0 ? [-a, t] : [a, t], t < 0 ? [a, t] : [-a, t], t < 0 ? [-a, t] : [a, t], t < 0 ? [a, t] : [-a, t], y0, y1, lod > 2 ? 24 : near ? 14 : 8, near ? .6 : 1.4, 1.5); } });
  // 连着两片墙柱的横梁，剪影上是门楼的上槛
  plate(m, HUE.white, 18); m.box(0, ROOF + 4, -40, 99, ROOF + 14, 8, { bottom: true }); if (lod) { metal(m, HUE.steel, 19); for (let i = 0; i < 10; i++) { const s = -90 + i * 18; m.bar([s, ROOF + 4, -40], [s + (i % 2 ? -9 : 9), ROOF - 1, -20], near ? 1 : 1.6); } }
}
/** 会场内部：863 章的听证会。环形坐席一圈圈往下，中央悬着立方体全息屏，前面立着人形影像 */
function hall(p: Pen, m: Mesh, q: P[]) {
  const near = p.lod > 2; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), back = a[1] > 40 && b[1] > 40; if (back) { use(m, { sty: 'pane', tint: HUE.silver, lit: 1, seed: 90 }); m.wall(a[0], a[1], b[0], b[1], FLOOR, HALL1, { v0: 0 }); } else { metal(m, HUE.silver, 20); frame(m, a, b, FLOOR, HALL1, Math.max(1, Math.round(L / 9)), near ? [0, 14.6, 29.2, 43.8, 58.4, 73, 87.6].map(y => FLOOR + y + .2) : [29.2, 58.4].map(y => FLOOR + y), .5, 1); } }
  const C: P = [0, -34], ring = (R: number, n = near ? 40 : 20): P[] => oval(C[0], C[1], R * 1.36, R * .86, n); flat(m, mx(HUE.stone, MC.canvas, .12), .05); m.cap(q, FLOOR + .3); flat(m, HUE.pale, .05); face(m, q.map(v => [v[0], HALL1 - .4, v[1]]), [0, -1, 0]);
  // 后墙和坐席：六级台，正面留给落地窗
  flat(m, HUE.wood, .1); m.box(0, FLOOR, 52, 118, HALL1 - 14, 1.2); for (let i = 0; i < 7; i++) { const R0 = 34 + i * 8.6, Y = FLOOR + 1 + i * 2.6, n = near ? 26 : 10; flat(m, i % 2 ? HUE.stone : HUE.pale, .05); for (let k = 0; k < n; k++) { const a0 = -.32 + (k / n) * (Math.PI + .64), a1 = -.32 + ((k + 1) / n) * (Math.PI + .64), v = (R: number, a: number): P => [C[0] + Math.cos(a) * R * 1.36, C[1] + Math.sin(a) * R * .86], A = v(R0, a0), B = v(R0, a1), D = v(R0 + 8.6, a1), E = v(R0 + 8.6, a0); if (Math.max(Math.abs(D[0]), Math.abs(E[0])) > 146 || Math.max(D[1], E[1]) > 51) continue; flat(m, i % 2 ? HUE.stone : HUE.pale, .05); m.poly([[A[0], Y, A[1]], [E[0], Y, E[1]], [D[0], Y, D[1]], [B[0], Y, B[1]]], [0, 1, 0]); m.wall(B[0], B[1], A[0], A[1], FLOOR, Y, { v0: 0 });
      flat(m, HUE.slate, .1); const M = v(R0 + 3, (a0 + a1) / 2), d = Math.hypot(B[0] - A[0], B[1] - A[1]); m.frameBox(M[0], Y, M[1], (B[0] - A[0]) / d, (B[1] - A[1]) / d, d * .44, 1.05, .35); if (near) { const N = v(R0 + 5.6, (a0 + a1) / 2); flat(m, mx(MC.vaultBlue, MC.graphite, .55), .1); for (const e of [-.6, -.2, .2, .6]) m.frameBox(N[0] + (B[0] - A[0]) * e * .5, Y, N[1] + (B[1] - A[1]) * e * .5, (B[0] - A[0]) / d, (B[1] - A[1]) / d, d * .07, 1.15, .4); } } }
  // 中央的圆台、立方体全息屏、人形影像
  flat(m, HUE.slate, .05); m.loft(ring(24), ring(24), FLOOR, FLOOR + 1.6, { v0: 0, flat: true }); m.cap(ring(24), FLOOR + 1.6); const Y = FLOOR + 27, a = 15; metal(m, HUE.silver, 2); for (const i of [-1, 1]) for (const j of [-1, 1]) m.bar([i * a, Y + a * 2, C[1] + j * a], [i * 26, HALL1 - 1, C[1] + j * 20], .3); glow(m, HOLO, .34); for (const [nx, nz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) for (const e of [-1, 1]) { const w = a * .93; m.quad([[nx * a + nz * w, Y + a - e * a * .5 - a * .44, C[1] + nz * a + nx * w], [nx * a - nz * w, Y + a - e * a * .5 - a * .44, C[1] + nz * a - nx * w], [nx * a - nz * w, Y + a - e * a * .5 + a * .44, C[1] + nz * a - nx * w], [nx * a + nz * w, Y + a - e * a * .5 + a * .44, C[1] + nz * a + nx * w]], [nx, 0, nz], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  metal(m, HUE.steel, 3); for (const y of [Y - .3, Y + a - .2, Y + a * 2]) for (const j of [-1, 1]) { m.box(0, y, C[1] + j * a, a + .3, y + .5, .3, { bottom: true }); m.box(j * a, y, C[1], .3, y + .5, a, { bottom: true }); } for (const i of [-1, 1]) for (const j of [-1, 1]) m.box(i * a, Y, C[1] + j * a, .35, Y + a * 2, .35);
  glow(m, HOLO, .3); const g = FLOOR + 1.7, z = C[1] - 16; m.limb([[-.6, g, z], [-.55, g + 2.6, z], [-.2, g + 3, z]], [.34, .42, .4], 7); m.limb([[.6, g, z], [.55, g + 2.6, z], [.2, g + 3, z]], [.34, .42, .4], 7); m.limb([[0, g + 2.8, z], [0, g + 4, z], [0, g + 5, z], [0, g + 5.4, z]], [.62, .6, .82, .3], 8, true); for (const e of [-1, 1]) m.limb([[e * .85, g + 4.9, z], [e * 1.1, g + 3.8, z - .1], [e * .95, g + 2.8, z - .5]], [.24, .2, .15], 6, true); m.limb([[0, g + 5.4, z], [0, g + 5.8, z], [0, g + 6.3, z], [0, g + 6.6, z]], [.22, .4, .42, .2], 8, true);
  // 顶灯：两圈
  lit(m, WARM, .95); for (const R of [40, 74]) { const o = oval(C[0], C[1], R * 1.36, R * .86, near ? 28 : 14); for (let i = 0; i < o.length; i++) { const b = o[(i + 1) % o.length]; if (Math.abs(o[i][1]) > 112 || o[i][1] > 48) continue; m.bar([o[i][0], HALL1 - 5, o[i][1]], [mix(o[i][0], b[0], .86), HALL1 - 5, mix(o[i][1], b[1], .86)], .9, .4); } }
}
/** 架空的门洞：大厅、斜柱、顶棚 */
function gate(p: Pen) {
  const m = p.f(), { lod } = p, near = lod > 1; metal(m, HUE.silver, 30); soffit(m, rect(0, -20, 97, 73), GATE); m.wall(97, 50, -97, 50, GATE, GATE + 3);
  // V 形柱：前后两排
  plate(m, HUE.white, 31); for (const t of [-66, 34]) for (const s of [-68, -25, 25, 68]) for (const e of [-1, 1]) { const P0: P[] = oval(s + e * 2.2, t, 2.8, 2.8, near ? 10 : 5), P1: P[] = oval(s + e * 17, t, 1.8, 1.8, near ? 10 : 5); m.loft(P0, P1, 0, GATE, { v0: 0, flat: true, ao0: .75 }); }
  // 电梯核心筒，从大厅直通上去
  use(m, { sty: 'curtain', tint: HUE.steel, lit: .9, seed: 32 }); const core = cham(0, -8, 30, 14, 5); m.loft(core, core, 0, GATE, { v0: 0 }); if (!lod) return; metal(m, HUE.white, 33); ribs(m, core, core, 40, GATE, lod > 2 ? 7.5 : 15, 1, 1.4);
  // 顶棚：肋和灯箱
  for (let s = -84; s <= 84; s += lod > 2 ? 14 : 28) { plate(m, HUE.white, 34); m.box(s, GATE - 4, -20, 1, GATE, 72, { bottom: true, top: false }); if (near) { lit(m, COOL, .9); for (let t = -80; t < 48; t += 21) m.box(s + 7, GATE - .6, t, 3.2, GATE - .1, .7, { bottom: true }); } }
  // 大厅：玻璃盒子，三层通高，顶上是能走的平台
  const G = cham(0, -10, 74, 33, 8), H = 27; plate(m, HUE.white, 35); const o = off(G, 5); m.loft(o, o, H, H + 2.4, { v0: 0, flat: true }); rim(m, G, o, H, false); m.mat('plain', 'concrete', HUE.stone, { wear: .1 }); m.cap(o, H + 2.4);
  if (!near) { use(m, { sty: 'curtain', tint: HUE.steel, lit: 1, seed: 36 }); m.loft(G, G, 0, H, { v0: 0 }); return; }
  metal(m, HUE.silver, 37); for (let i = 0; i < G.length; i++) { const a = G[i], b = G[(i + 1) % G.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); frame(m, a, b, 0, H, Math.max(1, Math.round(L / 4.6)), lod > 2 ? [4.6, 9.4, 14.2, 19, 23.8] : [9.4, 19], .22, .6); }
  const lobby = off(G, -1); flat(m, jig(HUE.stone, .5), .05); m.cap(lobby, .2); flat(m, HUE.steel, .05); soffit(m, lobby, H - .2); lit(m, COOL, .85); for (let s = -56; s <= 56; s += 16) for (const t of [-34, 14]) m.box(s, H - .7, t, 5, H - .3, .6, { bottom: true });
  // 回马廊、扶梯、服务台、闸机
  const IN = jig(HUE.stone, .72); flat(m, IN, .08); for (const y of [9.4, 18.6]) { for (const t of [-38, 18]) m.box(0, y, t, 66, y + .5, 4, { bottom: true }); if (lod > 2) { metal(m, HUE.silver); for (const t of [-34, 14]) for (const h of [.6, 1.1]) m.bar([-66, y + .5 + h, t], [66, y + .5 + h, t], .06); flat(m, IN, .08); } }
  for (const e of [-1, 1]) { metal(m, HUE.steel, 38); m.bar([e * 36, .3, -24], [e * 52, 9.6, -24], 1.6, .7); m.bar([e * 52, 9.8, 6], [e * 36, 18.9, 6], 1.6, .7); metal(m, HUE.silver, 39); for (const z of [-24.9, -23.1]) m.bar([e * 36, 1.2, z], [e * 52, 10.5, z], .1, .12); for (const z of [5.1, 6.9]) m.bar([e * 52, 10.7, z], [e * 36, 19.8, z], .1, .12); } flat(m, HUE.wood, .1); m.box(0, 0, -34, 9, 1.15, 1.1); flat(m, HUE.slate, .1); m.box(0, 1.15, -34, 9.3, 1.25, 1.4, { bottom: true }); if (lod > 2) { metal(m, HUE.silver); for (let s = -30; s <= 30; s += 2.2) if (Math.abs(s) > 11) m.box(s, .2, -30, .18, 1.2, .9); glow(m, HOLO, .3); for (const s of [-5, 0, 5]) m.box(s, 1.4, -34.2, .8, 1.9, .03, { bottom: true }); }
}
export const council = mark('council', (S, e) => {
  S.put(0, 0, 0, 220, 0, shaft); S.put(0, -8, 0, 110, 0, p => gate(p.at(0, 8, 0, true)));
  // 楼名：门楣上，字高 15 米
  S.put(0, -93, 0, 90, 1, p => { const m = p.f(); metal(m, HUE.slate, 40); text(m, '理事会大厦', 0, GATE + 4.4, -.7, 15, { back: true, step: 27, w: 1.7 }); if (p.lod > 1) { lit(m, COOL, .8); m.box(0, GATE + 1.6, -.6, 70, GATE + 2.1, .35, { bottom: true }); } });
  // 银幕四周的检修轨道、下沿的检修走道，停在下面的吊篮
  S.put(0, -86, 0, 100, 1, p => { const m = p.f(), Y = SCREEN.y0 - 1.4; metal(m, HUE.silver, 42); for (const s of [-94.6, 94.6]) for (const d of [-.6, -2.4]) m.box(s, Y, d, .18, SCREEN.y1, .18); m.box(0, Y, -3.6, 95, Y + .4, 1.7, { bottom: true }); if (p.lod < 2) return; for (const h of [.95, 1.5]) m.bar([-95, Y + h, -5.2], [95, Y + h, -5.2], .08); const n = p.lod > 2 ? 64 : 16; for (let i = 0; i <= n; i++) m.bar([-95 + i * 190 / n, Y + .4, -5.2], [-95 + i * 190 / n, Y + 1.5, -5.2], .07); for (const s of [-94.6, 94.6]) for (let y = Y + 9; y < SCREEN.y1; y += p.lod > 2 ? 14 : 42) m.box(s, y, -.8, .5, y + .4, 1, { bottom: true });
    metal(m, HUE.steel, 43); m.box(0, Y + 3, -3.4, 90, Y + 4.2, .5, { bottom: true }); m.box(-70, Y + 2, -4.2, 5, Y + 2.3, .8, { bottom: true }); for (const h of [.6, 1.2]) for (const d of [-5, -3.5]) m.bar([-75, Y + 2.3 + h, d], [-65, Y + 2.3 + h, d], .07); });
  // 连廊接口：两侧墙柱外面各三个，高低错开
  for (const [e, y, t] of [[1, 214, -46], [1, 508, 4], [1, 768, -30], [-1, 256, 6], [-1, 560, -44], [-1, 842, -12]] as const) S.put(0, 0, 0, 150, 1, p => { const q = pier(e, y), x = Math.max(...q.map(v => Math.abs(v[0]))); port(p.at(e * x, t, -e * Math.PI / 2, true, y), 5.5, 7); });
  // 空中花园
  for (let i = 0; i < 3; i++) S.put(0, 30, 0, 100, 2, p => { const y = BACK[i][1] + .1, z = BACK[i][2] - 30, r = rng(60 + i), m = p.f(); flat(m, HUE.stone, .1); m.box(0, y, z - 14, 96, y + .1, 13); for (let k = 0; k < 8; k++) { const s = -84 + k * 24, w = 7 + r() * 3; flat(m, HUE.pale, .1); m.box(s, y, z - 8, w, y + .9, 3.2); m.mat('crown', 'grass', mx(MC.olive, MC.straw, .1, .95), { seed: k }); m.box(s, y + .8, z - 8, w - .5, y + 1.5, 2.6); for (const d of p.lod > 2 ? [-.5, .5] : [.2]) { const [X, Z] = p.w(s + d * w, z - 8); tree(p.m, p.lf, X, p.y + y + .8, Z, 7 + r() * 4, rng(i * 31 + k * 2 + d), p.lod); } p.f(); } metal(m, HUE.silver); for (const h of [.6, 1.2]) m.bar([-96, y + h, z - .8], [96, y + h, z - .8], .09); });
  // 楼顶：擦窗机、机组、桅杆、障碍灯
  S.put(0, 0, 0, 120, 1, p => { units(p.at(-46, -10, 0, true, ROOF), 32, 14, 7); units(p.at(48, -8, 0, true, ROOF), 30, 14, 8); units(p.at(0, -108, 0, true, HALL1 + 6), 60, 8, 9); gondola(p.at(44, 67, 0, true, HALL1 + 8), 300); gondola(p.at(-60, -126, Math.PI, true, HALL1 + 8), 60); const m = p.f(); for (const e of [-1, 1]) { beacon(m, e * 99, TOPS[e] - 1, -96, 1.1, e + 3); beacon(m, e * 154, HALL1 + 8, -30, .9, e + 5); } });
  S.put(99, -90, 0, 6, 0, p => mast(p.at(0, 0, 0, true, 1412), 40, 3.4, 3));
  // 会场顶上的贵宾停机坪
  { const [x, z] = S.w(-128, -30), c = Math.cos(S.a), d = Math.sin(S.a), q = pad(x, 0, z, c, d, 26, 11); e.items.push({ ...q, min: 1, build: (m, y, lod, gy) => pad(x, y + HALL1 + 6, z, c, d, 26, 11).build(m, y, lod, gy) }); }
  // 裙楼：背后一栋，屋顶绿化；和大厅之间一条玻璃廊
  S.put(0, 122, 0, 180, 0, p => { const m = p.f(), q = cham(0, 0, 176, 30, 8), H = 32; use(m, { sty: 'podium', tint: HUE.pale, lit: .9, seed: 21 }); m.loft(q, q, -2.5, H + 1.2, { v0: -2.5 }); top(m, q, H, p.lod > 1 ? 1.2 : 0); use(m, { sty: 'curtain', tint: HUE.steel, lit: 1, seed: 22 }); m.box(0, 0, -52, 9, 12, 24); if (!p.lod) return; plate(m, HUE.white, 23); belt(m, q, H - 3, 4.4, 2.4, p.lod > 1); belt(m, q, 14, 1.6, 1.6, p.lod > 1); if (p.lod > 1) { metal(m, HUE.white, 24); ribs(m, q, q, 15.6, H - 3, p.lod > 2 ? 8.4 : 16.8, .5, 1.4); } units(p.at(-110, 6, 0, true, H), 46, 16, 5); units(p.at(118, 6, 0, true, H), 40, 16, 6); canopy(p.at(0, 30, 0, true), 26, 9, 6.4); doors(p.at(0, 29.6, 0, true), 7); });
  for (let i = 0; i < 6; i++) planter(S, -50 + i * 20, 122 + (i % 2 ? 9 : -9), 8, 5, { y: 32, trees: 2, h: 5, seed: 300 + i });
  // 广场
  const M = new Marks(), dark = SEAM; for (let s = -198; s <= 198; s += 22) M.add(dark, s - .5, -162, s + .5, -101); for (let s = -88; s <= 88; s += 22) M.add(dark, s - .5, -98, s + .5, -52); for (let t = -160; t < -54; t += 14.5) M.add(dark, t < -101 ? -206 : -95, t - .5, t < -101 ? 206 : 95, t + .5); M.add(HUE.pale, -24, -162, -16, -52, 16, -162, 24, -52); M.put(S, undefined, 240); pave(S, 'council', PAVE);
  for (const e2 of [-1, 1]) { pool(S, e2 * 76, -128, 42, 15); for (let i = 0; i < 4; i++) planter(S, e2 * (140 + (i % 2) * 34), -146 + i * 26, 12, 3.4, { trees: 3, h: 9, seed: 20 + i + e2 * 7 }); for (let i = 0; i < 5; i++) post(S, e2 * 30, -156 + i * 24, e2 > 0 ? 0 : Math.PI); for (let i = 0; i < 4; i++) { post(S, e2 * 124, -150 + i * 30, e2 > 0 ? Math.PI : 0); bench(S, e2 * 36.5, -148 + i * 26, Math.PI / 2, 2.2); } planter(S, e2 * 178, 20, 5, 34, { trees: 6, h: 9, seed: 44 + e2 }); for (let i = 0; i < 3; i++) post(S, e2 * 160, -30 + i * 44, e2 > 0 ? Math.PI : 0); }
  bollards(S, [-70, -161], [70, -161], 2.4);
  // 正门：台阶、雨棚、门
  S.put(0, -43, Math.PI, 60, 1, p => { canopy(p, 30, 17, 8.4, { rods: true }); doors(p.at(0, .4, 0, true), 9, 4); }); shine(S, 9, 8, 26);
  // 停着的车和行人
  for (let i = 0; i < 6; i++) S.put(-198 + i * 7.5 + (i > 2 ? 354 : 0), 74, Math.PI / 2, 4, 2, p => pod(p, [HUE.black, HUE.silver, HUE.white, HUE.lead][i % 4], i)); people(S, [[-8, -140, 7, 9], [10, -112, 6, 8], [-34, -98, 5, 7], [38, -150, 6, 8], [0, -62, 8, 10], [150, -120, 5, 9], [-150, -90, 5, 8], [18, -24, 5, 8, .2], [-24, -14, 4, 7, .2], [0, 160, 6, 4]], 863);
});
