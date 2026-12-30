// 太空电梯天上那一半的模型：升降舱、同步轨道上的圆环、接舱的悬臂、近地轨道防御平台、新纪元 3 年长出来的空间舱群。在 Worker 里生成。
// 写到的：棱柱状的升降舱（1074）；垂直于地面的钢铁圆环，内侧两条折叠的悬臂（1023）；五百米见方、中间厚五十米、四块板拼成、五十门电磁炮、舰桥有落地窗、有对接用的连接模块（1020–1022）；
// 银白色的空间舱沿轨道铺开十几公里，像一枚蒲公英，有合金熔炼车间、自动化生产单元、实验室和住人的舱，大多没有配重杆（1074）。其余的尺寸和零件是推测。
import { mix, rng } from '../shared/noise.ts';
import { Mesh } from '../scenes/city/mesh.ts';
import { C as MC, mx } from '../scenes/city/pal.ts';
import type { RGB } from '../scenes/city/city.ts';
import type { P } from '../scenes/city/poly.ts';
import { face } from '../scenes/city/north/kit.ts';
import { PARTS as YARD, hull, partX, station, vessel, type Brush, type Era, type Glow, type Tone as Coat } from './lagrange.ts';

const WHITE = mx(MC.ceramic, MC.alloy, .16, .98), PALE = mx(MC.ceramic, MC.alloy, .4, .92), GREY = mx(MC.alloy, MC.ceramic, .2, .86), DARK = mx(MC.graphite, MC.alloy, .34, .7), DEEP = mx(MC.graphite, MC.asphalt, .5, .45), CELL = mx(MC.vaultBlue, MC.graphite, .62, .5);
const HULL = [WHITE, PALE, mx(MC.ceramic, MC.alloy, .28, .95), GREY], WARM: RGB = [1, .84, .6], COOL: RGB = [.72, .88, 1], RED: RGB = [1, .2, .12];
type Tone = 'hull' | 'dark' | 'deep';
const paint = (m: Mesh, t: Tone, i = 0, wear = .14) => m.mat(t === 'hull' ? 'armor' : 'metal', t === 'hull' ? 'concrete_panel' : 'concrete', t === 'hull' ? HULL[i & 3] : t === 'dark' ? DARK : DEEP, { seed: i * 13 & 255, wear, soot: .04 });
/** 舷窗：白天也亮着一点，天上没有真正的白天 */
const pane = (m: Mesh, c: RGB = WARM, k = .5) => m.mat('seam', 'concrete', c, { lit: k, soot: .6 });
const lampAt = (m: Mesh, s: number, y: number, t: number, c: RGB = COOL, r = .7) => { m.mat('glow', 'concrete', c, { lit: .9 }); m.box(s, y - r, t, r, y + r, r, { bottom: true }); };
/** 八棱的舱段：沿 s 方向，从 a 到 b，外接半径 r */
function can(m: Mesh, a: number, b: number, y: number, t: number, r0: number, r1: number, n = 8, ends = true): void {
  const at = (s: number, r: number, k: number) => { const q = (k + .5) / n * Math.PI * 2; return [s, y + Math.cos(q) * r, t + Math.sin(q) * r]; }; for (let k = 0; k < n; k++) { const q = (k + 1) / n * Math.PI * 2, d = (r0 - r1) / (b - a), v = [d, Math.cos(q), Math.sin(q)], l = Math.hypot(...v); face(m, [at(a, r0, k), at(b, r1, k), at(b, r1, k + 1), at(a, r0, k + 1)], v.map(e => e / l)); }
  if (ends) for (const [s, r, e] of [[a, r0, -1], [b, r1, 1]]) face(m, Array.from({ length: n }, (_, k) => at(s, r, k)), [e, 0, 0]);
}
/** 桁架：四根弦杆加斜撑 */
function truss(m: Mesh, p: number[], q: number[], w: number, lod: number): void {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), u = d.map(v => v / L), a = Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0], e = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]], l = Math.hypot(...e), x = e.map(v => v / l), y = [x[1] * u[2] - x[2] * u[1], x[2] * u[0] - x[0] * u[2], x[0] * u[1] - x[1] * u[0]], at = (s: number, i: number, j: number) => p.map((v, k) => v + u[k] * s + (x[k] * i + y[k] * j) * w / 2);
  const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [i, j] of C4) m.bar(at(0, i, j), at(L, i, j), w * .14); if (lod < 1) return; const n = Math.max(1, Math.round(L / (w * (lod > 1 ? 1.5 : 3)))); for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) { const [i, j] = C4[c], [g, h] = C4[(c + 1) % 4]; m.bar(at(L * k / n, i, j), at(L * (k + 1) / n, g, h), w * .08); if (lod > 1) m.bar(at(L * k / n, i, j), at(L * k / n, g, h), w * .08); }
}
/** 平板翼：太阳能板（深蓝）或散热板（白），从 (s,y,t) 沿 dir 伸出去 */
function wing(m: Mesh, o: number[], dir: number[], side: number[], L: number, W: number, solar: boolean, lod: number): void {
  const n = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]], at = (a: number, b: number, h: number) => o.map((v, k) => v + dir[k] * a + side[k] * b + n[k] * h), N = lod > 0 ? Math.max(1, Math.round(L / (W * .55))) : 1;
  paint(m, 'dark'); m.bar(at(0, 0, 0), at(L, 0, 0), W * .03, W * .03); for (let i = 0; i < N; i++) for (const e of [-1, 1]) { const a = L * (i + .06) / N, b = L * (i + .94) / N, c = e * W * .04, d = e * W * .5; m.mat(solar ? 'pane' : 'armor', 'concrete_panel', solar ? CELL : WHITE, { seed: i * 7, wear: .05, lit: 0 }); for (const h of [.18, -.18]) face(m, [at(a, c, h), at(b, c, h), at(b, d, h), at(a, d, h)], n.map(v => v * Math.sign(h))); if (lod > 1) { paint(m, 'hull', 1); m.bar(at(a, d, 0), at(b, d, 0), .5); m.bar(at(a, c, 0), at(a, d, 0), .5); m.bar(at(b, c, 0), at(b, d, 0), .5); } }
}

