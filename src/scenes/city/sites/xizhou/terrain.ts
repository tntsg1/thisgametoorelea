// 西洲的地形：把底图上一整片一千多米的山地改成河谷盆地，里面有湖、洼地、丘陵县城、向南穿过山坳的走廊，边缘用几公里的山麓接回真实山地。
// 岸线不是画出来的，是水位和地面相交的结果：建坝前水位 511 米，四新区和黑土地都在水下；坝建成后湖面抬高，坝后的洼地排干露出来（307、321、336、618）。
import type { Ground, Surf, TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, inside, sdPoly, type P } from '../../poly.ts';
import { AIRBASE, CANAL, CLEAR, CREEK, DAM, DAWN2, DIKE, INDUSTRY, INDUSTRY2, LOTS, LV, NEWRIVER, OLD, POND, PORT, PORTFILL, QINGSHI, RUNWAY, SITE, SNAKE, T, TS, TSSQ, UNIV, tsD, dawnO, dawnR, WELL, XIONGYA, blob, digDepth, hill, inSixin, pathOf, pitCut, wildness, wn } from './plan.ts';
import { TR, trib } from './river.ts';
import { STEP, raise, renewed } from './terraces.ts';

const S = { Grass: 1, DryGrass: 2, Forest: 3, Farmland: 4, Dirt: 5, Mud: 6, Sand: 7, Gravel: 8, Rock: 9, Concrete: 13, Rubble: 15 } as Record<string, Surf>;
/** 改造范围：里面完全用设计地形，向外 3–7 公里过渡到真实山地 */
export const REGION: P[] = [[-20600, -7600], [-17500, -9600], [-15500, -12700], [-9000, -12300], [-2000, -12100], [5000, -11900], [12000, -11800], [16800, -12100], [18900, -11300], [19950, -9300], [19900, -6400], [19150, -3600], [19000, -700], [17700, 500], [16300, 300], [16000, -1800], [15600, -3700], [13000, -4400], [11300, -1500], [11200, 2500], [9300, 5500], [7000, 9300], [4600, 11200], [3400, 13000], [4300, 14300], [2300, 16000], [1500, 18200], [1700, 20600], [2700, 22400], [2800, 25200], [1000, 27600], [-1200, 27600], [-2900, 25200], [-2900, 22400], [-1800, 20600], [-1700, 18200], [-2700, 16000], [-4200, 14500], [-3600, 12800], [-4700, 10200], [-8000, 8200], [-13000, 8600], [-18500, 7600], [-22200, 4000], [-22600, -3000]];
export const BOUNDS: [number, number, number, number] = [-31000, -19500, 25000, 36000];

