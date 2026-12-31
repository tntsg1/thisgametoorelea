// 设计图补的两样大东西（照 925、926、935、939 章，尺寸和样子都是推测）：
// 1. 大理石山：石山外面修成一层层削平的大理石台地，台地上种着修剪的柏树，主台阶从正中切过。
// 2. 八条百米大道：两边铺大理石步道，插军旗，立铜像，种树；南大道和西大道上有操练的方阵和装甲车；举火把的那几章街上全是人。
import { RoadCls } from '../../site.ts';
import { place } from '../../kit.ts';
import { tree } from '../../roads.ts';
import { BLACK, COPPER, MARBLE, MC, PAVE, Pen, STONES, Site, banner, face, gold, jig, mix, mx, post, rng, sedan, slabs, st, statue, type Mesh, type P, type RGB } from './kit.ts';
import { FLIGHTS, FOOT, GATES, GRAND_HW, INNER_AVE, LINES, STAIR, T, TOP, U, WALLH, airD, base, cityD, guardD, hillAt, schoolD, stairY, stationD, torches, wallD } from './plan.ts';
type KitEra = Parameters<Parameters<typeof place>[3]>[1];

// ───────── 大理石山 ─────────
const CY = -30, N = 144, HALF = STAIR.w + 8;
/** 台地的标高：从山脚往上每层十一米半，最上一层接高台的石墙 */
const LEVEL: number[] = (() => { const o: number[] = [], top = TOP - WALLH + 1.6, n = 12; for (let k = 0; k <= n; k++) o.push(mix(FOOT + 2.4, top, k / n)); return o; })();
/** 第 k 圈墙的墙顶：墙里侧的地面最高就到下一层的标高 */ const crest = (k: number): number => (k + 1 < LEVEL.length ? LEVEL[k + 1] : LEVEL[k] + 2) + .8;
let memo: P[][] | undefined;
/** 每一层在每个方向上的外沿（局部坐标）：地面高过这一层的最远处，壳子就不会被地面顶穿 */
function rings(): P[][] {
  if (memo) return memo; const o: P[][] = LEVEL.map(() => []);
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), hs: number[] = [];
    for (let r = 60; r <= 700; r += 3) { const s = c * r, t = CY + d * r, q = U(s, t); hs.push(hillAt(q[0], q[1], base(q[0], q[1]))); }
    LEVEL.forEach((y, k) => { let j = hs.length - 1; while (j > 0 && hs[j] < y - .6) j--; let r = 60 + j * 3 + 4; if (k && o[k - 1][i]) r = Math.min(r, Math.hypot(o[k - 1][i][0], o[k - 1][i][1] - CY) - 4); o[k][i] = [c * r, CY + d * r]; });
  }
  return memo = o;
}
/** 台阶走廊里的点挪到走廊边上 */
const clip = (p: P): P => p[1] > 0 && Math.abs(p[0]) < HALF ? [p[0] < 0 ? -HALF : HALF, p[1]] : p;
const CYPRESS = (p: Pen, h: number, seed: number): void => { const m = p.f(); m.mat('plain', 'bark', MC.soil); m.box(0, -.4, 0, .16, 1.2, .16); m.mat('plain', 'grass', mx(MC.olive, MC.graphite, .25, .8 + (seed % 5) * .05), { wear: .5, green: .4 }); m.tube(0, .8, 0, h * .14, h * .55, h * .11, p.lod > 1 ? 9 : 5, false); m.tube(0, h * .55, 0, h * .11, h, .05, p.lod > 1 ? 9 : 5, false); };
function shell(p: Pen): void {
  const m = p.f(), lod = p.lod, R = rings(), y0 = p.y, step = lod > 1 ? 1 : 2;
  for (let k = 0; k < LEVEL.length; k++) {
    const y = crest(k) - y0, below = (k ? LEVEL[k] : FOOT - 6) - y0;
    for (let i = 0; i < N; i += step) {
      const j = (i + step) % N, a = clip(R[k][i]), b = clip(R[k][j]); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .5 || a[0] * b[0] < 0 && a[1] > 0 && b[1] > 0 /* 不横跨台阶 */) continue;
      const nx = b[1] - a[1], nz = a[0] - b[0], l = Math.hypot(nx, nz) || 1, out = (nx * a[0] + nz * (a[1] - CY)) < 0 ? -1 : 1, n = [nx / l * out, 0, nz / l * out];
      /* 立面：一块块开出来的大石，深浅不一 */ slabs(m, jig(STONES[(i * 7 + k) % 3], .9 + ((i * 13 + k * 5) % 7) * .022), i + k, .3); face(m, [[a[0], below, a[1]], [b[0], below, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]], n);
      /* 平台：往里铺到上一层的墙根 */ const c = clip(k + 1 < LEVEL.length ? R[k + 1][i] : [R[k][i][0] * .8, CY + (R[k][i][1] - CY) * .8]), d = clip(k + 1 < LEVEL.length ? R[k + 1][j] : [R[k][j][0] * .8, CY + (R[k][j][1] - CY) * .8]);
      st(m, jig(PAVE, .97), k + 2, .35); face(m, [[a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], [c[0], y, c[1]]], [0, 1, 0]);
      if (lod < 1) continue;
      /* 檐口：一条挑出来的白石线，下面压出阴影 */ const e = 1.3, A: P = [a[0] + n[0] * e, a[1] + n[2] * e], B: P = [b[0] + n[0] * e, b[1] + n[2] * e];
      st(m, jig(MARBLE, 1.04), 4, .15); face(m, [[A[0], y - .9, A[1]], [B[0], y - .9, B[1]], [B[0], y + .5, B[1]], [A[0], y + .5, A[1]]], n); face(m, [[A[0], y + .5, A[1]], [B[0], y + .5, B[1]], [b[0], y + .5, b[1]], [a[0], y + .5, a[1]]], [0, 1, 0]);
      /* 墙垛 */ if (lod > 1 && i % (lod > 2 ? 2 : 6) === 0) { const q = m.sub(a[0] + n[0] * .5, 0, a[1] + n[2] * .5, n[2], -n[0]); st(m, jig(MARBLE, .97), 6, .2); m.box(0, below, 0, 1.4, y - .9, .9, { top: false }); q(); }
    }
    /* 台阶两侧切出来的侧墙 */ for (const side of [-1, 1]) {
      const cross = (ring: P[]): number => { let t = 0; for (let i = 0; i < N; i++) { const a = ring[i], b = ring[(i + 1) % N]; if ((a[0] - side * HALF) * (b[0] - side * HALF) > 0) continue; const u = (side * HALF - a[0]) / (b[0] - a[0] || 1), v = a[1] + (b[1] - a[1]) * u; if (v > t) t = v; } return t; };
      const t1 = cross(R[k]), t0 = k + 1 < LEVEL.length ? cross(R[k + 1]) : STAIR.t0 - 10; if (t1 <= t0) continue;
      slabs(m, jig(STONES[1], .95), k, .3); face(m, [[side * HALF, stairY(t0) - 24 - y0, t0], [side * HALF, below - 4, t1], [side * HALF, y + .5, t1], [side * HALF, y + .5, t0]], [-side, 0, 0]); face(m, [[side * HALF, stairY(t0) - 24 - y0, t0], [side * HALF, below - 4, t1], [side * HALF, y + .5, t1], [side * HALF, y + .5, t0]], [side, 0, 0]);
    }
  }
}
/** 台阶两边的侧台：一段台阶配一级大理石台座，把台阶两旁垫土的斜坡包起来 */
function flanks(p: Pen): void {
  const m = p.f(), y0 = p.y, one = (STAIR.t1 - STAIR.t0) / FLIGHTS, ground = (s: number, t: number): number => { const q = U(s, t); return hillAt(q[0], q[1], base(q[0], q[1])); };
  for (let k = 0; k < FLIGHTS; k++) for (const e of [-1, 1]) for (const [s0, s1, lift] of [[35, 56, 2.2], [56, 82, -1]] as const) {
    const t0 = STAIR.t0 + k * one - (k ? 0 : 6), t1 = STAIR.t0 + (k + 1) * one; let hi = -1e9, lo = 1e9;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const h = ground(e * mix(s0, s1, i / 4), mix(t0, t1, j / 4)); hi = Math.max(hi, h); lo = Math.min(lo, h); }
    const top = Math.max(hi + .8, stairY(t0 + 4) + lift), sc = e * (s0 + s1) / 2, w = (s1 - s0) / 2;
    slabs(m, jig(STONES[(k + (e > 0 ? 1 : 0)) % 3], lift > 0 ? 1 : .94), k + 3, .3); m.box(sc, lo - 4 - y0, (t0 + t1) / 2, w, top - y0, (t1 - t0) / 2, { top: false }); st(m, jig(PAVE, .97), k, .35); m.flat(sc - w, t0, sc + w, t1, top - y0);
    st(m, jig(MARBLE, 1.04), 4, .15); m.box(sc, top - y0 - .9, t1 + .2, w + .7, top - y0 + .5, .9, { bottom: true });
  }
}
/** 由 hill.ts 调用：S 是石山的局部坐标 */
export function mountain(S: Site): void {
  footRing(S);
  S.put(0, 0, 0, 640, 0, p => shell(p)); S.put(0, 0, 0, 640, 0, p => flanks(p));
  const R = rings(), r = rng('kx-terrace');
  for (let k = 0; k < LEVEL.length - 1; k += 2) for (let i = 0; i < N; i += 4) {
    const a = R[k][i], b = R[k + 1][i], s = (a[0] + b[0]) / 2, t = (a[1] + b[1]) / 2; if (t > 0 && Math.abs(s) < HALF + 8 || Math.hypot(a[0] - b[0], a[1] - b[1]) < 9 || r() < .25) continue;
    const h = 6 + r() * 4, seed = k * N + i; S.put(s, t, r() * 6, h * .5, 1, p => CYPRESS(new Pen(p.m, p.lf, p.lod, p.gy, p.x, p.z, p.a, crest(k)), h, seed));
  }
  /* 台地边上的灯：夜里也看得出一层层的山 */ for (let k = 0; k < LEVEL.length; k += 2) for (let i = k % 4; i < N; i += 6) {
    const a = R[k][i]; if (a[1] > 0 && Math.abs(a[0]) < HALF + 6) continue; const s = a[0] * .985, t = CY + (a[1] - CY) * .985, q = U(s, t), h = crest(k) - hillAt(q[0], q[1], base(q[0], q[1])) + 2.5;
    S.put(s, t, 0, 2, 0, p => { const m = p.f(); m.mat('lamp', 'concrete', [1, .76, .46], { lit: .9 }); m.box(0, crest(k) + 1 - p.y, 0, .5, crest(k) + 2 - p.y, .5); }); S.e.items.at(-1)!.lamps = [q[0], q[1], h, 60, 34];
  }
  /* 山脚一圈石板地，广场那一面另有铺装 */ const foot = R[0];
  for (let i = 0; i < N; i += 2) { const j = (i + 2) % N, a = foot[i], b = foot[j]; if (a[0] * b[0] < 0 && a[1] > 0 || a[1] > 560 || b[1] > 560) continue; const out = (p: P): P => { const r = Math.hypot(p[0], p[1] - CY), k = Math.max(r + 40, 648) / r; return [p[0] * k, CY + (p[1] - CY) * k]; }; S.area([a, b, out(b), out(a)], jig(PAVE, .93), 1); }
}

