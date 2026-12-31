// 西帆港的街坊。港口区：黄土地上的窝棚（715）→ 一排排红砖洋房（759）→ 中间一段换成大理石楼（819）→ 被舰炮轰平（825）→ 废墟上又长出低矮的窝棚（843）→ 慢慢翻成砖楼。
// 港口区外面：登记工人住的一排排棚屋、像苔藓一样铺开的窝棚、老城的平顶房、工厂、山脊上的宅子。每一栋哪年盖、哪年塌是推测。
import { clamp } from '../../../../shared/noise.ts';
import { M, PAL, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { TIN } from '../../kit.ts';
import { C as MC, mx } from '../../pal.ts';
import { areaOf, type P } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import './face.ts';
import { CROSS, DEEP, LONG, PORT, T, burntAt, denseAt, dry, lateAt, lotAt, outAt, ps, pw, railD, ward, wn } from './plan.ts';

const { canvas, ceramic, concrete, graphite, hazard, olive, rust, sand, scarlet, soil, straw, vaultBlue } = MC, CG = Math.cos(PORT.g), SG = Math.sin(PORT.g);
const RED: RGB[] = [mx(rust, concrete, .24, .94), mx(rust, sand, .28, .98), mx(rust, graphite, .16, .96), mx(rust, canvas, .3, .92), mx(rust, concrete, .36, .9)], SLATE: RGB[] = [mx(mx(graphite, rust, .2), concrete, .3, .92), mx(rust, concrete, .3, .82), mx(mx(graphite, soil, .3), concrete, .42, .95), mx(rust, graphite, .3, .8), mx(rust, sand, .2, .9)];
const MARBLE: RGB[] = [mx(ceramic, sand, .18, 1.02), mx(ceramic, concrete, .22, 1), mx(ceramic, sand, .38, 1), mx(ceramic, rust, .1, 1)];
/** 刷了石灰水的墙 */ const LIME: RGB[] = [mx(ceramic, sand, .3, .98), mx(sand, ceramic, .45, 1), mx(mx(vaultBlue, olive, .3), ceramic, .64, .98), mx(mx(rust, sand, .45), ceramic, .38, .98), mx(mx(scarlet, sand, .5), ceramic, .6, .98), mx(hazard, ceramic, .6, .92)];
/** 黄泥墙 */ const MUD: RGB[] = [mx(sand, soil, .32, 1), mx(soil, sand, .5, 1), mx(sand, canvas, .4, .92), mx(rust, sand, .68, .95), mx(soil, canvas, .42, .98)];
const THATCH: RGB[] = [mx(straw, soil, .35, .9), mx(straw, graphite, .25, .85), mx(straw, canvas, .3, .95)], FLAT: RGB[] = [mx(sand, concrete, .5, .95), mx(rust, concrete, .6, .9), mx(concrete, canvas, .4, .95), mx(soil, concrete, .55, .95)], TARP: RGB[] = [mx(vaultBlue, ceramic, .16, 1.1), mx(vaultBlue, canvas, .3), mx(olive, canvas, .3, .95)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number }; interface Span { from?: number; to?: number }
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return dry(f.x, f.z) < R + 9 || lotAt(f.x, f.z, R * .85 + m) !== undefined || railD(f.x, f.z) < R * .8 + 7; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  if (barred(f) || o.from !== undefined && o.to !== undefined && o.to <= o.from) return undefined; const { r } = c, b: Bld = { ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, LIME)), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .4 + r() * .4, green: 0, soot: r() * .12, lit: .4, hive: 0, ...o }; c.out.push(b); return b;
}
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };
const heap = (c: Ctx, f: F, s: Span, tint: RGB[]) => put(c, { ...f, a: f.a * .96, b: f.b * .96 }, .9 + c.r() * 1.5, M.Rubble, 'plain', { ...s, mat: 'rubble', roof: 'rubble', tint: jit(c.r, pick(c.r, tint), .1), rtint: jit(c.r, pick(c.r, tint), .1), lit: 0, soot: .3 + c.r() * .5 });

