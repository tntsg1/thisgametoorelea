// 沿海公路北边围着栅栏的果园、农场、种植园（717），和 1026 章前后城北的棉花、甘蔗地。
// 依据：717（公路北面是围着栅栏的果园、农场、种植园），1026–1031（郊外种棉花和甘蔗，农田和森林之间有铁丝网和围墙）。地块大小、种什么果树、农舍的位置是推测。
import { place, type Era, type Place } from '../../kit.ts';
import { M } from '../../city.ts';
import { inset, obb, sdPoly, split, areaOf, centroid, type Cut, type P, type Poly } from '../../poly.ts';
import { RoadCls } from '../../site.ts';
import { cow } from '../../farm.ts';
import { fence } from '../../north/kit.ts';
import { tree } from '../../roads.ts';
import { person } from '../xizhou/folk.ts';
import { mesh } from '../xizhou/lib.ts';
import { HUE, MC, Pen, Site, T as TT, crate, face, jig, mix, mx, neat, rng, truck, type RGB } from '../haiya1/lib.ts';
import { banana, garden, palm, type Plant } from './flora.ts';
import { LAWN, MUD, body, dressAll, house } from './homes.ts';
import { BEI, FARM, FARM2, T, beiD, yanD } from './plan.ts';
import { huts2 } from './wood.ts';

