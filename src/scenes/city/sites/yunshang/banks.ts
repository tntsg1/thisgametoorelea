// 全城的驳岸：江、通江支流和运河两边的直立石墙。只在城里砌，出了城是泥岸和芦苇（terrain.ts 的 shore）。
// 依据：城市在大江两条支流的出海口（145、448），废了两百来年，所以有的整段滑进水里，有的缺了栏杆。样子是推测。
import { LV, CLV, CUTS, MAIN, REGION, canals, creekD, denseAt, mainD, placeAt, riverD, tribD, tribs } from './plan.ts';
import { RoadCls } from '../../site.ts';
import { place, type Item } from '../../kit.ts';
import { slab, stubs } from '../../ruins/bits.ts';
import { Path, bbox, type Box } from '../../poly.ts';
import { H, MC, abs, brush, hash3, jig, mx, old, pose, rng, Pen, type Era, type Mesh, type P, type Place } from './bits.ts';
import { hull } from './ship.ts';

const MOSS = mx(MC.olive, MC.graphite, .45, .7), STONE = mx(H.conc, MC.sand, .18, .92), CELL = 160, SKIP = new Set(['port', 'dock', 'lock', 'moor', 'tunnel']);
interface Seg { a: P; b: P; /** 0 江 1 支流 2 运河 */ k: 0 | 1 | 2; i: number }
type F = (x: number, z: number) => number;
/** 从中线往两边量，找到水边线，切成 step 米一段，只交出中点落在 b 里的；a→b 的左手边总是岸上。序号按步数数，和范围无关，同一段不论从哪一块看都是同一个样子。返回下一条线的起始序号 */
function edges(line: P[], half: number, k: 0 | 1 | 2, f: F, ok: (x: number, z: number) => boolean, step: number, i: number, b: Box, out: (s: Seg) => void): number {
  /* 中线离岸最远多少米：主江最宽处半宽六百七 */ const M = (half || 700) + 80, X0 = b.x0 - M, X1 = b.x1 + M, Z0 = b.z0 - M, Z1 = b.z1 + M;
  for (let side = 1; side > -2; side -= 2) { let had = false, lx = 0, lz = 0, left = step / 2; for (let j = 0; j < line.length - 1; j++) { const ax = line[j][0], az = line[j][1], dx = line[j + 1][0] - ax, dz = line[j + 1][1] - az, L = Math.hypot(dx, dz), nx = -dz / L * side, nz = dx / L * side;
    if (Math.max(ax, ax + dx) < X0 || Math.min(ax, ax + dx) > X1 || Math.max(az, az + dz) < Z0 || Math.min(az, az + dz) > Z1) { const n = Math.max(0, Math.ceil((L - left) / step)); i += n; left += n * step - L; had = false; continue; }
    for (; left < L; left += step) { i++; const px = ax + dx * left / L, pz = az + dz * left / L; if (px < X0 || px > X1 || pz < Z0 || pz > Z1) { had = false; continue; } let h = half; if (!h) { h = 200; for (let n = 0; n < 9; n++) h -= f(px + nx * h, pz + nz * h) * .8; } let x = px + nx * h, z = pz + nz * h;
      for (let n = 0; n < 3; n++) { const d = f(x, z), gx = f(x + 1, z) - d, gz = f(x, z + 1) - d, l = Math.hypot(gx, gz) || 1; x -= gx / l * d; z -= gz / l * d; } if (Math.abs(f(x, z)) > 1.2 || !ok(x, z)) { had = false; continue; }
      if (had) { const l = Math.hypot(x - lx, z - lz), cx = (x + lx) / 2, cz = (z + lz) / 2; if (l < step * 1.9 && l > 1 && cx >= b.x0 && cx < b.x1 && cz >= b.z0 && cz < b.z1) out(side > 0 ? { a: [lx, lz], b: [x, z], k, i } : { a: [x, z], b: [lx, lz], k, i }); } had = true; lx = x; lz = z; } left -= L; } }
  return i;
}
/** 斜顶的长条：正面、顶面、背面。ya、yb 是两头的顶标高 */
function bar3(m: Mesh, h: number, t0: number, t1: number, yb0: number, ya: number, yb: number, back = true): void {
  m.quad([[-h, yb0, t0], [h, yb0, t0], [h, yb, t0], [-h, ya, t0]], [0, 0, -1], [[-h, yb0], [h, yb0], [h, yb], [-h, ya]]); m.quad([[-h, ya, t0], [h, yb, t0], [h, yb, t1], [-h, ya, t1]], [0, 1, 0], [[-h, 0], [h, 0], [h, t1 - t0], [-h, t1 - t0]]);
  if (back) m.quad([[h, yb0, t1], [-h, yb0, t1], [-h, ya, t1], [h, yb, t1]], [0, 0, 1], [[h, yb0], [-h, yb0], [-h, ya], [h, yb]]);
}
function wall(m: Mesh, lod: number, gy: F, lf: Mesh | undefined, s: Seg): void {
  const { a, b } = s, mx0 = (a[0] + b[0]) / 2, mz0 = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), c = dx / L, d = dz / L, h = L / 2 + .06, lv = s.k > 1 ? CLV : LV, k1 = hash3(s.i, s.k, 1), k2 = hash3(s.i, s.k, 2), fallen = k1 < (s.k > 1 ? .09 : .055), low = s.k > 1 ? -.16 : .12;
  const at = (u: number, t: number) => gy(mx0 + c * u - d * t, mz0 + d * u + c * t), Y = (u: number) => Math.max(lv + 1.2, at(u, s.k > 1 ? 5 : 8)) + low, ya = Y(-L / 2), yb = Y(L / 2), st = old(s.i, .3, .15), w = s.k > 1 ? 1.1 : 5.4, t0 = s.k > 1 ? -.7 : -1.3; m.frame(mx0, 0, mz0, c, d); m.aoLo = .75;
  if (fallen) { m.mat('plain', 'mud', H.soil, st); bar3(m, h, -4, 7, lv - 3, lv + .9, lv + .5, false); if (lod < 1) return; const r = rng(s.i * 13 + 5); for (let i = 0; i < 4; i++) slab(m, [(r() - .5) * L * .8, lv + .3 + r() * .8, -2.5 - r() * 3], r() * .8 - .4, (r() - .5) * .3, -.5 - r() * .7, 2 + r() * 2.6, 1.5 + r() * 1.2, .7, jig(STONE, .8 + r() * .2), i); if (lod > 1) stubs(m, 0, ya - .4, 1.5, 9, r, 1.6); return; }
  m.mat('panelwall', 'concrete_worn', jig(STONE, .86 + k2 * .16), st); bar3(m, h, t0, w, lv - 5, ya, yb, lod > 1); if (lod < 1) return;
  m.mat('plain', 'mud', MOSS, st); m.quad([[-h, lv - .8, t0 - .03], [h, lv - .8, t0 - .03], [h, lv + .5 + k1 * .5, t0 - .03], [-h, lv + .5 + k2 * .5, t0 - .03]], [0, 0, -1], [[-h, 0], [h, 0], [h, 1.6], [-h, 1.6]]);
  m.mat('plain', 'concrete_worn', H.pale, st); m.bar([-h, ya + .05, t0 + .25], [h, yb + .05, t0 + .25], .7, .3); if (s.k > 1 || lod < 2 && k2 < .3) return;
  // 江边的栏杆墙：一跨跨的墩子和栏板，缺一些
  const n = Math.round(L / 4.4), y = (u: number) => ya + (yb - ya) * (u / L + .5); for (let i = 0; i < n; i++) { const u0 = -L / 2 + L * i / n, u1 = u0 + L / n, g = hash3(s.i, i, 5); m.mat('plain', 'concrete_worn', H.pale, st); m.box(u0, y(u0), t0 + .25, .22, y(u0) + 1.2, .22); if (g < .16) continue; if (g < .24) { slab(m, [(u0 + u1) / 2, y(u0) + .35, t0 + .9], 0, 0, .9, 1.9, .45, .16, H.pale, i); continue; } m.mat('plain', 'concrete_worn', jig(STONE, 1.04), st); m.bar([u0 + .2, y(u0) + .62, t0 + .25], [u1 - .2, y(u1) + .62, t0 + .25], .14, .7); if (lod > 1) { m.mat('plain', 'concrete_worn', H.pale, st); m.bar([u0, y(u0) + 1.05, t0 + .25], [u1, y(u1) + 1.05, t0 + .25], .3, .12); } }
  if (lod < 2) return; m.mat('metal', 'rust', H.rusty, st); for (const u of [-L * .3, L * .22]) { m.tube(u, y(u), 1.4, .28, y(u) + .5, .2, 9); m.tube(u, y(u) + .5, 1.4, .36, y(u) + .66, .34, 9); } if (s.i % 3 === 0) { for (const v of [-.25, .25]) m.bar([L * .1 + v, lv - .5, t0 - .16], [L * .1 + v, y(L * .1) + .1, t0 - .16], .06); for (let v = lv; v < y(0); v += .4) m.bar([L * .1 - .25, v, t0 - .16], [L * .1 + .25, v, t0 - .16], .04); }
  if (lf && s.k < 2 && k2 > .62) { const x = mx0 - d * 4, z = mz0 + c * 4; brush(new Pen(m, lf, lod, gy, x, z, Math.atan2(d, c)), [[-3, 0, .5 + k1 * .5], [2, .6, .4], [5, -.4, .6]], s.i); }
}
/** 轮渡趸船：断了缆的铁箱子歪在岸边，栈桥一头掉进水里 */
function pontoon(e: Era, s: Seg): void {
  const x = (s.a[0] + s.b[0]) / 2, z = (s.a[1] + s.b[1]) / 2, g0 = mainD(x, z), gx = mainD(x + 2, z) - g0, gz = mainD(x, z + 2) - g0, l = Math.hypot(gx, gz) || 1, n: P = [-gx / l, -gz / l], a = Math.atan2(-n[0], n[1]), O = (s0: number, t0: number): P => [x + Math.cos(a) * s0 - Math.sin(a) * t0, z + Math.sin(a) * s0 + Math.cos(a) * t0], c = O(4, 17), k = s.i;
  abs(e, c[0], c[1], 26, 0, (m, lod) => { const st = old(k, .15, .1); pose(m, [c[0], LV - .2, c[1]], a, .03, -.09); m.mat('panelwall', 'rust', mx(MC.vaultBlue, MC.rust, .5, .85), st); m.box(0, -1.2, 0, 19, 1.1, 5, { bottom: true }); if (lod < 1) return; m.mat('metal', 'rust', H.rusty, st); for (const s0 of [-17, -8, 1, 10, 17]) for (const t of [-4, 4]) m.box(s0, 1.1, t, .12, 4.4, .12); m.mat('plain', 'corrugated', H.rusty, st); m.box(-7.5, 4.4, 0, 10.6, 4.6, 5.2, { bottom: true }); slab(m, [12, 3, 1], 0, -.35, .2, 6, 4.4, .15, H.rusty, k, { mat: 'corrugated' }); m.mat('plain', 'concrete', H.dark); for (let i = 0; i < 7; i++) m.tube(-18 + i * 6, -.3, 5.3, .5, .6, .5, 8); }); e.items[e.items.length - 1].wet = true;
  const p0 = O(-6, -2), p1 = O(0, 12); abs(e, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 12, 1, (m, _l, gy) => { const y = Math.max(LV + 2, gy(...O(-6, -9))); m.frame(0, 0, 0); m.mat('metal', 'rust', H.rusty, old(k)); for (const o of [-1.2, 1.2]) { const A = O(-6 + o, -2), B = O(o, 13); m.bar([A[0], y, A[1]], [B[0], LV + .2, B[1]], .2, .5); m.bar([A[0], y + 1.1, A[1]], [B[0], LV + 1.3, B[1]], .07); } m.mat('plain', 'bark', mx(MC.soil, MC.concrete, .4), old(k)); m.bar([p0[0], y + .1, p0[1]], [p1[0], LV + .4, p1[1]], 2.2, .08); }); e.items[e.items.length - 1].wet = true;
}
/** 半沉在江边的驳船和拖轮 */
function wreck(e: Era, s: Seg): void {
  const x = (s.a[0] + s.b[0]) / 2, z = (s.a[1] + s.b[1]) / 2, g0 = mainD(x, z), gx = mainD(x + 2, z) - g0, gz = mainD(x, z + 2) - g0, l = Math.hypot(gx, gz) || 1, k = hash3(s.i, 3, 3), off = 34 + k * 60, c: P = [x - gx / l * off, z - gz / l * off], a = Math.atan2(gx, -gz) + (k - .5) * 1.1, L = 46 + k * 50;
  abs(e, c[0], c[1], L * .6, 0, (m, lod) => { pose(m, [c[0], LV - 3.6 - k * 1.6, c[1]], a, (k - .5) * .1, (hash3(s.i, 4, 3) - .5) * .7); hull(m, lod, { L, B: L * .19, D: 6.4, wl: 3, c: mx([MC.rust, MC.vaultBlue, MC.graphite][s.i % 3], MC.rust, .45, .9), seed: s.i & 255 }); }); e.items[e.items.length - 1].wet = true;
}
const city = (x: number, z: number) => denseAt(x, z) > .34 && !SKIP.has(placeAt(x, z) ?? ''); let road: Path | undefined;
const clear = (x: number, z: number) => { const q = (road ??= new Path(CUTS.filter(l => l.cls !== RoadCls.Exp).map(l => l.pts), 60)).near(x, z); return !q || q.d > 27; };
const river = (b: Box, out: (s: Seg) => void) => edges(MAIN, 0, 0, mainD, (x, z) => city(x, z) && tribD(x, z) > 7 && creekD(x, z) > 5, 26, 0, b, out);
/** 墙按 160 米一格合成一个构件，要哪一块现算哪一块：全城近一万段一次排好，三个线程每个要多占十来兆 */
function walls(b: Box): Item[] {
  const g: Box = { x0: Math.floor(b.x0 / CELL) * CELL, z0: Math.floor(b.z0 / CELL) * CELL, x1: Math.ceil(b.x1 / CELL) * CELL, z1: Math.ceil(b.z1 / CELL) * CELL }, cells = new Map<number, Seg[]>(), put = (s: Seg) => { const k = Math.floor((s.a[0] + s.b[0]) / 2 / CELL) * 4096 + Math.floor((s.a[1] + s.b[1]) / 2 / CELL), c = cells.get(k); if (c) c.push(s); else cells.set(k, [s]); };
  let i = river(g, put); for (const t of tribs) i = edges(t.p, t.hw, 1, tribD, (x, z) => city(x, z) && mainD(x, z) > 3 && creekD(x, z) > 4 && clear(x, z), 26, i, g, put); for (const t of canals) i = edges(t.p, t.hw, 2, creekD, (x, z) => city(x, z) && riverD(x, z) > 3, 30, i, g, put);
  return [...cells.values()].map(q => { let x = 0, z = 0; for (const s of q) { x += (s.a[0] + s.b[0]) / 2; z += (s.a[1] + s.b[1]) / 2; } return { x: x / q.length, z: z / q.length, r: CELL * .75, min: 1, wet: true, build(m, _y, lod, gy, lf) { for (const s of q) wall(m, lod, gy, lf, s); } }; });
}
/** 驳岸满城都是，场地的范围写成整座城，但不圈地：poly 留空，街坊照常排 */
const whole = place('ys:bank', REGION, [], (_ch, e) => { river(bbox(REGION), s => { if (s.i % 97 === 38) pontoon(e, s); if (s.i % 71 === 12) wreck(e, s); }); });
export const banks: Place = { ...whole, poly: [], era(ch) {
  const e = whole.era(ch); if (e.within) return e; const boats = e.items; e.within = (b, lod) => lod < 1 ? boats : [...boats, ...walls(b)]; Object.defineProperty(e, 'items', { get: () => [...boats, ...walls(whole.b)] }); return e;
}, free() { road = undefined; whole.free?.(); } };
