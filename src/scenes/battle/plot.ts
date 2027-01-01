// “跳伞抢飞艇”的时间表：第 402–404 章压成一百四十秒。这里只有数字和函数，不碰 Three.js，能单独测试。
// 两套坐标，单位都是米。场地：原点在飞艇正下方的地面，x 向东、y 向上、z 向南。艇上：s 朝艇首、y 从艇身中线往上、t 朝右舷（南边）。
// 依据：东边五百米处炸开烟雾弹，前部十二门炮朝方位一百一十二度还击；凌云放出六百架战机的假信号；二十二架蜻蜓从正南的乌云上面下来，五百多人跳伞；运输机拉黑烟俯冲；两侧螺旋桨转向天上吹伞；
// 凌云贴着护盾急减速，翼断，卷进右翼的桨；三十米处割断伞绳（402）；前下方炮舱炸成火球，主炮炮管飘出红烟（403）；火箭弹落进营地，钩锁拖着白烟射上飞艇，纺锤形逃生舱从艇尾往西射出，舰桥窗外挂出近五米长的联盟旗，雨停，一束光（404）。
// 每段多长、飞机怎么排、人从哪里跑到哪里是推测；原文里地面战打了将近一个小时，这里只用几秒带过。
import { BASE, SHOW } from '../city/sites/luoye/plan.ts';
import { MUZZLES } from '../city/sites/luoye/airship.ts';
import { rng, smooth } from '../../shared/noise.ts';

export type V3 = [number, number, number];
export { BASE, SHOW }; export const KEY = 'll:108.02,32.87', END = 142;
/** 各件事发生在第几秒 */
export const AT = { smoke: 10.6, guns: [13.2, 14, 14.7, 15.4, 16.1], decoy: 19, flak0: 18.5, flak1: 29, above: 28, below: 38, jump: 42.6, tilt: 59, blow: 61, jet: 67, brake: 71, hit: 73.4, land: 79, town: 93, bay: 101, red: 104.5, rockets: 108, hooks: 111.5, climb: 113, pod: 121.5, flag: 124, clear: 124 } as const;
/** 字幕：从几秒起、第几章、说什么 */
export const LINES: [number, number, string][] = [
  [0, 402, '暴雨。东方军团的飞艇停在落叶岭上空，离地五百多米'],
  [9.5, 402, '联盟先打烟雾弹挡住它的视线，艇首十二门炮朝二十公里外的山头还击'],
  [18.5, 402, '凌云喷气机放出假信号，雷达上多出六百架战机，飞艇对着空荡荡的天空开火'],
  [28, 402, '乌云上面，二十二架蜻蜓运输机从正南方接近，机舱里坐着五百多名伞兵'],
  [38, 402, '最后一公里，冲出云层'],
  [43, 402, '跳！运输机拉出黑烟，迎着炮火往下冲，替伞兵挡子弹'],
  [58.5, 402, '飞艇把两侧的螺旋桨转向天空，狂风把降落伞吹散'],
  [67, 402, '凌云掉头回来。护盾只弹得开快的东西，它贴着护盾急减速，穿了过去'],
  [74, 402, '右翼断了'],
  [80, 402, '离甲板三十米，割断伞绳往下跳。落到艇顶的有两百来人'],
  [93, 403, '南边的 417 号小镇，一千来名守军拖住了地面上的三支千人队'],
  [100, 403, '前部炮舱炸了。四百毫米主炮的炮管里飘出红烟：主炮到手'],
  [108, 404, '火箭弹落进飞艇下面的营地，丛林兵团把钩锁射上去，绞盘拉着人往上升'],
  [120, 404, '将军坐进逃生舱，丢下飞艇往西边逃走'],
  [126.5, 404, '舰桥外面挂出联盟的旗，雨停了'],
];

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const C = Math.cos(BASE.a), D = Math.sin(BASE.a), ramp = (a: number, b: number, t: number) => smooth(a, b, t);
/** 艇身中线离地多高：被螺旋桨压下去一点，断翼以后慢慢往下掉，停在 404 章的高度 */
export const height = (T: number) => 552 - 16 * ramp(AT.tilt + 1, AT.tilt + 7, T) + 16 * ramp(AT.hit, AT.hit + 3, T) - 74 * ramp(AT.hit + 1, AT.rockets, T);
/** 往右舷倾斜多少弧度：断翼时猛地一歪，关掉左边的引擎以后回正一些 */
export const roll = (T: number) => { const u = T - AT.hit; return u < 0 ? 0 : .17 * (1 - Math.exp(-u * 1.1)) * (1 - .72 * ramp(4, 16, u)) + .02 * Math.exp(-u * .5) * Math.sin(u * 3); };
export const pitch = (T: number) => { const u = T - AT.bay; return u < 0 ? 0 : -.025 * (1 - Math.exp(-u)) * (1 - .6 * ramp(4, 20, u)) + .012 * Math.exp(-u * .7) * Math.sin(u * 4); };
/** 引擎转了多少：0 朝前，1 朝天上 */
export const tilt = (T: number) => ramp(AT.tilt, AT.tilt + 2.2, T) * (1 - ramp(AT.hit + 3, AT.hit + 7, T));
/** 艇上的一点在场地里的位置；flat 时不算倾斜 */
export function onShip(s: number, y: number, t: number, T: number, flat = false): V3 { const r = flat ? 0 : roll(T), p = flat ? 0 : pitch(T), cr = Math.cos(r), sr = Math.sin(r), y1 = y * cr - t * sr, t1 = y * sr + t * cr, cp = Math.cos(p), sp = Math.sin(p), s2 = s * cp - y1 * sp, y2 = s * sp + y1 * cp; return [s2 * C - t1 * D, height(T) + y2, s2 * D + t1 * C]; }
/** 艇上坐标（y 是离地多高）换成场地坐标，镜头用 */
export const around = (s: number, t: number, h: number): V3 => [s * C - t * D, h, s * D + t * C];
/** 417 号小镇和打假信号的方向 */ export const TOWN: V3 = [4990, 0, 10260];

