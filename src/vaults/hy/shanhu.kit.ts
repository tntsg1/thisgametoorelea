// 珊瑚城剖面共用的画法：按章节亮灭的灯、玻璃和骨架、底座、气密模块和里面的住家。形体来自 scenes/city/sites/shanhu/form.ts，和地图上的同一套。
// 推测：模块是带圆角框的金属箱，两头开窗，门是水密的，门边有压力表和氧气面罩；家具照繁荣纪元的样子做，比理想城小一号。
import { LONG, SHORT, room, shell, stack, type Box, type Bulb } from '../../scenes/city/sites/shanhu/form.ts';
import { HUES, type Dome } from '../../scenes/city/sites/shanhu/plan.ts';
import { rng } from '../../shared/noise.ts';
import { Kit, M, type RGB } from '../kit.ts';
import { armchair, art, books, carpet, chair, coffee, cot, couch, credenza, dining, fine, kingBed, kitchen, part, shower, vanity, wardrobe, washer, wc } from '../lx/home.ts';
import { C, L, garden, person, seat, table } from '../lx/style.ts';
import { off, on } from './shanhu.plan.ts';
export const PI = Math.PI, TAU = PI * 2, cos = Math.cos, sin = Math.sin;
export { HUES, person };
export const mx = (a: RGB, b: RGB, t: number, k = 1): RGB => [0, 1, 2].map(i => Math.min(1, (a[i] + (b[i] - a[i]) * t) * k)) as RGB;
export const STEEL: RGB = [.6, .63, .65], RIB: RGB = [.78, .8, .8], BASE: RGB = [.4, .43, .46], SKIRT: RGB = [.2, .25, .31], DECKC: RGB = [.5, .53, .54], DARK: RGB = [.09, .1, .12], PIPE: RGB = [.55, .58, .6], WARN: RGB = [.84, .5, .16], RUST: RGB = [.36, .22, .15], SEA: RGB = [.42, .78, .84], HULL: RGB = [.16, .19, .23];
/** 模块外壳的六种颜色 */ export const BODY: RGB[] = [[.8, .82, .82], [.56, .66, .75], [.5, .53, .55], [.8, .76, .66], [.82, .66, .5], [.28, .38, .5]];

// ───────── 亮和灭 ─────────
/** 只在有电的章节里有的东西：灯、亮着的屏幕。at 是停电以后哪一章来电 */
export const pow = (k: Kit, at: number, fn: () => void): void => { const r = k.rnd; for (const e of on(at)) { k.rnd = rng(7); k.during(e, fn); } k.rnd = r; };
/** 只在停电的章节里有的 */ export const black = (k: Kit, at: number, fn: () => void): void => k.during(off(at), fn);
/** 照原样画，但是不发光、不登记灯：屏幕是黑的，灯罩是灰的 */
export function dull(k: Kit, fn: () => void): void {
  const n = k.lights.length, P = Kit.prototype, dim = (t: RGB | number | undefined): RGB => { const c = typeof t === 'number' || !t ? [.5, .5, .5] : t; return c.map(v => .05 + v * .16) as RGB; };
  k.m = function (mat, tint, emi) { return P.m.call(k, mat, emi ? dim(tint) : tint, 0); } as Kit['m']; k.inst = function (name, x, y, z, r, d, s) { P.inst.call(k, '灭' + name, x, y, z, r, d, s); } as Kit['inst'];
  fn(); delete (k as { m?: unknown }).m; delete (k as { inst?: unknown }).inst; k.lights.length = Math.min(k.lights.length, n);
}
/** 屏幕、仪表一类的东西：有电时亮着，停电时是黑的 */ export const both = (k: Kit, at: number, fn: () => void): void => { pow(k, at, fn); const r = k.rnd; k.rnd = rng(7); black(k, at, () => dull(k, fn)); k.rnd = r; };

