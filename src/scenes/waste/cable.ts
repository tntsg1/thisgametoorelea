// 躺在地上的主缆。只在 Worker 里跑，纯函数。
// 主缆不是一根实心的粗绳：最外面是八道爬升车的轨道，里面是两层不受力的外壳，每一百来米一道箍环；箍环里是一个带辐条的隔板，把四十八股碳纳米管的受力缆一股股隔开；股与股之间拉着斜的副缆，坏了几股，力能绕过去；正中间是检修用的井道。
// 断开以后，绷着的缆一下子松掉，股缆在壳里盘成松散的大弯，断口处散成一把扫帚，箍环一个个露出来；外壳压扁成椭圆，箍环之间往下塌。
// 依据：碳纳米管做的（670），残骸遍布大荒漠（389、502、1046）。断面的分层来自工程资料（资料-太空电梯.md），三百米粗、股数和间距是推测。
import { clamp, hash3, rng, smooth } from '../../shared/noise.ts';
import { TURN } from '../../shared/cable.ts';
import { liftAt, STRANDS } from '../../shared/waste.ts';
import type { RGB } from '../city/city.ts';
import { Mesh } from '../city/mesh.ts';
import { C as MC, mx } from '../city/pal.ts';
import { cableKey, frameOf, local, runs, STATION, stations, torn, type WasteJob } from './plan.ts';
import type { Ground } from './build.ts';
import { DARK, DUST, HULL, INNER, jig, RIB, RUST, shard, unit } from './shell.ts';

/** 半径；两道箍环隔多远（名义米） */ export const R0 = 150, BAY = TURN / 720;
/** 轨道在哪几个角度（从右边水平起，往上转） */ const RAIL = [.32, .86, 1.40, 1.94, 2.48, 3.02, -.12, 3.42];
const A0 = -.72, A1 = Math.PI + .72, FLOOR = -.62;
/** 一处的断面：中线、往前、往右、往上；横着宽几成、竖着高几成 */ export interface Fr { c: number[]; t: number[]; s: number[]; u: number[]; w: number; q: number }
/** 沿着中线怎么走、每一格什么样、旁边的地有多高 */
export interface Way { at(x: number): Fr; /** 0 完整 1 顶上没了 2 右边没了 3 左边没了 */ open(i: number): number; ground(x: number, z: number): number; k: number }
const pt = (e: Fr, a: number, d: number): number[] => { const sa = Math.sin(a), y = Math.max(FLOOR, sa), ca = Math.cos(a); return [0, 1, 2].map(i => e.c[i] + (e.s[i] * ca * 1.05 * e.w + e.u[i] * y * e.q) * (R0 + d)); };
const nm = (e: Fr, a: number) => unit([0, 1, 2].map(i => e.s[i] * Math.cos(a) / e.w + e.u[i] * Math.sin(a) / e.q)), tang = (e: Fr, a: number, s: number) => [0, 1, 2].map(i => (-e.s[i] * Math.sin(a) + e.u[i] * Math.cos(a)) * s), off = (e: Fr, a: number, b: number, c = 0) => [0, 1, 2].map(i => e.c[i] + e.s[i] * a + e.u[i] * b + e.t[i] * c);
/** 这一格、这个角度的蒙皮还在不在 */
const skin = (o: number, i: number, a: number, k: number): boolean => { if (!o) return true; const j = .30 * (hash3(i, Math.floor((a + 2) / .26), 90 + k) - .5), s = Math.sin(a), c = Math.cos(a); return o === 1 ? s < .42 + j : (o === 2 ? c : -c) < .12 + j || s < -.34 + j; };
/** 有几处开着口：四格一组地定 */
export const opened = (i: number, k: number): number => { const g = i >> 2, h = hash3(g, 1, 80 + k); return h < .20 && hash3(i, 2, 80 + k) < .8 ? 1 + Math.floor(hash3(g, 3, 80 + k) * 2.999) : 0; };