/** 窝棚：一条一条挤着，铁皮、旧木板、黄泥墙，顶上是铁皮、草和油布 */
function maze(c: Ctx, s: Span, o: { thin?: number; tin?: number; size?: number; war?: number } = {}): void {
  const { r, bl } = c, k0 = o.size ?? 1; for (const u of lots(bl.lot, (2500 + r() * 2300) * k0, 2.8 + r() * 1.6, r)) for (const q of lots(u, (250 + r() * 250) * k0, 1.4 + r() * .9, r)) {
    if (r() < (o.thin ?? .05)) continue; const f0 = fit(q, 14, 5.4, .97); if (!f0 || f0.b < 1.5 || f0.a < 1.8) continue; const f = spin(r, f0, .15), k = r(), tin = r() < (o.tin ?? .42), t = r(), hit = r() < (o.war ?? 0) * .7;
    const g = put(c, f, k > .76 ? 5.1 : 2.55, M.Box, k > .95 ? 'slumflat' : 'shack', { ...s, to: hit ? Math.min(s.to ?? 9999, T.shell) : s.to, mat: tin ? pick(r, ['corrugated', 'rust', 'bark'] as Layer[]) : r() < .74 ? 'plaster' : 'brick', tint: jit(r, tin ? pick(r, r() < .85 ? TAN : TIN) : pick(r, r() < .74 ? MUD : r() < .5 ? LIME : RED), .13), tag: 'slum', roof: t < .56 ? 'corrugated' : t < .8 ? 'grass' as Layer : t < .88 ? 'plaster' : 'concrete_worn', rtint: jit(r, pick(r, t < .56 ? r() < .9 ? TAN : TIN : t < .8 ? THATCH : t < .82 ? TARP : TAN), .13), wear: .6 + r() * .35, lit: .1 + r() * .14 });
    if (g && hit && (s.to ?? 9999) > T.shell) { heap(c, f, { from: T.shell, to: T.regrow }, MUD); if (r() < .8) put(c, f, 2.5, M.Box, 'shack', { from: T.regrow, to: s.to, mat: 'corrugated', tint: jit(r, pick(r, TIN), .15), tag: 'slum', roof: 'corrugated', rtint: jit(r, pick(r, TIN), .15), wear: .8, lit: .12 }); }
  }
}
/** 登记工人的棚屋：工厂和码头统一盖的，一排一排，铁皮顶，一排十来间 */
function rows(c: Ctx, s: Span, war: number): void {
  const { r, bl } = c, tint = pick(r, r() < .5 ? RED : MUD), tin = pick(r, TIN); for (const q of lots(bl.lot, 620 + r() * 260, 3.4, r)) { if (r() < .05) continue; const f = fit(q, 26, 4.2, .93); if (!f || f.b < 2.2 || f.a < 6) continue; const hit = r() < war * .6; put(c, f, r() < .16 ? 5.6 : 2.9, M.House, 'shack', { ...s, to: hit ? T.shell : s.to, mat: r() < .6 ? 'brick' : 'plaster', tint: jit(r, tint, .08), roof: 'corrugated', rtint: jit(r, tin, .1), wear: .5, lit: .25 }); if (hit) { heap(c, f, { from: T.shell, to: T.regrow - 6 }, RED); put(c, f, 2.7, M.House, 'shack', { from: T.regrow - 6, to: s.to, mat: 'corrugated', tint: jit(r, pick(r, TIN), .1), roof: 'corrugated', rtint: jit(r, pick(r, TIN), .12), wear: .6, lit: .2 }); } }
}
/** 老城：狮族市民的平顶房，两三层，刷石灰水 */
function old(c: Ctx, s: Span): void {
  const { r, bl } = c; for (const q of lots(bl.lot, 210 + r() * 190, 1.5 + r(), r)) { if (r() < .05) continue; const f = fit(q, 9.5, 7.4, .96); if (!f || f.b < 2.4) continue; const fl = 1 + Math.floor(r() * 2.7), t = r(); put(c, f, fl * 3, t > .93 && f.b > 6 ? M.Ell : M.Box, t < .16 ? 'shop' : 'slumflat', { ...s, mat: r() < .2 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .6 ? LIME : r() < .7 ? MUD : RED), .09), rtint: jit(r, pick(r, FLAT), .1), lit: .3 }); }
}
/** 工厂区：锯齿顶的厂房、砖楼、烟囱、煤堆和料棚；空袭炸掉一部分（851） */
function mill(c: Ctx, s: Span): void {
  const { r, bl } = c; for (const q of lots(bl.lot, 3400 + r() * 5200, 9 + r() * 4, r)) { const f = fit(q, 54, 23, .9), t = r(), hit = r() < .24; if (!f || f.b < 6) continue; const to = hit ? T.raid : s.to, brick = r() < .6, g = { ...s, to, tint: jit(r, pick(r, brick ? RED : PAL.shed), .1), mat: (brick ? 'brick' : 'corrugated') as Layer, wear: .3 + r() * .25, soot: .12 + r() * .25, lit: .5 };
    if (t < .7) { const b = put(c, f, 7 + r() * 4, M.Shed, 'shed', { ...g, roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .12) }); if (b && !hit && r() < .3) c.out.push({ ...b, x: b.x + b.ux * (b.a + 4), z: b.z + b.uz * (b.a + 4), a: 1.7, b: 1.7, h: 24 + r() * 16, m: M.Chimney, sty: 'plain', mat: 'brick', tint: jit(r, RED[1]), seed: b.seed + 1 & 65535, lit: 0 }); } else put(c, { ...f, a: Math.min(f.a, 26), b: Math.min(f.b, 9) }, 3.6 * (2 + Math.floor(r() * 2)), M.Box, 'plant', { ...g, mat: 'brick', tint: jit(r, pick(r, RED), .08) });
    if (hit) { put(c, f, 8, M.Frame, 'plain', { from: T.raid, to: T.mend, mat: 'brick', tint: jit(r, RED[2], .1), keep: .4, wear: 1, soot: .8, lit: 0 }); heap(c, f, { from: T.raid, to: T.mend }, RED); put(c, f, 7.5, M.Shed, 'shed', { from: T.mend, mat: 'corrugated', tint: jit(r, pick(r, PAL.shed), .08), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .1), wear: .2, lit: .5 }); } }
}
/** 城缘的草顶土屋 */
function edge(c: Ctx, s: Span, k: number): void { const { r, bl } = c; for (const q of lots(bl.lot, 640 + r() * 700, 4, r)) { if (r() < k) continue; const f = fit(q, 6.5, 4.6, .6); if (!f || f.b < 2) continue; const th = r() < .62; put(c, spin(r, f, .5), r() < .12 ? 5 : 2.6, M.Box, 'shack', { ...s, mat: r() < .72 ? 'plaster' : 'bark', tint: jit(r, pick(r, MUD), .12), tag: 'slum', roof: th ? 'grass' as Layer : 'corrugated', rtint: jit(r, pick(r, th ? THATCH : TIN), .14), lit: .1 }); } }
/** 山脊上的大宅子：带院子，坡瓦顶 */
function manor(c: Ctx, s: Span): void { const { r, bl } = c; for (const q of lots(bl.lot, 2300 + r() * 2400, 12, r)) { if (r() < .42) continue; const f = fit(q, 13, 8, .7); if (!f || f.b < 4) continue; put(c, f, 3.4 * (2 + Math.floor(r() * 1.6)), M.House, 'house', { ...s, mat: 'plaster', tint: jit(r, pick(r, LIME), .06), roof: 'roof_tile', rtint: jit(r, pick(r, SLATE), .1), wear: .3, lit: .5 }); } }

