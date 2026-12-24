// 越界清单：有些地点的东西摆到了自己边线外面（出城的高压线、路边的窝棚、城外圈的楼）。
// 图块按边线挑地点，光看边线会把这些东西漏掉，所以把边线 60 米以外还占着的格子记在 reach.json 里，挑地点时一起看。
// 清单由 node tools/reach.mjs 重写，tests/scenes/sites.test.ts 检查它有没有过期。
import type { Box } from './poly.ts';
import type { Place } from './kit.ts';
import list from './reach.json' with { type: 'json' };

export const CELL = 256, EDGE = 60;
/** 每个地点一串格子：行号 j，后面是这一行里连续的列段 [起, 止]，含两端 */
type Runs = [number, number, number][]; const LIST = list as unknown as Record<string, Record<string, Runs>>;
/** 图块 b 里有没有地点 id 摆在边线外面的东西 */
export const reaches = (site: string, id: string, b: Box, m = 0): boolean => { const q = LIST[site]?.[id]; if (!q) return false; const i0 = Math.floor((b.x0 - m) / CELL), i1 = Math.ceil((b.x1 + m) / CELL) - 1, j0 = Math.floor((b.z0 - m) / CELL), j1 = Math.ceil((b.z1 + m) / CELL) - 1; for (const [j, a, c] of q) if (j >= j0 && j <= j1 && a <= i1 && c >= i0) return true; return false; };

/** 把一个地点所有章节排一遍，找出边线外面占着的格子 */
export function measure(p: Place): Runs {
  const hit = new Map<number, Set<number>>(), out = (x: number, z: number) => Math.max(p.b.x0 - x, x - p.b.x1, p.b.z0 - z, z - p.b.z1) > EDGE, mark = (x: number, z: number) => { if (!out(x, z)) return; const j = Math.floor(z / CELL), i = Math.floor(x / CELL); let s = hit.get(j); if (!s) hit.set(j, s = new Set()); s.add(i); };
  for (const c of [0, ...p.changesAt]) { const e = p.era(c); for (const o of e.items) mark(o.x, o.z); for (const o of e.blds) mark(o.x, o.z);
    for (const s of e.streets) for (let k = 1; k < s.p.length; k++) { const a = s.p[k - 1], q = s.p[k], n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 60)); for (let t = 0; t <= n; t++) mark(a[0] + (q[0] - a[0]) * t / n, a[1] + (q[1] - a[1]) * t / n); }
    for (const a of e.areas) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of a.p) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } if (!out(x0, z0) && !out(x1, z1) && !out(x0, z1) && !out(x1, z0)) continue; for (const [x, z] of a.p) mark(x, z); } }
  return [...hit].sort((a, b) => a[0] - b[0]).flatMap(([j, s]) => { const v = [...s].sort((a, b) => a - b), r: Runs = []; for (const i of v) { const l = r[r.length - 1]; if (l && i === l[2] + 1) l[2] = i; else r.push([j, i, i]); } return r; });
}
