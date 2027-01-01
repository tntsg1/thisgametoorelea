// 珊瑚城一带的海床，和镜头可以下潜的范围。书里珊瑚城在水下两三百米（688），发电站残骸在一百多米（685），浅水区最深不过四百米；
// 真实地形这里是一千六百到两千米深的海盆，所以抬起一块沉在水下的台地，四周落回真实的深海。范围、坡度和峡谷的位置是推测。
// 纯函数，主线程和 Worker 算出来一样。坐标用公里：原点 112.0, 6.7，x 向东，y 向北。
import { D2R, llToDir } from './geo.ts';
import { clamp, G, gnoise3, smooth } from './noise.ts';

export const DIVE = { lon: 112, lat: 6.7, /** 公里，这么远以内可以一直降到海床 */ r: 50, /** 到这么远收完，再往外镜头停在海面 */ r1: 60 };
const KY = 6371 * D2R, KX = KY * Math.cos(DIVE.lat * D2R), C = llToDir(DIVE.lon, DIVE.lat);
export const seaKm = (lon: number, lat: number): [number, number] => [(lon - DIVE.lon) * KX, (lat - DIVE.lat) * KY];
/** 第二处能下潜的地方：环形岛西北的海底火山带和雷区，薯条港到环形岛的淡水管道从中间穿过去（719）。坐标用公里：原点在这里，x 向东，y 向北 */
export const RIFT = { lon: 105.72, lat: 3.226, r: 12, r1: 16 };
const RX = KY * Math.cos(RIFT.lat * D2R), RC = llToDir(RIFT.lon, RIFT.lat);
/** 第三处：薯条港南边海峡里的洋流发电站（717），水深五十来米，只开电站四周这一小块。公里 */
export const STRAIT = { lon: 103.877, lat: 1.2067, r: 2, r1: 3.4 };
const SC = llToDir(STRAIT.lon, STRAIT.lat);
/** 是不是在火山带那一片：海床是黑的火山渣，三百米深没有光，不长海藻林 */
export const barren = (d: ArrayLike<number>): boolean => Math.hypot(d[0] - RC[0], d[1] - RC[1], d[2] - RC[2]) * 6371 < 40;
/** 这个方向上镜头能往下走多少：1 直到海床，0 停在海面。交界的十公里里像一段看不见的坡，镜头贴着底开出去会被慢慢托回海面 */
export function dive(d: ArrayLike<number>): number {
  const x = d[0] - C[0], y = d[1] - C[1], z = d[2] - C[2], q = Math.sqrt(x * x + y * y + z * z) * 6371; if (q < DIVE.r1) return 1 - smooth(DIVE.r, DIVE.r1, q); if (q > 1.3e3) return 0;
  const p = Math.hypot(d[0] - RC[0], d[1] - RC[1], d[2] - RC[2]) * 6371; if (p < RIFT.r1) return 1 - smooth(RIFT.r, RIFT.r1, p);
  const t = Math.hypot(d[0] - SC[0], d[1] - SC[1], d[2] - SC[2]) * 6371; return t >= STRAIT.r1 ? 0 : 1 - smooth(STRAIT.r, STRAIT.r1, t);
}

