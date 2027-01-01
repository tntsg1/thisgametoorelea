// 拆楼工地：把旧楼的混凝土就地变回水泥浆，新楼盖在两百年前的地基上（414、618）。
// 从北到南是一条流水线：没拆的旧楼 → 再生混凝土机啃楼 → 清出来的旧地基 → 新楼。机器尺寸按 414 章，其余布置是推测。
import { M } from '../../city.ts';
import { place, type Place } from '../../kit.ts';
import { carcass, face, lampPost, pile, rebar, trees, bushes } from '../../north/kit.ts';
import { RoadCls } from '../../site.ts';
import { people, person } from './folk.ts';
import { HUE, K, MC, Marks, Pen, Site, floodMast, jig, lattice, mx, rail, rng, truck, type Mesh, type P, type RGB } from './lib.ts';
import { RECAST } from './plan.ts';
import { groundY } from './terrain.ts';

const ORANGE: RGB = mx(MC.hazard, MC.rust, .24), DARK: RGB = mx(MC.graphite, MC.rust, .2), SILVER: RGB = mx(MC.alloy, MC.ceramic, .45), CREAM: RGB = mx(MC.ceramic, MC.sand, .16), OLD: RGB = mx(MC.concrete, MC.soil, .22, .92), FOOT: RGB = mx(MC.concrete, MC.soil, .42, .78), PAVE: RGB = mx(MC.concrete, MC.graphite, .42);
const SOIL: RGB = mx(MC.soil, MC.sand, .42, .9), DAMP: RGB = mx(MC.soil, MC.olive, .25, .9), BEAM: RGB = mx(MC.concrete, MC.soil, .36, .84), LAWN: RGB = mx(MC.olive, MC.straw, .12, .92);
const N = -Math.PI / 2, Q = Math.PI / 2;
/** 远一点时换成低一档的画笔 */
const low = (p: Pen, lod: number) => new Pen(p.m, p.lf, Math.min(p.lod, lod), p.gy, p.x, p.z, p.a, p.y);

/** 顺着地面铺的一块板：厚 up，沿 s 每 9 米折一次 */
function slab(p: Pen, a: number, b: number, up: number) {
  const m = p.f(), n = Math.max(1, Math.ceil(a / (p.lod > 1 ? 4.5 : 9)));
  for (let i = 0; i < n; i++) {
    const s0 = -a + 2 * a * i / n, s1 = -a + 2 * a * (i + 1) / n, at = (s: number, t: number, dy = up) => [s, p.h(s, t) + dy, t], q = [at(s0, -b), at(s1, -b), at(s1, b), at(s0, b)];
    face(m, q, [0, 1, 0]); for (const t of [-b, b]) face(m, [at(s0, t, -.5), at(s1, t, -.5), at(s1, t), at(s0, t)], [0, 0, Math.sign(t)]);
    if (i === 0) face(m, [at(s0, -b, -.5), at(s0, b, -.5), at(s0, b), at(s0, -b)], [-1, 0, 0]); if (i === n - 1) face(m, [at(s1, -b, -.5), at(s1, b, -.5), at(s1, b), at(s1, -b)], [1, 0, 0]);
  }
}
/** 楼脚下的地面最低和最高处（相对 xizhou: 坐标） */
const span = (ch: number, s: number, t: number, a: number, b: number): [number, number] => { const v = [[0, 0], [a, b], [-a, -b], [a, -b], [-a, b], [0, b], [0, -b]].map(([u, w]) => groundY(-180 + s + u, 3880 + t + w, ch)); return [Math.min(...v), Math.max(...v)]; };
/** 台基落在最高处，往下补到最低处 */
const seat = (p: Pen, y: number) => p.at(0, 0, 0, true, y - p.y);

/* ───── 地块：两百年前的住宅院落，一院一个朝向和疏密。坐标是离工地中心的东西 s、南北 t ───── */
/** a 长向半长，b 进深半宽，v=1 表示长向南北 */
interface Lot { s: number; t: number; a: number; b: number; v: 0 | 1; fl: number; seed: number; keep: number; u: number }
const half = (l: { a: number; b: number; v: number }): [number, number] => l.v ? [l.b, l.a] : [l.a, l.b];
/** 临时车路：主路接东边界，三条支路弯着绕开新楼 */
const R1: P[] = [[400, -80], [322, -74], [236, -86], [150, -74], [42, -80], [-64, -73], [-176, -84], [-262, -72], [-344, -78]];
const R2: P[] = [[42, -80], [28, -30], [36, 24], [20, 86], [30, 150]];
const R3: P[] = [[30, 150], [94, 166], [150, 168], [196, 146], [238, 104], [264, 56]];
const R4: P[] = [[30, 150], [-30, 160], [-92, 146], [-160, 136], [-232, 132], [-300, 142], [-344, 136]];
const ROADS = [R1, R2, R3, R4];
/** 啃楼线：八栋错开的旧楼，长短和层数都不一样 */
const FRONT: (Lot & { k: 'bite' | 'half' | 'stand' })[] = ([[-128, -153, 16.2, 5, 'bite'], [-84, -163, 10.8, 4, 'half'], [-47, -147, 10.8, 6, 'stand'], [2, -139, 21.6, 5, 'bite'], [48, -157, 10.8, 3, 'half'], [82, -145, 10.8, 5, 'stand'], [122, -160, 16.2, 6, 'bite'], [168, -146, 16.2, 4, 'half']] as const)
  .map(([s, t, a, fl, k], i) => ({ s, t, a, b: 5.4, v: 0 as const, fl, seed: 40 + i * 13, keep: 1, u: (i * .37) % 1, k }));
const BITTEN = FRONT.filter(l => l.k === 'bite'), crushAt = (l: Lot) => l.t + l.b + 7.6;
/** 五栋新楼：错开、两种朝向，围出三个院子 */
const NEWB: { s: number; t: number; v: 0 | 1 }[] = [{ s: -282, t: 96, v: 0 }, { s: -206, t: 172, v: 1 }, { s: -118, t: 104, v: 0 }, { s: 104, t: 126, v: 1 }, { s: 206, t: 62, v: 0 }];
/** 留下来做台地花园的三处老地基 */
const GARDENS: Lot[] = ([[-52, 30, 18, 10, 0], [-196, 36, 21, 9, 0], [152, 30, 17, 9, 1]] as const).map(([s, t, a, b, v], i) => ({ s, t, a, b, v, fl: 5, seed: 200 + i, keep: 1, u: .4 + i * .2 }));
const PIPES: P[][] = [
  [[-124.8, -134.4], [-104, -122], [-62, -98], [-54, 40], [-42, 66], [-36, 68]],
  [[5.2, -120.4], [14, -104], [10, 40], [-18, 60], [-31, 62]],
  [[125.2, -141.4], [110, -124], [70, -100], [52, -60], [46, 40], [6, 72], [-22, 68]]];