/** 大理石楼的范围：总督府前面的大街两边 */
export const grand = (_s: number, t: number): boolean => t < AVE;
/** 宽石板大街的位置：它以内陆一侧是大理石区；靠码头一侧，s 小于 SHACK 的是窝棚区，其余是红砖洋房街 */
const AVE = -561, SHACK = -426;
/** 窝棚的灰褐色：黄土、旧木板、锈铁皮 */
const TAN: RGB[] = [mx(soil, concrete, .38, 1), mx(sand, soil, .42, .9), mx(canvas, soil, .4, .95), mx(rust, sand, .6, .85)];
/** 一段街坊里，哪些 t 是街（返回离最近一条街边缘多远） */
const onStreet = (s: number, t: number): number => { let d = 1e9; for (const c of CROSS) if (t < (c.t0 ?? 0) + 6) d = Math.min(d, Math.abs(s - c.s) - c.hw); for (const l of LONG) d = Math.min(d, Math.abs(t - l.t) - l.hw); return d; };
/** 炮击以后：一部分留着半截墙，其余是碎砖堆；废墟上窝棚先长出来，再一栋一栋翻成砖楼（推测） */
function aftermath(c: Ctx, f: F, h: number, pal: RGB[], walls: number): void {
  const { r } = c, { x, z, a, b } = f, clear = T.reopen + Math.floor(r() * 9), wall = r() < walls, dust = pal.map((q): RGB => mx(q, graphite, .34, .66)); if (wall) put(c, f, h, M.Frame, 'plain', { from: T.shell, to: clear + 7, mat: 'brick', tint: jit(r, pick(r, dust), .1), roof: 'concrete_worn', rtint: jit(r, mx(FLAT[2], graphite, .4, .7), .1), keep: .2 + r() * .3, wear: 1, soot: .95, lit: 0 }); heap(c, f, { from: T.shell, to: clear + (wall ? 7 : 0) }, dust);
  const at = Math.max(clear + (wall ? 7 : 0), T.regrow - 3 + Math.floor(r() * 6)), re = r() < .3 ? T.reopen + 1 + Math.floor(r() * 5) : 856 + Math.floor(r() * 60), k = 2 + Math.floor(r() * 2); if (re > at) for (let i = 0; i < k; i++) if (r() < .85) put(c, spin(r, { ...f, x: x + CG * a * ((i + .5) / k * 2 - 1), z: z + SG * a * ((i + .5) / k * 2 - 1), a: a / k * .92, b: b * (.55 + r() * .35) }, .3), r() < .16 ? 5 : 2.5, M.Box, 'shack', { from: at, to: re, mat: r() < .5 ? 'corrugated' : 'plaster', tint: jit(r, pick(r, r() < .5 ? TIN : MUD), .13), tag: 'slum', roof: 'corrugated', rtint: jit(r, pick(r, r() < .12 ? TARP : TIN), .15), wear: .8, lit: .14 });
  put(c, f, 3.1 * (2 + Math.floor(r() * 1.9)), M.Box, r() < .4 ? 'shop' : 'flatOld', { from: Math.max(re, clear + (wall ? 7 : 0)), mat: r() < .5 ? 'brick' : 'plaster', tint: jit(r, r() < .5 ? pick(r, RED) : pick(r, LIME), .08), roof: r() < .3 ? 'corrugated' : 'concrete_worn', rtint: jit(r, pick(r, r() < .3 ? TIN : FLAT), .1), wear: .35, lit: .45 });
}
/** 大理石区的瓦：浅灰为主，夹着红瓦 */ const TILE: RGB[] = [mx(concrete, graphite, .22, .95), mx(concrete, graphite, .36, .95), mx(rust, sand, .22, .9), mx(rust, concrete, .2, .86)];
/** 大理石区的一个街坊：前中后三排和一道侧翼围出院子，一角起塔楼，三到五层高低错开。先是红砖房，800 章前后换成白楼；
 *  825 章的重炮下几乎一碰就垮，只有三成带着破洞还立着 */