/** 给别的场景留的平地：x、y 中心，r0 以内是平的，r1 处接回四周，h 海拔（米） */
export interface Pad { id: string; x: number; y: number; r0: number; r1: number; h: number }
const at = (lon: number, lat: number) => { const [x, y] = seaKm(lon, lat); return { x, y }; };
export const PADS: readonly Pad[] = [
  { id: 'shanhu', ...at(112, 6.6), r0: 1.5, r1: 3.2, h: -252 }, // 珊瑚城和 70 号避难所主入口
  { id: 'tianting', ...at(112.043, 6.585), r0: .55, r1: 1.7, h: -286 }, // 天庭号残骸，城外五公里，砸出来的浅坑
  { id: 'yangliu', ...at(112.02, 6.96), r0: 2.3, r1: 5, h: -128 }, // 洋流发电站残骸，城北四十公里
  { id: 'yanjiu', ...at(112.055, 6.521), r0: .35, r1: .9, h: -600 }, // 海底研究站，城东南十公里，台地外面的陡坡上
];
/** 海底峡谷：从城西南三公里起，往西南切到台地边上。备用入口的洞在第二段的北壁里。x、y 公里，w 谷底半宽，h 谷底海拔 */
export const CANYON: readonly { x: number; y: number; w: number; h: number }[] = [
  { ...at(111.9745, 6.5885), w: .05, h: -300 }, { ...at(111.9665, 6.578), w: .13, h: -412 }, { ...at(111.9605, 6.5645), w: .17, h: -466 }, { ...at(111.9475, 6.5535), w: .19, h: -505 }, { ...at(111.9395, 6.5385), w: .24, h: -560 }, { ...at(111.922, 6.521), w: .36, h: -690 }, { ...at(111.898, 6.492), w: .6, h: -900 }, { ...at(111.872, 6.468), w: .9, h: -1330 }, { ...at(111.835, 6.45), w: 1.3, h: -1950 },
];
/** 浅滩：台地上长到接近海面的礁石，白天阳光照得到底。h 滩顶海拔 */
const SHOALS: readonly { x: number; y: number; r: number; h: number; s: number }[] = [
  { ...at(112.062, 6.662), r: 1.5, h: -13, s: 3 }, { ...at(111.925, 6.745), r: 2.3, h: -19, s: 5 }, { ...at(112.10, 6.83), r: 1.8, h: -16, s: 8 }, { ...at(111.955, 6.655), r: .7, h: -58, s: 13 }, { ...at(111.90, 6.90), r: 1.2, h: -34, s: 21 },
];
/** 台地的轮廓，公里 */
const RIM: readonly (readonly [number, number])[] = [[-4, -19], [4, -21], [11, -19.5], [16, -13], [17, -4], [15, 5], [17.5, 13], [15, 22], [11, 33], [4, 39], [-5, 38], [-11, 31], [-14.5, 21], [-13, 12], [-17, 4], [-16, -6], [-11, -14.5]];
const n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
/** 到台地边缘多少公里，里面为负 */
function rim(x: number, y: number): number {
  let d = 1e18, s = 1; for (let i = 0, j = RIM.length - 1; i < RIM.length; j = i++) { const [ax, ay] = RIM[i], [bx, by] = RIM[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); d = Math.min(d, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2); if (ay > y !== by > y && x < ex * (y - ay) / ey + ax) s = -s; }
  return Math.sqrt(d) * s;
}
/** 到峡谷中线多少公里，那里的谷底半宽和海拔 */ const CY = { d: 9, w: 0, h: 0, s: 0 };
function canyon(x: number, y: number): void {
  let b = 1e9; CY.d = 9; for (let i = 0, l = 0; i + 1 < CANYON.length; i++) { const p = CANYON[i], q = CANYON[i + 1], ex = q.x - p.x, ey = q.y - p.y, L = ex * ex + ey * ey, t = clamp(((x - p.x) * ex + (y - p.y) * ey) / L), dx = x - p.x - ex * t, dy = y - p.y - ey * t, d = dx * dx + dy * dy; if (d < b) { b = d; CY.w = p.w + (q.w - p.w) * t; CY.h = p.h + (q.h - p.h) * t; CY.s = l + t * Math.sqrt(L); } l += Math.sqrt(L); }
  CY.d = Math.sqrt(b);
}
const smax = (a: number, b: number, k: number): number => { const h = clamp(.5 + (a - b) / (2 * k)); return b + (a - b) * h + k * h * (1 - h); };

