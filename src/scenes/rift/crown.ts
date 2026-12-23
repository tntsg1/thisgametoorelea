// 坡顶的玻璃幕墙、塬边的平台、斜坡缆车、竖井塔、跨谷的钢桥和走廊、悬在深渊上的换乘台和下层平台。
// 依据（447、950、951 章，转述）：坡顶是一眼望不到边的玻璃幕墙；山谷之间钢桥和走廊交错；两侧有电梯。位置和数量是推测。
import { clamp, mix } from '../../shared/noise.ts';
import { COL, Pen, blend, pick, seeded, type C3, type Out } from './kit.ts';
import { A0, CITY, GATE, MID, RIM, TH, TN, TW, WALL, Y0, YWALL, abyss, tierA, tierY } from './plan.ts';
import { CELL, LIFTS, lampPost, person } from './town.ts';

// ───────── 幕墙 ─────────
const LEAN = 13, H = RIM + 5 - YWALL;
export function glass(o: Out, side: number, c0: number, c1: number) {
  const p = new Pen(o), m = p.m, lod = o.lod, steel = blend(COL.alloy, COL.graphite, .35, .85), old = blend(COL.concrete, COL.sand, .25, .85); p.at(0, YWALL, 0, side, 0);
  for (let c = c0; c < c1; c++) { const x0 = c * CELL, x1 = x0 + CELL; if (x0 < 95) continue; const s0 = side > 0 ? x0 : -x1, s1 = s0 + CELL, r = seeded('幕墙', side, c), t = WALL - 6 + (r() < .22 ? 5 : 0), base = 7.5, at = (y: number) => t + LEAN * y / H;
    p.mat('bigwall', 'concrete_worn', old, { seed: 9, wear: .85 }); m.wall(s0, WALL - 8, s1, WALL - 8, 0, base, { v0: 0, ao0: .8 }); m.flat(s0, WALL - 8, s1, WALL + 8, base);
    // 每格两跨，每跨一片斜着的玻璃；少数玻璃坏了，用铁皮补上
    const n = lod ? 2 : 1; for (let i = 0; i < n; i++) { const a = mix(s0, s1, i / n), b = mix(s0, s1, (i + 1) / n), q = r(), w = Math.round((b - a) / 1.8) * 1.8; const top = q < .08 ? H - 16 : H; p.mat(q < .5 ? 'curtain' : 'curtainG', 'concrete', blend(COL.graphite, COL.alloy, .4), { seed: c * 3 + i, wear: .35 + r() * .5, lit: .5 + r() * .5 }); m.quad([[a, base, at(base)], [b, base, at(base)], [b, top, at(top)], [a, top, at(top)]], [0, .14, -.99], [[w, base], [0, base], [0, top], [w, top]], [.8, .8, 1, 1]); if (top < H) { p.mat('metal', 'corrugated', blend(COL.rust, COL.alloy, r()), { wear: .9, seed: c }); m.quad([[a, top, at(top) + 1], [b, top, at(top) + 1], [b, H, at(H) + 1], [a, H, at(H) + 1]], [0, .14, -.99], [[w, 0], [0, 0], [0, H - top], [w, H - top]]); } }
    // 竖肋和横梁：粗的钢构，从远处看出一格一格的尺度
    p.mat('metal', 'concrete', steel, { seed: c, wear: .7 }); const rib = (s: number, w: number, d: number) => m.bar([s, 0, at(0) - d * .3], [s, H + 3, at(H + 3) - d * .3], w, d); rib(s0, 1.6, 4.4); if (lod) { rib((s0 + s1) / 2, .9, 2.6); for (let i = 1; i < 5; i++) { const y = base + (H - base) * i / 5; m.bar([s0, y, at(y) - .5], [s1, y, at(y) - .5], 1.2, .8); } }
    m.box((s0 + s1) / 2, H - 1, at(H) + 1.5, CELL / 2, H + 2.6, 3.4, { bottom: true });
    if (lod > 1) { for (let i = 1; i < 5; i++) { const y = base + (H - base) * i / 5; p.mat('plain', 'rust', COL.graphite, { wear: .6 }); if (i % 2) { m.flat(s0, at(y) - 2.6, s1, at(y) - .6, y + .3); m.flat(s0, at(y) - 2.6, s1, at(y) - .6, y + .22, .6, true); p.rail(s0, s1, at(y) - 2.5, y + .3, lod > 2 ? 2.2 : 8); } } if (r() < .3) { p.mat('metal', 'corrugated', blend(COL.hazard, COL.concrete, .5, .8), { wear: .7 }); const y = 14 + r() * 50, s = s0 + 8 + r() * 24; m.box(s, y, at(y) - 1.4, 2.4, y + 1.5, .5, { bottom: true }); m.bar([s - 2, y + 1.5, at(y) - 1.2], [s - 2, H + 2, at(H) - 2], .05); m.bar([s + 2, y + 1.5, at(y) - 1.2], [s + 2, H + 2, at(H) - 2], .05); }
      p.mat('metal', 'rust', blend(COL.graphite, COL.rust, .4), { wear: .8 }); if (c % 2) { m.box(s0 + 10, 0, WALL - 8.1, 2.2, 3.4, .1); p.lamp(s0 + 10, 4.2, WALL - 8.6, 1.6, false, 7, 4.1); } }
    // 塬边平台
    p.at(0, RIM, 0, side, 0); const e = [1180, 1060, 1022, 1022][lod]; p.mat('plain', 'concrete_worn', blend(COL.concrete, COL.soil, .4, .8), { seed: c, wear: .85 }); m.flat(s0, WALL + LEAN - 8, s1, e, .15); if (lod) { p.mat('metal', 'corrugated', blend(COL.alloy, COL.concrete, .4, .85), { seed: c, wear: .7 }); if (r() < .6) m.box(s0 + 8 + r() * 24, .1, WALL + 26 + r() * 20, 3 + r() * 5, 2 + r() * 4, 2 + r() * 4); if (r() < .4) { p.mat('grid', 'concrete', COL.alloy, { lit: .8, wear: .5, seed: c }); m.box(s0 + 20, .1, WALL + 60, 9, 3.2, 6); } if (lod > 1) { p.mat('plain', 'rust', COL.graphite, { wear: .6 }); p.rail(s0, s1, WALL + LEAN - 1.5, 7.6, lod > 2 ? 2.4 : 8); if (r() < .5) { p.mat('metal', 'rust', blend(COL.alloy, COL.rust, .3), { wear: .8 }); p.pipe([s0, .9, WALL + 74], [s1, .9, WALL + 74], .5, 7); } lampPost(p, s0 + 20, WALL + 34, false, r); if (lod > 2) for (let i = 0; i < 2; i++) person(p, s0 + r() * CELL, .15, WALL + 18 + r() * 40, r); } } p.at(0, YWALL, 0, side, 0);
  }
}

