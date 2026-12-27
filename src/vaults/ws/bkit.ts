// 旧太空电梯基座内部的共用件：环形楼面、弧墙、主缆外壳、四十八股缆、爬升车、护栏、瓦砾。尺寸和地图上的外观一致（shared/anchor.ts、scenes/waste/core.ts）。依据和推测见 docs/cloud/资料-太空电梯.md。
// 局部坐标：原点在主缆中线，y 从本层楼面算起，+x 朝东，+z 朝南。剖切面在 z = 0，正好把主缆剖成两半。
import { M, type Kit, type Lod, type RGB } from '../kit.ts';
import { hash3, smooth } from '../../shared/noise.ts';
import { abs, cos, H2, max, min, PI, quiet, round, sin, TAU, type Era } from '../hy/frame.ts';
import { person } from '../people.ts';
export { abs, cos, H2, hash3, max, min, person, PI, quiet, round, sin, smooth, TAU, type Era };
/** 繁荣纪元；战争以后 */ export const GOOD: Era = [-1e9, -2], BAD: Era = [-1, 1e9];
/** 主缆外壳的半径、导轨面、环形楼面的内沿、外墙、锚井 */ export const RC = 150, RR = 161, RI = 190, RW = 236, RP = 262;
export const CON: RGB = [.52, .51, .48], CONL: RGB = [.62, .61, .58], CONDK: RGB = [.36, .355, .34], SKIN: RGB = [.6, .63, .66], INN: RGB = [.3, .315, .33], CARB: RGB = [.075, .08, .088], STL: RGB = [.44, .46, .48], CAST: RGB = [.2, .205, .215], BRT: RGB = [.72, .73, .74], YEL: RGB = [.72, .5, .1], ORG: RGB = [.8, .3, .1], CER: RGB = [.8, .81, .82], GLD: RGB = [.72, .5, .22], RST: RGB = [.42, .25, .15], NAVY: RGB = [.13, .18, .26], SANDC: RGB = [.5, .45, .37], WARM: RGB = [1, .9, .76], COOL: RGB = [.86, .94, 1];
export const mul = (c: RGB, v: number): RGB => [c[0] * v, c[1] * v, c[2] * v], on = (k: Kit): boolean => k.state < -1;
export const at = (r: number, a: number): [number, number] => [cos(a) * r, sin(a) * r];
/** 离正东多少弧度：主缆往东倒，东边砸得最狠 */ export const east = (a: number): number => abs(((a / TAU + .5) % 1 + 1) % 1 - .5) * TAU;
/** 转到方位角 a：里面 +x 朝外，+z 是逆着罗盘的切线 */ export const sec = (k: Kit, a: number, fn: () => void): void => k.put(0, 0, 0, -a, fn);
/** 一圈弧面。out 朝外，不然朝里 */
export const cyl = (k: Kit, r: number, y0: number, y1: number, out: boolean, a0 = 0, a1 = TAU, r1 = r): void => { const n = max(2, round((a1 - a0) / TAU * 96)); k.grid([[r, y0], [r1, y1]].map(([R, y]) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cos(a) * R, y, sin(a) * R]; })), { flip: out }); };
/** 环形平板，方位角从正东往南转 */ export const disc = (k: Kit, r0: number, r1: number, y: number, up: boolean, a0 = 0, a1 = TAU): void => k.ring(r0, r1, a0 + H2, a1 + H2, y, up);
/** 一道方箍：上下、里外四面 */ export const hoop = (k: Kit, r0: number, r1: number, y0: number, y1: number, a0 = 0, a1 = TAU): void => { cyl(k, r1, y0, y1, true, a0, a1); cyl(k, r0, y0, y1, false, a0, a1); disc(k, r0, r1, y1, true, a0, a1); disc(k, r0, r1, y0, false, a0, a1); };
/** 沿一圈摆 n 件。keep：荒废以后还剩几成；lost：正东两侧多少弧度以内全没了 */
export function around(k: Kit, n: number, r: number, fn: (i: number, ok: boolean) => void, o: { off?: number; keep?: number; seed?: number; skip?: (i: number, a: number) => boolean; lost?: number; lod?: Lod; y?: number; when?: Era } = {}): void {
  for (let i = 0; i < n; i++) { const a = (i + (o.off ?? 0)) / n * TAU; if (o.skip?.(i, a)) continue; const ok = hash3(i, o.seed ?? round(r), 901) < (o.keep ?? .6) && east(a) > (o.lost ?? 0); k.at('room', o.lod ?? 1, o.when ?? (ok ? undefined : GOOD)); k.put(cos(a) * r, o.y ?? 0, sin(a) * r, -a, () => fn(i, ok)); }
  k.at('room', 1);
}
/** 一个扇区里一排排地摆：a0–a1 弧度，r0–r1 米，dr 排距，ds 间距。里面 +x 朝外 */
export function rows(k: Kit, a0: number, a1: number, r0: number, r1: number, dr: number, ds: number, fn: (i: number, j: number, ok: boolean) => void, o: { keep?: number; seed?: number; lost?: number; when?: Era } = {}): void {
  for (let j = 0, r = r0; r <= r1 + .01; j++, r += dr) { const n = max(1, Math.floor((a1 - a0) * r / ds)); for (let i = 0; i < n; i++) { const a = a0 + (i + .5) / n * (a1 - a0), ok = hash3(i, j, o.seed ?? 77) < (o.keep ?? .5) && east(a) > (o.lost ?? 0); k.at('room', 1, o.when ?? (ok ? undefined : GOOD)); k.put(cos(a) * r, 0, sin(a) * r, -a, () => fn(i, j, ok)); } }
  k.at('room', 1);
}
/** 一圈护栏：两道横杆，每六米一根立柱 */
export const guard = (k: Kit, r: number, y: number, when?: Era, a0 = 0, a1 = TAU): void => quiet(k, () => { k.at('room', 1, when); k.m(M.Metal, YEL); const n = max(3, round((a1 - a0) / TAU * 80)); for (const q of [.6, 1.15]) k.pipe(Array.from({ length: n + 1 }, (_, i) => { const [x, z] = at(r, a0 + (a1 - a0) * i / n); return [x, y + q, z]; }), .05, 4); for (let i = 0, m = max(2, round((a1 - a0) * r / 6)); i < m; i++) { const a = a0 + (a1 - a0) * i / m, [x, z] = at(r, a); k.inst('环栏柱', x, y, z, 0, () => { k.m(M.Metal, YEL); k.box(0, 0, 0, .1, 1.18, .1, { b: 0 }); }); } });
/** 一圈灯。只在繁荣纪元亮，荒废以后灯箱还在 */
export function lampring(k: Kit, n: number, r: number, y: number, o: { i?: number; r?: number; w?: number; c?: RGB; off?: number; lost?: number } = {}): void {
  for (let i = 0; i < n; i++) { const a = (i + (o.off ?? .5)) / n * TAU, [x, z] = at(r, a), w = o.w ?? 5; k.at('ceil', 1, GOOD); k.lamp(x, y, z, { w, d: w * .24, rot: -a + H2, i: o.i ?? 60, r: o.r ?? 40, c: o.c ?? COOL }); if (east(a) < (o.lost ?? .5)) continue; k.at('ceil', 1, BAD); quiet(k, () => k.inst(`灭灯${w}`, x, y, z, -a + H2, () => { k.m(M.Metal, [.3, .29, .27]); k.box(0, 0, 0, w + .1, .2, w * .24 + .1, { bottom: true, b: 0 }); })); }
  k.at('room', 1);
}
/** 荒废以后没有灯，剖面里补一圈很弱的冷光，看得出轮廓 */
export const dusk = (k: Kit, y: number, i = 26, n = 10, R = [90, 205], r = 70): void => { k.at('room', 1, BAD); for (const q of R) for (let j = 0; j < n; j++) { const [x, z] = at(q, (j + .5) / n * TAU); k.shine(x, y, z, [.74, .82, 1], i, r); } k.at('room', 1); };

