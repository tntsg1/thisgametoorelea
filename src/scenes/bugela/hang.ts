// 布格拉底层人的住处和生意：挂在钢铁高楼外面的铁笼住舱、天桥上的摊位。都是推测；书里写的是科技很高、日子很苦（768）。
import { hash3, noise2, rng } from '../../shared/noise.ts';
import { pick, type RGB } from '../city/city.ts';
import { folk } from '../city/folk.ts';
import type { Item } from '../city/kit.ts';
import type { Mesh } from '../city/mesh.ts';
import { C as MC, mx } from '../city/pal.ts';
import type { Layer } from '../city/styles.ts';
import { GLOW, WORDS, icon, row } from './signs.ts';
import { segments, tower } from './tower.ts';

/** 一栋钢铁高楼：中心、高、半长、半宽、种子、朝向（1 或 -1，和 tower() 的 ux 一样） */
export interface Host { x: number; z: number; h: number; a: number; b: number; seed: number; turn: number }

/* ───── 楼身上已经有什么 ───── */
/** 楼的局部系里的一个盒子：s0、y0、t0、s1、y1、t1 */
export type Box = [number, number, number, number, number, number];
export const hits = (S: Box[], b: Box) => S.some(o => b[0] < o[3] && b[3] > o[0] && b[1] < o[4] && b[4] > o[1] && b[2] < o[5] && b[5] > o[2]);
const SOLIDS = new Map<number, Box[]>();
/** 那些记录很占内存，用完就丢 */
export const forget = () => SOLIDS.clear();
/** 让 tower() 在一张只记外包盒的假网格上画一遍：体量、管线、电梯井、斜撑、小屋、招牌一样不漏。要挂东西的地方不能和它们相交 */
export function solids(q: Host): Box[] {
  let o = SOLIDS.get(q.seed); if (o) return o; const out: Box[] = o = [];
  // 画的时候可能换过原点、转过向（大广告屏朝四面摆），都换回楼自己的局部系
  let ox = q.x, oz = q.z, cx = q.turn, cz = 0;
  const add = (s0: number, y0: number, t0: number, s1: number, y1: number, t1: number) => {
    const S = (s: number, t: number) => (ox + cx * s - cz * t - q.x) * q.turn, T = (s: number, t: number) => (oz + cz * s + cx * t - q.z) * q.turn, a = S(s0, t0), b = S(s1, t1), c = T(s0, t0), d = T(s1, t1);
    out.push([Math.min(a, b), y0, Math.min(c, d), Math.max(a, b), y1, Math.max(c, d)]);
  };
  const around = (p: number[][], r: number) => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const v of p) for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], v[i] - r); b[i] = Math.max(b[i], v[i] + r); } add(a[0], a[1], a[2], b[0], b[1], b[2]); };
  const none = () => { }, m = {
    aoLo: 0, frame: (x: number, _y: number, z: number, ux = 1, uz = 0) => { ox = x; oz = z; cx = ux; cz = uz; return m; }, mat: () => m, flat: none, poly: none, cap: none, wall: none, loft: none,
    box: (s: number, y0: number, t: number, a: number, y1: number, b: number) => add(s - a, y0, t - b, s + a, y1, t + b),
    bar: (p: number[], e: number[], w: number) => around([p, e], w / 2), quad: (p: number[][]) => around(p, .05), limb: (p: number[][], rad: number[]) => around(p, Math.max(...rad)),
    tube: (s: number, y0: number, t: number, r0: number, y1: number, r1: number) => { const R = Math.max(r0, r1); add(s - R, y0, t - R, s + R, y1, t + R); },
  };
  tower(q.x, q.z, q.a, q.b, q.h, q.seed, q.turn, 0).build(m as unknown as Mesh, 0, 3, () => 0); SOLIDS.set(q.seed, out); return out;
}

