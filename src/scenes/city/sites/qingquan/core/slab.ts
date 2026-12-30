// 样板的板楼：一整片连续的曲面壳体，通长的幕墙带，流动的白色陶瓷带，贯通的椭圆开口里长着林子，花园一侧还有凹进去的小花园。每三个开间一件，开口单独一件。做法是推测。
import { rng } from '../../../../../shared/noise.ts';
import type { RGB } from '../../../city.ts';
import { folk } from '../../../folk.ts';
import type { Mesh } from '../../../mesh.ts';
import { Site, type Pen } from '../../../north/kit.ts';
import { C as MC, mx } from '../../../pal.ts';
import type { P } from '../../../poly.ts';
import { tree } from '../../../roads.ts';
import { BAY, FH, LANES, LIFTS, NOSE, RIB, ZONE, face, nook, open, rib, row, slabs, top, type Eye, type Slab } from './form.ts';

export const INK = { white: mx(MC.ceramic, MC.alloy, .08), pale: mx(MC.ceramic, MC.concrete, .4), silver: mx(MC.alloy, MC.ceramic, .35), steel: mx(MC.alloy, MC.graphite, .45), dark: mx(MC.graphite, MC.alloy, .22), green: mx(MC.olive, MC.straw, .06, 1.08), water: mx(MC.vaultBlue, MC.graphite, .72, .7), warm: [1, .86, .64] as RGB, cool: [.8, .92, 1] as RGB, grow: [.93, .42, .86] as RGB, amber: [1, .62, .22] as RGB };
export const hash = (a: number, b: number, c = 0) => { let h = a * 374761393 + b * 668265263 + c * 2147483647 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const { sin, cos, sqrt, abs, min, max, PI } = Math;
const shell = (dead: boolean) => dead ? mx(INK.white, mx(MC.concrete, MC.soil, .35), .5, .84) : INK.white;
/** 陶瓷件：白色，没有分缝 */
const china = (m: Mesh, dead: boolean, seed = 3) => m.mat('plain', 'concrete', shell(dead), { seed, wear: dead ? .78 : .04, green: dead ? .42 : 0, soot: dead ? .2 : 0 });
type V = [number, number];
/** 凸多边形留下直线 y = y0 + k(s − s0) 的上面（up）或下面 */
const cut = (p: V[], s0: number, y0: number, k: number, up: boolean): V[] => { const d = (v: V) => (v[1] - y0 - k * (v[0] - s0)) * (up ? 1 : -1), o: V[] = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], x = d(a), z = d(b); if (x >= 0) o.push(a); if (x > 1e-6 && z < -1e-6 || x < -1e-6 && z > 1e-6) { const f = x / (x - z); o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } } return o; };
/** 开口在 s 处的上下沿 */
const arc = (o: Eye, s: number) => o.b * sqrt(max(0, 1 - ((s - o.s) / o.a) ** 2));
/** 墙面朝外的法线，沿 (s, y, t) */
const normal = (q: Slab, s: number, y: number, out: boolean): number[] => { const h = .3, a = max(q.sa, s - h), b = min(q.sb, s + h), c = max(0, y - h), d = y + h, g = (out ? 1 : -1) * q.e, x = -(face(q, b, out, y) - face(q, a, out, y)) / (b - a) * g, z = -(face(q, s, out, d) - face(q, s, out, c)) / (d - c) * g, l = Math.hypot(x, z, 1); return [x / l, z / l, g / l]; };

