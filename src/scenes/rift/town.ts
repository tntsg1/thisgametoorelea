// 起源城的居住区：两侧岩壁的十八级阶地、谷底街区、挂在深渊壁上的下层建筑群。
// 依据（447、950、954 章，转述）：岩壁上密密麻麻叠着方方正正的混凝土房子，有人住但很旧；谷底还有一片建筑；整座城萧条。具体样式是推测。
// 远近几级都从同一批地块生成，所以换级时楼不会跳。
import { clamp, mix, noise2, smooth } from '../../shared/noise.ts';
import type { Layer, StyName } from '../city/styles.ts';
import { COL, Pen, blend, pick, seeded, type C3, type Out, type Rnd } from './kit.ts';
import { A0, ABYSS, CITY, TH, TN, TW, WALL, Y0, YWALL, abyss, scar, tierA, tierY } from './plan.ts';

export const NC = 128, CELL = CITY / NC;
/** 斜坡缆车的位置（里程），这里不盖楼 */
export const LIFTS: Record<number, number[]> = { 1: [955, 2170, 3130, 4420], [-1]: [700, 1660, 2760, 3900] }; export const LIFTW = 13;
export { scar } from './plan.ts';
interface Lot { s0: number; s1: number; t0: number; t1: number; y: number; h: number; n: number; kind: number; sty: StyName; layer: Layer; tint: C3; seed: number; wear: number; lit: number; soot: number; up?: [number, number, number, number, number] }
const STYLES: StyName[] = ['slumflat', 'slumflat', 'slumflat', 'flat', 'flat', 'flatOld', 'flatOld', 'panel', 'flatBay', 'stair'], WALLS: Layer[] = ['concrete', 'concrete_worn', 'concrete_worn', 'concrete_panel', 'plaster', 'concrete'];
/** 旧混凝土：底色发黄发灰，少数刷过赭黄或铁锈色的涂料，已经褪掉大半 */
const tintOf = (r: Rnd): C3 => { const q = r(), a = blend(COL.concrete, COL.sand, .15 + r() * .5, .78 + r() * .42); return q < .1 ? blend(a, COL.rust, .28 + r() * .2) : q < .2 ? blend(a, COL.ceramic, .35, .95) : q < .27 ? blend(a, COL.graphite, .35 + r() * .2) : a; };

/** 一个地块格（约 40 米）里的楼。side ±1，k 是第几级，c 是第几格 */
export function lots(side: number, k: number, c: number): Lot[] {
  const x0 = c * CELL, r = seeded('起源城', side, k, c), o: Lot[] = [], a = tierA(k), y = tierY(k), lift = LIFTS[side].find(v => v > x0 - LIFTW && v < x0 + CELL + LIFTW); if (x0 < 95) return o; let x = x0 + r() * 1.5;
  while (x < x0 + CELL - 6) {
    let w = 7 + r() * r() * 19; if (x + w > x0 + CELL - 5) w = x0 + CELL - x - .3; const e = x + w, gap = r() < .3 ? 1.6 + r() * 2.4 : .05; const mid = (x + e) / 2; if ((lift !== undefined && Math.abs(mid - lift) < LIFTW + w / 2 - 2) || scar(side, mid, k) > .25 || r() < .05) { x = e + gap; r(); continue; }
    const q = r(), n = q < .30 ? 2 + Math.floor(r() * 2) : q < .74 ? 4 + Math.floor(r() * 3) : 7 + Math.floor(r() * 3), sty = pick(r, STYLES), fh = 2.8, h = Math.min(TH * 1.22, n * fh + .5), t0 = a + 8.5 + r() * 4.5, t1 = a + TW - .15, kind = r() < .13 && n > 3 ? 1 : r() < .2 ? 2 : 0;
    const L: Lot = { s0: side > 0 ? x : -e, s1: side > 0 ? e : -x, t0, t1, y, h, n, kind, sty, layer: pick(r, WALLS), tint: tintOf(r), seed: Math.floor(r() * 256), wear: .45 + r() * .5, lit: lived(r), soot: r() < .2 ? r() * .6 : 0 };
    if (r() < .45 && n < 8 && w > 9) { const f = .35 + r() * .35, l = r() < .5; L.up = [l ? L.s0 : mix(L.s1, L.s0, f), l ? mix(L.s0, L.s1, f) : L.s1, t0 + (r() < .4 ? 0 : 2 + r() * 3), t1 - r() * 3, (1 + Math.floor(r() * 3)) * fh]; } o.push(L); x = e + gap;
  } return o;
}
/** 有多少户亮着灯：四分之一的楼空着，其余多数只亮两三成，少数满员（萧条陈旧但有人住，推测） */
const lived = (r: Rnd) => { const a = r(), b = r(); return a < .25 ? 0 : a > .9 ? .55 + b * .3 : .1 + b * b * .4; };
const wear = (L: Lot) => ({ seed: L.seed, wear: L.wear, lit: L.lit, soot: L.soot });

