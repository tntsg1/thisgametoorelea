// 海岸有多开阔：外海的岬角和长滩是 1，溺谷、内湾、河口是 0。terrain.ts 按它分沙滩、礁石和红树林滩。
// 海涯和百越各一份。百越南岸是几百公里的沼泽林，海面虽然开阔，岸上全是泥，所以背后越低平越偏向红树林滩，隔一段露出一片沙滩。
// 用法：npx esbuild world/shore.ts --bundle --platform=node --format=esm --outfile=assets_src/shore.mjs && node assets_src/shore.mjs（haiya.bin、baiyue.bin 重做以后要重跑）
import { readFileSync, writeFileSync } from 'node:fs';
import { D2R, R } from '../src/shared/geo.ts';
import { decodePlanes, sampleGrid } from '../src/shared/terrain.ts';
import { G, gnoise3, smooth } from '../src/shared/noise.ts';
import { MANTOU, SHUTIAO, YOUTIAO } from './baiyue.ts';
interface Set { id: string; lon: [number, number]; lat: [number, number]; /** 从哪几条边界的水面算起（下、上、左、右） */ from: string; /** 有名字的滩：不管算出来多隐蔽都是沙滩（经纬度，公里，最低值） */ beach: [number, number, number, number][]; /** 背后是低平沼泽的岸有多偏向红树林滩 */ swamp?: (lon: number, lat: number) => number }
const SETS: Set[] = [
  /* 一号的登陆滩、金色海岸号搁浅的滩 */ { id: 'haiya', lon: [104.8, 117.4], lat: [20, 23.2], from: '下', beach: [[108.40, 21.645, 7, .62], [112.292, 21.512, 3.2, .62]] },
  /* 三座港口。半岛东岸对着外海，多是长沙滩 */ { id: 'baiyue', lon: [99, 107.6], lat: [-2.6, 6.6], from: '下上左右', beach: [[SHUTIAO[0], SHUTIAO[1], 4.6, .66], [103.853, 1.279, 2.4, .62], [YOUTIAO[0], YOUTIAO[1], 3.6, .66], [MANTOU[0], MANTOU[1], 3.2, .62]], swamp: (lon, lat) => lon > 103.35 && lat > 1.45 || lat > 5.9 ? .3 : 1 },
  /* 银月湾有自己的细层，这里管两边的外海岸 */ { id: 'tuofeng', lon: [90.7, 94.1], lat: [20, 23.2], from: '下左', beach: [] },
  /* 婆罗中部：西岸和东岸都对着外海，港湾里是滩涂 */ { id: 'poluo', lon: [72.3, 83.4], lat: [15.6, 21.2], from: '下左右', beach: [] },
  /* 塔桑河口：西岸是对着外海的沙岸，东边全是红树林 */ { id: 'mengma', lon: [84.3, 89.8], lat: [19, 23.2], from: '下左右', beach: [], swamp: (lon) => lon > 88.05 ? 1 : 0 },
];
const K = 40, DEG = D2R * R, FAR = 24000, N = 36, out: string[] = [];
for (const C of SETS) {
const b = readFileSync(`assets/earth/${C.id}.bin`), pv = (await decodePlanes(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer))[0];
const LON0 = C.lon[0], LAT0 = C.lat[0], W = Math.round((C.lon[1] - LON0) * K) + 1, H = Math.round((C.lat[1] - LAT0) * K) + 1;
const wet = (lon: number, lat: number) => lon < pv.lon0 + .02 || lon > pv.lon1 - .02 || lat < pv.lat0 + .02 ? true : lat > pv.lat1 ? false : sampleGrid(pv, lon, lat) < .58;
// 连着外海的水面。不连的是水塘，按最隐蔽的内湾算
const sea = new Uint8Array(pv.w * pv.h); { const q: number[] = [], S = pv.scale ?? 1, put = (c: number) => { if (!sea[c] && pv.data[c] * S < .58) { sea[c] = 1; q.push(c); } }; for (let x = 0; x < pv.w; x++) { if (C.from.includes('下')) put((pv.h - 1) * pv.w + x); if (C.from.includes('上')) put(x); } for (let y = 0; y < pv.h; y++) { if (C.from.includes('左')) put(y * pv.w); if (C.from.includes('右')) put(y * pv.w + pv.w - 1); } while (q.length) { const c = q.pop()!, x = c % pv.w; if (x) put(c - 1); if (x < pv.w - 1) put(c + 1); if (c >= pv.w) put(c - pv.w); if (c < pv.w * (pv.h - 1)) put(c + pv.w); } }
const open_ = (lon: number, lat: number) => { const x = Math.floor((lon - pv.lon0) / (pv.lon1 - pv.lon0) * pv.w), y = Math.floor((pv.lat1 - lat) / (pv.lat1 - pv.lat0) * pv.h); return x < 0 || y < 0 || x >= pv.w || y >= pv.h || !!sea[y * pv.w + x]; };
const V = new Float32Array(W * H).fill(-1);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const lon = LON0 + i / K, lat = LAT0 + j / K, kx = DEG * Math.cos(lat * D2R); let land = 0, best = 1e9, bx = 0, by = 0, pond = 0; // 格子附近既有海又有陆才算海岸；从离格子中心最近的水面往外看
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const a = lon + x * 450 / kx, c = lat + y * 450 / DEG; if (!wet(a, c)) land++; else if (!open_(a, c)) pond++; else { const d = x * x + y * y; if (d < best) { best = d; bx = a; by = c; } } }
  if (land && best > 1e8 && pond) { V[j * W + i] = 0; continue; } if (!land || best > 1e8) continue; let s = 0; for (let k = 0; k < N; k++) { const w = k / N * 2 * Math.PI, dx = Math.cos(w), dy = Math.sin(w); let d = 0; while (d < FAR && wet(bx + dx * d / kx, by + dy * d / DEG)) d += 500; s += Math.min(1, d / FAR); } let v = Math.min(1, s / N * 2.3);
  if (C.swamp) { let low = 0, n = 0; for (let y = -8; y <= 8; y += 2) for (let x = -8; x <= 8; x += 2) { const a = lon + x * 450 / kx, c = lat + y * 450 / DEG; if (wet(a, c)) continue; n++; if (sampleGrid(pv, a, c) < 5) low++; } gnoise3(lon * 5.5, lat * 5.5, 3.1); const pocket = smooth(.16, .34, G.v); v *= 1 - .82 * smooth(.3, .7, n ? low / n : 1) * (1 - .8 * pocket) * C.swamp(lon, lat); }
  V[j * W + i] = v;
  for (const [a, c, r, v] of C.beach) if (Math.hypot((a - lon) * kx, (c - lat) * DEG) < r * 1000) V[j * W + i] = Math.max(V[j * W + i], v);
}
// 没有海岸的格子用邻近的值填，插值时才不会掉到零
for (let it = 0; it < 8; it++) { const o = V.slice(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (V[j * W + i] >= 0) continue; let s = 0, n = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const a = i + x, c = j + y; if (a >= 0 && c >= 0 && a < W && c < H && V[c * W + a] >= 0) { s += V[c * W + a]; n++; } } if (n) o[j * W + i] = s / n; } V.set(o); }
// 十六级，逐行游程编码：两个字母一段，值和长度
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-'; let s = '', run = 0, last = -1; const put = () => { while (run > 0) { const n = Math.min(64, run); s += A[last] + A[n - 1]; run -= n; } }; for (const v of V) { const q = v < 0 ? 0 : 1 + Math.round(v * 15); if (q !== last) { put(); last = q; run = 0; } run++; } put();
out.push(`{ lon0: ${LON0}, lat0: ${LAT0}, k: ${K}, w: ${W}, h: ${H}, s: '${s}' }`);
const h = [0, 0, 0, 0, 0]; for (const v of V) if (v >= 0) h[Math.min(4, Math.floor(v * 5))]++; console.log(C.id, W, H, s.length, '字节', h.join(' '));
}
writeFileSync('src/shared/shore.data.ts', `// 由 world/shore.ts 从 haiya.bin、baiyue.bin、tuofeng.bin、poluo.bin 生成，不要手改。海岸的开阔程度，每度 ${K} 格，行从南到北。\nexport const SHORES = [\n  ${out.join(',\n  ')},\n] as const;\n`);