type Crop = 'mango' | 'coco' | 'banana' | 'cane' | 'cotton' | 'veg' | 'pasture'; interface Plot { p: P[]; c: P; ux: number; uz: number; a: number; b: number; k: Crop; seed: number }
const SOIL: RGB = mx(MC.soil, MC.sand, .42, .98), GRASS: RGB = mx(MC.olive, MC.straw, .3, 1.16), LEAF: RGB = mx(MC.olive, MC.straw, .18, 1.1), CANE: RGB = mx(MC.olive, MC.straw, .42, 1.24);
const TINT: Record<Crop, [RGB, RGB, number]> = { mango: [mx(GRASS, SOIL, .12), mx(GRASS, SOIL, .4), 9], coco: [mx(GRASS, MC.straw, .1), mx(GRASS, SOIL, .3), 9], banana: [mx(LEAF, SOIL, .22), mx(LEAF, SOIL, .6), 4], cane: [CANE, mx(CANE, SOIL, .22), 3], cotton: [mx(LEAF, MC.ceramic, .14), mx(LEAF, SOIL, .5), 2.4], veg: [LEAF, mx(LEAF, SOIL, .7), 2], pasture: [mx(GRASS, MC.straw, .2), GRASS, 30] };
/** 切成两三公顷一块，中间留机耕路 */
function plots(poly: P[], seed: number, pick: (r: number, c: P) => Crop, cuts: Cut[], road?: P[]): Plot[] {
  const r = rng(seed), rec = (a: Poly, d: number): Poly[] => { const A = areaOf(a.p), o = obb(a.p); if (A < 2.7e4 * (.7 + r() * .8) || d > 9 || o.b < 20) return [a]; const t = (r() - .5) * .3 * o.a, k = (r() - .5) * .14, vx = -o.uz + o.ux * k, vz = o.ux + o.uz * k, R = o.b * 2.2, x = o.cx + o.ux * t, z = o.cz + o.uz * t, q = split(a, [[x - vx * R, z - vz * R], [x, z], [x + vx * R, z + vz * R]], 2.6, cuts); return q.length < 2 ? [a] : q.flatMap(v => rec(v, d + 1)); };
  const all: Poly = { p: poly, e: poly.map(() => 0) }; return (road ? split(all, road, 11) : [all]).flatMap(a => rec(a, 0)).flatMap((a, i): Plot[] => { const p = inset(a, 2)?.p; if (!p || areaOf(p) < 3000) return []; const o = obb(p), c = centroid(p); /* 边上空出几块，轮廓不要太整 */ if (sdPoly(poly, c[0], c[1]) > -115 && r() < .34) return []; return [{ p, c, ux: o.ux, uz: o.uz, a: o.a, b: o.b, k: pick(r(), c), seed: seed + i * 13 }]; });
}
/** 一块地：远处是一行行的颜色，走近了才有树和庄稼 */
function crop(e: Era, q: Plot): void {
  const r = rng(q.seed), [c0, c1, sp] = TINT[q.k], S = new Site(e, q.c, Math.atan2(q.uz, q.ux)), k0 = .92 + r() * .16; e.areas.push({ p: q.p, c: jig(c0, k0), a: .95, rows: q.k === 'pasture' ? undefined : { u: [q.ux, q.uz], s: sp, c: jig(c1, k0), o: q.c } }); if (q.k !== 'cotton' && q.k !== 'veg') fence(S, [...q.p, q.p[0]].map(v => { const x = v[0] - q.c[0], z = v[1] - q.c[1]; return [x * q.ux + z * q.uz, z * q.ux - x * q.uz] as P; }), { h: 1.25, rails: 2, seed: q.seed, step: 3 });
  const CELL = q.k === 'cane' || q.k === 'cotton' || q.k === 'veg' ? 24 : 40, nx = Math.ceil(q.a / CELL), nz = Math.ceil(q.b / CELL), ok = (s: number, t: number, m: number) => { const w = S.w(s, t); return sdPoly(q.p, w[0], w[1]) < -m; }; if (q.k === 'pasture') { for (let i = 0; i < 16; i++) { const s = (r() * 2 - 1) * q.a, t = (r() * 2 - 1) * q.b, g = r() * 6.28; if (ok(s, t, 4)) S.put(s, t, 0, 2, 2, p => cow(p.f(), 0, 0, g, i + q.seed)); } const G: Plant[] = []; for (let i = 0; i < 9; i++) { const s = (r() * 2 - 1) * q.a, t = (r() * 2 - 1) * q.b; if (ok(s, t, 5)) G.push([...S.w(s, t), i % 3 ? 2 : 0, (q.seed + i) & 1023]); } garden(e, G, 1); return; }
  for (let i = -nx; i < nx; i++) for (let j = -nz; j < nz; j++) {
    const s = (i + .5) * CELL, t = (j + .5) * CELL; if (!ok(s, t, -CELL * .7)) continue; const sd = q.seed * 7 + i * 31 + j;
    if (q.k === 'mango' || q.k === 'coco' || q.k === 'banana') { const d = q.k === 'banana' ? 5 : 10, at: [number, number, number][] = []; for (let u = -CELL / 2 + d / 2; u < CELL / 2; u += d) for (let v = -CELL / 2 + d / 2; v < CELL / 2; v += d) if (ok(s + u, t + v, 2.4) && hash(sd, u, v) > .06) at.push([...S.w(s + u + (hash(sd, v, u) - .5) * .9, t + v + (hash(u, sd, v) - .5) * .9), Math.floor(hash(v, u, sd) * 1000)]); if (!at.length) continue;
      const [x, z] = S.w(s, t), k = q.k; e.items.push({ x, z, r: CELL * .75, min: k === 'banana' ? 2 : 1, small: true, build(m, _y, lod, gy, lf) { for (const [X, Z, h] of at) { if (k === 'mango') tree(m, lf, X, gy(X, Z), Z, 4 + h / 700, rng(h), lod > 2 ? 2 : lod); else { const p = new Pen(m, lf, lod, gy, X, Z, h); if (k === 'coco') palm(p, 8 + h / 250, h); else banana(p, h); } } } }); continue; }
    const k = q.k, n = Math.floor(CELL / sp); S.put(s, t, 0, CELL * .72, 2, p => { const m = p.f(), rr = rng(sd + 7); for (let v = 0; v < n; v++) { const T0 = -CELL / 2 + (v + .5) * sp, seg = p.lod > 2 ? 8 : m.far ? 2 : 3, L = CELL / seg; for (let u = 0; u < seg; u++) { const S0 = -CELL / 2 + (u + .5) * L; if (!ok(s + S0, t + T0, 1.6)) continue; const y = p.h(S0, T0);
      if (k === 'cane') { const H = 2.5 + rr() * .7, w = .5 + rr() * .25; m.mat('plain', 'grass', jig(CANE, .74 + rr() * .3), { seed: u, green: .4 }); m.loft([[S0 - L / 2, T0 - .35], [S0 + L / 2, T0 - .35], [S0 + L / 2, T0 + .35], [S0 - L / 2, T0 + .35]], [[S0 - L / 2, T0 - w], [S0 + L / 2, T0 - w], [S0 + L / 2, T0 + w], [S0 - L / 2, T0 + w]], y, y + H * .8); if (p.lod < 3) { m.cap([[S0 - L / 2, T0 - w], [S0 + L / 2, T0 - w], [S0 + L / 2, T0 + w], [S0 - L / 2, T0 + w]], y + H * .8); continue; } for (let g = 0; g < 7; g++) { const a = rr() * 6.28, x = S0 + (rr() - .5) * L, z = T0 + (rr() - .5) * 1.1, l = .7 + rr() * .6, C = Math.cos(a), D = Math.sin(a); m.mat('plain', 'grass', jig(CANE, .85 + rr() * .4), { green: .4, seed: g }); for (const f of [1, -1]) face(m, [[x - D * .05, y + H * .72, z + C * .05], [x + D * .05, y + H * .72, z - C * .05], [x + C * l * .5, y + H + .35, z + D * l * .5], [x + C * l, y + H - .1, z + D * l]], [0, f, 0]); } }
      else { const H = k === 'cotton' ? .9 : .28 + rr() * .3, w = k === 'cotton' ? .5 : .42; m.mat('plain', 'grass', jig(k === 'cotton' ? LEAF : (v >> 1) % 3 ? LEAF : mx(LEAF, MC.straw, .4), .85 + rr() * .3), { seed: u, green: .4 }); m.loft([[S0 - L / 2, T0 - w], [S0 + L / 2, T0 - w], [S0 + L / 2, T0 + w], [S0 - L / 2, T0 + w]], [[S0 - L * .46, T0 - w * .5], [S0 + L * .46, T0 - w * .5], [S0 + L * .46, T0 + w * .5], [S0 - L * .46, T0 + w * .5]], y - .05, y + H); m.cap([[S0 - L * .46, T0 - w * .5], [S0 + L * .46, T0 - w * .5], [S0 + L * .46, T0 + w * .5], [S0 - L * .46, T0 + w * .5]], y + H); if (k === 'cotton' && p.lod > 2) { m.mat('plain', 'plaster', HUE.white, { wear: .05 }); for (let g = 0; g < 6; g++) { const x = S0 + (rr() - .5) * L, e2 = g % 2 ? 1 : -1, h = y + .3 + rr() * .5, z = T0 + e2 * (.5 - (h - y) * .28); m.poly([[x - .09 * e2, h, z + e2 * .04], [x + .09 * e2, h, z + e2 * .04], [x + .07 * e2, h + .15, z], [x - .07 * e2, h + .15, z]], [0, .5, e2]); } } else if (k === 'cotton') { m.mat('plain', 'plaster', mx(HUE.white, LEAF, .3)); m.box(S0, y + H, T0, L * .4, y + H + .05, w * .3); } } } } });
  }
  if (r() < .5) for (let i = 0; i < 4; i++) { const s = (r() * 2 - 1) * q.a * .8, t = (r() * 2 - 1) * q.b * .8, sd = q.seed + i; if (ok(s, t, 4)) S.put(s, t, r() * 6, 1, 2, p => person(p, { seed: sd, kit: 'worker', pose: i % 2 ? 'carry' : 'stand' })); }
}
const hash = (a: number, b: number, c: number): number => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };
/** 农舍：一座住人的房子、一座谷仓、院里的车和水井 */
function stead(e: Era, x: number, z: number, g: number, seed: number, city: boolean): void {
  const S = new Site(e, [x, z], g), r = rng(seed); S.area([[-17, -14], [17, -14], [17, 14], [-17, 14]], MUD, .85); if (city) { const q = house(x + Math.cos(g) * -6, z + Math.sin(g) * -6, g, 5, 4.2, 2, seed, 0, true); body(e, q, .6); dressAll(e, [q], .7); } else huts2(e, [{ x: x - Math.cos(g) * 6, z: z - Math.sin(g) * 6, g, a: 4.6, b: 3.6, h: 3, seed, shop: false, open: true, thatch: seed % 2 > 0, c: mx(TT.plank, MC.sand, .3) }], .5);
  S.bld(9, 2, 5, 7.4, 4.4, M.House, 'shed', 'bark', jig(mx(TT.plank, MC.rust, .3), .85), { roof: 'corrugated', rtint: jig(TT.tin, .9), lit: .4, wear: .3, seed: seed & 65535 }); S.put(0, -9, r(), 4, 1, p => truck(p, { kind: 'pickup', c: [HUE.union, HUE.rust, TT.olive][seed % 3], seed, load: 'none' })); S.put(1, 9, 0, 2, 2, p => { const m = p.f(); for (let i = 0; i < 4; i++) crate(m, i * .8 - 1.2, 0, .34, .4 + (i % 2) * .3, .3, TT.plank, 0, i); }); garden(e, [[...S.w(-14, 10), 1, seed & 511], [...S.w(-13, -11), 0, (seed + 3) & 511], [...S.w(14, 12), 2, (seed + 5) & 511], [...S.w(-1, 12), 3, (seed + 7) & 511]], 1);
}
const lanes = (e: Era, cuts: Cut[]): void => { for (const c of cuts) e.streets.push({ p: c.p, hw: Math.min(2.2, c.hw), cls: RoadCls.Dirt, seed: Math.abs(Math.round(c.p[0][0])) & 1023, ruin: 0, flat: true, h0: c.h0, h1: c.h1 }); };
export const farms: Place = place('st:farms', FARM, [T.town, T.city], (ch, e) => {
  if (ch < T.town) return; const cuts: Cut[] = [], W: Crop[] = ['mango', 'coco', 'banana', 'cane', 'veg', 'pasture', 'mango', 'cane'], L = plots(FARM, 7170, r => W[Math.floor(r * W.length)], cuts); lanes(e, cuts); L.forEach((q, i) => { crop(e, q); if (i % 7 === 3) stead(e, q.c[0], q.c[1], Math.atan2(q.uz, q.ux), 7100 + i, ch >= T.city); }); neat(e, .16); void yanD;
});
/** 1026：城北的棉花和甘蔗地，靠林子那边拉着铁丝网 */
export const cotton: Place = place('st:cotton', FARM2, [T.city, T.farm], (ch, e) => {
  if (ch < T.city) return; const late = ch >= T.farm, cuts: Cut[] = [], L = plots(FARM2, 1026, r => late ? r < .42 ? 'cotton' : r < .76 ? 'cane' : r < .86 ? 'veg' : 'mango' : r < .4 ? 'veg' : r < .7 ? 'cane' : 'pasture', cuts, BEI.filter(q => q[1] < -1500)); lanes(e, cuts); L.forEach((q, i) => { crop(e, q); if (i % 6 === 2) stead(e, q.c[0], q.c[1], Math.atan2(q.uz, q.ux), 1026 + i, true); }); if (late) mesh(e, [...FARM2, FARM2[0]].map((q): P => { const c = centroid(FARM2), d = Math.hypot(q[0] - c[0], q[1] - c[1]); return [mix(c[0], q[0], 1 + 12 / d), mix(c[1], q[1], 1 + 12 / d)]; }), 2.8, { razor: true, gate: (x, z) => beiD(x, z) < 8 }); neat(e, .14);
});
export const fields: Place[] = [farms, cotton];