function marbleBlock(c: Ctx, s0: number, t0: number, s1: number, t1: number, up0: number): void {
  const { r } = c, W = s1 - s0, D = t1 - t0, red = r() < .4, roof = (): RGB => jit(r, TILE[(red ? 2 : 0) + Math.floor(r() * 2)], .06);
  const piece = (s: number, t: number, a: number, b: number, along: boolean, floors: number): void => {
    const [x, z] = pw(s, t), f: F = along ? { x, z, ux: -SG, uz: CG, a, b } : { x, z, ux: CG, uz: SG, a, b }, up = up0 + Math.floor(r() * 4), end = T.marble + Math.floor(r() * 12), white = jit(r, pick(r, MARBLE), .03), mh = 3.4 * floors + 3.4;
    put(c, f, 7.1, M.House, 'house', { from: up, to: end, mat: 'brick', tint: jit(r, pick(r, RED), .06), roof: 'roof_tile', rtint: jit(r, pick(r, SLATE), .08), wear: .2, lit: .6, tag: 'xfred' });
    put(c, f, mh, M.House, 'hotel', { from: end, to: T.shell, mat: 'plaster', tint: white, roof: 'roof_tile', rtint: roof(), tag: 'xfmar', wear: .06, soot: 0, lit: .8 });
    if (r() < .3) put(c, f, mh, M.Box, 'hotel', { from: T.shell, mat: 'plaster', tint: jit(r, mx(white, graphite, .12, .95), .05), roof: 'concrete_worn', rtint: jit(r, mx(FLAT[2], graphite, .4, .7), .1), keep: .55 + r() * .25, wear: 1, soot: .65, lit: 0 }); else aftermath(c, f, mh * .55, MARBLE, .5);
  };
  const wing = r() < .5 ? 0 : 1, corner = r() < .5 ? 0 : 1, rows = D > 66 ? [t0 + 8, (t0 + t1) / 2, t1 - 8] : [t0 + 8, t1 - 8];
  for (const [j, t] of rows.entries()) { let s = s0 + (wing === 0 ? 17 : 0); const e = s1 - (wing === 1 ? 17 : 0); while (e - s > 12) { let w = Math.min(e - s, 24 + r() * 20); if (e - s - w < 14) w = e - s; const tower = j === 0 && (corner === 0 ? s === s0 + (wing === 0 ? 17 : 0) : s + w >= e - .1) && w > 24; if (tower) { const q = corner === 0 ? s + 6.5 : s + w - 6.5; piece(q, t, 6.5, 6.5, false, 6); piece(corner === 0 ? s + 13 + (w - 13) / 2 : s + (w - 13) / 2, t, (w - 13) / 2 - .4, 7, false, 2 + Math.floor(r() * 3)); } else piece(s + w / 2, t + (r() - .5) * 2.4, w / 2 - .4, 6.4 + r() * 1.2, false, 2 + Math.floor(r() * 3)); s += w; } }
  /* 炮击以后院子里也是碎石堆，清理以后才没有 */ if (W > 60) for (let i = 1; i < rows.length; i++) { const u = rows[i - 1] + 9, v = rows[i] - 9; if (v - u < 6) continue; for (let s = s0 + 24; s < s1 - 24; s += 13 + r() * 12) { const [x, z] = pw(s, u + (v - u) * (.25 + r() * .5)), q = r() * 3; heap(c, { x, z, ux: Math.cos(q), uz: Math.sin(q), a: 2.5 + r() * 4, b: Math.min((v - u) / 3, 2 + r() * 2.6) }, { from: T.shell, to: T.reopen }, MARBLE.map(w => mx(w, graphite, .3, .7))); } }
  if (W > 44) { const s = wing === 0 ? s0 + 8 : s1 - 8, half = D / 2; for (const k of [0, 1]) piece(s, t0 + half * (k + .5), half / 2 - .5, 7, true, 2 + Math.floor(r() * 3)); }
}
/** 教堂周围：低矮的旧砖房和窝棚，炮击时塌掉一大半 */
function oldQuarter(c: Ctx): void {
  const { r, bl } = c; for (const q of lots(bl.lot, 190 + r() * 130, 2.6, r)) { if (r() < .06) continue; const f = fit(q, 9, 5.6, .95); if (!f || f.b < 2.2) continue; const brick = r() < .6, hit = r() < .6;
    put(c, spin(r, f, .14), brick ? 3.4 + r() * 2.6 : 2.6, brick ? M.House : M.Box, 'shack', { to: hit ? T.shell : undefined, mat: brick ? 'brick' : r() < .5 ? 'corrugated' : 'plaster', tint: jit(r, brick ? pick(r, RED) : pick(r, TAN), .1), tag: brick ? undefined : 'slum', roof: brick && r() < .7 ? 'roof_tile' : 'corrugated', rtint: jit(r, brick ? pick(r, SLATE) : pick(r, TAN), .12), wear: .8, soot: .15, lit: .2 });
    if (hit) { heap(c, f, { from: T.shell, to: T.regrow }, MUD); put(c, f, 2.5, M.Box, 'shack', { from: T.regrow, mat: 'corrugated', tint: jit(r, pick(r, TIN), .12), tag: 'slum', roof: 'corrugated', rtint: jit(r, pick(r, TAN), .12), wear: .8, lit: .14 }); }
  }
}
/** 港口区的一个街坊：房子按港口的坐标排成笔直的几排 */
function wardPort(c: Ctx): void {
  const { r, bl } = c, Q = bl.lot.map(([x, z]) => ps(x, z)), s0 = Math.min(...Q.map(q => q[0])) + 3, s1 = Math.max(...Q.map(q => q[0])) - 3, t0 = Math.min(...Q.map(q => q[1])) + 3, t1 = Math.max(...Q.map(q => q[1])) - 3; if (s1 - s0 < 12 || t1 - t0 < 12) return; const n = Math.max(1, Math.round((t1 - t0) / 23)), dt = (t1 - t0) / n, kind = r(), tint = pick(r, RED), tile = pick(r, SLATE), far = Math.abs((s0 + s1) / 2) > 900, up0 = T.brick + Math.floor(r() * 9) + (far ? 5 : 0);
  const inland = (t0 + t1) / 2 < AVE;
  // 码头后面南半段：一直是窝棚，炮击炸平以后又长出来（715、825、843）
  if (!inland && (s0 + s1) / 2 < SHACK) { maze(c, { to: T.shell }, { thin: .03, tin: .5, size: .85 }); for (const q of lots(bl.lot, 900, 4, r)) { const f = fit(q, 18, 11, .9); if (f) heap(c, f, { from: T.shell, to: T.regrow }, MUD); } maze(c, { from: T.regrow }, { thin: .08, tin: .55, size: .85 }); return; }
  if (inland) { const sm = (s0 + s1) / 2; if (sm > -1462 && sm < -1066 && (t0 + t1) / 2 < -792) return oldQuarter(c); maze(c, { to: up0 }, { thin: .05, tin: .5, size: .9 }); return marbleBlock(c, s0, t0, s1, t1, up0); }
  /* 715 章前后：码头后面密密麻麻的窝棚 */ maze(c, { to: up0 }, { thin: .05, tin: .5, size: .9 });
  for (let j = 0; j < n; j++) { const t = t0 + (j + .5) * dt, rim = j === 0 || j === n - 1, long = kind < .4 && !rim; for (let s = s0; s < s1 - 5;) {
    const w = long ? 26 + r() * 14 : rim ? 15 + r() * 7 : 13 + r() * 5, a = Math.min(w, s1 - s) / 2 - (long || rim ? .5 : 1.6), cs = s + a + .6; s += w + (r() < .07 ? 7 : 0); if (a < 3.4 || onStreet(cs, t) < 5.6) continue; const b = Math.min(dt * .5 - 4.4, rim ? 7.4 : 6.2), [x, z] = pw(cs, t + (rim ? (j ? 1 : -1) * 1.4 : 0)), turn = rim ? j > 0 : j % 2 > 0, f: F = { x, z, ux: turn ? -CG : CG, uz: turn ? -SG : SG, a, b }, up = up0 + Math.floor(r() * 4), survive = r() < .13, shop = rim && r() < .5;
    const fl = long ? 2 : rim ? 2 + Math.floor(r() * 1.8) : 1 + Math.floor(r() * 1.7), h = 3.3 * fl + .5, brick: Partial<Bld> = { mat: 'brick', tint: jit(r, r() < .2 ? pick(r, RED) : tint, .06), roof: 'roof_tile', rtint: jit(r, tile, .08), wear: .14 + r() * .2, soot: .03, lit: .62, tag: 'xfred' }, end = survive ? undefined : T.shell;
    put(c, f, h, shop ? M.Box : M.House, shop ? 'shop' : 'house', { ...brick, ...(shop ? { roof: 'concrete_worn' as Layer, rtint: jit(r, pick(r, FLAT), .08) } : {}), from: up, to: end }); if (survive) continue;
    aftermath(c, f, h, RED, .34);
  } }
}

