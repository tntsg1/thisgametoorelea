// 云上市手工地点共用的构件：建场地的入口、任意朝向的画笔、钢箱梁、拉索、断索、断口、菌毯、草木。单位米。
import { hash3, noise2, rng } from '../../../../shared/noise.ts';
import type { RGB } from '../../city.ts';
import { place, type Era, type Place } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import { K, MC, Pen, Site, abs, jig, mx } from '../xizhou/lib.ts';
import type { P } from '../../poly.ts';
import { car, shrub, tree } from '../../roads.ts';
import { mat as fungus, fruit } from '../../ruins/bits.ts';
import { yard } from '../../out/ground.ts';
import { SPOTS } from './plan.ts';
export { hash3, noise2, rng, K, MC, Pen, Site, abs, jig, mx, car, shrub, tree, fungus, fruit, type Era, type Place, type Mesh, type P, type RGB };

/** 建一处手工地点：画笔的原点和朝向取自 plan.ts 的 SPOTS */
export const spotOf = (id: string) => SPOTS.find(s => s.id === id)!;
export const make = (id: string, at: number[], f: (S: Site, ch: number, e: Era) => void): Place => { const q = spotOf(id); return place('ys:' + id, q.p, at, (ch, e) => f(new Site(e, [q.x, q.z], q.r), ch, e)); };

/** 荒了的大院子：铺装从中间往外碎，边缘有进有出，不留一圈笔直的硬边。[s0, t0, s1, t1] 是场地里的范围，自己往里收一点 */
export const apron = (S: Site, [s0, t0, s1, t1]: number[], c: RGB, seed: number, amp = 17) => { const i = amp * 1.1; yard(S, [[s0 + i, t0 + i], [s1 - i, t0 + i], [s1 - i, t1 - i], [s0 + i, t1 - i]], c, 1, amp, seed); };

/** 旧东西的颜色：漆成灰白的钢、混凝土、锈、玻璃碎后的黑洞 */
export const H = { paint: mx(mx(MC.ceramic, MC.alloy, .3), MC.rust, .12, .86), conc: mx(MC.concrete, MC.canvas, .16, .98), pale: mx(MC.concrete, MC.ceramic, .22, .96), dark: mx(MC.graphite, MC.asphalt, .4, .5), rust: mx(MC.rust, MC.graphite, .25), rusty: mx(MC.rust, MC.alloy, .42), cable: mx(MC.alloy, MC.graphite, .42, .9), road: mx(MC.asphalt, MC.ceramic, .15, 1.03), steel: mx(MC.alloy, MC.graphite, .3), soil: mx(MC.soil, MC.asphalt, .4, .9), glass: mx(MC.glass, MC.alloy, .16), moss: mx(MC.olive, MC.soil, .35, .8) } as const;
export const old = (seed: number, green = .2, soot = .12, wear = .95) => ({ seed: seed & 255, wear, green, soot });

type V3 = number[];
export const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** 把网格坐标系摆到世界里的 o 点：s 沿水平角 a，再往上抬 pitch，绕自身滚 roll */
export function pose(m: Mesh, o: V3, a: number, pitch = 0, roll = 0): void {
  const c = Math.cos(a), d = Math.sin(a), cp = Math.cos(pitch), sp = Math.sin(pitch), X = [c * cp, sp, d * cp], Z0 = [-d, 0, c], Y0 = [-c * sp, cp, -d * sp], cr = Math.cos(roll), sr = Math.sin(roll);
  m.axes(o, X, [0, 1, 2].map(i => Y0[i] * cr + Z0[i] * sr), [0, 1, 2].map(i => Z0[i] * cr - Y0[i] * sr)); m.aoLo = .7;
}

