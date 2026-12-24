// 理想城的街面：全息广告台、行人、磁悬浮汽车、自助售货亭。街道相当拥挤（420），居民穿银、白、灰、黑（420），全息光到处都是（420、421），
// 磁悬浮汽车只在城里跑（420）。具体的样子是推测。只在八百米以内现画，不占常驻内存。
import { rng } from '../../../../shared/noise.ts';
import { Use, pick, type Block, type RGB } from '../../city.ts';
import { folk } from '../../folk.ts';
import type { Mesh } from '../../mesh.ts';
import { tree } from '../../roads.ts';
import { C as MC, mx } from '../../pal.ts';
import { distLine, inside, type P } from '../../poly.ts';
import { within } from '../../site.ts';
import { CARVE, nearRing } from './marks/ring.ts';
import { edge, st, works } from './plan.ts';
import { overpass } from './terrace.ts';
import { BLACK, GREY, HOLO, SILVER, WHITE } from './towers.ts';

const COATS: RGB[] = [...WHITE, ...SILVER, ...GREY, ...BLACK];
type Y = (x: number, z: number) => number;

/** 磁悬浮汽车：离地一拃高，整块曲面车身，前白后红 */
export function glider(m: Mesh, x: number, y: number, z: number, ux: number, uz: number, seed: number, lod: number) {
  const c = COATS[seed % COATS.length], van = seed % 7 === 0, L = van ? 2.9 : 2.35, W = van ? 1.02 : .96, H = van ? 1.75 : 1.02, h = .24, ring = (k: number, w: number): [number, number][] => [[-L * k, -W * w], [L * k * .82, -W * w], [L * k, -W * w * .55], [L * k, W * w * .55], [L * k * .82, W * w], [-L * k, W * w]]; m.frame(x, y, z, ux, uz);
  m.mat('metal', 'concrete', c, { seed, wear: .05 }); m.loft(ring(.9, .86), ring(1, 1), h, h + .28, { v0: 0, flat: true }); m.loft(ring(1, 1), ring(.96, .94), h + .28, h + .62, { v0: 0, flat: true }); m.mat('curtain', 'concrete', [.05, .06, .075], { seed, wear: .05, lit: 0 }); m.loft(ring(.8, .9), ring(van ? .7 : .42, .74), h + .62, h + H, { v0: 0, flat: true }); m.mat('metal', 'concrete', c, { seed, wear: .05 }); m.cap(ring(van ? .7 : .42, .74), h + H); if (lod < 2.4) return;
  m.mat('glow', 'concrete', [.86, .94, 1], { lit: .9 }); m.box(L * .97, h + .34, 0, .04, h + .4, W * .5); m.mat('glow', 'concrete', [1, .1, .06], { lit: .8 }); m.box(-L * .99, h + .36, 0, .03, h + .42, W * .86); m.mat('glow', 'concrete', [.3, .7, 1], { lit: .3 }); m.box(0, h - .03, 0, L * .7, h - .01, W * .6, { bottom: true });
}
/** 全息广告台：低矮的投影座，上面悬着一幅或几幅发光的画面 */
function holo(m: Mesh, x: number, y: number, z: number, ux: number, uz: number, seed: number, lod: number) {
  const r = rng(seed), c = pick(r, HOLO), d = pick(r, HOLO), w = 1.1 + r() * 1.7, H = w * (1.5 + r() * 1.3), b = 1.7 + r() * 1.4; m.frame(x, y, z, ux, uz); m.mat('metal', 'concrete', BLACK[0], { seed, wear: .06 }); m.box(0, 0, 0, w * .72, .5, .34); if (lod < 2.4) { m.mat('glow', 'concrete', c, { lit: .7 }); m.box(0, b, 0, w, b + H, .04, { bottom: true }); return; }
  m.mat('glow', 'concrete', c, { lit: 1 }); m.box(0, .5, 0, w * .6, .56, .16); const bar = (s0: number, y0: number, s1: number, y1: number) => m.box((s0 + s1) / 2, b + y0, 0, (s1 - s0) / 2, b + y1, .03, { bottom: true }); bar(-w, H - .06, w, H); bar(-w, 0, w, .06); bar(-w, 0, -w + .06, H); bar(w - .06, 0, w, H);
  const k = Math.floor(r() * 4); m.mat('glow', 'concrete', d, { lit: .85 }); if (k === 0) for (let i = 0; i < 5; i++) { const q = (i + .5) / 5 * H * .5 + H * .08; bar(-w * .8, q, -w * .8 + w * 1.6 * (.3 + r() * .7), q + H * .045); } else if (k === 1) for (let i = 0; i < 7; i++) { const s = -w * .8 + i * w * .235; bar(s, H * .1, s + w * .14, H * (.15 + r() * .4)); } else if (k === 2) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (r() < .3) continue; bar(-w * .78 + i * w * .4, H * (.08 + j * .15), -w * .78 + i * w * .4 + w * .3, H * (.19 + j * .15)); } else for (let i = 0; i < 6; i++) { const u = Math.abs(i - 2.5) / 3; bar(-w * .7 * (1 - u), H * (.08 + i * .08), w * .7 * (1 - u), H * (.12 + i * .08)); }
  m.mat('glow', 'concrete', c, { lit: .9 }); bar(-w * .55, H * .68, w * .55, H * .72); bar(-w * .3, H * .76, w * .3, H * .9);
}
/** 自助售货亭 */
function kiosk(m: Mesh, x: number, y: number, z: number, ux: number, uz: number, seed: number) { const c = HOLO[seed % HOLO.length]; m.frame(x, y, z, ux, uz); m.mat('metal', 'concrete', WHITE[seed % 3], { seed, wear: .06 }); m.box(0, 0, 0, 1.5, 2.5, .8); m.box(0, 2.5, .3, 1.7, 2.62, 1.25, { bottom: true }); m.mat('glow', 'concrete', c, { lit: .8 }); m.box(0, 1.1, .82, 1.25, 2.2, .02); m.mat('glow', 'concrete', [.9, .95, 1], { lit: .6 }); m.box(0, 2.48, .9, 1.3, 2.5, .04, { bottom: true }); m.mat('metal', 'concrete', BLACK[1], { wear: .06 }); m.box(0, .2, .82, 1.25, .95, .03); }

