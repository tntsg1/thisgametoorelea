// 街边：大道两旁的行道树、行人、长椅、报亭、停着的轿车；小广场和公园正中的喷泉、铜像、纪功柱。“到处立着英雄和禁卫军的雕像”（939）；种类和疏密是推测。只在 850 米以内按街坊现画。
import { Use, type Block } from '../../city.ts';
import { folk } from './folk.ts';
import { areaOf, inside } from '../../poly.ts';
import { tree } from '../../roads.ts';
import { Z } from '../../site.ts';
import { fountain } from './hill.ts';
import { BLACK, COPPER, GREYST, K, MC, PI, Pen, STONES, abs, cos, floor, gold, hero, horse, hypot, jig, mix, mx, rng, round, sedan, sin, slabs, st, statue, type Mesh, type RGB } from './kit.ts';
import { atan2, cityD, mainD } from './plan.ts';

const COAT: RGB[] = [mx(MC.canvas, MC.soil, .3), mx(MC.graphite, MC.vaultBlue, .3), mx(MC.rust, MC.canvas, .4), mx(MC.olive, MC.canvas, .4), mx(MC.ceramic, MC.canvas, .5), mx(MC.graphite, MC.soil, .3), BLACK];
const bench = (p: Pen): void => { const m = p.f(); st(m, STONES[1], 2); for (const e of [-.7, .7]) m.box(e, -.1, 0, .12, .42, .24); m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .35), { wear: .4 }); m.box(0, .42, 0, 1, .5, .27, { bottom: true }); m.box(0, .72, .28, 1, .96, .03, { bottom: true }); for (const e of [-.8, .8]) m.bar([e, .45, .24], [e, .96, .3], .05); };
/** 报亭、花摊：八角的小亭子，铜绿的顶 */
const kiosk = (p: Pen, seed: number): void => { const m = p.f(), n = p.lod > 2 ? 8 : 6; m.mat('plain', 'bark', [mx(MC.olive, MC.graphite, .4), mx(MC.rust, MC.graphite, .45), mx(MC.vaultBlue, MC.graphite, .5)][seed % 3], { seed, wear: .35 }); m.tube(0, -.1, 0, 1.2, 1.1, 1.2, n, false); m.tube(0, 2.3, 0, 1.3, 2.6, 1.3, n); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; m.bar([cos(a) * 1.15, 1, sin(a) * 1.15], [cos(a) * 1.15, 2.3, sin(a) * 1.15], .09); } m.mat('plain', 'plaster', COAT[seed % 6]); m.box(0, 1.1, 0, .8, 1.3, .8); m.mat('metal', 'concrete', COPPER, { wear: .3 }); m.tube(0, 2.6, 0, 1.75, 3.1, .9, n, false); m.tube(0, 3.1, 0, .9, 3.9, .05, n, false); };
/** 骑马的铜像 */
const rider = (p: Pen, seed: number): void => { const m = p.f(); slabs(m, STONES[1], 2); m.box(0, -.5, 0, 4.6, .5, 3); m.box(0, .5, 0, 3.6, 4, 1.9); horse(m, p.lod, 0, 4, 0, 3, seed, 1, true); };
const pillar = (p: Pen, seed: number): void => { const m = p.f(), n = p.lod > 1 ? 16 : 7; slabs(m, STONES[1], 1); m.box(0, -.5, 0, 3, .6, 3); m.box(0, .6, 0, 2, 3.4, 2); st(m, STONES[0], 2); m.tube(0, 3.4, 0, 1.05, 15, .88, n, false); m.box(0, 15, 0, 1.5, 15.7, 1.5, { bottom: true }); if (p.lod > 1) { gold(m); m.tube(0, 6, 0, 1.04, 6.4, 1.03, n, false); } hero(m, p.lod, 0, 15.7, 0, 3.6, seed, { arm: 1 }); };

