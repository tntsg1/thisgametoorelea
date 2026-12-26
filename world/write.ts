// 写出一个省的高程和河网。河谷行省的格式更早，仍由 province.ts 自己写，逐字节不变。
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { clamp, smooth } from '../src/shared/noise.ts';
import type { Box } from '../src/shared/terrain.ts';
import { blur, Grid } from './kit.ts';
import type { Chan } from './plain.ts';
import type { Region } from './regions.ts';

/** 按范围剪开折线：box 外的段落扔掉，跨边的一段留一个外点。西边入省的大河在省界上慢慢变宽，不突然冒出来 */
export function clip(L: Chan, b: Box, pad: number): Chan[] {
  const out: Chan[] = [], ok = (i: number) => L.lon[i] > b.lon0 - pad && L.lon[i] < b.lon1 + pad && L.lat[i] > b.lat0 - pad && L.lat[i] < b.lat1 + pad; let s = -1;
  for (let i = 0; i <= L.lon.length; i++) { const q = i < L.lon.length && ok(i); if (q && s < 0) s = i; if (!q && s >= 0) { if (i - s > 1) { const f = (a: number[]) => a.slice(s, i); out.push({ ...L, lon: f(L.lon), lat: f(L.lat), lv: f(L.lv), hw: f(L.hw) }); } s = -1; } } return out;
}
/** 把坐标取到文件里能存的格点上（约十米）。先取整再查相交，存下来的才和查过的一样 */
export function snap(L: Chan, b: Box): void { const f = (v: number, a: number, e: number) => a - .1 + Math.round((v - a + .1) / (e - a + .2) * 65535) / 65535 * (e - a + .2); L.lon = L.lon.map(v => f(v, b.lon0, b.lon1)); L.lat = L.lat.map(v => f(v, b.lat0, b.lat1)); }
export async function write(g: Grid, z: Float32Array, lk: Float32Array, lines: Chan[], r: Pick<Region, 'height' | 'streams' | 'high'>, b: Box, out: string, log: (...a: unknown[]) => void): Promise<void> {
  const k = g.k, w = Math.round((b.lon1 - b.lon0) * k), h = Math.round((b.lat1 - b.lat0) * k), ox = Math.round((b.lon0 - g.box.lon0) * k), oy = Math.round((g.box.lat1 - b.lat1) * k), N = w * h, SC = r.high ? 4 : 10, rough = blur(Float32Array.from(z, (v, c) => c % g.w ? Math.abs(v - z[c - 1]) : 0), g.w, g.h, 6, 1), H = new Int16Array(N), L = new Int16Array(N);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const c = (y + oy) * g.w + x + ox, q = rough[c] > 24 ? 20 : rough[c] > 7 ? 10 : rough[c] > 2 ? 5 : 1; H[i] = clamp(Math.round(z[c] * SC / q) * q, -32768, 32767); L[i] = Math.round(lk[c] * SC); } // 平地 0.1 米一级，山地 0.5–2 米一级；高山省的平地 0.25 米一级
  const put = (a: Int16Array, o: Uint8Array, at: number) => { for (let y = 0, c = 0; y < h; y++) for (let x = 0; x < w; x++, c++) { const p = !y ? x ? a[c - 1] : 0 : !x ? a[c - w] : a[c - 1] + a[c - w] - a[c - w - 1], d = a[c] - p & 0xffff; o[at + c] = d & 255; o[at + c + N] = d >> 8; } }, body = new Uint8Array(N * 4); put(H, body, 0); put(L, body, N * 2);
  const file = (tag: string, head: object, u: Uint8Array, name: string) => { const j = Buffer.from(JSON.stringify(head)), pre = Buffer.alloc(8), d = deflateSync(u, { level: 9 }); pre.write(tag); pre.writeUInt32LE(j.length, 4); writeFileSync(`${out}/${name}.bin`, Buffer.concat([pre, j, d])); log(`${name}.bin`, ((d.length + j.length) / 1e6).toFixed(2), 'MB'); };
  file('HGT1', { lon0: b.lon0, lon1: b.lon1, lat0: b.lat0, lat1: b.lat1, w, h, scale: 1 / SC, pred: 2, planes: 2 }, body, r.height);
  // 河网：先干流，再普通河，最后海堤
  const all = lines.flatMap(l => clip(l, b, .1)), rank = (l: Chan) => l.main ? 0 : l.dike ? 2 : 1; all.sort((p, q) => rank(p) - rank(q)); for (const l of all) if (!l.main && !l.dike && !l.still) for (let i = 0; i < l.hw.length; i++) l.hw[i] *= .3 + .7 * smooth(-.02, .16, l.lon[i] - b.lon0);
  const M = all.reduce((a, l) => a + l.lon.length, 0), U = new Uint16Array(M * 4), LQ = r.high ? .1 : .02; let i = 0; for (const l of all) for (let j = 0; j < l.lon.length; j++, i++) { U[i] = Math.round(clamp((l.lon[j] - b.lon0 + .1) / (b.lon1 - b.lon0 + .2)) * 65535); U[i + M] = Math.round(clamp((l.lat[j] - b.lat0 + .1) / (b.lat1 - b.lat0 + .2)) * 65535); U[i + M * 2] = Math.max(0, Math.min(65535, Math.round((l.lv[j] + 100) / LQ))); U[i + M * 3] = Math.round(l.hw[j] * 10); }
  const by = new Uint8Array(M * 8); for (let q = 0; q < 4; q++) for (let j = 0; j < M; j++) { const v = U[q * M + j] - (j ? U[q * M + j - 1] : 0) & 0xffff; by[q * M + j] = v & 255; by[q * M + j + M * 4] = v >> 8; }
  file('STR1', { box: [b.lon0 - .1, b.lon1 + .1, b.lat0 - .1, b.lat1 + .1], n: M, lq: LQ, len: all.map(l => l.lon.length), main: all.flatMap((l, j) => l.main ? [{ id: l.main, line: j }] : []), dikes: all.filter(l => l.dike).length, still: all.flatMap((l, j) => l.still ? [j] : []) }, by, r.streams); log('河网', all.length, '条，点', M);
}