// ───────── 单栋 ─────────
function house(p: Pen, L: Lot, side: number) {
  const { m, lod } = p, { s0, s1, t0, t1, y, h } = L; p.at(0, y, 0, side, 0); const over = L.kind === 1, w = s1 - s0, r = seeded(L.seed, L.s0, L.y);
  p.mat(L.sty, L.layer, L.tint, wear(L));
  if (over) { const f = -5.5 - (L.seed % 5), z = t0 - 9 + f * .3; p.block(s0, s1, t0, t1, 0, 5.4, { back: false }); p.block(s0, s1, z, t1, 5.4, h, { back: false, floor: true, v0: 5.4 }); roofs(p, L, s0, s1, z, t1, h, r); if (lod > 1) { p.mat('plain', 'concrete_worn', blend(L.tint, COL.graphite, .2), { wear: .8 }); for (const s of [s0 + .6, s1 - .6]) { m.box(s, 0, z + .8, .45, 5.4, .45); m.bar([s, 2.6, t0], [s, 5.3, z + 2.5], .4); } } }
  else { p.block(s0, s1, t0, t1, 0, h, { back: false }); if (L.up) { const [a, b, c, d, u] = L.up; roofs(p, L, s0, s1, t0, t1, h, r, L.up); p.mat(L.sty, L.layer, blend(L.tint, COL.concrete, .3, .95), { ...wear(L), seed: L.seed + 31 }); p.block(a, b, c, d, h, h + u, { v0: 0 }); roofs(p, L, a, b, c, d, h + u, r); } else roofs(p, L, s0, s1, t0, t1, h, r); }
  if (lod < 2) return;
  // 立面上的东西：空调、雨水管、门、阳台
  const z = t0, nf = Math.floor(h / 2.8), sm = blend(COL.alloy, COL.concrete, .5, .8);
  p.mat('plain', 'concrete_worn', sm, { seed: L.seed, wear: .7 }); const nb = Math.floor(w / 2.7); if (!over) for (let i = 0; i < nb; i++) for (let f = 1; f < nf; f++) { const q = r(); if (q < .10) m.box(s0 + (i + .5) * w / nb + .9, f * 2.8 + .25, z - .22, .42, f * 2.8 + .85, .22, { bottom: true }); }
  if (!over && r() < .5) { const s = r() < .5 ? s0 + .25 : s1 - .25; p.mat('plain', 'rust', blend(COL.rust, COL.concrete, .4), { wear: .8 }); m.bar([s, .2, z - .1], [s, h, z - .1], .13); }
  if (lod < 3) return;
  if (!over) { // 门、雨棚、台阶
    const s = s0 + w * (.25 + r() * .5); p.mat('metal', 'rust', blend(COL.graphite, COL.rust, r() * .6), { seed: L.seed, wear: .7 }); m.box(s, 0, z - .03, .6, 2.15, .05); p.mat('plain', 'concrete_worn', blend(L.tint, COL.graphite, .15), { wear: .7 }); m.box(s, 2.4, z - .55, 1.0, 2.52, .55, { bottom: true }); m.box(s, 0, z - .4, .95, .16, .4); if (r() < .7) p.lamp(s + .8, 2.3, z - .15, .8, true, 3.2, 2.3);
    if (r() < .55 && w > 9) for (let f = 1; f < nf; f++) { const b = s0 + w * (.18 + .5 * (L.seed % 3) / 3); p.mat('plain', 'concrete_worn', L.tint, { wear: .8, seed: L.seed }); m.box(b, f * 2.8 - .12, z - .5, 1.5, f * 2.8, .5, { bottom: true }); if (r() < .5) { p.mat('plain', 'corrugated', blend(COL.alloy, COL.canvas, r()), { wear: .8 }); m.box(b, f * 2.8, z - .97, 1.5, f * 2.8 + 1, .025); } else { p.mat('plain', 'rust', COL.graphite, { wear: .6 }); p.rail(b - 1.5, b + 1.5, z - .97, f * 2.8, .5, 1); } if (r() < .5) cloth(p, r, b - 1.2, b + 1.2, z - 1.1, f * 2.8 + 1.1); }
    for (let i = 0; i < 2; i++) if (r() < .5) { const u = s0 + r() * w; p.mat('plain', 'dirt', pick(r, [COL.canvas, COL.rust, COL.soil, COL.graphite]), { wear: .8 }); m.box(u, 0, z - .5, .3 + r() * .4, .5 + r() * .7, .35); }
  }
}
function cloth(p: Pen, r: Rnd, a: number, b: number, t: number, y: number) { const m = p.m, L = 'plaster' as Layer; for (let s = a; s < b - .4;) { const w = .4 + r() * .5, h = .6 + r() * .6; p.mat('plain', L, blend(pick(r, [COL.canvas, COL.ceramic, COL.rust, COL.sand, COL.vaultBlue]), COL.concrete, .35), { wear: .3, seed: r() * 255 }); for (const n of [-1, 1]) m.quad([[s, y - h, t], [s + w, y - h, t], [s + w, y, t], [s, y, t]], [0, 0, n], [[0, 0], [w, 0], [w, h], [0, h]]); s += w + .1 + r() * .3; } }
/** 屋顶：女儿墙、楼梯间、水箱、天线、晾衣绳。至少三种 */
function roofs(p: Pen, L: Lot, s0: number, s1: number, t0: number, t1: number, y: number, r: Rnd, hole?: [number, number, number, number, number]) {
  const { m, lod } = p, w = s1 - s0, d = t1 - t0, kind = Math.floor(r() * 4), g = blend(COL.concrete, COL.soil, .35, .8); void hole;
  if (lod > 1 && kind === 3 && w < 16) { // 单坡铁皮顶
    p.mat('plain', 'corrugated', blend(COL.alloy, COL.rust, .3 + r() * .5, .8), { seed: L.seed, wear: .85 }); const a = .35, H = 1.3; m.quad([[s0 - a, y + .1, t0 - a], [s1 + a, y + .1, t0 - a], [s1 + a, y + H, t1], [s0 - a, y + H, t1]], [0, .98, -.12], [[s0, 0], [s1, 0], [s1, d], [s0, d]]); p.mat('plain', L.layer, L.tint, { wear: L.wear }); m.poly([[s0, y, t1], [s0, y + H, t1], [s0, y, t0]]); m.poly([[s1, y, t0], [s1, y + H, t1], [s1, y, t1]]); return;
  }
  p.mat('roof', kind === 2 ? 'gravel' : 'concrete_worn', g, { seed: L.seed, wear: .7 }); p.top(s0, s1, t0, t1, y); if (lod < 2) return;
  p.mat('plain', L.layer, blend(L.tint, COL.concrete, .2, .95), { seed: L.seed, wear: .8 }); if (kind !== 1) p.parapet(s0, s1, t0, t1, y, .55 + r() * .6, .22);
  const spot = (): [number, number] => [s0 + 1.6 + r() * Math.max(.1, w - 3.2), t0 + 1.6 + r() * Math.max(.1, d - 3.2)]; if (w > 6 && d > 6) {
    if (r() < .6) { const [s, t] = spot(); m.box(s, y, t, 1.3, y + 2.4, 1.2); p.mat('plain', 'concrete_worn', g, { wear: .8 }); m.box(s, y + 2.4, t, 1.5, y + 2.52, 1.4, { bottom: true }); }
    if (r() < .55) { const [s, t] = spot(); p.mat('metal', 'rust', blend(COL.alloy, COL.rust, r() * .8), { seed: L.seed, wear: .8 }); if (r() < .6) { m.tube(s, y + .7, t, .85, y + 2.3, .85, lod > 2 ? 10 : 7); for (const a of [0, 1.57, 3.14, 4.71]) m.bar([s + Math.cos(a) * .6, y, t + Math.sin(a) * .6], [s + Math.cos(a) * .6, y + .75, t + Math.sin(a) * .6], .1); } else m.box(s, y + .3, t, 1.1, y + 1.4, .7, { bottom: true }); }
    if (lod > 2) { if (r() < .5) { const [s, t] = spot(), H = 2.5 + r() * 3.5; p.mat('plain', 'rust', COL.graphite, { wear: .5 }); m.bar([s, y, t], [s, y + H, t], .06); for (let i = 0; i < 4; i++) m.bar([s - .5 + i * .06, y + H - i * .3, t], [s + .5 - i * .06, y + H - i * .3, t], .03); }
      if (r() < .4 && w > 8) { const t = t0 + d * .5, a = s0 + 1.5, b = Math.min(s1 - 1.5, a + 5); p.mat('plain', 'rust', COL.graphite); m.bar([a, y, t], [a, y + 1.9, t], .06); m.bar([b, y, t], [b, y + 1.9, t], .06); m.bar([a, y + 1.85, t], [b, y + 1.85, t], .02); cloth(p, r, a + .2, b - .2, t, y + 1.85); }
      for (let i = 0; i < 3; i++) if (r() < .5) { const [s, t] = spot(); p.mat('plain', 'dirt', pick(r, [COL.canvas, COL.soil, COL.rust]), { wear: .9 }); m.box(s, y, t, .3 + r() * .5, y + .3 + r() * .5, .3 + r() * .4); } }
  }
}
/** 路上的人：迈着步子，旧外套、裤子、露出的脸，有的背包。只在很近时画，给出尺度 */
export function person(p: Pen, s: number, y: number, t: number, r: Rnd) {
  const m = p.m, h = 1.58 + r() * .24, a = r() * 6.283, cs = Math.cos(a), sn = Math.sin(a), at = (f: number, d: number, u: number) => [s + cs * f - sn * d, y + u * h, t + sn * f + cs * d], coat = blend(pick(r, [COL.canvas, COL.soil, COL.graphite, COL.olive, COL.rust, COL.concrete]), COL.concrete, r() * .4, .9), leg = blend(COL.graphite, COL.soil, r() * .6), w = .1 + r() * .14;
  p.mat('plain', 'plaster', leg, { wear: .4 }); for (const d of [-1, 1]) m.limb([at(d * w, d * .09, 0), at(d * w * .35 + .03, d * .09, .26), at(0, d * .08, .5)], [.065, .07, .09], 5, true);
  p.mat('plain', 'plaster', coat, { wear: .4, seed: r() * 255 }); m.limb([at(0, 0, .44), at(0, 0, .6), at(.02, 0, .76), at(.02, 0, .84)], [.17, .165, .19, .08], 7, true); for (const d of [-1, 1]) m.limb([at(.02, d * .2, .8), at(-d * w * .5, d * .25, .62), at(-d * w * .5 + .1, d * .22, .48)], [.06, .055, .045], 5, true);
  p.mat('plain', 'plaster', blend(COL.canvas, COL.rust, .28, .82), { wear: .1 }); m.limb([at(.03, 0, .85), at(.04, 0, .92), at(.03, 0, .985)], [.07, .095, .05], 6, true); if (r() < .7) { p.mat('plain', 'plaster', blend(COL.graphite, COL.soil, r() * .5), { wear: .2 }); m.limb([at(.0, 0, .915), at(.01, 0, .97), at(.01, 0, 1)], [.1, .1, .04], 6, true); } if (r() < .35) { p.mat('plain', 'corrugated', blend(COL.olive, COL.canvas, r()), { wear: .6 }); m.limb([at(-.24, 0, .52), at(-.25, 0, .78)], [.15, .13], 6, true); }
}

