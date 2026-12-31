// 地面的唯一来源：真实高程 + 程序细节 + 场景 patch。Worker 建地块、主线程查询地面高度，走的都是这里。
// 改动任何常数都会让已经摆好的建筑悬空或被埋。确需改动要在进度里写明，通知场景组重新核对地基。
// 高程有三层：全球 4 角分、亚洲 1 角分、各省 12 角秒（world/province.ts 离线算好的山脊和谷网，清单是下面的 PROVINCES）。省里几百米以上的起伏由第三层给出，程序只补更细的。
import { DU, dunes } from './dunes.ts';
import { bogAt, sandAt } from './sands.ts';
import { CABLE, CB, crater, faceXY, furrow, onFace, standing, wasteAt } from './waste.ts';
import { fromBase, LEVEL, level, rise } from './anchor.ts';
import { fromZone, ZN, zoneFlat, zoneRise } from './zone.ts';
import type { Ground, TerrainPatch } from '../../contracts/world.ts';
import { AB, abyss } from './abyss.ts';
import { basin, open as plainAt } from './basin.ts';
import { D2R, R, site, type SiteFrame, type V3 } from './geo.ts';
import { clamp, G, gnoise3, ihash, mix, smooth } from './noise.ts';
import { ISLE_BOX, isleAt, IS, type Isle } from './isles.ts';
import { rainAt } from './rain.ts';
import { SHORES } from './shore.data.ts';
import { bankW, MAIN_WF, reach, RV, RV2, seaLevel, type Rivers } from './water.ts';
import { GATE, gate } from './gorge.ts';

/** 高程网格。w/h/lon/lat 描述整张图；data 可以只是其中一块裁剪（ox, oy 起，cw × ch 格）。 */
export interface HeightGrid { w: number; h: number; lon0: number; lon1: number; lat0: number; lat1: number; data: Int16Array; ox: number; oy: number; cw: number; ch: number; /** 起伏换算系数，首次取样时算好 */ rk?: number; /** 每个数代表多少米，默认 1 */ scale?: number }

/** 解开 tools/assets.py 写的 HGT1 文件 */
export const decodeHeights = async (buf: ArrayBuffer): Promise<HeightGrid> => (await decodePlanes(buf))[0];
/** 一个文件里可以有几层同样大小的网格：省级文件的第二层是湖面（world/write.ts） */
export async function decodePlanes(buf: ArrayBuffer): Promise<HeightGrid[]> {
  const dv = new DataView(buf), n = dv.getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  const s = new Blob([new Uint8Array(buf, 8 + n)]).stream().pipeThrough(new DecompressionStream('deflate'));
  const all = new Uint8Array(await new Response(s).arrayBuffer()), { w, h } = meta, N = w * h, out: HeightGrid[] = [];
  for (let k = 0; k < (meta.planes ?? 1); k++) { const data = new Int16Array(N), u = all.subarray(k * N * 2);
  if (meta.pred === 2) for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const d = u[i] | u[i + N] << 8; data[i] = d + (!y ? x ? data[i - 1] : 0 : !x ? data[i - w] : data[i - 1] + data[i - w] - data[i - w - 1]); }
  else for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const d = u[i] | u[i + N] << 8; data[i] = d + (x ? data[i - 1] : y ? data[i - w] : 0); }
  out.push({ w, h, lon0: meta.lon0, lon1: meta.lon1, lat0: meta.lat0, lat1: meta.lat1, data, ox: 0, oy: 0, cw: w, ch: h, scale: meta.scale }); }
  return out;
}
/** 按面积平均缩小一半（奇数边长也可以），范围不变 */
export function halve(g: HeightGrid): HeightGrid {
  const w = g.w >> 1, h = g.h >> 1, kx = g.w / w, ky = g.h / h, data = new Int16Array(w * h);
  for (let y = 0; y < h; y++) { const y0 = y * ky, y1 = y0 + ky; for (let x = 0; x < w; x++) { const x0 = x * kx, x1 = x0 + kx; let s = 0, t = 0;
    for (let j = y0 | 0; j < y1 - 1e-6 && j < g.h; j++) { const a = Math.min(j + 1, y1) - Math.max(j, y0); for (let i = x0 | 0; i < x1 - 1e-6 && i < g.w; i++) { const k = a * (Math.min(i + 1, x1) - Math.max(i, x0)); s += g.data[j * g.w + i] * k; t += k; } } data[y * w + x] = Math.round(s / t); } }
  return { ...g, w, h, data, ox: 0, oy: 0, cw: w, ch: h };
}
/** 分级缩小：第 0 级是原图。远处的地块用缩小后的，既不闪又省传输。 */
export const mipChain = (g: HeightGrid): HeightGrid[] => { const a = [g]; while (a.at(-1)!.w > 700) a.push(halve(a.at(-1)!)); return a; };
/** 湖面的分级缩小，级数和 mipChain 一样。湖面不能和旁边的 0 取平均：四格里过半是湖才算湖，取这些格子的平均 */
export const lakeChain = (g: HeightGrid): HeightGrid[] => { const a = [g]; while (a.at(-1)!.w > 700) { const p = a.at(-1)!, w = p.w >> 1, h = p.h >> 1, data = new Int16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, t = 0; for (const [i, j] of FOUR) { const v = p.data[(y * 2 + j) * p.w + x * 2 + i]; if (v) { s += v; t++; } } data[y * w + x] = t > 1 ? Math.round(s / t) : 0; } a.push({ ...p, w, h, data, cw: w, ch: h }); } return a; };
const FOUR = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;
const isWrap = (g: HeightGrid) => g.lon1 - g.lon0 >= 359.9;
/** 裁剪出经纬度范围内的一块（含双三次采样需要的边）。lon 可以越过 ±180°；整圈时传 lonA=-180, lonB=180。没有交集返回 undefined。 */
export function cropGrid(g: HeightGrid, lonA: number, lonB: number, latA: number, latB: number): HeightGrid | undefined {
  const sx = g.w / (g.lon1 - g.lon0), sy = g.h / (g.lat1 - g.lat0), wrap = isWrap(g);
  let x0 = Math.floor((lonA - g.lon0) * sx - .5) - 2, x1 = Math.floor((lonB - g.lon0) * sx - .5) + 3, y0 = Math.floor((g.lat1 - latB) * sy - .5) - 2, y1 = Math.floor((g.lat1 - latA) * sy - .5) + 3;
  y0 = Math.max(0, y0); y1 = Math.min(g.h - 1, y1); if (wrap) { if (x1 - x0 + 1 >= g.w) { x0 = 0; x1 = g.w - 1; } } else { x0 = Math.max(0, x0); x1 = Math.min(g.w - 1, x1); }
  if (x1 < x0 || y1 < y0) return; const cw = x1 - x0 + 1, ch = y1 - y0 + 1, data = new Int16Array(cw * ch);
  for (let y = 0; y < ch; y++) { const o = (y + y0) * g.w; if (x0 >= 0 && x1 < g.w) data.set(g.data.subarray(o + x0, o + x1 + 1), y * cw); else for (let x = 0; x < cw; x++) data[y * cw + x] = g.data[o + ((x + x0) % g.w + g.w) % g.w]; }
  return { ...g, data, ox: x0, oy: y0, cw, ch };
}

/** 双三次采样的输出：高度、东向与北向坡度（米/米）、局部起伏（约两公里范围内高差的标准差，已换算到 1852 米格距） */
const B = { h: 0, e: 0, n: 0, r: 0, /** 比周围高多少（米），谷底为负 */ c: 0 }, V = new Float64Array(16), WX = new Float64Array(12), WY = new Float64Array(12);
const weights = (t: number, W: Float64Array) => { // Catmull-Rom 权重、其导数、三次 B 样条权重
  const t2 = t * t, t3 = t2 * t, s = 1 - t; W[0] = .5 * (-t3 + 2 * t2 - t); W[1] = .5 * (3 * t3 - 5 * t2 + 2); W[2] = .5 * (-3 * t3 + 4 * t2 + t); W[3] = .5 * (t3 - t2);
  W[4] = .5 * (-3 * t2 + 4 * t - 1); W[5] = .5 * (9 * t2 - 10 * t); W[6] = .5 * (-9 * t2 + 8 * t + 1); W[7] = .5 * (3 * t2 - 2 * t);
  W[8] = s * s * s / 6; W[9] = (3 * t3 - 6 * t2 + 4) / 6; W[10] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6; W[11] = t3 / 6;
};
function sampleFull(g: HeightGrid, lon: number, lat: number): void {
  const { w, h, data, ox, oy, cw, ch } = g, wrap = isWrap(g), dx = (g.lon1 - g.lon0) / w, dy = (g.lat1 - g.lat0) / h;
  const fx = (lon - g.lon0) / dx - .5, fy = (g.lat1 - lat) / dy - .5, x = Math.floor(fx), y = Math.floor(fy); weights(fx - x, WX); weights(fy - y, WY);
  for (let j = 0; j < 4; j++) { let q = y - 1 + j; q = (q < 0 ? 0 : q >= h ? h - 1 : q) - oy; q = q < 0 ? 0 : q >= ch ? ch - 1 : q; for (let i = 0; i < 4; i++) { let p = x - 1 + i; if (wrap) { p = ((p - ox) % w + w) % w; if (p >= cw) p = p - cw < w - p ? cw - 1 : 0; } else { p = (p < 0 ? 0 : p >= w ? w - 1 : p) - ox; p = p < 0 ? 0 : p >= cw ? cw - 1 : p; } V[j * 4 + i] = data[q * cw + p]; } }
  let H = 0, X = 0, Y = 0, m = 0, m2 = 0; const c0 = V[5];
  for (let j = 0; j < 4; j++) { let a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < 4; i++) { const v = V[j * 4 + i], u = v - c0; a += v * WX[i]; b += v * WX[4 + i]; c += u * WX[8 + i]; d += u * u * WX[8 + i]; } H += a * WY[j]; X += b * WY[j]; Y += a * WY[4 + j]; m += c * WY[8 + j]; m2 += d * WY[8 + j]; }
  const my = dy * D2R * R, mx = dx * D2R * R * Math.max(.02, Math.cos(lat * D2R)); const k = g.scale ?? 1; B.h = H * k; B.e = X * k / mx; B.n = -Y * k / my; B.r = Math.sqrt(Math.max(0, m2 - m * m)) * k * (g.rk ??= Math.pow(1852 / my, .8)); B.c = (H - c0 - m) * k;
}
export function sampleGrid(g: HeightGrid, lon: number, lat: number): number { sampleFull(g, lon, lat); return B.h; }

