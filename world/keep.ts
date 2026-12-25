// 已经盖了场地的山：重新生成一个省时，这一片的高程和河线照原来的样子放回去。侵蚀换一条流路，山沟就能差出上百米，照着山壁修的洞口、隧道口会悬空。
// 文件：KEP1 | u32 头长 | JSON | deflate(高程 int16，×10；河线 float32：经度、纬度、水位、半宽)。从生成好的一版里截下来：
//   npx esbuild world/keep.ts --bundle --platform=node --format=esm --outfile=assets_src/keep.mjs && node assets_src/keep.mjs assets/earth/haiya.bin assets/earth/haiya_rivers.bin world/keep-haiya.bin
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { bank } from '../src/shared/basin.ts';
import { smooth } from '../src/shared/noise.ts';
import { decodePlanes } from '../src/shared/terrain.ts';
import { decodeStreams } from '../src/shared/water.ts';
import type { Grid } from './kit.ts';
import type { Chan } from './plain.ts';

/** 卫河南岸：十峰山、府山基地、莱山市 */ const BOX = [107.5, 108.3, 23.3, 24.02] as const;
const held = (lon: number, lat: number): number => { if (lon < BOX[0] || lon > BOX[1] || lat < BOX[2] || lat > BOX[3]) return 0; const d = bank(lon, lat).d; return smooth(-.24, -.5, d) * smooth(BOX[0], BOX[0] + .1, lon) * smooth(108.2, 108.11, lon) * smooth(BOX[2], BOX[2] + .1, lat); };
const ab = (f: string) => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; }, most = (l: { lon: number[]; lat: number[] }) => { let k = 0; for (let i = 0; i < l.lon.length; i++) if (held(l.lon[i], l.lat[i]) > .5) k++; return k > l.lon.length / 2; };

export function putBack(file: string, g: Grid, z: Float32Array, lines: Chan[], log: (...a: unknown[]) => void): void {
  if (!existsSync(file)) return; const b = readFileSync(file), n = b.readUInt32LE(4), h = JSON.parse(b.subarray(8, 8 + n).toString()) as { w: number; h: number; k: number; len: number[] }, u = inflateSync(b.subarray(8 + n)), H = new Int16Array(u.buffer.slice(u.byteOffset, u.byteOffset + h.w * h.h * 2)), F = new Float32Array(u.buffer.slice(u.byteOffset + h.w * h.h * 2, u.byteOffset + u.length)); if (h.k !== g.k) throw new Error('keep：格子不一样');
  const ox = Math.round((BOX[0] - g.box.lon0) * g.k), oy = Math.round((g.box.lat1 - BOX[3]) * g.k); let m = 0; for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) { const c = (y + oy) * g.w + x + ox, t = held(g.lon(x + ox), g.lat(y + oy)); if (t > 0) { z[c] += (H[y * h.w + x] / 10 - z[c]) * t; m++; } }
  // 河线：这一片里的整条换掉；换完以后断了头的，接到最近的河上
  const kept: Chan[] = []; let p = 0; for (const l of h.len) { const o: Chan = { lon: [], lat: [], lv: [], hw: [] }; for (let i = p; i < p + l; i++) { o.lon.push(F[i * 4]); o.lat.push(F[i * 4 + 1]); o.lv.push(F[i * 4 + 2]); o.hw.push(F[i * 4 + 3]); } p += l; kept.push(o); } const before = lines.length, rest = lines.filter(l => l.main || !most(l)); lines.length = 0; lines.push(...rest, ...kept);
  const c = Math.cos(23.7 * Math.PI / 180), near = (L: Chan, x: number, y: number) => { let d = 1e9, X = 0, Y = 0, V = 0; for (const l of lines) if (l !== L) for (let i = 0; i + 1 < l.lon.length; i++) { const ex = (l.lon[i + 1] - l.lon[i]) * c, ey = l.lat[i + 1] - l.lat[i], px = (x - l.lon[i]) * c, py = y - l.lat[i]; if (Math.abs(px) > .05 || Math.abs(py) > .05) continue; const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey || 1))), e = Math.hypot(px - ex * t, py - ey * t); if (e < d) { d = e; X = l.lon[i] + (l.lon[i + 1] - l.lon[i]) * t; Y = l.lat[i] + ey * t; V = l.lv[i] + (l.lv[i + 1] - l.lv[i]) * t; } } return { d, X, Y, V }; };
  let tied = 0; for (const L of lines) { if (L.main) continue; const e = L.lon.length - 1, x = L.lon[e], y = L.lat[e]; if (x < BOX[0] - .1 || x > BOX[1] + .1 || y < BOX[2] - .1 || y > BOX[3] + .03) continue; const q = near(L, x, y); if (q.d < 2e-4 || q.d > .03) continue; L.lon.push(q.X); L.lat.push(q.Y); L.lv.push(Math.min(q.V, L.lv[e])); L.hw.push(L.hw[e]); tied++; }
  log('照旧放回', m, '格，河线', before - rest.length, '条换成', kept.length, '条，接上断头', tied);
}
if (process.argv[1]?.endsWith('keep.mjs')) {
  const [, , hf, rf, out] = process.argv, [pv] = await decodePlanes(ab(hf)), st = await decodeStreams(ab(rf)), k = Math.round(pv.w / (pv.lon1 - pv.lon0)), w = Math.round((BOX[1] - BOX[0]) * k), h = Math.round((BOX[3] - BOX[2]) * k), ox = Math.round((BOX[0] - pv.lon0) * k), oy = Math.round((pv.lat1 - BOX[3]) * k), H = new Int16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = Math.round(pv.data[(y + oy) * pv.w + x + ox] * pv.scale! * 10);
  const len: number[] = [], F: number[] = [], main = new Set(st.main.map(m => m.line)); let p = 0; st.len.forEach((n, li) => { const l = { lon: [...st.lon.slice(p, p + n)], lat: [...st.lat.slice(p, p + n)] }; if (!main.has(li) && most(l)) { len.push(n); for (let i = p; i < p + n; i++) F.push(st.lon[i], st.lat[i], st.lv[i], st.hw[i]); } p += n; });
  const j = Buffer.from(JSON.stringify({ w, h, k, len })), pre = Buffer.alloc(8); pre.write('KEP1'); pre.writeUInt32LE(j.length, 4); const d = deflateSync(Buffer.concat([Buffer.from(H.buffer), Buffer.from(new Float32Array(F).buffer)]), { level: 9 }); writeFileSync(out, Buffer.concat([pre, j, d])); console.log(out, w, h, '河线', len.length, d.length, '字节');
}
