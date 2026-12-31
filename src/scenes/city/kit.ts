// 手工场地的通用写法：登记场地、把一块地填满某类房子、围墙、岗楼、路灯。各城市的手工场地都从这里取。
import { C as MC, mx as blend } from './pal.ts';
import { mix, noise2, rng } from '../../shared/noise.ts';
import { M, PAL, Use, add, fit, industryBlock, jit, lots, pick, type Bld, type Block, type Ctx, type RGB, type Street } from './city.ts';
import { release, retire, revive, type Kept } from './mem.ts';
import type { Mesh } from './mesh.ts';
import { areaOf, bbox, centroid, inset, subdivide, type Box, type Cut, type P, type Poly } from './poly.ts';
import { Net, Recs } from './recs.ts';
import { RoadCls, Z } from './site.ts';
import type { Layer, StyName } from './styles.ts';

export interface Area { p: P[]; c: RGB; a?: number; /** 田垄：方向、垄距、垄沟颜色、起算点 */ rows?: { u: P; s: number; c: RGB; o: P } }
/** 专门构件。r 为水平半径，min/max 为出现的 LOD 范围（0 远 … 3 近） */
export interface Item { x: number; z: number; r: number; min: number; max?: number; /** 一格子小杂物合成的一件：范围大，但按小件算细节 */ small?: boolean; /** 有人走的地方离地多高：天街、空中的站台。镜头到了那么高也按近处算细节 */ hi?: number; /** 本来就在水里的：芦苇、栈道、木船、枯树、礁石。没标的构件测试要求不能在水里 */ wet?: boolean; build(m: Mesh, y: number, lod: number, gy: (x: number, z: number) => number, /** 带镂空的枝叶写进这里，只有近处两级才有 */ lf?: Mesh): void; /** 夜里照亮地面的灯，每盏五个数：x、z、离地高度、强度、照亮的半径（高度的两倍，冷白灯取负数）。夜景由 engine/nightlights.ts 画 */ lamps?: number[] }
export interface Era { blds: Bld[]; streets: Street[]; areas: Area[]; items: Item[]; /** 排完一大片以后调一次：把 blds 里的楼压成紧凑记录、清空 blds，次序不变。上万栋楼都写成对象攒到最后会一下占掉十几兆 */ pack(): void; /** 已经压好的 */ packed: Recs; /** 有人住的街区：楼脚铺院地、门口有小路、街边有人行道。值是院地的几种颜色，在贴图里按楼现画，不占内存 */ yard?: RGB[] }
/** 地面色块的紧凑存法：顶点连成一条数组。一处场地有几千块、每块几十个点，逐点存成小数组每个线程要多占二十兆 */
export class Areas {
  n = 0; private k = 0; private v = new Float32Array(4096); /** 每块八个数：起点、点数、颜色三个、透明度、外框长边、备用 */ private h = new Float64Array(1024); private b = new Float32Array(512); private r = new Map<number, Area['rows']>();
  push(a: Area) {
    const m = a.p.length * 2; if (this.k + m > this.v.length) this.v = grow(this.v, this.k + m); if ((this.n + 1) * 8 > this.h.length) this.h = grow(this.h, 0); if ((this.n + 1) * 4 > this.b.length) this.b = grow(this.b, 0);
    let i = this.k; for (const [x, z] of a.p) { this.v[i++] = x; this.v[i++] = z; } const q = bbox(a.p); this.h.set([this.k, a.p.length, a.c[0], a.c[1], a.c[2], a.a ?? 1, Math.max(q.x1 - q.x0, q.z1 - q.z0), 0], this.n * 8); this.b.set([q.x0, q.z0, q.x1, q.z1], this.n * 4); if (a.rows) this.r.set(this.n, a.rows); this.k += m; this.n++;
  }
  /** 收尾：去掉多留的空位 */
  trim() { const t = <A extends Float32Array | Float64Array>(a: A, n: number) => { const o = a.slice(0, n) as A; release(a); return o; }; this.v = t(this.v, this.k); this.h = t(this.h, this.n * 8); this.b = t(this.b, this.n * 4); }
  free() { for (const a of [this.v, this.h, this.b]) release(a); this.n = 0; }
  at(i: number): Area { const { h, v } = this, s = h[i * 8], m = h[i * 8 + 1], p: P[] = new Array(m); for (let j = 0; j < m; j++) p[j] = [v[s + j * 2], v[s + j * 2 + 1]]; const o: Area = { p, c: [h[i * 8 + 2], h[i * 8 + 3], h[i * 8 + 4]], a: h[i * 8 + 5] }, r = this.r.get(i); if (r) o.rows = r; return o; }
  /** 碰得到范围、长边不短于 min 的，按画的次序逐个还原 */
  *near(q: Box, min = 0): Generator<Area> { const { b, h } = this; for (let i = 0; i < this.n; i++) if (b[i * 4 + 2] >= q.x0 && b[i * 4] <= q.x1 && b[i * 4 + 3] >= q.z0 && b[i * 4 + 1] <= q.z1 && h[i * 8 + 6] >= min) yield this.at(i); }
  all(): Area[] { return Array.from({ length: this.n }, (_, i) => this.at(i)); }
}
const grow = <A extends Float32Array | Float64Array>(a: A, need: number): A => { const o = new (a.constructor as new (n: number) => A)(Math.max(a.length * 2, need)); o.set(a); release(a); return o; };
/** 建好以后的场地。楼和地面色块只留紧凑记录，blds、areas 每次现解 */
export interface Built extends Readonly<Omit<Era, 'pack' | 'packed'>> { recs: Recs; paint: Areas; /** 构件太多、分格现算的场地给这个：范围里这一档细节要画的构件（多给没关系，区块会再挑一遍）。没有就用 items */ within?(b: Box, lod: number): Item[]; /** 只还原碰得到范围的街，逐块、逐张贴图取用时用它；streets 会把整个场地的街全部还原一遍 */ near(v: Box, m?: number): Street[] }
export interface Place { id: string; b: Box; changesAt: number[]; era(ch: number): Built; blds(ch: number): Bld[]; /** 外轮廓，和把排好的内容全部丢掉（城市很久没用到时调） */ poly?: P[]; /** 中心在外面、边角伸进来的街坊也沿场地边切开，不让它的台地盖住场地 */ trim?: boolean; /** 中心在里面的街坊整块让出来，不留沿边切剩的碎块：场地自己会把露出来的地方填满 */ whole?: boolean; free?(): void }