/* ───── 住舱怎么排 ───── */
/** 一个住舱。坐标在墙面的局部系里：u 沿墙，y 离地，往外是正。w 半宽，d 进深，g 离墙，h 高 */
interface Pod { i: number; j: number; u: number; y: number; w: number; d: number; g: number; h: number; k: number; below: boolean; above: boolean }
/** 上下摞在一起的一串：钢索吊着这一串，远处也只画这一串 */
interface Run { u: number; y0: number; y1: number; n: number; count: number; k: number }
/** 一面墙：墙面中心 (s,t)、朝外的方向、墙顶 */
interface Face { s: number; t: number; ns: number; nt: number; top: number; pods: Pod[]; runs: Run[]; ladders: [number, number, number][] }
const PITCH = 6.4, ROW = 3.7, FROM = 20, TOP = 131, LAYOUT = new Map<number, Face[]>();
const local = (f: Face, u0: number, y0: number, n0: number, u1: number, y1: number, n1: number): Box => { const s0 = f.s + u0 * f.nt + n0 * f.ns, s1 = f.s + u1 * f.nt + n1 * f.ns, t0 = f.t - u0 * f.ns + n0 * f.nt, t1 = f.t - u1 * f.ns + n1 * f.nt; return [Math.min(s0, s1), y0, Math.min(t0, t1), Math.max(s0, s1), y1, Math.max(t0, t1)]; };
/** 一栋楼想挂多少个：五栋里一栋一个不挂，三成稀稀拉拉，剩下的挂得密 */
function wanted(q: Host) { const r = rng(q.seed * 31 + 7), t = r(); return t < .2 ? 0 : t < .5 ? 22 + Math.floor(r() * 26) : 68 + Math.floor(r() * 38); }
/** 实际挂在哪儿。第一次画到这栋楼时才算 */
export function layout(q: Host): Face[] {
  const done = LAYOUT.get(q.seed); if (done) return done;
  const want = wanted(q); if (!want) { LAYOUT.set(q.seed, []); return []; }
  const S = segments(q.seed, q.a, q.b, q.h), base = S[0].y1, taken = solids(q), faces: Face[] = [], cand: { f: Face; p: Pod; v: number; box: Box }[] = [];
  for (let n = 1; n < S.length; n++) { const G = S[n];
    for (const [ns, nt] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const half = ns ? G.b : G.a, cols = Math.floor((2 * half - .8) / PITCH), lo = Math.max(G.y0 + 1.9, base + 6, FROM), hi = Math.min(G.y1 - .4, TOP); if (cols < 1 || hi - lo < 3.2) continue;
      const f: Face = { s: G.s + ns * G.a, t: G.t + nt * G.b, ns, nt, top: G.y1, pods: [], runs: [], ladders: [] }; faces.push(f);
      for (let i = 0; i < cols; i++) for (let j = Math.ceil((lo - FROM) / ROW); FROM + j * ROW + 3.2 <= hi; j++) {
        const y = FROM + j * ROW, u = (i - (cols - 1) / 2) * PITCH, k = Math.floor(hash3(q.seed * 7 + n, i * 8 + ns * 2 + nt * 3 + 11, j) * 1e6);
        const v = noise2(i * .8 + n * 5.1 + ns * 2.3 + nt * 3.7, y * .045, q.seed) + .55 * noise2(i * .27 + ns * 9 + nt * 4, y * .018 + n, q.seed + 5) + .2 * (hash3(k, 1, 2) - .5); if (v < -.14) continue;
        const w = 2.4 + hash3(k, 3, 1) * .45, d = 2.5 + hash3(k, 4, 1) * .7, g = 1 + hash3(k, 5, 1) * .35, h = 2.9 + hash3(k, 6, 1) * .25, box = local(f, u - w - .25, y - .1, g - .05, u + w + .25, y + h + .3, g + d + 1.3);
        // 天桥从前后两面墙伸进来（偏离楼中线不超过十五米），那一条让出来
        // 底下两米半是托架的地方，有招牌、别的体量挡着的也不挂
        if (box[0] < 16 && box[3] > -16 && Math.max(-box[2], box[5]) > q.b * .45 || hits(taken, box) || hits(taken, local(f, u - w + .2, y - 2.4, 1.05, u + w - .2, y - .1, g + d - .5))) continue;
        cand.push({ f, p: { i, j, u, y, w, d, g, h, k, below: false, above: false }, v, box });
      }
    } }
  cand.sort((a, b) => b.v - a.v); const used: Box[] = [];
  for (const c of cand) { if (used.length >= want) break; if (hits(used, c.box)) continue; used.push(c.box); c.f.pods.push(c.p); }
  for (const f of faces) {
    f.pods.sort((a, b) => a.i - b.i || a.j - b.j); const at = new Set(f.pods.map(p => p.i * 1000 + p.j));
    for (const p of f.pods) { p.below = at.has(p.i * 1000 + p.j - 1); p.above = at.has(p.i * 1000 + p.j + 1); const c = f.runs[f.runs.length - 1]; if (p.below && c) { c.y1 = p.y + p.h; c.n = Math.max(c.n, p.g + p.d); c.count++; } else f.runs.push({ u: p.u, y0: p.y, y1: p.y + p.h, n: p.g + p.d, count: 1, k: p.k }); }
    // 相邻两列之间的缝里架铁梯
    for (const i of new Set(f.pods.map(p => p.i))) { const two = f.pods.filter(p => p.i === i || p.i === i + 1); if (hash3(q.seed, i + f.ns * 40 + f.nt * 70, 17) > .5 || two.length < 3 || !two.some(p => p.i === i + 1)) continue;
      const u = two[0].u + PITCH / 2, y0 = Math.min(...two.map(p => p.y)) - 1, y1 = Math.max(...two.map(p => p.y + 1.2)); if (!hits(taken, local(f, u - .3, y0, 1.4, u + .3, y1, 1.7))) f.ladders.push([u, y0, y1]); }
  }
  const out = faces.filter(f => f.pods.length); LAYOUT.set(q.seed, out); SOLIDS.delete(q.seed); return out;
}

