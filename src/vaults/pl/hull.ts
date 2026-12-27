// “弃船之乡”的船体：线型和地图上那艘搁浅的货船是同一套算式（scenes/city/sites/haiya1/lib.ts 的 halfAt），剖开和不剖开对得上。
// 局部坐标：x 沿船长（船头 +x），z 横向，+z 是开了门、朝村子的一侧。高度从沙滩量起，b 是正在画的这一层楼面离沙滩多高。
import { M, type Kit, type RGB } from '../kit.ts';
import { max, min, type R4 } from '../hy/frame.ts';
export const L = 92, B = 15, /** 主甲板离沙滩多高 */ F = 7.6, TB = .3;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t, smooth = (a: number, b: number, x: number): number => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const RUSTY: RGB = [.3, .16, .1], PRIMER: RGB = [.4, .3, .24], BLUE: RGB = [.11, .19, .27];
/** 船头那一段甲板往上翘 */ export const lift = (s: number): number => 2.6 * smooth(.62, 1, s / L + .5) ** 2;
/** s 处、离沙滩 y 米高的半宽 */
export const beam = (s: number, y: number): number => { const u = max(0, min(1, s / L + .5)), v = max(.02, min(1, (y + TB) / (F + TB + lift(s)))), w = u < .16 ? mix(.8, 1, smooth(0, .16, u)) : 1 - max(0, (u - .58) / .42) ** 2.5 * .985; return B / 2 * w * v ** mix(.2, 1.15, smooth(.4, 1, u)); };
const cuts = (a: number, b: number, d: number, more: number[] = []): number[] => { const n = max(1, Math.round((b - a) / d)); return [...Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), ...more.filter(v => v > a && v < b)].sort((p, q) => p - q).filter((v, i, A) => !i || v - A[i - 1] > .02); };
/** 后割开的窗在哪些位置：和地图上一样。e 是哪一舷 */
export const panes = (e: number): number[] => Array.from({ length: 17 }, (_, i) => [i, -L * .4 + i * 4.3]).filter(([i, s]) => i % 4 !== 3 && s <= L * .3 && !(e > 0 && Math.abs(s - 9) < 5)).map(q => q[1]);
/** 一层船壳：外板、内板、肋骨。朝镜头的一舷归 skin，看单层时收起来。door 是近舷割开的门 [位置, 半宽, 高] */
export function plating(k: Kit, b: number, y0: number, y1: number, s0: number, s1: number, c: RGB, o: { inn?: RGB; ribs?: number; door?: [number, number, number]; only?: 1 | -1 } = {}): void {
  const Y = cuts(y0, y1, 1.2), inn = o.inn ?? PRIMER, X0 = cuts(s0, s1, 3);
  for (const e of [-1, 1]) { if (o.only && o.only !== e) continue; k.at(e > 0 ? 'skin' : 'room'); const part = (a: number, d: number, q0: number, q1: number): void => { if (d - a < .05 || q1 - q0 < .05) return; const X = X0.filter(s => s > a + .02 && s < d - .02), S = [a, ...X, d], R = [q0, ...Y.filter(y => y > q0 + .02 && y < q1 - .02), q1]; k.m(M.Rust, c); k.shell(() => k.grid(R.map(y => S.map(s => [s, y - b, e * beam(s, y)])), { flip: e < 0, crease: 50, side: true })); k.m(M.Rust, inn); k.grid(R.map(y => S.map(s => [s, y - b, e * max(.02, beam(s, y) - .16)])), { flip: e > 0, crease: 50, side: true }); };
    if (e > 0 && o.door) { const [d, w, h] = o.door; part(s0, d - w, y0, y1); part(d + w, s1, y0, y1); part(d - w, d + w, y0 + h, y1); } else part(s0, s1, y0, y1);
    const d = o.ribs ?? 2.15; k.at(e > 0 ? 'skin' : 'room', 1); k.m(M.Rust, inn.map(v => v * .8) as RGB); for (let s = Math.ceil((s0 - .825) / d) * d + .825; s < s1; s += d) { if (e > 0 && o.door && Math.abs(s - o.door[0]) < o.door[1] + .1) continue; const w = (y: number, q: number): number => e * max(.02, beam(s, y) - q); for (const f of [-1, 1]) k.grid(Y.map(y => [[s + f * .05, y - b, w(y, .14)], [s + f * .05, y - b, w(y, .36)]]), { flip: f * e < 0 }); k.grid(Y.map(y => [[s - .05, y - b, w(y, .36)], [s + .05, y - b, w(y, .36)]]), { flip: e > 0 }); } }
}
/** 按船形裁的一片楼面。holes 是口子 [x0, z0, x1, z1]；ceil 给了就只画那么高的顶棚 */
export function deck(k: Kit, b: number, s0: number, s1: number, mat: M, c: RGB, o: { holes?: R4[]; ceil?: number; t?: number; under?: RGB; sheer?: boolean } = {}): void {
  const hs = o.holes ?? [], X = cuts(s0, s1, 2.6, hs.flatMap(h => [h[0], h[2]])), up = (s: number): number => o.sheer ? lift(s) : 0;
  const sheet = (y: number, top: boolean): void => { for (let i = 0; i + 1 < X.length; i++) { const p = X[i], q = X[i + 1], m = (p + q) / 2, h = hs.filter(r => m > r[0] && m < r[2]).sort((r, t) => r[1] - t[1]), W = (s: number): number => max(.02, beam(s, max(b + y, .1) + up(s)) - .14), E: ((s: number) => number)[] = [s => -W(s)]; for (const r of h) E.push(() => r[1], () => r[3]); E.push(W); for (let j = 0; j < E.length; j += 2) if (E[j + 1](m) - E[j](m) > .05) k.grid([p, q].map(s => [[s, y + up(s), E[j](s)], [s, y + up(s), E[j + 1](s)]]), { flip: !top, plan: true }); } };
  if (o.ceil !== undefined) { k.at('ceil'); k.m(mat, c); sheet(o.ceil, false); return; } k.at('room'); k.m(mat, c); sheet(0, true); k.m(M.Rust, o.under ?? PRIMER); k.shell(() => sheet(-(o.t ?? .16), false));
  k.m(M.Rust, RUSTY); for (const [x0, z0, x1, z1] of hs) { for (const z of [z0, z1]) k.box((x0 + x1) / 2, -.2, z, x1 - x0, .28, .1, { b: 0, bottom: true }); for (const x of [x0, x1]) k.box(x, -.2, (z0 + z1) / 2, .1, .28, z1 - z0, { b: 0, bottom: true }); }
}
/** 横舱壁：从左舷到右舷，按船形裁。doors 是水密门的 z；from、to 只画一段 */
export function across(k: Kit, b: number, s: number, h: number, c: RGB, o: { doors?: number[]; from?: number; to?: number; mat?: M; t?: number } = {}): void {
  const t = (o.t ?? .1) / 2, W = (y: number): number => max(.02, beam(s, b + y) - .14), D = o.doors ?? [], Y = cuts(0, h, 1.4, [2.1]), lo = (y: number): number => o.from === undefined ? -W(y) : max(-W(y), o.from), hi = (y: number): number => o.to === undefined ? W(y) : min(W(y), o.to);
  k.at('room'); k.m(o.mat ?? M.Rust, c); for (let j = 0; j + 1 < Y.length; j++) { const p = Y[j], q = Y[j + 1], E: ((y: number) => number)[] = [lo]; if (q < 2.2) for (const z of D) E.push(() => z - .45, () => z + .45); E.push(hi); for (let i = 0; i < E.length; i += 2) if (E[i + 1](p) - E[i](p) > .03) for (const f of [-1, 1]) k.grid([p, q].map(y => [[s + f * t, y, E[i](y)], [s + f * t, y, E[i + 1](y)]]), { flip: f > 0 }); }
  const n = Math.round((hi(1) - lo(1)) / .8); for (let i = 0; i < n; i++) { const z = lo(1) + (i + .5) / n * (hi(1) - lo(1)); if (!D.some(d => Math.abs(d - z) < .85)) k.mark(s, 0, z, t, .4, h); }
  k.at('room', 1); k.m(M.Metal, RUSTY); for (const z of D) { for (const e of [-1, 1]) k.box(s, 0, z + e * .49, .22, 2.14, .08, { b: .01 }); k.box(s, 2.1, z, .22, .08, 1.06, { b: .01, bottom: true }); }
}
