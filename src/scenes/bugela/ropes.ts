// 布格拉半空的线：楼群之间按次收钱的缆车、从大裂谷那边通到拆解塔楼顶的货运索道。都是推测。
import { hash3, rng } from '../../shared/noise.ts';
import { pick, type RGB } from '../city/city.ts';
import { folk } from '../city/folk.ts';
import type { Item } from '../city/kit.ts';
import type { Mesh } from '../city/mesh.ts';
import { C as MC, mx } from '../city/pal.ts';
import { forget, hits, solids, type Host } from './hang.ts';
import { GLOW, WORDS, icon, row } from './signs.ts';
import { segments } from './tower.ts';

const DARK = mx(MC.graphite, MC.asphalt, .4), IRON = mx(MC.graphite, MC.rust, .35), RED = mx(MC.rust, MC.hazard, .22);
const steel = (m: Mesh, c: RGB = IRON, seed = 3) => m.mat('plain', 'rust', c, { seed, wear: .75 });
/** 朝 +t 或 −t 的一片 */
const panel = (m: Mesh, s: number, y: number, t: number, hw: number, h: number, d: number) => m.quad([[s - hw, y, t], [s + hw, y, t], [s + hw, y + h, t], [s - hw, y + h, t]], [0, 0, d], [[0, 0], [hw * 2, 0], [hw * 2, h], [0, h]]);