/** 升降舱：六棱柱，高 48 米，对边 22 米。舱底在 y=0，东西两面有舱门。 */
export function cabinModel(lod: number): Mesh {
  const m = new Mesh(0, 0), hex = (r: number): P[] => Array.from({ length: 6 }, (_, k) => { const a = (k + .5) * Math.PI / 3; return [Math.cos(a) * r, Math.sin(a) * r]; }), R0 = 12.7, side = (k: number, f: (w: number) => void) => { const a = k * Math.PI / 3, back = m.sub(Math.cos(a) * 11, 0, Math.sin(a) * 11, Math.sin(a), -Math.cos(a)); f(R0 / 2); back(); }; m.frame(0, 0, 0); m.aoLo = .8;
  // 主体：两头收口的驱动环，中间是舱身
  paint(m, 'dark'); m.loft(hex(7.4), hex(11.4), 0, 3.4, { flat: true }); m.loft(hex(11.4), hex(11.4), 3.4, 44.6, { flat: true }); m.loft(hex(11.4), hex(7), 44.6, 48, { flat: true }); m.cap(hex(7), 48); face(m, hex(7.4).map(q => [q[0], 0, q[1]]), [0, -1, 0]);
  for (const [y, h] of [[3.4, 4.2], [40.4, 4.2]]) { paint(m, 'hull', 3, .2); m.loft(hex(12.2), hex(R0), y, y + .5, { flat: true }); m.loft(hex(R0), hex(R0), y + .5, y + h - .5, { flat: true }); m.loft(hex(R0), hex(12.2), y + h - .5, y + h, { flat: true }); m.cap(hex(12.2), y + h); }
  // 底部和顶部的引力牵引面
  m.mat('seam', 'concrete', COOL, { lit: .95 }); face(m, hex(6).map(q => [q[0], -.06, q[1]]), [0, -1, 0]); m.cap(hex(5.4), 48.05); for (const y of [5.3, 42.3]) { const a = hex(R0 + .06); m.loft(a, a, y, y + .5, { flat: true }); }
  for (let k = 0; k < 6; k++) side(k, w => { const door = k % 3 === 0, r = rng(k * 71 + 5); /* 局部：s 沿面宽，t 朝外 */
    const slab = (s0: number, s1: number, y0: number, y1: number, d: number, i: number) => { paint(m, 'hull', i); const e = .28; face(m, [[s0 + e, y0 + e, d], [s1 - e, y0 + e, d], [s1 - e, y1 - e, d], [s0 + e, y1 - e, d]], [0, 0, 1]); for (const [a, b, n] of [[[s0, y0], [s1, y0], [0, -.7, .7]], [[s1, y0], [s1, y1], [.7, 0, .7]], [[s1, y1], [s0, y1], [0, .7, .7]], [[s0, y1], [s0, y0], [-.7, 0, .7]]] as [number[], number[], number[]][]) { const g = (q: number[]) => [q[0] + (q[0] === s0 ? e : -e), q[1] + (q[1] === y0 ? e : -e), d]; face(m, [[a[0], a[1], -.1], [b[0], b[1], -.1], g(b), g(a)], n); } };
    // 货舱段：竖肋和大面板；住人段：两层落地窗
    if (lod < 1) { slab(-w + .5, w - .5, 8.2, 24, .5, k); pane(m); m.box(0, 26, .3, w - 1, 38.5, .2); return; }
    const n = 3; for (let i = 0; i < n; i++) { const a = -w + .7 + (2 * w - 1.4) * i / n, b = -w + .7 + (2 * w - 1.4) * (i + 1) / n; if (door && i === 1) continue; slab(a + .08, b - .08, 8.2, 15.4, .5 + r() * .25, k + i); slab(a + .08, b - .08, 15.7, 22.6, .5 + r() * .25, k + i + 1); }
    for (const [y, h] of [[25.2, 3.2], [29.6, 3.2], [34.2, 4.6]]) { if (door && y < 27) continue; paint(m, 'deep'); m.box(0, y - .35, .2, w - .6, y - .05, .5, { bottom: true }); m.box(0, y + h + .05, .2, w - .6, y + h + .35, .5, { bottom: true }); const N = lod > 1 ? 5 : 3; for (let i = 0; i < N; i++) { const a = -w + .9 + (2 * w - 1.8) * i / N, b = a + (2 * w - 1.8) / N; pane(m, y > 34 ? COOL : WARM, .38 + r() * .3); face(m, [[a + .1, y, .22], [b - .1, y, .22], [b - .1, y + h, .22], [a + .1, y + h, .22]], [0, 0, 1]); if (lod > 1) { paint(m, 'hull', 0); m.box(a, y, .3, .09, y + h, .22); } } }
    if (door) { /* 对接口：方框、双开门、四个卡爪 */ paint(m, 'hull', 0); for (const e of [-1, 1]) m.box(e * 2.9, 18, .9, .5, 27, .9, { bottom: true }); m.box(0, 18, .9, 3.4, 18.8, .9, { bottom: true }); m.box(0, 26.4, .9, 3.4, 27.2, .9, { bottom: true }); paint(m, 'dark'); m.box(-1.2, 18.8, .3, 1.15, 26.4, .3); m.box(1.2, 18.8, .3, 1.15, 26.4, .3); pane(m, WARM, .7); m.box(0, 26.0, .75, 2.2, 26.3, .12); for (const [a, y] of [[-3.8, 20], [3.8, 20], [-3.8, 25], [3.8, 25]]) { paint(m, 'dark'); m.box(a, y - .6, 1.1, .4, y + .6, 1.1, { bottom: true }); } }
    if (lod > 1) { /* 舱外的小件：检修把手、姿态喷口、编号牌 */ paint(m, 'deep'); for (let i = 0; i < 3; i++) { const s = (r() - .5) * w * 1.3, y = 9.4 + r() * 11; if (door && Math.abs(s) < 4) continue; m.box(s, y, .9, .5, y + .7, .3, { bottom: true }); } m.mat('metal', 'concrete', mx(MC.hazard, MC.rust, .25, .95), { wear: .1 }); m.box(0, 39.2, .35, w - .7, 39.5, .15); } });
  // 六条棱上的导向器：上中下各一组，扣着看不见的轨
  for (let k = 0; k < 6; k++) { const a = (k + .5) * Math.PI / 3, back = m.sub(Math.cos(a) * 12.2, 0, Math.sin(a) * 12.2, Math.sin(a), -Math.cos(a)); paint(m, 'hull', 2); m.box(0, 7.8, 0, .55, 40.2, .7); if (lod > 0) for (const y of [10, 23, 35]) { paint(m, 'dark'); m.box(0, y, .9, .9, y + 3.4, .8, { bottom: true }); m.mat('seam', 'concrete', COOL, { lit: .85 }); m.box(0, y + .5, 1.75, .25, y + 2.9, .08); } back(); }
  if (lod > 0) { for (const [x, y, z] of [[0, 49.6, 0], [0, -1.2, 0]]) lampAt(m, x, y, z, RED, .35); paint(m, 'dark'); for (const [x, z, h] of [[3, 2, 5], [-2.5, 3, 3.2]]) m.box(x, 48, z, .12, 48 + h, .12); }
  return m;
}