export const DIRT: RGB = blend(MC.sand, MC.asphalt, .3, .69), YARD: RGB = blend(MC.graphite, MC.sand, .5, 1.11), CONC: RGB = blend(MC.concrete, MC.alloy, 0, 1.01), GRASS: RGB = blend(MC.olive, MC.straw, .15, .98), PLOT: RGB = blend(MC.asphalt, MC.soil, .5, .95);
export function place(id: string, poly: P[], changesAt: number[], make: (ch: number, e: Era) => void): Place {
  const memo = new Map<number, { e: Built } & Kept>(), b = bbox(poly); let cur = -1;
  const make1 = (n: number): Built => {
    const packed = new Recs([], 64), paint = new Areas(), q: Era = { blds: [], streets: [], areas: Object.assign([] as Area[], { push: (...a: Area[]) => { for (const b of a) paint.push(b); return paint.n; } }), items: [], packed, pack() { for (const b of q.blds) packed.push(b); q.blds.length = 0; /* 调用处可能把 blds 解构出去接着 push，只能原地清空 */ } }; make(n ? changesAt[n - 1] : 0, q); q.pack(); paint.trim(); const recs = packed.copy(), net = new Net([], q.streets); packed.free(); q.streets = []; // 构件的闭包会拖住整个 q
    const e: Built = { recs, paint, get blds() { return recs.all(); }, get areas() { return paint.all(); }, get streets() { return [...net.streets()]; }, near: (v, m = 0) => [...net.streets(v, m)], items: q.items, yard: q.yard }; memo.set(n, { e, at: 0, drop() { memo.delete(n); recs.free(); net.free(); paint.free(); } }); return e;
  }, era = (ch: number): Built => { const n = changesAt.filter(c => ch >= c).length, had = memo.get(n); if (n !== cur) { const old = memo.get(cur); if (old) retire(old); if (had) revive(had); cur = n; } return had?.e ?? make1(n); };
  return { id, b, poly, changesAt, era, blds: ch => era(ch).blds, free() { for (const k of [...memo.values()]) { revive(k); k.drop(); } cur = -1; } };
}
export type Kind = 'dense' | 'panel' | 'shack' | 'ind' | 'town' | 'house' | 'villa' | 'core' | 'plant' | 'open';
export interface Opt { t: number; hw: number; seed: number; cls?: RoadCls; lit?: number; h?: (x: number, z: number, r: () => number) => number; dens?: number; walk?: number; keepOut?: (x: number, z: number) => boolean; rot?: boolean; /** 墙面旧的程度的下限；不写就是新刷的 */ wear?: number }
export const blockOf = (p: P[], seed: number): Block => ({ curb: p, lot: p, c: centroid(p), b: bbox(p), z: Z.Place, seed, wild: .12, belt: 6, use: Use.Built });
/** 把一块地切成街坊并按类型摆房子；切出来的路进 streets */
export function fill(e: Era, poly: Poly, kind: Kind, o: Opt) {
  const r = rng(o.seed), cuts: Cut[] = [], parts = o.t > 0 ? subdivide(poly, () => o.t, A => A > o.t * 5 ? o.hw * 1.6 : o.hw, r, cuts) : [poly];
  for (const c of cuts) e.streets.push({ p: c.p, hw: c.hw, h0: c.h0, h1: c.h1, cls: o.cls ?? RoadCls.New, seed: Math.floor(r() * 9999), ruin: 0 });
  parts.forEach((q, i) => { const lot = inset(q, o.walk ?? 1.2)?.p; if (!lot || areaOf(lot) < 60) return; const bl = blockOf(lot, o.seed * 977 + i * 31), c: Ctx = { r: rng(bl.seed), bl, out: [], ruin: .1, hive: 0, kept: true, lit: o.lit ?? .7 }; stuff(c, kind, o); e.blds.push(...(o.keepOut ? c.out.filter(b => !o.keepOut!(b.x, b.z)) : c.out)); });
}
export const M4 = <T,>(...a: T[]) => a;
export const TILE: RGB[] = [blend(MC.rust, MC.graphite, .2), blend(MC.rust, MC.concrete, .15), blend(MC.rust, MC.graphite, .5), blend(MC.graphite, MC.alloy, .35), blend(MC.rust, MC.canvas, .4, .8), blend(MC.rust, MC.sand, .2)], TIN: RGB[] = [blend(MC.alloy, MC.graphite, .25), blend(MC.rust, MC.graphite, .35), blend(MC.concrete, MC.graphite, .2), blend(MC.alloy, MC.graphite, .4), MC.concrete, blend(MC.rust, MC.asphalt, .5), blend(MC.alloy, MC.vaultBlue, .08, .85), blend(MC.concrete, MC.ceramic, .3), blend(MC.concrete, MC.olive, .4)], PAINT: RGB[] = [blend(MC.ceramic, MC.canvas, .15), blend(MC.canvas, MC.ceramic, .65), MC.ceramic, blend(MC.canvas, MC.ceramic, .4), blend(MC.rust, MC.ceramic, .6), blend(MC.concrete, MC.ceramic, .5), blend(MC.olive, MC.ceramic, .6), blend(MC.ceramic, MC.canvas, .08, 1.05)];
/** 粉刷过几年的墙：发灰、发黄，k 越大越旧 */ const old = (c: RGB, k: number): RGB => k ? blend(c, k * 7 % 1 < .5 ? MC.concrete : MC.canvas, .16 + k * .3, .9 - k * .17) : c;
const ROOFS: RGB[] = [blend(MC.concrete, MC.sand, .2), blend(MC.concrete, MC.graphite, .3, .9), blend(MC.canvas, MC.graphite, .3, .85), blend(MC.concrete, MC.olive, .15, .85), blend(MC.rust, MC.concrete, .7, .8)];
export const fresh = { wear: .25, green: .02, soot: .03 };
export function stuff(c: Ctx, kind: Kind, o: Opt) {
  const { r, bl } = c, dens = o.dens ?? 1, lot = bl.lot;
  if (kind === 'dense') for (const q of lots(lot, 300 + r() * 420, 1.8, r)) { // 在推倒的废墟上重建的外城楼房：贴着街道密排，高低错落，都不高过巨壁（248）
    if (r() > dens) continue; const f = fit(q, 24, 13, .98); if (!f || f.b < 3) continue; const h = o.h ? o.h(f.x, f.z, r) : 14, t = r(); add(c, f, h, r() < .13 && f.b > 7 ? M.Ell : M.Box, t < .42 ? 'slumflat' : t < .66 ? 'flatOld' : t < .84 ? 'shop' : 'panel', { mat: pick(r, M4<Layer>('plaster', 'brick', 'concrete_worn', 'concrete_worn', 'plaster', 'concrete')), tint: jit(r, pick(r, r() < .22 ? PAL.brick : r() < .5 ? PAL.res : PAL.old), .12), rtint: jit(r, pick(r, r() < .3 ? TIN : PAL.roof), .12), roof: r() < .3 ? 'corrugated' : 'concrete_worn', wear: .45 + r() * .4, green: r() * .08, soot: r() < .15 ? .5 : r() * .2, tag: 'jushi' }); }
  else if (kind === 'panel') for (const q of lots(lot, 1250 + r() * 500, 7, r)) { // 第 550 章后盖的预制板公寓楼：长条板楼，一户一格，楼间留窄院
    const f = fit(q, 30, 6.6, .94); if (!f || f.b < 4.5 || r() > dens) continue; const fl = r() < .16 ? 17 + Math.floor(r() * 6) : 9 + Math.floor(r() * 6); add(c, f, fl * 2.8, M.Slab, 'panel', { mat: 'concrete_panel', tint: jit(r, pick(r, M4<RGB>(blend(MC.concrete, MC.ceramic, .45), blend(MC.concrete, MC.alloy, .45, 1.08), blend(MC.ceramic, MC.alloy, .5), blend(MC.concrete, MC.canvas, .3, 1.05))), .05), roof: 'concrete', rtint: blend(MC.concrete, MC.asphalt, .25), ...fresh, lit: c.lit ?? .8 }); }
  else if (kind === 'shack') for (const q of lots(lot, 42 + r() * 55, .9, r)) { // 墙外窝棚（154、247）
    if (r() > dens * .93) continue; const f = fit(q, 6.5, 4, .97); if (!f || f.b < 1.2) continue; const a = (r() - .5) * .22, C = Math.cos(a), S = Math.sin(a); [f.ux, f.uz] = [f.ux * C - f.uz * S, f.uz * C + f.ux * S]; const two = r() < .24; add(c, f, two ? 5.2 : 2.6, M.Box, two ? 'slumflat' : 'shack', { mat: pick(r, M4<Layer>('corrugated', 'rust', 'corrugated', 'plaster', 'brick', 'concrete_worn')), tint: jit(r, pick(r, r() < .6 ? TIN : PAL.old), .16), roof: r() < .7 ? 'corrugated' : 'rust', rtint: jit(r, pick(r, TIN), .18), wear: .7 + r() * .3, green: .03, lit: .5 }); }
  else if (kind === 'ind') { industryBlock(c); for (const b of c.out) Object.assign(b, { wear: .5, green: .02, soot: r() * .5, keep: 1, fallen: false, lean: 0 }); }
  else if (kind === 'town') for (const q of lots(lot, 420 + r() * 620, 3.4, r)) { // 联盟的新城：砖混小楼，粉刷过，坡屋顶和平屋顶混杂
    if (r() > dens) continue; const f = fit(q, 15, 8.5, .9); if (!f || f.b < 3) continue; const fl = Math.max(1, Math.round(o.h ? o.h(f.x, f.z, r) : 1.4 + r() * 3)), gable = fl <= 3 && f.b < 7.5 && r() < .62; add(c, f, 3.2 * fl, gable ? M.House : M.Box, fl > 4 ? 'flat' : r() < .45 && !gable ? 'shop' : 'house', { mat: r() < .42 ? 'brick' : 'plaster', tint: old(jit(r, pick(r, r() < .3 ? PAL.brick : PAINT), .08), o.wear === undefined ? 0 : r()), roof: gable ? 'roof_tile' : 'concrete', rtint: gable ? jit(r, pick(r, TILE), .1) : jit(r, pick(r, ROOFS), .12), ...fresh, ...(o.wear === undefined ? {} : { wear: Math.min(1, o.wear + r() * .42), soot: r() * .16, green: r() * .1 }) }); }
  else if (kind === 'house' || kind === 'villa') for (const q of lots(lot, (kind === 'villa' ? 1100 : 340) + r() * 260, 4, r)) { if (r() > dens) continue; const f = fit(q, kind === 'villa' ? 8 : 6, kind === 'villa' ? 5.5 : 4, .8); if (!f || f.b < 2.2) continue; add(c, f, 3 * (r() < .75 ? 1 : 2), M.House, 'house', { mat: r() < .55 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .5 ? PAL.brick : PAINT), .1), roof: r() < .8 ? 'roof_tile' : 'corrugated', rtint: jit(r, pick(r, r() < .8 ? TILE : TIN), .12), ...fresh, wear: .4 }); }
  else if (kind === 'core') for (const q of lots(lot, 2400, 9, r)) { const f = fit(q, 26, 20, .84); if (f && f.b > 8) add(c, f, 120 + r() * 150, M.Tower, pick(r, M4<StyName>('hotel', 'curtain', 'office', 'curtainG')), { mat: 'concrete', tint: jit(r, pick(r, r() < .5 ? PAL.glass : PAL.off)), ...fresh, lit: .85 }); }
}
export const bx = (x: number, z: number, a: number, b: number, h: number, sty: StyName, mat: Layer, tint: RGB, o: Partial<Bld> = {}, ang = 0): Bld => ({ x, z, ux: Math.cos(ang), uz: Math.sin(ang), a, b, h, m: M.Box, sty, mat, tint, roof: 'concrete', rtint: blend(MC.concrete, MC.soil, .15), seed: Math.abs(Math.round(x * 13 + z * 7)) & 65535, keep: 1, lean: 0, dir: 0, lit: .8, hive: 0, ...fresh, ...o });
export const street = (p: P[], hw: number, cls = RoadCls.New, o: Partial<Street> = {}): Street => ({ p, hw, cls, seed: Math.abs(Math.round(p[0][0] * 7 + p[0][1])), ruin: 0, ...o });
export const ell = (x: number, z: number, a: number, b: number, n = 24, k = .12, s = 1): P[] => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, q = 1 + k * noise2(Math.cos(t) * 1.3 + s * 7, Math.sin(t) * 1.3, 17); return [x + Math.cos(t) * a * q, z + Math.sin(t) * b * q] as P; });

