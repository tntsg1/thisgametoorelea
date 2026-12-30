// 清泉市市中心样板：一平方公里的板楼群。这里只有尺寸和规则，楼、街层、车流都按它来，改一处处处跟着变。
// 写到的（85）：四环以内最矮的楼也在六百米以上；公路和外墙上铺着磁基和磁力节点，支撑纵向一百二十条车道；高楼是道路的一部分，主干道旁的楼高有硬性要求；楼排得像多米诺骨牌。
// 由此推出来的：六百米除以一百二十条是五米，所以一层楼高五米，正好对着一条车道——住在第几层，门口就是第几号车道。六百米以上没有车，留给住宅、农场和无人机。
// 楼是一片片薄板：一面朝车流峡谷，外墙全是车道和停靠口；另一面朝花园峡谷，住宅、露台和空中街层都在这边。两种峡谷交替。布局是推测。
import { rng, smooth } from '../../../../../shared/noise.ts';
import type { P } from '../../../poly.ts';

/** 样板的中心（清泉市坐标）、转角、半边长 */
export const O: P = [2950, 10540], A = -.03, HALF = 556;
/** 层高，也是车道的间距；车道数；南北向的车道比东西向的高半层，路口上下错开，不用等灯 */
export const FH = 5, LANES = 120, LIFT = 2.5;
/** 一组两片板楼的间距；花园峡谷的半宽；板楼的厚度；一个开间的宽度；每段几间 */
export const PITCH = 200, IN = 33, THICK = 34, BAY = 21;
export const ROWS = 5, OUT = IN + THICK, /** 车流峡谷的半宽 */ ROAD = PITCH / 2 - OUT;
/** 每三十层一条空中街层：一百五十米一层，最远走十五层电梯就到 */
export const ZONE = 30;
/** 三段板楼的起止开间，段与段之间是南北向的大街 */
export const COLS: [number, number][] = [[-24.5, -9.5], [-7, 7], [9.5, 24.5]];
/** 大街的中线和半宽 */
export const CROSS = [-8.25 * BAY, 8.25 * BAY], CW = 1.25 * BAY;
/** 楼面跟着一条缓缓的弯，峡谷看不到尽头 */
export const bow = (s: number) => 30 * Math.sin(s * .0063 + .5) + 7 * Math.sin(s * .019 + 1.2);
/** 内、外两条车道离墙多远（车的中线） */
export const NEAR = 2.5, FAR = 6.1;

export interface Slab {
  id: number; /** 第几组、花园的哪一侧（−1 北，1 南）、第几段 */ k: number; e: 1 | -1; c: number;
  b0: number; n: number; /** 每条开间线上的层数，比开间多一个：楼顶是一条连着的弧线 */ top: number[]; /** 风洞：开间范围和层范围，整片楼在这里是空的 */ holes: [number, number, number, number][];
  seed: number; /** 这一段是不是数控种植塔（20、74） */ farm: boolean;
}
export const slabs: Slab[] = (() => {
  const out: Slab[] = [], tall = [ // 每片楼的基准层数，手排：中间高，两头低，相邻的不一样高
    [[142, 176], [168, 214], [150, 138]], [[196, 158], [232, 190], [174, 206]], [[164, 222], [204, 252], [240, 182]], [[210, 172], [186, 226], [160, 198]], [[148, 186], [178, 156], [190, 140]]];
  for (let k = 0; k < ROWS; k++) for (let c = 0; c < 3; c++) for (const e of [-1, 1] as const) {
    const id = out.length, r = rng(id * 7919 + 31), [a, b] = COLS[c], n = Math.round(b - a), H = tall[k][c][e < 0 ? 0 : 1], kind = Math.floor(r() * 4), way = r() < .5, top: number[] = [];
    for (let i = 0; i <= n; i++) { const v = i / n, u = way ? v : 1 - v; // 高的一头留一段平的，放楼顶的设备
      const f = kind === 0 ? 1 - .4 * smooth(.18, 1.1, u) : kind === 1 ? 1 - .3 * Math.sin(Math.max(0, u - .16) / .84 * 3.14) : kind === 2 ? 1 - .34 * Math.max(0, Math.abs(u - .5) * 2 - .22) ** 1.6 : 1 - .3 * smooth(.25, .8, u); top.push(Math.max(LANES + 6, H * f)); }
    const holes: Slab['holes'] = []; for (let q = 0; q < (H > 190 ? 2 : 1); q++) { const w = 3 + Math.floor(r() * 2), i = 2 + Math.floor(r() * (n - w - 3)), z = q ? 4 + Math.floor(r() * 1.5) : 1 + Math.floor(r() * 3), f0 = z * ZONE + 6 + Math.floor(r() * 8), f1 = f0 + 9 + Math.floor(r() * 5); if (Math.min(...top.slice(i, i + w)) > f1 + 14) holes.push([i, i + w, f0, f1]); }
    out.push({ id, k, e, c, b0: a, n, top, holes, seed: Math.floor(r() * 9999), farm: k === 3 && c === 0 && e === 1 || k === 0 && c === 2 && e === 1 });
  }
  return out;
})();
/** 每组中线 */ export const row = (k: number) => (k - (ROWS - 1) / 2) * PITCH;
/** 花园一侧的墙面是微微鼓起的：板楼中间厚、两头薄，像机翼。u 是在这一段里的位置，−1 到 1 */
export const inner = (s: number) => { for (const [a, b] of COLS) if (s >= a * BAY - 1 && s <= b * BAY + 1) { const u = Math.abs((s / BAY - a) / (b - a) * 2 - 1); return IN + 15 * u ** 3.2; } return IN + 15; };
/** 板楼的两个面：花园一侧和车流一侧，返回 t */
export const face = (q: { k: number; e: number }, s: number, out: boolean) => row(q.k) + q.e * (out ? OUT : inner(s)) + bow(s);
export const hollow = (q: Slab, i: number, f: number) => q.holes.some(h => i >= h[0] && i < h[1] && f >= h[2] && f < h[3]);
/** 样板坐标 → 清泉市坐标 */
export const place = (s: number, t: number): P => { const c = Math.cos(A), d = Math.sin(A); return [O[0] + c * s - d * t, O[1] + d * s + c * t]; };
export const local = (x: number, z: number): P => { const c = Math.cos(A), d = Math.sin(A), a = x - O[0], b = z - O[1]; return [c * a + d * b, -d * a + c * b]; };
export const POLY: P[] = ([[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]] as P[]).map(p => place(...p));
/** 在样板里面多深（米），外面是负数 */
export const depth = (x: number, z: number) => { const [s, t] = local(x, z); return HALF - Math.max(Math.abs(s), Math.abs(t)); };