const near = (line: P[], s: number, t: number) => Math.min(...line.slice(1).map((q, i) => { const p = line[i], dx = q[0] - p[0], dz = q[1] - p[1], k = Math.max(0, Math.min(1, ((s - p[0]) * dx + (t - p[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(s - p[0] - dx * k, t - p[1] - dz * k); }));
const onRoad = (s: number, t: number, d: number) => ROADS.some(r => near(r, s, t) < d);
/** 留给新楼、花园、搅拌站和料场的空地 */
const KEEP: number[][] = [...NEWB.map(n => { const [hs, ht] = half({ a: A + 12, b: B + 9, v: n.v }); return [n.s - hs, n.t - ht, n.s + hs, n.t + ht]; }),
  ...GARDENS.map(g => { const [hs, ht] = half(g); return [g.s - hs - 4, g.t - ht - 4, g.s + hs + 4, g.t + ht + 4]; }),
  [-46, 54, -16, 84], [-188, 190, -160, 212], [-106, 158, -78, 182], [128, 186, 158, 212], [238, 142, 268, 168]];
/** 院落：[西, 北, 东, 南, 朝向, 行距, 最短, 最长]。前八个在啃楼线以北和两侧，后面的 618 起清成地基 */
const OLDYARDS: number[][] = [[-390, -262, -248, -172, 1, 30, 26, 52], [-232, -260, -98, -174, 0, 31, 24, 56], [-84, -264, 20, -176, 1, 27, 22, 46], [34, -262, 190, -178, 0, 35, 28, 62], [204, -258, 300, -172, 1, 26, 24, 50], [314, -262, 392, -172, 0, 27, 18, 40], [-390, -164, -158, -96, 0, 29, 24, 58], [200, -162, 392, -94, 0, 31, 20, 48]];
const CLEARED: number[][] = [[-390, -64, -304, 60, 1, 28, 28, 52], [-288, -66, -160, 50, 0, 31, 24, 54], [-148, -64, -48, 70, 1, 31, 26, 50], [48, -62, 172, 58, 0, 35, 24, 60], [188, -62, 290, 34, 1, 28, 26, 46], [306, -60, 392, 70, 0, 29, 20, 42], [-390, 80, -320, 252, 0, 33, 24, 44], [-300, 202, -116, 256, 0, 27, 26, 58], [-92, 178, 40, 256, 1, 31, 24, 46], [54, 182, 184, 258, 0, 30, 24, 52], [196, 108, 306, 250, 1, 31, 26, 54], [318, 90, 392, 232, 1, 27, 22, 48]];
function compound([s0, t0, s1, t1, v, pitch, L0, L1]: number[], seed: number): Lot[] {
  const out: Lot[] = [], r = rng(seed * 131 + 618), [u0, u1, w0, w1] = v ? [t0, t1, s0, s1] : [s0, s1, t0, t1];
  for (let w = w0 + 7; w <= w1 - 5; w += pitch * (.8 + r() * .45)) for (let u = u0 + r() * 10; u < u1 - 14;) {
    const len = Math.min(L0 + r() * (L1 - L0), u1 - u), a = len / 2, b = 5 + r() * 2, uc = u + a, wc = w + (r() - .5) * 5; u += len + 6 + r() * 15;
    if (len < 14 || r() < .1) continue;
    const s = v ? wc : uc, t = v ? uc : wc, [hs, ht] = half({ a, b, v });
    if (KEEP.some(([x0, z0, x1, z1]) => s + hs > x0 && s - hs < x1 && t + ht > z0 && t - ht < z1)) continue;
    let hit = false; for (let i = -2; i <= 2 && !hit; i++) for (const k of [-1, 1]) { const q: P = v ? [s + k * b, t + i / 2 * a] : [s + i / 2 * a, t + k * b]; if (onRoad(q[0], q[1], 6.5) || PIPES.some(l => near(l, q[0], q[1]) < 2.5)) hit = true; }
    if (hit) continue;
    out.push({ s, t, a, b, v: v as 0 | 1, fl: 3 + Math.floor(r() * r() * 3 + r() * 1.6), seed: seed * 40 + out.length * 7 + 3, keep: r() < .28 ? .62 + r() * .3 : 1, u: r() });
  }
  return out;
}
let lots: { old: Lot[]; base: Lot[] } | undefined;
const layout = () => lots ??= { old: OLDYARDS.flatMap((c, i) => compound(c, 1 + i)), base: CLEARED.flatMap((c, i) => compound(c, 20 + i)) };

/** 没人管的旧楼：墙面脏、长草、窗户不亮 */
function oldBlock(S: Site, c: Lot) {
  const tint = [mx(MC.concrete, MC.canvas, .35, .86), mx(MC.concrete, MC.soil, .3, .84), mx(MC.rust, MC.concrete, .65, .84), mx(MC.sand, MC.concrete, .55, .82)][c.seed % 4];
  S.bld(c.s, c.t, c.a, c.b, c.fl * 2.9 + .3, M.Slab, 'flatOld', c.seed % 3 ? 'concrete_worn' : 'brick', tint, { seed: c.seed * 113 % 65535, wear: .82, green: .28 + c.u * .3, soot: .12, lit: 0, keep: c.keep, pre: true }, c.v ? Q : 0);
}
/** 拆到一半的楼：露着楼板、柱子和钢筋 */
function halfDown(S: Site, c: Lot, drop: number, ch: number) {
  const [lo, hi] = span(ch, c.s, c.t, c.a + .3, c.b + .3), nx = Math.round(c.a * 2 / 5.4);
  S.put(c.s, c.t, 0, c.a + 4, 1, g => { const p = seat(g, hi); if (hi - lo > .15) { const b = p.f(); b.mat('plain', 'concrete_worn', OLD, { seed: c.seed, wear: .9 }); b.box(0, lo - hi - .5, 0, c.a + .3, 0, 5.7); } /* 远处一个方块；中距离柱网放稀一倍 */ if (p.lod < 2) { const b = p.f(); b.mat('section', 'concrete_worn', OLD, { seed: c.seed, wear: .85 }); b.box(0, -1, 0, c.a, c.fl * 3.2 - 2, 5.4); return; }
    if (p.lod > 2) carcass(p, { nx, nz: 2, fl: c.fl, seed: c.seed, drop }); else carcass(low(p, 1), { nx: nx / 2, nz: 1, bay: 10.8, fl: c.fl, seed: c.seed, drop });
    if (p.lod < 2) return; const m = p.f(), r = rng(c.seed + 5); m.mat('metal', 'rust', K.rust, { wear: 1 });
    for (let k = 0; k < (p.lod > 2 ? 22 : 9); k++) { const s = (r() - .1) * c.a, y = 3.1 * (1 + Math.floor(r() * (c.fl - 1))), q = [s, y, 5.6], e = [s + (r() - .5) * 1.2, y - .3 - r() * 1.3, 6 + r() * .9]; m.bar(q, e, .07); } });
  S.put(c.s + c.a * .55, c.t + 8.2, 0, 6, 2, p => pile(p, 3.8, 1.3, 'rubble', jig(K.conc, .82), c.seed, .7));
}
/** 清出来的旧地基：承台梁围成一格一格，交点上是承台和桩头，格子里是土（推测） */
function footing(S: Site, c: Lot) {
  S.put(c.s, c.t, c.v ? Q : 0, Math.hypot(c.a, c.b) + 1, 1, p => {
    const m = p.f(), r = rng(c.seed * 3 + 1), at = (s: number, t: number, dy: number) => [s, p.h(s, t) + dy, t], conc = () => m.mat('plain', 'concrete_worn', jig(BEAM, .9 + c.u * .18), { seed: c.seed, wear: .95, green: .14 });
    const beam = (s0: number, t0: number, s1: number, t1: number, seg: number, w: number) => { const n = Math.max(1, Math.ceil(Math.hypot(s1 - s0, t1 - t0) / seg)); for (let i = 0; i < n; i++) m.bar(at(s0 + (s1 - s0) * i / n, t0 + (t1 - t0) * i / n, .2), at(s0 + (s1 - s0) * (i + 1) / n, t0 + (t1 - t0) * (i + 1) / n, .2), w, .5); };
    conc(); if (p.lod < 2) { for (const e of [-1, 1]) beam(-c.a, e * c.b, c.a, e * c.b, 16, .9); return; }
    for (const e of [-1, 0, 1]) { if (e === 0 && (c.u < .4 || p.lod < 3)) continue; beam(-c.a, e * c.b, c.a, e * c.b, p.lod > 2 ? 8 : 16, e ? .7 : .45); }
    const nx = Math.max(2, Math.round(c.a / (p.lod > 2 ? 3 : 5.5))), cap = jig(OLD, 1.04);
    for (let i = 0; i <= nx; i++) {
      const s = -c.a + 2 * c.a * i / nx; conc(); if (i === 0 || i === nx || r() > .18) beam(s, -c.b, s, c.b, 20, .5);
      for (const t of [-c.b, c.b]) {
        if (r() < (p.lod > 2 ? .12 : .35)) continue; m.mat('plain', 'concrete_worn', jig(cap, .9 + r() * .16), { seed: c.seed + i, wear: .85 }); const y = p.h(s, t); m.box(s, y - .2, t, .8, y + .66, .8);
        if (p.lod > 2) { m.mat('plain', 'concrete', mx(MC.concrete, MC.ceramic, .15), { seed: i, wear: .6 }); m.tube(s, y + .66, t, .42, y + .98, .38, 8); if (r() < .7) { m.mat('metal', 'rust', K.rust, { wear: 1 }); for (const [a, b] of [[-.18, -.18], [.18, -.18], [.18, .18], [-.18, .18]]) m.bar([s + a, y + .98, t + b], [s + a * (1 + r()), y + 1.35 + r() * .45, t + b * (1 + r())], .05); } }
      }
    }
  });
}

/* ───── 再生混凝土机（414）：四条履带、带锯齿的大铲斗、背上横放的银色罐体 ───── */
function crusher(p: Pen, seed: number) {
  const m = p.f(), paint = () => m.mat('plain', 'corrugated', ORANGE, { seed, wear: .45, soot: .15 }), iron = () => m.mat('metal', 'rust', DARK, { seed, wear: .8 }), silver = () => m.mat('metal', 'concrete', SILVER, { seed: seed + 3, wear: .25 });
  if (p.lod < 2) { iron(); for (const e of [-1, 1]) m.box(0, 0, e * 2.2, 5.4, 1.25, .55); paint(); m.box(-.8, 1.25, 0, 4, 2.7, 2.1); silver(); for (const e of [-1, 1]) m.box(-1.9, 2.7, e * 1.15, 2.8, 4.7, 1); iron(); m.box(5.9, .3, 0, 1.4, 3.3, 2.7); return; }
  const near = p.lod > 2, n = near ? 14 : 8;
  // 四条履带
  for (const s of [-3.3, 3.3]) for (const e of [-1, 1]) {
    const t = e * 2.2, q = (l: number): P[] => [[s - l, t - .55], [s + l, t - .55], [s + l, t + .55], [s - l, t + .55]]; iron(); m.loft(q(1.7), q(2.2), 0, .5); m.loft(q(2.2), q(1.65), .5, 1.2); m.cap(q(1.65), 1.2);
    if (near) { m.mat('metal', 'rust', mx(MC.graphite, MC.soil, .3, .7), { wear: 1 }); for (let i = -6; i <= 6; i++) { m.box(s + i * .3, -.02, t, .07, .05, .6); m.box(s + i * .24, 1.2, t, .06, 1.28, .6); } m.mat('metal', 'rust', SILVER, { wear: .7 }); for (const u of [-1.3, 0, 1.3]) m.limb([[s + u, .6, t + e * .54], [s + u, .6, t + e * .62]], [.36, .36], 10, true); }
    iron(); m.bar([s * .82, 1.7, e * 1.6], [s, .9, t - e * .4], .42);
  }
  // 车身和破碎仓
  paint(); m.box(-.7, 1.35, 0, 4.2, 2.35, 1.9, { bottom: true });
  m.loft([[1.1, -2.1], [4.3, -2.1], [4.3, 2.1], [1.1, 2.1]], [[1.5, -1.5], [3.6, -1.5], [3.6, 1.5], [1.5, 1.5]], 2.35, 4.35); m.cap([[1.5, -1.5], [3.6, -1.5], [3.6, 1.5], [1.5, 1.5]], 4.35);
  if (near) { iron(); for (const e of [-1, 1]) { for (let i = 0; i < 7; i++) m.box(-3.9 + i * .5, 1.55, e * 1.92, .09, 2.15, .02); rail(m, -4.8, .8, 2.35, e * 1.92, p.lod, .7); } }
  // 背上横放的银色罐体：两个大的一个小的，带箍
  const drum = (t: number, y: number, R: number, s0: number, s1: number) => { silver(); m.limb([[s0, y, t], [s1, y, t]], [R, R], n, true); iron(); for (let s = s0 + .55; s < s1 - .3; s += 1.45) m.limb([[s, y, t], [s + .16, y, t]], [R + .07, R + .07], n); if (near) { silver(); m.limb([[s1, y, t], [s1 + .18, y, t]], [R * .7, R * .3], n, true); } };
  drum(-1.16, 3.5, 1.08, -4.7, .8); drum(1.16, 3.5, 1.08, -4.7, .8); drum(0, 4.85, .58, -3.9, .2); iron(); for (const s of [-3.8, -1.9, 0]) m.box(s, 2.35, 0, .22, 2.75, 1.9);
  // 铲斗：张开的上下颚，侧面看得见嘴和两排锯齿
  const W = 2.75, plate = (pts: number[][]) => { m.poly(pts); m.poly(pts.slice().reverse()); };
  paint(); plate([[4.35, .55, -W], [4.35, 3.2, -W], [4.35, 3.2, W], [4.35, .55, W]]); plate([[4.35, 3.2, -W], [5.7, 3.55, -W], [5.7, 3.55, W], [4.35, 3.2, W]]); plate([[5.7, 3.55, -W], [6.4, 3.0, -W], [6.4, 3.0, W], [5.7, 3.55, W]]);
  for (const e of [-W, W]) { plate([[4.35, .55, e], [7.1, .3, e], [5.15, 1.25, e], [4.35, 1.7, e]]); plate([[4.35, 2.5, e], [5.3, 2.75, e], [6.4, 3.0, e], [5.7, 3.55, e], [4.35, 3.2, e]]); plate([[4.35, 1.7, e], [4.75, 1.48, e], [4.75, 2.6, e], [4.35, 2.5, e]]); }
  iron(); plate([[4.35, .55, -W], [7.1, .3, -W], [7.1, .3, W], [4.35, .55, W]]);
  m.mat('metal', 'concrete', SILVER, { wear: .35 }); for (let i = 0; i < 7; i++) { const t = -W + .39 + i * .78; m.limb([[6.95, .32, t], [7.95, .85, t]], [.34, .02], 4, true); if (i < 6) m.limb([[6.3, 3.05, t + .39], [6.95, 2.05, t + .39]], [.32, .02], 4, true); }
  // 铲斗臂和油缸
  iron(); for (const e of [-1.9, 1.9]) { m.bar([2.4, 1.9, e], [4.4, 1.5, e], .45); m.bar([2.2, 3.7, e * .8], [4.4, 2.8, e], .2); }
  // 控制箱、排气管、顶灯
  paint(); m.box(-4.4, 2.35, -1.55, .45, 3.1, .36); m.mat('seam', 'concrete', mx(MC.vaultBlue, MC.ceramic, .5), { lit: .7 }); m.box(-4.86, 2.6, -1.55, .02, 2.98, .28); iron(); m.tube(.7, 4.3, -1.25, .16, 5.6, .16, 8);
  m.mat('lamp', 'concrete', [1, .62, .27], { lit: 1 }); m.box(2.5, 4.35, 0, .18, 4.6, .18); m.mat('lamp', 'concrete', [.95, .97, 1], { lit: .8 }); for (const e of [-1.6, 1.6]) m.box(4.42, 3.3, e, .08, 3.5, .2, { bottom: true });
  // 侧面的出浆管
  m.mat('metal', 'rust', mx(MC.graphite, MC.alloy, .25), { wear: .7 }); m.limb([[-4.75, 3.2, 1.16], [-5.1, 3.2, 2.4], [-5.15, 2.2, 3.15], [-5.5, .4, 3.2]], [.2, .2, .2, .2], 8);
}
/** 跟在后面的压路机：一大一小两个滚轮前后排，六米宽，上面扛一座方平台（414） */
function roller(p: Pen) {
  const m = p.f(), paint = () => m.mat('plain', 'corrugated', ORANGE, { seed: 41, wear: .45, soot: .15 }), iron = () => m.mat('metal', 'rust', DARK, { seed: 42, wear: .7 });
  const drum = (s: number, R: number) => { m.mat('metal', 'concrete', mx(MC.alloy, MC.graphite, .4), { seed: 5, wear: .6 }); m.limb([[s, R, -3], [s, R, 3]], [R, R], p.lod > 2 ? 20 : 10, true); iron(); for (const e of [-1, 1]) m.limb([[s, R, e * 3.02], [s, R, e * 3.14]], [R * .34, R * .34], 8, true); };
  drum(2.5, 1.6); drum(-2.9, 1.05); paint();
  for (const e of [-1, 1]) { m.bar([2.5, 1.6, e * 3.22], [-2.9, 1.05, e * 3.22], .3, .55); for (const [s, y] of [[1.7, 1.55], [-2, 1.15]]) m.bar([s, y, e * 3.22], [s, 3.5, e * 2.8], .34); }
  paint(); m.box(-.3, 3.4, 0, 2.9, 3.75, 2.9, { bottom: true }); if (p.lod < 2) { m.box(-1.9, 3.75, 0, .9, 5, 1.4); return; }
  iron(); for (const e of [-2.8, 2.8]) rail(m, -3.1, 2.5, 3.75, e, p.lod); for (const s of [-3.1, 2.5]) for (const y of [4.3, 4.85]) m.bar([s, y, -2.8], [s, y, 2.8], .07);
  paint(); m.box(-2.1, 3.75, .9, .7, 5, .9); m.mat('metal', 'concrete', SILVER, { wear: .3 }); m.tube(-1.9, 3.75, -1.4, .8, 5.1, .8, 12); m.mat('seam', 'concrete', mx(MC.vaultBlue, MC.ceramic, .5), { lit: .6 }); m.box(-1.38, 4.4, .9, .02, 4.85, .55);
  m.mat('lamp', 'concrete', [1, .62, .27], { lit: 1 }); m.box(2.2, 3.75, 2.4, .14, 4, .14);
  person(p.at(1.1, -.6, .4, true, 3.75), { seed: 77, kit: 'worker' });
}

/* ───── 新楼：40×30 米、60 米高，二十层，带电梯井（618） ───── */
const A = 20, B = 15, FH = 3;
const wallOf = { sty: 'flatBay' as const, o: { wear: .08, green: 0, soot: .02, keep: 1 } };
/** 老地基上的台基：坡上的那一头露出一截 */
const pad = (m: Mesh, seed: number, drop: number) => { m.mat('plain', 'concrete_worn', FOOT, { seed, wear: .9 }); m.box(0, -drop - .5, 0, A + 2.2, .2, B + 2.2); };
/** 电梯井：北面凸出来一条，中间一道窄窗 */
function shaft(m: Mesh, top: number, lod: number, lit: number) {
  m.mat('plain', 'concrete_panel', jig(CREAM, .88), { seed: 12, wear: .1 }); m.box(0, 0, -B + 1.6, 4, top, 2.4); if (lod < 2) return;
  m.mat('seam', 'concrete', mx(MC.glass, MC.graphite, .35), { lit: lit * .4 }); m.box(0, 3.6, -B - .82, .8, top - 2.4, .04);
  m.mat('plain', 'concrete', jig(CREAM, .7), { wear: .15 }); for (let y = FH * 2; y < top - 2; y += FH) m.box(0, y, -B - .86, .9, y + .14, .06);
}
/** 新楼压着的那块老地基：比新楼长出一截，露着承台 */
function oldBase(m: Mesh, lod: number, seed: number, drop: number) {
  m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.soil, .35, .68), { seed, wear: .95, green: .15 }); m.box(3.5, -drop - 1.5, 0, A + 6, .12, B + 1.6); if (lod < 2) return;
  m.mat('plain', 'concrete_worn', OLD, { seed: seed + 2, wear: .9 }); for (const s of [A + 4, A + 8]) for (const t of [-12, -4, 4, 12]) m.box(s, .1, t, 1.05, .75, 1.05);
}
function finished(S: Site, s: number, t: number, v: 0 | 1, seed: number, ch: number) {
  const [hs, ht] = half({ a: A + 2.2, b: B + 2.2, v }), [lo, hi] = span(ch, s, t, hs, ht), da = v ? Q : 0;
  S.bld(s, t, A, B, FH * 20, M.Slab, wallOf.sty, 'concrete', CREAM, { ...wallOf.o, seed, lit: .62, y: hi }, da);
  S.put(s, t, da, 70, 1, g => { const p = seat(g, hi);
    const m = p.f(); oldBase(m, p.lod, seed, hi - lo); pad(m, seed, hi - lo); shaft(m, FH * 20 + 3.4, p.lod, .35);
    if (p.lod < 2) return; m.mat('plain', 'concrete', jig(CREAM, .74), { seed, wear: .15 }); m.box(0, 3.1, -B - 2.6, 7, 3.35, 1.8, { bottom: true }); m.mat('metal', 'concrete', HUE.steel, { wear: .3 }); for (const e of [-6.6, 6.6]) m.box(e, 0, -B - 4.1, .12, 3.1, .12);
    m.mat('seam', 'concrete', [1, .82, .56], { lit: .5 }); m.box(0, .2, -B - .9, 2.4, 2.7, .04); m.mat('lamp', 'concrete', [1, .82, .56], { lit: 1 }); m.box(0, 2.98, -B - 2.6, 2, 3.08, .3, { bottom: true });
    m.mat('plain', 'plaster', mx(MC.ceramic, MC.vaultBlue, .2), { seed, wear: .2 }); for (const e of [-1, 1]) m.tube(e * 12, FH * 20, 4, 2, FH * 20 + 2.6, 2, 10);
  });
}
/** 爬模架：整一层楼高的橙色围护，骑在正在浇的那层外面，下面伸两层导轨 */
function climber(m: Mesh, y: number, lod: number, seed: number) {
  const paint = () => m.mat('plain', 'corrugated', ORANGE, { seed, wear: .25 }), steel = () => m.mat('metal', 'rust', DARK, { wear: .5 });
  const face = (len: number, at: (u: number) => P, along: boolean) => { const n = lod > 1 ? Math.round(len / 4) : 1, w = len / n; for (let i = 0; i < n; i++) { const [x, z] = at(-len / 2 + (i + .5) * w), h = w / 2 - (lod > 1 ? .1 : 0); paint(); m.box(x, y - .3, z, along ? h : .1, y + 3.7, along ? .1 : h, { bottom: true }); } };
  for (const e of [-1, 1]) { face(2 * A + 2, u => [u, e * (B + 1)], true); face(2 * B + 2, u => [e * (A + 1), u], false); }
  if (lod < 2) return; steel();
  for (const e of [-1, 1]) for (const v of [y - .3, y + 3.7]) { m.box(0, v, e * (B + .55), A + 1.1, v + .12, .55, { bottom: true }); m.box(e * (A + .55), v, 0, .55, v + .12, B, { bottom: true }); }
  for (const e of [-1, 1]) { for (let s = -16; s <= 16; s += 8) { m.bar([s, y - 6.2, e * (B + .18)], [s, y + 3.7, e * (B + .18)], .2); m.bar([s, y - .3, e * (B + .18)], [s, y + 1.6, e * (B + 1)], .14); } for (let t = -10; t <= 10; t += 10) { m.bar([e * (A + .18), y - 6.2, t], [e * (A + .18), y + 3.7, t], .2); m.bar([e * (A + .18), y - .3, t], [e * (A + 1), y + 1.6, t], .14); } if (lod > 2) rail(m, -A - 1, A + 1, y + 3.82, e * (B + 1), lod); }
}
/** 盖到一半的楼：下面封好墙的交给引擎，上面三层露着楼板和柱子 */
function rising(S: Site, s: number, t: number, v: 0 | 1, fl: number, seed: number, ch: number) {
  const [hs, ht] = half({ a: A + 2.2, b: B + 2.2, v }), [lo, hi] = span(ch, s, t, hs, ht), da = v ? Q : 0, clad = Math.max(0, fl - 3); if (clad) S.bld(s, t, A, B, clad * FH, M.Slab, wallOf.sty, 'concrete', CREAM, { ...wallOf.o, seed, lit: .12, y: hi }, da);
  S.put(s, t, da, 60, 1, g => { const p = seat(g, hi);
    const m = p.f(), y0 = clad * FH, conc = mx(MC.concrete, MC.ceramic, .3); oldBase(m, p.lod, seed, hi - lo); pad(m, seed, hi - lo); shaft(m, fl * FH + (fl > 3 ? 5.5 : 2.6), p.lod, 0);
    for (let k = clad + 1; k <= fl; k++) { m.mat('plain', 'concrete_worn', jig(conc, .95 + (k & 1) * .06), { seed: seed + k, wear: .4 }); m.box(0, k * FH - .24, 0, A, k * FH, B, { bottom: true }); }
    if (p.lod < 2) { if (fl > 3) climber(m, (fl - 1) * FH, p.lod, seed); return; }
    m.mat('plain', 'concrete', jig(conc, .9), { seed, wear: .35 }); for (let s2 = -19.4; s2 <= 19.5; s2 += p.lod > 2 ? 4.85 : 9.7) for (const t2 of [-14.4, -4.8, 4.8, 14.4]) m.box(s2, y0, t2, .3, fl * FH, .3, { top: false });
    // 柱头上伸出来的钢筋
    m.mat('metal', 'rust', K.rust, { wear: .9 }); if (p.lod > 2) for (let s2 = -19.4; s2 <= 19.5; s2 += 4.85) for (const t2 of [-14.4, -4.8, 4.8, 14.4]) for (const e of [-.14, .14]) m.bar([s2 + e, fl * FH, t2 + e], [s2 + e, fl * FH + 1.2, t2 - e], .05);
    if (fl > 3) climber(m, (fl - 1) * FH, p.lod, seed);
    else { m.mat('plain', 'bark', K.plank, { seed, wear: .7 }); for (const e of [-1, 1]) for (let s2 = -18; s2 <= 18; s2 += 2.4) m.box(s2, .2, e * (B + .3), 1.15, 2.2 + ((s2 | 0) & 1) * .5, .08); }
  });
}
/** 塔吊：橙色，吊着整块预制件。s 沿吊臂；load 是吊着的东西，ly 是它底面离地高 */
function tower(p: Pen, H: number, J: number, load: 'pod' | 'wall', ly: number) {
  const m = p.f(), paint = () => m.mat('metal', 'concrete', ORANGE, { seed: 9, wear: .25 }), hx = J * .6;
  if (p.lod < 1) { paint(); m.box(0, 0, 0, 1, H + 2, 1); m.box(J * .35, H + 1.5, 0, J * .65, H + 2.8, .6, { bottom: true }); return; }
  m.mat('plain', 'concrete_worn', K.conc); m.box(0, -.5, 0, 2.8, .8, 2.8); paint();
  lattice(m, p.lod, [0, .8, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], H - .8, .95, Math.round(H / 3), .18); m.tube(0, H, 0, 1.4, H + 1.1, 1.4, 12);
  lattice(m, p.lod, [0, H + 2.1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], J, .75, Math.round(J / 2.8), .14, .45); lattice(m, p.lod, [0, H + 2.1, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], J * .32, .7, 5, .14);
  m.bar([0, H + 1, 0], [0, H + 8.4, 0], .3); m.bar([0, H + 8.4, 0], [J * .66, H + 2.8, 0], .08); m.bar([0, H + 8.4, 0], [-J * .3, H + 2.8, 0], .09);
  m.mat('plain', 'concrete_worn', K.conc, { wear: .5 }); for (let i = 0; i < 3; i++) m.box(-J * .3 + i * .8, H - .3, 0, .34, H + 1.5, 1, { bottom: true });
  m.mat('plain', 'corrugated', CREAM, { wear: .2 }); m.box(1.9, H - 1.5, 1.7, 1, H + .7, .75, { bottom: true }); m.mat('seam', 'concrete', [1, .82, .56], { lit: .45 }); m.box(2.92, H - .9, 1.7, .03, H + .4, .65);
  // 小车、吊索、吊梁、预制件
  paint(); m.box(hx, H + .7, 0, .9, H + 1.3, .7, { bottom: true }); const h = load === 'pod' ? 2.8 : 3, a = load === 'pod' ? 1.7 : .18, b = load === 'pod' ? 1.3 : 3.2;
  m.mat('metal', 'rust', DARK, { wear: .4 }); m.bar([hx, H + .7, 0], [hx, ly + h + 2, 0], .06); m.bar([hx, ly + h + 2, -b * .85], [hx, ly + h + 2, b * .85], .16); for (const e of [-1, 1]) m.bar([hx, ly + h + 2, e * b * .85], [hx, ly + h, e * b * .85], .05);
  m.mat('plain', 'concrete_panel', CREAM, { seed: 3, wear: .08 }); m.box(hx, ly, 0, a, ly + h, b, { bottom: true });
  if (p.lod > 1) { m.mat('seam', 'concrete', mx(MC.vaultBlue, MC.glass, .4), { lit: .1 }); if (load === 'wall') for (const e of [-1.5, 1.5]) for (const f of [-1, 1]) m.box(hx + f * (a + .02), ly + .9, e, .02, ly + 2.4, .85); else { for (const f of [-1, 1]) m.box(hx - .7, ly + 1.4, f * (b + .02), .45, ly + 2.2, .02); m.mat('plain', 'concrete', mx(MC.vaultBlue, MC.ceramic, .35), { wear: .2 }); m.box(hx + a + .02, ly + .1, 0, .02, ly + 2.25, .48); } }
}
/** 等着吊的预制件和钢筋堆 */
function yardSet(S: Site, s: number, t: number, seed: number) {
  S.put(s, t, 0, 13, 2, p => { const m = p.f(), r = rng(seed);
    for (let i = 0; i < 3; i++) { m.mat('plain', 'concrete_panel', jig(CREAM, .93 + r() * .08), { seed: i, wear: .15 }); m.box(-7 + i * 3.9, .15, 0, 1.6, 2.75, 1.25); if (p.lod > 1) { m.mat('plain', 'concrete', mx(MC.vaultBlue, MC.ceramic, .35), { wear: .2 }); m.box(-7 + i * 3.9, .3, -1.27, .48, 2.35, .02); } }
    for (let i = 0; i < 6; i++) { m.mat('plain', 'concrete_panel', jig(CREAM, .9 + (i % 3) * .04), { seed: i + 9, wear: .15 }); m.box(8, .1 + i * .34, 0, 3.1, .38 + i * .34, 1.5, { bottom: true }); } });
  S.put(s - 2, t + 6, 0, 7, 2, p => rebar(p, 10, 16, seed)); S.put(s + 10, t + 6, 0, 7, 2, p => rebar(p, 9, 12, seed + 1));
}
/** 搅拌站：各台机器的浆先打到这里，再泵上楼（推测） */
function station(p: Pen) {
  const m = p.f(), iron = () => m.mat('metal', 'rust', DARK, { wear: .6 });
  m.mat('plain', 'concrete_worn', HUE.concOld); m.box(0, -2, 0, 9, .25, 6);
  for (const s of [-4.5, 1]) { iron(); for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) m.bar([s + a, .25, b], [s + a, 2.6, b], .22); m.mat('metal', 'concrete', SILVER, { seed: s + 20 | 0, wear: .25 }); m.tube(s, 1.6, 0, .35, 3.4, 2.1, 12, false); m.tube(s, 3.4, 0, 2.1, 8.6, 2.1, 14, false); m.tube(s, 8.6, 0, 2.1, 9.3, .4, 14); }
  if (p.lod < 2) return; m.mat('plain', 'corrugated', ORANGE, { seed: 3, wear: .35 }); m.limb([[4.2, 2, -1.5], [7.6, 2.6, -1.5]], [1.25, 1.25], 12, true); iron(); for (const s of [4.6, 7.2]) for (const t of [-2.5, -.5]) m.bar([s, .25, t], [s, 2, t], .2);
  m.mat('plain', 'corrugated', HUE.white, { seed: 8, wear: .25 }); m.box(6, .25, 3.4, 2.4, 2.9, 1.6); m.mat('seam', 'concrete', [1, .82, .56], { lit: .5 }); m.box(6, 1.3, 1.78, 1.6, 2.2, .02);
  iron(); m.bar([-4.5, 9.3, 0], [1, 9.3, 0], .18); rail(m, -4.5, 1, 9.4, .35, p.lod, .8); m.mat('lamp', 'concrete', [.95, .97, 1], { lit: .9 }); m.box(-1.7, 9.35, 0, .25, 9.6, .25);
}
/** 运浆管：沿折线一节节落在支墩上；gates 里的段抬高跨过路 */
function pipeRun(S: Site, pts: P[], gates: (s: number, t: number) => boolean) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, n = Math.max(1, Math.ceil(L / 13));
    for (let k = 0; k < n; k++) {
      const u0 = L * k / n, u1 = L * (k + 1) / n, um = (u0 + u1) / 2, P0: P = [a[0] + ux * u0, a[1] + uz * u0], P1: P = [a[0] + ux * u1, a[1] + uz * u1];
      S.put(a[0] + ux * um, a[1] + uz * um, Math.atan2(uz, ux), (u1 - u0) / 2 + 1, 2, p => {
        const m = p.f(), h = (u1 - u0) / 2, Y = (q: P) => gates(q[0], q[1]) ? 5.2 : .75, y0 = Y(P0), y1 = Y(P1), g0 = p.h(-h, 0), g1 = p.h(h, 0);
        m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .35), { seed: 14, wear: .6 }); m.limb([[-h, g0 + y0, 0], [h, g1 + y1, 0]], [.22, .22], p.lod > 2 ? 10 : 5);
        m.mat('plain', 'concrete_worn', HUE.concOld, { wear: .7 }); const road = onRoad(P0[0], P0[1], 5); if (y0 > 2) { if (!road) { m.mat('metal', 'rust', ORANGE, { wear: .5 }); m.box(-h, g0 - .2, 0, .14, g0 + y0 - .2, .14); } } else m.box(-h, g0 - .2, 0, .2, g0 + y0 - .16, .42);
        if (i === pts.length - 2 && k === n - 1 && y1 > 2) m.box(h, g1 - .2, 0, .14, g1 + y1 - .2, .14);
      });
    }
  }
}
/** 压路机身后刚铺好的路面 */
function paved(S: Site, s: number, t0: number, t1: number) {
  const n = Math.ceil((t1 - t0) / 8); for (let k = 0; k < n; k++) { const t = t0 + (k + .5) * (t1 - t0) / n, h = (t1 - t0) / n / 2; S.put(s, t, Math.PI / 2, h + 4, 1, p => { p.f().mat('plain', 'concrete', PAVE, { seed: 2, wear: .05 }); slab(p, h, 3.1, .14); }); }
}
/** 看图纸的几个工程师：一张高桌、一大张图（推测） */
function engineers(S: Site, s: number, t: number) {
  S.put(s, t, 0, 2, 2, p => { const m = p.f(); m.mat('metal', 'concrete', HUE.steel, { wear: .4 }); for (const e of [-.7, .7]) for (const f of [-.4, .4]) m.box(e, 0, f, .04, .98, .04); m.mat('plain', 'bark', K.plank, { wear: .5 }); m.box(0, .98, 0, .85, 1.03, .55, { bottom: true }); m.mat('plain', 'plaster', mx(MC.ceramic, MC.vaultBlue, .18), { wear: .05 }); m.box(0, 1.03, 0, .68, 1.045, .42); });
  for (const [ds, dt, a, k] of [[-.4, 1, 0, 'corp'], [.6, 1, -.3, 'worker'], [1.5, -.1, -1.6, 'corp']] as const) S.put(s + ds, t + dt, a, 1, 2, p => person(p, { seed: 900 + Math.round(ds * 10), pose: 'talk', kit: k }));
}

