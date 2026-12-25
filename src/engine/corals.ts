// 海床上的东西的形状：珊瑚、海绵、海扇、礁石块、巨藻。全部用代码生成，只算数组，不碰显卡，可以在测试里直接跑。
// 坐标和 trees.ts 一样：原点在根部，y 向上，单位米；巨藻的 y 是占全高的比例，着色器再按每株的高度拉开。
// uv 第三个数：0 枝状（管子），1 有透明边的薄片，2 礁石，3 块状珊瑚；第四个数：遮蔽，枝状的同时表示离枝梢多近。
import { add, Builder, ico, rng, stone, type TreeMesh } from './trees.ts';
type V = [number, number, number];
/** 图集 4×2 格：0 藻叶，1 一段巨藻，2 海扇，3 柳珊瑚，4 海草，5 叶片珊瑚，7 枝状珊瑚的表面（格号和树皮相同，管子直接能用） */
export const SEA_CELL = { blade: 0, kelp: 1, fan: 2, whip: 3, grass: 4, lettuce: 5, skin: 7 };
const nrm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
type Rand = () => number;
const make = (seed: number, f: (b: Builder, r: Rand) => void): TreeMesh => { const b = new Builder(); f(b, rng(seed)); return b.done(); };

/** 鹿角珊瑚：一丛往上往外分叉的枝 */
const staghorn = (b: Builder, r: Rand) => {
  for (let k = 0; k < 9; k++) {
    const a = k * 2.39996 + r() * .5, o = .25 + .75 * Math.sqrt((k + .5) / 9), d: V = nrm([Math.cos(a) * o, 1.15 - .55 * o, Math.sin(a) * o]), L = .42 + .30 * r(), s: V = [Math.cos(a) * .10 * o, -.06, Math.sin(a) * .10 * o], m = add(add(s, d, L * .55), [0, 1, 0], .04), e = add(add(s, d, L), [0, 1, 0], .13);
    b.tube([s, m, e], [.050, .038, .012], 4, .62, .3);
    for (let j = 0; j < 3; j++) { const t = .3 + .22 * j + .1 * r(), q = a + (j & 1 ? 1 : -1) * (.9 + .7 * r()), c = t < .55 ? add(s, d, L * t) : add(m, [e[0] - m[0], e[1] - m[1], e[2] - m[2]], (t - .55) / .45), g: V = nrm([Math.cos(q) * .7, .9 + .3 * r(), Math.sin(q) * .7]); b.tube([c, add(c, g, .17 + .13 * r())], [.030, .010], 3, .95, .3); }
  }
};
/** 一片桌面：边缘起伏的薄盘，中间略凹 */
function table(b: Builder, r: Rand, c: V, R: number, n = 16) {
  const w = Array.from({ length: n }, (_, i) => R * (.84 + .16 * Math.sin(i * 1.7 + R * 9) + .10 * (r() - .5))), id: number[][] = [[], [], []]; const top = b.v(c, [0, 1, 0], 0, 0, 3, .75), bot = b.v([c[0], c[1] - .10, c[2]], [0, -1, 0], 0, 0, 3, .3);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), y = c[1] + .05 + .05 * Math.sin(i * 2.3); id[0].push(b.v([c[0] + x * w[i] * .6, c[1] + .012, c[2] + z * w[i] * .6], nrm([-x * .10, 1, -z * .10]), 0, 0, 3, .9)); id[1].push(b.v([c[0] + x * w[i], y, c[2] + z * w[i]], nrm([x * .4, 1, z * .4]), 0, 0, 3, 1)); id[2].push(b.v([c[0] + x * w[i] * .97, y - .035, c[2] + z * w[i] * .97], nrm([x * .5, -.8, z * .5]), 0, 0, 3, .35)); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.i.push(top, id[0][j], id[0][i], id[0][i], id[0][j], id[1][j], id[0][i], id[1][j], id[1][i], id[1][i], id[1][j], id[2][j], id[1][i], id[2][j], id[2][i], bot, id[2][i], id[2][j]); }
}
/** 块状珊瑚：起伏的半球 */
function dome(b: Builder, r: Rand, c: V, S: V, sub: number) {
  const { v, f } = ico(sub), p = r() * 9, at = v.map(d => { const l = 1 + .10 * Math.sin(d[0] * 4 + p) * Math.sin(d[2] * 5 + p * 2) + .06 * Math.sin(d[1] * 7 + d[0] * 6 + p); return b.v([c[0] + d[0] * S[0] * l, c[1] + d[1] * S[1] * l, c[2] + d[2] * S[2] * l], nrm([d[0] / S[0], d[1] / S[1], d[2] / S[2]]), 0, 0, 3, .45 + .55 * Math.min(1, Math.max(0, d[1] + .35))); });
  for (const [x, y, z] of f) if (v[x][1] + v[y][1] + v[z][1] > -.9) b.i.push(at[x], at[y], at[z]);
}
/** 管状海绵：几根口朝上的粗管 */
const sponge = (b: Builder, r: Rand) => { for (let k = 0; k < 7; k++) { const a = k * 2.39996 + r(), q = .06 + .055 * k * .7, h = .75 - .08 * k + .25 * r(), x = Math.cos(a) * q, z = Math.sin(a) * q, l = .12 + .16 * r(), w = .055 + .03 * r(), t: V = [x + Math.cos(a) * l, h, z + Math.sin(a) * l]; b.tube([[x, -.05, z], [x + Math.cos(a) * l * .3, h * .5, z + Math.sin(a) * l * .3], t, add(t, [0, -1, 0], w * 1.2)], [w * .7, w * 1.05, w * 1.12, w * .45], 7, .8, .35); } };
/** 海扇：一两片微微弯曲的扇面 */
const fan = (b: Builder, r: Rand) => { for (let k = 0; k < 2; k++) { const a = r() * .7 + k * .5, d: V = nrm([(r() - .5) * .25, 1, (r() - .5) * .25]), w: V = [Math.cos(a), 0, Math.sin(a)], s = k ? .62 : 1; b.card([k * .28, -.03, k * .10], d, w, s, SEA_CELL.fan, [0, .4, -1], .9, 1, r() < .5); } b.tube([[0, -.1, 0], [0, .16, 0]], [.030, .018], 4, .6, .3); };
const whip = (b: Builder, r: Rand) => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + r() * .4, d: V = nrm([Math.cos(a) * .35, 1, Math.sin(a) * .35]); b.card([Math.cos(a) * .05, -.04, Math.sin(a) * .05], d, [-Math.sin(a), 0, Math.cos(a)], .75 + .35 * r(), SEA_CELL.whip, [0, .1, 0], .85, 1, r() < .5); } };
/** 叶片珊瑚：一圈一圈立着的薄片，像莴苣 */
const lettuce = (b: Builder, r: Rand) => { for (let k = 0; k < 13; k++) { const a = k * 2.39996, q = Math.sqrt((k + .5) / 13), d: V = nrm([Math.cos(a) * q * .9, 1 - .45 * q, Math.sin(a) * q * .9]); b.card([Math.cos(a) * q * .30, -.05, Math.sin(a) * q * .30], d, nrm([-Math.sin(a), (r() - .5) * .3, Math.cos(a)]), .46 + .18 * r(), SEA_CELL.lettuce, [0, -.1, 0], .55 + .4 * q, .9, r() < .5); } };
const tuft = (b: Builder, r: Rand) => { for (let k = 0; k < 4; k++) { const a = k * .8 + r() * .5; b.card([(r() - .5) * .3, -.02, (r() - .5) * .3], nrm([(r() - .5) * .4, 1, (r() - .5) * .4]), [Math.cos(a), 0, Math.sin(a)], .42 + .2 * r(), SEA_CELL.grass, [0, -1, 0], .85, 1, r() < .5); } };

