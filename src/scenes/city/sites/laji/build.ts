// 垃圾城各片的房子。写到的只有几十万人、工厂和许多拾荒者（255、549），房子的样子全是推测：
// 旧县城的楼补过、加盖过；窝棚一排挤一排；车厢楼是把旧集装箱和货车厢垒起来住人；工厂区是战前厂房接着用。
import { clamp, noise2, rng } from '../../../../shared/noise.ts';
import { M, PAL, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { TIN } from '../../kit.ts';
import { CUSTOM } from '../../mass.ts';
import type { P } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { wn, type Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from './curb.ts';
import { LOTS, TIPS, wallAt, ward } from './plan.ts';

const { alloy, canvas, ceramic, concrete, graphite, hazard, olive, rust, sand, soil, vaultBlue } = MC;
const RED: RGB[] = [mx(rust, concrete, .42), mx(rust, graphite, .24), mx(rust, canvas, .4), mx(rust, concrete, .6, .92)], WASH: RGB[] = [mx(canvas, ceramic, .4, .95), mx(sand, ceramic, .5, .95), mx(rust, ceramic, .6, .92), mx(olive, ceramic, .62, .92), mx(concrete, ceramic, .3), mx(vaultBlue, ceramic, .72, .92)], PLY: RGB[] = [mx(rust, soil, .5, .85), mx(soil, canvas, .35, .9), mx(canvas, concrete, .5, .85), mx(soil, concrete, .5, .8)];
/** 箱体的漆：褪了色的 */
export const BOXC: RGB[] = [mx(rust, graphite, .15), mx(vaultBlue, graphite, .3), mx(olive, graphite, .2), mx(alloy, concrete, .4), mx(hazard, rust, .45, .85), mx(rust, canvas, .35, .95), mx(vaultBlue, ceramic, .3, .85), mx(graphite, alloy, .35), mx(mx(rust, ceramic, .2), soil, .2)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
const barred = (x: number, z: number, R: number) => wallAt(x, z) > -(R + 15) || LOTS.some(q => { const c = Math.cos(q.r), s = Math.sin(q.r), u = (x - q.x) * c + (z - q.z) * s, v = (z - q.z) * c - (x - q.x) * s; return q.id === 'ring' ? Math.hypot(u, v) < q.a + R : Math.abs(u) < q.a + R * .8 + 3 && Math.abs(v) < q.b + R * .8 + 3; });
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  const { r } = c; if (barred(f.x, f.z, Math.max(f.a, f.b))) return undefined; const b: Bld = { ...f, h, m, sty, mat: 'concrete_worn', tint: jit(r, pick(r, PAL.old)), roof: 'concrete_worn', rtint: jit(r, pick(r, PAL.roof), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .55 + r() * .4, green: r() * .05, soot: r() < .12 ? .3 + r() * .4 : r() * .18, lit: .5, hive: 0, ...o }; c.out.push(b); return b;
}

// ───────── 车厢楼 ─────────
/** 一条记录是一垛：横着 N 个箱子、往上垒 K 层，每个箱子自己的颜色，前后错开；开窗、焊楼梯、搭走廊，顶上是雨水桶和棚子 */
const LV = 2.62;
CUSTOM.stack = (m, b, y0, lod, fine = lod) => {
  const r = rng(b.seed * 77 + 13), K = Math.max(1, Math.round(b.h / LV)), N = Math.max(1, Math.round(b.a * 2 / 6.4)), near = fine > 2.6, mid = fine > 2.2, w = b.a * 2 / N, D = b.b - .75; m.frame(b.x, y0, b.z, b.ux, b.uz); m.aoLo = .8; const top: number[] = [];
  for (let i = 0; i < N; i++) { const n = Math.max(1, K - (r() < .4 ? 1 : 0) - (r() < .15 ? 1 : 0)); top.push(n); if (!mid) { const s = -b.a + w * (i + .5), g = n > 2 ? 2 : 1; for (let q = 0; q < g; q++) { m.mat('plain', 'corrugated', jit(r, BOXC[(b.seed + i * 4 + q * 7) % 9], .12), { seed: b.seed + i * 13 + q, wear: .85 }); m.box(s, q ? LV * (n >> 1) : -1, .75 + (r() - .5) * .8, w / 2 - .06, q || g < 2 ? n * LV : LV * (n >> 1), D); } continue; }
    for (let k = 0; k < n; k++) { const s = -b.a + w * (i + .5), off = (r() - .5) * (k ? .9 : .2), t = .75 + off, y = k * LV, sd = b.seed + i * 13 + k * 5, c = jit(r, r() < .5 ? BOXC[(b.seed + k) % 9] : pick(r, BOXC), .12), lit = b.lit > .1 && r() < .5; m.mat('plain', r() < .82 ? 'corrugated' : 'rust', c, { seed: sd, wear: .7 + r() * .3, soot: r() * .15 }); m.box(s, k ? y : -1, t, w / 2 - .06, y + LV - .04, D, { bottom: k > 0 });
      const f = t - D - .02, q = 1 + Math.floor(r() * 2); for (let j = 0; j < q; j++) { const u = s + (j - (q - 1) / 2) * w * .42 + (r() - .5) * .4; m.mat(lit && j === 0 ? 'lamp' : 'plain', lit && j === 0 ? 'concrete' : 'concrete', lit && j === 0 ? mx(hazard, canvas, .45, .75) : mx(graphite, soil, .3, .5), lit && j === 0 ? { lit: .28 } : { wear: .3 }); m.wall(u - .38, f, u + .38, f, y + 1.05, y + (lit && j === 0 ? 1.5 : 1.85)); if (lit && j === 0) { m.mat('plain', 'plaster', jit(r, pick(r, PLY), .2), { wear: .9 }); m.wall(u - .38, f, u + .38, f, y + 1.5, y + 1.85); } if (near) { m.mat('plain', 'bark', pick(r, PLY), { wear: .9 }); m.box(u, y + .98, f - .05, .46, y + 1.05, .06, { bottom: true }); } }
      m.mat('plain', 'bark', jit(r, pick(r, PLY), .2), { seed: sd, wear: .8 }); const u = s + w * .34; m.wall(u - .4, f, u + .4, f, y, y + 1.9);
      const x0 = t + D + .02; if (r() < .5) { m.mat('plain', 'concrete', mx(graphite, soil, .3, .5)); m.wall(s + .4, x0, s - .4, x0, y + 1, y + 1.8); }
      // 走廊：每层伸出来一条木板，栏杆高低不齐
      if (k) { m.mat('plain', 'bark', jit(r, PLY[(b.seed + k) % 4], .1), { seed: sd, wear: .9 }); m.box(s, y - .1, f - .55, w / 2, y, .55, { bottom: true }); if (near) { m.mat('metal', 'rust', mx(rust, graphite, .3), { wear: 1 }); for (const e of [-w / 2 + .1, 0]) m.bar([s + e, y, f - 1.05], [s + e, y + 1, f - 1.05], .05); m.bar([s - w / 2, y + 1, f - 1.05], [s + w / 2, y + .95 + r() * .1, f - 1.05], .045); m.bar([s - w / 2, y + .5, f - 1.05], [s + w / 2, y + .5, f - 1.05], .035); if (r() < .3) { m.mat('plain', 'plaster', jit(r, pick(r, WASH), .2), { wear: .6 }); const e = (r() - .5) * w * .5; m.quad([[s + e - .5, y + .98, f - 1.1], [s + e + .5, y + .98, f - 1.1], [s + e + .5, y + .2, f - 1.12], [s + e - .5, y + .2, f - 1.12]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]); } } } }
  }
  if (!mid) return; m.mat('metal', 'rust', mx(rust, graphite, .35), { wear: 1 }); // 焊的楼梯：折返着上去
  const e = b.seed % 2 ? 1 : -1; for (let k = 0; k < (e > 0 ? top[N - 1] : top[0]) - 1; k++) { const f = -b.b + .75 - .75 - .6, d = k % 2 ? -1 : 1, s0 = e * (b.a - 2 + d * 1.4), s1 = e * (b.a - 2 - d * 1.4); for (const z of [f - .42, f + .42]) m.bar([s0, k * LV, z - .55], [s1, (k + 1) * LV, z - .55], .06, .16); if (near) for (let i = 1; i < 10; i++) { const u = i / 10; m.box(s0 + (s1 - s0) * u, (k + u) * LV, f - .55, .13, (k + u) * LV + .04, .42, { bottom: true }); } }
  for (let i = 0; i < N; i++) { const y = top[i] * LV - .04, s = -b.a + w * (i + .5), q = r(); if (q < .3) { m.mat('plain', 'corrugated', jit(r, pick(r, TIN), .2), { seed: i, wear: .9 }); const h = 1.9 + r() * .4; m.quad([[s - w * .42, y + h, -b.b * .5], [s + w * .42, y + h, -b.b * .5], [s + w * .42, y + h - .4, b.b * .8], [s - w * .42, y + h - .4, b.b * .8]], [0, 1, .15], [[0, 0], [w, 0], [w, 4], [0, 4]]); m.mat('plain', 'bark', PLY[i % 4], { wear: .9 }); if (r() < .6) m.box(s, y, .6, w * .38, y + h - .3, b.b * .45); else for (const a of [-1, 1]) m.bar([s + a * w * .4, y, -b.b * .45], [s + a * w * .4, y + h, -b.b * .45], .08); } else if (q < .55) { m.mat('metal', 'rust', [mx(vaultBlue, alloy, .3), mx(rust, graphite, .3), mx(alloy, graphite, .2)][i % 3], { wear: .7 }); const n = near ? 10 : 6; m.tube(s + 1, y, .8, .55, y + 1.15, .55, n); if (r() < .5) m.tube(s - .4, y, .9, .55, y + 1.15, .55, n); } else if (near && q < .8) { m.mat('metal', 'rust', mx(rust, graphite, .4), { wear: 1 }); m.bar([s, y, .5], [s, y + 1.8 + r() * 1.6, .5], .06); m.bar([s, y + .2, 1.2], [s, y + 1.4, 1.2], .16); } }
};
function stack(c: Ctx) {
  const { r, bl } = c, hi = 3 + Math.floor(2.4 * clamp(.5 + noise2(bl.c[0] / 300, bl.c[1] / 300, 151))); for (const q of lots(bl.lot, 330 + r() * 250, 3 + r() * 1.8, r)) { if (r() < .08) { put(c, { ...(fit(q, 5, 4, .7) ?? { x: bl.c[0], z: bl.c[1], ux: 1, uz: 0, a: 3, b: 3 }) }, 1.6, M.Rubble, 'plain', { mat: 'rust', roof: 'rust', tint: jit(r, pick(r, BOXC), .1), rtint: jit(r, pick(r, BOXC), .1), lit: 0 }); continue; } const f = fit(q, 25, 2.35, .96); if (!f || f.b < 1.9 || f.a < 3) continue; const k = Math.max(1, hi - (r() < .35 ? 1 : 0) - (r() < .2 ? 1 : 0) + (r() < .1 ? 1 : 0)), n = Math.max(1, Math.round(f.a * 2 / 6.4)); put(c, { ...f, a: n * 3.2 > f.a + .6 ? f.a : n * 3.2, b: 2.1 }, k * LV, M.Box, 'shack', { mat: 'corrugated', tint: jit(r, pick(r, BOXC), .1), roof: r() < .7 ? 'corrugated' : 'rust', rtint: jit(r, r() < .6 ? pick(r, BOXC) : pick(r, TIN), .15), tag: 'stack', lit: .45 }); }
}

// ───────── 窝棚 ─────────
const HOOD: RGB[] = [mx(alloy, ceramic, .2, .9), mx(rust, concrete, .5, .82), mx(concrete, alloy, .5, .95), mx(rust, soil, .62, .9), mx(alloy, vaultBlue, .14, .85), mx(canvas, concrete, .5, .85), mx(olive, concrete, .5, .88), mx(rust, graphite, .3)];
const shade = (r: () => number, c: RGB): RGB => { const k = .78 + Math.floor(r() * 5) * .09; return [c[0] * k, c[1] * k, c[2] * k]; };
/** 一排一排挤着：先切成窄条，每条是三四户；隔几排夹一栋自己加盖的小楼 */
function maze(c: Ctx, tight = 1) {
  const { r, bl } = c, hood = HOOD[Math.floor(clamp(noise2(bl.c[0] / 190, bl.c[1] / 190, 152) * .8 + .5, 0, .999) * HOOD.length)], turn = (r() - .5) * .3; for (const u of lots(bl.lot, 1500 + r() * 1900, 2.6 + r() * 1.6, r)) for (const q of lots(u, 232 + r() * 200, 1.4 + r() * 1, r)) { const t = r(); if (t < .05 * (2 - tight)) continue; const f = fit(q, 18, 4.9, .97); if (!f || f.b < 1.25 || f.a < 1.6) continue; const a = turn * .3 + (r() - .5) * .16, C = Math.cos(a), S = Math.sin(a); [f.ux, f.uz] = [f.ux * C - f.uz * S, f.uz * C + f.ux * S];
    if (t < .13 && f.a > 3) { put(c, { ...f, a: Math.min(f.a, 6) }, 2.6 * (3 + Math.floor(r() * 2)), M.Box, 'slumflat', { mat: pick(r, ['brick', 'plaster', 'concrete_worn'] as Layer[]), tint: jit(r, pick(r, r() < .4 ? RED : WASH), .12), roof: r() < .5 ? 'corrugated' : 'concrete_worn', rtint: shade(r, hood) }); continue; }
    const k = r() < .3 ? 2 : r() < .06 ? 3 : 1, solid = k > 1 && r() < .6; put(c, f, k * 2.6, M.Box, 'shack', { mat: pick(r, solid ? ['brick', 'plaster', 'concrete_worn'] as Layer[] : ['corrugated', 'corrugated', 'rust', 'bark', 'plaster'] as Layer[]), tint: solid ? jit(r, pick(r, r() < .4 ? RED : PAL.old), .12) : jit(r, pick(r, r() < .6 ? TIN : PLY), .18), tag: 'slum', roof: r() < .72 ? 'corrugated' : 'rust', rtint: shade(r, r() < .62 ? hood : r() < .5 ? pick(r, HOOD) : pick(r, TIN)), wear: .65 + r() * .35, lit: .3 + r() * .3 }); }
}

// ───────── 旧县城 ─────────
/** 战前的四到七层旧楼补了墙、换了窗，楼缝里和院子里塞满后来加盖的屋子。越靠内环越齐整 */
function core(c: Ctx, k = 1) {
  const { r, bl } = c, d = Math.hypot(bl.c[0], bl.c[1]), fine = clamp((1150 - d) / 700), T0 = 360 + r() * 520 + 260 * fine; for (const q of lots(bl.lot, T0, 1.6 + r() * 1.8, r)) { const t = r(); if (t < .04) continue; if (t < .2 - .1 * fine) { const f = fit(q, 9.5, 3.7, .95); if (f && f.b > 1.3) put(c, f, 2.6 * (1 + Math.floor(r() * 2)), M.Box, 'shack', { mat: pick(r, ['corrugated', 'rust', 'bark', 'plaster'] as Layer[]), tint: jit(r, pick(r, TIN), .15), tag: 'slum', roof: 'corrugated', rtint: shade(r, pick(r, HOOD)), lit: .4 }); continue; }
    const f = fit(q, 21, 8.6, .97); if (!f || f.b < 3) continue; const old = r(), fl = Math.max(2, Math.round((2.6 + r() * 3.4 + 1.6 * fine) * k)), sty: StyName = old < .3 ? 'shop' : old < .62 ? 'flatOld' : old < .84 ? 'slumflat' : 'flat', brick = r() < .36; put(c, f, fl * 2.95, r() < .14 && f.b > 6 ? M.Ell : M.Box, sty, { mat: brick ? 'brick' : r() < .55 ? 'plaster' : 'concrete_worn', tint: jit(r, pick(r, brick ? RED : r() < .7 ? WASH : PAL.old), .1), roof: r() < .28 ? 'corrugated' : 'concrete_worn', rtint: jit(r, pick(r, r() < .35 ? TIN : PAL.roof), .12), wear: .85 - .4 * fine + r() * .15, lit: .5 + .25 * fine }); }
}
/** 西市：路两边两三层的铺面和货栈，后面是窝棚 */
function west(c: Ctx) { const { r, bl } = c; if (r() < .42) return maze(c, 1); for (const q of lots(bl.lot, 300 + r() * 360, 2, r)) { const f = fit(q, 13, 7, .95), t = r(); if (!f || f.b < 2.6 || t < .07) continue; const big = t > .8 && f.a > 8; put(c, f, big ? 6.5 + r() * 2 : 3.2 * (1 + Math.floor(r() * 2.7)), big ? M.Shed : M.Box, big ? 'shed' : r() < .6 ? 'shop' : 'slumflat', { mat: big ? 'corrugated' : pick(r, ['brick', 'plaster', 'concrete_worn'] as Layer[]), tint: jit(r, big ? pick(r, TIN) : pick(r, r() < .4 ? RED : WASH), .12), roof: r() < .45 || big ? 'corrugated' : 'concrete_worn', rtint: jit(r, pick(r, TIN), .15) }); } }

// ───────── 工厂区 ─────────
/** 战前的厂房接着用：锯齿顶、单跨大棚、砖楼、料仓、烟囱；空地上堆着分好的废料 */
function works(c: Ctx) {
  const { r, bl } = c; if (r() < .13) return stack(c); for (const q of lots(bl.lot, 2100 + r() * 4600, 7 + r() * 5, r)) { const f = fit(q, 52, 21, .92); if (!f || f.b < 5) continue; const t = r();
    if (t < .5) { const brick = r() < .4, b = put(c, f, 7 + r() * 7, M.Shed, 'shed', { mat: brick ? 'brick' : 'corrugated', tint: jit(r, brick ? pick(r, RED) : r() < .6 ? pick(r, PAL.shed) : pick(r, TIN), .12), roof: r() < .7 ? 'corrugated' : 'rust', rtint: jit(r, r() < .5 ? pick(r, PAL.shed) : pick(r, TIN), .16), soot: .15 + r() * .55, lit: .5 }); if (b && r() < .34) c.out.push({ ...b, x: b.x + b.ux * (b.a + 4) - b.uz * b.b * .4, z: b.z + b.uz * (b.a + 4) + b.ux * b.b * .4, a: 1.7, b: 1.7, h: 24 + r() * 26, m: M.Chimney, sty: 'plain', mat: 'brick', tint: jit(r, RED[1]), soot: .7, seed: b.seed + 1 & 65535, lit: 0 }); }
    else if (t < .74) { for (const p of lots(q, 260 + r() * 300, 4, r)) { const g = fit(p, 13, 9, .85); if (!g || g.b < 2.5 || r() < .2) continue; const cc = pick(r, BOXC); put(c, g, 2 + r() * 4.5, M.Rubble, 'plain', { mat: r() < .75 ? 'rust' : 'rubble', roof: r() < .75 ? 'rust' : 'rubble', tint: jit(r, mx(cc, soil, .3), .14), rtint: jit(r, mx(cc, soil, .3), .14), lit: 0, soot: r() * .3 }); } }
    else if (t < .86) { const n = 2 + Math.floor(r() * 3), s = 3.4 + r() * 2.2; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * s * 2.35; if (Math.abs(u) + s < f.a) put(c, { ...f, x: f.x + f.ux * u, z: f.z + f.uz * u, a: s, b: s }, 7 + r() * 6, M.Tank, 'plain', { mat: r() < .55 ? 'rust' : 'concrete_worn', tint: jit(r, pick(r, [mx(alloy, concrete, .5), mx(rust, graphite, .3), mx(alloy, rust, .4)]), .12), lit: 0 }); } }
    else put(c, { ...f, a: Math.min(f.a, 24), b: Math.min(f.b, 8) }, 3.4 * (2 + Math.floor(r() * 3)), M.Box, r() < .5 ? 'plant' : 'office', { mat: r() < .5 ? 'brick' : 'concrete_worn', tint: jit(r, pick(r, r() < .5 ? RED : PAL.off)), soot: .3 + r() * .3, lit: .6 }); }
}
/** 菜地：地头几间看地的棚子 */
function garden(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 1500, 5, r)) { if (r() < .72) continue; const f = fit(q, 4.5, 2.6, .5); if (f) put(c, f, 2.6, M.Box, 'shack', { mat: 'bark', tint: jit(r, pick(r, PLY), .15), tag: 'slum', roof: 'corrugated', rtint: shade(r, pick(r, HOOD)), lit: .3 }); } }