export const RING = 600, /** 悬臂根部离环心 */ ROOT = 548, /** 每一节悬臂多长 */ ARM = 270;
/** 环的横截面：r 是离环的中心线多远（正数朝外），z 是厚度方向 */
const SECT: [number, number][] = [[-30, -26], [-30, 26], [-16, 46], [18, 46], [32, 30], [32, -30], [18, -46], [-16, -46]], SEG = 36;
/** 圆环：直径 1.2 公里，竖着立在轨道上，环面朝南北 */
export function ringModel(lod: number): Mesh {
  const m = new Mesh(0, 0), dA = Math.PI * 2 / SEG; m.aoLo = .75; const at = (a: number, r: number, z: number) => [Math.sin(a) * (RING + r), Math.cos(a) * (RING + r), z];
  const local = (a: number, f: () => void) => { m.axes([Math.sin(a) * RING, Math.cos(a) * RING, 0], [Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]); f(); m.frame(0, 0, 0); }; m.frame(0, 0, 0);
  for (let k = 0; k < SEG; k++) { const a0 = k * dA, r = rng(k * 977 + 11), node = k % 9 === 0, sub = lod > 0 ? 2 : 1;
    for (let j = 0; j < sub; j++) for (let i = 0; i < 8; i++) { const [p, q] = [SECT[i], SECT[(i + 1) % 8]], b0 = a0 + dA * j / sub, b1 = a0 + dA * (j + 1) / sub, mid = (b0 + b1) / 2, nr = (q[1] - p[1]), nz = -(q[0] - p[0]), l = Math.hypot(nr, nz), n = [Math.sin(mid) * -nr / l, Math.cos(mid) * -nr / l, -nz / l]; // 截面按顺时针给，法线朝外
      const c = [(at(mid, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)), at(mid, 0, 0)], out = n[0] * (c[0][0] - c[1][0]) + n[1] * (c[0][1] - c[1][1]) + n[2] * (c[0][2] - c[1][2]) > 0 ? n : n.map(v => -v); paint(m, i === 0 ? 'dark' : 'hull', k + i + j * 3); face(m, [at(b0, p[0], p[1]), at(b1, p[0], p[1]), at(b1, q[0], q[1]), at(b0, q[0], q[1])], out); }
    // 段与段之间的加强箍，节点处更粗
    const rib = (a: number, w: number, d: number, t: Tone, i: number) => { paint(m, t, i); for (let e = 0; e < 8; e++) { const p = SECT[e], q = SECT[(e + 1) % 8], g = (v: [number, number], s: number): number[] => { const c = Math.cos(a), u = Math.sin(a), R1 = RING + v[0] * (1 + d / 34); return [u * R1 + c * s, c * R1 - u * s, v[1] * (1 + d / 46)]; }, mr = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; face(m, [g(p, -w), g(p, w), g(q, w), g(q, -w)], norm3([Math.sin(a) * mr / 32, Math.cos(a) * mr / 32, mz / 46])); for (const s of [-1, 1]) { const h = (v: [number, number]): number[] => at(a, v[0], v[1]).map((x, n) => x + [Math.cos(a), -Math.sin(a), 0][n] * w * s); face(m, [g(p, w * s), g(q, w * s), h(q), h(p)], [Math.cos(a) * s, -Math.sin(a) * s, 0]); } } }; rib(a0, node ? 9 : 2.6, node ? 7 : 3.2, node ? 'hull' : 'dark', k);
    if (lod < 1) { local(a0 + dA / 2, () => { pane(m, WARM, .5); m.flat(-40, -20, 40, 20, -30.6, 1, true); }); continue; }
    const kind = node ? 'port' : (['window', 'dock', 'rad', 'window', 'tank', 'window', 'rad', 'dock'] as const)[k * 5 % 8]; local(a0 + dA / 2, () => { /* s 顺着环，y 朝外，t 是厚度方向 */ const L = 44;
      // 内侧：朝着环心的落地窗长廊，两排
      for (const t of [-15, 0, 15]) { paint(m, 'hull', k + t); m.box(0, -31.6, t + 7.4, L, -30, .7, { bottom: true }); for (let i = 0; i < (lod > 1 ? 11 : 5); i++) { const N = lod > 1 ? 11 : 5, s = -L + 2 * L * (i + .5) / N; if (r() < .14) continue; pane(m, r() < .7 ? WARM : COOL, .3 + r() * .45); m.flat(s - L / N * .84, t - 6, s + L / N * .84, t + 6, -30.15, 1, true); if (lod > 1) { paint(m, 'deep'); m.box(s + L / N, -30.9, t, .4, -30, 6.4, { bottom: true }); } } }
      // 两侧斜面和侧面：装甲板、一排排舷窗、检修槽
      for (const e of [-1, 1]) { const N = lod > 1 ? 6 : 3; for (let i = 0; i < N; i++) { const s = -L + 2 * L * (i + .5) / N, w = L / N - .8, h = 9 + r() * 6, y = -13 + r() * 6; paint(m, 'hull', i + k, .1); m.box(s, y, e * 46.4, w, y + h, .9, { bottom: true }); if (r() < .6) { pane(m, WARM, .35 + r() * .35); const n = lod > 1 ? 5 : 2; for (let j = 0; j < n; j++) m.box(s - w + w * 2 * (j + .5) / n, y + h + 2.2, e * 46.05, w / n * .55, y + h + 4.4, .12, { bottom: true }); } if (lod > 1 && r() < .5) { paint(m, 'dark'); m.box(s, y - 5, e * 46.2, w * .7, y - 1.6, .8, { bottom: true }); } } }
      // 外侧：管线
      paint(m, 'dark'); for (const t of [-19, -13, 14, 20]) m.box(0, 32, t, L, 33.6 + (t & 1), 1.1); if (lod > 1) for (let i = 0; i < 8; i++) { paint(m, i & 1 ? 'deep' : 'hull', i); const s = (r() - .5) * 80, t = (r() - .5) * 34, h = 1.5 + r() * 5; m.box(s, 32, t, 2 + r() * 5, 32 + h, 1.5 + r() * 4); }
      if (kind === 'dock') for (const e of k & 1 ? [-1, 1] : [1]) { /* 外伸的对接臂：运输船靠在这里 */ m.axes([Math.sin(a0 + dA / 2) * (RING + 2), Math.cos(a0 + dA / 2) * (RING + 2), 46 * -e], [0, 0, -e], [Math.sin(a0 + dA / 2), Math.cos(a0 + dA / 2), 0], [Math.cos(a0 + dA / 2) * e, -Math.sin(a0 + dA / 2) * e, 0]); paint(m, 'hull', 1); can(m, 0, 26, 0, 0, 12, 9); paint(m, 'dark'); can(m, 26, 34, 0, 0, 7.4, 7.4); paint(m, 'hull', 0); can(m, 34, 38, 0, 0, 9.4, 9.4); m.mat('seam', 'concrete', COOL, { lit: .8 }); can(m, 38, 38.4, 0, 0, 7.6, 7.6); if (r() < .75) hauler(m, 40, lod, k); lampAt(m, 36, 10.4, 0, k & 1 ? RED : COOL, .6); }
      else if (kind === 'rad') for (const e of [-1, 1]) wing(m, [e * 21, 33, 0], [0, 1, 0], [0, 0, 1], 74, 62, false, lod);
      else if (kind === 'tank') for (const s of [-26, 0, 26]) { paint(m, 'dark'); m.box(s, 32, 0, 2, 36, 22); paint(m, 'hull', 0, .08); m.sub(s, 47, 0, 0, 1); can(m, -24, 24, 0, 0, 10.6, 10.6, 10); can(m, 24, 30, 0, 0, 10.6, 5, 10); can(m, -30, -24, 0, 0, 5, 10.6, 10); m.axes([Math.sin(a0 + dA / 2) * RING, Math.cos(a0 + dA / 2) * RING, 0], [Math.cos(a0 + dA / 2), -Math.sin(a0 + dA / 2), 0], [Math.sin(a0 + dA / 2), Math.cos(a0 + dA / 2), 0], [0, 0, 1]); }
      else if (kind === 'port') { /* 四个节点：外伸的太阳翼和通信塔 */ paint(m, 'hull', 0); m.box(0, 32, 0, 30, 52, 26); m.box(0, 52, 0, 20, 66, 18); pane(m, WARM, .6); for (const e of [-1, 1]) { m.box(0, 56, e * 18.1, 17, 58.4, .1, { bottom: true }); m.box(0, 61, e * 18.1, 17, 63, .1, { bottom: true }); } paint(m, 'dark'); m.box(0, 66, 0, 3, 96, 3); for (const e of [-1, 1]) wing(m, [0, 84, e * 6], [0, 0, e], [1, 0, 0], 210, 54, true, lod); lampAt(m, 0, 98, 0, RED, 1.2); } });
  }
  // 悬臂根部：东西两侧各一座枢轴座
  for (const e of [-1, 1]) { m.axes([e * (RING - 30), 0, 0], [-e, 0, 0], [0, 1, 0], [0, 0, -e]); paint(m, 'hull', 0); m.loft([[0, -26], [14, -18], [14, 18], [0, 26]] as P[], [[0, -26], [14, -18], [14, 18], [0, 26]] as P[], -34, 34); m.cap([[0, -26], [14, -18], [14, 18], [0, 26]] as P[], 34); paint(m, 'dark'); for (const t of [-11, 11]) m.box(18, -11, t, 9, 11, 3, { bottom: true }); m.mat('metal', 'concrete', mx(MC.hazard, MC.rust, .2, .95), { wear: .12 }); for (const y of [-30, 28]) m.box(14.1, y, 0, .3, y + 2, 17); lampAt(m, 16, 32, 0, COOL, 1); }
  m.frame(0, 0, 0); return m;
}
const norm3 = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map(e => e / l); };
/** 靠在对接口上的货运飞船，船头在 s0 */
function hauler(m: Mesh, s0: number, lod: number, seed: number): void {
  const L = 58 + seed % 3 * 14, N = lod > 1 ? 5 : 3; paint(m, 'hull', 0); can(m, s0, s0 + 9, 0, 0, 5, 8.6); can(m, s0 + 9, s0 + 18, 0, 0, 8.6, 8.6); pane(m, COOL, .7); m.box(s0 + 7, 7.6, 0, 1.6, 8.3, 3.6); for (let i = 0; i < N; i++) { const a = s0 + 20 + (L - 34) * i / N; paint(m, i & 1 ? 'hull' : 'dark', seed + i); m.box(a + (L - 34) / N / 2, -8.4, 0, (L - 34) / N / 2 - .7, 8.4, 8.4, { bottom: true }); } paint(m, 'dark'); m.box(s0 + L / 2, -2, 0, L / 2 - 6, 2, 2, { bottom: true }); paint(m, 'hull', 2); can(m, s0 + L - 14, s0 + L, 0, 0, 9.4, 8); m.mat('metal', 'concrete', DEEP, { wear: .3 }); for (const [y, t] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) can(m, s0 + L, s0 + L + 6, y, t, 1.8, 3.1, 8); }
