// 云上天街和轨道（推测）：两段弯弯的长廊，各把五座巨碑串起来，绕着致远号但不闭合。
// 天街离地 912 米，宽 80 米，分三层：上面是花园，中间是步行街，底下走小车和行李。轨道离地 300 米，四条，从碑的下洞里穿过去，洞里就是车站。
// 两层桥面都用缆索吊在碑身上，和现在的斜拉桥是一个道理：现在的斜拉桥一跨已经超过 1100 米，两百年后换成更轻的缆，最长一跨 1470 米。
import { DECK, RAIL_Y, SKY, SKY_Y, type Sky } from '../plan.ts';
import { place, type Place as PlaceT } from '../../../kit.ts';
import { tree } from '../../../roads.ts';
import { coach, half, stele } from './stele.ts';
import { HOLO } from '../towers.ts';
import { COOL, HUE, MC, PAVE, Site, WARM, beacon, glow, guest, lit, metal, mix, mx, oval, plate, rng, seam, slab, use, off, type Mesh, type P, type Pen, type RGB } from './lib.ts';

const STEP = 4 /* 每一截几个点，80 米 */, W = 40, LEAF: RGB[] = [mx(MC.olive, MC.alloy, 0, 1.03), mx(MC.olive, MC.alloy, 0, 1.2), mx(MC.olive, MC.straw, .22, 1.05)];
/** 中线上第 i 个点的法向（朝右手边） */
const normal = (p: P[], i: number): P => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; };
/** 一截桥面：几个断面，局部坐标。at(j, t, y) 是第 j 个断面上横向 t、高 y 的点 */
class Bay {
  readonly n: number; private c: { s: number; t: number; ns: number; nt: number; d: number }[] = [];
  constructor(sky: Sky, i0: number, i1: number, x: number, z: number, a: number, skip = 1) { const c = Math.cos(a), d = Math.sin(a); let L = 0, q: P | undefined; for (let i = i0; i <= i1; i += skip) { const p = sky.p[i], n = normal(sky.p, i), dx = p[0] - x, dz = p[1] - z; if (q) L += Math.hypot(p[0] - q[0], p[1] - q[1]); q = p; this.c.push({ s: dx * c + dz * d, t: -dx * d + dz * c, ns: n[0] * c + n[1] * d, nt: -n[0] * d + n[1] * c, d: L }); } this.n = this.c.length; }
  at(j: number, t: number, y: number): number[] { const q = this.c[j]; return [q.s + q.ns * t, y, q.t + q.nt * t]; }
  /** 断面之间按比例取 */
  mid(k: number, t: number, y: number): number[] { const f = Math.max(0, Math.min(this.n - 1.0001, k * (this.n - 1))), j = Math.floor(f), a = this.at(j, t, y), b = this.at(j + 1, t, y); return a.map((v, i) => mix(v, b[i], f - j)); }
  /** 沿桥面拉出去的一条面，断面上从 (t0,y0) 到 (t1,y1)；nt、ny 是法线在断面里的方向 */
  run(m: Mesh, t0: number, y0: number, t1: number, y1: number, nt: number, ny: number, v0 = 0) { const w = Math.hypot(t1 - t0, y1 - y0); for (let j = 0; j + 1 < this.n; j++) { const q = this.c[j], u = this.c[j].d, v = this.c[j + 1].d; m.quad([this.at(j, t0, y0), this.at(j + 1, t0, y0), this.at(j + 1, t1, y1), this.at(j, t1, y1)], [q.ns * nt, ny, q.nt * nt], Math.abs(ny) > .7 ? [[u, t0], [v, t0], [v, t1], [u, t1]] : [[u, v0], [v, v0], [v, v0 + w], [u, v0 + w]]); } }
  /** 左右对称各一条 */
  both(m: Mesh, t0: number, y0: number, t1: number, y1: number, nt: number, ny: number, v0 = 0) { for (const e of [-1, 1]) this.run(m, e * t0, y0, e * t1, y1, e * nt, ny, v0); }
  dir(j: number): [number, number] { const q = this.c[j]; return [q.nt, -q.ns]; }
}
/** 花园层的一截：中间是步道，两边草坡和树，上面一排白色拱肋，拱肋之间是防风的细网格 */
function garden(p: Pen, b: Bay, seed: number) {
  const m = p.m, { lod } = p, near = lod > 1, Y = SKY_Y + .35, r = rng(seed * 13 + 5); m.mat('pave', 'concrete', PAVE, { wear: .04 }); b.run(m, -W, Y, W, Y, 0, 1); if (lod < 2) { seam(m, .7, true, WARM); b.both(m, lod ? 7 : 4, Y + .2, lod ? 8.6 : 11, Y + .2, 0, 1); } if (!lod) return;
  m.mat('crown', 'grass', LEAF[1], { seed }); for (const e of [-1, 1]) { b.run(m, e * 9, Y + .1, e * 14, Y + 1.3, -e * .3, .95); b.run(m, e * 14, Y + 1.3, e * 29, Y + 1.5, 0, 1); b.run(m, e * 29, Y + 1.5, e * 31, Y + .1, e * .6, .8); }
  const n = near ? 16 : 7; for (let i = 0; i < n; i++) { const e = i % 2 ? 1 : -1, q = b.mid((i + .2 + r() * .6) / n, e * (13 + r() * 14), Y + 1.1), h = 6.5 + r() * 6; if (lod > 2) { p.f(); const [x, z] = p.w(q[0], q[2]); tree(p.m, p.lf, x, p.y + q[1], z, h, rng(seed * 7 + i), 2); p.f(); } else { m.mat('crown', 'grass', LEAF[i % 3], { seed: i }); m.tube(q[0], q[1] + h * .2, q[2], h * .3, q[1] + h, h * .12, 5); } }
  const ribs = near ? 8 : 4, K = near ? 12 : 6; plate(m, HUE.white, 3); const arch = (k: number, i: number) => { const w = Math.PI * i / K; return b.mid(k, Math.cos(w) * 35, Y + Math.sin(w) * 19); }; for (let g = 0; g < ribs; g++) for (let i = 0; i < K; i++) m.bar(arch((g + .5) / ribs, i), arch((g + .5) / ribs, i + 1), near ? .55 : .9); if (near) for (let i = 2; i < K - 1; i += 2) for (let g = 0; g < 4; g++) m.bar(arch(g / 4, i), arch((g + 1) / 4, i), .22);
  use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); b.both(m, W - .5, Y, W - .5, Y + 1.4, 1, 0, .8); seam(m, .8); b.both(m, 8.7, Y + .06, 9, Y + .06, 0, 1); seam(m, .8, true, COOL); { const g = Math.PI / 2 - .32; b.both(m, Math.cos(g) * 34.6, Y + Math.sin(g) * 18.6, Math.cos(g) * 34.6 - (near ? .5 : 1.4), Y + Math.sin(g) * 18.75, 0, -1); } if (near) for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { const q = b.mid((i + .5) / 5, e * 9.7, Y), [ux, uz] = b.dir(0), back = m.sub(q[0], q[1], q[2], ux, uz); metal(m, HUE.lead, 2); m.box(0, 0, 0, .09, 4.2, .09); lit(m, WARM, .55); m.box(0, 4.2, -e * .5, .16, 4.36, .8, { bottom: true }); back(); }
  if (near && seed % 2) { const q = b.mid(.5, 0, Y), [ux, uz] = b.dir(Math.floor(b.n / 2)); const back = m.sub(q[0], q[1], q[2], ux, uz); use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed }); const o = oval(0, 0, 9, 3.4, 16); m.loft(o, o, 0, 3.6, { v0: 0 }); slab(m, off(o, 1.3), 4.3, .7, { under: true, seam: .7, top: HUE.white }); lit(m, WARM, .5); m.box(0, 3.46, 0, 5, 3.58, .1, { bottom: true }); back(); }
  if (lod > 2) for (let i = 0; i < 16; i++) { const q = b.mid(r(), (r() * 2 - 1) * 7.5, Y), a = Math.atan2(...b.dir(0).slice().reverse() as [number, number]); guest(m, q[0], q[1] + .02, q[2], a + (r() < .5 ? 0 : Math.PI) + (r() - .5) * .5, Math.floor(r() * 9999), false, { step: r() < .8 ? .3 : 0 }); }
}
/** 天街的一截 */
function street(p: Pen, sky: Sky, i0: number, i1: number, a: number, seed: number) {
  const m = p.f(), { lod } = p, near = lod > 1, b = new Bay(sky, i0, i1, p.x, p.z, a, lod ? 1 : 2), y = SKY_Y; garden(p, b, seed); p.f();
  if (!lod) { plate(m, HUE.white, 2); b.both(m, W, y - 2.4, W, y + .35, 1, 0); b.both(m, W, y - 15, W, y - 12, 1, 0); b.both(m, W, y - 29, W, y - 24, 1, 0); b.run(m, W, y - 29, -W, y - 29, 0, -1); use(m, { sty: 'clear', tint: HUE.silver, lit: .9, seed: 3 }); b.both(m, W - 2, y - 24, W - 2, y - 2.4, 1, 0); seam(m, .8, true, WARM); b.both(m, W - 1.6, y - 12, W - 1.6, y - 5, 1, 0); seam(m, .9); b.both(m, W + .3, y - 2, W + .3, y + .3, 1, 0); return; }
  // 三层楼板：边上收圆，板底往里斜
  plate(m, HUE.white, 2); for (const [h, t, w] of [[.35, 1.9, W], [-12, 1.5, W - 1.5], [-24, 2.2, W - .5]]) { b.both(m, w - 1.6, y + h - t, w, y + h - t * .45, .55, -.83); b.both(m, w, y + h - t * .45, w, y + h, 1, 0); } b.run(m, W - 1.6, y - 1.55, -W + 1.6, y - 1.55, 0, -1); b.run(m, W - 3, y - 13.5, -W + 3, y - 13.5, 0, -1);
  b.both(m, 16, y - 31, W - 2, y - 26.2, .2, -.98); b.run(m, 16, y - 31, -16, y - 31, 0, -1); m.mat('pave', 'concrete', PAVE, { wear: .04 }); b.both(m, W - 12, y - 12, W - 1.5, y - 12, 0, 1); b.run(m, -W + .5, y - 24, W - .5, y - 24, 0, 1);
  // 中层步行街：两边各一条敞开的走廊，靠里是店，靠外是玻璃栏杆；底层敞开，看得见里面的车
  use(m, { sty: 'mall', tint: HUE.white, lit: 1, seed: seed * 3 + 1 }); b.both(m, W - 12, y - 12, W - 12, y - 1.5, 1, 0); if (!near) { seam(m, .75, true, WARM); b.both(m, W - 11.8, y - 4.6, W - 11.8, y - 2, 1, 0); }
  else { plate(m, HUE.white, 4); for (let i = 0; i < 6; i++) for (const e of [-1, 1]) m.bar(b.mid((i + .5) / 6, e * (W - 2.6), y - 12), b.mid((i + .5) / 6, e * (W - 3.4), y - 1.5), .5); use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); b.both(m, W - 1.7, y - 12, W - 1.7, y - 10.7, 1, 0, .8);
    for (let i = 0; i < 8; i++) for (const e of [-1, 1]) { const q = b.mid((i + .5) / 8, e * (W - 7), y - 1.75), [ux, uz] = b.dir(0), back = m.sub(q[0], q[1], q[2], ux, uz); lit(m, WARM, .5); m.box(0, 0, 0, 1.6, .14, .2, { bottom: true }); back(); const g = b.mid((i + .2 + .1 * (seed % 5)) / 8, e * (W - 11.7), y - 4), b2 = m.sub(g[0], g[1], g[2], ux, uz); glow(m, HOLO[(i * 3 + seed + (e > 0 ? 1 : 0)) % HOLO.length], .5); m.box(0, -.5, 0, 2.2, .5, .12, { bottom: true }); b2(); } }
  plate(m, HUE.white, 4); const n = near ? 6 : 3; for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const g = b.mid((i + .5) / n, e * (W - 6), y - 24), u = (k: number) => b.mid(Math.min(1, Math.max(0, (i + .5 + k) / n)), e * (W - 3), y - 13.4); m.bar(g, u(-.42), near ? .7 : 1); m.bar(g, u(.42), near ? .7 : 1); }
  for (const t of [-9, 9]) { metal(m, HUE.steel, 2); b.run(m, t - 1.3, y - 23.2, t + 1.3, y - 23.2, 0, 1); if (near) b.both(m, Math.abs(t) + 1.3, y - 24, Math.abs(t) + 1.3, y - 23.2, 1, 0); } if (seed % 5 < 2) for (let i = 0; i < 4; i++) wagon(m, b, (i + .5) / 4, seed % 2 ? 9 : -9, y - 23.1, near);
  // 边上的灯：上沿冷白，底沿琥珀
  seam(m, .8); b.both(m, W + .06, y - (near ? .6 : 1.6), W + .06, y - .1, 1, 0); seam(m, .9, true, WARM); b.both(m, W - .4, y - (near ? 25.6 : 26), W - .4, y - 24.5, 1, 0);
  if (near && lod > 2) { const r = rng(seed * 5); for (let i = 0; i < 14; i++) { const e = r() < .5 ? -1 : 1, q = b.mid(r(), e * (W - 3.2 - r() * 7), y - 12); guest(m, q[0], q[1], q[2], r() * 6.28, Math.floor(r() * 9999), false); } }
}
/** 一节车厢：长 18 米（近处的一截里）或 25 米，圆角的白壳，腰上通长的窗 */
function wagon(m: Mesh, b: Bay, k: number, t: number, y: number, near: boolean, l = 9) { const q = b.mid(k, t, y), [ux, uz] = b.dir(Math.min(b.n - 1, Math.round(k * (b.n - 1)))), back = m.sub(q[0], q[1], q[2], ux, uz); coach(m, l, near); back(); }
/** 轨道站：在碑的下洞里，两边各一座站台，跟着轨道一起弯。每边停着一列八节的车 */
function station(p: Pen, sky: Sky, c: number, a: number, seed: number) {
  const m = p.f(), { lod } = p, near = lod > 1, i0 = Math.max(0, c - 8), i1 = Math.min(sky.p.length - 1, c + 8), b = new Bay(sky, i0, i1, p.x, p.z, a, near ? 1 : 2), y = RAIL_Y, r = rng(seed); m.mat('pave', 'concrete', HUE.white, { wear: .04 }); b.both(m, 14.6, y + 1.9, 28, y + 1.9, 0, 1); plate(m, HUE.white, 4); b.both(m, 14.6, y - 1.6, 14.6, y + 1.9, -1, 0); b.both(m, 28, y - 2, 28, y + 1.9, 1, 0); seam(m, .8); b.both(m, 14.7, y + 1.95, 15.3, y + 1.95, 0, 1);
  plate(m, HUE.white, 6); b.both(m, 11.5, y + 9.2, 29.5, y + 10.4, 0, 1); b.both(m, 11.5, y + 9, 29.5, y + 9.6, 0, -1); seam(m, .8); b.both(m, 11.4, y + 8.9, 11.4, y + 9.3, -1, 0); const n = near ? 12 : 6; plate(m, HUE.white, 4); for (let i = 0; i < n; i++) for (const e of [-1, 1]) m.limb([b.mid((i + .5) / n, e * 24, y + 1.9), b.mid((i + .5) / n, e * 23, y + 6), b.mid((i + .5) / n, e * 18, y + 9.2)], [.7, .5, .35], near ? 7 : 3);
  for (const e of [-1, 1]) { for (let i = 0; i < 8; i++) wagon(m, b, (i + 1.35) / 9.7, e * 10.4, y + 1, near, 12.6); if (near) for (let i = 0; i < 10; i++) { const q = b.mid((i + .5) / 10, e * 19, y + 8.8), [ux, uz] = b.dir(Math.floor(b.n / 2)), back = m.sub(q[0], q[1], q[2], ux, uz); m.mat('glow', 'concrete', COOL, { lit: 1, soot: 1 }); m.box(0, 0, 0, 2, .16, .3, { bottom: true }); back(); }
    if (near) for (const k of [.22, .5, .78]) { const q = b.mid(k, e * 24.6, y + 1.9), [ux, uz] = b.dir(Math.floor(b.n / 2)), back = m.sub(q[0], q[1], q[2], ux, uz); use(m, { sty: 'mall', tint: HUE.silver, lit: 1, seed: seed + e }); m.box(0, 0, 0, 8, 3.8, 1.8); glow(m, COOL, .5); m.box(0, 3, -e * 1.9, 5, 3.6, .06); back(); }
    if (lod > 2) for (let i = 0; i < 44; i++) { const q = b.mid(r(), e * (16 + r() * 6), y + 1.9); guest(m, q[0], q[1], q[2], r() * 6.28, Math.floor(r() * 9999), false, { step: r() < .5 ? .28 : 0 }); } }
}
/** 轨道的一截：扁的箱梁，上面四条磁悬浮轨道 */
function track(p: Pen, sky: Sky, i0: number, i1: number, a: number, seed: number) {
  const m = p.f(), { lod } = p, near = lod > 1, b = new Bay(sky, i0, i1, p.x, p.z, a, lod ? 1 : 2), y = RAIL_Y; plate(m, HUE.white, 2); b.both(m, 14, y - 1.6, 14, y, 1, 0); b.run(m, -14, y, 14, y, 0, 1); b.both(m, 5, y - 4.4, 14, y - 1.6, .3, -.95); b.run(m, 5, y - 4.4, -5, y - 4.4, 0, -1); if (!lod) { seam(m, .8); b.both(m, 14.3, y - 1.8, 14.3, y, 1, 0); return; }
  metal(m, HUE.steel, 2); for (const t of [4, 10.4]) { b.both(m, t - 1.2, y + .9, t + 1.2, y + .9, 0, 1); if (near) for (const e of [-1, 1]) for (const s of [-1, 1]) b.run(m, s * (t + e * 1.2), y, s * (t + e * 1.2), y + .9, s * e, 0); } seam(m, .8); b.both(m, 14.06, y - (near ? .75 : 1.5), 14.06, y - .25, 1, 0); if (near) { use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); b.both(m, 13.8, y, 13.8, y + 1.3, 1, 0, .8); }
  const lane = [10.4, -10.4, 4, -4][seed % 4]; if (seed % 3 === 0) for (let i = 0; i < 3; i++) wagon(m, b, (i + .5) / 3, lane, y + 1, near, 12.6); }