/** 二十二架运输机。云上一段、云下一段，中间用镜头切换接上 */
export interface Plane { /** 队形里的位置：往后、往右、往上 */ at: V3; /** 第几秒被打着、之后往哪边翻 */ hit: number; side: number; /** 冲过艇身的哪一处 */ aim: V3; v: number }
export const PLANES: Plane[] = (() => { const r = rng(2202), o: Plane[] = []; for (let i = 0; i < 22; i++) { const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2), k = i - row * (row + 1) / 2; o.push({ at: [row * 62 + r() * 14, (k - row / 2) * 74 + (r() - .5) * 16, (r() - .5) * 26 - row * 3], hit: 47.5 + row * 1.15 + r() * 2.2, side: r() < .5 ? -1 : 1, aim: [mix(-210, 210, (k + .5) / (row + 1)) + (r() - .5) * 50, 110 + r() * 90, 0], v: 104 + r() * 8 }); } return o; })();
export interface Pose { p: V3; /** 前方的单位向量 */ f: V3; roll: number }
const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const SOUTH = around(0, 1, 0); const RIGHT = around(1, 0, 0);
const along = (n: number, e: number, h: number): V3 => [SOUTH[0] * n + RIGHT[0] * e, h, SOUTH[2] * n + RIGHT[2] * e];
/** 云上编队飞行的高度（离地） */ export const OVER = 4150;
export function plane(i: number, T: number): Pose | undefined {
  const q = PLANES[i], [back, right, up] = q.at; if (T >= AT.above && T < AT.below) { /* 平飞，最后三秒低头钻进云里 */ const u = T - AT.above, n = 2600 - u * 92 + back, dive = Math.max(0, u - 6.6 - i * .05), h = OVER + up - dive * dive * 15, f = unit(along(-92, 0, -dive * 30)); return { p: along(n, -right, h + Math.sin(T * .9 + i) * 2.2), f, roll: Math.sin(T * .7 + i * 2) * .05 }; }
  if (T < AT.below) return; const u = T - AT.below, U = Math.min(u, q.hit - AT.below), A: V3 = along(1480 + back, -right, 1180 + up), B = onShip(q.aim[0], q.aim[1], 0, 50, true), f = unit([B[0] - A[0], B[1] - A[1], B[2] - A[2]]), v = q.v, p: V3 = [A[0] + f[0] * v * U, A[1] + f[1] * v * U, A[2] + f[2] * v * U];
  if (u <= U) return { p, f, roll: Math.sin(T * 2.3 + i * 1.7) * .06 }; const w = u - U, g: V3 = [f[0] * v * w + SOUTH[0] * 9 * w, f[1] * v * w - 3.1 * w * w, f[2] * v * w + RIGHT[2] * q.side * 7 * w]; if (p[1] + g[1] < -60) return; return { p: [p[0] + g[0], p[1] + g[1], p[2] + g[2]], f: unit([f[0], f[1] - w * .11, f[2]]), roll: q.side * w * w * .16 };
}