/** 一节悬臂，从原点沿 +x 伸到 ARM。tip：头上带接舱的卡口 */
export function armModel(lod: number, tip: boolean): Mesh {
  const m = new Mesh(0, 0); m.frame(0, 0, 0); m.aoLo = .8; const z = tip ? 0 : 0, w = tip ? 9 : 12, x1 = tip ? ARM - 9 : ARM; paint(m, 'dark'); truss(m, [6, 0, z], [x1, 0, z], w, Math.min(2, lod + 1));
  // 走廊：桁架中间的一根方管，沿途有舷窗
  paint(m, 'hull', 1); m.box((6 + x1) / 2, -2.6, 0, (x1 - 6) / 2, 2.6, 2.6, { bottom: true }); pane(m, WARM, .6); const N = lod > 0 ? 30 : 8; for (let i = 0; i < N; i++) { const s = mix(12, x1 - 8, (i + .5) / N); for (const e of [-1, 1]) m.box(s, -.2, e * 2.64, (x1 - 20) / N * .3, 1.2, .06, { bottom: true }); } paint(m, 'hull', 0); for (let i = 1; i < 7; i++) m.box(mix(6, x1, i / 7), -w * .56, 0, 2, w * .56, w * .56, { bottom: true });
  // 关节
  for (const s of tip ? [0] : [0, ARM]) { paint(m, 'hull', 3); m.sub(s, 0, 0, 0, 1); can(m, -w * .8, w * .8, 0, 0, w * .82, w * .82, 12); m.mat('seam', 'concrete', COOL, { lit: .7 }); can(m, -w * .82, w * .82, 0, 0, w * .4, w * .4, 12); m.frame(0, 0, 0); }
  if (tip) { paint(m, 'hull', 0); m.loft([[ARM - 14, -4], [ARM - 3, -4.6], [ARM - 3, 4.6], [ARM - 14, 4]] as P[], [[ARM - 14, -4], [ARM - 3, -4.6], [ARM - 3, 4.6], [ARM - 14, 4]] as P[], -5.4, 5.4); m.cap([[ARM - 14, -4], [ARM - 3, -4.6], [ARM - 3, 4.6], [ARM - 14, 4]] as P[], 5.4); m.flat(ARM - 14, -4, ARM - 3, 4, -5.4, 1, true); paint(m, 'dark'); for (const y of [-4.6, 4.6]) for (const t of [-4, 4]) m.box(ARM - 1.5, y - .7, t, 1.8, y + .7, .7, { bottom: true }); pane(m, WARM, .9); m.box(ARM - 2.9, -3.6, 0, .1, 3.6, 2.4, { bottom: true }); lampAt(m, ARM - 6, 6.4, 0, COOL, .6); }
  return m;
}