/** 从碑身拉下来的缆：每隔一段一对，扇形排开 */
function cables(p: Pen, sky: Sky, id: string, i0: number, dir: number, reach: number) {
  const m = p.f(), near = p.lod > 1, q = stele(id), o = sky.p[i0], c = Math.cos(p.a), d = Math.sin(p.a), loc = (x: number, z: number, y: number): number[] => [(x - p.x) * c + (z - p.z) * d, y, -(x - p.x) * d + (z - p.z) * c], n0 = normal(sky.p, i0), ux = n0[1] * dir, uz = -n0[0] * dir; plate(m, HUE.white, 9);
  for (const [y0, y1, w, u, base] of [[1078, Math.min(q.top - 40, 1560), W - 1, 32, SKY_Y - .4], [416, 846, 13.6, 20, RAIL_Y - .5]]) { const n = Math.max(3, Math.floor((reach - q.A - 30) / 38)); for (let k = 0; k < n; k++) { const y = mix(y0, y1, k / 12), [a] = half(q, y); if (y > q.top - 30) break; const D = half(q, base)[0] + 46 + k * 38, j = i0 + dir * D / 20, f = Math.floor(j), g = j - f; if (f < 0 || f + 1 >= sky.p.length) break; const A = sky.p[f], B = sky.p[f + 1], N = normal(sky.p, f), X = mix(A[0], B[0], g), Z = mix(A[1], B[1], g);
    for (const e of [-1, 1]) { const top = loc(o[0] + ux * a + n0[0] * e * u, o[1] + uz * a + n0[1] * e * u, y), low = loc(X + N[0] * e * w, Z + N[1] * e * w, base); m.bar(top, low, near ? .75 : 1.3); if (near) { m.bar([low[0], base - 1.2, low[2]], [low[0], base + 2.2, low[2]], 1.6); } } } }
}
/** 天街两头的观景台：一块圆板挑在半空，边上是玻璃栏杆，中间一座玻璃厅 */
function lookout(p: Pen, seed: number) { const m = p.f(), { lod } = p, near = lod > 1, y = SKY_Y + .4, n = lod > 1 ? 40 : lod ? 20 : 10, o = oval(0, 0, 66, 66, n); slab(m, o, y, 5, { under: true, seam: .9, top: PAVE }); const u = oval(0, 0, 58, 58, n), v = oval(0, 0, 14, 14, n); plate(m, HUE.white, 3); m.loft(v, u, y - 32, y - 5, { v0: 0 }); if (lod < 2) { seam(m, .9, true, WARM); const g = off(o, .3); m.loft(g, g, y - (lod ? 2 : 4), y, { v0: 0, flat: true }); } if (!lod) return; use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); const e = off(o, -1); m.loft(e, e, y, y + 1.4, { v0: .8, flat: true }); use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed }); const h = oval(0, 0, 24, 24, n); m.loft(h, h, y, y + 9, { v0: 0 }); slab(m, oval(0, 0, 34, 34, n), y + 11, 2, { under: true, seam: .8, top: HUE.white }); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; m.mat('crown', 'grass', LEAF[i % 3], { seed: i }); m.tube(Math.cos(a) * 46, y, Math.sin(a) * 46, 3, y + 9, 1, 5); } beacon(m, 0, y + 11, 0, 1.2, seed); if (lod > 2) { const r = rng(seed); for (let i = 0; i < 30; i++) { const a = r() * 6.28; guest(m, Math.cos(a) * (60 + r() * 4), y + .02, Math.sin(a) * (60 + r() * 4), r() * 6.28, Math.floor(r() * 9999), false); } } void near; }