/** 六车道钢箱梁的一段。局部坐标：s 从 0 到 L，y = 0 是桥面，t 横向。两头的 ea、eb 为真时是撕开的断口 */
export const GW = 20;
export function girder(m: Mesh, lod: number, L: number, o: { seed: number; v0?: number; ea?: boolean; eb?: boolean; rail?: boolean; under?: boolean }): void {
  const W = GW, E = W + 2.2, U = W - 7.5, D = 3.6, st = old(o.seed, .12, .1), up = [0, 1, 0], v0 = o.v0 ?? 0, v1 = v0 + L;
  m.mat('deck12', 'road_worn', H.road, { ...st, green: .3 }); m.quad([[0, 0, W], [L, 0, W], [L, 0, -W], [0, 0, -W]], up, [[W, v0], [W, v1], [-W, v1], [-W, v0]]);
  m.mat('metal', 'rust', H.paint, st); const band = (a: P, b: P, n: V3, ao = 1) => { for (const k of [1, -1]) m.quad([[0, a[1], a[0] * k], [L, a[1], a[0] * k], [L, b[1], b[0] * k], [0, b[1], b[0] * k]], [0, n[1], n[2] * k], [[0, a[1]], [L, a[1]], [L, b[1]], [0, b[1]]], ao); };
  band([E, -1.1], [W, 0], [0, .87, .48]); band([U, -D], [E, -1.1], [0, -.95, .28], .62); m.quad([[0, -D, -U], [L, -D, -U], [L, -D, U], [0, -D, U]], [0, -1, 0], [[0, 0], [L, 0], [L, U * 2], [0, U * 2]], .45);
  if (lod > 0 && o.rail !== false) { // 路缘的防撞墙和中央隔离墩
    m.mat('plain', 'concrete_worn', H.pale, st); for (const t of [W - .25, 0, -W + .25]) { const a = t ? .2 : .28, h = t ? .85 : .8, n = Math.max(1, Math.round(L / (lod > 1 ? 8 : 40))); for (let i = 0; i < n; i++) if (hash3(o.seed, i, t | 0) > (lod > 1 ? .1 : .02)) m.box((i + .5) * L / n, 0, t, L / n / 2 - .04, h, a); }
    if (lod > 1) { m.mat('metal', 'rust', H.rusty, st); for (const t of [W - .25, -W + .25]) { const n = Math.round(L / (lod > 2 ? 2 : 6)); for (let i = 0; i <= n; i++) if (hash3(o.seed, i, 7 + (t > 0 ? 1 : 0)) > .15) m.bar([i * L / n, .8, t], [i * L / n, 1.45, t], .08); m.bar([0, 1.45, t], [L, 1.45, t], .1); } }
    if (lod > 1) { m.mat('metal', 'rust', H.paint, st); for (let s = 4; s < L; s += 8) for (const k of [1, -1]) { m.poly([[s, -.4, k * W], [s, -1.15, k * E], [s, -3.5, k * U], [s, -.4, k * U]].map(v => v)); } }
  }
  for (const [on, s, d] of [[o.ea, 0, -1], [o.eb, L, 1]] as [boolean | undefined, number, number][]) if (on) { // 断口：里面是空的箱室，隔板和纵肋露出来，板边撕卷
    const r = rng(o.seed * 7 + s), q = [[s - d * 1.6, 0, -W], [s - d * 1.6, -1.1, -E], [s - d * 1.6, -D, -U], [s - d * 1.6, -D, U], [s - d * 1.6, -1.1, E], [s - d * 1.6, 0, W]]; m.mat('plain', 'rust', H.dark, st); m.poly(d > 0 ? q.slice().reverse() : q, [d, 0, 0]);
    if (lod < 1) continue; m.mat('metal', 'rust', H.rust, st); for (let i = 0; i < 9; i++) { const t = -U + i * U / 4; m.box(s - d * .8, -D + .1, t, .9, -.15, .07, { top: false }); }
    const n = lod > 1 ? 26 : 9; for (let i = 0; i < n; i++) { const t0 = -W + 2 * W * i / n, t1 = -W + 2 * W * (i + 1) / n, l = .4 + r() * r() * 3.4, k = r() * .9; for (const y of [0, -D]) { if (Math.abs((t0 + t1) / 2) > (y ? U : W)) continue; const w = y ? -k * l * .7 : (r() - .7) * l * .8; m.mat('metal', 'rust', y ? H.rusty : H.rust, st); const p = [[s, y - .02, t0], [s, y - .02, t1], [s + d * l * (.5 + r()), y + w, (t0 + t1) / 2 + (r() - .5)]]; m.poly(p, [0, 1, 0]); m.poly(p.slice().reverse(), [0, -1, 0]); } }
    if (lod > 1) { m.mat('metal', 'rust', H.rust, st); for (let i = 0; i < 22; i++) { const t = (r() - .5) * W * 1.9, l = 1 + r() * 3.4; m.limb([[s - d * .5, -.3, t], [s + d * l * .5, -.35 - r() * .5, t + (r() - .5)], [s + d * l, -.8 - r() * 2.4, t + (r() - .5) * 2]], [.045, .045, .03], 3); } }
  }
}
/** 一根绷紧的拉索：带护套和桥面一头的锚管。a、b 是世界坐标 */
export function cable(m: Mesh, lod: number, a: V3, b: V3, r = .15): void { m.frame(0, 0, 0); m.mat('metal', 'concrete', H.cable, { seed: 9, wear: .8 }); m.limb([a, b], lod < 1 ? [.42, .42] : lod < 2 ? [.26, .26] : [r, r], lod > 2 ? 6 : 3); if (lod > 1) { const d = unit(sub3(a, b)); m.mat('metal', 'rust', H.rusty, { seed: 4, wear: .9 }); m.limb([b, b.map((v, i) => v + d[i] * 3.2)], [r * 2.1, r * 1.8], lod > 2 ? 8 : 4); } }
/** 断了的索：从 a 垂下来 L 米，往 (dx,dz) 甩开一点，末端散成几股 */
export function whip(m: Mesh, lod: number, a: V3, L: number, dx: number, dz: number, r: () => number, y0 = -2): void {
  m.frame(0, 0, 0); m.mat('metal', 'rust', mx(H.cable, H.rust, .35), { seed: 11, wear: 1 }); const n = lod > 1 ? 9 : 5, w = r() * 6, k = 2 + r() * 5, p = Array.from({ length: n }, (_, i) => { const u = i / (n - 1), e = Math.sin(u * 2.2) * k; return [a[0] + dx * e + Math.sin(u * 5 + w) * .8 * u, Math.max(y0, a[1] - L * u), a[2] + dz * e + Math.cos(u * 4 + w) * .8 * u]; });
  m.limb(p, p.map(() => lod < 1 ? .32 : lod < 2 ? .22 : .13), 3); if (lod < 2) return; const q = p[n - 1]; for (let i = 0; i < 5; i++) m.limb([q, [q[0] + (r() - .5) * 1.2, q[1] - .8 - r(), q[2] + (r() - .5) * 1.2]], [.05, .02], 3);
}
/** 多边形（八角，切了角）：半长 a、半宽 b */
export const oct = (a: number, b: number, c = .22, s = 0, t = 0): P[] => { const k = Math.min(a, b) * c * 2; return [[s - a + k, t - b], [s + a - k, t - b], [s + a, t - b + k], [s + a, t + b - k], [s + a - k, t + b], [s - a + k, t + b], [s - a, t + b - k], [s - a, t - b + k]]; };
/** 在画笔处散几丛灌木和草 */
export function brush(p: Pen, pts: [number, number, number][], seed: number, y?: number): void { if (!p.lf) return; const r = rng(seed); for (const [s, t, k] of pts) { const w = p.w(s, t); shrub(p.lf, w[0], y ?? p.gy(w[0], w[1]), w[1], k, r, r() < .4); } }
