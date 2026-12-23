// 第二批飞行器共用的零件：按机身取剖面、曲面贴片、舷窗、舱门、发动机短舱、无人外骨骼架、货盘。
import { box } from './mech.ts';
import { fins } from './bits.ts';
import { nor, off, on, plasma } from './craft.ts';
import { TAU, add, body, rect, type B, type P2, type Surf, type V3 } from './geo.ts';
import type { Mark } from './skin.ts';

/** 机身在 u 处的左半个轮廓，从底到顶，x≤0；d 是向里收的距离，隔框和隔板用 */
export const prof = (S: Surf, u: number, d: number, n = 16): [number, number][] => { const I = off(S, -d); return Array.from({ length: n + 1 }, (_, i) => { const p = I(u, .75 - .5 * i / n); return [i === 0 || i === n ? 0 : Math.min(0, p[0]), p[1]] as [number, number]; }); };
/** 轮廓在高度 y 处的半宽 */
export const wide = (h: [number, number][], y: number) => { for (let i = 1; i < h.length; i++) if ((h[i - 1][1] - y) * (h[i][1] - y) <= 0 && h[i][1] !== h[i - 1][1]) return -(h[i - 1][0] + (h[i][0] - h[i - 1][0]) * (y - h[i - 1][1]) / (h[i][1] - h[i - 1][1])); return 0; };
/** 贴在曲面上的一片漆：f(a) 给出轮廓在 (du, dv) 里的位置 */
export const decal = (b: B, S: Surf, u: number, v: number, f: (a: number) => P2, lift = .006, n = 40) => { const A = Array.from({ length: n }, (_, i) => f(i / n * TAU)), R = (k: number) => A.map(q => { const U = u + q[0] * k, V = v + q[1] * k; return add(S(U, V), nor(S, U, V), lift); }); b.grid([R(1), R(.75), R(.5), R(.25), R(.001)], { closed: true, flip: true }); };
/** 圆角窗：外框加玻璃 */
export const port = (b: B, S: Surf, u: number, v: number, w: number, h: number, r = .1, m = 'frame') => on(b, S, u, v, () => { const e = .05; b.m(m).prism(rect(w + e * 2, h + e * 2, r + e * .8), -.012, .018, { b: .005, wear: .004, holes: [rect(w, h, r)] }); b.m('glass').prism(rect(w, h, r), -.004, .008, { b: .002, wear: 0 }); });
/** 口盖：一圈缝、锁扣和铰链 */
export const flapd = (b: B, S: Surf, u: number, v: number, w: number, h: number, m = 'paint') => on(b, S, u, v, () => { b.m('black').prism(rect(w + .018, h + .018, .03), -.02, .003); b.m(m).prism(rect(w, h, .025), -.01, .012, { b: .003, wear: .004 }); b.m('dark'); for (const s of [-1, 1]) b.box([s * w * .3, -h * .5 + .05, .014], [.05, .035, .008], .002); });
/** 等离子发动机短舱，轴沿 z，进气口朝 +z，中心在原点：进气唇、导叶、分板外壳、尾部喷口。r 半径，L 长 */
export const nacelle = (b: B, r: number, L: number, o: { skin?: string; band?: boolean; vanes?: number } = {}) => {
  const m = o.skin ?? 'paint', N = body([[-L * .34, r * .93, r * .93, r * .93, 0, 2, 2], [-L * .1, r * 1.02, r * 1.02, r * 1.02, 0, 2.2, 2.2], [L * .22, r, r, r, 0, 2.2, 2.2], [L * .44, r * .90, r * .90, r * .90, 0, 2, 2], [L * .5, r * .84, r * .84, r * .84, 0, 2, 2]]);
  b.m(m).skin(N, [.005, .20, .46, .72, .97], [0, .17, .33, .5, .67, .83, 1], { t: r * .02, gap: r * .014, b: .002, nu: 4, nv: 5 }); b.m('black').loft(off(N, -r * .03), 12, 40, { u1: .97 });
  b.m('steel').lathe([[r * .70, L * .36], [r * .80, L * .46], [r * .84, L * .515, r * .03], [r * .90, L * .50, r * .03], [r * .90, L * .47], [r * .80, L * .44], [r * .76, L * .36]].map(p => [p[0], p[1], p[2] ?? 0]), { dir: [0, 0, 1], loop: true, seg: 56 }); b.m('black').cyl([0, 0, L * .30], [0, 0, L * .305], r * .84, r * .84, 0, 32);
  b.m('steel').spin(o.vanes ?? 18, 'z', () => b.box([0, r * .52, L * .425], [r * .030, r * .62, L * .055], 0, [0, .62, 0])); b.m(m).lathe([[0, L * .36], [r * .24, L * .36], [r * .26, L * .43, r * .08], [r * .12, L * .52, r * .06], [0, L * .545]].map(p => [p[0], p[1], p[2] ?? 0]), { dir: [0, 0, 1], seg: 32 });
  b.at([0, 0, -L * .25], [Math.PI, 0, 0], () => plasma(b, r * .80, L * .30, { skin: m })); if (o.band !== false) b.m('trim').ring([0, 0, L * .40], [0, 0, 1], r * .945, r * .018, 56, 8);
  b.m('dark'); for (const a of [.8, Math.PI - .8]) b.at([0, 0, 0], [0, 0, a], () => fins(b, [r * 1.02, 0, -L * .05], [r * .05, r * .34, L * .16], 7, 2));
};
/** 空着的外骨骼，挂在架子上：靴、腿杆、髋部电机、背架、臂杆。站在 p，朝 +z */
export const frameSuit = (b: B, p: V3, yaw: number, m = 'iwhite') => b.at(p, yaw, () => {
  b.m('iframe').box([0, .02, -.20], [.70, .04, .40], .006).box([-.33, 1.0, -.36], [.04, 2.0, .04], .004).box([.33, 1.0, -.36], [.04, 2.0, .04], .004).box([0, 1.98, -.36], [.70, .04, .04], .004); b.m('iyel').box([0, 1.70, -.30], [.30, .05, .14], .01);
  b.both(() => { box(b, 'irub', [.13, .075, .04], [.12, .07, .32], 1, .02); box(b, m, [.13, .15, -.02], [.115, .10, .20], 1, .02); b.m('ialu').tube([[.17, .18, -.03], [.18, .50, .0]], .024, { seg: 10 }).tube([[.18, .50, .0], [.17, .95, -.04]], .028, { seg: 10 }); for (const [y, z, r] of [[.50, 0, .058], [.96, -.05, .072]] as const) { b.m('iblue').cyl([.145, y, z], [.225, y, z], r, r, .008, 20); b.m('isteel').cyl([.225, y, z], [.232, y, z], r * .5, r * .5, 0, 12); } box(b, m, [.13, .33, .045], [.10, .24, .035], 1, .015); box(b, m, [.13, .72, .06], [.12, .28, .04], 1, .018);
    b.m('iblue').ball([.25, 1.44, -.06], .066, 14); b.m('ialu').tube([[.27, 1.42, -.05], [.30, 1.14, .0]], .021, { seg: 9 }).tube([[.30, 1.14, .0], [.29, .90, .16]], .019, { seg: 9 }); b.m('iblue').cyl([.265, 1.14, 0], [.335, 1.14, 0], .043, .043, .005, 16); box(b, m, [.285, 1.30, -.0], [.09, .20, .09], 1, .03); b.m('idark').box([.29, .87, .19], [.04, .10, .05], .012); });
  box(b, 'ialu', [0, 1.0, -.10], [.30, .09, .10], 1, .02); b.m('ialu').tube([[0, 1.0, -.13], [0, 1.25, -.17], [0, 1.48, -.13]], .035, { seg: 10 }); for (let i = 0; i < 5; i++) box(b, 'idark', [0, 1.05 + i * .085, -.155], [.12, .045, .07], 1, .01); box(b, m, [0, 1.40, .05], [.34, .28, .10], 1, .05); box(b, m, [0, 1.12, .05], [.24, .18, .07], 1, .03); box(b, 'idark', [0, 1.33, -.25], [.32, .36, .14], 1, .03); box(b, 'icell', [0, 1.33, -.325], [.24, .28, .02], 1, .004); b.m('ibelt').tube([[-.12, 1.52, .06], [-.13, 1.58, -.04], [-.12, 1.50, -.16]], .018, { seg: 7 }).tube([[.12, 1.52, .06], [.13, 1.58, -.04], [.12, 1.50, -.16]], .018, { seg: 7 }); });
