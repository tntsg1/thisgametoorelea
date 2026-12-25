// 薯条港的热带草木和海滩上的东西：棕榈、芭蕉、三角梅、茅草凉棚、遮阳伞、躺椅。
import { bushes } from '../../north/kit.ts';
import { tree } from '../../roads.ts';
import { HUE, MC, Pen, Site, T as TT, face, jig, lampBox, mix, mx, rng, type Mesh, type P, type RGB } from '../haiya1/lib.ts';

const TRUNK: RGB = mx(TT.old, MC.concrete, .35), FROND: RGB[] = [mx(MC.olive, MC.straw, .14, .95), mx(MC.olive, MC.straw, .26, 1), mx(MC.olive, MC.graphite, .12, .95)], THATCH: RGB = mx(MC.straw, MC.soil, .45, .82);
export const BLOOM: RGB[] = [mx(mx(MC.rust, MC.vaultBlue, .38), MC.ceramic, .22, 1.15), mx(MC.hazard, MC.ceramic, .3), mx(MC.rust, MC.ceramic, .16, 1.25)];
/** 棕榈。850 米外只有一根干和五片叶子 */
export function palm(p: Pen, H: number, seed: number): void {
  /* 种子当下标用，不能是负的 */ seed = Math.abs(seed); const m = p.f(), r = rng(seed * 61 + 7), lean = (.04 + r() * .2) * H, a = r() * 6.283, L0 = p.lod, far = L0 < 2, ex = Math.cos(a) * lean, ez = Math.sin(a) * lean, seg = L0 > 2 ? 7 : far ? 1 : 3, at = (u: number) => [ex * u ** 1.6, H * u, ez * u ** 1.6];
  m.mat('plain', 'bark', TRUNK, { seed, wear: .8 }); m.limb(Array.from({ length: seg + 1 }, (_, i) => at(i / seg)), Array.from({ length: seg + 1 }, (_, i) => mix(.22, .13, i / seg)), L0 > 2 ? 8 : 3); const [cx, cy, cz] = at(1), N = L0 > 2 ? 15 : far ? 5 : m.far ? 7 : 9, K = L0 > 2 ? 4 : far ? 1 : 2;
  for (let i = 0; i < N; i++) { const w = i / N * 6.283 + r() * .3, L = 2.7 + r() * 1.1, up = .75 - (i % 3) * .5 + r() * .2, C = Math.cos(w), S = Math.sin(w), c = jig(FROND[(i + seed) % 3], .9 + r() * .25), q = (u: number, e: number): number[] => { const d = L * u, h = up * d - .34 * d * d, b = (far ? .85 : .62) * Math.sin(Math.min(1, u * 1.15 + .06) * Math.PI) ** .7 + .05; return [cx + C * d - S * e * b, cy + h - Math.abs(e) * b * .42, cz + S * d + C * e * b]; };
    for (let k = 0; k < K; k++) { if (L0 < 3) { m.mat('plain', 'grass', c, { seed: seed + i, green: .5 }); for (const d of far || !k ? [1] : [1, -1]) face(m, [q(k / K, -1), q((k + 1) / K, -1), q((k + 1) / K, 1), q(k / K, 1)], [0, d, 0]); continue; } for (const e of [-1, 1]) for (const d of [1, -1]) { m.mat('plain', 'grass', jig(c, d > 0 ? 1 : .8), { seed: seed + i, green: .5 }); face(m, [q(k / K, 0), q((k + 1) / K, 0), q((k + 1) / K, e), q(k / K, e)], [0, d, 0]); } } }
  if (L0 > 2 && seed % 3) { m.mat('plain', 'bark', mx(MC.olive, TT.old, .5)); for (let i = 0; i < 4; i++) m.tube(cx + Math.cos(i * 1.6) * .28, cy - .4, cz + Math.sin(i * 1.6) * .28, .08, cy - .1, .13, 7); }
}
/** 芭蕉：一丛三四根，宽大的叶子往外翻 */
export function banana(p: Pen, seed: number): void {
  const m = p.f(), r = rng(seed * 43 + 3); if (m.far) { /* 250 米外：五片大叶子 */ for (let i = 0; i < 5; i++) { const a = i * 1.257 + r() * .6, C = Math.cos(a), S = Math.sin(a), H = 1.5 + r(), c = jig(mx(MC.olive, MC.straw, .2 + r() * .2), 1.02 + r() * .2); m.mat('plain', 'grass', c, { seed: seed + i, green: .4 }); for (const d of [1, -1]) face(m, [[C * .1 - S * .16, H * .4, S * .1 + C * .16], [C * .1 + S * .16, H * .4, S * .1 - C * .16], [C * .9 + S * .42, H + 1, S * .9 - C * .42], [C * .9 - S * .42, H + 1, S * .9 + C * .42]], [-C * d, d, -S * d]); } return; }
  const n = p.lod > 2 ? 3 + seed % 2 : 2, F = p.lod > 2 ? 7 : 5; for (let j = 0; j < n; j++) { const s = (r() - .5) * 1.5, t = (r() - .5) * 1.5, H = 1.7 + r() * 1.5; m.mat('plain', 'bark', mx(MC.olive, MC.straw, .5, .9), { seed, wear: .5 }); m.tube(s, -.2, t, .14, H, .08, p.lod > 2 ? 7 : 3, false);
    for (let i = 0; i < F; i++) { const w = i * 2.4 + r(), L = 1.7 + r() * .8, up = 1.15 - i * .16, C = Math.cos(w), S = Math.sin(w), c = jig(mx(MC.olive, MC.straw, .2 + r() * .2), 1.02 + r() * .2), q = (u: number, e: number): number[] => { const d = L * u, b = .36 * Math.sin(Math.min(1, u * .92 + .1) * Math.PI) ** .6; return [s + C * d - S * e * b, H + up * d - .42 * d * d - Math.abs(e) * .06, t + S * d + C * e * b]; }, K = p.lod > 2 ? 3 : 2; for (let k = 0; k < K; k++) for (const d of [1, -1]) { m.mat('plain', 'grass', jig(c, d > 0 ? 1 : .82), { seed: seed + i, green: .4 }); face(m, [q(k / K, -1), q((k + 1) / K, -1), q((k + 1) / K, 1), q(k / K, 1)], [0, d, 0]); } } }
}
/** 园子里的一样东西：[x, z, 哪一种, 种子]。0 棕榈，1 芭蕉，2 阔叶树，3 开花的灌木 */
export type Plant = [number, number, number, number];
/** 一块地的草木合成一件，近处才画 */
export function garden(e: Site['e'], at: Plant[], min = 2): void {
  if (!at.length) return; const cx = at.reduce((q, b) => q + b[0], 0) / at.length, cz = at.reduce((q, b) => q + b[1], 0) / at.length, R = Math.max(...at.map(b => Math.hypot(b[0] - cx, b[1] - cz))) + 6;
  e.items.push(new Bed(cx, cz, R, min, at)); }
