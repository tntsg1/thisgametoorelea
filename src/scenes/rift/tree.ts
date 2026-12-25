// 大裂谷的区块表：四级，从整片到一百六十米一块。主线程按距离选级，Worker 按编号生成。两边用同一张表。
import type { LampSet } from '../../../contracts/world.ts';
import { COL, blend, darken, out, seeded, type Out, type Rock } from './kit.ts';
import type { Geo } from '../city/mesh.ts';
import { AB0, AB1, CITY, GATE, HALL, PAD, RIM, SCARS, TN, TW, Y0, YARD, fromAxis, tierA, tierY } from './plan.ts';
import { CROSS, HUB, ISLE, TOWERS, ending, glass, hub, isle, lift, links, span, tower } from './crown.ts';
import { BOX, DECKS, energy } from './energy.ts';
import { gate } from './gate.ts';
import { hall, pad } from './hall.ts';
import { pylons } from './pylons.ts';
import { bottom, front, jaw, shaft, slide, wall } from './rock.ts';
import { trail } from './trail.ts';
import { CELL, LIFTS, NC, ground, lower, scar, tiers } from './town.ts';

/** box：[x0,y0,z0,x1,y1,z1]；near：镜头进到这个距离就换成下一级 */
export interface Node { id: string; box: [number, number, number, number, number, number]; near: number; lod: number; kids: Node[]; gen(o: Out): void }
export interface Made { x: number; y: number; z: number; r: number; geo?: Geo; /** 透明的枝叶 */ leaf?: Geo; rock?: Rock; sh?: Shade; rs?: Rock; lamps?: Float32Array; pools?: Float32Array; /** 照亮周围的灯和会挡光的楼，在 Worker 里合成 set（tasks.ts） */ lights?: number[]; walls?: number[]; set?: LampSet; ms: number }
export const NEAR = [6500, 1250, 330];

