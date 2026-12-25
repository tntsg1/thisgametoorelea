// 太空电梯的巨塔：一座竖起来的“舰体”。内侧是平整的峭壁，贴着四道牵引轨；外侧像船底，两头收成刃口；中段挂着舰桥一样的控制层。
// 局部坐标：s 沿刃口方向（平台的长边），t 朝外，y 从平台面算起。塔身往内倾，两座合起来是“八”字。
import { mix, rng } from '../../../../shared/noise.ts';
import { crane, face } from '../../north/kit.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';
import type { RGB } from '../../city.ts';
import type { P } from '../../poly.ts';
import type { Pen } from '../haiya1/lib.ts';
import { TH, TX } from './plan.ts';

/** 高度比例、刃口半长、外侧半厚、内侧半厚 */
const FORM: [number, number, number, number][] = [[-.02, 322, 150, 92], [.018, 318, 146, 90], [.05, 262, 104, 80], [.3, 238, 88, 70], [.345, 262, 112, 74], [.5, 244, 100, 66], [.545, 204, 72, 56], [.78, 178, 56, 44], [.9, 150, 40, 34], [1, 84, 14, 12]];
/** 每升高一米往里靠多少 */ const LEAN = .176;
interface Ring { y: number; p: P[] }
const RINGS: Ring[] = FORM.map(([k, a, o, i]) => { const y = k * TH, c = -LEAN * Math.max(0, y), e = c + (o - i) * .3; return { y, p: [[a, e], [a * .62, c + o], [-a * .62, c + o], [-a, e], [-a * .74, c - i], [a * .74, c - i]] as P[] }; });
/** 塔顶内侧离中线多远：升降舱从这里穿过去 */ export const GAP = TX + RINGS[RINGS.length - 1].p[4][1];
const segOf = (y: number): number => { let k = 0; while (k < RINGS.length - 2 && RINGS[k + 1].y <= y) k++; return k; };
const NORMAL = RINGS.slice(1).map((q, k) => q.p.map((_, f) => { const g = (f + 1) % 6, a = RINGS[k].p[f], b = RINGS[k].p[g], c = q.p[f], d = q.p[g], ex = b[0] - a[0] + d[0] - c[0], ez = b[1] - a[1] + d[1] - c[1], l = Math.hypot(ex, ez), nx = -ez / l, nz = ex / l, ux = (c[0] + d[0] - a[0] - b[0]) / 2, uz = (c[1] + d[1] - a[1] - b[1]) / 2, h = q.y - RINGS[k].y; let v = [nx, 0, nz]; const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + LEAN * Math.max(0, RINGS[k].y)]; if (v[0] * mid[0] + v[2] * mid[1] < 0) v = [-nx, 0, -nz]; const s = -(v[0] * ux + v[2] * uz) / h, n = Math.hypot(1, s); return [v[0] / n, s / n, v[2] / n]; }));
/** 第 f 面上的一点：u 从 −1 到 1，y 是高度，d 离壳多远 */
export function on(f: number, u: number, y: number, d: number): number[] { const k = segOf(y), A = RINGS[k], B = RINGS[k + 1], t = (y - A.y) / (B.y - A.y), g = (f + 1) % 6, v = (u + 1) / 2, n = NORMAL[k][f], q = (i: 0 | 1) => mix(mix(A.p[f][i], A.p[g][i], v), mix(B.p[f][i], B.p[g][i], v), t); return [q(0) + n[0] * d, y + n[1] * d, q(1) + n[2] * d]; }
export const span = (f: number, y: number): number => { const a = on(f, -1, y, 0), b = on(f, 1, y, 0); return Math.hypot(a[0] - b[0], a[2] - b[2]); };

