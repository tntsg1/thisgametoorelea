// 树的形状：枝干和叶簇面片全部用代码生成，每种树两级精度。只算数组，不碰显卡，可以在测试里直接跑。
// 坐标：原点在树根，y 向上，单位米。叶簇的法线朝树冠外侧，整棵树受光像一个蓬松的体积，而不是一堆平片。
export interface TreeMesh { pos: Float32Array; nor: Float32Array; /** uv 在图集里的位置；第三个数：0 树皮，1 叶；第四个数：遮蔽 */ uv: Float32Array; idx: Uint16Array; tris: number }
export interface Species { name: string; lod: [TreeMesh, TreeMesh]; /** 包围球半径和球心高度 */ rad: number; cy: number; /** 叶子透光程度 */ trans: number; /** 颜色倍数 */ tint: [number, number, number] }
type V = [number, number, number];
/** 图集：4×2 格，每格 512。0、1 阔叶簇，2 松枝，3 枯枝细梢，4–6 草丛，7 树皮 */
export const CELL = { broadA: 0, broadB: 1, pine: 2, twig: 3, grass: 4, bark: 7 }, COLS = 4, ROWS = 2;
const rng = (s: number) => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, crs = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

class Builder {
  p: number[] = []; n: number[] = []; u: number[] = []; i: number[] = [];
  private v(p: V, n: V, u: number, v: number, leaf: number, ao: number) { this.p.push(...p); this.n.push(...n); this.u.push(u, v, leaf, ao); return this.p.length / 3 - 1; }
  /** 沿折线的锥管 */
  tube(pts: V[], rad: number[], sides: number, ao = 1) {
    let prev: number[] = [], len = 0; const cu = CELL.bark % COLS, cv = CELL.bark / COLS | 0;
    pts.forEach((p, k) => { const d = nrm(k < pts.length - 1 ? add(pts[k + 1], p, -1) : add(p, pts[k - 1], -1)), a = nrm(crs(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), b = crs(d, a); if (k) len += Math.hypot(...add(p, pts[k - 1], -1)); const ring: number[] = [], vv = .04 + .92 * Math.abs((len / 2.2) % 2 - 1);
      for (let s = 0; s <= sides; s++) { const t = s / sides * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), m: V = [a[0] * c + b[0] * q, a[1] * c + b[1] * q, a[2] * c + b[2] * q]; ring.push(this.v(add(p, m, rad[k]), m, (cu + .04 + .92 * s / sides) / COLS, (cv + vv) / ROWS, 0, ao)); }
      if (k) for (let s = 0; s < sides; s++) this.i.push(prev[s], prev[s + 1], ring[s], prev[s + 1], ring[s + 1], ring[s]); prev = ring; });
  }
  /** 一片叶簇。c 根部，d 伸展方向，w 面片横向，size 边长 */
  card(c: V, d: V, w: V, size: number, cell: number, mid: V, ao: number, squash = 1, flip = false) {
    const x = cell % COLS, y = cell / COLS | 0, fn = nrm(crs(w, d)), q: number[] = []; for (const [s, t] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const p = add(add(c, w, s * size), d, (t - .06) * size), o = nrm([p[0] - mid[0], (p[1] - mid[1]) / squash, p[2] - mid[2]]), up = fn[0] * o[0] + fn[1] * o[1] + fn[2] * o[2] < 0 ? -1 : 1; q.push(this.v(p, nrm([o[0] + fn[0] * .35 * up, o[1] * .8 + fn[1] * .35 * up + .42, o[2] + fn[2] * .35 * up]), (x + .008 + .984 * (flip ? .5 - s : s + .5)) / COLS, (y + .008 + .984 * (1 - t)) / ROWS, 1, ao)); }
    this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  done(): TreeMesh { return { pos: new Float32Array(this.p), nor: new Float32Array(this.n), uv: new Float32Array(this.u), idx: new Uint16Array(this.i), tris: this.i.length / 3 }; }
}
const side = (d: V, r: () => number): V => { const a = nrm(crs(d, Math.abs(d[1]) > .85 ? [1, 0, 0] : [0, 1, 0])), b = crs(a, d), t = (r() - .5) * 2.4; return nrm([a[0] * Math.cos(t) + b[0] * Math.sin(t), a[1] * Math.cos(t) + b[1] * Math.sin(t), a[2] * Math.cos(t) + b[2] * Math.sin(t)]); };

interface Broad { h: number; crown: number; base: number; squash: number; limbs: number; cell: number; leaf: number; dead?: boolean; lean: number }
/** 阔叶树和枯树：主干、分枝、小枝，叶簇挂在枝端 */
function broad(o: Broad, seed: number, lod: number): TreeMesh {
  const r = rng(seed), b = new Builder(), H = o.h, mid: V = [0, H * (o.base + 1) / 2, 0], th = H * .78, lean: V = [(r() - .5) * o.lean, 0, (r() - .5) * o.lean], at = (t: number): V => [lean[0] * t * t * H + Math.sin(t * 5 + seed) * .12, th * t, lean[2] * t * t * H + Math.cos(t * 4 + seed) * .12], r0 = H * .021 + .06, N = lod ? 3 : 5;
  b.tube(Array.from({ length: N }, (_, i) => at(i / (N - 1))), Array.from({ length: N }, (_, i) => r0 * (i ? 1 : 1.45) * (1 - .82 * i / (N - 1))), lod ? 4 : 7);
  let a = r() * 6.28; for (let k = 0; k < o.limbs; k++) {
    const t = .30 + .68 * (k + .5) / o.limbs, y = o.base + (1 - o.base) * (k + .5) / o.limbs, s = at(Math.max(.22, Math.min(1, t))); a += 2.39996 + (r() - .5) * .7; const wide = o.crown * Math.sqrt(Math.max(.12, 1 - ((y - (o.base + 1) / 2) / ((1 - o.base) / 2)) ** 2 * .92)) * (.72 + .5 * r()), tip: V = [Math.cos(a) * wide, H * y + (r() - .3) * H * .06, Math.sin(a) * wide], e = add(tip, s), end: V = [s[0] + tip[0], Math.max(s[1] + .3, tip[1]), s[2] + tip[2]], m: V = [s[0] + (end[0] - s[0]) * .5, s[1] + (end[1] - s[1]) * .62, s[2] + (end[2] - s[2]) * .5]; void e;
    const br = r0 * (.42 - .22 * t); if (!lod || o.dead || k % 2 === 0) b.tube(lod ? [s, end] : [s, m, end], lod ? [br, .02] : [br, br * .55, .02], 3, .8);
    const subs = lod ? (o.dead ? 2 : 1) : o.dead ? 5 : 3; for (let q = 0; q < subs; q++) {
      const f = .45 + .55 * (q + r()) / subs, c: V = f < .5 ? [s[0] + (m[0] - s[0]) * f * 2, s[1] + (m[1] - s[1]) * f * 2, s[2] + (m[2] - s[2]) * f * 2] : [m[0] + (end[0] - m[0]) * (f * 2 - 1), m[1] + (end[1] - m[1]) * (f * 2 - 1), m[2] + (end[2] - m[2]) * (f * 2 - 1)], d = nrm([Math.cos(a) + (r() - .5) * 1.7, .35 + (r() - .4) * 1.1, Math.sin(a) + (r() - .5) * 1.7]), L = o.leaf * (.7 + .6 * r()), dist = Math.hypot(c[0], c[2]) / o.crown;
      if (!lod) b.tube([c, add(c, d, L * .7)], [br * .32, .012], 3, .75);
      if (o.dead) { b.card(add(c, d, L * .3), d, side(d, r), L * 1.1, CELL.twig, mid, .9, o.squash, r() < .5); continue; }
      const n = lod ? 2 : 3, sz = L * (lod ? 1.75 : 1.25); for (let j = 0; j < n; j++) { const dj = nrm([d[0] + (r() - .5) * 1.5, d[1] + (r() - .5) * 1.1, d[2] + (r() - .5) * 1.5]); b.card(add(c, d, L * .32 * j / n), dj, side(dj, r), sz * (.8 + .4 * r()), o.cell, mid, .55 + .42 * Math.min(1, dist) + .10 * (y - .5), o.squash, r() < .5); }
    }
  }
  if (!o.dead) for (let j = 0; j < (lod ? 3 : 7); j++) { const d = nrm([(r() - .5) * 1.6, .7 + r() * .5, (r() - .5) * 1.6]); b.card(add(at(.93), d, .2), d, side(d, r), o.leaf * (lod ? 1.9 : 1.45), o.cell, mid, .95, o.squash, r() < .5); }
  return b.done();
}
/** 松树：一层层下垂的枝，上小下大 */
function pine(h: number, w: number, seed: number, lod: number): TreeMesh {
  const r = rng(seed), b = new Builder(), mid: V = [0, h * .5, 0], r0 = h * .016 + .06; b.tube([[0, 0, 0], [.08, h * .5, .05], [0, h * .97, 0]], [r0 * 1.3, r0 * .7, .02], lod ? 4 : 6); const layers = lod ? 8 : 14;
  for (let k = 0; k < layers; k++) { const t = (k + .3) / layers, y = h * (.20 + .76 * t), L = w * (1 - t) ** .8 * (.85 + .3 * r()) + .35, n = lod ? 5 : 8, a0 = r() * 6.28; for (let j = 0; j < n; j++) { const a = a0 + (j + (r() - .5) * .5) / n * 6.2832, d = nrm([Math.cos(a), -.28 + .5 * t + (r() - .5) * .2, Math.sin(a)]), s: V = nrm([-Math.sin(a), (r() - .5) * 1.1, Math.cos(a)]); b.card([0, y + (r() - .5) * h * .03, 0], d, s, L * (lod ? 1.25 : 1.08), CELL.pine, mid, .62 + .3 * t, 1.6, r() < .5); } }
  for (let j = 0; j < 2; j++) { const a = j * 1.57; b.card([0, h * .88, 0], [0, 1, 0], [Math.cos(a), 0, Math.sin(a)], h * .14, CELL.pine, mid, 1, 1.6); } return b.done();
}
/** 灌木：从地面散开的一丛 */
function bush(h: number, w: number, seed: number, lod: number): TreeMesh {
  const r = rng(seed), b = new Builder(), mid: V = [0, h * .25, 0], n = lod ? 9 : 26; for (let k = 0; k < n; k++) { const a = k * 2.39996, q = Math.sqrt((k + .5) / n), d = nrm([Math.cos(a) * q * 1.1, .95 - .5 * q, Math.sin(a) * q * 1.1]); b.card([Math.cos(a) * q * w * .45, -.05 + (1 - q) * h * .25, Math.sin(a) * q * w * .45], d, side(d, r), h * (lod ? .95 : .72) * (.8 + .5 * r()), k % 3 ? CELL.broadB : CELL.broadA, mid, .5 + .45 * q, .8, r() < .5); } return b.done();
}
const span = (m: TreeMesh) => { let lo = 1e9, hi = -1e9; for (let i = 1; i < m.pos.length; i += 3) { lo = Math.min(lo, m.pos[i]); hi = Math.max(hi, m.pos[i]); } const cy = (Math.max(lo, -.2) + hi) / 2; let q = 0; for (let i = 0; i < m.pos.length; i += 3) q = Math.max(q, Math.hypot(m.pos[i], m.pos[i + 1] - cy, m.pos[i + 2])); return { cy, rad: q }; };
/** 七种：圆冠阔叶、高冠阔叶、松、枯树、灌木、杨、柏 */
export function species(): Species[] {
  const mk = (name: string, f: (lod: number) => TreeMesh, trans: number, tint: V): Species => { const a = f(0), b = f(1); return { name, lod: [a, b], ...span(a), trans, tint }; };
  return [
    mk('圆冠阔叶', l => broad({ h: 11, crown: 3.7, base: .22, squash: .85, limbs: l ? 9 : 13, cell: CELL.broadA, leaf: 1.75, lean: .10 }, 7, l), .75, [1, 1, 1]),
    mk('高冠阔叶', l => broad({ h: 14.5, crown: 3.3, base: .26, squash: 1.4, limbs: l ? 10 : 15, cell: CELL.broadB, leaf: 1.7, lean: .16 }, 23, l), .8, [1.02, 1.0, .92]),
    mk('松', l => pine(15, 3.4, 5, l), .3, [.80, .92, .86]),
    mk('枯树', l => broad({ h: 9.5, crown: 2.9, base: .30, squash: 1, limbs: l ? 7 : 11, cell: CELL.twig, leaf: 1.6, lean: .3, dead: true }, 41, l), .1, [1.25, 1.02, .82]),
    mk('灌木', l => bush(2.3, 2.9, 11, l), .7, [1.12, 1.0, .80]),
    mk('杨', l => broad({ h: 17, crown: 2.1, base: .20, squash: 2.2, limbs: l ? 11 : 16, cell: CELL.broadB, leaf: 1.45, lean: .05 }, 61, l), .85, [1.10, 1.08, .86]),
    mk('柏', l => pine(9.5, 1.75, 17, l), .3, [.74, .84, .74]),
  ];
}
export const KINDS = 7;
/** 选树种。r、g、b 是散布表里的三个字节，e 是一块地的环境：针叶比例 | 灌木比例 << 8 | 湿润程度 << 16（各 0–255）。veg.ts 里的着色器有一份相同的写法 */
export function kindOf(r: number, g: number, b: number, e: number): number {
  const h1 = r * 7 + g * 13 & 255, h2 = r * 31 + g * 5 & 255, wet = e >> 16 & 255; if (h1 < 6) return 3; if (h2 < (e >> 8 & 255)) return 4; if (b < (e & 255)) return wet < 90 ? 6 : 2; if (wet > 150 && (b & 63) < wet - 150) return 5; return (b * 5 & 255) < 128 ? 0 : 1;
}
/** 一丛树：把低精度的树按林分摆进边长 W 米的一块，合成一个网格，给远处的树丛图片用 */
export function clump(kinds: number[], sp: Species[], W: number, seed: number): { mesh: Omit<TreeMesh, 'idx'> & { idx: Uint32Array }; rad: number; cy: number } {
  const r = rng(seed), n = Math.round(W / 5.4), P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5 + (r() - .5) * 1.1 - n / 2) * W / n, z = (j + .5 + (r() - .5) * 1.1 - n / 2) * W / n; if (Math.hypot(x, z) > W * .62) continue; const m = sp[kinds[Math.floor(r() * kinds.length)]].lod[1], s = .62 + .62 * r() ** 1.3, a = r() * 6.28, c = Math.cos(a) * s, q = Math.sin(a) * s, o = P.length / 3; for (let k = 0; k < m.pos.length; k += 3) { P.push(x + m.pos[k] * c + m.pos[k + 2] * q, m.pos[k + 1] * s, z - m.pos[k] * q + m.pos[k + 2] * c); N.push((m.nor[k] * c + m.nor[k + 2] * q) / s, m.nor[k + 1], (-m.nor[k] * q + m.nor[k + 2] * c) / s); } for (const u of m.uv) U.push(u); for (const t of m.idx) I.push(o + t); }
  let hi = 0, rad = 0; for (let k = 1; k < P.length; k += 3) hi = Math.max(hi, P[k]); const cy = hi * .5; for (let k = 0; k < P.length; k += 3) rad = Math.max(rad, Math.hypot(P[k], P[k + 1] - cy, P[k + 2])); return { mesh: { pos: new Float32Array(P), nor: new Float32Array(N), uv: new Float32Array(U), idx: new Uint32Array(I), tris: I.length / 3 }, rad, cy };
}
/** 散布表：边长 256 格，循环使用。r、g 格内偏移，b 林分（相邻格相近，成片），a 出现门槛 */
export function scatter(n = 256): Uint8Array {
  const r = rng(99), o = new Uint8Array(n * n * 4), G = 16, g = Float32Array.from({ length: G * G }, () => r()), low = (x: number, y: number) => { const u = x / n * G, v = y / n * G, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), q = (p: number, w: number) => g[(w % G) * G + p % G]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const L = new Float32Array(n * n); for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) L[k] = low(x, y) + (r() - .5) * .22; const rank = new Float32Array(n * n); Array.from(L.keys()).sort((a, b) => L[a] - L[b]).forEach((k, i) => { rank[k] = i / (n * n); }); // 换成名次，0–255 分布均匀
  for (let k = 0; k < n * n; k++) { o[k * 4] = r() * 256; o[k * 4 + 1] = r() * 256; o[k * 4 + 2] = rank[k] * 256; o[k * 4 + 3] = 4 + r() * 250; } return o;
}
