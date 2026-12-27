// 算大荒漠的小图：哪里是荒漠、沙有多厚、废城多密、离主缆近不近，写进 src/shared/waste.data.ts。
// 用法：npx esbuild world/waste.ts --bundle --platform=node --format=esm --external:node:* --outfile=assets_src/waste.mjs && node assets_src/waste.mjs
import { writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { clamp, G, gnoise3, smooth } from '../src/shared/noise.ts';
import { BX, BY } from '../src/shared/cable.ts';
import { BASE, faceXY, onFace, WS, ZONES } from '../src/shared/waste.ts';
type P = readonly [number, number];
const n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
/** 省界的粗略走向，海上的部分画宽一点。和 world/layout.py 一致 */
const EDGE: readonly P[] = [[60.2, 23.4], [60.4, 27], [62.5, 31.5], [60, 36.6], [50, 36.4], [38, 36.8], [33, 31.4], [28, 30.6], [10, 31.4], [-8, 30], [-14, 28.4], [-20, 26], [-20, 3], [8, 0], [8, -20], [16, -37], [36, -34], [46, -12], [56, 8], [60, 20]];
function edge(x: number, y: number): number { let d = 1e9, o = false; for (let i = 0, j = EDGE.length - 1; i < EDGE.length; j = i++) { const [ax, ay] = EDGE[j], [bx, by] = EDGE[i], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(ax + ex * t - x, ay + ey * t - y)); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) o = !o; } return o ? d : -d; }
const segD = (x: number, y: number, a: P, b: P): number => { const ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey)); return Math.hypot(a[0] + ex * t - x, a[1] + ey * t - y); };
/** 算小图用：一处的荒漠、沙、废城 */
function raw(lon: number, lat: number): [number, number, number] {
  const u = n3(lon * .31, lat * .33, 91.3), v = n3(lon * .9, lat * .95, 92.7), w = n3(lon * 2.3, lat * 2.4, 94.1), e = edge(lon, lat);
  /* 最南端靠海的地方还有草（永夜港一带），往北才荒下去 */ const D = smooth(-.4, 1.6, e + .7 * u + .35 * v) * smooth(-33.6, -30.6, lat + .9 * u + .4 * v);
  const S = D * clamp(.40 + .85 * u + .62 * v + .30 * w), n = (k: number, f: number) => n3(lon * f, lat * f, k), x = lon + 3.1 * n(96.2, .13) + 1.5 * n(97.1, .37) + .5 * v, y = lat + 3.1 * n(98.4, .13) + 1.5 * n(99.2, .37) + .5 * n(99.8, .9), C: P = [BASE.lon, BASE.lat];
  /* 城市群不是一团一团的圆：范围按大起伏推进推出，中间留着没盖楼的荒地 */ const m = .62 + 1.05 * n(101.3, .21) + .6 * n(102.9, .55); let U = smooth(1, .18, Math.hypot(x - C[0], (y - C[1]) * 1.25) / 8.2) * clamp(m + .35);
  for (const z of ZONES) { U = Math.max(U, smooth(1, .1, Math.hypot((x - z.at[0]) / z.r[0], (y - z.at[1]) / z.r[1]) / 1.42) * clamp(m + .22), .84 * smooth(2.7, .5, segD(x, y, C, z.at)) * clamp(m + .12)); }
  /* 四区之间也有连着的路和镇子 */ for (let i = 0; i < 4; i++) { const a = ZONES[[0, 1, 3, 2][i]].at, b = ZONES[[1, 3, 2, 0][i]].at; U = Math.max(U, .6 * smooth(1.5, .3, segD(x, y, a, b)) * clamp(m + .05)); }
  return [D, S, U * D];
}
const N = WS.w * WS.h, v = new Uint8Array(N * 4), z = new Uint8Array(N * 4), B = (q: number) => Math.round(63 * clamp(q));
for (let j = 0; j < WS.h; j++) { const lat = WS.lat1 - (j + .5) / WS.h * (WS.lat1 - WS.lat0); for (let i = 0; i < WS.w; i++) {
  const lon = WS.lon0 + (i + .5) / WS.w * (WS.lon1 - WS.lon0), k = j * WS.w + i, q = raw(lon, lat); let c = 0;
  if (onFace(lon)) { const [x, y] = faceXY(lon, lat); c = smooth(1.1e5, 4e4, Math.abs(y - BY)) * smooth(-9e4, -3e4, x - BX) * smooth(2.11e6, 2.05e6, x - BX); }
  [q[0], q[1], q[2], c].forEach((e, m) => v[m * N + k] = B(e));
} }
for (let m = 0; m < 4; m++) for (let i = 0; i < N; i++) z[m * N + i] = i % WS.w ? v[m * N + i] - v[m * N + i - 1] & 63 : v[m * N + i];
const b = deflateRawSync(z, { level: 9 }).toString('base64'); writeFileSync('src/shared/waste.data.ts', `// world/waste.ts 生成，不要手改。四层，每格六位，逐差以后压缩\nexport const WD = '${b}';\n`); console.log('字节', b.length);
