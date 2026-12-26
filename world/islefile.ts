// 岛礁和海湾共用的细层文件（ISL1，几十米一格）：离岸距离、海岸的开阔程度、起伏、岸有多陡，以及写文件。读在 src/shared/isles.ts。
import { deflateSync } from 'node:zlib';
import { clamp, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { blur, MY } from './kit.ts';

const SC = .2;
export interface IsleHead { id: string; name: string; /** 网格中心 */ lon: number; lat: number; /** 格距（米） */ cell: number; /** 沙滩宽度的倍数 */ beach?: number }
/** 到集合的距离（格），两遍精确变换（Felzenszwalb） */
export function edt(w: number, h: number, on: (c: number) => boolean): Float32Array {
  const INF = 1e12, f = new Float64Array(w * h), o = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), d = new Float64Array(n); for (let c = 0; c < w * h; c++) f[c] = on(c) ? 0 : INF;
  const line = (m: number) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); while (k > 0 && s <= z[k]) { k--; s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } if (s <= z[k]) { v[k] = q; z[k + 1] = INF; } else { k++; v[k] = q; z[k] = s; z[k + 1] = INF; } } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) g[y] = f[y * w + x]; line(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) g[x] = f[y * w + x]; line(w); for (let x = 0; x < w; x++) o[y * w + x] = Math.sqrt(Math.min(d[x], 1e9)); } return o;
}
/** 离岸线多远（格，陆上为正），磨平半格的台阶 */
export const shoreOf = (w: number, h: number, land: Uint8Array): Float32Array => { const a = edt(w, h, c => !land[c]), b = edt(w, h, c => !!land[c]), o = new Float32Array(w * h); for (let c = 0; c < o.length; c++) o[c] = land[c] ? a[c] - .5 : .5 - b[c]; const s = blur(o, w, h, 1, 1); for (let c = 0; c < o.length; c++) { const k = 1 - smooth(1.5, 5, Math.abs(o[c])); o[c] += (s[c] - o[c]) * k; } return o; };

export interface Line { x: number[]; y: number[]; lv: number[]; hw: number[] }
export interface Isle { s: IsleHead; w: number; h: number; z: Float32Array; shore: Float32Array; op: Float32Array; rock: Float32Array; rel: Float32Array; /** 岸有多陡：背后三百米内平均多高，0 平地 – 1 山直接落进海里 */ hard: Float32Array; lines: Line[] }

/** 岸线定了以后算：离岸线多远（格）、开阔程度（-1 离岸远）、起伏、岸有多陡 */
export function coastOf(w: number, h: number, z: Float32Array, land: Uint8Array, cell: number, open = 0): { shore: Float32Array; op: Float32Array; rel: Float32Array; hard: Float32Array } {
  const shore = shoreOf(w, h, land), op = new Float32Array(w * h); { const M = 32, step = 3; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const c = y * w + x; if (Math.abs(shore[c]) * cell > 1400) { op[c] = -1; continue; } let sx = x, sy = y; if (land[c]) { let b = 1e9; const r = Math.ceil(shore[c]) + 2; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h || land[yy * w + xx]) continue; const d = i * i + j * j; if (d < b) { b = d; sx = xx; sy = yy; } } }
      let t = 0; const far = 7000 / cell; for (let k = 0; k < M; k++) { const dx = Math.cos(k / M * 6.2832), dy = Math.sin(k / M * 6.2832); let d = 0; while (d < far) { const xx = Math.round(sx + dx * d), yy = Math.round(sy + dy * d); if (xx < 0 || yy < 0 || xx >= w || yy >= h) { d = far; break; } if (land[yy * w + xx]) break; d += step; } t += Math.min(1, d / far); } op[c] = clamp(t / M * 2.2 + open); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) op[y * w + x] = op[(y & ~1) * w + (x & ~1)]; }
  const rel = (() => { const r = Math.max(2, Math.round(900 / cell)), p = Float32Array.from(z, v => Math.max(-20, v)), m = blur(p, w, h, r, 2), q = blur(Float32Array.from(p, v => v * v), w, h, r, 2); return Float32Array.from(p, (_, c) => Math.sqrt(Math.max(0, q[c] - m[c] * m[c])) * 1.5); })();
  const hard = (() => { const r = Math.max(2, Math.round(210 / cell)), a = blur(Float32Array.from(z, (v, c) => land[c] ? v : 0), w, h, r, 2), b = blur(Float32Array.from(land), w, h, r, 2); return a.map((v, c) => b[c] > .02 ? smooth(9, 44, v / b[c]) : 0); })();
  return { shore, op, rel, hard };
}
// ── 写文件 ──
const u16 = (v: number) => v & 0xffff;
/** 一层：两个方向各减一次前一个，再按字节分开压 */
function plane(a: Int16Array, w: number, h: number): Uint8Array { const N = w * h, u = new Uint8Array(N * 2); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const p = !y ? x ? a[i - 1] : 0 : !x ? a[i - w] : a[i - 1] + a[i - w] - a[i - w - 1], d = u16(a[i] - p); u[i] = d & 255; u[i + N] = d >> 8; } return u; }
export function pack(q: Isle): Buffer[] {
  const { s, w, h } = q, cos = Math.cos(s.lat * D2R), dl = w * s.cell / 2 / (MY * cos), da = h * s.cell / 2 / MY, box = [s.lon - dl, s.lon + dl, s.lat - da, s.lat + da], w2 = w / 2, h2 = h / 2, A = Int16Array.from(q.z, v => Math.round(clamp(v, -6000, 6000) / SC)), B = new Int16Array(w2 * h2), C = new Int16Array(w2 * h2), D = new Int16Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const c = (y * 2) * w + x * 2, m = (a: Float32Array) => (a[c] + a[c + 1] + a[c + w] + a[c + w + 1]) / 4; B[y * w2 + x] = Math.round(clamp(m(q.shore), -8000, 8000)); const o = q.op[c]; D[y * w2 + x] = Math.round(m(q.hard) * 15); C[y * w2 + x] = (o < 0 ? 0 : 1 + Math.round(o * 14)) | Math.round(m(q.rock) * 15) << 4 | Math.min(127, Math.round(m(q.rel) / 3)) << 8; }
  const L = q.lines, n = L.reduce((k, l) => k + l.x.length, 0), col = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)]; let i = 0; for (const l of L) for (let k = 0; k < l.x.length; k++, i++) { col[0][i] = s.lon + l.x[k] / (MY / 1000 * cos); col[1][i] = s.lat + l.y[k] / (MY / 1000); col[2][i] = l.lv[k]; col[3][i] = l.hw[k]; }
  const R = new Uint8Array(n * 8), enc = (k: number, a: number, st: number) => { let v = 0; for (let i = 0; i < n; i++) { const t = Math.round((col[k][i] - a) / st), d = u16(t - v); v = t; const j = k * n + i; R[j] = d & 255; R[j + n * 4] = d >> 8; } }; enc(0, box[0], (box[1] - box[0]) / 65535); enc(1, box[2], (box[3] - box[2]) / 65535); enc(2, -100, .1); enc(3, 0, .1);
  const head = Buffer.from(JSON.stringify({ id: s.id, name: s.name, box, w, h, scale: SC, beach: s.beach ?? 1, len: L.map(l => l.x.length) })), body = deflateSync(Buffer.concat([plane(A, w, h), plane(B, w2, h2), plane(C, w2, h2), plane(D, w2, h2), R]), { level: 9 }), l = Buffer.alloc(8); l.writeUInt32LE(head.length, 0); l.writeUInt32LE(body.length, 4); return [l, head, body];
}
