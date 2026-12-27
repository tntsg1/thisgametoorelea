// 引擎的 Worker 任务：解高程、建地块、批量取地面高度、合成材质贴图。Worker 自己不存高程，每个请求附带裁剪好的一小块。
import type { Tasks } from '../../contracts/world.ts';
import { D2R, R, dirToLL, site, type V3 } from '../shared/geo.ts';
import { decodeHeights, decodePlanes, lakeChain, mipChain, prominence, Terrain, waterTop, type Fine, type GroundX, type HeightGrid } from '../shared/terrain.ts';
import { decodeIsles, isleRivers, type Isle } from '../shared/isles.ts';
import { decodeStreams, fineRivers, riverBuffers, Rivers, type RiverData } from '../shared/water.ts';
import { overlays, patches } from '../scenes/ground.ts';
import { lampsAt } from './lamps.ts';
import { faceDir, GUT, MAP, MAPW, MESH, OVL } from './cube.ts';

let terrain: Terrain | undefined, rivers: Rivers | undefined, isles: Isle[] = [];
/** 随请求送来的几块高程：全球、亚洲、碰到的各省 */
export interface Crops { lo?: HeightGrid; hi?: HeightGrid; fine?: Fine[] }
const T = (q: Crops) => { if (!terrain) { terrain = new Terrain(undefined, undefined, patches); terrain.rivers = rivers; terrain.isles = isles; } terrain.lo = q.lo; terrain.hi = q.hi; terrain.fine = q.fine ?? []; return terrain; };
export interface TileReq extends Crops { face: number; level: number; x: number; y: number; chapter: number }
export interface TileRes { /** 地块中心（世界坐标） */ center: V3; /** 相对中心的位置 xyz + 海拔 */ pos: Float32Array; /** 半浮点：法线 u/v 分量、沟脊、水深（负为高出水面） */ a: Uint16Array; /** 材质号、材质权重、植被、湿润程度 */ b: Uint8Array; minH: number; maxH: number; /** 最高水面海拔，没有水时为 -1e9 */ maxW: number; water: boolean; /** 粗网格的最大偏差（米） */ err: number; /** 预乘透明度的道路贴图及其缩小级 */ ov?: Uint8Array[] }
export interface GridReq extends Crops { key: string; x0: number; z0: number; dx: number; dz: number; nx: number; nz: number; chapter: number; detail: number }

const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function half(v: number): number { f32[0] = v; const x = u32[0], s = x >>> 16 & 0x8000; let e = (x >>> 23 & 255) - 112; if (e <= 0) return e < -10 ? s : s | ((x & 0x7fffff | 0x800000) >> 14 - e) ; if (e >= 31) return s | 0x7bff; return s | e << 10 | x >>> 13 & 0x3ff; }
const toLin = new Float32Array(256), toS = new Uint8Array(4096); for (let i = 0; i < 256; i++) { const c = i / 255; toLin[i] = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; } for (let i = 0; i < 4096; i++) { const c = i / 4095; toS[i] = Math.round((c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055) * 255); }

