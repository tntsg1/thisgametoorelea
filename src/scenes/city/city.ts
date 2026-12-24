// 盖楼：把一个街坊切成地块，摆上建筑记录（Bld）。各场地共用，不认识任何一座具体的城市；路网和缓存在 town.ts。
// 建筑记录是唯一的数据源：地块贴图、远景体块、近景模型都从它来，所以位置、朝向、轮廓在任何距离都一致。
import { clamp, mix, smooth } from '../../shared/noise.ts';
import { areaOf, centroid, inset, inside, obb, rectIn, subdivide, type Box, type P } from './poly.ts';
import { Z, RoadCls, type Site } from './site.ts';
import { STY, type Layer, type StyName } from './styles.ts';
import { C as MC, PAL, mx as blend } from './pal.ts';

export type RGB = [number, number, number];
/** 建筑体型 */
export const enum M { Box = 0, Tower, Mega, Slab, Shed, House, Frame, Podium, Rubble, Ell, Chimney, Tank, Custom }
export interface Bld {
  x: number; z: number; /** a 轴方向 */ ux: number; uz: number; /** 半长、半宽 */ a: number; b: number; h: number;
  m: M; sty: StyName; mat: Layer; tint: RGB; roof: Layer; rtint: RGB; seed: number;
  /** 顶部坍塌：残留高度比例的下限，1 = 完整 */ keep: number; /** 倾斜角（弧度）与方向 */ lean: number; dir: number; /** 整体倒伏 */ fallen?: boolean;
  wear: number; green: number; soot: number; lit: number; /** 菌毯覆盖 */ hive: number; y?: number; from?: number; to?: number; /** 战前废楼：供电只点亮磁轨带，窗户不亮（琥珀窗灯只属于幸存者） */ pre?: boolean; /** 附加标记，供细节阶段使用 */ tag?: string;
}
export interface Street { p: P[]; hw: number; cls: RoadCls; seed: number; id?: string; ruin?: number; from?: number; to?: number; /** 两端所接道路的半宽 */ h0?: number; h1?: number; /** true：路窄也装路灯（聚落的主路）；false：没有亮着的路灯；不写：宽的街道才有 */ lamps?: boolean; /** 车轮踩出来的便道：只画在地面贴图上，没有长草的路肩和硬边 */ flat?: boolean; /** 理想城的磁悬浮道：无缝浅色路面，地里嵌光带 */ lume?: boolean; /** 见 Line.hang */ hang?: boolean | 'snap'; /** 路上不停民用的废车（军事禁区里的路） */ bare?: boolean }
/** 新修的路用什么料：主路沥青，小街水泥。近处的路面和远处的贴图都按它来 */
export const tarred = (s: Street) => s.cls === RoadCls.New && s.hw >= 5.5;
export interface Block { /** 路缘线 */ curb: P[]; /** 建筑退线 */ lot: P[]; c: P; b: Box; z: Z; seed: number; wild: number; belt: number; use: Use }
export const enum Use { Built = 0, Park, Plaza, Rubble, Field, Wood, Wild, Lot }
/** 两栋巨楼之间的连廊。p、q 在两边墙面上，ya、yb 是离各自楼脚的高度；torn：一头断开滑落，斜搭在邻楼上 */
export interface Link { a: Bld; b: Bld; p: P; q: P; ya: number; yb: number; w: number; h: number; lit: number; hive: number; torn: boolean; seed: number; /** 新建的流线管廊（理想城） */ neat?: boolean }

/** 折线去掉落在 mask 内的部分。corner：保住原来的折点。不保的话，每个折点会被抹成一条很长的斜线，折角大的路会偏出去十几米，和按原线切开的街坊对不上；
 * 理想城用保住的切法，别的城市的路已经按旧结果验收过，先不动 */
export function clip(p: P[], mask: (x: number, z: number) => boolean, step = 14, corner = false): P[][] {
  const out: P[][] = []; let cur: P[] = []; const push = () => { if (cur.length > 1) out.push(cur); cur = []; };
  for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = i ? 1 : 0; k <= n; k++) { const q: P = [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]; if (mask(q[0], q[1])) push(); else { if (cur.length > 1 && k > (corner ? 1 : 0) && k < n) cur.pop(), cur.push(q); else cur.push(q); } } }
  push(); return out;
}