/** 仿生人（351、412 康茂集团的产品：灰皮、光头）：一身浅色连体服，颈后一圈细光。在街上送货、清扫、领路是推测 */
function droid(m: Mesh, x: number, y: number, z: number, a: number, seed: number, near: boolean) {
  const n = near ? 8 : 5, st = seed % 3 ? .2 : .03, H = .99 + seed % 7 * .012, P = (f: number, u: number, d: number): number[] => [f, u * H, d], grey = mx(MC.alloy, MC.ceramic, .35, .92); m.frame(x, y, z, Math.cos(a), Math.sin(a)); m.mat('metal', 'concrete', WHITE[seed % 3], { seed, wear: .02 });
  for (const e of [-1, 1]) { m.limb([P(e * st, .04, e * .1), P(e * st * .55, .5, e * .1), P(0, .95, e * .085)], [.055, .066, .092], n, true); m.box(e * st + .05, 0, e * .1, .14, .07, .05); m.limb([P(0, 1.42, e * .2), P(-e * st * .5, 1.15, e * .25), P(-e * st * .9 + .06, .88, e * .24)], [.052, .046, .034], n, true); }
  m.limb([P(0, .9, 0), P(0, 1.05, 0), P(.01, 1.3, 0), P(0, 1.46, 0)], [.13, .125, .165, .11], n + 2, true); m.mat('plain', 'plaster', grey, { seed, wear: .02 }); m.limb([P(0, 1.44, 0), P(.012, 1.56, 0)], [.052, .054], n); m.limb([P(.02, 1.53, 0), P(.03, 1.6, 0), P(.02, 1.7, 0), P(.01, 1.775, 0)], [.06, .085, .092, .045], n + 2, true); if (!near) return;
  m.mat('glow', 'concrete', [.45, .82, 1], { lit: .8 }); m.box(-.058, 1.475 * H, 0, .012, 1.49 * H, .06, { bottom: true }); m.mat('curtain', 'concrete', [.03, .04, .05], { wear: 0, lit: 0 }); m.box(.106, 1.63 * H, 0, .008, 1.655 * H, .055, { bottom: true });
}
/** 树池：白色的长圆矮台，边沿就是坐凳，里面一棵矮树和一圈草。放在人行道靠里的一侧，不挡路，也不挡灯柱 */
function planter(m: Mesh, x: number, y: number, z: number, ux: number, uz: number, seed: number, lod: number) {
  const r = rng(seed), n = lod > 2.8 ? 14 : 8, L = 1.7 + r() * .9, W = .95, oval = (k: number): [number, number][] => Array.from({ length: n }, (_, i) => { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** .7 * (L - k), Math.sign(s) * Math.abs(s) ** .7 * (W - k)]; });
  m.frame(x, y, z, ux, uz); m.mat('metal', 'concrete', WHITE[seed % 3], { seed, wear: .04 }); m.loft(oval(.12), oval(0), 0, .46, { v0: 0 }); m.loft(oval(0), oval(.3), .46, .46, { v0: 0 }); m.mat('plain', 'grass', [.16, .26, .10], { seed }); m.cap(oval(.3), .43); if (lod > 2.4) { m.mat('seam', 'concrete', [.74, .87, 1], { lit: .5 }); m.loft(oval(.115), oval(.105), .05, .09, { v0: 0 }); }
  tree(m, m.leaves, x + ux * (r() - .5) * L * .8, y + .35, z + uz * (r() - .5) * L * .8, 4.2 + r() * 2.2, r, lod > 2.8 ? 3 : 2); m.frame(0, 0, 0); if (m.leaves) m.leaves.frame(0, 0, 0);
}

