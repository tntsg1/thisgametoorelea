// 聚居地遗址三处共用的东西：岩体的切面、衬砌、骸骨、旧灯和探照灯。样子是推测。
import { noise2 } from '../../shared/noise.ts';
import { Kit, M, type RGB } from '../kit.ts';
import { cos, H2, hypot, max, min, mix, PI, quiet, rng, shade, sin, TAU } from './frame.ts';
import { BED, OPEN, SHUT } from './v20s.plan.ts';
export const LINE: RGB = [.46, .45, .42], DUST: RGB = [.4, .365, .31], SLAB: RGB = [.36, .345, .315], OLD: RGB = [.3, .27, .24], TIMBER: RGB = [.36, .29, .21], ROCKC: RGB = [.17, .15, .13], BONEC: RGB = [.66, .61, .5], LAMP: RGB = [.86, .94, 1], TEAL: RGB = [.24, .32, .31], OCHRE: RGB = [.46, .35, .2], RAGS: RGB[] = [[.27, .25, .23], [.31, .24, .19], [.23, .235, .225], [.34, .31, .26], [.28, .18, .16]];
type P3 = [number, number, number];
/** 岩体：沿一条线走的截面。rows 是截面上的点（从洞这一侧到外侧），每个点给出沿线各处的位置；top 是哪一段朝上的切面 */
export function rock(k: Kit, n: number, at: (i: number) => { /** 洞边 */ a: [number, number]; /** 外边 */ b: [number, number]; /** 切面高 */ y: number }, flip = false, when?: [number, number]) {
  const Q = Array.from({ length: n + 1 }, (_, i) => at(i)), rough = (x: number, z: number) => .16 * noise2(x / 3, z / 3, 71) + .08 * noise2(x / 1.1, z / 1.1, 72), tone = (x: number, z: number, q = 1): RGB => { const v = q * (.82 + .3 * noise2(x / 4.2, z / 4.2, 73) + .18 * noise2(x / 1.2, z / 1.2, 74)); return [ROCKC[0] * v, ROCKC[1] * v, ROCKC[2] * v]; };
  k.at('room', 0, when); k.shell(() => { k.m(M.Rock, ROCKC); const T = [0, .12, .4, .7, 1], G: P3[][] = T.map((t, j) => Q.map(q => { const x = mix(q.a[0], q.b[0], t), z = mix(q.a[1], q.b[1], t); return [x, q.y + (j ? rough(x, z) : 0), z]; })); k.grid(G, { crease: 60, flip, dye: (j, i) => tone(G[j][i][0], G[j][i][2]) });
    const S: P3[][] = [0, .2, .5, 1].map((t, j) => Q.map((q, i) => { const e = G[4][i], y = mix(e[1], BED, t), o = j ? .5 * noise2(i * .7, y / 3, 75) : 0, l = hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1; return [e[0] + (q.b[0] - q.a[0]) / l * o, y, e[2] + (q.b[1] - q.a[1]) / l * o]; })); k.grid(S, { crease: 70, flip, dye: (j, i) => tone(S[j][i][0] + S[j][i][1], S[j][i][2], 1.9) });
    k.m(M.Concrete, [.5, .475, .43]); const E: P3[][] = [0, 1].map(t => Q.map(q => { const l = hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1; return [q.a[0] + (q.b[0] - q.a[0]) / l * .42 * t, q.y + .02, q.a[1] + (q.b[1] - q.a[1]) / l * .42 * t]; })); k.grid(E, { crease: 60, flip }); });
}
/** 岩体的端面：四边形，a、b 是两个顶角 */
export const end = (k: Kit, a: P3, b: P3, when?: [number, number]) => { k.at('room', 0, when); k.shell(() => { k.m(M.Rock, shade(ROCKC, 1.7)); k.grid([[a, b], [[a[0], BED, a[2]], [b[0], BED, b[2]]]], { flip: true }); }); };

/** 埋着的时期里面没有灯：剖面专用的弱补光，只为看清轮廓，画面里没有对应的灯具 */
export const seep = (k: Kit, pts: P3[], i = 20, r = 26) => { k.at('room', 1, SHUT); for (const [x, y, z] of pts) k.shine(x, y, z, [.74, .84, 1], i, r); k.at('room', 1); };

