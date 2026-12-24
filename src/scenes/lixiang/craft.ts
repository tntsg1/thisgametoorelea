// 理想城天上的几种飞行器：飞行车、空中巴士、货运四旋翼。写到的只有“按固定轨道巡航的悬浮飞行器”和“载货无人机”（420）；外形、尺寸、灯都是推测。
// Worker 里算好顶点，主线程只管上传。机头朝 -z，单位米，原点在机腹离地面最近的中点。
const enum P { /** 按每一架自己的颜色上漆 */ Paint = 1, /** 旋翼，绕自己的轴转 */ Spin = 2 }
/** 一种表面：线性颜色、粗糙度、金属度、发光（乘在颜色上）、标记 */
interface Skin { c: [number, number, number]; r: number; m: number; e?: number; f?: number }
const S = {
  paint: { c: [1, 1, 1], r: .32, m: .25, f: P.Paint } as Skin, white: { c: [.62, .65, .68], r: .42, m: .1 } as Skin, dark: { c: [.022, .025, .030], r: .5, m: .3 } as Skin, metal: { c: [.34, .35, .37], r: .34, m: .9 } as Skin, glass: { c: [.012, .018, .024], r: .06, m: 0 } as Skin,
  head: { c: [.80, .92, 1], r: .3, m: 0, e: 1 } as Skin, tail: { c: [1, .03, .015], r: .3, m: 0, e: .8 } as Skin, vent: { c: [.10, .55, 1], r: .5, m: 0, e: .5 } as Skin, cabin: { c: [1, .80, .55], r: .4, m: 0, e: .22 } as Skin, amber: { c: [1, .42, .04], r: .4, m: 0, e: .6 } as Skin, green: { c: [.05, 1, .25], r: .4, m: 0, e: .6 } as Skin, neon: { c: [1, 1, 1], r: .4, m: 0, e: .7, f: P.Paint } as Skin, box: { c: [.9, .9, .9], r: .62, m: 0, f: P.Paint } as Skin, rotor: { c: [.03, .03, .034], r: .5, m: 0, f: P.Spin } as Skin,
};
/** 顶点数据：位置（米）、法线、颜色加粗糙度、发光加金属度加标记 */
export interface Craft { p: Float32Array; n: Int8Array; c: Uint8Array; k: Uint8Array; i: Uint16Array; /** 灯的位置：头灯、尾灯离原点的前后和高度，车长 */ lamp: [number, number, number, number, number] }
type V = [number, number, number];
class Build {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = []; i: number[] = [];
  v(p: V, n: V, s: Skin) { const l = Math.hypot(...n) || 1; this.p.push(...p); this.n.push(...n.map(q => Math.round(q / l * 127)), 0); this.c.push(...s.c.map(q => Math.round(Math.sqrt(q) * 255)), Math.round(s.r * 255)); this.k.push(Math.round((s.e ?? 0) * 255), Math.round(s.m * 255), (s.f ?? 0) & P.Paint ? 255 : 0, (s.f ?? 0) & P.Spin ? 255 : 0); return this.p.length / 3 - 1; }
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
    for (const [i, d] of [[0, -1], [q.length - 1, 1]]) { const s = skin(Math.min(i, q.length - 2), 0) ?? S.dark, o = this.v([0, (q[i][2] + q[i][3]) / 2, q[i][0]], [0, 0, d], s); for (let k = 0; k < seg; k++) { const a = this.v(at(i, k / seg * 2 * Math.PI), [0, 0, d], s), b = this.v(at(i, (k + 1) / seg * 2 * Math.PI), [0, 0, d], s); if (d > 0) this.tri(o, a, b); else this.tri(o, b, a); } }
  }
  /** 竖着的圆筒；in_ 是内半径，0 就是实心 */
  tube(x: number, y0: number, y1: number, z: number, R: number, r: number, seg: number, s: Skin, cap = s) { for (let k = 0; k < seg; k++) { const a = k / seg * 2 * Math.PI, b = (k + 1) / seg * 2 * Math.PI, q = (t: number, R: number, y: number): V => [x + Math.cos(t) * R, y, z + Math.sin(t) * R], w = (R: number, n: number) => { const v = [this.v(q(a, R, y0), [Math.cos(a) * n, 0, Math.sin(a) * n], s), this.v(q(b, R, y0), [Math.cos(b) * n, 0, Math.sin(b) * n], s), this.v(q(b, R, y1), [Math.cos(b) * n, 0, Math.sin(b) * n], s), this.v(q(a, R, y1), [Math.cos(a) * n, 0, Math.sin(a) * n], s)]; if (n > 0) { this.tri(v[0], v[2], v[1]); this.tri(v[0], v[3], v[2]); } else { this.tri(v[0], v[1], v[2]); this.tri(v[0], v[2], v[3]); } }; w(R, 1); if (r > 0) w(r, -1); for (const [y, n] of [[y1, 1], [y0, -1]]) { const v = [this.v(q(a, r, y), [0, n, 0], cap), this.v(q(b, r, y), [0, n, 0], cap), this.v(q(b, R, y), [0, n, 0], cap), this.v(q(a, R, y), [0, n, 0], cap)]; if (n > 0) { this.tri(v[0], v[1], v[2]); this.tri(v[0], v[2], v[3]); } else { this.tri(v[0], v[2], v[1]); this.tri(v[0], v[3], v[2]); } } } }
  done(lamp: Craft['lamp']): Craft { if (this.p.length / 3 > 65535) throw Error('顶点太多'); return { p: new Float32Array(this.p), n: new Int8Array(this.n), c: new Uint8Array(this.c), k: new Uint8Array(this.k), i: new Uint16Array(this.i), lamp }; }
}

