// 沙漠底下断开的一段洋流管道，和沙虫的巢穴：平面、尺寸和形状函数。
// 写到的：大荒漠和落霞的地下有洋流输送管道，破裂以后淡化海水渗进岩层（502）；沙虫的巢穴和管道的走向重合，查过的一处就长在破损的管道上，那里常有辐射蝎（529）；沙虫像巨大的蚯蚓，身子有参天古树那么粗，露出来十几米，不挪窝（422）。
// 推测：地点（丰饶之都那根主管往北的延长线上，相隔约一百公里）、埋深、断口的样子、沙坑、洞道、积水多深。
// 坐标：米，x 朝东，z 朝南，y 是离地面多高。管子和丰饶之都那根一样粗、一样深，剖面在 z = 0，镜头从 +z 一侧看。
import { noise3, smooth } from '../../shared/noise.ts';
import { BAY, R, RO, WL, Y3, YC, abs, cos, floor, hypot, max, min, mix, sin, sqrt } from './yl.plan.ts';
export { BAY, R, RO, WL, Y3, YC };
/** 场地的编号和经纬度 */ export const SITE = 'll:100.7,40', AT = { x: 0, z: 0 };
/** 量地面高度的点：在沙坑外面 */ export const REF: [number, number] = [0, 210];
/** 天光照进来的洞口：中心、最窄处的半径、沙坑底有多深、洞顶在哪里 */ export const SX = 34, SZ = -6, SR = 10, SB = -47, ST = -74;
/** 沙坑：坑沿离中心多远 */ export const FR = 112;
/** 断口从 z = 0 往里到哪里；再往里是完好的管子 */ export const ZB = -96;
/** 完好的一段往里伸多远 */ export const ZE = -1800;
/** 坏了两百年，只剩这几节的灯还亮：[第几节, 左 0 右 1] */ export const LONE: [number, number][] = [[-10, 1], [-11, 1], [-19, 0], [-20, 0], [-21, 0], [-34, 1], [-49, 0], [-50, 0]];
/** 沙坑让地面低下去多少 */
export const funnel = (x: number, z: number): number => { const d = hypot(x - SX, z - SZ), w = 5 * noise3(x * .03, 1.5, z * .03) + 2 * noise3(x * .11, 7.5, z * .11) - 3.5, r = d + w * smooth(SR, 40, d); const q = r <= SR ? 1 : r >= FR ? 0 : (FR - r) / (FR - SR); /* 坡面接近沙子自然堆积的角度，坑沿慢慢放平 */ return SB * (q < .16 ? q * q / .32 : q - .08) / .92; };

// ───────── 洞的形状：小于 0 是空的 ─────────
const smin = (a: number, b: number, k: number): number => { const h = max(0, min(1, .5 + .5 * (b - a) / k)); return mix(b, a, h) - k * h * (1 - h); };
const egg = (x: number, y: number, z: number, c: number[], r: number[]): number => { const p = hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]), q = hypot((x - c[0]) / r[0] ** 2, (y - c[1]) / r[1] ** 2, (z - c[2]) / r[2] ** 2); return p * (p - 1) / max(q, 1e-5); };
const seg = (x: number, y: number, z: number, a: number[], b: number[], ra: number, rb: number): number => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = max(0, min(1, ((x - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2))); return hypot(x - a[0] - u[0] * t, y - a[1] - u[1] * t, z - a[2] - u[2] * t) - mix(ra, rb, t); };
/** 沙虫钻出来的洞道：第一条贴着剖面，从窝里一直通到右上方，剖得开；其余几条通进后面的土里 */
export const TUN: number[][] = [[88, -118, -7], [104, -115, -2.2], [118, -111, -1.7], [138, -104, -1.7], [168, -96, -1.7], [204, -78, -1.7], [236, -66, -1.7], [286, -58, -1.7]], TR = 4.6;
/** 沙堆的尖：在洞口的斜下方，往里退一些，从剖面看得到照亮的那一面 */ export const HX = 32, HZ = -34;
export const BURROWS: [number[], number[], number][] = [[[96, -112, -42], [115, -99, -60], 3.6], [[60, -92, -68], [72, -78, -92], 3.3], [[-22, -92, -58], [-44, -74, -74], 3.1]];
const tun = (x: number, y: number, z: number): number => { let d = 1e9; for (let i = 0; i + 1 < TUN.length; i++) d = min(d, seg(x, y, z, TUN[i], TUN[i + 1], TR, TR)); return d; };
/** 光滑的大形，不带起伏：管片缺不缺也按它判断 */
export function cave0(x: number, y: number, z: number): number {
  let d = egg(x, y, z, [26, -104, -26], [62, 36, 54]); d = smin(d, egg(x, y, z, [78, -114, -34], [31, 19, 30]), 9); d = smin(d, seg(x, y, z, [SX, SB + 6, SZ], [SX - 1, ST - 8, HZ + 8], SR + 3, SR + 6), 10);
  for (const [a, b, r] of BURROWS) d = smin(d, seg(x, y, z, a, b, r, r), 1.6); return smin(d, tun(x, y, z), 2.2);
}
/** 岩层一层软一层硬，软的往里缩，洞壁就一道一道的 */
const rough = (x: number, y: number, z: number): number => { const n = (s: number, k: number): number => noise3(x / s + k, y / s * 1.35, z / s) - .5, l = y * .42 + 1.3 * n(26, 3); return 8 * n(19, 0) + 3.4 * n(7.5, 9) + 1.3 * n(3.1, 5) + .9 * sin(l) + .5 * sin(l * 2.7 + 1); };
export const cave = (x: number, y: number, z: number): number => { const t = tun(x, y, z), k = smooth(.5, 9, t) * smooth(-58, -78, y); const c = cave0(x, y, z); return c + rough(x, y, z) * (1 - smooth(1.5, 7, c)) * mix(.07 * smooth(126, 110, x), 1, k); };
/** 洞和管子（连管壁的厚度）合起来 */ export const hollow = (x: number, y: number, z: number): number => min(cave(x, y, z), hypot(x, y - YC) - RO);

