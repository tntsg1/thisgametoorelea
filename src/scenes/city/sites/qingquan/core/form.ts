// 清泉市市中心样板：一平方公里的板楼群。这里只有尺寸和规则，楼、街层、车流都按它来，改一处处处跟着变。
// 写到的（85）：四环以内最矮的楼也在六百米以上；公路和外墙上铺着磁基和磁力节点，支撑纵向一百二十条车道；高楼是道路的一部分，主干道旁的楼高有硬性要求；楼排得像多米诺骨牌。
// 由此推出来的：六百米除以一百二十条是五米，所以一层楼高五米，正好对着一条车道——住在第几层，门口就是第几号车道。六百米以上没有车，留给住宅、农场和无人机。
// 楼是一片片薄板：一面朝车流峡谷，外墙全是车道和停靠口；另一面朝花园峡谷，住宅、露台和空中街层都在这边。两种峡谷交替。布局是推测。
import { noise2, rng, smooth } from '../../../../../shared/noise.ts';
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

/** 楼身上的一处开口：立面上是个竖着或横着的椭圆。s、y 是中心，a、b 是半宽和半高，fl 是里面地面的高度 */
export interface Eye { s: number; y: number; a: number; b: number; fl: number }
export interface Slab {
  id: number; /** 第几组、花园的哪一侧（−1 北，1 南）、第几段 */ k: number; e: 1 | -1; c: number;
  b0: number; n: number; /** 两头的位置 */ sa: number; sb: number; /** 最高处有多高（米）、在哪 */ H: number; peak: number;
  /** 贯通整片楼的大开口，里面是林子，地面和空中街层一样高 */ eyes: Eye[]; /** 只凹进一面墙的小花园；out 是朝车流的一面（六百米以上才有） */ nooks: (Eye & { out: boolean })[];
  /** 小于 256，外墙花纹在着色器里也用它 */ seed: number; /** 这一段是不是数控种植塔（20、74） */ farm: boolean;
}
/** 车道以下两面墙是竖直的，从这里往上收成一道薄薄的拱 */ const RISE = LANES * FH + 2;
/** 两头收圆的长度 */ export const NOSE = 9;
const roof = (q: { sa: number; sb: number; H: number; peak: number }, s: number) => { const L = (q.sb - q.sa) / 2, u = Math.min(1, Math.abs(s - q.peak) / (L * 1.18)), x = (q.H * (1 - u ** 2.6) ** .42 - RISE - 12) / 26; return RISE + 12 + 26 * (x > 20 ? x : Math.log(1 + Math.exp(x))); };
export const slabs: Slab[] = (() => {
  const out: Slab[] = [], tall = [ // 每片楼的层数，手排：中间高，两头低，相邻的不一样高
    [[142, 176], [168, 214], [150, 138]], [[196, 158], [232, 190], [174, 206]], [[164, 222], [204, 252], [240, 182]], [[210, 172], [186, 226], [160, 198]], [[148, 186], [178, 156], [190, 140]]];
  for (let k = 0; k < ROWS; k++) for (let c = 0; c < 3; c++) for (const e of [-1, 1] as const) {
    const id = out.length, r = rng(id * 7919 + 31), [a, b] = COLS[c], n = Math.round(b - a), sa = a * BAY, sb = b * BAY, mid = (sa + sb) / 2, H = tall[k][c][e < 0 ? 0 : 1] * FH, q: Slab = { id, k, e, c, b0: a, n, sa, sb, H, peak: mid + (r() - .5) * 96, eyes: [], nooks: [], seed: id * 8 + 5, farm: k === 3 && c === 0 && e === 1 || k === 0 && c === 2 && e === 1 };
    const put = (z: number, w: number, h: number) => { const fl = z * ZONE * FH + .4, v: Eye = { s: mid + (r() - .5) * 30, y: fl + .62 * h, a: w, b: h, fl }; if (Math.min(roof(q, v.s - w), roof(q, v.s + w)) > v.y + h + 46) q.eyes.push(v); };
    const z0 = k === 2 && c === 1 ? (e < 0 ? 3 : 1) : 1 + (id * 7 + k) % 3; put(z0, 46 + r() * 13, 58 + r() * 14); if (H > 1080) put(5, 46 + r() * 8, 66 + r() * 12); else if (H > 860) put(4, 44 + r() * 8, 60 + r() * 10); else if (H > 740) put(4, 32 + r() * 4, 40 + r() * 5);
    // 小花园：一户走不到十五层就有一处
    for (let i = 0; i < 90 && q.nooks.length < 13; i++) { const w = 12 + r() * 9, h = 5.5 + r() * 2.6, up = r() < .3, y = Math.round((up ? 630 + r() * (H - 700) : 24 + r() * Math.min(560, H - 120)) / FH) * FH, s = sa + 34 + r() * (sb - sa - 68), v = { s, y: y + h * .5, a: w, b: h, fl: y, out: up && r() < .5 };
      if (Math.min(roof(q, s - w), roof(q, s + w)) < y + 70 || y % 150 > 128 || y % 150 < 22 || q.eyes.some(o => Math.abs(o.s - s) < o.a + w + 8 && Math.abs(o.y - v.y) < o.b + h + 9) || q.nooks.some(o => Math.abs(o.s - s) < o.a + w + 6 && Math.abs(o.y - v.y) < 26) || !v.out && LIFTS(q).some(i => Math.abs(sa + (i + .25) * BAY - s) < w + 9)) continue; q.nooks.push(v); }
    out.push(q);
  }
  return out;
})();
/** 花园一侧的电梯井在哪两间 */ export function LIFTS(q: { n: number }) { return [3, q.n - 4]; }
/** 每组中线 */ export const row = (k: number) => (k - (ROWS - 1) / 2) * PITCH;
/** 楼顶的高度。荒废以后有一半的楼塌掉一截，断口参差不齐 */
export const top = (q: Slab, s: number, dead = false) => { const h = roof(q, s); return dead && q.id * 37 % 7 > 2 ? Math.max(RISE - 40, Math.min(h, q.H * (.8 - .1 * (q.id % 3)) - 46 * noise2(s * .031 + q.id * 9, 3, 7) - 17 * noise2(s * .17, q.id, 9))) : h; };
/** 从花园中线到花园一侧墙面的距离：平面上中间厚、两头薄，像机翼；立面上腰部往里收；六百米以上两面墙一起往中间靠 */
const wide = (q: Slab, s: number, y: number, out: boolean) => {
  const u = Math.abs((s - q.sa) / (q.sb - q.sa) * 2 - 1), i = IN + 15 * Math.min(1, u) ** 3.2 + (4 + (q.k * 3 + q.c) % 4 * 1.6) * Math.sin(Math.min(1, y / 640) * Math.PI) ** 2 * (1 - Math.min(1, u) ** 2), h = Math.max(0, Math.min(1, (y - RISE) / (roof(q, s) - RISE))), k = Math.sqrt(1 - h ** 2.4), r = i + (OUT - i) * .56, m = (i + OUT) / 2, d = Math.max(0, Math.min(s - q.sa, q.sb - s)), c = d >= NOSE ? 1 : Math.sqrt(1 - (1 - d / NOSE) ** 2);
  return m + ((out ? r + (OUT - r) * k : r + (i - r) * k) - m) * c;
};
export const gap = (q: Slab, s: number, y: number) => wide(q, s, y, false);
/** 板楼的两个面：花园一侧和车流一侧，返回 t */
export const face = (q: Slab, s: number, out: boolean, y = 0) => row(q.k) + q.e * wide(q, s, y, out) + bow(s);
/** 这个位置是不是落在大开口里，pad 是再往外多少米 */
export const open = (q: Slab, s: number, y: number, pad = 0) => q.eyes.some(o => ((s - o.s) / (o.a + pad)) ** 2 + ((y - o.y) / (o.b + pad)) ** 2 < 1);
export const nook = (q: Slab, s: number, y: number, out: boolean, pad = 0) => q.nooks.some(o => o.out === out && ((s - o.s) / (o.a + pad)) ** 2 + ((y - o.y) / (o.b + pad)) ** 2 < 1);
// 外墙上白色的陶瓷带：五十八米一道，顺着楼身起伏，宽窄不一。着色器里（glsl.ts 的 flow）是同一个式子，改一处要改两处
export const RIB = 58;
export const wave = (seed: number, s: number, y: number) => 16 * Math.sin(s * .0165 + seed) + 7 * Math.sin(s * .041 - y * .006 + seed * 2);
/** 第 k 道在 s 处的中线高度和半宽 */
export const rib = (seed: number, s: number, k: number): [number, number] => { let y = RIB * (k + .5); for (let i = 0; i < 5; i++) y = RIB * (k + .5) - wave(seed, s, y); return [y, RIB * (.1 + .05 * Math.sin(s * .012 + k * 1.7 + seed)) / 2]; };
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

