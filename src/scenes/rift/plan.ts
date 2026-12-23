// 大裂谷的总平面。局部坐标系 'daliegu:'（原点在巨门中央，x 东、y 海拔、z 南，单位米）。
// 地形、岩壁网格、建筑和标注都从这里取位置，所以远近一致。
//
// 依据（第 447、950、951、954 章，转述）：山谷绵延几百公里；谷中央一道像大坝一样高的门横在正中；门后两侧岩壁叠满方形混凝土房，
// 坡顶是望不到边的玻璃幕墙；谷底正中还有看不到底的深渊；顶上另有一座银灰色、像躺着的飞船的建筑。具体尺寸都是推测。
//
// 做法：黄河所在的主峡谷保留真实地形。起源城所在的核心是从主峡谷东壁切进去的一条支谷，前 5.2 公里东西向、笔直，往里折向北，全长约 17 公里。
import { G, clamp, gnoise3, mix, noise2, rng, smooth } from '../../shared/noise.ts';

export const SITE = 'daliegu:';
/** 门前台地、谷底城区、坡顶的海拔 */
export const YARD = 214, Y0 = 220, RIM = 780;
/** 阶地：从谷底两侧 A0 起，每级高 TH、宽 TW，共 TN 级；再往上是幕墙，立在 WALL 处 */
export const A0 = 330, TH = 26, TW = 31, TN = 18, WALL = 930, YWALL = Y0 + TH * TN;
/** 第 k 级阶地（1…TN）的路面海拔和靠谷底一侧的边 */
export const tierY = (k: number) => Y0 + TH * k, tierA = (k: number) => A0 + (k - 1) * TW;
/** 滑坡：旧伤疤，房子和阶地被带走一片 */
const SCARS: [number, number, number, number, number][] = [[1, 3300, 3560, 4, 13], [-1, 4480, 4700, 7, 17], [1, 1290, 1390, 11, 16]];
export const scar = (side: number, x: number, k: number): number => { let m = 0; for (const [s, x0, x1, k0, k1] of SCARS) if (s === side && k >= k0 - 1 && k <= k1 + 1) { const c = (k - (k0 + k1) / 2) / ((k1 - k0) / 2 + .6), w = (1 - c * c) * 1.25 + .1 * noise2(k * 1.7, x0, 3), d = Math.abs(x - (x0 + x1) / 2) / ((x1 - x0) / 2); m = Math.max(m, smooth(w + .12, w - .12, d)); } return m; };
/** 深渊：城区段半宽、谷底、起止（沿谷轴的里程） */
export const ABYSS = 130, DEEP = -1280, AB0 = 620, AB1 = 10800;
/** 城区段到 CITY 为止，之后是天然岩壁；谷尾 END 处升到塬面 */
export const CITY = 5200, END = 17400;
/** 巨门：门洞半宽、坝体半长、坝顶海拔、门洞顶海拔、坝体前后脚 */
export const GATE = { half: 124, long: 412, top: 486, head: 404, front: -46, back: 58 };
/** 各锚点，与 data/atlas.json 解析出的位置一致 */
export const HALL: [number, number] = [2300, -1215], PAD: [number, number] = [2000, -1735], LOWER: [number, number] = [2000, 0];

// ───────── 谷轴：直线、圆弧、直线 ─────────
const RC = 3200, TA = 75 * Math.PI / 180, S1 = CITY + RC * TA, X2 = CITY + RC * Math.sin(TA), Z2 = -RC + RC * Math.cos(TA), CX = Math.cos(TA), CZ = -Math.sin(TA);
export const AX = { s: 0, d: 0 };
/** 平面坐标 → 沿谷里程 s 和横向距离 d（正数在南、东侧）。结果写进 AX */
export function toAxis(x: number, z: number): typeof AX {
  if (x <= CITY) { AX.s = x; AX.d = z; return AX; } const u = x - CITY, v = z + RC, a = Math.atan2(u, v);
  if (a >= 0 && a <= TA) { AX.s = CITY + a * RC; AX.d = Math.hypot(u, v) - RC; return AX; }
  const p = x - X2, q = z - Z2; AX.s = S1 + p * CX + q * CZ; AX.d = -p * CZ + q * CX; return AX;
}
/** 里程和横向距离 → [x, z, 前进方向 x, z] */
export function fromAxis(s: number, d: number): [number, number, number, number] {
  if (s <= CITY) return [s, d, 1, 0]; if (s <= S1) { const a = (s - CITY) / RC, c = Math.cos(a), n = Math.sin(a); return [CITY + n * (RC + d), -RC + c * (RC + d), c, -n]; }
  const t = s - S1; return [X2 + CX * t - CZ * d, Z2 + CZ * t + CX * d, CX, CZ];
}

