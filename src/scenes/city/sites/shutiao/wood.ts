// 薯条港的木头年代：帐篷旁的草屋和木窝棚（680、684），带小院的木屋（717）；还有各章都有的小公园。
import { M } from '../../city.ts';
import { bx, type Era } from '../../kit.ts';
import { obb, sdPoly, type P } from '../../poly.ts';
import { bench } from '../xizhou/dawn.ts';
import { best } from '../luoye/town.ts';
import { HUE, MC, Site, T as TT, WARM, crate, face, jig, lampBox, mx, rng, type Mesh, type RGB } from '../haiya1/lib.ts';
import { THATCH, garden, hutRoof, type Plant } from './flora.ts';
import { LAWN, MUD, PAVE, SHOPS, SIGN, place3 } from './homes.ts';
import { hanzi } from '../../hanzi.ts';
import type { Kind, Lot } from './plan.ts';

const PLANK: RGB[] = [mx(TT.plank, MC.sand, .3), mx(TT.old, MC.ceramic, .22), mx(TT.plank, MC.rust, .2, .92), mx(TT.cut, MC.soil, .3), mx(mx(MC.vaultBlue, MC.olive, .4), MC.ceramic, .35)];
interface Hut { x: number; z: number; g: number; a: number; b: number; h: number; seed: number; shop: boolean; open: boolean; thatch: boolean; c: RGB }
/** 木屋外面：架空的门廊、柱子、台阶、窗，院子的矮木栅 */
function porch(m: Mesh, lod: number, q: Hut, lit: number): void {
  const { a, b, h, seed, c } = q, r = rng(seed * 19 + 3), z = -b, G = 1.9, z1 = z - G, wood = jig(c, .8), on = q.open && r() < lit; m.mat('plain', 'bark', wood, { seed, wear: .6 }); m.box(0, .22, z - G / 2, a, .4, G / 2, { bottom: true }); const y1 = h + .06, y2 = h - .5, A = a + .4;
  m.mat('plain', q.thatch ? 'grass' : 'corrugated', q.thatch ? THATCH : mx(TT.tin, MC.rust, (seed % 5) * .14), { seed, wear: .8 }); for (const g of [1, -1]) face(m, [[-A, y1 - (g < 0 ? .05 : 0), z + .1], [A, y1 - (g < 0 ? .05 : 0), z + .1], [A, y2 - (g < 0 ? .05 : 0), z1 - .3], [-A, y2 - (g < 0 ? .05 : 0), z1 - .3]], [0, g, -.3 * g]); if (m.far) return;
  m.mat('plain', 'bark', wood, { seed, wear: .6 }); for (const s of [-a + .1, 0, a - .1]) m.box(s, -.4, z1 + .1, .07, y2 + .1, .07); m.box(0, -.1, z1 - .25, .8, .2, .2); if (lod > 2) { for (const [s0, s1] of [[-a + .1, -.9], [.9, a - .1]]) { m.box((s0 + s1) / 2, 1.15, z1 + .1, (s1 - s0) / 2, 1.23, .04, { bottom: true }); for (let i = 0; i <= 5; i++) m.box(s0 + (s1 - s0) * i / 5, .4, z1 + .1, .025, 1.15, .025); } }
  m.mat('plain', 'bark', jig(c, .55), { wear: .5 }); m.box(0, .4, z - .03, q.shop ? a * .7 : .48, 2.3, .04); if (q.shop) { m.mat(on ? 'lamp' : 'plain', 'concrete', on ? WARM : TT.dark, { lit: on ? .35 : 0 }); m.box(0, 1.05, z - .06, a * .62, 2.15, .03); const s = SIGN[seed % 6]; m.mat('plain', 'bark', s, { wear: .5 }); m.box(0, y2 - .05, z1 - .34, a * .5, y2 + .6, .04); if (lod > 2) { const t = SHOPS[(seed * 3) % SHOPS.length], n = [...t].length, back = m.sub(0, 0, z1 - .34, -1, 0); m.mat(on ? 'glow' : 'plain', 'concrete', mx(MC.ceramic, MC.straw, .2), { lit: on ? .6 : 0 }); hanzi(m, t, -(n * .56 - .08) / 2, y2 + .02, .05, .48, { step: .56 }); back(); } } else for (const e of [-1, 1]) { m.mat(on ? 'lamp' : 'plain', 'concrete', on ? WARM : HUE.glass, { lit: on ? .3 : 0 }); m.box(e * a * .58, 1.2, z - .03, .5, 2.1, .03); }
  if (on && lod > 1) lampBox(m, .9, 2.35, z - .3, .1, .1, .7); if (lod < 3 || q.shop) return; /* 小院 */ const Y = z1 - 3.4; m.mat('plain', 'bark', TT.old, { wear: .8 }); for (const e of [-1, 1]) { for (let i = 0; i < 6; i++) m.box(e * (a + .7), -.2, z1 - i * .66, .04, .85, .04); m.box(e * (a + .7), .55, z1 - 1.7, .025, .62, 1.7, { bottom: true }); for (let i = 0; i < 7; i++) m.box(e * (1 + i * (a - .3) / 6), -.2, Y, .04, .85, .04); m.box(e * (a / 2 + .85), .55, Y, a / 2 - .15, .62, .025, { bottom: true }); } if (r() < .6) crate(m, a * .6, z1 - .8, .4, .4, .35, TT.plank, 0, seed);
}
export function huts2(e: Era, H: Hut[], lit: number): void {
  for (const q of H) e.blds.push(bx(q.x, q.z, q.a, q.b, q.h, q.shop ? 'shack' : 'house', 'bark', q.c, { m: M.House, roof: q.thatch ? 'grass' : 'corrugated', rtint: q.thatch ? jig(THATCH, .9) : jig(mx(TT.tin, MC.rust, (q.seed % 5) * .14), .95), lit: lit * .8, wear: .3, green: .05, soot: .05, seed: q.seed & 65535 }, q.g));
  for (let i = 0; i < H.length; i += 16) { const g = H.slice(i, i + 16), cx = g.reduce((q, b) => q + b.x, 0) / g.length, cz = g.reduce((q, b) => q + b.z, 0) / g.length, R = Math.max(...g.map(b => Math.hypot(b.x - cx, b.z - cz))) + 11; e.items.push({ x: cx, z: cz, r: R, min: 2, small: true, build(m, _y, lod, gy) { for (const q of g) { m.frame(q.x, gy(q.x, q.z), q.z, Math.cos(q.g), Math.sin(q.g)); m.aoLo = .7; porch(m, lod, q, lit); } } }); }
}
/** 717 的木屋：住家有小院，老码头边的挤在一起开店 */
export function woodLot(e: Era, l: Lot, kind: Kind, busy: number, lit: number): void {
  const r = rng(l.seed * 3 + 1), tight = kind === 'bar' || kind === 'shop', w = best(l, tight ? [[4.2, 5.4, .8, 6], [3.8, 4.6, .7, 5, .96]] : [[4.3, 5.8, 4.4, 9], [4, 5, 3, 7.4, .96], [3.6, 4.2, 2.4, 6, .9]], .94) as Parameters<typeof place3>[1] | undefined; e.areas.push({ p: l.p, c: jig(tight ? MUD : mx(MUD, LAWN, .5), .92 + r() * .14), a: .8 }); if (!w) { garden(e, [[l.c[0], l.c[1], 0, l.seed & 1023], [l.c[0] + 4, l.c[1], 1, l.seed & 511]]); return; }
  const H: Hut[] = [], G: Plant[] = []; place3(w.l, w, (x, z, g, i, j) => { const k = l.seed * 7 + i * 131 + j * 17, q = rng(k); if (q() < .1) { G.push([x, z, i % 3, k & 1023], [x + 3, z + 2, 1, (k + 1) & 1023]); return; } const shop = tight || q() < .06, D = shop ? .95 : 2.6; H.push({ x: x - Math.sin(g) * D, z: z + Math.cos(g) * D, g: g + (q() - .5) * .04, a: w.a - q() * .5, b: w.b - D, h: tight && q() < .3 ? 5.4 : 2.9 + q() * .3, seed: k, shop, open: q() < busy + .1, thatch: q() < .3, c: jig(PLANK[Math.floor(q() * 5)], .88 + q() * .2) }); }); huts2(e, H, lit);
  const b = obb(l.p), R = Math.max(b.a, b.b), n = Math.round(l.A / (tight ? 700 : 170)); for (let i = 0; i < n * 3 && G.length < n; i++) { const x = l.c[0] + (r() * 2 - 1) * R, z = l.c[1] + (r() * 2 - 1) * R; if (sdPoly(l.p, x, z) > -1.2 || H.some(q => { const c = Math.cos(q.g), d = Math.sin(q.g); return Math.abs((x - q.x) * c + (z - q.z) * d) < q.a + 1 && Math.abs((z - q.z) * c - (x - q.x) * d + 1.4) < q.b + 2.6; })) continue; G.push([x, z, [0, 1, 1, 2, 3][Math.floor(r() * 5)], (l.seed + i * 13) & 1023]); } garden(e, G);
}
/** 小公园：草地、棕榈、长椅、一座草亭 */
export function parkLot(e: Era, l: Lot, raw: boolean): void {
  const r = rng(l.seed), o = obb(l.p), S = new Site(e, l.c, Math.atan2(l.uz, l.ux)), R = Math.max(o.a, o.b), G: Plant[] = []; e.areas.push({ p: l.p, c: jig(LAWN, .95 + r() * .1), a: .9 }); const cr = (a: P, b: P) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * 1.3, nz = (b[0] - a[0]) / L * 1.3; e.areas.push({ p: [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], c: raw ? MUD : PAVE, a: .9 }); }; const n = l.p.length; for (let i = 0; i < 4; i++) cr(l.c, l.p[Math.floor(i * n / 4)]); S.spot(0, 0, 5.4, raw ? MUD : PAVE, .9, .1, l.seed);
  S.put(0, 0, r(), 4, 1, p => hutRoof(p, 2.4, 2.4, l.seed, { lit: raw ? 0 : .7 })); for (let i = 0; i < l.A / 75; i++) { const x = l.c[0] + (r() * 2 - 1) * R, z = l.c[1] + (r() * 2 - 1) * R; if (sdPoly(l.p, x, z) > -2 || Math.hypot(x - l.c[0], z - l.c[1]) < 6) continue; G.push([x, z, [0, 0, 2, 1, 3][Math.floor(r() * 5)], (l.seed + i * 11) & 1023]); } garden(e, G, 1); if (!raw) for (let i = 0; i < 4; i++) S.put(Math.cos(i * 1.57 + .8) * 5.2, Math.sin(i * 1.57 + .8) * 5.2, i * 1.57 + .8 + Math.PI / 2, 1.2, 3, p => bench(p, i));
}
