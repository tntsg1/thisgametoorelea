// 海涯行省的“天国”：哪里长着菌毯、哪里只剩黑土，随章节变。主线程用它给地面着色器做一张小图，天气按镜头所在的地方加雾。
// 章节依据：第三阶段到第四阶段约一个月（600），601 章全省进入第四阶段；756 章起联军由北往南清，七万平方公里（772）、一半（790）、八成七（801），803 章瓦解；以后黑土慢慢长回草木。
import { HV } from './heaven.data.ts';
import { smooth } from './noise.ts';
export { HV };
const lerp = (T: readonly (readonly [number, number])[], v: number) => { if (v <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (v - a) / (b - a); } return T[T.length - 1][1]; };
const GROW = [[540, 0], [575, .16], [590, .30], [597, .70], [601, 1]] as const, CLEAR = [[756, 0], [758, .006], [764, .022], [772, .105], [790, .5], [801, .87], [803, .96], [806, 1.03]] as const, WHEN = CLEAR.map(([a, b]) => [b, a] as const);
let amt: Uint8Array | undefined, rank: Uint8Array | undefined, cells: Uint8Array | undefined, at = -1;
const open = async (s: string) => { const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)), u = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); for (let i = 0; i < u.length; i++) if (i % HV.w) u[i] = u[i] + u[i - 1] & 255; return u; };
export const loadHeaven = async () => { [amt, rank] = await Promise.all([open(HV.amt), open(HV.rank)]); at = -1; };
/** 每格两个数（0–255）：活着的菌毯；黑土（活着的和刚死的都算）。行从北到南。还没读好时没有 */
export function heavenCells(ch: number): Uint8Array | undefined {
  if (!amt || !rank) return; if (at === ch) return cells; at = ch; const o = cells ??= new Uint8Array(HV.w * HV.h * 2), g = lerp(GROW, ch), f = lerp(CLEAR, ch);
  for (let i = 0; i < amt.length; i++) { const a = amt[i]; if (!a) { o[i * 2] = o[i * 2 + 1] = 0; continue; } const r = rank[i] / 250, live = f <= 0 ? 1 : smooth(f - .004, f + .012, r), old = f <= 0 ? 0 : ch - lerp(WHEN, r); o[i * 2] = Math.round(a * g * live); o[i * 2 + 1] = Math.round(a * g * (old <= 0 ? 1 : Math.max(live, 1 - smooth(10, 130, old)))); }
  return o;
}
/** 一处的菌毯程度 0–1 */
export function heavenAt(lon: number, lat: number, ch: number, k = 0): number {
  const c = heavenCells(ch), x = (lon - HV.lon0) / (HV.lon1 - HV.lon0) * HV.w - .5, y = (HV.lat1 - lat) / (HV.lat1 - HV.lat0) * HV.h - .5; if (!c || !(x > 0 && y > 0 && x < HV.w - 1 && y < HV.h - 1)) return 0;
  const i = x | 0, j = y | 0, u = x - i, v = y - j, q = (a: number, b: number) => c[((j + b) * HV.w + i + a) * 2 + k]; return ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v) / 255;
}
/** 没长菌的废城上空雾薄一些：[经度, 纬度, 公里, 从哪章起, 剩几成]。海北市、广田市（796），联盟在城南修好基地以后那一带更淡（798） */
const THIN = [[108.1, 22.6, 7, 0, .5], [107.585, 23.295, 9, 0, .5], [108.104, 22.562, 6, 798, .3]] as const;
/** 卫府荒原在菌毯外面：平时飘不过去，天是晴的；746 那一晚雾突然涌过卫河，751 打完才散 */
const BASE = { lon: 107.985, lat: 24.045, from: 746, to: 751 } as const;
/** 雾的浓淡：菌毯放出来的雾会飘进中间没长菌的废城，只是薄一些 */
export function mistAt(lon: number, lat: number, ch: number): number {
  const w = 1 - smooth(4.6, 6.6, Math.hypot((lon - BASE.lon) * .913, lat - BASE.lat) * 111.2), m = w < 1 ? drift(lon, lat, ch) : 0; return w ? m * (1 - w) + w * (ch >= BASE.from && ch < BASE.to ? .92 : 0) : m;
}
function drift(lon: number, lat: number, ch: number): number {
  const h = heavenAt(lon, lat, ch), c = Math.cos(lat * Math.PI / 180); let k = 1; for (const [a, b, r, t, f] of THIN) if (ch >= t) { const d = Math.hypot((lon - a) * c, lat - b) * 111.2; if (d < r * 1.9) k = Math.min(k, f + (1 - f) * smooth(r * .8, r * 1.9, d)); }
  if (h > .95) return h * k; let s = 0; for (let i = 0; i < 8; i++) s += heavenAt(lon + Math.cos(i * .7854) * .11, lat + Math.sin(i * .7854) * .1, ch); return Math.max(h, s / 8 * .72) * k;
}
