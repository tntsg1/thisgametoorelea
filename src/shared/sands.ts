// 落霞行省的地面：哪里是沙海、哪里是戈壁、哪里是绿洲。真实地形里这一片的南半边是高山草甸，这里换成荒漠；绿的只剩绿洲和卓巴尔山脉以南。
// 主线程按这里的公式做一张小图（每格约六公里），地面着色器取它，边缘再用噪声咬碎；颜色和纹理在 ground.glsl.ts。
// 依据：沙海绵延数千公里（302、359）；靠近河谷中部是荒漠化的丘陵和山谷（431）；佩特拉北边是戈壁滩（449）；失落谷南面一百公里是山脚的沙丘（443）；山脉以南山清水秀，和沙漠完全两样（433、1035）。界线怎么弯是推测。
import { clamp, G, gnoise3, smooth } from './noise.ts';
import { inflateSync } from 'three/examples/jsm/libs/fflate.module.js';
import { OZ } from './oases.data.ts';
import { SG } from './sands.data.ts';
type P = readonly [number, number];
/** 小图的范围和大小 */ export const LX = { w: 512, h: 544, lon0: 73, lon1: 105, lat0: 20, lat1: 54 } as const;
const n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
/** 卓巴尔山脉的主脊（经纬度，从西到东）：北面干，南面湿 */
export const DIVIDE: readonly P[] = [[73, 36.6], [76, 34.6], [79, 32], [82, 30.2], [85, 28.6], [88, 28.1], [91, 28.35], [93.6, 29.2], [95.4, 29.95], [97, 29.75], [98.4, 29.95], [99.35, 30.2], [99.95, 30.39], [100.3, 30.5], [100.8, 30.57], [101.2, 30.76], [102.2, 31.1], [103.4, 31.3], [105, 31.9]];
/** 东边挨着河谷行省：从这条线往西一百多公里慢慢变成荒漠 */ const EAST: readonly P[] = [[104.9, 31], [104.6, 33], [105.2, 34.3], [105.4, 35.6], [104.6, 37], [103.9, 38], [104.2, 39.4], [104.2, 46.5]];
const seg = (l: readonly P[], a: number, i: 0 | 1): number => { const j = 1 - i as 0 | 1; if (a <= l[0][i]) return l[0][j]; for (let k = 1; k < l.length; k++) if (a <= l[k][i]) return l[k - 1][j] + (l[k][j] - l[k - 1][j]) * (a - l[k - 1][i]) / (l[k][i] - l[k - 1][i]); return l[l.length - 1][j]; };
/** 主脊以北多少公里（按子午线量，南面为负） */ export const northOf = (lon: number, lat: number): number => (lat - seg(DIVIDE, lon, 0)) * 111.2;
/** 卓巴尔河上游的走线（粗略）：两边是 4 号绿洲伸进山里的一条绿带 */
const VALE: readonly P[] = [[100.3, 30.45], [100.3, 30.2], [100, 30.1], [99.6, 30.25], [99.1, 29.95], [99.1, 29], [98.9, 28.4], [98.5, 28.1], [97.9, 27.5]];
const km = (l: readonly P[], lon: number, lat: number): number => { const c = Math.cos(lat * Math.PI / 180) * 111.2; let d = 1e9; for (let i = 0; i + 1 < l.length; i++) { const ax = (l[i][0] - lon) * c, ay = (l[i][1] - lat) * 111.2, ex = (l[i + 1][0] - l[i][0]) * c, ey = (l[i + 1][1] - l[i][1]) * 111.2, t = clamp(-(ax * ex + ay * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(ax + ex * t, ay + ey * t)); } return d; };
// 北边五片绿洲的范围是 world/oases.py 按真实地形铺开的，沙海和沼泽的范围是 world/sands.py 算的。第一次用到时解开；地形在每个后台线程里都要用，所以不等异步
const open = (s: string, w: number, bits: number): Uint8Array => { const q = atob(s), z = new Uint8Array(q.length); for (let i = 0; i < z.length; i++) z[i] = q.charCodeAt(i); const a = inflateSync(z); if (bits) for (let i = 0; i < a.length; i++) if (i % w) a[i] = a[i] + a[i - 1] & 255; return a; };
let sd: Uint8Array | undefined, oid: Uint8Array | undefined, sea: Uint8Array | undefined, bog: Uint8Array | undefined;
const look = (a: Uint8Array, lon: number, lat: number): number => { const x = clamp((lon - SG.lon0) / (SG.lon1 - SG.lon0) * SG.w - .5, 0, SG.w - 1.001), y = clamp((SG.lat1 - lat) / (SG.lat1 - SG.lat0) * SG.h - .5, 0, SG.h - 1.001), i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * SG.w + i; return ((a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + SG.w] * (1 - u) + a[k + SG.w + 1] * u) * v) / 31; };
/** 沙有多厚：0 没有，.2 上下是零星的小丘，.8 以上是连片的沙山。绿洲里没有 */
export function sandAt(lon: number, lat: number): number { if (!(lon > SG.lon0 && lon < SG.lon1 && lat > 27 && lat < 48)) return 0; const s = look(sea ??= open(SG.sea, SG.w, 1), lon, lat); if (s <= 0) return 0; const nd = northOf(lon, lat); if (nd < 14) return 0; const [d, id] = oasisAt(lon, lat); return s * smooth(14, 40, nd) * (id && d > -24 ? 1 - (id === 1 ? .35 : 1) * smooth(-13, 3, d) : 1); }
/** 彷徨沼泽有多湿 */
export const bogAt = (lon: number, lat: number): number => lat > 43.5 && lat < SG.lat1 && lon > SG.lon0 && lon < SG.lon1 ? look(bog ??= open(SG.bog, SG.w, 1), lon, lat) * smooth(53.9, 52.6, lat) * smooth(104.95, 104.2, lon) : 0;
/** 离绿洲边多少公里（里面为正，最多三十来公里），和归几号绿洲。离得远都算 −32 */
export function oasisAt(lon: number, lat: number): [number, number] {
  const x = (lon - OZ.lon0) / (OZ.lon1 - OZ.lon0) * OZ.w - .5, y = (OZ.lat1 - lat) / (OZ.lat1 - OZ.lat0) * OZ.h - .5; if (!(x > 0 && y > 0 && x < OZ.w - 1 && y < OZ.h - 1)) return [-32, 0];
  sd ??= open(OZ.sd, OZ.w, 1); oid ??= open(OZ.id, OZ.w, 0); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * OZ.w + i, a = (sd[k] * (1 - u) + sd[k + 1] * u) * (1 - v) + (sd[k + OZ.w] * (1 - u) + sd[k + OZ.w + 1] * u) * v, id = oid[(y + .5 | 0) * OZ.w + (x + .5 | 0)], d = (a - 128) * .25;
  /* 两军对峙的那一线是戈壁滩（460、467），9 号绿洲的西北边收在它东面三十来公里 */ if (id === 9 && lon < 99.2 && lat > 39.6) return [Math.max(-32, Math.min(d, (lon - 98.55) * 85.3 + 9 * n3(lon * 4.1, lat * 5, 77.3) + 120 * smooth(39.78, 39.6, lat))), id];
  return [d, id];
}
/** 几号绿洲长得多满、有多润。9 号正是丰收的粮仓（431），2 号最缺水（439、492），1 号只剩沙里一点痕迹（431） */
const LUSH: Record<number, readonly [number, number]> = { 9: [1, .62], 3: [.96, .55], 8: [.92, .45], 2: [.80, .20], 1: [.30, 0] };
/** 一处的样子，都是 0–1：荒漠、其中沙丘占几成、绿洲、绿洲有多润（0 发黄，.6 田和草场，1 山清水秀） */
export function sandsAt(lon: number, lat: number): [number, number, number, number] {
  const u = n3(lon * .9, lat, 71.3), v = n3(lon * 2.7, lat * 3, 72.9), nd = northOf(lon, lat), e = (seg(EAST, lat, 1) - lon) * 111.2 * Math.cos(lat * Math.PI / 180);
  // 佩特拉一带雨影就在山脊上，一翻过去就变；离开山口，界线在山脊两边进进退退，宽窄也不一样
  const k = smooth(35.8, 37.6, lat) /* 北边本来就是沙漠，过渡窄 */, o = smooth(9, 60, Math.hypot((lon - 100.3) * 95.8, (lat - 30.5) * 111.2)), nw = nd + o * (62 * u + 34 * v), dry = smooth(-3 - 16 * o, 9 + 22 * o, nw) * smooth(10, 300 - 215 * k, e + (95 - 65 * k) * u + (38 - 18 * k) * v) * smooth(47.6, 45.6, lat + .5 * u), sea = sandAt(lon, lat), b = bogAt(lon, lat);
  if (lat > 43.8) return [dry * (1 - b), sea, b, 0]; // 北边没有绿洲，第三个数改记沼泽
  const wet = nd < 40 ? (1 - smooth(35, 185, km(VALE, lon, lat) + 40 * u + 22 * v)) * (1 - dry) * (1 - smooth(-9, 0, nw)) : 0;
  const [d, id] = oasisAt(lon, lat), q = LUSH[id]; if (q && d > -22) return [dry, sea, q[0] * smooth(-20, 20, d), q[1] * smooth(-30, 25, d + 9 * v)];
  return [dry, sea, wet, wet > 0 ? 1 : 0];
}
export function sandsRow(j: number, o: Uint8Array): void { const lat = LX.lat1 - (j + .5) / LX.h * (LX.lat1 - LX.lat0); for (let i = 0; i < LX.w; i++) { const q = sandsAt(LX.lon0 + (i + .5) / LX.w * (LX.lon1 - LX.lon0), lat); for (let k = 0; k < 4; k++) o[i * 4 + k] = Math.round(255 * clamp(q[k])); } }
const rad = (a: number) => (a * Math.PI / 180).toFixed(7);
/** 着色器里取小图。x 是这一块从第几列开始，w、h 是整张多大 */
export const sandsGLSL = (x: number, w: number, h: number): string => /* glsl */`vec4 sandsT(vec2 p){vec2 q=(p-vec2(${rad(LX.lon0)},${rad(LX.lat0)}))/vec2(${rad(LX.lon1 - LX.lon0)},${rad(LX.lat1 - LX.lat0)});if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.)return vec4(0);return textureLod(tHv,(vec2(${x}.,0.)+clamp(vec2(q.x,1.-q.y)*vec2(${LX.w}.,${LX.h}.),vec2(.5),vec2(${LX.w - .5},${LX.h - .5})))/vec2(${w}.,${h}.),0.);}`;