/* ───── 建成后院子里的东西（推测），兼作比例尺 ───── */
function playground(S: Site, s: number, t: number) {
  S.spot(s, t, 13, mx(MC.sand, MC.canvas, .4, .84), .95, .18, 5, .75);
  S.put(s, t, 0, 12, 2, p => { const m = p.f(), st = () => m.mat('metal', 'concrete', ORANGE, { wear: .3 }); st();
    for (const e of [-3, 3]) for (const f of [-1.1, 1.1]) m.bar([-5 + e, p.h(-5 + e, f), f], [-5 + e * .9, p.h(-5, 0) + 2.5, 0], .1); m.bar([-7.7, p.h(-5, 0) + 2.5, 0], [-2.3, p.h(-5, 0) + 2.5, 0], .12);
    m.mat('metal', 'rust', DARK, { wear: .4 }); for (const e of [-6.2, -3.8]) { const y = p.h(e, 0); for (const f of [-.3, .3]) m.bar([e + f, y + 2.45, 0], [e + f, y + .55, 0], .03); m.box(e, y + .5, 0, .36, y + .56, .16); }
    const y = p.h(4, 0); st(); m.box(3, y, 0, .06, y + 1.6, .6); m.box(3.6, y + 1.5, 0, .65, y + 1.62, .65, { bottom: true }); m.mat('metal', 'concrete', SILVER, { wear: .25 }); face(m, [[4.25, y + 1.6, -.5], [7.2, y + .2, -.5], [7.2, y + .2, .5], [4.25, y + 1.6, .5]], [.43, .9, 0]);
    st(); for (let k = 0; k < 4; k++) m.bar([2.9, y + .35 + k * .35, -.5], [2.9, y + .35 + k * .35, .5], .06); });
}
function bikeShed(S: Site, s: number, t: number, da: number) {
  S.put(s, t, da, 8, 2, p => { const m = p.f(), y = p.h(0, 0); m.mat('metal', 'concrete', HUE.steel, { wear: .4 }); for (const e of [-6, -2, 2, 6]) m.bar([e, p.h(e, 1.3) - .2, 1.3], [e, y + 2.35, 1.3], .14);
    m.mat('plain', 'corrugated', mx(MC.vaultBlue, MC.ceramic, .3), { wear: .35 }); m.box(0, y + 2.35, .2, 6.4, y + 2.5, 1.5, { bottom: true });
    if (p.lod < 3) return; for (let i = 0; i < 8; i++) { const x = -5 + i * 1.42, g = p.h(x, 0); m.mat('metal', 'rust', DARK, { wear: .3 }); for (const z of [-.55, .55]) m.limb([[x - .02, g + .32, z], [x + .02, g + .32, z]], [.32, .32], 8, true); m.mat('metal', 'concrete', [ORANGE, MC.vaultBlue, SILVER][i % 3], { wear: .2 }); m.bar([x, g + .34, -.55], [x, g + .75, -.15], .05); m.bar([x, g + .75, -.15], [x, g + .34, .55], .05); m.bar([x, g + .75, -.15], [x, g + .95, -.25], .05); m.bar([x, g + .34, .55], [x, g + .98, .45], .05); } });
}
function laundry(S: Site, s: number, t: number, da: number) {
  S.put(s, t, da, 8, 2, p => { const m = p.f(), r = rng(s * 7 + t | 0);
    for (const z of [-3, 0, 3]) { m.mat('metal', 'rust', SILVER, { wear: .4 }); for (const e of [-5, 5]) m.bar([e, p.h(e, z) - .2, z], [e, p.h(e, z) + 2, z], .09); m.bar([-5, p.h(-5, z) + 1.95, z], [5, p.h(5, z) + 1.95, z], .035);
      for (let x = -4.4; x < 4; x += 1.3 + r() * .8) { const g = p.h(x, z) + 1.92, w = .4 + r() * .35; m.mat('plain', 'plaster', [CREAM, mx(MC.vaultBlue, MC.ceramic, .45), mx(MC.rust, MC.ceramic, .4), mx(MC.olive, MC.straw, .5)][Math.floor(r() * 4)], { wear: .1 }); m.box(x, g - .7 - r() * .8, z, w, g, .025, { bottom: true }); } } });
}
/** 菜地：六畦，一畦一个颜色 */
function plots(S: Site, s: number, t: number) {
  S.spot(s, t, 16, DAMP, .9, .22, 9, .8);
  for (let i = 0; i < 6; i++) S.put(s - 11 + i * 4.4, t, Q, 12, 2, p => { const r = rng(i * 7 + 3); p.f().mat('plain', 'concrete', mx(MC.soil, MC.canvas, .15, .7), { wear: 1 }); slab(p, 10, 1.5, .18);
    const m = p.f(); m.mat('plain', 'plaster', mx(MC.olive, [.2, .56, .2], .2 + r() * .4, .8 + r() * .35), { wear: .6 }); const step = p.lod > 2 ? 1 : 2.5; for (let x = -9.4; x <= 9.4; x += step) for (const z of [-.6, .6]) { const y = p.h(x, z) + .18, h = .2 + r() * (i % 2 ? .7 : .3); m.box(x, y, z, .28, y + h, .28); } });
}
/** 台地花园：老地基垫高两级，种菜种树，承台还露在边上 */
function terrace(S: Site, c: Lot) {
  const da = c.v ? Q : 0, [hs, ht] = half(c); S.spot(c.s, c.t, hs + 7, LAWN, .9, .25, c.seed, (ht + 7) / (hs + 7));
  S.put(c.s, c.t, da, Math.hypot(c.a, c.b) + 3, 1, p => { const m = p.f(), r = rng(c.seed);
    m.mat('plain', 'concrete_worn', FOOT, { seed: c.seed, wear: .9, green: .2 }); slab(p, c.a, c.b, .8); m.mat('plain', 'concrete_worn', OLD, { seed: c.seed + 1, wear: .85, green: .15 }); slab(p, c.a * .55, c.b * .6, 1.6);
    m.mat('plain', 'plaster', LAWN, { wear: .7 }); slab(p, c.a * .5, c.b * .5, 1.66); if (p.lod < 2) return;
    m.mat('plain', 'concrete_worn', OLD, { seed: c.seed + 2, wear: .9 }); for (let i = 0; i < 6; i++) { const s = -c.a + (i + .5) * c.a / 3; for (const e of [-1, 1]) { const y = p.h(s, e * (c.b + .9)); m.box(s, y - .2, e * (c.b + .9), .8, y + .62, .8); } }
    for (let i = 0; i < 4; i++) { const y = p.h(0, c.b + 1) + .8 - i * .2; m.box(0, y - .5, c.b + .3 + i * .42, 2, y, .22); }
    m.mat('plain', 'plaster', mx(MC.olive, MC.straw, .35, .9), { wear: .6 }); for (let i = 0; i < 16; i++) { const s = (r() * 2 - 1) * (c.a - 1.5), e = i % 2 ? 1 : -1, t = e * (c.b * .8), y = p.h(s, t) + .8; m.box(s, y, t, .5 + r() * .5, y + .2 + r() * .3, .35); }
    m.mat('plain', 'bark', K.plank, { wear: .5 }); for (const s of [-c.a * .75, c.a * .75]) { const y = p.h(s, 0) + .8; m.box(s, y, 0, .25, y + .42, 1); m.box(s, y + .42, 0, .32, y + .48, 1.1, { bottom: true }); } });
  const q = (u: number, w: number, h: number): [number, number, number] => c.v ? [c.s - w, c.t + u, h] : [c.s + u, c.t + w, h];
  trees(S, [q(-c.a * .28, 0, 5), q(c.a * .05, -1, 6.5), q(c.a * .3, 1, 4.5)], c.seed);
  S.put(c.s, c.t, da, c.a * .72 + 3.5, 2, p => { for (const [u, w, i] of [[-c.a * .72, 2.4, 1], [c.a * .7, -2.2, 2]]) person(p.at(u, w, i, true, .8 + p.h(u, w)), { seed: c.seed + i, pose: 'talk', kit: 'worker' }); });
}
/** 树三五成群：按团撒，避开给定的判断 */
function groves(S: Site, n: number, seed: number, box: number[], ok: (s: number, t: number) => boolean) {
  const r = rng(seed), out: [number, number, number][] = [];
  for (let i = 0, made = 0; i < n * 6 && made < n; i++) { const s = box[0] + r() * (box[2] - box[0]), t = box[1] + r() * (box[3] - box[1]); if (!ok(s, t)) continue; made++; for (let k = 0, m = 3 + Math.floor(r() * 3); k < m; k++) { const a = r() * 6.28, d = 1.5 + r() * 5.5, x = s + Math.cos(a) * d, z = t + Math.sin(a) * d; if (ok(x, z)) out.push([x, z, 4.5 + r() * 6]); } }
  trees(S, out, seed);
}