// ───────── 主缆 ─────────
/** 第 i 股缆在地面以上 Y 米处离中线多远。地面以下往外散开，和地图上的一致 */
export const strandR = (i: number, Y: number): number => { const row = i % 3; if (Y >= 40) return 112 + ((row ? 62 : 108) - 112) * smooth(40, 130, Y); const y1 = -270 + row * 26, r1 = 150 + row * 32; return 112 + (r1 - 112) * min(1, max(0, (30 - Y) / (30 - y1))) ** 1.5; };
export const strandA = (i: number): number => (i + .5) / 48 * TAU, /** 战争里断了的 */ snapped = (i: number): boolean => hash3(i, 1, 202) < .42;
/** 穿过这一层的四十八股缆。Y 是楼面离地多高 */
export function strands(k: Kit, Y: number, h: number, r = 1.7): void {
  for (let i = 0; i < 48; i++) { const a = strandA(i), pts = Array.from({ length: h > 90 ? 9 : 4 }, (_, j, ) => { const y = h * j / (h > 90 ? 8 : 3), R = strandR(i, Y + y); return [cos(a) * R, y, sin(a) * R]; }); k.at('room', 0, snapped(i) ? GOOD : undefined); k.m(M.Metal, CARB); k.pipe(pts, r, 10); k.at('room', 1, snapped(i) ? GOOD : undefined); quiet(k, () => { for (let y = 5; y < h - 2; y += 14) { const R = strandR(i, Y + y); k.inst('缆箍', cos(a) * R, y, sin(a) * R, -a, () => { k.m(M.Metal, STL); k.cyl(0, 0, 0, r + .22, .8, { n: 10, bottom: true }); }); } }); }
  k.at('room', 1);
}
/** 中央的检修井：电力母线、信号缆、一部检修电梯。r 是井壁半径 */
export function shaft(k: Kit, h: number, r = 14): void {
  k.at('room'); k.m(M.Metal, INN); cyl(k, r, 0, h, true); cyl(k, r - .5, 0, h, false); k.at('room', 1); quiet(k, () => { k.m(M.Metal, GLD); for (let i = 0; i < 6; i++) { const [x, z] = at(9.5, (i + .5) / 6 * TAU); k.pipe([[x, 0, z], [x, h, z]], .7, 10); } k.m(M.Metal, YEL); for (const s of [-1, 1]) k.box(s * 3.2, 0, -1, .4, h, .4, { b: 0 }); }); k.m(M.Metal, CER); k.box(0, h * .3, -1, 5.6, 6, 4.4, { b: .1, bottom: true });
}
/** 一辆爬升车：六节，一百四十四米。+x 朝外，x = 0 是导轨面 */
export const climber = (k: Kit, name = '爬升车', lit = true): void => k.inst(name, 0, 0, 0, 0, () => {
  for (let i = 0; i < 6; i++) { const y = 2 + i * 24; k.m(M.Metal, CER); k.box(13, y, 0, 16, 21.5, 15, { bottom: true, b: 1 }); k.m(M.Metal, STL); k.box(4, y + 2, 0, 3, 17, 10, { bottom: true, b: .1 }); for (const q of [5, 15]) for (const s of [-1, 1]) k.pose([2, y + q, s * 4.2], [H2, 0, 0], () => k.cyl(0, -1.4, 0, 2.2, 2.8, { n: 16, bottom: true })); k.m(M.Metal, ORG); k.box(13, y + 20.6, 0, 16.2, .5, 15.2, { bottom: true, b: 0 }); k.m(M.Plain, lit ? [.85, .9, .95] : [.06, .07, .08], lit ? .5 : 0); if (i > 1) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) k.box(7.6 + j * 3.6, y + 8, s * 7.52, 2.2, 5, .1, { bottom: true, b: 0 }); else k.box(21.1, y + 5, 0, .12, 10, 9, { bottom: true, b: 0 }); if (i < 5) { k.m(M.Metal, CAST); k.cyl(13, y + 21.4, 0, 4, 2.8, { n: 16 }); } }
  k.m(M.Metal, NAVY); k.box(13, 0, 0, 28, 1.4, 32, { bottom: true, b: .1 });
});
// ───────── 荒废 ─────────
/** 一堆碎楼板和钢筋 */
export const heap = (k: Kit, x: number, z: number, r = 0, s = 1, y = 0): void => { k.at('room', 1, BAD); k.inst('瓦砾堆', x, y, z, r, () => { const g = (i: number, j: number) => hash3(i, j, 733); for (let i = 0; i < 15; i++) { const a = g(i, 1) * TAU, d = 7 * g(i, 2) ** .7, t = 1 - d / 9; k.m(M.Concrete, mul(CON, .7 + .4 * g(i, 3))); k.pose([cos(a) * d, t * 2.4 * g(i, 4) - .2, sin(a) * d], [g(i, 5) - .5, g(i, 6) * 6, g(i, 7) - .5], () => k.box(0, 0, 0, 2 + 4 * g(i, 8), .5 + .7 * g(i, 9), 1.6 + 3 * g(i, 10), { bottom: true, b: .06 })); } k.m(M.Rust, RST); for (let i = 0; i < 9; i++) { const a = g(i, 11) * TAU, d = 6 * g(i, 12); k.pipe([[cos(a) * d, 0, sin(a) * d], [cos(a) * d + 2 * (g(i, 13) - .5), 2.6 + 2 * g(i, 14), sin(a) * d + 2 * (g(i, 15) - .5)]], .07, 4); } }, s); k.at('room', 1); };
/** 漫进来的沙 */
export const sand = (k: Kit, x: number, z: number, rx: number, rz: number, h: number): void => { k.at('room', 1, BAD); k.put(x, 0, z, 0, () => { k.m(M.Dirt, SANDC); const n = 36, m = 9; k.grid(Array.from({ length: m + 1 }, (_, j) => { const q = j / m; return Array.from({ length: n }, (_, i) => { const a = i / n * TAU, w = 1 + .16 * sin(a * 3 + x) + .08 * sin(a * 5 + z); return [cos(a) * rx * q * w, .03 + h * cos(q * H2) ** 2 * (1 + .12 * sin(a * 2 + q * 5)), sin(a) * rz * q * w]; }); }), { close: true, plan: true }); }); k.at('room', 1); };
/** 站着、走着、干活的人。只在繁荣纪元 */
export const people = (k: Kit, n: number, r0: number, r1: number, o: { suit?: number; pose?: 'stand' | 'walk' | 'work' | 'sit'; seed?: number; y?: number; a0?: number; a1?: number } = {}): void => { k.at('room', 1, GOOD); const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, s = o.seed ?? 5; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + .2 + .6 * hash3(i, s, 41)) / n, r = r0 + (r1 - r0) * hash3(i, s, 42), [x, z] = at(r, a); person(k, x, z, hash3(i, s, 43) * TAU, o.pose ?? (['stand', 'walk'] as const)[i & 1], o.suit ?? i % 3, o.y); } k.at('room', 1); };
/** 大屏幕：+z 朝外看。荒废以后是黑的 */
export const screen = (k: Kit, name: string, x: number, y: number, z: number, r: number, w: number, h: number, c: RGB, ok = true): void => { for (const [lit, when] of [[true, GOOD], [false, BAD]] as const) { if (!lit && !ok) continue; k.at('room', 1, when); quiet(k, () => k.inst(`${name}${lit}`, x, y, z, r, () => { k.m(M.Metal, CAST); k.box(0, 0, 0, w + .6, h + .6, .5, { bottom: true, b: .05 }); k.m(M.Plain, lit ? mul(c, .22) : [.03, .035, .04], lit ? .5 : 0); k.quad([-w / 2, .3, .26], [w, 0, 0], [0, h, 0]); if (!lit) return; for (let i = 0; i < 26; i++) { const q = hash3(i, w | 0, 51), p = hash3(i, h | 0, 52), l = w * (.04 + .16 * hash3(i, 3, 53)); k.m(M.Plain, c, .8); k.quad([-w / 2 + q * (w - l), .6 + p * (h - 1), .29], [l, 0, 0], [0, max(.08, h * .018), 0]); } k.m(M.Plain, COOL, .8); for (let i = 0; i < 5; i++) { const x0 = -w / 2 + w * (.08 + .19 * i), H = h * (.2 + .4 * hash3(i, 5, 54)); k.pipe([[x0, h * .2, .3], [x0 + w * .05, h * .2 + H * .6, .3], [x0 + w * .1, h * .2 + H * .3, .3], [x0 + w * .15, h * .2 + H, .3]], max(.03, h * .006), 4); } })); if (lit) k.put(x, y, z, r, () => k.shine(0, h / 2, 2.5, c, w * h * .12, w * 1.6)); } k.at('room', 1); };

