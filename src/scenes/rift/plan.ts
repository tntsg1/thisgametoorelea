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
/** 半山腰的海拔：以下的路灯昼夜常亮，偏离正午就没有直射的太阳 */
export const MID = 520;
/** 阶地：从谷底两侧 A0 起，每级高 TH、宽 TW，共 TN 级；再往上是幕墙，立在 WALL 处 */
export const A0 = 330, TH = 26, TW = 31, TN = 18, WALL = 930, YWALL = Y0 + TH * TN;
/** 第 k 级阶地（1…TN）的路面海拔和靠谷底一侧的边 */
export const tierY = (k: number) => Y0 + TH * k, tierA = (k: number) => A0 + (k - 1) * TW;
/** 滑坡：旧伤疤，房子和阶地被带走一片 */
export const SCARS: [number, number, number, number, number][] = [[1, 3352, 3520, 5, 12], [-1, 4505, 4660, 8, 16], [1, 1295, 1390, 11, 16]];
export const scar = (side: number, x: number, k: number): number => { let m = 0; for (const [s, x0, x1, k0, k1] of SCARS) if (s === side && k >= k0 - 1 && k <= k1 + 1) { const c = (k - (k0 + k1) / 2) / ((k1 - k0) / 2 + .6), /* 上头窄、下头摊开，每一级左右错开，不成方块 */ w = (1 - c * c) * (1.3 - .28 * c) + .34 * noise2(k * 1.7, x0, 3), d = Math.abs(x - (x0 + x1) / 2 - (x1 - x0) * .2 * noise2(k * 1.3, x0, 5)) / ((x1 - x0) / 2); m = Math.max(m, smooth(w + .12, w - .12, d)); } return m; };
/** 深渊：城区段半宽、谷底、起止（沿谷轴的里程） */
export const ABYSS = 130, DEEP = -1280, AB0 = 620, AB1 = 10800;
/** 城区段到 CITY 为止，之后是天然岩壁；谷尾 END 处升到塬面 */
export const CITY = 5200, END = 17400;
/** 巨门：门洞半宽、坝体半长、坝顶海拔、门洞顶海拔、坝体前后脚 */
export const GATE = { half: 124, long: 412, top: 486, head: 404, front: -46, back: 58 };
/** 各锚点，与 data/atlas.json 解析出的位置一致 */
/** 深渊两壁镶着楼的一段（沿轴线） */
export const LOW: [number, number] = [1100, 3500];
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
/** 尖棱：过零处往谷里顶出一个尖，两边是圆弧形的凹槽。真实的崖嘴就是这样，普通噪声只会给出一排枕头 */
const spur = (v: number, seed: number) => 1 - 2.6 * Math.abs(nz(v, .3, seed));
/** 沿崖壁方向的凹凸：大弯、间距和大小都在变的崖嘴。返回米，正数往谷里凸 */
export function buttress(u: number, seed: number): number { const v = u + 190 * nz(u / 640, .7, seed + 7) + 46 * nz(u / 170, .2, seed + 8), big = clamp(.5 + 1.5 * nz(u / 1100, .1, seed + 9)); return nz(u / 1300, 0, seed) * 105 + (spur(v / 430, seed + 1) - .3) * (14 + 62 * big) + (spur(v / 118, seed + 2) - .3) * (4 + 17 * (1 - big)); }
/** 岩层界面的高度，占崖高的几成。从下往上：坡脚碎石、五层硬砂岩夹软泥岩、顶上一层直立的黄土。界面是水平的，全程同一套 */
export const LAY: readonly number[] = [0, .045, .17, .205, .235, .325, .50, .545, .575, .655, .79, .835, .955, 1];
/** 三种剖面里每个界面往后退多少（占崖宽的几成）：台阶均匀、下面陡、上面陡。沿途在三种之间过渡 */
const BACK = [[0, .06, .075, .17, .18, .34, .365, .45, .46, .60, .625, .72, .80, 1], [0, .035, .05, .075, .085, .13, .16, .21, .22, .56, .585, .70, .76, 1], [0, .13, .145, .30, .31, .50, .525, .60, .61, .68, .70, .76, .83, 1]];
const CUT = 13;
/** 四段崖面：1、-1 是支谷两侧，3、-3 是巨门两侧。冲沟和崩塌都按段登记（位置和大小是推测） */
interface Gully { s: number; w: number; d: number; low: number; seed: number }
export interface Fall { s: number; w: number; h: number; seed: number; bite: number }
const RANGE: Record<number, [number, number]> = { [1]: [CITY + 480, 12300], [-1]: [CITY + 480, 12300], [3]: [640, 2600], [-3]: [640, 2600] };
export const GULLIES: Record<number, Gully[]> = {}, FALLS: Record<number, Fall[]> = {};
for (const id of [1, -1, 3, -3]) { const r = rng(8810 + id), g: Gully[] = GULLIES[id] = [], o: Fall[] = FALLS[id] = [], [a, b] = RANGE[id], big = Math.abs(id) === 3 ? .62 : 1;
  for (let s = a + r() * 200; s < b; s += 70 + r() ** 2 * 900) { const k = r(), w = 30 + k * k * 96; g.push({ s, w, d: w * (.8 + r() * 1.1), low: r() < .55 ? 0 : .15 + r() * .5, seed: r() * 50 }); if (g[g.length - 1].low === 0) o.push({ s: s + (r() - .5) * 12, w: (w * 1.7 + 34) * big, h: (w * .8 + 15) * big, seed: Math.floor(r() * 1e6), bite: 0 }); }
  for (let s = a + 60 + r() * 300; s < b; s += 260 + r() * 1100) { const k = r(); o.push({ s, w: (45 + k * k * 130) * big, h: (14 + k * k * 62) * big, seed: Math.floor(r() * 1e6), bite: 1 }); } }
