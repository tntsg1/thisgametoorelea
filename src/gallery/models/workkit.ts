// 图鉴三共用的零件：液压缸、履带行走架、警示条纹、栏杆、爬梯、百叶、碎混凝土、检修盖、六边形徽。单位米。
import { TAU, Convex, add, cross, dist, len, lerp, mul, norm, path, rect, sub, type B, type P2, type V3 } from './geo.ts';
import type { Mark, Model, Skin } from './skin.ts';
import { shell } from './bits.ts';
import { roadWheel, sprocket, track, VEH } from './gear.ts';
import { INSIDE } from './decks.ts';
import type { Finish } from '../types.ts';
import { SIGNAL, type Shape } from '../../shared/style.ts';
import { EMBLEM } from '../../shared/emblem.ts';

export const Z: V3 = [0, 0, 1], X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0];
/** 旋转体轮廓：没写圆角的补 0 */
export const L3 = (p: readonly (readonly number[])[]) => p.map(v => [v[0], v[1], v[2] ?? 0]);
/** 任意点列当轮廓用：只取前两个数 */
export const q2 = (p: readonly (readonly (number | undefined)[])[]): P2[] => p.map(v => [v[0]!, v[1]!]);
/** 工程设备材质：白壳、灰壳、警示黄、黑件、镀铬杆、镀锌件、混凝土 */
export const WORK: Model['mats'] = {
  ...INSIDE, ...VEH as unknown as Record<string, [Finish, Skin?]>,
  paint: ['paint', { color: '#a9afb1', rough: .42, chip: .40, wear: .3, dust: .30, dustColor: '#8d8474', size: .3 }], pgrey: ['paint', { color: '#59636a', rough: .5, chip: .4, wear: .3, dust: .32, dustColor: '#8d8474', size: .3 }], pcyan: ['paint', { color: '#2d7f9e', rough: .45, chip: .35, dust: .25, dustColor: '#8d8474' }],
  haz: ['paint', { color: '#d6a21f', rough: .5, chip: .45, wear: .4, dust: .28, dustColor: '#8d8474', size: .25 }], org: ['paint', { color: '#c4622a', rough: .5, chip: .4, wear: .35, dust: .28, dustColor: '#8d8474', size: .25 }], ink: ['paint', { color: '#15181a', rough: .6, chip: .3, dust: .3, dustColor: '#8d8474' }],
  rod: ['steel', { color: '#ccd2d6', rough: .14, chip: 0, dust: .05, metal: 1 }], zinc: ['steel', { color: '#8e969a', rough: .42, wear: .3, chip: .1, dust: .25, dustColor: '#8d8474' }], silver: ['alloy', { color: '#c6cdd1', rough: .26, wear: .25, chip: .05, dust: .16, dustColor: '#8d8474', size: .5 }], wear: ['steel', { color: '#a4a39d', rough: .30, wear: .5, chip: .3, dust: .25, dustColor: '#8b857a' }],
  conc: ['ceramic', { color: '#8d8b85', rough: .95, chip: 0, dust: .25, dustColor: '#a39d90', size: .18 }], cast: ['ceramic', { color: '#6f7072', rough: .93, chip: 0, dust: .05, size: .08 }], slurry: ['plastic', { color: '#5d5f61', rough: .28, chip: 0, dust: 0, wear: 0 }], rust: ['steel', { color: '#6e4632', rough: .85, metal: .3, chip: .1, dust: .3 }], mesh: ['steel', { color: '#4b5154', rough: .5, chip: .1, dust: .3, dustColor: '#8d8474' }],
  amber: ['lamp', { color: '#ff9a3c', glow: 1.6 }], alarm: ['lamp', { color: SIGNAL.alarm, glow: 1.6 }], scr: ['lamp', { color: '#a9c4d4', glow: .8 }],
};
/** 液压缸：a 是缸底耳环，c 是活塞杆耳环，k 是缸筒占的比例 */
export const jack = (b: B, a: V3, c: V3, r: number, k = .6, m = 'pgrey', port = true) => { const L = dist(a, c); if (L < r * 5) return; b.aim(a, sub(c, a), () => {
  b.m(m).lathe(L3([[0, r * .9], [r * .9, r * .9, r * .1], [r, r * 1.2, r * .1], [r, L * k - r * .8, r * .04], [r * 1.16, L * k - r * .8, r * .05], [r * 1.16, L * k, r * .08], [r * .66, L * k + r * .12], [0, L * k + r * .12]]), { dir: Z, seg: 24 });
  b.m('rod').cyl([0, 0, L * k], [0, 0, L - r * .7], r * .56, r * .56, 0, 18); b.m('dark'); for (const z of [0, L]) { b.prism([...Array.from({ length: 15 }, (_, i) => { const q = i / 14 * Math.PI + Math.PI; return [Math.cos(q) * r * .95, Math.sin(q) * r * .95] as P2; }), [r * .7, r * 1.15], [-r * .7, r * 1.15]].map(([y, w]) => [z + (z ? -w : w), y] as P2), -r * .5, r * .5, { plane: 'x', b: r * .06 }); }
  b.m('steel'); for (const z of [0, L]) b.cyl([-r * .95, 0, z], [r * .95, 0, z], r * .40, r * .40, r * .05, 14);
  if (port) { b.m('dark'); for (const z of [r * 1.9, L * k - r * 1.5]) b.box([0, r * 1.12, z], [r * .5, r * .5, r * .6], r * .06); b.m('rubber').tube([[0, r * 1.5, r * 1.9], [r * .2, r * 1.75, r * 3.2], [r * .2, r * 1.6, L * k - r * 3], [0, r * 1.45, L * k - r * 1.5]], r * .17, { n: 18, seg: 8 }); }
}, Math.abs(c[1] - a[1]) > L * .92 ? Z : Y); };
/** 警示条纹板：中心 p，朝 n，w 沿 up 的垂直方向 */
export const hazard = (b: B, p: V3, n: V3, w: number, h: number, up: V3 = Y, t = .012) => b.aim(p, n, () => { b.m('ink').box([0, 0, 0], [w, h, t], t * .2); const s = h * .8, k = Math.max(1, Math.round(w / s / 1.15)), q = w / k; b.m('haz'); for (let i = 0; i < k; i++) { const x = -w / 2 + q * i, e = Math.min(h * .7, q * .5); b.prism([[x, -h / 2], [x + q * .5, -h / 2], [Math.min(w / 2, x + q * .5 + e), h / 2], [x + e, h / 2]], t * .3, t * .62, { b: 0 }); } }, up);
/** 栏杆：立柱、上下两道横管、踢脚板。P 是地面上的折线 */
export const fence = (b: B, P: V3[], h = 1.05, m = 'haz', r = .021, kick = true) => { b.m(m); for (let i = 1; i < P.length; i++) { const a = P[i - 1], c = P[i], L = dist(a, c), n = Math.max(1, Math.round(L / 1.1)); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const p = lerp(a, c, j / n); b.cyl(p, [p[0], p[1] + h, p[2]], r, r, 0, 10); } for (const y of [h, h * .54]) b.cyl([a[0], a[1] + y, a[2]], [c[0], c[1] + y, c[2]], r, r, 0, 10); if (kick) { const d = norm(sub(c, a)), s = cross(Y, d), m2 = lerp(a, c, .5); b.aim([m2[0], m2[1] + .06, m2[2]], s, () => b.box([0, 0, 0], [L, .11, .006], 0)); } } for (const p of P) b.ball([p[0], p[1] + h, p[2]], r * 1.05, 10); };
/** 直爬梯：从 a 到 c，w 宽，out 朝外。踏杆和支脚都有 */
export const steps = (b: B, a: V3, c: V3, out: V3, w = .42, m = 'haz') => { const L = dist(a, c), d = norm(sub(c, a)), s = norm(cross(d, out)), n = Math.max(2, Math.round(L / .29)); b.m(m); for (const q of [-1, 1]) { b.cyl(add(a, s, q * w / 2), add(c, s, q * w / 2), .021, .021, .004, 10); for (const t of [.08, .92]) { const p = add(lerp(a, c, t), s, q * w / 2); b.cyl(p, add(p, out, -.13), .014, .014, 0, 8); } } b.m('zinc'); for (let i = 0; i < n; i++) { const p = lerp(a, c, (i + .5) / n); b.cyl(add(p, s, -w / 2), add(p, s, w / 2), .014, .014, 0, 8); } };
/** 百叶窗：外框、斜叶片、四角螺栓。中心 p 朝 n */
export const vents = (b: B, p: V3, n: V3, w: number, h: number, k: number, frame = 'pgrey', up: V3 = Y) => b.aim(p, n, () => { const e = Math.min(w, h) * .09; b.m('black').box([0, 0, -.005], [w - e, h - e, .02], 0); b.m(frame).prism(rect(w, h, e * .6), 0, .035, { b: .005, holes: [rect(w - e * 2, h - e * 2, e * .3)] }); b.m('mesh'); for (let i = 0; i < k; i++) b.box([0, -h / 2 + e + (h - e * 2) / k * (i + .5), .014], [w - e * 1.9, (h - e * 2) / k * .74, .006], 0, [.62, 0, 0]); b.m('steel'); for (const x of [-1, 1]) for (const y of [-1, 1]) b.bolt([x * (w / 2 - e * .5), y * (h / 2 - e * .5), .035], Z, e * .16); }, up);
/** 检修盖：四周细缝、凸边、铰链两只、按压锁两只 */
export const cover = (b: B, p: V3, n: V3, w: number, h: number, m = 'paint', up: V3 = Y) => b.aim(p, n, () => { const r = Math.min(w, h) * .08; b.m('black').prism(rect(w + .02, h + .02, r), -.01, .003, { b: 0 }); b.m(m).prism(rect(w, h, r), -.01, .016, { b: .005, wear: .008 }); b.m('dark'); for (const s of [-1, 1]) { b.cyl([-w / 2 - .004, s * h * .30 - .04, .016], [-w / 2 - .004, s * h * .30 + .04, .016], .011, .011, .002, 10); b.box([w / 2 - .06, s * h * .28, .018], [.055, .036, .012], .003); } }, up);
/** 车灯组：矩形灯壳里两只圆灯 */
export const flood = (b: B, p: V3, d: V3, w = .30, h = .16) => b.aim(p, d, () => { b.m('dark').box([0, 0, -.04], [w, h, .12], .014); b.m('zinc').box([0, -h * .5 - .03, -.05], [w * .3, .07, .03], .004); for (const x of [-.24, .24]) { b.m('silver').pipe([x * w, 0, .012], [x * w, 0, .034], h * .38, h * .31, .003, 20); b.m('lamp').cyl([x * w, 0, .008], [x * w, 0, .022], h * .31, h * .31, .003, 20); } });
/** 旋转警灯 */
export const beacon = (b: B, p: V3, r = .06, m = 'amber') => { b.m('ink').cyl(p, add(p, Y, r * .5), r * 1.15, r * 1.1, r * .1, 18); b.m(m).lathe(L3([[0, r * .5], [r * .95, r * .5], [r * .92, r * 1.9, r * .3], [0, r * 2.1]]), { at: p, seg: 18 }); };
/** 一块碎混凝土：随机凸体，断面粗糙，偶尔露一截钢筋 */
export const chunk = (b: B, p: V3, r: number, bar = false, m = 'conc') => { const P: V3[] = Array.from({ length: 9 }, () => { const u = b.rnd() * 2 - 1, a = b.rnd() * TAU, s = Math.sqrt(1 - u * u), k = r * (.72 + b.rnd() * .4); return [Math.cos(a) * s * k, u * k * .72, Math.sin(a) * s * k]; }); b.m(m, .78 + b.rnd() * .4).at(p, [b.rnd() * .6, b.rnd() * TAU, b.rnd() * .6], () => { b.hull(P, r * .05, 0); if (bar) { b.m('rust').tube([[-r * .5, 0, 0], [-r * 1.25, r * .15, r * .1], [-r * 1.6, r * .42, -r * .1]], Math.max(.007, r * .045), { n: 6, seg: 7 }); } }); };
/** 折线加厚成一条带子的轮廓，t 朝折线前进方向的左侧 */
export const band = (P: readonly P2[], t: number): P2[] => { const n = P.length, N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l] as P2; }); return [...P, ...P.map((p, i) => [p[0] + N[i][0] * t, p[1] + N[i][1] * t] as P2).reverse()]; };
/** 圆弧上的点：圆心 (cx, cy)，半径 r，角度 a0–a1（弧度） */
export const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 12): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
/** 分板的外壳，缝里衬黑。cuts 是分板的平面 */
export const cased = (b: B, c: Convex, m: string, t: number, cuts: [V3, number][] = [], gap = .010, bevel = .008, tint = .05) => { b.m('black').conv(c.inner(t * .8), 0); b.m(m); shell(b, c, t, gap, bevel, cuts, tint); };
/** 沿凸体表面的一排螺栓：从体内 a–c 连线上沿 d 射出 */
export const bolts = (b: B, C: Convex, a: V3, c: V3, n: number, d: V3, r = .014, m = 'steel') => { b.m(m); for (let i = 0; i < n; i++) { const [p, k] = C.hit(lerp(a, c, n > 1 ? i / (n - 1) : .5), d); b.bolt(p, k, r); } };
export interface Crawl { x: number; z: number; L: number; h: number; w: number; /** 外侧朝向 */ s: 1 | -1; n?: number; pitch?: number; rim?: string; guard?: string; teeth?: number }
/** 一只履带行走架：后驱动轮、前诱导轮、负重轮、托带轮、侧梁、护板、张紧缸 */
export const crawler = (b: B, o: Crawl) => { const { x, z, L, h, w, s } = o, t = h * .062, R = h / 2 - t, n = o.n ?? 4, rw = h * .17, zf = L / 2 - h / 2, W = w * .74, rim = o.rim ?? 'pgrey'; b.at([x, 0, z], 0, () => {
  sprocket(b, 0, h / 2, -zf, R * 1.0, W, o.teeth ?? 13, s, 'track'); roadWheel(b, 0, h / 2, zf, R * .97, W, s, rim); const P: [number, number, number][] = [[-zf, h / 2, R * .97], [zf, h / 2, R * .97]];
  for (let i = 0; i < n; i++) { const q = -zf + zf * 2 * (i + .5) / n; roadWheel(b, 0, rw + t, q, rw, W, s, rim); P.push([q, rw + t, rw]); }
  for (const q of n > 3 ? [-zf * .42, zf * .42] : [0]) { b.m('dark').cyl([-W * .38, h - t * 1.7 - h * .06, q], [W * .38, h - t * 1.7 - h * .06, q], h * .06, h * .06, .006, 16); P.push([q, h - t * 1.7 - h * .06, h * .06]); }
  track(b, { x: 0, w, t, pitch: o.pitch ?? h * .16, sag: .008, on: P });
  // 侧梁夹在两片负重轮的外侧，露出轮心
  for (const q of [-1, 1]) { b.m(o.guard ?? 'pgrey').prism(path([[-zf * .82, h * .36, h * .05], [-zf * .74, h * .27, h * .05], [zf * .74, h * .27, h * .05], [zf * .82, h * .36, h * .05], [zf * .70, h * .66, h * .06], [-zf * .70, h * .66, h * .06]]), q * W * .56 - .016, q * W * .56 + .016, { plane: 'x', b: .006, wear: .01, holes: [path([[-zf * .48, h * .42], [-zf * .10, h * .42], [-zf * .10, h * .56], [-zf * .44, h * .56]], h * .03), path([[zf * .10, h * .42], [zf * .48, h * .42], [zf * .44, h * .56], [zf * .10, h * .56]], h * .03)] }); b.m('steel'); for (const k of [-.66, -.29, 0, .29, .66]) b.bolt([q * W * .56 + q * .016, h * .32, zf * k], [q, 0, 0], h * .016); }
  b.m('dark').box([0, h * .5, 0], [W * 1.1, h * .13, zf * 1.1], .01); jack(b, [0, h * .5, zf * .18], [0, h * .5, zf * .80], h * .075, .62, 'dark', false);
  // 上护板
  b.m(o.guard ?? 'pgrey').prism(band([[-L * .40, h * 1.03], [-L * .28, h * 1.085], [L * .28, h * 1.085], [L * .40, h * 1.03]], .016), -w * .54, w * .54, { plane: 'x', b: .004 }); b.m('dark'); for (const q of [-.25, .25]) b.box([s * w * .52, h * .87, L * q], [.03, h * .42, .07], .006);
}); };
/** 平板电脑：桌边或支架上的操作终端，屏幕朝 +z */
export const tablet = (b: B, w = .30, h = .21) => { b.m('ink').prism(rect(w, h, .02), -.008, .008, { b: .003 }); b.m('scr').prism(rect(w - .03, h - .03, .008), .006, .0095, { b: 0 }); b.m('black'); for (const [x, y, u, v] of [[-.22, .10, .38, .5], [.24, .22, .34, .22], [.24, -.12, .34, .3]] as const) b.box([x * w, y * h, .010], [u * w, v * h, .001], 0); b.m('haz'); for (const x of [-1, 1]) for (const y of [-1, 1]) b.box([x * (w / 2 - .01), y * (h / 2 - .01), 0], [.03, .03, .022], .004); };
/** 势力徽记喷漆：图形取自共享的 EMBLEM */
export const sign = (shape: Shape, at: V3, n: V3, h: number, color: string, o: { up?: V3; worn?: number; glow?: number } = {}): Mark => ({ text: '', at, n, h, ratio: 1, color, worn: .15, ...o, draw: (g, w) => { const e = EMBLEM[shape]; g.save(); g.scale(w / 24, w / 24); if (e.fill) g.fill(new Path2D(e.fill), 'evenodd'); if (e.line) { g.lineWidth = 1.6; g.lineCap = 'round'; g.stroke(new Path2D(e.line)); } g.restore(); } });
/** 喷字 */
export const text = (t: string, at: V3, n: V3, h: number, color = '#23282b', o: Partial<Mark> = {}): Mark => ({ text: t, at, n, h, color, worn: .15, ...o });
export { len, mul };
/** 硬壳箱：盖子向后掀开 a 弧度，箱里填泡棉，holes 是泡棉上挖空的轮廓 (x, z)。底面中心在原点，锁扣在 +z；fn 画箱里的东西（原点在泡棉顶面） */
export const hardcase = (b: B, w: number, d: number, h: number, o: { a?: number; shell?: string; foam?: string; metal?: string; r?: number; holes?: P2[][]; deep?: number; fn?: () => void; lid?: () => void } = {}) => { const m = o.shell ?? 'pgrey', f = o.foam ?? 'ink', k = o.metal ?? 'zinc', r = o.r ?? Math.min(w, d) * .06, t = Math.max(.004, h * .05), top = h * .90, deep = o.deep ?? top * .7;
  b.m(m).prism(rect(w, d, r), 0, t, { plane: 'y', b: t * .3 }).prism(rect(w, d, r), t * .8, h, { plane: 'y', b: t * .4, holes: [rect(w - t * 2.4, d - t * 2.4, r * .7)] }); b.m(f).prism(rect(w - t * 2.6, d - t * 2.6, r * .7), t, top, { plane: 'y', b: t * .3, holes: o.holes }); if (o.holes) b.m('black').box([0, top - deep, 0], [w - t * 4, .002, d - t * 4], 0);
  b.m('ink').both(() => { for (const s of [-1, 1]) b.box([w / 2 - r * .25, h * .5, s * (d / 2 - r * .25)], [r * .9, h * .96, r * .9], r * .12); }); for (const x of [-.28, .28]) { b.m('ink').box([x * w, h * .80, d / 2 + t * .5], [Math.min(.07, w * .10), h * .30, t * 2.2], t * .4); b.m(k).box([x * w, h * .84, d / 2 + t * 1.8], [Math.min(.04, w * .06), h * .12, t], t * .3); } b.m('rubber').tube([[-w * .09, h * .5, d / 2], [-w * .085, h * .5, d / 2 + h * .22], [w * .085, h * .5, d / 2 + h * .22], [w * .09, h * .5, d / 2]], h * .045, { n: 24, seg: 10 });
  b.at([0, h * 1.01, -d / 2 + t * .5], [-(o.a ?? 1.85), 0, 0], () => { const H = h * .30; b.m(m).prism(rect(w, d, r, 0, d / 2), H - t, H, { plane: 'y', b: t * .3 }).prism(rect(w, d, r, 0, d / 2), 0, H - t * .8, { plane: 'y', b: t * .3, holes: [rect(w - t * 2.4, d - t * 2.4, r * .7, 0, d / 2)] }); b.m(f).box([0, H - t * 1.6, d / 2], [w - t * 2.6, t * 1.4, d - t * 2.6], 0); const n = Math.max(4, Math.round(w / .07)); for (let i = 0; i < n; i++) b.box([(i - (n - 1) / 2) * (w - t * 6) / n, H * .55, d / 2], [(w - t * 6) / n * .55, H * .45, d - t * 7], t * .5); o.lid?.(); }); b.m(k); for (const x of [-.32, .32]) b.cyl([x * w - w * .05, h * 1.01, -d / 2 - t * .4], [x * w + w * .05, h * 1.01, -d / 2 - t * .4], t * .9, t * .9, t * .2, 14);
  b.at([0, top, 0], 0, () => o.fn?.()); };
