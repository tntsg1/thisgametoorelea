// 锦川行省地下剖面共用的零件：纳果和卡姆树、伪母巢、菌根、氦三容器和货箱、墙上的小件。样子没写到的都是推测。
import { Kit, M, type RGB } from '../kit.ts';
import { DARK, SAFETY, STEEL } from '../props.ts';
import * as T from '../tech.ts';
import { clamp, cord, mix, mx, noise2, noise3, PALE, smooth, tone } from '../flesh.ts';
import { abs, cos, H2, hypot, max, min, PI, quiet, rng, sin, TAU, type Lit } from '../hy/frame.ts';
import type { Env } from '../hy/yankit.ts';
import { HELD, TOOK } from './s1.ts';
export const E: Lit = { torch: HELD, ally: TOOK };
/** 菌肉的颜色。避难所里灯光比母巢里亮、曝光低，同样的材质色要提亮才看得出红 */ const RED = tone('flesh', 3.4), SCAR = tone('scarlet', 2.6), BLACKM = tone('fleshDark', 3);
/** 平地：借炎洞氏族的零件（火堆、铺位、兵器架）用 */ export const flat = (k: Kit, seed = 1): Env => ({ k, B: { y: () => 0 } as unknown as Env['B'], q: rng(seed) });
/** 人联战时研究所的漆：灰白墙、军绿墙裙、深灰地面 */ export const UW: RGB = [.66, .68, .64], UD: RGB = [.24, .31, .25], UF: RGB = [.44, .46, .44], ULINE: RGB = [.7, .56, .14], COLD: RGB = [.78, .82, .84], MOSS: RGB = mx(tone('soil', .5), [.3, .36, .16], .7), GREENF: RGB = [.3, .33, .14];