// ───────── 穹顶 ─────────
export const circle = (r: number, n: number, y: number, a0 = 0): number[][] => Array.from({ length: n + 1 }, (_, i) => [cos(a0 + i / n * TAU) * r, y, sin(a0 + i / n * TAU) * r]);
/** 穹顶在高度 y0 到 y1 之间的骨架和玻璃。k 的原点在穹顶中心、海床高度 */
export function glassOf(k: Kit, d: Dome, y0: number, y1: number, zone = 'room'): void {
  const N = shell(d.R, d.R > 80 ? 9 : 7.5), w = .1 + d.R * .0016, inn = (...i: number[]) => { const y = i.reduce((a, v) => a + N.v[v][1], 0) / i.length; return y >= y0 && y < y1; };
  k.at(zone, 0); k.m(M.Metal, RIB); for (const [i, j, big] of N.e) if (inn(i, j)) k.pipe([N.v[i], N.v[j]], w * (big ? 1.7 : .95), big ? 6 : 4);
  k.at(zone, 1); k.m(M.Metal, STEEL); for (const [i, v] of N.v.entries()) if (inn(i)) k.inst(`节点${d.R}`, v[0], v[1], v[2], 0, () => { k.lathe([[.001, -w * 2.6], [w * 2, -w * 1.6], [w * 2.6, 0], [w * 2, w * 1.6], [.001, w * 2.6]], 8, { foot: false }); });
  k.at(zone, 0); k.clear(() => { k.m(M.Plain, SEA); for (const f of N.f) if (inn(...f)) for (let i = 1; i + 1 < f.length; i++) k.tri(N.v[f[0]], N.v[f[i]], N.v[f[i + 1]]); }); k.at('room');
}
/** 底座：里外两层壳夹着压舱水，坐进海床；顶上的圈梁压住玻璃。R0 是里壁的半径 */
export function collar(k: Kit, B: Bulb): void {
  const lo = B.b * 1.1 + 2, up = B.b * 1.03 + .6, h = B.h, R0 = B.b * .985, n = 36, w = Math.asin(3.9 / R0); /* 东西两头是主街的管道口 */ k.at('room'); for (const e of [0, PI]) { const o = { foot: false, a0: e + w, a1: e + PI - w }; k.shell(() => { k.m(M.Concrete, SKIRT); k.lathe([[lo + .4, -.3], [lo, h * .28]], n, o); k.m(M.Metal, BASE); k.lathe([[lo, h * .28], [up, h - .6]], n, o); }); k.m(M.Panel, [.56, .6, .62]); k.grid([-.3, h - .5].map(y => Array.from({ length: n + 1 }, (_, i) => { const a = e + w + (PI - w * 2) * i / n; return [cos(a) * (R0 - .1), y, sin(a) * (R0 - .1)]; })), { crease: 30 }); } k.m(M.Metal, STEEL); k.lathe([[up, h - .6], [up + .7, h - .6], [up + .7, h + .7], [R0, h + .72], [R0, h]], n * 2, { foot: false });
  k.at('room', 1); const N = Math.round(B.b / 3.2); k.m(M.Metal, STEEL); for (let i = 0; i < N; i++) { const a = (i + .5) / N * TAU; if (Math.abs(sin(a)) * lo < 5) continue; k.put(cos(a) * (up + .9), 0, sin(a) * (up + .9), -a, () => k.inst(`座肋${h}`, 0, 0, 0, 0, () => { k.m(M.Metal, STEEL); k.pose([0, -.2, 0], [0, 0, .2], () => k.box(1.2, 0, 0, 1.3, h + .2, .6, { bottom: true, b: .04 })); })); }
}
/** 地板：圆的，下面一层格栅梁 */
export function plate(k: Kit, R: number, m: M, c: RGB, o: { r0?: number; t?: number } = {}): void { const r0 = o.r0 ?? 0, t = o.t ?? .5; k.at('room'); k.m(m, c); k.ring(r0, R, 0, TAU, .001, true); k.shell(() => { k.m(M.Metal, BASE); k.ring(r0, R, 0, TAU, -t, false); k.grid([circle(R, 72, -t), circle(R, 72, 0)], { crease: 30, flip: true }); }); if (r0) { k.m(M.Metal, STEEL); k.grid([circle(r0, 48, -t), circle(r0, 48, 0)], { crease: 30 }); } }
/** 一圈栏杆：扶手和立杆，rot 起止角 */
export const ringRail = (k: Kit, R: number, y: number, n = Math.round(R * 2.2), gap?: (a: number) => boolean): void => { k.m(M.Metal, RIB); const P = circle(R, n, y); for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; if (gap?.(a)) continue; for (const h of [.55, 1.08]) k.pipe([[P[i][0], y + h, P[i][2]], [P[i + 1][0], y + h, P[i + 1][2]]], h > 1 ? .035 : .02, 5); k.pipe([[P[i][0], y, P[i][2]], [P[i][0], y + 1.08, P[i][2]]], .025, 4); } };
/** 一圈环形走道 */ export const ringWalk = (k: Kit, r0: number, r1: number, y: number, c: RGB = STEEL, inner = true, outer = false): void => { k.at('room'); k.m(M.Metal, c); k.ring(r0, r1, 0, TAU, y, true); k.ring(r0, r1, 0, TAU, y - .22, false); for (const [r, f] of [[r0, false], [r1, true]] as const) k.grid([circle(r, 64, y - .22), circle(r, 64, y)], { crease: 30, flip: f }); k.at('room', 1); if (inner) ringRail(k, r0 + .1, y); if (outer) ringRail(k, r1 - .1, y); };