/** 天街、轨道、缆索占的空间，给飞行器绕：中心、方向、半长、半宽、离地高 */
export function barriers(): { x: number; z: number; ux: number; uz: number; a: number; b: number; y0: number; y1: number }[] {
  const o: ReturnType<typeof barriers> = []; for (const sky of SKY) for (let i = 0; i + 1 < sky.p.length; i++) { const a = sky.p[i], b = sky.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, a: L / 2 + 1 };
    // 轨道这一层的缆最高到 846 米，离碑越远越低
    let fan = 0; sky.at.forEach((c, k) => { const n = i < c ? k ? sky.at[k - 1] : 0 : k + 1 < sky.at.length ? sky.at[k + 1] : sky.p.length - 1, end = Math.abs(n - c) * (k && k + 1 < sky.at.length || Math.abs(n - c) > 25 ? 10 : 20), d = Math.abs(i - c) * 20; if (d < end) fan = Math.max(fan, 560 * (1 - d / end)); }); o.push({ ...q, b: 24, y0: RAIL_Y - 6, y1: RAIL_Y + 8 + fan }, { ...q, b: W + 2, y0: SKY_Y - 34, y1: SKY_Y + 24 }); }
  return o;
}
/** 不占地块，只悬在街区上空：poly 不给，范围取整段的外框 */
export const SKYWAYS: PlaceT[] = SKY.map((sky, k) => { const x = sky.p.map(q => q[0]), z = sky.p.map(q => q[1]), box: P[] = [[Math.min(...x) - 80, Math.min(...z) - 80], [Math.max(...x) + 80, Math.min(...z) - 80], [Math.max(...x) + 80, Math.max(...z) + 80], [Math.min(...x) - 80, Math.max(...z) + 80]]; const pl = place('lx:sky' + k, box, [], (_ch, e) => {
  const S = new Site(e, [0, 0], 0), P0 = sky.p, n = P0.length - 1; for (let i = 0; i < n; i += STEP) { const j = Math.min(n, i + STEP), a = Math.atan2(P0[j][1] - P0[i][1], P0[j][0] - P0[i][0]), mid = P0[Math.min(n, i + STEP / 2)], id = k * 100 + i / STEP; S.put(mid[0], mid[1], a, 58, 0, p => street(p, sky, i, j, a, id)); e.items[e.items.length - 1].hi = SKY_Y + 6; S.put(mid[0], mid[1], a, 46, 0, p => track(p, sky, i, j, a, id)); }
  sky.ids.forEach((id, i) => { const c = sky.at[i], prev = i ? sky.at[i - 1] : 0, next = i + 1 < sky.at.length ? sky.at[i + 1] : n; for (const [d, reach] of [[-1, (c - prev) * (i ? 10 : 20)], [1, (next - c) * (i + 1 < sky.at.length ? 10 : 20)]]) { const m = P0[Math.max(0, Math.min(n, Math.round(c + d * reach / 40)))]; S.put(m[0], m[1], 0, 300, 1, p => cables(p, sky, id, c, d, reach)); } });
  sky.ids.forEach((_, i) => { const c = sky.at[i], A = P0[Math.max(0, c - 4)], C = P0[Math.min(n, c + 4)]; S.put(P0[c][0], P0[c][1], Math.atan2(C[1] - A[1], C[0] - A[0]), 170, 1, p => station(p, sky, c, p.a, k * 31 + i)); e.items[e.items.length - 1].hi = RAIL_Y + 8; });
  for (const i of [0, n]) S.put(P0[i][0], P0[i][1], 0, 70, 0, p => { lookout(p, i + k); }); for (const it of e.items.slice(-2)) it.hi = SKY_Y + 6;
}); return { ...pl, poly: undefined, era: pl.era, blds: pl.blds, free: () => pl.free?.() }; });
void DECK;