/** 湖水能到的范围：边线都落在高处，实际岸线由水位和地面相交得到 */
const BASIN: P[] = [[-23000, -4000], [-21000, -6500], [-16000, -7500], [-12600, -7500], [-10900, -6300], [-9800, -6600], [-9500, -7800], [-7600, -8750], [-5600, -8850], [-3650, -8300], [-3150, -6700], [-3250, -5300], [-3350, -4300], [-2900, -3000], [-2550, -2300], [-2300, -900], [-2350, 900], [-3000, 2600], [-6000, 3000], [-7900, 3700], [-8300, 4900], [-9800, 6600], [-13500, 7700], [-17600, 6500], [-21000, 3700], [-23000, 0]];
const basinD = new Field(-24000, -9900, -1400, 8800, 110, (x, z) => sdPoly(BASIN, x, z));
/** 控制点：x, z, 海拔。薄板样条穿过它们，给出没有折痕的大地形 */
const CP: number[][] = [
  // 湖底和湖岸
  [-14300, -1000, 487], [-17500, -2600, 494], [-11600, -3300, 490], [-12000, 2500, 493], [-16500, 2900, 497], [-9900, 0, 499], [-9700, -3100, 491], [-9300, 3000, 503], [-18900, 500, 501], [-13500, -5300, 502], [-13800, 5000, 505], [-21200, -800, 548], [-20900, 3600, 575], [-19900, -5200, 566], [-16000, -7300, 548], [-12700, -7300, 545], [-10700, -6000, 552], [-9900, -5000, 541], [-17500, 6300, 566], [-13500, 7600, 575], [-9800, 6400, 552], [-8500, 4900, 540], [-8500, -3400, 495], [-9000, -4000, 492],
  // 东岸、四新区、黑土地
  [-7850, -3250, 521], [-7700, -2300, 508], [-7700, -1000, 507.5], [-7300, 400, 509.8], [-7650, 1800, 510.5], [-7900, 3300, 523], [-4400, -950, 505.5], [-5700, -400, 507], [-5300, 850, 514.5], [-4000, 1550, 512.4], [-3000, -700, 510], [-3400, 500, 509.6], [-5500, -2200, 504], [-6500, 700, 509], [-3400, -2300, 507.5], [-6500, -1000, 506.5], [-5600, 2300, 519], [-3400, 2500, 521], [-4000, -3000, 507.6],
  [-8100, -4700, 494], [-7200, -4300, 497], [-5600, -4200, 500], [-7200, -6000, 493.5], [-5600, -6600, 496.5], [-4100, -5300, 502], [-6300, -7600, 499], [-9400, -6300, 519], [-9500, -7700, 522], [-8500, -8350, 521], [-7600, -8700, 520], [-6500, -8800, 520], [-5600, -8800, 520], [-4600, -8500, 520], [-3700, -8200, 520], [-3200, -6700, 517], [-3300, -5300, 515.5], [-2300, -5200, 510], [-1850, -7600, 502], [-1000, -5300, 526],
  // 天水支流两岸
  [-19000, -10500, 480], [-16000, -9900, 482], [-13000, -9200, 490], [-9200, -9300, 480], [-5000, -9500, 478], [-1500, -9400, 474], [800, -9100, 475], [3300, -8600, 478.5], [5600, -8900, 480], [1500, -8400, 480], [8000, -8900, 484], [12000, -8700, 489], [16000, -8300, 482], [16000, -7300, 490], [16300, -5600, 560], [12800, -5600, 585], [-15000, -13000, 520], [-9000, -12400, 520], [-3000, -12300, 530], [3200, -12200, 528], [9000, -12200, 530], [15500, -12200, 535], [-20000, -8600, 540],
  // 旧城
  [0, 0, 541], [-1500, 200, 533], [-2300, -900, 523], [-2000, 1700, 536], [1500, -900, 545], [3000, 500, 545], [4000, 1000, 543], [5000, 120, 548], [5500, -900, 555], [6100, 1300, 548], [8000, 1200, 553], [9500, 900, 562], [7000, -2300, 562], [4500, -2800, 556], [1800, -2700, 548], [-600, -2600, 535], [800, -4500, 540], [640, -6300, 520], [760, -7600, 496], [3200, -6500, 520], [5800, -6200, 545], [8500, -5600, 590], [11300, -3000, 645], [12200, 1500, 650], [10800, 4500, 655],
  // 城南、黎明城
  [0, 3000, 546], [1600, 4660, 551], [-2500, 3700, 531], [-100, 5300, 549], [400, 6200, 552], [900, 6350, 552], [2600, 7000, 556], [2500, 8300, 560], [3900, 7300, 558], [3900, 8550, 563], [5200, 3700, 562], [6000, 6500, 596], [8500, 6400, 672], [-3300, 5300, 527], [-3000, 7300, 548], [-5000, 6600, 590], [-5300, 4200, 523], [-900, 7800, 562],
  // 向南的走廊：山坳、产业园区、松林峪、青石县
  [196, 9000, 592], [-1900, 9700, 590], [2300, 9300, 612], [1200, 10400, 612], [100, 10500, 613], [-2100, 11000, 622], [3600, 10600, 690], [-3700, 10800, 720], [1750, 12300, 668], [-900, 12200, 690], [-2500, 12200, 646], [196, 13000, 786], [1850, 12950, 694], [3000, 12800, 775], [-1000, 13050, 765], [-2350, 13300, 668], [-3300, 13300, 760], [196, 14000, 702], [-1200, 14080, 690], [1500, 14050, 712], [2700, 13980, 730], [3900, 14000, 780], [-3300, 14300, 765], [196, 15000, 805], [1500, 15000, 835], [-1030, 15000, 716], [-2300, 15100, 815], [196, 16300, 770], [-700, 16500, 737], [59, 18000, 748], [-1400, 18000, 840], [1400, 18000, 845], [50, 20500, 770], [-1500, 20500, 860], [1400, 20500, 865], [0, 22300, 788], [0, 23600, 800], [-1300, 23500, 812], [1300, 23600, 812], [0, 25000, 822], [-2300, 23600, 905], [2300, 23600, 900], [100, 27200, 850], [-1500, 26200, 900], [1500, 26200, 905]];
/** 薄板样条：三次方程组在首次用到时解一次（约 150 个未知数，几毫秒） */
const tps = (() => {
  const n = CP.length, m = n + 3, K = 1e-4, A = Array.from({ length: m }, () => new Float64Array(m + 1)), U = (r2: number) => r2 > 0 ? r2 * Math.log(r2) * .5 : 0;
  for (let i = 0; i < n; i++) { const [x, z, h] = CP[i]; for (let j = 0; j < n; j++) A[i][j] = U(((x - CP[j][0]) ** 2 + (z - CP[j][1]) ** 2) * K * K * 1e0); A[i][i] += 1e-5; A[i][n] = A[n][i] = 1; A[i][n + 1] = A[n + 1][i] = x * K; A[i][n + 2] = A[n + 2][i] = z * K; A[i][m] = h; }
  for (let c = 0; c < m; c++) { let p = c; for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; [A[c], A[p]] = [A[p], A[c]]; const q = A[c][c]; for (let j = c; j <= m; j++) A[c][j] /= q; for (let i = 0; i < m; i++) if (i !== c && A[i][c]) { const f = A[i][c]; for (let j = c; j <= m; j++) A[i][j] -= f * A[c][j]; } }
  const w = A.map(r => r[m]); return (x: number, z: number) => { let s = w[n] + w[n + 1] * x * K + w[n + 2] * z * K; for (let i = 0; i < n; i++) s += w[i] * U(((x - CP[i][0]) ** 2 + (z - CP[i][1]) ** 2) * K * K); return s; };
})();
/** 三次 B 样条查表：格距 300 米，比线性插值多取几个点，坡面上看不到格子的折痕 */
class Lattice { private d: Float32Array; private w: number; private h: number;
  constructor(private x0: number, private z0: number, x1: number, z1: number, private s: number, private f: (x: number, z: number) => number) { this.w = Math.ceil((x1 - x0) / s) + 4; this.h = Math.ceil((z1 - z0) / s) + 4; this.d = new Float32Array(this.w * this.h).fill(NaN); }
  private n(i: number, j: number) { i = i < 0 ? 0 : i >= this.w ? this.w - 1 : i; j = j < 0 ? 0 : j >= this.h ? this.h - 1 : j; const k = j * this.w + i; let v = this.d[k]; if (v !== v) { this.d[k] = this.f(this.x0 + i * this.s, this.z0 + j * this.s); v = this.d[k]; } return v; }
  at(x: number, z: number) { const u = (x - this.x0) / this.s, v = (z - this.z0) / this.s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, wa = [(1 - a) ** 3 / 6, (3 * a ** 3 - 6 * a * a + 4) / 6, (-3 * a ** 3 + 3 * a * a + 3 * a + 1) / 6, a ** 3 / 6], wb = [(1 - b) ** 3 / 6, (3 * b ** 3 - 6 * b * b + 4) / 6, (-3 * b ** 3 + 3 * b * b + 3 * b + 1) / 6, b ** 3 / 6]; let s = 0; for (let q = 0; q < 4; q++) { let r = 0; for (let p = 0; p < 4; p++) r += wa[p] * this.n(i - 1 + p, j - 1 + q); s += r * wb[q]; } return s; } }
