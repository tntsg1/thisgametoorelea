// 大荒漠的实体：废城的楼、插在沙里的电梯外壳、躺在地上的主缆。只在 Worker 里跑，纯函数。
// 依据：断壁残垣、锈蚀的钢铁巨构（502、986），楼半腰嵌着电梯碎片（982），弧形的金属外壳立在沙地上（505），主缆是碳纳米管（670）。楼的样子、主缆三百米粗、外壳的构造是推测。
import { clamp, hash3, rng, smooth } from '../../shared/noise.ts';
import { faceLL, scrapAt, wasteAt, wh } from '../../shared/waste.ts';
import { M, type Bld, type RGB } from '../city/city.ts';
import { build } from '../city/mass.ts';
import { Mesh } from '../city/mesh.ts';
import { C as MC, mx } from '../city/pal.ts';
import { blank } from '../city/recs.ts';
import { cable, onGrid } from './cable.ts';
import { DUST, HULL, jig, shard } from './shell.ts';
import { cooling, hall, rail, stacks, tanks } from './works.ts';
import { LEVEL } from '../../shared/anchor.ts';
import { baseMesh } from './basemesh.ts';
import { climber, sky } from './core.ts';
import { cityMid, crushed, frameOf, cityKey, keyAt, local, nearCable, ruins, SPAN, wayAt, wayKey, type Ruin, type WasteJob } from './plan.ts';

/** 量好的地面：城里是一片格子，主缆是一串站点 */
export interface Ground { x0: number; z0: number; dx: number; dz: number; nx: number; nz: number; g: Float32Array }
export type WasteReq = WasteJob & { gr: Ground & { /** 主缆近处的一片地面 */ grid?: Ground }; /** 繁荣纪元：城里是好的 */ whole?: boolean };
/** 干净的外墙：米白、浅灰、银灰、浅蓝灰 */ const CLEAN: RGB[] = [mx(MC.ceramic, MC.concrete, .3, .95), mx(MC.concrete, MC.ceramic, .5, .95), mx(MC.alloy, MC.ceramic, .5, .92), mx(MC.alloy, MC.vaultBlue, .25, .9), mx(MC.concrete, MC.sand, .3, .95)];
/** 沙尘打磨过的旧墙：水泥灰里带黄 */ const WALLS: RGB[] = [mx(MC.concrete, MC.sand, .45, .88), mx(MC.concrete, MC.rust, .22, .86), mx(MC.concrete, MC.canvas, .45, .84), mx(MC.alloy, MC.sand, .35, .82), mx(MC.concrete, MC.soil, .30, .84)], METAL: RGB[] = [mx(MC.rust, MC.concrete, .35, .92), mx(MC.rust, MC.sand, .30, .86), mx(MC.alloy, MC.rust, .55, .86)];

export function wasteMesh(q: WasteReq): { m: Mesh; x: number; y: number; z: number } { return q.kind === 'city' ? city(q) : q.kind === 'way' ? way(q) : q.kind === 'base' ? baseMesh(q) ?? { m: new Mesh(0, 0, 0), x: 0, y: 0, z: 0 } : q.kind === 'scrap' ? scrap(q) : q.kind === 'mast' ? air(q.a, q.b, q.lod) : q.kind === 'climb' ? lift() : cable(q); }
function air(a: number, b: number, lod: number) { const y = LEVEL + (a + b) / 2, m = new Mesh(0, 0, y); m.far = lod < 1; sky(m, a, b, lod); return { m, x: 0, y, z: 0 }; }
function lift() { const m = new Mesh(0, 0, 0); climber(m); return { m, x: 0, y: 0, z: 0 }; }

