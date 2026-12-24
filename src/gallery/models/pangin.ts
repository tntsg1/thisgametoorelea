// “盘古”托卡马克的内部（1057、1067）。原文只写到氘氚一代聚变和所在地；包层、偏滤器、双层真空室、绕组和中性束的内部都照大型托卡马克的通行做法推测。
// 沿两台中性束的连线竖切。局部坐标：x 是束线方向（主半径），y 向上，留下 z<0 的一侧。
import { Convex, TAU, circle, rect, type B, type P2, type V3 } from './geo.ts';
import { hollow } from './crawlin.ts';
import { box, slab } from './mech.ts';
import type { Model } from './skin.ts';
import type { Lamp } from '../types.ts';

export const H = 9.2, N = 16, DA = TAU / N, CA = 2.5 * DA;
const C = Math.cos(CA), S = Math.sin(CA), PI = Math.PI;
/** 局部坐标换成展品坐标 */
export const loc = (x: number, y: number, z: number): V3 => [x * C + z * S, y, -x * S + z * C];
export const CUTP: [number, number, number, number] = [-S, 0, -C, 0];
/** D 形截面：主半径、小半径、三角形变、拉长比，t 从外侧转起 */
export const dee = (R: number, a: number, d: number, k: number, t: number, min = 0): P2 => [Math.max(min, R + a * Math.cos(t + d * Math.sin(t))), k * a * Math.sin(t)];
export const polar = (r: number, y: number, a: number): V3 => [Math.cos(a) * r, y, -Math.sin(a) * r];
const VD = (a: number, t: number) => dee(6.35, a, .40, 1.56, t);
/** 直线和真空室截面的交点：返回截面角 t。p 是起点（在外面），d 指向里 */
const hit = (a: number, p: P2, d: P2) => { let lo = 0, hi = 3.2; const ins = (s: number) => { const x = p[0] + d[0] * s, y = p[1] + d[1] * s, q = Math.min(1, Math.abs(y) / (1.56 * a)), t = Math.asin(q) * Math.sign(y); return x < VD(a, t)[0]; }; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ins(m)) hi = m; else lo = m; } return Math.asin(Math.max(-1, Math.min(1, (p[1] + d[1] * hi) / (1.56 * a)))); };
const UP = .62, LO = -.42, PH = .075;
/** 三层窗口在截面上的开口范围 */
const holes = (a: number) => { const e = (o: P2, r: number, h: number): [number, number] => { const d: P2 = [Math.cos(r), Math.sin(r)], q = [-h, h].map(k => hit(a, [o[0] + d[0] * 1.2 - d[1] * k, o[1] + d[1] * 1.2 + d[0] * k], [-d[0], -d[1]])); return [Math.min(q[0], q[1]), Math.max(q[0], q[1])]; }; const eq = Math.asin(.64 / (1.56 * a)); return [e([8.45, -4], LO, .49), [-eq, eq] as [number, number], e([8.55, 4], UP, .54)]; };
/** 真空室的一层壁：主体，加上两台束线处留了窗口的窄条 */
const wall = (b: B, m: string, a: number, half: boolean, side: 1 | -1, t: number) => {
  const F = (f: number, v: number): V3 => { const [r, y] = VD(a, v); return polar(r, H + y, f); }, o = holes(a), gaps: [number, number][] = [[o[2][1], TAU + o[0][0]], [o[0][1], o[1][0]], [o[1][1], o[2][0]]]; b.m(m);
  for (const f of half ? [0] : [0, PI]) { if (half) b.tile(F, [PH, PI - PH, 0, TAU], { t, b: 0, side, nu: 28, nv: 44 }); else b.loft((u, v) => F(f + PH + (PI - PH * 2) * u, v * TAU), 44, 40, { caps: false }); }
  for (const f of [0, PI]) for (const [p, q] of gaps) b.tile(F, [f - PH - .002, f + PH + .002, p, q], { t, b: 0, side, nu: 2, nv: q - p > 2 ? 30 : 6 });
};
/** 真空室外壁（合上时看到的那一层），两台束线处的三层窗口是通的 */
export const vessel = (b: B) => wall(b, 'ves', 2.62, false, 1, .05);
/** 沿 x 的方管：外形高 h、宽 w，四块板 */
export const duct = (b: B, m: string, x0: number, x1: number, y: number, h: number, w: number, t: number, bv = .03) => { const x = (x0 + x1) / 2, L = x1 - x0; b.m(m); for (const s of [-1, 1]) b.box([x, y + s * (h - t) / 2, 0], [L, t, w], bv).box([x, y, s * (w - t) / 2], [L, h - t * 2 + .01, t], Math.min(bv, t * .3)); };
/** 套在方管外面的框 */
export const frame = (b: B, m: string, x: number, y: number, h: number, w: number, d: number, t: number) => duct(b, m, x - d / 2, x + d / 2, y, h, w, t, 0);
/** 束线处的窗口：上斜口和下排气口做成通的管道 */
export const ports = (b: B) => {
  b.at([8.55, H + 4.0, 0], [0, 0, UP], () => { duct(b, 'ves', -1.62, 2.5, 0, 1.15, 1.15, .07); b.m('cryo').box([2.55, 0, 0], [.18, 1.42, 1.42], .03); b.m('zinc'); for (const s of [-1, 1]) for (const q of [-.5, 0, .5]) b.cyl([2.64, s * .62, q], [2.70, s * .62, q], .045, .045, 0, 6).cyl([2.64, q, s * .62], [2.70, q, s * .62], .045, .045, 0, 6); });
  b.at([8.45, H - 4.0, 0], [0, 0, LO], () => { duct(b, 'ves', -1.7, 2.62, 0, 1.05, 1.15, .07); b.m('casing').prism(rect(1.15, 1.05, .04), 2.60, 2.68, { plane: 'x', holes: [circle(.42, 30)] }).pipe([2.66, 0, 0], [3.45, 0, 0], .46, .41, .02, 36); b.m('blk2').cyl([3.45, 0, 0], [3.6, 0, 0], .46, .40, .03, 30); });
};
/** 中性束注入器的壳：窄颈、扩口、真空箱、源筒，都是空心的 */
export const beamline = (b: B) => {
  duct(b, 'ves', 8.76, 13.1, H, 1.35, 1.30, .07); frame(b, 'cryo', 12.35, H, 2.10, 2.0, .30, .36);
  hollow(b, Convex.hull([[12.6, H - .75, -.75], [12.6, H + .75, -.75], [12.6, H - .75, .75], [12.6, H + .75, .75], [14.0, H - 1.6, -1.45], [14.0, H + 1.6, -1.45], [14.0, H - 1.6, 1.45], [14.0, H + 1.6, 1.45]]), 'beam', .10, [[-1, 0, 0], [1, 0, 0]], [], 'nbin', .01, .02);
  duct(b, 'beam', 14.0, 18.5, H, 3.4, 3.1, .12, .05); for (const s of [-1, 1]) b.m('nbin').slab([16.25, H + s * 1.572, 0], [4.48, .012, 2.84]).slab([16.25, H, s * 1.422], [4.48, 3.12, .012]); b.m('beam').prism(rect(3.1, 3.4, .06, 0, H), 18.48, 18.62, { plane: 'x', b: .02, holes: [circle(1.10, 40, 0, H)] }); for (let k = 0; k < 5; k++) frame(b, 'beam', 14.5 + k * .9, H, 3.72, 3.42, .14, .20);
  b.m('casing').pipe([18.6, H, 0], [19.3, H, 0], 1.28, 1.08, .05, 56); b.m('pf').lathe([[.86, 0], [1.0, 0, .05], [.94, 1.4, .08], [.0, 1.4], [0, 1.28], [.80, 1.28, .05]], { at: [19.3, H, 0], dir: [1, 0, 0], loop: true, seg: 56 }); b.m('blk2').cyl([20.7, H, 0], [20.9, H, 0], .62, .55, .04, 44);
};