// ───────── 阶地 ─────────
export interface Range { c0: number; c1: number }
/** 一侧若干级、若干格 */
export function tiers(o: Out, side: number, c0: number, c1: number, k0: number, k1: number) {
  const p = new Pen(o), m = p.m, lod = o.lod;
  for (let k = k0; k <= k1; k++) { const a = tierA(k), y = tierY(k), top = k === TN, back = top ? WALL - 8 : a + TW, day = y < 520;
    for (let c = c0; c < c1; c++) {
      const x0 = c * CELL, x1 = x0 + CELL, s0 = side > 0 ? x0 : -x1, s1 = side > 0 ? x1 : -x0, r = seeded('阶地', side, k, c), mid = (x0 + x1) / 2, sc = scar(side, mid, k); if (x0 < 95) continue; p.at(0, y, 0, side, 0);
      const Y = (v: number) => v - y; void Y; if (sc > .6) continue;
      // 路面往谷里挑出不等的一段，边线不会是一条直线
      const over = [0, 0, 2.5, 5, 7][Math.floor(seeded('挑', side, k, c >> 1)() * 5)], g = blend(COL.concrete, COL.soil, .3 + r() * .2, .82), ws = blend(COL.concrete, COL.sand, .2 + r() * .25, .72 + r() * .2);
      p.mat('plain', 'concrete_worn', g, { seed: r() * 255, wear: .8 }); m.flat(s0, a - over, s1, back, 0, lod ? .92 : 1);
      // 挡土墙：下一级的墙面归这一级画；挑出部分的底和前缘
      p.mat('bigwall', 'concrete_worn', ws, { seed: k * 7 + 3, wear: .9, soot: .2 }); if (!top) m.wall(s0, back, s1, back, 0, TH, { v0: 0, ao0: .5 }); if (k === 1) m.wall(s0, a, s1, a, -TH, 0, { v0: 0, ao0: .6 }); if (over) { m.flat(s0, a - over, s1, a, -1.4, .45, true); m.wall(s0, a - over, s1, a - over, -1.4, 0, { v0: 0, ao0: .8 }); if (lod) { m.wall(s1, a - over, s1, a, -1.4, 0, { v0: 0 }); m.wall(s0, a, s0, a - over, -1.4, 0, { v0: 0 }); } }
      if (!lod) { const L = lots(side, k, c); if (L.length) { let h = 0, w = 0; for (const q of L) { h += q.h * (q.s1 - q.s0); w += q.s1 - q.s0; } h /= w; const q = L[0]; p.mat(q.sty, 'concrete', blend(COL.concrete, COL.sand, .3, .95), { seed: q.seed, wear: .7, lit: .32 }); const e = s0 + w * .97, t = a + 10; m.wall(s0, t, e, t, 0, h, { v0: 0, ao0: .7 }); m.wall(e, t, e, back, 0, h, { v0: 0 }); m.wall(s0, back, s0, t, 0, h, { v0: 0 }); p.mat('roof', 'concrete_worn', g, { wear: .7 }); m.flat(s0, t, e, back, h); } p.lamp(s0 + CELL * (.1 + .8 * r()), 5 + r() * 3, a + 1 + r() * 9, 9, day); continue; }
      for (const L of lots(side, k, c)) house(p, L, side);
      if (lod === 1) { for (const e of [.05, .55]) p.lamp(s0 + CELL * (e + r() * .4), 4.5 + r() * 2, a + r() * 8, 4.5, day); continue; }
      // 护墙、灯杆
      const e = a - over; p.mat('plain', 'concrete_worn', ws, { seed: r() * 255, wear: .85 }); m.box((s0 + s1) / 2, 0, e + .18, CELL / 2, 1.05, .18, { ao: .9 }); for (let i = 0; i < 2; i++) { const s = s0 + CELL * (.25 + .5 * i); lampPost(p, s, e + .6, day, r); }
      if (k < TN) for (let i = 0; i < 3; i++) if (r() < .5) { const s = s0 + 3 + r() * (CELL - 6); p.mat('plain', r() < .5 ? 'rust' : 'concrete_worn', blend(COL.concrete, COL.rust, r() * .6, .8), { wear: .9 }); if (r() < .5) m.bar([s, 0, back - .25], [s, TH, back - .25], .3 + r() * .4); else m.box(s, 0, back - .7, .55, TH - 1.5, .7); }
      if (lod < 3) { if (r() < .3) { p.mat('plain', 'rust', blend(COL.rust, COL.alloy, r()), { wear: .8 }); m.bar([s0, 1.4 + r(), back - .9], [s1, 1.6 + r(), back - .9], .5); } continue; }
      street(p, s0, s1, e, a, day, r, k, side, c);
    }
  }
}
export function lampPost(p: Pen, s: number, t: number, day: boolean, r: Rnd, dir = 1, h = 5.6) { const m = p.m; p.mat('plain', 'rust', blend(COL.graphite, COL.rust, r() * .5), { wear: .7 }); m.bar([s, 0, t], [s, h, t], .13); m.bar([s, h, t], [s, h + .15, t + 1.5 * dir], .09); p.mat('plain', 'corrugated', COL.graphite); m.box(s, h, t + 1.7 * dir, .16, h + .14, .38, { bottom: false }); if (r() > .14) { p.mat('lamp', 'concrete', COL.ceramic, { lit: 1 }); m.flat(s - .13, t + 1.7 * dir - .32, s + .13, t + 1.7 * dir + .32, h - .01, 1, true); p.lamp(s, h - .05, t + 1.7 * dir, 2.6, day, 9, h); } }
/** 街面近景：台阶、摊位、箱子、电线、行人 */
function street(p: Pen, s0: number, s1: number, e: number, a: number, day: boolean, r: Rnd, k: number, side: number, c: number) {
  const m = p.m; void a; void day; if (k < TN && (c + k) % 3 === 0) { // 通往上一级的折返楼梯，贴着挡土墙
    const t = tierA(k) + TW - 2.6, s = s0 + CELL * .5, n = 4, H = TH / n; const ls = lots(side, k, c), free = !ls.some(q => q.s0 < s + 7 && q.s1 > s - 7 && q.h > 12); if (free) { p.mat('plain', 'concrete_worn', COL.concrete, { wear: .8 }); for (let i = 0; i < n; i++) { const f = i % 2 ? -1 : 1, A = [s - 5 * f, i * H, t + (i % 2) * 1.5], B = [s + 5 * f, (i + 1) * H, t + (i % 2) * 1.5]; p.stair(A, B, 1.3); m.box(s + 6 * f, (i + 1) * H - .25, t + .75, 1.1, (i + 1) * H, 1.5, { bottom: true }); p.mat('plain', 'rust', COL.graphite); p.railTo([A[0], A[1], A[2] - .6], [B[0], B[1], B[2] - .6], 2); p.mat('plain', 'concrete_worn', COL.concrete, { wear: .8 }); } } }
  for (let i = 0; i < 3; i++) { const s = s0 + 2 + r() * (CELL - 4), q = r(), t = e + 1.5 + r() * 1.2; if (q < .28) stall(p, s, t + .6, r); else if (q < .6) { for (let j = 0; j < 3; j++) { p.mat('plain', r() < .6 ? 'concrete_worn' : 'rust', pick(r, [COL.canvas, COL.alloy, COL.rust, COL.olive]), { wear: .8, seed: r() * 255 }); const w = .35 + r() * .35; m.box(s + j * .95 * (r() - .3), 0, t + (r() - .5), w, .5 + r() * .8, w * .8); } } else if (q < .8) { p.mat('metal', 'rust', blend(COL.rust, COL.vaultBlue, r() * .6), { wear: .8 }); for (let j = 0; j < 3; j++) m.tube(s + j * .68, 0, t + (j % 2) * .3, .29, .88, .29, 9); } }
  p.mat('plain', 'rust', COL.graphite); if (r() < .7) { const s = s0 + r() * CELL; p.cable([s, 5.6, e + .6], [s + (r() - .5) * 14, 7 + r() * 6, tierA(k) + 11], .8, .025); } if (r() < .6) p.cable([s0 + CELL * .25, 5.4, e + .6], [s0 + CELL * .75, 5.4, e + .6], .7, .025, 8);
  const n = Math.floor(r() * 4); for (let i = 0; i < n; i++) person(p, s0 + r() * CELL, 0, e + 2 + r() * 5, r);
}
export function stall(p: Pen, s: number, t: number, r: Rnd) { const m = p.m, w = 1.2 + r(), c = blend(pick(r, [COL.canvas, COL.rust, COL.olive, COL.sand]), COL.concrete, .2); p.mat('plain', 'bark', COL.soil, { wear: .7 }); m.box(s, .75, t, w, .85, .5, { bottom: true }); for (const i of [-1, 1]) { m.bar([s + w * i, 0, t - .5], [s + w * i, 2.3, t - .5], .07); m.bar([s + w * i, 0, t + .6], [s + w * i, 2.0, t + .6], .07); } p.mat('plain', 'plaster', c, { wear: .7, seed: r() * 255 }); const A = [[s - w - .2, 2.0, t + .9], [s + w + .2, 2.0, t + .9], [s + w + .2, 2.4, t - .8], [s - w - .2, 2.4, t - .8]], uv = [[0, 0], [2, 0], [2, 2], [0, 2]]; m.quad(A, [0, .97, .22], uv); m.quad(A, [0, -.97, -.22], uv, .6); for (let i = 0; i < 4; i++) { p.mat('plain', 'dirt', pick(r, [COL.rust, COL.canvas, COL.olive, COL.straw, COL.ceramic]), { wear: .5 }); m.box(s - w + .3 + i * w * .5, .85, t, .16, .98 + r() * .2, .2); } }