// ───────── 建筑 ─────────
export const pick = <T>(r: () => number, a: readonly T[]) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
export const rgb = (h: number): RGB => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
export const jit = (r: () => number, c: RGB, k = .06): RGB => { const v = 1 + (r() - .5) * 2 * k, w = (r() - .5) * k * .5; return [clamp(c[0] * v + w, .02, .98), clamp(c[1] * v, .02, .98), clamp(c[2] * v - w, .02, .98)]; };
export { PAL };
export function fit(poly: P[], maxA: number, maxB: number, k0 = 1): { x: number; z: number; ux: number; uz: number; a: number; b: number } | undefined {
  const o = obb(poly), c = centroid(poly); for (const [cx, cz] of [[o.cx, o.cz], c]) for (let k = k0; k > .42; k -= .07) { const a = Math.min(maxA, o.a * k), b = Math.min(maxB, o.b * k); if (rectIn(poly, cx, cz, o.ux, o.uz, a, b)) return { x: cx, z: cz, ux: o.ux, uz: o.uz, a, b }; } return undefined;
}
/** 场地规划，可选项都补上了默认值 */
export type Full = Site & Required<Pick<Site, 'lake' | 'river' | 'creek' | 'keepOut' | 'dense' | 'wild' | 'belt' | 'height' | 'ruin' | 'hive' | 'place' | 'farm'>>;
const free = (s: Full, x: number, z: number, r: number) => s.lake(x, z) > r + 14 && s.river(x, z) > r + 24 && s.creek(x, z) > r + 2 && !s.place(x, z, r + 6);
/** 没写 Site.height 时的楼高：普通县城，偶尔一栋高楼 */
export const lowrise = (_x: number, _z: number, _belt: number, r: () => number) => { const t = r(), u = r(); return t > .93 ? 60 + 40 * u : 14 + 46 * u * u; };
export interface Ctx { r: () => number; bl: Block; out: Bld[]; ruin: number; hive: number; /** 手工场地：不避让场地边界，维护良好 */ kept?: boolean; lit?: number; /** 所在场地。通用街坊都有；手工场地可以不给 */ s?: Full }
export function add(c: Ctx, f: { x: number; z: number; ux: number; uz: number; a: number; b: number }, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  const { r, bl } = c; if (!c.kept && c.s && !free(c.s, f.x, f.z, Math.max(f.a, f.b))) return undefined; const q = STY[sty], n = Math.max(1, Math.round(h / q.fh)); h = n * q.fh;
  // 损坏：整体倒伏、只剩残根、上部坍塌、顶部缺角、倾斜
  let keep = 1, lean = 0, fallen = false; const R = c.ruin, t = r(), dir = r() * 6.283, slim = h / Math.min(f.a, f.b) / 2;
  if (t < R * .07 && h > 36 && h < 150 && slim > 2.2) fallen = true; else if (t < R * .16) keep = .05 + r() * .13; else if (t < R * .4) keep = .24 + r() * .5; else if (t < R * .86) keep = .78 + r() * .19;
  if (!fallen && r() < R * (bl.wild > .7 ? .3 : .11) && slim > 1.6) lean = (.02 + r() * r() * .13) * Math.min(1, 9 / slim);
  if (c.kept) { keep = 1; lean = 0; fallen = false; } else if (r() < .025) keep = Math.min(keep, .9);
  const b: Bld = { ...f, h, m, sty, mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)), roof: 'concrete_worn', rtint: jit(r, pick(r, PAL.roof), .1), seed: Math.floor(r() * 65535), keep, lean, dir, fallen, wear: clamp(.45 + R * .4 + (r() - .5) * .3), green: clamp(bl.wild * .8 - .1 + (r() - .5) * .34, 0, .68), soot: r() < .1 * R + .03 ? .4 + r() * .6 : r() * .12, lit: c.lit ?? 0, hive: c.hive * (.55 + r() * .6), ...o };
  // 两百年没人擦洗：没人住、没通电的楼，墙色按破损程度蒙一层灰土，每栋深浅不同
  if (!c.kept && b.lit < .1 && b.sty !== 'curtain' && b.sty !== 'curtainG') { const g = clamp(b.wear - .35) * (.3 + (b.seed & 255) / 255 * .5); b.tint = blend(b.tint, GRIME[b.seed >> 8 & 1], g, 1 - g * .3); }
  c.out.push(b); return b;
}
/** 积灰：偏土的、偏黑的 */
const GRIME: RGB[] = [blend(MC.concrete, MC.soil, .42, .8), blend(MC.concrete, MC.graphite, .4, .82)];
/** 街坊小到不用再切时，inset 会因为面积没变小而把整块丢掉，街坊就空了。已经做好的城市都是照这个样子调的，不动；新场地在 build 里用 filled 包一层，整块留下当一个地块 */
let FILL = false; export function filled<R>(f: () => R): R { FILL = true; try { return f(); } finally { FILL = false; } }
export function lots(poly: P[], T: number, gap: number, r: () => number): P[][] { return subdivide({ p: poly, e: poly.map(() => 0) }, () => T, () => gap / 2, r, []).map(q => inset(q)?.p ?? (FILL ? q.p : undefined)).filter((q): q is P[] => !!q && areaOf(q) > T * .22); }