// ───────── 纳果 ─────────
/** 纳果的表皮：暗红里带绿，几道纵沟。q 是熟的程度 */
const peel = (u: number, v: number, q: number, s: number): number[] => { const g = .5 + .5 * cos(u * 5 + s), n = .5 + .5 * noise3(cos(u) * 2 + s, v * 4, sin(u) * 2); return [...mx(mx(GREENF, RED, clamp(q * .9 + .25 * n)), mix(.5, 1, q) > .8 ? SCAR : RED, clamp(g * .5 + (v - .5) * .3) * q), .55 + .45 * g]; };
/** 一只挂着的果子：蒂在原点，往下垂。长约 1，乘以 s */
export const fruit = (k: Kit, x: number, y: number, z: number, s: number, v = 0, q = 1): void => k.inst(`纳果${v % 4}${q < .5 ? '青' : ''}`, x, y, z, v * 1.9, () => { const n = 14, m = 9, R = (t: number) => .37 * Math.sin(PI * min(1, t ** .72)) ** .8 + .012; k.m(M.Flesh); k.grid(Array.from({ length: m + 1 }, (_, j) => { const t = 1 - j / m; return Array.from({ length: n }, (_, i) => { const a = i / n * TAU, g = 1 - .13 * (.5 - .5 * cos(a * 5 + v)) * sin(PI * t); return [cos(a) * R(t) * g + .05 * sin(t * 3 + v), -.12 - t * .95, -sin(a) * R(t) * g * (.92 + .08 * cos(v))]; }); }), { close: true, crease: 85, dye: (j, i) => peel(i / n * TAU, 1 - j / m, q, v) }); k.m(M.Wood, [.22, .2, .12]); quiet(k, () => k.sweep([[0, .06, 0], [.01, -.04, 0], [0, -.16, 0]], t => .02 + .05 * t * t, 6)); }, s);
/** 卡姆树：矮壮，树干上爬着墨绿的菌丝，枝条往外平伸，果子垂在枝下。h 是高 */
export const kam = (k: Kit, x: number, z: number, h: number, v: number, bare = false): void => k.inst(`卡姆树${v % 3}${bare}`, x, 0, z, v * 2.1, () => {
  const g = rng(500 + v % 3), tip: number[][] = []; k.lod(0); k.m(M.Wood, [.27, .23, .18]); k.sweep([[0, -.05, 0], [.03, h * .2, .04], [-.05, h * .42, .02], [.04, h * .6, -.04]], t => .19 - .07 * t + .05 * (1 - t) ** 6, 10, { smooth: 3 });
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + g() * .4, y = h * (.42 + i * .022), L = h * (.3 + g() * .16), p = [cos(a) * L, y + h * (.16 + g() * .16), sin(a) * L]; k.m(M.Wood, [.27, .23, .18]); k.sweep([[0, y - h * .02, 0], [p[0] * .45, y + h * .08, p[2] * .45], p], t => .075 - .055 * t, 6, { smooth: 2 }); tip.push(p, [p[0] * .62, y + h * .11, p[2] * .62]); }
  k.lod(0); k.m(M.Flesh); for (let i = 0; i < 7; i++) { const a = i * .9, q = .17; cord(k, [[cos(a) * .9, .03, sin(a) * .9], [cos(a) * .34, .06, sin(a) * .34], [cos(a) * q, h * .12, sin(a) * q], [cos(a + .5) * q * .9, h * .3, sin(a + .5) * q * .9], [cos(a + 1.1) * q * .75, h * .5, sin(a + 1.1) * q * .75]], .035, .012, 40 + i, { n: 5, step: .3, c: MOSS, t: mx(MOSS, BLACKM, .4) }); }
  k.lod(1); if (!bare) for (const [j, t] of tip.entries()) for (let i = 0; i < 15; i++) { const a = g() * TAU, d = .14 + g() * .5, l = .2 + g() * .16, w = .06 + g() * .03, p = [t[0] + cos(a) * d, t[1] + (g() - .35) * .42, t[2] + sin(a) * d], u = cos(a), e = sin(a), q = .75 + g() * .5; k.m(M.Leaf, j % 3 ? [.2 * q, .3 * q, .13 * q] : [.26 * q, .3 * q, .12 * q]); k.leaf(p, [p[0] + u * l * .5 - e * w, p[1] + .03, p[2] + e * l * .5 + u * w], [p[0] + u * l, p[1] - .06, p[2] + e * l], [p[0] + u * l * .5 + e * w, p[1] + .03, p[2] + e * l * .5 - u * w]); }
  if (!bare) for (const [j, t] of tip.entries()) if (j % 2 === 0) { fruit(k, t[0] * .82, t[1] - .02, t[2] * .82, .4 + g() * .22, j, 1); if (j % 4 === 0) fruit(k, t[0] * .55, t[1] - .16, t[2] * .55, .24, j + 1, .2); } });

