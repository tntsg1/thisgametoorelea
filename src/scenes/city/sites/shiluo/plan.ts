// 失落谷：7 号绿洲的遗址（432–499）。坐标 oasis:shiluo，米，x 向东、z 向南，原点是正中央那个大坑的中心，也是河堤的圆心。
// 写到的：一圈被毁的河堤，北边还完整、被沙埋住，南边整段抹掉，只剩扭曲的残骸（432）；平原变成了山谷，半径十公里，从西边望不到东边（437）；正中一个数百米宽、看不见底的坑，几公里外岩层隆起上翘，坑壁上有能并行两辆卡车的盘旋土路（445、446）；
//   谷口一座十万平方米的军团营地，沙袋墙、铁丝网、伪装网，中间停着两百多辆卡车，北面平整出一条跑道（432）；南面是隘口和防线（442）；山里有洞穴（449）；446 章坑底核爆，周围的山塌了一半，隘口被巨石堵住，留着辐射（449、450）。
// 推测：谷口在南边；山环离坑四五公里，向外倾斜的岩层一道一道地露头；沙从西北吹来，在堤的两面堆起来；隘口的走向、营地里怎么排、哪几面山塌下来。
// 大坑和爆坑的尺寸取自 src/vaults/lxs/hole.ts，和地下剖面是同一份。这里的地面随章变：447 章前后是两副样子，所以高度函数多一个章号。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import type { GroundX } from '../../../../shared/terrain.ts';
import { clamp, mix, noise2, noise3, smooth } from '../../../../shared/noise.ts';
import { BASE, crater, DROP, MOUTH, rimFlat, RIM, ROAD, slope } from '../../../../vaults/lxs/hole.ts';
import type { P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { R as DR } from '../oasis/dam.ts';

const { PI, abs, atan2, cos, exp, floor, hypot, max, min, sin } = Math;
export const SITE = 'oasis:shiluo', TAU = PI * 2, E = 17000;
/** 军团来了、山洞里有了实验室、核爆以后、实验室搬走 */ export const T = { dig: 432, lab: 440, blast: 447, left: 456 } as const;
/** 谷底和堤脚的海拔 */ export const C0 = 4010, P0 = 4062;

// ───────── 平面 ─────────
/** 营地：中心、半长、半宽，正好十万平方米（432） */ export const CAMP = { x: -30, z: 3300, a: 200, b: 125 } as const;
/** 跑道在营地北面，东西向 */ export const STRIP = { x: -30, z: 2790, a: 720, b: 24 } as const;
/** 隘口的中线：从谷里往南穿过山环，一直到河堤的缺口外 */
export const PASS: P[] = [[-30, 3440], [-10, 3900], [120, 4420], [70, 4960], [-130, 5480], [-90, 6060], [130, 6620], [210, 7260], [60, 7960], [0, 8800], [0, 9900], [40, 10830]];
/** 7 号公路：战前的高速，从南边河堤外面过去，两头埋进沙海；丁字路口的支路就是上面那条，穿过河堤的缺口进隘口（432） */ export const HWY: P[] = [[-3900, 10560], [-2300, 10700], [-900, 10800], [40, 10830], [1200, 10850], [2600, 10790], [3700, 10640]];
/** 公路路面的海拔：高低只随里程慢慢变，沙丘比它高的地方就埋住了 */ export const hwyY = (x: number): number => P0 + 4.2 + 3.2 * noise2(x / 610, 3, 71) + 1.4 * noise2(x / 170, 5, 72);
/** 营地到坑沿的土路：绕过跑道西头，从西北接上盘旋土路的起点 */
export const HAUL: P[] = [[-30, 3170], [-120, 3060], [-560, 2960], [-860, 2800], [-880, 2560], [-700, 2060], [-560, 1450], [-600, 760], [-540, 120], [-420, -190], [-240, -262], [-90, -214], [-24, -190], [0, -181]];
/** 山洞：剖面 luodong 的原点，洞口在它南面三十五米 */ export const CAVE = { x: -1500, z: -3700, mx: 3, mz: 35, drop: 15.4 } as const;
/** 去山洞的小路 */ export const TRAIL: P[] = [[-420, -190], [-640, -620], [-760, -1400], [-1080, -2200], [-1330, -2900], [-1480, -3400], [-1497, -3650]];
/** 折线的最近距离和走了几分之几 */
export function lineD(L: P[], x: number, z: number): [number, number] { let d = 1e9, k = 0; for (let i = 0; i + 1 < L.length; i++) { const a = L[i], u = L[i + 1][0] - a[0], v = L[i + 1][1] - a[1], t = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v)), q = hypot(x - a[0] - u * t, z - a[1] - v * t); if (q < d) { d = q; k = i + t; } } return [d, k / (L.length - 1)]; }
/** 离矩形多远，里头是 0 */
export const boxD = (q: { x: number; z: number; a: number; b: number }, x: number, z: number): number => hypot(max(0, abs(x - q.x) - q.a), max(0, abs(z - q.z) - q.b));
/** 这一段河堤还在不在：正东、正西以北。0 没了 … 1 完整 */
export const damLeft = (a: number): number => smooth(.02, -.05, sin(a) + .012 * sin(a * 37));