/** 花纹钢地板：比 tread 稀一倍，给长货舱用 */
export const deckp = (b: B, x0: number, x1: number, z0: number, z1: number, y: number, m = 'ideck') => { b.m(m).box([(x0 + x1) / 2, y - .008, (z0 + z1) / 2], [x1 - x0, .016, z1 - z0], .001); const p = .165, n = Math.floor((z1 - z0) / p), k = Math.floor((x1 - x0) / p); b.m('isteel', .8); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) b.at([x0 + (j + .5) * p, y + .001, z0 + (i + .5) * p], [0, (i + j) % 2 ? .78 : -.78, 0], () => b.slab([0, 0, 0], [.075, .003, .012], 4)); b.m('idark'); for (let z = z0 + 1.2; z < z1; z += 1.2) b.slab([(x0 + x1) / 2, y + .001, z], [x1 - x0, .002, .010], 4); };
/** 金属货盘，四角有拉环；fn 画上面的货 */
export const pallet = (b: B, p: V3, w: number, l: number, fn: () => void, net = 0) => b.at(p, 0, () => { b.m('ialu').box([0, .025, 0], [w, .05, l], .006); b.m('isteel'); for (const x of [-1, 1]) for (let i = 0; i < 4; i++) b.ring([x * w * .485, .055, l * (-.42 + i * .28)], [1, 0, 0], .030, .007, 14, 6); fn(); if (net) { b.m('ibelt'); for (let i = 0; i < 5; i++) { const z = l * (-.40 + i * .20); b.tube([[-w * .485, .06, z], [-w * .47, net, z], [0, net + .04, z], [w * .47, net, z], [w * .485, .06, z]], .009, { seg: 5, smooth: false }); } for (let i = 0; i < 3; i++) { const y = net * (.3 + i * .32); b.tube([[-w * .478, y, -l * .46], [-w * .478, y, l * .46]], .007, { seg: 5 }).tube([[-w * .47, y, l * .47], [w * .47, y, l * .47]], .007, { seg: 5 }); } } });
/** 六边形徽，企业用 */
export const hexsign = (at: V3, n: V3, h: number, color = '#2b3a44'): Mark => ({ text: '', at, n, h, ratio: 1, color, worn: .3, draw: (g, w, H) => { const p = (r: number) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * r * w, H / 2 + Math.sin(a) * r * H); } g.closePath(); }; g.lineWidth = w * .07; p(.42); g.stroke(); p(.20); g.fill(); } });
