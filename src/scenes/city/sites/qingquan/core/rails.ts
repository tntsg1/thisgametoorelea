// 样板的磁轨：七条环线，每条上下一百二十层，每层里外两根轨带，用细臂从墙上挑出来，没有立柱。横过大街的时候是一跨五十来米的细梁，掉头的地方由一根高塔托着。做法是推测。
import type { P } from '../../../poly.ts';
import type { RGB } from '../../../city.ts';
import { C as MC, mx } from '../../../pal.ts';
import type { Pen, Site } from '../../../north/kit.ts';
import { FAR, FH, LANES, LOOPS, NEAR, RI, RINGS, RO, ROAD, bow, coil, heart, walls, type Loop } from './form.ts';
import { INK, hash } from './slab.ts';

const MID = (NEAR + FAR) / 2, /** 每二十米取一点，四段一件 */ EVERY = 10, K = 4;
export function railItems(S: Site, dead: boolean) {
  LOOPS.forEach((l, li) => { const w = walls(l), N = Math.floor(l.p.length / EVERY), ix = (i: number) => i % N * EVERY; for (let i = 0; i < N; i += K) { const q = Array.from({ length: Math.min(K, N - i) + 1 }, (_, k) => ix(i + k)), o: P = [q.reduce((s, k) => s + l.p[k][0], 0) / q.length, q.reduce((s, k) => s + l.p[k][1], 0) / q.length]; S.put(o[0], o[1], 0, 46, 1, pen => strip(pen, li, i, q.map(k => [l.p[k][0] - o[0], l.p[k][1] - o[1]]), q.map(k => w[k]), q.map(k => l.y[k]), dead)); }
    if (l.wall > 0) towers(S, l, dead); });
  RINGS.forEach((_, i) => ring(S, i, dead));
}
/** 换层圆环：里外两道螺旋的磁轨，上下各一圈平的入口，四面有匝道并进墙上的车道，靠上下两层横梁吊在两面墙之间 */
function ring(S: Site, id: number, dead: boolean) {
  const g = RINGS[id], c = heart(g); S.put(c[0], c[1], 0, 86, 0, p => {
    const m = p.f(), { lod } = p, wear = dead ? .82 : .04, step = lod > 1 ? 3 : lod > 0 ? 6 : 12, tone = (w: RGB) => m.mat('plain', 'concrete', dead ? mx(w, MC.rust, .3) : w, { seed: id, wear, green: dead ? .35 : 0 });
    /** 一条轨带：中线点、半宽。白边、深色的面，两侧各一道细灯 */
    const belt = (q: number[][], W: number, shut: boolean) => { const n = q.length, F = q.map((v, i) => { const a = q[shut ? (i + n - 1) % n : Math.max(0, i - 1)], b = q[shut ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l, t = (b[0] - a[0]) / l; return { x, t, at: (w: number, dy: number) => [v[0] + x * w, v[2] + dy, v[1] + t * w] }; });
      for (let i = 0; i < (shut ? n : n - 1); i++) { if (dead && hash(id * 77 + Math.floor(i / 4), Math.round(q[i][2]), 8) < .34) continue; const a = F[i], b = F[(i + 1) % n], uv = [[0, 0], [step, 0], [step, 1], [0, 1]]; tone(INK.silver); m.quad([a.at(-W, 0), b.at(-W, 0), b.at(W, 0), a.at(W, 0)], [0, 1, 0], uv); tone(INK.white); m.quad([a.at(-W * .55, -.75), b.at(-W * .55, -.75), b.at(W * .55, -.75), a.at(W * .55, -.75)], [0, -1, 0], uv, .7);
        for (const e of [-1, 1]) { const o = [a.x * e, 0, a.t * e]; m.quad([a.at(W * e, -.3), b.at(W * e, -.3), b.at(W * e, .3), a.at(W * e, .3)], o, uv); m.quad([a.at(W * .55 * e, -.75), b.at(W * .55 * e, -.75), b.at(W * e, -.3), a.at(W * e, -.3)], [o[0] * .6, -.8, o[2] * .6], uv, .8); }
        if (!dead && lod > 0) { m.mat('seam', 'concrete', INK.cool, { lit: .55, soot: .7 }); for (const e of [-1, 1]) m.quad([a.at((W + .03) * e, -.06), b.at((W + .03) * e, -.06), b.at((W + .03) * e, .1), a.at((W + .03) * e, .1)], [a.x * e, 0, a.t * e], uv); } } };
    const q = coil(g); belt(q.filter((_, i) => i % step === 0), 1.5, true); const flat = (y: number) => Array.from({ length: Math.round(128 / step) }, (_, i, k = Math.round(128 / step)) => { const a = i / k * 6.2832; return [Math.cos(a) * RO, Math.sin(a) * RO, y]; });
    for (const [j, y] of [g.y0, g.y1].entries()) { if (!dead || j) belt(flat(y - .02), 1.5, true);
      // 匝道：从圆环的切点滑进墙上外侧的车道
      for (const w of [-1, 1]) for (const d of [-1, 1]) { if (dead && hash(id, w * 3 + d, j) < .6) continue; const n = lod > 1 ? 20 : 8; belt(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, k = u * u * (3 - 2 * u); return [d * u * 64, w * (RO + (ROAD - FAR - RO) * k) + (bow(g.s + d * u * 64) - bow(g.s)) * k, y - .04]; }), 1.3, false); }
      // 横梁：从两根车道中间的空当穿过去，搭在两面墙上
      tone(INK.white); if (lod > 0) for (const s of [-13, 0, 13]) { const t = Math.sqrt(RO * RO - s * s), o = bow(g.s + s) - bow(g.s), h = y + (j ? 3.4 : -1.5); m.bar([s, h, -ROAD + o - .5], [s, h, ROAD + o + .5], .55, .8); for (const e of [-1, 1]) m.bar([s, h, e * t], [s, y, e * t], .4); } }
    // 吊杆：把一圈圈轨带串起来
    if (lod > 0) { const n = lod > 1 ? 16 : 8, R = (RI + RO) / 2; tone(INK.silver); for (let i = 0; i < n; i++) { if (dead && hash(id, i, 4) < .3) continue; const a = (i + .5) / n * 6.2832, x = Math.cos(a), t = Math.sin(a); m.bar([x * R, g.y0 - 1.5, t * R], [x * R, g.y1 + 3.4, t * R], .22); if (lod > 1 && !dead) for (const v of q) { const u = Math.atan2(v[1], v[0]), e = Math.abs(((u - a) % 6.2832 + 9.4248) % 6.2832 - 3.1416); if (e * RI < .5) m.bar([x * R, v[2] - .4, t * R], [v[0], v[2] - .4, v[1]], .16); } } }
  });
}
/** 掉头的地方：峡谷口上一根细高的塔，顶上是导航灯 */
function towers(S: Site, l: Loop, dead: boolean) { const c: P = [0, 0]; for (const p of l.p) { c[0] += p[0] / l.p.length; c[1] += p[1] / l.p.length; } const far = (sg: number) => l.p.reduce((a, b) => { const f = (p: P) => (Math.abs(p[0]) > 400 && l.id[0] === 'e' ? p[0] : l.id[0] === 'n' ? p[1] : 0) * sg; return f(b) > f(a) ? b : a; }); for (const g of [-1, 1]) { const q = far(g); S.put(q[0], q[1], 0, 12, 0, p => { const m = p.f(), H = LANES * FH + 34, d: P = l.id[0] === 'e' ? [g * 7, 0] : [0, g * 7]; m.mat('metal', 'concrete', INK.white, { seed: 3, wear: dead ? .8 : .05, green: dead ? .3 : 0 }); m.tube(d[0], 0, d[1], 3.4, dead ? H * .62 : H, 1.1, p.lod > 1 ? 14 : 6); if (!dead) { m.mat('seam', 'concrete', INK.cool, { lit: .9 }); m.tube(d[0], H, d[1], 1.2, H + 3, 1.2, 8); } }); } }
function strip(pen: Pen, li: number, i0: number, p: P[], c: P[], lift: number[], dead: boolean) {
  const m = pen.f(), { lod } = pen, N = p.length - 1, wear = dead ? .85 : .05, at = (k: number, w: number): P => [p[k][0] + c[k][0] * w, p[k][1] + c[k][1] * w];
  /** 一段轨带。朝街的一边是 −w */
  const band = (a: number, b: number, w: number, hw: number, h: number, y0: number, y1: number, full: boolean, /** 只画朝街的一面 */ thin = false) => { const A = at(a, w - hw), B = at(b, w - hw), C = at(b, w + hw), D = at(a, w + hw), L = Math.hypot(B[0] - A[0], B[1] - A[1]), o = [-(c[a][0] + c[b][0]) / 2, 0, -(c[a][1] + c[b][1]) / 2], uv = [[0, 0], [L, 0], [L, 1], [0, 1]]; if (!thin) m.quad([[A[0], y0, A[1]], [B[0], y1, B[1]], [C[0], y1, C[1]], [D[0], y0, D[1]]], [0, 1, 0], uv); m.quad([[A[0], y0 - h, A[1]], [B[0], y1 - h, B[1]], [B[0], y1, B[1]], [A[0], y0, A[1]]], o, uv); if (full) m.quad([[A[0], y0 - h, A[1]], [B[0], y1 - h, B[1]], [C[0], y1 - h, C[1]], [D[0], y0 - h, D[1]]], [0, -1, 0], uv, .7); };
  /** 这一件里弯得厉害，不能两段并一段 */ const bent = Math.abs(c[0][0] * c[N][1] - c[0][1] * c[N][0]) > .3;
  // 同一种材质的一起画完，少换几千次
  const tones: [RGB, (f: number) => boolean][] = dead ? [[mx(INK.steel, MC.rust, .3), () => true]] : [[INK.white, f => f % 15 === 0], [INK.silver, f => f % 15 !== 0]];
  if (lod === 2) { /* 二百五十米以外：里外两根各画一条，四十米一段，不画挑臂 */ for (const [c0, on] of tones) { m.mat('plain', 'concrete', c0, { seed: li, wear, green: dead ? .25 : 0 }); for (let f = 1; f <= LANES; f++) if (on(f)) for (const w of [MID - NEAR, MID - FAR]) for (let k = 0; k < N; k += 2) { if (dead && hash(li * 90 + i0 + k, f, w > 0 ? 1 : 2) < .5) continue; const j = Math.min(N, k + 2); band(k, j, w, .34, .2, f * FH + lift[k], f * FH + lift[j], false, w > 0); } } return; }
  if (lod < 2) { for (const [c0, on] of tones) { m.mat('plain', 'concrete', dead ? c0 : mx(c0, INK.steel, .5), { seed: li, wear }); for (let f = 2; f <= LANES; f += 2) if (on(f) && !(dead && hash(li * 90 + i0, f, 3) < .55)) for (let k = 0; k < N; k += 2) band(k, Math.min(N, k + 2), 0, .8, .3, f * FH + lift[k], f * FH + lift[Math.min(N, k + 2)], false); } return; }
  for (const [c0, on] of tones) { m.mat('plain', 'concrete', c0, { seed: li, wear, green: dead ? .25 : 0 }); for (let f = 1; f <= LANES; f++) if (on(f)) { const y = f * FH; for (const w of [MID - NEAR, MID - FAR]) for (let k = 0, j = 0; k < N; k = j) { j = bent || dead ? k + 1 : Math.min(N, k + 2); let d0 = 0, d1 = 0; if (dead) { const h = hash(li * 90 + i0 + k, f, w > 0 ? 1 : 2); if (h < .45) continue; if (h < .53) d1 = -2 - 13 * hash(f, i0 + k); else if (h < .59) d0 = -2 - 13 * hash(f, i0 + k); } band(k, j, w, .3, .13, y + lift[k] + d0, y + lift[j] + d1, lod > 2 && !m.mid); } } }
  if (!dead) for (const [c0, a0, a1] of [[INK.amber, 15, 75], [INK.cool, 90, LANES]] as const) { m.mat('seam', 'concrete', c0, { lit: .7, soot: 1 }); for (let f = a0; f <= a1; f += 15) for (let k = 0; k < N; k++) { const w = MID - FAR, y = f * FH, a = at(k, w - .32), b = at(k + 1, w - .32); m.quad([[a[0], y + lift[k] - .3, a[1]], [b[0], y + lift[k + 1] - .3, b[1]], [b[0], y + lift[k + 1], b[1]], [a[0], y + lift[k], a[1]]], [-c[k][0], 0, -c[k][1]], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  // 挑臂：根部粗、外头细
  if (lod > 2 && !m.mid) { m.mat('plain', 'concrete', dead ? mx(INK.steel, MC.rust, .25) : INK.silver, { seed: li, wear }); for (let f = 1; f <= LANES; f++) for (let k = 0; k < N; k++) { if (dead && hash(li * 33 + i0 + k, f, 5) < .3) continue; const a = at(k, MID), b = at(k, MID - FAR - .4), z = f * FH + lift[k], t = [-c[k][1] * .09, c[k][0] * .09]; for (const e of [-1, 1]) m.quad([[a[0] + t[0] * e, z - 1.25, a[1] + t[1] * e], [b[0] + t[0] * e, z - .3, b[1] + t[1] * e], [b[0] + t[0] * e, z - .14, b[1] + t[1] * e], [a[0] + t[0] * e, z - .14, a[1] + t[1] * e]], [t[0] * e, 0, t[1] * e], [[0, 0], [7, 0], [7, 1], [0, 1]]); } }
}