const FACADE: { s: StyName; m: Layer; p: RGB[]; w: number }[] = [{ s: 'mega', m: 'concrete_panel', p: PAL.mega, w: 4 }, { s: 'megaB', m: 'concrete', p: PAL.mega, w: 3.2 }, { s: 'curtain', m: 'concrete', p: PAL.glass, w: 1.6 }, { s: 'curtainG', m: 'concrete', p: PAL.glass, w: 1.2 }, { s: 'mega', m: 'concrete_panel', p: PAL.dark, w: 1 }];
const OFFICE: typeof FACADE = [{ s: 'office', m: 'concrete_worn', p: PAL.off, w: 3 }, { s: 'ribbon', m: 'concrete', p: PAL.off, w: 2.4 }, { s: 'grid', m: 'concrete', p: PAL.off, w: 2 }, { s: 'curtain', m: 'concrete', p: PAL.glass, w: 1.6 }, { s: 'curtainG', m: 'concrete', p: PAL.glass, w: 1 }, { s: 'grid', m: 'concrete_panel', p: PAL.dark, w: .8 }];
const RES: typeof FACADE = [{ s: 'flat', m: 'plaster', p: PAL.res, w: 3 }, { s: 'flatBay', m: 'plaster', p: PAL.res, w: 2 }, { s: 'flat', m: 'concrete_worn', p: PAL.res, w: 2 }, { s: 'flatOld', m: 'brick', p: PAL.brick, w: .5 }];
/** 战前设备还通着电的比例：越靠市中心的核心区留存越多（推测；磁轨层与应急电源见 85、264） */
const power = (r: () => number, belt: number) => r() < (belt <= 2 ? .16 : belt <= 4 ? .1 : .05) ? .3 + r() * .7 : 0;
const wpick = (r: () => number, a: typeof FACADE) => { let s = 0; for (const q of a) s += q.w; let t = r() * s; for (const q of a) if ((t -= q.w) <= 0) return q; return a[0]; };
const look = (r: () => number, a: typeof FACADE) => { const f = wpick(r, a); return { sty: f.s, mat: f.m, tint: jit(r, pick(r, f.p)) }; }, megaLook = (r: () => number, belt: number) => ({ ...look(r, FACADE), lit: power(r, belt), pre: true });

