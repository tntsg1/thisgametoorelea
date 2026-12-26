// 比斯特镇（486–959）：2 号绿洲外面的边陲要塞，后来成了联盟的飞地。坐标 ll:91.4,40.7，米，x 向东、z 向南。
// 写到的：威兰特人帮着修的要塞，几道混凝土三角桩像河一样绕着镇子，后面是碉堡；镇中央有防空阵地、物流中心、机场；东北角是军营；没有老百姓（486）。东南角的防线被炮火打坏，旗子从最高处降下来（488）。联盟改成进攻要塞：五公里宽的正面放一百多门 155 毫米炮，东边修机场，再修公路（489）。
// 西门外接收八万战俘（493、494）；三万多人留下来，加上工程师家属约四万人，编成四个建设兵团自己盖房，新镇的中心放在机场东边，留出商业区和工业区，企业帮着回收水泥残骸、修路（501）。信号塔（515）；从最近的河堤铺水管（516）；铁路（616 还在修，730 已经通车）；五万克隆人在这里上车（730）；军火封存在仓库（806）；越来越多人搬来（836）；从这里往凯旋城修铁路（952）。
// 推测：所有尺寸；要塞是顺着跑道的圆角长方形；新镇的四片房子是回收混凝土浇的筒形拱顶排屋；各片的排法和门的颜色；工厂的种类；通车的章号。
import { clamp, hash3, mix, rng, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { distLine, inside, sdPoly, type Box, type P } from '../../poly.ts';
import { boxD, rect } from '../luotuo/plan.ts';
import { dem } from './dem.ts';

export const { PI, cos, sin, hypot, abs, max, min, round, floor, atan2, ceil, sqrt } = Math;
export { boxD, clamp, hash3, mix, rect, rng, smooth, wn, distLine, inside, sdPoly, dem };
export type { Box, P };
export const SITE = 'll:91.4,40.7';
/** 被打下来、改造、战俘来了、停战定居、水管、盖满四片、通火车（推测）、光荣军上车、军火封存、搬来的人更多、往西修铁路 */
export const T = { fall: 488, base: 489, pow: 493, town: 501, water: 516, full: 551, rail: 640, glory: 730, after: 732, hold: 806, open: 814, boom: 836, west: 959 } as const;
export const BOX: [number, number, number, number] = [-3300, -3000, 5300, 2900];

// ───────── 要塞 ─────────
export const FORT = { a: 860, b: 560, r: 260 } as const;
export const fortD = (x: number, z: number): number => { const p = abs(x) - (FORT.a - FORT.r), q = abs(z) - (FORT.b - FORT.r); return hypot(max(p, 0), max(q, 0)) + min(max(p, q), 0) - FORT.r; };
/** 围墙一圈的长度；s 从北边左端起，顺时针 */ const A = 2 * (FORT.a - FORT.r), B = 2 * (FORT.b - FORT.r), Q = PI / 2 * FORT.r; export const LOOP = 2 * (A + B) + 4 * Q;
/** 围墙上一点：位置、朝外的法线角度 */
export function wallAt(s: number): { x: number; z: number; n: number } {
  let u = ((s % LOOP) + LOOP) % LOOP; const a = A / 2, b = B / 2, R = FORT.r, side: [number, number, number, number, number, number][] = [[-a, -b - R, 1, 0, A, -PI / 2], [a + R, -b, 0, 1, B, 0], [a, b + R, -1, 0, A, PI / 2], [-a - R, b, 0, -1, B, PI]], cor: P[] = [[a, -b], [a, b], [-a, b], [-a, -b]];
  for (let i = 0; i < 4; i++) { const [x, z, dx, dz, L, n] = side[i]; if (u < L) return { x: x + dx * u, z: z + dz * u, n }; u -= L; if (u < Q) { const g = n + u / R; return { x: cor[i][0] + cos(g) * R, z: cor[i][1] + sin(g) * R, n: g }; } u -= Q; } return wallAt(0);
}
/** 三道三角桩：离墙多远、左右摆多少、几排 */ export const BANDS = [{ d: 74, k: 9, n: 4 }, { d: 152, k: 24, n: 5 }, { d: 256, k: 42, n: 5 }] as const;
export const bandAt = (i: number, s: number): { x: number; z: number; n: number } => { const w = wallAt(s), b = BANDS[i], d = b.d + b.k * (sin(s / LOOP * 2 * PI * (9 + i * 2) + i * 2.1) * .6 + wn(w.x, w.z, 260, 31 + i) * 1.1); return { x: w.x + cos(w.n) * d, z: w.z + sin(w.n) * d, n: w.n }; };
export const EASTG: P = [860, 60], WESTG: P = [-860, 0];
/** 东南角被炮火打坏的一段（488） */ export const HIT = (x: number, z: number): number => hypot(x - 800, z - 480);

// ───────── 路 ─────────
/** 打仗以前往东的土路 */ export const OLDE: P[] = [[860, 60], [1500, 90], [2600, 210], [4000, 520], [5700, 960]];
/** 从 3 号绿洲来的公路（489 起修） */ export const HWY: P[] = [[5700, 1040], [4700, 960], [4100, 905], [3600, 888], [2900, 886], [2200, 886], [1880, 884], [1640, 850], [1450, 700], [1340, 420], [1200, 170], [1020, 74], [860, 60]];
export const WEST: P[] = [[-860, 0], [-1500, 20], [-2400, -40], [-3700, 70]];
export const AIR = { x: 1760, z0: -1050, z1: 750, hw: 23 } as const;
/** 从蜜獾城来的长途铁路停在东北角 (5227, −2446)，从那里接进来，绕过东边几片房子，在 (4641, 955) 和公路平交 */ export const RAIL: P[] = [[5290, -2447], [5227, -2446], [5080, -2430], [4960, -2370], [4870, -2270], [4818, -2140], [4800, -1990], [4800, -1300], [4800, -300], [4800, 636], [4790, 725], [4762, 806], [4720, 877], [4668, 936], [4604, 980], [4532, 1012], [4460, 1030], [4390, 1036], [3400, 1036], [2150, 1036]]; export const CROSS: P = [4641, 955];
/** 往凯旋城去的新线（952 谈定，959 起画出来） */ export const RAILW: P[] = [[2150, 1036], [1700, 1058], [1200, 1120], [400, 1190], [-1200, 1250], [-3700, 1330]];
export const PIPE: P[] = [[-3700, -1560], [-1700, -1430], [-200, -1240], [900, -1240], [1500, -1250], [1920, -1190], [2064, -1080]];
export const railD = (x: number, z: number): number => distLine(RAIL, x, z);
export const roadD = (x: number, z: number): number => min(distLine(HWY, x, z) - 9, distLine(WEST, x, z) - 7);

// ───────── 新镇 ─────────
/** 中心广场 */ export const HUB: P = [2900, 0]; export const PLAZA = 78;
export type Style = 'line' | 'pair' | 'chev' | 'arc' | 'pin' | 'two' | 'court' | 'fan';
export interface Quarter { id: number; b: [number, number, number, number]; style: Style; from: number; door: number }
/** 四个建设兵团各一片，后来又添了四片 */
export const QUARTERS: Quarter[] = [
  { id: 1, b: [2080, -600, 2790, -76], style: 'line', from: T.town, door: 0 }, { id: 2, b: [3010, -600, 3720, -76], style: 'pair', from: T.town, door: 1 }, { id: 3, b: [3010, 76, 3720, 600], style: 'chev', from: T.town, door: 2 }, { id: 4, b: [2080, 76, 2790, 600], style: 'arc', from: T.town, door: 3 },
  { id: 5, b: [3800, -600, 4540, -40], style: 'pin', from: T.rail, door: 4 }, { id: 6, b: [2260, -1210, 2790, -672], style: 'court', from: T.rail, door: 5 }, { id: 7, b: [3800, 60, 4540, 700], style: 'two', from: T.boom, door: 6 }, { id: 8, b: [3010, -1210, 3720, -672], style: 'fan', from: T.boom, door: 7 }];
/** 大街：中线、半宽、从哪章起 */
export const STREETS: { p: P[]; hw: number; from: number; shop?: boolean }[] = [
  { p: [[1890, 0], [2822, 0]], hw: 13, from: T.town, shop: true }, { p: [[2978, 0], [3760, 0]], hw: 13, from: T.town, shop: true }, { p: [[3760, 0], [4600, 10]], hw: 11, from: T.rail, shop: true }, { p: [[2900, -78], [2900, -636]], hw: 11, from: T.town }, { p: [[2900, -636], [2900, -1240]], hw: 11, from: T.rail }, { p: [[2900, 78], [2900, 876]], hw: 12, from: T.town, shop: true },
  { p: [[2040, -636], [3760, -636]], hw: 7, from: T.water }, { p: [[2040, 626], [3760, 626]], hw: 7, from: T.water }, { p: [[2040, -640], [2040, 876]], hw: 7, from: T.town }, { p: [[3760, -640], [3760, 880]], hw: 7, from: T.water }, { p: [[3760, -636], [4580, -636], [4600, 730], [3760, 730]], hw: 7, from: T.rail }, { p: [[2220, -640], [2220, -1240], [3760, -1240], [3760, -640]], hw: 7, from: T.rail },
  { p: [[2100, 886], [2060, 1090], [2060, 2010], [4080, 2010], [4080, 1130]], hw: 7, from: T.town }, { p: [[2560, 1090], [2560, 2010]], hw: 6, from: T.full }, { p: [[3120, 1080], [3120, 2010]], hw: 6, from: T.full }, { p: [[3640, 1090], [3640, 2010]], hw: 6, from: T.rail }];
export const WORKS = rect(2050, 1090, 4090, 2020), STATION: P = [2900, 984], WATER: P = [2150, -1010], DEPOT = rect(2080, 1062, 2540, 1300);
/** 一排房子：中心、朝向、半长；two 是两层；st 是第几章盖好 */
export interface Row { x: number; z: number; g: number; a: number; two: boolean; from: number; seed: number; q: number }
/** 每片中间留给食堂、澡堂、学校和水塔的空地 */ export const CORE = (q: Quarter): { c: P; a: number; b: number } => ({ c: [(q.b[0] + q.b[2]) / 2, (q.b[1] + q.b[3]) / 2], a: 62, b: 44 });
let ROWS: Row[] | undefined; export const drop = (): void => { ROWS = undefined; };
export function rows(): Row[] {
  if (ROWS) return ROWS; const o: Row[] = [];
  for (const q of QUARTERS) {
    const [x0, z0, x1, z1] = q.b, C = CORE(q), cx = C.c[0], cz = C.c[1], list: Row[] = []; let id = q.id * 1000;
    const put = (x: number, z: number, g: number, a: number, two = false): void => { const c = cos(g), s = sin(g), h = 4.2, ex = abs(c) * a + abs(s) * h, ez = abs(s) * a + abs(c) * h; id++; if (x - ex < x0 + 2 || x + ex > x1 - 2 || z - ez < z0 + 2 || z + ez > z1 - 2) return; if (abs(x - cx) < C.a + ex && abs(z - cz) < C.b + ez) return; if (abs(x - cx) < 6 + ex || abs(z - cz) < 6 + ez) { /* 片区里的十字小街 */ if (abs(x - cx) < 6 + ex && abs(c) > .3 && ex > 9 || abs(z - cz) < 6 + ez) return; } if (hash3(id, q.id, 5) < .025) return; list.push({ x, z, g, a, two, from: q.from, seed: id * 7919 % 4093, q: q.id }); };
    if (q.style === 'line') for (let i = 0; i < 12; i++) for (let j = 0; j < 27; j++) put(x0 + 32 + i * 59, z0 + 9 + j * 19.5, PI, 25.5);
    else if (q.style === 'pair') for (let i = 0; i < 19; i++) for (let j = 0; j < 10; j++) for (const f of [-1, 1]) put(x0 + 22 + i * 37.5 + f * 10.6, z0 + 28 + j * 54, f * PI / 2, 23);
    else if (q.style === 'chev') for (let i = 0; i < 14; i++) for (let j = -1; j < 28; j++) put(x0 + 28 + i * 50.5, z0 + 12 + j * 20.5, PI + (i % 2 ? .44 : -.44), 23);
    else if (q.style === 'arc') for (let k = 0; k < 24; k++) { const R = 74 + k * 19.6, n = floor(2 * PI * R / 41); for (let i = 0; i < n; i++) { const t = (i + (k % 2) * .5) / n * 2 * PI; put(cx + cos(t) * R, cz + sin(t) * R, t + PI / 2, 17.6); } }
    else if (q.style === 'pin') for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) { const x = x0 + 34 + i * 62, z = z0 + 33 + j * 62; for (let k = 0; k < 4; k++) { const t = k * PI / 2; put(x + cos(t) * 21 + cos(t + PI / 2) * 6.5, z + sin(t) * 21 + sin(t + PI / 2) * 6.5, t + PI / 2, 17.5); } }
    else if (q.style === 'court') for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = x0 + 34 + i * 66, z = z0 + 34 + j * 67; for (let k = 0; k < 4; k++) { const t = k * PI / 2; put(x + cos(t) * 24, z + sin(t) * 24, t + PI / 2, 15.5, k === 0); } }
    else if (q.style === 'two') for (let i = 0; i < 11; i++) for (let j = 0; j < 25; j++) put(x0 + 36 + i * 67, z0 + 13 + j * 26, PI + .1 * sin(i * 1.3), 28, true);
    else for (let k = 0; k < 30; k++) { const R = 60 + k * 21, n = floor(1.9 * R / 48); for (let i = 0; i < n; i++) { const t = PI + .32 + (i + .5) / n * (PI - .64); put(cx + cos(t) * R, z1 + 20 + sin(t) * R, t + PI / 2, 20, (k + i) % 3 === 0); } }
    /* 从靠中心广场的一头往外盖 */ if (q.from === T.town) { const d = (r: Row) => hypot(r.x - HUB[0], r.z - HUB[1]) + 60 * hash3(r.seed, 3, 9), L = list.slice().sort((a, b) => d(a) - d(b)); L.forEach((r, i) => { r.from = i < L.length * .26 ? T.town : i < L.length * .62 ? T.water : T.full; }); } o.push(...list);
  }
  return ROWS = o;
}
/** 街两边的铺子：两三层的平顶楼，前面有廊子 */
export interface Shop { x: number; z: number; g: number; a: number; b: number; fl: number; from: number; seed: number }
export function shops(): Shop[] { const o: Shop[] = []; let id = 0; for (const s of STREETS) { if (!s.shop) continue; const [a, b] = [s.p[0], s.p[s.p.length - 1]], L = hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (const f of [-1, 1]) for (let d = 14; d < L - 12;) { const h = hash3(++id, 7, 11), w = 8 + floor(h * 4) * 2.2, dep = 9 + hash3(id, 8, 11) * 5, t = d + w, x = a[0] + ux * t - uz * f * (s.hw + 3.4 + dep), z = a[1] + uz * t + ux * f * (s.hw + 3.4 + dep); d += w * 2 + (id % 5 === 0 ? 9 : 1.2); if (abs(t - L / 2) < 13 && L > 600 || QUARTERS.some(q => boxD(rect(...q.b), x, z) < 0 && false) || hash3(id, 9, 11) < .06) continue; const k = hash3(id, 10, 11); o.push({ x, z, g: atan2(uz, ux) + (f < 0 ? PI : 0), a: w - .3, b: dep, fl: 2 + (k > .55 ? 1 : 0) + (k > .9 ? 1 : 0), from: s.from > T.town ? s.from : k < .3 ? T.town : k < .7 ? T.water : T.full, seed: id * 31 % 4093 }); } } return o; }
/** 工程师和家属住的板楼：公路北边两排 */
export const SLABS: { x: number; z: number; a: number; fl: number; from: number; seed: number }[] = Array.from({ length: 30 }, (_, i) => { const c = i % 15, r = floor(i / 15), x = 2110 + c * 112; return { x, z: 690 + r * 66 + (r ? 0 : 0), a: 38, fl: 4 + (i * 7 % 5 > 2 ? 1 : 0), from: i % 15 < 9 ? T.water : T.full, seed: i * 13 + 5 }; }).filter(s => abs(s.x - 2900) > 62 && s.x < 3700);

