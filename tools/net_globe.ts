// 见 net_globe.mjs。归属不直接写死：只记每一格属于哪一片，运行时再按章节查这一片归谁。
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { llToDir } from '../src/shared/geo.ts';
import { noise3 } from '../src/shared/noise.ts';
import { decodeHeights, sampleGrid } from '../src/shared/terrain.ts';
import { META, ownerOf, PLACES, provinceOf } from '../src/atlas/data.ts';
import { polygons, spot, spotLL } from '../src/atlas/places.ts';
import { COLS, LAT0, ROWS, STEP, stamp } from '../src/net/fx/earthdata.ts';

const b = readFileSync('assets/earth/height_lo.bin'), G = await decodeHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), chs = [...new Set(Object.values(META.own).flatMap(r => r.map(x => x[0])))].sort((a, z) => a - z), sig = (id: string) => chs.map(c => ownerOf(id, c) ?? '').join();
// 种子：有位置的地点。归属历史完全一样的算同一片
const groups: string[] = [], by = new Map<string, number>(), seeds = new Map<string, { d: number[]; g: number; r: number }[]>(), at = (id: string) => { const k = sig(id); let g = by.get(k); if (g === undefined) { by.set(k, g = groups.length); groups.push(id); } return g; };
for (const p of PLACES) { const pr = provinceOf(p.id); if (!pr || p.same || p.kind === 'virtual' || p.kind === 'ship') continue; const s = spot(p.id, 630); if (!s || s.how === 'parent') continue; const l = spotLL(s); (seeds.get(pr) ?? seeds.set(pr, []).get(pr)!).push({ d: llToDir(l.lon, l.lat), g: at(p.id), r: pr === p.id ? (META.areas[p.id]?.[0] ?? 0) * .42 / 6371 : 0 }); }
const polys = polygons().map(q => ({ ...q, g: q.id ? at(q.id) : 254, x0: Math.min(...q.p.map(a => a[0])), x1: Math.max(...q.p.map(a => a[0])), y0: Math.min(...q.p.map(a => a[1])), y1: Math.max(...q.p.map(a => a[1])) })), inside = (p: [number, number][], x: number, y: number) => { let v = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) v = !v; return v; };
const H = new Uint8Array(ROWS * COLS), A = new Uint8Array(ROWS * COLS).fill(255), wrap = (x: number) => x > 180 ? x - 360 : x;
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
  const lon = -180 + i * STEP, lat = LAT0 + j * STEP, k = j * COLS + i, e = sampleGrid(G, wrap(lon + .01), lat); if (e <= 0) continue; H[k] = Math.max(1, Math.min(255, Math.round(Math.sqrt(e / 8000) * 255))); A[k] = 254;
  const q = polys.find(q => lon >= q.x0 && lon <= q.x1 && lat >= q.y0 && lat <= q.y1 && inside(q.p, lon, lat)); if (!q) continue; const S = q.id && seeds.get(q.id); if (!S?.length) { A[k] = q.g; continue; } const d = llToDir(lon, lat); let m = 9; for (const s of S) { const v = Math.acos(Math.min(1, d[0] * s.d[0] + d[1] * s.d[1] + d[2] * s.d[2])) - s.r; if (v < m) { m = v; A[k] = s.g; } } /* 沙漠里一座城只算周围两百多公里，别把半个大荒漠都划给它 */ if (m > .034 * (1 + .55 * noise3(d[0] * 22, d[1] * 22, d[2] * 22) + .25 * noise3(d[0] * 60, d[1] * 60, d[2] * 60)) && (q.id === 'dahuangmo' || q.id === 'luoxia')) A[k] = q.g;
}
// 界线：沿格子边把两边不同的地方连起来，磨圆。海岸的一边记 255
const lines: number[] = [], cell = (i: number, j: number) => j < 0 || j >= ROWS ? 255 : A[j * COLS + (i + COLS) % COLS], adj = new Map<string, Map<number, number[]>>(), put = (a: number, z: number, x: number, y: number) => { if (a === z) return; const key = Math.min(a, z) + '|' + Math.max(a, z), m = adj.get(key) ?? adj.set(key, new Map()).get(key)!; (m.get(x) ?? m.set(x, []).get(x)!).push(y); (m.get(y) ?? m.set(y, []).get(y)!).push(x); }, W = COLS + 1;
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = cell(i, j); if (i + 1 < COLS) put(a, cell(i + 1, j), j * W + i + 1, (j + 1) * W + i + 1); if (j + 1 < ROWS) put(a, cell(i, j + 1), (j + 1) * W + i, (j + 1) * W + i + 1); }
let n = 0; for (const [key, m] of adj) {
  const [ga, gb] = key.split('|').map(Number), used = new Set<string>(), id = (a: number, z: number) => a < z ? a + ',' + z : z + ',' + a, walk = (a: number, z: number) => { const P = [a]; let p = a, c = z; for (;;) { used.add(id(p, c)); P.push(c); const nx = m.get(c)!.find(q => !used.has(id(c, q))); if (nx === undefined || m.get(c)!.length > 2 && ga !== gb && c === a) break; p = c; c = nx; } emit(P); };
  const emit = (I: number[]) => { const closed = I[0] === I.at(-1); if (I.length < (gb === 255 ? 9 : 5)) return; let P = I.map(v => [-180 + (v % W - .5) * STEP, LAT0 + (Math.floor(v / W) - .5) * STEP]); for (let t = 0; t < 5; t++) P = P.map((q, i) => { if (!closed && (!i || i === P.length - 1)) return q; const a = P[i ? i - 1 : P.length - 2], z = P[i < P.length - 1 ? i + 1 : 1]; return [q[0] * .5 + (a[0] + z[0]) * .25, q[1] * .5 + (a[1] + z[1]) * .25]; });
    const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const dp = (a: number, z: number) => { let bd = .035, k = -1; const dx = P[z][0] - P[a][0], dy = P[z][1] - P[a][1], L = Math.hypot(dx, dy); for (let i = a + 1; i < z; i++) { const d = L < 1e-6 ? Math.hypot(P[i][0] - P[a][0], P[i][1] - P[a][1]) : Math.abs((P[i][0] - P[a][0]) * dy - (P[i][1] - P[a][1]) * dx) / L; if (d > bd) { bd = d; k = i; } } if (k > 0) { keep[k] = 1; dp(a, k); dp(k, z); } }; if (closed) { const h = P.length >> 1; keep[h] = 1; dp(0, h); dp(h, P.length - 1); } else dp(0, P.length - 1); const Q = P.filter((_, i) => keep[i]); lines.push(Q.length, ga * 256 + gb, ...Q.flatMap(q => [Math.round(q[0] * 100), Math.round(q[1] * 100)])); n += Q.length; };
  for (const [a, l] of m) if (l.length !== 2) for (const z of l) if (!used.has(id(a, z))) walk(a, z); for (const [a, l] of m) for (const z of l) if (!used.has(id(a, z))) walk(a, z);
}
// 高度和归属存成和左边一格的差，压缩后小得多
const diff = (p: Uint8Array) => p.map((v, i) => i % COLS ? v - p[i - 1] & 255 : v), L = Int16Array.from(lines, v => v > 32767 ? v - 65536 : v), head = new TextEncoder().encode(JSON.stringify({ groups, stamp: stamp(), lines: L.length }).padEnd(4096)), out = Buffer.concat([head, diff(H), diff(A), new Uint8Array(L.buffer)]), z = gzipSync(out, { level: 9 }); writeFileSync('assets/net/earth.bin', z);
const land = A.reduce((s, v) => s + +(v < 255), 0); console.log(`片 ${groups.length}：${groups.join(' ')}\n陆地 ${land} 格，已划分 ${A.reduce((s, v) => s + +(v < 254), 0)} 格，界线 ${adj.size} 组 ${n} 点，文件 ${(z.length / 1024).toFixed(0)} KB`);
