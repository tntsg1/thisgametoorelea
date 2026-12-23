// 西洲各场地共用的构件：板房排、灯塔、输电塔、围栏、车流、堆场。画笔和卡车、塔吊、岗亭等沿用北郊的构件库。单位米。
import { mix, noise2, rng } from '../../../../shared/noise.ts';
import type { RGB } from '../../city.ts';
import type { Item } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import { Pen, Site, T as K, container, crane, jig, lattice, trees, truck, walk, type Era } from '../../north/kit.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
export { K, MC, Pen, Site, container, crane, jig, lattice, mx, trees, truck, walk, type Era, type Item, type Mesh, type P, type RGB };

/** 联盟、企业的设备色 */
export const HUE = { union: mx(MC.vaultBlue, MC.alloy, .25, 1.1), white: mx(MC.ceramic, MC.concrete, .12), corp: mx(MC.ceramic, MC.alloy, .06, 1.03), corpDark: mx(MC.graphite, MC.alloy, .3), conc: mx(MC.concrete, MC.ceramic, .18), concOld: mx(MC.concrete, MC.canvas, .18, .96), steel: mx(MC.alloy, MC.graphite, .3), dark: mx(MC.graphite, MC.asphalt, .3, .9), rust: mx(MC.rust, MC.graphite, .25), zinc: mx(MC.alloy, MC.ceramic, .3), warn: mx(MC.hazard, MC.sand, .35, .95), glass: mx(MC.glass, MC.alloy, .12), foam: mx(MC.ceramic, MC.alloy, .1, 1.08), deep: mx(MC.glass, MC.alloy, .25, 1.1) } as const;
export const WARM: RGB = [1, .82, .56], COOL: RGB = [.86, .94, 1], AMBER: RGB = [1, .62, .27], /** 投光灯的正白光 */ DAYL: RGB = [.95, .975, 1];
/** 直接用绝对海拔登记构件 */
export const abs = (e: Era, x: number, z: number, r: number, min: number, f: (m: Mesh, lod: number, gy: (x: number, z: number) => number) => void, max?: number) => { e.items.push({ x, z, r, min, max, build(m, _y, lod, gy) { f(m, lod, gy); } }); };
/** 栏杆：沿局部 s 方向，柱距 2 米，两道横杆 */
export function rail(m: Mesh, s0: number, s1: number, y: number, t: number, lod: number, h = 1.1) { if (lod < 2) return; const n = Math.max(1, Math.round((s1 - s0) / (lod > 2 ? 2 : 6))); for (let i = 0; i <= n; i++) { const s = mix(s0, s1, i / n); m.bar([s, y, t], [s, y + h, t], .05); } for (const k of lod > 2 ? [.5, 1] : [1]) m.bar([s0, y + h * k, t], [s1, y + h * k, t], .05); }
/** 栏杆：沿局部 t 方向 */
export function railT(m: Mesh, t0: number, t1: number, y: number, s: number, lod: number, h = 1.1) { if (lod < 2) return; const n = Math.max(1, Math.round((t1 - t0) / (lod > 2 ? 2 : 6))); for (let i = 0; i <= n; i++) { const t = mix(t0, t1, i / n); m.bar([s, y, t], [s, y + h, t], .05); } for (const k of lod > 2 ? [.5, 1] : [1]) m.bar([s, y + h * k, t0], [s, y + h * k, t1], .05); }
/** 灯头：朝下的小灯箱，夜里亮 */
export const lampBox = (m: Mesh, s: number, y: number, t: number, a = .3, b = .14, lit = 1, c: RGB = WARM) => { m.mat(lit ? 'lamp' : 'plain', 'concrete', lit ? c : HUE.dark, { lit }); m.box(s, y, t, a, y + .1, b, { bottom: true }); };
/** 高杆灯：作业区照明，四到六个灯头朝下 */
/** 有人住的新楼：外墙磨损压低。窗户破不破由着色器按磨损度算，不压低的话新楼会有破玻璃 */
export const tidy = (e: Era, w = .1) => { for (const b of e.blds) if (b.keep >= 1 && !b.pre) b.wear = Math.min(b.wear, w + (b.seed & 7) * .002); };
/** 给刚登记的构件加一盏远处看得见的灯；近处由 lamp、glow 面片自己照亮周围（engine/lampmap.ts） */
export const lit = (S: Site, s: number, t: number, h: number, I: number) => { const q = S.w(s, t), i = S.e.items[S.e.items.length - 1]; (i.lamps ??= []).push(q[0], q[1], h, I, h * 2); };
/** 给刚登记的构件（最后一个参数里的 S.put）加一个远处的亮点：火堆、挂灯。h 是离当地地面的高度 */
export const shine = (S: Site, h: number, I: number, _put?: void) => { const i = S.e.items[S.e.items.length - 1]; (i.lamps ??= []).push(i.x, i.z, h, I, Math.max(2.4, h * 2)); };
export function floodMast(S: Site, s: number, t: number, h = 20, on = true, c: RGB = WARM) {
  S.put(s, t, 0, h * .3, 0, p => { const m = p.f(); m.mat('metal', 'concrete', HUE.zinc, { wear: .4 }); if (p.lod > 0) { m.tube(0, -.4, 0, .34, h, .14, p.lod > 2 ? 8 : 5, false); m.box(0, -.4, 0, .5, .35, .5); m.box(0, h - .25, 0, 1.5, h, .1, { bottom: true }); m.box(0, h - .25, 0, .1, h, 1.5, { bottom: true }); } const k = p.lod > 1 ? .34 : 1.1; m.mat(on ? 'lamp' : 'plain', 'concrete', on ? c : HUE.dark, { lit: 1 }); if (p.lod > 1) for (const [a, b] of [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]]) m.box(a, h - .5, b, k, h - .25, k * .7, { bottom: true }); else m.box(0, h - .7, 0, k, h, k, { bottom: true }); }); if (on) lit(S, s, t, h, h * h * .16);
}
/** 输电线：格构铁塔加三相双回下垂的导线。塔和它到下一座的导线是一个构件 */
export function powerLine(e: Era, pts: P[], h = 32, step = 330) {
  const at: P[] = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step)); for (let k = 0; k < n; k++) at.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); } at.push(pts[pts.length - 1]);
  const arms: [number, number][] = [[.66, 5.2], [.79, 6.4], [.92, 4.6]];
  at.forEach((p, i) => { const q = at[i + 1], o = at[i - 1] ?? p, w = q ?? p, dx = w[0] - o[0], dz = w[1] - o[1], l = Math.hypot(dx, dz) || 1, a = Math.atan2(dz, dx); void l;
    e.items.push({ x: (p[0] + w[0]) / 2, z: (p[1] + w[1]) / 2, r: Math.hypot(w[0] - p[0], w[1] - p[1]) / 2 + h * .35, min: 1, build(m, _y, lod, gy) { const y = gy(p[0], p[1]); m.frame(p[0], y, p[1], Math.cos(a), Math.sin(a)); m.mat('metal', 'concrete', HUE.zinc, { wear: .55, seed: i }); const th = lod > 1 ? .15 : .32;
      lattice(m, lod, [0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], h * .62, 3, 7, th, .85); lattice(m, lod, [0, h * .62, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], h * .38, .85, 7, th * .8, .3); if (lod > 1) { m.mat('plain', 'concrete_worn', HUE.concOld); for (const u of [-3, 3]) for (const v of [-3, 3]) m.box(u, -.8, v, .55, .35, .55); m.mat('metal', 'concrete', HUE.zinc, { wear: .55 }); }
      for (const [k, b] of arms) for (const s of [-1, 1]) { const Y = h * k; m.bar([-.5, Y, s * .4], [0, Y + .1, s * b], th * .7); m.bar([.5, Y, s * .4], [0, Y + .1, s * b], th * .7); m.bar([0, Y + 1.5, s * .3], [0, Y + .1, s * b], th * .7); }
      if (lod > 1) { m.mat('plain', 'concrete', mx(MC.rust, MC.glass, .4)); for (const [k, b] of arms) for (const s of [-1, 1]) m.tube(0, h * k - 1.9, s * b, .13, h * k, .13, 6); }
      if (!q || lod < 1) return; const y1 = gy(q[0], q[1]), nx = at[i + 2] ?? q, a1 = Math.atan2(nx[1] - p[1], nx[0] - p[0]); m.frame(0, 0, 0); m.mat('metal', 'concrete', mx(MC.alloy, MC.graphite, .6), { wear: .3 }); const N = lod > 1 ? 10 : 6, D = Math.hypot(q[0] - p[0], q[1] - p[1]), sag = D * D / 11000 + 1;
      for (const [k, b] of arms) for (const s of [-1, 1]) { let A: number[] | undefined; for (let j = 0; j <= N; j++) { const u = j / N, ax = p[0] - Math.sin(a) * s * b, az = p[1] + Math.cos(a) * s * b, bx = q[0] - Math.sin(a1) * s * b, bz = q[1] + Math.cos(a1) * s * b, B = [mix(ax, bx, u), mix(y + h * k, y1 + h * k, u) - 1.9 - sag * 4 * u * (1 - u), mix(az, bz, u)]; if (A) m.bar(A, B, lod > 1 ? .05 : .1); A = B; } } } }); });
}
/** 铁丝网围栏：水泥桩、三道横索和网面。gate(s) 为真的地方留口 */
export function mesh(e: Era, pts: P[], h = 2.4, o: { gate?: (x: number, z: number) => boolean; razor?: boolean; c?: RGB } = {}) {
  walk(pts, 3, () => 0); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 48)), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (let k = 0; k < n; k++) { const s0 = L * k / n, s1 = L * (k + 1) / n, x = a[0] + ux * (s0 + s1) / 2, z = a[1] + uz * (s0 + s1) / 2, l = s1 - s0;
    e.items.push({ x, z, r: l / 2 + 2, min: 2, build(m, y, lod, gy) { const N = Math.round(l / 3), H = (s: number) => gy(x + ux * s, z + uz * s) - y; m.frame(x, y, z, ux, uz); let p: number[] | undefined; for (let j = 0; j <= N; j++) { const s = -l / 2 + l * j / N, q = [s, H(s), 0]; if (o.gate?.(x + ux * s, z + uz * s)) { p = undefined; continue; } m.mat('plain', 'concrete_worn', o.c ?? HUE.concOld, { wear: .7 }); m.box(s, q[1] - .4, 0, .07, q[1] + h, .07); if (o.razor) m.bar([s, q[1] + h, 0], [s, q[1] + h + .45, -.35], .05); m.mat('metal', 'rust', HUE.steel, { wear: .6 }); if (p) { for (const v of lod > 2 ? [.12, .3, .5, .7, .88, 1] : [.4, .98]) m.bar([p[0], p[1] + h * v, 0], [q[0], q[1] + h * v, 0], .025); if (lod > 2) for (let c = 0; c < 6; c++) { const u = c / 6, v = (c + 1) / 6; m.bar([mix(p[0], q[0], u), p[1] + .1, 0], [mix(p[0], q[0], v), p[1] + h, 0], .012); } if (o.razor) for (const v of [.15, .45]) m.bar([p[0], p[1] + h + v, -.35 * v / .45], [q[0], q[1] + h + v, -.35 * v / .45], .03); } p = q; } } }); } }
}
/** 停着或行驶的卡车：沿折线每隔 step 米一辆，靠右 off 米 */
export function convoy(e: Era, pts: P[], step: number, off: number, seed: number, o: { c?: RGB; lights?: boolean; load?: 'canvas' | 'crates' | 'armor' | 'none' } = {}) { const r = rng(seed); walk(pts, step, (x, z, a, i) => { const k = (r() - .5) * step * .5, lane = r() < .5 ? 1 : -1, X = x + Math.cos(a) * k - Math.sin(a) * off * lane, Z = z + Math.sin(a) * k + Math.cos(a) * off * lane, dir = a + (lane > 0 ? 0 : Math.PI), S = new Site(e, [X, Z], dir), ld = o.load ?? (['canvas', 'crates', 'none', 'canvas'] as const)[Math.floor(r() * 4)]; S.put(0, 0, 0, 6, 2, p => truck(p, { c: o.c ?? [K.olive, HUE.union, K.khaki, HUE.white][i % 4], load: ld, seed: seed + i, lights: o.lights })); }, step * r()); }
/** 集装箱式应急房：一排 n 间，每间约二十平、层高三米出头（335）。fl 层；done 小于 1 时后面几间还在拼装 */
export function prefab(S: Site, s: number, t: number, da: number, n: number, o: { fl?: number; c?: RGB; done?: number; seed?: number; lit?: number } = {}) {
  const w = 6.1, d = 1.65, bay = 3.3, L = n * bay / 2, fl = o.fl ?? 1, H = 3.05, c = o.c ?? HUE.white, sd = o.seed ?? 1; void d;
  S.put(s, t, da, L + 3, 0, p => { const m = p.f(), r = rng(sd * 31 + 7), D = w / 2, k = Math.max(1, Math.round(n * (o.done ?? 1))), e = -L + k * bay; m.aoLo = .75;
    m.mat('plain', 'concrete_worn', HUE.concOld, { wear: .5 }); m.box(0, -.6, 0, L + .3, .18, D + .9); if (p.lod < 1) { m.mat('shack', 'corrugated', c, { seed: sd, wear: .2, lit: o.lit ?? .7 }); m.box((e - L) / 2, .18, 0, (e + L) / 2, .18 + H * fl, D); return; }
    for (let f = 0; f < fl; f++) { const y = .18 + f * H; for (let i = 0; i < k; i++) { const a = -L + (i + .5) * bay, q = jig(c, .94 + r() * .1), lit = r() < (o.lit ?? .7); m.mat('plain', 'corrugated', q, { seed: sd + i, wear: .2 }); m.box(a, y + .12, 0, bay / 2 - .02, y + H - .12, D - .03, { top: f === fl - 1 }); if (p.lod < 2) continue; m.mat('metal', 'concrete', HUE.union, { wear: .3, seed: sd }); for (const g of [-1, 1]) for (const h of [-1, 1]) m.box(a + g * (bay / 2 - .08), y, h * (D - .07), .08, y + H, .08); for (const h of [-1, 1]) { m.box(a, y, h * (D - .06), bay / 2, y + .14, .07); m.box(a, y + H - .14, h * (D - .06), bay / 2, y + H, .07); }
        m.mat('plain', 'concrete', mx(HUE.union, HUE.white, .3), { wear: .35 }); m.box(a - .75, y + .16, -D - .005, .43, y + 2.15, .03); m.mat(lit ? 'lamp' : 'plain', 'concrete', lit ? WARM : HUE.glass, { lit: .42 }); m.box(a + .72, y + 1.1, -D - .005, .5, y + 2.05, .02); m.box(a, y + 1.2, D + .005, .55, y + 2.05, .02); if (p.lod > 2) { m.mat('plain', 'concrete', HUE.white); m.box(a + .72, y + 1.02, -D - .03, .56, y + 1.09, .05); m.box(a + .72, y + 2.06, -D - .03, .56, y + 2.12, .05); m.bar([a + .72, y + 1.1, -D - .04], [a + .72, y + 2.05, -D - .04], .05); m.mat('metal', 'concrete', HUE.steel); m.box(a - .42, y + 1.05, -D - .05, .02, y + 1.2, .03); if (r() < .55) { m.mat('plain', 'concrete', HUE.white, { wear: .4 }); m.box(a + .2, y + .3, D + .22, .38, y + .85, .16); m.mat('plain', 'concrete', HUE.dark); m.box(a + .2, y + .36, D + .39, .24, y + .8, .01); } } }
      if (fl > 1 && p.lod > 1 && f > 0) { m.mat('metal', 'rust', HUE.steel, { wear: .5 }); m.box((e - L) / 2, y - .08, -D - .62, (e + L) / 2, y, .6, { bottom: true }); rail(m, -L, e, y, -D - 1.18, p.lod); } }
    const top = .18 + H * fl; m.mat('plain', 'corrugated', mx(c, HUE.union, .35), { seed: sd, wear: .3 }); if (p.lod > 1) { m.box((e - L) / 2, top, 0, (e + L) / 2 + .15, top + .1, D + .28, { bottom: true }); if (p.lod > 2) { m.mat('metal', 'concrete', HUE.steel); for (let i = 1; i < k; i += 4) m.tube(-L + i * bay, top + .1, 1.2, .09, top + .8, .09, 6); } }
    if (fl > 1 && p.lod > 1) { m.mat('metal', 'rust', HUE.steel, { wear: .5 }); for (let f = 0; f < fl - 1; f++) for (let i = 0; i < 12; i++) m.box(e + .5 + i * .27, .18 + f * H + (i + 1) * H / 12 - .04, -D - .6, .14, .18 + f * H + (i + 1) * H / 12, .55, { bottom: true }); }
    if (k < n && p.lod > 1) { m.mat('metal', 'concrete', HUE.union, { wear: .3 }); for (let i = k; i < Math.min(n, k + 3); i++) { const a = -L + (i + .5) * bay; for (const g of [-1, 1]) for (const h of [-1, 1]) m.bar([a + g * (bay / 2 - .08), .18, h * (D - .07)], [a + g * (bay / 2 - .08), .18 + H, h * (D - .07)], .12); if (i < k + 2) for (const h of [-1, 1]) m.bar([a - bay / 2, .18 + H, h * (D - .07)], [a + bay / 2, .18 + H, h * (D - .07)], .12); } }
    if (p.lod > 1) for (let i = 2; i < k; i += 6) lampBox(m, -L + i * bay, 2.75, -D - .25, .16, .12, 1); });
}
/** 物料堆场：托盘、钢管、箱子 */
export function stacks(S: Site, s: number, t: number, a: number, b: number, seed: number, n = 14) { S.put(s, t, 0, Math.hypot(a, b), 2, p => { const r = rng(seed), m = p.f(); for (let i = 0; i < n; i++) { const x = (r() * 2 - 1) * a, z = (r() * 2 - 1) * b, k = r(), y = p.h(x, z); if (k < .4) { m.mat('plain', 'bark', K.plank, { seed: i, wear: .8 }); m.box(x, y, z, .6, y + .14, .5); m.mat('plain', 'concrete', [HUE.concOld, K.tarp, HUE.white, K.bag][i % 4], { seed: i, wear: .5 }); m.box(x, y + .14, z, .55, y + .5 + r() * .9, .46); } else if (k < .7) { m.mat('metal', 'rust', i % 2 ? HUE.rust : HUE.steel, { seed: i, wear: .8 }); for (let j = 0; j < 9; j++) { const u = j % 5 - (j > 4 ? 1.5 : 2), v = j > 4 ? .3 : .12; m.limb([[x - 3, y + v, z + u * .24], [x + 3, y + v, z + u * .24]], [.11, .11], p.lod > 2 ? 7 : 4, true); } } else { m.mat('plain', 'corrugated', jig(i % 2 ? HUE.union : K.olive, .9 + r() * .2), { seed: i, wear: .6 }); m.box(x, y, z, 1 + r() * .6, y + 1 + r(), .8); } } }); }
export { mix, noise2, rng };
/** 地上的油漆线、板缝：按格子合成贴地薄面。涂进地面（area）的话颜色按网格插值，窄线会成楔形、看着发糊。follow：跟着坡面起伏，每 8 米取一次高 */
export class Marks {
  private q = new Map<RGB, P[][]>(); private L: number;
  /** skip：不画线的地方，比如花坛 */ constructor(private follow = false, private skip?: (s: number, t: number) => boolean) { this.L = follow ? 8 : 160; }
  quad(c: RGB, ...p: P[]) { if (this.skip?.((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2)) return; const a = this.q.get(c); if (a) a.push(p); else this.q.set(c, [p]); }
  /** 局部坐标的矩形，四个数一个 */
  add(c: RGB, ...r: number[]) { const L = this.L; for (let k = 0; k < r.length; k += 4) { const s0 = Math.min(r[k], r[k + 2]), s1 = Math.max(r[k], r[k + 2]), t0 = Math.min(r[k + 1], r[k + 3]), t1 = Math.max(r[k + 1], r[k + 3]); for (let i = Math.floor(s0 / L); i * L < s1; i++) for (let j = Math.floor(t0 / L); j * L < t1; j++) { const a = Math.max(s0, i * L), b = Math.max(t0, j * L), u = Math.min(s1, i * L + L), v = Math.min(t1, j * L + L); this.quad(c, [a, b], [a, v], [u, v], [u, b]); } } }
  /** 折线，w 是线宽 */
  path(c: RGB, p: P[], w: number) { for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z), n = Math.max(1, Math.ceil(l / this.L)), u = z / l * w / 2, v = -x / l * w / 2; for (let k = 0; k < n; k++) { const s = a[0] + x * k / n, t = a[1] + z * k / n, e = a[0] + x * (k + 1) / n, f = a[1] + z * (k + 1) / n; this.quad(c, [s - u, t - v], [e - u, f - v], [e + u, f + v], [s + u, t + v]); } } }
  /** fine：只在近处画的细线（分缝） */
  put(S: Site, fine?: RGB, cell = 160) {
    const by = new Map<string, { i: number; j: number; v: Map<RGB, P[][]> }>();
    for (const [c, r] of this.q) for (const p of r) { const i = Math.floor((p[0][0] + p[2][0]) / 2 / cell), j = Math.floor((p[0][1] + p[2][1]) / 2 / cell), id = i + ',' + j; let e = by.get(id); if (!e) by.set(id, e = { i, j, v: new Map() }); const a = e.v.get(c); if (a) a.push(p); else e.v.set(c, [p]); }
    for (const { i, j, v } of by.values()) { const s = (i + .5) * cell, t = (j + .5) * cell; S.put(s, t, 0, cell * .72, 0, p => { const m = p.f(), h = this.follow ? (x: number, z: number) => p.h(x, z) : () => 0; let y = this.follow ? p.lod > 1 ? .045 : p.lod ? .1 : .25 : p.lod > 1 ? .03 : p.lod ? .07 : .16; for (const [c, r] of v) { y += .006; if (c === fine && p.lod < 1) continue; m.mat('plain', 'concrete', c, { wear: .3 }); for (const q of r) m.poly(q.map(([a, b]) => [a - s, h(a - s, b - t) + y, b - t]), [0, 1, 0]); } }); }
  }
}
/** 七段数字，贴在地面上。u 是字的大小（半宽约 0.9u，半高 1.7u），x、z 是第一个字的中心 */
const SEG = [0b1110111, 0b0100100, 0b1011101, 0b1101101, 0b0101110, 0b1101011, 0b1111011, 0b0100101, 0b1111111, 0b1101111];
export function numerals(m: Mesh, text: string, x: number, z: number, u: number, y: number) { const a = .9 * u, c = 1.7 * u, k = .26 * u, g = [[-a, -c - k, a, -c + k], [-a - k, -c, -a + k, 0], [a - k, -c, a + k, 0], [-a, -k, a, k], [-a - k, 0, -a + k, c], [a - k, 0, a + k, c], [-a, c - k, a, c + k]]; [...text].forEach((d, q) => { const o = x + q * 2.9 * u; g.forEach((v, i) => { if (SEG[+d] >> i & 1) m.poly([[o + v[0], y, z + v[1]], [o + v[0], y, z + v[3]], [o + v[2], y, z + v[3]], [o + v[2], y, z + v[1]]], [0, 1, 0]); }); }); }
