// 黎明城的街面：住宅楼临街一侧的底商、招牌、雨篷，人行道和路缘石，公交站。618 章写它是十一万人的工业重镇，商铺怎么排、招牌什么样是推测。
import { rng, mix } from '../../../../shared/noise.ts';
import { M } from '../../city.ts';
import { bx } from '../../kit.ts';
import { offsetLine, rectIn } from '../../poly.ts';
import { person } from './folk.ts';
import { COOL, HUE, K, MC, Pen, Site, WARM, jig, lampBox, mx, type Era, type Item, type Mesh, type P, type RGB } from './lib.ts';

const SIGN: RGB[] = [mx(MC.rust, MC.hazard, .2), mx(MC.vaultBlue, MC.graphite, .25), mx(MC.olive, MC.graphite, .2), mx(MC.hazard, MC.straw, .4), mx(MC.ceramic, MC.canvas, .2), mx(MC.rust, MC.graphite, .35), mx(MC.vaultBlue, MC.ceramic, .35)], INK: RGB[] = [mx(MC.ceramic, MC.straw, .1), mx(MC.straw, MC.hazard, .3, 1.1)];
const CLOTH: RGB[] = [mx(MC.rust, MC.ceramic, .3), mx(MC.vaultBlue, MC.ceramic, .3), mx(MC.olive, MC.canvas, .35), mx(MC.canvas, MC.ceramic, .4)], WALL: RGB[] = [mx(MC.concrete, MC.ceramic, .35), mx(MC.rust, MC.ceramic, .5), mx(MC.concrete, MC.sand, .4), mx(MC.ceramic, MC.vaultBlue, .15)];
/** 一个方块字的样子：几横几竖加一撇。远看像招牌上的字，不对应真实文字。面朝 −t */
export function glyph(m: Mesh, s: number, y: number, t: number, h: number, seed: number) {
  const r = rng(seed * 57 + 3), w = h * .42, k = h * .045, n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const v = y + h * (.1 + .8 * i / (n - 1)), a = w * (.55 + r() * .45); m.box(s, v - k, t, a, v + k, .012); }
  const c = 1 + Math.floor(r() * 2); for (let i = 0; i < c; i++) { const u = c === 1 ? (r() - .5) * w * .5 : (i ? 1 : -1) * w * (.5 + r() * .35), a = r() * .3; m.box(s + u, y + h * a, t, k, y + h, .012); } if (r() < .6) { const e = r() < .5 ? -1 : 1; m.bar([s + e * w * .1, y + h * .5, t], [s + e * w * .95, y, t], k * 1.7, .02); }
}
interface Front { x: number; z: number; ux: number; uz: number; n: number }
const BAY = 3.9, DEP = 2.7, HT = 4.3;
/** 一排店：每 1–3 间一家，各有招牌、门、雨篷。面朝 −t，站在楼前的裙房正面 */
function fronts(e: Era, f: Front, seed: number, lively: number) {
  const L = f.n * BAY / 2; e.items.push({ x: f.x, z: f.z, r: L + 2, min: 1, build(m, _y, lod, gy) {
    let y = 1e9; for (const [i, j] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) y = Math.min(y, gy(f.x + f.ux * L * i - f.uz * DEP * j, f.z + f.uz * L * i + f.ux * DEP * j)); m.frame(f.x, y, f.z, f.ux, f.uz); const r = rng(seed), T = -DEP; m.mat('plain', 'concrete_worn', HUE.conc, { seed, wear: .7 }); if (lod > 1) m.box(0, -.4, T - .75, L, .14, .75);
    for (let i = 0; i < f.n;) {
      const w = Math.min(f.n - i, 1 + Math.floor(r() * 2.6)), s0 = -L + i * BAY, c = s0 + w * BAY / 2, a = w * BAY / 2 - .12, sd = seed + i * 13, col = SIGN[Math.floor(r() * SIGN.length)], open = r() < lively, lit = open && r() < .8, dark = col === SIGN[4] || col === SIGN[3], ink = dark ? mx(MC.rust, MC.graphite, .3) : INK[Math.floor(r() * 2)], y0 = 3.12 + (r() - .5) * .16, H = .78; i += w;
      m.mat('plain', 'concrete', col, { seed: sd & 255, wear: .55, lit: 0 }); m.box(c, y0, T - .12, a, y0 + H, .12, { bottom: true }); if (lod < 2) { if (lit) { m.mat('glow', 'concrete', mx(col, INK[0], .55), { lit: .7 }); m.box(c, y0 + .16, T - .25, a * .7, y0 + H - .16, .02); } continue; }
      const N = Math.max(2, Math.min(6, Math.floor(a * 2 / .95))), sz = .52, st = Math.min(.95, a * 1.9 / N); if (lit) m.mat('glow', 'concrete', ink, { lit: .85 }); else m.mat('plain', 'concrete', ink, { wear: .5 }); for (let k = 0; k < N; k++) glyph(m, c + (k - (N - 1) / 2) * st, y0 + .13, T - .255, sz, sd * 7 + k); if (lit && r() < .5) for (const v of [-1, 1]) lampBox(m, c + v * a * .6, y0 + H + .22, T - .5, .1, .09, 1, WARM);
      // 门：开着的店门口有灯光，关着的拉着卷帘
      const d = s0 + (r() < .5 ? 0 : BAY * (w - 1)) + .62, z = T - .06; m.mat('plain', 'concrete', mx(HUE.dark, MC.concrete, .25), { wear: .5 }); m.box(d, .1, z, .62, 2.5, .05); if (open) { m.mat('lamp', 'concrete', mx(WARM, HUE.glass, .35), { lit: .45 }); m.box(d, .3, z - .06, .5, 2.36, .012); m.mat('metal', 'concrete', HUE.zinc); m.bar([d + .38, .95, z - .1], [d + .38, 1.35, z - .1], .035); m.mat('plain', 'concrete', INK[0], { wear: .3 }); m.box(d - .1, 1.45, z - .075, .16, 1.62, .008); } else { m.mat('plain', 'corrugated', HUE.zinc, { seed: sd & 255, wear: .8 }); m.box(d, .14, z - .06, .55, 2.4, .03); }
      if (r() < .55) { const q = CLOTH[Math.floor(r() * 4)], out = .9 + r() * .6, n = lod > 2 ? Math.max(4, Math.round(a * 2 / .42)) : 1, y1 = y0 - .08, y2 = y1 - .5; for (let k = 0; k < n; k++) { const u = c - a + 2 * a * k / n, v = u + 2 * a / n; m.mat('plain', 'plaster', k % 2 ? mx(q, MC.ceramic, .7) : q, { seed: sd & 255, wear: .6 }); m.quad([[u, y2, T - out], [v, y2, T - out], [v, y1, T - .02], [u, y1, T - .02]], [0, .87, -.5], [[u, 0], [v, 0], [v, 1.2], [u, 1.2]]); m.quad([[u, y2, T - out], [v, y2, T - out], [v, y1, T - .02], [u, y1, T - .02]], [0, -.87, .5], [[u, 0], [v, 0], [v, 1.2], [u, 1.2]], .5); if (lod > 2) m.quad([[u, y2 - .2, T - out], [v, y2 - .2, T - out], [v, y2, T - out], [u, y2, T - out]], [0, 0, -1], [[u, 0], [v, 0], [v, .2], [u, .2]]); } if (lod > 2) { m.mat('metal', 'rust', HUE.steel, { wear: .7 }); for (const v of [-a, a]) m.bar([c + v, y2, T - out], [c + v, y2 - .1, T - .02], .03); } }
      if (lod > 2 && open && r() < .3) { const u = c + (r() - .5) * a, v = T - 1.7, X = f.x + f.ux * u - f.uz * v, Z = f.z + f.uz * u + f.ux * v; person(new Pen(m, undefined, lod, gy, X, Z, Math.atan2(f.uz, f.ux) + (r() < .6 ? Math.PI : 0) + (r() - .5)), { seed: sd, pose: r() < .3 ? 'carry' : 'stand' }); m.frame(f.x, y, f.z, f.ux, f.uz); }
      if (lod > 2) { if (r() < .5) { m.mat('plain', 'concrete', mx(HUE.white, MC.concrete, .3), { seed: sd & 255, wear: .7 }); const u = c + (r() - .5) * a; m.box(u, HT + .02, T + .7, .42, HT + .62, .17); m.mat('plain', 'concrete', HUE.dark); m.box(u - .1, HT + .1, T + .52, .22, HT + .54, .012); } if (r() < .4) { m.mat('plain', 'concrete', col, { wear: .5 }); const u = c + a; m.box(u, 2.1, T - .75, .06, 3.9, .3); if (lit) m.mat('glow', 'concrete', ink, { lit: .8 }); else m.mat('plain', 'concrete', ink); for (const v of [-1, 1]) for (let k = 0; k < 3; k++) for (const q of [.12, .3]) m.box(u + v * .068, 2.28 + k * .52 + q, T - .75, .008, 2.33 + k * .52 + q, .16); } m.mat('metal', 'rust', HUE.steel, { wear: .7 }); m.tube(c + a, .1, T - .08, .05, HT, .05, 6, false); }
    } } });
}
/** 楼的哪一面临街，就在那一面加一层底商。返回加了几面 */
export function shops(e: Era, lot: P[], b: { x: number; z: number; g: number; a: number; b: number }, seed: number, lively: number): number {
  const ux = Math.cos(b.g), uz = Math.sin(b.g), r = rng(seed * 11 + 7), sides: [number, number, number, number][] = [[-uz, ux, b.a, b.b], [uz, -ux, b.a, b.b], [ux, uz, b.b, b.a], [-ux, -uz, b.b, b.a]]; let k = 0;
  for (const [nx, nz, A, B] of sides) { const n = Math.floor(A * 2 / BAY), L = n * BAY / 2, x = b.x + nx * (B + DEP), z = b.z + nz * (B + DEP), fx = -nz, fz = nx; if (n < 3 || !rectIn(lot, x, z, fx, fz, L, DEP + 1.6) || rectIn(lot, x + nx * 11, z + nz * 11, fx, fz, L, DEP)) continue; const c = WALL[Math.floor(r() * WALL.length)];
    e.blds.push(bx(x, z, L, DEP, HT, 'shop', 'plaster', jig(c, .92 + r() * .12), { m: M.Box, lit: lively, roof: 'asphalt', rtint: mx(MC.asphalt, MC.concrete, .4), wear: .4, soot: .05, green: .02, seed: seed + k }, Math.atan2(fz, fx))); fronts(e, { x, z, ux: fx, uz: fz, n }, seed * 5 + k * 101, lively); k++; }
  return k;
}
const cutEnds = (p: P[], a: number, b: number): P[] => { const len = (q: P[]) => q.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - q[i][0], v[1] - q[i][1]), 0), trim = (q: P[], d: number): P[] => { q = q.slice(); while (q.length > 1) { const l = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); if (l > d) { q[0] = [mix(q[0][0], q[1][0], d / l), mix(q[0][1], q[1][1], d / l)]; break; } d -= l; q.shift(); } return q; }; if (len(p) < a + b + 8) return []; return trim(trim(p, a).reverse(), b).reverse(); };
const PAVE2: RGB = mx(MC.concrete, MC.sand, .22, .9);
/** 人行道：路边一条浅色砖面，外沿是高出路面的路缘石。路口处断开 */
export function sidewalk(e: Era, p: P[], hw: number, h0 = 0, h1 = 0, /** 这一点压在别的路上：那里不放路缘石 */ road: (x: number, z: number) => boolean = () => false) {
  const q = cutEnds(p, h0 + 2, h1 + 2); if (q.length < 2) return;
  // 每 5 米一段。整条街的点存在一个数组里，各段路缘石共用，不为每一段留一堆小数组
  const v: number[] = [], turn: boolean[] = []; q.forEach((b, i) => { if (i) { const a = q[i - 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); for (let k = 0; k < n; k++) { v.push(mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)); turn.push(!k); } } }); v.push(...q[q.length - 1]); const n = turn.length, at = Float32Array.from(v), open = new Uint8Array(n);
  /** 第 i 段中点往一侧偏 d 米的地方压在别的路上 */ const hit = (i: number, d: number) => { const x = v[i * 2 + 2] - v[i * 2], z = v[i * 2 + 3] - v[i * 2 + 1], l = Math.hypot(x, z) || 1; return road((v[i * 2] + v[i * 2 + 2]) / 2 - z / l * d, (v[i * 2 + 1] + v[i * 2 + 3]) / 2 + x / l * d); };
  for (let i = 0; i < n; i++) open[i] = (hit(i, hw) ? 1 : 0) | (hit(i, -hw) ? 2 : 0);
  // 铺面：压到别的路上的几段不铺，斜着接到大路上的街就不会把人行道伸进车道
  for (const s of [-1, 1]) { let run: P[] = []; const end = (i: number) => { if (run.length) { run.push([v[i * 2], v[i * 2 + 1]]); const a = offsetLine(run, s * (hw + .1)), b = offsetLine(run, s * (hw + 2.6)); e.areas.push({ p: [...a, ...b.reverse()], c: PAVE2, a: .95 }); } run = []; }; for (let i = 0; i < n; i++) if (hit(i, s * (hw + 2.4))) end(i); else if (!run.length || turn[i]) run.push([v[i * 2], v[i * 2 + 1]]); end(n); }
  for (let i = 0; i < n; i += 12) { const c = Math.min(n, i + 6); e.items.push(new Kerb(v[c * 2], v[c * 2 + 1], 38 + hw, hw, at, open, i)); }
}
/** 一段路缘石，最长 60 米。同一条街的共用点和路口标记 */
class Kerb implements Item {
  min = 2;
  constructor(readonly x: number, readonly z: number, readonly r: number, readonly hw: number, readonly v: Float32Array, readonly open: Uint8Array, readonly i: number) {}
  build(m: Mesh, _y: number, lod: number, gy: (x: number, z: number) => number) { const { v, open, hw } = this; m.frame(0, 0, 0); m.mat('plain', 'concrete', mx(MC.concrete, MC.alloy, .3, .98), { seed: this.i, wear: .6 }); for (let i = this.i, e = Math.min(open.length, i + 12); i < e; i++) { const a = v[i * 2], b = v[i * 2 + 1], c = v[i * 2 + 2], d = v[i * 2 + 3], l = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / l, nz = (c - a) / l; for (const s of [-1, 1]) { if (open[i] & (s > 0 ? 1 : 2)) continue; const u = s * (hw + .14); m.bar([a + nx * u, gy(a + nx * u, b + nz * u) + .1, b + nz * u], [c + nx * u, gy(c + nx * u, d + nz * u) + .1, d + nz * u], lod > 2 ? .24 : .3, .3); } } }
}
/** 公交站：候车棚、长椅、发光的线路牌、站杆 */
export function stop(e: Era, p: P, a: number, seed: number) {
  new Site(e, p, a).put(0, 0, 0, 6, 1, (q: Pen) => { const m = q.f(), n = q.lod > 2; m.mat('plain', 'concrete', HUE.conc, { wear: .5 }); m.box(0, -.3, 0, 4.4, .16, 1.2); m.mat('metal', 'concrete', HUE.union, { seed, wear: .35 }); for (const s of [-3.8, 0, 3.8]) m.box(s, .16, .9, .06, 2.7, .06); m.box(0, 2.62, .1, 4.3, 2.76, 1.25, { bottom: true }); m.mat('plain', 'concrete', mx(HUE.glass, MC.ceramic, .35), { wear: .3 }); if (n) for (const s of [-1.9, 1.9]) m.box(s, .5, .92, 1.75, 2.35, .015);
    m.mat('glow', 'concrete', COOL, { lit: .9 }); m.box(0, 2.56, .1, 3.6, 2.62, .06, { bottom: true }); m.mat('plain', 'concrete', HUE.dark, { wear: .4 }); m.box(-4.35, .16, 0, .1, 2.5, .62); m.mat('lamp', 'concrete', mx(K.hay, HUE.white, .6), { lit: .6 }); for (const s of [-1, 1]) m.box(-4.35 + s * .105, .45, 0, .012, 2.3, .52); if (n) { m.mat('plain', 'concrete', HUE.union); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) m.box(-4.35 + s * .12, .7 + k * .38, 0, .008, .9 + k * .38, .36 - (k * seed % 3) * .07); }
    m.mat('plain', 'bark', K.plank, { seed, wear: .6 }); for (const t of [.45, .62]) m.box(.4, .56, t, 2.3, .62, .07, { bottom: true }); m.mat('metal', 'concrete', HUE.steel); for (const s of [-1.6, .4, 2.4]) m.box(s, .16, .53, .04, .56, .16); m.tube(5.2, 0, -.5, .045, 2.9, .045, 7); m.mat('plain', 'concrete', HUE.union, { wear: .4 }); m.box(5.2, 2.2, -.5, .32, 2.9, .03, { bottom: true }); m.mat('plain', 'concrete', HUE.white); for (const s of [-1, 1]) m.box(5.2, 2.5, -.5 + s * .036, .24, 2.78, .008); });
}
/** 街边走着的人：沿路每 60 米按热闹程度放几个，走在人行道里侧，多数顺着街走，也有站着说话的 */
export function strollers(e: Era, p: P[], off: number, busy: (x: number, z: number) => number, seed: number, road: (x: number, z: number) => boolean = () => false) {
  let d = 0, next = 30; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, g = Math.atan2(uz, ux); while (next < d + l) { const u = next - d, x = a[0] + ux * u, z = a[1] + uz * u, k = seed * 7 + next, w = busy(x, z); next += 60; const r = rng(k), n = Math.floor(w * (.5 + r()) + r()), at: number[] = []; for (let j = 0; j < n; j++) { const v = (r() - .5) * 58, side = r() < .5 ? -1 : 1, o = side * (off + (r() - .5) * .7), px = x + ux * v - uz * o, pz = z + uz * v + ux * o; if (road(px, pz)) continue; const t = r(); at.push(px, pz, t < .72 ? g + Math.PI / 2 + (r() < .5 ? 0 : Math.PI) : g + (side > 0 ? 0 : Math.PI) + (r() - .5), t < .72 ? 1 : t < .8 ? 2 : 0, r() * 9999 | 0); if (t > .86) at.push(px - uz * side * .9, pz + ux * side * .9, at[at.length - 3] + Math.PI, 3, r() * 9999 | 0); }
    if (at.length) e.items.push({ x, z, r: 32 + off, min: 2, build(m, _y, lod, gy, lf) { for (let j = 0; j < at.length; j += 5) person(new Pen(m, lf, lod, gy, at[j], at[j + 1], at[j + 2]), { seed: at[j + 4], pose: (['stand', 'walk', 'carry', 'talk'] as const)[at[j + 3]], kit: at[j + 4] % 3 ? 'civ' : 'worker' }); } }); } d += l; }
}