// ───────── 百米大道 ─────────
const HW = GRAND_HW, MAIN = new Set(['axisS', 'axisW']);
/** 低面数的人：两条腿合一、身子、头 */
const soldier = (m: Mesh, s: number, t: number, y: number): void => { m.box(s, y, t, .14, y + .85, .2, { top: false }); m.box(s, y + .85, t, .2, y + 1.52, .28); m.box(s, y + 1.54, t, .15, y + 1.86, .15); };
/** 方阵：十排八列；远处压成一块 */
function phalanx(p: Pen, lod: number): void {
  const m = p.f(); m.mat('plain', 'plaster', mx(MC.graphite, MC.olive, .35, .8), { wear: .3 });
  if (lod < 1) { m.box(0, 0, 0, 11, 1.7, 9); return; }
  for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) { const s = (i - 4.5) * 2.2, t = (j - 3.5) * 2.2, y = p.h(s, t) + .1; if (lod < 2.5) m.box(s, y, t, .18, y + 1.8, .28, { top: false }); else soldier(m, s, t, y); }
  m.mat('metal', 'concrete', mx(MC.alloy, MC.graphite, .4), { wear: .3 }); m.box(13.4, 0, 0, .06, 5.2, .06); const q = p.at(13.4, 0, Math.PI / 2, true).f(); banner(q, p.lod, 0, 3, 5.2, 0, .9);
}
/** 装甲车：车体、炮塔、炮管、八个轮子 */
function armor(p: Pen): void {
  const m = p.f(), c = mx(MC.olive, MC.graphite, .42, .85); m.mat('metal', 'concrete', c, { wear: .45 }); m.box(0, .7, 0, 3.6, 1.9, 1.45, { bottom: true }); m.box(-.3, 1.9, 0, 1.4, 2.65, 1); m.box(2.4, 2.15, 0, 1.6, 2.35, .1);
  m.mat('plain', 'plaster', BLACK, { wear: .4 }); if (p.lod > 1) for (let i = 0; i < 4; i++) for (const e of [-1, 1]) m.box(-2.6 + i * 1.75, 0, e * 1.5, .6, 1.2, .25); else for (const e of [-1, 1]) m.box(0, 0, e * 1.5, 3.3, 1.1, .25);
}
function flag(p: Pen, black: boolean): void {
  const m = p.f(), lod = p.lod; if (lod) { st(m, STONES[1], 2); m.box(0, -.5, 0, .9, 1.4, .9); } m.mat('metal', 'concrete', mx(MC.alloy, MC.graphite, .45), { wear: .25 }); m.box(0, 1.4, 0, .22, 24, .22, { top: false }); if (lod) { gold(m); m.box(0, 24, 0, .45, 24.9, .45); }
  const q = p.at(0, 0, Math.PI / 2, true).f(); if (black) { q.mat('plain', 'plaster', BLACK, { wear: .2 }); for (const e of [-1, 1]) face(q, [[-2.3, 10, e * .3], [2.3, 10, e * .3], [2.3, 23, e * .3], [-2.3, 23, e * .3]], [0, 0, e]); } else banner(q, lod, 0, 10, 23, -.3, 2.3);
}
const clipped = (p: Pen, seed: number): void => { const m = p.f(); m.mat('plain', 'bark', mx(MC.soil, MC.graphite, .3)); m.box(0, -.3, 0, .22, 2.4, .22, { top: false }); if (p.lod > 2 && p.lf) { tree(p.m, p.lf, p.x, p.y, p.z, 7, rng(seed), 2); return; } m.mat('plain', 'grass', mx(MC.olive, MC.graphite, .15, .9), { wear: .5, green: .5 }); m.tube(0, 2.2, 0, 1.9, 4.4, 2.1, p.lod > 1 ? 8 : 5, false); m.tube(0, 4.4, 0, 2.1, 6.4, .2, p.lod > 1 ? 8 : 5, false); };
const torchCrowd = (p: Pen, seed: number, hw: number): void => {
  const m = p.f(), r = rng(seed * 31 + 7), near = p.lod > 2.5, n = near ? 90 : p.lod ? 24 : 10, at: number[][] = [];
  for (let i = 0; i < n; i++) at.push([(r() - .5) * 58, (r() - .5) * (hw * 2 - 22)]);
  if (p.lod) { m.mat('plain', 'plaster', mx(MC.graphite, MC.soil, .4), { wear: .4 }); for (const [s, t] of at) { const y = p.h(s, t) + .1; if (near) soldier(m, s, t, y); else m.box(s, y, t, .2, y + 1.8, .28, { top: false }); } }
  m.mat('lamp', 'concrete', [1, .56, .2], { lit: .95 }); const k = p.lod ? .13 : .4; for (const [s, t] of at) { const y = p.h(s, t) + 2.2; m.box(s + .3, y, t, k, y + k * 2.4, k); }
};
/** 石板：人行带浅，车行带深一档 */
const WALK: RGB = mx(MC.concrete, MC.sand, .42, .98), LANE: RGB = mx(MC.concrete, MC.sand, .36, .74), EDGE: RGB = mx(MC.concrete, MC.sand, .4, 1.08);
/** 沿路铺一段：t0 到 t1 之间的一条，贴着地面 */
const strip = (p: Pen, len: number, t0: number, t1: number, lift: number): void => { const m = p.f(), n = p.lod > 1 ? 6 : p.lod ? 3 : 1; for (let k = 0; k < n; k++) { const s0 = -len / 2 - .4 + k * (len + .8) / n, s1 = s0 + (len + .8) / n; face(m, [[s0, p.h(s0, t0) + lift, t0], [s1, p.h(s1, t0) + lift, t0], [s1, p.h(s1, t1) + lift, t1], [s0, p.h(s0, t1) + lift, t1]], [0, 1, 0]); } };
/** 一段六十米上下：(x, z) 是路中线上的一点，a 是路的方向。inner 是老城里的一段：远处只画路面和旗杆 */
function stretch(S: Site, x: number, z: number, a: number, len: number, i: number, hw: number, main: boolean, inner: boolean, lift: number, ch: number): void {
  const c = Math.cos(a), d = Math.sin(a), at = (s: number, t: number): P => [x + c * s - d * t, z + d * s + c * t], free = (s: number, t: number): boolean => { const [X, Z] = at(s, t); return wallD(X, Z) > 60 && cityD(X, Z) < 0 && stationD(X, Z) > 40 && airD(X, Z) > 60 && guardD(X, Z) > 30 && schoolD(X, Z) > 30; };
  if (cityD(x, z) > 0 || wallD(x, z) < 24) return; const mourn = ch >= T.mourn && ch < T.calm, fire = torches(ch), mid = hw >= 30, side = mid ? 13 : 6;
  S.put(x, z, a, 75, 0, p => {
    const m = p.f(); st(m, WALK, 3, .3); for (const e of [-1, 1]) strip(p, len, e * (hw - side), e * (hw - .6), lift);
    st(m, LANE, 5, .4); strip(p, len, -(hw - side), hw - side, lift); if (!p.lod) return; st(m, EDGE, 4, .25); for (const t of [-(hw - side), 0, hw - side]) strip(p, len, t - .45, t + .45, lift + .06);
  });
  if (!free(0, 0)) return; const near = inner ? 2 : 1;
  for (const e of [-1, 1]) {
    S.put(...at(0, e * (hw - 3)), a, 14, 0, p => flag(p, mourn));
    if (mid) for (let k = 0; k < 4; k++) S.put(...at(-22 + k * 15, e * (hw - 10)), a, 4, near, p => clipped(p, i * 8 + k));
    for (const s of [-15, 15]) S.put(...at(s, e * (hw - (mid ? 6.5 : 4))), a, 2, 2, p => post(p.f(), p.lod, true, 9, true));
    if (mid && i % 4 === 2) S.put(...at(7, e * (hw - 14.5)), a + (e > 0 ? -Math.PI / 2 : Math.PI / 2), 5, near, p => statue(p, 6, i * 5 + e + 2, { c: i % 8 === 2 ? mx(COPPER, MC.graphite, .3) : undefined }));
  }
  if (fire) { if (mid && i < 30) S.put(x, z, a, 46, inner ? 2 : 0, p => torchCrowd(p, i, hw)); return; }
  if (mourn || !mid) return;
  if (main && !inner && i >= 2 && i <= 9 && i % 2 === 0) for (const t of [-18, 18]) S.put(...at(0, t), a, 16, 0, p => phalanx(p, p.lod));
  else if (main && !inner && i >= 11 && i <= 14) for (const t of [-9, 9]) for (const s of [-18, 4, 26]) S.put(...at(s, t), a, 5, 1, armor);
  else if (i % 2) for (const [k, t] of [[0, -22], [1, -8], [2, 9], [3, 23]] as const) S.put(...at((i * 37 + k * 17) % 44 - 22, t), a + (t > 0 ? Math.PI : 0), 3, 2, p => sedan(p, i * 4 + k));
}
/** 不开城门的大道在里环边上收成一个圆形小广场：当中一座铜像，四周一圈军旗 */
function roundEnd(S: Site, x: number, z: number, ch: number): void {
  const R = 56, mourn = ch >= T.mourn && ch < T.calm;
  S.put(x, z, 0, R + 4, 0, p => {
    const m = p.f(), n = p.lod > 1 ? 32 : 16, ring = (r0: number, r1: number, lift: number): void => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; face(m, [[a, r0], [a, r1], [b, r1], [b, r0]].map(([w, r]) => { const s = Math.cos(w!) * r!, t = Math.sin(w!) * r!; return [s, p.h(s, t) + lift, t]; }), [0, 1, 0]); } };
    st(m, WALK, 3, .3); ring(34, R, .55); st(m, LANE, 5, .4); ring(9, 34, .55); st(m, EDGE, 4, .25); ring(32.5, 34, .62); ring(R - 1.5, R, .62); ring(0, 9, .7);
  });
  S.put(x, z, 0, 6, 1, p => { const m = p.f(); slabs(m, STONES[1], 2); m.box(0, -.5, 0, 5, 1.2, 5); statue(p, 12, Math.round(x + z) & 1023, { c: mx(COPPER, MC.graphite, .3) }); });
  for (let k = 0; k < 8; k++) { const w = (k + .5) / 8 * Math.PI * 2; S.put(x + Math.cos(w) * 43, z + Math.sin(w) * 43, w + Math.PI / 2, 14, 0, p => flag(p, mourn)); }
}
/** 山脚的环形广场：八条大道都接在这一圈上。广场那一面已经有铺装。由 mountain 调用 */
function footRing(S: Site): void {
  const n = 64, pt = (i: number, k: number): P => { const a = i / n * Math.PI * 2; return [Math.cos(a) * (655 + k), 10 + Math.sin(a) * (640 + k)]; };
  for (let i = 0; i < n; i++) {
    const a = pt(i, 0), b = pt(i + 1, 0), s = (a[0] + b[0]) / 2, t = (a[1] + b[1]) / 2; if (Math.abs(s) < 250 && t > 560) continue;
    const q = U(s, t); S.put(s, t, 0, 70, 0, p => {
      const m = p.f(), band = (k0: number, k1: number, lift: number): void => { const c = [pt(i, k0), pt(i + 1, k0), pt(i + 1, k1), pt(i, k1)]; face(m, c.map(v => { const w = U(v[0], v[1]), dx = w[0] - q[0], dz = w[1] - q[1], cs = Math.cos(p.a), sn = Math.sin(p.a), u = cs * dx + sn * dz, r = -sn * dx + cs * dz; return [u, p.h(u, r) + lift, r]; }), [0, 1, 0]); };
      st(m, LANE, 5, .4); band(-16, 16, .6); st(m, WALK, 3, .3); band(16, 28, .6); band(-28, -16, .6); st(m, EDGE, 4, .25); band(-16.5, -15.5, .68); band(15.5, 16.5, .68);
    });
  }
}
const WHEN = [T.torch, T.quiet, T.mourn, T.calm, T.war, T.peace, T.winter, T.wedding];
/** 每条大道（老城里和老城外各算一段）一个场地：场地只是路面那一长条，不占街坊 */
export const avenues = [...LINES.filter(l => l.hw === HW && l.cls === RoadCls.Art), ...INNER_AVE].map((l, k) => {
  const inner = INNER_AVE.includes(l), side = (w: number): P[] => l.pts.map((q, i) => { const a = l.pts[Math.max(0, i - 1)], b = l.pts[Math.min(l.pts.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / n * w, q[1] + (b[0] - a[0]) / n * w]; });
  const end = !inner && !GATES.some(g => g.id === l.id) ? l.pts[l.pts.length - 1] : undefined;
  return place('kaixuan:ave-' + l.id, [...side(l.hw), ...side(-l.hw).reverse()], WHEN, (ch, e: KitEra) => {
    const S = new Site(e, [0, 0], 0), P0 = l.pts, L0 = P0.slice(1).map((q, i) => Math.hypot(q[0] - P0[i]![0], q[1] - P0[i]![1])), total = L0.reduce((a, b) => a + b, 0), n = Math.max(1, Math.ceil(total / 60)), len = total / n;
    for (let i = 0; i < n; i++) { let d = (i + .5) * len, j = 0; while (j < L0.length - 1 && d > L0[j]!) d -= L0[j++]!; const a = P0[j]!, b = P0[j + 1]!, u = d / (L0[j] || 1); stretch(S, mix(a[0], b[0], u), mix(a[1], b[1], u), Math.atan2(b[1] - a[1], b[0] - a[0]), len, i, l.hw, MAIN.has(l.id), inner, .34 + (k % 8) * .012, ch); }
    if (end) roundEnd(S, end[0], end[1], ch);
  });
});
