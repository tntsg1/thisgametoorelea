// 通用科幻构件。城市、避难所、图鉴共用，保证同一种东西在哪里都长一个样。纯函数，可在 Worker 里运行。
// 各模块自己实现 Pen（几十行的适配），构件只管形状。单位米，y 向上，x 向东，z 向南，原点在构件底面中心。
import { EMIT, MAT, SIGNAL, lin, type RGB } from './style.ts';
export type P3 = [number, number, number];
/** 表面类别。模块把它映射到自己的贴图层 */
export type Skin = 'panel' | 'metal' | 'dark' | 'concrete' | 'rust' | 'glass' | 'paint' | 'light';
export interface Pen {
  /** 之后的形状用这种表面。emi 为自发光强度，0 表示不发光，1 是屏幕，2 是灯带，4 是小面积强光 */
  skin(s: Skin, tint?: RGB, emi?: number): void;
  /** 长方体，(x, y, z) 为底面中心，rot 绕 y 轴（弧度） */
  box(x: number, y: number, z: number, w: number, h: number, d: number, rot?: number): void;
  /** 任意方向的圆柱或圆台，两端封口 */
  tube(a: P3, b: P3, r0: number, r1?: number, n?: number): void;
  /** 平面多边形，逆时针为正面 */
  face(p: P3[]): void;
}
const T = Math.PI * 2, C = Object.fromEntries(Object.entries(MAT).map(([k, v]) => [k, lin(v)])) as Record<keyof typeof MAT, RGB>;
export type Sig = keyof typeof SIGNAL;
const glow = (p: Pen, s: Sig, e = 2) => p.skin('light', EMIT[s], e);
const polar = (a: number, r: number): [number, number] => [Math.sin(a) * r, -Math.cos(a) * r];
/** 拉伸多边形：轮廓在 xy 平面，沿 z 从 z0 到 z1 */
const extrude = (p: Pen, o: [number, number][], z0: number, z1: number) => { p.face(o.map(([x, y]) => [x, y, z1])); p.face([...o].reverse().map(([x, y]) => [x, y, z0])); o.forEach(([x, y], i) => { const [u, v] = o[(i + 1) % o.length]; p.face([[x, y, z1], [x, y, z0], [u, v, z0], [u, v, z1]]); }); };