/** 画道路贴图。经纬投影之间只是局部仿射，大地块分格画，每格各用一个仿射，误差降到一个像素以内。 */
function drawOverlay(q: TileReq, u0: number, v0: number, size: number): Uint8Array[] | undefined {
  const metres = size * R; if (metres > 4e5 || !overlays.length) return; let ctx: OffscreenCanvasRenderingContext2D | undefined, drawn = false;
  const inner = OVL - GUT * 2, n = metres > 1e5 ? 8 : metres > 2.5e4 ? 4 : metres > 8e3 ? 2 : 1, W3: V3 = [0, 0, 0], L: V3 = [0, 0, 0];
  for (const o of ORD ??= [...overlays].sort((a, b) => a.order - b.order)) {
    const f = site(o.siteKey), loc = (px: number, py: number): [number, number] => { faceDir(q.face, u0 + (px - GUT) / inner * size, v0 + (py - GUT) / inner * size, W3); f.toLocal(W3, L); return [L[0], L[2]]; };
    { const c = loc(OVL / 2, OVL / 2); if (Number.isNaN(c[0])) continue; const m = metres * .9; if (c[0] + m < o.bounds[0] || c[0] - m > o.bounds[2] || c[1] + m < o.bounds[1] || c[1] - m > o.bounds[3]) continue; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const s = OVL / n, x0 = i * s, y0 = j * s, A = loc(x0, y0), B = loc(x0 + s, y0), C = loc(x0, y0 + s), D = loc(x0 + s, y0 + s); if (Number.isNaN(A[0] + B[0] + C[0] + D[0])) continue;
      const minX = Math.min(A[0], B[0], C[0], D[0]), maxX = Math.max(A[0], B[0], C[0], D[0]), minZ = Math.min(A[1], B[1], C[1], D[1]), maxZ = Math.max(A[1], B[1], C[1], D[1]);
      if (maxX < o.bounds[0] || minX > o.bounds[2] || maxZ < o.bounds[1] || minZ > o.bounds[3]) continue;
      ctx ??= (CV ??= new OffscreenCanvas(OVL, OVL)).getContext('2d', { willReadFrequently: true })!; if (!drawn) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, OVL, OVL); drawn = true; }
      // 局部坐标 → 像素的仿射，取四角的最小二乘（中心差分），误差平均分到四边
      const ax = (B[0] - A[0] + D[0] - C[0]) / 2 / s, az = (B[1] - A[1] + D[1] - C[1]) / 2 / s, bx = (C[0] - A[0] + D[0] - B[0]) / 2 / s, bz = (C[1] - A[1] + D[1] - B[1]) / 2 / s, mx = (A[0] + B[0] + C[0] + D[0]) / 4, mz = (A[1] + B[1] + C[1] + D[1]) / 4, det = ax * bz - az * bx;
      ctx.save(); if (n > 1) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(x0, y0, s, s); ctx.clip(); }
      const a = bz / det, b = -az / det, c = -bx / det, d = ax / det; ctx.setTransform(a, b, c, d, x0 + s / 2 - a * mx - c * mz, y0 + s / 2 - b * mx - d * mz);
      try { o.draw(ctx, { minX, minZ, maxX, maxZ, pxPerM: inner / metres, chapter: q.chapter }); } catch (e) { console.error('贴图层', o.id, e); } ctx.restore();
    }
  }
  if (!drawn) return; const im = ctx!.getImageData(0, 0, OVL, OVL).data; let any = false;
  const out = [new Uint8Array(im.buffer)], p = out[0]; for (let i = 0; i < p.length; i += 4) { const a = p[i + 3]; if (!a) { p[i] = p[i + 1] = p[i + 2] = 0; continue; } any = true; if (a < 255) for (let k = 0; k < 3; k++) p[i + k] = toS[toLin[p[i + k]] * a * 16.0588 | 0]; } if (!any) return;
  for (let w = OVL; w > 1; w >>= 1) { const s = out.at(-1)!, h = w >> 1, d = new Uint8Array(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const a = (y * 2 * w + x * 2) * 4, b = a + w * 4, o = (y * h + x) * 4; for (let k = 0; k < 4; k++) d[o + k] = s[a + k] + s[a + k + 4] + s[b + k] + s[b + k + 4] + 2 >> 2; } out.push(d); }
  return out;
}
let CV: OffscreenCanvas | undefined, ORD: typeof overlays | undefined;