// ───────── 高度 ─────────
/** 上翘的岩层：山脚、山脊、外缘离坑多远 */ const RF = 4250, RC = 5150, RE = 8500;
/** 山环离坑多远，加上大大小小的进退：有的地方逼到四公里，有的地方退到六公里。山洞那座山往里伸出一块 */
const wavy = (x: number, z: number, r: number): number => r + 1150 * wn(x + 900, z, 6400, 10) + 560 * wn(x, z, 2500, 11) + 190 * wn(x, z, 820, 12) + 54 * wn(x, z, 250, 13) + (270 * exp(-((x - CAVE.x) ** 2 + (z - CAVE.z + 500) ** 2) / 1.7e6) + 420 * exp(-((x - CAVE.x) ** 2 + (z - CAVE.z + 900) ** 2) / 4e5)) - 160;
/** 核爆以后哪几面山塌了，0–1：隘口两侧、正东、西北偏西。山洞那一面没有塌 */
export const fallen = (x: number, z: number): number => { const a = atan2(z, x), n = .22 * noise2(cos(a) * 4, sin(a) * 4, 31), f = (c: number, w: number) => smooth(w, w * .55, abs(((a - c + PI) % TAU + TAU) % TAU - PI) + n * .6); return max(f(1.56, .62), f(.1, .5), f(-2.75, .34)); };
/** 离隘口中线多远；不在附近时是很大的数 */
export const passD = (x: number, z: number): number => z < 3300 || abs(x) > 1500 ? 1e4 : lineD(PASS, x, z)[0];
/** 沙丘：西北风，迎风坡缓、背风坡陡；一片密一片稀，走向慢慢变 */
const dunes = (x: number, z: number): number => { const w = (x * .55 + z * .835 + 900 * wn(x, z, 5200, 40) + 240 * wn(x, z, 1500, 41) + 55 * wn(x, z, 330, 42)) / 290, f = w - floor(w), k = clamp(.3 + 1.5 * wn(x, z, 2300, 43) + .6 * wn(x, z, 610, 48)); return k * 15 * (f < .74 ? smooth(0, .74, f) : smooth(1, .74, f)) + 5 * wn(x, z, 700, 49) + 1.6 * wn(x, z, 130, 44); };
/** 山环高出谷底多少；b 记下是不是坡面（着色用） */
function ridge(x: number, z: number, r: number, gone: boolean): number {
  const q = wavy(x, z, r); if (q < 2500 || q > RE + 300) return 0; const c = x / r, s = z / r; let H = max(70, 330 + 330 * noise2(c * 1.8 + 3, s * 1.8, 21) + 130 * wn(x, z, 1900, 22)); const f = gone ? fallen(x, z) : 0; H *= 1 - .52 * f;
  // 朝坑的一面是层层断崖，山脚一圈碎石坡；外面顺着岩层慢慢低下去，硬的层突出来成一道道单面山
  const u = clamp((q - RF) / (RC - RF)), v = clamp((q - RC) / (RE - RC)); let h: number;
  if (q < RC) h = H * (.3 * min(1, u / .5) ** 1.6 + .7 * smooth(.46, 1.04, u)); else { const w = (q - RC) / 460 + .35 * noise2(c * 9, s * 9, 23), g = w - floor(w); h = H * (1 - v) ** 1.2 + 74 * (1 - v) ** .6 * smooth(0, .06, v) * ((g < .24 ? smooth(0, .24, g) : 1 - (g - .24) / .76) - .55); }
  // 冲沟：大沟弯弯曲曲往下切，朝坑的崖面上再加一道道细沟
  const m = smooth(RF, RF + 260, q) * (1 - smooth(RE - 900, RE, q)), wx = x + 130 * wn(x, z, 420, 33), wz = z + 130 * wn(x, z, 420, 34), rid = (l: number, k: number) => max(0, 1 - abs(wn(wx, wz, l, k)) * 2.3), g1 = rid(1150, 35), g2 = rid(430, 36), g3 = q < RC + 300 ? smooth(RC + 300, RC - 100, q) * max(0, 1 - abs(wn(wx + (q - RF) * .4 * c, wz + (q - RF) * .4 * s, 175, 37)) * 2.2) : 0; h -= m * (1 - .5 * f) * (70 * g1 * g1 + 30 * g2 * g2 + 16 * g3 * g3) * smooth(0, 160, h);
  h += m * (22 * wn(x, z, 210, 14) + 8 * wn(x, z, 66, 15) + 2.2 * wn(x, z, 19, 16));
  // 塌下来的山：山顶少了一半，滑下来的石头铺出去一公里多，坑坑洼洼
  if (f > 0) { const e = smooth(2750, 3900, q) * (1 - smooth(RC - 250, RC + 500, q)), n = wn(x, z, 210, 17); const k = max(0, .25 + wn(x, z, 120, 18)), k2 = max(0, .15 + wn(x, z, 46, 19)); h += f * e * (30 + 46 * n + 34 * k * k + 15 * k2 * k2 + 2.4 * wn(x, z, 15, 20)); }
  // 山脚往谷里铺开的洪积扇，沟口的地方厚一些
  h += (15 + 13 * wn(x, z, 1300, 38)) * smooth(RF - 1050, RF + 100, q) ** 2 * (1 - smooth(RE - 900, RE, q));
  return max(h, 0);
}
/** 山洞所在的山坡，v 是往北多少为负。返回 [相对洞顶地面的高度, 占多少] */
function spur(x: number, z: number): [number, number] {
  const u = x - CAVE.x, v0 = z - CAVE.z; if (abs(u) > 420 || v0 < -420 || v0 > 300) return [0, 0]; /* 崖线两头往后弯 */ const v = v0 + max(0, abs(u - 6) - 15) ** 1.5 * .1 * smooth(-10, 26, v0); const n = (1.6 * wn(x, z, 23, 51) + .5 * wn(x, z, 7, 52)) * smooth(3, 16, hypot(u, v)), out = max(0, v - 35.5); let h = v > 35.5 ? -CAVE.drop - out * .2 * smooth(0, 60, out) - .02 * out : v > 29 ? mix(-6.4, -CAVE.drop, smooth(30.5, 35.2, v + .35 * n)) : -6.4 * smooth(-4, 29, v) + max(0, -v) * .42 + n * smooth(29, 22, v);
  if (abs(u - CAVE.mx) < 2.7 && v > 27 && v < 37) h = -CAVE.drop; /* 门洞两边的山坡慢慢低下去 */ h += v < 36 ? -max(0, abs(u) - 60) * .06 : 0;
  return [h, smooth(1, .42, hypot(u / 300, (v + 40) / 250))];
}
export function height(x: number, z: number, ch: number): number {
  const r = hypot(x, z), gone = ch >= T.blast; let h = 0;
  if (r < 1900) { h = gone ? crater(x, z) : r < MOUTH + 7 ? -BASE : r < RIM + 14 ? slope(x, z, ch >= T.dig)[0] : rimFlat(x, z); if (r > 420) h *= gone ? 1 : 1 - smooth(600, 1500, r); if (r < 420) return C0 + h; }
  const lv = C0 + (P0 - C0) * smooth(3000, 8600, r), u = smooth(420, 1500, r); h += lv + u * (7 * wn(x, z, 980, 1) + 2.4 * wn(x, z, 270, 2) + .5 * wn(x, z, 64, 3));
  if (r > 2100 && r < 9900) {
    let m = ridge(x, z, r, gone) * smooth(9850, 8900, r); if (m > 0 || z > 3300) { const d = passD(x, z); if (d < 1500) { const e = max(0, d - 95 - 45 * wn(x, z, 330, 24)), cap = e * (.62 + .25 * noise2(x / 240, z / 240, 25)) + e * e * .0011; m = -34 * Math.log(exp(-min(700, m) / 34) + exp(-min(700, cap) / 34) - exp(-1400 / 34)) ; m = max(0, m);
      /* 隘口让塌下来的山堵死（449） */ if (gone) { const p = smooth(3800, 4650, z + 260 * wn(x, z, 330, 26)) * smooth(6400, 5750, z + 160 * wn(x, z, 260, 27)) * smooth(620, 160, d); if (p > 0) m = max(m, p * (66 + 40 * wn(x, z, 230, 28) + 30 * max(0, .2 + wn(x, z, 90, 29)) ** 2 + 7 * wn(x, z, 30, 30))); } } }
    h += m;
    if (x < -1000 && z < -3200 && x > -2000) { const [s, w] = spur(x, z); if (w > 0) h = mix(h, C0 + 36 + s, w); }
  }
  if (r > 8000) { const o = r - DR, a = atan2(z, x), k = damLeft(a), up = smooth(8000, 9000, r); let q = up; if (z > 10100 && abs(x) < 4400) q *= mix(.42, 1, smooth(30, 240, lineD(HWY, x, z)[0])); h += q * dunes(x, z);
    /* 北半圈：沙在两面堆起来，外面厚、里面薄，有几处漫过堤顶 */ if (k > 0 && abs(o) < 1500) { const n = noise2(cos(a) * 9, sin(a) * 9, 45) + .5 * noise2(cos(a) * 31, sin(a) * 31, 46), D = o > 0 ? 66 + 40 * n : 40 + 34 * n, w = o > 0 ? 430 + 130 * n : 300 + 110 * n, top = clamp(D, 14, 106), f = exp(-((max(0, abs(o) - 22) / w) ** 1.35)); h = mix(h, max(h, P0 + (h - P0) * .4 + top * f), k); }
    /* 南半圈：堤连着地基一起没了，留下一道浅沟 */ if (k < 1 && abs(o) < 420) h -= (1 - k) * max(0, 9 + 24 * wn(x, z, 900, 47)) * exp(-(((o + 90 * wn(x, z, 520, 50)) / 150) ** 2)); }
  // 营地和跑道推平
  if (z > 2300 && z < 3800 && abs(x) < 1300) { const d = min(boxD(STRIP, x, z) * .8, boxD(CAMP, x, z)), w = 1 - smooth(45, 300, d); if (w > 0) h = mix(h, C0 + 7 + .22 * wn(x, z, 38, 4) + .06 * wn(x, z, 9, 5), w); }
  return h;
}
/** 离完全按规划走的范围边多远：1 是全归规划 */
export const weight = (x: number, z: number): number => { const r = hypot(x, z); return r < 11500 ? 1 : 1 - smooth(11700, 16200, r + 700 * wn(x, z, 2600, 61) * smooth(11500, 12600, r)); };

