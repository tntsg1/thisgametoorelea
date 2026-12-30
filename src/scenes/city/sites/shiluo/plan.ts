// 失落谷：7 号绿洲的遗址（432–499）。坐标 oasis:shiluo，米，x 向东、z 向南，原点是正中央那个大坑的中心，也是河堤的圆心。
// 写到的：一圈被毁的河堤，北边还完整、被沙埋住，南边整段抹掉，只剩扭曲的残骸（432）；平原变成了山谷，半径十公里，从西边望不到东边（437）；正中一个数百米宽、看不见底的坑，几公里外岩层隆起上翘，坑壁上有能并行两辆卡车的盘旋土路（445、446）；
//   谷口一座十万平方米的军团营地，沙袋墙、铁丝网、伪装网，中间停着两百多辆卡车，北面平整出一条跑道（432）；南面是隘口和防线（442）；山里有洞穴（449）；446 章坑底核爆，周围的山塌了一半，隘口被巨石堵住，留着辐射（449、450）。
// 用户要求（2026-12-30）：不能只是一圈矮山中间一个坑，要像科罗拉多大峡谷那样深。所以坑口比四周的平原低一千三百米，四壁一层层陡崖和缓台，剖面和岩层颜色与大裂谷用同一套（rift/canyon.ts）。
// 推测：深度和支谷的走向；谷口在南边，公路在一条支谷里来回盘着下到谷底，坡度约百分之十三；谷沿的岩层微微翘起；沙从西北吹来，在堤的两面堆起来；隘口的走向、营地里怎么排、哪几面山塌下来。
// 大坑和爆坑的尺寸取自 src/vaults/lxs/hole.ts，和地下剖面是同一份。这里的地面随章变：447 章前后是两副样子，所以高度函数多一个章号。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import type { GroundX } from '../../../../shared/terrain.ts';
import { clamp, mix, noise2, noise3, smooth } from '../../../../shared/noise.ts';
import { BASE, crater, DROP, MOUTH, rimFlat, RIM, ROAD, slope } from '../../../../vaults/lxs/hole.ts';
import type { P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { O, WAVES, climb, rise, type Sec } from '../../../rift/canyon.ts';
import { R as DR } from '../oasis/dam.ts';

const { PI, abs, atan2, cos, exp, floor, hypot, max, min, sin } = Math;
export const SITE = 'oasis:shiluo', TAU = PI * 2, E = 17000;
/** 军团来了、山洞里有了实验室、核爆以后、实验室搬走 */ export const T = { dig: 432, lab: 440, blast: 447, left: 456 } as const;
/** 坑口和堤脚的海拔 */ export const C0 = 2750, P0 = 4062;
/** 谷底的高度：从坑口往四面缓缓高上去，到崖脚高一百四十米 */ export const floorY = (r: number): number => C0 + 140 * smooth(700, 3500, r);

// ───────── 平面 ─────────
/** 营地：中心、半长、半宽，正好十万平方米（432） */ export const CAMP = { x: -30, z: 3300, a: 200, b: 125 } as const;
/** 跑道在营地北面，东西向 */ export const STRIP = { x: -30, z: 2790, a: 720, b: 24 } as const;
/** 隘口的中线：从谷里往南穿过山环，一直到河堤的缺口外 */
export const PASS: P[] = [[-30, 3440], [-20, 3760], [330, 4130], [610, 4480], [330, 4800], [-160, 5010], [-610, 5270], [-660, 5640], [-250, 5930], [250, 6150], [700, 6420], [740, 6800], [330, 7090], [-190, 7330], [-580, 7650], [-480, 8050], [-60, 8340], [220, 8720], [120, 9200], [10, 9640], [0, 10100], [40, 10830]];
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
/** 崖脚离坑多远；台地以上放宽多少 */ const RF = 3500, SPAN = 1.15;
/** 崖线离坑多远，加上大大小小的进退：有的地方逼近，有的地方退出去一公里 */
const wavy = (x: number, z: number, r: number): number => r + 900 * wn(x + 900, z, 6400, 10) + 480 * wn(x, z, 2500, 11);
/** 核爆以后哪几面山塌了，0–1：隘口两侧、正东、西北偏西。山洞那一面没有塌 */
export const fallen = (x: number, z: number): number => { const a = atan2(z, x), n = .22 * noise2(cos(a) * 4, sin(a) * 4, 31), f = (c: number, w: number) => smooth(w, w * .55, abs(((a - c + PI) % TAU + TAU) % TAU - PI) + n * .6); return max(f(1.56, .62), f(.1, .5), f(-2.75, .34)); };
const PL: number[] = PASS.reduce((l, p, i) => { l.push(i ? l[i - 1] + hypot(p[0] - PASS[i - 1][0], p[1] - PASS[i - 1][1]) : 0); return l; }, [] as number[]), LEND = PL[PASS.length - 3];
/** 离隘口中线多远；不在附近时是很大的数 */ export const passD = (x: number, z: number): number => z < 2600 || abs(x) > 3300 ? 1e4 : lineD(PASS, x, z)[0];
/** 沙丘：西北风，迎风坡缓、背风坡陡；一片密一片稀，走向慢慢变 */
const dunes = (x: number, z: number): number => { const w = (x * .55 + z * .835 + 900 * wn(x, z, 5200, 40) + 240 * wn(x, z, 1500, 41) + 55 * wn(x, z, 330, 42)) / 290, f = w - floor(w), k = clamp(.3 + 1.5 * wn(x, z, 2300, 43) + .6 * wn(x, z, 610, 48)); return k * 15 * (f < .74 ? smooth(0, .74, f) : smooth(1, .74, f)) + 5 * wn(x, z, 700, 49) + 1.6 * wn(x, z, 130, 44); };
/** 公路在支谷里的高度：从谷底匀着坡上到平原。s 是走过的米数 */
export const passY = (s: number): number => mix(floorY(3500), P0, clamp((s - 260) / (LEND - 260)));
const S: Sec = { L: 0, B: 0, T: 0, F: 0, G: 0, s: SPAN }, smin = (a: number, b: number, k: number): number => { const t = clamp(.5 + (b - a) / (2 * k)); return mix(b, a, t) - k * t * (1 - t); };
/** 按离坑多远定剖面的各层标高 */ const sec = (r: number): void => { const F = floorY(r), T = P0 + 70 * smooth(6600, 8300, r) * smooth(9500, 8700, r); S.L = F - 2.5; S.B = F + .42 * (T - F); S.T = T; S.G = 70 + .92 * (S.B - S.L); };
/** 沿路每二十米一个：路面高度折成的爬升里程 */ let PC: number[] | undefined;
const caps = (): number[] => { if (!PC) { PC = []; for (let k = 0, i = 0; k * 20 < PL.at(-1)! + 20; k++) { const s = min(k * 20, PL.at(-1)!); while (i < PASS.length - 2 && PL[i + 1] < s) i++; const t = (s - PL[i]) / (PL[i + 1] - PL[i]); sec(hypot(mix(PASS[i][0], PASS[i + 1][0], t), mix(PASS[i][1], PASS[i + 1][1], t))); PC.push(climb(passY(s), S)); } } return PC; };
/** 离公路多远、最近处的路面高度、崖壁在这里最多爬到多少、路基至少填到多高。每一段路都算进去，弯道之间才不会断开 */
const RW = { d: 1e4, y: 0, cap: 1e9, fill: -1e9 };
function road(x: number, z: number): void { RW.d = 1e4; RW.cap = 1e9; RW.fill = -1e9; if (z < 2600 || abs(x) > 3600) return; const c = caps(), w = 105 + 40 * wn(x, z, 330, 24); for (let i = 0; i + 1 < PASS.length; i++) { const a = PASS[i], u = PASS[i + 1][0] - a[0], v = PASS[i + 1][1] - a[1], t = clamp(((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v)), d = hypot(x - a[0] - u * t, z - a[1] - v * t); if (d > 3000) continue; const s = mix(PL[i], PL[i + 1], t), y = passY(s), k = s / 20, j = floor(k); if (d < RW.d) { RW.d = d; RW.y = y; } RW.cap = min(RW.cap, mix(c[j], c[j + 1] ?? c[j], k - j) + max(0, d - w) * 1.15); RW.fill = max(RW.fill, y - max(0, d - 48) * .75); } }
/** 冲沟网：噪声过零的地方是沟底，0–1 */ const wash = (x: number, z: number, l: number, k: number): number => max(0, 1 - abs(wn(x, z, l, k)) * 2.1);
const GN = { v: 0 }, gn = (x: number, z: number, l: number, k: number, y: number): number => (GN.v = noise3(x / l + k * 7.31, k * 3.17 + y, z / l - k * 5.7));
/** 峡谷的地面。先算“爬升里程”——离崖脚多远，支谷里打折扣——再按剖面换成高度，崖线就是里程的等值线。dt 是网格粗细 */
function canyon(x: number, z: number, r: number, gone: boolean, dt: number, fl: number): number {
  const q = wavy(x, z, r); road(x, z); const { d, y: py, cap, fill } = RW; sec(r); const F = S.L + 2.5, T = S.T;
  const cv = exp(-((x - CAVE.x) ** 2 + (z - CAVE.z) ** 2) / 8.1e5), out = smooth(9300, 8500, r); let p = mix(q - RF, r - 3780, cv);
  // 三级支谷：大的一直切进平原里，小的只在崖面上刻出凹口
  if (p > -900) { const f = out * (1 - cv), wx = x + 210 * wn(x, z, 700, 33), wz = z + 210 * wn(x, z, 700, 34), g1 = wash(wx, wz, 2900, 35), g2 = wash(wx, wz, 1050, 36); p -= f * (2300 * g1 * g1 + 700 * g2 * g2) * smooth(-900, 1500, p); }
  /* 平顶孤峰和断开的山脊：谷底靠近崖壁的一圈和台地上 */ { const w = smooth(1500, 2300, r) * smooth(7400, 6200, r) * (1 - cv) * smooth(150, 700, min(lineD(HAUL, x, z)[0], lineD(TRAIL, x, z)[0])); if (w > 0) { const b = (wn(x, z, 1500, 39) + .22 * wn(x, z, 520, 40) - .2) * 3400 * w - 60; if (b > p - 200) p = -smin(-p, -b, 90); } }
  // 营地、跑道和山洞门口让开
  if (z > 1500 && z < 4200 && abs(x) < 2600) p = smin(p, min(boxD(CAMP, x, z), boxD(STRIP, x, z)) * .9 - 330, 120);
  // 公路走的支谷：崖脚贴着路两边，路上的高度就是 passY
  if (cap < p + 200) p = smin(p, cap, 60);
  if (p > -60) { let e = 0; const y = p / 210, on = smooth(0, 120, p) * smooth(60, 260, d); if (on > 0) for (const [l, a, k, v] of WAVES) { const m = smooth(dt, dt * 2.2, l); if (m <= 0) break; const n = gn(x, z, l, k, y * v); e += m * a * l * (k & 1 ? .3 - abs(n) * 1.5 : abs(n) * 1.5 - .3); } p += e * on; }
  let h = rise(max(0, p), S, dt * .55).h; const wall = smooth(0, 160, p) * smooth(9500, 8700, r); h += ((7 * wn(x, z, 330, 14) + 2.4 * wn(x, z, 66, 15) + .6 * wn(x, z, 19, 16)) * wall + fl * (1 - wall)) * smooth(60, 260, d);
  // 核爆震塌的几面：上半截崖壁没了，碎石一直铺到谷底
  const f = gone ? fallen(x, z) * smooth(9000, 7600, r) : 0; if (f > 0) { const t = mix(F, T, clamp((p + 900) / 4300) ** 1.25), n = wn(x, z, 210, 17), k = max(0, .25 + wn(x, z, 120, 18)), k2 = max(0, .15 + wn(x, z, 46, 19)); h = mix(h, t, f * .72 * smooth(-900, -100, p)) + f * smooth(-900, 200, p) * smooth(3700, 2600, p) * (26 + 42 * n + 34 * k * k + 15 * k2 * k2 + 2.4 * wn(x, z, 15, 20)); }
  // 路基：崖脚低于路面的地方填起来
  if (d < 900 && z > 3440 && r < 9900) { h = max(h, fill); h = mix(h, py, smooth(105, 50, d) * smooth(9900, 9700, r)); }
  /* 隘口让塌下来的山堵死（449） */ if (gone && d < 700) { const k = smooth(3800, 4650, z + 260 * wn(x, z, 330, 26)) * smooth(6400, 5750, z + 160 * wn(x, z, 260, 27)) * smooth(620, 160, d); if (k > 0) h = max(h, py + k * (66 + 40 * wn(x, z, 230, 28) + 30 * max(0, .2 + wn(x, z, 90, 29)) ** 2 + 7 * wn(x, z, 30, 30))); }
  return h;
}
/** 这个高度在岩层柱子的哪一段：0 谷底 … 1 台地 … 2 平原 */
const bed = (h: number, r: number): number => { const F = floorY(r), u = clamp((h - F) / (P0 + 40 - F)); return u < .42 ? u / .42 : 1 + (u - .42) / .58; };
/** 山洞所在的山坡，v 是往北多少为负。返回 [相对洞顶地面的高度, 占多少] */
function spur(x: number, z: number): [number, number] {
  const u = x - CAVE.x, v0 = z - CAVE.z; if (abs(u) > 420 || v0 < -420 || v0 > 300) return [0, 0]; /* 崖线两头往后弯 */ const v = v0 + max(0, abs(u - 6) - 15) ** 1.5 * .1 * smooth(-10, 26, v0); const n = (1.6 * wn(x, z, 23, 51) + .5 * wn(x, z, 7, 52)) * smooth(3, 16, hypot(u, v)), out = max(0, v - 35.5); let h = v > 35.5 ? -CAVE.drop - out * .2 * smooth(0, 60, out) - .02 * out : v > 29 ? mix(-6.4, -CAVE.drop, smooth(30.5, 35.2, v + .35 * n)) : -6.4 * smooth(-4, 29, v) + max(0, -v) * .42 + n * smooth(29, 22, v);
  if (abs(u - CAVE.mx) < 2.7 && v > 27 && v < 37) h = -CAVE.drop; /* 门洞两边的山坡慢慢低下去 */ h += v < 36 ? -max(0, abs(u) - 60) * .06 : 0;
  return [h, smooth(1, .42, hypot(u / 300, (v + 40) / 250))];
}
export function height(x: number, z: number, ch: number, dt = 4): number {
  const r = hypot(x, z), gone = ch >= T.blast; let h = 0;
  if (r < 1900) { h = gone ? crater(x, z) : r < MOUTH + 7 ? -BASE : r < RIM + 14 ? slope(x, z, ch >= T.dig)[0] : rimFlat(x, z); if (r > 420) h *= gone ? 1 : 1 - smooth(600, 1500, r); if (r < 420) return C0 + h; }
  const fl = smooth(420, 1500, r) * (r > 9000 ? mix(.25, 1, smooth(60, 400, passD(x, z))) : 1) * (7 * wn(x, z, 980, 1) + 2.4 * wn(x, z, 270, 2) + .5 * wn(x, z, 64, 3)); h += r < 9900 ? floorY(r) + fl : P0 + fl; if (r > 2300 && r < 9900) h = mix(h, canyon(x, z, r, gone, dt, fl), smooth(2300, 2600, r));
  if (x < -1000 && z < -3200 && x > -2000) { const [s, w] = spur(x, z); if (w > 0) h = mix(h, floorY(3992) + 36 + s, w); }
  if (r > 8900) { const o = r - DR, a = atan2(z, x), up = smooth(8900, 9600, r), k = damLeft(a) * up; let q = up * smooth(60, 260, passD(x, z)); if (z > 10100 && abs(x) < 4400) q *= mix(.42, 1, smooth(30, 240, lineD(HWY, x, z)[0])); h += q * dunes(x, z);
    /* 北半圈：沙在两面堆起来，外面厚、里面薄，有几处漫过堤顶 */ if (k > 0 && abs(o) < 1500) { const n = noise2(cos(a) * 9, sin(a) * 9, 45) + .5 * noise2(cos(a) * 31, sin(a) * 31, 46), D = o > 0 ? 66 + 40 * n : 40 + 34 * n, w = o > 0 ? 430 + 130 * n : 300 + 110 * n, top = clamp(D, 14, 106), f = exp(-((max(0, abs(o) - 22) / w) ** 1.35)); h = mix(h, max(h, P0 + (h - P0) * .4 + top * f), k); }
    /* 南半圈：堤连着地基一起没了，留下一道浅沟 */ if (k < 1 && abs(o) < 420) h -= (1 - k) * smooth(60, 260, passD(x, z)) * max(0, 9 + 24 * wn(x, z, 900, 47)) * exp(-(((o + 90 * wn(x, z, 520, 50)) / 150) ** 2)); }
  // 营地和跑道推平
  if (z > 2300 && z < 3800 && abs(x) < 1300) { const d = min(boxD(STRIP, x, z) * .8, boxD(CAMP, x, z)), w = 1 - smooth(45, 300, d); if (w > 0) h = mix(h, floorY(3050) + 5 + .22 * wn(x, z, 38, 4) + .06 * wn(x, z, 9, 5), w); }
  return h;
}
/** 离完全按规划走的范围边多远：1 是全归规划 */
export const weight = (x: number, z: number): number => { const r = hypot(x, z); return r < 11500 ? 1 : 1 - smooth(11700, 16200, r + 700 * wn(x, z, 2600, 61) * smooth(11500, 12600, r)); };

// ───────── 着色 ─────────
export function ground(x: number, z: number, g: Ground, ch: number): void {
  const r = hypot(x, z), h = g.h = height(x, z, ch, (g as GroundX).detail ?? 4), gone = ch >= T.blast, n = wn(x, z, 240, 62), n2 = wn(x, z, 60, 63); g.water = -Infinity; g.veg = 0; g.surf = Surf.Dirt; g.surfW = 1; /* 这一带天然的地面是草坡，权重一低就透出草和针叶树来 */
  /* 平原上比平地高出多少；峡谷里在岩层柱子的哪一段 */ const lift = h - P0, k = r > 2300 && r < 9900 ? bed(h, r) : 0, flat = r > 2300 ? h - floorY(r) : 0;
  const fine = wn(x, z, 21, 66);
  if (r < (gone ? 330 : RIM + 6) + 5 * n2) { g.surf = Surf.Rock; if (!gone && ch >= T.dig && slope(x, z, true)[1] < ROAD + .6) { g.surf = Surf.Dirt; } }
  else if (r < 470 + 130 * n + 60 * n2 + 40 * fine) { g.surf = Surf.Gravel; }
  else if (r > 9050 + 260 * wn(x, z, 1100, 87) + 120 * n && r < E && lift > -30 && (lift < 40 + 8 * n || abs(r - DR) < 1500 + 200 * n)) { /* 堤边全是沙；南半圈的地基翻了出来，一片碎石一片沙 */ g.surf = Surf.Sand; const o = r - DR, k = mix(-1, .75 * exp(-(((o + 120 * n) / 420) ** 2)) + .55 * wn(x, z, 330, 67) + .4 * n2 + .22 * fine - .42, smooth(-.09, .07, z / r + .03 * n)); if (k > 0) { g.surf = k > .92 + .35 * fine ? Surf.Rock : k > .12 ? Surf.Gravel : Surf.Dirt; } }
  else if (flat > 7 + 6 * n + 3 * fine && !(r > 3000 && passD(x, z) < 26)) { /* 岩层：陡的地方是一层层石头，缓的地方盖着崖上掉下来的碎石，由地面着色按坡度分；这里只给层位 */ const f = gone ? fallen(x, z) * smooth(9000, 7600, r) : 0; (g as GroundX).wet = 1 - .25 * clamp(k + f * .9 * wn(x, z, 95, 69), 0, 2); g.surf = Surf.Strata; if (f * smooth(1.7, 1.2, k) > .45 + .5 * n2 + .4 * fine) g.surf = n2 + .55 * fine > -.05 ? Surf.Dirt : Surf.Gravel; }
  else { const v = n + .45 * n2 + .3 * fine; if (v > .2) { g.surf = Surf.Gravel; } else if (v < -.34 && r > 2600) { g.surf = Surf.Sand; } }
  /* 谷沿外面：岩层照画，土和沙只留一部分 */ if (r > 8600 && g.surf !== Surf.Strata) { const e = smooth(8600, 9400, r + 420 * wn(x, z, 900, 86) + 120 * n); g.surfW = e > 0 ? mix(1, drift(x, z, r), e) : 1; }
  if (gone && r < 3400 && r > 330) { /* 抛出来的碎石一道道往外射：近处把地面全盖住，越远越断断续续，边上散开 */
    const a = atan2(z, x) + .11 * wn(x, z, 640, 70) + .035 * wn(x, z, 150, 71), ray = noise2(cos(a) * 11, sin(a) * 11, 64) + .5 * noise2(cos(a) * 29, sin(a) * 29, 65) + .22 * n + .3 * n2 + .35 * fine, near = smooth(1050, 400, r + 110 * n + 60 * n2), k = near + smooth(.12, .6, ray) * smooth(3400, 600, r) * clamp(.9 + 1.1 * wn(x, z, 420, 72));
    if (k > .3) g.surf = k > .95 + .5 * n2 + .5 * fine + .3 * n ? Surf.Rock : n2 + .5 * fine > .08 ? Surf.Dirt : Surf.Gravel; }
}
/** 山环外面还盖着沙的地方，0–1：迎风的西北面堆得多，河堤脚下一条，翻开的地基一片，别处零零散散；别的地方露出戈壁本来的样子 */
const drift = (x: number, z: number, r: number): number => { const o = r - DR + 260 * wn(x, z, 1900, 83), left = damLeft(atan2(z, x)), up = smooth(-.05, .9, (-x - z) / (r * 1.414)), foot = exp(-((o / 520) ** 2)), k = max(1.25 * up * smooth(14800, 9400, r) - .62, .95 * foot * (left ? .72 + .28 * up : .42 + .3 * up) - .4, -.6) + .6 * wn(x, z, 4300, 80) + .5 * wn(x, z, 1500, 81) + .34 * wn(x, z, 520, 82) + .2 * wn(x, z, 170, 84) + .1 * wn(x, z, 45, 85); return smooth(-.05, .17, k); };
/** 场地自己的地面按军团占着的时候算（隘口通着，路能走）；没来以前和核爆以后用补丁换掉 */
export const eras: TerrainPatch = { id: 'scenes:shiluo-eras', siteKey: SITE, bounds: [-9950, -9950, 9950, 9950], order: 1, changesAt: [T.dig, T.blast], apply(x, z, ch, g) { if (ch >= T.dig && ch < T.blast) return; const r = hypot(x, z); if (r > 9900 || ch < T.dig && r > 260 && boxD(CAMP, x, z) > 320 && boxD(STRIP, x, z) > 420) return; ground(x, z, g, ch < T.dig ? 1 : ch); } };
export { clamp, mix, smooth, wn };