/** 过几个点的平滑曲线，按时间取值 */
export function spline(K: [number, V3][], T: number): { p: V3; v: V3 } {
  let i = 0; while (i < K.length - 2 && T >= K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], H = c[0] - b[0], u = (T - b[0]) / H, p: V3 = [0, 0, 0], v: V3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) { const m0 = a === b ? (c[1][k] - b[1][k]) / H : (c[1][k] - a[1][k]) / (c[0] - a[0]), m1 = d === c ? (c[1][k] - b[1][k]) / H : (d[1][k] - b[1][k]) / (d[0] - b[0]), u2 = u * u, u3 = u2 * u; if (u > 1) { p[k] = c[1][k] + m1 * H * (u - 1); v[k] = m1; continue; } if (u < 0) { p[k] = b[1][k] + m0 * H * u; v[k] = m0; continue; } p[k] = (2 * u3 - 3 * u2 + 1) * b[1][k] + (u3 - 2 * u2 + u) * H * m0 + (3 * u2 - 2 * u3) * c[1][k] + (u3 - u2) * H * m1; v[k] = ((6 * u2 - 6 * u) * b[1][k] + (3 * u2 - 4 * u + 1) * H * m0 + (6 * u - 6 * u2) * c[1][k] + (3 * u2 - 2 * u) * H * m1) / H; } return { p, v };
}
/** 凌云：第一次从北边绕到西南，第二次贴着树林正面回来，急减速，翻着跟头卷进右翼 */
const J1: [number, V3][] = [[18, around(-1500, -2600, 900)], [20, around(-980, -1300, 800)], [22, around(-620, -160, 720)], [24, around(-700, 900, 760)], [27, around(-1500, 2300, 900)]];
const J2: [number, V3][] = [[67, around(1960, 820, 250)], [68.5, around(1330, 610, 262)], [70, around(700, 372, 330)], [71, around(372, 226, 470)], [71.9, around(214, 150, 566)], [72.7, around(132, 118, 590)], [AT.hit, around(48, 92, 566)]];
export function jet(T: number): (Pose & { /** 机头抬起多少弧度 */ nose: number; /** 翼断了多久，负数是还没断 */ torn: number }) | undefined {
  const a = T >= 18 && T < 27 ? J1 : T >= 67 && T < AT.hit ? J2 : undefined; if (!a) return; const q = spline(a, T), n = ramp(AT.brake - .2, AT.brake + .55, T), torn = a === J2 ? T - (AT.brake + .8) : -9; return { p: q.p, f: unit(q.v), roll: a === J1 ? -.9 * ramp(20, 21.4, T) * (1 - ramp(24, 25.5, T)) : torn > 0 ? torn * 3.4 : .35 * Math.sin((T - 67) * 1.5), nose: a === J2 ? n * 1.75 + Math.max(0, torn) * 2.6 : 0, torn };
}
/** 凌云擦着护盾面过去时在哪几处荡起波纹：第几秒、艇上的位置、强弱 */
export const GRAZE = ([[71.2, .5], [71.5, .75], [71.75, .9], [71.98, 1.25], [72.5, .6]] as const).map(([T, k]): [number, V3, number] => { const p = jet(T)!.p; return [T, [p[0] * C + p[2] * D, p[1] - height(T), p[2] * C - p[0] * D], k]; });
/** 断下来的右翼（艇上坐标的位移、翻滚） */
export function fallen(T: number): { d: V3; r: V3 } | undefined { const u = T - AT.hit - .12; if (u < 0) return; return { d: [-4 * u, -4.9 * u * u * .55 - 2 * u, 9 * u], r: [u * u * .085 + u * .1, u * .05, u * u * .05] }; }
/** 逃生舱：从艇尾往西 */
export function pod(T: number): Pose | undefined { const u = T - AT.pod; if (u < 0 || u > 9) return; const a = onShip(-236, 4, 0, T), v = 26 * u + 15 * u * u; return { p: [a[0] - C * v, a[1] + u * 9 + u * u * 1.5, a[2] - D * v], f: unit([-C, .06 + .02 * u, -D]), roll: u * .5 }; }

