// 南部海域各岛的街坊切分：几条笔直的主街先切，剩下的大块再对半切小。写法和北岛 plan.ts 里的 net() 一样，参数由各岛给。
import { rng } from '../../../../shared/noise.ts';
import { areaOf, centroid, inset, obb, sdPoly, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import type { Lot } from '../beidao/plan.ts';

export interface NetSpec { CITY: P[]; /** 先后就是切分的先后：线和半宽 */ GRID: [P[], number][]; /** 单独做的几块地 */ SHUT: P[][]; /** 街坊切到多大（平方米） */ size(x: number, z: number): number; /** 切多宽的街，按切开那块的面积 */ wide(area: number): number; ordAt(x: number, z: number): number; max: number; seed: number; /** 街坊最小多大 */ min?: number }
export function netOf(o: NetSpec): () => { lots: Lot[]; cuts: Cut[] } {
  let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined; return () => {
    const had = NET?.deref(); if (had) return had; const cuts: Cut[] = []; let q: Poly[] = [{ p: o.CITY, e: o.CITY.map(() => 0) }]; for (const [l, h] of o.GRID) q = q.flatMap(a => split(a, l, h, cuts)); const own = (p: P[]) => { const c = centroid(p); return o.SHUT.some(s => sdPoly(s, c[0], c[1]) < 0); };
    const r = rng(o.seed); q = q.filter(a => !own(a.p)).flatMap(a => subdivide(a, c => o.size(c[0], c[1]), o.wide, r, cuts));
    const lots = q.map((a, i): Lot | undefined => { const p = inset(a, 2.4)?.p; if (!p || areaOf(p) < (o.min ?? 300)) return; const c = centroid(p); if (o.SHUT.some(s => sdPoly(s, c[0], c[1]) < 4 || p.some(v => sdPoly(s, v[0], v[1]) < 2))) return; const b = obb(p), h = Math.abs(b.ux) >= .7071 ? [b.ux, b.uz] : [-b.uz, b.ux], f = h[0] < 0 ? -1 : 1; return { p, c, s: c[0], t: c[1], A: areaOf(p), seed: 1000 + i * 17, ux: h[0] * f, uz: h[1] * f, ord: o.ordAt(c[0], c[1]) }; }).filter((a): a is Lot => !!a && a.ord < o.max).sort((a, b) => a.ord - b.ord);
    const v = { lots, cuts }; NET = new WeakRef(v); return v;
  };
}
/** 笔直的一条街：两头和中间各点连起来 */ export const line = (...p: P[]): P[] => p;
/** 一块斜着放的长方形地：中心、半宽、半深、朝向 */
export const plot = (x: number, z: number, a: number, b: number, w = 0): P[] => { const c = Math.cos(w), s = Math.sin(w); return ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + c * u - s * v, z + s * u + c * v]); };
