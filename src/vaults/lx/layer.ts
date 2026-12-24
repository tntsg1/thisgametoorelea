// 错层：一层画完以后，把同高又叠在一起的水平面错开几毫米。地毯压在地面上、分区压在分区上时，两块面同高就会互相穿插、远看成三角形的斑。
import type { Kit } from '../kit.ts';
const { min, max, abs, hypot } = Math;
/** 相差不到 NEAR 米就算同高；错开 LIFT 米 */ const NEAR = .006, LIFT = .008;
type Box = [number, number, number, number];
/** 一片连着的水平面 */ interface Patch { y: number; box: Box; area: number; /** 三角形的 x、z，六个数一个 */ t: number[]; /** 正好是一个方块 */ full: boolean; c: number[]; v: number[] }
/** 能一起抬的东西：网格里的一片，或者一件重复件 */ interface Unit { p: Patch[]; area: number; up: (d: number) => void }
type Buf = { p: number[]; c: number[]; i: number[]; glass?: boolean };

/** 找出一份网格里朝上的水平面，按共用的顶点连成片 */
function patches(b: Buf, least: number): Patch[] {
  const { p, c, i } = b, dad = new Map<number, number>(), top = (v: number) => { let r = v; while (dad.get(r)! !== r) r = dad.get(r)!; while (dad.get(v)! !== r) { const n = dad.get(v)!; dad.set(v, r); v = n; } return r; }, T: number[] = [], sc = c.length / (p.length / 3);
  for (let q = 0; q < i.length; q += 3) { const A = i[q] * 3, B = i[q + 1] * 3, C = i[q + 2] * 3; if (abs(p[A + 1] - p[B + 1]) > 5e-4 || abs(p[A + 1] - p[C + 1]) > 5e-4) continue; if ((p[B + 2] - p[A + 2]) * (p[C] - p[A]) - (p[B] - p[A]) * (p[C + 2] - p[A + 2]) < 1e-5) continue; T.push(q); for (const v of [i[q], i[q + 1], i[q + 2]]) if (!dad.has(v)) dad.set(v, v); const r = top(i[q]); dad.set(top(i[q + 1]), r); dad.set(top(i[q + 2]), r); }
  const G = new Map<number, Patch>(); for (const q of T) { const r = top(i[q]), o = i[q] * 3; let g = G.get(r); if (!g) G.set(r, g = { y: p[o + 1], box: [1e9, 1e9, -1e9, -1e9], area: 0, t: [], full: false, c: [0, 1, 2].map(e => c[i[q] * sc + e]), v: [] }); const s = g.t.length; for (let e = 0; e < 3; e++) { const v = i[q + e] * 3, x = p[v], z = p[v + 2]; g.t.push(x, z); g.box[0] = min(g.box[0], x); g.box[1] = min(g.box[1], z); g.box[2] = max(g.box[2], x); g.box[3] = max(g.box[3], z); } const t = g.t; g.area += abs((t[s + 2] - t[s]) * (t[s + 5] - t[s + 1]) - (t[s + 4] - t[s]) * (t[s + 3] - t[s + 1])) / 2; }
  for (const v of dad.keys()) G.get(top(v))!.v.push(v); return [...G.values()].filter(g => g.area > least).map(g => { g.full = g.area > (g.box[2] - g.box[0]) * (g.box[3] - g.box[1]) * .995; return g; });
}
const has = (g: Patch, x: number, z: number) => { if (x < g.box[0] || x > g.box[2] || z < g.box[1] || z > g.box[3]) return false; if (g.full) return true; const t = g.t; for (let i = 0; i < t.length; i += 6) { const a = (t[i + 2] - t[i]) * (z - t[i + 1]) - (t[i + 3] - t[i + 1]) * (x - t[i]), b = (t[i + 4] - t[i + 2]) * (z - t[i + 3]) - (t[i + 5] - t[i + 3]) * (x - t[i + 2]), c = (t[i] - t[i + 4]) * (z - t[i + 5]) - (t[i + 1] - t[i + 5]) * (x - t[i + 4]); if (a >= 0 && b >= 0 && c >= 0 || a <= 0 && b <= 0 && c <= 0) return true; } return false; };
/** 两片有没有真的叠上：在共同的范围里取点看 */
const over = (a: Patch, b: Patch) => { const x0 = max(a.box[0], b.box[0]) + .02, x1 = min(a.box[2], b.box[2]) - .02, z0 = max(a.box[1], b.box[1]) + .02, z1 = min(a.box[3], b.box[3]) - .02; if (x0 >= x1 || z0 >= z1) return false; if (a.full && b.full) return true; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = x0 + (x1 - x0) * (i + .5) / 9, z = z0 + (z1 - z0) * (j + .5) / 9; if (has(a, x, z) && has(b, x, z)) return true; } return false; };
/** 大块在下、小块在上，逐个放；和已经放好的同高又叠上，就抬到它上面 */
function stack(U: Unit[]) {
  U.sort((a, b) => b.area - a.area); const Y = new Map<number, Patch[]>(), key = (y: number) => Math.round(y / .02); let n = 0;
  for (const u of U) { let d = 0; for (let k = 0; k < 14; k++) { let need = 0; for (const p of u.p) for (const e of [-1, 0, 1]) for (const q of Y.get(key(p.y + d) + e) ?? []) { const g = q.y + LIFT - p.y - d; if (g <= LIFT - NEAR || g >= LIFT + NEAR || g <= need) continue; if (q.box[0] > p.box[2] || q.box[2] < p.box[0] || q.box[1] > p.box[3] || q.box[3] < p.box[1]) continue; if (max(abs(p.c[0] - q.c[0]), abs(p.c[1] - q.c[1]), abs(p.c[2] - q.c[2])) < .012) continue; if (over(p, q)) need = g; } if (!need) break; d += need; }
    if (d) { u.up(d); n++; } for (const p of u.p) { p.y += d; const K = key(p.y); let q = Y.get(K); if (!q) Y.set(K, q = []); q.push(p); } }
  return n;
}
const own = (b: Buf, g: Patch[]): Unit[] => g.map(p => ({ p: [p], area: p.area, up: d => { for (const v of p.v) b.p[v * 3 + 1] += d; } }));
export function layers(k: Kit): number {
  const P = k['protos'] as Map<string, { bufs: Map<string, Buf> }>, big = new Map<string, Patch[]>(); let n = 0;
  for (const [name, o] of P) { const U: Unit[] = [], all: Patch[] = []; for (const b of o.bufs.values()) if (!b.glass) { const g = patches(b, .15); U.push(...own(b, g)); all.push(...g); } n += stack(U); big.set(name, all.filter(g => g.area > 1)); }
  const U: Unit[] = []; for (const [key, b] of k['bufs'] as Map<string, Buf>) if (!b.glass && !/\|ceil|\|cap/.test(key)) U.push(...own(b, patches(b, .15)));
  for (const u of (k['uses'] as Map<string, { name: string; m: number[] }>).values()) { const g = big.get(u.name.split('@')[0]); if (!g?.length || /@(ceil|cap)/.test(u.name)) continue; for (let i = 0; i < u.m.length; i += 16) { const m = u.m, at = i; if (m[i + 5] < .98 * hypot(m[i + 4], m[i + 5], m[i + 6])) continue; const p = g.map((e): Patch => { const t: number[] = [], box: Box = [1e9, 1e9, -1e9, -1e9]; for (let q = 0; q < e.t.length; q += 2) { const x = m[at] * e.t[q] + m[at + 4] * e.y + m[at + 8] * e.t[q + 1] + m[at + 12], z = m[at + 2] * e.t[q] + m[at + 6] * e.y + m[at + 10] * e.t[q + 1] + m[at + 14]; t.push(x, z); box[0] = min(box[0], x); box[1] = min(box[1], z); box[2] = max(box[2], x); box[3] = max(box[3], z); } return { y: m[at + 5] * e.y + m[at + 13], box, area: e.area, t, full: e.full && (abs(m[at]) < 1e-3 || abs(m[at + 2]) < 1e-3), c: e.c, v: [] }; }); U.push({ p, area: max(...p.map(e => e.area)), up: d => { m[at + 13] += d; } }); } }
  return n + stack(U);
}