/** 贴在壳上的一块板：遇到轮廓转折就分成几片。bev 是四边斜角的宽 */
function plate(m: Mesh, f: number, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, bev = 0): void {
  const cuts = [y0, ...RINGS.map(q => q.y).filter(y => y > y0 + 1 && y < y1 - 1), y1]; for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i], b = cuts[i + 1] - .01, w = span(f, (a + b) / 2) / 2, e = Math.min(bev / w, (u1 - u0) * .3), lo = i ? 0 : Math.min(bev, (b - a) * .3), hi = i + 2 < cuts.length ? 0 : Math.min(bev, (b - a) * .3), n = NORMAL[segOf((a + b) / 2)][f];
    const O = [on(f, u0, a, d0), on(f, u1, a, d0), on(f, u1, b, d0), on(f, u0, b, d0)], Q = [on(f, u0 + e, a + lo, d1), on(f, u1 - e, a + lo, d1), on(f, u1 - e, b - hi, d1), on(f, u0 + e, b - hi, d1)]; face(m, Q, n);
    const tx = Q[1][0] - Q[0][0], tz = Q[1][2] - Q[0][2], l = Math.hypot(tx, tz) || 1, side = (z: number) => [n[0] * .5 + tx / l * z, n[1] * .5, n[2] * .5 + tz / l * z]; if (!i) face(m, [O[0], O[1], Q[1], Q[0]], [n[0] * .4, -1, n[2] * .4]); if (i + 2 === cuts.length) face(m, [O[3], O[2], Q[2], Q[3]], [n[0] * .4, 1, n[2] * .4]);
    face(m, [O[0], Q[0], Q[3], O[3]], side(-1)); face(m, [O[1], Q[1], Q[2], O[2]], side(1));
  }
}
/** 在壳上立一个小坐标系：x 顺着面、y 往上、z 朝外 */
function seat(m: Mesh, p: Pen, f: number, u: number, y: number, d = 0): void {
  const c = Math.cos(p.a), s = Math.sin(p.a), W = (v: number[]) => [c * v[0] - s * v[2], v[1], s * v[0] + c * v[2]], q = W(on(f, u, y, d)), n = NORMAL[segOf(y)][f], h = Math.hypot(n[0], n[2]), z = [n[0] / h, n[2] / h]; m.axes([p.x + q[0], p.y + q[1], p.z + q[2]], W([z[1], 0, -z[0]]), [0, 1, 0], W([z[0], 0, z[1]]));
}

/** 陶钢：灰白、哑光 */
const STEEL = mx(MC.ceramic, MC.alloy, .42, .92), HUL: RGB[] = [STEEL, mx(MC.ceramic, MC.alloy, .55, .86), mx(MC.ceramic, MC.alloy, .3, .96), mx(MC.alloy, MC.graphite, .12, .9)], DARK = mx(MC.graphite, MC.alloy, .3, .62), DEEP = mx(MC.graphite, MC.asphalt, .5, .42), COOL: RGB = [.72, .88, 1], WARM: RGB = [1, .83, .58], RED: RGB = [1, .2, .12];

