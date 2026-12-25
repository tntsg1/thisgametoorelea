// 二到九号定居点共用的规划：由 spec.ts 的轮廓、主街和主业用地算出地面、街坊和范围。只放几何，不画东西。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { areaOf, centroid, curve, Field, inset, obb, Path, sdPoly, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import { road, RoadCls, wn, type Line } from '../../site.ts';
import { DEM } from './dem.ts';
import { T as COAST, type Kind, type Pans, type Spec } from './spec.ts';

export const BOX: [number, number, number, number] = [-2400, -2200, 2400, 2400];
export interface Lot { p: P[]; c: P; A: number; ord: number; seed: number; ux: number; uz: number; s: number; t: number; kind: Kind }
export type Plan = ReturnType<typeof plan>;
const ext = (l: P[], d: number): P[] => { const a = l[0], b = l[1], y = l[l.length - 1], x = l[l.length - 2], u = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1; return [[a[0] + (a[0] - b[0]) / u * d, a[1] + (a[1] - b[1]) / u * d], ...l, [y[0] + (y[0] - x[0]) / v * d, y[1] + (y[1] - x[1]) / v * d]]; };
/** 盐田、虾塘的一格：到最近一道埂的距离、这一格的编号 */
export const cell = (q: Pans, x: number, z: number): { e: number; i: number; j: number } | undefined => { if (x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) return; const i = Math.floor((x - q.x0) / q.a), j = Math.floor((z - q.z0) / q.b), u = x - q.x0 - i * q.a, v = z - q.z0 - j * q.b; return { e: Math.min(u, q.a - u, v, q.b - v), i, j }; };
/** 一格是干什么的：0 蓄水，1 晒到一半，2 结了盐。卤水从离场院最远的一头进来，一格一格往场院这边放，越晒越浓，最后几列结晶 */
export const panKind = (i: number, j: number): number => { const k = i + ((i * 5 + j * 11) % 7) / 7 * 1.6 + (j % 9 < 4 ? .6 : 0); return k < 4.4 ? 2 : k < 9 ? 1 : 0; };
export function plan(s: Spec, dem: (x: number, z: number) => number = DEM[s.n]) {
  const B0 = s.box ?? BOX, T = s.T ?? COAST, town = new Field(B0[0], B0[1], B0[2], B0[3], 24, (x, z) => sdPoly(s.town, x, z)), R = Math.max(...s.town.map(q => Math.hypot(q[0] - s.heart[0], q[1] - s.heart[1])));
  const ways = s.roads.map(r => curve(r.p, 60)), wp = new Path(ways, 200), wayD = (x: number, z: number): number => wp.near(x, z)?.d ?? 1e4;
  const pierP = s.piers.map(q => { const a = q.a ?? 0; return [q.x, q.z, q.x - Math.sin(a) * q.len, q.z + Math.cos(a) * q.len]; });
  /** 潮沟：从海里往岸上越来越窄 */ const creek = s.creeks ? new Path(s.creeks.map(q => curve(q, 40)), 200) : undefined;
  const panD = (x: number, z: number): number => s.pans ? Math.max(s.pans.x0 - x, x - s.pans.x1, s.pans.z0 - z, z - s.pans.z1) : 1e4;
  const zoneY = s.zones.map(q => q.y ?? undefined);
  const pit = s.n === 8 ? { x: -1750, z: -1180, R: 300 } : undefined;
  /** 采石场：一级一级往下挖的台阶，朝东南敞开 */
  const quarry = (x: number, z: number, h: number): number => { if (!pit) return h; const d = Math.hypot(x - pit.x, z - pit.z) / (pit.R * (1 + .16 * noise2(x / 170, z / 170, 61))); if (d > 1.12) return h; const open = smooth(.1, .9, ((x - pit.x) * .7 + (z - pit.z) * .7) / pit.R), v = clamp((d - .34) / .66) * 4, st = Math.floor(v) + smooth(.82, 1, v % 1), y = 21 + st * 11.5 * (1 - open); return Math.min(h, mix(y, h, smooth(1, 1.12, d))); };
  const shape = (x: number, z: number): number => {
    let h = dem(x, z); const d = town.at(x, z); if (!s.bare && d < 90 && (h > -.6 || d < -24)) h = mix(Math.max(h, 2.7), h, smooth(4, 90, d)); h = quarry(x, z, h);
    s.zones.forEach((q, i) => { const y = zoneY[i]; if (y === undefined) return; const dz = sdPoly(q.p, x, z); if (dz > 60) return; h = q.quay && dem(x, z) < 1.3 ? dz < 0 ? y : mix(y - 2, dem(x, z), smooth(0, 7, dz)) : mix(y, h, smooth(-2, 46, dz)); });
    if (s.pans && panD(x, z) < 26) { const c = cell(s.pans, x, z), base = bed(c?.i ?? 0, c?.j ?? 0); if (c) h = mix(base + .55, base - (s.pans.kind === 'shrimp' ? 1.3 : [.42, .16, .06][panKind(c.i, c.j)]), smooth(s.pans.d, s.pans.d + 1.7, c.e)); else h = mix(Math.max(h, 2.4), h, smooth(0, 26, panD(x, z))); }
    if (s.creeks) { const q = creek!.near(x, z); if (q) { const w = 5 + 13 * smooth(0, 1, 1 - q.i / Math.max(1, creek!.a.length - 1)); if (q.d < w * 2.4) h = Math.min(h, mix(-1.1, h, smooth(w * .5, w * 2.4, q.d))); } }
    return h - .16 * noise2(x / 23, z / 23, 102);
  };
  /** 每一格塘埂的高度：盐田一样高，虾塘一块一块随地势 */
  const bed = (i: number, j: number): number => { const q = s.pans!; return q.y ?? Math.max(2.4, dem(q.x0 + (i + .5) * q.a, q.z0 + (j + .5) * q.b)) - .3; };
  const water = (x: number, z: number): number => { if (!s.pans) return -Infinity; const c = cell(s.pans, x, z); if (!c) return -Infinity; return bed(c.i, c.j) - (s.pans.kind === 'shrimp' ? .25 : panKind(c.i, c.j) > 0 ? .6 : .02); };
  /** 离用过的地多远：城区、各处用地、塘、出城的路、码头根部 */
  const own = new Field(B0[0], B0[1], B0[2], B0[3], 24, (x, z) => { let d = Math.min(sdPoly(s.town, x, z), panD(x, z), wayD(x, z) - 6); for (const q of s.zones) d = Math.min(d, sdPoly(q.p, x, z) - 14); for (const q of pierP) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - 50); if (s.field) d = Math.min(d, Math.max(s.field[0] - x, x - s.field[2], s.field[1] - z, z - s.field[3])); if (pit) d = Math.min(d, Math.hypot(x - pit.x, z - pit.z) - pit.R * 1.16); return d; });
  const edge = (x: number, z: number): number => Math.min(x - B0[0], B0[2] - x, z - B0[1], B0[3] - z);
  const weight = (x: number, z: number): number => (1 - smooth(46, 170, own.at(x, z) + 24 * wn(x, z, 150, 103))) * smooth(4, 130, edge(x, z));
  /** 一百五十米内有海水：才算滩，内陆的低地不算 */
  const low = (x: number, z: number): boolean => dem(x + 150, z + 150) < -.6 || dem(x - 150, z + 150) < -.6 || dem(x + 150, z - 150) < -.6 || dem(x - 150, z - 150) < -.6;
  function ground(x: number, z: number, g: Ground): void {
    const h = g.h = shape(x, z); g.water = -Infinity; if (h < -.5) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } const n = wn(x, z, 60, 104), d = town.at(x, z);
    if (s.pans && panD(x, z) < 0) { const c = cell(s.pans, x, z)!, k = panKind(c.i, c.j); g.water = water(x, z); g.veg = c.e < s.pans.d + 1 ? .12 : 0; g.surf = c.e < s.pans.d + 1 ? Surf.Dirt : s.pans.kind === 'shrimp' ? Surf.Mud : k === 2 ? Surf.Snow : Surf.Mud; g.surfW = k === 2 && c.e >= s.pans.d + 1 && s.pans.kind === 'salt' ? .82 : .95; return; }
    for (const q of s.zones) { if (!q.dirt) continue; const e = sdPoly(q.p, x, z); if (e > 5 + 8 * n) continue; if (s.grown) { /* 裂开的场地和长回来的草丛一块一块夹着 */ const k = smooth(-.25, .3, noise2(x / 52, z / 52, 107) + .5 * noise2(x / 19, z / 19, 108)); g.veg = .16 + .46 * k; g.surf = k > .45 ? Surf.Auto : Surf.Dirt; g.surfW = k > .45 ? 0 : .8 * (1 - k); return; } g.veg = .04; g.surf = q.quay && e < .5 ? Surf.Concrete : Surf.Dirt; g.surfW = .9 * q.dirt; return; }
    if (pit && Math.hypot(x - pit.x, z - pit.z) < pit.R * (1.02 + .1 * n)) { g.veg = 0; g.surf = Surf.Rock; g.surfW = .95; return; }
    if (s.tide && h < 1.45 + n * .35) { /* 潮滩：低处和潮沟边是光的泥，高一点一片片长着芦苇和盐蒿 */ const c = creek?.near(x, z)?.d ?? 200, k = smooth(-.12, .3, noise2(x / 96, z / 96, 105) + .55 * noise2(x / 34, z / 34, 106) + (h - 1) * .5 - .5 * smooth(46, 14, c)); g.veg = k; g.surf = k > .5 ? Surf.Auto : Surf.Mud; g.surfW = k > .5 ? 0 : .95; return; }
    if (!s.bare && d < 3) { g.veg = .06; g.surf = Surf.Dirt; g.surfW = .84; return; }
    if (!s.tide && h < 2 + n * .7 && low(x, z)) { g.veg = .04; g.surf = n < (s.rock ?? .12) - .5 ? Surf.Rock : Surf.Sand; g.surfW = .92; return; }
    if (!s.bare && d < 26 + 18 * n) { g.veg = .34; g.surf = Surf.Dirt; g.surfW = .7 * smooth(.35, -.15, n); return; } g.veg = 1; g.surf = Surf.Auto; g.surfW = 0;
  }
  /** 899 章以前这里还没有人：地形和草木照原样 */
  const patches: TerrainPatch[] = T.found < 2 ? [] : [{ id: `scenes:ding${s.n}-wild`, siteKey: s.site, bounds: [...B0], order: 1, changesAt: [T.found], apply(x, z, ch, g) { if (ch >= T.found || weight(x, z) <= 0) return; g.h = dem(x, z); g.water = -Infinity; if (g.h > 1.6) { g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; } else if (g.h < -.5) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; } else { g.veg = .05; g.surf = Surf.Sand; g.surfW = .9; } } }];
  const lines: Line[] = s.roads.map((r, i) => road(`d${s.n}-${i}`, r.p, r.hw, r.dirt ? RoadCls.Dirt : RoadCls.New, { from: T.found, ruin: r.ruin ?? (r.dirt ? .1 : 0), through: true, lamps: false }));
  let NET: { lots: Lot[]; cuts: Cut[] } | undefined;
  /** 街坊各章共用一套：同一块地能看着它从集装箱房变成楼 */
  function net() {
    if (NET) return NET; const cuts: Cut[] = []; let q: Poly[] = [{ p: s.town, e: s.town.map(() => 0) }]; for (const [l, h] of s.spines) { const c = ext(curve(l, 60), 80); q = q.flatMap(a => split(a, c, h, cuts)); }
    const r = rng(8000 + s.n * 7); q = q.flatMap(a => subdivide(a, c => s.lot * (.78 + .5 * smooth(0, R, Math.hypot(c[0] - s.heart[0], c[1] - s.heart[1]))) * (1 + .4 * wn(c[0], c[1], 260, 73)), A => A > 2.6e4 ? 4.4 : A > 1.3e4 ? 3.8 : 3.1, r, cuts));
    const tot = s.mix.reduce((n, m) => n + m[1], 0), lots = q.map((a, i): Lot | undefined => { const p = inset(a, 2.4)?.p; if (!p || areaOf(p) < 420) return; if (p.some(v => shape(v[0], v[1]) < 2.2)) return; const c = centroid(p), o = obb(p), h = Math.abs(o.ux) >= .7071 ? [o.ux, o.uz] : [-o.uz, o.ux], f = h[0] < 0 ? -1 : 1, seed = 1000 + s.n * 97 + i * 37, ord = Math.hypot(c[0] - s.heart[0], c[1] - s.heart[1]) / R + .14 * wn(c[0], c[1], 220, 71);
      let v = (seed * 7919 % 1009) / 1009 * tot, kind: Kind = 'home'; for (const [k, w] of s.mix) { if (v < w) { kind = k; break; } v -= w; } if (s.core !== false && ord < .3 && (kind === 'ware' || kind === 'yard' || kind === 'mill' || kind === 'hut' || kind === 'box')) kind = 'home'; if ((kind === 'ware' || kind === 'yard' || kind === 'mill' || kind === 'cabin') && areaOf(p) < 2400) kind = 'home';
      return { p, c, s: c[0], t: c[1], A: areaOf(p), seed, ux: h[0] * f, uz: h[1] * f, ord, kind }; }).filter((a): a is Lot => !!a).sort((a, b) => a.ord - b.ord); /* 离中心最近的几块里定一块办公的 */ if (!lots.slice(0, 8).some(l => l.kind === 'civic')) { const l = lots.slice(0, 8).reduce((a, b) => b.A > a.A ? b : a); l.kind = 'civic'; } return NET = { lots, cuts };
  }
  return { s, B: B0, T, dem, shape, grown: (ch: number): number => ch < T.found ? 0 : ch < T.wave ? .46 : ch < T.full ? .8 : 9, ground, weight, patches, lines, net, R, town, water, bed, wayD, own, pit, free() { NET = undefined; } };
}