/** 整体抬高 y 米的画笔 */
export const raised = (p: Pen, y: number): Pen => ({ skin: (s, t, e) => p.skin(s, t, e), box: (x, v, z, w, h, d, r) => p.box(x, v + y, z, w, h, d, r), tube: (a, b, r, s, n) => p.tube([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], r, s, n), face: q => p.face(q.map(v => [v[0], v[1] + y, v[2]])) });
/** 齿轮状合金巨门，立在 xy 平面，正面朝 +z，圆心在 (0, r, 0)。open 0–1：先后退再沿 +x 滚开 */
export function gearDoor(p: Pen, r: number, open = 0, sig: Sig = 'tech') {
  const n = 12, cx = open > .25 ? (open - .25) / .75 * r * 2.15 : 0, z = -Math.min(1, open * 4) * r * .22, spin = -cx / r, t = r * .2, prof = (R: number, d: number): [number, number][] => { const o: [number, number][] = []; for (let i = 0; i < n; i++) for (const [a, q] of [[-.44, R - d], [-.26, R - d], [-.2, R], [.2, R], [.26, R - d], [.44, R - d]]) { const k = -(i + a) / n * T + spin; o.push([cx + Math.sin(k) * q, r + Math.cos(k) * q]); } return o; };
  const ring = (R0: number, R1: number, z0: number, z1: number, m: number) => { for (let i = 0; i < m; i++) { const a = i / m * T + spin, b = (i + 1) / m * T + spin, q = (k: number, R: number, zz: number): P3 => [cx + Math.sin(k) * R, r + Math.cos(k) * R, zz]; p.face([q(b, R0, z1), q(a, R0, z1), q(a, R1, z1), q(b, R1, z1)]); p.face([q(a, R1, z0), q(b, R1, z0), q(b, R1, z1), q(a, R1, z1)]); p.face([q(b, R0, z0), q(a, R0, z0), q(a, R0, z1), q(b, R0, z1)]); } };
  p.skin('metal', C.alloy); extrude(p, prof(r * .97, r * .13), z - t, z);
  p.skin('dark', C.graphite); ring(r * .62, r * .76, z, z + r * .035, 36); p.skin('paint', C.hazard); ring(r * .785, r * .81, z, z + r * .012, 48); p.skin('metal', C.alloy); ring(0, r * .24, z, z + r * .1, 24);
  for (let i = 0; i < 6; i++) { const a = i / 6 * T + spin, s = Math.sin(a), c = Math.cos(a); p.skin('dark', C.graphite); p.tube([cx + s * r * .22, r + c * r * .22, z + r * .03], [cx + s * r * .64, r + c * r * .64, z + r * .03], r * .045, r * .045, 8); p.skin('metal', C.alloy); const b = a + T / 12; p.tube([cx + Math.sin(b) * r * .69, r + Math.cos(b) * r * .69, z], [cx + Math.sin(b) * r * .69, r + Math.cos(b) * r * .69, z + r * .07], r * .04, r * .04, 8); }
  glow(p, sig, 2); ring(r * .245, r * .27, z, z + r * .06, 32);
}
/** 门框：方形墙板上的圆形齿槽，外加两侧液压臂和警示边 */
export function gearFrame(p: Pen, r: number, w = r * 2.7, h = r * 2.45, sig: Sig = 'alarm') {
  const m = 48, d = r * .42; p.skin('panel', C.alloy);
  for (let i = 0; i < m; i++) { const a = i / m * T, b = (i + 1) / m * T, e = (k: number): [number, number] => { const s = Math.sin(k), c = Math.cos(k), q = Math.min(Math.abs(s) < 1e-6 ? 1e9 : w / 2 / Math.abs(s), c > 0 ? (c < 1e-6 ? 1e9 : (h - r) / c) : (c > -1e-6 ? 1e9 : r / -c)); return [s * Math.max(q, r), r + c * Math.max(q, r)]; }, q = (k: number, R: number, z: number): P3 => [Math.sin(k) * R, r + Math.cos(k) * R, z], [x0, y0] = e(a), [x1, y1] = e(b); p.face([q(b, r, d / 2), q(a, r, d / 2), [x0, y0, d / 2], [x1, y1, d / 2]]); p.face([q(a, r, -d / 2), q(b, r, -d / 2), [x1, y1, -d / 2], [x0, y0, -d / 2]]); p.face([q(b, r, -d / 2), q(a, r, -d / 2), q(a, r, d / 2), q(b, r, d / 2)]); }
  for (const s of [-1, 1]) { p.skin('dark', C.graphite); p.box(s * w * .46, 0, d * .6, r * .22, h * .96, r * .3); p.skin('metal', C.alloy); p.tube([s * w * .46, r * .35, d], [s * w * .46, h * .8, d], r * .05, r * .05, 10); glow(p, sig, 2.4); p.box(s * w * .46, h * .84, d * .6 + r * .16, r * .12, r * .06, r * .02); }
}
/** 高楼竖向结构肋和磁轨层：贴在 w×d×h 的楼体外面。bands 为磁轨层高度 */
export function ribs(p: Pen, w: number, d: number, h: number, o: { step?: number; t?: number; bands?: number[]; sig?: Sig; lit?: boolean; y?: number } = {}) {
  const st = o.step ?? 14, t = o.t ?? 1.1, y0 = o.y ?? 0; p.skin('metal', C.alloy);
  const side = (len: number, off: number, rot: number) => { const n = Math.max(1, Math.round(len / st)), c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i <= n; i++) { const u = (i / n - .5) * len, k = i === 0 || i === n ? 1.5 : 1; p.box(u * c + off * s, y0, -u * s + off * c, t * k, h, t * 1.6 * k, rot); } };
  side(w, d / 2, 0); side(w, -d / 2, 0); side(d, w / 2, Math.PI / 2); side(d, -w / 2, Math.PI / 2);
  for (const b of o.bands ?? []) { p.skin('dark', C.graphite); p.box(0, y0 + b, 0, w + t * 5, 4.2, d + t * 5); p.skin('metal', C.alloy); p.box(0, y0 + b - .7, 0, w + t * 7, .7, d + t * 7); if (o.lit !== false) { glow(p, o.sig ?? 'tech', 2); for (const s of [-1, 1]) { p.box(0, y0 + b + 1.7, s * (d / 2 + t * 2.52), w + t * 4, .5, .16); p.box(s * (w / 2 + t * 2.52), y0 + b + 1.7, 0, .16, .5, d + t * 4); } } }
}
/** 楼顶：分级收分、设备、天线束和航空障碍灯 */
export function crown(p: Pen, w: number, d: number, o: { h?: number; seed?: number; sig?: Sig } = {}) {
  const h = o.h ?? Math.max(w, d) * .9, q = o.seed ?? 1; p.skin('panel', C.alloy); p.box(0, 0, 0, w * .82, h * .16, d * .82); p.skin('dark', C.graphite); p.box(0, h * .16, 0, w * .6, h * .14, d * .6); glow(p, o.sig ?? 'tech', 2); p.box(0, h * .3, 0, w * .61, h * .012, d * .61); p.skin('metal', C.alloy); p.box(0, h * .312, 0, w * .34, h * .16, d * .34);
  const m = 2 + q % 3; for (let i = 0; i < m; i++) { const [x, z] = polar(i / m * T + q, w * .1 * (i ? 1 : 0)), H = h * (i ? .62 + .1 * i : 1); mast(p, H - h * .47, { x, y: h * .47, z, r: w * .012 }); }
  for (let i = 0; i < 4; i++) { const [x, z] = polar(i / 4 * T + .785, w * .46); p.skin('dark', C.graphite); p.box(x, h * .16, z, w * .1, h * .07, d * .1); }
}
/** 天线桅杆，顶端一盏障碍灯 */
export function mast(p: Pen, h: number, o: { x?: number; y?: number; z?: number; r?: number } = {}) {
  const { x = 0, y = 0, z = 0 } = o, r = o.r ?? h * .012; p.skin('metal', C.alloy); p.tube([x, y, z], [x, y + h * .6, z], r, r * .7, 8); p.tube([x, y + h * .6, z], [x, y + h, z], r * .5, r * .15, 6); for (const k of [.35, .5, .62]) p.box(x, y + h * k, z, r * 9 * (1.1 - k), r * .7, r * .7, k * 9); glow(p, 'alarm', 4); p.box(x, y + h, z, r * 1.6, r * 1.6, r * 1.6);
}
/** 抛物面天线：arc 仰角（弧度） */
export function dish(p: Pen, r: number, el = .8) {
  p.skin('dark', C.graphite); p.box(0, 0, 0, r * .5, r * .55, r * .5); p.skin('metal', C.alloy); p.tube([0, r * .55, 0], [0, r * .8, 0], r * .14, r * .14, 12);
  const s = Math.sin(el), c = Math.cos(el), w = (x: number, y: number, z: number): P3 => [x, r * .9 + y * c + z * s, -y * s + z * c], N = 24, M = 5, q = (i: number, j: number): P3 => { const a = i / N * T, k = j / M * r; return w(Math.sin(a) * k, Math.cos(a) * k, k * k / r * .28); };
  p.skin('panel', C.ceramic); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = q(i, j), b = q(i + 1, j), d = q(i + 1, j + 1), e = q(i, j + 1); p.face(j ? [a, b, d, e] : [a, d, e]); p.face(j ? [e, d, b, a] : [e, d, a]); }
  p.skin('metal', C.alloy); for (let i = 0; i < 3; i++) { const a = i / 3 * T; p.tube(w(Math.sin(a) * r * .8, Math.cos(a) * r * .8, r * .18), w(0, 0, r * .8), r * .018, r * .018, 5); } p.tube(w(0, 0, r * .74), w(0, 0, r * .9), r * .06, r * .04, 8);
}
/** 成束管线，沿折线走，隔 gap 米一个管箍。r 为单根半径 */
export function pipes(p: Pen, pts: P3[], r: number, n = 3, gap = 6) {
  const cols: RGB[] = [C.alloy, C.graphite, C.rust]; for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, hx = Math.hypot(dx, dz) > .01 ? -dz / Math.hypot(dx, dz) : 1, hz = Math.hypot(dx, dz) > .01 ? dx / Math.hypot(dx, dz) : 0;
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * r * 2.6; p.skin(i % 3 === 2 ? 'rust' : 'metal', cols[i % 3]); const e = r * .95 / L, X = dx * e, Y = dy * e, Z = dz * e; p.tube([a[0] + hx * o - X, a[1] - Y, a[2] + hz * o - Z], [b[0] + hx * o + X, b[1] + Y, b[2] + hz * o + Z], r, r, 8); }
    p.skin('dark', C.graphite); for (let s = gap / 2; s < L; s += gap) { const t = s / L; p.box(a[0] + dx * t, a[1] + dy * t - r * 1.35, a[2] + dz * t, r * 2.6 * n + r, r * 2.7, r * .8, Math.atan2(-hz, hx)); } }
}
/** 空中连廊：两端之间的桁架桥，底部一条灯带 */
export function skybridge(p: Pen, a: P3, b: P3, w = 7, h = 5, sig: Sig = 'tech') {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), rot = Math.atan2(-dz, dx), at = (t: number, s: number, y: number): P3 => [a[0] + dx * t - dz / L * s, a[1] + (b[1] - a[1]) * t + y, a[2] + dz * t + dx / L * s], m = at(.5, 0, 0), n = Math.max(2, Math.round(L / h));
  p.skin('panel', C.alloy); p.box(m[0], m[1], m[2], L, .8, w, rot); p.box(m[0], m[1] + h, m[2], L, .5, w * 1.06, rot); p.skin('glass', C.glass); p.box(m[0], m[1] + .8, m[2], L, h - .8, w * .84, rot);
  p.skin('metal', C.alloy); for (let i = 0; i < n; i++) for (const s of [-w / 2, w / 2]) { p.tube(at(i / n, s, i % 2 ? h : .4), at((i + 1) / n, s, i % 2 ? .4 : h), .22, .22, 5); }
  glow(p, sig, 2); for (const s of [-1, 1]) { const q = at(.5, s * w * .51, .1); p.box(q[0], q[1], q[2], L, .3, .12, rot); }
}
/** 竖式反应堆：基座、发光堆芯、约束环、上下管口 */
export function reactor(p: Pen, r: number, h: number, sig: Sig = 'tech') {
  p.skin('dark', C.graphite); p.tube([0, 0, 0], [0, h * .1, 0], r * 1.5, r * 1.35, 24); p.tube([0, h * .9, 0], [0, h, 0], r * 1.2, r * 1.5, 24); glow(p, sig, 2.6); p.tube([0, h * .1, 0], [0, h * .9, 0], r * .55, r * .55, 20);
  p.skin('metal', C.alloy); for (let i = 0; i < 5; i++) { const y = h * (.18 + i * .16), m = 24; for (let k = 0; k < m; k++) { const a = k / m * T, b = (k + 1) / m * T, q = (t: number, R: number, yy: number): P3 => { const [x, z] = polar(t, R); return [x, yy, z]; }, R0 = r * .82, R1 = r * 1.15, y1 = y + h * .045; p.face([q(a, R1, y), q(a, R1, y1), q(b, R1, y1), q(b, R1, y)]); p.face([q(b, R0, y), q(b, R0, y1), q(a, R0, y1), q(a, R0, y)]); p.face([q(a, R1, y1), q(a, R0, y1), q(b, R0, y1), q(b, R1, y1)]); p.face([q(b, R1, y), q(b, R0, y), q(a, R0, y), q(a, R1, y)]); } }
  for (let i = 0; i < 6; i++) { const [x, z] = polar(i / 6 * T, r * 1.2); p.skin('dark', C.graphite); p.tube([x, h * .08, z], [x, h * .92, z], r * .08, r * .08, 8); }
}
/** 悬浮全息屏：细边框和发光面。画面由各模块在 light 表面上叠贴图 */
export function holo(p: Pen, w: number, h: number, sig: Sig = 'tech') { glow(p, sig, .7); p.face([[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]]); p.skin('dark', C.graphite); for (const y of [-.02 * h, h]) p.box(0, y, 0, w * 1.02, h * .02, h * .03); for (const s of [-1, 1]) p.box(s * w * .505, 0, 0, h * .015, h, h * .03); }
/** 幸存者加建的棚屋：铁皮、支腿、琥珀灯 */
export function shack(p: Pen, w: number, d: number, h: number, seed = 1) { p.skin(seed % 2 ? 'rust' : 'metal', seed % 2 ? C.rust : C.canvas); p.box(0, h * .12, 0, w, h * .78, d); p.skin('rust', C.rust); p.box(w * .06, h * .9, 0, w * 1.18, h * .05, d * 1.16, .03 * (seed % 5 - 2)); p.skin('dark', C.graphite); for (const x of [-.45, .45]) for (const z of [-.45, .45]) p.box(x * w, 0, z * d, .14, h * .14, .14); glow(p, 'life', 1.8); p.box(w * (.12 * (seed % 4) - .2), h * .42, d / 2 + .02, w * .2, h * .2, .04); }
/** 构件清单，样式板和测试用 */
export const PARTS: Record<string, { name: string; size: number; draw: (p: Pen) => void }> = {
  door: { name: '齿轮门（关）', size: 9, draw: p => { gearFrame(p, 3); gearDoor(p, 3); } }, doorOpen: { name: '齿轮门（开）', size: 11, draw: p => { gearFrame(p, 3); gearDoor(p, 3, .8); } },
  tower: { name: '战前巨楼：结构肋、磁轨层、楼顶', size: 330, draw: p => { p.skin('glass', C.glass); p.box(0, 0, 0, 44, 210, 36); ribs(p, 44, 36, 210, { bands: [52, 104, 156] }); crown(raised(p, 210), 44, 36, { h: 74 }); } },
  bridge: { name: '空中连廊', size: 42, draw: p => skybridge(p, [-18, 6, 0], [18, 6, 0]) }, dish: { name: '抛物面天线', size: 15, draw: p => dish(p, 5) }, reactor: { name: '反应堆', size: 13, draw: p => reactor(p, 2.4, 9) },
  pipes: { name: '管线', size: 15, draw: p => pipes(p, [[-6, 1, 3], [-6, 5, 3], [3, 5, 3], [3, 5, -4]], .32, 3, 2.4) }, shack: { name: '幸存者棚屋', size: 10, draw: p => { shack(p, 4, 3.4, 3, 1); } }, holo: { name: '全息屏', size: 13, draw: p => holo(p, 9, 5) },
};
