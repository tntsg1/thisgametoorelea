// 地面的唯一来源：真实高程 + 程序细节 + 场景 patch。Worker 建地块、主线程查询地面高度，走的都是这里。
// 算法已定稿：改动任何常数都会让已经摆好的建筑悬空或被埋。确需改动要通知场景组重新核对地基。
import type { Ground, TerrainPatch } from '../../contracts/world.ts';
import { D2R, R, site, type SiteFrame, type V3 } from './geo.ts';
import { clamp, G, gnoise3, ihash, smooth } from './noise.ts';
import { RV, seaLevel, type Rivers } from './water.ts';

/** 高程网格。w/h/lon/lat 描述整张图；data 可以只是其中一块裁剪（ox, oy 起，cw × ch 格）。 */
export interface HeightGrid { w: number; h: number; lon0: number; lon1: number; lat0: number; lat1: number; data: Int16Array; ox: number; oy: number; cw: number; ch: number; /** 起伏换算系数，首次取样时算好 */ rk?: number }

/** 解开 tools/assets.py 写的 HGT1 文件 */
export async function decodeHeights(buf: ArrayBuffer): Promise<HeightGrid> {
  const dv = new DataView(buf), n = dv.getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  const s = new Blob([new Uint8Array(buf, 8 + n)]).stream().pipeThrough(new DecompressionStream('deflate'));
  const u = new Uint8Array(await new Response(s).arrayBuffer()), { w, h } = meta, N = w * h, data = new Int16Array(N);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const d = u[i] | u[i + N] << 8; data[i] = d + (x ? data[i - 1] : y ? data[i - w] : 0); }
  return { w, h, lon0: meta.lon0, lon1: meta.lon1, lat0: meta.lat0, lat1: meta.lat1, data, ox: 0, oy: 0, cw: w, ch: h };
}
/** 按面积平均缩小一半（奇数边长也可以），范围不变 */
export function halve(g: HeightGrid): HeightGrid {
  const w = g.w >> 1, h = g.h >> 1, kx = g.w / w, ky = g.h / h, data = new Int16Array(w * h);
  for (let y = 0; y < h; y++) { const y0 = y * ky, y1 = y0 + ky; for (let x = 0; x < w; x++) { const x0 = x * kx, x1 = x0 + kx; let s = 0, t = 0;
    for (let j = y0 | 0; j < y1 - 1e-6 && j < g.h; j++) { const a = Math.min(j + 1, y1) - Math.max(j, y0); for (let i = x0 | 0; i < x1 - 1e-6 && i < g.w; i++) { const k = a * (Math.min(i + 1, x1) - Math.max(i, x0)); s += g.data[j * g.w + i] * k; t += k; } } data[y * w + x] = Math.round(s / t); } }
  return { ...g, w, h, data, ox: 0, oy: 0, cw: w, ch: h };
}
/** 分级缩小：第 0 级是原图。远处的地块用缩小后的，既不闪又省传输。 */
export const mipChain = (g: HeightGrid): HeightGrid[] => { const a = [g]; while (a.at(-1)!.w > 700) a.push(halve(a.at(-1)!)); return a; };
const isWrap = (g: HeightGrid) => g.lon1 - g.lon0 >= 359.9;
/** 裁剪出经纬度范围内的一块（含双三次采样需要的边）。lon 可以越过 ±180°；整圈时传 lonA=-180, lonB=180。没有交集返回 undefined。 */
export function cropGrid(g: HeightGrid, lonA: number, lonB: number, latA: number, latB: number): HeightGrid | undefined {
  const sx = g.w / (g.lon1 - g.lon0), sy = g.h / (g.lat1 - g.lat0), wrap = isWrap(g);
  let x0 = Math.floor((lonA - g.lon0) * sx - .5) - 2, x1 = Math.floor((lonB - g.lon0) * sx - .5) + 3, y0 = Math.floor((g.lat1 - latB) * sy - .5) - 2, y1 = Math.floor((g.lat1 - latA) * sy - .5) + 3;
  y0 = Math.max(0, y0); y1 = Math.min(g.h - 1, y1); if (wrap) { if (x1 - x0 + 1 >= g.w) { x0 = 0; x1 = g.w - 1; } } else { x0 = Math.max(0, x0); x1 = Math.min(g.w - 1, x1); }
  if (x1 < x0 || y1 < y0) return; const cw = x1 - x0 + 1, ch = y1 - y0 + 1, data = new Int16Array(cw * ch);
  for (let y = 0; y < ch; y++) { const o = (y + y0) * g.w; if (x0 >= 0 && x1 < g.w) data.set(g.data.subarray(o + x0, o + x1 + 1), y * cw); else for (let x = 0; x < cw; x++) data[y * cw + x] = g.data[o + ((x + x0) % g.w + g.w) % g.w]; }
  return { ...g, data, ox: x0, oy: y0, cw, ch };
}