const tall = (c: Ctx, x: number, z: number) => (c.s?.height ?? lowrise)(x, z, c.bl.belt, c.r);
export function megaBlock(c: Ctx) { // 裙房铺满街坊，塔楼立在上面，密排如骨牌
  const { r, bl } = c, CENTER: P = c.s?.center ?? [0, 0], A = areaOf(bl.lot), ph = 5.6 * (4 + Math.floor(r() * 7)); if (bl.z !== Z.Blast) for (const q of lots(bl.lot, 26000, 9, r)) { const f = fit(q, 140, 110, .97); if (f && f.b > 14) add(c, f, ph * (.6 + r() * .6), M.Podium, 'podium', { ...look(r, OFFICE.slice(0, 1)), sty: 'podium', keep: r() < c.ruin * .3 ? .5 : 1, lean: 0, fallen: false }); }
  const T = bl.belt <= 2 ? 21000 : bl.belt === 3 ? 17000 : 15000; for (const q of lots(inset({ p: bl.lot, e: bl.lot.map(() => 9) })?.p ?? bl.lot, Math.min(T, A * .8), 20 + r() * 12, r)) {
    const f = fit(q, 56, 44, .8); if (!f || f.b < 19) continue; if (f.a > f.b * 1.75 && r() < .75) f.a = f.b * (1.2 + r() * .5); let h = tall(c, f.x, f.z); const lk = megaLook(r, bl.belt);
    if (bl.z === Z.Blast) { const d = Math.hypot(f.x - CENTER[0], f.z - CENTER[1]), e = 1 - smooth(1900, 3700, d); if (r() < e * .34) { add(c, f, h * (.16 + r() * .16), M.Mega, lk.sty, { ...lk, fallen: true, keep: 1, dir: Math.atan2(f.z - CENTER[1], f.x - CENTER[0]) + (r() - .5) * .8, wear: 1 }); continue; } const k = r(); add(c, f, h, M.Mega, lk.sty, { ...lk, keep: mix(.7 + k * .3, .03 + k * .32, e), fallen: false, lean: e * r() * .1, dir: Math.atan2(f.z - CENTER[1], f.x - CENTER[0]), wear: 1, soot: .5 + r() * .5 }); continue; }
    h = Math.max(h, bl.belt <= 4 ? 540 : h); add(c, f, h, M.Mega, lk.sty, lk);
  }
}
export function urbanBlock(c: Ctx) {
  const { r, bl } = c, T = 5200 + r() * 6200; for (const q of lots(bl.lot, T, 9 + r() * 9, r)) {
    const f = fit(q, 42, 30, .9); if (!f || f.b < 8) continue; const h0 = tall(c, f.x, f.z), t = r(), a = areaOf(q);
    if (t < .62) { const lk = look(r, r() < .34 ? RES : OFFICE); const p = h0 > 90 && f.b > 15; if (p) add(c, f, 3.8 * (2 + Math.floor(r() * 4)) + 2, M.Podium, 'shop', { tint: lk.tint, mat: lk.mat, keep: 1, lean: 0, fallen: false }); const g = p ? { ...f, a: Math.min(f.a * .74, 32), b: Math.min(f.b * .78, 24) } : f; add(c, g, h0, h0 > 90 ? M.Tower : M.Box, lk.sty, h0 > 150 ? { ...lk, lit: c.lit ?? power(r, bl.belt), pre: !c.kept } : lk); }
    else if (t < .9) { const lk = look(r, r() < .5 ? RES : OFFICE); add(c, f, 12 + r() * Math.min(60, h0 * .5), r() < .3 && a > 2500 ? M.Ell : M.Box, r() < .4 ? 'shop' : lk.sty, lk); }
  }
}
export function estateBlock(c: Ctx, tall: boolean) { // 小区：板楼成排，长边朝南，围着中庭
  const { r, bl } = c, o = obb(bl.lot); let ux = o.ux, uz = o.uz; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) ux = -ux, uz = -uz;
  const fl = tall ? 14 + Math.floor(r() * 20) : 5 + Math.floor(r() * 3), d = tall ? 7.6 + r() * 1.6 : 5.6 + r(), gap = tall ? 26 + fl * .9 : 15 + fl * 1.3, lk = look(r, tall ? RES : [{ s: 'flatOld', m: 'plaster', p: PAL.old, w: 2 }, { s: 'flatOld', m: 'concrete_worn', p: PAL.old, w: 2 }, { s: 'flatOld', m: 'brick', p: PAL.brick, w: 1.4 }]), len = tall ? 17 + r() * 15 : 20 + r() * 22;
  const R = o.a + o.b, off = r() * 9; for (let v = -R; v < R; v += d * 2 + gap) for (let u = -R + off + (r() - .5) * 6; u < R; u += len * 2 + (tall ? 16 : 7) + r() * 5) { const x = o.cx + ux * u - uz * v, z = o.cz + uz * u + ux * v; if (!inside(bl.lot, x, z)) continue; let a = len; while (a > 9 && !rectIn(bl.lot, x, z, ux, uz, a, d)) a -= 3; if (a <= 9 || r() < .05) continue;
    add(c, { x, z, ux, uz, a, b: d }, (fl + Math.floor((r() - .5) * (tall ? 7 : 2))) * STY[lk.sty].fh, M.Slab, lk.sty, { ...lk, tint: jit(r, lk.tint, .03), roof: 'concrete_worn' }); }
  if (tall && r() < .8) for (let i = 0; i < bl.lot.length; i++) shopRow(c, bl.lot[i], bl.lot[(i + 1) % bl.lot.length], 5.5, 1 + Math.floor(r() * 3), .55);
}
export function shopRow(c: Ctx, p: P, q: P, d: number, fl: number, dens: number) { // 沿街底商
  const { r, bl } = c, L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 26) return; const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, s = inside(bl.lot, p[0] + ux * L / 2 - uz * 2, p[1] + uz * L / 2 + ux * 2) ? 1 : -1;
  for (let u = 8; u < L - 12;) { const w = 7 + r() * 13; if (u + w * 2 > L - 6) break; if (r() < dens) { const x = p[0] + ux * (u + w) - uz * d * s, z = p[1] + uz * (u + w) + ux * d * s; if (rectIn(bl.lot, x - uz * s * .4, z + ux * s * .4, ux, uz, w - .5, d - .5) && !c.out.some(b => Math.hypot(b.x - x, b.z - z) < Math.max(b.a, b.b) * .85 + w)) add(c, { x, z, ux, uz, a: w, b: d }, 3.4 * (fl + (r() < .3 ? 1 : 0)) + .6, M.Box, 'shop', { mat: pick(r, ['plaster', 'concrete_worn', 'brick'] as Layer[]), tint: jit(r, pick(r, PAL.old), .1), lean: 0, fallen: false }); } u += w * 2 + r() * 3; }
}
export function oldBlock(c: Ctx) { const { r, bl } = c; if (r() < .62) return estateBlock(c, false); for (const q of lots(bl.lot, 900 + r() * 700, 3.5, r)) { const f = fit(q, 18, 9, .94); if (f && f.b > 3.5) add(c, f, 3.4 * (2 + Math.floor(r() * 5)), r() < .16 ? M.Ell : M.Box, r() < .5 ? 'shop' : 'flatOld', { mat: pick(r, ['plaster', 'brick', 'concrete_worn'] as Layer[]), tint: jit(r, pick(r, r() < .25 ? PAL.brick : PAL.old), .1), roof: r() < .3 ? 'roof_tile' : 'concrete_worn' }); } }
export function industryBlock(c: Ctx) {
  const { r, bl } = c; for (const q of lots(bl.lot, 7000 + r() * 16000, 13, r)) { const f = fit(q, 105, 44, .92); if (!f || f.b < 8) continue; const t = r();
    if (t < .66) { const b = add(c, f, 9 + r() * 13, M.Shed, 'shed', { mat: 'corrugated', tint: jit(r, pick(r, PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .12), lean: 0, fallen: false }); if (b && r() < .45) { const s = r() < .5 ? 1 : -1; c.out.push({ ...b, x: b.x + b.ux * (b.a - 6) * s, z: b.z + b.uz * (b.a - 6) * s, a: 2.6 + r() * 1.6, b: 2.6, h: 46 + r() * 90, m: M.Chimney, sty: 'plain', mat: r() < .5 ? 'concrete_worn' : 'brick', tint: jit(r, r() < .5 ? PAL.off[1] : PAL.brick[1]), keep: r() < .3 ? .5 : 1, seed: b.seed + 1 }); } }
    else if (t < .8) { const n = 2 + Math.floor(r() * 4); for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * f.b * 1.25; if (Math.abs(u) + f.b * .5 < f.a) add(c, { ...f, x: f.x + f.ux * u, z: f.z + f.uz * u, a: f.b * .52, b: f.b * .52 }, 9 + r() * 12, M.Tank, 'plain', { mat: 'rust', tint: jit(r, blend(MC.alloy, MC.concrete, .5), .1), fallen: false, lean: 0, keep: 1 }); } }
    else add(c, f, 40 + r() * 190, M.Tower, 'plant', { mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)) });
  }
}
export function villageBlock(c: Ctx, dens = .5) { const { r, bl } = c; for (const q of lots(bl.lot, 850, 6, r)) { if (r() > dens) continue; const f = fit(q, 7.5, 5.2, .7); if (f && f.b > 3) add(c, f, 3 * (1 + Math.floor(r() * 3)), M.House, 'flatOld', { mat: r() < .5 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .4 ? PAL.brick : PAL.old), .1), roof: 'roof_tile', rtint: jit(r, blend(MC.rust, MC.graphite, .6), .15), lean: 0, fallen: false }); } }
export function unfinishedBlock(c: Ctx) { const before = c.out.length; estateBlock(c, true); for (const b of c.out.slice(before)) if (b.m === M.Slab && c.r() < .8) { const n = Math.max(3, Math.round(b.h / 3.2 * (.25 + c.r() * .75))); Object.assign(b, { m: M.Frame, sty: 'frame', h: n * 3.2, mat: 'concrete_worn', tint: jit(c.r, MC.concrete), green: b.green * .8, keep: Math.max(b.keep, .7), fallen: false }); } }

export function rubble(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 6000, 6, r)) { const f = fit(q, 45, 32, .95); if (f && f.b > 6) add(c, f, 6 + r() * 16, M.Rubble, 'plain', { mat: 'rubble', tint: jit(r, blend(MC.concrete, MC.canvas, .3, .85)), roof: 'rubble', lean: 0, fallen: false, keep: 1 }); } }
/** 按用地盖一个街坊 */
export function raise(x: Ctx): void {
  if (x.s?.build?.(x)) return;
  switch (x.bl.z) { case Z.Blast: case Z.Core: case Z.Mega: case Z.Mega4: megaBlock(x); break; case Z.Urban: urbanBlock(x); break; case Z.Industry: industryBlock(x); break; case Z.Estate: estateBlock(x, true); break; case Z.OldRes: oldBlock(x); break; case Z.Unfinished: unfinishedBlock(x); break; case Z.Village: villageBlock(x, .55); break; }
}