/** 近地轨道防御平台：y 朝外（背对地心）。五百米见方，中间厚五十米，四块板拼成，五十门电磁炮 */
export function platformModel(lod: number): Mesh {
  const m = new Mesh(0, 0); m.aoLo = .7; m.frame(0, 0, 0); const r = rng(5021), H = 250;
  // 四块板：中间厚、边上薄，板与板之间留一道缝，缝里是连接桁架
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const g = 5, box4 = (e: number): P[] => { const x0 = a * g, x1 = a * (H - e), z0 = b * g, z1 = b * (H - e), p: P[] = [[Math.min(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.max(z0, z1)], [Math.min(x0, x1), Math.max(z0, z1)]]; return p; };
    paint(m, 'hull', (a + 1) + (b + 1) / 2); m.loft(box4(0), box4(0), -11, 11, { flat: true }); const top = box4(22), T = (p: P) => (Math.hypot(Math.max(0, Math.abs(p[0]) - 60), Math.max(0, Math.abs(p[1]) - 60)) < 1 ? 22 : 17); for (const s of [1, -1]) { const lo = box4(0), n = 4; for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = lo[i], q = lo[j], P1 = top[i], Q1 = top[j], mx1 = (p[0] + q[0]) / 2 - (top[0][0] + top[2][0]) / 2, mz1 = (p[1] + q[1]) / 2 - (top[0][1] + top[2][1]) / 2, l = Math.hypot(mx1, mz1); face(m, [[p[0], 11 * s, p[1]], [q[0], 11 * s, q[1]], [Q1[0], T(Q1) * s, Q1[1]], [P1[0], T(P1) * s, P1[1]]], norm3([mx1 / l * .3, s, mz1 / l * .3])); } face(m, top.map(p => [p[0], T(p) * s, p[1]]), [0, s, 0]); } }
  paint(m, 'dark'); for (const k of [-1, 1]) for (let i = 0; i < (lod > 0 ? 12 : 5); i++) { const s = 14 + 230 * i / (lod > 0 ? 12 : 5); m.box(k * s, -9, 0, 3.4, 9, 5.2, { bottom: true }); m.box(0, -9, k * s, 5.2, 9, 3.4, { bottom: true }); }
  // 甲板上的装甲块和设备
  const deck = (x: number, z: number) => { const e = Math.max(Math.abs(x), Math.abs(z)); return e < 60 ? mix(22, 20.4, e / 60) : mix(20.4, 16.8, Math.min(1, (e - 60) / 168)); }, guns: [number, number][] = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = (i - 3.5) * 59, z = (j - 3.5) * 59, c = Math.max(Math.abs(i - 3.5), Math.abs(j - 3.5)); if (c < 1 || (Math.abs(i - 3.5) > 3 && Math.abs(j - 3.5) > 3) || (i === 3 || i === 4) && (j === 2 || j === 5) || i === 2 && (j === 3 || j === 4) || i === 5 && (j === 3 || j === 4) ) continue; guns.push([x, z]); } for (const q of [[-206, -206], [206, 206], [-206, 206], [206, -206], [-29, -88], [29, 88]] as [number, number][]) if (guns.length < 50) guns.push(q);
  if (lod > 0) for (const s of [1, -1]) for (let i = 0; i < (lod > 1 ? 340 : 120); i++) { const x = (r() - .5) * 440, z = (r() - .5) * 440, a = 4 + r() * 13, b = 4 + r() * 13; if (Math.abs(x) < a + 7 || Math.abs(z) < b + 7 || s > 0 && Math.max(Math.abs(x), Math.abs(z)) < 58 + Math.max(a, b) || s > 0 && guns.some(q => Math.abs(q[0] - x) < 10 + a && Math.abs(q[1] - z) < 10 + b)) continue; const h = r() < .7 ? 1 + r() * 1.8 : 3 + r() * 5, y = deck(Math.abs(x) + a, Math.abs(z) + b) - 1.5; paint(m, r() < .72 ? 'hull' : r() < .6 ? 'dark' : 'deep', i, .18); if (s > 0) m.box(x, y, z, a, y + 1.5 + h, b); else m.box(x, -y - 1.5 - h, z, a, -y, b, { bottom: true }); if (r() < .22) { pane(m, r() < .6 ? WARM : COOL, .5); m.box(x, s > 0 ? y + 1.2 + h * .4 : -y - 1.2 - h * .7, z, a + .08, s > 0 ? y + 1.7 + h * .6 : -y - 1.2 - h * .4, b * .7, { bottom: true }); } }
  // 五十门电磁炮：短座、两条加速轨、一串线圈。炮口朝外，略有偏斜
  guns.forEach(([x, z], i) => { const y = deck(x, z) - .6, q = rng(i * 193 + 7), lean = .1 + q() * .2, dir = Math.atan2(z, x) + (q() - .5) * .9, L = 62 + q() * 10; m.frame(x, y, z); paint(m, 'hull', i, .2); m.tube(0, 0, 0, 9.4, 3.4, 8.6, lod > 0 ? 12 : 6); paint(m, 'dark'); m.tube(0, 3.4, 0, 6.4, 7, 5.6, lod > 0 ? 10 : 6); m.frame(x, y + 6, z, 1, 0, lean, dir); paint(m, 'hull', i + 1); m.box(0, 0, 0, 4.6, 13, 3.6, { bottom: true }); paint(m, 'dark'); for (const e of [-1, 1]) m.box(e * 1.7, 13, 0, .75, L, 1.5); if (lod > 0) { for (let k = 0; k < (lod > 1 ? 7 : 4); k++) { const v = 17 + (L - 24) * k / (lod > 1 ? 7 : 4), w = 3.1 - k * .12; paint(m, k & 1 ? 'hull' : 'dark', k); m.box(0, v, 0, w, v + 2.2, w * .86, { bottom: true }); } m.mat('seam', 'concrete', COOL, { lit: .7 }); m.box(0, 13.2, 0, .5, L - 1, .3); } });
  // 中央控制舰桥：八边形塔楼，三层落地窗
  m.frame(0, 0, 0); const oct = (r0: number): P[] => Array.from({ length: 8 }, (_, k) => { const a = (k + .5) * Math.PI / 4; return [Math.cos(a) * r0, Math.sin(a) * r0]; }), ring = (r0: number, y0: number, r1: number, y1: number, t: Tone, i = 0) => { paint(m, t, i); m.loft(oct(r0), oct(r1), y0, y1, { flat: true }); m.cap(oct(r1), y1); }; ring(54, 18, 48, 27, 'hull', 1); ring(38, 27, 33, 38, 'hull', 0);
  for (const [r0, y, h] of [[31, 38, 7.5], [27, 47.5, 6.5]]) { ring(r0 + 2, y, r0 + 2.4, y + 1.4, 'hull', 2); const N = lod > 1 ? 4 : 2, p = oct(r0), q = oct(r0 + 1.6); for (let k = 0; k < 8; k++) for (let i = 0; i < N; i++) { const j = (k + 1) % 8, g = (P0: P[], u: number, v: number) => [mix(P0[k][0], P0[j][0], u), v, mix(P0[k][1], P0[j][1], u)]; pane(m, i + k & 1 ? WARM : COOL, .55); const a = (k + 1) * Math.PI / 4; face(m, [g(p, (i + .04) / N, y + 1.4), g(p, (i + .96) / N, y + 1.4), g(q, (i + .96) / N, y + 1.4 + h), g(q, (i + .04) / N, y + 1.4 + h)], norm3([Math.cos(a), -.2, Math.sin(a)])); paint(m, 'dark'); m.bar(g(p, i / N, y + 1.4), g(q, i / N, y + 1.4 + h), .7); } ring(r0 + 3, y + 1.4 + h, r0 - 1, y + 3.4 + h, 'hull', 0); }
  ring(14, 57, 10, 63, 'dark'); m.box(0, 63, 0, 1, 92, 1); for (const [v, w] of [[70, 9], [77, 6], [84, 4]]) m.box(0, v, 0, w, v + .7, .7, { bottom: true }); lampAt(m, 0, 93, 0, RED, .9);
  // 对接用的连接模块：两条边上各两座，还有一艘靠着的船
  for (const [x, z, dx, dz, n] of [[H, 70, 1, 0, 1], [H, -70, 1, 0, 0], [-H, 60, -1, 0, 3], [-H, -60, -1, 0, 0]] as const) { m.frame(x, 0, z, dx, dz); paint(m, 'hull', 1); m.box(-4, -13, 0, 8, 13, 18, { bottom: true }); can(m, 4, 24, 0, 0, 11, 8.6); paint(m, 'dark'); can(m, 24, 36, 0, 0, 7, 7); paint(m, 'hull', 0); can(m, 36, 40, 0, 0, 9, 9); m.mat('seam', 'concrete', COOL, { lit: .85 }); can(m, 40, 40.4, 0, 0, 7.4, 7.4); if (n) hauler(m, 42, lod, n); }
  // 朝地球的一面：反重力推进座、散热板
  m.frame(0, 0, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) { paint(m, 'dark'); for (const [x, z] of [[120, 120], [190, 60], [60, 190]]) { const s = m.sub(a * x, -17, b * z, 1, 0); face(m, oct(19).map(q => [q[0], -7, q[1]]), [0, -1, 0]); const p = oct(24), q = oct(19); for (let k = 0; k < 8; k++) { const j = (k + 1) % 8, n = (k + 1) * Math.PI / 4; face(m, [[p[k][0], 0, p[k][1]], [p[j][0], 0, p[j][1]], [q[j][0], -7, q[j][1]], [q[k][0], -7, q[k][1]]], norm3([Math.cos(n), -.7, Math.sin(n)])); } m.mat('seam', 'concrete', COOL, { lit: .8 }); face(m, oct(13).map(e => [e[0], -7.2, e[1]]), [0, -1, 0]); paint(m, 'dark'); s(); } for (const z of [90, 140]) wing(m, [a * 226, -17, b * z], [a * .5, -.866, 0], [0, 0, 1], 72, 40, false, lod); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { lampAt(m, a * 248, 0, b * 248, a > 0 ? COOL : RED, 1.4); } m.frame(0, 0, 0); return m;
}