// ───────── 车道 ─────────
/** 一条环线：每两米一个点。墙在行车方向的哪一侧（1 是环线外侧，−1 是内侧）；y 是比楼层高多少 */
export interface Loop { id: string; p: P[]; y: number[]; wall: 1 | -1 }
/** 折线按等距重新取点 */
const even = (q: P[], step: number, y = q.map(() => 0)): { p: P[]; y: number[] } => { const n = q.length, D = q.map((a, i) => Math.hypot(q[(i + 1) % n][0] - a[0], q[(i + 1) % n][1] - a[1])), tot = D.reduce((a, b) => a + b, 0), m = Math.round(tot / step), p: P[] = [], h: number[] = []; let k = 0, at = 0; for (let i = 0; i < m; i++) { const d = i / m * tot; while (k < n - 1 && at + D[k] < d) at += D[k++]; const f = D[k] ? (d - at) / D[k] : 0, a = q[k], b = q[(k + 1) % n]; p.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); h.push(y[k] + (y[(k + 1) % n] - y[k]) * f); } return { p, y: h }; };
/** 两条直段加两头掉头的跑道形 */
const track = (at: (u: number, w: number) => P, L: number, R: number): P[] => { const o: P[] = []; for (let u = -L; u < L; u += 4) o.push(at(u, R)); for (let a = 0; a < 3.1415; a += .08) o.push(at(L + Math.sin(a) * R, Math.cos(a) * R)); for (let u = L; u > -L; u -= 4) o.push(at(u, -R)); for (let a = 0; a < 3.1415; a += .08) o.push(at(-L - Math.sin(a) * R, -Math.cos(a) * R)); return o; };
const MID = (NEAR + FAR) / 2;
export const LOOPS: Loop[] = [
  // 四条车流峡谷
  ...[0, 1, 2, 3].map((k): Loop => { const q = even(track((u, w) => [u, row(k) + PITCH / 2 + bow(u) + w], 514, ROAD - MID), 2); return { id: 'ew' + k, ...q, wall: 1 }; }),
  // 两条南北大街，高半层
  ...CROSS.map((s, i): Loop => { const q = even(track((u, w) => [s - w, u], 500, CW - MID), 2); return { id: 'ns' + i, p: q.p, y: q.p.map(() => LIFT), wall: 1 }; }),
  // 绕着整片楼走一圈：南北两面和峡谷的车同高，东西两面和峡谷的车错开半层，在四个角上爬升
  (() => { const N = row(0) - OUT - MID, S = row(ROWS - 1) + OUT + MID, E = 24.5 * BAY + MID, R = 34, q: P[] = [], y: number[] = [], put = (p: P, h: number) => { q.push(p); y.push(h); }, arc = (s: number, t: number, a0: number, h0: number, h1: number) => { for (let i = 0; i <= 16; i++) { const a = a0 + i / 16 * 1.5708; put([s + Math.cos(a) * R, t + Math.sin(a) * R], h0 + (h1 - h0) * smooth(0, 1, i / 16)); } };
    for (let u = -E + R; u <= E - R; u += 6) put([u, N + bow(u)], 0); arc(E - R, N + bow(E - R) + R, -1.5708, 0, LIFT); const eN = N + bow(E - R) + R, eS = S + bow(E - R) - R; for (let v = eN + 6; v < eS; v += 6) put([E, v], LIFT); arc(E - R, eS, 0, LIFT, 0); for (let u = E - R - 6; u >= -E + R; u -= 6) put([u, S + bow(u)], 0); const wS = S + bow(-E + R) - R, wN = N + bow(-E + R) + R; arc(-E + R, wS, 1.5708, 0, LIFT); for (let v = wS - 6; v > wN; v -= 6) put([-E, v], LIFT); arc(-E + R, wN, 3.1416, LIFT, 0);
    return { id: 'rim', ...even(q, 2, y), wall: -1 }; })(),
];
/** 环线每一点朝墙的方向 */
export const walls = (l: Loop): P[] => { let A2 = 0; const { p } = l, n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; A2 += a[0] * b[1] - b[0] * a[1]; } const g = (Math.sign(A2) || 1) * l.wall; return p.map((_, i) => { const a = p[(i + n - 2) % n], b = p[(i + 2) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L * g, -(b[0] - a[0]) / L * g]; }); };