// ───────── 废城 ─────────
function city(q: Extract<WasteReq, { kind: 'city' }>) {
  const f = frameOf(cityKey(q.k, q.i, q.j)), [X, Z] = local(f, ...cityMid(q.k, q.i, q.j, q.n)), G = q.gr, y = (x: number, z: number): number => { const u = clamp((x - G.x0) / G.dx, 0, G.nx - 1.001), v = clamp((z - G.z0) / G.dz, 0, G.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * G.nx + i; return (G.g[k] * (1 - a) + G.g[k + 1] * a) * (1 - b) + (G.g[k + G.nx] * (1 - a) + G.g[k + G.nx + 1] * a) * b; };
  const cy = y(X, Z), m = new Mesh(X, Z, cy), list: Ruin[] = [], o = blank(); m.far = q.lod < 2; m.mid = q.lod === 2; m.snag = true;
  for (let i = 0; i < q.n; i++) for (let j = 0; j < q.n; j++) {
    list.length = 0; ruins(q.k, q.i + i, q.j + j, list, q.whole); const [bx, by] = cityMid(q.k, q.i + i, q.j + j, 1), nc = q.whole ? 0 : nearCable(bx, by);
    for (const r of list) { if (!q.whole && crushed(r.x, r.y, r.a)) continue; const [x, z] = local(f, r.x, r.y), [x1, z1] = local(f, ...ahead(q.k, r, 50)), L = Math.hypot(x1 - x, z1 - z); house(m, o, r, x, z, (x1 - x) / L, (z1 - z) / L, y, q.lod, nc, q.whole); }
    /* 电梯掉下来的外壳：主缆附近多，别处零星 */ const I = q.i + i, J = q.j + j; if (!q.whole && wh(I, J, 60 + q.k) < .035 + .22 * nc && !crushed(bx, by, 40)) { const h = wh(I, J, 61), g = wh(I, J, 62), [x, z] = local(f, bx + (h - .5) * 260, by + (g - .5) * 260), L = 26 + 95 * h * h + 40 * nc * g; if (q.lod || L > 52) shard(m, x, y(x, z) - (q.lod > 1 ? 1 : 6), z, L, q.lod, (h * 65535) | 0); }
  }
  return { m, x: X, y: cy, z: Z };
}
const ahead = (k: number, r: Ruin, d: number): [number, number] => k === 0 ? [r.x + d, r.y] : k === 1 ? [r.x + .8 * d, r.y - .6 * d] : [r.x + .8 * d, r.y + .6 * d];
function house(m: Mesh, b: Bld, r: Ruin, x: number, z: number, ux: number, uz: number, y: (x: number, z: number) => number, lod: number, nc: number, whole = false) {
  const [h1, h2, h3] = r.h, s = r.seed, p = ux * r.a, q = uz * r.a, u = -uz * r.b, v = ux * r.b, foot = Math.min(y(x, z), y(x + p + u, z + q + v), y(x + p - u, z + q - v), y(x - p + u, z - q + v), y(x - p - u, z - q - v));
  Object.assign(b, { x, z, ux, uz, a: r.a, b: r.b, seed: s & 0xffffff, lean: 0, dir: (s % 628) / 100, fallen: false, wear: 1, green: 0, soot: .25 + .4 * h2, lit: 0, hive: 0, tag: undefined, pre: true, mat: 'concrete_worn', roof: 'concrete_worn', tint: jig(WALLS[s % 5], .85 + .3 * h1), rtint: jig(DUST, .85 + .25 * h2) }); /* 沙子埋到多深 */ let sink = 1 + 7 * h3 * h3;
  if (whole) { /* 繁荣纪元：楼是好的，窗里有灯 */ sink = 1; Object.assign(b, { wear: .14, soot: .05, lit: .62, pre: false, keep: 1, tint: jig(CLEAN[s % 5], .85 + .25 * h1), rtint: jig(CLEAN[(s >> 3) % 5], .8), sty: r.kind === 2 ? (['office', 'grid', 'ribbon', 'curtain', 'balc', 'panelwall'] as const)[s % 6] : r.kind === 4 ? 'office' : 'shed', m: r.kind === 2 ? M.Tower : r.kind === 4 ? M.Podium : M.Shed, h: r.kind === 2 ? Math.round((60 + 230 * h3 ** 1.5 + 26 * h2) / 3) * 3 : r.kind === 1 ? 22 + 22 * h2 : r.kind === 3 ? 11 + 9 * h2 : 14 + 22 * h2 }); if (r.kind === 1 && h1 > .84 && h1 < .92) { m.frame(x, foot - 1, z, ux, uz); return stacks(m, r.a, s & 0xffff, lod); } if (r.kind === 1 && h1 >= .92) { m.frame(x, foot - 1, z, ux, uz); return cooling(m, Math.min(r.a, r.b) * .36, 92 + 40 * h2, s & 0xffff, lod); } return build(m, b, foot - sink, lod); }
  /* 厂房、储罐、冷却塔、烟囱自己画；地形高低差大的地方坐到最低处 */ const own = (fn: () => void) => { m.frame(x, foot - sink * .4, z, ux, uz); m.aoLo = .7; fn(); };
  if (r.kind === 1) { if (h1 < .74) return own(() => hall(m, r.a, r.b, 19 + 21 * h2, .12 + .62 * h3, s & 0xffff, lod)); if (h1 < .84) return own(() => { cooling(m, Math.min(r.a, r.b) * .36, 92 + 40 * h2, s & 0xffff, lod); }); if (h1 < .91) return own(() => { stacks(m, r.a, s & 0xffff, lod); hall(m, r.a * .8, r.b * .3, 24, .3, s & 0xffff, lod); }); b.m = M.Frame; b.sty = 'plain'; b.h = 24 + 26 * h2; b.keep = .35 + .45 * h3; }
  else if (r.kind === 2) {
    b.m = M.Tower; b.sty = (['office', 'grid', 'ribbon', 'curtain', 'balc', 'flat'] as const)[s % 6]; b.h = Math.round((38 + 185 * h3 ** 1.7 * (.5 + .5 * r.st) + 26 * h2) / 3) * 3; const e = (s % 97) / 97; b.keep = e < .44 ? 1 : .26 + .66 * h1; if (b.h > 145) b.m = M.Tower;
    if (e > .90 && b.h > 60) { b.fallen = true; b.keep = 1; b.h *= .8; sink = 2; } else if (e > .78) { b.lean = .03 + .13 * h2 * (1 + nc); sink += 5; } else if (e > .6) { b.m = M.Frame; b.sty = 'plain'; b.h = Math.min(b.h, 120); b.keep = .4 + .4 * h1; }
  } else if (r.kind === 3) { if (h1 < .46) return own(() => hall(m, r.a, r.b, 9 + 8 * h2, .15 + .7 * h3, s & 0xffff, lod)); if (h1 > .80) return own(() => tanks(m, r.a, r.b, s & 0xffff, lod)); b.m = M.Shed; b.sty = 'shed'; b.mat = 'concrete_worn'; b.h = 9 + 9 * h2; b.keep = .2 + .7 * h3; b.roof = h2 < .35 ? 'rust' : 'concrete_worn'; b.rtint = h2 < .35 ? jig(METAL[(s >> 3) % 3], .8) : jig(WALLS[(s >> 3) % 5], .9); }
  else { b.m = M.Rubble; b.sty = 'plain'; b.h = 3 + 8 * h2; b.keep = 1; b.tint = jig(WALLS[s % 5], .92); sink = .5; }
  build(m, b, foot - sink, lod);
  /* 半腰里嵌着一片电梯外壳 */ if (r.kind === 2 && !b.fallen && b.h * b.keep > 70 && (s % 29 === 0 || nc > .3 && s % 7 === 0)) shard(m, x + p * .7 * (s & 1 ? 1 : -1), foot + b.h * b.keep * .55, z + q * .7 * (s & 1 ? 1 : -1), 34 + 30 * h1, lod, s & 65535, true);
}

// ───────── 公路两边的高架轨道 ─────────
function way(q: Extract<WasteReq, { kind: 'way' }>) {
  const f = frameOf(wayKey(q.k, q.n, q.a)), at = (s: number, t: number) => local(f, ...wayAt(q.k, q.n, s, t)), G = q.gr, gy = (i: number, side: number) => G.g[Math.max(0, Math.min(G.nx - 1, i - G.x0)) + (side > 0 ? G.nx : 0)], [X, Z] = at((q.a + q.b) / 2, 0), i0 = Math.ceil(q.a / SPAN - .01), cy = gy(i0, 1), m = new Mesh(X, Z, cy); m.far = q.lod < 2; m.mid = false; m.snag = true;
  for (let i = i0; i * SPAN < q.b - .01; i++) for (const side of [-1, 1]) {
    const s = i * SPAN, h = (k: number) => hash3(i, side, k + q.k * 7 + q.n * 13), piece = hash3(Math.floor(i / 9), side, q.k * 7 + q.n * 13 + 5), [wx, wy] = wayAt(q.k, q.n, s, side * 150), U = wasteAt(...faceLL(wx, wy))[2]; if (U < .1 || !q.whole && crushed(wx, wy, 60)) continue; const [x0, z0] = at(s, side * 150), [x1, z1] = at(s + SPAN, side * 150), L = Math.hypot(x1 - x0, z1 - z0), g0 = gy(i, side), top = (j: number) => (gy(j - 2, side) + gy(j - 1, side) + gy(j, side) * 2 + gy(j + 1, side) + gy(j + 2, side)) / 6 + 23, y = top(i), y1 = top(i + 1), gone = !q.whole && (piece < .36 || h(1) < .12), hang = !q.whole && !gone && h(2) < .10;
    m.frame(x0, 0, z0, (x1 - x0) / L, (z1 - z0) / L); rail(m, L, g0, y, { gone, drop: hang ? y - gy(i + 1, side) - 1 : y - y1, pier: q.whole || piece > .1 || h(3) < .5, seed: i * 2 + (side > 0 ? 1 : 0) + q.n * 31 }, q.lod);
  }
  return { m, x: X, y: cy, z: Z };
}

// ───────── 残段砸出来的坑 ─────────
/** 坑底插着烧剩的一截外壳，坑边散着碎片和烧断的股缆 */
function scrap(q: Extract<WasteReq, { kind: 'scrap' }>) {
  const c = scrapAt(q.i, q.j, 1)!, f = frameOf(keyAt(c.x, c.y)), [x, z] = local(f, c.x, c.y), y = (a: number, b: number) => onGrid(q.gr, a, b), cy = y(x, z), m = new Mesh(x, z, cy), r = rng(c.seed), lod = q.lod; m.far = lod < 2; m.mid = false; m.snag = true; const big = Math.min(110, c.r * .34);
  shard(m, x + (r() - .5) * c.r * .3, cy - 3, z + (r() - .5) * c.r * .3, big, lod, c.seed & 65535); if (r() < .6) shard(m, x + (r() - .5) * c.r * .7, cy - 2, z + (r() - .5) * c.r * .7, big * .7, lod, c.seed + 5 & 65535);
  const n = lod ? 9 + c.r / 40 : 3; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = c.r * (.5 + 2 * r() ** 1.6), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, L = (lod ? 5 : 26) + 26 * r() ** 2; shard(m, X, y(X, Z) - .5, Z, L, Math.min(2, lod), c.seed + i * 11 & 65535); }
  m.frame(0, 0, 0); if (lod) for (let i = 0; i < 7; i++) { const a = r() * 6.283, w = 1 + 1.6 * r(), L = c.r * (.5 + .9 * r()), k = 3 + 4 * r(), p = Array.from({ length: 9 }, (_, j) => { const t = j / 8, b = a + .5 * Math.sin(t * k), X = x + Math.cos(b) * L * t, Z = z + Math.sin(b) * L * t; return [X, y(X, Z) + w * .7 + (j ? 0 : 6), Z]; }); m.mat('metal', 'corrugated', [.05 + .05 * r(), .05, .052], { seed: i, wear: .5 }); m.limb(p, p.map((_, j) => j > 7 ? w * .4 : w), lod > 1 ? 6 : 4, true); }
  return { m, x, y: cy, z };
}