// ───────── 谷底街区 ─────────
/** 谷底两排楼之间的主街在 a = 235 一带；靠深渊一侧是临渊道 */
const ROWS: [number, number][] = [[163, 221], [250, 322]];
interface Big { x0: number; x1: number; a0: number; a1: number; h: number; kind: number; seed: number }
export function floorLots(side: number, c: number): Big[] {
  const x0 = c * CELL, r = seeded('谷底', side, c), o: Big[] = []; if (x0 < 250) return o; const lift = LIFTS[side].some(v => v > x0 - 30 && v < x0 + CELL + 30);
  for (const [i, [a0, a1]] of ROWS.entries()) { if (i && lift) continue; let a = a0; while (a < a1 - 9) { let d = 12 + r() * 16; if (a + d > a1 - 9) d = a1 - a; let x = x0 + 2; while (x < x0 + CELL - 8) { let w = 9 + r() * 20; if (x + w > x0 + CELL - 8) w = x0 + CELL - 2 - x; if (r() > .08) { const q = r(); o.push({ x0: x, x1: x + w - (r() < .5 ? 0 : 1.5), a0: a, a1: a + d - (r() < .5 ? .1 : 2.2), h: q < .4 ? 5 + r() * 6 : q < .85 ? 11 + r() * 12 : 24 + r() * 16, kind: Math.floor(r() * 6), seed: Math.floor(r() * 256) }); } x += w; } a += d; } } return o;
}
export function ground(o: Out, side: number, c0: number, c1: number) {
  const p = new Pen(o), m = p.m, lod = o.lod; p.at(0, Y0, 0, side, 0);
  for (let c = c0; c < c1; c++) {
    const x0 = c * CELL, x1 = x0 + CELL, s0 = side > 0 ? x0 : -x1, s1 = side > 0 ? x1 : -x0, r = seeded('谷底面', side, c); if (x0 < 60) continue; const e0 = abyss(side > 0 ? s0 : -s0, side), e1 = abyss(side > 0 ? s1 : -s1, side);
    p.mat('plain', 'concrete_worn', blend(COL.concrete, COL.soil, .35, .8), { seed: c * 13, wear: .85 }); const n = lod > 1 ? 4 : 1; for (let i = 0; i < n; i++) { const a = mix(s0, s1, i / n), b = mix(s0, s1, (i + 1) / n), ea = abyss(a * side, side), eb = abyss(b * side, side); m.quad([[a, 0, ea], [b, 0, eb], [b, 0, A0], [a, 0, A0]], [0, 1, 0], [[a, -ea], [b, -eb], [b, -A0], [a, -A0]], .9); }
    if (e0 > 20 && e1 > 20) { // 临渊边：厚混凝土边梁、护栏、灯
      p.mat('bigwall', 'concrete_worn', blend(COL.concrete, COL.graphite, .15, .85), { seed: 5, wear: .9 }); m.box((s0 + s1) / 2, -7, e0 + .6, CELL / 2, lod > 1 ? 1.1 : 1.2, 1.2, { ao: .5 }); if (lod > 1) { p.mat('plain', 'rust', blend(COL.graphite, COL.rust, .3), { wear: .7 }); if (lod > 2) p.rail(s0, s1, e0 + .5, 1.1, 2.5, .9); lampPost(p, s0 + CELL * .3, e0 + 2.4, true, r); lampPost(p, s0 + CELL * .8, e0 + 2.4, true, r); } else p.lamp(s0 + CELL / 2, 5, e0 + 3, lod ? 5 : 9, true); }
    for (const b of floorLots(side, c)) { const q = seeded('谷底楼', b.seed, b.x0, b.a0), a = side > 0 ? b.x0 : -b.x1, d = side > 0 ? b.x1 : -b.x0, sty = (['slumflat', 'flat', 'plant', 'shop', 'flatOld', 'office'] as StyName[])[b.kind], L: Lot = { s0: a, s1: d, t0: b.a0, t1: b.a1, y: Y0, h: b.h, n: 0, kind: 0, sty, layer: pick(q, WALLS), tint: tintOf(q), seed: b.seed, wear: .5 + q() * .45, lit: lived(q), soot: q() < .3 ? q() * .7 : 0 };
      p.mat(sty, L.layer, L.tint, wear(L)); if (!lod) { m.wall(a, b.a0, d, b.a0, 0, b.h, { v0: 0 }); m.wall(d, b.a0, d, b.a1, 0, b.h, { v0: 0 }); m.wall(d, b.a1, a, b.a1, 0, b.h, { v0: 0 }); m.wall(a, b.a1, a, b.a0, 0, b.h, { v0: 0 }); p.mat('roof', 'concrete_worn', blend(COL.concrete, COL.soil, .35, .8), { wear: .7 }); m.flat(a, b.a0, d, b.a1, b.h); continue; }
      p.block(a, d, b.a0, b.a1, 0, b.h); roofs(p, L, a, d, b.a0, b.a1, b.h, q); if (b.h > 16 && q() < .6) { const f = .3 + q() * .3; p.mat(sty, L.layer, blend(L.tint, COL.concrete, .3), { ...wear(L), seed: b.seed + 9 }); const s = mix(a, d, f), h = 3 + q() * 8; p.block(s, d, b.a0 + 1.5, b.a1 - 1.5, b.h, b.h + h, { v0: 0 }); roofs(p, L, s, d, b.a0 + 1.5, b.a1 - 1.5, b.h + h, q); } }
    if (lod < 2) { p.lamp(s0 + CELL / 2, 6, 235, lod ? 5 : 9, true); continue; }
    for (let i = 0; i < 2; i++) { lampPost(p, s0 + CELL * (.2 + .5 * i), 225, true, r); lampPost(p, s0 + CELL * (.45 + .5 * i), 246, true, r, -1); }
    // 沿主街架空的管廊：四根管子，每 20 米一个门架
    p.mat('plain', 'rust', blend(COL.graphite, COL.alloy, .3), { wear: .8 }); for (let i = 0; i < 2; i++) { const s = s0 + CELL * (.25 + i * .5); m.bar([s, 0, 247.5], [s, 9.4, 247.5], .35); m.bar([s, 0, 242.5], [s, 9.4, 242.5], .35); m.bar([s, 9.2, 241.6], [s, 9.2, 248.4], .4); } for (const [t, q, c2] of [[243, .42, COL.alloy], [244.5, .55, COL.rust], [246.2, .34, COL.concrete], [247.3, .3, COL.vaultBlue]] as [number, number, C3][]) { p.mat('metal', 'rust', blend(c2, COL.concrete, .3, .85), { wear: .8, seed: t * 3 }); p.pipe([s0, 9.5 + q, t], [s1, 9.5 + q, t], q, lod > 2 ? 9 : 6); }
    if (lod > 2) { for (let i = 0; i < 6; i++) { const s = s0 + r() * CELL, t = 227 + r() * 14, q = r(); if (q < .3) stall(p, s, r() < .5 ? 226 : 239, r); else if (q < .45) truck(p, s, t, r); else if (q < .7) { p.mat('metal', 'corrugated', blend(pick(r, [COL.rust, COL.vaultBlue, COL.olive, COL.alloy]), COL.concrete, .3), { wear: .8, seed: r() * 255 }); m.box(s, 0, 227, 3, 2.6, 1.25); } } const n = 3 + Math.floor(r() * 7); for (let i = 0; i < n; i++) person(p, s0 + r() * CELL, 0, 224 + r() * 22, r); for (let i = 0; i < 2; i++) person(p, s0 + r() * CELL, 0, e0 + 3 + r() * 12, r); }
  }
}
export function truck(p: Pen, s: number, t: number, r: Rnd) { const m = p.m, c = blend(pick(r, [COL.olive, COL.canvas, COL.graphite, COL.rust]), COL.soil, .3); p.mat('plain', 'rust', COL.graphite, { wear: .8 }); m.box(s, .5, t, 3.4, .95, 1.05, { bottom: true }); for (const i of [-2.4, -1.2, 2.3]) for (const j of [-1, 1]) m.limb([[s + i, .5, t + j * .75], [s + i, .5, t + j * 1.1]], [.5, .5], 9, true); p.mat('metal', 'corrugated', c, { wear: .8, seed: r() * 255 }); m.box(s - 1, .95, t, 2.3, 2.7, 1.15); p.mat('shop', 'corrugated', blend(c, COL.concrete, .2), { wear: .6, lit: 0 }); m.box(s + 2.3, .95, t, .85, 2.4, 1.05); }