export function fringe(m: Mesh, bl: Block, y: (x: number, z: number) => number, lod: number, here: (q: { x: number; z: number }) => boolean, _all: Block[], hit: (x: number, z: number, r: number) => boolean): void {
  if (bl.use >= Use.Field || bl.z === Z.Place || bl.z === Z.Field || bl.z === Z.Wild) return; const [cx, cz] = bl.c, r = rng(bl.seed ^ 0x51c7), town = bl.z === Z.Core || bl.z === Z.Urban, L0 = lod > 2.8 ? 3 : lod > 2.4 ? 2 : 1, A = areaOf(bl.curb), k0 = r(), sd0 = floor(r() * 999);
  if ((bl.use === Use.Plaza || bl.use === Use.Park) && A > 900 && here({ x: cx, z: cz }) && inside(bl.curb, cx, cz) && cityD(cx, cz) < 0) { const p = new Pen(m, m.leaves, L0, (X, Z1) => y(X, Z1) + .16, cx, cz, k0 * 6.28); if (A > 3600 && k0 < .4) fountain(p, 5 + sd0 % 4, sd0 % 3, true); else if (A > 2200 && k0 < .62) rider(p, sd0); else if (k0 < .78) pillar(p, sd0); else statue(p, 4.6, sd0); if (lod > 2.4) for (let i = 0; i < 6; i++) { const w = i / 6 * PI * 2, q = p.at(cos(w) * 11, sin(w) * 11, w + PI / 2); if (A > 1600) bench(q); } }
  const c = bl.curb, n = c.length; let S = 0; for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n]; S += a[0] * b[1] - b[0] * a[1]; } const side = S > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = c[i], b = c[(i + 1) % n], L = hypot(b[0] - a[0], b[1] - a[1]); if (L < 18) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * side, nz = ux * side, along = atan2(uz * side, ux * side), mx0 = (a[0] + b[0]) / 2 - nx * 9, mz0 = (a[1] + b[1]) / 2 - nz * 9, big = mainD(mx0, mz0) < 15, step = 7;
    for (let j = 0, d = 8; d < L - 8; d += step, j++) {
      const k = r(), u = r(), v = r(), sd = floor(r() * 65535), pen = (w: number, da = 0, e = 0): Pen | undefined => { const x = a[0] + ux * (d + e) + nx * w, z = a[1] + uz * (d + e) + nz * w; return here({ x, z }) ? new Pen(m, m.leaves, L0, (X, Z1) => y(X, Z1) + (w > 0 ? .16 : .06), x, z, along + da) : undefined; };
      if (big && town && j % 2 === 0) { const p = pen(1.3); if (p && !hit(p.x, p.z, 1.2)) { const h = 6 + v * 2.4; tree(m, m.leaves, p.x, y(p.x, p.z) + .1, p.z, h, rng(sd), L0); } continue; }
      if (lod < 2.4) continue; const busy = town ? (big ? .5 : .3) : .12; if (big && town && k < .09) { const p = pen(2.4); if (p && !hit(p.x, p.z, 1.6)) sd % 3 ? bench(p) : kiosk(p, sd); continue; } if (town && k > .8) { const p = pen(-1.6, u < .5 ? 0 : PI); if (p) sedan(p, sd); continue; }
      if (lod < 2.8 || r() > busy) continue; const g = 1 + (sd % 5 === 0 ? 2 : sd % 3 === 0 ? 1 : 0); for (let q = 0; q < g; q++) { const p = pen(1 + 2 * u + q * .3, v < .5 ? 0 : PI, q * .75); if (p && !hit(p.x, p.z, .4)) folk(p.f(), 0, 0, 0, 0, sd + q, true, { step: sd % 4 ? .34 : 0, hat: (sd + q) % 3 === 0, coat: jig(COAT[(sd + q * 3) % 7], .9 + u * .2), pack: sd % 11 === 0 }); }
    }
  }
}
void GREYST; void K; void abs; void mix; void round; void ({} as RGB);