interface Placed { p: TerrainPatch; f: SiteFrame; dir: V3; ang: number }
/** sample 写回的地面，比 Ground 多两个着色用的量 */
export interface GroundX extends Ground { /** 到最近一条省内支流岸边的距离（米，附近没有时 1e9）和它的水位。抬高谷坡的补丁要从岸边慢慢抬起，不然支流成了直壁槽 */ rd?: number; rl?: number; /** 到最近一条河（含干流）岸边的距离和水位 */ nd?: number; nl?: number; /** -1 沟底 … 1 山脊 */ ridge?: number; /** 局部起伏（米） */ relief?: number; /** 0 干燥的山脊 … .5 一般 … 1 湿润的谷底和河边 */ wet?: number; /** 这里的基准水面：海洋 0，里海 -28，干盆地为很大的负数 */ sea?: number; /** 这次取样的精细程度（米），给 patch 看：自建网格盖住地形的地方，远处的粗格子要多让出一些 */ detail?: number; /** 河水的流向和坡降，坡降为负表示这里没有河 */ flow?: { x: number; y: number; z: number; fall: number; /** 河面海拔。场景把水面改到别的高度时，这里就不再是河 */ lv: number; /** 半宽 */ hw: number; /** 到岸线的距离（米），负数在水里，远处的窄河已经加宽。场景改过地形的地方是 1e9 */ d: number } }
/** 省内一点实际取样的经纬度（Terrain.sample 第 1 步的扭曲）。场景里按真实坐标画的河，要这样换算以后写进河网，两边才接得上。k0 是扭曲的力度：有精细地形的省里减半，别处传 1 */
export function warpLL(dir: ArrayLike<number>, k0 = WARP_IN): [number, number] {
  const p = [dir[0] * R, dir[1] * R, dir[2] * R], w = [0, 0, 0]; for (let i = 0, wl = 5200, a = 520 * k0; i < 3; i++, wl *= .29, a *= .3) { const k = 1 / wl; gnoise3(p[0] * k + 31.7, p[1] * k + 11.3, p[2] * k - 7.9); w[0] += G.x * a; w[1] += G.y * a; w[2] += G.z * a; }
  const x = dir[0] + w[0] / R, y = dir[1] + w[1] / R, z = dir[2] + w[2] / R; return [Math.atan2(x, z) / D2R, Math.asin(y / Math.hypot(x, y, z)) / D2R];
}
/** 这一点的水面海拔，没有水时为 -1e9 */
export const waterTop = (g: GroundX): number => g.water > -1e8 ? g.water : g.h < (g.sea ?? 0) ? g.sea ?? 0 : -1e9;

// 冲沟：沿坡向排列的条纹，一级比一级细，并按上一级改过的坡向继续分叉。每个格点放一条相位随机的平面波，八个角平滑混合。
const TAU = Math.PI * 2, E = { c: 0, s: 0 }, PS = new Float64Array(5120), Q = { c: 0, s: 0 }; for (let i = 0; i < 5120; i++) PS[i] = Math.sin(i * TAU / 4096);
/** 查表加二阶修正的 sin/cos，误差约 1e-9，比 Math.sin 快数倍。t 以圈为单位。 */
function sincos(t: number): void { const x = t * 4096, i = Math.floor(x), d = (x - i) * (TAU / 4096), j = i & 4095, s = PS[j], c = PS[j + 1024]; Q.s = s + d * (c - .5 * d * s); Q.c = c - d * (s + .5 * d * c); }
function stripes(x: number, y: number, z: number, sx: number, sy: number, sz: number, k: number): void {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c);
  sincos((a * sx + b * sy + c * sz) * k); const c0 = Q.c, s0 = Q.s; sincos(sx * k); const cx = Q.c, qx = Q.s; sincos(sy * k); const cy = Q.c, qy = Q.s; sincos(sz * k); const cz = Q.c, qz = Q.s; let C = 0, S = 0;
  for (let r = 0; r < 2; r++) { const cr = r ? c0 * cz + s0 * qz : c0, sr = r ? s0 * cz - c0 * qz : s0, wr = r ? w : 1 - w; for (let q = 0; q < 2; q++) { const cq = q ? cr * cy + sr * qy : cr, sq = q ? sr * cy - cr * qy : sr, wq = wr * (q ? v : 1 - v); for (let p = 0; p < 2; p++) {
    const cp = p ? cq * cx + sq * qx : cq, sp = p ? sq * cx - cq * qx : sq, W = wq * (p ? u : 1 - u), h = ihash(X + p, Y + q, Z + r) & 4095, pc = PS[h + 1024], ps = PS[h]; C += W * (cp * pc - sp * ps); S += W * (sp * pc + cp * ps); } } }
  const l = Math.sqrt(C * C + S * S + .58) * .84; E.c = C / l; E.s = S / l; // 相邻走向互相抵消的地方要平缓地过去，除得太狠会在二三十米内翻面，长出上百米的陡壁
}