/** 双三次采样的输出：高度、东向与北向坡度（米/米）、局部起伏（约两公里范围内高差的标准差，已换算到 1852 米格距） */
const B = { h: 0, e: 0, n: 0, r: 0 }, V = new Float64Array(16), WX = new Float64Array(12), WY = new Float64Array(12);
const weights = (t: number, W: Float64Array) => { // Catmull-Rom 权重、其导数、三次 B 样条权重
  const t2 = t * t, t3 = t2 * t, s = 1 - t; W[0] = .5 * (-t3 + 2 * t2 - t); W[1] = .5 * (3 * t3 - 5 * t2 + 2); W[2] = .5 * (-3 * t3 + 4 * t2 + t); W[3] = .5 * (t3 - t2);
  W[4] = .5 * (-3 * t2 + 4 * t - 1); W[5] = .5 * (9 * t2 - 10 * t); W[6] = .5 * (-9 * t2 + 8 * t + 1); W[7] = .5 * (3 * t2 - 2 * t);
  W[8] = s * s * s / 6; W[9] = (3 * t3 - 6 * t2 + 4) / 6; W[10] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6; W[11] = t3 / 6;
};
function sampleFull(g: HeightGrid, lon: number, lat: number): void {
  const { w, h, data, ox, oy, cw, ch } = g, wrap = isWrap(g), dx = (g.lon1 - g.lon0) / w, dy = (g.lat1 - g.lat0) / h;
  const fx = (lon - g.lon0) / dx - .5, fy = (g.lat1 - lat) / dy - .5, x = Math.floor(fx), y = Math.floor(fy); weights(fx - x, WX); weights(fy - y, WY);
  for (let j = 0; j < 4; j++) { let q = y - 1 + j; q = (q < 0 ? 0 : q >= h ? h - 1 : q) - oy; q = q < 0 ? 0 : q >= ch ? ch - 1 : q; for (let i = 0; i < 4; i++) { let p = x - 1 + i; if (wrap) { p = ((p - ox) % w + w) % w; if (p >= cw) p = p - cw < w - p ? cw - 1 : 0; } else { p = (p < 0 ? 0 : p >= w ? w - 1 : p) - ox; p = p < 0 ? 0 : p >= cw ? cw - 1 : p; } V[j * 4 + i] = data[q * cw + p]; } }
  let H = 0, X = 0, Y = 0, m = 0, m2 = 0; const c0 = V[5];
  for (let j = 0; j < 4; j++) { let a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < 4; i++) { const v = V[j * 4 + i], u = v - c0; a += v * WX[i]; b += v * WX[4 + i]; c += u * WX[8 + i]; d += u * u * WX[8 + i]; } H += a * WY[j]; X += b * WY[j]; Y += a * WY[4 + j]; m += c * WY[8 + j]; m2 += d * WY[8 + j]; }
  const my = dy * D2R * R, mx = dx * D2R * R * Math.max(.02, Math.cos(lat * D2R)); B.h = H; B.e = X / mx; B.n = -Y / my; B.r = Math.sqrt(Math.max(0, m2 - m * m)) * (g.rk ??= Math.pow(1852 / my, .8));
}
export function sampleGrid(g: HeightGrid, lon: number, lat: number): number { sampleFull(g, lon, lat); return B.h; }