/** 城区尽头：阶地断面的挡墙，和幕墙的端头 */
export function ending(o: Out, side: number) {
  const p = new Pen(o), m = p.m, c = blend(COL.concrete, COL.sand, .25, .82); p.at(0, 0, 0, side, 0); const s = side * (CITY - .4); for (let k = 1; k <= TN; k++) { p.mat('bigwall', 'concrete_worn', c, { seed: k * 3, wear: .9 }); const a = tierA(k), y1 = tierY(k), y0 = y1 - TH - 24; if (side > 0) m.wall(s, a, s, WALL + 20, y0, y1, { ao0: .7 }); else m.wall(s, WALL + 20, s, a, y0, y1, { ao0: .7 }); }
  p.mat('bigwall', 'concrete_worn', c, { seed: 71, wear: .9 }); if (side > 0) m.wall(s, WALL - 9, s, WALL + 60, YWALL - 4, RIM + 6); else m.wall(s, WALL + 60, s, WALL - 9, YWALL - 4, RIM + 6);
}

// ───────── 钢桥和走廊 ─────────
/** kind：0 封闭走廊，1 敞开的车行桥，2 管线桥 */
export interface Span { a: C3; b: C3; kind: number; w: number }
export function span(o: Out, q: Span) {
  const p = new Pen(o), m = p.m, lod = o.lod, dx = q.b[0] - q.a[0], dz = q.b[2] - q.a[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, w = q.w / 2, h = q.kind === 1 ? 5.5 : 5, r = seeded('桥', q.a[0], q.a[1], q.b[0]), Q = (s: number) => q.a[1] + (q.b[1] - q.a[1]) * s / L; p.at(q.a[0], 0, q.a[2], ux, uz);
  const steel = blend(COL.graphite, pick(r, [COL.rust, COL.alloy, COL.alloy, COL.olive]), .35 + r() * .3, 1.05), step = Math.max(8, h * 1.7), n = Math.max(1, Math.round(L / (lod ? 60 : L))); 
  // 桥面和围护分段画，坡桥也不会有缝
  for (let i = 0; i < n; i++) { const a = L * i / n, b = L * (i + 1) / n, ya = Q(a), yb = Q(b), k = b - a; p.mat('plain', 'concrete_worn', blend(COL.concrete, COL.graphite, .3), { wear: .85, seed: i * 7 }); m.quad([[a, ya, -w], [b, yb, -w], [b, yb, w], [a, ya, w]], [0, 1, 0], [[0, 0], [k, 0], [k, w * 2], [0, w * 2]]); p.mat('metal', 'rust', steel, { wear: .8, seed: 3 }); m.quad([[a, ya - 1, -w], [b, yb - 1, -w], [b, yb - 1, w], [a, ya - 1, w]], [0, -1, 0], [[0, 0], [k, 0], [k, w * 2], [0, w * 2]], .5); for (const t of [-1, 1]) m.quad([[a, ya - 1, w * t], [b, yb - 1, w * t], [b, yb + .15, w * t], [a, ya + .15, w * t]], [0, 0, t], [[0, 0], [k, 0], [k, 1.1], [0, 1.1]], .8);
    if (q.kind === 0) { const bays = Math.round(k / 4.5) * 4.5; p.mat('ribbon', 'corrugated', blend(steel, COL.concrete, .35), { seed: i * 11 + 5, wear: .7, lit: .9 }); for (const t of [-1, 1]) m.quad([[a, ya, (w - .4) * t], [b, yb, (w - .4) * t], [b, yb + 3.8, (w - .4) * t], [a, ya + 3.8, (w - .4) * t]], [0, 0, t], t < 0 ? [[bays, 7.6], [0, 7.6], [0, 11.4], [bays, 11.4]] : [[0, 7.6], [bays, 7.6], [bays, 11.4], [0, 11.4]]); p.mat('plain', 'corrugated', blend(steel, COL.alloy, .5, .9), { wear: .8 }); m.quad([[a, ya + 3.8, -w], [b, yb + 3.8, -w], [b, yb + 3.8, w], [a, ya + 3.8, w]], [0, 1, 0], [[0, 0], [k, 0], [k, w * 2], [0, w * 2]]); } }
  if (q.kind === 2) for (const [t, e, c] of [[-1.6, .9, COL.alloy], [.4, 1.1, COL.rust], [2.2, .6, COL.vaultBlue]] as [number, number, C3][]) { p.mat('metal', 'rust', blend(c, COL.concrete, .4, .9), { wear: .8, seed: 20 }); p.pipe([0, Q(0) + e + .3, t], [L, Q(L) + e + .3, t], e, lod > 1 ? 9 : 5); }
  if (!lod) return; p.mat('metal', 'rust', steel, { wear: .85, seed: 3 }); const drop = Math.max(5, L / 60); for (const t of [-w - .2, w + .2]) { p.truss([0, Q(0) - drop, t], [L, Q(L) - drop, t], drop, lod > 1 ? step : step * 2.2, lod > 1 ? .55 : .9); } if (lod > 1) { const k = Math.round(L / step); for (let i = 0; i <= k; i += lod > 2 ? 1 : 2) { const s = L * i / k; m.bar([s, Q(s) - drop, -w], [s, Q(s) - drop, w], .4); if (i < k) m.bar([s, Q(s) - drop, i % 2 ? -w : w], [L * (i + 1) / k, Q(L * (i + 1) / k) - drop, i % 2 ? w : -w], .3); } }
  const nl = Math.round(L / 34); for (let i = 0; i <= nl; i++) { const s = L * (i + .5) / (nl + 1), y = Q(s); if (q.kind === 1) { if (lod > 1) { p.at(q.a[0], y, q.a[2], ux, uz); lampPost(p, s, -w + .3, y < MID, r); p.at(q.a[0], 0, q.a[2], ux, uz); } else p.lamp(s, y + 5, 0, 5, y < MID); } else p.lamp(s, y + (q.kind ? 3 : -1.4), w + .3, 1.6, y < MID); }
  if (q.kind === 1 && lod > 1) { p.mat('plain', 'rust', COL.graphite, { wear: .7 }); for (const t of [-1, 1]) p.railTo([0, Q(0), (w - .1) * t], [L, Q(L), (w - .1) * t], lod > 2 ? 2.4 : 9, 1.15); if (lod > 2) for (let i = 0; i < L / 22; i++) { const s = r() * L; p.at(q.a[0], 0, q.a[2], ux, uz); person(p, s, Q(s), (r() - .5) * w * 1.5, r); } }
}
/** 斜拉索 */
function stays(p: Pen, x: number, y: number, z: number, q: Span, from: number, to: number, n: number) { const m = p.m; p.at(0, 0, 0); p.mat('plain', 'concrete', COL.graphite, { wear: .3 }); for (let i = 1; i <= n; i++) { const k = mix(from, to, i / n); m.bar([x, y - i * 2.2, z], [mix(q.a[0], q.b[0], k), mix(q.a[1], q.b[1], k) + .4, mix(q.a[2], q.b[2], k)], .28); } }

// ───────── 竖井塔 ─────────
export const TOWERS: { x: number; side: number; top: number }[] = [{ x: 1290, side: -1, top: 722 }, { x: 2050, side: 1, top: 748 }, { x: 2880, side: -1, top: 736 }, { x: 3690, side: 1, top: 718 }, { x: 4560, side: -1, top: 700 }];
const TA = 290, edge = (k: number) => tierA(k) + 1;
/** 每座塔接出去的桥：自己这侧三条，对岸两条，斜着错开 */
export const links = (t: typeof TOWERS[number], i: number): Span[] => { const z = TA * t.side, s = t.side, d = i % 2 ? 1 : -1; return [
  { a: [t.x, tierY(5) + .3, z + 13 * s], b: [t.x + 34 * d, tierY(5) + .3, edge(5) * s], kind: 0, w: 6 }, { a: [t.x, tierY(10) + .3, z + 13 * s], b: [t.x - 60 * d, tierY(10) + .3, edge(10) * s], kind: 1, w: 9 }, { a: [t.x, tierY(15) + .3, z + 13 * s], b: [t.x + 90 * d, tierY(15) + .3, edge(15) * s], kind: 0, w: 6.4 },
  { a: [t.x, tierY(3) + .3, z - 13 * s], b: [t.x + 230 * d, tierY(3) + .3, -edge(3) * s], kind: 1, w: 12 }, { a: [t.x, tierY(8) + .3, z - 13 * s], b: [t.x - 260 * d, tierY(8) + .3, -edge(8) * s], kind: 0, w: 7 }, ...(i % 2 ? [{ a: [t.x, tierY(13) + .3, z - 13 * s] as C3, b: [t.x + 120 * d, tierY(13) + .3, -edge(13) * s] as C3, kind: 0, w: 6.4 }] : [])]; };
export function tower(o: Out, i: number) {
  const t = TOWERS[i], p = new Pen(o), m = p.m, lod = o.lod, z = TA * t.side, R = 12, top = t.top, r = seeded('塔', i), c = blend(COL.concrete, COL.sand, .2, .8), steel = blend(COL.graphite, COL.alloy, .35); p.at(t.x, 0, z);
  // 四角混凝土筒，中间是四条电梯井道，每隔几层一道环梁
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.mat('bigwall', 'concrete_worn', c, { seed: i * 5, wear: .85 }); const s = a * (R - 2.6), q = b * (R - 2.6); m.box(s, Y0 - 1, q, 3, top, 3, { ao: .7 }); }
  p.mat('curtain', 'concrete', blend(COL.graphite, COL.alloy, .3), { seed: i, wear: .75, lit: .4 }); m.box(0, Y0, 0, R - 3.4, top - 6, R - 3.4, { top: false }); p.mat('metal', 'rust', steel, { wear: .8, seed: i }); for (let y = Y0 + 26; y < top; y += lod ? 26 : 78) m.box(0, y - 1.2, 0, R + .9, y + .6, R + .9, { bottom: true });
  // 顶部机房、绞车、避雷针、障碍灯
  p.mat('plant', 'concrete_panel', c, { seed: 77, wear: .7, lit: .8 }); p.block(-R - 3, R + 3, -R - 3, R + 3, top, top + 13, { floor: true }); p.mat('roof', 'gravel', COL.concrete, { wear: .8 }); p.top(-R - 3, R + 3, -R - 3, R + 3, top + 13); p.mat('metal', 'rust', steel, { wear: .7 }); m.bar([4, top + 13, 4], [4, top + 44, 4], .9); m.bar([-6, top + 13, -5], [-6, top + 29, -5], .6); p.mat('glow', 'concrete', COL.hazard, { lit: 1, green: 1, seed: i * 50 }); m.box(4, top + 44, 4, .5, top + 45, .5);
  if (lod) { for (const q of links(t, i)) { const y = q.a[1], s = q.b[2] - q.a[2] > 0 ? 1 : -1; p.mat('plain', 'concrete_worn', c, { wear: .8 }); m.box(0, y - 1.6, s * (R + 2), 8, y - .05, 5, { bottom: true }); if (Math.abs(q.b[2] - q.a[2]) > 200) stays(p, t.x, top - 4, z + s * R, q, .06, Math.abs(q.b[2] - q.a[2]) > 500 ? .56 : .82, lod > 1 ? 9 : 6); p.at(t.x, 0, z); } for (let y = Y0 + 40; y < top - 20; y += 52) p.lamp(R + 1, y, R + 1, 2.4, y < MID); }
  if (lod > 1) { for (let k = 0; k < 4; k++) { const y = Y0 + 20 + r() * (top - Y0 - 60), f = k * Math.PI / 2, s = Math.round(Math.cos(f)) * (R + 1.8), q = Math.round(Math.sin(f)) * (R + 1.8); p.mat('shop', 'corrugated', blend(COL.sand, COL.concrete, .4), { wear: .6, lit: 1, seed: k * 9 }); m.box(s, y, q, 2.2, y + 4.4, 2.2, { bottom: true }); p.mat('plain', 'rust', COL.graphite); m.bar([s, y + 4.4, q], [s, top, q], .1); } }
}
// ───────── 斜坡缆车 ─────────
export function lift(o: Out, side: number, x: number) {
  const p = new Pen(o), m = p.m, lod = o.lod, s = side * x, a0 = A0 - 16, y0 = Y0 + 9, k = TH / TW, Y = (a: number) => y0 + 12 + (a - A0) * k, a1 = tierA(TN) + 6, r = seeded('缆车', side, x), steel = blend(COL.graphite, COL.rust, .35), w = 6.4; p.at(0, 0, 0, side, 0); const N = Math.hypot(1, k), nrm = [0, 1 / N, -k / N];
  p.mat('plain', 'concrete_worn', blend(COL.concrete, COL.graphite, .3), { wear: .85 }); m.quad([[s - w, Y(a0), a0], [s + w, Y(a0), a0], [s + w, Y(a1), a1], [s - w, Y(a1), a1]], nrm, [[0, 0], [w * 2, 0], [w * 2, 760], [0, 760]]); p.mat('metal', 'rust', steel, { wear: .85, seed: 4 }); m.quad([[s - w, Y(a0) - 1.4, a0], [s + w, Y(a0) - 1.4, a0], [s + w, Y(a1) - 1.4, a1], [s - w, Y(a1) - 1.4, a1]], nrm.map(v => -v), [[0, 0], [w * 2, 0], [w * 2, 760], [0, 760]], .5); for (const t of [-1, 1]) m.quad([[s + w * t, Y(a0) - 1.4, a0], [s + w * t, Y(a1) - 1.4, a1], [s + w * t, Y(a1) + .3, a1], [s + w * t, Y(a0) + .3, a0]], [t, 0, 0], [[0, 0], [760, 0], [760, 1.7], [0, 1.7]], .8);
  for (let q = 1; q <= TN; q += lod ? 1 : 3) { const a = tierA(q) + 1.5; m.box(s, tierY(q) - 1, a, w * .8, Y(a) - 1.4, .9); }
  if (lod) for (const t of [-4.6, -1.8, 1.8, 4.6]) m.bar([s + t, Y(a0) + .2, a0], [s + t, Y(a1) + .2, a1], .22);
  // 站台：起点、第 6、12 级、终点；轿厢
  for (const q of [0, 6, 12, 18]) { const a = q ? tierA(q) + 12 : a0 - 7, y = q ? Y(a) : Y0; p.mat('plant', 'concrete_panel', blend(COL.concrete, COL.sand, .3, .85), { seed: q * 3 + 1, wear: .75, lit: 1 }); for (const t of [-1, 1]) p.block(s + t * 10.2 - 3, s + t * 10.2 + 3, a - 9, a + 9, q ? tierY(q) : Y0, y + 9.5); p.mat('metal', 'corrugated', blend(COL.alloy, COL.rust, .3), { wear: .8 }); m.box(s, y + 9.5, a, 13.8, y + 11, 10, { bottom: true }); p.lamp(s, y + 8.6, a - 8, 3, y < MID, lod > 1 ? 10 : 0, 8.5); }
  for (const [t, f] of [[-3.2, .2 + r() * .3], [3.2, .55 + r() * .3]]) { const a = mix(a0, a1, f), y = Y(a) + .5; p.mat('shop', 'corrugated', blend(COL.sand, COL.concrete, .3), { seed: 40, wear: .6, lit: 1 }); m.box(s + t, y + 2.2, a, 2.1, y + 6.2, 4.6, { bottom: true }); p.mat('metal', 'rust', steel); m.box(s + t, y, a, 2.3, y + 2.2, 4.2); }
}
// ───────── 悬在深渊上的换乘台（起源城标注处）和下层平台 ─────────
export const HUB = { x: 2500, y: 236, r: 44 }, ISLE = { x: 2000, y: 148, r: 58 };
export const CROSS: Span[] = [
  ...[780, 1480, 3080, 3900, 4760].map((x, i): Span => ({ a: [x, Y0 + .4, -134], b: [x + (i % 2 ? 18 : -14), Y0 + .4, 134], kind: 1, w: 15 })),
  { a: [HUB.x, HUB.y, HUB.r - 3], b: [HUB.x + 70, tierY(1) + .3, edge(1)], kind: 1, w: 12 }, { a: [HUB.x, HUB.y, -HUB.r + 3], b: [HUB.x - 60, tierY(1) + .3, -edge(1)], kind: 1, w: 12 }, { a: [HUB.x - HUB.r + 4, HUB.y, 12], b: [HUB.x - 190, Y0 + .4, 150], kind: 0, w: 6 }, { a: [HUB.x + HUB.r - 4, HUB.y, -12], b: [HUB.x + 210, Y0 + .4, -150], kind: 0, w: 6 },
  { a: [ISLE.x, ISLE.y, 50], b: [ISLE.x + 30, 132, 128], kind: 1, w: 9 }, { a: [ISLE.x, ISLE.y, -50], b: [ISLE.x - 24, 132, -128], kind: 1, w: 9 },
  ...[[1240, 186, 0], [1620, 105, 2], [1780, 24, 0], [2230, 78, 0], [2360, -3, 2], [2690, 132, 0], [2960, 51, 0], [3260, 159, 2]].map(([x, y, k]): Span => ({ a: [x, y, -128], b: [x + 26, y, 128], kind: k, w: k ? 7 : 5.5 })),
];
export function hub(o: Out) {
  const p = new Pen(o), m = p.m, lod = o.lod, { x, y, r: R } = HUB, n = lod ? 28 : 14, c = blend(COL.concrete, COL.sand, .2, .82), steel = blend(COL.graphite, COL.alloy, .3); p.at(x, y, 0);
  p.mat('metal', 'concrete_worn', c, { seed: 8, wear: .85 }); m.tube(0, -13, 0, R * .45, -3, R, n, false); m.tube(0, -3, 0, R, 0, R, n, false); p.mat('plain', 'concrete_worn', blend(c, COL.graphite, .2), { wear: .85 }); m.tube(0, -13.1, 0, .05, -13, R * .45, n, false); m.cap(Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28318) * R, Math.sin(i / n * 6.28318) * R] as [number, number]), 0);
  p.mat('office', 'concrete_panel', c, { seed: 21, wear: .65, lit: .9 }); m.tube(0, 0, 0, 19, 15.6, 19, n, false); p.mat('metal', 'corrugated', blend(COL.alloy, COL.concrete, .3), { seed: 5, wear: .7 }); m.tube(0, 15.6, 0, 24, 17.4, 22, n); m.tube(0, 17.4, 0, 9, 27, 7, 12); p.mat('metal', 'rust', steel, { wear: .7 }); m.bar([0, 27, 0], [0, 58, 0], 1); p.mat('glow', 'concrete', COL.hazard, { lit: 1, green: 1, seed: 90 }); m.box(0, 58, 0, .5, 59, .5);
  if (lod) { p.mat('plain', 'concrete', COL.graphite, { wear: .4 }); for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * 6.28318, z = Math.sin(a), q = Math.cos(a), w = 133 * Math.sign(z); m.bar([q * R * .96, -1, z * R * .96], [q * R * 2.6, Y0 - y - 3, w], .42); } }
  if (lod > 1) { p.mat('plain', 'rust', COL.graphite); for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, q = Math.abs(Math.cos((a + b) / 2)), z = Math.abs(Math.sin((a + b) / 2)); if (z > .97 || q > .94) continue; p.railTo([Math.cos(a) * (R - .4), 0, Math.sin(a) * (R - .4)], [Math.cos(b) * (R - .4), 0, Math.sin(b) * (R - .4)], 2.6); } const r = seeded('换乘台'); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28318; p.lamp(Math.cos(a) * 25, 6, Math.sin(a) * 25, 2.4, true, 9, 5.9); m.bar([Math.cos(a) * 25, 0, Math.sin(a) * 25], [Math.cos(a) * 25, 6, Math.sin(a) * 25], .16); } if (lod > 2) for (let i = 0; i < 34; i++) { const a = r() * 6.28, q = 21 + r() * 21; person(p, Math.cos(a) * q, 0, Math.sin(a) * q, r); } } else p.lamp(0, 18, 0, 20, true);
}
export function isle(o: Out) {
  const p = new Pen(o), m = p.m, lod = o.lod, { x, y } = ISLE, r = seeded('下层平台'), c = blend(COL.concrete, COL.graphite, .15, .85); p.at(x, y, 0); p.mat('metal', 'concrete_worn', c, { seed: 4, wear: .9 }); m.box(0, -9, 0, 58, 0, 48, { bottom: true, ao: .6 }); p.mat('plain', 'rust', blend(COL.graphite, COL.rust, .4), { wear: .85 });
  for (const s of [-54, -18, 18, 54]) for (const t of [-1, 1]) { m.bar([s, -8, 47 * t], [s * 1.25, 60, 132 * t], .8); m.bar([s, -9, 44 * t], [s * 1.1, -58, 131 * t], 1.1); }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { if (r() < .12) continue; const s = -52 + i * 21.5, t = -43 + j * 22, w = 12 + r() * 6, d = 12 + r() * 6, h = 6 + Math.floor(r() * 9) * 3; p.mat(pick(r, ['slumflat', 'flat', 'plant', 'office']), pick(r, ['concrete', 'concrete_worn', 'concrete_panel']), blend(COL.concrete, COL.sand, r() * .5, .7 + r() * .3), { seed: r() * 255, wear: .8, lit: 1 }); p.block(s, s + w, t, t + d, 0, h); p.mat('roof', 'concrete_worn', c, { wear: .8 }); p.top(s, s + w, t, t + d, h); if (lod > 1) { p.mat('metal', 'rust', COL.alloy, { wear: .8 }); m.box(s + w * .4, h, t + d * .5, 1.6, h + 1.8, 1.2); } if (lod) p.lamp(s + w + 1, 4, t + d + 1.2, 2.6, true, 9, 3.9); }
}
void clamp; void CITY; void GATE; void abyss; void LIFTS;