/* ───── 缆车 ───── */
/** 缆比车厢地板高出多少、车厢长宽高 */
const DROP = 6.6, CL = 8, CW = 5, CH = 3.5;
/** 站台挂在楼的一面墙外：墙面中心（世界坐标）、朝外的方向 ±x */
interface Stop { h: Host; x: number; z: number; dir: number }
/** 这栋楼朝 dir（±x）、在缆高 Y 处能挂站台的墙：要够宽、上下够长，外面没有管线招牌 */
function stop(h: Host, dir: number, Y: number): Stop | null {
  const ns = dir * h.turn; let best: Stop | null = null, far = -1e9;
  for (const g of segments(h.seed, h.a, h.b, h.h)) {
    if (g.b < 8 || g.y0 > Y - DROP - 12 || g.y1 < Y + 2) continue; const s = g.s + ns * g.a; if (s * ns <= far) continue;
    // 墙中间叫广告屏占了就往两边挪
    const a = s + ns * 1, b = s + ns * 15, t = [0, .55, -.55, 1, -1].map(k => g.t + k * Math.max(0, g.b - 7.5)).find(t => !hits(solids(h), [Math.min(a, b), Y - DROP - 1, t - 8, Math.max(a, b), Y + 2, t + 8])); if (t === undefined) continue;
    far = s * ns; best = { h, x: h.x + h.turn * s, z: h.z + h.turn * t, dir };
  }
  return best;
}
/** 缆车线路：起点在哪一行、终点在哪一行、大致的 z、缆高 */
const ROUTES: [number, number, number, number][] = [[0, 2, -1900, 158], [3, 4, -1330, 170], [4, 6, -2150, 182], [5, 7, -1000, 163]];
const HQX = 260, HQZ = -2270;
/** 缆从墙外两米半的绞盘拉到对面的绞盘 */
const ends = (a: Stop, b: Stop): [number, number, number, number] => [a.x + a.dir * 2.5, a.z, b.x + b.dir * 2.5, b.z];
/** 这条线走得通吗：不穿楼、不撞天桥、绕开火石大厦和拆解塔 */
function clear(at: Host[][], a: Stop, b: Stop, Y: number) {
  const [x0, z0, x1, z1] = ends(a, b), L = Math.hypot(x1 - x0, z1 - z0);
  for (let d = 16; d < L - 16; d += 3) {
    const x = x0 + (x1 - x0) * d / L, z = z0 + (z1 - z0) * d / L; if (Math.hypot(x - HQX, z - HQZ) < 140 || x > 130 && x < 390 && z > -650) return false;
    for (const rowH of at) for (const h of rowH) if (Math.abs(x - h.x) < 100 && Math.abs(z - h.z) < 100) { const s = (x - h.x) * h.turn, t = (z - h.z) * h.turn; if (hits(solids(h), [s - 4.5, Y - DROP - 2, t - 4.5, s + 4.5, Y + 2, t + 4.5])) return false; }
  }
  // 同一行前后两栋楼之间的钢桥最高能架到矮的那栋的一多半
  for (const rowH of at) { const x = rowH[0].x; if ((x - x0) * (x - x1) >= 0) continue; const z = z0 + (z1 - z0) * (x - x0) / (x1 - x0), p = [...rowH].reverse().find(h => h.z <= z), q = rowH.find(h => h.z > z); if (p && q && q.z - p.z < 220 && 22 + .55 * Math.min(p.h, q.h) + 6 > Y - DROP - 1) return false; }
  return true;
}
function lines(at: Host[][]) {
  const out: { a: Stop; b: Stop; Y: number }[] = [];
  for (const [i, j, zz, Y] of ROUTES) {
    const pairs = at[i].flatMap(p => at[j].map(q => [p, q] as const)).filter(([p, q]) => Math.abs(p.z - q.z) < Math.abs(p.x - q.x) * .28).sort((u, v) => Math.abs((u[0].z + u[1].z) / 2 - zz) + Math.abs(u[0].z - u[1].z) * .6 - Math.abs((v[0].z + v[1].z) / 2 - zz) - Math.abs(v[0].z - v[1].z) * .6);
    // 正好的缆高挂不上就上下挪几米
    search: for (const [p, q] of pairs) for (const y of [Y, Y - 5, Y + 4]) { const a = stop(p, 1, y), b = stop(q, -1, y); if (a && b && clear(at, a, b, y)) { out.push({ a, b, Y: y }); break search; } }
  }
  return out;
}
/** 站台：局部系里 s 朝墙外、t 横向。台面、斜撑、绞盘、收费闸机、排队的人 */
function station(S: Stop, Y: number, seed: number): Item {
  const F = Y - DROP, x = S.x + S.dir * 8, z = S.z;
  return { x, z, r: 20, min: 1, hi: F, build(m, _y, lod, gy) {
    m.frame(S.x, gy(S.h.x, S.h.z), S.z, S.dir, 0); m.aoLo = .75; const r = rng(seed);
    m.mat('plain', 'corrugated', mx(MC.rust, MC.graphite, .42), { seed, wear: .85, soot: .3 }); m.box(7.4, F - .6, 0, 6.8, F, 8.4, { bottom: true });
    if (lod < 2) { m.mat('plain', 'corrugated', RED, { seed: seed + 1, wear: .9 }); m.box(7.5, F + 3.3, 6, 6.2, F + 3.45, 2.6, { bottom: true }); return; }
    steel(m); for (const t of [-7, 7]) { m.bar([13.6, F - .4, t], [.1, F - 11, t], .6); m.bar([7, F - .5, t], [.1, F - 5.5, t], .35); m.bar([.1, F - 11, t], [.1, F, t], .5); }
    for (const t of [-4, 4]) m.box(2.5, F, t, .28, Y + 1.8, .28); m.box(2.5, Y + 1.4, 0, .4, Y + 2, 4.3, { bottom: true });
    m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .3), { seed: 4, wear: .5 }); m.tube(2.5, Y - .3, 0, 1.5, Y + .3, 1.5, 12); steel(m); m.box(2.5, Y + .3, 0, .18, Y + 1.5, .18);
    // 站台上的棚、朝外的招牌和门洞
    m.mat('plain', 'corrugated', RED, { seed: seed + 1, wear: .9, soot: .3 }); m.box(7.5, F + 3.3, 6, 6.2, F + 3.45, 2.6, { bottom: true });
    m.mat('seam', 'concrete', GLOW[5], { lit: .45 }); panel(m, .06, F, -5.5, 0, 0, 1); m.box(.1, F, -5.8, .06, F + 2.6, 1.1); m.box(.1, F, 5.8, .06, F + 2.6, 1.1);
    // 招牌挂在台面侧边底下：不挡车厢，从街上也看得见
    const back = m.sub(7.6, 0, -8.6, -1, 0); row(m, 0, F - 2.9, 0, WORDS[seed % WORDS.length], 1.5, GLOW[seed % 2 ? 6 : 0], .85, seed & 255, lod > 2 ? lod : 1); back();
    m.mat('lamp', 'concrete', GLOW[5], { lit: 1 }); m.box(8, F + 3.1, 6, 1.4, F + 3.28, .12, { bottom: true }); m.box(8, F - .76, -5, 1, F - .62, .12, { bottom: true });
    // 栏杆
    steel(m); for (const t of [-8.3, 8.3]) { for (const v of [.6, 1.1]) m.bar([.8, F + v, t], [14.1, F + v, t], .08); for (let s = .9; s <= 14.1; s += 2.2) m.box(s, F, t, .06, F + 1.1, .06); }
    // 收费闸机：一排矮柱，上面红绿灯，横着一根杆；旁边一块计价屏
    for (let i = 0; i < 6; i++) { const s = 4.6 + i * 1.3; m.mat('metal', 'concrete', mx(MC.alloy, MC.graphite, .35), { seed: i, wear: .6 }); m.box(s, F, 3.2, .2, F + 1.05, .34); m.bar([s + .2, F + .78, 3.2], [s + 1.1, F + .78, 3.2], .09); m.mat('seam', 'concrete', i % 3 ? GLOW[0] : GLOW[5], { lit: .8 }); m.box(s, F + 1.05, 3.2, .12, F + 1.14, .18); }
    steel(m); m.box(12.9, F, 4.4, .1, F + 2.1, .1);
    const fare = m.sub(12.9, 0, 4.4, 0, 1); row(m, 0, F + 2.05, 0, 'TOLL', .42, GLOW[5], .85, seed & 255, lod > 2 ? lod : 1, true); fare();
    for (let i = 0; i < 9; i++) { const s = 4.4 + i * 1.05 + r() * .4, t = 4.6 + r() * 2.2; folk(m, s, F, t, r() < .7 ? 3.14 : r() * 6.28, seed * 3 + i, lod > 2 && i === 2, { pack: r() < .4 }); }
    m.mat('plain', 'bark', mx(MC.canvas, MC.rust, .3), { wear: .8 }); for (let i = 0; i < 5; i++) m.box(2 + r() * 3, F, -6.8 + r() * 1.2, .5, F + .5 + r() * .7, .5);
  } };
}
/** 车厢：旧、挤、外面贴满广告屏。s 沿缆，y 为地板高 */
function car(x: number, z: number, ux: number, uz: number, F: number, base: [number, number], seed: number): Item {
  return { x, z, r: 7, min: 1, hi: F, build(m, _y, lod, gy) {
    m.frame(x, gy(...base), z, ux, uz); m.aoLo = .8; const r = rng(seed), skin = pick(r, [mx(MC.ceramic, MC.graphite, .38), mx(MC.concrete, MC.rust, .3), mx(MC.canvas, MC.graphite, .25)]), a = CL / 2, b = CW / 2, hang = F + DROP;
    if (lod < 2) { m.mat('plain', 'corrugated', skin, { seed, wear: .9, soot: .4 }); m.box(0, F, 0, a, F + CH, b, { bottom: true }); m.mat('seam', 'concrete', pick(r, [GLOW[0], GLOW[1], GLOW[6]]), { lit: .5 }); for (const d of [-1, 1]) panel(m, 0, F + .2, d * (b + .04), a - .5, 1.1, d); return; }
    m.mat('plain', 'corrugated', skin, { seed, wear: .9, soot: .4 }); m.box(0, F, 0, a, F + 1.35, b, { bottom: true, top: false }); m.box(0, F + 2.7, 0, a, F + CH, b, { bottom: true });
    // 窗带：里面亮着，挤满了人影
    m.mat('seam', 'concrete', GLOW[5], { lit: .22 }); for (const d of [-1, 1]) panel(m, 0, F + 1.35, d * (b - .12), a - .1, 1.35, d);
    steel(m, DARK); for (const s of [-a + .08, -a / 2, 0, a / 2, a - .08]) for (const d of [-1, 1]) m.box(s, F + 1.35, d * (b - .06), .09, F + 2.7, .09); for (const s of [-a + .06, a - .06]) m.box(s, F + 1.35, 0, .06, F + 2.7, b - .2);
    // 吊臂和压在缆上的滑轮
    steel(m); m.bar([0, F + CH, 0], [0, hang, 0], .45); m.box(0, hang - .15, 0, 1.6, hang + .25, .55, { bottom: true }); m.bar([-2.2, F + CH, 0], [0, hang - .6, 0], .18); m.bar([2.2, F + CH, 0], [0, hang - .6, 0], .18);
    // 两侧的广告屏
    for (const d of [-1, 1]) { const col = pick(r, [GLOW[0], GLOW[1], GLOW[6]]); m.mat('seam', 'concrete', col, { lit: .5 }); panel(m, -1.5, F + .18, d * (b + .04), 2.2, 1.02, d); m.mat('seam', 'concrete', pick(r, [GLOW[4], GLOW[5], GLOW[6]]), { lit: .42 }); panel(m, 2.45, F + .18, d * (b + .04), 1.4, 1.02, d); m.mat('seam', 'concrete', pick(r, [GLOW[0], GLOW[1]]), { lit: .55 }); panel(m, 0, F + 2.76, d * (b + .04), a - .3, .66, d); }
    for (const d of [-1, 1]) { m.mat('plain', 'plaster', DARK, { wear: .5 }); for (let i = 0; i < 11; i++) { const s = -a + .45 + i * .7 + (r() - .5) * .25, h = 1.55 + r() * .5; panel(m, s, F + 1.36, d * (b - .1), .26, h - 1.36 + .05, d); panel(m, s, F + h + .08, d * (b - .1), .13, .27, d); }
      const ad = m.sub(-1.5, 0, d * (b + .1), d, 0); row(m, 0, F + .28, 0, pick(r, WORDS), .55, pick(r, [GLOW[0], GLOW[1], GLOW[6]]), .8, (seed + 1) & 255, lod > 2 ? lod : 1); ad();
      const mark = m.sub(2.45, 0, d * (b + .16), d, 0); icon(m, Math.floor(r() * 3), 0, F + .69, 0, .8, pick(r, [GLOW[4], GLOW[5], GLOW[6]]), .8, (seed + 2) & 255, lod > 2 ? lod : 1); mark();
      const back = m.sub(0, 0, d * (b + .1), d, 0); row(m, 0, F + CH + .25, 0, pick(r, WORDS), .7, pick(r, [GLOW[0], GLOW[4], GLOW[6]]), .8, seed & 255, lod > 2 ? lod : 1); back(); }
    m.mat('plain', 'rust', mx(MC.alloy, MC.rust, .45), { seed: seed + 2, wear: .9 }); m.box(-2.4, F + CH, 0, .8, F + CH + .55, 1.1); m.box(2.6, F + CH, .7, .5, F + CH + .35, .5);
    steel(m); for (const d of [-1, 1]) { m.bar([-a, F + .1, d * (b + .14)], [a, F + .1, d * (b + .14)], .16); }
  } };
}
export function cableCars(at: Host[][]): Item[] {
  const out: Item[] = [], found = lines(at); forget();
  for (const [k, { a, b, Y }] of found.entries()) {
    const [x0, z0, x1, z1] = ends(a, b), L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, sag = L * .008, y = (f: number) => Y - 4 * sag * f * (1 - f);
    out.push(station(a, Y, 71 + k * 2), station(b, Y, 72 + k * 2));
    // 两根承重缆，分段给，远近各算各的
    const n = Math.ceil(L / 130); for (let i = 0; i < n; i++) { const f = i / n, g = (i + 1) / n; out.push({ x: x0 + (x1 - x0) * (f + g) / 2, z: z0 + (z1 - z0) * (f + g) / 2, r: L / n / 2 + 2, min: 1, build(m, _y, _lod, gy) {
      const ya = gy(a.h.x, a.h.z), yb = gy(b.h.x, b.h.z); m.frame(0, 0, 0); steel(m, DARK);
      for (const e of [-.42, .42]) for (let j = 0, k = _lod < 2 ? 1 : 4; j < k; j++) { const p = f + (g - f) * j / k, q = f + (g - f) * (j + 1) / k, P = (v: number) => [x0 + (x1 - x0) * v - uz * e, ya + (yb - ya) * v + y(v), z0 + (z1 - z0) * v + ux * e]; m.bar(P(p), P(q), .2); }
    } }); }
    // 一节靠着起点站台上下客，两节在半路
    for (const [i, f] of [7 / L, .36 + .1 * hash3(k, 2, 5), .76].entries()) out.push(car(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, ux, uz, y(f) - DROP, [a.h.x, a.h.z], 400 + k * 10 + i));
  }
  return out;
}

