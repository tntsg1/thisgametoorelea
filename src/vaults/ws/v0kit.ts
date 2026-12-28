// 0 号避难所共用的画法：墙（朝镜头的一面只留矮矮一截）、岩体、毛坯石洞、菌斑、塌下来的碎石。写到的：墙角门缝爬满暗红的菌斑（506）；整座炸塌（512）。形状是推测。
import { noise2, noise3 } from '../../shared/noise.ts';
import { waste } from '../flesh.ts';
import { abs, cos, H2, hypot, max, min, mix, mx, PI, pieces, quiet, rng, round, shade, sin, TAU } from '../hy/frame.ts';
import { Kit, M, type RGB } from '../kit.ts';
import * as T from '../tech.ts';
import { CORE, CUT, E, GONE, HIVE, LIVE, ROOMS, SICK, type Era, type R4 } from './v0.plan.ts';
export const PANEL: RGB = [.64, .67, .67], PALE: RGB = [.74, .77, .77], DADO: RGB = [.2, .27, .31], FLOORC: RGB = [.4, .43, .44], RAW: RGB = [.44, .42, .38], ROCKC: RGB = [.2, .175, .15], STAIN: RGB = [.36, .035, .03], GORE: RGB = [.2, .02, .024], COLD: RGB = [.84, .93, 1], ORANGE: RGB = [.95, .42, .1], FROST: RGB = [.8, .87, .9];
export type P3 = [number, number, number];
export interface Walls { c?: RGB; m?: M; t?: number; /** [面, 离西端或北端多远, 宽, 高, 门扇颜色] */ doors?: [string, number, number, number, (RGB | false)?][]; sides?: string; ceil?: RGB | false; low?: number; when?: Era; dado?: RGB }
/** 四面墙。南面朝着镜头：平时只留 low 高，上半截走进去才画 */
export function walls(k: Kit, [x0, z0, x1, z1]: R4, h: number, o: Walls = {}): void {
  const when = o.when ?? LIVE, t = o.t ?? .24, low = o.low ?? 1.05, W = o.sides ?? 'nswe', c = o.c ?? PANEL, mat = o.m ?? M.Panel, top = max(h, CUT + .03);
  const D = (s: string) => (o.doors ?? []).filter(d => d[0] === s).map(([, at, w, q, leaf]) => ({ at, w, h: q, leaf }));
  const one = (s: string, a: number, b: number, e: number, d: number): void => {
    if (!W.includes(s)) return; const L = hypot(e - a, d - b); k.at('room', 0, when); k.m(mat, c);
    if (s === 's') { k.wall(a, b, e, d, { h: low, t, step: 3, doors: D(s).map(q => ({ at: q.at, w: q.w, h: low, frame: false as const })) }); k.at('near', 0, when); k.m(mat, c); k.wall(a, b, e, d, { y: low, h: top - low, t, step: 3, doors: D(s).map(q => ({ at: q.at, w: q.w, h: q.h - low, frame: false as const })) }); return; }
    k.wall(a, b, e, d, { h: top, t, step: 3, doors: D(s).map(q => ({ at: q.at, w: q.w, h: q.h, ...q.leaf !== undefined && { leaf: q.leaf } })) });
    if (o.dado) { k.m(M.Plain, o.dado); const u = [(e - a) / L, (d - b) / L], n = s === 'n' ? [0, 1] : s === 'w' ? [1, 0] : [-1, 0], q = t / 2 + .006, P = D(s).sort((x, y) => x.at - y.at).concat({ at: L + 1, w: 2, h: 0, leaf: undefined }); let g = .1; for (const p of P) { const f = min(L - .1, p.at - p.w / 2 - .1); if (f - g > .3) { const A = [a + u[0] * g + n[0] * q, .02, b + u[1] * g + n[1] * q], V = [u[0] * (f - g), 0, u[1] * (f - g)]; s === 'e' ? k.quad([A[0] + V[0], .02, A[2] + V[2]], [-V[0], 0, -V[2]], [0, 1, 0]) : s === 'w' ? k.quad([A[0] + V[0], .02, A[2] + V[2]], [-V[0], 0, -V[2]], [0, 1, 0]) : k.quad(A, V, [0, 1, 0]); } g = p.at + p.w / 2 + .1; } }
  };
  one('n', x0, z0, x1, z0); one('s', x0, z1, x1, z1); one('w', x0, z0, x0, z1); one('e', x1, z0, x1, z1);
  if (o.ceil !== false) { k.at('ceil', 0, when); k.m(M.Panel, o.ceil ?? [.55, .57, .57]); k.floor((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, h, false); } k.at('room', 0, when);
}
export const ground = (k: Kit, [a, b, c, d]: R4, m: M, t: RGB, when: Era = LIVE, y = 0): void => { k.at('room', 0, when); k.m(m, t); k.floor((a + c) / 2, (b + d) / 2, c - a, d - b, y, true, 3); };
/** 顶灯一排：平时全亮，换成备用电源以后隔一盏亮一盏，炸塌以后没有 */
export const lamps = (k: Kit, [x0, z0, x1, z1]: R4, y: number, gx: number, gz: number, o: { i?: number; r?: number; w?: number; d?: number; c?: RGB; p?: number } = {}): void => { const nx = max(1, round((x1 - x0) / gx)), nz = max(1, round((z1 - z0) / gz)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = mix(x0, x1, (i + .5) / nx), z = mix(z0, z1, (j + .5) / nz), L = { c: COLD, w: 1.4, d: .22, i: 9, r: 12, ...o }; L.i *= .5; k.at('ceil', 0, E.torch); k.lamp(x, y, z, L); k.at('ceil', 0, E.ally); if ((i + j) % 2) quiet(k, () => k.inst(`灭灯0${L.w}`, x, y, z, 0, () => { k.m(M.Metal, [.4, .41, .42]); k.box(0, .02, 0, L.w + .1, .09, L.d + .1, { b: 0 }); })); else k.lamp(x, y, z, { ...L, i: L.i * .5, c: [1, .86, .66] }); } k.at('room'); };
/** 壁灯：朝 +z */
export const sconce = (k: Kit, x: number, y: number, z: number, r: number, i: number, q = 5): void => { const body = (on: number): void => quiet(k, () => k.inst(`壁灯0${on}`, x, y, z, r, () => { k.m(M.Metal, [.3, .33, .34]); k.box(0, -.16, .03, .2, .34, .07, { bottom: true, b: .01 }); k.m(M.Plain, on ? on > 1 ? [1, .8, .55] : [.92, .97, 1] : [.24, .25, .25], on ? .95 : 0); k.box(0, -.12, .075, .13, .26, .05, { bottom: true, b: .01 }); })); k.at('room', 1, E.torch); body(1); k.put(x, y, z, r, () => k.shine(0, 0, .3, COLD, q * .55, 8)); k.at('room', 1, E.ally); body(i % 2 ? 0 : 2); if (i % 2 === 0) k.put(x, y, z, r, () => k.shine(0, 0, .3, [1, .82, .58], q * .34, 8)); k.at('room', 1, GONE); };
/** 只为看清轮廓的弱光：炸塌以后 */
export const seep = (k: Kit, pts: P3[], i = 26, r = 30, when: Era = GONE): void => { k.at('room', 1, when); for (const [x, y, z] of pts) k.shine(x, y, z, [.76, .85, 1], i, r); k.at('room'); };

// ───────── 岩体 ─────────
const tone = (x: number, z: number, q = 1): RGB => shade(ROCKC, 2.1 * q * (.84 + .28 * noise2(x / 5.2, z / 5.2, 73) + .16 * noise2(x / 1.4, z / 1.4, 74)));
/** 把整座避难所嵌在里面的岩体：从离地 3.4 米处横着切开，屋子是切面上的洞 */
export function mass(k: Kit): void {
  const B: R4 = [-18, -98, 524, 56], hy = (x: number, z: number): number => CUT + .1 * noise2(x / 4, z / 4, 71); k.at('room');
  k.shell(() => {
    k.m(M.Rock, ROCKC); const Q = CORE.r2 + .2, holes = ROOMS.map(([r]): R4 => [r[0] - .12, r[1] - .12, r[2] + .12, r[3] + .12]).concat([[CORE.x - Q, CORE.z - Q, CORE.x + Q, CORE.z + Q]]);
    for (const [a, b, c, d] of pieces(B, holes)) { const n = max(1, round((c - a) / 5)), m = max(1, round((d - b) / 5)); k.grid(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i): P3 => { const x = mix(a, c, i / n), z = mix(b, d, j / m); return [x, hy(x, z), z]; })), { flip: true, plan: true, crease: 70, dye: (j, i) => tone(mix(a, c, i / n), mix(b, d, j / m)) }); }
    /* 圆的反应堆室和方洞之间的四个角 */ const n = 96, W = Math.asin(9.25 / Q); /* 西边让出控制间 */ k.grid([0, 1].map(j => Array.from({ length: n + 1 }, (_, i): P3 => { const a = -PI + W + i / n * (TAU - W * 2), u = cos(a), v = sin(a), s = j ? Q / max(abs(u), abs(v)) : Q; const x = CORE.x + u * s, z = j && i % n === 0 ? (i ? 9.25 : -9.25) : CORE.z + v * s; return [x, hy(x, z), z]; })), { plan: true, crease: 70, dye: (j, i) => tone(i, j * 9) });
    const side = (p: P3[], flip: boolean): void => k.grid([0, .4, 1].map(t => p.map(q => [q[0], mix(hy(q[0], q[2]), -2.2, t), q[2]])), { flip, crease: 60, dye: (j, i) => tone(i * 2, j * 5, 1.5) }), line = (a: number, b: number, c: number, d: number): P3[] => { const m = round(hypot(c - a, d - b) / 6); return Array.from({ length: m + 1 }, (_, i) => [mix(a, c, i / m), 0, mix(b, d, i / m)]); };
    side(line(B[0], B[3], B[2], B[3]), true); side(line(B[2], B[3], B[2], B[1]), true); side(line(B[2], B[1], B[0], B[1]), true); side(line(B[0], B[1], B[0], B[3]), true);
  });
}
/** 毛坯石洞的一面墙：沿 (a → b) 走，凹凸不平，露着锚杆和喷过一半的混凝土 */
export function crag(k: Kit, a: [number, number], b: [number, number], h: number, seed: number, when: Era = LIVE, y0 = -.2, grey = .4, zone = 'room'): void {
  const L = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = max(2, round(L / 1.3)), m = max(2, round(h / 1.1)); k.at(zone, 0, when); if (h > CUT + .5 && zone === 'room') k.shell(() => { const q = .8; k.m(M.Rock, shade(ROCKC, 2)); k.quad([b[0] + u[1] * q, CUT - .5, b[1] - u[0] * q], [a[0] - b[0], 0, a[1] - b[1]], [0, h - CUT + .5, 0]); }); k.m(M.Rock, ROCKC);
  k.grid(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i): P3 => { const s = i / n * L, y = mix(y0, h, j / m), q = (i % n ? 1 : 0) * (.45 * noise2(s / 2.4 + seed, y / 2.1, 91) + .22 * noise2(s / .9, y / .8 + seed, 92)); return [a[0] + u[0] * s - u[1] * q, y, a[1] + u[1] * s + u[0] * q]; })), { crease: 32, dye: (j, i) => { const w = noise2(i / 5 + seed * 3, j / 4, 93) + grey > .5 ? 1 : 0, g = .8 + .3 * noise2(i / 3, j / 2 + seed, 94); return w ? shade(RAW, g * .92) : shade(ROCKC, g * 1.5); } });
  if (zone !== 'room') { k.at('room', 0, when); return; } k.at('room', 2, when); quiet(k, () => { for (let i = 0; i < L / 2.6; i++) for (let j = 0; j < h / 2.4; j++) { const s = 1.3 + i * 2.6 + (j % 2) * 1.1, y = 1.2 + j * 2.3; if (s > L - .4 || y > h - .4) continue; k.pose([a[0] + u[0] * s, y, a[1] + u[1] * s], [0, -Math.atan2(u[1], u[0]), 0], () => k.inst('锚杆头', 0, 0, .3, 0, () => { k.m(M.Rust, [.42, .3, .22]); k.box(0, -.12, 0, .24, .24, .03, { b: 0, bottom: true }); k.box(0, -.03, .02, .06, .06, .16, { b: 0, bottom: true }); })); } }); k.at('room', 0, when);
}