// ───────── 围墙、岗楼等通用构件 ─────────
/** 折线墙：h 高、w 厚，y0 埋深。沿线每段贴地 */
export function wallLine(items: Item[], p: P[], h: number, w: number, c: { mat?: Layer; tint?: RGB; sty?: StyName; min?: number; wire?: boolean } = {}) {
  for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 60)); for (let k = 0; k < n; k++) { const q: P = [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)], t: P = [mix(a[0], b[0], (k + 1) / n), mix(a[1], b[1], (k + 1) / n)], x = (q[0] + t[0]) / 2, z = (q[1] + t[1]) / 2, l = L / n, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    items.push({ x, z, r: l / 2 + 2, min: c.min ?? (h > 5 ? 1 : 2), build(m, y, lod) { m.frame(x, y, z, ux, uz); m.aoLo = .7; m.mat(c.sty ?? 'panelwall', c.mat ?? 'concrete_worn', c.tint ?? blend(MC.concrete, MC.alloy, 0, 1.1), { seed: i * 7 + k, wear: .5 }); m.box(0, -1.2, 0, l / 2 + w / 2, h, w / 2); if (lod > 2 && c.wire) { m.mat('plain', 'rust', blend(MC.asphalt, MC.rust, .25, 1.2), { wear: 1 }); for (let s = -l / 2; s < l / 2; s += 3) m.bar([s, h, 0], [s, h + .8, -.35], .05); for (const v of blend(MC.vaultBlue, MC.ceramic, .2, 1.16)) m.bar([-l / 2, h + v, -.35 * v], [l / 2, h + v, -.35 * v], .025); } } }); } }
}
/** 梯形炮楼（164） */
export const bunker = (x: number, z: number, h = 5, a = 3.2): Item => ({ x, z, r: a * 1.6, min: 2, build(m, y) { m.frame(x, y, z); m.mat('panelwall', 'concrete_worn', blend(MC.concrete, MC.alloy, 0, 1.02), { wear: .6 }); m.tube(0, -1, 0, a * 1.45, h, a, 4); m.box(0, h, 0, a * .85, h + 1.1, a * .85); m.mat('plain', 'concrete_worn', blend(MC.asphalt, MC.alloy, 0, .34)); for (const s of [1, -1]) { m.box(0, h - 1.3, s * a * .82, a * .6, h - .9, .12); m.box(s * a * .82, h - 1.3, 0, .12, h - .9, a * .6); } } });
/** 点光源式路灯杆（灯头自发光） */
export function lamp(m: Mesh, x: number, y: number, z: number, dx: number, dz: number, h = 7, lit = 1) { m.frame(x, y, z, dx, dz); m.mat('plain', 'rust', blend(MC.concrete, MC.graphite, .45, 1.07), { wear: .7 }); m.bar([0, 0, 0], [0, h, 0], .16); m.bar([0, h, 0], [1.7, h + .25, 0], .1); m.mat(lit ? 'lamp' : 'plain', 'concrete', [1, .86, .62], { lit }); m.box(1.6, h + .08, 0, .38, h + .24, .14, { bottom: true }); }

