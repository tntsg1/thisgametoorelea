// 血山山底下的洞：索多的宫殿、冠军的洞窟、祭坛、深坑里的母巢，和把它们连起来的坑道。这里只有平面、尺寸和形状函数。
// 写到的：山体里是四通八达的坑道（743、748）；一处宽阔的“宫殿”，里面有一口熬汤的大锅（743、747、749）；一处洞窟，五十只瘟疫冠军像雕塑一样站着，正中央那只睁开惨绿色的眼睛（747、748）；
// 祭坛：宽敞的地下空间，正中央一座百余米宽的深坑，坑边摆满木头和铁做的器具，一百多个三头六臂的瘟疫僧守着，暗红色的雾从坑里往外冒，看不见底（748、749）；阿尔法母巢藏在坑里（748）。
// 推测：在山的哪一侧、埋深、每个洞的形状和高度、坑有多深、母巢的样子、坑道怎么拐。
// 坐标：米，x 朝洞口外（北），z 朝镜头（东），y 是比洞口高多少。剖面在 z = 0，镜头从 +z 一侧看。
import { noise3, smooth } from '../../shared/noise.ts';
const { hypot, max, min, sin, cos, abs } = Math, mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const SITE = 'll:107.993,23.761', /** 剖面原点在场地里的位置 */ AT = { x: 1700, z: -2585 }, TURN = -Math.PI / 2;
/** 剖面坐标换成场地坐标 */ export const out = (x: number, z: number): [number, number] => [AT.x + z, AT.z - x];
/** 洞口：坑道从这里开始。外面削出一块平地 */ export const MX = 206, FLAT = 229;
/** 各处的地面 */ export const YP = -14, YH = -28, YA = -74, YN = -226;
/** 宫殿、洞窟、祭坛所在的洞：中心和半径 */ export const PC = [122, YP + 3, -3], PR = [43, 21, 35], HC = [25, YH + 3, -3], HR = [37, 18, 33], AC = [-122, YA + 2, -6], AR = [106, 58, 100];
/** 深坑：中心，坑沿半径（一百一十米宽） */ export const DX = -122, DR = 55; /** 坑底的大腔偏一点 */ export const NX = -112;
/** 三部分按这两条竖线分给三层，坑沿以下归第四层 */ export const X1 = 75, X2 = -18, YD = YA - 15;

