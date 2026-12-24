// 一栋楼有哪些图：立面、剖面、轴测、屋顶和每一层平面。只从楼层表算出取景，不另外写数据。
import type { Level, Spec } from '../vaults/spec.ts';
import type { V3, View } from './draw.ts';
export interface Sheet { id: string; name: string; /** 平面图是哪一层 */ level?: number; view: View; kind: 'up' | 'plan' | 'axo' }

const cr = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], un = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
/** 标准层有几层、每层多高 */
export const storeys = (s: Spec, l: Level): [number, number] => { const r = s.regions.find(r => r.level === l.k && r.rep); return r ? [Math.round(l.h / r.h), r.h] : [1, l.h]; };
/** 这一层实际占的范围；几何还没有生成时用楼层表里的 */
const extent = (s: Spec, k: number, box: Map<number, [number, number, number, number]>) => { /* 一层的光照可能分成几块，取合起来的范围 */ const rs = s.regions.filter(r => r.level === k), b = box.get(k), R: [number, number, number, number] = [Math.min(...rs.map(r => r.x0)), Math.min(...rs.map(r => r.z0)), Math.max(...rs.map(r => r.x0 + r.w)), Math.max(...rs.map(r => r.z0 + r.d))]; return b ? [Math.max(b[0], R[0] - 40), Math.max(b[1], R[1] - 40), Math.min(b[2], R[2] + 40), Math.min(b[3], R[3] + 40)] as [number, number, number, number] : R; };
/** 按几何的实际范围收紧取景，地面线永远留在画面里 */
function tight(v: View, hull: Map<number, number[]>): View { if (!hull.size) return v; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of hull.values()) for (let i = 0; i < 8; i++) { const p: V3 = [q[i & 1 ? 3 : 0], q[i & 2 ? 4 : 1], q[i & 4 ? 5 : 2]], x = p[0] * v.X[0] + p[1] * v.X[1] + p[2] * v.X[2], y = p[0] * v.Y[0] + p[1] * v.Y[1] + p[2] * v.Y[2]; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } if (v.Y[1] > .9) b = Math.min(b, 0); const m = (a + c) / 2, n = (b + d) / 2, e = v.c[0] * v.Z[0] + v.c[1] * v.Z[1] + v.c[2] * v.Z[2]; return { ...v, w: c - a, h: d - b, c: [0, 1, 2].map(i => v.X[i] * m + v.Y[i] * n + v.Z[i] * e) as V3 }; }
export function sheets(s: Spec, box: Map<number, [number, number, number, number]>, hull: Map<number, number[]> = new Map()): Sheet[] {
  const T = s.tower!, lo = Math.min(0, ...s.levels.map(l => l.y)), H = T.top - lo, c: V3 = [0, lo + H / 2, 0], up: V3 = [0, 1, 0], front = { X: [1, 0, 0] as V3, Y: up, Z: [0, 0, -1] as V3, c, w: T.a * 2, h: H }, side = { X: [0, 0, -1] as V3, Y: up, Z: [-1, 0, 0] as V3, c, w: T.b * 2, h: H }, cutAt = (k: number) => s.step[k - 1] ?? T.cut;
  const B = un([.62, .56, .78]), X = un(cr(up, B)), Y = cr(B, X), Z: V3 = [-B[0], -B[1], -B[2]], R = Math.hypot(T.a, T.b);
  const L: Sheet[] = [
    { id: 'front', name: '正立面图', kind: 'up', view: { ...front, d0: -T.b, d1: T.b * 1.4, glass: true } }, { id: 'side', name: '侧立面图', kind: 'up', view: { ...side, d0: -T.a, d1: T.a * 1.4, glass: true } },
    { id: 'aa', name: '剖面图 A–A', kind: 'up', view: { ...front, d0: -T.cut, d1: T.b, cut: { n: [0, 0, 1], d: cutAt } } }, { id: 'bb', name: '剖面图 B–B', kind: 'up', view: { ...side, d0: 0, d1: T.a, cut: { n: [1, 0, 0], d: 0 } } },
    { id: 'axo', name: '轴测图', kind: 'axo', view: { X, Y, Z, c, w: Math.abs(X[0]) * T.a * 2 + Math.abs(X[2]) * T.b * 2, h: Y[1] * H + Math.abs(Y[0]) * T.a * 2 + Math.abs(Y[2]) * T.b * 2, d0: -H * .55, d1: H * .6 + R, glass: true } },
    { id: 'roof', name: '屋顶平面图', kind: 'plan', view: { X: [1, 0, 0], Y: [0, 0, -1], Z: [0, -1, 0], c: [0, 0, 0], w: T.a * 2, h: T.b * 2, d0: -T.top, d1: 0, glass: true } },
  ];
  for (const q of L) q.view = tight(q.view, hull);
  for (const l of [...s.levels].sort((p, q) => q.y - p.y || p.k - q.k)) { const [n, h] = storeys(s, l), e = extent(s, l.k, box), y0 = l.y + (n - 1) * h, cy = y0 + (h > 9 ? 2.4 : Math.min(1.55, h * .55)); L.push({ id: 'l' + l.k, name: l.name, level: l.k, kind: 'plan', view: { X: [1, 0, 0], Y: [0, 0, -1], Z: [0, -1, 0], c: [(e[0] + e[2]) / 2, y0, (e[1] + e[3]) / 2], w: e[2] - e[0], h: e[3] - e[1], d0: -cy, d1: -y0 + 6, only: [l.k, ...s.under?.[l.k] ?? []], cut: { n: [0, 1, 0], d: cy } } }); }
  return L;
}
