// 大裂谷的区块表：四级，从整片到一百六十米一块。主线程按距离选级，Worker 按编号生成。两边用同一张表。
import { darken, out, type Out, type Rock } from './kit.ts';
import type { Geo } from '../city/mesh.ts';
import { AB0, AB1, CITY, GATE, RIM, TN, TW, Y0, YARD, fromAxis, tierA, tierY } from './plan.ts';
import { CROSS, HUB, ISLE, TOWERS, ending, glass, hub, isle, lift, links, span, tower } from './crown.ts';
import { gate } from './gate.ts';
import { front, jaw, shaft, slide, wall } from './rock.ts';
import { CELL, LIFTS, NC, ground, lower, scar, tiers } from './town.ts';

/** box：[x0,y0,z0,x1,y1,z1]；near：镜头进到这个距离就换成下一级 */
export interface Node { id: string; box: [number, number, number, number, number, number]; near: number; lod: number; kids: Node[]; gen(o: Out): void }
export interface Made { x: number; y: number; z: number; r: number; geo?: Geo; rock: Rock[]; lamps?: Float32Array; pools?: Float32Array; ms: number }
export const NEAR = [6500, 1500, 420];

/** 滑坡面：阶地的平均坡面往里凹一点 */
function scars(o: Out, side: number, c0: number, c1: number, k0: number, k1: number) {
  for (const [s, x0, x1, a, b] of [[1, 3280, 3580, 3, 14], [-1, 4460, 4720, 6, 18], [1, 1280, 1400, 10, 17]] as const) { if (s !== side) continue; const p = Math.max(x0, c0 * CELL), q = Math.min(x1, c1 * CELL), i = Math.max(a, k0), j = Math.min(b, k1 + 1); if (q <= p || j <= i) continue;
    slide(o, side, p, q, tierA(i), tierA(j) + (j === TN ? TW : 0), (x, A) => { const k = (A - tierA(1)) / TW + 1, f = k - Math.floor(k), y = tierY(k) - 26 * .5, m = scar(side, x, Math.round(k)); return y * m + (1 - m) * (tierY(Math.floor(k)) - 5) - 7 * m + (f - f); }); }
}
const node = (id: string, lod: number, box: Node['box'], gen: Node['gen'], kids: Node[] = []): Node => ({ id, lod, box, near: NEAR[lod] ?? 0, kids, gen });
const DEEPTOP = -200;
function build(): Node[] {
  const roots: Node[] = [];
  // 城区：两侧岩壁
  const hill = (id: string, lod: number, side: number, c0: number, c1: number, k0: number, k1: number, kids: Node[]): Node => { const a = tierA(k0) - 8, b = k1 === TN ? 1010 : tierA(k1) + TW; return node(id, lod, [c0 * CELL, tierY(k0) - 26, side > 0 ? a : -b, c1 * CELL, k1 === TN ? RIM + 20 : tierY(k1) + 40, side > 0 ? b : -a], o => { tiers(o, side, c0, c1, k0, k1); if (k1 === TN) { glass(o, side, c0, c1); if (c1 === NC) ending(o, side); } if (lod) scars(o, side, c0, c1, k0, k1); }, kids); };
  const floor = (id: string, lod: number, c0: number, c1: number, kids: Node[]): Node => node(id, lod, [c0 * CELL, -140, -330, c1 * CELL, 330, 330], o => { for (const s of [1, -1]) { ground(o, s, c0, c1); lower(o, s, c0 * CELL, c1 * CELL); const a = Math.max(AB0, c0 * CELL), b = Math.min(CITY, c1 * CELL); if (b > a) shaft(o, s, a, b); } }, kids);
  const over = (id: string, lod: number, c0: number, c1: number, kids: Node[]): Node => node(id, lod, [c0 * CELL, Y0, -700, c1 * CELL, 740, 700], o => across(o, c0, c1), kids);
  /** 跨谷的东西按中点归到某一格；lod 3 的格子才画全细节 */
  const across = (o: Out, c0: number, c1: number) => { const on = (x: number) => x >= c0 * CELL && x < c1 * CELL; for (const s of [1, -1]) for (const x of LIFTS[s]) if (on(x)) lift(o, s, x); TOWERS.forEach((t, i) => { if (!on(t.x)) return; tower(o, i); for (const q of links(t, i)) span(o, q); }); for (const q of CROSS) if (on((q.a[0] + q.b[0]) / 2)) span(o, q); if (on(HUB.x)) hub(o); if (on(ISLE.x)) isle(o); };
  const mid: Node[] = []; for (let i = 0; i < 4; i++) { const c = i * 32; for (const s of [1, -1]) { const k2: Node[] = []; for (let j = 0; j < 4; j++) { const e = c + j * 8, k3: Node[] = []; for (let q = 0; q < 2; q++) for (const [a, b] of [[1, 6], [7, 12], [13, 18]]) k3.push(hill(`h${s}.${i}.${j}.${q}.${a}`, 3, s, e + q * 4, e + q * 4 + 4, a, b, [])); k2.push(hill(`h${s}.${i}.${j}`, 2, s, e, e + 8, 1, TN, k3)); } mid.push(hill(`h${s}.${i}`, 1, s, c, c + 32, 1, TN, k2)); }
    const f2: Node[] = []; for (let j = 0; j < 4; j++) { const e = c + j * 8; f2.push(floor(`f.${i}.${j}`, 2, e, e + 8, [0, 1].map(q => floor(`f.${i}.${j}.${q}`, 3, e + q * 4, e + q * 4 + 4, [])))); } mid.push(floor(`f.${i}`, 1, c, c + 32, f2)); mid.push(over(`s.${i}`, 1, c, c + 32, [0, 1, 2, 3].map(j => over(`s.${i}.${j}`, 2, c + j * 8, c + j * 8 + 8, [0, 1].map(q => over(`s.${i}.${j}.${q}`, 3, c + j * 8 + q * 4, c + j * 8 + q * 4 + 4, [])))))); }
  roots.push(node('city', 0, [0, DEEPTOP, -1010, CITY, RIM + 20, 1010], o => { for (const s of [1, -1]) { tiers(o, s, 0, NC, 1, TN); glass(o, s, 0, NC); ending(o, s); ground(o, s, 0, NC); lower(o, s, 0, CITY); shaft(o, s, AB0, CITY); } across(o, 0, NC); }, mid));
  const door = (lod: number): Node => node(`gate${lod}`, lod, [-340, YARD - 4, -LONG, 120, GATE.top + 44, LONG], o => { gate(o); jaw(o, 1); jaw(o, -1); }, lod < 3 ? [door(lod + 1)] : []), LONG = GATE.long + 60; roots.push(door(0));
  // 天然段和主峡谷崖面
  const cliff = (id: string, side: number, a: number, b: number, lod: number): Node => { const n = lod === 0 ? 3 : lod === 1 ? 4 : 2, kids: Node[] = []; if (lod < 3) for (let i = 0; i < n; i++) kids.push(cliff(`${id}.${i}`, side, a + (b - a) * i / n, a + (b - a) * (i + 1) / n, lod + 1)); return node(id, lod, bound(a, b, side), o => { wall(o, side, a, b); if (a < AB1) shaft(o, side, a, Math.min(b, AB1)); }, kids); };
  for (const s of [1, -1]) roots.push(cliff(`w${s}`, s, CITY - 8, 12400, 0));
  const face = (id: string, side: number, a: number, b: number, lod: number): Node => { const n = lod === 0 ? 1 : lod === 1 ? 3 : 2, kids: Node[] = []; if (lod < 3) for (let i = 0; i < n; i++) kids.push(face(`${id}.${i}`, side, a + (b - a) * i / n, a + (b - a) * (i + 1) / n, lod + 1)); return node(id, lod, [-560, 190, side > 0 ? a : -b, 260, RIM + 10, side > 0 ? b : -a], o => front(o, side, a, b), kids); };
  for (const s of [1, -1]) roots.push(face(`e${s}`, s, GATE.long - 8, 1850, 0)); return roots;
}
function bound(a: number, b: number, side: number): Node['box'] { const q: Node['box'] = [1e9, 0, 1e9, -1e9, RIM + 12, -1e9]; for (let i = 0; i <= 4; i++) for (const d of [100, 1230]) { const [x, z] = fromAxis(a + (b - a) * i / 4, d * side); q[0] = Math.min(q[0], x); q[2] = Math.min(q[2], z); q[3] = Math.max(q[3], x); q[5] = Math.max(q[5], z); } return q; }
let R: Node[] | undefined, M: Map<string, Node> | undefined;
export const roots = (): Node[] => R ??= build();
export const find = (id: string): Node | undefined => { if (!M) { M = new Map(); const go = (n: Node) => { M!.set(n.id, n); n.kids.forEach(go); }; roots().forEach(go); } return M.get(id); };
export const gap = (b: Node['box'], x: number, y: number, z: number) => Math.hypot(Math.max(b[0] - x, x - b[3], 0), Math.max(b[1] - y, y - b[4], 0), Math.max(b[2] - z, z - b[5], 0));
export function make(n: Node): Made { const t = performance.now(), b = n.box, x = Math.round((b[0] + b[3]) / 2), z = Math.round((b[2] + b[5]) / 2), y = Math.round((b[1] + b[4]) / 2), o = out(x, z, y, n.lod); n.gen(o); const geo = o.m.ni ? darken(o.m.done(), y, Y0, 260) : undefined; o.m.free(); let r = 0; if (geo) for (let i = 0; i < geo.pos.length; i += 4) r = Math.max(r, (geo.pos[i] / 32767 * geo.sx) ** 2 + (geo.pos[i + 1] / 32767 * geo.sy) ** 2 + (geo.pos[i + 2] / 32767 * geo.sx) ** 2); const rr = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 + 30;
  return { x, y, z, r: Math.max(Math.sqrt(r), o.rock.length ? rr : 0) + 1, geo, rock: o.rock, lamps: o.lamps.length ? Float32Array.from(o.lamps, (v, i) => i % 4 === 0 ? v - x : i % 4 === 1 ? v - y : i % 4 === 2 ? v - z : v) : undefined, pools: o.pools.length ? Float32Array.from(o.pools, (v, i) => i % 5 === 0 ? v - x : i % 5 === 1 ? v - y : i % 5 === 2 ? v - z : v) : undefined, ms: performance.now() - t }; }
