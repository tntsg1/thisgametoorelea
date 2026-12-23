// 土造东西的零件：焊缝、铆钉带、链条、手轮、油桶、排气管。地精科技的装甲、煤气罐火箭和废土枪械共用。
import { B, TAU, add, curve, dist, frame, lerp, norm, sub, type V3 } from './geo.ts';
import { fins, spring } from './bits.ts';
/** 焊缝：一串压扁的鱼鳞 */
export const weld = (b: B, p: V3[], r: number, mat = 'weld') => { const L = p.slice(1).reduce((s, q, i) => s + dist(p[i], q), 0), n = Math.max(3, Math.min(90, Math.round(L / (r * 1.1)))); b.m(mat).tube(p, t => r * (.86 + .20 * Math.abs(Math.sin(t * n * Math.PI))), { n: n * 2, seg: 7, smooth: p.length > 2 }); };
/** 一节链环 */
export const chainLink = (b: B, c: V3, d: V3, up: V3, L: number, r: number) => { const w = norm(d), [u] = frame(w, up), h = L * .5 - r, k = L * .30; b.tube([add(add(c, w, -h * .5), u, -k), add(add(c, w, h * .5), u, -k), add(c, w, h), add(add(c, w, h * .5), u, k), add(add(c, w, -h * .5), u, k), add(c, w, -h)], r, { closed: true, n: 18, seg: 7 }); };
/** 链条：沿折线排链环，相邻两环互相垂直 */
export const chains = (b: B, p: V3[], L: number, r: number, mat = 'steel') => { const len = p.slice(1).reduce((s, q, i) => s + dist(p[i], q), 0), n = Math.max(2, Math.round(len / (L * .72))), C = curve(p, n); b.m(mat); for (let i = 0; i < n; i++) { const d = sub(C[i + 1], C[i]), [u, v] = frame(norm(d), [0, 1, 0]); chainLink(b, lerp(C[i], C[i + 1], .5), d, i & 1 ? u : v, L, r); } };
/** 手轮：轮圈、辐条、轮毂。朝 +z */
export const wheel = (b: B, R: number, mat: string, hub = mat) => { b.m(mat).ring([0, 0, 0], [0, 0, 1], R, R * .10, 40, 10); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.cyl([0, 0, 0], [Math.cos(a) * R, Math.sin(a) * R, 0], R * .07, R * .07, 0, 8); } b.m(hub).cyl([0, 0, -R * .3], [0, 0, R * .16], R * .20, R * .17, R * .03, 18); };
/** 铆钉排 */
export const rivets = (b: B, a: V3, c: V3, n: number, d: V3, r: number, mat = 'steel') => { b.m(mat); for (let i = 0; i < n; i++) b.aim(lerp(a, c, n > 1 ? i / (n - 1) : .5), d, () => b.lathe([[0, r * .75], [r * .6, r * .6, r * .2], [r, r * .1], [r, -r * .2], [0, -r * .2]], { dir: [0, 0, 1], seg: 12 })); };
/** 排气管：弯管加打孔的隔热罩 */
export const exhaust = (b: B, p: V3[], r: number, mat = 'burnt', guard?: string) => { b.m(mat).tube(p, r, { n: p.length * 8, seg: 16 }); const e = p[p.length - 1], d = norm(sub(e, p[p.length - 2])); b.lathe([[r * .72, -r * .4], [r * 1.02, -r * .4], [r * 1.12, r * .5, r * .1], [r * .92, r * .5, r * .1]], { at: e, dir: d, loop: true, seg: 20 }); b.m('black').lathe([[0, r * .1], [r * .9, r * .1]], { at: e, dir: d, seg: 16 }); if (guard) { const a = p[Math.max(0, p.length - 2)]; b.m(guard).lathe([[r * 1.25, dist(a, e) * .12], [r * 1.4, dist(a, e) * .12], [r * 1.4, dist(a, e) * .8], [r * 1.25, dist(a, e) * .8]], { at: a, dir: sub(e, a), loop: true, seg: 24, arc: [-2.3, 2.3] }); } };
export { fins, spring };