// ───────── 菌斑 ─────────
/** 一片菌斑：平铺在 xz 平面，中间略鼓，边上伸出细条。半径约 1 */
const patch = (k: Kit, v: number, cold: boolean): void => k.inst(`菌斑${v % 6}${cold ? '冻' : ''}`, 0, 0, 0, 0, () => { const n = 26, R = (a: number): number => .62 + .3 * noise2(cos(a) * 1.4 + v * 7, sin(a) * 1.4, 85) + .26 * max(0, noise2(cos(a) * 4 + v, sin(a) * 4 + v * 3, 86)); k.m(M.Flesh, STAIN); k.grid([0, .34, .7, 1].map((q, j) => Array.from({ length: n }, (_, i): P3 => { const a = -i / n * TAU, r = R(a) * q; return [cos(a) * r, j === 3 ? -.012 : .012 + .05 * (1 - q) * (1 + .7 * noise2(i, j, 87)), sin(a) * r]; })).reverse(), { close: true, crease: 80, dye: j => { const c = mx(GORE, STAIN, [0, .5, .85, 1][j] ?? 1); return [...(cold ? mx(c, FROST, .5) : c), 1]; } }); });
export const blot = (k: Kit, v: number, p: P3, r: P3, s: number, when?: Era): void => { for (const [w, cold] of [[HIVE, false], [[509, 511], true]] as [Era, boolean][]) { k.at('room', 1, when ?? w); quiet(k, () => k.pose(p, r, () => k.pose([0, 0, 0], [0, v * 1.9, 0], () => patch(k, v, cold), s))); if (when) break; } };
/** 一间屋里的菌斑：地上、三面墙上。dens 是每平方米几片，near 是离反应堆近的程度 */
export function mould(k: Kit, [x0, z0, x1, z1]: R4, h: number, dens: number, seed: number, big = 1): void {
  const r = rng(seed), A = (x1 - x0) * (z1 - z0), W = x1 - x0, D = z1 - z0, q = .14; for (let i = 0; i < min(170, A * dens); i++) { const e = r() < .5, x = e ? mix(x0 + .3, x1 - .3, r()) : r() < .5 ? x0 + .3 + r() * .8 : x1 - .3 - r() * .8, z = e ? r() < .5 ? z0 + .3 + r() * .8 : z1 - .3 - r() * .8 : mix(z0 + .3, z1 - .3, r()); blot(k, i, [x, .012 + i % 5 * .002, z], [0, 0, 0], min(min(W, D) * .4, (.35 + r() * r() * 1.5) * big)); }
  for (const [n, f] of [[W, (s: number, y: number): [P3, P3] => [[x0 + s, y, z0 + q], [H2, 0, 0]]], [D, (s: number, y: number): [P3, P3] => [[x0 + q, y, z0 + s], [0, 0, -H2]]], [D, (s: number, y: number): [P3, P3] => [[x1 - q, y, z0 + s], [0, 0, H2]]]] as [number, (s: number, y: number) => [P3, P3]][]) for (let i = 0; i < min(80, n * h * dens * .8); i++) { const y = .3 + (h - .8) * r() ** 1.6, [p, a] = f(.4 + r() * (n - .8), y); blot(k, i + 3, p, a, min(y + .1, (.3 + r() * r() * 1.3) * big)); }
}