// ───────── 每层都有的壳 ─────────
/** 剖面上的实心断面：y0–y1，离中线 r0–r1，左右各一块。平时埋在楼板和墙里看不见 */
export const poche = (k: Kit, r0: number, r1: number, y0: number, y1: number, c: RGB = CONDK, when?: Era): void => { k.at('room', 0, when); quiet(k, () => { k.m(M.Concrete, c); for (const x of [-r1, r0]) k.quad([x, y0, -.06], [r1 - r0, 0, 0], [0, y1 - y0, 0]); }); };
/** 朝中线看、背对中线看：给屏幕和字用的转角 */ export const inward = (a: number): number => Math.atan2(-cos(a), -sin(a)), outward = (a: number): number => Math.atan2(cos(a), sin(a));
/** 地下一层：楼板、外墙、顶板、二十四根壁柱、断面 */
export function storey(k: Kit, h: number, o: { r0?: number; floor?: RGB; mat?: M; wall?: RGB; wallMat?: M; slab?: number; ribs?: number; open?: boolean; /** 荒废以后地板上盖满灰 */ bad?: boolean } = {}): void {
  const r0 = o.r0 ?? 14, t = o.slab ?? 4; k.at('room'); k.m(o.mat ?? M.Worn, o.floor ?? CONDK); disc(k, r0, RW + 1, 0, true); if (o.bad) { k.at('room', 0, BAD); k.m(M.Worn, CONDK); disc(k, r0, RW + 1, .03, true); k.at('room'); } k.m(o.wallMat ?? M.Concrete, o.wall ?? CON); if (!o.open) cyl(k, RW, 0, h, false); k.shell(() => { k.m(M.Concrete, CONDK); disc(k, r0, RP, -t, false); cyl(k, RP, -t, h, true); }); poche(k, r0, RP, -t, 0); poche(k, RW, RP, 0, h, mul(CONDK, .9)); k.at('ceil'); k.m(M.Concrete, mul(CON, .8)); disc(k, r0, RW, h, false); k.at('room');
  if (o.ribs !== 0) around(k, o.ribs ?? 24, RW - 1.6, () => k.inst(`壁柱${h}`, 0, 0, 0, 0, () => { k.m(M.Concrete, mul(CON, .92)); k.box(0, 0, 0, 3.2, h, 5, { b: .15 }); k.m(M.Metal, YEL); k.box(-1.7, 0, 0, .1, 2.4, 5, { b: 0 }); }), { off: .5, keep: 1 });
}
/** 主缆外壳连同导轨、环箍、辐条隔板。Y 是楼面离地多高 */
export function cable(k: Kit, Y: number, h: number, o: { keep?: number; lost?: number } = {}): void {
  const n = 16, m = max(1, round(h / 40)), dy = h / m, keep = o.keep ?? .7; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, ok = hash3(i, j + round(Y), 611) < keep && east((a + b) / 2) > (o.lost ?? 0), y0 = j * dy, y1 = y0 + dy; k.at('room', 0, ok ? undefined : GOOD); k.m(M.Metal, mul(SKIN, .92 + .14 * hash3(i, j, 612))); cyl(k, RC, y0, y1, true, a, b); k.m(M.Metal, INN); cyl(k, RC - 2.4, y0, y1, false, a, b); }
  for (let j = 0; j <= m; j++) { const y = min(h - 5, j * dy); k.at('room'); k.m(M.Metal, STL); hoop(k, RC - 14, RC + 7, y, y + 5); if (j % 2 && j < m || m === 1 && !j) continue; /* 辐条隔板：每股缆穿过一个滑环 */ k.m(M.Metal, mul(STL, .8)); hoop(k, 58, 66, y, y + 3); hoop(k, 104, 112, y, y + 3); around(k, 16, 0, () => k.inst('隔板辐条', 0, 0, 0, 0, () => { k.m(M.Metal, STL); k.box(76, 0, 0, 122, 2.6, 1.4, { bottom: true, b: .05 }); k.box(76, 1, 0, 122, .4, 3.4, { bottom: true, b: 0 }); }), { off: .5, keep: 1, y, lod: 0 }); }
  around(k, 8, RR - 3, () => k.inst(`爬升轨${h}`, 0, 0, 0, 0, () => { k.m(M.Metal, CAST); k.box(-3, 0, 0, 8, h, 7, { b: 0 }); k.m(M.Metal, BRT); for (const s of [-1, 1]) k.box(1.6, 0, s * 4.4, 1.2, h, 1.4, { b: 0 }); k.m(M.Metal, GLD); k.box(1.4, 0, 0, .6, h, 1, { b: 0 }); }), { off: .5, keep: 1, lod: 0 }); shaft(k, h);
}