/** 楼前空地上的绿岛：一圈白色矮台围着草坡和两三棵树，或者一方浅水池；边沿都能坐。楼退线宽、空地大的街坊才有 */
function island(m: Mesh, x: number, y: number, z: number, R: number, seed: number, lod: number) {
  const r = rng(seed), n = lod > 2.8 ? 28 : 16, e = .72 + r() * .28, g = .7 + r() * .3, turn = r() * 3.14, pool = r() < .28, oval = (k: number): [number, number][] => Array.from({ length: n }, (_, i) => { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** g * (R - k), Math.sign(s) * Math.abs(s) ** g * (R * e - k)]; });
  m.frame(x, y, z, Math.cos(turn), Math.sin(turn)); m.mat('metal', 'concrete', WHITE[seed % 3], { seed, wear: .04 }); m.loft(oval(.15), oval(0), 0, .44, { v0: 0 }); m.loft(oval(0), oval(.62), .44, .44, { v0: 0 }); if (lod > 2.4) { m.mat('seam', 'concrete', [.74, .87, 1], { lit: .5 }); m.loft(oval(.142), oval(.132), .04, .08, { v0: 0 }); }
  if (pool) { m.mat('metal', 'concrete', [.10, .15, .17], { seed, wear: 0 }); m.cap(oval(.62), .36); return; }
  m.mat('plain', 'grass', [.17, .27, .10], { seed }); const k = [oval(.62), oval(R * .3), oval(R * .55)]; m.loft(k[0], k[1], .42, .8, { v0: 0 }); m.loft(k[1], k[2], .8, .95, { v0: 0 }); m.cap(k[2], .95);
  for (let i = 0, N = 2 + Math.floor(r() * 2.6); i < N; i++) { const a = i / N * 6.28 + r(), d = R * (.2 + r() * .3); tree(m, m.leaves, x + Math.cos(a) * d, y + .7, z + Math.sin(a) * d, 5.5 + r() * 4, r, lod > 2.8 ? 3 : 2); } m.frame(0, 0, 0); if (m.leaves) m.leaves.frame(0, 0, 0);
}