// ───────── 模块 ─────────
export const dims = (q: Box) => { const long = q.hw > q.hd; return { long, hw: long ? LONG[0] : SHORT[0], hd: long ? LONG[1] : SHORT[1] }; };
/** 模块的外壳。局部坐标：x 沿圆周，+z 朝天井（门在这一面），-z 朝玻璃。roof 是天花板画在哪个分区 */
export function hull(k: Kit, long: boolean, h: number, v: number, roof = 'room', door = true, far = false, thin = far): void {
  const hw = long ? LONG[0] : SHORT[0], hd = long ? LONG[1] : SHORT[1], c = BODY[v % 6], fine2 = far ? 2 : 0, /* 光照格子比层高还粗的那几层，地板和墙一算进遮挡，整间屋就成了实心的 */ light = () => { if (thin) k.occ.length = 0; }, key = `${far ? '远' : thin ? '薄' : ''}${long ? '长' : '短'}${h.toFixed(2)},${v % 6}${door ? '门' : ''}`, dx = hw * .52, z0 = k.zone, sill = .98, head = Math.min(h - .5, 2.75);
  k.inst('舱' + key, 0, 0, 0, 0, () => {
    k.lod(0); k.m(M.Metal, c); k.box(0, 0, 0, hw * 2, .16, hd * 2, { bottom: true, b: 0 }); for (const s of [-1, 1]) k.box(s * (hw - .11), .16, 0, .22, h - .32, hd * 2, { b: 0, top: false });
    for (const e of [-1, 1]) { const z = e * (hd - .11), cut = e > 0 && door ? [dx - .68, dx + .68] : undefined; k.m(M.Metal, c); const bar = (a: number, b: number, y0: number, y1: number, t = .22) => { if (b - a > .02) k.box((a + b) / 2, y0, z, b - a, y1 - y0, t, { bottom: true, b: 0 }); }; const X = hw - .22; if (cut) { bar(-X, cut[0], .16, sill); bar(cut[1], X, .16, sill); bar(cut[0], cut[1], 2.4, head); } else bar(-X, X, .16, sill); bar(-X, X, head, h - .16); const n = long ? 4 : 3; for (let i = 0; i <= n; i++) { const x = -X + i * X * 2 / n; if (!cut || x < cut[0] - .2 || x > cut[1] + .2) { const a = Math.max(-X, x - .14), w = Math.min(X, x + .14) - a; if (far) for (const s of [-1, 1]) s > 0 ? k.quad([a, sill, z + .11], [w, 0, 0], [0, head - sill, 0]) : k.quad([a + w, sill, z - .11], [-w, 0, 0], [0, head - sill, 0]); else bar(a, a + w, sill, head); } } if (cut) for (const s of cut) bar(s - .09, s + .09, .16, head, .3); k.lod(fine2);
      k.m(M.Metal, STEEL); k.box(0, head - .02, e * (hd + .09), hw * 1.8, .1, .22, { bottom: true, b: 0 }); k.box(0, sill - .12, e * (hd + .12), hw * 1.8, .12, .26, { bottom: true, b: 0 }); k.lod(0); }
    k.lod(fine2); k.m(M.Metal, STEEL); for (const s of [-1, 1]) for (const e of [-1, 1]) k.box(s * (hw - .1), 0, e * (hd - .1), .32, h, .32, { b: 0 });
    k.lod(1); k.clear(() => { k.m(M.Plain, [.55, .78, .84]); for (const e of [-1, 1]) k.quad([-hw + .3, sill, e * (hd - .08)], [hw * 2 - .6, 0, 0], [0, head - sill, 0]); });
    if (door) { k.lod(1); k.m(M.Metal, WARN); k.put(dx - .68, 0, hd - .2, -1.9, () => { k.box(.6, .2, 0, 1.2, 2.16, .12, { bottom: true, b: .05 }); k.m(M.Metal, STEEL); k.pose([.6, 1.35, .08], [PI / 2, 0, 0], () => { k.lod(2); k.pipe(circle(.24, 12, 0), .025, 5); }); }); }
    light(); });
  k.inst(`舱顶${key}`, 0, 0, 0, 0, () => { k.lod(far ? 2 : 1); k.m(M.Metal, PIPE); k.pipe([[-hw + .5, h + .16, hd * .55], [hw - .5, h + .16, hd * .55]], .1, 6); k.m(M.Metal, STEEL); k.pipe([[-hw + .5, h + .13, hd * .55 - .32], [hw - .5, h + .13, hd * .55 - .32]], .06, 5); if (v % 3 === 0) k.box(hw * .3, h, -hd * .4, 1.4, .5, 1, { b: .04 }); light(); });
  if (roof) { k.at(roof, 0); k.inst(`舱盖${key}`, 0, 0, 0, 0, () => { k.lod(0); k.m(M.Metal, c); k.box(0, h - .16, 0, hw * 2 - .02, .16, hd * 2 - .02, { bottom: false, b: 0 }); k.m(M.Panel, [.8, .82, .82]); k.floor(0, 0, hw * 2 - .4, hd * 2 - .4, h - .17, false); light(); }); k.at(z0, 1); }
}
/** 模块顶上的灯：两条灯带 */
export const lampM = (k: Kit, long: boolean, h: number, c: RGB, i = 9, zone = 'room'): void => { const z0 = k.zone, w = k.when; k.at(zone, 1, w); k.inst(`舱灯${long ? 1 : 0}${h.toFixed(2)}${c}${i}`, 0, 0, 0, 0, () => { k.lod(1); for (const s of [-1, 1]) k.lamp(s * (long ? 2.9 : 2.3), h - .3, 0, { w: 2.6, d: .3, c, i, r: 7, shell: C.white }); }); k.at(z0, 1, w); };
/** 窗上放下来的卷帘，被屋里的灯照透：远看窗户是亮的，走近了从没放帘子的那几格看得见里面 */
const blind = (k: Kit, long: boolean, h: number, c: RGB, v: number): void => { const w = k.when, hw = (long ? LONG[0] : SHORT[0]) - .3, hd = (long ? LONG[1] : SHORT[1]) - .3, n = long ? 4 : 3, top = Math.min(h - .5, 2.75), W = hw * 2 / n; k.at('room', 1, w); k.inst(`卷帘${long ? 1 : 0}${h.toFixed(2)},${v}${c}`, 0, 0, 0, 0, () => { k.lod(1); for (const e of [-1, 1]) for (let i = 0; i < n; i++) { if ((i + v + (e > 0 ? 1 : 0)) % 4 === 0 || e > 0 && i === n - 1) continue; const y = .98 + [.0, .5, .9, .2][(i * 3 + v) % 4], x = -hw + i * W + .1; k.m(M.Plain, mx(c, [1, 1, 1], .2, .9), .42); if (e > 0) k.quad([x, y, hd], [W - .2, 0, 0], [0, top - y, 0]); else k.quad([x + W - .2, y, -hd], [.2 - W, 0, 0], [0, top - y, 0]); } }); };
const DUSK: RGB = [.42, .5, .6], SAGE: RGB = [.56, .62, .5], TERRA: RGB = [.72, .44, .32], CREAM: RGB = [.86, .83, .76], OAK: RGB = [.72, .56, .4];
const floorIn = (k: Kit, w: number, d: number, m: M, c: RGB) => { k.lod(0); k.m(m, c); k.floor(0, 0, w, d, .01); k.lod(1); };
/** 门边的一套：压力表、两只氧气面罩、手动阀 */
const airlock = (k: Kit, x: number, z: number): void => k.inst('门边', x, 0, z, 0, () => { k.lod(1); k.m(M.Metal, C.white); k.box(0, 1.1, -.06, .7, .9, .1, { bottom: true, b: .03 }); k.m(M.Plain, WARN); for (const s of [-.18, .18]) k.box(s, 1.16, -.16, .24, .34, .14, { bottom: true, b: .05 }); k.m(M.Metal, STEEL); k.pose([-.15, 1.78, -.12], [PI / 2, 0, 0], () => k.lathe([[.13, 0], [.13, .05], [.001, .055]], 14, { foot: false })); k.pipe([[.2, 1.7, -.1], [.2, 3, -.1]], .035, 6); });
/** 住家的布置：长模块四种、短模块三种。w、d 是室内的宽和深，门在 +z 墙上、靠 +x 一边 */
export const FLATS: ((k: Kit, h: number, v: number) => void)[] = [
  (k, h, v) => { floorIn(k, 12, 8, M.Wood, OAK); part(k, -1.9, -4, -1.9, 4, h, [5.2], { w: .9 }); part(k, -6, 1.1, -1.9, 1.1, h, [], { w: .9 }); kingBed(k, -4, -2.3, 0, [DUSK, TERRA, SAGE][v % 3], 1.7); wardrobe(k, -5.62, .1, PI / 2, 1.6, 2.4); shower(k, -5.2, 3.3, PI, 1.2, 1.1); wc(k, -3.6, 3.4, PI); vanity(k, -5.5, 1.8, PI / 2, 1.1, 1); couch(k, .5, -2.9, 0, 2.6, [SAGE, DUSK, CREAM][v % 3]); coffee(k, .5, -1.3, .8); carpet(k, .5, -1.5, 3, 2.4, DUSK, CREAM); kitchen(k, 5.6, -1.6, -PI / 2, 4, 2.3); dining(k, 1.2, 1.7, 1.8, 2, 0, CREAM); art(k, -1.76, 2.4, PI / 2, 1.2, .8, v, 1.4); },
  (k, h, v) => { floorIn(k, 12, 8, M.Fabric, [.46, .52, .56]); part(k, 1.6, -4, 1.6, 1.2, h, [2.4], { w: .9 }); part(k, -3, -4, -3, 4, h, [6.4], { w: .9 }); kingBed(k, 3.9, -2.3, 0, TERRA, 1.6); credenza(k, 5.6, -.4, -PI / 2, 1.2); cot(k, -5.2, -2.6, 0, SAGE); cot(k, -3.7, -2.6, 0, DUSK); wardrobe(k, -5.62, .4, PI / 2, 1.8, 2.3); shower(k, -5.2, 3.3, PI, 1.2, 1.1); wc(k, -3.7, 3.4, PI); couch(k, -.7, -3, 0, 2.6, DUSK); coffee(k, -.7, -1.5, .7); kitchen(k, -1.1, 3.6, PI, 3.2, 2.3); dining(k, -.8, .6, 1.8, 2, 0, SAGE); void v; },
  (k, h, v) => { floorIn(k, 12, 8, M.Wood, [.6, .46, .34]); part(k, -6, -.2, -2.2, -.2, h, [2.6], { w: .9 }); part(k, -2.2, -4, -2.2, 4, h, [5], { w: .9 }); kingBed(k, -4.1, -2.4, 0, SAGE, 1.6); washer(k, -5.6, 3.5, PI, 1); shower(k, -5.2, 1, 0, 1.2, 1.1); wc(k, -3, .5, 0); books(k, 0, -3.8, 0, 2.7, 2.3); armchair(k, -1, -2, .7, TERRA); armchair(k, 1, -2, -.7, DUSK); coffee(k, 0, -1.6, .6); kitchen(k, 5.6, -1.4, -PI / 2, 4, 2.3, CREAM); dining(k, 1, 1.2, 2.6, 3, 0, TERRA); garden(k, 2.6, -3.4, 1.6, .6); void v; },
  (k, h, v) => { floorIn(k, 12, 8, M.Fabric, [.56, .5, .44]); part(k, 2.2, -4, 2.2, 1, h, [2.4], { w: .9 }); kingBed(k, 4.1, -2.4, 0, DUSK, 1.6); wardrobe(k, 5.62, -.2, -PI / 2, 1.6, 2.3); part(k, -3.4, .6, -3.4, 4, h, [1.6], { w: .9 }); shower(k, -5.2, 3.3, PI, 1.2, 1.1); wc(k, -4, 3.4, PI); vanity(k, -5.5, 1.6, PI / 2, 1.1, 1); couch(k, -4.6, -3, 0, 2.4, TERRA); couch(k, -5.4, -1.2, PI / 2, 1.8, TERRA); coffee(k, -4, -1.3, .7); kitchen(k, -.8, 3.6, PI, 3.4, 2.3); dining(k, -.4, 0, 1.8, 2, 0, CREAM); credenza(k, -.6, -3.7, 0, 2.2); void v; },
  (k, h, v) => { floorIn(k, 9.4, 10.2, M.Wood, OAK); part(k, -4.7, -.6, 4.7, -.6, h, [3.1, 6.6], { w: .9 }); part(k, 0, -5.1, 0, -.6, h, [], { w: .9 }); kingBed(k, -2.4, -3.4, 0, DUSK, 1.7); wardrobe(k, -4.3, -1.7, PI / 2, 1.6, 2.3); cot(k, 1, -3.8, 0, SAGE); cot(k, 3.6, -3.8, 0, TERRA); part(k, -4.7, 2.4, -1.9, 2.4, h, [2], { w: .9 }); shower(k, -3.9, 4.4, PI, 1.2, 1.1); wc(k, -2.5, 4.5, PI); kitchen(k, -4.3, .9, PI / 2, 2.6, 2.3); couch(k, 3.4, .1, 0, 2.2, CREAM); dining(k, .2, 1.4, 1.8, 2, 0, SAGE); void v; },
  (k, h, v) => { floorIn(k, 9.4, 10.2, M.Fabric, [.44, .5, .54]); part(k, -.6, -5.1, -.6, 1.4, h, [5.2], { w: .9 }); kingBed(k, -2.7, -3.4, 0, SAGE, 1.7); wardrobe(k, -4.3, -.4, PI / 2, 1.8, 2.3); part(k, -4.7, 1.4, -.6, 1.4, h, [3], { w: .9 }); shower(k, -3.9, 4.4, PI, 1.2, 1.1); wc(k, -2.5, 4.5, PI); vanity(k, -4.2, 2.2, PI / 2, 1.1, 1); couch(k, 2.2, -4.2, 0, 2.6, TERRA); coffee(k, 2.2, -2.8, .7); books(k, 4.4, -1.6, -PI / 2, 2.7, 2.3); kitchen(k, 1.2, 1.2, 0, 2.6, 2.3); dining(k, 1.4, 3, 1.8, 2, 0, CREAM); void v; },
  (k, h, v) => { /* 单身的四人间：两边各一排上下铺式的睡舱，中间一张长桌 */ floorIn(k, 9.4, 10.2, M.Fabric, [.5, .47, .42]); for (const s of [-1, 1]) for (const z of [-3.9, -1.7]) cot(k, s * 3.9, z, 0, s > 0 ? DUSK : TERRA); wardrobe(k, 0, -4.8, 0, 3, 2.3); part(k, -4.7, 1.6, -1.2, 1.6, h, [2.4], { w: .9 }); shower(k, -3.9, 4.4, PI, 1.2, 1.1); wc(k, -2.3, 4.5, PI); washer(k, -4.3, 2.5, PI / 2, 1); dining(k, 0, -1.4, 2.6, 3, PI / 2, SAGE); armchair(k, 3.6, 1.2, -1.9, DUSK); void v; },
];
/** 种菜的模块：两排架子 */
const greens = (k: Kit, long: boolean, v: number): void => { const w = long ? 12 : 9.4, d = long ? 8 : 10.2; floorIn(k, w, d, M.Tile, [.62, .66, .64]); const n = Math.floor(d / 2.6); for (let j = 0; j < n; j++) { const z = (j - (n - 1) / 2) * 2.5; k.m(M.Metal, [.7, .72, .72]); for (const y of [.35, 1.15, 1.95]) { k.box(-.5, y, z, w - 2.6, .08, 1, { bottom: true, b: 0 }); } for (const s of [-1, 0, 1]) k.box(-.5 + s * (w / 2 - 1.35), 0, z, .06, 2.7, 1, { b: 0 }); const r = rng(v * 9 + j); for (const y of [.43, 1.23, 2.03]) for (let i = 0; i < (w - 3) * 2.2; i++) { const x = -.5 - (w - 3) / 2 + i / 2.2 + .2, t = .3 + r() * .18; k.m(M.Leaf, v % 2 ? [.3, .5, .2] : [.4, .56, .26]); for (const e of [-.26, .26]) { const a = r() * 6; k.quad([x - cos(a) * t / 2, y, z + e - sin(a) * t / 2], [cos(a) * t, 0, sin(a) * t], [0, t, 0]); } } } };
/** 工作间和机房：柜子、操作台、机组 */
const works = (k: Kit, long: boolean, v: number): void => { const w = long ? 12 : 9.4, d = long ? 8 : 10.2; floorIn(k, w, d, M.Metal, [.42, .45, .47]); k.m(M.Metal, v % 2 ? [.3, .42, .5] : [.62, .64, .63]); for (let i = 0; i < 3; i++) { const x = (i - 1) * w * .3; k.box(x, .1, -d / 2 + 1.1, w * .24, 2.2, 1.5, { bottom: true, b: .05 }); k.pipe([[x, 2.3, -d / 2 + 1.1], [x, 3, -d / 2 + 1.1], [x, 3, 0]], .12, 6); } k.m(M.Metal, STEEL); k.box(-w * .2, .8, d * .2, w * .4, .08, 1.1, { bottom: true, b: 0 }); for (const s of [-1, 1]) k.box(-w * .2 + s * w * .18, 0, d * .2, .1, .8, .9, { b: 0 }); };
/** 公用的模块：几张桌子、柜台、靠墙的绿植 */
const publicM = (k: Kit, long: boolean, v: number): void => { const w = long ? 12 : 9.4, d = long ? 8 : 10.2; floorIn(k, w, d, M.Floor, v % 2 ? [.7, .72, .72] : [.5, .56, .6]); k.m(M.Plain, C.white); k.box(-w * .2, 0, -d / 2 + 1.6, w * .5, 1.05, .7, { b: .04 }); k.m(M.Wood, OAK); k.box(-w * .2, 0, -d / 2 + .3, w * .55, 2.3, .4, { b: 0 }); for (let i = 0; i < 4; i++) { const x = (i % 2 ? 1 : -1) * w * .22, z = i > 1 ? d * .28 : -.2; table(k, x, z, 1.1); for (const s of [-1, 1]) seat(k, x + s * .95, z, -s * PI / 2, v % 2 ? C.navy : TERRA); } garden(k, w / 2 - .7, -d / 2 + 1.4, .8, 2); };
/** 一间模块的里面，粗做：给成百上千间用。画笔原点在模块地板下沿。far：离剖切面远的，家具走近了才画 */
export function inner(k: Kit, q: Box, h: number, full = false, far = false): void {
  const { long } = dims(q), v = q.seed % 97, draw = () => { fine(full); if (q.use === 3) greens(k, long, v % 3); else if (q.use === 2) works(k, long, v % 2); else if (q.use === 1) publicM(k, long, v % 2); else { FLATS[long ? v % 4 : 4 + v % 3](k, h - .34, full ? v : 0); if (full) airlock(k, (long ? 3.2 : 2.5) + 1.3, (long ? 4.2 : 5.3) - .24); } fine(true); };
  k.put(0, .16, 0, 0, () => { if (full) dull(k, draw); else k.inst(`${far ? '远' : ''}内${long}${q.use}${q.use === 3 ? v % 3 : q.use ? v % 2 : long ? v % 4 : v % 3},${h.toFixed(1)}`, 0, 0, 0, 0, () => { if (far) k.lod = function () { return Kit.prototype.lod.call(k, 2); } as Kit['lod']; dull(k, draw); delete (k as { lod?: unknown }).lod; /* 这几层的光照格子比隔墙和家具大得多，算进遮挡的话整间屋都成了实心的 */ k.occ.length = 0; }); });
}
/** 灯色：住家多半是暖的，公用的按穹顶的颜色，种菜的是紫红 */
export const tone = (q: Box, d: Dome): RGB => q.use === 3 ? [1, .5, .85] : q.use === 2 ? [1, .72, .46] : q.use === 1 ? mx(HUES[d.hue], [1, 1, 1], .5) : q.seed % 7 === 0 ? mx(HUES[d.hue], [1, 1, 1], .35) : q.seed % 3 ? L.warm : [1, .94, .84];
/** 第 f0 到 f1 层的模块。原点在穹顶中心的海床，floor 是这一层楼面的高度 */
export function modules(k: Kit, d: Dome, f0: number, f1: number, at: number, o: { full?: boolean; roof?: string; skip?: (q: Box) => boolean; H: number }): Box[] {
  /* 全貌正中的剖切面切得到的模块带全套；切不到的，外壳画简单些，家具走近了或者单看这一层才画 */ const far = (q: Box) => !o.full && Math.abs(q.z) > Math.abs(Math.sin(q.a)) * q.hw + Math.abs(Math.cos(q.a)) * q.hd + .3;
  const S = stack(d).filter(q => q.f >= f0 && q.f < f1 && !o.skip?.(q)); for (const q of S) { const { long } = dims(q); k.put(q.x, q.y, q.z, -q.a, () => { k.at('room', 1); hull(k, long, q.h, q.t * 5 + (q.f >> 2), o.roof ?? 'room', true, far(q), !o.full); k.at('room', 1); inner(k, q, q.h, o.full, far(q)); }); }
  pow(k, at, () => { for (const q of S) if ((q.seed * 13) % 11 < 9) k.put(q.x, q.y, q.z, -q.a, () => { lampM(k, dims(q).long, q.h, tone(q, d), o.full ? 9 : 8, o.roof === 'ceil' ? 'ceil' : 'room'); if (!o.full) blind(k, dims(q).long, q.h, tone(q, d), q.seed % 4); }); }); return S;
}
/** 玻璃里面能用的半径 */ export { room };
/** 一棵树：种在圆盆里 */ export const potTree = (k: Kit, x: number, z: number, h: number, v = 0): void => k.inst(`盆树${v % 3},${h}`, x, 0, z, v, () => { k.lod(1); k.m(M.Concrete, [.72, .73, .72]); k.lathe([[1.1, 0], [1.25, .6], [1.1, .62], [1.05, .5], [.001, .5]], 18, { foot: false }); k.m(M.Wood, [.36, .27, .2]); k.sweep([[0, .5, 0], [.08, h * .35, .05], [-.05, h * .62, .02]], t => .16 - t * .09, 7, { smooth: 2 }); const r = rng(v + 5); for (let i = 0; i < 7; i++) { const a = r() * TAU, e = .5 + r() * .9, y = h * (.5 + r() * .42); k.m(M.Leaf, [.24 + r() * .1, .42 + r() * .12, .18]); k.dome(cos(a) * e, y, sin(a) * e, .9 + r() * .5, .6 + r() * .3, .9 + r() * .5, 9, 4); } });
/** 停电时还剩下的一点光：手摇灯、荧光棒 */ export const candle = (k: Kit, x: number, y: number, z: number, i = 3, c: RGB = [1, .62, .3]): void => { k.m(M.Metal, DARK); k.box(x, y, z, .16, .06, .16, { bottom: true, b: 0 }); k.m(M.Plain, c, .8); k.box(x, y + .06, z, .1, .18, .1, { bottom: true, b: .02 }); k.shine(x, y + .4, z, c, i, 7); };
void chair;