// ───────── 伪母巢 ─────────
/** 伪母巢本体：离底 y0 米、高 L 米，最粗处半径 q 米。五道纵沟，像熟透的果子；一侧鼓得更大，像心室。lod 高的地方有褶皱 */
export function heart(k: Kit, x: number, z: number, y0: number, L: number, q: number): void {
  const n = 84, m = 58, R = (t: number) => sin(PI * min(1, .035 + .94 * t ** .82)) ** .62, P = (a: number, t: number, out = 0): [number, number, number] => { const u = cos(a), w = sin(a), rib = (.5 + .5 * cos(a * 5 + .8 * sin(t * 4) + .5)) ** .5, wr = noise3(u * 3.2 + 7, t * 7, w * 3.2), fine = noise3(u * 9, t * 22, w * 9), lobe = 1 + .13 * cos(a - 2.4) * sin(PI * t) + .06 * cos(2 * a + 1), r = q * R(t) * lobe * (.84 + .16 * rib + .045 * wr + .014 * fine) + out; return [x + u * r + .5 * sin(t * 2.4) * q * .2, y0 + L * t, z - w * r]; };
  k.m(M.Flesh); k.live(16, () => { k.grid(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n }, (_, i) => P(i / n * TAU, j / m))), { close: true, crease: 180, dye: (j, i) => { const a = i / n * TAU, t = j / m, rib = (.5 + .5 * cos(a * 5 + .8 * sin(t * 4) + .5)) ** .5, nn = .5 + .5 * noise3(cos(a) * 5, t * 9, sin(a) * 5), top = smooth(.72, .98, t); return [...mx(mx(BLACKM, mx(RED, SCAR, nn), .2 + .8 * rib), GREENF, clamp(top * .7 + (nn > .72 ? .3 : 0) * (1 - rib))), .4 + .6 * rib]; } });
    // 表面的血管：从顶上的大管往下分叉
    for (let i = 0; i < 15; i++) { const a0 = i / 15 * TAU + .2, w = 1.1 * (i % 2 ? 1 : -1), pts = Array.from({ length: 13 }, (_, j) => { const t = .95 - j / 12 * (.62 + (i % 3) * .1), a = a0 + w * .16 * sin(j * .9 + i) + w * .035 * j; return P(a, t, .03); }); cord(k, pts, .2 - (i % 3) * .05, .035, 60 + i, { n: 7, step: .6, c: mx(SCAR, PALE, .18), t: mx(RED, BLACKM, .3) }); for (const s of [-1, 1]) { const j0 = 4 + i % 3, p = Array.from({ length: 6 }, (_, j) => { const t = .95 - (j0 + j) / 12 * .7, a = a0 + w * .16 * sin((j0 + j) * .9 + i) + w * .035 * j0 + s * j * .055; return P(a, t, .015); }); cord(k, p, .075, .02, 90 + i * 2 + s, { n: 5, step: .7, c: SCAR, t: RED }); } } }, 0);
}
/** 一束根：从 from 出发顺着折线走，越走越细，一路分出小根。w 是粗的一头的半径 */
export function root(k: Kit, pts: number[][], w: number, seed: number, o: { side?: number; when?: boolean } = {}): void {
  const g = rng(seed * 7 + 5); k.m(M.Flesh); cord(k, pts, w, w * .28, seed, { n: 9, step: .8, c: mx(RED, SCAR, .4), t: mx(RED, BLACKM, .45) }); const N = o.side ?? 5; for (let i = 0; i < N; i++) { const s = .15 + .8 * (i + g() * .6) / N, f = s * (pts.length - 1), j = min(pts.length - 2, Math.floor(f)), p = pts[j].map((v, q) => mix(v, pts[j + 1][q], f - j)), d = [pts[j + 1][0] - pts[j][0], pts[j + 1][2] - pts[j][2]], l = hypot(d[0], d[1]) || 1, e = i % 2 ? 1 : -1, L = 1.2 + g() * 2.6, u = [d[0] / l * .5 - e * d[1] / l * .85, d[1] / l * .5 + e * d[0] / l * .85]; if (p[1] > 1) continue; cord(k, [p, [p[0] + u[0] * L * .5, max(.03, p[1] * .5), p[2] + u[1] * L * .5 + (g() - .5) * .5], [p[0] + u[0] * L, .03, p[2] + u[1] * L]], w * (.42 - .2 * s), .025, seed * 11 + i, { n: 6, step: .6, c: RED, t: mx(RED, BLACKM, .5) }); }
}
/** 一段墙角的菌丝：细细的一片，贴着地和墙 */
export const web = (k: Kit, x: number, y: number, z: number, r: number, s: number, seed: number): void => k.pose([x, y, z], [0, r, 0], () => { const g = rng(seed); for (let i = 0; i < 9; i++) { const a = -1.3 + i * .32 + (g() - .5) * .2, L = s * (.6 + g() * .7); cord(k, [[0, .02, 0], [sin(a) * L * .4 + (g() - .5) * .2, .03, cos(a) * L * .4], [sin(a) * L + (g() - .5) * .3, .015, cos(a) * L]], .05 + g() * .03, .01, seed + i, { n: 5, step: .5, c: RED, t: mx(RED, BLACKM, .5) }); } });