// ───────── 天然岩壁 ─────────
const nz = (x: number, y: number, seed: number) => { gnoise3(x + seed * 13.7, y - seed * 5.3, seed * 9.1 + .37); return G.v; };
/** 沿崖壁方向的凹凸：大的崖嘴、中等的沟、尖锐的冲沟口。返回米，正数往谷里凸 */
export function buttress(u: number, seed: number): number { const c = nz(u / 260, .3, seed + 3); return nz(u / 900, 0, seed) * 95 + nz(u / 330, 0, seed + 1) * 46 - Math.pow(Math.max(0, 1 - Math.abs(c) * 3.2), 2) * 58; }
/** 岩壁的剖面：t 从谷底 0 到坡顶 1，返回高度比例。硬岩成陡壁，软岩成碎石坡，四层相叠 */
export const BANDS: readonly (readonly [number, number])[] = [[0, 0], [.13, .06], [.17, .23], [.36, .31], [.40, .52], [.62, .60], [.655, .80], [.86, .87], [.89, 1], [1, 1]];
export const unbands = (y: number) => { if (y <= 0) return 0; if (y >= 1) return 1; let i = 1; while (BANDS[i][1] < y) i++; const [a, p] = BANDS[i - 1], [b, q] = BANDS[i]; return a + (b - a) * (y - p) / Math.max(1e-6, q - p); };
export function bands(t: number): number { if (t <= 0) return 0; if (t >= 1) return 1; let i = 1; while (BANDS[i][0] < t) i++; const [a, p] = BANDS[i - 1], [b, q] = BANDS[i]; return p + (q - p) * (t - a) / (b - a); }
/** 城区以外的天然段占多少（0 城区，1 天然） */
export const wild = (s: number) => smooth(CITY + 60, CITY + 700, s);
/** 深渊半宽；两端收成圆头 */
export function abyss(s: number, side: number): number {
  if (s <= AB0 || s >= AB1) return 0; const e = ABYSS * Math.sqrt(clamp(1 - Math.pow(1 - clamp((s - AB0) / 170), 2))) * (1 - smooth(9000, AB1, s)), w = wild(s); return w ? e * (1 + w * (.16 + .34 * nz(s / 520, 0, side > 0 ? 21 : 22) + .16 * nz(s / 140, 0, side > 0 ? 23 : 24))) : e;
}
/** 天然段的谷底和岩壁脚、坡顶位置 */
export const bedY = (s: number) => s < 9500 ? Y0 : Y0 + (RIM - Y0) * smooth(9500, END, s);
export const footA = (s: number, side: number) => { const k = 1 - .75 * smooth(10500, END, s); return (300 - buttress(s, side > 0 ? 31 : 41) * .8) * k; };
export const rimA = (s: number, side: number) => { const k = 1 - .55 * smooth(10500, END, s); return (1010 - buttress(s, side > 0 ? 36 : 46) * 1.35) * k; };
/** 城区段的阶地高度；天然段的岩壁高度。a 为到谷轴的距离，edge 往下让出的米数已经由调用方减进 a */
export const tiers = (a: number) => a < A0 ? Y0 : a < tierA(TN) + TW ? tierY(Math.min(TN, Math.floor((a - A0) / TW) + 1)) : a < WALL + 18 ? YWALL : RIM;
/** 岩层走向的错动：同一层陡壁沿途忽前忽后，不会像拉出来的型材 */
export const fault = (u: number, t: number, seed: number) => (nz(u / 240, t * 2.6, seed + 60) * .13 + nz(u / 85, t * 5, seed + 61) * .05) * Math.sin(Math.PI * clamp(t));
// ───────── 崩塌：崖脚一堆堆倒石锥，上面的崖面缺一块 ─────────
export interface Fall { s: number; w: number; h: number; seed: number }
/** 天然段每侧的崩塌位置：间隔几百米到一公里多，大小差得很远（推测） */
export const FALLS: Record<number, Fall[]> = Object.fromEntries([1, -1].map(side => { const r = rng(side > 0 ? 881 : 882), o: Fall[] = []; for (let s = CITY + 620; s < 12000; s += 260 + r() * 1100) { const k = r(); o.push({ s, w: 45 + k * k * 130, h: 14 + k * k * 62, seed: Math.floor(r() * 1e6) }); } return [side, o]; }));
/** 倒石锥在 (s, 离崖脚 d 米) 处高出谷底多少 */
export function talus(s: number, d: number, side: number): number { let m = 0; for (const f of FALLS[side]) { const u = Math.abs(s - f.s); if (u > f.w) continue; const k = 1 - Math.hypot(u, d) / f.w; if (k > 0) m = Math.max(m, f.h * k * (1 + .13 * nz(s / 31, d / 31, f.seed % 97) + .045 * nz(s / 9, d / 9, f.seed % 89))); } return m; }
/** 崩塌处崖面往里凹多少米 */
export const bite = (s: number, t: number, side: number) => { let m = 0; for (const f of FALLS[side]) { const u = Math.abs(s - f.s) / f.w; if (u < 1) m = Math.max(m, f.h * .3 * (1 - smooth(.35, 1, u + .2 * nz(s / 30, t * 9, 3))) * (1 - smooth(.42, .62, t))); } return m; };
export function natural(s: number, a: number, side: number, top: number): number { const f = footA(s, side), r = rimA(s, side), y = bedY(s); if (a <= f) return y; if (a >= r) return top; let t = (a - f) / (r - f); const c = bite(s, t, side); if (c) t = Math.max(0, a - c - f) / (r - f); return y + (top - y) * bands(t + fault(s, t, side)); }
/** 门洞两侧岩柱的剖面：a 处的高度，和反过来由高度求 a */
export const jawY = (a: number) => a < GATE.long - 6 ? YARD : a < GATE.long + 34 ? mix(YARD, 636, (a - GATE.long + 6) / 40) : a < 640 ? mix(636, RIM, smooth(GATE.long + 34, 640, a)) : RIM;
/** 谷内地面的高度，深渊除外 */
function valley(s: number, a: number, side: number, top: number): number {
  // 门洞两侧的岩柱：谷口收窄，正好架住坝体
  const jaw = Math.min(top, jawY(a));
  if (s < 78) return jaw; const c = s < CITY + 300 ? tiers(s > CITY - 12 ? a - 36 : a) - (a > A0 && a < WALL + 18 ? 1.6 + 30 * scar(side, s, Math.floor((a - A0) / TW) + 1) : 0) : 1e9, n = s > CITY - 90 ? natural(s, a, side, top) - (a < rimA(s, side) - 14 ? 3.4 : 0) : 1e9, h = Math.min(c, n); return s > 110 ? h : mix(jaw, h, (s - 78) / 32);
}