// ───────── 炸塌以后 ─────────
/** 一间塌了的屋：断墙、碎石堆、掉下来的顶板 */
export function ruin(k: Kit, R: R4, h: number, seed: number, o: { fill?: number; sides?: string } = {}): void {
  const [x0, z0, x1, z1] = R, W = x1 - x0, D = z1 - z0, r = rng(seed), F = (o.fill ?? .4) * min(h, 6), Y = (x: number, z: number): number => max(.02, F * (.75 + .9 * noise2(x / 5 + seed, z / 5, 95) + .45 * noise2(x / 1.7, z / 1.7 + seed, 96))); k.at('room', 0, GONE);
  /* 屋子四周露出来的岩石 */ k.shell(() => { k.m(M.Rock, shade(ROCKC, 1.7)); const q = .13, a = x0 - q, b = z0 - q, c = x1 + q, d = z1 + q, y = -.6, u = CUT - y + .02; k.quad([a, y, b], [c - a, 0, 0], [0, u, 0], 4); k.quad([c, y, d], [a - c, 0, 0], [0, u, 0], 4); k.quad([a, y, d], [0, 0, b - d], [0, u, 0], 4); k.quad([c, y, b], [0, 0, d - b], [0, u, 0], 4); k.floor((a + c) / 2, (b + d) / 2, c - a, d - b, y, true, 6); }); k.at('room', 0, GONE);
  { const n = max(1, round(W / 12)), m = max(1, round(D / 12)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.shine(mix(x0, x1, (i + .5) / n), min(h, 8) + 4.5, mix(z0, z1, (j + .5) / m), [.84, .9, 1], 44, 34); }
  quiet(k, () => {
    const n = max(3, round(W / 1.9)), m = max(3, round(D / 1.9)); k.m(M.Dirt, [.3, .28, .25]); k.grid(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i): P3 => { const x = mix(x0, x1, i / n), z = mix(z0, z1, j / m); return [x, Y(x, z), z]; })), { flip: true, plan: true, crease: 78, dye: (j, i) => shade([.36, .335, .3], .72 + .4 * noise2(i / 2 + seed, j / 2, 97)) });
    const seg = (a: number, b: number, c: number, d: number, s: boolean): void => { const L = hypot(c - a, d - b), q = -Math.atan2(d - b, c - a); for (let t = 0; t < L;) { const w = min(L - t, 1.6 + r() * 4), g = (s ? .5 : 1) * CUT * (.35 + r() * .75); if (r() > .16) k.put(a + (c - a) * (t + w / 2) / L, 0, b + (d - b) * (t + w / 2) / L, q, () => { k.m(M.Concrete, shade([.5, .49, .46], .7 + r() * .3)); k.pose([0, 0, 0], [(r() - .5) * .12, 0, (r() - .5) * .05], () => k.box(0, -.3, 0, w - .06, g, .26, { b: 0 })); }); t += w; } }, S = o.sides ?? 'nswe';
    if (S.includes('n')) seg(x0, z0, x1, z0, false); if (S.includes('w')) seg(x0, z0, x0, z1, false); if (S.includes('e')) seg(x1, z0, x1, z1, false); if (S.includes('s')) seg(x0, z1, x1, z1, true);
    k.at('room', 1, GONE); for (let i = 0; i < min(90, W * D / 9); i++) { const x = mix(x0 + .6, x1 - .6, r()), z = mix(z0 + .6, z1 - .6, r()); waste(k, i % 7, x, Y(x, z) + .1, z, .5 + r() * 1.1, (r() - .5) * .9); }
    for (let i = 0; i < min(16, W * D / 46); i++) { const x = mix(x0 + 1.5, x1 - 1.5, r()), z = mix(z0 + 1, z1 - 1, r()), w = min(W, 2 + r() * 4), d = min(D, 1.6 + r() * 3); k.pose([x, Y(x, z) + .5, z], [(r() - .5) * .9, r() * TAU, (r() - .5) * .9], () => { k.m(M.Concrete, shade([.52, .5, .47], .7 + r() * .35)); k.box(0, -.16, 0, w, .32, d, { bottom: true, b: .02 }); k.m(M.Rust, [.32, .2, .13]); for (let j = 0; j < 4; j++) k.pipe([[w / 2 - .1, -.05, (j / 3 - .5) * d * .8], [w / 2 + .5 + r() * .5, r() * .5 - .3, (j / 3 - .5) * d * .8]], .018, 4); }); }
  }); k.at('room');
}
export { abs, cos, H2, hypot, max, min, mix, mx, noise2, noise3, PI, quiet, rng, round, shade, sin, T, TAU };
export type { Era, R4 };
void SICK; void PI;