/** 倒石锥在 (s, 离崖脚 d 米) 处高出谷底多少 */
export function talus(s: number, d: number, id: number): number { let m = Math.max(0, 9 + 62 * nz(s / 260, .6, id + 61) + 13 * nz(s / 47, .2, id + 62) - d * .56) * (1 + .1 * nz(s / 14, d / 14, 63)); for (const f of FALLS[id]) { const u = Math.abs(s - f.s); if (u > f.w) continue; const k = 1 - Math.hypot(u, d) / f.w; if (k > 0) m = Math.max(m, f.h * k * (1 + .13 * nz(s / 31, d / 31, f.seed % 97) + .045 * nz(s / 9, d / 9, f.seed % 89))); } return m; }
const memo = new Map<number, Float64Array>();
/** 里程 u 处的崖面剖面：每个界面离崖脚多少米。地形、网格、栈道都用这一条；严格递增，所以能反过来由距离求高度。plain：不算冲沟（栈道在沟口搭桥） */
export function profile(u: number, id: number, W: number, plain = false): Float64Array {
  const key = (Math.round(u * 64) * 8 + id + 3) * (plain ? -1 : 1) || .5; let p = memo.get(key); if (p) return p; if (memo.size > 6000) memo.clear(); p = new Float64Array(CUT + 1); memo.set(key, p);
  const m = nz(u / 760, .5, id + 80) * 2.6, B = clamp(m), C = clamp(-m), A = 1 - B - C, v = u + 70 * nz(u / 260, .4, id + 77), amp = Math.min(1, W / 420); for (let i = 1; i < CUT; i++) p[i] = W * (BACK[0][i] * A + BACK[1][i] * B + BACK[2][i] * C); p[CUT] = W;
  for (let c = 0; c < 6; c++) { const e = ((spur(v / [150, 95, 210, 70, 170, 58][c], id * 9 + 90 + c) - .3) * [20, 9, 27, 8, 24, 9][c] + nz(u / 420, c * 3.1, id + 71) * 46) * amp; p[c * 2 + 1] -= e; p[c * 2 + 2] -= e; }
  for (const f of FALLS[id]) { if (!f.bite) continue; const x = Math.abs(u - f.s) / f.w; if (x < 1) for (let i = 0; i < 7; i++) p[i] += f.h * .3 * (1 - smooth(.35, 1, x)) * (1 - smooth(.42, .56, LAY[i])); }
  if (!plain) for (const g of GULLIES[id]) { if (Math.abs(u - g.s) > g.w * 1.6 + 20) continue; for (let i = 1; i <= CUT; i++) { const k = LAY[i], h = g.w * (.6 + .7 * k), x = Math.abs(u - g.s - g.w * .5 * Math.sin(k * 5 + g.seed) * k) / h; if (x < 1) p[i] += g.d * Math.sqrt(clamp((k - g.low) / (1 - g.low))) * (1 - x) ** 1.15; } }
  p[0] = Math.max(0, p[0]); for (let i = 1; i <= CUT; i++) p[i] = Math.max(p[i], p[i - 1] + .4); return p;
}
/** 网格在两头慢慢没进地形里：0 全是网格，1 全是地形。边界参差不齐，看不出切口 */
export const endFront = (z: number, y = 0) => smooth(1480, 1760, Math.abs(z) + 110 * nz(y / 90, z / 150, 65)), endWall = (s: number, y = 0) => smooth(11850, 12250, s + 120 * nz(y / 90, s / 150, 66));
/** 剖面在高度 k（0 崖脚，1 塬边）处离崖脚多远；反过来，离崖脚 a 米处的高度 */
export function backAt(p: Float64Array, k: number): number { if (k <= 0) return p[0]; let i = 1; while (i < CUT && LAY[i] < k) i++; return p[i - 1] + (p[i] - p[i - 1]) * Math.min(1, (k - LAY[i - 1]) / (LAY[i] - LAY[i - 1])); }
export function riseAt(p: Float64Array, a: number): number { if (a <= p[0]) return 0; if (a >= p[CUT]) return 1; let i = 1; while (p[i] < a) i++; return LAY[i - 1] + (LAY[i] - LAY[i - 1]) * (a - p[i - 1]) / (p[i] - p[i - 1]); }
/** 城区以外的天然段占多少（0 城区，1 天然） */
export const wild = (s: number) => smooth(CITY + 60, CITY + 700, s);
/** 深渊半宽；两端收成圆头 */
export function abyss(s: number, side: number): number {
  if (s <= AB0 || s >= AB1) return 0; const e = ABYSS * Math.sqrt(clamp(1 - Math.pow(1 - clamp((s - AB0) / 170), 2))) * (1 - smooth(9000, AB1, s)), w = wild(s); return w ? e * (1 + w * (.16 + .34 * nz(s / 520, 0, side > 0 ? 21 : 22) + .16 * nz(s / 140, 0, side > 0 ? 23 : 24))) : e;
}
/** 镜头在深渊里最低停在这个海拔：再往下只有黑的，原文也说看不到底 */
const HOVER = -60;
/** 网格铺的地面：谷底街面、阶地、坡顶；岩壁上没有 */
export function deck(x: number, z: number): number | undefined {
  toAxis(x, z); const { s, d } = AX, a = Math.abs(d), side = d < 0 ? -1 : 1; if (s < 90 || s > END - 400) return; if (a < abyss(s, side)) return HOVER; if (s >= CITY) return a < footA(s, side) ? bedY(s) : undefined; return a < WALL ? tiers(a) : undefined;
}
/** 天然段的谷底和岩壁脚、坡顶位置 */
export const bedY = (s: number) => s < 9500 ? Y0 : Y0 + (RIM - Y0) * smooth(9500, END, s);
export const footA = (s: number, side: number) => { const k = 1 - .75 * smooth(10500, END, s); return (300 - buttress(s, side > 0 ? 31 : 41) * .8) * k; };
export const rimA = (s: number, side: number) => { const k = 1 - .55 * smooth(10500, END, s); return (1010 - buttress(s, side > 0 ? 36 : 46) * 1.35) * k; };
/** 城区段的阶地高度；天然段的岩壁高度。a 为到谷轴的距离，edge 往下让出的米数已经由调用方减进 a */
export const tiers = (a: number) => a < A0 ? Y0 : a < tierA(TN) + TW ? tierY(Math.min(TN, Math.floor((a - A0) / TW) + 1)) : a < WALL + 18 ? YWALL : RIM;
/** 天然段一侧的剖面和崖脚 */
export const side1 = (s: number, side: number, plain = false) => profile(s, side, rimA(s, side) - footA(s, side), plain);
/** 天然段的地形：贴着剖面，往下沉一点，露出来的是网格 */
export function natural(s: number, a: number, side: number, top: number): number { const f = footA(s, side), y = bedY(s); if (a <= f) return y; const k = riseAt(side1(s, side), a - f); return k >= 1 ? top : y + (top - y) * k - (k < .985 ? 3.4 * (1 - endWall(s)) : 0); }
/** 门洞两侧岩柱的剖面：a 处的高度，和反过来由高度求 a */
export const jawY = (a: number) => a < GATE.long - 6 ? YARD : a < GATE.long + 34 ? mix(YARD, 636, (a - GATE.long + 6) / 40) : a < 640 ? mix(636, RIM, smooth(GATE.long + 34, 640, a)) : RIM;
/** 谷内地面的高度，深渊除外 */
function valley(s: number, a: number, side: number, top: number): number {
  // 门洞两侧的岩柱：谷口收窄，正好架住坝体
  const jaw = Math.min(top, jawY(a));
  if (s < 78) return jaw; const c = s < CITY + 300 ? tiers(s > CITY - 12 ? a - 36 : a) - (a > A0 && a < WALL + 18 ? 1.6 + 30 * scar(side, s, Math.floor((a - A0) / TW) + 1) : 0) : 1e9, n = s > CITY - 90 ? natural(s, a, side, top) : 1e9, h = Math.min(c, n); return s > 110 ? h : mix(jaw, h, (s - 78) / 32);
}