/** 岛的网格几十米一格，已经有了大的沟，这里只补细的两级 */ const IG = [1, 1, .55, .1, 0];
const PWN = [1, .92, .35], GRAVEL = 8, SAND = 7, GROVE = 3, MUD = 6, ROCK = 9, RUBBLE = 15, ASPHALT = 12, SEABED = 18; // PWN：省级高程已经包含的山体噪声比例；后面几个是 Surf 的编号（contracts 里是 const enum，Worker 之外直接写数）
export interface Box { lon0: number; lon1: number; lat0: number; lat1: number }
/** 有精细地形的省。范围、文件名和 world/province.ts 一致；除了锦川和它两头的海涯、河谷，彼此不重叠。keep：从启动起常驻内存，别的省镜头靠近了才加载（src/engine/provinces.ts） */
export interface Province extends Box { id: string; /** assets/earth 里的文件名，不带 .bin：高程、河网 */ height: string; streams: string; keep?: boolean }
export const PROVINCES: readonly Province[] = [
  { id: 'hegu', lon0: 103.2, lon1: 114.7, lat0: 29.1, lat1: 45.7, height: 'province', streams: 'streams', keep: true },
  { id: 'yunjian', lon0: 116.8, lon1: 123.6, lat0: 28.9, lat1: 37.7, height: 'yunjian', streams: 'yunjian_rivers' },
  { id: 'haiya', lon0: 104.8, lon1: 117.4, lat0: 20, lat1: 25.3, height: 'haiya', streams: 'haiya_rivers' },
  { id: 'jinchuan', lon0: 105.6, lon1: 110, lat0: 24.85, lat1: 29.55, height: 'jinchuan', streams: 'jinchuan_rivers' }, // 南边和海涯叠着 0.45 度，两份是同一次算出来的，叠着的地方一样；北边和河谷叠着 0.45 度，两份分开算的，按比例混合
  { id: 'yuema', lon0: 114.75, lon1: 116.75, lat0: 29.4, lat1: 32.6, height: 'yuema', streams: 'yuema_rivers' }, // 跃马行省中间一段，水坝城在里面
  { id: 'baiyue', lon0: 99, lon1: 107.6, lat0: -2.6, lat1: 6.6, height: 'baiyue', streams: 'baiyue_rivers' },
  { id: 'poluo', lon0: 72.3, lon1: 83.4, lat0: 15.6, lat1: 21.2, height: 'poluo', streams: 'poluo_rivers' }, // 婆罗行省中间一条，永流河全程在里面
  { id: 'mengma', lon0: 84.3, lon1: 89.8, lat0: 19, lat1: 26.4, height: 'mengma', streams: 'mengma_rivers' }, // 婆罗行省东北角，塔桑河在里面
  { id: 'tuofeng', lon0: 90.7, lon1: 94.1, lat0: 20, lat1: 24.6, height: 'tuofeng', streams: 'tuofeng_rivers' }, // 落霞行省南部，银月湾在里面
  { id: 'zhuobaer', lon0: 97.2, lon1: 102.3, lat0: 27, lat1: 32.4, height: 'zhuobaer', streams: 'zhuobaer_rivers' }, // 卓巴尔山脉、佩特拉、失落谷
  { id: 'zhuoxia', lon0: 92.2, lon1: 97.95, lat0: 24.15, lat1: 28, height: 'zhuoxia', streams: 'zhuoxia_rivers' }, // 卓巴尔河出山以后，南边接驼峰王国
];
/** 省内取样位置的扭曲是外面的 WARP_IN 倍，场景里复制了扭曲算法的地方（西洲的 river.ts）也用它。不管精细高程加载了没有，扭曲都按省的范围算 */
export const PV: Box = PROVINCES[0], WARP_IN = .5;
const inside = (p: Box, lon: number, lat: number): number => smooth(.03, .4, Math.min(lon - p.lon0, p.lon1 - lon, lat - p.lat0, p.lat1 - lat));
/** 两个省的边界挨着的窄条：两边的高程都淡到 0 了，大江还得接着画 */
const seam = (lon: number, lat: number): boolean => lat > 29.4 && lat < 32.6 && (lon > 114.65 && lon < 114.8 || lon > 116.7 && lon < 116.85);
/** 一处在哪个省里、多深：0 省外或省界上 – 1 省界以内约四十公里 */
export const depthIn = (lon: number, lat: number): number => { let k = 0; for (const p of PROVINCES) if (lon > p.lon0 && lon < p.lon1 && lat > p.lat0 && lat < p.lat1) k += inside(p, lon, lat); return k > 1 ? 1 : k; };
/** 各省河网文件的范围，比省界宽 .1 度。粗河道在里面（再缩 .13 度）让给精细河网，见 buildRivers 的 skip */
export const riverSpans = (list: readonly Box[] = PROVINCES): [number, number, number, number][] => list.map(p => [p.lon0 - .1, p.lon1 + .1, p.lat0 - .1, p.lat1 + .1]);
/** 一个省的精细数据：高程、谷地程度、湖面（当地基准水面的海拔，低于它的地方是湖；没有湖的地方是 0） */
export interface Fine { pv: HeightGrid; tp?: HeightGrid; lk?: HeightGrid }
/** 黄土高原的程度 0..1：沟壑更深更密，土质松软。范围与 world/province.ts 的 loess 一致，这里少一层扰动 */
export const loess = (lon: number, lat: number): number => smooth(34.8, 35.3, lat) * (1 - smooth(38.3 + (lon - 109) * .35, 39.3 + (lon - 109) * .35, lat)) * smooth(103.3, 104.5, lon) * (1 - smooth(111.5, 112.7, lon));
/** 石灰岩峰林的程度 0..1：海涯行省西北部，连到西边的省界；西南还有一小片。莱山市的城区和十峰山让出来 */
export const karst = (lon: number, lat: number): number => {
  if (lat < 21.9 || lat > 25.4 || lon < 104.6 || lon > 111.8) return 0; const x = (lon - 107.99) * 101.8, y = (lat - 23.565) * 111.2, a = smooth(23.3, 23.95, lat + .16 * Math.sin(lon * 5.1) + .07 * Math.sin(lon * 13.7 + 1)) * (1 - smooth(109.7, 110.7, lon - (lat - 23.6) * .75)), b = 1 - smooth(.45, 1, Math.hypot((lon - 107) / .8, (lat - 22.55) / .62));
  const v = Math.max(a, b); return v <= 0 ? 0 : v * (lat > 23.7 && lon > 107.1 && lon < 108.9 ? 1 - smooth(.03, .55, basin(lon, lat)) : 1) /* 锦川盆地是平原 */ * smooth(3.4, 7, Math.hypot(x, y)) * /* 十峰山是另一种石头的高山 */ smooth(5.5, 9, Math.hypot(x + .5, Math.max(0, 4 - y, y - 42)));
};
/** 峰林的一处：高出多少、东向和北向坡度、离峰心多近（1 峰顶） */ const KA = { h: 0, e: 0, n: 0, t: 0 };
/** 两种峰：山里的锥峰一座挨一座，中间是洼地；平地上的石峰零散立着，壁更陡。L 间距，r0、r1 峰脚半径，k0、k1 高和半径的比，s 种子 */
const PEAKS = [{ L: 640, r0: 215, r1: 175, k0: .46, k1: .46, s: 5 }, { L: 700, r0: 80, r1: 140, k0: .75, k1: .65, s: 71 }] as const;
/** m 山里的程度，dn 平地上石峰的疏密 */
function peaks(lon: number, lat: number, m: number, dn: number, detail: number): void {
  KA.h = KA.e = KA.n = KA.t = 0; const X = lon * D2R * R * .9135, Y = lat * D2R * R; let edge = 9;
  for (let c = 0; c < 2; c++) { const p = PEAKS[c], f = smooth(detail, detail * 2, p.L * .8) * (c ? 1 : m); if (f <= .01) continue; const i0 = Math.floor(X / p.L), j0 = Math.floor(Y / p.L);
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const q = ihash(i, j, p.s), q2 = ihash(i, j, p.s + 1), live = c ? smooth(-.10, .10, dn - (q & 1023) / 1023) : (q & 1023) < 70 ? 0 : 1; if (live <= 0) continue;
      const cx = (i + .5 + ((q >>> 10 & 1023) / 1023 - .5) * .76) * p.L, cy = (j + .5 + ((q >>> 20 & 1023) / 1023 - .5) * .76) * p.L, r = p.r0 + p.r1 * (q2 & 1023) / 1023, dx = X - cx, dy = Y - cy; if (dx * dx + dy * dy > r * r * 3.4) continue;
      const an = (q2 >>> 10 & 1023) / 163, ca = Math.cos(an), sa = Math.sin(an), st = 1 + .3 * (q2 >>> 20 & 1023) / 1023, u = (dx * ca + dy * sa) / (r * st), v = (-dx * sa + dy * ca) * st / r;
      if (edge > 8) { /* 峰脚的轮廓不圆：两层噪声把边推进推出 */ gnoise3(X / 330, Y / 330, 3.7); edge = .36 * G.v; if (detail < 60) { gnoise3(X / 88, Y / 88, 8.2); edge += .15 * G.v * smooth(60, 25, detail); } }
      const w = Math.sqrt(u * u + v * v + .012), o = w + edge * Math.min(1, w * 2), H = r * (p.k0 + p.k1 * ((q2 >>> 5 & 255) / 255)) * live * f, t = 1 - o; let h = 0, g = 0;
      if (c ? t > 0 : t > -.25) { if (c) { /* 陡壁、圆顶 */ const k = 1 - o * o; h = H * (.06 + k * (1.6 - .66 * k)); g = -2 * o * H * (1.6 - 1.32 * k); } else { /* 坡面近乎直的，脚下略微收缓 */ const k = t + .25; h = H * k * (.50 + .36 * k); g = -H * (.50 + .72 * k); } } else if (c && o < 1.7) { const e = (1.7 - o) / .7; h = H * .06 * e * e; g = -H * .171 * e; } else continue;
      const a = h - KA.h; if (a > -14) { const b = a > 14 ? 1 : .5 + a / 28; g /= r * w; const gu = g * u / st, gv = g * v * st, ge = gu * ca - gv * sa, gn = gu * sa + gv * ca; /* 两峰相接的鞍部是圆的 */ KA.h += (h - KA.h) * b + (a > 14 ? 0 : 14 * b * (1 - b) * Math.min(1, h / 14)); KA.e += (ge - KA.e) * b; KA.n += (gn - KA.n) * b; KA.t += (Math.max(0, t) * live - KA.t) * b; } } }
}
/** 热带海岸（海涯、百越）的开阔程度：0 溺谷内湾 – 1 对着外海的岬角和长滩；-1 不是海岸（world/shore.ts 从高程算出） */
const SV: Int8Array[] = [], shoreV = (n: number): Int8Array => { if (SV[n]) return SV[n]; const S = SHORES[n], A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-', o = new Int8Array(S.w * S.h).fill(-1); let p = 0; for (let i = 0; i < S.s.length; i += 2) { const v = A.indexOf(S.s[i]) - 1, k = A.indexOf(S.s[i + 1]) + 1; if (v >= 0) o.fill(v, p, p + k); p += k; } return SV[n] = o; };
export function openness(lon: number, lat: number): number {
  for (let n = 0; n < SHORES.length; n++) {
    const S = SHORES[n], x = (lon - S.lon0) * S.k, y = (lat - S.lat0) * S.k; if (x < 0 || y < 0 || x >= S.w - 1 || y >= S.h - 1) continue; const d = shoreV(n), i = x | 0, j = y | 0, u = x - i, v = y - j, a = j * S.w + i; let s = 0, w = 0;
    for (let k = 0; k < 4; k++) { const q = d[a + (k & 1) + (k >> 1) * S.w], e = (k & 1 ? u : 1 - u) * (k >> 1 ? v : 1 - v); if (q >= 0) { s += q * e; w += e; } } return w > .02 ? s / w / 15 : -1;
  } return -1;
}
/** 这一处热带雨林的程度：雨林里的河，树一直长到水边，露着的只有窄窄一条泥 */ let RN = 0; /** 这一处的经纬度，河道用 */ let QO = 0, QA = 0;
/** 海边的一处：高度、材质、材质的比例、植被 */ const SH = { h: 0, surf: 0, w: 0, veg: 1 };
/**
 * 热带海岸的断面。d 离岸线多远（岸上为正），h 原来的高度（离海面），op 开阔程度，rel 局部起伏，x、y 当地的米。返回 false 表示不用改。
 * 开阔的低岸是沙滩：浅水沙底、滩肩、草一舌一舌伸进来的矮沙丘；开阔的高岸是礁石岬角：海蚀崖、岸外的礁盘和孤石；内湾是红树林滩：淤泥、潮沟、成片的矮林。
 */
function strand(d: number, h: number, op: number, rel: number, x: number, y: number, detail: number, /** 岛上的沙滩有多宽（倍），0 表示大陆的岸 */ isle = 0): boolean {
  if (d > 420 || d < -520) return false; const fine = 1 - smooth(30, 120, detail); if (fine <= 0) return false;
  gnoise3(x / 2300, y / 2300, 41.3); const n0 = G.v; gnoise3(x / 610, y / 610, 23.9); const n1 = G.v, o = op + n0 * .25, hard = smooth(26, 60, rel + n0 * 46 + n1 * 22 + (o - .5) * 24) * smooth(.22, .42, o), mud = (1 - smooth(.22, .36, o + n1 * .05)) * (1 - hard), sand = (1 - mud) * (1 - hard);
  let T = 0, W = 0, su = 0, sw = 0, vg = 1; SH.surf = 0; SH.w = 0; SH.veg = 1;
  if (sand > .02) { // 滩宽三十到九十米；水边有一个个浅弯
    const wb = (34 + 60 * clamp(.5 + n1 * .9)) * (isle || 1), c = d + Math.sin((x * .8 + y * .6) / 31 + n1 * 9) * 1.6; gnoise3(x / 46, y / 46, 7.7); const n2 = G.v, dune = wb + 8 + n2 * 12, z = c < 0 ? Math.max(-9, c * .034 - .02) + .35 * smooth(-95, -60, c) * (1 - smooth(-60, -25, c)) : Math.min(2.1, c * .052 / Math.max(1, isle * .7)) + smooth(wb * .5, wb, c) * .5 + (1.2 + n2 * 1.6) * smooth(dune - 12, dune + 6, c) * (1 - smooth(dune + 10, dune + 60, c));
    const k = sand * (1 - smooth(wb + 40, wb + 190, d)) * (isle ? 1 - smooth(25, 110, -d) : 1 - smooth(110, 330, -d)); T += (isle && c < 0 ? Math.max(z, Math.min(h, -.25)) : z) * k; W += k; const q = sand * (1 - smooth(-6, 7, c - dune + n2 * 8)) * (isle ? smooth(-60, -20, d) : smooth(-200, -110, d)); if (q > sw) { su = SAND; sw = q; } vg = Math.min(vg, 1 - sand * (1 - smooth(wb * .75, wb * 1.25, c + n2 * 16)));
  }
  if (hard > .02) { // 海蚀崖四到十六米，崖脚乱石；岸外几十米内有礁盘和孤石
    gnoise3(x / 74, y / 74, 13.1); const n2 = G.v; gnoise3(x / 21, y / 21, 17.3); const n3 = G.v, e = d + n2 * 26 + n3 * 8, top = 4 + 12 * clamp(.5 + n1); let z = e < 0 ? Math.max(-14, e * .13) : Math.min(h * .4 + top, top * smooth(1, 13 + top * .5, e) + e * .10); if (e < 0) { const r = smooth(.10, .34, n3 + n2 * .5 - .1 * smooth(30, 110, -d)) * (1 - smooth(70, 150, -d)); z += r * (-z + .3 + 2.6 * Math.max(0, n3 + .1)); }
    const k = hard * (1 - smooth(16, 110, d)) * (isle ? 1 - smooth(20, 90, -d) : 1 - smooth(120, 300, -d)); if (isle && e < 0) z = Math.max(z, Math.min(h, -.25)); T += Math.max(z, d > 0 ? Math.min(z + 6, h * smooth(0, 60, d)) : -99) * k; W += k; const q = hard * (1 - smooth(8, 20, e + n3 * 14)) * smooth(-170, -90, d); if (q > sw) { su = ROCK; sw = q; } vg = Math.min(vg, 1 - hard * (1 - smooth(10, 26, e + n3 * 14)));
  }
  if (mud > .02) { // 滩面只比海面高几十厘米，向海的一半是光滩；潮沟弯弯曲曲，越往里越细
    gnoise3(x / 170 + n1 * 1.4, y / 170, 31.9); const n2 = G.v; gnoise3(x / 58, y / 58, 37.1); const n3 = G.v, out = 130 + 170 * clamp(.5 + n1), in_ = 120 + 90 * clamp(.5 - n1), a = smooth(-out - 90, -out, d), cr = Math.abs(n2 + n3 * .22), cw = .045 + .05 * smooth(60, -out, d), ck = 1 - smooth(cw * .5, cw * 1.3, cr), z0 = .16 + .5 * smooth(-out, 10, d) + n3 * .22, z = -2.4 * (1 - a) + z0 * a - ck * (1.5 + .3 * smooth(0, -out, d)) * a * (1 - smooth(in_ * .4, in_ * .8, d));
    const k = mud * (1 - smooth(in_, in_ + 110, d)) * smooth(-out - 160, -out - 60, d); T += z * k; W += k; const grove = smooth(-out * .62, -out * .42, d + n3 * 70) * (1 - ck) * (1 - smooth(in_ * .75, in_ * 1.05, d)); const q = mud * smooth(-out - 150, -out - 60, d) * (1 - smooth(in_ * .5, in_ * .95, d + n3 * 60)); if (q > sw) { su = grove > .5 ? GROVE : MUD; sw = q * (grove > .5 ? .55 + .45 * grove : 1); } vg = Math.min(vg, 1 - mud * (1 - grove) * (1 - smooth(in_ * .5, in_ * .9, d)));
  }
  if (W <= 0) return false; const k = W * fine; SH.h = h * (1 - k) + T * fine; SH.surf = su; SH.w = sw * fine; SH.veg = 1 - (1 - vg) * fine; return true;
}
/** 比周围一公里半高多少，由省级高程算出，存成一半分辨率 */
export function prominence(g: HeightGrid): HeightGrid {
  const s = halve(g), { w, h, data } = s, o = new Int16Array(w * h), r = Math.max(1, Math.round(1500 / ((g.lat1 - g.lat0) / h * D2R * R))), n = 2 * r + 1, T = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const b = y * w; let t = 0; for (let i = -r; i <= r; i++) t += data[b + Math.max(0, i)]; for (let x = 0; x < w; x++) { T[b + x] = t / n; t += data[b + Math.min(w - 1, x + r + 1)] - data[b + Math.max(0, x - r)]; } }
  const c = new Float64Array(w); for (let i = -r; i <= r; i++) { const b = Math.max(0, i) * w; for (let x = 0; x < w; x++) c[x] += T[b + x]; }
  for (let y = 0; y < h; y++) { const b = y * w, p = Math.min(h - 1, y + r + 1) * w, m = Math.max(0, y - r) * w; for (let x = 0; x < w; x++) { o[b + x] = data[b + x] - c[x] / n; c[x] += T[p + x] - T[m + x]; } }
  return { ...s, data: o };
}
export function bilinear(g: HeightGrid, lon: number, lat: number): number {
  const fx = (lon - g.lon0) / (g.lon1 - g.lon0) * g.w - .5 - g.ox, fy = (g.lat1 - lat) / (g.lat1 - g.lat0) * g.h - .5 - g.oy, X = g.cw - 1, Y = g.ch - 1, x = fx < 0 ? 0 : fx > X - .001 ? X - .001 : fx, y = fy < 0 ? 0 : fy > Y - .001 ? Y - .001 : fy, i = x | 0, j = y | 0, u = x - i, v = y - j, a = j * g.cw + i, d = g.data;
  return ((d[a] * (1 - u) + d[a + 1] * u) * (1 - v) + (d[a + g.cw] * (1 - u) + d[a + g.cw + 1] * u) * v) * (g.scale ?? 1);
}