/** 海床一处的样子：w 占多少（0 用真实水深），h 海拔（米），rock 礁石的程度 0–1，flat 场地的程度 0–1 */
export const AB = { w: 0, h: 0, rock: 0, flat: 0 };
/** 算这一处的海床，写进 AB。raw 真实海拔，detail 能表现的最小波长（米） */
export function abyss(lon: number, lat: number, raw: number, detail: number): boolean {
  if (lon < 111.4 || lon > 112.6 || lat < 6.1 || lat > 7.3 || raw > -30) return lon > 105.4 && lon < 106.04 && lat > 2.92 && lat < 3.53 && raw < -30 && trough((lon - RIFT.lon) * RX, (lat - RIFT.lat) * KY, raw, detail); const x = (lon - DIVE.lon) * KX, y = (lat - DIVE.lat) * KY, w = 1 - smooth(48, 58, Math.sqrt(x * x + y * y)); if (w <= 0) return false;
  const f = (wl: number) => smooth(detail, detail * 2, wl), n0 = n3(x / 9, y / 9, 3.3), n1 = n3(x / 3.1, y / 3.1, 8.7), n2 = n3(x / 19, y / 19, 6.1), e = rim(x + n1 * 1.1, y + n0 * 1.4) + 5.5 * n2 + 3.4 * n0 + 1.3 * n1; let r = 0;
  // 台顶：南深北浅。边上先缓后陡，陡坡上有往下冲的沟
  let h = -243 + 2.75 * clamp(y + 11, -8, 52) + 26 * n0 + 11 * n1; if (e > -1.5) { const o = e + 1.5, gul = .5 + .5 * n3(x / 1.4 + n1, y / 1.4, 5.5); h -= 34 * o * (1 + .3 * n1) + Math.min(1, o / 3) * (70 * o + 60 * gul * Math.min(o, 6)); r = smooth(.4, 3, o) * (.35 + .5 * gul); }
  let base = smax(h, raw, 60); if (raw > h) r *= .5;
  // 给场地留的平地
  let flat = 0, fh = 0; for (const p of PADS) { const q = Math.hypot(x - p.x, y - p.y); if (q < p.r1) { const k = 1 - smooth(p.r0, p.r1, q + n1 * .3 * (p.r1 - p.r0)); if (k > flat) { flat = k; fh = p.h; } } }
  if (flat > 0) { base += (fh - base) * flat; r *= 1 - flat; }
  // 浅滩：顶上平，四周是一级一级的陡坡
  for (const s of SHOALS) { const dx = x - s.x, dy = y - s.y; if (dx * dx + dy * dy > 36) continue; const a = Math.atan2(dy, dx), q = Math.hypot(dx, dy) / (1 + .24 * Math.sin(a * 2 + s.s) + .13 * Math.sin(a * 3 + s.s * 2.1)) + .34 * n1 + (detail < 900 ? .16 * n3(x / .7, y / .7, s.s) : 0) - s.r; if (q > 3) continue; const o = Math.max(0, q), t = s.h - 150 * o * smooth(0, .5, o) - 60 * o * o - 6 * smooth(-.35, 0, q); if (t > base - 40) { const b = smax(base, t, 14); r = Math.max(r, smooth(4, 60, b - base) * (.55 + .4 * smooth(-.3, .2, q))); base = b; } }
  // 峡谷：两壁很陡，壁脚有塌下来的石头坡
  canyon(x, y); if (CY.d < 1.6) { const wob = .05 * n3(x / .42, y / .42, 2.2) * f(420) + .02 * n3(x / .13, y / .13, 6.2) * f(130), d = CY.d + wob - CY.w; const wall = d < 0 ? CY.h + 14 * n3(x / .3, y / .3, 4.1) * f(300) : CY.h + Math.min(d, .05) * 700 + Math.max(0, Math.min(d - .05, .09)) * 2300 + Math.max(0, d - .14) * 900; if (wall < base + 20) { const b = -smax(-base, -wall, 8); r = Math.max(r * smooth(-.02, .02, d), smooth(4, 40, base - b) * smooth(-.03, .03, d)); base = b; flat *= 1 - smooth(5, 30, fh - b); } }
  // 礁石和石脊：一片一片的，几十米到几百米宽；平地上只留很矮的
  const k0 = (1 - flat * .94) * (1 - smooth(-620, -900, base) * .6); if (detail < 400) {
    const a = n3(x / .62, y / .62, 11.4), b = n3(x / .24 + a * .5, y / .24, 14.8), c = n3(x / .095 + b, y / .095, 21.4) * f(95), v = a * .75 + b * .55 + c * .22 + .35 * n1 - .20, u = smooth(0, .34, v); base += k0 * f(240) * (u * (7 + 9 * clamp(.5 + a)) + u * c * 5 + 2.2 * b); r = Math.max(r, smooth(-.03, .10, v) * .9 * f(240) * k0);
    if (detail < 60) { const c = n3(x / .046, y / .046, 17.1), d = n3(x / .017, y / .017, 19.6); base += (.25 + .75 * k0) * (c * (.5 + 2.6 * r) * f(46) + d * (.14 + .9 * r) * f(17)); }
  }
  if (base > -14) base = -smax(-base, 5, 4); // 礁石再高也不露出水面
  AB.w = w; AB.h = base; AB.rock = clamp(r); AB.flat = flat; return true;
}