/* ───── 货运索道 ───── */
/** 支架 [x, z, 缆离地高]，从城北进来。位置是挑过的：四条腿不压楼、不占路。最后一根分两路去两列拆解塔 */
export const PYLONS: [number, number, number][] = [[-520, -8000, 16], [-450, -7100, 82], [-370, -6150, 126], [-270, -5150, 158], [-160, -4250, 186], [-90, -3650, 202], [-19, -3039, 216], [94, -2520, 228], [16, -1866, 232], [86, -1398, 232]];
const BRANCH: [number, number, number][] = [[166, -1008, 230], [337, -976, 230]];
/** 支架腿脚离中线多远 */
export const footing = (h: number) => h < 30 ? 6 : Math.max(5, h * .045);
/** 缆在两侧分开多宽、楼顶站台的缆比屋面高多少 */
const GAUGE = 4.5, HEAD = 14;
type V = [number, number, number];
function pylon(x: number, z: number, H: number, ux: number, uz: number, seed: number): Item {
  return { x, z, r: Math.max(12, H * .1), min: 0, build(m, y, lod) {
    m.frame(x, y, z, ux, uz); const b0 = footing(H), b1 = 1.8, half = (v: number) => b0 + (b1 - b0) * v / H; steel(m, mx(MC.rust, MC.graphite, .35), seed);
    if (lod < 1) { m.box(0, -2, 0, b1, H, b1); m.box(0, H - 1.2, 0, .9, H + .4, GAUGE + 1.4); return; }
    const corner = (i: number, j: number, v: number): V => [i * half(v), v, j * half(v)];
    for (const i of [-1, 1]) for (const j of [-1, 1]) m.bar([i * b0, -2, j * b0], corner(i, j, H), H > 60 ? 1.1 : .6);
    // 四十米以下只有四条腿，底下照样能过人过车
    const from = Math.min(42, H * .45), n = Math.max(1, Math.round((H - from) / (lod > 1 ? 16 : 70))), w = lod > 1 ? .45 : .6;
    for (let k = 0; k <= n; k++) { const v = from + (H - from) * k / n, u = from + (H - from) * Math.min(n, k + 1) / n;
      for (const [i0, j0, i1, j1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { m.bar(corner(i0, j0, v), corner(i1, j1, v), w); if (k < n && lod > 1) { m.bar(corner(i0, j0, v), corner(i1, j1, u), .28); m.bar(corner(i1, j1, v), corner(i0, j0, u), .28); } } }
    // 顶上的横担和两个托轮
    steel(m, IRON, seed); m.box(0, H - 1.6, 0, .8, H - .5, GAUGE + 1.6, { bottom: true }); for (const d of [-1, 1]) { m.box(0, H - .5, d * GAUGE, 2.4, H - .1, .35, { bottom: true }); m.bar([0, H - 8, d * half(H - 8)], [0, H - 1.6, d * GAUGE], .4); }
    m.mat('glow', 'concrete', GLOW[0], { lit: .9, green: 1, seed }); m.box(0, H - .5, 0, .35, H + .4, .35);
    if (lod < 2) return;
    // 爬梯和检修平台
    steel(m); const P = Math.min(46, H * .7), e = half(P); if (H > 30) { m.box(0, P, 0, e + 1.4, P + .25, e + 1.4, { bottom: true }); for (const d of [-1, 1]) { for (const v of [.6, 1.15]) { m.bar([-e - 1.4, P + v, d * (e + 1.4)], [e + 1.4, P + v, d * (e + 1.4)], .09); m.bar([d * (e + 1.4), P + v, -e - 1.4], [d * (e + 1.4), P + v, e + 1.4], .09); } } folk(m, e + .9, P + .25, .5, 0, seed, lod > 2); folk(m, -e - .8, P + .25, -1.2, 3.1, seed + 3, false); }
    for (const t of [-.3, .3]) m.bar([b0 - .8, 0, t], [b1 - .4, H - 2, t], .12); if (lod > 2) for (let v = 1; v < P + 1; v += .6) { const s = b0 - .8 + (b1 - .4 - b0 + .8) * v / (H - 2); m.box(s, v, 0, .04, v + .06, .3, { bottom: true }); }
  } };
}
/** 吊箱：锈红的铁斗，里面装着拆下来的东西 */
function bucket(m: Mesh, top: number, seed: number, lod: number) {
  const r = rng(seed), c = pick(r, [RED, mx(MC.rust, MC.graphite, .15), mx(MC.rust, MC.hazard, .34)]), F = top - 7;
  m.mat('plain', 'rust', c, { seed, wear: .85, soot: .2 }); m.box(0, F, 0, 2.5, F + 2.4, 1.5, { bottom: true, top: false }); if (lod < 2) return; m.flat(-2.5, -1.5, 2.5, 1.5, F + 1.7);
  steel(m); m.bar([0, F + 4.2, 0], [0, top, 0], .28); m.box(0, top - .15, 0, .9, top + .25, .3, { bottom: true }); for (const s of [-2.3, 2.3]) m.bar([s, F + 2.4, 0], [0, F + 4.2, 0], .16);
  m.mat('plain', 'rust', DARK, { wear: .6 }); for (const s of [-1.6, 0, 1.6]) for (const d of [-1, 1]) m.box(s, F, d * 1.53, .09, F + 2.4, .06);
  for (let i = 0; i < 6; i++) { const t = r(); if (t < .5) { m.mat('plain', 'bark', mx(MC.canvas, MC.rust, r() * .5), { seed: i, wear: .8 }); m.box(-1.9 + i * .75, F + 1.7, (r() - .5) * 1.4, .4, F + 2.3 + r() * .8, .45); } else { m.mat('metal', 'rust', mx(MC.alloy, t < .75 ? MC.ceramic : MC.graphite, .4), { seed: i, wear: .6 }); const x = -1.9 + i * .75, Z = (r() - .5); m.bar([x, F + 1.8, Z], [x + (r() - .5), F + 2.9 + r() * .6, Z + (r() - .5)], .18); m.bar([x, F + 1.8, Z], [x + (r() - .5) * 1.4, F + 2.4, Z + (r() - .5)], .22); } }
}
/** 一跨：两根缆（一去一回）加上跨里的吊箱。a、b 给出两端缆的世界坐标高度 */
function span(out: Item[], a: { x: number; z: number; at: (gy: (x: number, z: number) => number) => number }, b: typeof a, sag: number, seed: number) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, P = (gy: (x: number, z: number) => number, f: number, e: number): V => { const y0 = a.at(gy), y1 = b.at(gy); return [a.x + (b.x - a.x) * f - uz * e, y0 + (y1 - y0) * f - 4 * sag * f * (1 - f), a.z + (b.z - a.z) * f + ux * e]; };
  const n = Math.ceil(L / 170); for (let i = 0; i < n; i++) { const f = i / n, g = (i + 1) / n; out.push({ x: a.x + (b.x - a.x) * (f + g) / 2, z: a.z + (b.z - a.z) * (f + g) / 2, r: L / n / 2 + 2, min: 0, build(m, _y, lod, gy) {
    m.frame(0, 0, 0); steel(m, DARK); const k = lod < 2 ? 1 : 4; for (const e of [-GAUGE, GAUGE]) for (let j = 0; j < k; j++) m.bar(P(gy, f + (g - f) * j / k, e), P(gy, f + (g - f) * (j + 1) / k, e), .24);
  } }); }
  const N = Math.floor(L / 120); for (const d of [-1, 1]) for (let i = 0; i < N; i++) { const f = (i + .25 + .5 * hash3(seed, i, d + 2)) / N, x = a.x + (b.x - a.x) * f - uz * d * GAUGE, z = a.z + (b.z - a.z) * f + ux * d * GAUGE; if (hash3(seed, d + 3, i) < .12) continue;
    out.push({ x, z, r: 6, min: 1, build(m, _y, lod, gy) { const p = P(gy, f, d * GAUGE); m.frame(p[0], 0, p[2], ux * d, uz * d); m.aoLo = .8; bucket(m, p[1], seed * 31 + i * 3 + d + 1, lod); } }); }
}
/** 城外的装货场：绞盘、棚子、一堆货和装货的人 */
function yard(x: number, z: number, H: number, ux: number, uz: number): Item {
  return { x, z, r: 30, min: 1, build(m, y, lod) {
    m.frame(x, y, z, ux, uz); m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.soil, .35), { seed: 2, wear: .9 }); m.box(-4, -2, 0, 20, .5, 14);
    steel(m); for (const t of [-GAUGE - 1, GAUGE + 1]) { m.box(-2, .5, t, .3, H + .8, .3); m.bar([-8, .5, t], [-2, H, t], .35); } m.box(-2, H - .2, 0, .4, H + .5, GAUGE + 1.3, { bottom: true });
    m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .3), { wear: .6 }); for (const t of [-GAUGE, GAUGE]) m.tube(-2, H - .5, t, 1.3, H - .2, 1.3, 12);
    m.mat('plain', 'corrugated', mx(MC.rust, MC.graphite, .3), { wear: .9 }); m.box(-15, 5.6, 0, 8, 5.9, 11, { bottom: true }); steel(m); for (const [s, t] of [[-22, -10], [-22, 10], [-8, -10], [-8, 10]]) m.box(s, .5, t, .2, 5.6, .2);
    m.mat('lamp', 'concrete', GLOW[5], { lit: 1 }); m.box(-12, 5.35, 0, 1.6, 5.55, .2, { bottom: true });
    if (lod < 2) return;
    const r = rng(61); for (let i = 0; i < 26; i++) { m.mat('plain', r() < .6 ? 'bark' : 'corrugated', pick(r, [mx(MC.canvas, MC.rust, .3), RED, mx(MC.olive, MC.graphite, .2), mx(MC.alloy, MC.graphite, .3)]), { seed: i, wear: .85 }); const s = -20 + r() * 16, t = (r() < .5 ? -1 : 1) * (3 + r() * 6), h = .6 + r() * 1.3; m.box(s, .5, t, .5 + r() * .7, .5 + h, .5 + r() * .6); }
    for (let i = 0; i < 6; i++) folk(m, -10 + r() * 14, .5, (r() - .5) * 10, r() * 6.28, 900 + i, lod > 2 && i < 1, { pack: r() < .5 });
  } };
}
/** 拆解塔楼顶的接货架：缆从 ux,uz 方向来，到这里卸货 */
function roofStation(x: number, z: number, roof: number, ux: number, uz: number, seed: number, through: boolean): Item {
  return { x, z, r: 16, min: 1, hi: roof, build(m, y, lod) {
    m.frame(x, y, z, ux, uz); const H = roof + HEAD;
    steel(m, mx(MC.rust, MC.graphite, .35), seed); for (const s of [-5, 5]) for (const t of [-GAUGE - 1.6, GAUGE + 1.6]) m.box(s, roof, t, .35, H + 1.4, .35);
    for (const s of [-5, 5]) { m.box(s, H + .9, 0, .4, H + 1.6, GAUGE + 1.9, { bottom: true }); } for (const t of [-GAUGE - 1.6, GAUGE + 1.6]) { m.box(0, H + .9, t, 5.2, H + 1.6, .4, { bottom: true }); m.bar([-5, roof, t], [5, H + .9, t], .25); m.bar([5, roof, t], [-5, H + .9, t], .25); }
    m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .3), { wear: .6 }); if (!through) for (const t of [-GAUGE, GAUGE]) m.tube(0, H - .2, t, 1.4, H + .2, 1.4, 12);
    steel(m); for (const t of [-GAUGE, GAUGE]) m.box(0, H + .2, t, .16, H + .9, .16);
    m.mat('lamp', 'concrete', GLOW[4], { lit: 1 }); m.box(0, H + .65, 0, 1.4, H + .85, .15, { bottom: true });
    if (lod < 2) return;
    const r = rng(seed); for (let i = 0; i < 12; i++) { m.mat('plain', r() < .5 ? 'bark' : 'rust', pick(r, [mx(MC.canvas, MC.rust, .3), RED, mx(MC.alloy, MC.graphite, .3)]), { seed: i, wear: .85 }); m.box(-4 + r() * 8, roof, (r() < .5 ? -1 : 1) * (2 + r() * 3.6), .4 + r() * .6, roof + .5 + r() * 1.1, .4 + r() * .5); }
    for (let i = 0; i < 3; i++) folk(m, -3 + r() * 6, roof, (r() - .5) * 3, r() * 6.28, seed + i, false, { pack: r() < .5 });
  } };
}
/** 货运索道：从城北进来，到每座拆解塔的楼顶。roofs 是楼顶站台的 [x, z, 离地高] */
export function cargoRope(roofs: [number, number, number][]): Item[] {
  const out: Item[] = [], node = ([x, z, H]: [number, number, number]) => ({ x, z, at: (gy: (x: number, z: number) => number) => gy(x, z) + H });
  const dir = (p: number[], q: number[]): [number, number] => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; };
  const run = (a: [number, number, number], b: [number, number, number], seed: number) => span(out, node(a), node(b), Math.min(9, Math.hypot(b[0] - a[0], b[1] - a[1]) * .012), seed);
  for (let i = 0; i + 1 < PYLONS.length; i++) run(PYLONS[i], PYLONS[i + 1], 500 + i);
  out.push(yard(PYLONS[0][0], PYLONS[0][1], PYLONS[0][2], ...dir(PYLONS[0], PYLONS[1])));
  for (let i = 1; i < PYLONS.length; i++) { const [x, z, H] = PYLONS[i]; out.push(pylon(x, z, H, ...dir(PYLONS[i - 1], PYLONS[Math.min(PYLONS.length - 1, i + 1)]), 600 + i)); }
  // 分两路：西边一列、东边一列，各自先到北面那座塔，再到南面那座
  const fork = PYLONS[PYLONS.length - 1], mid = roofs.reduce((v, q) => v + q[0], 0) / Math.max(1, roofs.length);
  for (const [k, side] of [roofs.filter(q => q[0] < mid), roofs.filter(q => q[0] >= mid)].entries()) {
    if (!side.length) continue; const [bx, bz, bH] = BRANCH[k]; let prev: [number, number, number] = BRANCH[k];
    run(fork, BRANCH[k], 540 + k); out.push(pylon(bx, bz, bH, ...dir(fork, side.length ? [bx, side[0][1]] : [bx, bz]), 650 + k));
    const list = [...side].sort((p, q) => p[1] - q[1]); for (const [i, [x, z, h]] of list.entries()) { const next: [number, number, number] = [x, z, h + HEAD]; run(prev, next, 560 + k * 5 + i); out.push(roofStation(x, z, h, ...dir(prev, next), 700 + k * 5 + i, i + 1 < list.length)); prev = next; }
  }
  return out;
}
