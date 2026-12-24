// 理想城天上的几种飞行器：飞行车、空中巴士、货运无人机，还有楼间列车的车厢。写到的只有“按固定轨道巡航的悬浮飞行器”和“载货无人机”（420）；外形、尺寸、灯都是推测：
// 两百年后的样子，整块的流线壳体，白色或深灰，没有外露的旋翼、轮子和支架，灯是嵌在壳体接缝里的细线。
// Worker 里算好顶点，主线程只管上传。机头朝 -z，单位米，原点在机腹离地面最近的中点。
/** 一种表面：线性颜色、粗糙度、金属度、发光（乘在颜色上）。own：颜色随每一架变——壳体用自己的漆色，灯用所在车道的灯色 */
export interface Skin { c: [number, number, number]; r: number; m: number; e?: number; own?: boolean; /** 跟着发动机短舱倾转：1 前面一对，2 后面一对。只有虎鲸用 */ tip?: number }
export const S = {
  paint: { c: [1, 1, 1], r: .30, m: .08, own: true } as Skin, belly: { c: [.030, .033, .038], r: .46, m: .25 } as Skin, glass: { c: [.012, .016, .022], r: .05, m: 0 } as Skin, seam: { c: [.02, .022, .025], r: .5, m: .2 } as Skin,
  front: { c: [1, 1, 1], r: .3, m: 0, e: 1, own: true } as Skin, line: { c: [1, 1, 1], r: .3, m: 0, e: .55, own: true } as Skin, cabin: { c: [1, .95, .88], r: .4, m: 0, e: .36 } as Skin, pad: { c: [.35, .70, 1], r: .4, m: 0, e: .34 } as Skin,
};
/** 顶点数据：位置（米）、法线、颜色加粗糙度、发光、金属度、颜色是不是各架自己的 */
export interface Craft { p: Float32Array; n: Int8Array; c: Uint8Array; k: Uint8Array; i: Uint16Array; /** 灯的位置：头灯、尾灯离原点的前后和高度，车长 */ lamp: [number, number, number, number, number] }
export type V = [number, number, number];
export class Build {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = []; i: number[] = [];
  v(p: V, n: V, s: Skin) { const l = Math.hypot(...n) || 1; this.p.push(...p); this.n.push(...n.map(q => Math.round(q / l * 127)), 0); this.c.push(...s.c.map(q => Math.round(Math.sqrt(q) * 255)), Math.round(s.r * 255)); this.k.push(Math.round((s.e ?? 0) * 255), Math.round(s.m * 255), s.own ? 255 : 0, (s.tip ?? 0) * 100); return this.p.length / 3 - 1; }
  tri(a: number, b: number, c: number) { this.i.push(a, b, c); }
  quad(a: V, b: V, c: V, d: V, s: Skin) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n: V = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], q = [a, b, c, d].map(p => this.v(p, n, s)); this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]); }
  /** 盒子：中心、半边长。top 是顶面缩进多少 */
  box(x: number, y: number, z: number, a: number, b: number, c: number, s: Skin, top = 0, turn = 0) { const C = Math.cos(turn), N = Math.sin(turn), P = (i: number, j: number, k: number): V => { const t = j > 0 ? 1 - top : 1, u = i * a * t, w = k * c * t; return [x + u * C + w * N, y + j * b, z - u * N + w * C]; }, F = (q: [number, number, number][]) => this.quad(P(...q[0]), P(...q[1]), P(...q[2]), P(...q[3]), s); F([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]); F([[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]); F([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]); F([[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]); F([[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]); F([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]); }
  both(f: (s: 1 | -1) => void) { f(1); f(-1); }
  /** 沿 z 放样：每个截面 [z, 半宽, 底, 顶, 方圆指数]。skin 按段和角度挑表面 */
  loft(q: [number, number, number, number, number][], seg: number, skin: (i: number, a: number) => Skin | undefined) {
    const at = (i: number, a: number): V => { const [z, w, y0, y1, e] = q[i], c = Math.cos(a), s = Math.sin(a), g = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / e); return [w * g(c), (y0 + y1) / 2 + (y1 - y0) / 2 * g(s), z]; };
    const nor = (i: number, a: number): V => { const h = .03, A = at(i, a - h), B = at(i, a + h), C = at(Math.max(0, i - 1), a), D = at(Math.min(q.length - 1, i + 1), a), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - C[0], D[1] - C[1], D[2] - C[2]]; return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
    for (let i = 0; i < q.length - 1; i++) for (let k = 0; k < seg; k++) { const a = k / seg * 2 * Math.PI, b = (k + 1) / seg * 2 * Math.PI, s = skin(i, (a + b) / 2); if (!s) continue; const v = [this.v(at(i, a), nor(i, a), s), this.v(at(i, b), nor(i, b), s), this.v(at(i + 1, b), nor(i + 1, b), s), this.v(at(i + 1, a), nor(i + 1, a), s)]; this.tri(v[0], v[1], v[2]); this.tri(v[0], v[2], v[3]); }
    for (const [i, d] of [[0, -1], [q.length - 1, 1]]) { const s = skin(Math.min(i, q.length - 2), 0) ?? S.belly, o = this.v([0, (q[i][2] + q[i][3]) / 2, q[i][0]], [0, 0, d], s); for (let k = 0; k < seg; k++) { const a = this.v(at(i, k / seg * 2 * Math.PI), [0, 0, d], s), b = this.v(at(i, (k + 1) / seg * 2 * Math.PI), [0, 0, d], s); if (d > 0) this.tri(o, a, b); else this.tri(o, b, a); } }
  }
  done(lamp: Craft['lamp']): Craft { if (this.p.length / 3 > 65535) throw Error('顶点太多'); return { p: new Float32Array(this.p), n: new Int8Array(this.n), c: new Uint8Array(this.c), k: new Uint8Array(this.k), i: new Uint16Array(this.i), lamp }; }
}

export type Ring = [number, number, number, number, number];
/** 沿 z 平滑加密截面：给几个关键截面，中间用三次曲线连 */
export function smooth(q: Ring[], n: number): Ring[] { const o: Ring[] = []; for (let i = 0; i < q.length - 1; i++) { const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(q.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; o.push(b.map((_, j) => { if (!j) return b[0] + (c[0] - b[0]) * t; const m0 = (c[j] - a[j]) / (c[0] - a[0]) * (c[0] - b[0]), m1 = (d[j] - b[j]) / (d[0] - b[0]) * (c[0] - b[0]), u = t * t, v = u * t; return (2 * v - 3 * u + 1) * b[j] + (v - 2 * u + t) * m0 + (3 * u - 2 * v) * c[j] + (v - u) * m1; }) as Ring); } } o.push(q[q.length - 1]); return o; }
/** 飞行车：长 5 米的水滴，前后收尖，座舱罩和车身齐平 */
function car(): Craft {
  const b = new Build(), q = smooth([[-2.55, .30, .60, .70, 2], [-2.3, .72, .42, .86, 2.3], [-1.5, 1.00, .28, 1.18, 2.6], [-.3, 1.08, .24, 1.50, 2.6], [.9, 1.04, .28, 1.48, 2.5], [1.9, .82, .44, 1.20, 2.3], [2.55, .34, .72, .92, 2]], 4), last = q.length - 1;
  b.loft(q, 32, (i, a) => { const s = Math.sin(a), z = (q[i][0] + q[i + 1][0]) / 2; return s < -.50 ? S.belly : s > .40 && z > -1.75 && z < 1.35 ? (Math.abs(z - .42) < .09 ? S.paint : S.glass) : S.paint; });
  // 接缝里的灯：车头一道横线、车尾一道横线、两侧通长的细线
  const edge = (i0: number, i1: number, s: Skin, h: number, up: number) => b.both(d => { for (let i = i0; i < i1; i++) { const A = q[i], B = q[i + 1], y = (r: Ring) => (r[2] + r[3]) / 2 + up, x = (r: Ring) => d * (r[1] + .008), p: V[] = [[x(A), y(A) - h, A[0]], [x(B), y(B) - h, B[0]], [x(B), y(B) + h, B[0]], [x(A), y(A) + h, A[0]]]; if (d > 0) b.quad(p[3], p[2], p[1], p[0], s); else b.quad(p[0], p[1], p[2], p[3], s); } });
  edge(0, 5, S.front, .022, 0); edge(5, last - 4, S.line, .009, 0); edge(last - 4, last, S.front, .020, 0); b.box(0, .65, -2.555, .29, .024, .012, S.front); b.box(0, .82, 2.555, .33, .022, .012, S.front);
  b.both(s => { for (const z of [-1.25, 1.2]) b.box(s * .52, .285, z, .30, .012, .46, S.pad); }); return b.done([-2.5, .66, 2.5, .82, 5.1]);
}
/** 空中巴士：长 15 米的胶囊，腰上一圈连着的弧形玻璃 */
function bus(): Craft {
  const b = new Build(), q = smooth([[-7.6, .55, 1.25, 1.85, 2], [-7.1, 1.15, .75, 2.55, 2.3], [-5.9, 1.58, .42, 3.10, 2.9], [-3.5, 1.70, .34, 3.25, 3.2], [3.5, 1.70, .34, 3.25, 3.2], [6.0, 1.50, .50, 3.08, 2.8], [7.2, .98, .98, 2.60, 2.3], [7.65, .50, 1.45, 2.05, 2]], 5), last = q.length - 1;
  b.loft(q, 40, (i, a) => { const s = Math.sin(a), z = (q[i][0] + q[i + 1][0]) / 2; return s < -.62 ? S.belly : s > .02 && s < .74 && z > -7.2 && z < 6.2 ? S.glass : S.paint; });
  const band = (y: (r: Ring) => number, h: number, i0: number, i1: number, s: Skin, off: number) => b.both(d => { const X = (r: Ring, v: number) => { const m = (r[2] + r[3]) / 2, H = (r[3] - r[2]) / 2, t = Math.min(.999, Math.abs(v - m) / H); return d * (r[1] * (1 - t ** r[4]) ** (1 / r[4]) + off); }; for (let i = i0; i < i1; i++) { const A = q[i], B = q[i + 1], a = y(A), c = y(B), p: V[] = [[X(A, a - h), a - h, A[0]], [X(B, c - h), c - h, B[0]], [X(B, c + h), c + h, B[0]], [X(A, a + h), a + h, A[0]]]; if (d > 0) b.quad(p[3], p[2], p[1], p[0], s); else b.quad(p[0], p[1], p[2], p[3], s); } });
  const at = (k: number) => (r: Ring) => r[2] + (r[3] - r[2]) * k; band(at(.66), .10, 5, last - 9, S.cabin, .012); band(at(.42), .020, 3, last - 3, S.line, .012); band(at(.42), .045, 0, 3, S.front, .012); band(at(.42), .045, last - 3, last, S.front, .012); b.box(0, 1.50, -7.61, .53, .05, .012, S.front); b.box(0, 1.70, 7.66, .48, .05, .012, S.front);
  for (const z of [-4.2, 0, 4.2]) b.box(0, .335, z, .95, .012, 1.1, S.pad); return b.done([-7.5, 1.5, 7.55, 1.7, 15.2]);
}
/** 货运无人机：两米多宽的扁壳体，风道藏在壳体里，货舱嵌在肚子下面 */
function drone(): Craft {
  const b = new Build(), q = smooth([[-1.35, .34, 1.52, 1.66, 2], [-1.0, .92, 1.36, 1.84, 2.3], [0, 1.28, 1.28, 1.98, 2.6], [1.0, .98, 1.36, 1.88, 2.3], [1.4, .36, 1.56, 1.72, 2]], 4); b.loft(q, 28, (_i, a) => { const s = Math.sin(a); return Math.abs(s) < .10 ? S.seam : s < 0 ? S.belly : S.paint; });
  const c = smooth([[-.92, .42, .72, 1.16, 2.6], [-.66, .62, .52, 1.34, 3.4], [.66, .62, .52, 1.34, 3.4], [.92, .42, .72, 1.16, 2.6]], 3); b.loft(c, 20, (i) => Math.abs((c[i][0] + c[i + 1][0]) / 2) < .05 ? S.seam : S.paint);
  b.box(0, 1.59, -1.355, .30, .022, .012, S.front); b.box(0, 1.64, 1.405, .32, .020, .012, S.front); b.both(s => { b.box(s * 1.275, 1.63, 0, .012, .014, .42, S.line); b.box(s * .86, 1.315, 0, .20, .012, .40, S.pad); }); return b.done([-1.35, 1.6, 1.4, 1.65, 2.8]);
}
/** 列车的一节车厢：17.8 米长的胶囊，两头收圆，一节接一节；腰上通长的窗，坐在轨道梁上，没有轮子 */
function wagon(): Craft {
  const b = new Build(), q = smooth([[-8.9, .95, .55, 2.55, 2.4], [-8.5, 1.38, .30, 3.05, 3], [-7.4, 1.56, .16, 3.30, 3.6], [0, 1.60, .14, 3.34, 3.8], [7.4, 1.56, .16, 3.30, 3.6], [8.5, 1.38, .30, 3.05, 3], [8.9, .95, .55, 2.55, 2.4]], 4), last = q.length - 1;
  b.loft(q, 40, (i, a) => { const s = Math.sin(a), z = (q[i][0] + q[i + 1][0]) / 2; return s < -.70 ? S.belly : s > .02 && s < .70 && Math.abs(z) < 8.3 ? S.glass : S.paint; });
  const strip = (k: number, h: number, i0: number, i1: number, s: Skin) => b.both(d => { const y = (r: Ring) => r[2] + (r[3] - r[2]) * k, X = (r: Ring, v: number) => { const m = (r[2] + r[3]) / 2, H = (r[3] - r[2]) / 2, t = Math.min(.999, Math.abs(v - m) / H); return d * (r[1] * (1 - t ** r[4]) ** (1 / r[4]) + .012); }; for (let i = i0; i < i1; i++) { const A = q[i], B = q[i + 1], a = y(A), c = y(B), p: V[] = [[X(A, a - h), a - h, A[0]], [X(B, c - h), c - h, B[0]], [X(B, c + h), c + h, B[0]], [X(A, a + h), a + h, A[0]]]; if (d > 0) b.quad(p[3], p[2], p[1], p[0], s); else b.quad(p[0], p[1], p[2], p[3], s); } });
  strip(.64, .26, 6, last - 6, S.cabin); strip(.36, .022, 2, last - 2, S.line); b.box(0, 3.36, 0, .5, .03, 6.4, S.seam, .1); return b.done([-8.7, 1.6, 8.7, 1.6, 17.8]);
}
/** 磁悬浮汽车：长 4.7 米，离地一拃，整块曲面车身，玻璃从车头一直包到车尾；比天上的飞行车低矮、方正一些 */
function glide(): Craft {
  const b = new Build(), q = smooth([[-2.35, .62, .34, .66, 2.8], [-2.1, .90, .24, .84, 3.4], [-1.2, .97, .20, 1.06, 3.6], [-.5, .98, .20, 1.36, 3.2], [.9, .98, .20, 1.42, 3.2], [1.8, .95, .22, 1.20, 3.4], [2.25, .84, .28, .98, 3.2], [2.38, .66, .38, .82, 2.8]], 3);
  b.loft(q, 28, (i, a) => { const s = Math.sin(a), z = (q[i][0] + q[i + 1][0]) / 2; return s < -.72 ? S.belly : s > .30 && z > -1.35 && z < 1.75 ? S.glass : S.paint; });
  b.box(0, .60, -2.352, .56, .022, .012, S.front); b.box(0, .70, 2.385, .60, .024, .012, S.front); b.both(d => { b.box(d * .984, .50, 0, .008, .010, 1.7, S.line); for (const z of [-1.3, 1.3]) b.box(d * .5, .212, z, .26, .010, .5, S.pad); }); return b.done([-2.35, .6, 2.38, .7, 4.7]);
}
/** 顺序和 routes.ts 的 Kind 一致 */
export const CRAFTS = (): Craft[] => [car(), bus(), drone(), wagon(), glide()];