// ───────── 主峡谷一侧：塬边的陡崖和门前台地 ─────────
/** 塬边（陡崖顶）的 x，和崖壁往西伸出的宽度 */
export const frontX = (z: number) => { const k = Math.abs(z), e = smooth(GATE.long + 30, 900, k); return mix(-86, -20, e) + e * buttress(z, 51) * -1.1 + Math.pow(Math.max(0, k - 900) / 2300, 2) * 900; };
export const frontW = (z: number) => mix(120, 330, smooth(GATE.long + 40, 1150, Math.abs(z)));
/** 巨门两侧崖面的剖面 */
export const front1 = (z: number) => profile(Math.abs(z), z < 0 ? -3 : 3, frontW(z));
/** 黄河在门前往西让出一片台地：河心、半宽、水位 */
const RVR: [number, number, number][] = [[-3600, -700, 260], [-2500, -740, 290], [-1500, -930, 175], [-500, -1010, 135], [800, -1000, 135], [2000, -830, 190], [3000, -560, 270], [3700, -490, 262]];
export const riverAt = (z: number): [number, number] => { let i = 1; while (i < RVR.length - 1 && RVR[i][0] < z) i++; const a = RVR[i - 1], b = RVR[i], t = smooth(a[0], b[0], z); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
export const riverLv = (z: number) => 189.9 - z * .00129;
/** 河谷改动的范围和权重 */
export const yardW = (x: number, z: number) => smooth(-3500, -2900, z) * (1 - smooth(2900, 3500, z)) * smooth(-2700, -1700, x);

/** 改动的外框 */
export const BOUNDS: [number, number, number, number] = [-2700, -17600, 15200, 3700];
/** e：让出的米数，自建网格盖住的地方，地形要退到网格后面。返回海拔；base 为底图高度 */
export function height(x: number, z: number, base: number, e = 0): number {
  toAxis(x, z); const { s, d } = AX, a = Math.abs(d), side = d < 0 ? -1 : 1, far = s < 0 ? Math.abs(z) : s > END ? Math.hypot(a, s - END) : a;
  if (far > 3300) return base; const near = 1 - smooth(200, 900, s), wp = (1 - smooth(1800 + 250 * near, 3300, far)) * (s < 0 ? 1 : 1 - smooth(END - 2600, END + 900, s)), top = mix(RIM, RIM + .8 * (base - RIM), smooth(1260 + 700 * near, 1800 + 800 * near, a)); let h = mix(base, Math.max(base, top), wp);
  const f = frontX(z), o = f - x + e * (1 - endFront(z)); if (o > -150) { const w = frontW(z), k = riseAt(front1(z), w - o); if (k < 1) { const id = z < 0 ? -3 : 3, low = Math.min(h, mix(base, YARD, yardW(Math.min(x, -900), z))) + (f - x > w - 60 && f - x < w + 120 ? talus(Math.abs(z), Math.max(0, f - x - w), id) * yardW(-900, z) : 0); h = Math.max(low, low + (h - low) * k - (k > .02 && k < .985 ? 2 * (1 - endFront(z)) : 0)); } }
  if (z < -WALL - 20 && z > -2300) { const f2 = smooth(1330, 1530, x) * (1 - smooth(2900, 3100, x)) * (1 - smooth(1990, 2250, -z)); if (f2 > 0) h = mix(h, RIM, f2); } // 大厅和停机坪的平台
  if (s > -260 && s < END && a < 1400) h = Math.min(h, valley(s, a - e * (1 - endWall(s)), side, top)); return h;
}
/** 深渊的地形高度：网格盖住内壁，地形只管掉到底 */
export const pit = (x: number, z: number, e = 0): boolean => { toAxis(x, z); /* 西头也要让出一格，不然地形的斜面会挡在岩壁前面 */ const w = abyss(AX.s < AB0 + 170 ? Math.min(AB0 + 170, AX.s + e) : AX.s, AX.d < 0 ? -1 : 1); return w > 0 && Math.abs(AX.d) < w + e; };
