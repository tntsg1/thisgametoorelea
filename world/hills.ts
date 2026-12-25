// 尘埃镇北面的丘陵：镇子在森林边的缓坡上，再往北是载具开不进去的森林和丘陵（568）。盆地在镇北还有七八公里是平的，这里从镇北两三公里起往上堆一座座百来米高的小山，
// 往北接到盆地外圈真实山体剩下的丘陵。只抬高 jinchuan.bin 的地面，离河近的地方不动，所以河网、水位和各座城都不变。山的高矮、疏密、东西多宽是推测。
// 用法：province.ts --p=jinchuan 之后跑一次：npx esbuild world/hills.ts --bundle --platform=node --format=esm --outfile=assets_src/hills.mjs && node assets_src/hills.mjs。文件头里记了 hills，跑过的不会再加一遍；跑完要重新选线
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { rim } from '../src/shared/basin.ts';
import { clamp, G, gnoise3, smooth } from '../src/shared/noise.ts';

const FILE = 'assets/earth/jinchuan.bin', LON = 107.48, LAT = 26.8, KX = 99.2, KY = 111.195, n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
/** 小山有多高（米）。x 往东、n 往北，单位公里，原点在尘埃镇；river 是离最近的河多少公里 */
export function hill(x: number, n: number, e: number, river: number): number {
  const s = n - 1.9 - 1.1 * n3(x / 5.3, n / 5.3, 13.1), k = smooth(0, 4, s) * smooth(-27, -20, x + 3 * n3(n / 6, 2.2, 7.7)) * smooth(23.5, 17, x + 3 * n3(n / 6, 5.2, 9.7)) * smooth(11, 2.5, e); if (k <= 0) return 0;
  const r = clamp(.46 + 1.05 * n3(x / 2.3, n / 2.3, 31.4) + .42 * n3(x / 1.15, n / 1.15, 37.9)) ** 1.15; return k * (14 + 128 * r) * smooth(.14, .85, river);
}
/** 河线：经纬度，按格子收着，查最近的 */
function streams(): (lon: number, lat: number) => number {
  const b = readFileSync('assets/earth/jinchuan_rivers.bin'), hl = b.readUInt32LE(4), m = JSON.parse(b.subarray(8, 8 + hl).toString()), by = inflateSync(b.subarray(8 + hl)), n: number = m.n, [w, e, s, t] = m.box as number[], C = [[w, (e - w) / 65535], [s, (t - s) / 65535]].map(([a, k], q) => { const o = new Float64Array(n); for (let i = 0, p = 0; i < n; i++) { p = p + (by[q * n + i] | by[q * n + i + n * 4] << 8) & 0xffff; o[i] = a + p * k; } return o; }), S: number[][] = []; let o = 0;
  for (const c of m.len as number[]) { for (let i = o; i + 1 < o + c; i++) { const p = [(C[0][i] - LON) * KX, (C[1][i] - LAT) * KY, (C[0][i + 1] - LON) * KX, (C[1][i + 1] - LAT) * KY]; if (Math.max(p[0], p[2]) > -32 && Math.min(p[0], p[2]) < 28 && Math.max(p[1], p[3]) > -2 && Math.min(p[1], p[3]) < 36) S.push(p); } o += c; }
  return (x, y) => { let d = 9; for (const [ax, ay, bx, by] of S) { if (Math.min(ax, bx) - x > d || x - Math.max(ax, bx) > d || Math.min(ay, by) - y > d || y - Math.max(ay, by) > d) continue; const ex = bx - ax, ey = by - ay, u = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)); d = Math.min(d, Math.hypot(x - ax - ex * u, y - ay - ey * u)); } return d; };
}
{ const b = readFileSync(FILE), hl = b.readUInt32LE(4), m = JSON.parse(b.subarray(8, 8 + hl).toString()); if (m.hills) { console.log('已经加过了，要重做先重算 jinchuan.bin'); process.exit(0); }
  const by = inflateSync(b.subarray(8 + hl)), w: number = m.w, h: number = m.h, n = w * h, near = streams(), at = (A: Int16Array, c: number, x: number, y: number) => !y ? x ? A[c - 1] : 0 : !x ? A[c - w] : A[c - 1] + A[c - w] - A[c - w - 1], A = new Int16Array(n); for (let y = 0, c = 0; y < h; y++) for (let x = 0; x < w; x++, c++) A[c] = (by[c] | by[c + n] << 8) + at(A, c, x, y);
  let cells = 0, top = 0; for (let y = 0, c = 0; y < h; y++) for (let x = 0; x < w; x++, c++) { const lon = m.lon0 + (m.lon1 - m.lon0) * (x + .5) / w, lat = m.lat1 - (m.lat1 - m.lat0) * (y + .5) / h, X = (lon - LON) * KX, N = (lat - LAT) * KY; if (X < -31 || X > 27 || N < 1 || N > 34) continue; const u = hill(X, N, rim(lon, lat), 9); if (u < .05) continue; const v = hill(X, N, rim(lon, lat), near(X, N)); if (v < .05) continue; A[c] += Math.round(v / m.scale); cells++; top = Math.max(top, v); }
  const out = Buffer.from(by); for (let y = 0, c = 0; y < h; y++) for (let x = 0; x < w; x++, c++) { const d = A[c] - at(A, c, x, y) & 0xffff; out[c] = d & 255; out[c + n] = d >> 8; } const head = Buffer.from(JSON.stringify({ ...m, hills: 1 })), pre = Buffer.alloc(8); b.copy(pre, 0, 0, 4); pre.writeUInt32LE(head.length, 4); writeFileSync(FILE, Buffer.concat([pre, head, deflateSync(out, { level: 9 })])); console.log('尘埃镇北面的丘陵：', cells, '格，约', (cells * (m.lon1 - m.lon0) / w * KX * (m.lat1 - m.lat0) / h * KY).toFixed(0), '平方公里，最高', top.toFixed(0), '米'); }