const N = MAPW + 0, H = new Float64Array(N * N), P = new Float64Array(N * N * 3), WAT = new Float64Array(N * N), /** 河的水深：按到岸线的距离算，格子比河粗时用 */ SD = new Float64Array(N * N), SK = new Float64Array(N * N), /** 离海几格以内 */ SEA = new Uint8Array(N * N);
/** 水下的点把流向和急缓塞进沟脊那一路：8 + 方向（一圈 256 份，从地块的 u 轴起算）+ 256 × 急缓（0–6），半宽不到 22 米的溪流再加 1792。着色器逐格取出来再插值 */
const flowCode = (F: ArrayLike<number>, d: V3, f: { x: number; y: number; z: number; fall: number; hw: number }) => { const k = F[0] * d[0] + F[1] * d[1] + F[2] * d[2], x = F[0] - d[0] * k, y = F[1] - d[1] * k, z = F[2] - d[2] * k, bx = d[1] * z - d[2] * y, by = d[2] * x - d[0] * z, bz = d[0] * y - d[1] * x; return 8 + (Math.round(Math.atan2(f.x * bx + f.y * by + f.z * bz, f.x * x + f.y * y + f.z * z) * 128 / Math.PI) + 256) % 256 + 256 * Math.min(6, Math.round(f.fall * 130)) + (f.hw < 22 ? 1792 : 0); };
export const tasks: Tasks = {
  /** 解压高程并做好分级缩小，结果整个转交主线程 */
  async 'earth:decode'(b: ArrayBuffer) { const m = mipChain(await decodeHeights(b)); return [m, m.map(g => g.data.buffer as ArrayBuffer)]; },
  /** 省级高程：分级缩小，外加一份谷地程度 */
  async 'earth:province'(b: ArrayBuffer) { const [g, l] = await decodePlanes(b), pv = mipChain(g), tp = mipChain(prominence(g)), lk = l && lakeChain(l); return [{ pv, tp, lk }, [...pv, ...tp, ...lk ?? []].map(g => g.data.buffer as ArrayBuffer)]; },
  /** 每个 Worker 启动时装一次河道 */
  /** 有人住的聚落夜里的灯 */
  'earth:lamps'(q: { ch: number; city: string }) { const r = lampsAt(q.ch, q.city); return [r, r.map(q => q.data.buffer as ArrayBuffer)]; },
  /** 南部海域的岛：每个 Worker 各装一份 */
  async 'earth:isles'(b: ArrayBuffer) { isles = await decodeIsles(b); if (rivers) isleRivers(isles, rivers); if (terrain) terrain.isles = isles; return [isles.length]; },
  'earth:rivers'(q: RiverData) { rivers = new Rivers(q); if (terrain) terrain.rivers = rivers; return [rivers.count]; },
  /** 装上一个省的精细河网，每个 Worker 各做一次；b 不给时放掉。give：顺便把建好的表交给主线程 */
  async 'earth:streams'(q: { id: string; b?: ArrayBuffer; give?: boolean }) { const r = q.b && fineRivers(await decodeStreams(q.b)); rivers?.set(q.id, r); if (!r || !q.give) return [undefined]; const c = structuredClone(r); return [c, riverBuffers(c)]; },
  'earth:tile'(q: TileReq) {
    const t = T(q), size = 2 / 2 ** q.level, u0 = -1 + q.x * size, v0 = -1 + q.y * size, st = size / MAP, step = st * R, cd = faceDir(q.face, u0 + size / 2, v0 + size / 2), sel = t.near(cd, size * .75);
    const g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0, flow: { x: 0, y: 0, z: 0, fall: -1, lv: 0, hw: 0, d: 1e9 } }, fl = g.flow!, d: V3 = [0, 0, 0], a = new Uint16Array(N * N * 4), b = new Uint8Array(N * N * 4), det = step * 1.4;
    const c = t.sample(cd, q.chapter, sel, g, det).h, center: V3 = [cd[0] * (R + c), cd[1] * (R + c), cd[2] * (R + c)]; let minH = 1e9, maxH = -1e9, maxW = -1e9, water = false, dry = false;
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      faceDir(q.face, u0 + (i - 1) * st, v0 + (j - 1) * st, d); g.ridge = 0; g.wet = .5; fl.fall = -1; fl.d = 1e9; t.sample(d, q.chapter, sel, g, det); const h = g.h; H[k] = h; P[k * 3] = d[0]; P[k * 3 + 1] = d[1]; P[k * 3 + 2] = d[2];
      WAT[k] = waterTop(g); SEA[k] = WAT[k] > h && g.water < -1e8 ? 1 : 0; if (WAT[k] > h) { water = true; if (WAT[k] > maxW) maxW = WAT[k]; } else dry = true; if (h < minH) minH = h; if (h > maxH) maxH = h;
      if (fl.fall >= 0 && fl.d < 1e8) { const x = Math.max(0, Math.min(1, (step / fl.hw - .35) / .35)); SK[k] = x; SD[k] = Math.max(-30, Math.min(1.7 + fl.hw * .03, -fl.d / (8 + fl.hw * .035))); } else SK[k] = SD[k] = 0;
      a[k * 4 + 2] = half(WAT[k] > h && fl.fall >= 0 && Math.abs(WAT[k] - fl.lv) < .8 ? flowCode(AX[q.face], d, fl) : g.ridge!); b[k * 4] = g.surf; b[k * 4 + 1] = Math.max(0, Math.min(1, g.surfW)) * 255; b[k * 4 + 2] = Math.max(0, Math.min(1, g.veg)) * 255; b[k * 4 + 3] = Math.max(0, Math.min(1, g.wet!)) * 255;
    }
    // 远处的格子比河宽：旁边一格的地面可能高出几十米，按真实水深插值岸线会缩到河心，河变成一串菱形
    // 水面向岸里延伸八格，岸线才能由水面和地面的交线决定，而不是锯齿状的格子边。远处的粗网格四格才有一个顶点，斜着数是八格；少了的话岸里的顶点沉到地下，海岸露出一排尖角
    if (water && dry) for (let r = 0; r < 8; r++) { const W2 = WAT.slice(); for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) if (W2[k] < -1e8) { let s = 0, n = 0; for (const e of [i > 0 ? k - 1 : -1, i < N - 1 ? k + 1 : -1, j > 0 ? k - N : -1, j < N - 1 ? k + N : -1]) if (e >= 0 && W2[e] > -1e8) { s += W2[e]; n++; } if (n) WAT[k] = Math.min(s / n, H[k] - (r > 2 ? .01 : 0)); } }
    // 海边的小溪：岸上的格子按离溪边多远算水深会低到三十米，旁边海面的网格被拖进海床，露出一块块三角。离海八格以内的取两种算法里高的
    if (water && dry) for (let r = 0; r < 8; r++) { const o = SEA.slice(); for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) if (!o[k] && (i > 0 && o[k - 1] || i < N - 1 && o[k + 1] || j > 0 && o[k - N] || j < N - 1 && o[k + N])) SEA[k] = 1; }
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const l = i ? k - 1 : k, r = i < N - 1 ? k + 1 : k, e = j ? k - N : k, o = j < N - 1 ? k + N : k;
      const A = R + H[l], Bb = R + H[r], C = R + H[e], D = R + H[o], ax = P[r * 3] * Bb - P[l * 3] * A, ay = P[r * 3 + 1] * Bb - P[l * 3 + 1] * A, az = P[r * 3 + 2] * Bb - P[l * 3 + 2] * A, bx = P[o * 3] * D - P[e * 3] * C, by = P[o * 3 + 1] * D - P[e * 3 + 1] * C, bz = P[o * 3 + 2] * D - P[e * 3 + 2] * C;
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const s = Math.sqrt(x * x + y * y + z * z) || 1; x /= s; y /= s; z /= s; NX[k] = x; NY[k] = y; NZ[k] = z;
    }
    // 法线存成相对当地竖直方向的 u/v 分量；基底由着色器按同一公式还原，父子两级在同一点用同一基底
    const F = AX[q.face]; for (let k = 0; k < N * N; k++) { const X = P[k * 3], Y = P[k * 3 + 1], Z = P[k * 3 + 2], dt = F[0] * X + F[1] * Y + F[2] * Z; let tx = F[0] - X * dt, ty = F[1] - Y * dt, tz = F[2] - Z * dt; const l = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz); tx *= l; ty *= l; tz *= l; const bx = Y * tz - Z * ty, by = Z * tx - X * tz, bz = X * ty - Y * tx; a[k * 4] = half(NX[k] * tx + NY[k] * ty + NZ[k] * tz); a[k * 4 + 1] = half(NX[k] * bx + NY[k] * by + NZ[k] * bz); const w = WAT[k] > -1e8 ? WAT[k] - H[k] : -50, e = SK[k] >= 1 ? SD[k] : w * (1 - SK[k]) + SD[k] * SK[k]; a[k * 4 + 3] = half(SEA[k] ? Math.max(e, w) : e); }
    const M = MESH + 1, pos = new Float32Array(M * M * 4); for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k += 4) { const e = (j * 2 + 1) * N + i * 2 + 1, r = R + H[e]; pos[k] = P[e * 3] * r - center[0]; pos[k + 1] = P[e * 3 + 1] * r - center[1]; pos[k + 2] = P[e * 3 + 2] * r - center[2]; pos[k + 3] = H[e]; }
    // 网格隔一个点取一次时，最多偏离多少米（含地球曲率）。偏得少的地块画粗网格
    let err = 0; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = i & 1, y = j & 1; if (!x && !y) continue; const k = (j * M + i) * 4, d = (x ? -4 : 0) + (y ? M * 4 : 0), e = Math.hypot((pos[k + d] + pos[k - d]) / 2 - pos[k], (pos[k + d + 1] + pos[k - d + 1]) / 2 - pos[k + 1], (pos[k + d + 2] + pos[k - d + 2]) / 2 - pos[k + 2]); if (e > err) err = e; }
    const ov = drawOverlay(q, u0, v0, size), res: TileRes = { center, pos, a, b, minH, maxH, maxW, water, err: ov ? err * 5 : err /* 路面网格只比地面高几厘米，地面走样会把路埋住 */, ov }; return [res, [pos.buffer, a.buffer, b.buffer, ...(ov ?? []).map(x => x.buffer as ArrayBuffer)]];
  },
  /** 一片局部网格的地面高度，场景在 Worker 之外也能批量取 */
  'earth:grid'(q: GridReq) { const t = T(q), f = site(q.key), d: V3 = [0, 0, 0], g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, out = new Float32Array(q.nx * q.nz), sel = t.near(f.dir(q.x0 + q.dx * q.nx / 2, q.z0 + q.dz * q.nz / 2), Math.hypot(q.dx * q.nx, q.dz * q.nz) / 2 / R + 1e-7);
    for (let j = 0, k = 0; j < q.nz; j++) for (let i = 0; i < q.nx; i++) out[k++] = t.sample(f.dir(q.x0 + i * q.dx, q.z0 + j * q.dz, d), q.chapter, sel, g, q.detail).h; return [out, [out.buffer]]; },
  /** 颜色 + 高度合成一张，法线 xy + 遮蔽 + 粗糙度合成一张 */
  async 'earth:material'(q: { c: ArrayBuffer; n: ArrayBuffer; o: ArrayBuffer; h: ArrayBuffer; size: number }) {
    const S = q.size, px = async (b: ArrayBuffer) => { const im = await createImageBitmap(new Blob([b]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: S, resizeHeight: S, resizeQuality: 'high' }), c = new OffscreenCanvas(S, S).getContext('2d', { willReadFrequently: true })!; c.drawImage(im, 0, 0); im.close(); return c.getImageData(0, 0, S, S).data; };
    const [c, n, o, h] = [await px(q.c), await px(q.n), await px(q.o), await px(q.h)], A = new Uint8Array(c.buffer), B = new Uint8Array(n.buffer); for (let i = 0; i < A.length; i += 4) { A[i + 3] = h[i]; B[i + 2] = o[i]; B[i + 3] = o[i + 1]; } return [{ A, B }, [A.buffer, B.buffer]];
  },
};
const NX = new Float64Array(N * N), NY = new Float64Array(N * N), NZ = new Float64Array(N * N);
const AX: V3[] = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]];
export type { HeightGrid }; export { dirToLL, D2R };