interface Placed { p: TerrainPatch; f: SiteFrame; dir: V3; ang: number }
/** sample 写回的地面，比 Ground 多两个着色用的量 */
export interface GroundX extends Ground { /** -1 沟底 … 1 山脊 */ ridge?: number; /** 局部起伏（米） */ relief?: number; /** 这里的基准水面：海洋 0，里海 -28，干盆地为很大的负数 */ sea?: number; /** 这次取样的精细程度（米），给 patch 看：自建网格盖住地形的地方，远处的粗格子要多让出一些 */ detail?: number }
/** 这一点的水面海拔，没有水时为 -1e9 */
export const waterTop = (g: GroundX): number => g.water > -1e8 ? g.water : g.h < (g.sea ?? 0) ? g.sea ?? 0 : -1e9;

// 冲沟：沿坡向排列的条纹，一级比一级细，并按上一级改过的坡向继续分叉。每个格点放一条相位随机的平面波，八个角平滑混合。
const TAU = Math.PI * 2, E = { c: 0, s: 0 }, PS = new Float64Array(5120), Q = { c: 0, s: 0 }; for (let i = 0; i < 5120; i++) PS[i] = Math.sin(i * TAU / 4096);
/** 查表加二阶修正的 sin/cos，误差约 1e-9，比 Math.sin 快数倍。t 以圈为单位。 */
function sincos(t: number): void { const x = t * 4096, i = Math.floor(x), d = (x - i) * (TAU / 4096), j = i & 4095, s = PS[j], c = PS[j + 1024]; Q.s = s + d * (c - .5 * d * s); Q.c = c - d * (s + .5 * d * c); }
function stripes(x: number, y: number, z: number, sx: number, sy: number, sz: number, k: number): void {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c);
  sincos((a * sx + b * sy + c * sz) * k); const c0 = Q.c, s0 = Q.s; sincos(sx * k); const cx = Q.c, qx = Q.s; sincos(sy * k); const cy = Q.c, qy = Q.s; sincos(sz * k); const cz = Q.c, qz = Q.s; let C = 0, S = 0;
  for (let r = 0; r < 2; r++) { const cr = r ? c0 * cz + s0 * qz : c0, sr = r ? s0 * cz - c0 * qz : s0, wr = r ? w : 1 - w; for (let q = 0; q < 2; q++) { const cq = q ? cr * cy + sr * qy : cr, sq = q ? sr * cy - cr * qy : sr, wq = wr * (q ? v : 1 - v); for (let p = 0; p < 2; p++) {
    const cp = p ? cq * cx + sq * qx : cq, sp = p ? sq * cx - cq * qx : sq, W = wq * (p ? u : 1 - u), h = ihash(X + p, Y + q, Z + r) & 4095, pc = PS[h + 1024], ps = PS[h]; C += W * (cp * pc - sp * ps); S += W * (sp * pc + cp * ps); } } }
  const l = Math.sqrt(C * C + S * S) + .22; E.c = C / l; E.s = S / l;
}