/** 海底火山：x、y 公里，r 山脚半径，h 山顶海拔，c 火山口半径（公里），s 编号。书里只写“海底火山带”，几座、多高是推测 */
export const CONES: readonly { x: number; y: number; r: number; h: number; c: number; s: number }[] = [
  { x: -3.1, y: 2.5, r: 2.5, h: -118, c: .24, s: 1 }, { x: -.9, y: 5.2, r: 3.1, h: -72, c: .33, s: 2 }, { x: 2.6, y: 6.5, r: 2, h: -168, c: .16, s: 3 }, { x: -6.4, y: .2, r: 2.1, h: -156, c: .17, s: 4 }, { x: -9.6, y: -3.3, r: 2.7, h: -104, c: .27, s: 5 }, { x: 5.9, y: 9.1, r: 2.6, h: -96, c: .22, s: 6 }, { x: -.6, y: 1.55, r: .72, h: -232, c: .07, s: 7 }, { x: -4.6, y: -1.5, r: .8, h: -226, c: .08, s: 8 },
];
/** 淡水管道在这一段的走向（公里）：西南来，绕过火山脚，往东南去环形岛 */
export const PIPE: readonly (readonly [number, number])[] = [[-19, -17.6], [-13.4, -12.2], [-8.9, -8.4], [-5.6, -4.9], [-3.3, -2.3], [-1.3, -.7], [.8, -.25], [3.2, -.9], [6.7, -2.6], [11.2, -4.6], [15.6, -7], [21, -9.6]];
/** 离管道多少公里 */
export function pipeKm(x: number, y: number): number { let b = 1e9; for (let i = 0; i + 1 < PIPE.length; i++) { const p = PIPE[i], q = PIPE[i + 1], ex = q[0] - p[0], ey = q[1] - p[1], t = clamp(((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey)); b = Math.min(b, (x - p[0] - ex * t) ** 2 + (y - p[1] - ey * t) ** 2); } return Math.sqrt(b); }
/** 火山带这一片的海床，写进 AB：真实水深只有六七十米，书里管道在近三百米深（719），所以压低成一条不规则的海槽，往北东方向排着几座火山锥 */
export function trough(x: number, y: number, raw: number, detail: number): boolean {
  const n0 = n3(x / 8, y / 8, 31.3), n1 = n3(x / 2.7, y / 2.7, 38.7), n9 = n3(x / 17, y / 17, 29.1), u = (x + y) * .7071, v = (y - x) * .7071, /* 顺着火山带拉长 */ e0 = Math.hypot(u * .74, v * 1.08) + 4.4 * n9 + 2.2 * n0 + .9 * n1, w = 1 - smooth(18.4, 26, e0); if (w <= 0) return false; const f = (wl: number) => smooth(detail, detail * 2, wl);
  // 槽底：缓坡，西北高一点，边上抬起来
  const edge = smooth(9.5, 20, e0); let h = -292 + 14 * n0 + 7 * n1 + 3.4 * clamp(y / 6, -2, 2.4) + 120 * edge * edge, r = 0, flat = 1 - smooth(.012, .16, pipeKm(x, y) + .012 * n1);
  // 火山锥：上陡下缓，沟从山顶散下来；熔岩舌头伸到平地上
  for (const c of CONES) { const dx = x - c.x, dy = y - c.y, q0 = Math.hypot(dx, dy); if (q0 > c.r * 1.5) continue; const a = Math.atan2(dy + .22 * n3(x / .9, y / .9, 41.3), dx + .22 * n3(x / .9, y / .9, 42.7)), wob = 1 + .16 * Math.sin(a * 2 + c.s * 1.7) + .09 * Math.sin(a * 3 + c.s * 2.9) + .1 * n3(Math.cos(a) * 1.7 + c.s, Math.sin(a) * 1.7, 44.1) + .14 * n3(x / 1.1, y / 1.1, 43.3), q = q0 / (c.r * wob); if (q >= 1.35) continue; const H = c.h - (h - 8), e = Math.max(0, 1 - q), gul = Math.abs(.62 * n3(Math.cos(a) * 3.1 + c.s * 3, Math.sin(a) * 3.1 + q * 1.3, 47.3) + .5 * n3(x / .46 + n1, y / .46, 48.9)), k = c.c / c.r; let up = H * (e ** 1.75 * .92 + .08 * e); up *= 1 - .17 * (1 - Math.min(1, gul * 3)) * smooth(.02, .3, e) * smooth(0, .25, q);
    if (q < k * 1.7) { const t = q / k; up = Math.min(up, H * ((1 - k) ** 1.75 * .92 + .08 * (1 - k)) * (1 + .05 * n3(a * 1.3, c.s, 45.2))) - Math.min(70, c.c * 1000 * .3) * (1 - smooth(.15, 1.02, t)); } h += Math.max(0, up); const lava = smooth(.06, .4, n3(Math.cos(a) * 2.3 + c.s * 5, Math.sin(a) * 2.3 - q * .5, 49.7) + .55 * e) * smooth(1.32, .85, q); r = Math.max(r, lava * .9, .8 * smooth(.45, .75, e)); h += 5 * lava * smooth(1.32, .8, q) * (1 - e); }
  // 石脊和乱石
  const k0 = 1 - flat * .97; if (detail < 400) { const a = n3(x / .55, y / .55, 51.4), b = n3(x / .2 + a * .5, y / .2, 54.8), v = a * .7 + b * .55 + .3 * n1 - .3 + .5 * r, u = smooth(0, .4, v); h += k0 * f(200) * (u * 7 * (1 + .6 * b) + 1.6 * b); r = Math.max(r, smooth(0, .16, v) * .8 * f(200) * k0); if (detail < 60) { const c = n3(x / .044, y / .044, 57.1), d = n3(x / .016, y / .016, 59.6); h += (.12 + .88 * k0) * (c * (.4 + 2.8 * r) * f(44) + d * (.12 + 1.1 * r) * f(16)); } }
  AB.w = w; AB.h = Math.min(h, -14); AB.rock = clamp(r * k0); AB.flat = flat; return true;
}
/** 海底岩洞里排干了水、有空气的地方（70 号避难所备用入口的码头和空地，725）：场地坐标系里的范围（米）和水面、洞顶的海拔。镜头进到里面，画面按空气算 */
export const POCKET = { site: 'll:111.9662,6.5733', x: [1296, 1872], z: 104, y: [-382, -280] } as const;
/** 镜头在空气里的程度 0–1。p 是场地坐标系里的位置 */
export function pocket(p: ArrayLike<number>): number { const q = POCKET; return p[0] < q.x[0] || p[0] > q.x[1] || Math.abs(p[2]) > q.z || p[1] > q.y[1] ? 0 : Math.max(0, Math.min(1, (p[1] - q.y[0]) / .3)); }
