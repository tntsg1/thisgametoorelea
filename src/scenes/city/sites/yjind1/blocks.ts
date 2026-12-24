// 一号工业区的通用街坊：按厂区给不同的厂房和设备，全部是 fab.ts 的洁净工业建筑。理想城西北的厂区也用它。推测。
import { M, add, fit, jit, lots, pick, type Block, type Ctx, type RGB } from '../../city.ts';
import { FAB } from '../../fab.ts';
import { rng } from '../../../../shared/noise.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';

const CLEAN = { wear: .05, green: 0, soot: 0, keep: 1, lean: 0, fallen: false, roof: 'concrete' as const, mat: 'concrete' as const };
type Tag = 'fabA' | 'fabB' | 'fabC' | 'fabCol' | 'fabBall' | 'fabDrum' | 'fabSilo' | 'fabCool';
/** 屋面：一半白，三成铺满深蓝的太阳能板，其余银灰 */ const SOLAR: RGB = mx(MC.vaultBlue, MC.graphite, .42, .62), BLUE: RGB = mx(MC.vaultBlue, MC.alloy, .3, 1.05), roofs = (r: () => number): RGB => { const t = r(); return t < .5 ? pick(r, [FAB.WHITE, FAB.PALE]) : t < .8 ? SOLAR : FAB.SILVER; };
/** 各厂区里几种房子的比例 */
const MIX: Record<number, [Tag, number][]> = { 0: [['fabA', .7], ['fabC', .3]], 1: [['fabB', .55], ['fabA', .35], ['fabBall', .1]], 2: [['fabA', .6], ['fabB', .22], ['fabCool', .06], ['fabCol', .12]], 3: [['fabCol', .34], ['fabDrum', .26], ['fabBall', .2], ['fabA', .2]], 4: [['fabC', .42], ['fabB', .26], ['fabSilo', .16], ['fabCol', .16]], 5: [['fabA', 1]], 6: [['fabA', .42], ['fabC', .26], ['fabB', .14], ['fabCol', .1], ['fabDrum', .08]] };
/** k 是厂区编号，6 是理想城里的混合厂区；amp 是高度倍数 */
export function fab(c: Ctx, k: number, amp = 1): boolean {
  const { r, bl } = c, T = MIX[k], base = r(); let tag: Tag = 'fabA', u = 0; for (const [t, p] of T) { u += p; if (base < u) { tag = t; break; } }
  const put = (f: { x: number; z: number; ux: number; uz: number; a: number; b: number }, t: Tag, h: number) => add(c, f, h, M.Custom, 'plain', { ...CLEAN, tag: t, dir: k === 6 ? Math.floor(r() * 5) : k, tint: jit(r, pick(r, r() < .74 ? [FAB.WHITE, FAB.PALE] : r() < .7 ? [FAB.SILVER] : [BLUE]), .035), rtint: jit(r, roofs(r), .04), lit: .75 + r() * .25, seed: Math.floor(r() * 65535) });
  if (tag === 'fabA' || tag === 'fabB' || tag === 'fabC') { const size = 15000 + r() * 26000; for (const q of lots(bl.lot, size, 16, r)) { const f = fit(q, 210, 78, .94); if (!f || f.b < 11) continue; const t: Tag = r() < .8 ? tag : pick(r, ['fabA', 'fabB', 'fabC'] as Tag[]); const h = (t === 'fabB' ? f.b * (.62 + r() * .25) : 17 + r() * 22) * amp; put(f, t, Math.max(15, h)); } return true; }
  // 设备场：一半街坊一格格排开同一种设备，边上留一座厂房
  const cell = tag === 'fabCol' ? 5200 : tag === 'fabCool' ? 15000 : tag === 'fabSilo' ? 7000 : 3300 + r() * 2600; for (const q of lots(bl.lot, cell, 9, r)) { const s = tag === 'fabSilo' || tag === 'fabCol', f = fit(q, s ? 62 : 46, s ? 34 : 46, .84); if (!f || f.b < 8) continue; if (r() < .1) { put(f, 'fabA', 14 + r() * 8); continue; } if (!s) f.a = f.b = Math.min(f.a, f.b); put(f, tag, tag === 'fabCol' ? 60 + r() * r() * 170 : tag === 'fabCool' ? f.a * 2.5 : tag === 'fabSilo' ? 34 + r() * 26 : tag === 'fabDrum' ? f.a * (.55 + r() * .4) : f.a * 2.3); } return true;
}
const WHITE = FAB.WHITE, SILVER = FAB.SILVER, BOX = [WHITE, SILVER, FAB.PALE, mx(MC.vaultBlue, MC.alloy, .35, .9), FAB.LEAD, mx(MC.hazard, MC.ceramic, .3, .92)];
/** 街坊边上的东西：管廊、无人货车、码着的货箱、检修机器人 */
export function yard(m: Mesh, bl: Block, y: (x: number, z: number) => number, lod: number, here: (q: { x: number; z: number }) => boolean): void {
  const r = rng(bl.seed * 11 + 3), p = bl.curb, n = p.length, rack = r() < .5 ? Math.floor(r() * n) : -1; for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 50) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, s = Math.sign((bl.c[0] - a[0]) * -uz + (bl.c[1] - a[1]) * ux) || 1, nx = -uz * s, nz = ux * s;
    if (i === rack) { for (let d = 14; d < L - 14; d += 28) { const x = a[0] + ux * (d + 14) + nx * 5, z = a[1] + uz * (d + 14) + nz * 5; if (d + 28 > L - 14 || !here({ x, z })) continue; m.frame(x, y(x, z), z, ux, uz); m.mat('plain', 'concrete', SILVER, { wear: .05 }); for (const e of [-1, 1]) m.box(-14, 0, e * 2.2, .3, 7.4, .3); m.box(-14, 6.9, 0, .3, 7.4, 2.5, { bottom: true }); for (const [j, t, R, h] of [[0, -1.5, .62, 8], [1, 0, .42, 7.9], [2, 1.3, .8, 8.2], [3, -.5, .3, 9.2]] as const) { m.mat('plain', 'concrete', j === 1 ? BOX[3] : j === 3 ? BOX[5] : WHITE, { wear: .05 }); m.limb([[-14, h, t], [14, h, t]], [R, R], lod > 2 ? 10 : 5); } } continue; }
    for (let d = 20 + r() * 30; d < L - 16; d += 26 + r() * 60) { const q = r(), sd = Math.floor(r() * 1e4), x = a[0] + ux * d + nx * 3.4, z = a[1] + uz * d + nz * 3.4; if (!here({ x, z })) continue; const f = lod > 2; m.frame(x, y(x, z), z, ux, uz);
      if (q < .5) { m.mat('plain', 'concrete', WHITE, { wear: .05 }); m.box(0, .5, 0, 6.6, 1.2, 1.25, { bottom: true }); if (sd % 4) { m.mat(f ? 'metal' : 'plain', 'concrete', BOX[sd % 6], { seed: sd, wear: .08 }); m.box(-.5, 1.2, 0, 5.8, 4, 1.22); } if (f) { m.mat('plain', 'concrete', FAB.LEAD, { wear: .05 }); for (const s of [-5, -3.4, 3.4, 5]) for (const e of [-1, 1]) m.limb([[s, .5, e * 1.15 - .16], [s, .5, e * 1.15 + .16]], [.5, .5], 10, true); m.mat('glow', 'concrete', [.86, .94, 1], { lit: .8 }); m.box(6.6, .8, 0, .05, .95, .9); } }
      else if (q < .82) for (let i = 0; i < 2 + sd % 3; i++) { m.mat(f ? 'metal' : 'plain', 'concrete', BOX[(sd + i) % 6], { seed: sd + i, wear: .08 }); m.box((i % 2) * 6.4 - 3.2, i > 1 ? 2.7 : 0, 0, 3, i > 1 ? 5.3 : 2.6, 1.22); }
      else { m.mat('plain', 'concrete', WHITE, { wear: .05 }); m.box(0, .5, 0, .8, 1.5, .6, { bottom: true }); if (f) { m.limb([[0, 1.5, 0], [.5, 2.6, 0], [1.4, 2.2, 0]], [.16, .13, .1], 8); m.mat('plain', 'concrete', FAB.LEAD, { wear: .05 }); for (const e of [-1, 1]) m.box(0, 0, e * .6, .9, .55, .2); m.mat('glow', 'concrete', [.3, .8, 1], { lit: .8 }); m.box(.8, 1.1, 0, .04, 1.25, .35); } } }
  }
}