export class Terrain {
  private placed: Placed[]; /** 河道。主线程和每个 Worker 各装一份相同的数据 */ rivers?: Rivers;
  constructor(public lo: HeightGrid | undefined, public hi: HeightGrid | undefined, patches: TerrainPatch[]) {
    this.placed = [...patches].sort((a, b) => a.order - b.order).map(p => { const f = site(p.siteKey), [a, b, c, d] = p.bounds; return { p, f, dir: f.dir((a + c) / 2, (b + d) / 2), ang: Math.hypot(c - a, d - b) / 2 / R * 1.05 }; });
  }
  /** 以 dir 为中心、ang 弧度范围内会起作用的 patch */
  near(dir: ArrayLike<number>, ang: number): Placed[] { return this.placed.length ? this.placed.filter(q => { const d = q.dir[0] * dir[0] + q.dir[1] * dir[1] + q.dir[2] * dir[2]; return d > Math.cos(Math.min(3.1, q.ang + ang)); }) : NONE; }
  /** 高程原图（未加细节），结果写进 B */
  private base(lon: number, lat: number): void {
    const g = this.hi; if (g && lon > g.lon0 + .1 && lon < g.lon1 - .1 && lat > g.lat0 + .1 && lat < g.lat1 - .1) {
      const e = clamp(Math.min(lon - g.lon0 - .1, g.lon1 - .1 - lon, lat - g.lat0 - .1, g.lat1 - .1 - lat) / .5); sampleFull(g, lon, lat); if (e >= 1 || !this.lo) return;
      const h = B.h, x = B.e, n = B.n, r = B.r; sampleFull(this.lo, lon, lat); B.h += (h - B.h) * e; B.e += (x - B.e) * e; B.n += (n - B.n) * e; B.r += (r - B.r) * e; return;
    }
    if (this.lo) sampleFull(this.lo, lon, lat); else B.h = B.e = B.n = B.r = 0;
  }
  /**
   * dir 必须是单位向量。detail：能表现的最小波长（米）。波长小于 detail 的细节不算，detail 到 2 倍 detail 之间逐渐加入，所以相邻层级的差别是连续的。
   * detail ≤ 4 时得到完整地面，与最细一级地块一致。
   */
  sample(dir: ArrayLike<number>, chapter: number, sel: Placed[], g: GroundX, detail = 4): GroundX {
    const X = dir[0], Y = dir[1], Z = dir[2], px = X * R, py = Y * R, pz = Z * R; let wx = 0, wy = 0, wz = 0;
    // 1 扭曲取样位置：两公里一格的海岸线和山谷因此有自然的曲折
    for (let i = 0, wl = 5200, a = 520; i < 3; i++, wl *= .29, a *= .3) { const f = smooth(detail, detail * 2, wl); if (f <= 0) break; const k = 1 / wl; gnoise3(px * k + 31.7, py * k + 11.3, pz * k - 7.9); a *= f; wx += G.x * a; wy += G.y * a; wz += G.z * a; a /= f; }
    const qx = X + wx / R, qy = Y + wy / R, qz = Z + wz / R, ql = Math.sqrt(qx * qx + qy * qy + qz * qz), sl = qy / ql;
    const lon = Math.atan2(qx, qz) / D2R, lat = Math.asin(sl < -1 ? -1 : sl > 1 ? 1 : sl) / D2R; this.base(lon, lat);
    // h0 是相对当地水面的高度。高程为 0 的平地是太湖一类的湖面，压低约两米当水底
    const SL = seaLevel(lon, lat), h1 = B.h - SL, h0 = h1 - (h1 > -2 && h1 < .9 ? 2 * (1 - smooth(0, .9, h1)) * smooth(-2, 0, h1) : 0), rel = B.r, cl = Math.sqrt(X * X + Z * Z), ci = 1 / Math.max(1e-9, cl), Ex = cl < 1e-9 ? 1 : Z * ci, Ez = cl < 1e-9 ? 0 : -X * ci, Nx = -Y * X * ci, Nz = -Y * Z * ci, sea = h0 < 0;
    // 上坡方向的坡度向量（三维，切于地面）
    let sx = Ex * B.e + Nx * B.n, sy = cl * B.n, sz = Ez * B.e + Nz * B.n, h = 0, ridge = 0;
    // 2 山体起伏：幅度由局部起伏决定，平原只有一两米
    const amp = (rel * .55 + 1.5) * (sea ? .55 : 1);
    let a = amp, wl = 2700;
    for (let i = 0; i < 3; i++, wl *= .47, a *= .5) { const f = smooth(detail, detail * 2, wl); if (f <= 0) break; const k = 1 / wl; gnoise3(px * k, py * k, pz * k); const m = a * f; h += G.v * m; const d = (G.x * X + G.y * Y + G.z * Z), mk = m * k; sx += (G.x - d * X) * mk; sy += (G.y - d * Y) * mk; sz += (G.z - d * Z) * mk; }
    // 3 冲沟和支脊。细一级的走向主要跟着大坡面，只部分跟着上一级沟壁，否则会拧成漩涡
    if (!sea) { let q = 1, dx = sx, dy = sy, dz = sz; for (let i = 0, L = 1250; i < 5; i++, L *= .45) { const f = smooth(detail, detail * 2, L); if (f <= 0) break; const s = Math.sqrt(dx * dx + dy * dy + dz * dz), st = smooth(.01, .42, s); if (st < .003) break; const si = 1 / s, tx = (Y * dz - Z * dy) * si, ty = (Z * dx - X * dz) * si, tz = (X * dy - Y * dx) * si, k = 1 / (L * 1.15);
        stripes(px * k + i * 17.3, py * k - i * 5.1, pz * k + i * 9.7, tx, ty, tz, 1.15); const m = L * (.092 - .008 * i) * st * f; h += (E.c - .3) * m; const gm = -E.s * m * TAU / L; sx += tx * gm; sy += ty * gm; sz += tz * gm; dx += tx * gm * .55; dy += ty * gm * .55; dz += tz * gm * .55; ridge += E.c * st * f * q; q *= .62; } }
    // 4 近处的坡面粗糙：山坡明显，平地只有几厘米到几十厘米
    const s2 = Math.min(1.2, Math.sqrt(sx * sx + sy * sy + sz * sz)), rough = (.10 + .9 * s2 * s2 + .25 * s2) * (1 + .35 * clamp(ridge, -1, 1)); a = 260 * .034;
    for (wl = 260; wl > 8; wl *= .48, a *= .5) { const f = smooth(detail, detail * 2, wl); if (f <= 0) break; const k = 1 / wl; gnoise3(px * k + 3.7, py * k + 8.1, pz * k + 1.9); h += G.v * a * rough * f; }
    // 5 岸线附近收住起伏：陆地不会被细节淹掉，海里不会冒出碎片
    h *= .12 + .88 * clamp(Math.abs(h0) / 20);
    if (!sea) { const t = h0 + h, e = Math.min(h0 * .5, 1.2), w = Math.min(1, h0 * .5), d = e + w - t; h = d <= 0 || w <= 0 ? t : e + w - d * w / (w + d); }
    else { const t = h0 + h, e = h0 * .5; h = t <= e ? t : e + (t - e) / (1 + (t - e) / Math.max(.2, -e * .8)); }
    h += SL; g.h = h; g.sea = SL; g.water = -Infinity; g.veg = 1; g.surf = 0; g.surfW = 0; g.ridge = clamp(ridge * .62, -1, 1); g.relief = rel;
    // 6 河道：和海岸线用同一套扭曲，所以河弯和山谷对得上。远处按格距加宽到能看见，格距超过一公里就不画
    if (!sea && detail < 1100 && this.rivers?.near(lon, lat, qx / ql * R, qy / ql * R, qz / ql * R)) {
      const f = 1 - smooth(500, 1100, detail), d = RV.d - Math.max(0, detail * .55 - RV.hw), lv = RV.lv;
      if (d < 0) { g.h = Math.min(h, lv - (.5 + Math.min(9, -d / 14)) * f); g.water = lv; g.surfW = 0; g.veg = 0; g.ridge = 0; }
      else if (f > 0) { const top = lv + .5 + d * .16 + d * d * .0009; if (h > top) h += (top - h) * (1 - smooth(300, 2200, d)) * f; g.h = Math.max(h, lv + .4 - Math.max(0, d - 60) * .08); g.veg = smooth(4, 60, d); }
    }
    if (sel.length) { g.detail = detail; W3[0] = px; W3[1] = py; W3[2] = pz; for (const s of sel) { s.f.toLocal(W3, Q3); const b = s.p.bounds; if (Q3[0] >= b[0] && Q3[2] >= b[1] && Q3[0] <= b[2] && Q3[2] <= b[3]) s.p.apply(Q3[0], Q3[2], chapter, g); } }
    return g;
  }
  /** 高程原图的高度，不含细节和场景改动 */
  raw(lon: number, lat: number): number { this.base(lon, lat); return B.h; }
  heightAt(f: SiteFrame, x: number, z: number, chapter: number): number { const d = f.dir(x, z); return this.sample(d, chapter, this.near(d, 0), scratch).h; }
}
const NONE: Placed[] = [], W3: V3 = [0, 0, 0], Q3: V3 = [0, 0, 0];
const scratch: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