/** 一种东西。cell 格子边长；on 在珊瑚、海藻林、裸礁石、沙地上各出现的比例；pal 四种颜色（反照率） */
export interface Coral { name: string; mesh: TreeMesh; size: [number, number]; far: number; near: number; tilt: number; sink: number; on: [number, number, number, number]; sway: number; pal: V[] }
export function corals(): Coral[] {
  /** 实体珊瑚画到多远 */ const near = 30, q = { near: 0, sway: 0 };
  return [
    { ...q, name: '鹿角珊瑚', mesh: make(3, staghorn), size: [.45, 1.7], far: near, tilt: .6, sink: .02, on: [.80, .10, .25, 0], pal: [[.36, .24, .11], [.17, .21, .42], [.30, .32, .15], [.46, .29, .29]] },
    { ...q, name: '桌面珊瑚', mesh: make(5, (b, r) => { b.tube([[0, -.15, 0], [.02, .2, 0], [.03, .42, .01]], [.17, .09, .15], 6, .5, .4); table(b, r, [.03, .44, .01], .72); table(b, r, [.42, .22, .18], .42, 12); }), size: [.4, 2.0], far: near, tilt: .35, sink: .02, on: [.75, .05, .20, 0], pal: [[.29, .24, .14], [.20, .25, .14], [.34, .20, .21], [.24, .22, .29]] },
    { ...q, name: '脑珊瑚', mesh: make(7, (b, r) => { dome(b, r, [0, 0, 0], [.5, .40, .47], 2); dome(b, r, [.52, -.05, .22], [.24, .22, .25], 1); }), size: [.25, 2.1], far: near, tilt: .8, sink: .10, on: [.80, .15, .30, .012], pal: [[.27, .28, .10], [.34, .24, .10], [.17, .24, .16], [.38, .30, .20]] },
    { ...q, name: '管状海绵', mesh: make(9, sponge), size: [.35, 1.3], far: near, tilt: .5, sink: .02, on: [.70, .25, .45, 0], pal: [[.52, .27, .05], [.32, .10, .32], [.46, .11, .08], [.42, .37, .12]] },
    { ...q, name: '海扇', mesh: make(11, fan), size: [.45, 2.0], far: near, tilt: .3, sink: .02, sway: .35, on: [.75, .20, .60, 0], pal: [[.42, .07, .13], [.34, .14, .40], [.50, .29, .06], [.42, .10, .05]] },
    { ...q, name: '柳珊瑚', mesh: make(13, whip), size: [.4, 1.4], far: near, tilt: .4, sink: .02, sway: .6, on: [.70, .45, .40, .015], pal: [[.38, .30, .10], [.36, .12, .18], [.30, .16, .34], [.42, .36, .24]] },
    { ...q, name: '叶片珊瑚', mesh: make(17, lettuce), size: [.4, 1.6], far: near, tilt: .8, sink: .02, on: [.85, .20, .30, 0], pal: [[.31, .22, .10], [.37, .18, .23], [.20, .26, .12], [.28, .25, .30]] },
    { ...q, name: '海草', mesh: make(19, tuft), size: [.35, 1.0], far: 28, tilt: .5, sink: 0, sway: 1, on: [.45, .85, .05, .10], pal: [[.13, .19, .07], [.18, .19, .08], [.20, .15, .07], [.11, .16, .10]] },
    { ...q, name: '远处的珊瑚丛', mesh: make(23, (b, r) => { for (let k = 0; k < 2; k++) { const d = k * (.6 + .3 * r()); dome(b, r, [d, 0, d * .4], [.40 + .3 * r(), .25 + .35 * r(), .40 + .3 * r()], 1); } }), size: [.5, 1.9], far: 105, near: 24, tilt: .8, sink: .06, on: [.85, .05, .25, 0], pal: [[.27, .24, .12], [.30, .20, .20], [.20, .24, .16], [.34, .25, .14]] },
    { ...q, name: '石块', mesh: make(29, (b, r) => { stone(b, r, [0, 0, 0], [1, .68, .82], 2); stone(b, r, [1.05, -.2, .4], [.4, .3, .45], 1); }), size: [.35, 1.9], far: 95, tilt: .5, sink: .22, on: [.30, .20, .60, .030], pal: [[.15, .14, .12], [.17, .15, .13], [.13, .13, .12], [.18, .15, .12]] },
    { ...q, name: '大礁石', mesh: make(31, (b, r) => { stone(b, r, [0, 0, 0], [1, .85, .75], 2); stone(b, r, [1.1, -.2, .35], [.6, .5, .6], 1); stone(b, r, [-.7, -.3, .75], [.45, .35, .5], 1); }), size: [1.6, 6.5], far: 150, tilt: .5, sink: .28, on: [.45, .30, .70, .020], pal: [[.15, .14, .12], [.17, .15, .13], [.13, .13, .12], [.18, .15, .12]] },
    { ...q, name: '远处的大礁石', mesh: make(31, (b, r) => { stone(b, r, [0, 0, 0], [1, .85, .75], 1); stone(b, r, [1.0, -.2, .35], [.6, .5, .6], 0); }), size: [1.6, 6.5], near: 150, far: 620, tilt: .5, sink: .28, on: [.45, .30, .70, .020], pal: [[.15, .14, .12], [.17, .15, .13], [.13, .13, .12], [.18, .15, .12]] },
  ];
}
/** 近处每一格放哪一种，按散布表的一个字节分段 */
export const coralOf = (h: number): number => h < 48 ? 0 : h < 80 ? 1 : h < 118 ? 2 : h < 144 ? 3 : h < 172 ? 4 : h < 196 ? 5 : h < 226 ? 6 : 7;