/** 散在地上的碎板、玻璃碴、纸和断线 */
export function litter(k: Kit, n: number, r0: number, r1: number, s = 1, o: { lost?: number; y?: number } = {}): void {
  k.at('room', 1, BAD); quiet(k, () => { for (let i = 0; i < n; i++) { const a = hash3(i, s, 61) * TAU; if (east(a) < (o.lost ?? 0) + .03) continue; const r = r0 + (r1 - r0) * hash3(i, s, 62), [x, z] = at(r, a), v = i % 5; k.inst(`碎块${v}`, x, o.y ?? 0, z, hash3(i, s, 63) * 6, () => {
    const g = (q: number, j: number) => hash3(q, j, 640 + v); if (v < 2) for (let q = 0; q < 6; q++) { k.m(M.Concrete, mul(CON, .75 + .4 * g(q, 1))); k.pose([(g(q, 2) - .5) * 4, 0, (g(q, 3) - .5) * 4], [(g(q, 4) - .5) * .5, g(q, 5) * 6, (g(q, 6) - .5) * .5], () => k.box(0, -.1, 0, .3 + 1.5 * g(q, 7), .2 + .5 * g(q, 8), .3 + g(q, 9), { b: 0, bottom: true })); }
    else if (v === 2) { k.m(M.Metal, mul(STL, .7)); k.pose([0, .25, 0], [.2, 0, .12], () => k.box(0, 0, 0, 3.4, .06, 1.9, { b: 0, bottom: true })); k.pose([1.4, .1, 1.6], [-.1, .6, .05], () => k.box(0, 0, 0, 2.2, .06, 1.2, { b: 0, bottom: true })); }
    else if (v === 3) { k.m(M.Plain, [.06, .06, .065]); k.sweep([[-2.4, .1, .4], [-1, .1, -.6], [.3, .1, .5], [1.2, .1, -.2], [2.6, .1, .8]], .07, 5, { smooth: 3 }); }
    else for (let q = 0; q < 9; q++) { k.m(M.Plain, q & 1 ? [.5, .49, .45] : [.34, .4, .42]); k.pose([(g(q, 2) - .5) * 4, .03, (g(q, 3) - .5) * 4], [.03, g(q, 4) * 6, .04], () => k.box(0, 0, 0, .2 + .4 * g(q, 5), .02, .2 + .3 * g(q, 6), { b: 0 })); }
  }, .7 + .8 * hash3(i, s, 64)); } }); k.at('room', 1);
}
/** 顶上垂下来的断线和吊顶板 */
export function wires(k: Kit, n: number, r0: number, r1: number, h: number, s = 1, lost = 0): void {
  k.at('ceil', 1, BAD); quiet(k, () => { for (let i = 0; i < n; i++) { const a = (i + hash3(i, s, 71)) / n * TAU; if (east(a) < lost + .04) continue; const r = r0 + (r1 - r0) * hash3(i, s, 72), [x, z] = at(r, a), v = i % 3; k.inst(`垂线${h}${v}`, x, 0, z, hash3(i, s, 73) * 6, () => { const L = min(h * .75, 5 + 7 * v); k.m(M.Plain, [.05, .05, .055]); k.sweep([[-1, h, 0], [-.7, h - L * .5, .3], [.1, h - L * .9, .1], [.8, h - L * .7, -.4]], .09, 5, { smooth: 3 }); k.sweep([[.6, h, .3], [.5, h - L * .4, .5], [.7, h - L * .7, .3]], .06, 5, { smooth: 3 }); k.m(M.Metal, mul(STL, .6)); k.pose([.4, h - 1.6, .4], [.9, .3, .4], () => k.box(0, 0, 0, 2.6, .05, 1.3, { b: 0, bottom: true })); }); } }); k.at('room', 1);
}
/** 一层薄沙：几十个低沙堆 */
export const drift = (k: Kit, n: number, r0: number, r1: number, s = 1, lost = 0, h = .7): void => { for (let i = 0; i < n; i++) { const a = hash3(i, s, 81) * TAU; if (east(a) < lost + .12) continue; const [x, z] = at(r0 + (r1 - r0) * hash3(i, s, 82), a), q = 5 + 9 * hash3(i, s, 83); sand(k, x, z, q, q * (.5 + .5 * hash3(i, s, 84)), h * (.4 + hash3(i, s, 85))); } };
