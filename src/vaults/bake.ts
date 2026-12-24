// 室内灯光烘焙（在 Worker 里运行）。每个区域得到三样东西：
//   地面光照图：每格约 0.15–0.25 米，灯具按真实尺寸取样，家具和墙会投下影子；透明度通道是天花板上灯罩的位置，给光滑地面算倒影。
//   两张光照体：每格约半米，记录该处的光照颜色，以及光从哪个方向来、方向有多集中。墙面、设备和顶棚逐像素取用。
// 遮挡用一张俯视网格表示，每格 32 位，每一位代表一段高度有没有东西。
import type { RGB } from './kit.ts';

/** 一盏灯。p 是朝下发光的集中程度：0 向四周发光，1 普通灯盘，4 以上是筒灯；ax、az 是灯管方向的半长 */
export interface Light { x: number; y: number; z: number; c: RGB; i: number; r: number; p: number; ax: number; az: number }
/** 烘焙范围，y 相对楼层地面。n 是地面图长边的格数，cv 是光照体的格距（米） */
export interface Region { level: number; x0: number; z0: number; w: number; d: number; y?: number; h: number; n?: number; cv?: number; /** 底光：设备指示灯和远处散光 */ amb?: RGB; /** 光照体竖向的格数，默认按层高定，最多 24 */ vy?: number; /** 竖井里每隔 h 米重复用同一份光照 */ rep?: boolean; /** 楼房的玻璃幕墙：[平面形状 1 椭圆 0 矩形, 透进多少天光, 窗有多高：默认到顶棚，露天的写大一点] */ win?: [number, number, number?] }
export interface Baked { map: Uint8Array; mw: number; mh: number; v0: Uint8Array; v1: Uint8Array; vx: number; vy: number; vz: number }
/** 编码上限：地面图存 √(E/4)，光照体存 √(A/8) */
export const EMAX = 4, AMAX = 8;