type P3 = number[];
const smin = (a: number, b: number, k: number): number => { const h = max(0, min(1, .5 + .5 * (b - a) / k)); return mix(b, a, h) - k * h * (1 - h); };
const egg = (x: number, y: number, z: number, c: P3, r: P3): number => { const p = hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]), q = hypot((x - c[0]) / r[0] ** 2, (y - c[1]) / r[1] ** 2, (z - c[2]) / r[2] ** 2); return p * (p - 1) / max(q, 1e-5); };
/** 坑道的中线：y 是脚下的高度。最后一条折了两个弯才下到祭坛 */
export const WAYS: P3[][] = [
  [[MX + 7, 0, -.6], [MX - 14, -1.4, -.8], [178, -7, -1.4], [160, -12.5, -1], [146, YP, -1]],
  [[94, YP, -1], [82, -18.2, -1.4], [68, -25, -1.2], [54, YH, -1]],
  [[2, YH, -1], [-16, -32.6, -1.4], [-26, -39.5, -1], [-18, -46.6, -1.2], [0, -52, -1], [9, -59, -1.3], [1, -66, -1], [-16, -71, -1.2], [-40, YA, -1]],
  [[126, YP, -28], [120, -10, -54], [104, -4, -84]], [[152, YP, -18], [172, -11, -42], [198, -14, -62]], [[34, YH, -26], [44, -31, -52], [70, -35, -80]], [[4, YH, -16], [-14, -28, -40], [-26, -25, -70]],
  [[-66, YA, -74], [-38, -70, -100], [-10, -66, -126]], [[-160, YA, -80], [-184, -76, -106], [-214, -80, -132]], [[-214, YA, -14], [-240, -71, -20], [-280, -62, -30]], [[-120, YA, 82], [-112, -71, 108], [-96, -68, 134]],
];
/** 一段坑道：拱顶，脚下是平的 */
const run = (x: number, y: number, z: number, a: P3, b: P3, r: number): number => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = max(0, min(1, ((x - a[0]) * u[0] + (y - a[1] - 2.3) * u[1] + (z - a[2]) * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2))), f = a[1] + u[1] * t; return max(hypot(x - a[0] - u[0] * t, y - f - 2.3, z - a[2] - u[2] * t) - r, f - y); };
const BOX = WAYS.map(w => [0, 1, 2].map(i => [min(...w.map(p => p[i])) - 14, max(...w.map(p => p[i])) + 14]));
const ways = (x: number, y: number, z: number): number => { let d = 1e9; for (let i = 0; i < WAYS.length; i++) { const b = BOX[i]; if (x < b[0][0] || x > b[0][1] || y < b[1][0] || y > b[1][1] || z < b[2][0] || z > b[2][1]) { d = min(d, 14); continue; } /* 至少隔着这么远 */ const w = WAYS[i], r = i < 3 ? 3.3 : 2.9 - (i & 1) * .3; for (let j = 0; j + 1 < w.length; j++) d = min(d, run(x, y, z, w[j], w[j + 1], r)); } return d; };
/** 坑壁离中心多远：一道道岩层凸出来，越往下越往外鼓，底部收成碗形 */
export const shaft = (y: number): number => { const t = -(y - YA); return DR - 4 * smooth(0, 16, t) + 22 * smooth(18, 100, t) - 6 * smooth(118, 150, t) + 1.5 * sin(y * .42) + 1.1 * sin(y * .9 + 1); };
const room = (x: number, y: number, z: number, c: P3, r: P3, f: number): number => max(egg(x, y, z, c, r), f - y);
/** 光滑的大形，不带起伏 */
export function cave0(x: number, y: number, z: number): number {
  let d = ways(x, y, z); if (x > 60) d = smin(d, room(x, y, z, PC, PR, YP), 2.4); if (x < 90 && x > -20) d = smin(d, room(x, y, z, HC, HR, YH), 2.4);
  if (x < 6) { d = smin(d, max(egg(x, y, z, AC, AR) - 15 * noise3(x / 46, y / 70, z / 46 + 2) * smooth(YA + 6, YA + 30, y), YA - y), 3); if (y < YA + 14) { const r = hypot(x - mix(DX, NX, smooth(YA - 20, YA - 100, y)) - 5 * noise3(3, y / 26, 8), z), q = max(r - shaft(min(y, YA)), y - YA - 6), b = YN + 22 * (1 - Math.sqrt(max(0, 1 - (r / 84) ** 2))); d = smin(d, max(q, b - y), 3.5); } }
  return d;
}
/** 洞壁：小于 0 是空的。脚下踩平了，墙和顶凹凸不平 */
export function hollow(x: number, y: number, z: number): number {
  const d = cave0(x, y, z); if (abs(d) > 9) return d; const low = x > X1 ? y - YP : x > X2 ? min(abs(y - YH), 9) : y - YA, k = x < X2 && y < YA - 2 ? 1 : .22 + .78 * smooth(.3, 2.6, low), big = x < X2 ? 1.5 : 1;
  return d + k * big * (1.5 * noise3(x / 13, y / 9, z / 13) + .8 * noise3(x / 5.2, y / 3.6, z / 5.2 + 9) + .32 * noise3(x / 2.1, y / 1.7, z / 2.1 + 4));
}

// ───────── 母巢 ─────────
/** 肉团最高处、中间那张嘴 */ export const TOP = -160, LIP = 12, /** 肚子里的几个腔：中心、半径 */ GUT: [P3, P3][] = [[[-113, -203, -3], [23, 12, 18]], [[-151, -196, -6], [11, 12, 12]], [[-74, -192, -5], [13, 9, 14]], [[-82, -212, -4], [10, 6, 11]], [[-145, -214.5, -3], [8, 4.6, 9]], [[-52, -199, -6], [6, 9, 9]], [[-112, -200, -40], [15, 10, 9]]];
/** 皱褶：像脑子的沟回，沟是 0，脊是 1 */ export const crease = (x: number, y: number, z: number): number => { const w = 2.2 * noise3(x / 17, y / 17, z / 17 + 3), a = abs(noise3(x / 9 + w, y / 9, z / 9 - w)), b = abs(noise3(x / 3.8, y / 3.8 + 7, z / 3.8)); return .78 * smooth(0, .34, a) + .22 * smooth(0, .3, b); };
/** 肉团：小于 0 是肉。填满坑底，中间鼓起来，顶上一圈厚嘴唇围着往下的喉咙 */
export function flesh(x: number, y: number, z: number): number {
  const X = x - NX, r = hypot(X, z), a = Math.atan2(z, X), h = TOP - 9 - 21 * smooth(14, 74, r) + 3.4 * noise3(x / 21, 5, z / 21) + 1.5 * cos(a * 5 + 1) * smooth(16, 34, r), R = LIP + 1.4 * cos(a * 3) + .6 * cos(a * 7 + 1); let d = (y - h) * .8; d = smin(d, hypot(r - R, (y - TOP + 5) * .8) - 5.4, 4);
  /* 喉咙 */ d = max(d, -smin(max(r - 5.2 - 1.5 * cos(a * 6 + y * .16) - 5 * smooth(TOP - 7, TOP + 2, y), -(y + 198)), GUT.reduce((m, [c, q]) => min(m, egg(x, y, z, c, q)), 1e9), 2.5));
  if (abs(d) > 8) return max(d, hollow(x, y, z) + .8); return max(d + 2.3 - 3.1 * crease(x, y, z), hollow(x, y, z) + .8);
}