/** 新纪元 3 年的空间舱群：以圆环为中心沿轨道铺开十几公里。分成 SECT 段生成，每段的原点在 [x, 0, 0] */
export const SECTORS = 12, PITCH = 1080, sectorX = (i: number) => (i - (SECTORS - 1) / 2) * PITCH;
/** 并进站里的那座防御平台，相对圆环正中 */ export const JOINED = [0, 980, 0];
export function swarmModel(i: number, lod: number, grow: number): Mesh {
  const m = new Mesh(0, 0), r = rng(i * 4391 + 77), cx = sectorX(i), Y0 = -790; m.aoLo = .8; m.frame(0, 0, 0);
  // 贯穿全站的主梁，在圆环朝地球的一侧
  paint(m, 'dark'); truss(m, [-PITCH / 2, Y0, 0], [PITCH / 2, Y0, 0], 34, lod); paint(m, 'hull', 1); m.box(0, Y0 - 6, 0, PITCH / 2, Y0 + 6, 6, { bottom: true }); for (let k = 0; k < 8; k++) { paint(m, 'hull', k); m.box((k - 3.5) * PITCH / 8, Y0 - 22, 0, 12, Y0 + 22, 22, { bottom: true }); pane(m, WARM, .5); if (lod > 0) for (const e of [-1, 1]) m.box((k - 3.5) * PITCH / 8, Y0 - 3, e * 22.1, 10, Y0 + 3, .1, { bottom: true }); }
  const size = Math.sqrt(Math.max(.04, 1 - (cx / (SECTORS / 2 * PITCH + 300)) ** 2)), n = Math.round((lod > 0 ? 17 : 17) * (.55 + .45 * size) * grow);
  for (let k = 0; k < n; k++) { const x = -PITCH / 2 + PITCH * (k + .2 + r() * .6) / n, wide = Math.abs(cx + x) < 820, up = r(), a = wide ? Math.PI * (.62 + .76 * r()) : Math.PI * 2 * ((k * .382 + r() * .12) % 1), L = (260 + 1150 * size * (.35 + .65 * Math.sqrt(up))) * (wide ? .8 : 1), dy = Math.cos(a), dz = Math.sin(a), lean = (r() - .5) * .5 + cx / 9000, u = norm3([lean, dy, dz]), end = [x + u[0] * L, Y0 + u[1] * L, u[2] * L], seed = Math.floor(r() * 1e6);
    paint(m, 'dark'); truss(m, [x, Y0, 0], end, 11, lod); paint(m, 'hull', k); if (lod > 0) { const N = 3; for (let j = 1; j <= N; j++) { const c = [0, 1, 2].map(e => mix([x, Y0, 0][e], end[e], j / (N + 1))); m.axes(c, [1, 0, 0], [0, 1, 0], [0, 0, 1]); m.box(0, -8, 0, 8, 8, 8, { bottom: true }); } }
    // 舱体顺着轨道方向横在茎的头上
    m.axes(end, [1, 0, 0], u.map((v, e) => v - (e ? 0 : v)).map((v, _, q) => v / Math.hypot(...q)), norm3([0, -u[2], u[1]])); module3(m, seed, lod); m.frame(0, 0, 0); }
  return m;
}
/** 一座空间舱：y 朝外。五种：熔炼车间、自动化工厂、住人的舱、实验室、货场 */
function module3(m: Mesh, seed: number, lod: number): void {
  const r = rng(seed), t = Math.floor(r() * 5), k = .8 + r() * .7; if (t === 0) { /* 合金熔炼：球形炉和四片大散热板 */ paint(m, 'dark'); m.box(0, -10 * k, 0, 26 * k, 8 * k, 14 * k, { bottom: true }); paint(m, 'hull', 2); for (const s of [-34, 34]) { can(m, s * k - 20 * k, s * k - 8 * k, 14 * k, 0, 9 * k, 20 * k, 10); can(m, s * k - 8 * k, s * k + 8 * k, 14 * k, 0, 20 * k, 20 * k, 10); can(m, s * k + 8 * k, s * k + 20 * k, 14 * k, 0, 20 * k, 9 * k, 10); } m.mat('seam', 'concrete', [1, .46, .16], { lit: .9 }); m.box(0, 12 * k, 0, 13 * k, 16 * k, 4 * k, { bottom: true }); for (const e of [-1, 1]) for (const s of [-30, 30]) wing(m, [s * k, 14 * k, e * 18 * k], [0, 0, e], [1, 0, 0], 92 * k, 44 * k, false, lod); }
  else if (t === 1) { /* 工厂：一排厂房和货斗 */ for (let i = 0; i < 5; i++) { paint(m, 'hull', seed + i); const s = (i - 2) * 30 * k; m.box(s, -8 * k, 0, 14 * k, (14 + r() * 16) * k, (20 + r() * 12) * k, { bottom: true }); pane(m, WARM, .5); if (lod > 0) for (const e of [-1, 1]) m.box(s, 0, e * 33 * k, 11 * k, 3 * k, .2, { bottom: true }); } paint(m, 'dark'); m.box(0, -14 * k, 0, 80 * k, -8 * k, 10 * k, { bottom: true }); for (const e of [-1, 1]) wing(m, [e * 80 * k, -11 * k, 0], [e, 0, 0], [0, 0, 1], 120 * k, 46 * k, true, lod); }
  else if (t === 2) { /* 住人的舱：几节粗圆柱并排，成片的舷窗 */ for (const [y, z] of [[0, -16], [0, 16], [27, 0]]) { paint(m, 'hull', 0, .06); can(m, -58 * k, 58 * k, y * k, z * k, 15 * k, 15 * k, 12); can(m, 58 * k, 68 * k, y * k, z * k, 15 * k, 8 * k, 12); can(m, -68 * k, -58 * k, y * k, z * k, 8 * k, 15 * k, 12); if (lod > 0) for (const e of [-1, 1]) for (let i = 0; i < 14; i++) { if (r() < .22) continue; pane(m, r() < .8 ? WARM : COOL, .35 + r() * .5); m.box((i - 6.5) * 8 * k, y * k - 2, z * k + e * 14.6 * k, 2.6 * k, y * k + 2, .3, { bottom: true }); } } pane(m, COOL, .8); m.box(0, 40 * k, 0, 24 * k, 41.6 * k, 8 * k); }
  else if (t === 3) { /* 实验室：主舱、天线、一对太阳翼 */ paint(m, 'hull', 1); can(m, -40 * k, 34 * k, 0, 0, 13 * k, 13 * k); can(m, 34 * k, 50 * k, 0, 0, 13 * k, 19 * k); pane(m, COOL, .6); can(m, 50 * k, 51 * k, 0, 0, 16 * k, 16 * k); paint(m, 'dark'); m.box(-20 * k, 12 * k, 0, 1.4 * k, 44 * k, 1.4 * k); paint(m, 'hull', 0); m.tube(-20 * k, 44 * k, 0, 4 * k, 50 * k, 17 * k, 12, false); for (const e of [-1, 1]) wing(m, [-10 * k, 0, e * 13 * k], [0, 0, e], [1, 0, 0], 130 * k, 34 * k, true, lod); }
  else { /* 货场：框架里一格一格的集装箱，靠着一艘船 */ paint(m, 'dark'); truss(m, [-66 * k, 0, 0], [66 * k, 0, 0], 12 * k, lod); for (let i = 0; i < 10; i++) for (const e of [-1, 1]) for (const h of [0, 1]) { if (r() < .2) continue; const q = r(); m.mat('metal', 'concrete', q < .5 ? HULL[i & 3] : q < .75 ? mx(MC.vaultBlue, MC.alloy, .35, .85) : mx(MC.hazard, MC.rust, .3, .85), { wear: .25, seed: i }); m.box((i - 4.5) * 13 * k, -8 * k + h * 9 * k, e * 14 * k, 6 * k, h * 9 * k, 6.6 * k, { bottom: true }); } m.sub(0, 16 * k, 0, 1, 0); hauler(m, -30 * k, lod, seed % 7); }
}

