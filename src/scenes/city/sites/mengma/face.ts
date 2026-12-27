// 猛犸城的三种立面，按 Bld.tag 登记：mmpar 是教区的房子，样子照着银月湾最好的街区（807）；mmred 是刷了红白漆的水泥房（953）；mmgrid 是港口外面密密麻麻的混凝土格子楼（1035）。
// 只在近处画细部，远处和通用的盒子一样，轮廓不变。样子是推测。
import { rng } from '../../../../shared/noise.ts';
import type { Bld } from '../../city.ts';
import { CUSTOM } from '../../mass.ts';
import type { Mesh } from '../../mesh.ts';
import { facade, hip } from '../yinyue/kit.ts';
import { CEM, CLOTH, DARK, MC, PRED, PWHITE, Pen, TT, jig, max, min, mx, round, type RGB } from './kit.ts';

const skin = (m: Mesh, b: Bld) => m.mat(b.sty, b.mat, b.tint, { seed: b.seed, wear: b.wear, soot: b.soot, lit: b.lit });
const walls = (m: Mesh, b: Bld): void => { const { a, b: d, h } = b; skin(m, b); for (const [p, q, u, v] of [[-a, -d, a, -d], [a, -d, a, d], [a, d, -a, d], [-a, d, -a, -d]]) m.wall(p, q, u, v, -1.5, h, { v0: -1.5 }); };

// ───────── 教区 ─────────
CUSTOM.mmpar = (m, b, y0, lod, fine = lod) => {
  const near = fine > 2.6, { a, b: d, h } = b, pal = b.mat === 'concrete', fh = pal ? 4.2 : 3.4, fl = max(1, round((h - .7) / fh)), lit = b.lit > .3 ? .7 : 0; m.frame(b.x, y0, b.z, b.ux, b.uz); m.aoLo = .8; walls(m, b); m.mat('plain', 'concrete_worn', b.rtint, { seed: b.seed }); m.flat(-a, -d, a, d, h - .02); hip(m, 0, h, 0, a, d, .4, .6, b.rtint as RGB, b.seed & 63);
  const p = new Pen(m, undefined, near ? 3 : 2, () => y0, b.x, b.z, Math.atan2(b.uz, b.ux)); for (const [u, v, ux, uz, W, j] of [[0, -d, 1, 0, a, 0], [a, 0, 0, 1, d, 1], [0, d, -1, 0, a, 2], [-a, 0, 0, -1, d, 3]]) { if (!near && j === 2) continue; const n = max(1, round(W / 13)); for (let i = 0; i < n; i++) { const x = -W + (i + .5) * 2 * W / n; m.frame(b.x, y0, b.z, b.ux, b.uz); const back = m.sub(u + ux * x, 0, v + uz * x, ux, uz); facade(p, m, W / n, { fl, fh, H: h, seed: (b.seed + j * 13 + i * 5) & 1023, lit, c: b.tint as RGB, trim: mx(MC.ceramic, MC.sand, .06, 1.02), door: j === 0 && i === n >> 1, shop: b.sty === 'shop' && j === 0, pal, wet: false }); back(); } }
  m.frame(b.x, y0, b.z, b.ux, b.uz); if (lod > 1) for (const g of [-.55, .5]) { m.mat('plain', 'plaster', b.tint, { wear: .4 }); m.box(a * g, h, d * .3, .5, h + min(a, d) * .3 + 1.6, .4); m.mat('plain', 'roof_tile', b.rtint); m.box(a * g, h + min(a, d) * .3 + 1.6, d * .3, .62, h + min(a, d) * .3 + 1.8, .52, { bottom: true }); }
};