/** 地标的地块里和环广场路上不摆街上的东西：街坊边线会从地块里穿过去 */
const inLot = within(CARVE.map((q, i): [string, P[]] => [String(i), q.p]));
export function fringe(m: Mesh, bl: Block, y: Y, lod: number, here: (q: { x: number; z: number }) => boolean, all: Block[], hit: (x: number, z: number, r: number) => boolean): void {
  const free = (o: { x: number; z: number }, m = 0) => here(o) && !inLot(o.x, o.z, m) && !(ring && nearRing(o.x, o.z, m + .4)), [cx, cz] = bl.c, ring = nearRing(cx, cz, 220); if (bl.use >= Use.Rubble || edge(cx, cz) > -60) return; const [s, t] = st(cx, cz), quiet = works(s, t) ? .25 : 1, r = rng(bl.seed ^ 0x51c3), p = bl.curb, n = p.length;
  if (quiet === 1) { const g = rng(bl.seed ^ 0x3a71), G = 27; for (let x = bl.b.x0 + G * .5; x < bl.b.x1; x += G) for (let z = bl.b.z0 + G * .5; z < bl.b.z1; z += G) { const o = { x: x + (g() - .5) * 7, z: z + (g() - .5) * 7 }, R = 5 + g() * 4.5, sd = Math.floor(g() * 65535); if (free(o, R + 1.5) && inside(p, o.x, o.z) && distLine(p, o.x, o.z, true) > R + 6.5 && !hit(o.x, o.z, R + 5)) island(m, o.x, y(o.x, o.z) + .16, o.z, R, sd, lod); } }
  let A = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const side = A > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 14) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * side, nz = ux * side; // 朝街坊里面
    if (edge((a[0] + b[0]) / 2 - nx * 3, (a[1] + b[1]) / 2 - nz * 3) > -114.5) continue; // 外圈大厦背后那条窄街坊：朝楼的一边不是街，不停车
    if (L > 90 && r() < .75) { const k = .42 + r() * .16, x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k; if (nx > .02 || Math.abs(nx) <= .02 && nz > 0) overpass(m, all, bl, x, z, -nx, -nz, y, here, lod, bl.seed + i, (x, z) => !!inLot(x, z, 2.4) || ring && nearRing(x, z, 2.4)); }
    let step = Math.floor(r() * 4); for (let d = 6; d < L - 6; d += 7) {
      const k = r(), q = r(), sd = Math.floor(r() * 65535), at = (w: number, e = 0) => ({ x: a[0] + ux * (d + e) + nx * w, z: a[1] + uz * (d + e) + nz * w });
      if (++step % 4 === 0 && d > 14 && d < L - 14) { const o = at(3.1); if (free(o, 2.2)) planter(m, o.x, y(o.x, o.z) + .16, o.z, ux, uz, sd, lod); if (k < .5) { const c = at(-1.7); if (free(c)) glider(m, c.x, y(c.x, c.z) + .1, c.z, ux * side, uz * side, sd, lod); } continue; }
      if (k < .15 * quiet) { const o = at(1.5); if (free(o, 1.5)) holo(m, o.x, y(o.x, o.z) + .16, o.z, q < .5 ? ux : nx, q < .5 ? uz : nz, sd, lod); } else if (k < .17 && lod > 2.2) { const o = at(3.2); if (free(o, 1.6)) kiosk(m, o.x, y(o.x, o.z) + .16, o.z, -ux * side, -uz * side, sd); }
      else if (k < .42) { const o = at(-1.7); if (free(o)) glider(m, o.x, y(o.x, o.z) + .1, o.z, ux * side, uz * side, sd, lod); }
      /* 靠里一条车道上开着的车 */ if (q > .8 && d > 16 && d < L - 16) { const o = at(-4.4, 3); if (free(o)) glider(m, o.x, y(o.x, o.z) + .1, o.z, ux * side, uz * side, sd >> 3, lod); }
      if (lod < 2.4) continue; const many = lod > 2.8 ? 3 : 1; for (let j = 0; j < many; j++) { if (r() > .62 * quiet) continue; const o = at(.7 + r() * 3.4, r() * 7), dir = Math.atan2(uz, ux) + (r() < .5 ? 0 : Math.PI) + (r() - .5) * .5, e = Math.floor(r() * 65535); if (!free(o)) continue; if (e % 6 === 1) { droid(m, o.x, y(o.x, o.z) + .17, o.z, dir, e, lod > 2.8); continue; } m.frame(0, 0, 0); folk(m, o.x, y(o.x, o.z) + .17, o.z, dir, e, lod > 2.8 && j === 0 && e % 5 === 0, { step: r() < .75 ? .3 : 0, coat: COATS[e % COATS.length] }); }
    }
  }
}