// ───────── 主峡谷一侧：塬边的陡崖和门前台地 ─────────
/** 塬边（陡崖顶）的 x，和崖壁往西伸出的宽度 */
export const frontX = (z: number) => { const k = Math.abs(z), e = smooth(GATE.long + 30, 900, k); return mix(-86, -20, e) + e * buttress(z, 51) * -1.1 + Math.pow(Math.max(0, k - 900) / 2300, 2) * 900; };
export const frontW = (z: number) => mix(120, 330, smooth(GATE.long + 40, 1150, Math.abs(z)));
/** 黄河在门前往西让出一片台地：河心、半宽、水位 */
const RVR: [number, number, number][] = [[-3600, -700, 260], [-2500, -740, 290], [-1500, -930, 175], [-500, -1010, 135], [800, -1000, 135], [2000, -830, 190], [3000, -560, 270], [3700, -490, 262]];
export const riverAt = (z: number): [number, number] => { let i = 1; while (i < RVR.length - 1 && RVR[i][0] < z) i++; const a = RVR[i - 1], b = RVR[i], t = smooth(a[0], b[0], z); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
export const riverLv = (z: number) => 190.05 - z * .00155;
/** 河谷改动的范围和权重 */
export const yardW = (x: number, z: number) => smooth(-3500, -2900, z) * (1 - smooth(2900, 3500, z)) * smooth(-2700, -1700, x);

/** 改动的外框 */
export const BOUNDS: [number, number, number, number] = [-2700, -17600, 15200, 3700];
/** e：让出的米数，自建网格盖住的地方，地形要退到网格后面。返回海拔；base 为底图高度 */
export function height(x: number, z: number, base: number, e = 0): number {
  toAxis(x, z); const { s, d } = AX, a = Math.abs(d), side = d < 0 ? -1 : 1, far = s < 0 ? Math.abs(z) : s > END ? Math.hypot(a, s - END) : a;
  if (far > 3300) return base; const near = 1 - smooth(200, 900, s), wp = (1 - smooth(1800 + 250 * near, 3300, far)) * (s < 0 ? 1 : 1 - smooth(END - 2600, END + 900, s)), top = mix(RIM, RIM + .4 * (base - 690), smooth(1260 + 700 * near, 1800 + 800 * near, a)); let h = mix(base, Math.max(base, top), wp);
  const f = frontX(z), o = f - x + e; if (o > 0) { const w = frontW(z), t = 1 - o / w, k = o >= w ? 0 : bands(t + fault(z, t, 5)), low = Math.min(h, mix(base, YARD, yardW(Math.min(x, -900), z))); h = low + (h - low) * k; if (o > w) h = low; }
  if (z < -WALL - 20 && z > -2300) { const f2 = smooth(1330, 1530, x) * (1 - smooth(2900, 3100, x)) * (1 - smooth(1990, 2250, -z)); if (f2 > 0) h = mix(h, RIM, f2); } // 大厅和停机坪的平台
  if (s > -260 && s < END && a < 1400) h = Math.min(h, valley(s, a - e, side, top)); return h;
}
/** 深渊的地形高度：网格盖住内壁，地形只管掉到底 */
export const pit = (x: number, z: number, e = 0): boolean => { toAxis(x, z); const w = abyss(AX.s, AX.d < 0 ? -1 : 1); return w > 0 && Math.abs(AX.d) < w + e; };