// ───────── 沙 ─────────
/** 沙面有多高：洞口底下一座沙堆，右边窝里铺着一层，还有一道沙舌顺着管子往里伸 */
export function sand(x: number, z: number): number {
  const w = 3.2 * (noise3(x * .06, 3.3, z * .06) - .5) + 1.1 * (noise3(x * .21, 8.1, z * .21) - .5), d = hypot(x - HX, z - HZ), a = -111 - .64 * (sqrt(d * d + 30) - 5.4) - .36 * max(0, z + 16), b = -127 - .22 * max(0, abs(x - 86) - 8) - .1 * abs(z + 26) + .32 * max(0, x - 92) - .3 * max(0, z + 12), c = -139 - .3 * hypot(max(0, abs(x - 22) - 6), 0) + .085 * (z + 60);
  return max(a, b, c) + w * smooth(2, 16, d);
}

// ───────── 管片 ─────────
/** 每圈四米宽，一块管片弧长 14.28 米，隔一圈错开半块；和 tube.ts 里画的缝对得上 */ export const PW = 4, PL = 14.28, PA = PL / R;
export const NR = -ZB / PW;
/** 第 r 圈（从剖面往里数）第 i 块：[起始角, 终止角]，从正上方起，往 +x 为正 */
export const span = (r: number, i: number): [number, number] => { const g = -r - 1, o = ((g % 2) + 2) % 2 * PL / 2; return [(PL * i - o) / R, (PL * (i + 1) - o) / R]; };
/** 这一块还在不在：四周的土还在，它才挂得住 */
export function kept(r: number, i: number): boolean {
  if (r < 0) return true; const [a0, a1] = span(r, i), z = -PW * (r + .5), a = (a0 + a1) / 2; let d = 1e9; for (const q of [a0 + .03, a, a1 - .03]) d = min(d, cave0(sin(q) * (R + 2), YC + cos(q) * (R + 2), z)); return cos(a) < -.35 || d > 1.2 + 3 * noise3(r * 3.7, i * 1.9, 4.4) - 1.5 || r >= NR - 2;
}
/** 角度 a、深 z 处的管片在不在 */ export const wallAt = (a: number, z: number): boolean => { const r = min(NR - 1, max(0, floor(-z / PW))), g = -r - 1, o = ((g % 2) + 2) % 2 * PL / 2; return kept(r, floor((a * R + o) / PL)); };

// ───────── 沙虫 ─────────
/** 身子的粗细 */ export const WR = 2.45;
/** 身子的走向：从右上方的洞道里出来，在窝里绕一圈，翻过沙堆的前坡，钻进水里。头埋在水底，看不到 */
export const WORM: number[][] = (() => { const lie = (x: number, z: number, up = .9): number[] => [x, sand(x, z) + up, z]; return [...TUN.slice(1).reverse().map(p => [p[0], p[1] - 1.6, -3]), [97, -118, -5.5], lie(90, -15, 1.4), lie(82, -31, 1.2), lie(69, -44, .9), lie(52, -41, .5), lie(45, -26, .2), lie(33, -19, .4), lie(19, -20, .9), lie(7, -28, 1.2), lie(-3, -40, 1.1), lie(-12, -50, .3), [-22, WL - 3.4, -57], [-33, WL - 8, -61]]; })();