/** 滑坡面：阶地的平均坡面往里凹一点；坡上是滑下来的楼、断板和碎块，越往下堆得越厚 */
const slip = (side: number, x: number, A: number): number => { const k = (A - tierA(1)) / TW + 1, m = scar(side, x, Math.round(k)); return (tierY(k) - 13) * m + (1 - m) * (tierY(Math.floor(k)) - 5) - 7 * m; };
function scars(o: Out, side: number, c0: number, c1: number, k0: number, k1: number) {
  for (const [s, l, h, a0, b0] of SCARS) { const x0 = l - 74, x1 = h + 74, a = a0 - 1, b = b0 + 1; if (s !== side) continue; const p = Math.max(x0, c0 * CELL), q = Math.min(x1, c1 * CELL), i = Math.max(a, k0), j = Math.min(b, k1 + 1); if (q <= p || j <= i) continue;
    slide(o, side, p, q, tierA(i), tierA(j) + (j === TN ? TW : 0), (x, A) => slip(side, x, A));
    if (!o.lod) continue; const r = seeded('滑坡', side, l), lo = tierA(a0), hi = tierA(b0) + TW, N = Math.round((h - l) * (hi - lo) / 85), m = o.m;
    for (let n = 0; n < N; n++) { const u = r(), v = r(), x = l - 40 + (h - l + 80) * u, A = lo + (hi - lo) * v ** 1.5, kind = r(), size = r(), t1 = (r() - .5) * 1.5, t2 = (r() - .5) * 1.3, yaw = r() * 6.283, tone = r(), sd = r() * 255; if (x < p || x >= q || A < tierA(i) || A >= tierA(j) || scar(side, x, Math.round((A - tierA(1)) / TW + 1)) < .5 || o.lod < 2 && (n % 3 || kind > .62)) continue;
      const c = Math.cos(yaw), e = Math.sin(yaw), cx = Math.cos(t1), sx = Math.sin(t1), cz = Math.cos(t2), sz = Math.sin(t2), Y = [sx * c - sz * cx * e, cx * cz, sx * e + sz * cx * c], L = Math.hypot(...Y), W = Y.map(k => k / L); let X = [c, 0, e]; const d = X[0] * W[0] + X[2] * W[2]; X = X.map((k, z) => k - d * W[z]); const M = Math.hypot(...X); X = X.map(k => k / M); const Z = [X[1] * W[2] - X[2] * W[1], X[2] * W[0] - X[0] * W[2], X[0] * W[1] - X[1] * W[0]];
      m.axes([x, slip(side, x, A) + .9, A * side], X, W, Z); const g = blend(COL.concrete, tone < .3 ? COL.rust : COL.sand, .12 + tone * .3, .62 + size * .3);
      if (kind < .2) { const w = 3.4 + size * 5.5, h1 = 2.6 * (1 + Math.floor(size * 3.6)); m.mat(tone < .5 ? 'slumflat' : 'flatOld', 'concrete_worn', g, { seed: sd, wear: 1, lit: 0, soot: .25 + tone * .4 }); m.box(0, -1.6, 0, w, h1, 3 + tone * 3, { top: false }); m.mat('plain', 'rubble', g, { seed: sd, wear: 1 }); m.box(0, h1 - .5, 0, w * .98, h1, 2.9 + tone * 3); }
      else if (kind < .62) { m.mat('plain', 'concrete_worn', g, { seed: sd, wear: 1, soot: .15 }); m.box(0, .1, 0, 1.6 + size * 4.6, .5, 1.2 + tone * 3, { bottom: true }); if (o.lod > 2) { m.mat('metal', 'rust', blend(COL.rust, COL.graphite, .4), { wear: 1 }); for (let k = 0; k < 3; k++) { const z = (k - 1) * .6, w = 1.4 + size * 3.6; m.bar([w - .1, .26, z], [w + .8 + tone, .3 + (tone - .4) * k * .5, z * 1.3], .05); } } }
      else { m.mat('plain', 'rubble', g, { seed: sd, wear: 1 }); m.box(0, -.4, 0, .6 + size * size * 2.8, .5 + size * 1.8, .5 + tone * 1.7); }
    } }
}
const node = (id: string, lod: number, box: Node['box'], gen: Node['gen'], kids: Node[] = []): Node => ({ id, lod, box, near: NEAR[lod] ?? 0, kids, gen });
const DEEPTOP = -200;
function build(): Node[] {
  const roots: Node[] = [];
  // 城区：两侧岩壁
  const hill = (id: string, lod: number, side: number, c0: number, c1: number, k0: number, k1: number, kids: Node[]): Node => { const a = tierA(k0) - 8, b = k1 === TN ? 1010 : tierA(k1) + TW; return node(id, lod, [c0 * CELL, tierY(k0) - 26, side > 0 ? a : -b, c1 * CELL, k1 === TN ? RIM + 20 : tierY(k1) + 40, side > 0 ? b : -a], o => { tiers(o, side, c0, c1, k0, k1); if (k1 === TN) { glass(o, side, c0, c1); if (c1 === NC) ending(o, side); } if (lod) scars(o, side, c0, c1, k0, k1); }, kids); };
  const floor = (id: string, lod: number, c0: number, c1: number, kids: Node[]): Node => node(id, lod, [c0 * CELL, -140, -330, c1 * CELL, 330, 330], o => { for (const s of [1, -1]) { ground(o, s, c0, c1); lower(o, s, c0 * CELL, c1 * CELL); const a = Math.max(AB0, c0 * CELL), b = Math.min(CITY, c1 * CELL); if (b > a) shaft(o, s, a, b); if (b > a && s > 0) bottom(o, a, b); } }, kids);
  const over = (id: string, lod: number, c0: number, c1: number, kids: Node[]): Node => node(id, lod, [c0 * CELL, Y0, -700, c1 * CELL, 740, 700], o => across(o, c0, c1), kids);
  /** 跨谷的东西按中点归到某一格；lod 3 的格子才画全细节 */
  const across = (o: Out, c0: number, c1: number) => { const on = (x: number) => x >= c0 * CELL && x < c1 * CELL; for (const s of [1, -1]) for (const x of LIFTS[s]) if (on(x)) lift(o, s, x); TOWERS.forEach((t, i) => { if (!on(t.x)) return; tower(o, i); for (const q of links(t, i)) span(o, q); }); for (const q of CROSS) if (on((q.a[0] + q.b[0]) / 2)) span(o, q); if (on(HUB.x)) hub(o); if (on(ISLE.x)) isle(o); };
  const mid: Node[] = []; for (let i = 0; i < 4; i++) { const c = i * 32; for (const s of [1, -1]) { const k2: Node[] = []; for (let j = 0; j < 4; j++) { const e = c + j * 8, k3: Node[] = []; for (let q = 0; q < 2; q++) for (const [a, b] of [[1, 6], [7, 12], [13, 18]]) k3.push(hill(`h${s}.${i}.${j}.${q}.${a}`, 3, s, e + q * 4, e + q * 4 + 4, a, b, [])); k2.push(hill(`h${s}.${i}.${j}`, 2, s, e, e + 8, 1, TN, k3)); } mid.push(hill(`h${s}.${i}`, 1, s, c, c + 32, 1, TN, k2)); }
    const f2: Node[] = []; for (let j = 0; j < 4; j++) { const e = c + j * 8; f2.push(floor(`f.${i}.${j}`, 2, e, e + 8, [0, 1].map(q => floor(`f.${i}.${j}.${q}`, 3, e + q * 4, e + q * 4 + 4, [])))); } mid.push(floor(`f.${i}`, 1, c, c + 32, f2)); mid.push(over(`s.${i}`, 1, c, c + 32, [0, 1, 2, 3].map(j => over(`s.${i}.${j}`, 2, c + j * 8, c + j * 8 + 8, [0, 1].map(q => over(`s.${i}.${j}.${q}`, 3, c + j * 8 + q * 4, c + j * 8 + q * 4 + 4, [])))))); }
  roots.push(node('city', 0, [0, DEEPTOP, -1010, CITY, RIM + 20, 1010], o => { for (const s of [1, -1]) { tiers(o, s, 0, NC, 1, TN); glass(o, s, 0, NC); ending(o, s); ground(o, s, 0, NC); lower(o, s, 0, CITY); shaft(o, s, AB0, CITY); } bottom(o, AB0, CITY); across(o, 0, NC); }, mid));
  const door = (lod: number): Node => node(`gate${lod}`, lod, [-340, YARD - 4, -LONG, 120, GATE.top + 44, LONG], o => { gate(o); jaw(o, 1); jaw(o, -1); }, lod < 3 ? [door(lod + 1)] : []), LONG = GATE.long + 60; roots.push(door(0));
  // 塬顶的合金大厅和停机坪：整件换级
  const whole = (id: string, lod: number, box: Node['box'], gen: Node['gen']): Node => node(id + lod, lod, box, gen, lod < 3 ? [whole(id, lod + 1, box, gen)] : []);
  roots.push(whole('hall', 0, [HALL[0] - 500, RIM - 40, HALL[1] - 205, HALL[0] + 500, RIM + 135, -900], hall), whole('pad', 0, [PAD[0] - 360, RIM - 4, PAD[1] - 215, PAD[0] + 440, RIM + 70, PAD[1] + 330], pad), whole('pyl', 0, [250, RIM - 6, -1130, 4850, RIM + 80, 1130], pylons));
  // 天然段和主峡谷崖面
  const cliff = (id: string, side: number, a: number, b: number, lod: number): Node => { const n = lod === 0 ? 3 : lod === 1 ? 4 : 2, kids: Node[] = []; if (lod < 3) for (let i = 0; i < n; i++) kids.push(cliff(`${id}.${i}`, side, a + (b - a) * i / n, a + (b - a) * (i + 1) / n, lod + 1)); const q = node(id, lod, bound(a, b, side), o => { wall(o, side, a, b); trail(o, side, a, b); if (a < AB1) { shaft(o, side, a, Math.min(b, AB1)); if (side > 0) bottom(o, a, Math.min(b, AB1)); } }, kids); if (lod === 2) q.near = 220; /* 一块崖面最细要十万三角，走近了才换 */ return q; };
  for (const s of [1, -1]) roots.push(cliff(`w${s}`, s, CITY - 8, 12400, 0));
  const face = (id: string, side: number, a: number, b: number, lod: number): Node => { const n = lod === 0 ? 1 : lod === 1 ? 3 : 2, kids: Node[] = []; if (lod < 3) for (let i = 0; i < n; i++) kids.push(face(`${id}.${i}`, side, a + (b - a) * i / n, a + (b - a) * (i + 1) / n, lod + 1)); return node(id, lod, [-560, 190, side > 0 ? a : -b, 260, RIM + 10, side > 0 ? b : -a], o => front(o, side, a, b), kids); };
  for (const s of [1, -1]) roots.push(face(`e${s}`, s, GATE.long - 8, 1850, 0)); return roots;
}
function bound(a: number, b: number, side: number): Node['box'] { const q: Node['box'] = [1e9, 0, 1e9, -1e9, RIM + 12, -1e9]; for (let i = 0; i <= 4; i++) for (const d of [100, 1230]) { const [x, z] = fromAxis(a + (b - a) * i / 4, d * side); q[0] = Math.min(q[0], x); q[2] = Math.min(q[2], z); q[3] = Math.max(q[3], x); q[5] = Math.max(q[5], z); } return q; }
let R: Node[] | undefined, M: Map<string, Node> | undefined;
export const roots = (): Node[] => R ??= build();
/** 能源储备剖面的五层，不在常规选级里，打开剖面时才生成 */
export const STORE: Node[] = DECKS.map((q, k) => node('store' + k, 3, [BOX[0] - 5, q.y - 8, k === 4 ? BOX[2] : q.z1 - q.d, BOX[3] + 5, k === 4 ? BOX[4] : q.y + q.h + 20, k === 4 ? BOX[5] : q.z1], o => energy(o, k)));
export const find = (id: string): Node | undefined => { if (!M) { M = new Map(); const go = (n: Node) => { M!.set(n.id, n); n.kids.forEach(go); }; roots().forEach(go); STORE.forEach(go); } return M.get(id); };
export const gap = (b: Node['box'], x: number, y: number, z: number) => Math.hypot(Math.max(b[0] - x, x - b[3], 0), Math.max(b[1] - y, y - b[4], 0), Math.max(b[2] - z, z - b[5], 0));
/** 只画进阴影的简化网格：降一级生成，岩面再往里缩一点，免得自己给自己投影 */
export interface Shade { pos: Int16Array; idx: Uint32Array | Uint16Array; sx: number; sy: number }
const join = (R: Rock[]): Rock | undefined => { if (R.length < 2) return R[0]; let v = 0, k = 0; for (const r of R) { v += r.pos.length / 3; k += r.idx.length; } const pos = new Float32Array(v * 3), nor = new Int8Array(v * 4), idx = v > 65535 ? new Uint32Array(k) : new Uint16Array(k) as unknown as Uint32Array; let a = 0, b = 0; for (const r of R) { pos.set(r.pos, a * 3); nor.set(r.nor, a * 4); for (let i = 0; i < r.idx.length; i++) idx[b + i] = r.idx[i] + a; a += r.pos.length / 3; b += r.idx.length; } return { pos, nor, idx }; };
export function make(n: Node, shade = false): Made {
  const t = performance.now(), b = n.box, x = Math.round((b[0] + b[3]) / 2), z = Math.round((b[2] + b[5]) / 2), y = Math.round((b[1] + b[4]) / 2), o = out(x, z, y, n.lod); n.gen(o); const geo = o.m.ni ? darken(o.m.done(), y, Y0, 260) : undefined; o.m.free(); let r = 0; if (geo) for (let i = 0; i < geo.pos.length; i += 4) r = Math.max(r, (geo.pos[i] / 32767 * geo.sx) ** 2 + (geo.pos[i + 1] / 32767 * geo.sy) ** 2 + (geo.pos[i + 2] / 32767 * geo.sx) ** 2); const rr = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 + 30;
  let sh: Shade | undefined, rs: Rock | undefined; if (shade && n.lod) { const q = out(x, z, y, n.lod - 1); q.inset = 2.2; n.gen(q); if (q.m.ni) { const g = q.m.done(); sh = { pos: g.pos, idx: g.idx, sx: g.sx, sy: g.sy }; } q.m.free(); rs = join(q.rock); }
  const rel = (a: number[], s: number) => a.length ? Float32Array.from(a, (v, i) => i % s === 0 ? v - x : i % s === 1 ? v - y : i % s === 2 ? v - z : v) : undefined, rock = join(o.rock);
  return { x, y, z, r: Math.max(Math.sqrt(r), rock ? rr : 0) + 1, geo, rock, sh, rs, lamps: rel(o.lamps, 4), pools: n.id.startsWith('store') ? rel(o.pools, 5) : undefined, lights: n.id.startsWith('store') || !o.lights.length ? undefined : o.lights.map((v, i) => i % 7 === 0 ? v - x : i % 7 === 1 ? v - y : i % 7 === 2 ? v - z : v), walls: o.walls.map((v, i) => i % 8 === 0 ? v - x : i % 8 === 1 ? v - z : i % 8 > 5 ? v - y : v), ms: performance.now() - t };
}
