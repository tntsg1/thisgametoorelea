// 大街两侧临街的楼（推测）：旧楼外面包了一层黑色金属壳，楼角嵌竖向灯缝，立面上是整块的广告屏；住在里面的人开窗就是广告的背面。
import { rng } from '../../shared/noise.ts';
import { jit, pick, type Bld, type RGB } from '../city/city.ts';
import type { Item } from '../city/kit.ts';
import { C as MC, mx } from '../city/pal.ts';
import type { StyName } from '../city/styles.ts';
import { GLOW, lin3, type Neon } from './signs.ts';
import { screen } from './tower.ts';

const LOOK: StyName[] = ['shellV', 'megaBL', 'shellH', 'curtainG', 'shellV', 'megaBL'], SHELL: RGB[] = [mx(MC.graphite, MC.alloy, .2), mx(MC.graphite, MC.rust, .16), mx(MC.graphite, MC.vaultBlue, .14), mx(MC.alloy, MC.graphite, .6)], SEAM: RGB[] = [mx(MC.ceramic, MC.vaultBlue, .16), GLOW[1], GLOW[0], mx(GLOW[0], GLOW[1], .42)];
/** x：街中线。near 以内的楼换外壳，朝街的一面加灯缝和屏 */
export function fronts(bs: Bld[], x: number, near: number): Item[] {
  const o: Item[] = []; for (const b of bs) {
    const d = x - b.x; if (Math.abs(d) > near || b.sty === 'glow' || b.a < 4 || b.b < 4) continue; const r = rng(b.seed * 13 + 5); b.sty = pick(r, LOOK); b.mat = 'concrete'; b.tint = jit(r, pick(r, SHELL), .05); b.rtint = mx(MC.graphite, MC.asphalt, .4); b.wear = .25 + r() * .2; b.h = Math.max(b.h, 26 + r() * r() * 62); b.lit = .3 + r() * .5;
    // 朝街的那一面
    const F = [[-b.uz, b.ux, b.b, b.a], [b.uz, -b.ux, b.b, b.a], [b.ux, b.uz, b.a, b.b], [-b.ux, -b.uz, b.a, b.b]], [nx, nz, D, W] = F.reduce((p, q) => q[0] * d > p[0] * d ? q : p), fx = b.x + nx * D, fz = b.z + nz * D, H = b.h * b.keep, c = pick(r, SEAM), seed = b.seed & 255, hh = Math.min(H * .66, Math.min(W * (1.1 + r() * .6), 24) * 1.333), w = hh * .75, y0 = 6 + r() * Math.max(1, H - hh - 9), scr = Math.abs(d) < 62 && H > 22 && W > 5 && r() < .62, g = lin3(c);
    const it: Neon = { x: fx, z: fz, r: Math.hypot(W, 3), min: 1, hi: H + 3, glow: scr ? [fx + nx * 2, y0 + hh / 2, fz + nz * 2, Math.min(300, w * hh * .45), g[0], g[1], g[2]] : [fx + nx, H * .5, fz + nz, H * .5, g[0], g[1], g[2]], build(m, y, lod) {
      m.frame(fx, y, fz, nz, -nx); // t 朝街
      m.mat('glow', 'concrete', c, { lit: .85, green: 0, seed }); for (const e of [-1, 1]) m.box(e * (W - .25), 3.6, .14, .16, H + .4, .14, { bottom: true }); if (lod > 1) m.box(0, 4.1, .5, W, 4.35, .1, { bottom: true });
      if (scr) screen(m, 0, y0 + hh / 2, .9, w, hh, b.seed, lod); if (lod < 2) return;
      // 外壳上的设备：竖向肋、风管、检修平台
      m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .25), { wear: .5, soot: .4 }); const n = Math.max(2, Math.round(W / 4)); for (let i = 1; i < n * 2; i++) if (!scr || r() < .5) m.box(-W + W * i / n, 5, .22, .14, H, .22); for (const e of [-1, 1]) m.box(e * (W - .9), 5, .5, .4, H * (.6 + .4 * r()), .5, { bottom: true });
      for (let h = 9 + r() * 6; h < H - 3; h += 9 + r() * 8) { const s = (r() - .5) * W, v = 1.4 + r() * 2; if (scr && h > y0 - 3 && h < y0 + hh + 2) continue; m.box(s, h, 1, v, h + .18, 1, { bottom: true }); m.box(s, h + 1, 1.95, v, h + 1.08, .05); m.box(s + v * .3, h + .18, .7, v * .5, h + 1.7, .55); }
    } }; o.push(it);
  } return o;
}