/** ch < 618 是一片没人管的旧楼，618 起是工地 */
export const recast: Place = place('xz:recast', RECAST, [618, 800, 913], (ch, e) => {
  const S = new Site(e, [-180, 3880]), r = rng(414), L = layout();
  const site = ch >= 618 && ch < 913, done = ch >= 913;
  /** 土斑：边线参差，不出矩形 */
  const spot = (s: number, t: number, R: number, c: RGB, a = .85, seed = 1, sq = 1) => { const mw = 398 - R * 1.5, mh = 268 - R * sq * 1.5; S.spot(Math.max(-mw, Math.min(mw, s)), Math.max(-mh, Math.min(mh, t)), R, c, a, .42, seed, sq); };
  const along = (line: P[], step: number, f: (s: number, t: number, a: number, i: number) => void, from = 0) => { let d = from, i = 0; for (let k = 0; k < line.length - 1; k++) { const p = line[k], q = line[k + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]); for (; d < len; d += step) f(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d, a, i++); d -= len; } };
  /** 车和人踩实的一块：边线一伸一缩，比土斑实 */
  const worn = (s: number, t: number, R: number, seed: number, sq = 1) => { const q = rng(seed * 53 + 7), n = 22; S.area(Array.from({ length: n }, (_, i): P => { const w = i / n * 6.28318, d = R * (.68 + q() * .58); return [Math.max(-392, Math.min(392, s + Math.cos(w) * d)), Math.max(-262, Math.min(262, t + Math.sin(w) * d * sq))]; }), SOIL, .86); };
  const under = (l: Lot, grow: number, c: RGB, a: number) => { const [hs, ht] = half(l); spot(l.s, l.t, hs + grow, c, a, l.seed, (ht + grow) / (hs + grow)); };
  /** 新楼脚下在 618 以前是两排旧楼 */
  const onNew: Lot[] = NEWB.flatMap((n, i) => [-9, 9].map((d, k): Lot => ({ s: n.s + (n.v ? d : k ? 3 : -2), t: n.t + (n.v ? (k ? 4 : -3) : d), a: 19 + (i + k) % 3 * 3, b: 5.8, v: n.v, fl: 4 + (i + k) % 2, seed: 300 + i * 5 + k, keep: 1, u: .3 })));
  if (ch < 618) {
    const all = [...L.old, ...L.base, ...FRONT, ...GARDENS, ...onNew];
    for (const c of all) { under(c, 5, DAMP, .45); oldBlock(S, c); }
    for (const line of [R1, R2, R4]) S.street(line, 3.2, RoadCls.Lane, { lamps: false, ruin: .85 });
    // 院子里窜出来的树和草
    const free = (s: number, t: number) => Math.abs(s) < 392 && Math.abs(t) < 262 && !onRoad(s, t, 4) && !all.some(c => { const [hs, ht] = half(c); return Math.abs(s - c.s) < hs + 2.5 && Math.abs(t - c.t) < ht + 2.5; });
    groves(S, 60, 61, [-392, -262, 392, 262], free);
    for (let i = 0, n = 0; i < 160 && n < 26; i++) { const s = r() * 760 - 380, t = r() * 500 - 250; if (free(s, t)) bushes(S, s, t, 7, 20, 70 + n++, .7, 1.1); }
    return;
  }
  if (done) {
    // 机器撤走：车路铺成街，楼和院子周围是修过的绿地，往外接回原来的地面
    for (const [i, n] of NEWB.entries()) { const [hs, ht] = half({ a: A + 13, b: B + 12, v: n.v }); spot(n.s, n.t, hs, LAWN, .85, 60 + i, ht / hs); finished(S, n.s, n.t, n.v, 300 + i, ch); }
    for (const [s, t, R] of [[-214, 100, 30], [-148, 174, 28], [158, 106, 32], [-252, 124, 20], [252, 38, 20]]) spot(s, t, R, LAWN, .8, s | 0);
    for (const line of ROADS) { along(line, 22, (s, t, _a, i) => spot(s, t, 8 + i % 3 * 2, LAWN, .65, i + 5)); S.street(line, 3.4, RoadCls.New, { lamps: false }); along(line, 44, (s, t, a) => { if (Math.abs(s) < 386) S.put(s - Math.sin(a) * 5.2, t + Math.cos(a) * 5.2, a - Q, 2, 2, p => lampPost(p, 6.5, true)); }, 14); }
    for (const g of GARDENS) terrace(S, g);
    playground(S, -224, 97); playground(S, 156, 108); bikeShed(S, -172, 74, 0); bikeShed(S, 166, 84, 0); bikeShed(S, -302, 122, 0); laundry(S, -182, 102, Q); laundry(S, 148, 134, 0); plots(S, -146, 174); plots(S, 250, 38);
    people(S, [[-222, 108, 3, 4, 'worker'], [-176, 90, 2, 3, 'corp'], [-146, 160, 3, 5, 'worker'], [162, 116, 3, 4, 'worker'], [150, 74, 2, 3, 'corp'], [-282, 124, 2, 3, 'worker'], [250, 54, 2, 3, 'worker']], 913);
    const taken: number[][] = [[-244, 82, -208, 112], [-182, 64, -160, 82], [-192, 92, -172, 114], [-162, 158, -130, 190], [140, 94, 172, 142], [156, 78, 178, 92], [-312, 116, -292, 128], [234, 24, 268, 58]];
    const free = (s: number, t: number) => Math.abs(s) < 390 && Math.abs(t) < 260 && !onRoad(s, t, 7.5) && !taken.some(([x0, z0, x1, z1]) => s > x0 && s < x1 && t > z0 && t < z1) && !NEWB.some(n => { const [hs, ht] = half({ a: A + 12, b: B + 7, v: n.v }); return Math.abs(s - n.s) < hs && Math.abs(t - n.t) < ht; }) && !GARDENS.some(g => { const [hs, ht] = half(g); return Math.abs(s - g.s) < hs + 5 && Math.abs(t - g.t) < ht + 5; });
    groves(S, 30, 62, [-330, -40, 330, 220], free); groves(S, 20, 63, [-392, -262, 392, 262], free); groves(S, 14, 64, [-392, -262, 392, -110], free);
    return;
  }
  // ───── 工地 ─────
  const marks = new Marks(true), line = mx(MC.ceramic, MC.concrete, .6, .82), yellow = mx(MC.hazard, MC.straw, .35, .8);
  // 车走过的地方
  for (const road of ROADS) { along(road, 15, (s, t, _a, i) => spot(s, t, 7.5 + i % 4 * 1.6, SOIL, 1, i + 11)); S.street(road, road === R1 ? 4.2 : 3.6, RoadCls.Dirt, { lamps: false }); }
  for (const c of L.old) oldBlock(S, c);
  for (const c of FRONT) { if (c.k === 'stand') oldBlock(S, c); else halfDown(S, c, c.k === 'bite' ? .75 : .9 + c.u * .1, ch); }
  // 旧地基一块一块露在土里
  for (const [k, c] of L.base.entries()) {
    under(c, 2.5, k % 3 ? SOIL : DAMP, .9); footing(S, c);
    const [hs, ht] = half(c), a = hs + 1.6, b = ht + 1.6, col = k % 4 ? line : yellow, w = .18;
    // 编号线：有的地基只剩一头的定位线和引出来的短横
    if (k % 3 === 0) marks.add(col, c.s - a, c.t - b, c.s + a, c.t - b + w, c.s - a, c.t - b, c.s - a + w, c.t + b);
    marks.add(col, c.s + a, c.t - .1, c.s + a + 3.5, c.t + .1, c.s + a + 3.3, c.t - 1, c.s + a + 3.5, c.t + 1);
    if (k % 5 === 2) bushes(S, Math.min(390, c.s + hs + 5), Math.min(260, c.t + ht + 5), 5, 12, 400 + k, .85, .9);
  }
  marks.put(S);
  // 三台再生混凝土机，各带一堆正在啃的碎块；中间那台后面跟着压路机
  for (const [k, l] of BITTEN.entries()) { const t = crushAt(l); worn(l.s, t + 2, 15, 20 + k); spot(l.s, t, 17, SOIL, 1, 20 + k); spot(l.s + 13, t - 3, 11, SOIL, 1, 24 + k); spot(l.s - 12, t + 5, 11, SOIL, 1, 27 + k); spot(l.s + 4, l.t, l.a, DAMP, .9, 29 + k, .55); S.put(l.s, t, N, 12, 1, p => crusher(p, 20 + k)); S.put(l.s - .5, l.t + l.b - 2, 0, 6, 2, p => pile(p, 3.4, .9, 'rubble', jig(K.conc, .85), 90 + k, .6)); }
  const mid = BITTEN[1], rt = crushAt(mid) + 11.4; S.put(mid.s, rt, N, 9, 1, roller); paved(S, mid.s, rt + 1.9, -82); worn(mid.s, rt + 4, 12, 30, 1.5);
  // 运浆管和搅拌站
  const over = (s: number, t: number) => onRoad(s, t, 7.5);
  worn(-31, 68, 15, 31, .8); S.put(-31, 68, 0, 12, 1, station);
  for (const q of PIPES) { pipeRun(S, q, over); along(q, 20, (s, t, _a, i) => spot(s, t, 4.5, SOIL, .6, i + 70)); }
  // 新楼：章节越往后盖得越多
  const floors = ch >= 800 ? [20, 20, 20, 20, 9] : [20, 20, 14, 11, 1];
  for (const [i, n] of NEWB.entries()) {
    const [hs, ht] = half({ a: A + 11, b: B + 10, v: n.v }); worn(n.s, n.t, hs - 1, 80 + i, ht / hs); spot(n.s, n.t, hs, SOIL, .95, 80 + i, ht / hs); spot(n.s + hs * .7, n.t - ht * .6, 11, SOIL, .8, 85 + i); spot(n.s - hs * .6, n.t + ht * .8, 9, SOIL, .8, 88 + i);
    if (floors[i] >= 20) finished(S, n.s, n.t, n.v, 300 + i, ch); else rising(S, n.s, n.t, n.v, floors[i], 300 + i, ch);
  }
  if (ch >= 800) pipeRun(S, [[-31, 75], [0, 92], [60, 96], [130, 88], [184, 68]], over); else { pipeRun(S, [[-31, 75], [-31, 98], [-60, 112], [-97.5, 106]], over); pipeRun(S, [[-31, 75], [-10, 96], [40, 116], [88.5, 124]], over); }
  // 塔吊立在在建楼的南侧，吊臂朝北伸过楼顶
  const cranes: [number, number, 'pod' | 'wall', number][] = ch >= 800 ? [[4, 66, 'pod', 38]] : [[2, 70, 'pod', 51], [3, 68, 'wall', 42]];
  for (const [i, H, load, ly] of cranes) { const n = NEWB[i], ct = n.t + (n.v ? A : B) + 7; worn(n.s + 4, ct + 2, 10, 95 + i); S.put(n.s + 4, ct, N, 44, 0, p => tower(p, H, 40, load, ly)); }
  for (const [i, [s, t]] of ([[-176, 194], [-94, 164], [140, 192], [250, 148]] as P[]).entries()) { worn(s + 2, t + 4, 13, 100 + i, .8); yardSet(S, s, t, 500 + i); }
  spot(-84, 126, 6, SOIL, .8, 104); engineers(S, -84, 126);
  for (const [s, t] of [[-300, -64], [-80, -62], [170, -64], [-60, 130], [68, 148], [262, 124]]) floodMast(S, s, t, 18);
  // 卡车：车路上来回、料场卸货、机器后面等着
  const lorry = (s: number, t: number, a: number, seed: number, load: 'crates' | 'none' | 'canvas' = 'crates') => S.put(s, t, a, 5, 1, p => truck(p.lod > 2 ? p : low(p, 1), { c: seed % 3 ? HUE.union : K.khaki, load, seed, lights: true }));
  let k = 0; const drive = (road: P[], from: number, step: number) => along(road, step, (s, t, a) => { if (Math.abs(s) > 380) return; const back = k % 2 ? Math.PI : 0, side = k % 2 ? -1.8 : 1.8; lorry(s - Math.sin(a) * side, t + Math.cos(a) * side, a + back, ++k, k % 3 ? 'crates' : 'none'); }, from);
  drive(R1, 46, 152); drive(R2, 70, 400); drive(R3, 80, 130); drive(R4, 96, 170);
  worn(-154, -112, 9, 105, .7); lorry(-154, -112, 0, 11, 'none'); worn(150, -116, 9, 106, .7); lorry(150, -116, Math.PI, 12, 'none');
  people(S, [[-116, -122, 3, 4, 'worker'], [14, -98, 3, 4, 'worker'], [136, -128, 2, 3, 'worker'], [-18, 66, 3, 4, 'worker'], [-162, 200, 4, 4, 'worker'], [-76, 168, 4, 4, 'worker'], [156, 198, 3, 4, 'worker'], [80, 138, 3, 4, 'worker'], [-140, 124, 2, 3, 'worker']], 618);
});