// ───────── 下层建筑群：挂在深渊两壁 ─────────
export const LOW: [number, number] = [1100, 3500];
/** 深渊壁上的房子、栈道、管束。灯往下越来越稀，到海平面以下看不见 */
export function lower(o: Out, side: number, x0: number, x1: number) {
  const p = new Pen(o), m = p.m, lod = o.lod, S = 26; for (let lv = 0; lv < 13; lv++) { const y = Y0 - 34 - lv * 27, thin = 1 - lv / 14; p.at(0, y, 0, side, 0);
    for (let x = Math.max(LOW[0], Math.floor(x0 / S) * S); x < Math.min(LOW[1], x1); x += S) { if (x < x0) continue; const mid = x + S / 2, r = seeded('下层', side, lv, x), edge = Math.abs(mid - 2100) / 1200, wall = abyss(mid, side); if (r() > thin * (1.15 - edge * .8)) continue; const s0 = side > 0 ? x : -x - S, s1 = s0 + S, w0 = wall + .5;
      // 栈道：贴壁的钢架走道
      if (lod) { p.mat('plain', 'concrete_worn', blend(COL.concrete, COL.graphite, .3), { wear: .8 }); m.box((s0 + s1) / 2, -.35, w0 - 1.6, S / 2, 0, 2.1, { bottom: true, ao: .7 }); if (lod > 1) { p.mat('plain', 'rust', COL.graphite, { wear: .7 }); for (const s of [s0 + 3, s0 + S / 2, s1 - 3]) m.bar([s, -.4, w0 - 3.4], [s, -4, w0 + .6], .3); p.rail(s0, s1, w0 - 3.6, 0, lod > 2 ? 2.2 : 6); } }
      if (r() < .82) { const w = 8 + r() * 15, d = 5 + r() * 8, h = 6 + Math.floor(r() * 5) * 3, a = s0 + r() * (S - w), t = w0 - 3.4 - d * .4, q = tintOf(r); p.mat(pick(r, ['slumflat', 'flat', 'plant', 'flatOld'] as StyName[]), pick(r, WALLS), q, { seed: r() * 255, wear: .8, lit: lived(r) }); p.block(a, a + w, t, w0 + 2, .2, h, { back: false, floor: true }); p.mat('roof', 'concrete_worn', blend(COL.concrete, COL.soil, .4, .7), { wear: .8 }); p.top(a, a + w, t, w0 + 2, h); if (lod > 1) { p.mat('plain', 'rust', blend(COL.graphite, COL.rust, .4), { wear: .8 }); for (const s of [a + 1, a + w - 1]) m.bar([s, .2, t + .5], [s, -6, w0 + 1], .45); } }
      const L = lod > 1 ? 2 : 1; for (let i = 0; i < L; i++) if (r() < .85) p.lamp(s0 + (i + .5) * S / L, 3.2, w0 - 3, lod > 1 ? 2.4 : 5, true, lod > 1 ? 7 : 0, 3.1); if (lod > 2 && r() < .5) person(p, s0 + r() * S, 0, w0 - 2.2, r); } }
  // 竖向管束和通风竖井，一直扎进黑暗里
  for (let x = Math.ceil(Math.max(LOW[0], x0) / 130) * 130; x < Math.min(LOW[1], x1); x += 130) { const r = seeded('竖管', side, x), w = abyss(x, side), s = side * x; p.at(0, 0, 0, side, 0); for (let i = 0; i < 4; i++) { const q = .7 + r() * 1.5; p.mat('metal', 'rust', blend(pick(r, [COL.alloy, COL.rust, COL.concrete]), COL.graphite, .3), { wear: .8, seed: r() * 255 }); p.pipe([s + i * 4.4, Y0 - 6, w - q], [s + i * 4.4, -900, w - q], q, lod > 1 ? 9 : 5); } }
}
void clamp; void TH; void ABYSS; void YWALL;