export class Terrain {
  private placed: Placed[]; /** 河道。主线程和每个 Worker 各装一份相同的数据 */ rivers?: Rivers;
  /** 南部海域的岛（isles.ts），启动后读进来，主线程和每个 Worker 各一份 */ isles: Isle[] = []; private isl = 0; private step = 0;
  /** 已经加载的各省精细高程。Worker 里是随请求送来的裁剪块 */ fine: Fine[] = []; private cur?: Fine; private pw = 0;
  constructor(public lo: HeightGrid | undefined, public hi: HeightGrid | undefined, patches: TerrainPatch[]) {
    this.placed = [...patches].sort((a, b) => a.order - b.order).map(p => { const f = site(p.siteKey), [a, b, c, d] = p.bounds; return { p, f, dir: f.dir((a + c) / 2, (b + d) / 2), ang: Math.hypot(c - a, d - b) / 2 / R * 1.05 }; });
  }
  /** 只用一个省的工具和测试从这里读写第一份 */
  get pv(): HeightGrid | undefined { return this.fine[0]?.pv; } set pv(g: HeightGrid | undefined) { this.fine = g ? [{ ...this.fine[0], pv: g }] : []; }
  get tp(): HeightGrid | undefined { return this.fine[0]?.tp; } set tp(g: HeightGrid | undefined) { if (this.fine[0]) this.fine[0].tp = g; }
  /** 以 dir 为中心、ang 弧度范围内会起作用的 patch */
  near(dir: ArrayLike<number>, ang: number): Placed[] { return this.placed.length ? this.placed.filter(q => { const d = q.dir[0] * dir[0] + q.dir[1] * dir[1] + q.dir[2] * dir[2]; return d > Math.cos(Math.min(3.1, q.ang + ang)); }) : NONE; }
  /** 高程原图（未加细节），结果写进 B；pw 是省级高程占的比例 */
  private base(lon: number, lat: number): void {
    this.isl = 0; if (this.isles.length && isleAt(this.isles, lon, lat, this.step)) { const w = IS.w, q = IS.q!, g = q.pv[IS.k]; if (w < 1) this.land(lon, lat); const h = B.h, x = B.e, n = B.n, r = B.r, c = B.c, p = this.pw; sampleFull(g, lon, lat); B.r = IS.rel; /* 山脚和礁盘外沿坡度突变，三次插值会越过海面：按离岸距离两头卡住 */ if (IS.d > 40) B.h = Math.max(B.h, .9); else if (IS.d < -40) B.h = Math.min(B.h, -.24); if (w < 1) { B.h = h + (B.h - h) * w; B.e = x + (B.e - x) * w; B.n = n + (B.n - n) * w; B.r = r + (B.r - r) * w; B.c = c + (B.c - c) * w; } this.pw = p + (1 - p) * w; this.isl = w; this.cur = q.f; return; }
    this.land(lon, lat);
    // 北岛北边是一大片真实的暗滩，最浅九米；粗底图上有几格跳到了海面以上
    if (lat > 15.2 && lat < 16.5 && lon > 113.4 && lon < 115.4 && B.h > -14) { const k = 1 / (1 + (B.h + 14) * .2); B.h = -9 - 5 * k; B.e *= k * k; B.n *= k * k; }
  }
  private land(lon: number, lat: number): void {
    this.pw = 0; this.cur = undefined; for (const f of this.fine) {
      const p = f.pv, w0 = inside(p, lon, lat); if (w0 > 0) this.cur = f; if (w0 >= 1) { sampleFull(p, lon, lat); this.pw = 1; return; }
      if (w0 > 0) { /* 两个省叠着的地方：按各自的比例混合，省界上不会露出粗的底图 */ let w = w0, best = w0, g2: HeightGrid | undefined, w2 = 0; for (const o of this.fine) if (o !== f) { const e = inside(o.pv, lon, lat); if (e <= 0) continue; w += e; g2 = o.pv; w2 = e; if (e > best) { best = e; this.cur = o; } }
        if (w < 1) this.wide(lon, lat); const u = w < 1 ? 1 - w : 0, k = 1 / Math.max(1, w), h = w < 1 ? B.h * u : 0, x = w < 1 ? B.e * u : 0, n = w < 1 ? B.n * u : 0, r = w < 1 ? B.r * u : 0; sampleFull(p, lon, lat); const k1 = w0 * k; let H = h + B.h * k1, X = x + B.e * k1, N = n + B.n * k1, Q = r + B.r * k1, C = B.c * k1; if (g2) { sampleFull(g2, lon, lat); const k2 = w2 * k; H += B.h * k2; X += B.e * k2; N += B.n * k2; Q += B.r * k2; C += B.c * k2; } B.h = H; B.e = X; B.n = N; B.r = Q; B.c = C; this.pw = w < 1 ? w : 1; return; }
    }
    this.wide(lon, lat);
  }
  private wide(lon: number, lat: number): void {
    const g = this.hi; if (g && lon > g.lon0 + .1 && lon < g.lon1 - .1 && lat > g.lat0 + .1 && lat < g.lat1 - .1) {
      const e = clamp(Math.min(lon - g.lon0 - .1, g.lon1 - .1 - lon, lat - g.lat0 - .1, g.lat1 - .1 - lat) / .5); sampleFull(g, lon, lat); if (e >= 1 || !this.lo) return;
      const h = B.h, x = B.e, n = B.n, r = B.r; sampleFull(this.lo, lon, lat); B.h += (h - B.h) * e; B.e += (x - B.e) * e; B.n += (n - B.n) * e; B.r += (r - B.r) * e; return;
    }
    if (this.lo) sampleFull(this.lo, lon, lat); else B.h = B.e = B.n = B.r = 0;
  }
  /**
   * dir 必须是单位向量。detail：能表现的最小波长（米）。波长小于 detail 的细节不算，detail 到 2 倍 detail 之间逐渐加入，所以相邻层级的差别是连续的。
   * detail ≤ 4 时得到完整地面，与最细一级地块一致。
   */
  sample(dir: ArrayLike<number>, chapter: number, sel: Placed[], g: GroundX, detail = 4): GroundX {
    const X = dir[0], Y = dir[1], Z = dir[2], px = X * R, py = Y * R, pz = Z * R; let wx = 0, wy = 0, wz = 0;
    // 1 扭曲取样位置：两公里一格的海岸线和山谷因此有自然的曲折。省级高程自己有曲折，扭曲减半，否则局部会拉伸到近三倍，坡度也放大
    const lonT = Math.atan2(X, Z) / D2R, latT = Math.asin(Y < -1 ? -1 : Y > 1 ? 1 : Y) / D2R, inIsle = this.isles.length > 0 && lonT > ISLE_BOX.lon0 && lonT < ISLE_BOX.lon1 && latT > ISLE_BOX.lat0 && latT < ISLE_BOX.lat1, wk = (1 - (1 - WARP_IN) * depthIn(lonT, latT)) * (inIsle && isleAt(this.isles, lonT, latT, 0) ? 1 - IS.w : 1) /* 岛的地形照生成时的位置来，不扭曲 */; this.step = detail;
    for (let i = 0, wl = 5200, a = 520 * wk; i < 3; i++, wl *= .29, a *= .3) { const f = smooth(detail, detail * 2, wl); if (f <= 0) break; const k = 1 / wl; gnoise3(px * k + 31.7, py * k + 11.3, pz * k - 7.9); a *= f; wx += G.x * a; wy += G.y * a; wz += G.z * a; a /= f; } // 和 warpLL 是同一套
    const qx = X + wx / R, qy = Y + wy / R, qz = Z + wz / R, ql = Math.sqrt(qx * qx + qy * qy + qz * qz), sl = qy / ql;
    const lon = Math.atan2(qx, qz) / D2R, lat = Math.asin(sl < -1 ? -1 : sl > 1 ? 1 : sl) / D2R; this.base(lon, lat); const pw = this.pw, bc = pw > 0 ? B.c : 0, soil = pw > 0 ? loess(lon, lat) * pw : 0, kst = pw > 0 ? karst(lon, lat) * pw : 0;
    // h0 是相对当地水面的高度。高程为 0 的平地是太湖一类的湖面，压低约两米当水底
    const isl = this.isl, lk = this.cur?.lk, SL = lk && pw > 0 ? bilinear(lk, lon, lat) * /* 离省界近的湖也要画到头，只在贴着边的一窄条里淡出 */ smooth(0, .2, pw) : seaLevel(lon, lat), h1 = B.h - SL, h0 = h1 - (h1 > -7 && h1 < .9 && isl <= 0 ? SL === 0 && pw > 0 && lon < 84 && lat < 21.5 /* 婆罗两岸的海湾在底图里几乎是零米，只压两米会露出一块块海底 */ ? 5 * pw * (1 - smooth(0, .9, h1)) * smooth(-7, -1, h1) : h1 > -2 ? 2 * (1 - smooth(0, .9, h1)) * smooth(-2, 0, h1) : 0 : 0), rel = B.r, cl = Math.sqrt(X * X + Z * Z), ci = 1 / Math.max(1e-9, cl), Ex = cl < 1e-9 ? 1 : Z * ci, Ez = cl < 1e-9 ? 0 : -X * ci, Nx = -Y * X * ci, Nz = -Y * Z * ci, sea = h0 < 0;
    // 上坡方向的坡度向量（三维，切于地面）
    let sx = Ex * B.e + Nx * B.n, sy = cl * B.n, sz = Ez * B.e + Nz * B.n, h = 0, ridge = 0;
    // 2 山体起伏：幅度由局部起伏决定，平原只有一两米。省级高程已经有的波长不再叠加
    const amp = (rel * .55 + 1.5) * (sea ? .55 : 1);
    let a = amp, wl = 2700;
    for (let i = 0; i < 3; i++, wl *= .47, a *= .5) { const f = smooth(detail, detail * 2, wl); if (f <= 0) break; const k = 1 / wl; gnoise3(px * k, py * k, pz * k); const m = a * f * (1 - pw * (PWN[i] + (1 - PWN[i]) * isl) * (1 - soil * .75)); h += G.v * m; const d = (G.x * X + G.y * Y + G.z * Z), mk = m * k; sx += (G.x - d * X) * mk; sy += (G.y - d * Y) * mk; sz += (G.z - d * Z) * mk; }
    // 3 冲沟和支脊。细一级的走向主要跟着大坡面，只部分跟着上一级沟壁，否则会拧成漩涡。坡向翻转处方向平滑地过零，否则相位几米内转一圈，长出刀片一样的墙
    if (!sea) { let q = 1, dx = sx, dy = sy, dz = sz; const dk = .55 - soil * .22; for (let i = 0, L = 1250; i < 5; i++, L *= .45) { const f = smooth(detail, detail * 2, L); if (f <= 0) break; const s = Math.sqrt(dx * dx + dy * dy + dz * dz), st = smooth(.01 - soil * .004, .34 - soil * .09, s) * (1 - .9 * smooth(.7, 2.1, Math.sqrt(sx * sx + sy * sy + sz * sz))) * (1 - .75 * kst); /* 已经够陡的地方不再加深。石灰岩里水往地下走，沟少 */ if (st < .003) break; const si = 1 / Math.sqrt(s * s + .09 + soil * .28), tx = (Y * dz - Z * dy) * si, ty = (Z * dx - X * dz) * si, tz = (X * dy - Y * dx) * si, k = 1 / (L * 1.15);
        stripes(px * k + i * 17.3, py * k - i * 5.1, pz * k + i * 9.7, tx, ty, tz, 1.15); const m = L * (.092 - .008 * i) * st * f * (1 + soil * .36) * (i ? 1 + pw * soil * (i > 1 ? .12 : -.12) : 1 - pw) * (1 - isl * IG[i]), sk = 1 + soil * (.05 - .6 * E.c); /* 黄土：梁顶平缓，沟壁陡深。sk 是断面的斜率，必须连续，下一级的走向由它决定 */ h += (E.c * (1 + soil * (.05 - .3 * E.c)) - .3) * m; const gm = -E.s * sk * m * TAU / L; sx += tx * gm; sy += ty * gm; sz += tz * gm; dx += tx * gm * dk; dy += ty * gm * dk; dz += tz * gm * dk; ridge += E.c * st * f * q * (i ? 1 : 1 - pw); q *= .62; } }
    // 峰林：山里密、平地疏。山里的格子高程是峰和洼地的平均，加了峰就要整体压低一些，洼地才落得下去
    if (kst > .01 && !sea) { gnoise3(px / 9000, py / 9000, pz / 9000); const m = smooth(22, 70, rel + G.v * 30) * smooth(.1, .7, kst); peaks(lon, lat, m, (.12 + .30 * (1 - m) + G.v * .6) * smooth(.05, .5, kst), detail); if (KA.h > 0) { const e = KA.e, n = KA.n; h += KA.h; sx += Ex * e + Nx * n; sy += cl * n; sz += Ez * e + Nz * n; ridge += KA.t * .8; } h -= 52 * m * smooth(detail, detail * 2, 490); }
    // 4 近处的坡面粗糙：山坡明显，平地只有几厘米到几十厘米
    const s2 = Math.min(1.2, Math.sqrt(sx * sx + sy * sy + sz * sz)), rough = (.10 + .9 * s2 * s2 + .25 * s2) * (1 + .35 * clamp(ridge, -1, 1)); a = 260 * .034;
    for (wl = 260; wl > 8; wl *= .48, a *= .5) { const f = smooth(detail, detail * 2, wl); if (f <= 0) break; const k = 1 / wl; gnoise3(px * k + 3.7, py * k + 8.1, pz * k + 1.9); h += G.v * a * rough * f; }
    // 5 岸线附近收住起伏：陆地不会被细节淹掉，海里不会冒出碎片
    h *= .12 + .88 * clamp(Math.abs(h0) / 20);
    if (!sea) { const t = h0 + h, e = Math.min(h0 * .5, 1.2), w = Math.min(1, h0 * .5), d = e + w - t; h = d <= 0 || w <= 0 ? t : e + w - d * w / (w + d); }
    else { const t = h0 + h, e = h0 * .5; h = t <= e ? t : e + (t - e) / (1 + (t - e) / Math.max(.2, -e * .8)); }
    // 热带海岸的沙滩、礁石和红树林滩：离岸多远由高程和坡度估出来
    SH.w = 0; SH.veg = 1; if (isl > .02) this.isleShore(h, h1, lon, lat, detail); else if (pw > 0 && SL === 0 && lat < 23.2 && h0 < 44 && h0 > -44) { const op = openness(lon, lat); if (op >= 0) { const m = Math.hypot(B.e, B.n), h00 = h, d = (h1 - .585) / Math.max(.004, m); let low = 1 - smooth(22, 44, Math.abs(h0)); /* 百越内陆到处是只有两三米高的缓坡，按坡度往外推会误当成岸边：走到推出来的水边，看那里是不是真的低下去了 */ if (lat < 12 && d > 20 && d < 420 && op > .3) { const k = d / (Math.max(.004, m) * D2R * R), u = this.cur ? sampleGrid(this.cur.pv, lon - B.e * k / Math.max(.02, cl), lat - B.n * k) - .585 : 0; low *= 1 - smooth(.25, .5, u / (h1 - .585)) * smooth(.3, .42, op); } if (strand(d, h, op, rel, lon * D2R * R * .925, lat * D2R * R, detail)) { h = h00 + (SH.h - h00) * pw * low; SH.w *= low; SH.veg = 1 - (1 - SH.veg) * low; } else { SH.w = 0; SH.veg = 1; } } }
    if (isl > .02) h = SH.h;
    // 珊瑚城一带的海床：书里比真实地形浅得多
    if (sea && SL === 0 && abyss(lonT, latT, h, detail)) { h += (AB.h - h) * AB.w; SH.surf = SEABED; SH.w = .02 + .98 * AB.rock; /* 海床材质的权重存礁石的程度，着色器里换算 */ SH.veg = 0; }
    // 沙海：沙丘压在原来的地面上，沙厚的地方盖掉小沟小坎（dunes.ts、sands.ts）
    if (lonT > 73 && lonT < 105 && latT > 27 && latT < 54 && !sea) { const w = sandAt(lonT, latT); if (w > .1) { dunes(lonT, latT, w, detail); const k = 1 - .85 * smooth(.15, .7, w); h = h0 + (h - h0) * k + DU.h; ridge *= k; SH.surf = SAND; SH.w = DU.cover; SH.veg = 1 - .97 * DU.cover; } else if (latT > 44) { const b = bogAt(lonT, latT); if (b > .02) { const k = 1 - .88 * smooth(.05, .5, b) * smooth(90, 40, rel); h = h0 + (h - h0) * k; ridge *= k; } } }
    // 大荒漠：沙丘；主缆砸出来的沟和两边翻起的沙石（waste.ts）
    let arid = 0; if (lonT > -20.8 && lonT < 60.8 && latT > -36.3 && latT < 37.3 && !sea) { const q = wasteAt(lonT, latT), D = q[0], S = q[1], U = q[2], C = q[3]; arid = D; if (D > .3) { let w = S * smooth(.3, .8, D) * smooth(170, 60, rel), f = 0; const old = chapter > -2; if (U > .04 && onFace(lonT)) { const [x, y] = faceXY(lonT, latT); w *= 1 - .7 * standing(x, y, U); }
      if (old && detail < 2200 && onFace(lonT)) { /* 用没扭曲的经纬度，和网格、着色器对得上 */ if (C > .02) { f = furrow(lonT, latT); if (f) w *= smooth(CABLE.berm * .8, CABLE.wide, CB.d); } const c = crater(lonT, latT, D > .9 ? 1 : 0); if (c) { w *= .35; f += c; } f *= 1 - smooth(700, 2200, detail); }
      if (w > .1) { dunes(lonT, latT, w, detail); const k = 1 - .85 * smooth(.15, .7, w); h = h0 + (h - h0) * k + DU.h; ridge *= k; SH.surf = SAND; SH.w = DU.cover; SH.veg = 1 - .97 * DU.cover; } h += f; /* 旧电梯的基座：地面抹平，中间挖下去一口锚井。荒废以后沙子漫进来 */ const p = fromBase(lonT, latT); if (p) { const k = level(p[0], p[1]); if (k > 0) { const y = rise(p[0], p[1], chapter > -2); h += (LEVEL + y - h) * k; ridge *= 1 - k; SH.surf = y > 1.1 ? SAND : chapter > -2 ? RUBBLE : ASPHALT; SH.w = Math.max(SH.w * (1 - k), k * (y > 1.1 ? .9 : chapter > -2 ? .42 : .6)); SH.veg = 1 - k; } } /* 四大工业区的核心厂区：压平，沙子漫进来 */ const zq = p ? undefined : fromZone(lonT, latT); if (zq) { const k = zoneFlat(zq.k, zq.x, zq.z); if (k > 0) { const old = chapter > -2, y = zoneRise(zq.k, zq.x, zq.z, old); h += (ZN[zq.k].y + y - h) * k; ridge *= 1 - k; /* 沙子的边是慢慢盖上去的，不是一条线 */ SH.surf = y > .7 ? SAND : old ? RUBBLE : ASPHALT; SH.w = Math.max(SH.w * (1 - k), k * (y > .7 ? .92 * smooth(.7, 2.6, y) : old ? .42 * smooth(.7, .1, y) : .6)); SH.veg = 1 - k; } } } }
    h += SL; g.h = h; g.sea = SL; g.rd = 1e9; g.rl = 0; g.nd = 1e9; g.nl = 0; g.water = -Infinity; g.veg = SH.veg; g.surf = SH.w > 0 ? SH.surf : 0; g.surfW = SH.w; g.ridge = clamp(ridge * .62, -1, 1); g.relief = rel;
    { const tp = this.cur?.tp, t = tp && pw > 0 ? bilinear(tp, lon, lat) * pw : 0; g.wet = .5 - .5 * Math.tanh(t / (14 + rel * .3) + bc / (6 + rel * .12) * .35) - clamp(ridge, -1, 1) * .12; }
    // 海堤：堤顶几米宽，两面缓坡，年久失修，有的地方塌成缺口。河道在它后面算，所以河口自然断开
    let dyke = 0; if (pw > 0 && detail < 150 && this.rivers?.diked && this.rivers.dike(lon, lat, qx / ql * R, qy / ql * R, qz / ql * R)) { gnoise3(RV.s / 700, 3.3, 7.1); const f = 1 - smooth(40, 150, detail), gap = smooth(.3, .42, G.v), e = Math.max(0, RV.d); gnoise3(RV.s / 60, RV.l / 60, 9.3); const top = RV.lv - gap * 3.4 + G.v * .5 - e * .3; if (top > h) { dyke = f * clamp((top - h) * 2); h += (top - h) * f; g.h = h; g.ridge = 0; } }
    RN = lat < 19 ? rainAt(lon, lat) : 0; QO = lon; QA = lat;
    // 6 河道：和海岸线用同一套扭曲，所以河弯和山谷对得上。远处按格距加宽到能看见，格距超过一公里就不画
    if (!sea && detail < (pw > 0 || seam(lon, lat) ? 6500 : 1100) /* 省里的大河有一两公里宽，两百公里高也看得见；按河宽淡出，在 river() 里 */ && this.rivers?.near(lon, lat, qx / ql * R, qy / ql * R, qz / ql * R)) { const w = g.flow; if (w) { w.x = RV.tx; w.y = RV.ty; w.z = RV.tz; w.fall = RV.fall; w.lv = RV.lv; w.hw = RV.hw; w.d = RV.d; } if (RV.wf > 0) { g.nd = Math.max(0, RV.d); g.nl = RV.lv; if (RV.wf !== MAIN_WF) { g.rd = Math.max(0, RV.d); g.rl = RV.lv; }
      this.river(g, h, detail, RV); const band = 70 + RV.hw, gap = RV2.d - RV.d;
      if (RV2.wf > 0 && RV2.d < 1e8) { const b = .5 * (1 - smooth(0, band, gap)), e1 = reach(RV.hw, RV.wf), e2 = reach(RV2.hw, RV2.wf), a1 = 1 - smooth(e1 * .5, e1, RV.d), a2 = 1 - smooth(e2 * .5, e2, RV2.d), n = (1 - b) * a1, m = b * a2 + (1 - a1) * a2 * (1 - 2 * b), k = m > 0 ? m / (n + m) * smooth(-RV.hw * .3 - 2, 0, RV.d) : 0; if (k > .002) { const o = J; o.water = -Infinity; o.wet = g.wet; o.veg = 1; o.surf = 0; o.surfW = 0; o.h = h; this.river(o, h, detail, RV2); g.h += (o.h - g.h) * k; g.veg += (o.veg - g.veg) * k; } } // 两条河之间：两边的河岸按远近混合；近的那条快到影响范围的边上时，让给还管得着的那条
    } else if (arid > .4 && lat > -27) { // 大荒漠里的大河早就干了：只剩一条宽浅的沙河床
      const f = (1 - smooth(500, 1100, detail)) * smooth(.4, .7, arid), d = RV.d, lv = RV.lv, top = lv + 1.5 + Math.max(0, d) * .05 + Math.max(0, d) ** 2 * .0004; if (h > top) h += (top - h) * (1 - smooth(300, 2200, d)) * f; g.h = h; const k = smooth(40, -20, d) * f; if (k > .02 && k > g.surfW) { g.surf = SAND; g.surfW = k * .9; g.veg *= 1 - k; }
    } else if (detail < 1100) {
      const f = 1 - smooth(500, 1100, detail), d = RV.d - Math.max(0, detail * .4 - RV.hw), lv = RV.lv; if (w) w.d = d;
      if (d < 0) { g.h = Math.min(h, lv - (.5 + Math.min(9, -d / 14)) * f); g.water = lv; g.surfW = 0; g.veg = 0; g.ridge = 0; }
      else if (f > 0) { const top = lv + .5 + d * .16 + d * d * .0009; if (h > top) h += (top - h) * (1 - smooth(300, 2200, d)) * f; g.h = Math.max(h, lv + .4 - Math.max(0, d - 60) * .08); g.veg = smooth(4 - 3 * RN, 60 - 51 * RN, d); }
    } }
    if (dyke > 0 && g.water < -1e8 && g.surfW < .3) { g.surf = GRAVEL; g.surfW = dyke * .45; g.veg *= 1 - .45 * dyke; }
    if (sel.length) { const gh = g.h, gw = g.water; g.detail = detail; W3[0] = px; W3[1] = py; W3[2] = pz; for (const s of sel) { s.f.toLocal(W3, Q3); const b = s.p.bounds; if (Q3[0] >= b[0] && Q3[2] >= b[1] && Q3[0] <= b[2] && Q3[2] <= b[3]) s.p.apply(Q3[0], Q3[2], chapter, g); } if (g.flow && (g.h !== gh || g.water !== gw)) g.flow.d = 1e9; }
    return g;
  }
  /** 岛的岸和礁盘：离岸多远、开阔程度、礁石程度都是生成时算好的。结果写进 SH */
  private isleShore(h: number, h1: number, lon: number, lat: number, detail: number): void {
    const k = IS.w, x = lon * D2R * R * IS.q!.cos, y = lat * D2R * R; SH.h = h;
    /* 礁盘外沿坡陡，插值会越过海面：离岸二十五米外一律压在水下 */ if ((h1 < 0 || IS.d < -25) && h1 > -70) { const f = smooth(detail, detail * 2, 90), g = smooth(detail, detail * 2, 26), rk = IS.rock; if (f > 0) { gnoise3(x / 88, y / 88, 5.1); const a = G.v; gnoise3(x / 27, y / 27, 9.7); const b = G.v, up = rk * (smooth(-.05, .32, a) * 1.5 * f + (b * .9 + .2) * g) * smooth(-.4, -2.2, h) + (1 - rk) * a * .35 * f; h = Math.min(Math.max(h, -.22), h + up); } if (IS.d < -25) h = Math.min(h, -.24 - .5 * smooth(-25, -60, IS.d) * (1 - rk)); SH.h = h; }
    if (Math.abs(h1) < 60 && IS.d < 430 && IS.d > -520 && strand(IS.d, h, IS.op, 6 + 74 * IS.hard, x, y, detail, IS.q!.beach)) { const w = 1 - smooth(30, 60, Math.abs(h1)); SH.h = h + (SH.h - h) * w * k; SH.w *= w; SH.veg = 1 - (1 - SH.veg) * w; } else { SH.h = h; SH.w = 0; SH.veg = 1; }
    if (SH.h < -.25 && SH.w < .5) { SH.surf = SEABED; SH.w = .02 + .98 * IS.rock * smooth(-.25, -.8, SH.h); SH.veg = 0; }
    // 离远了格子比沙滩还宽：岸边留一条窄带，不然草木图在水边插值，会露出一圈红土
    const far = smooth(30, 120, detail); if (far > 0 && SH.h >= -.25) { const slim = IS.q!.beach < .6 ? .55 : 1, ww = (34 + detail * .6) * slim, q = far * (1 - smooth(ww * .45, ww, Math.abs(IS.d))), su = IS.hard > .5 ? ROCK : IS.op < .3 ? GROVE : SAND, sw = q * (su === SAND ? .85 : .7) * (.45 + .55 * slim); if (sw > SH.w) { SH.surf = su; SH.w = sw; } }
  }
  /** 省内河道的断面：心滩、缓岸滩和陡岸沿河交替，外面是河漫滩，再外面回到山坡 */
  private river(g: GroundX, h: number, detail: number, V: typeof RV): void {
    const { hw, lv, wf, s, l } = V, far = smooth(2.7, 3.1, detail * .4 / hw), wide = Math.min(Math.max(0, detail * .4 - hw), hw * 1.8), fine = detail < hw * .9 + 6, side = l < 0 ? -3.7 : 3.7, gk = wf < 40 && QA > 30.9 && QA < 31.1 ? gate(QO, QA) : 0, creek = gk > 0 ? 0 : hw < 45 ? (1 - smooth(24, 45, hw)) * (1 - smooth(hw * .4, hw * .9 + 5, detail)) : 0; let d = V.d - wide * (1 - far), pool = 0;
    // 山溪：岸线随石头进进出出，浅滩和深潭交替
    if (creek > 0) { gnoise3(s / (hw * 2.3), side, 4.4); d += creek * hw * .36 * G.v; gnoise3(s / (hw * .8 + 2), l / (hw * .8 + 2), 6.1); d += creek * (hw * .13 + .4) * G.v; gnoise3(s / (hw * 5 + 20), 1.7, 8.3); pool = smooth(-.2, .25, G.v); }
    /* 峡谷：漫滩比江面还窄，两岸是陡坡和崖 */ const cl = Math.max(gk, wf < 150 && hw > 40 ? smooth(1.6, .5, wf / hw) : 0);
    // 大一些的河：岸线缓缓进退几米，不是两条平行线。峡谷里江宽忽大忽小，波长不能跟着江宽变：里程有几百公里，宽度差几厘米相位就全乱了，崖壁会碎成一根根细条
    if (creek < 1 && fine) { const a = (1 - creek) * Math.min(hw * .10, 9); gnoise3(s / (cl > 0 ? 170 : hw * 1.1 + 45), side, 12.6); d += a * G.v * 1.5; gnoise3(s / 24, l / 24, 14.2); d += Math.min(a, 3) * .55 * G.v; }
    if (V === RV && g.flow) g.flow.d = d;
    g.wet = Math.max(g.wet ?? .5, 1 - .5 * smooth(0, wf + 120, Math.max(0, d)));
    if (d < 0 && far < 1) {
      let dep = .5 + Math.min(1.2 + hw * .03, -d / (8 + hw * .035)), bar = 0; if (creek > 0) dep += creek * (.12 + (.22 + .75 * pool) * smooth(0, hw * .55, -d) - dep);
      // 心滩：沿河拉长的沙洲，宽河里才有，露出水面不到两米
      if (hw > 26 && fine) { gnoise3(s / (hw * 4.6), l / (hw * .95), 5.3); bar = smooth(.17, .42, G.v + .06) * smooth(0, hw * .22, -d); if (bar > 0) { gnoise3(s / (hw * 1.1), l / (hw * .33), 9.1); bar *= clamp(.75 + G.v * .9); } }
      // 峡谷里的急滩：江底抬起来，满江乱石，水从石头中间冲过去；平缓的江段只在岸边有几块礁石，没有沙洲
      const rush = cl * smooth(.006, .02, V.fall); if (cl > 0) { bar *= 1 - cl; dep += (Math.min(dep, 1.2 + dep * .12) - dep) * rush; if (fine) { gnoise3(s / 30, l / 17, 23.4); const a = G.v; gnoise3(s / 9, l / 7, 24.8); bar = Math.max(bar, cl * smooth(.34 - .22 * rush, .62 - .16 * rush, a + G.v * .45 + .22 * (1 - smooth(0, hw * .3, -d)) - .1) * smooth(0, 6, -d)); } }
      g.water = lv; g.h = far > 0 ? h + (lv - dep - h) * (1 - far) : lv - dep; g.surfW = creek * .9; if (creek > 0) g.surf = GRAVEL; g.veg = 0; g.ridge = 0;
      if (bar > 0) { const t = lv - dep + (dep + 1.5) * bar; g.h = Math.max(g.h, t); if (t > lv - .4) { const u = smooth(-.4, .1, t - lv); g.surf = cl > .5 ? ROCK : hw < 60 || lv > 420 ? GRAVEL : SAND; g.surfW = u * (1 - .55 * smooth(.7, 1.3, t - lv) * (1 - cl)); g.veg = smooth(.55, 1.3, t - lv) * .8 * (1 - cl); } }
      return;
    }
    if (far >= 1) return; const f = 1 - far, e = Math.max(0, d); let steep = .5; if (fine) { gnoise3(s / (cl > 0 ? 740 : hw * 5.2 + 160), side, 2.9); steep = smooth(-.16, .2, G.v); }
    // 岸滩：缓岸几十米宽的砂砾，陡岸是一两米到四米的土坎
    /* 锦川平原上的河：草和芦苇一直长到水边，没有大片砂砾 */ const rn = Math.max(RN, .8 * smooth(.45, .8, plainAt(QO, QA)));
    const beach = (5 + hw * .5 * (1 - steep)) * (1 - .72 * rn) * (1 - .55 * cl), bank = 1.1 + steep * Math.min(3.2, 1.2 + hw * .012), prof = lv + .25 - (.75 - .38 * creek) * (1 - smooth(0, 3.4, e)) /* 缓缓入水。直上直下的小坎落在网格上会成一串锯齿 */ + bank * (steep > .5 ? smooth(1, 5 + bank * 1.6, e) : smooth(0, beach, e)) + Math.min(3, e * .006), out = Math.max(0, e - wf), top = prof + out * (.34 + .62 * cl) + out * out * .0012 * (1 - .4 * cl), R1 = bankW(hw) * (1 - .35 * cl);
    const flat = prof + clamp(h - prof, -1.5, 3) * smooth(beach * .6, beach * 2 + wf * .5, e); // 漫滩上只留一两米的起伏
    let t = flat + (h - flat) * smooth(wf * .45, wf + 30, e); if (t > top) t = top + (t - top) * smooth(wf + R1 * .08, wf + R1, e); const low = Math.min(prof, lv + .3 - out * .1); if (t < low) t = low + (t - low) * smooth(wf + R1 * .08, wf + R1, e);
    g.h = h + (t - h) * f; let b = e; if (fine) { /* 草一舌一舌地伸进滩里 */ gnoise3(s / 21, l / 13, 16.4); b += beach * .62 * G.v * smooth(0, beach * .35, e); gnoise3(s / 6.5, l / 5, 18.8); b += beach * .22 * G.v * smooth(0, beach * .3, e); } /* 格子比滩宽时按滩占一格的比例算，只看格点会成一串点 */ const cw = detail * .9, cov = clamp((Math.min(e + cw / 2, beach * .72) - Math.max(e - cw / 2, 0)) / cw, 0, 1), crs = smooth(beach * .5, beach * 1.4, cw); const v0 = 1 - smooth(beach * .45, beach * 1.05, b), q0 = 1 - smooth(beach * .5, beach * .95, b); g.veg = 1 - (v0 + (cov - v0) * crs) * f; const q = (q0 + (cov - q0) * crs) * f; if (q > .02) { g.surf = RN > .5 && lv < 120 || rn > RN && rn > .4 ? MUD : cl > .5 ? (steep > .4 ? ROCK : GRAVEL) : hw < 60 || lv > 420 ? GRAVEL : SAND; g.surfW = q * (steep > .5 ? .45 : .95) * (1 - .25 * rn); }
    // 江面最窄的那一处：两边是伸到江心来的石台，崖面直上直下，崖顶是一片缓坡，往外接到自然的山坡
    if (gk > 0) { let a = e, v = 0; if (fine) { gnoise3(s / 64, side, 31.2); a += 13 * G.v; gnoise3(s / 17, side, 27.7); a += 4 * G.v; gnoise3(s / 6.3, side, 21.9); a += 1.1 * G.v; a = Math.max(0, mix(e, a, smooth(0, 10, e))); gnoise3(s / 46, l / 46, 12.9); v = G.v; } /* 崖上有几道窄平台，高低随里程慢慢变 */ const u = clamp((a - 2) / (GATE.wall - 2)), c = 4 * smooth(0, 3, a) + (GATE.top - 4) * (u + .034 * Math.sin(u * 25 + v * 5) * smooth(0, .12, u) * smooth(1, .88, u)) + Math.max(0, a - GATE.wall) * .13 + v * 3.5 * smooth(GATE.wall, GATE.wall + 40, a), H = lv + c * gk; if (H > g.h) { const w = smooth(0, 4, H - g.h) * f, top = smooth(.97, 1, u); g.h += (H - g.h) * f; g.veg = mix(g.veg, top * smooth(GATE.wall, GATE.wall + 34, a + v * 12), w); g.surf = ROCK; g.surfW = Math.max(g.surfW * (1 - w), w * .95 * (1 - top * smooth(GATE.wall, GATE.wall + 16, a + v * 8))); } }
  }
  /** 高程原图的高度，不含细节和场景改动 */
  raw(lon: number, lat: number): number { this.step = 0; this.base(lon, lat); return B.h; }
  /** 一地的概况：经纬度、海拔、谷地程度（0 山脊 – 1 谷底）。不含细节和场景改动，植被按它选树种 */
  site(x: number, y: number, z: number): { lon: number; lat: number; h: number; wet: number; /** 海岸的开阔程度，-1 不是海岸 */ op: number } { const lon = Math.atan2(x, z) / D2R, lat = Math.asin(Math.max(-1, Math.min(1, y))) / D2R; this.step = 0; this.base(lon, lat); const op = this.isl > .5 ? IS.op : B.h < 4 ? openness(lon, lat) : -1, tp = this.cur?.tp, t = tp && this.pw > 0 ? bilinear(tp, lon, lat) * this.pw : 0; return { lon, lat, op, h: B.h, wet: .5 - .5 * Math.tanh(t / (14 + B.r * .3)) }; }
  /** 网格铺出来的地面（阶地、街面）在这个方向上的海拔，没有就是负无穷 */
  deck(d: ArrayLike<number>): number { let h = -Infinity; for (const q of this.near(d, 0)) if (q.p.deck) { W3[0] = d[0] * R; W3[1] = d[1] * R; W3[2] = d[2] * R; q.f.toLocal(W3, Q3); const b = q.p.bounds; if (Q3[0] >= b[0] && Q3[2] >= b[1] && Q3[0] <= b[2] && Q3[2] <= b[3]) h = Math.max(h, q.p.deck(Q3[0], Q3[2]) ?? -Infinity); } return h; }
  heightAt(f: SiteFrame, x: number, z: number, chapter: number): number { const d = f.dir(x, z); return this.sample(d, chapter, this.near(d, 0), scratch).h; }
}
const NONE: Placed[] = [], W3: V3 = [0, 0, 0], Q3: V3 = [0, 0, 0];
const scratch: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, J: GroundX = { ...scratch };