/** 一块地的草木。几千块常驻，位置压成一串数字，省线程内存 */
class Bed { readonly small = true; private readonly q: Float32Array; constructor(readonly x: number, readonly z: number, readonly r: number, readonly min: number, at: Plant[]) { this.q = new Float32Array(at.flat()); }
  build(m: Mesh, _y: number, lod: number, gy: (x: number, z: number) => number, lf?: Mesh): void { const q = this.q; for (let i = 0; i < q.length; i += 4) { const x = q[i], z = q[i + 1], k = q[i + 2], sd = q[i + 3]; if (lod < 2 && sd & 1 || m.far && (sd >> 1) % 3 === 0) continue; const p = new Pen(m, lf, lod, gy, x, z, sd), h = (sd * 37 % 100) / 100; if (k === 0) palm(p, 7 + h * 5, sd); else if (k === 1) { if (lod > 1) banana(p, sd); } else if (k === 2) tree(m, lf, x, gy(x, z), z, 5 + h * 5, rng(sd), lod); else if (lod > 1) shrubby(p, sd); } }
}
/** 三角梅：一蓬绿叶外面开满花 */
function shrubby(p: Pen, sd: number): void { const m = p.f(), r = rng(sd * 7 + 1), c = BLOOM[sd % 3]; if (m.far) { for (const [R, y0, y1, q] of [[1.05, -.1, .95, jig(FROND[1], .9)], [.8, .7, 1.65, jig(c, .95)]] as [number, number, number, RGB][]) { m.mat('plain', 'grass', q, { seed: sd, green: .2 }); m.tube(0, y0, 0, R, y1, R * .55, 5); } return; } const n = p.lod > 2 ? 26 : 9; for (let i = 0; i < n; i++) { const a = r() * 6.283, v = r(), R = 1.15 * Math.sqrt(1 - v * v * .7), x = Math.cos(a) * R, y = .2 + v * 1.5, z = Math.sin(a) * R, k = p.lod > 2 ? .22 + r() * .16 : .42; m.mat('plain', 'grass', i % 5 < 3 ? jig(c, .85 + r() * .3) : jig(FROND[1], .9), { seed: i, green: .2 }); for (const g of [1, -1]) face(m, [[x - k, y, z - k * .4], [x, y + k * .7, z - k], [x + k, y + k * .2, z + k * .4], [x, y - k * .5, z + k]], [Math.cos(a) * g, .5 * g, Math.sin(a) * g]); } }
/** 茅草凉棚：六根木柱撑一顶四坡草顶。a、b 半长宽 */
export function hutRoof(p: Pen, a: number, b: number, seed: number, o: { lit?: number; h?: number } = {}): void {
  const m = p.f(), h = o.h ?? 2.5, A = a + .8, B = b + .8, top = h + Math.min(A, B) * .72, k = Math.max(0, A - B); m.mat('plain', 'bark', jig(TT.log, .95), { seed, wear: .8 }); for (const s of a > 3 ? [-a, 0, a] : [-a, a]) for (const t of [-b, b]) m.box(s, -.3, t, .09, h + .3, .09); m.mat('plain', 'grass', jig(THATCH, .9 + (seed % 5) * .05), { seed, wear: .9 });
  const R: number[][] = [[-k, top, 0], [k, top, 0]], q = [[-A, h, -B], [A, h, -B], [A, h, B], [-A, h, B]]; for (const g of [0, 1]) { const y = (v: number[]) => [v[0], v[1] - g * .16, v[2]], n = g ? -1 : 1; face(m, [q[0], q[1], R[1], R[0]].map(y), [0, n, -.4 * n]); face(m, [q[2], q[3], R[0], R[1]].map(y), [0, n, .4 * n]); face(m, [q[1], q[2], R[1]].map(y), [.4 * n, n, 0]); face(m, [q[3], q[0], R[0]].map(y), [-.4 * n, n, 0]); }
  if (p.lod > 2) { m.mat('plain', 'grass', jig(THATCH, .7), { seed: seed + 1, wear: 1 }); for (let i = 0; i < 24; i++) { const u = i / 24 * 4, e = Math.floor(u), f = u % 1, x = e % 2 ? (e === 1 ? A : -A) : (e === 0 ? mix(-A, A, f) : mix(A, -A, f)), z = e % 2 ? (e === 1 ? mix(-B, B, f) : mix(B, -B, f)) : (e === 0 ? -B : B), w = e % 2 ? [0, .22] : [.22, 0], N = e % 2 ? [e === 1 ? 1 : -1, 0, 0] : [0, 0, e ? 1 : -1]; for (const g of [1, -1]) face(m, [[x - w[0], h + .05, z - w[1]], [x + w[0], h + .05, z + w[1]], [x + w[0] * .6, h - .28, z + w[1] * .6], [x - w[0] * .6, h - .24, z - w[1] * .6]], N.map(v => v * g)); } }
  if (o.lit) lampBox(m, 0, h - .1, 0, .16, .16, o.lit);
}
const CLOTH: RGB[] = [mx(MC.rust, MC.ceramic, .18, 1.12), mx(MC.vaultBlue, MC.ceramic, .28), mx(MC.hazard, MC.ceramic, .28), HUE.white, mx(MC.olive, MC.ceramic, .45)];
/** 遮阳伞：八片布，两色相间 */
export function parasol(p: Pen, seed: number, R = 1.45, table = false): void {
  const m = p.f(), n = p.lod > 2 ? 8 : 5, c = CLOTH[seed % 5]; m.mat('metal', 'concrete', HUE.white, { wear: .3 }); m.box(0, -.1, 0, .03, 2.55, .03); for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283, P0 = [Math.cos(a) * R, 2.1, Math.sin(a) * R], P1 = [Math.cos(b) * R, 2.1, Math.sin(b) * R]; m.mat('plain', 'plaster', p.lod > 2 && i % 2 ? HUE.white : c, { seed, wear: .2 }); for (const g of [1, -1]) face(m, [P0, P1, [0, 2.62, 0]], [Math.cos((a + b) / 2) * .4 * g, g, Math.sin((a + b) / 2) * .4 * g]); }
  if (table && p.lod > 1 && !m.far) { m.mat('plain', 'bark', TT.plank, { wear: .4 }); m.box(0, .7, 0, .5, .75, .5, { bottom: true }); m.box(0, 0, 0, .06, .7, .06); if (p.lod > 2) for (let i = 0; i < 4; i++) { const a = i * 1.571 + .785, x = Math.cos(a) * .95, z = Math.sin(a) * .95; m.mat('plain', 'plaster', CLOTH[(seed + 3) % 5], { wear: .3 }); m.box(x, .4, z, .2, .46, .2, { bottom: true }); m.box(x + Math.cos(a) * .2, .46, z + Math.sin(a) * .2, .1, .85, .1); m.box(x, 0, z, .04, .4, .04); } }
}
/** 沙滩躺椅 */
export function lounger(p: Pen, seed: number): void { const m = p.f(); m.mat('plain', 'plaster', seed % 3 ? HUE.white : CLOTH[seed % 5], { seed, wear: .2 }); m.box(-.2, .26, 0, .62, .33, .32, { bottom: true }); face(m, [[.4, .33, -.32], [.4, .33, .32], [.95, .78, .32], [.95, .78, -.32]], [-.6, .8, 0]); face(m, [[.4, .3, -.32], [.4, .3, .32], [.95, .74, .32], [.95, .74, -.32]], [.6, -.8, 0]); if (p.lod > 2) { m.mat('plain', 'bark', TT.plank); for (const s of [-.7, .5]) for (const t of [-.27, .27]) m.box(s, -.05, t, .03, .27, .03); } }
export { bushes, CLOTH, FROND, THATCH, type Mesh, type P, type RGB };