type Req = Extract<WasteJob, { kind: 'cable' }> & { gr: Ground & { grid?: Ground } };
export const onGrid = (G: Ground, x: number, z: number): number => { const u = clamp((x - G.x0) / G.dx, 0, G.nx - 1.001), v = clamp((z - G.z0) / G.dz, 0, G.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * G.nx + i; return (G.g[k] * (1 - a) + G.g[k + 1] * a) * (1 - b) + (G.g[k + G.nx] * (1 - a) + G.g[k + G.nx + 1] * a) * b; };
export function cable(q: Req) {
  const f = frameOf(cableKey(q.k, q.a)), st = STRANDS[q.k], lod = q.lod, [i0] = stations(q.a, q.b), g = q.gr.g, hs = (i: number) => g[clamp(i - i0, 0, g.length - 1)], sm = (i: number) => (hs(i - 2) + 2 * hs(i - 1) + 3 * hs(i) + 2 * hs(i + 1) + hs(i + 2)) / 9, live = (x: number) => x >= st.x0 && x <= st.x1;
  /** 地面的高度抹平；二次样条，接头处不折 */ const low = (x: number) => { const u = x / STATION - .5, i = Math.floor(u), t = u - i; return .5 * (1 - t) ** 2 * sm(i) + (.5 + t * (1 - t)) * sm(i + 1) + .5 * t * t * sm(i + 2); };
  /** 压扁了几成：一段一段不一样；架在别的圈上面的扁得多 */ const flat = (x: number, up: number) => { const a = x / BAY / 9, i = Math.floor(a), t = smooth(0, 1, a - i), h = (n: number) => .74 + .24 * hash3(n, 5, 80 + q.k); return (h(i) * (1 - t) + h(i + 1) * t) * (1 - .10 * smooth(60, 160, up)); };
  const mid = (x: number): number[] => { const p = local(f, ...st.pos(clamp(x, st.x0 - 2000, st.x1 + 2000))), up = liftAt(q.k, x); return [p[0], low(x) + R0 * .44 * flat(x, up) + up, p[1]]; };
  const at = (x: number): Fr => { const c = mid(x), a = mid(x - 20), b = mid(x + 20), t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), l = Math.hypot(t[0], t[2]) || 1, s = [-t[2] / l, 0, t[0] / l], u = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], k = u[1] < 0 ? -1 : 1, h = flat(x, liftAt(q.k, x)); return { c, t, s, u: u.map(v => v * k), w: 1 + (1 - h) * .55, q: h }; };
  const c = mid((q.a + q.b) / 2), m = new Mesh(c[0], c[2], c[1]); m.far = lod < 2; m.mid = lod === 2; m.snag = true; m.aoLo = .7; m.frame(0, 0, 0);
  const G = q.gr.grid, way: Way = { k: q.k, at, ground: G ? (x, z) => onGrid(G, x, z) : () => c[1] - R0 * .44, open: i => { for (let d = -3; d <= 3; d++) if (d && torn(q.k, (i + .5 + d) * BAY, 1) !== torn(q.k, (i + .5) * BAY, 1)) { const e = Math.abs(d) < 3 ? 1 : 0; if (e) return 1 + Math.floor(hash3(i, 9, q.k) * 1.6); } return opened(i, q.k); } };
  for (const [a, b] of runs(q.k, q.a, q.b)) {
    /* 断口跟前三格的外壳都裂开了 */ const ea = torn(q.k, a, -1), eb = torn(q.k, b, 1), w: Way = { ...way, open: i => ea && i * BAY < a + 2.5 * BAY || eb && (i + 1) * BAY > b - 2.5 * BAY ? 1 + Math.floor(hash3(i, 9, q.k) * 2.99) : opened(i, q.k) };
    body(m, w, a, b, lod); if (live(a) && ea) end(m, w, a, -1, lod); if (live(b) && eb) end(m, w, b, 1, lod); if (lod > 1) litter(m, w, a, b, lod);
  }
  return { m, x: c[0], y: c[1], z: c[2] };
}

