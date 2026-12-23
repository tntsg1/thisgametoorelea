// 地块生成任务（v0）。立方体球面四叉树：face 0-5，u/v ∈ [-1,1]，投影为心射投影，与 SiteFrame 的平面坐标同类，直线仍是直线。
import type { Ground, Tasks } from '../../contracts/world.ts';
import { D2R, R, dirToLL, site, type V3 } from '../shared/geo.ts';
import { decodeHeights, Terrain } from '../shared/terrain.ts';
import { overlays, patches } from '../scenes/ground.ts';

export const FACES: [V3, V3, V3][] = [ // [法向, u 轴, v 轴]，u × v = 法向
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
export function faceDir(f: number, u: number, v: number, out: V3 = [0, 0, 0]): V3 {
  const [n, a, b] = FACES[f]; for (let i = 0; i < 3; i++) out[i] = n[i] + a[i] * u + b[i] * v; const l = Math.hypot(out[0], out[1], out[2]); out[0] /= l; out[1] /= l; out[2] /= l; return out;
}
export const GRID = 64;
let terrain: Terrain | undefined;
export interface TileReq { face: number; level: number; x: number; y: number; chapter: number }
export interface TileRes { center: V3; pos: Float32Array; nor: Float32Array; ll: Float32Array; uv: Float32Array; water?: Float32Array; minH: number; maxH: number; radius: number; overlay?: ImageBitmap; hi: boolean }

export const tasks: Tasks = {
  async 'earth:init'(p: { lo: ArrayBuffer; hi?: ArrayBuffer }) { terrain = new Terrain(await decodeHeights(p.lo), p.hi && await decodeHeights(p.hi), patches); return [true]; },
  'earth:tile'(q: TileReq) {
    const T = terrain!, n = GRID, W = n + 3, size = 2 / 2 ** q.level, u0 = -1 + q.x * size, v0 = -1 + q.y * size, step = size / n * R;
    const cd = faceDir(q.face, u0 + size / 2, v0 + size / 2), ang = size * .75, sel = T.near(cd, ang), g: Ground = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
    const c = T.sample(cd, q.chapter, sel, g, step * 1.5).h, center: V3 = [cd[0] * (R + c), cd[1] * (R + c), cd[2] * (R + c)], cl = dirToLL(cd);
    // 多算一圈用于法线，最外圈再压低作裙边，盖住相邻层级之间的缝
    const P = new Float64Array(W * W * 3), pos = new Float32Array(W * W * 3), nor = new Float32Array(W * W * 3), ll = new Float32Array(W * W * 2), uv = new Float32Array(W * W * 2), wat = new Float32Array(W * W * 3), d: V3 = [0, 0, 0];
    let hasW = false, minH = 1e9, maxH = -1e9, radius = 0;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, a = (i - 1) / n, b = (j - 1) / n; faceDir(q.face, u0 + a * size, v0 + b * size, d); T.sample(d, q.chapter, sel, g, step * 1.5);
      const h = g.h, sea = g.water > -1e8 ? g.water : h < 0 ? 0 : -1e9, wh = sea > -1e8 ? sea : h - 4; if (sea > h) hasW = true; minH = Math.min(minH, h); maxH = Math.max(maxH, h);
      for (let m = 0; m < 3; m++) { P[k * 3 + m] = d[m] * (R + h); wat[k * 3 + m] = d[m] * (R + wh) - center[m]; }
      const p = dirToLL(d); let lo = p.lon; if (lo - cl.lon > 180) lo -= 360; else if (lo - cl.lon < -180) lo += 360; ll[k * 2] = lo; ll[k * 2 + 1] = p.lat; uv[k * 2] = a; uv[k * 2 + 1] = b;
    }
    const at = (i: number, j: number) => ((j < 0 ? 0 : j >= W ? W - 1 : j) * W + (i < 0 ? 0 : i >= W ? W - 1 : i)) * 3, skirt = Math.min(6000, step * 3);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = (j * W + i) * 3, l = at(i - 1, j), r = at(i + 1, j), t = at(i, j - 1), o = at(i, j + 1);
      const ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[o] - P[t], by = P[o + 1] - P[t + 1], bz = P[o + 2] - P[t + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const s = Math.hypot(x, y, z) || 1; nor[k] = x / s; nor[k + 1] = y / s; nor[k + 2] = z / s;
    }
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = (j * W + i) * 3, ci = Math.max(1, Math.min(W - 2, i)), cj = Math.max(1, Math.min(W - 2, j)), e = (cj * W + ci) * 3, rim = ci !== i || cj !== j, L = Math.hypot(P[e], P[e + 1], P[e + 2]), f = rim ? 1 - skirt / L : 1;
      for (let m = 0; m < 3; m++) { pos[k + m] = P[e + m] * f - center[m]; if (rim) { nor[k + m] = nor[e + m]; wat[k + m] = wat[e + m] - cd[m] * skirt; } } if (rim) { const k2 = (j * W + i) * 2, e2 = (cj * W + ci) * 2; ll[k2] = ll[e2]; ll[k2 + 1] = ll[e2 + 1]; uv[k2] = uv[e2]; uv[k2 + 1] = uv[e2 + 1]; }
      else radius = Math.max(radius, Math.hypot(pos[k], pos[k + 1], pos[k + 2]));
    }
    let overlay: ImageBitmap | undefined; const metres = size * R, px = 512;
    if (metres < 1.2e5) {
      let ctx: OffscreenCanvasRenderingContext2D | undefined, cv: OffscreenCanvas | undefined;
      for (const o of [...overlays].sort((a, b) => a.order - b.order)) {
        const f = site(o.siteKey), w = (u: number, v: number) => { const r = f.toLocal(faceDir(q.face, u0 + u * size, v0 + v * size).map(e => e * R)); return [r[0], r[2]]; };
        const A = w(0, 0), B = w(1, 0), C = w(0, 1), D = w(1, 1); if (Number.isNaN(A[0] + B[0] + C[0] + D[0])) continue;
        const minX = Math.min(A[0], B[0], C[0], D[0]), maxX = Math.max(A[0], B[0], C[0], D[0]), minZ = Math.min(A[1], B[1], C[1], D[1]), maxZ = Math.max(A[1], B[1], C[1], D[1]);
        if (maxX < o.bounds[0] || minX > o.bounds[2] || maxZ < o.bounds[1] || minZ > o.bounds[3]) continue;
        if (!ctx) { cv = new OffscreenCanvas(px, px); ctx = cv.getContext('2d')!; }
        // 局部坐标 → 地块像素（v 向上，画布 y 向下，运行时按 flipY=false 采样，所以这里不翻转）
        const e1 = [(B[0] - A[0]) / px, (B[1] - A[1]) / px], e2 = [(C[0] - A[0]) / px, (C[1] - A[1]) / px], det = e1[0] * e2[1] - e1[1] * e2[0];
        ctx.save(); ctx.setTransform(e2[1] / det, -e1[1] / det, -e2[0] / det, e1[0] / det, (e2[0] * A[1] - e2[1] * A[0]) / det, (e1[1] * A[0] - e1[0] * A[1]) / det);
        o.draw(ctx, { minX, minZ, maxX, maxZ, pxPerM: px / metres, chapter: q.chapter }); ctx.restore();
      }
      overlay = cv?.transferToImageBitmap();
    }
    const H = T.hi, res: TileRes = { center, pos, nor, ll, uv, water: hasW ? wat : undefined, minH, maxH, radius, overlay, hi: !!H && cl.lon - ang / D2R > H.lon0 && cl.lon + ang / D2R < H.lon1 && cl.lat - ang / D2R > H.lat0 && cl.lat + ang / D2R < H.lat1 };
    const tr: Transferable[] = [pos.buffer, nor.buffer, ll.buffer, uv.buffer]; if (hasW) tr.push(wat.buffer); if (overlay) tr.push(overlay); return [res, tr];
  },
};