/** done 是盖到几成；live 是牵引轨通没通电 */
export function blade(p: Pen, seed: number, done: number, live: boolean): void {
  const m = p.f(), lod = p.lod, top = TH * done, whole = done >= 1, st = (c: RGB, i = 0, wear = .2) => m.mat('armor', 'concrete_panel', c, { seed: seed * 17 + i & 255, wear, soot: .06 }); m.aoLo = .6;
  // 内层壳体：深灰，露在装甲板的缝里
  st(DARK, 1, .4); for (let k = 0; k + 1 < RINGS.length; k++) { const a = RINGS[k], b = RINGS[k + 1]; if (a.y >= top) break; const y1 = Math.min(top, b.y), t = (y1 - a.y) / (b.y - a.y); m.loft(a.p, a.p.map((v, i) => [mix(v[0], b.p[i][0], t), mix(v[1], b.p[i][1], t)] as P), a.y, y1, { v0: a.y, ao0: .7, ao1: .7, flat: true }); if (y1 >= top - .1) m.cap(a.p.map((v, i) => [mix(v[0], b.p[i][0], t), mix(v[1], b.p[i][1], t)] as P), y1); }
  // 外侧三面和内侧两个斜面：长短不一的装甲板
  for (const f of [0, 1, 2, 3, 5]) { const r = rng(seed * 131 + f * 17), n = f === 1 ? 6 : 2; for (let c = 0; c < n; c++) {
    let y = 34 + r() * 30; while (y < top - 24) { const big = r(), h = Math.min(top - 6 - y, big < .35 ? 150 + r() * 120 : big < .8 ? 70 + r() * 80 : 34 + r() * 26), w = span(f, y + h / 2), u0 = -1 + 2 * c / n + 6 / w, u1 = -1 + 2 * (c + 1) / n - 6 / w, d = 4 + r() * 6, tone = Math.floor(r() * 4), bay = r() < .16 && h > 60, z = rng(f * 7919 + c * 613 + Math.round(y) * 7 + seed);
      if (bay && lod > 0) { /* 检修口：四条边框，里面是几层亮着灯的平台 */ st(HUL[tone], c); const e = 9 / w; plate(m, f, u0, u1, y, y + 9, 0, d + 3, 2); plate(m, f, u0, u1, y + h - 9, y + h, 0, d + 3, 2); plate(m, f, u0, u0 + e, y + 9, y + h - 9, 0, d + 3, 1.5); plate(m, f, u1 - e, u1, y + 9, y + h - 9, 0, d + 3, 1.5); for (let v = y + 15; v < y + h - 14; v += lod > 1 ? 11 : 24) { m.mat('metal', 'concrete', HUL[3], { wear: .3 }); plate(m, f, u0 + e, u1 - e, v, v + 1.4, 0, 3.4); if (lod > 1 && whole) { m.mat('seam', 'concrete', WARM, { lit: .5, soot: .5 }); plate(m, f, u0 + e * 1.5, u1 - e * 1.5, v + 5.6, v + 6.5, 0, .5); } } }
      else { st(HUL[tone], c + tone); plate(m, f, u0, u1, y, y + h, 0, d, 5); if (lod > 1) { const k = h > 130 ? 3 : h > 70 ? 2 : 1, W = u1 - u0; for (let i = 0; i < k; i++) { if (z() < .35) continue; const a = y + h * (i + .16) / k, b = y + h * (i + .56 + z() * .28) / k, q = z(); st(HUL[(tone + 1 + i) % 4], i + 40); plate(m, f, u0 + W * (.1 + q * .3), u0 + W * (.5 + q * .4), a, b, d, d + 1.8, 1.4); }
        if (whole && z() < .6) { /* 舷窗：一两排 */ m.mat('seam', 'concrete', z() < .7 ? WARM : COOL, { lit: .5, soot: .8 }); const v = y + h * (.3 + z() * .5), g = 5.2 / w, N = Math.min(26, Math.floor(W * w * .7 / 5.2)); for (let i = 0; i < N; i++) if (z() < .7) plate(m, f, u0 + W * .15 + i * g, u0 + W * .15 + i * g + 1.5 / w * 2, v, v + 1.7, d, d + .25); } } }
      y += h + 5 + r() * 5; } } }
  // 两道刃口：窄长的护板，一截一截错开
  for (const [f, u] of [[0, -1], [5, 1], [2, 1], [3, -1]] as const) { const r = rng(seed * 7 + f), q = u < 0 ? [-1, -.62] : [.62, 1]; let y = 20; while (y < top - 20) { const h = Math.min(top - 8 - y, 90 + r() * 130); st(HUL[r() < .5 ? 0 : 2], f, .12); plate(m, f, q[0], q[1], y, y + h, 0, 11, 4); y += h + 6; } }
  // 内侧峭壁：横肋、竖向管槽、四道牵引轨
  { const f = 4, N = 4, rails = Array.from({ length: N }, (_, i) => -.78 + 1.56 * i / (N - 1)); let i = 0; for (let y = 40; y < top - 30; y += lod > 0 ? 46 : 92, i++) { for (let k = 0; k <= N; k++) { st(HUL[(i + k) % 3], i); const a = k ? rails[k - 1] + .075 : -.985, b = k < N ? rails[k] - .075 : .985; plate(m, f, a, b, y, y + (lod > 0 ? 40 : 82), 0, 5 + (i * 3 + k) % 4 * 1.1, 3); if (lod > 1 && (i + k) % 3 === 0) { m.mat('metal', 'concrete', HUL[3], { wear: .3, seed: i }); plate(m, f, mix(a, b, .18), mix(a, b, .82), y + 9, y + 27, 6, 10, 2); if (whole) { m.mat('seam', 'concrete', COOL, { lit: .4, soot: .7 }); plate(m, f, mix(a, b, .24), mix(a, b, .76), y + 17, y + 18.6, 10, 10.3); } } } }
    for (const u of rails) { m.mat('metal', 'concrete', DEEP, { wear: .25, seed: 9 }); const w = (y: number, k: number) => k / span(f, y) * 2, H = top - 26; for (const [e, d] of [[-7.4, 9], [7.4, 9]]) for (let y = 24; y < H; y += 150) { const y1 = Math.min(H, y + 150), c = w((y + y1) / 2, 1); plate(m, f, u + (e - 1.5) * c, u + (e + 1.5) * c, y, y1, 0, d + 5, 1); }
      if (live) m.mat('seam', 'concrete', COOL, { lit: .75 }); else m.mat('metal', 'concrete', DEEP, { wear: .4 }); for (let y = 30; y < H; y += lod > 0 ? 23 : 92) { const c = w(y, 1), h = lod > 0 ? 12 : 60; plate(m, f, u - 2.6 * c, u + 2.6 * c, y, Math.min(H, y + h), 0, 11.5); } } }
  // 指挥层：外侧中段挑出来的一排舰桥
  if (done > .5) for (const [u, y, a, h] of [[-.42, 548, 40, 74], [.34, 604, 52, 58], [.02, 690, 30, 44]] as const) { if (y + h > top) continue; seat(m, p, 1, u, y, 0); st(HUL[2], 3, .1); const lo: P[] = [[-a, 0], [a, 0], [a * .86, 34], [-a * .86, 34]], hi: P[] = [[-a * .9, 0], [a * .9, 0], [a * .7, 26], [-a * .7, 26]]; m.loft(lo.map(q => [q[0] * .6, q[1] * .3] as P), lo, -26, 0, { flat: true }); m.loft(lo, hi, 0, h, { flat: true }); m.cap(hi, h); if (lod < 1) continue;
    for (let v = 9; v < h - 5; v += 9) { const k = v / h, F = (q: number): P[] => lo.map((c, i) => [mix(c[0], hi[i][0], q) * 1.004, mix(c[1], hi[i][1], q) + .3] as P); m.mat(whole ? 'seam' : 'plain', 'concrete', whole ? WARM : DEEP, { lit: .42, soot: .6 }); m.loft(F(k), F(k + 2.6 / h), v, v + 2.6, { flat: true }); } if (lod > 1) { m.mat('metal', 'concrete', HUL[0], { wear: .2 }); m.tube(a * .3, h, 12, 1, h + 30, .3, 8); m.tube(-a * .3, h, 14, 4.4, h + 6, 4, 14); m.limb([[-a * .3, h + 6, 14], [-a * .3, h + 9.6, 14], [-a * .3, h + 11.4, 14]], [4.4, 3, .1], 14); } p.f(); }
  p.f(); // 塔脚：三道扶壁和一圈亮着的门洞
  { for (const s of [-1, 0, 1]) { const w = 30, x = s * 128, z0 = 104, z1 = 214 - Math.abs(s) * 26; st(HUL[1], s + 5, .3); const A: number[][] = [[x - w, -6, z0], [x - w, -6, z1], [x - w * .55, 26, z1 - 16], [x - w * .3, 210, z0 - 34]], B = A.map((q, i) => [2 * x - q[0], q[1], q[2]]); if (done < .14) for (const q of [A, B]) q[3][1] = 120; face(m, A, [-1, .1, .1]); face(m, B, [1, .1, .1]); face(m, [A[1], B[1], B[2], A[2]], [0, .1, 1]); face(m, [A[2], B[2], B[3], A[3]], [0, .5, 1]); }
    if (lod > 0) for (const s of [-64, 64]) { const Z = 150; m.mat('metal', 'concrete', HUL[3], { wear: .3 }); m.box(s, -2, Z - 4, 24, 25, 8); m.mat('plain', 'concrete', DEEP, { wear: .3 }); m.box(s, 0, Z + 4.1, 19, 20, .2); if (whole) { m.mat('glow', 'concrete', COOL, { lit: .5 }); m.box(s, 20.4, Z + 4.4, 19, 21.4, .3, { bottom: true }); } m.mat('metal', 'concrete', MC.hazard, { wear: .5 }); for (const k of [-20.4, 20.4]) m.box(s + k, 0, Z + 4.4, .8, 20, .3); } }
  if (whole) { /* 塔尖：避雷针、红色航标灯 */ const t = on(1, 0, TH, 0); m.mat('metal', 'concrete', HUL[2], { wear: .15 }); for (const [s, h] of [[-52, 46], [0, 84], [52, 38]]) m.limb([[s, TH - 14, t[2] - 14], [s, TH + h, t[2] - 14]], [2.6, .4], lod > 1 ? 10 : 5); m.mat('glow', 'concrete', RED, { lit: .9 }); m.box(0, TH + 84, t[2] - 14, lod > 1 ? 1.2 : 4, TH + (lod > 1 ? 86 : 91), lod > 1 ? 1.2 : 4, { bottom: true }); for (const f of [0, 2]) for (const k of [.33, .55, .78, .95]) plate(m, f, f ? .7 : -.94, f ? .94 : -.7, TH * k, TH * k + (lod > 1 ? 3 : 8), 11, 12.4); }
  else { /* 没封顶：外露的骨架、脚手平台、塔吊 */ const W = (u: number, v: number): number[] => { const a = on(1, u, top - 2, 0), b = on(4, -u, top - 2, 0); return [mix(a[0], b[0], v), top, mix(a[2], b[2], v)]; }; m.mat('metal', 'rust', mx(MC.rust, MC.graphite, .35, .9), { wear: .7, seed }); const nx = lod > 0 ? 8 : 4, nh = 3, H = 26; for (let i = 0; i <= nx; i++) for (const v of [.06, .5, .94]) { const a = W(-1 + 2 * i / nx, v); m.bar(a, [a[0], top + H * nh, a[2] - LEAN * H * nh], lod > 1 ? 2.2 : 3.4); if (lod > 0 && i < nx) { const b = W(-1 + 2 * (i + 1) / nx, v); for (let h = 1; h <= nh; h++) { const y = top + H * h, d = -LEAN * H * h; m.bar([a[0], y, a[2] + d], [b[0], y, b[2] + d], 1.4); if (lod > 1) m.bar([a[0], y - H, a[2] + d + LEAN * H], [b[0], y, b[2] + d], .7); } } }
    for (const s of [-.6, .1, .7]) { const q = W(s, .5); crane(p.at(q[0], q[2], 0, true, top + 2), 118, 78, s * 4 + seed, 30 + seed); } }
}