// ───────── 氦三 ─────────
/** 一升装的容器：真空夹层的杜瓦瓶，顶上一只带压力表的阀头。瓶身 15 厘米粗、52 厘米高 */
export const flask = (k: Kit, x: number, y: number, z: number): void => k.inst('氦三瓶', x, y, z, 0, () => { k.m(M.Metal, COLD); k.lathe([[.06, 0], [.074, .015], [.074, .34], [.05, .39], [.03, .41]], 10, { foot: false }); k.m(M.Plain, [.1, .42, .5]); k.lathe([[.0755, .12], [.0755, .2]], 10, { foot: false }); k.m(M.Metal, DARK); k.lathe([[.034, .4], [.034, .47], [.001, .47]], 8, { foot: false }); k.m(M.Metal, SAFETY); k.box(0, .46, 0, .09, .02, .025, { b: 0, bottom: true }); });
/** 一盘二十五只：五乘五，放在带槽的托盘里 */
export const tray25 = (k: Kit, x: number, y: number, z: number): void => k.inst('氦三托盘', x, y, z, 0, () => { k.m(M.Metal, [.3, .34, .36]); k.box(0, 0, 0, .84, .05, .84, { b: .01, bottom: true }); quiet(k, () => { for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) flask(k, -.33 + i * .165, .05, -.33 + j * .165); }); });
/** 集装箱式的货箱，长沿 x，尾端（+x）是制冷机。v 换颜色和编号 */
export const BOXC: RGB[] = [[.62, .66, .66], [.36, .44, .4], [.56, .58, .54]];
export const boxbody = (k: Kit, c: RGB, L: number, W: number, H: number, o: { open?: boolean } = {}): void => {
  const a = L / 2, b = W / 2, side = (s: number) => { const n = 24, P: number[][] = []; for (let i = 0; i <= n; i++) { const x = -a + .16 + (L - .32) * i / n, d = i % 2 ? .045 : 0; P.push([x, s * (b - d)]); if (i < n) P.push([x + (L - .32) / n * .5, s * (b - d)]); } k.grid([.16, H - .12].map(y => P.map(([x, z]) => [x, y, z])), { flip: s < 0, crease: 20 }); };
  k.m(M.Metal, c); side(-1); if (!o.open) side(1); k.quad([-a, H - .02, b], [L, 0, 0], [0, 0, -W], 6); k.m(M.Metal, c.map(v => v * .8) as RGB); for (const s of [-1, 1]) { if (s < 0 || !o.open) { k.box(0, 0, s * (b - .05), L, .16, .1, { b: 0, bottom: true }); k.box(0, H - .12, s * (b - .04), L, .12, .08, { b: 0, bottom: true }); } for (const e of [-1, 1]) k.box(s * (a - .08), 0, e * (b - .07), .16, H, .14, { b: 0 }); } for (const s of [-1, 1]) for (const e of [-1, 1]) for (const y of [0, H - .13]) { k.m(M.Metal, [.2, .21, .21]); k.box(s * (a - .08), y, e * (b - .08), .18, .13, .18, { b: 0, bottom: true }); }
  /* 前端：双开门和四根锁杆 */ k.m(M.Metal, c.map(v => v * .92) as RGB); k.quad([-a - .005, .14, -b + .1], [0, 0, W - .2], [0, H - .26, 0]); quiet(k, () => { k.m(M.Metal, STEEL); for (const z of [-.85, -.3, .3, .85]) k.pipe([[-a - .05, .16, z], [-a - .05, H - .14, z]], .02, 5); });
  /* 尾端：制冷机。风扇格栅、压缩机罩、压差表、一排状态灯 */ k.m(M.Metal, [.7, .72, .71]); k.box(a + .1, .1, 0, .24, H - .24, W - .3, { b: .02, bottom: true }); k.m(M.Plain, [.05, .055, .06]); k.pose([a + .225, H * .68, -.4], [0, H2, 0], () => k.pose([0, 0, 0], [H2, 0, 0], () => k.cyl(0, 0, 0, .42, .01, { n: 20 }))); k.quad([a + .224, .3, 1], [0, 0, -1.9], [0, .7, 0]); k.m(M.Metal, [.36, .39, .4]); for (let i = 0; i < 5; i++) k.box(a + .23, .34 + i * .13, .05, .02, .05, 1.86, { b: 0, bottom: true }); k.put(a + .235, 0, .62, H2, () => { T.leds(k, 0, H * .74, 0, 4, .09, 1, [T.LED.ok, T.LED.data, T.LED.ok, T.LED.ok], .03); T.mon(k, 0, H * .56, 0, .34, .24, { glow: 0, c: [.5, .85, .8] }); });
};
/** 墙上的牌子：深底浅字，贴着墙，朝 +z */
export const plate = (k: Kit, t: string, x: number, y: number, z: number, r = 0, s = .3, c: RGB = [.13, .2, .16]): void => k.put(x, y, z, r, () => { const w = [...t].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 1.02 : .6) * s, 0) + s * .9; k.m(M.Metal, c); k.box(0, -s * .95, 0, w, s * 1.9, .05, { b: .01, bottom: true }); k.text(t, 0, 0, .032, s, [.86, .87, .8]); });
/** 平面里的一条带子：沿闭合折线走，宽 w（往外），厚 t（z 方向）。线圈壳、法兰用 */
export function loop(k: Kit, P: number[][], w: number, t: number, crease = 30): void {
  const n = P.length, N = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = hypot(x, y) || 1; return [x / l, y / l]; }), ring = (i: number) => { const p = P[i % n], q = N[i % n], o = [p[0] + q[0] * w, p[1] + q[1] * w]; return [[p[0], p[1], -t / 2], [o[0], o[1], -t / 2], [o[0], o[1], t / 2], [p[0], p[1], t / 2]]; }; k.grid(Array.from({ length: n + 1 }, (_, i) => ring(i)), { close: true, crease, flip: true });
}
export { pieces } from '../yun/house.ts';
export type R4 = [number, number, number, number];
export { abs, clamp, cos, H2, hypot, max, min, mix, mx, noise2, noise3, PALE, PI, quiet, RED, rng, SCAR, sin, smooth, TAU };
// ───────── 房间 ─────────
import { banner, emergency, flood, hull, lamps, lit, pane, pave, ribs, seal, type Shape } from '../hy/frame.ts';
import { crate, locker } from '../props.ts';
import { A, B, C, CZ, SHAFT } from './s1.ts';
export const S: Shape = { A, B, C };
/** 走廊一侧的一间：side −1 在北（朝里）、1 在南（朝镜头）。画地面、朝走廊的墙和门、右边的隔墙、门牌、顶灯。返回 [x0, z0, x1, z1] */
export function bay(k: Kit, side: -1 | 1, x0: number, x1: number, h: number, o: { name: string; c?: RGB; floor?: [M, RGB]; door?: [number, number, number?, (RGB | false)?]; glass?: boolean; end?: boolean; lamp?: [number, number, Parameters<typeof lit>[5]?] }): [number, number, number, number] {
  const c = o.c ?? UW, z0 = side < 0 ? -B + .3 : CZ, z1 = side < 0 ? -CZ : B - .3, zc = side * CZ, a = max(x0, -A + .3); k.at('room'); pave(k, S, [a + .02, z0 + .06, x1 - .02, z1 - .06], ...(o.floor ?? [M.Floor, UF] as [M, RGB]), .01, 2.4);
  const [at, w, q, leaf] = o.door ?? [(x1 - x0) / 2, 1.6, 2.4, [.34, .42, .38] as RGB]; if (o.glass) pane(k, a, zc, x1, zc, h, [[at - (a - x0), w]], c, 1.05); else { k.m(M.Panel, c); k.wall(a, zc, x1, zc, { h, t: .24, step: 2.4, doors: [{ at: at - (a - x0), w, h: q ?? 2.4, ...leaf !== undefined && { leaf } }] }); }
  k.at('room'); if (o.end !== false) { k.m(M.Panel, c); k.wall(x1, z0, x1, z1, { h, t: .24, step: 2.4 }); } k.at('room', 1); plate(k, o.name, (a + x1) / 2, h - .85, zc + .14, 0, .34); const [gx, gz, L] = o.lamp ?? [5, 5.4]; lamps(k, E, [a + 1, z0 + 1, x1 - 1, z1 - 1], h - .05, gx, gz, { w: 2, d: .24, i: 6.4, r: 10, ...L }); return [a, z0, x1, z1];
}
/** 一层的骨架：外壳、墙边的钢肋、中间走廊的地面和灯、地上的引导线 */
export function frame(k: Kit, h: number, G: number, o: Parameters<typeof hull>[4] & { line?: RGB } = {}): void {
  hull(k, S, h, G, { wall: UW, dado: UD, floor: UF, step: 3, ...o }); ribs(k, S, h, { every: 6 }); k.at('room'); k.m(M.Floor, [.36, .39, .37]); k.floor(-6, 0, 83, CZ * 2 - .3, .012, true, 2.6); k.m(M.Plain, o.line ?? ULINE); for (const s of [-1, 1]) k.box(-6, .014, s * (CZ - .5), 82, .006, .12, { b: 0 }); lamps(k, E, [-46, -1.4, 35, 1.4], h - .05, 5.4, 3, { w: 2.6, d: .22, i: 7, r: 10 });
  k.at('ceil', 1); quiet(k, () => { T.duct(k, [-46, h - .75, -1.9], [35, h - .75, -1.9], .7, .4, { hang: h }); T.tray(k, [-46, h - .5, 1.9], [35, h - .5, 1.9], .5, { hang: h }); }); for (const x of [-30, -6, 18]) emergency(k, E, x, 2.9, -CZ + .13, 0);
}
export { emergency, flood, lamps, lit, pane, pave, seal };
/** 电梯厅和东头：两边的地面、灯、层牌；东南角是穿过各层的吊装井，上三层都封着。x0 是东头隔墙的位置，0 表示没有隔墙的大厅 */
export function lobby(k: Kit, h: number, tag: string, x0: number, G: number): void {
  const big = h > 10, [a, b, c, d] = SHAFT; k.at('room'); if (x0) { pave(k, S, [x0 + .1, -B + .4, 47.6, -8.2], M.Floor, [.42, .45, .43], .01, 2.6); pave(k, S, [x0 + .1, 8.2, 47.6, B - .4], M.Floor, [.42, .45, .43], .01, 2.6); k.floor(35.6, 0, 1, 16.2, .012); k.m(M.Panel, UW); for (const s of [-1, 1]) k.wall(x0, s < 0 ? -B + .3 : CZ, x0, s < 0 ? -CZ : B - .3, { h, t: .24, step: 2.4, doors: [{ at: s < 0 ? 11 : 9.6, w: 1.8, h: 2.4 }] }); }
  k.at('core'); k.m(M.Concrete, .58); k.wall(a, b, c, b, { h: G - .5, t: .5, step: 4 }); k.wall(c, b, c, d, { h: G - .5, t: .5, step: 4 }); k.wall(a, b, a, d, { h: G - .5, t: .5, step: 4 }); k.wall(a, d, c, d, { h: G - .5, t: .5, step: 4 }); k.at('core', 1); plate(k, '吊装井 已封', (a + c) / 2, 3.4, d + .28, 0, .34); T.hazard(k, (a + c) / 2, d + .5, c - a, 0, .3);
  if (!big) for (const [x, z, on] of [[38.6, -11.4, true], [42.6, -11.8, false], [37.6, -17, false], [39.6, 20.4, true], [36.4, 13, false]] as [number, number, boolean][]) lit(k, E, x, h - .06, z, { w: 2, d: .24, i: 8, r: 11, on }); else for (const z of [-15, 21]) lit(k, E, 41, 7, z, { w: 2.4, d: .4, i: 16, r: 15, on: z < 0 });
  k.at('room', 1); T.ahu(k, 41.4, -10.4, 0); T.scrubber(k, 37.4, -14.6, 0); T.scrubber(k, 39.4, -14.6, 0); locker(k, 37.4, -20.4, 0, 4, 2, UD); for (let i = 0; i < 5; i++) crate(k, 37.6 + (i % 3) * 1.4, 19.4 + Math.floor(i / 3) * 1.4, 1, (i % 3 - 1) * .1); T.fireBox(k, 36.2, -8.6, 0); banner(k, 33.4, Math.min(h - .4, 6), -CZ + .3, 0, 1, 2.6); plate(k, tag, 41.8, Math.min(h - .6, 7), 8.3, 0, .46);
}