// ───────── 骸骨 ─────────
type V = [number, number, number]; const add = (a: V, b: V, q = 1): V => [a[0] + b[0] * q, a[1] + b[1] * q, a[2] + b[2] * q], lerp = (a: V, b: V, t: number): V => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** 一具骸骨的摆法：盆骨、颈根、头，胸口朝哪边，左右两边的肘、手、膝、脚 */
interface Pose { p: V; n: V; h: V; f: V; e: [V, V]; w: [V, V]; k: [V, V]; t: [V, V]; rag?: number }
const POSES: Pose[] = [
  { p: [0, .1, 0], n: [.02, .12, -.5], h: [.05, .1, -.68], f: [0, 1, 0], e: [[-.27, .05, -.26], [.29, .05, -.24]], w: [[-.2, .06, 0], [.06, .2, -.1]], k: [[-.11, .1, .43], [.14, .12, .42]], t: [[-.13, .05, .84], [.2, .05, .82]], rag: 0 },
  { p: [0, .14, 0], n: [.14, .15, -.46], h: [.26, .1, -.58], f: [1, .1, .2], e: [[.32, .05, -.3], [.3, .2, -.26]], w: [[.42, .05, -.5], [.36, .07, -.48]], k: [[.36, .06, .06], [.4, .16, .12]], t: [[.12, .05, .36], [.16, .07, .42]], rag: 1 },
  { p: [0, .1, 0], n: [-.05, .12, -.5], h: [-.12, .09, -.68], f: [.1, -1, 0], e: [[-.3, .05, -.5], [.27, .05, -.36]], w: [[-.24, .04, -.78], [.32, .04, -.62]], k: [[-.13, .06, .43], [.2, .06, .36]], t: [[-.1, .05, .85], [.3, .05, .72]] },
  { p: [0, .1, 0], n: [.02, .56, -.16], h: [.06, .68, -.02], f: [0, .25, 1], e: [[-.26, .3, -.06], [.27, .3, -.04]], w: [[-.18, .06, .14], [.12, .28, .26]], k: [[-.15, .4, .32], [.17, .12, .42]], t: [[-.14, .05, .5], [.2, .05, .82]], rag: 2 },
  { p: [0, .56, 0], n: [.02, 1, .08], h: [.05, 1.1, .22], f: [0, -.1, 1], e: [[-.24, .74, .1], [.25, .74, .1]], w: [[-.12, .6, .34], [.12, .6, .34]], k: [[-.12, .52, .43], [.13, .52, .43]], t: [[-.13, .05, .46], [.16, .05, .5]], rag: 3 },
];
const OUT = false;
function skeleton(k: Kit, q: Pose, c = 1) {
  const col = shade(BONEC, c), up = unit(add(q.n, q.p, -1)), s = unit(cross(up, q.f)), f = unit(cross(s, up)), bar = (a: V, b: V, r: number) => k.pipe([a, b], r, 5), at = (t: number, u: number, d: number): V => add(add(lerp(q.p, q.n, t), s, u), f, d);
  k.m(M.Plain, col); k.pipe([q.p, at(.35, 0, -.05), at(.7, 0, -.06), q.n, add(q.n, unit(add(q.h, q.n, -1)), .06)], .021, 4);
  // 头骨：颅顶、下颌，两只眼窝
  const F = unit(add(f, up, -.25)); k.pose(q.h, [0, Math.atan2(F[0], F[2]), 0], () => k.pose([0, 0, 0], [-Math.asin(max(-1, min(1, F[1]))), 0, 0], () => { k.lathe([[.001, -.07], [.05, -.06], [.078, -.01], [.08, .035], [.055, .085], [.001, .102]], 7, { foot: false }); k.box(0, -.105, .045, .085, .075, .07, { b: 0, bottom: true }); k.m(M.Plain, [.05, .042, .035]); for (const e of [-1, 1]) k.quad([e * .032 - .018, -.012, .083], [.036, 0, 0], [0, .034, -.004]); k.m(M.Plain, col); }));
  // 胸廓：远处是一只暗的笼子，近处一根根肋骨
  const cage = (R: number) => [.42, .6, .8, .98].map((t, j) => { const w = [.085, .118, .112, .062][j] * R, d = [.05, .068, .06, .036][j] * R; return Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return at(t, cos(a) * w, sin(a) * d + .01); }); });
  k.m(q.rag === undefined ? M.Plain : M.Fabric, q.rag === undefined ? [.12, .105, .085] : RAGS[q.rag]); k.grid(cage(q.rag === undefined ? .82 : 1.1), { close: true, crease: 80, flip: OUT }); k.m(M.Plain, col);
  if (q.rag === undefined || q.rag % 2) k.near(() => { k.m(M.Plain, col); for (let r = 0; r < 6; r++) { const t = .46 + r * .095, w = .13 * sin(.9 + r * .36), d = .09 * sin(.9 + r * .36); k.pipe(Array.from({ length: 7 }, (_, i) => { const a = -H2 + .35 + i / 6 * (TAU - .7); return at(t - .03 * sin(a), cos(a) * w * 1.04, sin(a) * d * 1.04 + .01); }), .0085, 3); } });
  // 盆骨、肩胛，四肢
  for (const e of [0, 1]) { const g = e ? 1 : -1, sh = at(.94, g * .16, 0), hip = at(.02, g * .085, .02); bar(at(.1, 0, -.02), at(.02, g * .13, .02), .035); bar(at(.98, 0, .04), sh, .012); bar(sh, q.e[e], .016); bar(q.e[e], q.w[e], .013); bar(hip, q.k[e], .021); bar(q.k[e], q.t[e], .016); bar(q.t[e], [q.t[e][0] + f[0] * .06 + g * .02, .035, q.t[e][2] + (abs(f[1]) > .7 ? .0 : .12)], .02); bar(q.w[e], [q.w[e][0] * 1.06, max(.03, q.w[e][1] - .02), q.w[e][2] + .08], .02); }
}
const abs = Math.abs;
/** 第 v 种骸骨：0 仰，1 蜷着，2 伏，3 靠坐在地上，4 坐在长椅上，5 两个靠在一起，6 散落的 */
export const bones = (k: Kit, x: number, y: number, z: number, r: number, v: number, s = 1) => k.inst(`骸骨${v}`, x, y, z, r, () => quiet(k, () => {
  k.count('骸骨'); if (v === 5) k.count('骸骨'); if (v < 5) return skeleton(k, POSES[v], .88 + v * .05);
  if (v === 5) { skeleton(k, POSES[1]); k.pose([.62, 0, -.04], [0, PI, 0], () => { const m = POSES[1], fz = (a: V): V => [a[0], a[1], -a[2]]; void fz; skeleton(k, { ...m, rag: 4 }, .92); }); return; }
  const q = rng(77); k.m(M.Plain, BONEC); k.pose([.1, .07, -.2], [.4, .8, .3], () => { k.lathe([[.001, -.07], [.05, -.06], [.078, -.01], [.08, .035], [.055, .085], [.001, .102]], 8, { foot: false }); k.m(M.Plain, [.05, .042, .035]); for (const e of [-1, 1]) k.quad([e * .032 - .018, -.012, .083], [.036, 0, 0], [0, .034, -.004]); }); k.m(M.Plain, BONEC); for (let i = 0; i < 13; i++) { const a = q() * TAU, d = q() * .5, l = .12 + q() * .16, b = q() * TAU, X = cos(a) * d, Z = sin(a) * d; k.pipe([[X - cos(b) * l, .03, Z - sin(b) * l], [X + cos(b) * l, .03 + q() * .05, Z + sin(b) * l]], .012 + q() * .008, 4); } k.m(M.Fabric, RAGS[0]); k.pose([-.1, 0, .1], [0, .6, 0], () => k.grid([[.001, .09], [.16, .07], [.27, .03], [.33, .0]].reverse().map(([R, h]) => Array.from({ length: 9 }, (_, i) => [cos(i / 9 * TAU) * R, h, -sin(i / 9 * TAU) * R * .7])), { close: true, crease: 80 }));
}), s);
/** 留在旁边的东西：包袱、提灯、铁皮箱、水壶 */
export const things = (k: Kit, x: number, y: number, z: number, r: number, v: number) => k.inst(`遗物${v % 4}`, x, y, z, r, () => quiet(k, () => { const t = v % 4; if (t === 0) { k.m(M.Fabric, RAGS[3]); k.lathe([[.17, 0], [.22, .08], [.18, .2], [.06, .25], [.09, .31], [.001, .3]], 9, { foot: false }); } else if (t === 1) { k.m(M.Rust, OLD); k.lathe([[.08, 0], [.08, .05], [.05, .06]], 8, { foot: false }); k.m(M.Plain, [.16, .17, .16]); k.lathe([[.05, .06], [.06, .13], [.045, .19]], 8, { foot: false }); k.m(M.Rust, OLD); k.lathe([[.06, .19], [.05, .23], [.001, .25]], 8, { foot: false }); k.pipe([[-.07, .12, 0], [-.06, .3, 0], [.06, .3, 0], [.07, .12, 0]], .006, 3); } else if (t === 2) { k.m(M.Rust, TEAL); k.box(0, 0, 0, .52, .3, .34, { b: .02 }); k.m(M.Rust, OLD); k.box(0, .3, 0, .16, .03, .04, { b: 0 }); } else { k.m(M.Metal, [.4, .39, .36]); k.lathe([[.06, 0], [.07, .02], [.07, .15], [.03, .19], [.03, .22], [.001, .22]], 8, { foot: false }); k.put(.2, 0, .05, 0, () => k.lathe([[.03, 0], [.04, .08], [.036, .08], [.001, .02]], 7, { foot: false })); } }));