/** 拉格朗日点空间站的画笔：把 lagrange.ts 的方块和杆件画成这里的材质。x0 是这一段的中心 */
const BLACK = [mx(MC.graphite, MC.alloy, .06, .74), mx(MC.graphite, MC.asphalt, .4, .66), mx(MC.graphite, MC.alloy, .14, .84), mx(MC.graphite, MC.asphalt, .15, .58)], OCHRE: RGB = [.4, .235, .03], LAMP: Record<Glow, RGB> = { warm: WARM, cool: COOL, red: RED, hot: [1, .34, .08], blue: [.25, .55, 1] };
const brush = (m: Mesh, x0: number): Brush => ({
  tone(t: Coat, i = 0) { const q = i & 3; if (t === 'armor') m.mat('armor', 'concrete_panel', BLACK[q], { seed: i * 13 & 255, wear: .1, soot: .05 }); else if (t === 'plate') m.mat('armor', 'concrete_panel', mx(BLACK[q], MC.alloy, .2 + q * .06, .95), { seed: i * 29 & 255, wear: .12, soot: .04 }); else if (t === 'steel') m.mat('metal', 'concrete', mx(MC.alloy, MC.graphite, .34 + q * .05, .74), { seed: i * 7 & 255, wear: .15 }); else if (t === 'dark') paint(m, 'dark', i); else if (t === 'deep') paint(m, 'deep', i); else if (t === 'warn') m.mat('metal', 'concrete', OCHRE, { seed: i * 11 & 255, wear: .3 }); else paint(m, 'hull', i, .12); },
  box(x, y, z, a, b, c) { m.box(x - x0, y - b, z, a, y + b, c, { bottom: true }); },
  bar(p, q, w) { m.bar([p[0] - x0, p[1], p[2]], [q[0] - x0, q[1], q[2]], w); },
  face(p, n) { face(m, p.map(v => [v[0] - x0, v[1], v[2]]), n); },
  glow(p, n, g, k) { if (k < .02) return; if (g === 'warm' || g === 'cool') pane(m, LAMP[g], k); else m.mat('glow', 'concrete', LAMP[g], { lit: k }); face(m, p.map(v => [v[0] - x0, v[1], v[2]]), n); },
  lamp(x, y, z, a, b, c, g, k = .7) { if (k < .02) return; if (g === 'warm' || g === 'cool') pane(m, LAMP[g], k); else m.mat('glow', 'concrete', LAMP[g], { lit: k }); m.box(x - x0, y - b, z, a, y + b, c, { bottom: true }); },
});
export { YARD, partX };
export function yardModel(i: number, lod: number, era: Era): Mesh { const m = new Mesh(0, 0); m.frame(0, 0, 0); m.aoLo = .8; station(brush(m, partX(i)), i, lod, era); return m; }
/** U 型港里的“真理”号。grow 0–1 是造了多少 */
export function arkModel(lod: number, grow: number): Mesh { const m = new Mesh(0, 0); m.frame(0, 0, 0); m.aoLo = .85; hull(brush(m, 7500), lod, grow); return m; }
/** 停在港里和港外的船。0 战前和战时：快完工的猎户号；1 刚重新开工：来送货的猎户号和第一艘货船；2 造着“真理”号的那几年：几艘货船来来回回；3 “真理”号走了以后：并排造着军舰和货船 */
export function fleetModel(lod: number, set: number): Mesh {
  const m = new Mesh(0, 0); m.frame(0, 0, 0); m.aoLo = .85; const b = brush(m, 7500); if (set === 0) { vessel(b, [6200, 0, 0], 2200, 3, lod, true); vessel(b, [9800, 260, 420], 1100, 5, lod, false); } if (set === 1) { vessel(b, [6400, 0, 1880], 2200, 3, lod, true); vessel(b, [5600, -60, -200], 900, 7, lod, false); }
  if (set === 2) for (const [x, y, z, L, k] of [[5400, -120, 1900, 900, 7], [8800, 180, 1960, 900, 11], [7200, 0, -1920, 1200, 12]]) vessel(b, [x, y, z], L, k, lod, false); if (set === 3) { for (const [x, y, z, L, k] of [[4900, 160, -480, 1500, 21], [4900, 160, 480, 1500, 22], [6900, -120, 0, 2200, 23], [9300, 120, -460, 1300, 24]]) vessel(b, [x, y, z], L, k, lod, true); for (const [x, y, z, L, k] of [[9400, -100, 480, 1200, 31], [7400, 60, 1920, 900, 32], [5600, 60, -1940, 900, 33]]) vessel(b, [x, y, z], L, k, lod, false); }
  return m;
}