// ───────── 红白水泥房 ─────────
/** 一间一间并排的水泥房，每户一扇门一扇窗；墙脚、窗框、楼层线刷红漆，墙刷白漆，也有反过来刷的 */
CUSTOM.mmred = (m, b, y0, lod, fine = lod) => {
  const near = fine > 2.6, r = rng(b.seed * 91 + 7), { a, b: d, h } = b, FH = 2.9, fl = max(1, round(h / FH)), flip = b.seed % 5 === 0, W: RGB = flip ? PRED : PWHITE, R: RGB = flip ? PWHITE : PRED, n = max(1, round(2 * a / 4.4)), w = 2 * a / n, lit = b.lit > .3, paint = (c: RGB, k = 1) => m.mat('plain', 'plaster', jig(c, k), { seed: b.seed, wear: .34 });
  m.frame(b.x, y0, b.z, b.ux, b.uz); m.aoLo = .8; paint(W); for (const [p, q, u, v] of [[-a, -d, a, -d], [a, -d, a, d], [a, d, -a, d], [-a, d, -a, -d]]) m.wall(p, q, u, v, -1.5, h, { v0: -1.5 }); m.mat('plain', 'concrete_worn', b.rtint, { seed: b.seed, wear: .5 }); m.flat(-a, -d, a, d, h); paint(R, .96); m.box(0, -1, 0, a + .05, .85, d + .05, { top: false }); for (let k = 1; k <= fl; k++) m.box(0, k * FH - .14, 0, a + .06, k * FH + .1, d + .06, { bottom: true, top: false }); paint(W, .97); for (const f of [-1, 1]) { m.box(0, h, f * (d - .08), a, h + .75, .08); m.box(f * (a - .08), h, 0, .08, h + .75, d); }
  for (let i = 0; i < n; i++) { const s = -a + (i + .5) * w; for (let k = 0; k < fl; k++) { const y = k * FH, on = lit && r() < .5, L = r() < .5 ? -1 : 1, D = s + L * w * .22, V = s - L * w * .2;
    if (k) { /* 外走廊 */ m.mat('plain', 'concrete_worn', CEM, { wear: .4 }); m.box(s, y - .12, -d - .62, w / 2, y, .62, { bottom: true }); paint(R); m.box(s, y, -d - 1.2, w / 2, y + .9, .05); if (near) { paint(W); m.box(s, y + .32, -d - 1.26, w / 2 - .3, y + .58, .02); } }
    m.mat('plain', 'bark', jig([PRED, mx(MC.vaultBlue, MC.concrete, .3), mx(MC.olive, MC.concrete, .3)][(b.seed + i) % 3], .85), { wear: .4 }); m.box(D, y, -d - .03, .45, y + 2.05, .05); paint(R); m.box(V, y + .85, -d - .02, .72, y + 2.15, .05); m.mat(on ? 'curtain' : 'plain', 'concrete', on ? TT.warm : DARK, { lit: .5 }); m.box(V, y + .95, -d - .05, .6, y + 2.05, .05); if (near) { m.mat('metal', 'rust', DARK); for (let j = -2; j < 3; j++) m.box(V + j * .24, y + .95, -d - .12, .014, y + 2.05, .014); }
    paint(R); m.box(s, y + 1, d + .02, .5, y + 1.95, .04); m.mat('plain', 'concrete', DARK); m.box(s, y + 1.08, d + .05, .4, y + 1.87, .03); if (near && r() < .4) { m.mat('plain', 'plaster', CLOTH[(b.seed + i * 3 + k) % 6], { wear: .4 }); for (let j = 0; j < 3; j++) m.box(s - .9 + j * .8, y + (k ? .5 : 1.2), -d - (k ? 1.34 : .6), .3, y + (k ? 1.2 : 2), .015, { bottom: true }); } }
    if (near) { if (r() < .5) { m.mat('metal', 'concrete', mx(MC.alloy, MC.concrete, .4), { wear: .4 }); m.tube(s, h, d * .2, .5, h + 1.15, .5, 9); } m.mat('plain', 'concrete_worn', CEM); m.box(s + w / 2 - .06, 0, -d - .02, .07, h, .04); } }
};

// ───────── 混凝土格子楼 ─────────
/** 一格一户，梁和柱露在外面，格子里是窗、晾衣杆和自己焊的铁笼 */
CUSTOM.mmgrid = (m, b, y0, lod, fine = lod) => {
  const near = fine > 2.6, { a, b: d, h } = b, FH = 2.8, fl = max(1, round(h / FH)), lit = b.lit > .3; m.frame(b.x, y0, b.z, b.ux, b.uz); m.aoLo = .7; walls(m, b); m.mat('plain', 'concrete_worn', b.rtint, { seed: b.seed, wear: .6 }); m.flat(-a, -d, a, d, h); const c = jig(b.tint as RGB, 1.04), st = () => m.mat('plain', 'concrete_worn', c, { seed: b.seed, wear: .5 });
  const sides: [number, number, number, number, number][] = [[0, -d, 1, 0, a], [0, d, -1, 0, a], [a, 0, 0, 1, d], [-a, 0, 0, -1, d]]; for (const [j, [u, v, ux, uz, W]] of sides.entries()) { const back = m.sub(u, 0, v, ux, uz), n = max(1, round(W * 2 / 3.3)), w = 2 * W / n; st(); for (let k = 1; k <= fl; k++) m.box(0, k * FH - .16, -.3, W, k * FH + .12, .3, { bottom: true }); for (let i = 0; i <= n; i++) m.box(-W + i * w, -.5, -.3, .13, h, .3, { top: false });
    if (near) for (let k = 0; k < fl; k++) for (let i = 0; i < n; i++) { const e = (b.seed * 7 + j * 31 + k * 13 + i * 5) & 63, s = -W + (i + .5) * w, y = k * FH; if (e < 22) { m.mat('metal', 'rust', DARK, { wear: .7 }); m.box(s, y + .9, -.62, w * .42, y + .94, .32); m.box(s, y + .12, -.93, w * .42, y + .16, .02); for (let q = 0; q < 6; q++) m.box(s - w * .4 + q * w * .16, y + .12, -.93, .015, y + 1.9, .015); } else if (e < 40) { m.mat('plain', 'plaster', CLOTH[e % 6], { wear: .5 }); for (let q = 0; q < 3; q++) m.box(s - .8 + q * .75, y + 1, -.7, .28, y + 1.75, .015, { bottom: true }); } else if (e < 52) { m.mat('metal', 'concrete', mx(MC.alloy, MC.concrete, .5), { wear: .5 }); m.box(s + w * .2, y + .3, -.55, .4, y + .85, .25); } }
    back(); }
  st(); for (const f of [-1, 1]) { m.box(0, h, f * (d + .1), a + .2, h + 1, .12); m.box(f * (a + .1), h, 0, .12, h + 1, d); } if (lod > 1) { m.box(a * .4, h, 0, 1.8, h + 2.7, 1.8); m.mat('metal', 'concrete', mx(MC.alloy, MC.concrete, .4), { wear: .4 }); for (let i = 0; i < 4; i++) m.tube(-a * .6 + i * 1.5, h, d * .3, .6, h + 1.5, .6, near ? 10 : 6); } void lit;
};