const BUSY = { port: .5, old: .9, rows: .7, moss: .6, mill: .2, edge: .12, hill: .1, cape: 0, field: 0, none: 0 };
const seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; const [x, z] = bl.c, w = ward(x, z); if (w === 'port') return; strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[w], f => { if (here(f) && !barred({ ...f, b: 1.2 })) curb(m, f, y(f.x, f.z) + .16, lod); }); };

export function build(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 90 || w === 'none' || w === 'field') return true; if (w === 'port') { if (ps(x, z)[1] > -DEEP) wardPort(c); return true; }
  const late = lateAt(x, z), at = late ? late + Math.floor(6 * (.5 + .5 * wn(x, z, 260, 33)) + r() * 3) : undefined, war = burntAt(x, z), o = clamp((outAt(x, z) + 160) / 460);
  if (w === 'cape') return true; if (w === 'hill') { manor(c, {}); return true; } if (w === 'edge') { edge(c, {}, .25 + .6 * o); return true; } if (w === 'old') { old(c, {}); return true; }
  if (w === 'mill') { edge(c, { to: T.works }, .55); if (r() < .24) maze(c, { from: T.works }, { tin: .6, thin: .12 }); else mill(c, { from: T.works + Math.floor(r() * 9) }); return true; }
  if (at) edge(c, { to: at }, .72); if (w === 'rows') { const up = T.brick + 4 + Math.floor(r() * 12); maze(c, { from: at, to: up }, { thin: .2 }); if (r() < .7) rows(c, { from: up }, war); else maze(c, { from: up }, { war, tin: .6 }); return true; }
  maze(c, { from: at }, { thin: .05 + .25 * (1 - denseAt(x, z)), tin: .3 + .3 * (.5 + .5 * wn(x, z, 300, 34)), war, size: 1.1 }); return true;
}
void 0 as unknown as P;