// ───────── 着色 ─────────
export function ground(x: number, z: number, g: Ground, ch: number): void {
  const r = hypot(x, z), h = g.h = height(x, z, ch), gone = ch >= T.blast, n = wn(x, z, 240, 62), n2 = wn(x, z, 60, 63); g.water = -Infinity; g.veg = 0; g.surf = Surf.Dirt; g.surfW = 1; /* 这一带天然的地面是草坡，权重一低就透出草和针叶树来 */
  const lift = h - C0 - (P0 - C0) * smooth(3000, 8600, r), q = r > 2400 && r < 9900 ? wavy(x, z, r) : 0;
  const fine = wn(x, z, 21, 66);
  if (r < (gone ? 330 : RIM + 6) + 5 * n2) { g.surf = Surf.Rock; if (!gone && ch >= T.dig && slope(x, z, true)[1] < ROAD + .6) { g.surf = Surf.Dirt; } }
  else if (r < 470 + 130 * n + 60 * n2 + 40 * fine) { g.surf = Surf.Gravel; }
  else if (r > 8100 + 520 * wn(x, z, 1100, 87) + 170 * n && r < E && (lift < 26 + 8 * n || abs(r - DR) < 1500 + 200 * n)) { /* 堤边全是沙；南半圈的地基翻了出来，一片碎石一片沙 */ g.surf = Surf.Sand; const o = r - DR, k = mix(-1, .75 * exp(-(((o + 120 * n) / 420) ** 2)) + .55 * wn(x, z, 330, 67) + .4 * n2 + .22 * fine - .42, smooth(-.09, .07, z / r + .03 * n)); if (k > 0) { g.surf = k > .92 + .35 * fine ? Surf.Rock : k > .12 ? Surf.Gravel : Surf.Dirt; } }
  else if (q > RF - 500 && lift > 5 + 5 * n) { /* 露头的岩层：往外倾斜，越往外越新。层序来回循环，画出来是一条条颜色不同的带 */ const u = (((q - RF) * .62 + lift * .9 + 60 * wn(x, z, 1700, 68)) / 540 % 2 + 2) % 2, k = .06 + 1.82 * (u < 1 ? u : 2 - u), f = gone ? fallen(x, z) : 0, scree = f * smooth(RC + 300, RC - 300, q) - .35 - .3 * n2, foot = min((RF + 330 - q) / 400, (95 + 30 * n - lift) / 90) + .25 * fine, cv = smooth(330, 200, hypot(x - CAVE.x, z - CAVE.z) + 40 * n2), w = mix(max(scree * 2, foot), clamp((z - CAVE.z - 34 + 5 * fine - .012 * (x - CAVE.x) ** 2 * smooth(200, 0, abs(x - CAVE.x)) * .1) / 12, -.5, .5), cv);
    if (w > 0) { /* 核爆震下来的坡上混着整块的红岩，平时的坡脚只有土和碎石 */ const v = n2 + .55 * fine + .3 * n; if (f > .2 && scree * 2 > foot && v > .16) { g.surf = Surf.Strata; (g as GroundX).wet = 1 - (.3 + 1.3 * clamp(.5 + wn(x, z, 95, 69))) / 4; } else g.surf = v > -.1 ? Surf.Dirt : Surf.Gravel; } else { g.surf = Surf.Strata; (g as GroundX).wet = 1 - k / 4; } }
  else { const v = n + .45 * n2 + .3 * fine; if (v > .2) { g.surf = Surf.Gravel; } else if (v < -.34 && r > 2600) { g.surf = Surf.Sand; } }
  /* 山脚伸出来的陡坎：土挂不住，露出岩层 */ if (!gone && g.surf !== Surf.Strata && r > 2400 && r < 8100 && lift > 9) { const d = hypot(height(x + 5, z, ch) - h, height(x, z + 5, ch) - h) / 5; if (d > .34 + .1 * n2 + .08 * fine) { g.surf = Surf.Strata; (g as GroundX).wet = 1 - (.4 + .5 * clamp(.5 + n2)) / 4; } }
  /* 山环外面：岩层照画，土和沙只留一部分 */ if (r > 7500 && g.surf !== Surf.Strata) { const e = smooth(7500, 8500, r + 420 * wn(x, z, 900, 86) + 120 * n); g.surfW = e > 0 ? mix(1, drift(x, z, r), e) : 1; }
  if (gone && r < 3400 && r > 330) { /* 抛出来的碎石一道道往外射：近处把地面全盖住，越远越断断续续，边上散开 */
    const a = atan2(z, x) + .11 * wn(x, z, 640, 70) + .035 * wn(x, z, 150, 71), ray = noise2(cos(a) * 11, sin(a) * 11, 64) + .5 * noise2(cos(a) * 29, sin(a) * 29, 65) + .22 * n + .3 * n2 + .35 * fine, near = smooth(1050, 400, r + 110 * n + 60 * n2), k = near + smooth(.12, .6, ray) * smooth(3400, 600, r) * clamp(.9 + 1.1 * wn(x, z, 420, 72));
    if (k > .3) g.surf = k > .95 + .5 * n2 + .5 * fine + .3 * n ? Surf.Rock : n2 + .5 * fine > .08 ? Surf.Dirt : Surf.Gravel; }
}
/** 山环外面还盖着沙的地方，0–1：迎风的西北面堆得多，河堤脚下一条，翻开的地基一片，别处零零散散；别的地方露出戈壁本来的样子 */
const drift = (x: number, z: number, r: number): number => { const o = r - DR + 260 * wn(x, z, 1900, 83), left = damLeft(atan2(z, x)), up = smooth(-.05, .9, (-x - z) / (r * 1.414)), foot = exp(-((o / 520) ** 2)), k = max(1.25 * up * smooth(14800, 9400, r) - .62, .95 * foot * (left ? .72 + .28 * up : .42 + .3 * up) - .4, -.6) + .6 * wn(x, z, 4300, 80) + .5 * wn(x, z, 1500, 81) + .34 * wn(x, z, 520, 82) + .2 * wn(x, z, 170, 84) + .1 * wn(x, z, 45, 85); return smooth(-.05, .17, k); };
/** 场地自己的地面按军团占着的时候算（隘口通着，路能走）；没来以前和核爆以后用补丁换掉 */
export const eras: TerrainPatch = { id: 'scenes:shiluo-eras', siteKey: SITE, bounds: [-9950, -9950, 9950, 9950], order: 1, changesAt: [T.dig, T.blast], apply(x, z, ch, g) { if (ch >= T.dig && ch < T.blast) return; const r = hypot(x, z); if (r > 9900 || ch < T.dig && r > 260 && boxD(CAMP, x, z) > 320 && boxD(STRIP, x, z) > 420) return; ground(x, z, g, ch < T.dig ? 1 : ch); } };
export { clamp, mix, smooth, wn };