const smoothBase = new Lattice(BOUNDS[0], BOUNDS[1], BOUNDS[2], BOUNDS[3], 300, tps), regD = new Lattice(BOUNDS[0], BOUNDS[1], BOUNDS[2], BOUNDS[3], 220, (x, z) => sdPoly(REGION, x, z)); // 要用平滑插值：过渡带两边能差九百米，双线性的格线会变成笔直的棱
/** 0 = 真实山地，1 = 设计地形。过渡带宽窄不一：走廊两侧窄，盆地四周宽 */
const plainW = (x: number, z: number): number => { const d = regD.at(x, z); if (d < -580) return 1; if (d > 7600) return 0; const w = mix(6200, 2500, smooth(9500, 13500, z) * (1 - .35 * smooth(24500, 28000, z))) * mix(1, .62, smooth(-9600, -12400, z)) * (1 + .28 * wn(x, z, 5200, 71)) * mix(1, .72, smooth(15000, 19500, x)) /* 东边离范围的边近，收窄一点 */; return 1 - smooth(-300, w, d + 260 * wn(x, z, 1500, 72)); };
const rim = (v: number, a: number, b: number) => smooth(a, a + 900, v) * smooth(b, b - 900, v);
/** 引擎用的权重：过渡带切出山脊和沟谷，不然四周是一圈光滑的碗壁 */
export const regionW = (x: number, z: number): number => { let w = plainW(x, z); if (w <= 0 || w >= 1) return w; const e = 4 * w * (1 - w), r = (s: number, k: number) => 1 - Math.sqrt(wn(x, z, s, k) ** 2 + .006) * 2.1 /* 脊顶磨圆，否则是一条刀刃 */; w = clamp(w + e * (.17 * r(2600, 86) + .12 * noise2(x / 900, z / 900, 87) + .06 * noise2(x / 380, z / 380, 88) - .06)); return w * rim(x, BOUNDS[0], BOUNDS[2]) * rim(z, BOUNDS[1], BOUNDS[3]); };
const canal = pathOf(CANAL, 420), nriver = pathOf(NEWRIVER, 420), creek = pathOf(CREEK, 320), dike = pathOf(DIKE, 700);
/** 沿线高程：从起点到终点单调下降 */
const fall = (p: P[], f: (t: number, x: number, z: number) => number) => p.map(([x, z], i) => f(i / (p.length - 1), x, z));
const canalV = fall(CANAL, t => t < .12 ? mix(491.2, 490.6, t / .12) : mix(490.6, 463, ((t - .12) / .88) ** 1.25));
/** 离汇入支流的地方还有多远，每米最多高出 k 米：河口和支流的水面接平，不留跌水 */
const mouth = (p: P[], v: number[], k: number) => { let s = 0; for (let i = p.length - 1; i >= 0; i--) { const [x, z] = p[i]; if (i < p.length - 1 && !(trib(x, z) && TR.d + 26 * wn(x, z, 420, 83) < 0)) s += Math.hypot(p[i + 1][0] - x, p[i + 1][1] - z); v[i] = Math.min(v[i], 461.4 + k * s); } return v; };
const nrV = mouth(NEWRIVER, fall(NEWRIVER, (_t, _x, z) => z > -5200 ? 509.2 - Math.max(0, -3700 - z) * .00587 : 500.4 - (-5200 - z) * .0012), .035);
const canalH = pathOf(CANAL, 420, mouth(CANAL, canalV, .02)), nrH = pathOf(NEWRIVER, 420, nrV);
const damU = (() => { const [a, b] = [DAM.a, DAM.b], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return { x: dx / l, z: dz / l, l }; })();
/** 坝轴坐标：s 沿坝轴（0 在东南坝肩），t 为离坝轴的距离，正数在上游湖里 */
export const damST = (x: number, z: number): P => { const px = x - DAM.a[0], pz = z - DAM.a[1]; return [px * damU.x + pz * damU.z, px * damU.z - pz * damU.x]; };
export const DAM_L = damU.l, damAt = (s: number, t: number): P => [DAM.a[0] + damU.x * s + damU.z * t, DAM.a[1] + damU.z * s - damU.x * t], DAM_U: P = [damU.x, damU.z];
/** 坝下的消力池、尾水渠（坝轴坐标，t 朝下游为正），开关站场坪 */
const POOL: P[] = [[632, 18], [1044, 18], [1044, 104], [960, 150], [830, 225], [715, 225], [636, 150]], YARD: P[] = ([[1112, 34], [1262, 34], [1262, 182], [1112, 182]] as P[]).map(q => damAt(q[0], -q[1]));
/** 平整过的场地：多边形、标高、放坡宽度、起始章 */
const PADS: { p: P[]; h: number; e: number; from: number }[] = [{ p: AIRBASE, h: 478.6, e: 90, from: 0 }, { p: YARD, h: 499.4, e: 60, from: 0 }, { p: blob(SNAKE[0], SNAKE[1], 236, 194, 343), h: 489.5, e: 120, from: 0 }, /* 车站广场和北坡厂区：战前平整过的台地 */ { p: TSSQ, h: 499.5, e: 70, from: 0 }, { p: LOTS.find(l => l.id === 'beipo')!.p, h: 678.8, e: 75, from: 0 }];
/** 这里要不要压平小起伏：城镇和营地 0，野地 1 */
const rough = new Field(BOUNDS[0], BOUNDS[1], BOUNDS[2], BOUNDS[3], 120, (x, z) => { let k = 1; for (const [p, e] of [[DAWN2, 700], [INDUSTRY, 500], [INDUSTRY2, 350], [AIRBASE, 500], [QINGSHI, 450], [TS, 420]] as [P[], number][]) k = Math.min(k, mix(p === QINGSHI || p === TS ? .4 : p === DAWN2 ? .22 : .06, 1, smooth(-60, e, sdPoly(p, x, z)))); const c = sdPoly(OLD, x, z); k = Math.min(k, mix(.7, 1, smooth(-100, 900, c))); k = Math.min(k, .14 + .86 * smooth(-150, 900, basinD.at(x, z))); return Math.max(k, .05); });
const segD = (x: number, z: number, a: P, b: P) => { const s = b[0] - a[0], t = b[1] - a[1], k = clamp(((x - a[0]) * s + (z - a[1]) * t) / (s * s + t * t)); return Math.hypot(x - a[0] - s * k, z - a[1] - t * k); };
/** 坝肩的山梁：两头接到高地，湖水绕不过去（推测） */
const KNOLL: { a: P; b: P; h: number; r: number }[] = [{ a: damAt(-70, 0), b: damAt(-230, -30), h: 529, r: 170 }, { a: damAt(DAM_L + 90, 0), b: [-9950, -5060], h: 534, r: 210 }];
/** 一级冲沟：周围九格各有一个起点，每格一组顺坡的波，按远近揉在一起。返回沟底约 .14、沟间的梁约 1；RL 是横着坡的方向、波的斜率，还有坡够不够陡：平地上水不刻沟 */
const RL = { x: 0, z: 0, s: 0, k: 0 };
function rill(x: number, z: number, gx: number, gz: number, seed: number): number {
  const l = Math.hypot(gx, gz) + 1e-4, sx = RL.x = -gz / l, sz = RL.z = gx / l, X = Math.floor(x), Z = Math.floor(z); RL.k = smooth(.035, .19, l); let c = 0, s = 0, w = 1e-6;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { let h = Math.imul(X + i, 374761393) ^ Math.imul(Z + j, 668265263) ^ Math.imul(seed + 7, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; const dx = x - X - i - .25 - (h & 1023) / 2046, dz = z - Z - j - .25 - (h >>> 10 & 1023) / 2046, d = 1 - (dx * dx + dz * dz) / 1.5625; if (d <= 0) continue; const p = (dx * sx + dz * sz) * 6.28 + (h >>> 20 & 7) * .3; w += d * d; c += d * d * Math.cos(p); s += d * d * Math.sin(p); }
  RL.s = s / w; return Math.sqrt(.52 + .5 * c / w);
}
/** 松林峪两道山梁：梁顶起伏，坡上一条条冲沟把山坡切成山嘴。SQ 记下这一点靠不靠梁顶、在不在沟里，铺地面和长草木用 */
const SQ = { crest: 0, gully: 0 };
function songlin(x: number, z: number): number {
  const w = wn(x, z, 900, 96) * 90 + noise2(x / 330, 3, 99) * 46, f = 1 - smooth(3300, 5100, Math.abs(x - 200)); let h = 0; SQ.crest = SQ.gully = 0; if (f <= 0) return 0;
  const gap = (c: number, s: number, k: number) => 1 - Math.exp(-(((x - c) / s) ** 2)) * k, n = z < 14000, g = n ? gap(1840, 300, .9) * gap(-2420, 260, .95) : gap(-1080, 290, .92), u = z + w - (n ? 12960 : 15040), a = Math.abs(u), S = n ? 300 : 325, r = Math.exp(-((u / S) ** 2)), top = .86 + .42 * wn(x, z, 700, n ? 97 : 98) + .3 * noise2(x / 250, n ? 1 : 2, 100);
  // 冲沟：顺着坡往下流，大沟两边分出小沟，梁顶和坡脚浅下去。每一级都拿上一级刻完的坡向定方向，所以会拐弯、会并到一起
  const A = smooth(20, 230, a) * (1 - smooth(400, 860, a)); let gx = .2 * noise2(x / 420, z / 420, 103) + .1 * noise2(x / 150, z / 150, 110), gz = -(n ? 176 : 196) * u / (S * S) * r * top, e = 0, G = 0;
  if (A > 0) for (let o = 0, L = 340, m = 36; o < 3; o++, L *= .44, m *= .4) { const c = rill(x / L, z / L, gx, gz, o + (n ? 0 : 9)), t = m * RL.k; e += t * (c - .72); const d = -t * RL.s * .25 / c * 6.28 / L; gx += d * RL.x; gz += d * RL.z; if (o < 2) G = Math.max(G, RL.k * (1 - smooth(.14, .5, c)) * (o ? .7 : 1)); }
  h = f * g * ((n ? 88 : 98) * r * top + A * (e + 3 + 1.2 * noise2(x / 27, z / 27, 113))); SQ.crest = f * g * smooth(.72, .97, r); SQ.gully = f * g * A * G; return h - f * 14 * Math.exp(-(((z + w - 14020) / 260) ** 2));
}
/** 青石地质公园的老矿坑（303、310）：一圈圈盘旋下去的台阶，每圈降八米，台阶面就是车道；西半边只挖到第二层就停了。坑的大小、深度和方向是推测。QP 记下这一点是不是陡坎、在坑里多深 */
export const QSPIT = { o: [-2150, 23080] as P, a: -.3, s: -150, t: -150, A: 134, B: 96 };
const QP = { d: 0, face: 0 }, qc = Math.cos(QSPIT.a), qd = Math.sin(QSPIT.a);
export function minePit(x: number, z: number): number {
  const X = x - QSPIT.o[0], Z = z - QSPIT.o[1], s = qc * X + qd * Z - QSPIT.s, t = qc * Z - qd * X - QSPIT.t; QP.d = QP.face = 0; const q = Math.hypot(s / QSPIT.A, t / QSPIT.B); if (q > 1.2) return 0;
  const v = (1 - q * (1 + .13 * noise2(x / 52, z / 52, 114) + .04 * noise2(x / 17, z / 17, 115))) * QSPIT.B / 13, w = (Math.atan2(t, s) - .2) / 6.28318, f = w - Math.floor(w), u = v + f, k = Math.floor(u), e = smooth(0, .74, u - k) /* 坡面放到四十来度，再陡地形网格会出锯齿 */, d = 8 * (k - 1 + e - f);
  const cap = mix(31, 14.6, smooth(-4, 34, -s - 6 + 14 * noise2(t / 30, 5, 116))) + .5 * noise2(x / 9, z / 9, 117); if (d <= 0) return 0; QP.d = Math.min(d, cap); QP.face = d < cap && k > 0 ? 4 * e * (1 - e) : 0; return QP.d;
}
/** 不随章节变化的地面，不含河道、土堤和铸造井 */
export function base(x: number, z: number): number {
  const k = rough.at(x, z), sm = smoothBase.at(x, z), up = smooth(560, 760, sm); let h = sm + hill(x + 170 * wn(x, z, 620, 91), z + 170 * wn(x, z, 620, 92)) * (1 + .3 * noise2(x / 170, z / 170, 93));
  if (sm > 524) { const q = wn(x, z, 1700, 94) + .3 * wn(x, z, 640, 95) - .3; if (q > 0) h += k * smooth(524, 542, sm) * q * q * mix(150, 210, up); } // 零散的小山丘
  if (x < -9600 && z > -9000 && z < 9500) { const q = smooth(-9600, -11200, x) * smooth(-9000, -7600, z) * smooth(9500, 8100, z); h += q * (wn(x, z, 2300, 101) * 8 + wn(x, z, 820, 102) * 4.5 + wn(x, z, 300, 103) * 1.6); } // 湖岸的湾和岬
  if (x < -7400 && x > -10600 && z < -2700 && z > -5700) for (const q of KNOLL) { const d = segD(x, z, q.a, q.b) + 40 * wn(x, z, 260, 104); if (d < q.r * 3) h += Math.max(0, q.h + 5 * wn(x, z, 300, 105) - h) * Math.exp(-((Math.max(0, d) / q.r) ** 2)); }
  if (x < -4800 && x > -5850 && z > 380 && z < 1240) h -= 4.4 * (1 - smooth(.6, 1.24, Math.hypot((x + 5330) / 350, (z - 790) / 270) + .24 * noise2(x / 120, z / 120, 91) + .1 * noise2(x / 42, z / 42, 92))); // 别墅区低洼，只有南边入口露在水面上（334）
  // 松林峪：东西向的坡谷夹在两道高地之间，北边、南边各有一个豁口走公路和铁路（310–327）
  if (z > 11900 && z < 16400 && Math.abs(x) < 5200) h += songlin(x, z);
  h += k * (noise2(x / 1900, z / 1900, 73) * (17 + 30 * up) + noise2(x / 640, z / 640, 74) * (8 + 14 * up)) + (.35 + .65 * k) * (noise2(x / 210, z / 210, 75) * (1.3 + 5 * up * k) + noise2(x / 70, z / 70, 76) * (.35 + 1.4 * up * k)); return h;
}
/** 小河的水面比谷底低一米多，只降不升 */
let cv = 1e9; const creekH = pathOf(CREEK, 320, fall(CREEK, (_t, x, z) => cv = Math.max(POND, Math.min(cv - .02, base(x, z) - 1.4))));
/** 井壁外沿的地面 */
const wellH = 507.5, TOPY = LV.crest - .1;
const tmp: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 在土堤和坝的哪一侧：正数是湖，负数是坝后的四新区和黑土地。只在两者附近有意义 */
function lakeSide(x: number, z: number): number { if (z < -3350) { const [s, t] = damST(x, z); if (s > -200) return t; } const q = dike.near(x, z); if (!q) return x < -7700 ? 1e3 : -1e3; const a = dike.a[q.i], b = dike.b[q.i], c = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]); return c > 0 ? q.d : -q.d; }

