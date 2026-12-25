// 树的形状：枝干和叶簇面片全部用代码生成，每种树两级精度。只算数组，不碰显卡，可以在测试里直接跑。
// 坐标：原点在树根，y 向上，单位米。叶簇的法线朝树冠外侧，整棵树受光像一个蓬松的体积，而不是一堆平片。
export interface TreeMesh { pos: Float32Array; nor: Float32Array; /** uv 在图集里的位置；第三个数：0 树皮，1 叶；第四个数：遮蔽 */ uv: Float32Array; idx: Uint16Array; tris: number }
export interface Species { name: string; lod: [TreeMesh, TreeMesh]; /** 包围球半径和球心高度 */ rad: number; cy: number; /** 叶子透光程度 */ trans: number; /** 颜色倍数 */ tint: [number, number, number] }
type V = [number, number, number];
/** 图集：4×2 格，每格 512。0、1 阔叶簇，2 松枝，3 枯枝细梢，4–6 草丛，7 树皮 */
export const CELL = { broadA: 0, broadB: 1, pine: 2, twig: 3, grass: 4, bark: 7 }, COLS = 4, ROWS = 2;
export const rng = (s: number) => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, crs = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export class Builder {
  p: number[] = []; n: number[] = []; u: number[] = []; i: number[] = [];
  v(p: V, n: V, u: number, v: number, leaf: number, ao: number) { this.p.push(...p); this.n.push(...n); this.u.push(u, v, leaf, ao); return this.p.length / 3 - 1; }
  /** 沿折线的锥管。tile 是树皮贴图多少米重复一次 */
  tube(pts: V[], rad: number[], sides: number, ao = 1, tile = 2.2) {
    let prev: number[] = [], len = 0; const cu = CELL.bark % COLS, cv = CELL.bark / COLS | 0;
    pts.forEach((p, k) => { const d = nrm(k < pts.length - 1 ? add(pts[k + 1], p, -1) : add(p, pts[k - 1], -1)), a = nrm(crs(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), b = crs(d, a); if (k) len += Math.hypot(...add(p, pts[k - 1], -1)); const ring: number[] = [], vv = .04 + .92 * Math.abs((len / tile) % 2 - 1);
      for (let s = 0; s <= sides; s++) { const t = s / sides * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), m: V = [a[0] * c + b[0] * q, a[1] * c + b[1] * q, a[2] * c + b[2] * q]; ring.push(this.v(add(p, m, rad[k]), m, (cu + .04 + .92 * s / sides) / COLS, (cv + vv) / ROWS, 0, ao)); }
      if (k) for (let s = 0; s < sides; s++) this.i.push(prev[s], prev[s + 1], ring[s], prev[s + 1], ring[s + 1], ring[s]); prev = ring; });
  }
  /** 一片叶簇。c 根部，d 伸展方向，w 面片横向，size 边长 */
  card(c: V, d: V, w: V, size: number, cell: number, mid: V, ao: number, squash = 1, flip = false) {
    const x = cell % COLS, y = cell / COLS | 0, fn = nrm(crs(w, d)), q: number[] = []; for (const [s, t] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const p = add(add(c, w, s * size), d, (t - .06) * size), o = nrm([p[0] - mid[0], (p[1] - mid[1]) / squash, p[2] - mid[2]]), up = fn[0] * o[0] + fn[1] * o[1] + fn[2] * o[2] < 0 ? -1 : 1; q.push(this.v(p, nrm([o[0] + fn[0] * .35 * up, o[1] * .8 + fn[1] * .35 * up + .42, o[2] + fn[2] * .35 * up]), (x + .008 + .984 * (flip ? .5 - s : s + .5)) / COLS, (y + .008 + .984 * (1 - t)) / ROWS, 1, ao)); }
    this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  /** 板根：从树干脚下伸出去的一片，上高下宽、外缘往里凹 */
  fin(a: number, R: number, H: number, r0: number) {
    const c = Math.cos(a), s = Math.sin(a), n: V = [-s, 0, c], x = CELL.bark % COLS, y = CELL.bark / COLS | 0, P = ([[r0 * .5, -.5, .1], [R, -.5, .9], [R * .72, H * .10, .75], [R * .36, H * .40, .45], [r0 * .5, H, .15]] as V[]).map(([d, h, u]) => this.v([c * d, h, s * d], n, (x + .05 + .9 * u) / COLS, (y + .05 + .9 * Math.min(1, Math.max(0, h / H))) / ROWS, 0, .62 + .3 * h / H)); this.i.push(P[0], P[1], P[2], P[0], P[2], P[3], P[0], P[3], P[4]);
  }
  done(): TreeMesh { return { pos: new Float32Array(this.p), nor: new Float32Array(this.n), uv: new Float32Array(this.u), idx: new Uint16Array(this.i), tris: this.i.length / 3 }; }
}
const side = (d: V, r: () => number): V => { const a = nrm(crs(d, Math.abs(d[1]) > .85 ? [1, 0, 0] : [0, 1, 0])), b = crs(a, d), t = (r() - .5) * 3.05; return nrm([a[0] * Math.cos(t) + b[0] * Math.sin(t), a[1] * Math.cos(t) + b[1] * Math.sin(t), a[2] * Math.cos(t) + b[2] * Math.sin(t)]); };

interface Broad { h: number; crown: number; base: number; squash: number; limbs: number; cell: number; leaf: number; dead?: boolean; lean: number; /** 最低的枝从主干多高处分出来（主干长的倍数） */ low?: number; /** 板根的片数 */ fins?: number; /** 红树的支柱根条数 */ props?: number; /** 树干比一般的细多少 */ slim?: number }
/** 阔叶树和枯树：主干、分枝、小枝，叶簇挂在枝端 */
function broad(o: Broad, seed: number, lod: number): TreeMesh {
  const r = rng(seed), b = new Builder(), H = o.h, mid: V = [0, H * (o.base + 1) / 2, 0], th = H * .78, lean: V = [(r() - .5) * o.lean, 0, (r() - .5) * o.lean], at = (t: number): V => [lean[0] * t * t * H + Math.sin(t * 5 + seed) * .12, th * t, lean[2] * t * t * H + Math.cos(t * 4 + seed) * .12], r0 = (H * .021 + .06) * (o.slim ?? 1), N = lod ? 3 : 5;
  if (lod) b.tube(Array.from({ length: N }, (_, i) => at(i / (N - 1))), Array.from({ length: N }, (_, i) => r0 * (i ? 1 : 1.45) * (1 - .82 * i / (N - 1))), 4); else if (o.fins) { /* 又高又直的树：每段正好一张树皮，不拉长 */ const n = Math.max(3, Math.round(th / 4.4)), t0 = th / n, Y = [0, .16, .45, ...Array.from({ length: n }, (_, i) => i + 1)]; b.tube(Y.map(y => { const p = at(Math.max(0, y / n)); return [p[0], y ? p[1] : -.5, p[2]] as V; }), Y.map(y => r0 * (y < 1 ? 1.5 - .5 * Math.sqrt(y) : 1 - .55 * (y / n) ** 1.5)), 8, 1, t0); } else { /* 树脚往外张开，伸进土里，坡上也不露断面 */ const T = [-.035, .004, .022, .06, .16, .36, .64, 1], F = [2.3, 1.72, 1.32, 1.1, .96, .74, .46, .18]; b.tube(T.map(t => t < 0 ? [0, th * t, 0] as V : at(t)), F.map(f => f * r0), 9); }
  for (let k = 0; k < (o.fins ?? 0); k++) b.fin(k / o.fins! * 6.283 + r() * .5, r0 * (2.9 + 1.5 * r()), H * (.085 + .045 * r()), r0);
  for (let k = 0, n = lod ? Math.ceil((o.props ?? 0) * .55) : o.props ?? 0; k < n; k++) { const q = k * 2.39996 + r() * .4, y = H * (.10 + .17 * r()), R = H * (.15 + .16 * r()), c = Math.cos(q), s = Math.sin(q); b.tube([[0, y, 0], [c * R * .52, y * .86, s * R * .52], [c * R * .92, y * .30, s * R * .92], [c * R, -.35, s * R]].slice(0, 4) as V[], [r0 * .42, r0 * .36, r0 * .30, r0 * .26], 3, .7); }
  const lo = o.low ?? .30; let a = r() * 6.28; for (let k = 0; k < o.limbs; k++) {
    const t = lo + (.98 - lo) * (k + .5) / o.limbs, y = o.base + (1 - o.base) * (k + .5) / o.limbs, s = at(Math.max(.22, Math.min(1, t))); a += 2.39996 + (r() - .5) * .7; const wide = o.crown * Math.sqrt(Math.max(.12, 1 - ((y - (o.base + 1) / 2) / ((1 - o.base) / 2)) ** 2 * .92)) * (.72 + .5 * r()), tip: V = [Math.cos(a) * wide, H * y + (r() - .3) * H * .06, Math.sin(a) * wide], e = add(tip, s), end: V = [s[0] + tip[0], Math.max(s[1] + .3, tip[1]), s[2] + tip[2]], m: V = [s[0] + (end[0] - s[0]) * .5, s[1] + (end[1] - s[1]) * .62, s[2] + (end[2] - s[2]) * .5]; void e;
    const br = r0 * (.42 - .22 * t); if (!lod || o.dead || k % 2 === 0) b.tube(lod ? [s, end] : [s, m, end], lod ? [br, .02] : [br, br * .55, .02], 3, .8);
    const subs = lod ? 2 : o.dead ? 5 : 4; for (let q = 0; q < subs; q++) {
      const f = .45 + .55 * (q + r()) / subs, c: V = f < .5 ? [s[0] + (m[0] - s[0]) * f * 2, s[1] + (m[1] - s[1]) * f * 2, s[2] + (m[2] - s[2]) * f * 2] : [m[0] + (end[0] - m[0]) * (f * 2 - 1), m[1] + (end[1] - m[1]) * (f * 2 - 1), m[2] + (end[2] - m[2]) * (f * 2 - 1)], d = nrm([Math.cos(a) + (r() - .5) * 1.7, .35 + (r() - .4) * 1.1, Math.sin(a) + (r() - .5) * 1.7]), L = o.leaf * (.7 + .6 * r()), dist = Math.hypot(c[0], c[2]) / o.crown;
      if (!lod && (o.dead || q & 1)) b.tube([c, add(c, d, L * .7)], [br * .32, .012], 3, .75);
      if (o.dead) { b.card(add(c, d, L * .3), d, side(d, r), L * 1.1, CELL.twig, mid, .9, o.squash, r() < .5); continue; }
      const n = lod ? 2 : 3, sz = L * (lod ? 1.42 : 1.12); for (let j = 0; j < n; j++) { const dj = nrm([d[0] + (r() - .5) * 1.5, d[1] + (r() - .5) * 1.1, d[2] + (r() - .5) * 1.5]); b.card(add(c, d, L * .32 * j / n), dj, side(dj, r), sz * (.8 + .4 * r()), o.cell, mid, Math.min(1, .55 + .42 * Math.min(1, dist) + .10 * (y - .5)), o.squash, r() < .5); }
    }
  }
  if (!o.dead) for (let j = 0; j < (lod ? 5 : 8); j++) { const d = nrm([(r() - .5) * 1.6, .7 + r() * .5, (r() - .5) * 1.6]); b.card(add(at(.93), d, .2), d, side(d, r), o.leaf * (lod ? 1.9 : 1.45), o.cell, mid, .95, o.squash, r() < .5); }
  return b.done();
}
/** 松树：一层层下垂的枝，上小下大 */
function pine(h: number, w: number, seed: number, lod: number): TreeMesh {
  const r = rng(seed), b = new Builder(), mid: V = [0, h * .5, 0], r0 = h * .016 + .06; if (lod) b.tube([[0, 0, 0], [.08, h * .5, .05], [0, h * .97, 0]], [r0 * 1.3, r0 * .7, .02], 4); else b.tube([[0, -.5, 0], [0, .06, 0], [.01, .32, .01], [.03, h * .08, .02], [.08, h * .5, .05], [0, h * .97, 0]], [2.1, 1.6, 1.25, 1.05, .68, .1].map(f => f * r0), 8); const layers = lod ? 8 : 14;
  for (let k = 0; k < layers; k++) { const t = (k + .3) / layers, y = h * (.20 + .76 * t), L = w * (1 - t) ** .8 * (.85 + .3 * r()) + .35, n = lod ? 5 : 8, a0 = r() * 6.28; for (let j = 0; j < n; j++) { const a = a0 + (j + (r() - .5) * .5) / n * 6.2832, d = nrm([Math.cos(a), -.28 + .5 * t + (r() - .5) * .2, Math.sin(a)]), s: V = nrm([-Math.sin(a), (r() - .5) * 1.1, Math.cos(a)]); b.card([0, y + (r() - .5) * h * .03, 0], d, s, L * (lod ? 1.25 : 1.08), CELL.pine, mid, .62 + .3 * t, 1.6, r() < .5); } }
  for (let j = 0; j < 2; j++) { const a = j * 1.57; b.card([0, h * .88, 0], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)], h * .14, CELL.pine, mid, 1, 1.6); } return b.done();
}
/** 棕榈：细长的杆，顶上一蓬往下垂的羽状叶 */
function palm(h: number, len: number, seed: number, lod: number): TreeMesh {
  const r = rng(seed), b = new Builder(), top: V = [.7, h, .3], mid: V = [.7, h - len * .3, .3], n = lod ? 11 : 17; b.tube(lod ? [[0, -.3, 0], [.2, h * .5, .1], top] : [[0, -.4, 0], [.02, .3, 0], [.1, h * .3, .03], [.36, h * .66, .14], top], lod ? [.22, .15, .13] : [.34, .22, .16, .14, .13], lod ? 4 : 6);
  for (let k = 0; k < n; k++) { const a = k * 2.39996 + r() * .3, m = lod ? 2 : 3; let e = 1.05 - 1.15 * k / n + (r() - .5) * .2, p: V = top; for (let j = 0; j < m; j++) { const d = nrm([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]), l = len / m; b.card(p, d, [-Math.sin(a) * .62, (r() - .5) * .2, Math.cos(a) * .62], l * 1.16, CELL.pine, mid, .62 + .34 * (1 - k / n), 1, r() < .5); p = add(p, d, l); e -= .52 + .12 * j; } }
  return b.done();
}
/** 灌木：从地面散开的一丛 */
function bush(h: number, w: number, seed: number, lod: number): TreeMesh {
  const r = rng(seed), b = new Builder(), mid: V = [0, h * .25, 0], n = lod ? 13 : 30; for (let k = 0; k < n; k++) { const a = k * 2.39996, q = Math.sqrt((k + .5) / n), d = nrm([Math.cos(a) * q * 1.1, .95 - .5 * q, Math.sin(a) * q * 1.1]); b.card([Math.cos(a) * q * w * .45, -.05 + (1 - q) * h * .25, Math.sin(a) * q * w * .45], d, side(d, r), h * (lod ? .95 : .72) * (.8 + .5 * r()), k % 3 ? CELL.broadB : CELL.broadA, mid, .5 + .45 * q, .8, r() < .5); } return b.done();
}
const span = (m: TreeMesh) => { let lo = 1e9, hi = -1e9; for (let i = 1; i < m.pos.length; i += 3) { lo = Math.min(lo, m.pos[i]); hi = Math.max(hi, m.pos[i]); } const cy = (Math.max(lo, -.2) + hi) / 2; let q = 0; for (let i = 0; i < m.pos.length; i += 3) q = Math.max(q, Math.hypot(m.pos[i], m.pos[i + 1] - cy, m.pos[i + 2])); return { cy, rad: q }; };
/** 十一种：圆冠阔叶、高冠阔叶、松、枯树、灌木、杨、柏；雨林里另有乔木、冒出林冠的巨树、棕榈、海边的红树 */
export function species(): Species[] {
  const mk = (name: string, f: (lod: number) => TreeMesh, trans: number, tint: V): Species => { const a = f(0), b = f(1); return { name, lod: [a, b], ...span(a), trans, tint }; };
  return [
    mk('圆冠阔叶', l => broad({ h: 11, crown: 3.7, base: .22, squash: .85, limbs: l ? 12 : 14, cell: CELL.broadA, leaf: 1.75, lean: .10 }, 7, l), .75, [1, 1, 1]),
    mk('高冠阔叶', l => broad({ h: 14.5, crown: 3.3, base: .26, squash: 1.4, limbs: l ? 13 : 15, cell: CELL.broadB, leaf: 1.7, lean: .16 }, 23, l), .8, [1.02, 1.0, .92]),
    mk('松', l => pine(15, 3.4, 5, l), .3, [.80, .92, .86]),
    mk('枯树', l => broad({ h: 9.5, crown: 2.9, base: .30, squash: 1, limbs: l ? 7 : 11, cell: CELL.twig, leaf: 1.6, lean: .3, dead: true }, 41, l), .1, [1.25, 1.02, .82]),
    mk('灌木', l => bush(2.3, 2.9, 11, l), .7, [1.12, 1.0, .80]),
    mk('杨', l => broad({ h: 17, crown: 2.1, base: .20, squash: 2.2, limbs: l ? 14 : 15, cell: CELL.broadB, leaf: 1.45, lean: .05 }, 61, l), .85, [1.10, 1.08, .86]),
    mk('柏', l => pine(9.5, 1.75, 17, l), .3, [.74, .84, .74]),
    mk('雨林乔木', l => broad({ h: 27, crown: 5.4, base: .56, squash: .72, limbs: l ? 12 : 13, cell: CELL.broadA, leaf: 2.8, lean: .06, low: .56, fins: 4, slim: .62 }, 73, l), .6, [.94, 1.02, .84]),
    mk('巨树', l => broad({ h: 47, crown: 11, base: .70, squash: .42, limbs: l ? 14 : 13, cell: CELL.broadB, leaf: 4.3, lean: .035, low: .70, fins: 6, slim: .85 }, 89, l), .6, [1.10, 1.08, .86]),
    mk('棕榈', l => palm(11.5, 4.4, 97, l), .7, [1.12, 1.10, .72]),
    mk('红树', l => broad({ h: 8.5, crown: 3.5, base: .34, squash: .78, limbs: l ? 9 : 10, cell: CELL.broadA, leaf: 1.6, lean: .14, props: 9 }, 103, l), .55, [1.0, 1.02, .70]),
  ];
}
export const KINDS = 11, /** 雨林的四种从这里开始编号 */ RAINY = 7, GIANT = 8, MANGROVE = 10;
/** 雨林里一块地的环境，存成负数和别处区分：低洼沼泽的程度、红树的比例（各 0–255） */
export const rainEnv = (swamp: number, mangrove: number): number => -1 - (swamp | mangrove << 8);
/** 细分过的二十面体，去掉重复顶点 */
export function ico(sub: number): { v: V[]; f: [number, number, number][] } {
  const t = (1 + Math.sqrt(5)) / 2, v: V[] = ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V[]).map(nrm); let f: [number, number, number][] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < sub; k++) { const m = new Map<number, number>(), mid = (a: number, b: number) => { const q = Math.min(a, b) * 65536 + Math.max(a, b), o = m.get(q); if (o !== undefined) return o; v.push(nrm(add(v[a], v[b]))); m.set(q, v.length - 1); return v.length - 1; }; f = f.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]] as [number, number, number][]; }); } return { v, f };
}
/** 一块石头：球体被十几个平面削过，棱角分明，底部略平 */
export function stone(b: Builder, r: () => number, c: V, size: V, sub: number) {
  const { v, f } = ico(sub), cut = Array.from({ length: 13 }, (): [V, number] => [nrm([r() - .5, (r() - .5) * .9, r() - .5]), .52 + .40 * r()]), P = v.map(d => { let l = 1; for (const [n, k] of cut) { const q = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (q > .05) l = Math.min(l, k / q); } l *= .97 + .06 * Math.sin(d[0] * 9 + d[1] * 7 + d[2] * 11); return [d[0] * l, d[1] * l, d[2] * l] as V; });
  for (const t of f) { const [p, q, o] = t.map(i => P[i]), n = nrm(crs(add(q, p, -1), add(o, p, -1))), ids: number[] = []; for (const w of [p, q, o]) { const e = nrm(w), m = nrm([(n[0] * .8 + e[0] * .2) / size[0], (n[1] * .8 + e[1] * .2) / size[1], (n[2] * .8 + e[2] * .2) / size[2]]); b.p.push(c[0] + w[0] * size[0], c[1] + w[1] * size[1], c[2] + w[2] * size[2]); b.n.push(...m); b.u.push(0, 0, 2, .55 + .45 * Math.min(1, Math.max(0, w[1] + .6))); ids.push(b.p.length / 3 - 1); } b.i.push(...ids); }
}
/** 近处的小东西。uv 第三个数：0 树皮，1 叶，2 石头 */
export interface Prop { name: string; mesh: TreeMesh; /** 大小范围（倍数） */ size: [number, number]; /** 画到多远（米） */ far: number; /** 顺着坡面倾斜的程度 */ tilt: number; /** 埋进地里的深度（倍数） */ sink: number; /** 出现的比例：林地、草地、裸石 */ on: [number, number, number] }
export function props(): Prop[] {
  const mk = (seed: number, f: (b: Builder, r: () => number) => void) => { const b = new Builder(); f(b, rng(seed)); return b.done(); }, up: V = [0, -1, 0];
  const frond = (b: Builder, r: () => number, c: V, a: number, len: number, w: number, rise: number, cell: number) => { let p = c, e = rise; for (let k = 0; k < 2; k++) { const d = nrm([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]); b.card(p, d, [-Math.sin(a) * w, (r() - .5) * .3, Math.cos(a) * w], len * .56, cell, up, .55 + .4 * k, 1, r() < .5); p = add(p, d, len * .5); e -= .75; } };
  return [
    { name: '大石', mesh: mk(3, (b, r) => stone(b, r, [0, 0, 0], [1, .68, .82], 2)), size: [.35, 1.7], far: 62, tilt: .6, sink: .22, on: [.16, .07, .85] },
    { name: '碎石', mesh: mk(5, (b, r) => { for (let k = 0; k < 7; k++) { const a = k * 2.4, d = .16 + .10 * k * (.7 + .5 * r()), s = .05 + .13 * r() ** 2; stone(b, r, [Math.cos(a) * d, s * .3, Math.sin(a) * d], [s * 1.2, s * .7, s], k < 2 ? 1 : 0); } }), size: [.6, 1.5], far: 34, tilt: 1, sink: 0, on: [.30, .16, .95] },
    { name: '倒木', mesh: mk(9, (b, r) => { b.tube([[-4.2, .22, 0], [-1.5, .24, .12], [1.6, .20, .02], [4.4, .10, -.2]], [.27, .24, .18, .09], 8, .85); for (let k = 0; k < 6; k++) { const x = -1.8 + k * 1.05, a = r() * 6.28; b.tube([[x, .22, 0], [x + .35, .22 + Math.abs(Math.sin(a)) * .55, Math.cos(a) * .6]], [.05, .015], 4, .8); } }), size: [.55, 1.25], far: 62, tilt: 1, sink: .10, on: [.55, .03, .02] },
    { name: '蕨', mesh: mk(12, (b, r) => { for (let k = 0; k < 10; k++) frond(b, r, [0, .02, 0], k * 2.39996 + r() * .3, .62 + .3 * r(), .55, .85 + .3 * r(), CELL.pine); }), size: [.7, 1.5], far: 44, tilt: .5, sink: 0, on: [.95, .10, .03] },
    { name: '落枝', mesh: mk(15, (b, r) => { for (let k = 0; k < 4; k++) { const a = r() * 6.28, x = (r() - .5) * .9, z = (r() - .5) * .9, l = .35 + .5 * r(); b.tube([[x, .02, z], [x + Math.cos(a) * l * .5, .05, z + Math.sin(a) * l * .5], [x + Math.cos(a) * l, .02, z + Math.sin(a) * l]], [.013, .011, .005], 3, .8); } for (let k = 0; k < 8; k++) { const a = r() * 6.28; b.card([(r() - .5) * 1.3, .015 + .01 * k, (r() - .5) * 1.3], [Math.cos(a), .06, Math.sin(a)], [-Math.sin(a), .1 * (r() - .5), Math.cos(a)], .42, k & 1 ? CELL.broadA : CELL.broadB, up, .75, 1, r() < .5); } }), size: [.7, 1.3], far: 30, tilt: 1, sink: 0, on: [.95, .12, .04] },
    { name: '高草', mesh: mk(18, (b, r) => { for (let k = 0; k < 9; k++) { const a = k * 2.39996, q = Math.sqrt(k / 9) * .28; b.card([Math.cos(a) * q, 0, Math.sin(a) * q], nrm([Math.cos(a) * .35, 1, Math.sin(a) * .35]), [-Math.sin(a), 0, Math.cos(a)], .75 + .5 * r(), CELL.grass + k % 3, up, .8, 1, r() < .5); } for (let k = 0; k < 4; k++) { const a = r() * 6.28; b.card([Math.cos(a) * .2, .1, Math.sin(a) * .2], nrm([Math.cos(a) * .6, .8, Math.sin(a) * .6]), [-Math.sin(a), 0, Math.cos(a)], .5, CELL.broadB, up, .8, 1); } }), size: [.6, 1.35], far: 52, tilt: .3, sink: 0, on: [.32, .85, .10] },
    { name: '巨石', mesh: mk(23, (b, r) => { stone(b, r, [0, 0, 0], [1, .8, .7], 1); stone(b, r, [1.15, -.25, .35], [.5, .42, .55], 1); }), size: [1.4, 5.2], far: 700, tilt: .7, sink: .30, on: [.05, .03, .85] },
  ];
}
/** 每一格放哪种小东西，按散布表的一个字节分段；巨石另有一套更大的格子 */
export const propOf = (h: number): number => h < 34 ? 0 : h < 92 ? 1 : h < 100 ? 2 : h < 150 ? 3 : h < 196 ? 4 : 5;
/** 巨树在散布表里的格子：平均两公顷三棵 */
export const isGiant = (r: number, g: number): boolean => (r * 7 + g * 13 & 255) < 2;
/** 选树种。r、g、b 是散布表里的三个字节，e 是一块地的环境：针叶比例 | 灌木比例 << 8 | 湿润程度 << 16（各 0–255）；负数是雨林，见 rainEnv。veg.ts 里的着色器有一份相同的写法 */
export function kindOf(r: number, g: number, b: number, e: number): number {
  const h1 = r * 7 + g * 13 & 255, h2 = r * 31 + g * 5 & 255, wet = e >> 16 & 255; if (e < 0) { const q = -1 - e, sw = q & 255; return h2 < (q >> 8 & 255) ? 10 : h1 < 2 ? 8 : h2 < 20 + (sw >> 3) ? 9 : h2 < 82 ? 4 : h2 < 112 ? 0 : h2 < 134 ? 1 : 7; } if (h1 < 6) return 3; if (h2 < (e >> 8 & 255)) return 4; if (b < (e & 255)) return wet < 90 ? 6 : 2; if (wet > 150 && (b & 63) < wet - 150) return 5; return (b * 5 & 255) < 128 ? 0 : 1;
}
/** 一丛树：把低精度的树按林分摆进边长 W 米的一块，合成一个网格，给远处的树丛图片用 */
export function clump(kinds: number[], sp: Species[], W: number, seed: number, /** 正中间冒出来的一棵 */ tall?: number): { mesh: Omit<TreeMesh, 'idx'> & { idx: Uint32Array }; rad: number; cy: number } {
  const r = rng(seed), n = Math.round(W / 5.4), P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5 + (r() - .5) * 1.1 - n / 2) * W / n, z = (j + .5 + (r() - .5) * 1.1 - n / 2) * W / n; if (Math.hypot(x, z) > W * .62) continue; const mid = tall !== undefined && i === n >> 1 && j === n >> 1, m = sp[mid ? tall : kinds[Math.floor(r() * kinds.length)]].lod[1], s = mid ? 1 : (tall === undefined ? .62 : .58) + (tall === undefined ? .62 : .40) * r() ** 1.3, a = r() * 6.28, c = Math.cos(a) * s, q = Math.sin(a) * s, o = P.length / 3; for (let k = 0; k < m.pos.length; k += 3) { P.push(x + m.pos[k] * c + m.pos[k + 2] * q, m.pos[k + 1] * s, z - m.pos[k] * q + m.pos[k + 2] * c); N.push((m.nor[k] * c + m.nor[k + 2] * q) / s, m.nor[k + 1], (-m.nor[k] * q + m.nor[k + 2] * c) / s); } for (const u of m.uv) U.push(u); for (const t of m.idx) I.push(o + t); }
  let hi = 0, rad = 0; for (let k = 1; k < P.length; k += 3) hi = Math.max(hi, P[k]); const cy = hi * .5; for (let k = 0; k < P.length; k += 3) rad = Math.max(rad, Math.hypot(P[k], P[k + 1] - cy, P[k + 2])); return { mesh: { pos: new Float32Array(P), nor: new Float32Array(N), uv: new Float32Array(U), idx: new Uint32Array(I), tris: I.length / 3 }, rad, cy };
}
/** 散布表：边长 256 格，循环使用。r、g 格内偏移，b 林分（相邻格相近，成片），a 出现门槛 */
export function scatter(n = 256): Uint8Array {
  const r = rng(99), o = new Uint8Array(n * n * 4), G = 16, g = Float32Array.from({ length: G * G }, () => r()), low = (x: number, y: number) => { const u = x / n * G, v = y / n * G, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), q = (p: number, w: number) => g[(w % G) * G + p % G]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const L = new Float32Array(n * n); for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) L[k] = low(x, y) + (r() - .5) * .22; const rank = new Float32Array(n * n); Array.from(L.keys()).sort((a, b) => L[a] - L[b]).forEach((k, i) => { rank[k] = i / (n * n); }); // 换成名次，0–255 分布均匀
  for (let k = 0; k < n * n; k++) { o[k * 4] = r() * 256; o[k * 4 + 1] = r() * 256; o[k * 4 + 2] = rank[k] * 256; o[k * 4 + 3] = 4 + r() * 250; } return o;
}