/** 巨藻三级：近处一节一节长着叶；中等距离两片交叉的长条；远处一片。y 是占全高的比例，按二十米高排叶子。远处的一次画 4×4 格，sub 是第几格 */
export function kelp(lod: 0 | 1 | 2): TreeMesh & { sub: Float32Array } {
  const b = new Builder(), r = rng(41 + lod), sub: number[] = [], N = lod === 2 ? 4 : 1, x = (c: number) => c % 4, y = (c: number) => c >> 2;
  const quad = (p: V[], n: V[], cell: number, ao: number[], flip: boolean) => { const q = p.map((e, i) => b.v(e, n[i], (x(cell) + .01 + .98 * ((i === 1 || i === 2) !== flip ? 1 : 0)) / 4, (y(cell) + (i > 1 ? .004 : .996)) / 2, 1, ao[i])); b.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
    for (let k = 0; k < (lod === 2 ? 2 : 3); k++) {
      const a0 = k * 2.2 + r(), d = .3 + .9 * r(), X = Math.cos(a0) * d, Z = Math.sin(a0) * d, top = k ? .68 + .28 * r() : 1, nodes = lod ? lod === 1 ? 5 : 3 : 15, at = (t: number): V => [X * (1 - .5 * t) + Math.sin(t * 9 + k * 3) * .18, t * top - .01, Z * (1 - .5 * t) + Math.cos(t * 7 + k * 5) * .18];
      if (lod) { for (let p = 0; p < (lod === 1 ? 2 : 1); p++) { const a = a0 + p * 1.57 + v * 1.3 + u * 2.1, w = lod === 1 ? .85 : 1.05, sx = Math.cos(a) * w, sz = Math.sin(a) * w, n: V = [-Math.sin(a), .25, Math.cos(a)]; for (let i = 0; i < nodes; i++) { const c = at(i / nodes), e = at((i + 1) / nodes); quad([[c[0] - sx, c[1], c[2] - sz], [c[0] + sx, c[1], c[2] + sz], [e[0] + sx, e[1], e[2] + sz], [e[0] - sx, e[1], e[2] - sz]], [n, n, n, n], SEA_CELL.kelp, [i / nodes, i / nodes, (i + 1) / nodes, (i + 1) / nodes].map(t => .5 + .5 * t), (i + k & 1) === 0); } } }
      else {
        for (let i = 0; i < nodes; i++) { const c = at(i / nodes), e = at((i + 1) / nodes), w = .035, a = a0 + i * .4, n: V = [-Math.sin(a), 0, Math.cos(a)], id = ([[c, -1], [c, 1], [e, 1], [e, -1]] as [V, number][]).map(([p, s]) => b.v([p[0] + Math.cos(a) * w * s, p[1], p[2] + Math.sin(a) * w * s], n, (3 + .5 + .3 * s) / 4, 1.5 / 2, 0, .6)); b.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
          for (let j = 0; j < (i < 2 ? 2 : i > nodes - 4 ? 7 : 5); j++) { const q = r() * 6.283, el = .15 + .75 * r(), L = (.75 + .65 * r()) * (i > nodes - 3 ? 1.2 : 1), W = .095 + .05 * r(), o = add(c, [e[0] - c[0], e[1] - c[1], e[2] - c[2]], r()), dx = Math.cos(q) * Math.cos(el), dz = Math.sin(q) * Math.cos(el), dy = Math.sin(el), px = -Math.sin(q) * W, pz = Math.cos(q) * W, m: V = [o[0] + dx * L * .55, o[1] + (dy * L * .5 + .05) / 20, o[2] + dz * L * .55], f: V = [o[0] + dx * L, o[1] + (dy * L * .45 - .28 * L) / 20, o[2] + dz * L], n: V = nrm([-dx * dy, 1.1, -dz * dy]), ao = .55 + .45 * i / nodes, uv = (s: number, t: number): [number, number] => [(x(SEA_CELL.blade) + .5 + .48 * s) / 4, (y(SEA_CELL.blade) + 1 - t) / 2], g = (p: V, s: number, t: number, w: number) => b.v([p[0] + px * s * w, p[1] + s * (r() - .5) * .006, p[2] + pz * s * w], n, ...uv(s, t), 1, ao), A = g(o, -1, .01, 1), B = g(o, 1, .01, 1), C = g(m, 1, .5, 1), D = g(m, -1, .5, 1), E = g(f, 1, .99, 1), F = g(f, -1, .99, 1); b.i.push(A, B, C, A, C, D, D, C, E, D, E, F); } }
      }
    }
    while (sub.length < b.p.length / 3 * 2) sub.push(u, v);
  }
  return { ...b.done(), sub: new Float32Array(sub) };
}