/** 设计地形。结果写进 g */
export function ground(x: number, z: number, ch: number, g: Ground): void {
  let h = base(x, z); g.water = -Infinity; g.veg = 1; g.surf = 0; g.surfW = 0; const lake = x < -1200 && x > -23500 && z < 8000 && z > -10600, built = ch >= T.dam1;
  for (const q of PADS) if (ch >= q.from) { const b = q.p, d = Math.abs(x - b[0][0]) > 4200 || Math.abs(z - b[0][1]) > 2600 ? 1e4 : sdPoly(b, x, z); if (d < q.e) { h = mix(q.h, h, smooth(0, q.e, d)); if (d < q.e * .5) g.veg = Math.min(g.veg, .15 + smooth(0, q.e * .5, d) * .6); } }
  const up = raise(x, z, h), lifted = up && up.h > h + .2; if (up) h = up.h; // 退台山
  const cr = creekH.near(x, z); if (cr) { const w = 5.5 + 2 * noise2(x / 60, z / 60, 77), d = cr.d - w; if (d < 120) { h = d < 0 ? cr.v - .15 - Math.min(1.1, -d * .3) : Math.min(h, mix(cr.v + .2, h, smooth(0, 70 + 40 * noise2(x / 300, z / 300, 78), d))); if (d < 1.2) { g.water = cr.v; g.surf = S.Mud; g.surfW = 1; g.veg = 0; } /* 河床是湿泥：几公里外看不到水面时，剩下的也是一条深色的水线，不是沙黄的路 */ else { if (d < 16 && h > cr.v) g.water = cr.v; /* 水面伸到岸坡下面，水边线由坡面切出来，不会是锯齿 */ /* 岸上不另铺材质：草和腐叶那两层在真实引擎里都偏黄，远看小溪会变成一条土路 */ } } }
  if (x > -4500 && x < -3200 && z > 2950 && z < 4300 && h < POND + 1.6) { if (h < POND + .8 && !(g.water > POND)) g.water = POND; const k = 1 - smooth(.2, 1.6, h - POND); g.surf = S.Mud; g.surfW = Math.max(g.surfW, k); g.veg *= 1 - k; } // 洼地积水塘
  if (lake) {
    // 溢流河：竣工前是一条四十来米宽的急流，之后只剩溪沟
    const nr = nrH.near(x, z); if (nr) { const w = (built ? 7 : 24) + 5 * wn(x, z, 260, 79), d = nr.d - w, v = nr.v - (built ? 2.2 : 0); if (d < 160) { const bank = d < 0 ? v - Math.min(built ? 1 : 3.2, .3 - d * .14) : Math.min(h, mix(v + .4, h, smooth(0, 90 + 30 * wn(x, z, 400, 80), d))); h = bank; if (d < 2.5) { g.water = v; g.surf = S.Mud; g.surfW = 1; g.veg = 0; } else if (d < 26) { if (d < 18 && h > v) g.water = v; g.surf = S.Mud; g.surfW = 1 - smooth(6, 26, d); g.veg *= smooth(8, 40, d); } } }
    // 泄水渠：竣工后把坝后的积水排进支流
    if (ch >= T.dam1 - 30) { const c = canalH.near(x, z); if (c) { const d = c.d - 34; if (d < 90) { h = d < 0 ? c.v - 2.6 - Math.min(1.2, -d * .1) : Math.min(h, d < 12 ? c.v - 2.6 + d * .62 : Math.max(c.v + 4.8, mix(c.v + 4.8, h, smooth(12, 90, d)))); if (d < 5) { g.water = c.v; g.surf = S.Mud; g.surfW = 1; g.veg = 0; } else if (d < 14) { g.surf = S.Concrete; g.surfW = 1; g.veg = 0; } } } }
    if (x < -7600 && x > -9600 && z < -3100 && z > -5100 && ch >= T.dam0) { const [ds, u] = damST(x, z), t = -u;
      if (ch >= T.dam1) { if (ds > 560 && ds < 1120 && t > -10 && t < 300) { const d = sdPoly(POOL, ds, t); if (d < 26) { const was = g.water > -1e8 ? h : 1e9; h = Math.min(was, d < 0 ? Math.max(487.6, 491.6 + d * .8) : Math.min(h, 491.6 + d * .42)); if (d < 1) { g.water = 491.2; g.surf = S.Concrete; g.surfW = 1; g.veg = 0; } else if (d < 16) { g.surf = S.Concrete; g.surfW = 1; g.veg = 0; } } } }
      if (ds > -70 && ds < DAM_L + 70) h = Math.min(h, TOPY + Math.max(0, Math.abs(t) - 9) * .6); // 坝肩的山坡挖到坝顶以下，两侧留边坡
      { const o = Math.max(-ds, ds - DAM_L), q = smooth(9, 40, Math.abs(t)) + (o > 0 ? smooth(30, 80, o) : smooth(8, 70, -o)); if (q < 1) { h = mix(TOPY, h, q); g.veg *= q; } } }
    // 东岸土堤：梯形断面，迎水面抛石
    let side = 1; if (x < -6300 && x > -9900) { side = lakeSide(x, z); const q = dike.near(x, z), top = LV.dike * smooth(T.dike, T.dike + 45, ch) + 505 * (1 - smooth(T.dike, T.dike + 45, ch)); if (q && ch >= T.dike && z > -3560) { const e = Math.max(0, q.d - 4.5), H = top - e / (side > 0 ? 3 : 2.4); if (H > h) { h = H; g.veg = side > 0 ? 0 : Math.min(g.veg, e < 1 ? 0 : .25); g.surf = side > 0 ? S.Gravel : e < 1 ? S.Dirt : S.Grass; g.surfW = 1; } } }
    // 水面：湖一侧随坝抬高；坝后的一侧竣工前和湖连成一片，竣工后只在最低处留几片水洼
    const inLake = x < -9900 || side > 0 && x < -6300, lv = inLake && built ? LV.full : LV.flood; if (basinD.at(x, z) < 0) {
      if (inLake || !built) { if (h < lv) { g.water = lv; g.surf = S.Mud; g.surfW = 1; g.veg = 0; } else if (h < lv + 1.4) { g.surf = S.Mud; g.surfW = 1 - smooth(.3, 1.4, h - lv); g.veg *= smooth(.2, 1.4, h - lv); } }
      else if (h < LV.flood + .6) { // 露出来的湖底：黑土，低洼处还有水
        const n = wn(x, z, 520, 81) * .6 + noise2(x / 130, z / 130, 82) * .3, city = inSixin(x, z), low = (city ? ch >= 900 ? .4 : .72 : ch >= 900 ? .46 : .55) + n; /* 过了大半年，城里的积水大多干了 */ if (low > .92) { h -= (low - .92) * 3.2; const w = h + (low - .92) * 3.2 - .32; if (w > h) { g.water = Math.max(g.water, w); } } if (g.surfW < .9) { g.surf = S.Mud; g.surfW = city ? .85 : 1; } g.veg = city ? .22 : g.water > h ? 0 : ch >= 900 ? .05 : .1 + .1 * n; }
    }
    // 建坝期间：上下游各一道土石围堰，基坑里抽干（推测）
    if (ch >= T.dam0 && ch < T.dam1 && x < -7600 && x > -9600 && z < -3100 && z > -5100) { const [ds, u] = damST(x, z), q = Math.abs(u), e = smooth(-40, 30, ds) * smooth(DAM_L + 40, DAM_L - 30, ds); if (e > 0 && q < 135) { if (q < 104) { g.water = -Infinity; h = Math.max(base(x, z), 488); g.surf = S.Dirt; g.surfW = 1; g.veg = 0; } const H = 513.6 - Math.max(0, Math.abs(q - 104) - 4) / 2; if (H > h) { h = mix(h, H, e); g.surf = S.Gravel; g.surfW = 1; g.veg = 0; if (h > g.water) g.water = g.water > -1e8 && h > g.water ? -Infinity : g.water; } } }
    if (ch >= T.well - 25 && ch < T.well) { const r = Math.hypot(x - WELL.x, z - WELL.z), R = WELL.r; if (r < R + 60) { h = mix(wellH, h, smooth(R + 10, R + 60, r)) - digDepth(x - WELL.x, z - WELL.z); g.water = -Infinity; g.surf = S.Dirt; g.surfW = 1 - smooth(R + 10, R + 55, r); g.veg = 0; } }
    if (ch >= T.well) { const r = Math.hypot(x - WELL.x, z - WELL.z), R = WELL.r; if (r < R + 260) { h = r < R + 12 /* 地面在井台底下断开，粗网格的斜面才不会露进井里；再往外人会站不住 */ ? wellH - WELL.depth : mix(wellH, h, smooth(R + 60, R + 260, r)); g.water = -Infinity; g.surf = S.Concrete; g.surfW = 1 - smooth(R + 90, R + 200, r); g.veg = 0; } }
  }
  // 天水支流：和引擎画的河接在一起
  if (z < -6200 && trib(x, z)) { const d = TR.d + 26 * wn(x, z, 420, 83), lv = TR.lv; if (d < 1500) { if (d < 0) { h = lv - .4 - Math.min(9, -d / 13); g.surf = S.Mud; g.surfW = 1; g.veg = 0; g.water = lv; } else { const port = 1 - smooth(200, 680, Math.abs(x - PORT[0])); h = TR.north ? Math.min(Math.max(h, lv + .5), mix(lv + .6, h, smooth(0, 520 + 200 * wn(x, z, 900, 84), d))) : Math.min(h, mix(lv + .7, h, smooth(8 * port, mix(150 + 90 * wn(x, z, 700, 85), 40, port), d))); h = Math.max(h, lv + Math.min(.6, d * .05)); if (d < 3) g.water = lv; if (d < 40) { g.surf = d < 22 ? S.Gravel : S.Grass; g.surfW = 1 - smooth(20, 40, d); g.veg *= smooth(8, 50, d); } } } }
  if (ch >= T.boom && Math.abs(x - PORT[0]) < 280 && z > PORT[1] - 60 && z < PORT[1] + 290) { const d = sdPoly(PORTFILL, x, z), D = 62 + 26 * noise2(x / 70, z / 70, 355); if (d < D) { const k = smooth(0, D, Math.max(0, z < PORT[1] + 24 ? d * 16 : d)); if (k < 1) { h = mix(463.6, h, k); if (d < 1.5) { g.water = -Infinity; const o = Math.max(Math.abs(x - PORT[0]) - 134, z - PORT[1] - 112) + 7 * noise2(x / 18, z / 18, 356); g.surf = S.Gravel; g.surfW = 1 - smooth(-4, 9, o); /* 碎石只铺在围网里，外面是土坡 */ } else if (h > g.water && g.water > -1e8 && h > g.water + .3) g.water = -Infinity; } } } // 河港填岸
  if (z > 200 && z < 4600 && x > -2600 && x < 6400 || z > 23150 && z < 23260 && x > 170 && x < 330 || x > 17480 && x < 17740 && z > -1700 && z < -1480) { const d = pitCut(x, z); if (d > 0) { h -= d; g.veg = 0; } } // 地下车库坡道、地铁口、学校的地下避难设施
  if (x > -2480 && x < -2080 && z > 22780 && z < 23140) { const d = minePit(x, z); if (d > 0) { h -= d; const k = smooth(0, 2.5, d); g.veg = Math.min(g.veg, 1 - .94 * k); g.surf = QP.face > .3 ? S.Rock : S.Gravel; g.surfW = k; } }
  g.h = h;
  // 松林峪：梁顶是草和矮灌木，沟里露着石头，松林长在坡下（311）
  if (z > 11900 && z < 16400 && Math.abs(x) < 5200) { songlin(x, z); const c = SQ.crest * (.75 + .5 * noise2(x / 60, z / 60, 108)), k = SQ.gully * (.62 + 1.1 * noise2(x / 34, z / 34, 109)); if (c > .08) g.veg = Math.min(g.veg, 1 - .8 * Math.min(1, c)); /* 不另铺干草：真实引擎里那层是亮黄绿色，梁顶会像刷了漆 */ if (k > .55 && g.surfW < .6 && h > g.water + 1) { g.surf = S.Rock; g.surfW = Math.min(.6, (k - .55) * 1.6); } }
  // 场地清出来的空地
  for (const q of CLEAR) if (ch >= q.from && ch < q.to && x > q.b.x0 - 50 && x < q.b.x1 + 50 && z > q.b.z0 - 50 && z < q.b.z1 + 50) { const d = sdPoly(q.p, x, z); if (d < q.e) { g.veg = Math.min(g.veg, mix(q.v, 1, smooth(0, q.e, d))); } }
  if (z > 4200 && z < 9000 && x > -2700 && x < 2600 && ch >= T.dawn) { const d = Math.max(sdPoly(DAWN2, x, z) - 20, dawnO(x, z, 190) - dawnR(ch) - 150 + 50 * wn(x, z, 300, 106)); if (d < 60) { const k = smooth(0, 60, d); g.veg = Math.min(g.veg, mix(.05, 1, k));
    // 露土的只有街坊周围和被车碾过的地方，外圈砍掉树以后是草和树桩
    if (g.surfW < .5 && ch < T.big) { const e = Math.max(d, dawnO(x, z, 60) - dawnR(ch) + 70 * wn(x, z, 150, 107) + 30 * wn(x, z, 46, 108)), w = .62 * (1 - smooth(-90, 50, e)) * (.7 + .5 * wn(x, z, 70, 109)); if (w > .05) { g.surf = S.Dirt; g.surfW = Math.min(.7, w); } } } }
  if (up && lifted) { const w = up.q.n * STEP.run; g.veg = renewed(up.q, x, z, ch) ? up.d > w + 4 ? .7 : 0 : up.d > w ? 1 : .5; g.surf = S.Grass; g.surfW = .6; } // 台地上的树：翻新过的由模型自己种
  // 街区里长多少草木
  if (g.surfW < .5 && x > 14500 && z < -3300 && z > -10000 && tsD(x, z) < 250) g.veg = Math.min(g.veg, .25 + .75 * wildness(x, z));
  if (g.surfW < .5 && x > -6700 && x < 9600 && z > -3500 && z < 3900) g.veg = Math.min(g.veg, .25 + .75 * wildness(x, z));
}
export function groundY(x: number, z: number, ch = 630): number { ground(x, z, ch, tmp); return tmp.h; }
export function groundInfo(x: number, z: number, ch = 630): Ground { const g: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }; ground(x, z, ch, g); return g; }
/** 会让地面变样的章号 */
export const CHANGES = [T.dike, T.dike + 15, T.dike + 30, T.dike + 45, T.dawn, 345, T.campUniv, T.rail, T.airbase, 417, T.boom, 540, T.dam0, T.dam1 - 30, T.dam1, T.big, 800, 900, T.move, T.well - 25, T.well, ...CLEAR.flatMap(q => [q.from, q.to]).filter(c => c > 0 && c < 9999)].filter((c, i, a) => a.indexOf(c) === i).sort((a, b) => a - b);
/** 建坝前在湖水底下、坝建成后露出来的地方 */
export const drained = (x: number, z: number): boolean => x > -9900 && x < -1400 && basinD.at(x, z) < 0 && (x > -6300 || lakeSide(x, z) < 0) && !damLake(x, z);
const damLake = (x: number, z: number) => { if (z > -3350 || x > -7600) return false; const [, t] = damST(x, z); return t > -4; };
/** 离岸多少米，水里为负。湖岸由水位和地面相交得到，这里用高差估算，正负是准的 */
export const lakeAt = (x: number, z: number): number => { if (x > -6900 || x < -23500 || z > 8000 || z < -9000) return 1e4; if (x > -9900 && lakeSide(x, z) < 0) return 1e4; const b = basinD.at(x, z); return Math.max((base(x, z) - LV.full) * 9, b); };
export const riverAt = (x: number, z: number): number => z < -6200 && trib(x, z) ? TR.d + 26 * wn(x, z, 420, 83) : 1e4;
export const creekAt = (x: number, z: number): number => { const a = creekH.near(x, z), b = nrH.near(x, z), c = canalH.near(x, z); return Math.min(a ? a.d - 9 : 1e4, b ? b.d - 14 : 1e4, c ? c.d - 48 : 1e4); };
/** 这里的空地和第 630 章不一样 */
const moved = (x: number, z: number, ch: number) => { if (z > 4200 && z < 9000 && x > -2700 && x < 2600 && dawnR(ch) !== dawnR(630)) return true; for (const q of CLEAR) if ((ch >= q.from && ch < q.to) !== (630 >= q.from && 630 < q.to) && x > q.b.x0 - 50 && x < q.b.x1 + 50 && z > q.b.z0 - 50 && z < q.b.z1 + 50) return true; return false; };
const o: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 引擎按第 630 章的地面铺好以后，这里改成当前章的样子；支流在过渡带里的水面也在这里校正 */
export const patches: TerrainPatch[] = [{ id: 'xizhou:chapters', siteKey: SITE, bounds: BOUNDS, order: 1, changesAt: CHANGES, apply(x, z, ch, g) {
  const lake = x < -1200 && x > -23500 && z < 8000 && z > -10600, trb = z < -6200, varies = lake && (ch < T.dam1 || ch >= 900) || moved(x, z, ch); if (!varies && !trb) return; const w = regionW(x, z); if (w <= 0 || w >= 1 && !varies) return; ground(x, z, ch, o); if (w >= 1) { Object.assign(g, o); return; }
  if (trib(x, z) && o.water > -1e8 && w > .15) { g.water = o.water; if (o.h < o.water && g.h > o.water) g.h = mix(g.h, o.h + (g.h - o.water) * .02, smooth(.15, .5, w)); }
} }];
export { clamp, inside, SNAKE, XIONGYA, RUNWAY, UNIV, canal, nriver, creek };