export function slabItems(S: Site, dead: boolean) {
  for (const q of slabs) { for (let i = 0; i < q.n; i += 3) piece(S, q, i, min(q.n, i + 3), dead); for (const o of q.eyes) eye(S, q, o, dead); for (const o of q.nooks) if (!dead || o.y + o.b < top(q, o.s, true) - 30) garden(S, q, o, dead); }
}
function piece(S: Site, q: Slab, i0: number, i1: number, dead: boolean) {
  const A = q.sa + i0 * BAY, B = q.sa + i1 * BAY, s0 = (A + B) / 2, t0 = row(q.k) + q.e * 50;
  S.put(s0, t0, 0, 46, 0, p => {
    const m = p.f(), { lod } = p, step = lod >= 2 ? BAY / 2 : BAY, holes = (out: boolean): Eye[] => [...q.eyes, ...(lod >= 1 ? q.nooks.filter(o => o.out === out && (!dead || o.y + o.b < top(q, o.s, true) - 30)) : [])], at = (s: number, y: number, out: boolean, off = 0): number[] => { const v = [s - s0, y, face(q, s, out, y) - t0]; if (!off) return v; const n = normal(q, s, y, out); return v.map((c, i) => c + n[i] * off); };
    /** 竖着切成一列列：开间线、两头收圆的地方、开口的边 */
    const cols = (H: Eye[]) => { const c = [A, B]; for (let s = A + step; s < B - 1; s += step) c.push(s); const J = lod >= 2 ? 6 : lod >= 1 ? 4 : 2; for (let j = 1; j < J; j++) { const d = NOSE * (1 - cos(j / J * PI / 2)); if (!i0) c.push(q.sa + d); if (i1 === q.n) c.push(q.sb - d); } if (!i0) c.push(q.sa + NOSE); if (i1 === q.n) c.push(q.sb - NOSE); for (const o of H) { const N = (o.a > 25 ? 1 : .5) * (lod >= 2 ? 24 : lod >= 1 ? 16 : 10); for (let j = 0; j <= N; j++) { const s = o.s - o.a * cos(j / N * PI); if (s > A + .1 && s < B - .1) c.push(s); } } c.sort((a, b) => a - b); return c.filter((s, i) => !i || s - c[i - 1] > .08); };
    const N = lod >= 2 ? 12 : lod >= 1 ? 8 : 5, crown = (s: number, j: number) => { const y = LANES * FH + 2; return y + (top(q, s) - y) * (1 - (1 - j / N) ** 2); };
    for (const out of [false, true]) { /* 车流一侧六百米以下是竖直的，不用分层 */ const R = out ? 1 : lod >= 2 ? 10 : lod >= 1 ? 6 : 3, base = Array.from({ length: R + 1 }, (_, i) => i / R * (LANES * FH + 2));
      const H = holes(out), g = (out ? 1 : -1) * q.e; m.mat(dead ? 'flowE' : 'flow', 'concrete', shell(dead), { seed: q.seed, wear: dead ? .8 : .04, green: dead ? .42 : 0, soot: dead ? .3 : 0, lit: dead ? 0 : q.farm ? .95 : .8 }); const C = cols(H);
      for (let c = 0; c + 1 < C.length; c++) {
        const a = C[c], b = C[c + 1], mid = (a + b) / 2, hs = H.filter(o => abs(mid - o.s) < o.a), up = dead ? [top(q, a, true), top(q, b, true)] : undefined, yOf = (j: number, s: number) => j < base.length ? base[j] : crown(s, j - base.length + 1);
        for (let j = 0; j + 1 < base.length + N; j++) {
          let polys: V[][] = [[[a, yOf(j, a)], [b, yOf(j, b)], [b, yOf(j + 1, b)], [a, yOf(j + 1, a)]]]; const lo = min(yOf(j, a), yOf(j, b)), hi = max(yOf(j + 1, a), yOf(j + 1, b));
          for (const o of hs) { const da = arc(o, a), db = arc(o, b), D = max(da, db); if (o.y - D > hi || o.y + D < lo) continue; const k = (db - da) / (b - a); polys = polys.flatMap(v => [cut(v, a, o.y - da, -k, false), cut(v, a, o.y + da, k, true)]); }
          if (up && max(...up) < lo) break; if (up && min(...up) < hi) polys = polys.map(v => cut(v, a, up[0], (up[1] - up[0]) / (b - a), false));
          for (const v of polys) { if (v.length < 3) continue; const f = v.map(([s, y]) => { const n = normal(q, s, y, out), w = at(s, y, out); return m.v(w[0], w[1], w[2], n[0], n[1], n[2], s, y, y < 1 ? .7 : 1); }); for (let i = 1; i + 1 < f.length; i++) if (g > 0) m.tri(f[0], f[i], f[i + 1]); else m.tri(f[0], f[i + 1], f[i]); }
        }
        // 塌掉的楼顶：断口里长了草，还戳着几根钢筋
        if (up && out && up[0] < top(q, a) - 1) { const w = [at(a, up[0], false), at(b, up[1], false), at(b, up[1], true), at(a, up[0], true)]; m.mat('roofGarden', 'rubble', mx(MC.concrete, MC.olive, .35), { seed: q.seed, wear: .8, green: .7 }); m.quad(w, [0, 1, 0], [[0, 0], [b - a, 0], [b - a, 34], [0, 34]]); if (lod >= 2) for (let j = 0; j < 3; j++) { const f = hash(c + i0 * 9, j, q.id), z = w[0][2] + (w[3][2] - w[0][2]) * f; m.mat('plain', 'rust', mx(INK.steel, MC.rust, .4), { wear: .8 }); m.bar([a - s0, up[0] - 1, z], [a - s0 + (f - .5) * 5, up[0] + 4 + 11 * hash(j, c, q.id), z + (f - .5) * 3], .3); } }
      }
      if (lod >= 2) ribs(m, q, out, cols([]), H, at, dead, lod > 2 && !m.mid);
      if (dead && lod >= 1) gaps(m, q, out, i0, i1, at);
    }
    if (lod < 1) return; shafts(m, q, i0, i1, s0, t0, dead, lod); if (lod >= 2) docks(m, q, i0, i1, s0, t0, dead, lod); if (dead) return;
    if (q.farm) { /* 种植塔：楼里一层层补光灯，隔着玻璃透出来 */ m.mat('seam', 'concrete', INK.grow, { lit: .3, soot: 0 }); for (let f = 3; f * FH < 640; f += 2) for (let i = i0; i < i1; i++) { const a = q.sa + i * BAY + .6, b = a + BAY - 1.2, y = f * FH - .7; if (i === 0 || i === q.n - 1 || [a, b].some(s => open(q, s, y, 4) || nook(q, s, y, false, 3))) continue; m.quad([at(a, y, false, .12), at(b, y, false, .12), at(b, y + .5, false, .12), at(a, y + .5, false, .12)], [0, 0, -q.e], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
    // 楼脊：一条细灯；最高的地方一根桅杆，顶上是导航灯和无人机的信标
    m.mat('seam', 'concrete', INK.cool, { lit: .45, soot: 1 }); for (let i = i0; i < i1; i++) { const a = q.sa + i * BAY, b = a + BAY, w = [a, b].map(s => [s - s0, top(q, s), face(q, s, true, top(q, s) - .01) - t0]); m.quad([[w[0][0], w[0][1] + .3, w[0][2] - .5], [w[1][0], w[1][1] + .3, w[1][2] - .5], [w[1][0], w[1][1] + .3, w[1][2] + .5], [w[0][0], w[0][1] + .3, w[0][2] + .5]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    if (q.H > 1000 && q.peak >= A && q.peak < B) { const y = top(q, q.peak), z = face(q, q.peak, true, y - .01) - t0, h = 50 + q.H * .05; china(m, false); m.tube(q.peak - s0, y - 12, z, 2.6, y + h, .35, lod > 1 ? 14 : 6); m.mat('seam', 'concrete', INK.cool, { lit: .9 }); m.tube(q.peak - s0, y + h, z, .6, y + h + 2, .6, 6); }
  });
}
/** 陶瓷带凸出墙面的部分：上下两道斜边，中间一条平面；下沿藏着一条灯 */
function ribs(m: Mesh, q: Slab, out: boolean, C: number[], H: Eye[], at: (s: number, y: number, out: boolean, off?: number) => number[], dead: boolean, close: boolean) {
  const deep = .85, K = Math.ceil(q.H / RIB) + 1, hit = (s: number, y: number, w: number) => H.some(o => ((s - o.s) / (o.a + 1.5)) ** 2 + ((y - o.y) / (o.b + w)) ** 2 < 1), prof = [[-1, .02], [-.66, deep], [.66, deep], [1, .02]];
  for (let k = 0; k < K; k++) { let last: { s: number; y: number; w: number; r: number[][] } | undefined; for (const s of C) {
    const [y, w] = rib(q.seed, s, k); if (y - w < 1 || y + w > top(q, s, dead) - 7 || hit(s, y, w + 1.6)) { last = undefined; continue; } const r = prof.map(([a, b]) => at(s, y + a * w, out, b)), cur = { s, y, w, r }; if (last && !(dead && hash(Math.round(s), k, q.id) < .2)) {
      const n0 = normal(q, last.s, last.y, out), n1 = normal(q, s, y, out); china(m, dead, q.id + k); for (let j = 0; j < 3; j++) { if (!close && j === 1) continue; /* 正面和着色器画的一样，远处只补上下两道斜边 */ const d = (j - 1) * .85, l = Math.hypot(1, d), n = n0.map((v, i) => ((v + n1[i]) / 2 + (i === 1 ? d : 0)) / l), a = last.r, L = s - last.s; m.quad([a[j], r[j], r[j + 1], a[j + 1]], n, [[last.s, 0], [last.s + L, 0], [last.s + L, w], [last.s, w]], j ? 1 : .8); }
      if (!dead && k % 2 === 0) { m.mat('seam', 'concrete', q.id % 3 ? INK.warm : INK.cool, { lit: .5, soot: 1 }); const e = (c: typeof cur, d: number) => at(c.s, c.y - c.w - d, out, .1); m.quad([e(last, .45), e(cur, .45), e(cur, .05), e(last, .05)], n0, [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
    last = cur; } }
}
/** 荒废以后：幕墙整片掉光的地方，一层层楼板露在外面 */
function gaps(m: Mesh, q: Slab, out: boolean, i0: number, i1: number, at: (s: number, y: number, out: boolean, off?: number) => number[]) {
  for (let i = i0; i < i1; i++) for (let j = 0; j < 26; j++) { const h = hash(i + q.id * 41, j, out ? 11 : 12); if (h > .16) continue; const w = .5 + .5 * hash(j, i, 5), a = q.sa + (i + (1 - w) * hash(i, j, 6)) * BAY, b = a + w * BAY, y0 = j * 30 + 5 * Math.floor(h * 30), y1 = y0 + FH * (2 + Math.floor(hash(i, j, q.id) * 5)), ok = [a, b].every(s => s > q.sa + NOSE && s < q.sb - NOSE && [y0, y1].every(y => y < top(q, s, true) - 14 && !open(q, s, y, 5) && !nook(q, s, y, out, 4))); if (!ok) continue; const n = normal(q, (a + b) / 2, (y0 + y1) / 2, out); m.mat('sectionF', 'concrete', mx(MC.concrete, MC.soil, .3, .8), { seed: q.seed + j, wear: .85, green: .35, soot: .4 }); m.quad([at(a, y0, out, .16), at(b, y0, out, .16), at(b, y1, out, .16), at(a, y1, out, .16)], n, [[a, y0], [b, y0], [b, y1], [a, y1]]); }
}
/** 花园一侧的玻璃电梯井，顺着楼身的曲面往上：轿厢没有缆绳，由井壁上的磁轨推着走，一口井里能同时跑很多个（265） */
function shafts(m: Mesh, q: Slab, i0: number, i1: number, s0: number, t0: number, dead: boolean, lod: number) {
  const e = -q.e; for (const i of LIFTS(q)) { if (i < i0 || i >= i1) continue; const sc = q.sa + (i + .25) * BAY, s = sc - s0, H = min(top(q, sc, dead) - 46, 760), z = (y: number) => face(q, sc, false, y) - t0, n = lod > 2 ? 9 : lod > 1 ? 6 : 3, R = 4.4, D = lod > 1 ? 30 : 75, ring = (y: number) => { const f = H - y < 1 ? 0 : 1, w = z(y); return Array.from({ length: n + 1 }, (_, k): number[] => { const a = k / n * PI; return [s + cos(a) * R, y, w + e * (f * sin(a) * R * 1.15 + .3)]; }); };
    for (let y = 0; y < H - .5; y += D) { const t = min(H, y + D), a = ring(y), b = ring(t); m.mat('clear', 'concrete', INK.white, { seed: 4, wear: dead ? .8 : .04, green: dead ? .4 : 0, lit: 0 }); for (let k = 0; k < n; k++) { if (dead && hash(k + i * 9, y, q.id) < .62) continue; const g = (k + .5) / n * PI; m.quad([a[k], a[k + 1], b[k + 1], b[k]], [cos(g), 0, e * sin(g)], [[k * 1.6, y], [k * 1.6 + 1.6, y], [k * 1.6 + 1.6, t], [k * 1.6, t]]); }
      if (dead && lod > 1) { m.mat('plain', 'concrete', mx(INK.steel, MC.rust, .3), { wear: .8 }); for (const u of [-1.6, 1.6]) m.bar([s + u, y, z(y) + e * .6], [s + u, t, z(t) + e * .6], .3); for (let k = 0; k < n; k++) if (hash(k, y, i) < .7) m.bar(a[k], a[k + 1], .24); } }
    if (dead || lod < 2) continue; for (let k = 0; k < H / 46; k++) { const h = (k + hash(k, q.id, i)) * 46, w = z(h) + e * 2.7; if (h > H - 20) continue; china(m, false); m.box(s, h, w, 1.7, h + .4, 1.5, { bottom: true }); m.box(s, h + 2.9, w, 1.7, h + 3.2, 1.5, { bottom: true }); m.mat('seam', 'concrete', INK.warm, { lit: .6 }); m.box(s, h + .4, w, 1.5, h + 2.9, 1.3); } }
}
/** 车流一侧的停靠口：一小块平台、一道亮着的门。门牌的灯色分开住户和铺面 */
function docks(m: Mesh, q: Slab, i0: number, i1: number, s0: number, t0: number, dead: boolean, lod: number) {
  const e = q.e; for (let f = 2; f <= LANES; f++) for (let i = i0; i < i1; i++) { const shop = f % ZONE < 2, h = hash(i + q.id * 53, f, 9), y = f * FH, sc = q.sa + (i + .5) * BAY + (h * 37 % 1 - .5) * 8; if (i === 0 || i === q.n - 1 || y > top(q, sc, dead) - 8 || open(q, sc, y, shop ? 11 : 6) || h > (shop ? 1 : lod > 2 && !m.mid ? .3 : .1)) continue;
    const s = sc - s0, t = face(q, sc, true, y) - t0; m.mat('metal', 'concrete', INK.steel, { seed: 2, wear: dead ? .8 : .05 }); if (lod > 2) m.box(s, y - .45, t + e * .95, shop ? 8 : 3.2, y - .12, 1, { bottom: true });
    if (dead) continue; const z = t + e * .95, g = (a: number, b: number, y0: number, y1: number) => m.quad([[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]], [0, 0, e], [[0, 0], [1, 0], [1, 1], [0, 1]]); const door = (c: number, w: number, top: number, tint: RGB) => { /* 玻璃门扇，外面一圈细灯 */ m.mat('metal', 'concrete', INK.dark, { seed: 3, wear: .02 }); g(c - w, c + w, y - .05, y + top); m.mat('seam', 'concrete', tint, { lit: .5 }); g(c - w - .09, c - w, y - .05, y + top + .09); g(c + w, c + w + .09, y - .05, y + top + .09); g(c - w, c + w, y + top, y + top + .09); }; if (shop) { /* 铺面的停靠口：门楣上一条细灯，下面几扇门 */ m.mat('seam', 'concrete', INK.amber, { lit: .6 }); g(s - 7.6, s + 7.6, y + 2.9, y + 3.15); for (const k of [-5, 0, 5]) door(s + k, .8, 2.4, INK.warm); } else door(s, .55, 2.3, h < .1 ? INK.cool : INK.warm); }
}
/** 开口的内壁和两边的圈口。u 从 0 到 1 是从花园一侧到车流一侧，deep 是凹进多深（0 是贯通） */
function lining(m: Mesh, q: Slab, o: Eye, t0: number, N: number, dead: boolean, out: boolean, deep: number, lip: number, fine: number) {
  const ring = Array.from({ length: N + 1 }, (_, i) => { const a = i / N * PI * 2, s = o.s + cos(a) * o.a, y = o.y + sin(a) * o.b, f = face(q, s, out, y) - t0, d = (out ? 1 : -1) * q.e; return { a, p: [s - o.s, y, f], b: [s - o.s, y, deep ? f - d * deep : face(q, s, !out, y) - t0] }; }), nrm = (a: number) => { const x = cos(a) / o.a, y = sin(a) / o.b, l = -Math.hypot(x, y); return [x / l, y / l, 0]; };
  china(m, dead, 9); for (let i = 0; i < N; i++) { const a = ring[i], b = ring[i + 1], L = 6.28 * o.a / N; m.quad([a.p, b.p, b.b, a.b], nrm((a.a + b.a) / 2), [[i * L, 0], [i * L + L, 0], [i * L + L, 30], [i * L, 30]], [1, 1, deep ? .6 : 1, deep ? .6 : 1]); }
  if (lip) for (const k of deep ? ['p'] as const : ['p', 'b'] as const) { const road = k === 'p' === out, r = road && o.y < LANES * FH ? min(lip, 1.1) : lip; m.limb(ring.map(v => v[k]), ring.map(() => r), fine); }
  return ring;
}
/** 贯通的大开口：白色的圈口里托着一片林子，地面和空中街层一样高，水从上沿落进池子。补光灯藏在上半圈里 */
function eye(S: Site, q: Slab, o: Eye, dead: boolean) {
  const t0 = row(q.k) + q.e * 50; if (dead && o.y > top(q, o.s, true) - 10) return;
  S.put(o.s, t0, 0, 62, 0, p => {
    const m = p.f(), { lod } = p, close = lod > 2 && !m.mid, N = lod >= 2 ? 48 : lod >= 1 ? 32 : 20, r = rng(q.seed * 131 + Math.round(o.y)), R = lining(m, q, o, t0, N, dead, false, 0, lod ? 1.9 : 0, lod > 2 ? 10 : 6);
    const side = (s: number, out: boolean, y: number) => face(q, s, out, y) - t0, e = -q.e, W = o.a * sqrt(max(0, 1 - ((o.y - o.fl) / o.b) ** 2)), M = lod >= 2 ? 16 : 8, edge = (u: number) => { const s = o.s + u * W; return { s: u * W, i: side(s, false, o.fl) + e * 9 * max(0, 1 - u * u) ** .6, o: side(s, true, o.fl) + e * .4, w: side(s, false, o.fl) }; }, E = Array.from({ length: M + 1 }, (_, i) => edge(-cos(i / M * PI)));
    // 托盘：上面是土和草，四周一圈白边，底下收成弧形
    for (let i = 0; i < M; i++) { const a = E[i], b = E[i + 1], y = o.fl; m.mat('plain', 'grass', INK.green, { seed: 5, wear: .3, green: .6 }); m.quad([[a.s, y, a.i], [b.s, y, b.i], [b.s, y, b.o], [a.s, y, a.o]], [0, 1, 0], [[a.s, a.i], [b.s, b.i], [b.s, b.o], [a.s, a.o]]); china(m, dead, 4); const h = (u: { s: number }) => 1.2 + 7 * max(0, 1 - (u.s / W) ** 2) ** .5, ha = h(a), hb = h(b), l = Math.hypot(b.s - a.s, b.i - a.i) || 1, n = [-(b.i - a.i) / l * e, .0, (b.s - a.s) / l * e]; m.quad([[a.s, y - 1.6, a.i], [b.s, y - 1.6, b.i], [b.s, y + .9, b.i], [a.s, y + .9, a.i]], n, [[0, 0], [5, 0], [5, 2], [0, 2]]); m.quad([[a.s, y - 1.6, a.i], [b.s, y - 1.6, b.i], [b.s, y - 1.6 - hb, b.w], [a.s, y - 1.6 - ha, a.w]], [n[0] * .5, -.75, n[2] * .5], [[0, 0], [5, 0], [5, 9], [0, 9]], .75);
      for (const out of [false, true]) { const f = (c: { s: number }, y: number) => [c.s, y, side(o.s + c.s, out, y) - (out ? 1 : -1) * q.e * .3], g = (c: { s: number }) => o.y - arc(o, o.s + c.s); m.quad([f(a, g(a)), f(b, g(b)), f(b, y + (out ? .9 : 0)), f(a, y + (out ? .9 : 0))], [0, 0, (out ? 1 : -1) * q.e], [[a.s, g(a)], [b.s, g(b)], [b.s, y], [a.s, y]]); } }
    const spot = (u: number, v: number) => { const c = edge(u); return [c.s, c.w + (c.o - c.w) * v]; }, fall = q.id % 2 ? .42 : -.42;
    if (!dead) {
      // 圈口里侧的一圈灯：夜里从远处也认得出每片林子在哪
      m.mat('seam', 'concrete', INK.warm, { lit: .62, soot: 1 }); const wd = lod > 1 ? .025 : lod ? .05 : .1; for (let i = 0; i < N; i++) { const a = R[i], b = R[i + 1], f = (c: typeof a, v: number) => [c.p[0] * .992, o.y + (c.p[1] - o.y) * .992, c.p[2] + (c.b[2] - c.p[2]) * v]; m.quad([f(a, .1), f(b, .1), f(b, .1 + wd), f(a, .1 + wd)], [-cos(a.a), -sin(a.a), 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); if (lod < 2) for (const [k, z] of [['p', -q.e], ['b', q.e]] as const) { const g = (c: typeof a, r: number) => [c[k][0] * r, o.y + (c[k][1] - o.y) * r, c[k][2] + z * .7]; m.quad([g(a, 1.01), g(b, 1.01), g(b, 1.05), g(a, 1.05)], [0, 0, z], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
      if (lod >= 1) { m.mat('seam', 'concrete', INK.warm, { lit: .55, soot: .5 }); for (let i = 3; i < 21; i++) { const f = (j: number) => { const a = (j / 24) * PI, s = o.s + cos(a) * (o.a - .15), y = o.y + sin(a) * (o.b - .15); return { s: s - o.s, y, a: side(s, false, y), b: side(s, true, y) }; }, a = f(i), b = f(i + 1), z = (c: typeof a, v: number) => c.a + (c.b - c.a) * v; for (const v of [.2, .76]) m.quad([[a.s, a.y, z(a, v)], [b.s, b.y, z(b, v)], [b.s, b.y, z(b, v + .04)], [a.s, a.y, z(a, v + .04)]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
      // 水：从上沿落下来，池子是一整块平的水面
      const [ws, wt] = spot(fall, .45), yt = o.y + arc(o, o.s + ws) - .6; m.mat('mirror', 'concrete', INK.water, { seed: 2, wear: .02 }); m.cap(Array.from({ length: 20 }, (_, i): P => { const a = i / 20 * PI * 2; return [ws + cos(a) * 8.5 * (1 + .14 * sin(a * 3)), wt + sin(a) * 6.5]; }), o.fl + .16); if (lod >= 1) { const k = lod > 1 ? 7 : 3; for (let i = 0; i < k; i++) { const x = ws + (i - (k - 1) / 2) * 5.4 / k, w = 5.4 / k * (.42 + .3 * hash(i, q.id)), z = wt + (hash(i, 3, q.id) - .5) * .9, y1 = o.fl + 5 * hash(i, 7, q.id); m.mat('plain', 'concrete', mx(MC.ceramic, INK.water, .12 + .2 * hash(i, q.id, 2)), { seed: i, wear: .03 }); for (const g of [-1, 1]) m.quad([[x - w, i % 2 ? y1 : o.fl, z], [x + w, i % 2 ? y1 : o.fl, z], [x + w * .7, yt, z], [x - w * .7, yt, z]], [0, 0, g], [[0, 0], [1, 0], [1, 60], [0, 60]]); } }
    }
    // 林子：中间留一条路，水边空着
    const n = close ? 90 : lod > 1 ? 54 : lod > 0 ? 34 : 16, big = dead ? 1.35 : 1; for (let i = 0; i < n; i++) { const u = (r() * 2 - 1) * .93, v = .08 + r() * .84, [s, t] = spot(u, v), h = (7 + r() * 12 * (1 - .5 * abs(u))) * big * (lod > 1 ? 1 : 1.25), c = spot(fall, .45); if (!dead && (Math.hypot(s - c[0], t - c[1]) < 9.5 || abs(v - .16 - .05 * sin(u * 7)) < .05)) continue; const w = p.w(s, t); tree(m, p.lf, w[0], p.y + o.fl, w[1], min(h, o.b * 1.1), r, close ? 3 : lod > 2 ? 2 : lod); p.f(); }
    if (!dead && lod > 1) { m.mat('pave', 'concrete', INK.pale, { wear: .04 }); for (let i = 0; i < 20; i++) { const f = (u: number, d: number) => { const [s, t] = spot(u, .16 + .05 * sin(u * 7) + d); return [s, o.fl + .07, t]; }, a = -.92 + i * .092, b = a + .092; m.quad([f(a, -.045), f(b, -.045), f(b, .045), f(a, .045)], [0, 1, 0], [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]]); } if (close) for (let i = 0; i < 9; i++) { const u = r() * 1.7 - .85, [s, t] = spot(u, .16 + .05 * sin(u * 7) + (r() - .5) * .05); folk(m, s, o.fl + .08, t, r() < .5 ? 1.57 : -1.57, Math.floor(r() * 9999), false, { hat: false, hood: false, pack: false, step: .2 }); } }
  });
}
/** 凹进墙里的小花园：三层楼高的一只扁圆口，里面几棵树，后面是整面玻璃。朝车流一侧高处的是无人机停机口 */
function garden(S: Site, q: Slab, o: Slab['nooks'][number], dead: boolean) {
  const t0 = row(q.k) + q.e * 50, D = 7; S.put(o.s, t0, 0, 26, 1, p => {
    const m = p.f(), { lod } = p, close = lod > 2 && !m.mid, N = close ? 24 : lod > 1 ? 18 : 12, d = (o.out ? 1 : -1) * q.e, ring = lining(m, q, o, t0, N, dead, o.out, D, lod > 1 ? .75 : 0, 6), r = rng(q.seed * 17 + Math.round(o.y * 3 + o.s)); const hangar = o.out && q.id % 2 === 0;
    m.mat(hangar ? 'nestW' : dead ? 'sectionF' : 'clear', 'concrete', hangar ? INK.steel : INK.silver, { seed: q.seed, wear: dead ? .8 : .04, lit: dead ? 0 : .95 }); const c = m.n, z = side(q, o, t0) - d * D; m.v(0, o.y, z, 0, 0, d, 0, o.y); for (const v of ring) m.v(v.b[0], v.b[1], v.b[2], 0, 0, d, v.b[0], v.b[1]); for (let i = 1; i <= N; i++) if (d > 0) m.tri(c, c + i, c + i + 1); else m.tri(c, c + i + 1, c + i);
    const M = 10, f = (u: number, v: number) => { const s = o.s + u * o.a * .985; return [s - o.s, o.fl, face(q, s, o.out, o.fl) - t0 - d * (D * v - .2)]; }; m.mat(hangar ? 'metal' : 'plain', hangar ? 'concrete' : 'grass', hangar ? INK.steel : INK.green, { seed: 3, wear: .3, green: hangar ? 0 : .6 }); for (let i = 0; i < M; i++) { const a = -1 + 2 * i / M, b = a + 2 / M; m.quad([f(a, 0), f(b, 0), f(b, 1), f(a, 1)], [0, 1, 0], [[a * o.a, 0], [b * o.a, 0], [b * o.a, D], [a * o.a, D]]); m.quad([f(a, 0), f(b, 0), f(b, 0).map((v, j) => j === 1 ? o.y - arc(o, o.s + b * o.a * .985) : v), f(a, 0).map((v, j) => j === 1 ? o.y - arc(o, o.s + a * o.a * .985) : v)], [0, 0, d], [[a * o.a, 0], [b * o.a, 0], [b * o.a, 2], [a * o.a, 2]]); }
    if (!dead) { m.mat('seam', 'concrete', INK.warm, { lit: .5, soot: 1 }); const y = o.y + o.b * .86; m.quad([[-o.a * .45, y, z + d * 2], [o.a * .45, y, z + d * 2], [o.a * .45, y, z + d * 2.4], [-o.a * .45, y, z + d * 2.4]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    if (!hangar) for (let i = 0; i < (close ? 6 : lod > 1 ? 4 : 2); i++) { const u = (r() * 2 - 1) * .74, g = f(u, .25 + r() * .5), w = p.w(g[0], g[2]); tree(m, lod > 1 ? p.lf : undefined, w[0], p.y + o.fl, w[1], min(3 + r() * 4, o.b * 1.35 * sqrt(1 - u * u) + .5), r, close ? 3 : min(lod, 2)); p.f(); }
  });
}
const side = (q: Slab, o: Slab['nooks'][number], t0: number) => face(q, o.s, o.out, o.y) - t0;