// ───────── 灯 ─────────
/** 当年的壁灯：铸铁座、玻璃球罩，早就灭了 */
export const deadLamp = (k: Kit, x: number, y: number, z: number, r: number) => k.inst('旧壁灯', x, y, z, r, () => quiet(k, () => { k.m(M.Rust, OLD); k.box(0, -.12, .04, .16, .3, .08, { b: .01, bottom: true }); k.pipe([[0, .1, .06], [0, .16, .2], [0, .06, .28]], .018, 5); k.lathe([[.05, .0], [.09, .04], [.03, .08]].map(([a, b]) => [a, b]), 9, { foot: false }); k.m(M.Plain, [.3, .31, .29]); k.pose([0, -.08, .28], [0, 0, 0], () => k.lathe([[.001, -.12], [.08, -.09], [.11, 0], [.08, .09], [.04, .12]], 10, { foot: false })); }));
/** 威兰特人的探照灯架，接着电缆 */
export const search = (k: Kit, x: number, y: number, z: number, r: number, i = 60, far = 30) => { k.at('room', 1, OPEN); k.put(x, y, z, r, () => { k.inst('探照灯架', 0, 0, 0, 0, () => quiet(k, () => { k.m(M.Metal, [.14, .145, .15]); for (let q = 0; q < 3; q++) k.pipe([[0, 1.3, 0], [cos(q * 2.09 + .5) * .75, 0, sin(q * 2.09 + .5) * .75]], .024, 5); k.cyl(0, 1.2, 0, .03, 1.6, { n: 7 }); k.box(0, 2.78, 0, 1.2, .06, .06, { b: 0, bottom: true }); for (const s of [-.36, .36]) { k.m(M.Metal, [.12, .125, .13]); k.pose([s, 2.62, 0], [.35, 0, 0], () => { k.box(0, -.17, 0, .56, .36, .2, { b: .02, bottom: true }); k.m(M.Plain, LAMP, .96); k.box(0, -.13, .102, .48, .28, .01, { b: 0, bottom: true }); }); } k.m(M.Plain, [.05, .05, .055]); k.pipe([[0, 1.2, -.04], [-.1, .4, -.2], [-.5, .02, -.5], [-1.4, .02, -.4]], .016, 4); })); k.shine(0, 2.7, .5, LAMP, i, far); }); k.at('room', 1); };
/** 威兰特人拉的灯串：每个点一只带护罩的灯泡 */
export const strand = (k: Kit, pts: [number, number, number][], i = 16, r = 15) => { k.at('room', 1, OPEN); for (const [x, y, z] of pts) { k.inst('工地灯', x, y, z, 0, () => quiet(k, () => { k.m(M.Plain, [.12, .13, .13]); k.lathe([[.03, -.02], [.05, .02], [.04, .1], [.001, .1]], 8, { foot: false }); k.m(M.Plain, LAMP, .95); k.dome(0, -.14, 0, .05, .13, .05, 9, 5); })); k.shine(x, y - .3, z, LAMP, i, r); } quiet(k, () => { k.m(M.Plain, [.06, .06, .065]); for (let j = 0; j + 1 < pts.length; j++) { const a = pts[j], b = pts[j + 1]; k.pipe([0, .25, .5, .75, 1].map(t => [mix(a[0], b[0], t), mix(a[1], b[1], t) + .12 - .35 * 4 * t * (1 - t), mix(a[2], b[2], t)]), .014, 4); } }); k.at('room', 1); };
/** 刻上去的字：几道横竖的刻痕，不是真字 */
export const glyph = (k: Kit, x: number, y: number, s: number, q: () => number) => { const n = 3 + (q() * 3 | 0); for (let i = 0; i < n; i++) { const h = q() < .55, l = s * (.45 + q() * .5), a = (q() - .5) * s * .55, b = (q() - .5) * s * .7; h ? k.quad([x + a * .3 - l / 2, y + b, 0], [l, 0, 0], [0, s * .11, 0]) : k.quad([x + a, y + b * .3 - l / 2, 0], [s * .11, 0, 0], [0, l, 0]); } };