/* ───── 住舱怎么画 ───── */
const SKIN: [Layer, RGB][] = [['corrugated', mx(MC.rust, MC.graphite, .3)], ['rust', mx(MC.rust, MC.soil, .3)], ['rust', mx(MC.rust, MC.graphite, .12)], ['corrugated', mx(MC.rust, MC.hazard, .1, .84)], ['corrugated', mx(MC.vaultBlue, MC.graphite, .2)], ['corrugated', mx(MC.olive, MC.graphite, .25)], ['plaster', mx(MC.canvas, MC.graphite, .25)], ['corrugated', mx(MC.concrete, MC.canvas, .35, .86)]];
/** 小窗的灯色：多数是发黄的旧灯泡，掺一点冷白、蓝和紫红 */
const PANE: RGB[] = [GLOW[5], GLOW[5], GLOW[5], GLOW[5], GLOW[5], GLOW[4], GLOW[1], GLOW[6]];
const CLOTH: RGB[] = [mx(MC.canvas, MC.ceramic, .3), mx(MC.rust, MC.hazard, .2), mx(MC.vaultBlue, MC.ceramic, .25), mx(MC.olive, MC.canvas, .4), mx(MC.ceramic, MC.graphite, .25), mx(MC.graphite, MC.alloy, .2)];
const DARK = mx(MC.graphite, MC.asphalt, .4), IRON = mx(MC.graphite, MC.rust, .35), WATER = mx(MC.vaultBlue, MC.ceramic, .18);
/** 朝外的一片（面朝 +t） */
const front = (m: Mesh, u: number, y: number, n: number, hw: number, h: number) => m.quad([[u - hw, y, n], [u + hw, y, n], [u + hw, y + h, n], [u - hw, y + h, n]], [0, 0, 1], [[0, 0], [hw * 2, 0], [hw * 2, h], [0, h]]);
/** 一根细铁丝、钢索：朝外的一条带子，比方杆省面 */
const wire = (m: Mesh, a: number[], b: number[], w: number) => m.quad([[a[0] - w / 2, a[1], a[2]], [a[0] + w / 2, a[1], a[2]], [b[0] + w / 2, b[1], b[2]], [b[0] - w / 2, b[1], b[2]]], [0, 0, 1], [[0, 0], [w, 0], [w, 1], [0, 1]]);
/** 上下两面的薄板：雨棚、铁网地板 */
const sheet = (m: Mesh, u: number, hw: number, y0: number, n0: number, y1: number, n1: number) => { const p = [[u - hw, y0, n0], [u + hw, y0, n0], [u + hw, y1, n1], [u - hw, y1, n1]], uv = [[0, 0], [hw * 2, 0], [hw * 2, n1 - n0], [0, n1 - n0]]; m.quad(p, [0, 1, 0], uv); m.quad(p, [0, -1, 0], uv, .7); };
function pod(m: Mesh, p: Pod, lod: number) {
  const r = rng(p.k + 3), { u, y, w, h, g, d } = p, z = g + d, [layer, c] = pick(r, SKIN), lit = r() < .76, col = pick(r, PANE), wx = u + (r() - .5) * (2 * w - 2.4), glow = .3 + r() * r() * .65;
  m.mat('plain', layer, c, { seed: p.k, wear: .92, soot: .55 }); m.box(u, y, g + d / 2, w, y + h, d / 2, { bottom: true });
  if (lod > 2) { m.mat('plain', 'rust', DARK, { seed: p.k, wear: .8 }); front(m, wx, y + 1, z + .035, .92, 1.4); }
  if (lit) m.mat('seam', 'concrete', col, { lit: glow }); else m.mat('plain', 'corrugated', DARK, { seed: p.k, wear: .7 });
  front(m, wx, y + 1.12, z + .06, .76, 1.14);
  // 支撑：最底下一个坐在从墙里挑出来的钢托板上，两片三角撑板斜撑回墙面；上面的一个压一个，靠前沿两根短柱
  m.mat('plain', 'rust', IRON, { seed: 5, wear: .7 });
  if (!p.below) { m.box(u, y - .3, (z - .05) / 2, w + .08, y, (z - .05) / 2, { bottom: true }); for (const e of [-1, 1]) { const x = u + e * (w - .35), q = [[x, y - 2.5, .02], [x, y - .3, .02], [x, y - .3, z - .5], [x, y - .62, z - .5]], uv = [[0, 0], [0, 2], [2, 2], [2, 1.7]]; m.quad(q, [1, 0, 0], uv); m.quad(q, [-1, 0, 0], uv); } }
  else for (const e of [-1, 1]) front(m, u + e * (w - .25), y - .9, z - .12, .14, .9);
  if (lod < 3) return;
  m.mat('plain', 'rust', IRON, { seed: p.k & 127, wear: .8 }); front(m, wx, y + 1.66, z + .078, .78, .06); front(m, wx, y + 1.12, z + .078, .03, 1.14);
  // 铁皮雨檐和补丁
  const [l2, c2] = pick(r, SKIN); m.mat('plain', l2, c2, { seed: p.k >> 2, wear: .9, soot: .3 }); sheet(m, u, w + .14, y + h + .2, g, y + h + .04, z + .45); front(m, u + (wx > u ? -1 : 1) * (w - .75), y + .15 + r() * .7, z + .03, .6, .7 + r() * 1.2);
  // 叠着的每一个再用一根横杆拉住墙
  m.mat('plain', 'rust', IRON, { seed: 5, wear: .7 });
  m.bar([u + (p.k & 1 ? 1 : -1) * (w - .3), y + h - .35, 0], [u + (p.k & 1 ? 1 : -1) * (w - .3), y + h - .35, g], .14);
  // 铁笼阳台
  const cage = r() < .42;
  if (cage) {
    const n1 = z + 1.1, W = w - .15; m.mat('plain', 'rust', mx(IRON, MC.alloy, .25), { seed: p.k & 63, wear: .8 }); sheet(m, u, W, y + .06, z, y + .06, n1);
    for (let i = 0; i <= 7; i++) front(m, u - W + i * W / 3.5, y + .06, n1, .028, 2.35); for (const e of [1.08, 2.38]) front(m, u, y + e, n1 + .004, W + .03, .06);
    for (const e of [-1, 1]) for (const f of [1.08, 2.38]) m.quad([[u + e * W, y + f, z], [u + e * W, y + f, n1], [u + e * W, y + f + .06, n1], [u + e * W, y + f + .06, z]], [e, 0, 0], [[0, 0], [1.1, 0], [1.1, .06], [0, .06]]);
    if (r() < .55) { m.mat('plain', 'rust', r() < .75 ? WATER : mx(MC.rust, MC.canvas, .4), { seed: p.k & 31, wear: .7 }); const x = u + (r() < .5 ? -1 : 1) * (W - .5); m.tube(x, y + .08, z + .55, .34, y + 1.02, .34, 7); if (r() < .4) m.tube(x + (x < u ? .72 : -.72), y + .08, z + .55, .3, y + .86, .3, 7); }
    if (r() < .14) folk(m, u + (r() - .5) * W, y + .08, z + .55, 1.57 + (r() - .5), p.k, false);
  }
  // 晾衣绳
  if (r() < .34) {
    const n = z + (cage ? 1.17 : .5), L = w - .3; m.mat('plain', 'plaster', DARK, { wear: .5 }); front(m, u, y + 2.02, n, L, .035); if (!cage) for (const e of [-1, 1]) m.bar([u + e * L, y + 2.04, z - .05], [u + e * L, y + 2.04, n], .06);
    for (let i = 0; i < 4; i++) { if (r() < .3) continue; const x = u - L + (i + .5) * L / 2, H = .5 + r() * .8, W = .24 + r() * .28; m.mat('plain', 'plaster', pick(r, CLOTH), { seed: i * 40, wear: .7 }); front(m, x, y + 2.02 - H, n + .012, W, H); m.quad([[x - W, y + 2.02 - H, n + .008], [x + W, y + 2.02 - H, n + .008], [x + W, y + 2.02, n + .008], [x - W, y + 2.02, n + .008]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  }
  // 滴水的管子、垂下来的塑料布、屋顶的水桶、门口的灯泡
  if (r() < .3) { const x = u + (r() < .5 ? -1 : 1) * (w + .18), D = 2 + r() * 5; m.mat('plain', 'rust', mx(MC.rust, MC.alloy, .3), { wear: .9 }); front(m, x, y - D, z - .4, .06, D + h * .7); front(m, x + (x > u ? -.12 : .12), y + h * .7, z - .39, .16, .09); }
  if (r() < .12) { m.mat('plain', 'plaster', mx(pick(r, [WATER, MC.canvas, MC.alloy]), MC.graphite, .25), { seed: p.k & 15, wear: .9 }); sheet(m, u + (r() - .5) * w, w * (.3 + r() * .35), y + h + .06, z + .46, y + h - .7 - r(), z + 1.36); }
  if (!p.above && r() < .45) { m.mat('plain', 'rust', r() < .5 ? WATER : mx(MC.alloy, MC.rust, .4), { seed: p.k & 7, wear: .8 }); m.tube(u + (r() - .5) * w, y + h + .15, g + .8, .55, y + h + 1.25, .55, 8); }
  if (r() < .13) { m.mat('lamp', 'concrete', r() < .7 ? GLOW[5] : GLOW[6], { lit: .8 }); m.box(u + (r() - .5) * w, y - .28, z + .1, .12, y - .06, .12, { bottom: true }); }
}
/** 挂在这栋楼外面的住舱 */
export function pods(q: Host): Item[] {
  if (!wanted(q)) return [];
  return [{ x: q.x, z: q.z, r: Math.hypot(q.a, q.b) * 1.7, min: 0, build(m, y, lod) {
    const F = layout(q); m.frame(q.x, y, q.z, q.turn, 0); m.aoLo = .75;
    if (lod < 2) { // 远处：一串一个盒子，窗子由着色器画
      const all = F.flatMap(f => f.runs.map(c => ({ f, c }))).filter(o => o.c.count > 1).sort((a, b) => b.c.count - a.c.count).slice(0, lod < 1 ? 2 : 6);
      for (const { f, c } of all) { const back = m.sub(f.s, 0, f.t, f.nt, -f.ns), [layer, tint] = SKIN[c.k % SKIN.length]; m.mat('shack', layer, tint, { seed: c.k, wear: .85, soot: .3, lit: .7 }); m.box(c.u, c.y0, (1.15 + c.n) / 2, 2.6, c.y1, (c.n - 1.15) / 2, { bottom: true }); back(); }
      return;
    }
    for (const f of F) {
      const back = m.sub(f.s, 0, f.t, f.nt, -f.ns);
      // 每一串背后钉一张锈铁皮，遮缝挡风，远看整面墙像结了一层壳
      for (const c of f.runs) { const [layer, tint] = SKIN[c.k % 4]; m.mat('plain', layer, mx(tint, MC.graphite, .3), { seed: c.k, wear: .95, soot: .4 }); front(m, c.u + (c.k % 7 - 3) * .12, c.y0 - .9 - c.k % 3 * .5, .06 + .035 * (Math.round(c.u / (PITCH / 2)) & 3) + .015 * (Math.round(c.y0 / ROW) & 1), 3 + c.k % 4 * .14, c.y1 - c.y0 + 1.7 + c.k % 4 * .6); }
      for (const p of f.pods) pod(m, p, lod);
      // 长串底下挂一盏没罩的灯，夜里把这一片锈铁照出来
      for (const c of f.runs) if (c.count > 2) { m.mat('lamp', 'concrete', c.k % 4 ? GLOW[5] : GLOW[6], { lit: 1 }); m.box(c.u + (c.k & 1 ? 1.5 : -1.5), c.y0 - .75, c.n + .1, .16, c.y0 - .45, .16, { bottom: true }); }
      // 吊索：从高处的墙上拉到这一串的外沿，再直直垂下去
      m.mat('plain', 'rust', IRON, { seed: 9, wear: .6 });
      for (const c of f.runs) for (const e of [-1, 1]) { const x = c.u + e * 2.2, up = Math.min(c.y1 + 5.5, f.top - .3); wire(m, [x, c.y1 + .2, c.n - .2], [x, Math.max(up, c.y1 + .5), .05], .16); if (c.count > 1) wire(m, [x, c.y0, c.n - .2], [x, c.y1 + .2, c.n - .2], .13); }
      for (const [u, y0, y1] of f.ladders) { for (const e of [-.25, .25]) front(m, u + e, y0, 1.55, .04, y1 - y0); if (lod > 2) for (let y = y0 + .3; y < y1; y += .6) front(m, u, y, 1.54, .25, .05); }
      if (lod > 2) { // 乱接的电线：舱和舱之间随手一拉，中间垂下来
        const r = rng(q.seed * 5 + Math.round(f.s * 3 + f.t)), P = f.pods; m.mat('plain', 'plaster', DARK, { wear: .5 });
        for (let i = 0; i < P.length / 7; i++) { const a = pick(r, P), b = pick(r, P); if (a === b || Math.hypot(a.u - b.u, a.y - b.y) > 16) continue; const A = [a.u + (r() - .5) * 3, a.y + 2.6, a.g + a.d + .06], B = [b.u + (r() - .5) * 3, b.y + .5 + r() * 2, b.g + b.d + .06], M = [(A[0] + B[0]) / 2, Math.min(A[1], B[1]) - .5 - r() * 1.4, Math.max(A[2], B[2]) + .2]; wire(m, A, M, .05); wire(m, M, B, .05); }
      }
      back();
    }
  } }];
}

/* ───── 天桥上的摊位 ───── */
/** 一个摊子，面宽七米。前沿（柜台）在 t0，往 d 那边进深三米四；kind 0 旧义体、1 枪、2 合成营养膏、3 按桶卖的水 */
function booth(m: Mesh, s: number, y: number, t0: number, d: number, kind: number, seed: number, lod: number) {
  const r = rng(seed), T = (v: number) => t0 + d * v;
  m.mat('plain', 'rust', IRON, { seed: 3, wear: .7 }); for (const e of [-3.2, 3.2]) for (const f of [.1, 3.2]) m.box(s + e, y, T(f), .08, y + 2.55, .08);
  const tin = pick(r, [mx(MC.rust, MC.hazard, .2), mx(MC.rust, MC.graphite, .2), mx(MC.vaultBlue, MC.graphite, .3), mx(MC.olive, MC.graphite, .3)]);
  m.mat('plain', 'corrugated', tin, { seed, wear: .85, soot: .3 }); m.box(s, y + 2.55, T(1.55), 3.45, y + 2.7, 2.05, { bottom: true });
  m.mat('plain', 'corrugated', mx(MC.alloy, MC.graphite, .55), { seed: seed + 1, wear: .9 }); m.box(s + (r() - .5), y, T(3.3), 2.5 + r() * .6, y + 2.3, .07);
  m.mat('plain', 'rust', mx(MC.canvas, MC.graphite, .45), { seed: seed + 2, wear: .8 }); m.box(s - .4, y, T(.55), 2.3, y + 1.02, .38);
  m.mat('lamp', 'concrete', kind === 3 || kind === 0 ? GLOW[4] : GLOW[5], { lit: .9 }); m.box(s, y + 2.4, T(.7), .7, y + 2.52, .1, { bottom: true });
  // 招牌挂在棚顶朝外的一边：字或图标
  const back = m.sub(s, 0, T(3.66), d, 0), col = pick(r, [GLOW[0], GLOW[1], GLOW[6], GLOW[5], GLOW[4]]);
  if (kind < 2 && r() < .55) icon(m, kind, 0, y + 3.55, 0, 1.5, col, .8, seed & 255, lod > 2 ? lod : 1); else row(m, 0, y + 2.75, 0, pick(r, WORDS), .78, col, .8, seed & 255, lod > 2 ? lod : 1);
  back();
  if (lod < 3) return;
  if (kind === 0) { // 墙上挂着拆下来的手臂和腿
    for (let i = 0; i < 6; i++) { const x = s - 2.4 + i * .95, Y = y + 2.15, L = .42 + r() * .16; m.mat('metal', 'rust', mx(MC.alloy, r() < .5 ? MC.ceramic : MC.graphite, .4), { seed: i, wear: .6 }); m.bar([x, Y, T(3.18)], [x + (r() - .5) * .35, Y - L, T(3.05)], .13); m.bar([x + (r() - .5) * .35, Y - L, T(3.05)], [x + (r() - .5) * .3, Y - L * 2.1, T(2.98)], .1); if (i % 3 === 1) { m.mat('seam', 'concrete', GLOW[0], { lit: .5 }); m.box(x, Y - L - .06, T(2.95), .05, Y - L + .06, .03, { bottom: true }); } }
    m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .2), { seed: 8, wear: .6 }); for (let i = 0; i < 4; i++) m.box(s - 2 + i * 1.1, y + 1.02, T(.55), .3, y + 1.14 + r() * .18, .2);
  } else if (kind === 1) { // 枪架
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const x = s - 2.1 + i * 1.4, Y = y + .85 + j * .52; m.mat('metal', 'rust', DARK, { seed: i + j * 4, wear: .5 }); m.box(x, Y, T(3.14), .56, Y + .09, .05, { bottom: true }); m.box(x - .34, Y - .17, T(3.14), .08, Y, .04); m.mat('plain', 'bark', mx(MC.rust, MC.canvas, .3), { seed: i, wear: .7 }); m.box(x + .46, Y - .08, T(3.14), .16, Y + .12, .05, { bottom: true }); }
    m.mat('plain', 'rust', mx(MC.olive, MC.graphite, .3), { wear: .8 }); for (let i = 0; i < 3; i++) m.box(s + 2.6, y + i * .32, T(1.6), .5, y + .3 + i * .32, .3);
  } else if (kind === 2) { // 一层层的营养膏罐子
    m.mat('plain', 'rust', IRON, { wear: .7 }); for (const Y of [1.0, 1.62]) m.box(s, y + Y, T(3.02), 2.6, y + Y + .06, .24, { bottom: true });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { m.mat('plain', 'plaster', pick(r, [mx(MC.olive, MC.straw, .5), mx(MC.hazard, MC.canvas, .5), mx(MC.ceramic, MC.olive, .35)]), { seed: i + j * 9, wear: .5 }); m.tube(s - 2.32 + i * .58, y + 1.06 + j * .62, T(3.0), .17, y + 1.44 + j * .62, .17, 6); }
    for (let i = 0; i < 5; i++) { m.mat('plain', 'plaster', mx(MC.olive, MC.straw, .55), { seed: i, wear: .4 }); m.tube(s - 2.2 + i * .72, y + 1.02, T(.55), .14, y + 1.3, .14, 6); }
  } else { // 水：蓝桶摞两层，一根胶管接到柜台上
    for (let j = 0; j < 2; j++) for (let i = 0; i < 6 - j * 2; i++) { m.mat('plain', 'corrugated', i % 4 === 3 ? mx(WATER, MC.graphite, .35) : WATER, { seed: i + j * 6, wear: .7 }); const x = s - 2.5 + i * .98 + j * .98; m.tube(x, y + j * 1.02, T(2.55), .45, y + j * 1.02 + 1, .45, 9); m.mat('plain', 'rust', IRON, { wear: .7 }); m.tube(x, y + j * 1.02 + .3, T(2.55), .47, y + j * 1.02 + .38, .47, 9, false); }
    m.mat('plain', 'corrugated', WATER, { seed: 4, wear: .5 }); for (let i = 0; i < 3; i++) m.tube(s - 1.8 + i * .7, y + 1.02, T(.55), .24, y + 1.55, .24, 8);
    m.mat('plain', 'plaster', DARK, { wear: .6 }); m.limb([[s + 2.4, y + 1.6, T(2.4)], [s + 1.8, y + .7, T(1.4)], [s + .9, y + 1.12, T(.6)]], [.05, .05, .05], 5);
  }
  const vx = s + 1.2 + r() * 1.2; folk(m, vx, y, T(1.45 + r() * .4), -d * 1.571 + (r() - .5) * .6, seed + 1, false);
  if (r() < .5) folk(m, s - 1.5 + r() * 2, y, T(-.6), d * 1.571 + (r() - .5) * .8, seed + 2, false, { pack: r() < .5 });
}
/** 全部天桥。场地对每座桥都调一次 stalls()，画的时候已经记全了：同一对楼之间的另一座桥要是从台面里穿过去，这座桥就不摆摊 */
const BRIDGES = new Map<number, [number, number, number, number, number, number]>();
function crossed(seed: number, half: number, y0: number, y1: number, reach: number) {
  const g = BRIDGES.get(seed)!, L = Math.hypot(g[2] - g[0], g[3] - g[1]), ux = (g[2] - g[0]) / L, uz = (g[3] - g[1]) / L, cx = (g[0] + g[2]) / 2, cz = (g[1] + g[3]) / 2;
  return [...BRIDGES].some(([k, o]) => { if (k === seed || o[4] - 2 > y1 || o[4] + 5.7 < y0 || Math.abs(o[0] - g[0]) > 60 || Math.abs(o[1] - g[1]) > 160) return false; for (let i = 0; i <= 40; i++) { const x = o[0] + (o[2] - o[0]) * i / 40 - cx, z = o[1] + (o[3] - o[1]) * i / 40 - cz; if (Math.abs(x * ux + z * uz) < half + 1 && Math.abs(-x * uz + z * ux) < reach + o[5] + .9) return true; } return false; });
}
/** 天桥上的摊位。参数和 bridge() 完全一样：两端、桥面高、半宽、种子 */
export function stalls(x0: number, z0: number, x1: number, z1: number, h: number, w: number, seed: number): Item[] {
  const L = Math.hypot(x1 - x0, z1 - z0), k = Math.floor(seed), n = Math.min(4, Math.floor((L - 56) / 7.6));
  BRIDGES.set(seed, [x0, z0, x1, z1, h, w]);
  // 三座桥里挑不到一座；太低的会撞上旧楼，太高的归公司的人
  if (h < 42 || h > 132 || n < 2 || hash3(k, 7, 3) > .36) return [];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ux = (x1 - x0) / L, uz = (z1 - z0) / L, roof = hash3(k, 3, 9) < .2, half = n * 3.8 + .6, kind0 = Math.floor(hash3(k, 5, 2) * 4);
  return [{ x: cx, z: cz, r: L / 2 + 8, min: 1, hi: h + 8, build(m, y, lod) {
    if (crossed(seed, half, roof ? h + 2 : h - 5, roof ? h + 10 : h + 6, roof ? w + 1.8 : w + 6.2)) return;
    m.frame(cx, y, cz, ux, uz); m.aoLo = .75; const r = rng(k + 41), plate = mx(MC.rust, MC.graphite, .45);
    // 台面：桥两侧各一条，或者整个架在桥顶上
    const decks: [number, number, number][] = roof ? [[h + 5.65, -(w + 1.7), w + 1.7]] : [[h - .05, w + .85, w + 6.1], [h - .05, -(w + 6.1), -(w + .85)]];
    for (const [Y, a, b] of decks) { m.mat('plain', 'corrugated', plate, { seed: k & 255, wear: .85, soot: .3 }); m.box(0, Y - .3, (a + b) / 2, half, Y, (b - a) / 2, { bottom: true }); }
    if (lod < 2) { // 远处：每条台面上一串棚顶
      for (const [Y, a, b] of decks) for (let i = 0; i < 2; i++) { m.mat('shack', 'corrugated', i ? mx(MC.rust, MC.hazard, .15) : mx(MC.vaultBlue, MC.graphite, .3), { seed: k + i, wear: .8, lit: .9 }); m.box((i - .5) * half, Y, roof ? -w + .2 : (a + b) / 2 + Math.sign(a) * .8, half * .46, Y + 2.7, 1.8, { bottom: true }); }
      return;
    }
    // 托梁和斜拉索
    m.mat('plain', 'rust', IRON, { seed: 6, wear: .7 });
    for (let i = 0, N = Math.ceil(half * 2 / 7.6); i <= N; i++) { const s = -half + .2 + (half * 2 - .4) * i / N;
      if (roof) { m.bar([s, h + 5.4, -(w + 1.6)], [s, h + 5.4, w + 1.6], .35); for (const d of [-1, 1]) m.bar([s, h + 2.6, d * (w + .5)], [s, h + 5.4, d * (w + 1.5)], .22); }
      else { m.bar([s, h - .5, -(w + 6)], [s, h - .5, w + 6], .4); for (const d of [-1, 1]) m.bar([s, h - .3, d * (w + 5.9)], [s, h + 5.4, d * (w + .55)], .12); } }
    // 外沿栏杆
    if (lod > 2) for (const [Y, a, b] of decks) for (const e of roof ? [a, b] : [a > 0 ? b : a]) { const t = e - Math.sign(e) * .08; for (const v of [.55, 1.05]) m.bar([-half, Y + v, t], [half, Y + v, t], .07); for (let s = -half; s <= half + .1; s += 2.4) m.quad([[s - .05, Y, t], [s + .05, Y, t], [s + .05, Y + 1.05, t], [s - .05, Y + 1.05, t]], [0, 0, Math.sign(e)], [[0, 0], [.1, 0], [.1, 1], [0, 1]]); }
    // 摊子
    let j = kind0;
    for (const d of roof ? [-1] : [1, -1]) for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 7.6; if (r() < (roof ? .14 : .36)) continue; booth(m, s, roof ? h + 5.65 : h - .05, roof ? -w + 1.8 : d * (w + 2.4), d, j++ % 4, k + i * 17 + d * 5 + 100, lod); }
    // 过道里的人和搁着的水桶
    if (lod > 2) for (let i = 0; i < 2; i++) { const d = roof ? 1 : i ? -1 : 1, t = roof ? w * .8 : d * (w + 1.5), s = (r() - .5) * 1.7 * half; folk(m, s, roof ? h + 5.65 : h - .05, t, r() < .5 ? 0 : 3.14, k + i + 9, false, { pack: r() < .6 }); m.mat('plain', 'corrugated', WATER, { seed: i, wear: .8 }); m.tube(s + 1, roof ? h + 5.65 : h - .05, t, .3, (roof ? h + 5.65 : h - .05) + .8, .3, 7); }
    // 台面底下吊的灯，抬头看得见
    for (const [Y, a, b] of decks) for (const s of [-half * .5, half * .5]) { m.mat('lamp', 'concrete', s > 0 ? GLOW[6] : GLOW[5], { lit: .9 }); m.box(s, Y - (roof ? .48 : .66), roof ? w + 1 : (a + b) / 2, .6, Y - (roof ? .34 : .52), .12, { bottom: true }); }
    if (roof) { m.mat('plain', 'rust', IRON, { wear: .7 }); for (const e of [-.3, .3]) m.bar([half - 1.2 + e, h + 1, w + .3], [half - 1.2 + e, h + 6.8, w + .3], .09); for (let v = h + 1.3; v < h + 5.6; v += .45) m.box(half - 1.2, v, w + .3, .3, v + .06, .03, { bottom: true }); }
  } }];
}