/** 一排路灯，每 6 盏合成一个构件 */
export function lampRow(items: Item[], line: P[], step: number, /** 理想城的白色流线灯柱，光偏冷；不写是别处常见的旧灯杆 */ fine = false) {
  const at: { p: P; t: P }[] = []; let acc = step * .5; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue; let u = step - acc; while (u < L) { at.push({ p: [mix(a[0], b[0], u / L), mix(a[1], b[1], u / L)], t: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }); u += step; } acc = (acc + L) % step; }
  for (let i = 0; i < at.length; i += 6) { const g = at.slice(i, i + 6), c = g[g.length >> 1].p; items.push({ x: c[0], z: c[1], r: step * 4, min: 0, lamps: g.flatMap(e => [e.p[0], e.p[1], 6.5, 5, 13]), build(m, _y, lod, gy) { for (const e of g) { const y = gy(e.p[0], e.p[1]); if (lod > 1) { if (fine) { m.frame(e.p[0], y, e.p[1], e.t[1], -e.t[0]); m.mat('metal', 'concrete', blend(MC.ceramic, MC.alloy, .18), { wear: .04 }); m.limb([[0, 0, 0], [-.1, 4.6, 0], [.35, 6.6, 0], [2.3, 7.3, 0]], [.17, .12, .1, .05], lod > 2 ? 8 : 4); m.mat('lamp', 'concrete', [.8, .9, 1], { lit: 1 }); m.box(1.6, 7, 0, .7, 7.05, .09, { bottom: true }); } else lamp(m, e.p[0], y, e.p[1], e.t[1], -e.t[0], 7); continue; } const k = lod ? 1.2 : 1.9; m.frame(e.p[0], y, e.p[1]); m.mat('lamp', 'concrete', fine ? [.8, .9, 1] : [1, .86, .62], { lit: 1 }); m.box(0, 7 - k * .5, 0, k, 7 + k * .5, k, { bottom: true }); } } }); }
}