/** occ：每 8 个数一个遮挡盒 [中心 x, 中心 z, 半宽, 半深, 宽度方向 x, 宽度方向 z, 底, 顶]；glow：每 6 个数一个灯罩 */
export function bake(R: Region, lights: Light[], occ: number[], glow: number[]): Baked {
  const N = R.n ?? 768, c = Math.max(R.w, R.d) / N, mw = Math.max(8, Math.round(R.w / c)), mh = Math.max(8, Math.round(R.d / c)), Y0 = R.y ?? 0, H = R.h, bits = 32 / H, O = new Int32Array(mw * mh), x0 = R.x0, z0 = R.z0;
  const bit = (y: number) => { const b = (y - Y0) * bits | 0; return b < 0 ? 0 : b > 31 ? 31 : b; };
  for (let q = 0; q < occ.length; q += 8) { const y0 = occ[q + 6], y1 = occ[q + 7]; if (y1 < Y0 + .03 || y0 > Y0 + H - .02) continue; const lo = bit(y0 + .02), hi = bit(y1 - .02); if (hi < lo) continue; const m = (-1 << lo) & (-1 >>> 31 - hi), x = occ[q], z = occ[q + 1], a = occ[q + 4], s = occ[q + 5], hw = Math.max(occ[q + 2], c * .56), hd = Math.max(occ[q + 3], c * .56), ex = Math.abs(a) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(a) * hd;
    const j1 = Math.min(mh - 1, Math.floor((z + ez - z0) / c)), i1 = Math.min(mw - 1, Math.floor((x + ex - x0) / c)); for (let j = Math.max(0, Math.floor((z - ez - z0) / c)); j <= j1; j++) for (let i = Math.max(0, Math.floor((x - ex - x0) / c)); i <= i1; i++) { const dx = (i + .5) * c + x0 - x, dz = (j + .5) * c + z0 - z, u = dx * a + dz * s, v = -dx * s + dz * a; if (u <= hw && u >= -hw && v <= hd && v >= -hd) O[j * mw + i] |= m; } }
  /** 从 (ax, ay, az) 到灯的直线有没有被挡住 */
  const clear = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => { const dx = (bx - ax) / c, dz = (bz - az) / c, L = Math.max(Math.abs(dx), Math.abs(dz)), n = Math.ceil(L) || 1, sx = dx / n, sz = dz / n; let px = (ax - x0) / c, pz = (az - z0) / c, b = (ay - Y0) * bits; const sb = (by - ay) * bits / n;
    for (let k = 0; k < n; k++) { const i = px + sx * .5 | 0, j = pz + sz * .5 | 0; if (i >= 0 && j >= 0 && i < mw && j < mh) { const o = O[j * mw + i]; if (o) { let lo = b | 0, hi = b + sb | 0; if (lo > hi) { const t = lo; lo = hi; hi = t; } if (hi > 31) hi = 31; if (lo < 0) lo = 0; if (lo < 32 && o & (-1 << lo) & (-1 >>> 31 - hi)) return false; } } px += sx; pz += sz; b += sb; } return true; };
  // 灯按 5 米的格子登记
  const G = 5, gw = Math.ceil(R.w / G) + 1, gh = Math.ceil(R.d / G) + 1, grid: Light[][] = Array.from({ length: gw * gh }, () => []); for (const l of lights) { if (l.y < Y0 - 1 || l.y > Y0 + H + 1) continue; const a = Math.max(0, Math.floor((l.x - l.r - x0) / G)), b = Math.min(gw - 1, Math.floor((l.x + l.r - x0) / G)), e = Math.max(0, Math.floor((l.z - l.r - z0) / G)), f = Math.min(gh - 1, Math.floor((l.z + l.r - z0) / G)); for (let j = e; j <= f; j++) for (let i = a; i <= b; i++) grid[j * gw + i].push(l); }
  const amb = R.amb ?? [.02, .022, .025];

  // ── 地面
  const E = new Float32Array(mw * mh * 3), y = Y0 + .05;
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) { const x = x0 + (i + .5) * c, z = z0 + (j + .5) * c, L = grid[Math.floor((z - z0) / G) * gw + Math.floor((x - x0) / G)], o = (j * mw + i) * 3; if (!L.length) continue; const t = ((i * 7 + j * 13) % 16) / 16 - .47; let r = 0, g = 0, b = 0;
    for (const l of L) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, rr = l.r * l.r; if (dy <= 0 || d2 >= rr) continue; const d = Math.sqrt(d2), cs = dy / d, w = 1 - d2 / rr, e = l.i * w * w * cs * (l.p ? l.p === 1 ? cs : Math.pow(cs, l.p) : .5) / (d2 + .35); if (e < .003) continue; const two = l.ax || l.az; let v = 0;
      if (two) { const p = .55 + t * .5; v = (clear(x, y, z, l.x + l.ax * p, l.y, l.z + l.az * p) ? .5 : 0) + (clear(x, y, z, l.x - l.ax * p, l.y, l.z - l.az * p) ? .5 : 0); } else v = clear(x, y, z, l.x, l.y, l.z) ? 1 : 0; if (!v) continue; const q = e * v; r += l.c[0] * q; g += l.c[1] * q; b += l.c[2] * q; }
    E[o] = r; E[o + 1] = g; E[o + 2] = b; }

  // ── 光照体
  const cv = R.cv ?? Math.max(.42, Math.max(R.w, R.d) / 340), vx = Math.max(2, Math.round(R.w / cv)), vz = Math.max(2, Math.round(R.d / cv)), vy = R.vy ?? Math.max(4, Math.min(24, Math.round(H / Math.max(.5, cv)))), cx = R.w / vx, cz = R.d / vz, cy = H / vy, nV = vx * vy * vz, A = new Float32Array(nV * 3), D = new Float32Array(nV * 3), solid = new Uint8Array(nV);
  const at = (x: number, z: number) => { const i = (x - x0) / c | 0, j = (z - z0) / c | 0; return i < 0 || j < 0 || i >= mw || j >= mh ? 0 : O[j * mw + i]; };
  for (let k = 0; k < vz; k++) for (let i = 0; i < vx; i++) { const x = x0 + (i + .5) * cx, z = z0 + (k + .5) * cz, L = grid[Math.min(gh - 1, Math.floor((z - z0) / G)) * gw + Math.min(gw - 1, Math.floor((x - x0) / G))]; if (!L.length) continue; const o = at(x, z);
    for (let j = 0; j < vy; j++) { const yy = Y0 + (j + .5) * cy, q = (k * vy + j) * vx + i; if (o >>> bit(yy) & 1) { solid[q] = 1; continue; } let r = 0, g = 0, b = 0, X = 0, Y = 0, Z = 0;
      for (const l of L) { const dx = l.x - x, dy = l.y - yy, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, rr = l.r * l.r; if (d2 >= rr) continue; const d = Math.sqrt(d2) + 1e-3, cs = dy / d, w = 1 - d2 / rr, e = l.i * w * w * (l.p ? cs <= 0 ? .015 : (l.p === 1 ? cs : Math.pow(cs, l.p)) + .015 : .5) / (d2 + .35); if (e < .004 || !clear(x, yy, z, l.x, l.y, l.z)) continue; r += l.c[0] * e; g += l.c[1] * e; b += l.c[2] * e; const s = e / d; X += dx * s; Y += dy * s; Z += dz * s; }
      const p = q * 3; A[p] = r; A[p + 1] = g; A[p + 2] = b; D[p] = X; D[p + 1] = Y; D[p + 2] = Z; } }

  // ── 反弹光：把地面和空间里的直射光在平面上扩散，墙会挡住
  const I = new Float32Array(vx * vz * 3), hx = new Uint8Array(vx * vz), hz = new Uint8Array(vx * vz), wall = (m: number) => { let n = 0; for (let b = 2; b < 24; b += 3) if (m >>> b & 1) n++; return n > 4; }, sx = mw / vx, sz = mh / vz;
  for (let k = 0; k < vz; k++) for (let i = 0; i < vx; i++) { const q = k * vx + i, x = x0 + (i + .5) * cx, z = z0 + (k + .5) * cz; for (let s = 0; s <= 4; s++) { if (wall(at(x + s / 4 * cx, z))) hx[q] = 1; if (wall(at(x, z + s / 4 * cz))) hz[q] = 1; }
    let n = 0, r = 0, g = 0, b = 0; for (let j = Math.floor(k * sz); j < Math.min(mh, Math.ceil((k + 1) * sz)); j++) for (let a = Math.floor(i * sx); a < Math.min(mw, Math.ceil((i + 1) * sx)); a++) { const o = (j * mw + a) * 3; r += E[o]; g += E[o + 1]; b += E[o + 2]; n++; } let ar = 0, ag = 0, ab = 0; for (let j = 0; j < vy; j++) { const p = ((k * vy + j) * vx + i) * 3; ar += A[p]; ag += A[p + 1]; ab += A[p + 2]; } n ||= 1; const f = .34 / vy; I[q * 3] = r / n * .3 + ar * f; I[q * 3 + 1] = g / n * .285 + ag * f; I[q * 3 + 2] = b / n * .265 + ab * f; }
  const spread = (src: Float32Array<ArrayBuffer>, hx: Uint8Array, hz: Uint8Array, times: number) => { let a = src, b = new Float32Array(src.length); for (let it = 0; it < times; it++) { for (let k = 0; k < vz; k++) for (let i = 0; i < vx; i++) { const q = k * vx + i, w = i > 0 && !hx[q - 1], e = i < vx - 1 && !hx[q], n = k > 0 && !hz[q - vx], s = k < vz - 1 && !hz[q], m = 1.5 + +w + +e + +n + +s; for (let u = 0; u < 3; u++) { const p = q * 3 + u; let t = a[p] * 1.5; if (w) t += a[p - 3]; if (e) t += a[p + 3]; if (n) t += a[p - vx * 3]; if (s) t += a[p + vx * 3]; b[p] = t / m; } } const t = a; a = b; b = t; } }; // 次数取偶数，结果回到 src
  spread(I, hx, hz, 26);
  // 隔墙顶以上的空间是连通的，单独再扩散一次，否则矮墙正上方的顶棚会留下黑斑
  const U = I.slice(), ux = new Uint8Array(vx * vz), uz = new Uint8Array(vx * vz), tall = (m: number) => (m >>> 23 & 1) + (m >>> 26 & 1) + (m >>> 29 & 1) > 1; for (let k = 0; k < vz; k++) for (let i = 0; i < vx; i++) { const q = k * vx + i, x = x0 + (i + .5) * cx, z = z0 + (k + .5) * cz; for (let s = 0; s <= 4; s++) { if (tall(at(x + s / 4 * cx, z))) ux[q] = 1; if (tall(at(x, z + s / 4 * cz))) uz[q] = 1; } } spread(U, ux, uz, 40);
  // 合成光照体：反弹光没有明确方向，略偏向从地面往上
  for (let q = 0; q < nV; q++) if (!solid[q]) { const i = q % vx, k = Math.floor(q / vx / vy), p = q * 3, o = (k * vx + i) * 3, J = bit(Y0 + ((Math.floor(q / vx) % vy) + .5) * cy) > 21 ? U : I, r = (J[o] + amb[0]) * 2, g = (J[o + 1] + amb[1]) * 2, b = (J[o + 2] + amb[2]) * 2; const l = (A[p] + A[p + 1] + A[p + 2]) / 3, li = (r + g + b) / 3; void l; A[p] += r; A[p + 1] += g; A[p + 2] += b; const s = (A[p] + A[p + 1] + A[p + 2]) / 3 || 1; D[p] /= s; D[p + 1] = (D[p + 1] - li * .22) / s; D[p + 2] /= s; }
  // 实体格取四周的平均，避免插值时出现黑边
  for (let pass = 0; pass < 2; pass++) { const put: number[] = []; for (let q = 0; q < nV; q++) if (solid[q]) { const i = q % vx, j = Math.floor(q / vx) % vy, k = Math.floor(q / vx / vy); let n = 0; const t = [0, 0, 0, 0, 0, 0]; for (const [a, b, e] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) { const u = i + a, v = j + b, w = k + e; if (u < 0 || v < 0 || w < 0 || u >= vx || v >= vy || w >= vz) continue; const s = (w * vy + v) * vx + u; if (solid[s]) continue; n++; for (let g = 0; g < 3; g++) { t[g] += A[s * 3 + g]; t[g + 3] += D[s * 3 + g]; } } if (n) put.push(q, ...t.map(v => v / n)); } for (let e = 0; e < put.length; e += 7) { const q = put[e]; solid[q] = 0; for (let g = 0; g < 3; g++) { A[q * 3 + g] = put[e + 1 + g]; D[q * 3 + g] = put[e + 4 + g]; } } }

  // ── 输出
  const map = new Uint8Array(mw * mh * 4), gl = new Float32Array(mw * mh);
  for (let q = 0; q < glow.length; q += 6) { const [x, z, hw, hd, a, s] = glow.slice(q, q + 6), ex = Math.abs(a) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(a) * hd; for (let j = Math.max(0, Math.floor((z - ez - z0) / c)); j <= Math.min(mh - 1, (z + ez - z0) / c); j++) for (let i = Math.max(0, Math.floor((x - ex - x0) / c)); i <= Math.min(mw - 1, (x + ex - x0) / c); i++) { const dx = (i + .5) * c + x0 - x, dz = (j + .5) * c + z0 - z, u = dx * a + dz * s, v = -dx * s + dz * a, f = Math.min(1, Math.max(0, (hw - Math.abs(u)) / c + .5)) * Math.min(1, Math.max(0, (hd - Math.abs(v)) / c + .5)), o = j * mw + i; if (f > gl[o]) gl[o] = f; } }
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) { const o = j * mw + i, l = i ? o - 1 : o, r = i < mw - 1 ? o + 1 : o, u = j ? o - mw : o, d = j < mh - 1 ? o + mw : o; const fx = Math.min(vx - 1, Math.max(0, (i + .5) / sx - .5)), fz = Math.min(vz - 1, Math.max(0, (j + .5) / sz - .5)), a = fx | 0, b = fz | 0, a1 = Math.min(vx - 1, a + 1), b1 = Math.min(vz - 1, b + 1), s = fx - a, t = fz - b, near = O[o] & 7 ? .35 : 1; for (let g = 0; g < 3; g++) { const e = (E[o * 3 + g] * 4 + E[l * 3 + g] + E[r * 3 + g] + E[u * 3 + g] + E[d * 3 + g]) / 8, q = (I[(b * vx + a) * 3 + g] * (1 - s) + I[(b * vx + a1) * 3 + g] * s) * (1 - t) + (I[(b1 * vx + a) * 3 + g] * (1 - s) + I[(b1 * vx + a1) * 3 + g] * s) * t; map[o * 4 + g] = 255 * Math.sqrt(Math.min(1, (e + (q * .8 + amb[g] * .8) * near) / EMAX)); } map[o * 4 + 3] = 255 * Math.min(1, gl[o]); }
  const v0 = new Uint8Array(nV * 4), v1 = new Uint8Array(nV * 4); for (let q = 0; q < nV; q++) { const p = q * 3; let l = Math.hypot(D[p], D[p + 1], D[p + 2]); const k = l > 1 ? 1 / l : 1; for (let g = 0; g < 3; g++) { v0[q * 4 + g] = 255 * Math.sqrt(Math.min(1, A[p + g] / AMAX)); v1[q * 4 + g] = 127.5 + 127 * D[p + g] * k; } v0[q * 4 + 3] = v1[q * 4 + 3] = 255; }
  return { map, mw, mh, v0, v1, vx, vy, vz };
}