/** 收废品的空场：一小堆一小堆按颜色分开，边上几间看场子的棚、一两垛箱子 */
function scrapyard(c: Ctx) {
  const { r, bl } = c; for (const q of lots(bl.lot, 150 + r() * 170, 2.4, r)) { const t = r(); if (t < .2) continue; if (t < .64) { const f = fit(q, 5.5, 4.4, .8); if (!f || f.b < 1.4) continue; const k = jit(r, mx(pick(r, BOXC), soil, .25), .14); put(c, f, 1.1 + r() * 2, M.Rubble, 'plain', { mat: r() < .7 ? 'rust' : 'rubble', roof: r() < .7 ? 'rust' : 'rubble', tint: k, rtint: k, lit: 0 }); } else if (t < .92) { const f = fit(q, 9, 3.2, .85); if (f && f.b > 1.4) put(c, f, 2.6, M.Box, 'shack', { mat: 'corrugated', tint: jit(r, pick(r, TIN), .15), tag: 'slum', roof: 'corrugated', rtint: shade(r, pick(r, HOOD)), lit: .4 }); } else { const f = fit(q, 9, 2.1, .85); if (f && f.b > 1.9) put(c, { ...f, b: 2.1 }, LV * 2, M.Box, 'shack', { mat: 'corrugated', tint: jit(r, pick(r, BOXC), .1), roof: 'corrugated', rtint: jit(r, pick(r, BOXC), .15), tag: 'stack', lit: .4 }); } }
}
/** 沿街坊边的摊子和人，850 米以内才画 */
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; const [x, z] = bl.c, w = ward(x, z); if (TIPS.some(q => Math.hypot(x - q.x, z - q.z) < q.b)) return; strips(bl.lot, rng(bl.seed ^ 0x2c7), BUSY[w], f => { if (here(f) && !barred(f.x, f.z, f.a)) curb(m, f, y(f.x, f.z) + .16, lod); }); };
const BUSY = { core: .62, west: .9, maze: .8, stack: .62, works: .16, garden: .1, none: 0 };

export function build(c: Ctx): boolean {
  const { bl } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (TIPS.some(m => Math.hypot(x - m.x, z - m.z) < m.b)) return true;
  if (bl.use === Use.Rubble && w !== 'works') { scrapyard(c); return true; }
  switch (w) { case 'core': core(c); break; case 'west': west(c); break; case 'maze': wn(x, z, 640, 29) > .42 ? stack(c) : wn(x, z, 520, 30) > .5 ? core(c, .7) : maze(c); break; case 'works': works(c); break; case 'stack': c.r() < .24 ? maze(c) : stack(c); break; case 'garden': garden(c); break; default: } return true;
}
export type { P };