/** 飞行车：长 5 米，没有轮子，四角各一个下吹口 */
function car(): Craft {
  const b = new Build(); b.loft([[-2.5, .55, .52, .70, 2.4], [-2.38, .82, .40, .82, 2.8], [-1.9, .98, .30, .96, 3.2], [-1.1, 1.04, .26, 1.06, 3.6], [.2, 1.05, .25, 1.10, 3.8], [1.4, 1.03, .28, 1.12, 3.6], [2.1, .95, .36, 1.08, 3.2], [2.42, .80, .50, 1.00, 2.8]], 20, (_i, a) => Math.sin(a) < -.55 ? S.dark : S.paint);
  // 座舱罩：整块深色玻璃，两道漆面的框
  b.loft([[-1.35, .10, .98, 1.02, 2], [-1.0, .56, .95, 1.22, 2.3], [-.35, .74, .95, 1.50, 2.5], [.45, .78, .95, 1.62, 2.6], [1.15, .72, .95, 1.55, 2.5], [1.7, .52, .95, 1.34, 2.3], [2.15, .16, .98, 1.10, 2]], 18, (i, a) => Math.sin(a) < 0 ? undefined : i > 3 && Math.sin(a) > .72 ? S.paint : S.glass);
  b.box(0, .70, -2.47, .60, .022, .05, S.head); b.both(s => { b.box(s * .74, .72, -2.30, .16, .035, .10, S.head, 0, s * -.5); b.box(s * .70, .84, 2.36, .22, .03, .08, S.tail, 0, s * .45); b.box(s * 1.045, .40, 0, .012, .018, 1.35, S.neon); b.box(s * .86, 1.24, 1.95, .03, .20, .34, S.paint, .25); for (const z of [-1.55, 1.45]) { b.tube(s * .98, .20, .44, z, .40, .30, 14, S.dark); b.tube(s * .98, .30, .33, z, .30, 0, 12, S.vent); } });
  b.box(0, .86, 2.40, .52, .014, .05, S.tail); b.box(0, 1.645, .45, .26, .035, .10, S.amber, .2); return b.done([-2.5, .7, 2.45, .8, 5]);
}
/** 空中巴士：长 15 米，两侧通长的亮窗 */
function bus(): Craft {
  const b = new Build(); b.loft([[-7.5, 1.0, .9, 1.9, 2.4], [-7.2, 1.35, .6, 2.6, 2.8], [-6.4, 1.6, .4, 3.05, 3.6], [-5.4, 1.65, .35, 3.2, 4.5], [5.8, 1.65, .35, 3.2, 4.5], [6.9, 1.55, .5, 3.05, 3.8], [7.4, 1.25, .8, 2.7, 3]], 28, (i, a) => Math.sin(a) < -.6 ? S.dark : i < 3 && Math.sin(a) > .02 && Math.sin(a) < .93 ? S.glass : S.paint);
  b.both(s => { for (let k = 0; k < 9; k++) { b.box(s * 1.625, 2.10, -4.55 + k * 1.16, .035, .40, .50, S.cabin); b.box(s * 1.652, 2.10, -3.97 + k * 1.16, .02, .44, .045, S.dark); } b.box(s * 1.665, 1.42, .2, .012, .04, 5.5, S.neon); b.box(s * 1.0, 1.35, -7.28, .22, .06, .12, S.head, 0, s * -.35); b.box(s * 1.02, 1.7, 7.33, .10, .42, .06, S.tail); for (const z of [-4.8, 0, 4.8]) { b.tube(s * 1.72, .22, .75, z, .62, .46, 16, S.dark); b.tube(s * 1.72, .36, .40, z, .46, 0, 14, S.vent); } });
  b.box(0, 2.88, -6.72, .85, .13, .10, S.amber); b.box(0, 3.28, 1.5, .9, .10, 3.2, S.white, .08); return b.done([-7.5, 1.35, 7.4, 1.7, 15]);
}
/** 货运四旋翼：机架两米多，下面夹一只货箱 */
function drone(): Craft {
  const b = new Build(); b.loft([[-1.3, .22, 1.62, 1.86, 2.4], [-.95, .46, 1.52, 1.98, 3], [.7, .48, 1.52, 2.0, 3.2], [1.2, .28, 1.60, 1.90, 2.6]], 16, (_i, a) => Math.sin(a) < -.2 ? S.dark : S.white); b.box(0, .72, 0, .72, .62, .95, S.box); b.box(0, .72, 0, .735, .05, .965, S.dark); b.both(s => { b.box(s * .52, 1.42, 0, .05, .14, .80, S.metal); b.box(s * .30, 1.76, -1.24, .07, .04, .05, S.head); });
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = x * ROTOR, cz = z * ROTOR; b.box(x * ROTOR * .56, 1.80, z * ROTOR * .56, .065, .05, ROTOR * .52, S.dark, 0, Math.atan2(x, z)); b.tube(cx, 1.72, 2.0, cz, .96, .90, 20, S.white); b.tube(cx, 1.70, 2.04, cz, .13, 0, 8, S.metal); for (let k = 0; k < 3; k++) { const a = k * 2.0944; b.box(cx + Math.cos(a) * .46, 1.96, cz + Math.sin(a) * .46, .42, .010, .055, S.rotor, 0, -a); } b.box(cx + x * .70, 1.66, cz + z * .70, .05, .035, .05, z < 0 ? S.green : S.tail); }
  b.box(0, 1.78, 1.24, .16, .04, .05, S.tail); return b.done([-1.3, 1.75, 1.25, 1.78, 3.4]);
}
/** 旋翼中心离机身中线多远，着色器转旋翼时要用 */ export const ROTOR = 1.45;
export const CRAFTS = (): Craft[] => [car(), bus(), drone()];
