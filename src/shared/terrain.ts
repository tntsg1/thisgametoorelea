// 地面的唯一来源：真实高程 + 分形细节 + 场景 patch。Worker 建地块、主线程查询地面高度，走的都是这里。
import type { Ground, TerrainPatch } from '../../contracts/world.ts';
import { R, dirToLL, site, type SiteFrame, type V3 } from './geo.ts';
import { clamp, noise3 } from './noise.ts';

export interface HeightGrid { w: number; h: number; lon0: number; lon1: number; lat0: number; lat1: number; data: Int16Array }

/** 解开 tools/assets.py 写的 HGT1 文件 */
export async function decodeHeights(buf: ArrayBuffer): Promise<HeightGrid> {
  const dv = new DataView(buf), n = dv.getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  const s = new Blob([new Uint8Array(buf, 8 + n)]).stream().pipeThrough(new DecompressionStream('deflate'));
  const u = new Uint8Array(await new Response(s).arrayBuffer()), { w, h } = meta, N = w * h, data = new Int16Array(N);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const d = u[i] | u[i + N] << 8; data[i] = d + (x ? data[i - 1] : y ? data[i - w] : 0); }
  return { ...meta, data };
}
/** Catmull-Rom 双三次采样，山坡不会出现一格一格的折面 */
export function sampleGrid(g: HeightGrid, lon: number, lat: number): number {
  const { w, h, data } = g, wrap = g.lon1 - g.lon0 >= 359.9;
  const fx = (lon - g.lon0) / (g.lon1 - g.lon0) * w - .5, fy = (g.lat1 - lat) / (g.lat1 - g.lat0) * h - .5, x = Math.floor(fx), y = Math.floor(fy), a = fx - x, b = fy - y;
  const cx = (i: number) => wrap ? (i % w + w) % w : i < 0 ? 0 : i >= w ? w - 1 : i;
  const x0 = cx(x - 1), x1 = cx(x), x2 = cx(x + 1), x3 = cx(x + 2), C = (p: number, q: number, r: number, s: number, t: number) => q + .5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
  const row = (j: number) => { const o = (j < 0 ? 0 : j >= h ? h - 1 : j) * w; return C(data[o + x0], data[o + x1], data[o + x2], data[o + x3], a); };
  return C(row(y - 1), row(y), row(y + 1), row(y + 2), b);
}

interface Placed { p: TerrainPatch; f: SiteFrame; dir: V3; ang: number }
export class Terrain {
  private placed: Placed[];
  constructor(readonly lo: HeightGrid, readonly hi: HeightGrid | undefined, patches: TerrainPatch[]) {
    this.placed = [...patches].sort((a, b) => a.order - b.order).map(p => { const f = site(p.siteKey), [a, b, c, d] = p.bounds; return { p, f, dir: f.dir((a + c) / 2, (b + d) / 2), ang: Math.hypot(c - a, d - b) / 2 / R * 1.05 }; });
  }
  /** 以 dir 为中心、ang 弧度范围内会起作用的 patch */
  near(dir: ArrayLike<number>, ang: number): Placed[] { return this.placed.filter(q => { const d = q.dir[0] * dir[0] + q.dir[1] * dir[1] + q.dir[2] * dir[2]; return d > Math.cos(Math.min(3.1, q.ang + ang)); }); }
  /** 真实高程，未加细节 */
  base(lon: number, lat: number): number {
    const g = this.hi; if (g && lon > g.lon0 + .1 && lon < g.lon1 - .1 && lat > g.lat0 + .1 && lat < g.lat1 - .1) {
      const e = clamp(Math.min(lon - g.lon0 - .1, g.lon1 - .1 - lon, lat - g.lat0 - .1, g.lat1 - .1 - lat) / .5), a = sampleGrid(g, lon, lat); return e >= 1 ? a : a * e + sampleGrid(this.lo, lon, lat) * (1 - e);
    }
    return sampleGrid(this.lo, lon, lat);
  }
  /** detail：需要的最小波长（米），远处地块不必算细节 */
  sample(dir: V3, chapter: number, sel: Placed[], g: Ground, detail = 4): Ground {
    const { lon, lat } = dirToLL(dir); let h = this.base(lon, lat);
    if (h > 0) { const rough = clamp(h / 900, .06, 1); let a = 90 * rough, wl = 2600, s = 0; while (wl > detail && wl > 6) { const k = R / wl; s += noise3(dir[0] * k, dir[1] * k, dir[2] * k) * a; a *= .46; wl *= .47; } h = Math.max(.6, h + s * clamp(h / 30)); }
    g.h = h; g.water = -Infinity; g.veg = 1; g.surf = 0; g.surfW = 0;
    if (sel.length) { const w: V3 = [dir[0] * R, dir[1] * R, dir[2] * R], q: V3 = [0, 0, 0]; for (const s of sel) { s.f.toLocal(w, q); const b = s.p.bounds; if (q[0] >= b[0] && q[2] >= b[1] && q[0] <= b[2] && q[2] <= b[3]) s.p.apply(q[0], q[2], chapter, g); } }
    return g;
  }
  heightAt(f: SiteFrame, x: number, z: number, chapter: number): number { const d = f.dir(x, z); return this.sample(d, chapter, this.near(d, 0), scratch).h; }
}
const scratch: Ground = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