// ───────── 换层圆环 ─────────
/** 悬在车流峡谷中间的双螺旋：里圈往上、外圈往下，差十层。车从墙上的车道顺着匝道进来，转几圈换到别的高度再出去。k 是第几条峡谷 */
export interface Ring { k: number; s: number; y0: number; y1: number }
export const RINGS: Ring[] = [{ k: 1, s: 64, y0: 330, y1: 380 }, { k: 0, s: -350, y0: 200, y1: 250 }, { k: 2, s: 345, y0: 240, y1: 290 }, { k: 3, s: -40, y0: 380, y1: 430 }, { k: 1, s: 372, y0: 440, y1: 490 }, { k: 2, s: -335, y0: 420, y1: 470 }, { k: 0, s: 30, y0: 150, y1: 200 }, { k: 3, s: 360, y0: 160, y1: 210 }];
export const RI = 15, RO = 20.4, TURNS = 4.5;
export const heart = (r: Ring): P => [r.s, row(r.k) + PITCH / 2 + bow(r.s)];
/** 一圈闭合的行车线，相对圆环中心，每米一点：[s, t, 高] */
export const coil = (r: Ring): [number, number, number][] => { const o: [number, number, number][] = [], N = Math.round(TURNS * 6.2832 * RI), M = Math.round(TURNS * 6.2832 * RO), at = (a: number, q: number, y: number) => o.push([Math.cos(a) * q, Math.sin(a) * q, y]); for (let i = 0; i < N; i++) { const v = i / N, w = v * TURNS; at(Math.PI / 2 - w * 6.2832, RI + (RO - RI) * (1 - smooth(0, .5, w) + smooth(TURNS - .5, TURNS, w)), r.y0 + (r.y1 - r.y0) * v); } for (let i = 0; i < M; i++) { const v = i / M; at(Math.PI / 2 - (TURNS + v * TURNS) * 6.2832, RO, r.y1 + (r.y0 - r.y1) * v); } return o; };
