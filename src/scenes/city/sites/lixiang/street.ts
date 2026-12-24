// 理想城的街面：全息广告台、行人、磁悬浮汽车、自助售货亭。街道相当拥挤（420），居民穿银、白、灰、黑（420），全息光到处都是（420、421），
// 磁悬浮汽车只在城里跑（420）。具体的样子是推测。只在八百米以内现画，不占常驻内存。
import { rng } from '../../../../shared/noise.ts';
import { Use, pick, type Block, type RGB } from '../../city.ts';
import { folk } from '../../folk.ts';
import { NEON } from '../../mass.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';
import { within } from '../../site.ts';
import { LOT, edge, st, works } from './plan.ts';
import { overpass } from './terrace.ts';
import { BLACK, GREY, SILVER, WHITE } from './towers.ts';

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
  const r = rng(seed), c = pick(r, NEON), d = pick(r, NEON), w = 1.1 + r() * 1.7, H = w * (1.5 + r() * 1.3), b = 1.7 + r() * 1.4; m.frame(x, y, z, ux, uz); m.mat('metal', 'concrete', BLACK[0], { seed, wear: .06 }); m.box(0, 0, 0, w * .72, .5, .34); if (lod < 2.4) { m.mat('glow', 'concrete', c, { lit: .7 }); m.box(0, b, 0, w, b + H, .04, { bottom: true }); return; }
  m.mat('glow', 'concrete', c, { lit: 1 }); m.box(0, .5, 0, w * .6, .56, .16); const bar = (s0: number, y0: number, s1: number, y1: number) => m.box((s0 + s1) / 2, b + y0, 0, (s1 - s0) / 2, b + y1, .03, { bottom: true }); bar(-w, H - .06, w, H); bar(-w, 0, w, .06); bar(-w, 0, -w + .06, H); bar(w - .06, 0, w, H);
  const k = Math.floor(r() * 4); m.mat('glow', 'concrete', d, { lit: .85 }); if (k === 0) for (let i = 0; i < 5; i++) { const q = (i + .5) / 5 * H * .5 + H * .08; bar(-w * .8, q, -w * .8 + w * 1.6 * (.3 + r() * .7), q + H * .045); } else if (k === 1) for (let i = 0; i < 7; i++) { const s = -w * .8 + i * w * .235; bar(s, H * .1, s + w * .14, H * (.15 + r() * .4)); } else if (k === 2) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (r() < .3) continue; bar(-w * .78 + i * w * .4, H * (.08 + j * .15), -w * .78 + i * w * .4 + w * .3, H * (.19 + j * .15)); } else for (let i = 0; i < 6; i++) { const u = Math.abs(i - 2.5) / 3; bar(-w * .7 * (1 - u), H * (.08 + i * .08), w * .7 * (1 - u), H * (.12 + i * .08)); }
  m.mat('glow', 'concrete', c, { lit: .9 }); bar(-w * .55, H * .68, w * .55, H * .72); bar(-w * .3, H * .76, w * .3, H * .9);
}
/** 自助售货亭 */
function kiosk(m: Mesh, x: number, y: number, z: number, ux: number, uz: number, seed: number) { const c = NEON[seed % NEON.length]; m.frame(x, y, z, ux, uz); m.mat('metal', 'concrete', WHITE[seed % 3], { seed, wear: .06 }); m.box(0, 0, 0, 1.5, 2.5, .8); m.box(0, 2.5, .3, 1.7, 2.62, 1.25, { bottom: true }); m.mat('glow', 'concrete', c, { lit: .8 }); m.box(0, 1.1, .82, 1.25, 2.2, .02); m.mat('glow', 'concrete', [.9, .95, 1], { lit: .6 }); m.box(0, 2.48, .9, 1.3, 2.5, .04, { bottom: true }); m.mat('metal', 'concrete', BLACK[1], { wear: .06 }); m.box(0, .2, .82, 1.25, .95, .03); }

/** 地标的地块里不摆街上的东西：街坊边线会从地块里穿过去 */
const inLot = within(Object.entries(LOT));
export function fringe(m: Mesh, bl: Block, y: Y, lod: number, here: (q: { x: number; z: number }) => boolean, all: Block[]): void {
  const free = (o: { x: number; z: number }) => here(o) && !inLot(o.x, o.z), [cx, cz] = bl.c; if (bl.use >= Use.Rubble || edge(cx, cz) > -60) return; const [s, t] = st(cx, cz), quiet = works(s, t) ? .25 : 1, r = rng(bl.seed ^ 0x51c3), p = bl.curb, n = p.length;
  let A = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const side = A > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 14) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * side, nz = ux * side; // 朝街坊里面
    if (L > 90 && r() < .75) { const k = .42 + r() * .16, x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k; if (nx > .02 || Math.abs(nx) <= .02 && nz > 0) overpass(m, all, bl, x, z, -nx, -nz, y, here, lod, bl.seed + i); }
    for (let d = 6; d < L - 6; d += 7) {
      const k = r(), q = r(), sd = Math.floor(r() * 65535), at = (w: number, e = 0) => ({ x: a[0] + ux * (d + e) + nx * w, z: a[1] + uz * (d + e) + nz * w });
      if (k < .15 * quiet) { const o = at(1.5); if (free(o)) holo(m, o.x, y(o.x, o.z) + .16, o.z, q < .5 ? ux : nx, q < .5 ? uz : nz, sd, lod); } else if (k < .17 && lod > 2.2) { const o = at(3.2); if (free(o)) kiosk(m, o.x, y(o.x, o.z) + .16, o.z, -ux * side, -uz * side, sd); }
      else if (k < .42) { const o = at(-1.7); if (free(o)) glider(m, o.x, y(o.x, o.z) + .1, o.z, ux * side, uz * side, sd, lod); }
      if (lod < 2.4) continue; const many = lod > 2.8 ? 3 : 1; for (let j = 0; j < many; j++) { if (r() > .62 * quiet) continue; const o = at(.7 + r() * 3.4, r() * 7), dir = Math.atan2(uz, ux) + (r() < .5 ? 0 : Math.PI) + (r() - .5) * .5, e = Math.floor(r() * 65535); if (!free(o)) continue; m.frame(0, 0, 0); folk(m, o.x, y(o.x, o.z) + .17, o.z, dir, e, lod > 2.8 && j === 0 && e % 5 === 0, { step: r() < .75 ? .3 : 0, coat: COATS[e % COATS.length] }); }
    }
  }
}