/** 绕组断面：钢套里一根中间通液氦的铜芯，只在剖面附近做一小段 */
const winding = (b: B, r: number, y: number, w: number, h: number, nx: number, ny: number, s: number) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = s * (r - w / 2 + w * (i + .5) / nx), q = y - h / 2 + h * (j + .5) / ny, a = Math.min(w / nx, h / ny) * .86; b.m('wjack', .9 + ((i + j) & 1) * .2).slab([x, q, -.07], [w / nx * .86, h / ny * .86, .24]); b.m('icu').cyl([x, q, .06], [x, q, -.14], a * .36, a * .36, 0, 8); b.m('icool').slab([x, q, -.03], [a * .20, a * .20, .20]); } };
const seg = (f0: number, f1: number, p: P2[], b: B, bev = 0) => b.hull(p.flatMap(([r, y]) => [polar(r, H + y, f0), polar(r, H + y, f1)]), bev);
/** 沿环向的小段 */
const cols: [number, number][] = [[-.05, PH], ...Array.from({ length: 18 }, (_, i) => [PH + (PI - PH * 2) * i / 18, PH + (PI - PH * 2) * (i + 1) / 18] as [number, number]), [PI - PH, PI + .05]];

export const panguIn = (b: B) => b.at([0, 0, 0], [0, CA, 0], () => {
  // 双层真空室：内壁、两层之间的环向筋和屏蔽块
  wall(b, 'vesi', 2.32, true, -1, .05); const o1 = holes(2.47), open = (t: number, pad = .06) => o1.some(([p, q]) => t > p - pad && t < q + pad);
  for (let i = 0; i < 26; i++) { const t = -1.36 + i / 26 * TAU, tt = t > PI ? t - TAU : t; if (open(tt)) continue; b.m('vesi', .8).tile((f, q) => { const [r, y] = VD(2.35 + q * .22, t); return polar(r, H + y, f); }, [-.02, PI + .02, 0, 1], { t: .035, b: 0, nu: 24, nv: 1 }); const u = t + TAU / 26, uu = u > PI ? u - TAU : u; if (open((tt + uu) / 2, .10) && Math.abs(tt) < 1.6) continue; for (const f of [0, PI]) for (const [a0, a1, m] of [[2.37, 2.46, 'shield'], [2.48, 2.56, 'icool']] as const) b.m(m).hull([t + .035, u - .035].flatMap(v => [a0, a1].flatMap(a => { const [r, y] = VD(a, v); return [polar(r, H + y, f - .03), polar(r, H + y, f + .05)]; })), 0); }
  for (const [p, q] of o1) for (const t of [p, q]) for (const f of [0, PI]) b.m('vesi', .8).tile((g, w) => { const [r, y] = VD(2.33 + w * .27, t); return polar(r, H + y, g); }, [f - PH, f + PH, 0, 1], { t: .04, b: 0, nu: 1, nv: 1 });
  // 包层：模块本体、钨的第一壁指片、模块里的冷却水孔
  const dt = 5.13 / 18; cols.forEach(([f0, f1], c) => { const port = c === 0 || c === cols.length - 1; for (let k = 0; k < 18; k++) { if (port && (k === 0 || k === 3 || k === 6)) continue; const t0 = -1 + k * dt + .006, t1 = -1 + (k + 1) * dt - .006, P = (a: number, t: number, f: number) => { const [r, y] = VD(a, t); return polar(r, H + y, f); }, g = .004; b.m('mod', .92 + ((c + k) % 3) * .08).hull([t0, t1].flatMap(t => [2.27, 2.03].flatMap(a => [P(a, t, f0 + g), P(a, t, f1 - g)])), port ? .02 : 0); for (let i = 0; i < 4; i++) { const u0 = t0 + (t1 - t0) * (i + .04) / 4, u1 = t0 + (t1 - t0) * (i + .96) / 4; b.m('tung', .9 + (i & 1) * .2).hull([u0, u1].flatMap(t => [2.03, 1.965].flatMap(a => [P(a, t, f0 + g), P(a, t, f1 - g)])), 0); } if (port) for (let i = 0; i < 3; i++) { const [r, y] = VD(2.17, t0 + (t1 - t0) * (i + .5) / 3), x = c ? -r : r; b.m('iblue').cyl([x, H + y, .05], [x, H + y, -.12], .035, .035, 0, 10); } } });
  // 偏滤器：盒体、内外靶板、中间的穹顶；靶板后面是水冷铜管
  const M = 26; for (let i = 0; i < M; i++) { const f0 = i ? PI * i / M + .006 : -.05, f1 = i < M - 1 ? PI * (i + 1) / M - .006 : PI + .05; b.m('mod', .85); seg(f0, f1, [[4.74, -3.16], [6.60, -3.16], [6.04, -3.44], [5.07, -3.44], [5.50, -3.54]], b); b.m('mod', 1.05); seg(f0, f1, [[4.76, -3.15], [4.90, -3.15], [4.62, -2.42], [4.72, -2.42]], b, .01); seg(f0, f1, [[6.56, -3.15], [6.42, -3.15], [6.98, -2.50], [6.88, -2.50]], b, .01); b.m('tung', .8); seg(f0, f1, [[4.91, -3.14], [4.96, -3.14], [4.73, -2.42], [4.78, -2.42]], b, 0); seg(f0, f1, [[6.41, -3.14], [6.36, -3.14], [6.87, -2.50], [6.81, -2.50]], b, 0); seg(f0, f1, [[5.28, -3.15], [5.98, -3.15], [5.46, -2.86], [5.80, -2.86], [5.63, -2.80]], b, .01); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { b.m('icu').cyl([s * (4.86 - i * .035), H - 3.05 + i * .11, .05], [s * (4.86 - i * .035), H - 3.05 + i * .11, -.12], .026, .026, 0, 8).cyl([s * (6.50 + i * .070), H - 3.05 + i * .10, .05], [s * (6.50 + i * .070), H - 3.05 + i * .10, -.12], .026, .026, 0, 8); } for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.m('iblue').cyl([s * (5.12 + i * .28), H - 3.30, .05], [s * (5.12 + i * .28), H - 3.30, -.12], .05, .05, 0, 10);
  // 等离子体：外层半透明，里面三层越来越亮；下面两条腿落到靶板上
  const PL = (a: number, k = 1.62) => (u: number, v: number): V3 => { const [r, y] = dee(6.32 + (1.6 - a) * .10, a, .35 * a / 1.6, k, v * TAU); return polar(r, H + y, -.04 + (PI + .08) * u); }; b.m('pglass').loft(PL(1.60), 40, 36, { caps: false }); b.m('pglass').loft(PL(1.30), 36, 30, { caps: false }).loft(PL(.98), 34, 26, { caps: false }); b.m('pmid').loft(PL(.62), 32, 24, { caps: false }); b.m('pcore').loft(PL(.30), 30, 18, { caps: false });
  for (const [r1, y1] of [[4.93, -2.86], [6.48, -2.86]]) b.m('pglass').tile((f, q) => polar(5.76 + (r1 - 5.76) * q, H - 2.58 + (y1 + 2.58) * q, f), [-.04, PI + .04, 0, 1], { t: .03, b: 0, nu: 26, nv: 3 });
  // 绕组断面：中心螺线管和三对极向场线圈
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) winding(b, 1.35, H - 5.25 + i * 2.1, 1.10, 1.78, 4, 6, s); for (const [r, y, w, h] of [[4.35, 6.95, .95, 1.0], [8.85, 6.35, .85, .95], [11.55, 3.05, .80, 1.05]] as const) for (const q of [-1, 1]) winding(b, r, H + q * y, w - .10, h - .10, 4, 4, s); }
  // 螺线管轴孔里的拉杆和液氦管；支座里的引线
  b.m('isteel').cyl([0, H - 6.7, -.16], [0, H + 6.5, -.16], .10, .10, 0, 16); for (const [x, m] of [[-.36, 'iblue'], [.36, 'iblue'], [-.20, 'ibrass'], [.20, 'ibrass']] as const) b.m(m).tube([[x, .7, -.30], [x, H + 6.4, -.30]], .055, { n: 2, seg: 10 }); for (let i = 0; i < 12; i++) b.m('iframe').pipe([0, H - 6 + i * 1.09, 0], [0, H - 5.96 + i * 1.09, 0], .60, .10, 0, 30); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.m(i === 1 ? 'icu' : 'iblue').tube([[s * (.5 + i * .3), .70, -.5], [s * (.5 + i * .3), H - 7.0, -.5]], .07, { n: 2, seg: 10 });
  b.both(() => {
    // 上斜口：四根微波波导和末端的反射镜；下排气口：低温泵的冷板
    b.at([8.55, H + 4.0, 0], [0, 0, UP], () => { for (const y of [-.30, .02, .34]) { b.m('icu').pipe([-1.3, y, -.10], [2.46, y, -.10], .085, .065, 0, 18).pipe([-1.3, y, -.36], [2.46, y, -.36], .085, .065, 0, 18); } for (const x of [-.6, .5, 1.6]) { b.m('iframe').box([x, .02, -.27], [.06, 1.0, .50], .005); } b.m('mirror').box([-1.42, .02, -.24], [.05, .95, .42], .01, [0, 0, .5]); });
    b.at([8.45, H - 4.0, 0], [0, 0, LO], () => { for (let i = 0; i < 9; i++) b.m('ialu', .9 + (i & 1) * .2).box([1.0 + i * .17, 0, -.24], [.02, .80, .46], .003, [0, 0, .5]); b.m('iblue').tube([[.9, .34, -.05], [3.40, .34, -.05]], .03, { n: 2, seg: 8 }).tube([[.9, -.34, -.05], [3.40, -.34, -.05]], .03, { n: 2, seg: 8 }); b.m('iframe').cyl([2.75, 0, -.0], [3.30, 0, -.0], .24, .24, .03, 24); b.m('isteel').cyl([3.28, 0, 0], [3.46, 0, 0], .06, .06, 0, 12); b.m('idark').box([-.55, 0, -.28], [.05, .90, .56], .01, [0, 0, .7]); });
    // 离子源：六只射频激励筒，后面是电源匣
    for (const y of [-.50, 0, .50]) for (const z of [0, -.46]) { if (z && Math.abs(y) > .3) { if (Math.hypot(y, z) > .66) continue; } b.m('iwhite').pipe([19.55, H + y, z], [20.25, H + y, z], .19, .165, 0, 28); for (let i = 0; i < 7; i++) b.m('icu').ring([19.64 + i * .085, H + y, z], [1, 0, 0], .215, .017, 26, 6); b.m('pedge').cyl([19.5, H + y, z], [20.15, H + y, z], .11, .09, .03, 18); b.m('isteel').cyl([20.25, H + y, z], [20.32, H + y, z], .20, .20, .01, 24); b.m('ibrass').cyl([20.32, H + y, z], [20.56, H + y, z], .03, .03, 0, 8); } b.m('iframe').lathe([[.80, 0], [.80, .06], [.24, .06], [.24, 0]], { at: [19.36, H, 0], dir: [1, 0, 0], loop: true, seg: 40 });
    // 五道加速栅：铜板上开着成排的缝，中间用瓷柱隔开
    for (let g = 0; g < 5; g++) { const x = 19.2 - g * .28, m = g < 2 ? 'icu' : 'isteel'; for (let i = 0; i < 9; i++) box(b, m, [x, H - .72 + i * .18, -.34], [.045, .10, .78], 1, .004); b.m(m).box([x, H, -.76], [.055, 1.60, .06], .004); for (const s of [-1, 1]) { b.box([x, H + s * .84, -.36], [.055, .08, .84], .004); if (g < 4) for (const z of [-.10, -.6]) b.m('iwhite').cyl([x - .02, H + s * .86, z], [x - .26, H + s * .86, z], .045, .045, .01, 12), b.m(m); } }
    // 中和器、残余离子收集器：一叠水平铜板夹着束流；再往前是张开的量热计
    for (const [x0, x1, m, n] of [[16.75, 17.75, 'icu', 5], [15.45, 16.45, 'mod', 5]] as const) { for (let i = 0; i < n; i++) { const y = H - .64 + i * .32; box(b, m, [(x0 + x1) / 2, y, -.42], [x1 - x0, .035, .90], 1, .004); b.m('iblue').tube([[x0 + .1, y + .03, .0], [x1 - .1, y + .03, .0]], .016, { n: 2, seg: 6 }); } for (const x of [x0 + .12, x1 - .12]) { box(b, 'iframe', [x, H, -.92], [.08, 1.55, .06]); box(b, 'iframe', [x, H - 1.18, -.5], [.08, .80, .08]); } } for (const s of [-1, 1]) { b.m('icu').box([14.78, H + s * .62, -.40], [1.0, .05, .86], .006, [0, 0, s * -.22]); for (let i = 0; i < 5; i++) b.m('iblue').tube([[14.36 + i * .20, H + s * (.76 - i * .044), .0], [14.36 + i * .20, H + s * (.76 - i * .044), -.80]], .02, { n: 2, seg: 6 }); b.m('iframe').cyl([14.9, H + s * .66, -.5], [14.9, H + s * 1.5, -.5], .045, .045, 0, 12); }
    // 后墙一整面低温泵冷板，液氦管在上下
    for (let i = 0; i < 26; i++) b.m('ialu', .85 + (i % 3) * .1).box([14.35 + i * .155, H, -1.24], [.018, 2.55, .22], .002, [0, .62, 0]); for (const s of [-1, 1]) { b.m('iblue').tube([[14.2, H + s * 1.36, -1.20], [18.35, H + s * 1.36, -1.20]], .06, { n: 2, seg: 10 }); b.m('ibrass').tube([[14.2, H + s * 1.36, -1.02], [18.35, H + s * 1.36, -1.02]], .03, { n: 2, seg: 8 }); }
    // 束流：三根细束，从栅极一直到等离子体
    for (const y of [-.32, 0, .32]) b.m('beamc').cyl([19.1, H + y, -.10], [8.05, H + y * .45, -.10], .045, .035, 0, 10);
    // 箱顶的灯和窄颈里的闸阀
    slab(b, 'iwarm', [15.2, H + 1.54, -.55], [.9, .03, .08]); slab(b, 'iwarm', [17.2, H + 1.54, -.55], [.9, .03, .08]); box(b, 'isteel', [12.36, H + .98, -.28], [.10, .62, .80], 1, .01);
  });
});
const L = (name: string, p: V3, color: string, r: number, k: number): Lamp => ({ name, at: loc(...p), color, r, k });
export const LAMPSP: Lamp[] = [L('等离子体', [6.3, H, -1.9], '#ffb0da', 6, 5), L('等离子体', [-6.3, H, -1.9], '#ffb0da', 6, 5), L('等离子体', [0, H + .5, -6.3], '#ffb0da', 7, 4), L('注入器', [16.2, H + 1.1, -.4], '#fff0d8', 4, .8), L('注入器', [-16.2, H + 1.1, -.4], '#fff0d8', 4, .8), L('离子源', [19.8, H, -.2], '#ffc0e2', 1.8, .5), L('离子源', [-19.8, H, -.2], '#ffc0e2', 1.8, .5)];
export const INP: Model['mats'] = { nbin: ['steel', { color: '#8f979a', rough: .4, wear: .05, chip: 0, dust: .04, size: 1.2 }], vesi: ['steel', { color: '#a2a9ac', rough: .32, wear: .05, chip: 0, dust: .02, size: 1.2, cap: '#c6ccd0' }], shield: ['steel', { color: '#4b5560', rough: .6, chip: 0, size: .8, cap: '#55616e' }], mod: ['steel', { color: '#a3a7a8', rough: .42, wear: .06, chip: 0, dust: .02, size: .8, cap: '#9aa3a8' }], tung: ['steel', { color: '#7b8084', rough: .5, wear: .1, chip: 0, dust: .02, size: .5, cap: '#3f444a' }], wjack: ['steel', { color: '#6c7276', rough: .5, chip: 0, size: .5, cap: '#8f989d' }], pglass: ['glass', { color: '#ff7ac0', rough: .3, opacity: .20, cap: '#c85a9c' }], pedge: ['lamp', { color: '#d1569f', glow: .55 }], pmid: ['lamp', { color: '#e070b4', glow: .75, cap: '#e58cc4' }], pcore: ['lamp', { color: '#ffd4ec', glow: 1.3, cap: '#ffd9ee' }], beamc: ['lamp', { color: '#9ad4ff', glow: 1.1 }], mirror: ['silver', { color: '#dfe6ea', rough: .06, chip: 0, dust: 0 }] };
const R = (name: string, p: V3, d: V3, r: number) => ({ name, at: loc(...p), dir: [d[0] * C + d[2] * S, d[1], -d[0] * S + d[2] * C] as V3, inner: true, r, guess: true });
export const ROOMSP: Model['parts'] = [R('等离子体', [6.3, H + .4, 0], [.2, .4, 1], 3.6), R('包层模块', [-4.4, H + 1.2, 0], [-.3, .3, 1], 1.8), R('偏滤器', [5.6, H - 3.0, 0], [0, -.6, 1], 1.5), R('双层真空室壁', [-7.6, H + 3.0, 0], [-.5, .6, 1], 1.4), R('中心螺线管绕组', [1.35, H - 1.05, 0], [.1, 0, 1], 1.9), R('极向场线圈绕组', [-8.85, H + 6.35, 0], [-.4, .6, 1], 1.2), R('离子源和加速栅', [19.4, H + .3, 0], [.4, .6, 1], 1.7), R('中和器和离子收集器', [16.6, H - .3, 0], [.1, -.7, 1], 1.9), R('低温泵冷板', [-16.2, H + 1.0, -1.1], [-.2, .7, 1], 2.4), R('微波波导', [9.6, H + 4.75, 0], [.4, .8, 1], 1.9), R('排气口低温泵', [-10.4, H - 4.85, 0], [-.4, -.7, 1], 1.7)];