/** 一段缆身：a、b 是名义里程，两头最好落在箍环上 */
export function body(m: Mesh, w: Way, a: number, b: number, lod: number) {
  const N = [12, 18, 30, 44][lod], per = [1 / 3, 1, 2, 6][lod], step = BAY / per, n = Math.max(1, Math.round((b - a) / step)), xs = Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), fr = xs.map(x => w.at(x)), dA = (A1 - A0) / N, k = w.k, two = lod > 1;
  /* 箍环之间的蒙皮往下塌几米；一截套着一截，差一层皮的厚度 */ const dip = (x: number, i: number, g: number) => two ? (i & 1 ? 1.5 : 0) + (hash3(i, 6, k) < .07 ? 4 : 0) - (3 + 7 * hash3(i, 7, k)) * Math.sin(Math.PI * clamp(x / BAY - i)) * smooth(-.1, .8, Math.sin(g)) : 0;
  const hole = (i: number, x: number, g: number) => { const s = Math.floor((x / BAY - i) * 6), j = Math.floor((g + 2) / .0958), h = hash3(i * 6 + s, j, 72 + k); return hash3(i * 3 + (s >> 1), j >> 1, 71 + k) < .07 && h < .7 || h < .010; };
  for (let e = 0; e < n; e++) { const x = (xs[e] + xs[e + 1]) / 2, i = Math.floor(x / BAY), o = lod ? w.open(i) : 0, show = lod > 0 && (o || w.open(i - 1) || w.open(i + 1)), L = Math.hypot(...[0, 1, 2].map(c => fr[e + 1].c[c] - fr[e].c[c])), v0 = lod > 1 ? (xs[e] / BAY - i) * L * per : 0, v1 = v0 + L, tone = .86 + .26 * hash3(i, 1, 5 + k), P = fr[e], Q = fr[e + 1];
    for (let j = 0; j < N; j++) { const g0 = A0 + j * dA, g1 = g0 + dA, gm = (g0 + g1) / 2; if (!skin(o, i, gm, k)) continue; const h = two && hole(i, x, gm), d0 = h ? -5 : dip(xs[e] + .01, i, gm), d1 = h ? -5 : dip(xs[e + 1] - .01, i, gm), u0 = g0 * R0, u1 = g1 * R0, up = Math.sin(gm), N0 = nm(P, gm), nn = two ? unit(N0.map((v, c) => v - P.t[c] * (d1 - d0) / L)) : N0, uv = [[v0, u0], [v1, u0], [v1, u1], [v0, u1]];
      if (h) m.mat('plain', 'rust', jig(RIB, .5), { seed: j, wear: 1, soot: .8 }); else m.mat('metal', 'concrete_worn', jig(mx(HULL, DUST, clamp(.10 + .55 * smooth(.55, 1, up) * hash3(i, j, 9))), tone * (two ? .90 + .20 * hash3(e, j, 8) : 1)), { seed: 7 + j, wear: 1, soot: .35 });
      m.quad([pt(P, g0, d0), pt(Q, g0, d1), pt(Q, g1, d1), pt(P, g1, d0)], nn, uv, h ? .4 : .55 + .45 * smooth(-.7, .5, up));
      if (show) { m.mat('plain', 'rust', jig(INNER, .62 + .2 * hash3(i, j, 12)), { seed: j, wear: 1, soot: .4 }); m.quad([pt(P, g0, -4), pt(Q, g0, -4), pt(Q, g1, -4), pt(P, g1, -4)], N0.map(v => -v), uv, .6); if (o && lod > 1) for (const s of [-1, 1]) if (!skin(o, i, gm + s * dA, k)) { const g = s < 0 ? g0 : g1; m.quad([pt(P, g, -4), pt(Q, g, -4), pt(Q, g, d1), pt(P, g, d0)], tang(P, g, s), [[0, 0], [L, 0], [L, 4], [0, 4]], .7); } } }
    if (show) inside(m, w, xs[e], xs[e + 1], P, Q, i, L, lod, x / BAY - i);
  }
  hoops(m, w, a, b, lod); if (lod) rails(m, w, xs, fr, lod, dip);
}
/** 敞开的地方看得见的里面：灌进来的沙、松掉的股缆、斜拉的副缆、压在底下的检修井道 */
function inside(m: Mesh, w: Way, x0: number, x1: number, P: Fr, Q: Fr, i: number, L: number, lod: number, t: number) {
  const k = w.k, uv = [[0, 0], [L, 0], [L, 230], [0, 230]], fl = (e: Fr) => FLOOR * R0 * e.q, sand = (e: Fr, s: number) => off(e, s * 112 * e.w, fl(e) + 5 + (s ? 9 : 0)); m.mat('plain', 'dirt', jig(DUST, 1.05), { seed: i, wear: 1 }); for (const s of [-1, 1]) m.quad([sand(P, 0), sand(Q, 0), sand(Q, s), sand(P, s)], [-P.u[2] * 0, 1, 0], uv, .55);
  const n = [0, 9, 22, 48][lod], o = w.open(i), r = [0, 6, 3.2, 2.4][lod], tau = [x0 / BAY - i, x1 / BAY - i].map(v => clamp(v)), F = [P, Q], at = (c: number, h: number): number[] => { const e = F[h], v = tau[h], out = c % 3 ? 58 : 104, g = c / 48 * 2 * Math.PI * (c % 3 ? 5 : 7), a = Math.cos(g) * out * e.w, b0 = Math.sin(g) * out * .62 * e.q - 22, sag = Math.sin(Math.PI * v), z = hash3(i, c, 14 + k); let A = a + sag * 26 * (hash3(i, c, 15) - .5), B = Math.max(fl(e) + 7 + r, b0 - sag * (12 + 34 * z)); if (o > 1 && z < .3 && lod > 1) { const s = o === 2 ? 1 : -1, d = 170 + 150 * hash3(i, c, 16); A = A * (1 - sag) + s * d * sag; const p = off(e, A, 0), y = w.ground(p[0], p[2]) + r; B = B * (1 - sag) + (y - e.c[1]) * sag; } return off(e, A, B); };
  m.mat('plain', 'corrugated', DARK, { seed: i, wear: .5 }); const S = 48 / n; for (let j = 0; j < n; j++) { const c = Math.floor(j * S), a = at(c, 0), b = at(c, 1); m.mat('metal', 'corrugated', jig(DARK, .9 + 1.3 * hash3(c, 3, 17)), { seed: c, wear: .4 }); m.limb([a, b], [r, r], lod > 2 ? 6 : lod > 1 ? 5 : 4); if (lod > 2 && j) { const d = at(c - 1, (e2(t) + j) & 1), g = (e2(t) + j) & 1 ? a : b; if (Math.hypot(d[0] - g[0], d[1] - g[1], d[2] - g[2]) < 60) m.bar(d, g, .5); } }
  /* 井道：断断续续 */ if (hash3(i, 21, k) > .3) { const y = (e: Fr) => off(e, 24 * (hash3(i >> 3, 22, k) - .5), fl(e) + 33); m.mat('metal', 'concrete_worn', jig(mx(HULL, MC.alloy, .5), .8), { seed: i, wear: 1, soot: .5 }); m.limb([y(P), y(Q)], [27, 27], lod > 2 ? 14 : lod > 1 ? 10 : 6, true); }
}
const e2 = (t: number) => Math.floor(t * 6);
/** 箍环：高出外壳七米。敞开的地方看得见里面的隔板和辐条 */
function hoops(m: Mesh, w: Way, a: number, b: number, lod: number) {
  const st = lod ? 1 : 3, n = [10, 18, 30, 44][lod], D = 7, W = [18, 8, 5, 5][lod], dA = (A1 - A0) / n, k = w.k; for (let i = Math.ceil(a / BAY / st - 1e-6) * st; i * BAY < b - 1; i += st) {
    const x = i * BAY, bare = lod > 0 && (w.open(i) > 0 || w.open(i - 1) > 0), dark = lod > 0 && (w.open(i) || w.open(i - 1) || w.open(i + 1) ? 1 : 0) !== (w.open(i - 1) || w.open(i - 2) || w.open(i) ? 1 : 0); if (!bare && lod > 1 && hash3(i, 3, k + 40) < .05) continue; const p = w.at(Math.max(a, x - W)), q = w.at(Math.min(b, x + W)), lo = bare ? -13 : -1;
    for (let j = 0; j < n; j++) { const g = A0 + j * dA, h = g + dA, uv = [[0, 0], [9, 0], [9, 22], [0, 22]]; if (lod > 1 && !bare && hash3(i, j, k + 41) < .03) continue; m.mat('metal', bare ? 'rust' : 'concrete_worn', jig(mx(HULL, MC.rust, bare ? .45 : .22), .92 + .2 * hash3(i, j, 42)), { seed: j, wear: 1, soot: .3 }); m.quad([pt(p, g, D), pt(q, g, D), pt(q, h, D), pt(p, h, D)], nm(p, g + dA / 2), uv); if (!lod) continue; m.quad([pt(p, g, lo), pt(p, h, lo), pt(p, h, D), pt(p, g, D)], p.t.map(v => -v), uv, .75); m.quad([pt(q, g, lo), pt(q, h, lo), pt(q, h, D), pt(q, g, D)], q.t, uv, .75); if (bare) m.quad([pt(p, g, lo), pt(q, g, lo), pt(q, h, lo), pt(p, h, lo)], nm(p, g + dA / 2).map(v => -v), uv, .5); }
    if (dark) { const e = w.at(x), c = off(e, 0, -30), s = w.open(i) || w.open(i + 1) ? 1 : -1; m.mat('plain', 'rust', DARK, { wear: 1 }); for (let j = 0; j < n; j++) { const g = A0 + j * dA, h = g + dA, P = pt(e, g, -14), Q = pt(e, h, -14); for (const f of [s, -s]) m.quad([c, P, Q, c], e.t.map(v => v * f), [[0, 0], [9, 0], [9, 9], [0, 9]], .3); } const F = [pt(e, A0, -14), pt(e, A1, -14)]; for (const f of [s, -s]) m.quad([c, F[0], F[1], c], e.t.map(v => v * f), [[0, 0], [9, 0], [9, 9], [0, 9]], .3); }
    if (bare && lod > 1) { /* 隔板：一圈带孔的钢板，八根辐条撑到中间的井道 */ const e = w.at(x), c = off(e, 0, FLOOR * R0 * e.q + 33); for (let j = 0; j < n; j++) { if (hash3(i, j, k + 43) < .12) continue; const g = A0 + j * dA, h = g + dA; m.mat('plain', 'rust', jig(RIB, .8 + .4 * hash3(i, j, 44)), { seed: j, wear: 1, soot: .4 }); const v = [pt(e, g, -13), pt(e, h, -13), pt(e, h, -34), pt(e, g, -34)]; for (const f of [1, -1]) m.quad(v, e.t.map(z => z * f), [[0, 0], [20, 0], [20, 21], [0, 21]], .7); } m.mat('metal', 'rust', RIB, { seed: i, wear: 1 }); for (let j = 0; j < 8; j++) { if (hash3(i, j, k + 45) < .25) continue; const g = -.5 + j * (Math.PI + 1) / 7; m.bar(pt(e, g, -14), c, 4, 6); } }
  }
}
/** 纵轨：爬升车当年走的轨道，八道，顺着主缆一直过去；有的地方掀起来、断掉 */
function rails(m: Mesh, w: Way, xs: number[], fr: Fr[], lod: number, dip: (x: number, i: number, g: number) => number) {
  const D = 11, W = .036, k = w.k; RAIL.forEach((g, r) => { for (let e = 0; e + 1 < xs.length; e++) { const i = Math.floor((xs[e] + xs[e + 1]) / 2 / BAY), seg = Math.floor(i / 3); if (hash3(seg, r, k + 50) < .13 || !skin(w.open(i), i, g, k)) continue; const a = fr[e], b = fr[e + 1], L = 60, uv = [[0, 0], [L, 0], [L, 11], [0, 11]], d0 = D + dip(xs[e] + .01, i, g) * .6, d1 = D + dip(xs[e + 1] - .01, i, g) * .6; m.mat('metal', 'rust', jig(mx(MC.alloy, MC.rust, .35), .62 + .2 * hash3(seg, r, 51)), { seed: r, wear: 1 });
    m.quad([pt(a, g - W, d0), pt(b, g - W, d1), pt(b, g + W, d1), pt(a, g + W, d0)], nm(a, g), uv); for (const s of [-1, 1]) m.quad([pt(a, g + s * W, -8), pt(b, g + s * W, -8), pt(b, g + s * W, d1), pt(a, g + s * W, d0)], tang(a, g, s), uv, .7); if (lod > 1) { m.mat('metal', 'rust', DARK, { wear: .6 }); m.quad([pt(a, g - W * .35, d0 + .1), pt(b, g - W * .35, d1 + .1), pt(b, g + W * .35, d1 + .1), pt(a, g + W * .35, d0 + .1)], nm(a, g), uv, .6); } } });
}
/** 断口：外壳撕成一条条；几十股受力缆散成一把扫帚，弯弯扭扭地铺在沙上；脱落的箍环斜插在地里 */
export function end(m: Mesh, w: Way, x: number, s: 1 | -1, lod: number) {
  const e = w.at(x), n = [12, 18, 30, 44][lod], dA = (A1 - A0) / n, i = Math.round(x / BAY), k = w.k, r = rng(i * 13 + 7 + k), out = (p: number[], d: number) => p.map((v, c) => v + e.t[c] * s * d), N = e.t.map(v => v * s), jag = Array.from({ length: n + 1 }, () => r()), last = w.open(s > 0 ? i - 1 : i);
  if (!lod) { m.mat('plain', 'rust', DARK, { wear: 1 }); const c = off(e, 0, -30); for (let j = 0; j < n; j++) { const g = A0 + j * dA; m.quad([c, pt(e, g, 0), pt(e, g + dA, 0), c], N, [[0, 0], [9, 0], [9, 9], [0, 9]], .4); } }
  else for (let j = 0; j < n; j++) { const g = A0 + j * dA; if (!skin(last, s > 0 ? i - 1 : i, g + dA / 2, k)) continue; const a = 14 + 60 * jag[j] ** 2, b = 14 + 60 * jag[j + 1] ** 2, d = (6 + 26 * jag[j]) * (Math.sin(g) > 0 ? 1 : .2), uv = [[0, 0], [0, 16], [a, 16], [a, 0]], q = [pt(e, g, 0), pt(e, g + dA, 0), out(pt(e, g + dA, d * .7), b), out(pt(e, g, d), a)]; m.mat('metal', 'rust', jig(HULL, .9), { seed: j, wear: 1, soot: .5 }); m.quad(q, nm(e, g), uv); m.mat('plain', 'rust', jig(INNER, .7), { seed: j, wear: 1 }); m.quad(q, nm(e, g).map(v => -v), uv, .5); }
  const K = [6, 16, 34, 48][lod], P = [4, 7, 12, 22][lod], rad = [7, 5, 3.1, 2.4][lod]; for (let c = 0; c < K; c++) { const h = (q: number) => hash3(i * 2 + (s > 0 ? 1 : 0), Math.floor(c * 48 / K), q + k), g = h(30) * 6.283, d = Math.sqrt(h(31)) * 104, a0 = Math.cos(g) * d, b0 = Math.max(FLOOR * R0 * e.q + 12, Math.sin(g) * d * .6 - 22), Lq = 140 + 1050 * h(32) ** 1.7, fan = (h(33) - .5) * 2, amp = 10 + 55 * h(34), wl = 2 + 3.5 * h(35), pts: number[][] = [off(e, a0, b0, -s * 40)], ra: number[] = [rad];
    for (let j = 0; j <= P; j++) { const t = j / P, dx = Lq * t, F = w.at(clamp(x + s * dx, x - 1200, x + 1200)), lat = a0 * (1 - .4 * t) + fan * 330 * t ** 1.35 + amp * Math.sin(t * wl * 6.283 + g) * smooth(0, .3, t), p = off(F, lat, 0), gy = lod > 1 ? w.ground(p[0], p[2]) : F.c[1] - R0 * .44 * F.q, y0 = e.c[1] + b0 * e.u[1], y = Math.max(gy + rad * .75, y0 + (gy - y0) * smooth(0, 70 + 60 * h(36), dx)) + (h(37) < .22 ? 26 * Math.max(0, Math.sin(t * 9 + g)) * (1 - t) * smooth(.05, .3, t) : 0); pts.push([p[0], y, p[2]]); ra.push(t > .97 ? rad * .4 : rad); }
    m.mat('metal', 'corrugated', jig(DARK, .9 + 1.5 * h(38)), { seed: c, wear: .4 }); m.limb(pts, ra, lod > 2 ? 7 : lod > 1 ? 5 : 4, true); }
  if (lod) for (let c = 0; c < 4; c++) { const h = (q: number) => hash3(i * 2 + (s > 0 ? 1 : 0), c, q + k + 60); if (h(1) < .3) continue; const F = w.at(x + s * BAY * (.8 + c * 1.35 + .5 * h(2))), p = off(F, (h(3) - .5) * 190, 0); ring(m, [p[0], lod > 1 ? w.ground(p[0], p[2]) : F.c[1] - R0 * .44 * F.q, p[2]], F, .15 + .85 * h(4), (h(5) - .5) * .9, h(6), lod, i * 7 + c); }
}
/** 一个脱落的箍环，斜插在沙里：lean 0 是立着，1 是平躺 */
function ring(m: Mesh, p: number[], F: Fr, lean: number, yaw: number, sink: number, lod: number, seed: number) {
  const n = [0, 18, 32, 48][lod], a = lean * 1.45, cy = Math.cos(yaw), sy = Math.sin(yaw), t = unit([F.t[0] * cy - F.t[2] * sy, 0, F.t[0] * sy + F.t[2] * cy]), s = [-t[2], 0, t[0]], up = [t[0] * Math.sin(a), Math.cos(a), t[2] * Math.sin(a)], ax = [t[0] * Math.cos(a), -Math.sin(a), t[2] * Math.cos(a)], R = 148, c = [p[0], p[1] + up[1] * R * (.72 - .5 * sink) + 3, p[2]], P = (g: number, r: number, d: number) => [0, 1, 2].map(i => c[i] + (s[i] * Math.cos(g) + up[i] * Math.sin(g) * .9) * r + ax[i] * d), gap = hash3(seed, 1, 33) * 6.283, miss = .4 + 1.5 * hash3(seed, 2, 33);
  for (let j = 0; j < n; j++) { const g = j / n * 6.283, h = (j + 1) / n * 6.283; if (((g - gap + 6.283) % 6.283) < miss) continue; const mid = (g + h) / 2, o = [0, 1, 2].map(i => s[i] * Math.cos(mid) + up[i] * Math.sin(mid)), uv = [[0, 0], [20, 0], [20, 14], [0, 14]]; if (Math.max(P(g, 157, 0)[1], P(g, 135, 0)[1]) < p[1] - 25) continue; m.mat('metal', 'rust', jig(mx(HULL, MC.rust, .4), .85 + .3 * hash3(seed, j, 34)), { seed: j, wear: 1, soot: .3 });
    m.quad([P(g, 157, -6), P(h, 157, -6), P(h, 157, 6), P(g, 157, 6)], o, uv); m.quad([P(g, 135, -6), P(h, 135, -6), P(h, 135, 6), P(g, 135, 6)], o.map(v => -v), uv, .7); for (const f of [-1, 1]) m.quad([P(g, 135, f * 6), P(h, 135, f * 6), P(h, 157, f * 6), P(g, 157, f * 6)], ax.map(v => v * f), uv, .85); if (lod > 1 && j % 4 === 0 && hash3(seed, j, 35) < .6) { m.mat('metal', 'rust', RUST, { wear: 1 }); m.bar(P(g, 135, 0), P(g + .05, 135 - 70 * hash3(seed, j, 36), 0), 3.5, 5); } }
}
/** 主缆脚下：掉下来的蒙板、断开的轨道、检修用的爬梯和舱门 */
function litter(m: Mesh, w: Way, a: number, b: number, lod: number) {
  const st = BAY / 3, k = w.k; for (let i = Math.ceil(a / st); i * st < b; i++) { const h = hash3(i, 1, k + 60), g = hash3(i, 2, k + 60), s = hash3(i, 3, k + 60) < .5 ? -1 : 1, x = i * st, e = w.at(x), near = e.c[1] - w.ground(e.c[0], e.c[2]) < 130; if (h < (lod > 2 ? .5 : .28)) { const p = off(e, s * (190 + 150 * g), 0); shard(m, p[0], w.ground(p[0], p[2]) + 1, p[2], 9 + 30 * h * g + 8 * g, Math.min(lod, 2), i & 65535); }
    if (lod < 3 || i % 4 || !near || w.open(Math.floor(x / BAY))) continue; m.frame(0, 0, 0); m.mat('metal', 'rust', RUST, { seed: i, wear: 1 }); /* 沿着外壳往上的检修梯，隔一段一个平台 */ const p = (q: number, d: number, z: number) => pt(e, q, d).map((v, c) => v + e.t[c] * z); for (let j = 0; j < 22; j++) { const q0 = (s > 0 ? -.5 : Math.PI + .5) + (s > 0 ? 1 : -1) * j * .09, q1 = q0 + (s > 0 ? .09 : -.09); for (const z of [-1.1, 1.1]) m.bar(p(q0, 1.6, z), p(q1, 1.6, z), .28); m.bar(p(q0, 1.6, -1.1), p(q0, 1.6, 1.1), .16); m.bar(p((q0 + q1) / 2, 1.6, -1.1), p((q0 + q1) / 2, 1.6, 1.1), .16); if (j % 5 === 2) { const c = p(q0, 3, 0); m.bar([c[0] - e.t[0] * 5, c[1], c[2] - e.t[2] * 5], [c[0] + e.t[0] * 5, c[1], c[2] + e.t[2] * 5], 4.4, .4); } } }
  m.frame(0, 0, 0);
}