// ───────── 高低 ─────────
/** 磨平以后的天然地面 */ const soft = (x: number, z: number): number => { const k = 210; return (dem(x, z) * 2 + dem(x - k, z) + dem(x + k, z) + dem(x, z - k) + dem(x, z + k) + dem(x - k, z - k) + dem(x + k, z + k) + dem(x - k, z + k) + dem(x + k, z - k)) / 10; };
const PADS: [(x: number, z: number) => number, number, number][] = [[fortD, 799.4, 330], [(x, z) => boxD(rect(1400, -1190, 1950, 860), x, z), 821, 270], [(x, z) => boxD(rect(2060, 1000, 4090, 2030), x, z), 846.4, 330], [(x, z) => boxD(rect(2080, -1090, 2220, -930), x, z), 822.5, 60], [(x, z) => boxD(rect(2820, -80, 2980, 80), x, z), 832, 50]];
export function plain(x: number, z: number): number {
  const town = 1 - smooth(0, 500, boxD(rect(1300, -1300, 4650, 2050), x, z)), fort = 1 - smooth(300, 900, fortD(x, z)); let h = mix(dem(x, z), soft(x, z), max(town, fort)) + .5 * wn(x, z, 210, 41) * (1 - town) + .12 * wn(x, z, 40, 42), w = 0, v = 0;
  for (const [d, y, r] of PADS) { const q = d(x, z); if (q < r) { const k = 1 - smooth(0, r, q); w += k; v += k * k * y; h += 0; } } if (w > 0) { let s = 0; for (const [d, , r] of PADS) { const q = d(x, z); if (q < r) { const k = 1 - smooth(0, r, q); s += k * k; } } h = mix(h, v / s, min(1, w)); } return h;
}
/** 顺着线路取一条平顺的坡：每二十米一点，前后平均 */
export function grade(p: P[], step = 25, win = 18): [number, number, number][] { const o: P[] = []; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = i > 1 ? 1 : 0; k <= n; k++) o.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); } const h = o.map(q => plain(q[0], q[1])); return o.map((q, i) => { let s = 0, n = 0; for (let k = -win; k <= win; k++) { const j = i + k; if (j >= 0 && j < h.length) { s += h[j]; n++; } } return [q[0], q[1], s / n]; }); }