/** 镜头：一段一段，每段几个点。艇上坐标，第三个数是离地高度；eye 可以改成跟着什么东西走 */
export interface Cam { eye: V3; at: V3; fov: number; /** 抖动，米 */ shake?: number }
type Key = [T: number, eye: V3, at: V3, fov: number];
const sh = (k: Key[]) => (T: number): Cam => { const e = spline(k.map(q => [q[0], around(...q[1])]), T).p, a = spline(k.map(q => [q[0], around(...q[2])]), T).p, f = spline(k.map(q => [q[0], [q[3], 0, 0] as V3]), T).p[0]; return { eye: e, at: a, fov: f }; };
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], lerp = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const S: [number, (T: number) => Cam][] = [
  [0, sh([[0, [-250, 205, 5], [-20, 20, 330], 62], [2.6, [-215, 190, 14], [0, 10, 420], 62], [5.5, [-120, 170, 46], [30, 0, 520], 60]])],
  [5.5, sh([[5.5, [420, 150, 470], [120, 0, 520], 46], [9.5, [300, 120, 505], [100, 0, 530], 50]])],
  [9.5, sh([[9.5, [120, -74, 622], [620, 20, 560], 50], [13, [160, -62, 612], [760, 30, 548], 46]])],
  [13, sh([[13, [318, -58, 498], [212, 0, 534], 44], [18.5, [284, -76, 508], [214, 0, 534], 40]])],
  [18.5, sh([[18.5, [-880, -520, 742], [-760, 60, 735], 56], [21.6, [-850, -330, 736], [-620, 160, 712], 56], [24, [-820, -180, 740], [-300, 420, 690], 52], [28, [-740, -60, 752], [-60, 120, 600], 46]])],
  [28, T => { const q = plane(0, T)!, u = (T - 28) * .7, k = smooth(0, 7, u), o = lerp([34, 46, -15], [-58, 13, 25], k), f = q.f, r: V3 = [-f[2], 0, f[0]], e = add(add(add(q.p, f, o[0]), [0, 1, 0], o[1]), r, o[2]); return { eye: e, at: add(add(q.p, f, mix(-140, 60, k)), [0, 1, 0], mix(-16, 2, k)), fov: 52 }; }],
  [33, T => { const q = plane(17, T)!, u = (T - 33) / 5, f = q.f, r: V3 = [-f[2], 0, f[0]]; return { eye: add(add(add(q.p, f, mix(-44, -34, u)), [0, 1, 0], mix(21, 13, u)), r, mix(-22, -9, u)), at: add(add(q.p, f, 190), [0, 1, 0], mix(-16, 6, u)), fov: 54 }; }],
  [38, T => { const q = plane(17, T)!, f = q.f, r: V3 = [-f[2], 0, f[0]], u = T - 38, e = add(add(add(q.p, f, mix(-64, -40, u / 5)), [0, 1, 0], mix(20, 15, u / 5)), r, mix(-26, -12, u / 5)); return { eye: e, at: add(q.p, f, 160), fov: 55, shake: .35 }; }],
  [43, T => { const q = plane(4, Math.min(T, 46))!, u = T - 43, f = q.f, r: V3 = [-f[2], 0, f[0]], p = add(add(add(q.p, f, mix(-30, -52, smooth(0, 3, u)) - Math.max(0, u - 3) * 9), [0, 1, 0], mix(1, -7, smooth(0, 4, u)) - Math.max(0, u - 3) * 9), r, mix(13, 20, u / 9)); return { eye: p, at: lerp(add(q.p, f, mix(-14, 30, smooth(1, 5, u))), onShip(20, 40, 0, T, true), smooth(3.4, 8, u) * .8), fov: 56, shake: .2 }; }],
  [52, sh([[52, [-26, -58, 606], [56, 300, 790], 58], [58.5, [58, -46, 602], [150, 260, 742], 60]])],
  [58.5, sh([[58.5, [122, -176, 592], [22, -96, 566], 48], [62, [104, -196, 610], [14, -92, 590], 50]])],
  [62, sh([[62, [-210, -130, 668], [10, 20, 640], 56], [67, [-120, -190, 690], [60, 60, 640], 56]])],
  [67, T => { const q = jet(T)!, f = q.f, u = T - 67, r: V3 = [-f[2], 0, f[0]], h = Math.hypot(r[0], r[2]) || 1; return { eye: add(add(add(q.p, f, mix(-30, -24, u / 3.4)), [0, 1, 0], mix(7, 5, u / 3.4)), [r[0] / h, 0, r[2] / h], mix(9, -8, u / 3.4)), at: add(q.p, f, 90), fov: mix(50, 62, u / 3.4), shake: .25 }; }],
  [70.4, sh([[70.4, [150, 196, 575], [300, 190, 520], 50], [71.6, [132, 190, 584], [205, 148, 572], 46], [72.6, [122, 190, 590], [130, 118, 588], 46], [AT.hit, [126, 196, 594], [56, 96, 568], 50], [74.6, [150, 224, 604], [44, 90, 560], 54]])],
  [74.6, sh([[74.6, [330, 330, 640], [20, 60, 540], 46], [80, [250, 390, 590], [10, 40, 510], 50]])],
  [80, T => { const e = onShip(mix(-118, -96, (T - 80) / 6.5), 46.2, mix(-5, -1, (T - 80) / 6.5), T), a = onShip(40, mix(78, 50, smooth(80, 85, T)), 0, T); return { eye: e, at: a, fov: 62, shake: .05 }; }],
  [86.5, T => { const u = (T - 86.5) / 6.5, e = onShip(mix(-22, 74, u), 46.6 + 1.6 * u, mix(-8, -7, u), T), a = onShip(mix(40, 122, u), 45.5, mix(3, 0, u), T); return { eye: e, at: a, fov: 58, shake: .08 }; }],
  [93, sh([[93, [-300, -60, 640], [700, 620, 520], 34], [100, [-250, -44, 632], [700, 640, 470], 22]])],
  [100, sh([[100, [356, 74, 478], [196, 0, 506], 50], [101.2, [360, 78, 478], [194, 0, 502], 52], [104.2, [390, 96, 486], [196, 0, 510], 54]])],
  [104.2, sh([[104.2, [176, -78, 556], [120, 0, 548], 48], [108, [162, -92, 572], [122, 4, 576], 50]])],
  [108, sh([[108, [-250, 330, 34], [20, 60, 60], 56], [111.4, [-236, 316, 30], [0, 40, 130], 58], [114, [-214, 296, 24], [0, 20, 330], 60]])],
  [114, T => { const u = T - 114, e = around(mix(-64, -58, u / 6), mix(30, 24, u / 6), 300 + u * 15), a = around(-34, 4, 338 + u * 17); return { eye: e, at: a, fov: 58, shake: .1 }; }],
  [120, T => { const q = pod(Math.max(T, AT.pod))!, e = around(mix(-330, -318, (T - 120) / 6), -46, height(T) + 16), a = onShip(-240, 2, 0, T); return { eye: e, at: lerp(a, q.p, smooth(AT.pod, AT.pod + .5, T)), fov: 46, shake: T > AT.pod ? .5 * Math.exp(AT.pod - T) : 0 }; }],
  [126, T => { const u = T - 126, a = onShip(mix(89.4, 84, smooth(1, 5, u)), mix(-50, -46, smooth(1, 5, u)), 17.6, T), e = onShip(mix(94, 112, smooth(.6, 5, u)), mix(-50.6, -49, u / 5), mix(28, 62, smooth(.6, 5, u)), T); return { eye: e, at: a, fov: 40 }; }],
  [131, sh([[131, [190, 120, 440], [46, 20, 440], 46], [135, [330, 260, 470], [30, 10, 470], 48], [142, [620, 480, 560], [0, 0, 500], 50]])],
];
/** 换镜头的时刻（不含 0） */ export const CUTS = S.slice(1).map(s => s[0]);
export function camera(T: number): Cam { let i = S.length - 1; while (i && T < S[i][0]) i--; const c = S[i][1](T); let k = c.shake ?? 0; for (const [t, a, d] of BANGS) if (T >= t) { const e = c.eye, q = at(t, d), L = Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]); k += a * Math.exp(-(T - t) * 2.4) / (1 + L / 240); } if (k > 1e-3) { const n = (s: number) => Math.sin(T * 31 + s) * .6 + Math.sin(T * 47.3 + s * 2.1) * .4; c.eye = add(c.eye, [n(0) * k, n(4) * k, n(9) * k]); c.at = add(c.at, [n(2) * k * 1.6, n(6) * k * 1.6, n(11) * k * 1.6]); } return c; }
const at = (t: number, d: V3): V3 => onShip(d[0], d[1], d[2], t, true);
/** 几次大爆炸：几秒、多大、艇上哪里 */
const BANGS: [number, number, V3][] = [[AT.hit, 7, [48, 14, 92]], [AT.bay, 9, [206, -20, 0]], ...AT.guns.map((t): [number, number, V3] => [t, .9, [224, -18, 0]])];
export { MUZZLES };
/** 甲板上的舱口和高射机炮（沿艇身、离中线），和 gallery/models/ironheart.ts 里的一样 */
export const HATCH: [number, number][] = [[62, 11], [62, -11], [0, 12], [-14, -12], [-72, 11], [-96, -11], [-132, 0]], GUNS: [number, number][] = [[80, 13], [80, -13], [38, 15], [38, -15], [-36, 15], [-36, -15], [-84, 15], [-84, -15], [-118, 14], [-118, -14]];
