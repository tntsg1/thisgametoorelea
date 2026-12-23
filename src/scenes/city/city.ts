// 街区生成：手工干道 → 大街区（cell）→ 递归切出街坊（block）→ 地块 → 建筑记录（Bld）。
// 建筑记录是唯一的数据源：地块贴图、远景体块、近景模型都从它来，所以位置、朝向、轮廓在任何距离都一致。
import { clamp, mix, noise2, rng, smooth } from '../../shared/noise.ts';
import { areaOf, bbox, centroid, distLine, hitBox, inset, inside, obb, rectIn, split, splitLoop, subdivide, type Box, type Cut, type P, type Poly } from './poly.ts';
import { CENTER, LINES, REGION, RINGS, RoadCls, Z, beltAt, dense, placeAt, sdRing4, wildness, zoneAt, type Line } from './plan.ts';
import { creekD, craterR, flood, lakeD, riverD } from './terrain.ts';
import { Net, Recs } from './recs.ts';
import { STY, type Layer, type StyName } from './styles.ts';
import { form } from './mega.ts';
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
export interface Street { p: P[]; hw: number; cls: RoadCls; seed: number; id?: string; ruin?: number; from?: number; to?: number; /** 两端所接道路的半宽 */ h0?: number; h1?: number }
export interface Block { /** 路缘线 */ curb: P[]; /** 建筑退线 */ lot: P[]; c: P; b: Box; z: Z; seed: number; wild: number; belt: number; use: Use }
export const enum Use { Built = 0, Park, Plaza, Rubble, Field, Wood, Wild, Lot }
/** 大街区。全城两千多格一直留着，坐标全排在一个数组里（写成对象要 8 MB），用到时再还原 */
export class Cell {
  /** 街坊和街道、建筑记录、连廊：用到才算，久不用的扔掉 */ net?: Net; recs?: Recs; links?: Link[];
  constructor(readonly i: number, readonly z: Z, private f: Float64Array, private o: number) {}
  get c(): P { return [this.f[this.o + 4], this.f[this.o + 5]]; }
  get b(): Box { const { f, o } = this; return { x0: f[o], z0: f[o + 1], x1: f[o + 2], z1: f[o + 3] }; }
  hit(b: Box) { const { f, o } = this; return f[o] < b.x1 && f[o + 2] > b.x0 && f[o + 1] < b.z1 && f[o + 3] > b.z0; }
  get poly(): Poly { const { f, o } = this, n = f[o + 6], p: P[] = new Array(n), e: number[] = new Array(n); for (let k = 0, j = o + 7; k < n; k++, j += 3) { p[k] = [f[j], f[j + 1]]; e[k] = f[j + 2]; } return { p, e }; }
}
/** 两栋巨楼之间的连廊。p、q 在两边墙面上，ya、yb 是离各自楼脚的高度；torn：一头断开滑落，斜搭在邻楼上 */
export interface Link { a: Bld; b: Bld; p: P; q: P; ya: number; yb: number; w: number; h: number; lit: number; hive: number; torn: boolean; seed: number }

// ───────── 第一级：手工干道切分 ─────────
const isBuilt = (z: Z) => z >= Z.Blast && z <= Z.Unfinished;
const ext = (p: P[], d = 220): P[] => { const a = p[0], b = p[1], y = p[p.length - 1], x = p[p.length - 2], u = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1; return [[a[0] + (a[0] - b[0]) / u * d, a[1] + (a[1] - b[1]) / u * d], ...p, [y[0] + (y[0] - x[0]) / v * d, y[1] + (y[1] - x[1]) / v * d]]; };
const near = (a: P, b: P) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < .5;
let CELLS: Cell[] | undefined; const ARTS: Street[] = []; const grid = new Map<number, number[]>();
const G = 2048, gk = (i: number, j: number) => (i + 64) * 256 + j + 64;
export function cells(): Cell[] {
  if (CELLS) return CELLS; const rnd = rng('qingquan-net'), by = (id: string) => LINES.find(l => l.id === id)!;
  const axis: P[] = [...by('north').pts.slice().reverse(), ...by('changling').pts.slice().reverse(), [60, 18000], ...by('south').pts];
  let ps: Poly[] = [{ p: REGION, e: REGION.map(() => 0) }]; const cut = (f: (q: Poly) => Poly[]) => { ps = ps.flatMap(f); };
  cut(q => split(q, axis, 24)); for (const id of ['ring5', 'ring4', 'ring3', 'ring2', 'ring1', 'ring0']) { const l = by(id); cut(q => splitLoop(q, l.pts, l.hw)); }
  for (const l of LINES) if (!l.closed && !['north', 'changling', 'south', 'parkroad'].includes(l.id)) { const e = ext(l.pts, l.cls === RoadCls.New || l.cls === RoadCls.Lane ? 20 : 220); cut(q => split(q, e, l.hw)); }
  // 第二级：干道间再切成约 1 平方公里的大街区；郊外的切大一些
  const cuts: Cut[] = [], zc = (c: P) => zoneAt(c[0], c[1]);
  ps = ps.flatMap(q => subdivide(q, c => { const z = zc(c); return z === Z.Crater || z === Z.Blast ? 2.4e6 : isBuilt(z) ? 1.05e6 : z === Z.Place ? 2e6 : z === Z.Field ? 1.5e6 : z === Z.Village ? 1.6e6 : 5e6; }, A => A > 2.6e6 ? 20 : 16, rnd, cuts));
  const mask = (x: number, z: number) => !!placeAt(x, z, 4) || lakeD(x, z) < 12 || riverD(x, z) < 20 || Math.hypot(x - CENTER[0], z - CENTER[1]) < craterR(Math.atan2(z - CENTER[1], x - CENTER[0])) + 60;
  for (const c of cuts) { const m: P = [(c.p[0][0] + c.p[c.p.length - 1][0]) / 2, (c.p[0][1] + c.p[c.p.length - 1][1]) / 2], z = zc(m), b = isBuilt(z); if (!b && z !== Z.Village && z !== Z.Field) continue; for (const p of clip(c.p, mask)) ARTS.push({ p, h0: near(p[0], c.p[0]) ? c.h0 : 0, h1: near(p[p.length - 1], c.p[c.p.length - 1]) ? c.h1 : 0, hw: b ? c.hw : 4, cls: b ? RoadCls.Art : RoadCls.Dirt, seed: ARTS.length * 7 + 3, ruin: .5 }); }
  const f = new Float64Array(ps.reduce((n, q) => n + 7 + q.p.length * 3, 0)); let o = 0; CELLS = ps.map((q, i) => { const c = centroid(q.p), b = bbox(q.p), at = o; f.set([b.x0, b.z0, b.x1, b.z1, c[0], c[1], q.p.length], o); o += 7; q.p.forEach((p, k) => { f[o++] = p[0]; f[o++] = p[1]; f[o++] = q.e[k]; }); return new Cell(i, zc(c), f, at); });
  for (const c of CELLS) { const b = c.b; for (let i = Math.floor(b.x0 / G); i <= Math.floor(b.x1 / G); i++) for (let j = Math.floor(b.z0 / G); j <= Math.floor(b.z1 / G); j++) { const k = gk(i, j); let q = grid.get(k); if (!q) grid.set(k, q = []); q.push(c.i); } }
  return CELLS;
}
/** 最近用过的街区格，两份名单：街坊的多边形一格约 4 KB，建筑记录一格约 11 KB。结果是确定的，久不用的扔掉，要用再算（一格不到 1 毫秒） */
const NETS = new Map<number, Cell>(), RECS = new Map<number, Cell>(), NET_MAX = 300, REC_MAX = 280;
function hot(m: Map<number, Cell>, max: number, c: Cell, drop: (c: Cell) => void) { m.delete(c.i); m.set(c.i, c); if (m.size > max) { const [i, o] = m.entries().next().value!; m.delete(i); drop(o); } }
export function cellsIn(b: Box): Cell[] { const C = cells(), s = new Set<number>(); for (let i = Math.floor(b.x0 / G); i <= Math.floor(b.x1 / G); i++) for (let j = Math.floor(b.z0 / G); j <= Math.floor(b.z1 / G); j++) for (const k of grid.get(gk(i, j)) ?? []) s.add(k); return [...s].map(i => C[i]).filter(c => c.hit(b)); }
/** 折线去掉落在 mask 内的部分 */
export function clip(p: P[], mask: (x: number, z: number) => boolean, step = 14): P[][] {
  const out: P[][] = []; let cur: P[] = []; const push = () => { if (cur.length > 1) out.push(cur); cur = []; };
  for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = i ? 1 : 0; k <= n; k++) { const q: P = [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]; if (mask(q[0], q[1])) push(); else { if (cur.length > 1 && k > 0 && k < n) cur.pop(), cur.push(q); else cur.push(q); } } }
  push(); return out;
}
let mains: (Street & { b: Box })[] | undefined;
/** 与范围相交的干道（手工 + 二级切分）。含环线和高架。 */
export function mainRoads(b: Box): Street[] {
  if (!mains) { cells(); const m = (l: Line) => (x: number, z: number) => lakeD(x, z) < 4 || l.cls !== RoadCls.New && l.id !== 'jushiwest' && l.id !== 'brown' && l.id !== 'beite' && !!placeAt(x, z) || l.cls === RoadCls.Art && Math.hypot(x - CENTER[0], z - CENTER[1]) < 1750;
    mains = [...LINES.flatMap((l, i) => { const p = l.closed ? [...l.pts, l.pts[0]] : l.pts; return clip(p, m(l), 40).map(q => ({ p: q, hw: l.hw, cls: l.cls, seed: 900 + i, id: l.id, ruin: l.ruin, from: l.from, to: l.to })); }), ...ARTS].map(s => ({ ...s, b: bbox(s.p) })); }
  return mains.filter(s => hitBox(s.b, b, s.hw));
}

// ───────── 第三级：街坊 ─────────
/** 由坐标得到的 0–1 随机数，与生成顺序无关 */
const hash = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
const T_BLOCK: Partial<Record<Z, number>> = { [Z.Blast]: 15e4, [Z.Core]: 12e4, [Z.Mega]: 10.5e4, [Z.Mega4]: 9.5e4, [Z.Urban]: 6.2e4, [Z.Industry]: 11e4, [Z.Estate]: 7.5e4, [Z.OldRes]: 3.4e4, [Z.Unfinished]: 8e4, [Z.Village]: 4e4, [Z.Field]: 5.2e4 };
/** 一格的街坊和街道。hold 为假时算完不留 */
export function net(c: Cell, hold = true): { blocks: Iterable<Block>; streets: Iterable<Street> } { if (!hold && !c.net) return makeNet(c); if (!c.net) { const q = makeNet(c); c.net = new Net(q.blocks, q.streets); } hot(NETS, NET_MAX, c, o => { o.net = undefined; }); return { blocks: c.net.blocks(), streets: c.net.streets() }; }
/** 还原街坊、街道。给了范围就只还原碰得到的街坊 */
export const blocks = (c: Cell, v?: Box): Block[] => { net(c); return [...c.net!.blocks(v)]; }, streets = (c: Cell): Street[] => { net(c); return [...c.net!.streets()]; };
function makeNet(c: Cell): { blocks: Block[]; streets: Street[] } {
  const rnd = rng(c.i * 7919 + 17), cuts: Cut[] = [], out: Block[] = [], streets: Street[] = [];
  const tz = (q: P) => zoneAt(q[0], q[1]), parts = subdivide(c.poly, q => T_BLOCK[tz(q)] ?? (beltAt(q[0], q[1]) < 6 ? 6e4 : 9e5), A => { const z = c.z; return z === Z.Field ? A > 2e5 ? 3 : 1.6 : z === Z.OldRes || z === Z.Village ? A > 1e5 ? 7 : 4.5 : A > 3e5 ? 13 : A > 1.6e5 ? 10.5 : 8; }, rnd, cuts);
  const skip = (x: number, z: number) => !!placeAt(x, z, 2) || lakeD(x, z) < 10 || riverD(x, z) < 16 || creekD(x, z) < 1 || Math.hypot(x - CENTER[0], z - CENTER[1]) < craterR(Math.atan2(z - CENTER[1], x - CENTER[0])) + 240;
  for (const k of cuts) { const m = k.p[0], n = k.p[k.p.length - 1], z = tz([(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]); const dn = z === Z.Field || z === Z.Village ? 1 : dense((m[0] + n[0]) / 2, (m[1] + n[1]) / 2); if (z === Z.Wild || dn < .12 + .3 * hash(m[0], m[1])) continue; for (const p of clip(k.p, skip)) streets.push({ p, h0: near(p[0], m) ? k.h0 : 0, h1: near(p[p.length - 1], n) ? k.h1 : 0, hw: k.hw, cls: z === Z.Field || z === Z.Village || dn < .5 ? RoadCls.Dirt : k.hw > 7.5 ? RoadCls.St : RoadCls.Lane, seed: c.i * 131 + streets.length, ruin: .5 }); }
  for (const q of parts) {
    const seed = (c.i * 1013 + out.length * 37) | 0, r = rng(seed), ct = centroid(q.p); let z = tz(ct); const belt = beltAt(ct[0], ct[1]);
    if (z === Z.Place || z === Z.Crater || lakeD(ct[0], ct[1]) < 0 || riverD(ct[0], ct[1]) < 0) continue;
    const curb = inset(q); if (!curb) continue; const walk = z === Z.Field ? .5 : z === Z.OldRes || z === Z.Village ? 2.5 : z === Z.Estate || z === Z.Unfinished ? 6 : 5, lot = inset({ p: curb.p, e: curb.p.map(() => walk) });
    const w = wildness(ct[0], ct[1]), t = r(); let use = Use.Built;
    if (z === Z.Field) use = Use.Field; else if (z === Z.Wild) use = belt < 6 ? Use.Wood : Use.Wild;
    else if (z !== Z.Village && dense(ct[0], ct[1]) < .04 + .34 * hash(ct[1], ct[0])) use = Use.Wild;
    else if (!lot || areaOf(lot.p) < 500) use = Use.Plaza; else if (z !== Z.Industry && t < .05 + w * .05) use = Use.Park; else if (z !== Z.OldRes && t < .1 + w * .05) use = Use.Plaza; else if (z === Z.Blast ? t < .5 : t < .1 + w * .09) use = Use.Rubble;
    out.push({ curb: curb.p, lot: lot?.p ?? curb.p, c: ct, b: bbox(curb.p), z, seed, wild: w, belt, use });
  }
  return { blocks: out, streets };
}

// ───────── 第四级：建筑 ─────────
export const pick = <T>(r: () => number, a: readonly T[]) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
export const rgb = (h: number): RGB => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
export const jit = (r: () => number, c: RGB, k = .06): RGB => { const v = 1 + (r() - .5) * 2 * k, w = (r() - .5) * k * .5; return [clamp(c[0] * v + w, .02, .98), clamp(c[1] * v, .02, .98), clamp(c[2] * v - w, .02, .98)]; };
export { PAL };
/** 战前楼高（米）。第 85、264、382 章：四环内最矮的也基本在六百米以上，往市中心普遍过千米；外围数百米。
 *  节奏：大多数楼贴着本地基准，七分之一左右是成簇的超高楼，簇与簇之间留出低谷 */
export function heightAt(x: number, z: number, belt: number, r: () => number): number {
  const d = Math.hypot(x - CENTER[0], z - CENTER[1]), n = noise2(x / 1700, z / 1700, 61), m = noise2(x / 560, z / 560, 62), t = r(), k = smooth(.1, .75, n + m * .4), sup = t > .93 - .2 * k, u = r();
  if (belt <= 2) { const b = mix(980, 720, smooth(2200, 6400, d)); return sup ? b * (1.28 + .42 * u) + 120 * k : b * (.72 + .36 * u) + 190 * n + 70 * m; }
  if (belt === 3) { const b = mix(800, 640, smooth(5800, 10800, d)); return sup ? b * (1.3 + .36 * u) : b * (.84 + .26 * u) + 130 * n + 50 * m; }
  if (belt === 4) return sup && k > .2 ? 780 + 260 * u : 575 + 120 * u * u + 110 * Math.max(0, n) + (1 - smooth(9500, 13500, d)) * 60 + 40 * m;
  if (belt === 5) { const e = 1 - smooth(-200, 2900, sdRing4(x, z) + 900 * n); return sup ? 330 + 300 * u + 120 * e : clamp(135 + 200 * n + 130 * m + 160 * u * u + 290 * e * (.55 + .6 * u), 42, 600); } // 四环外先是几百米的缓坡，再落到普通城区
  const o = clamp(1 - (d - 14300) / 5200); return 34 + 62 * u + 150 * o * clamp(.35 + n + m * .5) + (t > .93 ? 190 * o : 0);
}
/** 菌毯覆盖程度：以市中心为根，沿西北、东北、南三个方向伸出，不越过二环太多（633、635） */
export function hiveAt(x: number, z: number): number { const dx = x - CENTER[0], dz = z - CENTER[1], r = Math.hypot(dx, dz), a = Math.atan2(dz, dx), L = 4300 + 1500 * Math.cos(a + 2.2) + 900 * Math.cos(3 * a + .8) + 1100 * noise2(x / 1300, z / 1300, 81); return r > L ? 0 : smooth(0, .42, 1 - r / L) * smooth(1450, 1900, r); }
export function fit(poly: P[], maxA: number, maxB: number, k0 = 1): { x: number; z: number; ux: number; uz: number; a: number; b: number } | undefined {
  const o = obb(poly), c = centroid(poly); for (const [cx, cz] of [[o.cx, o.cz], c]) for (let k = k0; k > .42; k -= .07) { const a = Math.min(maxA, o.a * k), b = Math.min(maxB, o.b * k); if (rectIn(poly, cx, cz, o.ux, o.uz, a, b)) return { x: cx, z: cz, ux: o.ux, uz: o.uz, a, b }; } return undefined;
}
const free = (x: number, z: number, r: number) => lakeD(x, z) > r + 14 && riverD(x, z) > r + 24 && creekD(x, z) > r + 2 && !placeAt(x, z, r + 6);
export interface Ctx { r: () => number; bl: Block; out: Bld[]; ruin: number; hive: number; /** 手工场地：不避让场地边界，维护良好 */ kept?: boolean; lit?: number }
export function add(c: Ctx, f: { x: number; z: number; ux: number; uz: number; a: number; b: number }, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  const { r, bl } = c; if (!c.kept && !free(f.x, f.z, Math.max(f.a, f.b))) return undefined; const q = STY[sty], n = Math.max(1, Math.round(h / q.fh)); h = n * q.fh;
  // 损坏：整体倒伏、只剩残根、上部坍塌、顶部缺角、倾斜
  let keep = 1, lean = 0, fallen = false; const R = c.ruin, t = r(), dir = r() * 6.283, slim = h / Math.min(f.a, f.b) / 2;
  if (t < R * .07 && h > 36 && h < 150 && slim > 2.2) fallen = true; else if (t < R * .16) keep = .05 + r() * .13; else if (t < R * .4) keep = .24 + r() * .5; else if (t < R * .86) keep = .78 + r() * .19;
  if (!fallen && r() < R * (bl.wild > .7 ? .3 : .11) && slim > 1.6) lean = (.02 + r() * r() * .13) * Math.min(1, 9 / slim);
  if (c.kept) { keep = 1; lean = 0; fallen = false; } else if (r() < .025) keep = Math.min(keep, .9);
  const b: Bld = { ...f, h, m, sty, mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)), roof: 'concrete_worn', rtint: jit(r, pick(r, PAL.roof), .1), seed: Math.floor(r() * 65535), keep, lean, dir, fallen, wear: clamp(.45 + R * .4 + (r() - .5) * .3), green: clamp(bl.wild * .8 - .1 + (r() - .5) * .34, 0, .68), soot: r() < .1 * R + .03 ? .4 + r() * .6 : r() * .12, lit: c.lit ?? 0, hive: c.hive * (.55 + r() * .6), ...o };
  c.out.push(b); return b;
}
export function lots(poly: P[], T: number, gap: number, r: () => number): P[][] { return subdivide({ p: poly, e: poly.map(() => 0) }, () => T, () => gap / 2, r, []).map(q => inset(q)?.p).filter((q): q is P[] => !!q && areaOf(q) > T * .22); }

const FACADE: { s: StyName; m: Layer; p: RGB[]; w: number }[] = [{ s: 'mega', m: 'concrete_panel', p: PAL.mega, w: 4 }, { s: 'megaB', m: 'concrete', p: PAL.mega, w: 3.2 }, { s: 'curtain', m: 'concrete', p: PAL.glass, w: 1.6 }, { s: 'curtainG', m: 'concrete', p: PAL.glass, w: 1.2 }, { s: 'mega', m: 'concrete_panel', p: PAL.dark, w: 1 }];
const OFFICE: typeof FACADE = [{ s: 'office', m: 'concrete_worn', p: PAL.off, w: 3 }, { s: 'ribbon', m: 'concrete', p: PAL.off, w: 2.4 }, { s: 'grid', m: 'concrete', p: PAL.off, w: 2 }, { s: 'curtain', m: 'concrete', p: PAL.glass, w: 1.6 }, { s: 'curtainG', m: 'concrete', p: PAL.glass, w: 1 }, { s: 'grid', m: 'concrete_panel', p: PAL.dark, w: .8 }];
const RES: typeof FACADE = [{ s: 'flat', m: 'plaster', p: PAL.res, w: 3 }, { s: 'flatBay', m: 'plaster', p: PAL.res, w: 2 }, { s: 'flat', m: 'concrete_worn', p: PAL.res, w: 2 }, { s: 'flatOld', m: 'brick', p: PAL.brick, w: .5 }];
/** 战前设备还通着电的比例：越靠市中心的核心区留存越多（推测；磁轨层与应急电源见 85、264） */
const power = (r: () => number, belt: number) => r() < (belt <= 2 ? .16 : belt <= 4 ? .1 : .05) ? .3 + r() * .7 : 0;
const wpick = (r: () => number, a: typeof FACADE) => { let s = 0; for (const q of a) s += q.w; let t = r() * s; for (const q of a) if ((t -= q.w) <= 0) return q; return a[0]; };
const look = (r: () => number, a: typeof FACADE) => { const f = wpick(r, a); return { sty: f.s, mat: f.m, tint: jit(r, pick(r, f.p)) }; }, megaLook = (r: () => number, belt: number) => ({ ...look(r, FACADE), lit: power(r, belt), pre: true });

function megaBlock(c: Ctx) { // 裙房铺满街坊，塔楼立在上面，密排如骨牌
  const { r, bl } = c, A = areaOf(bl.lot), ph = 5.6 * (4 + Math.floor(r() * 7)); if (bl.z !== Z.Blast) for (const q of lots(bl.lot, 26000, 9, r)) { const f = fit(q, 140, 110, .97); if (f && f.b > 14) add(c, f, ph * (.6 + r() * .6), M.Podium, 'podium', { ...look(r, OFFICE.slice(0, 1)), sty: 'podium', keep: r() < c.ruin * .3 ? .5 : 1, lean: 0, fallen: false }); }
  const T = bl.belt <= 2 ? 21000 : bl.belt === 3 ? 17000 : 15000; for (const q of lots(inset({ p: bl.lot, e: bl.lot.map(() => 9) })?.p ?? bl.lot, Math.min(T, A * .8), 20 + r() * 12, r)) {
    const f = fit(q, 56, 44, .8); if (!f || f.b < 19) continue; if (f.a > f.b * 1.75 && r() < .75) f.a = f.b * (1.2 + r() * .5); let h = heightAt(f.x, f.z, bl.belt, r); const lk = megaLook(r, bl.belt);
    if (bl.z === Z.Blast) { const d = Math.hypot(f.x - CENTER[0], f.z - CENTER[1]), e = 1 - smooth(1900, 3700, d); if (r() < e * .34) { add(c, f, h * (.16 + r() * .16), M.Mega, lk.sty, { ...lk, fallen: true, keep: 1, dir: Math.atan2(f.z - CENTER[1], f.x - CENTER[0]) + (r() - .5) * .8, wear: 1 }); continue; } const k = r(); add(c, f, h, M.Mega, lk.sty, { ...lk, keep: mix(.7 + k * .3, .03 + k * .32, e), fallen: false, lean: e * r() * .1, dir: Math.atan2(f.z - CENTER[1], f.x - CENTER[0]), wear: 1, soot: .5 + r() * .5 }); continue; }
    h = Math.max(h, bl.belt <= 4 ? 540 : h); add(c, f, h, M.Mega, lk.sty, lk);
  }
}
export function urbanBlock(c: Ctx) {
  const { r, bl } = c, T = 5200 + r() * 6200; for (const q of lots(bl.lot, T, 9 + r() * 9, r)) {
    const f = fit(q, 42, 30, .9); if (!f || f.b < 8) continue; const h0 = heightAt(f.x, f.z, bl.belt, r), t = r(), a = areaOf(q);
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
function oldBlock(c: Ctx) { const { r, bl } = c; if (r() < .62) return estateBlock(c, false); for (const q of lots(bl.lot, 900 + r() * 700, 3.5, r)) { const f = fit(q, 18, 9, .94); if (f && f.b > 3.5) add(c, f, 3.4 * (2 + Math.floor(r() * 5)), r() < .16 ? M.Ell : M.Box, r() < .5 ? 'shop' : 'flatOld', { mat: pick(r, ['plaster', 'brick', 'concrete_worn'] as Layer[]), tint: jit(r, pick(r, r() < .25 ? PAL.brick : PAL.old), .1), roof: r() < .3 ? 'roof_tile' : 'concrete_worn' }); } }
export function industryBlock(c: Ctx) {
  const { r, bl } = c; for (const q of lots(bl.lot, 7000 + r() * 16000, 13, r)) { const f = fit(q, 105, 44, .92); if (!f || f.b < 8) continue; const t = r();
    if (t < .66) { const b = add(c, f, 9 + r() * 13, M.Shed, 'shed', { mat: 'corrugated', tint: jit(r, pick(r, PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .12), lean: 0, fallen: false }); if (b && r() < .45) { const s = r() < .5 ? 1 : -1; c.out.push({ ...b, x: b.x + b.ux * (b.a - 6) * s, z: b.z + b.uz * (b.a - 6) * s, a: 2.6 + r() * 1.6, b: 2.6, h: 46 + r() * 90, m: M.Chimney, sty: 'plain', mat: r() < .5 ? 'concrete_worn' : 'brick', tint: jit(r, r() < .5 ? PAL.off[1] : PAL.brick[1]), keep: r() < .3 ? .5 : 1, seed: b.seed + 1 }); } }
    else if (t < .8) { const n = 2 + Math.floor(r() * 4); for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * f.b * 1.25; if (Math.abs(u) + f.b * .5 < f.a) add(c, { ...f, x: f.x + f.ux * u, z: f.z + f.uz * u, a: f.b * .52, b: f.b * .52 }, 9 + r() * 12, M.Tank, 'plain', { mat: 'rust', tint: jit(r, blend(MC.alloy, MC.concrete, .5), .1), fallen: false, lean: 0, keep: 1 }); } }
    else add(c, f, 40 + r() * 190, M.Tower, 'plant', { mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)) });
  }
}
function villageBlock(c: Ctx, dens = .5) { const { r, bl } = c; for (const q of lots(bl.lot, 850, 6, r)) { if (r() > dens) continue; const f = fit(q, 7.5, 5.2, .7); if (f && f.b > 3) add(c, f, 3 * (1 + Math.floor(r() * 3)), M.House, 'flatOld', { mat: r() < .5 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .4 ? PAL.brick : PAL.old), .1), roof: 'roof_tile', rtint: jit(r, blend(MC.rust, MC.graphite, .6), .15), lean: 0, fallen: false }); } }
function unfinishedBlock(c: Ctx) { const before = c.out.length; estateBlock(c, true); for (const b of c.out.slice(before)) if (b.m === M.Slab && c.r() < .8) { const n = Math.max(3, Math.round(b.h / 3.2 * (.25 + c.r() * .75))); Object.assign(b, { m: M.Frame, sty: 'frame', h: n * 3.2, mat: 'concrete_worn', tint: jit(c.r, MC.concrete), green: b.green * .8, keep: Math.max(b.keep, .7), fallen: false }); } }

/** 某个大街区内的建筑记录 */
export function records(c: Cell): Recs { c.recs ??= new Recs(makeBlds(c)); hot(RECS, REC_MAX, c, o => { o.recs = o.links = undefined; }); return c.recs; }
/** 逐栋取大街区里楼心落在范围内的楼。hold 为假时算完就丢，给一次扫过几百格的远景用；one 见 Recs.in */
export function* scan(c: Cell, b: Box, hold: boolean, one?: Bld): Generator<Bld> { if (hold || c.recs) yield* records(c).in(b, one); else for (const q of makeBlds(c)) if (q.x >= b.x0 && q.x < b.x1 && q.z >= b.z0 && q.z < b.z1) yield q; }
/** 某个大街区内的全部建筑。每次都是新的对象，改了不影响记录 */
export const buildings = (c: Cell): Bld[] => records(c).all();
function makeBlds(c: Cell): Bld[] {
  const out: Bld[] = []; for (const bl of c.net ? c.net.blocks() : makeNet(c).blocks) if (bl.use === Use.Built || bl.use === Use.Rubble) {
    const r = rng(bl.seed ^ 0x5bd1), d = Math.hypot(bl.c[0] - CENTER[0], bl.c[1] - CENTER[1]), hv = hiveAt(bl.c[0], bl.c[1]);
    // 北郊几乎未受战略武器直接打击（31），越往市中心毁得越重
    const ruin = clamp(.3 + bl.wild * .3 + (1 - smooth(3500, 12000, d)) * .3 + noise2(bl.c[0] / 700, bl.c[1] / 700, 91) * .22 + hv * .2 - (d > 16000 ? .1 : 0), .1, 1), x: Ctx = { r, bl, out: [], ruin: bl.use === Use.Rubble ? 1.6 : ruin, hive: hv };
    if (bl.use === Use.Rubble && r() < .55) { rubble(x); out.push(...x.out); continue; }
    switch (bl.z) { case Z.Blast: case Z.Core: case Z.Mega: case Z.Mega4: megaBlock(x); break; case Z.Urban: urbanBlock(x); break; case Z.Industry: industryBlock(x); break; case Z.Estate: estateBlock(x, true); break; case Z.OldRes: oldBlock(x); break; case Z.Unfinished: unfinishedBlock(x); break; case Z.Village: villageBlock(x, .55); break; }
    out.push(...x.out);
  } else if (bl.use === Use.Wood) { // 被森林吞没的街坊：只剩零星残楼
    const r = rng(bl.seed ^ 0x77), x: Ctx = { r, bl, out: [], ruin: 1.3, hive: 0 }; urbanBlock({ ...x, bl: { ...bl, wild: 1 } }); x.out = x.out.filter(() => r() < .16);
    out.push(...x.out);
  }
  return out.filter(q => { const k = dense(q.x, q.z); if (k >= 1) return true; if (hash(q.x, q.z) > k * 1.15) return false; if (q.h > 14 && q.m !== M.Rubble) q.h = Math.max(4, Math.round(q.h * (.3 + .7 * k) / 3.2)) * 3.2; q.green = clamp(q.green + .3 * (1 - k), 0, .8); return true; });
}
function rubble(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 6000, 6, r)) { const f = fit(q, 45, 32, .95); if (f && f.b > 6) add(c, f, 6 + r() * 16, M.Rubble, 'plain', { mat: 'rubble', tint: jit(r, blend(MC.concrete, MC.canvas, .3, .85)), roof: 'rubble', lean: 0, fallen: false, keep: 1 }); } }
/** 从楼心朝 (dx, dz) 方向，在离楼脚 y 米处穿出墙面的距离 */
function exit(b: Bld, y: number, dx: number, dz: number): number {
  const ds = dx * b.ux + dz * b.uz, dt = -dx * b.uz + dz * b.ux; let far = 0; for (const g of form(b).segs) { if (y < g.y0 || y >= g.y1) continue; const k = (y - g.y0) / (g.y1 - g.y0), [s, t, a, c] = g.p.map((v, i) => v + (g.q[i] - v) * k), u0 = (s - a) / (ds || 1e-9), u1 = (s + a) / (ds || 1e-9), v0 = (t - c) / (dt || 1e-9), v1 = (t + c) / (dt || 1e-9), n = Math.max(Math.min(u0, u1), Math.min(v0, v1)), f = Math.min(Math.max(u0, u1), Math.max(v0, v1)); if (f > Math.max(n, 0) && f > far) far = f; }
  return far;
}
/** 巨楼之间的连廊：大街区内两两配对，不穿过第三栋楼；四分之一左右断开滑落，菌毯深处的换成肉索 */
export function links(c: Cell): Link[] {
  if (c.links) return c.links; const B = buildings(c).filter(b => b.m === M.Mega && !b.fallen && b.lean < .02 && b.h * b.keep > 200 || b.m === M.Tower && b.h * b.keep > 260 && !b.fallen && b.lean < .02), out: Link[] = [], r = rng(c.i * 547 + 29), deg = new Map<Bld, number>(), pr: [number, Bld, Bld][] = [];
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const d = Math.hypot(B[i].x - B[j].x, B[i].z - B[j].z); if (d < 260) pr.push([d, B[i], B[j]]); } pr.sort((p, q) => p[0] - q[0]);
  for (const [d, a, b] of pr) {
    const hv = Math.min(a.hive, b.hive), t = r(), k = r(), e = r(), g = r(); if ((deg.get(a) ?? 0) > 1 || (deg.get(b) ?? 0) > 1 || t > (hv > .3 ? .62 : .3)) continue; const dx = (b.x - a.x) / d, dz = (b.z - a.z) / d, top = Math.min(a.h * a.keep, b.h * b.keep) * .86, ya = Math.round(top * (.3 + .62 * k) / 4.6) * 4.6, torn = hv <= .3 && e < .27, ea = exit(a, ya, dx, dz); if (!ea) continue;
    const g0 = d - ea - exit(b, ya, -dx, -dz), yb = torn ? Math.max(30, ya - g0 * (.45 + .7 * g)) : ya, eb = exit(b, yb, -dx, -dz), L = d - ea - eb; if (!eb || L < 11 || L > (hv > .3 ? 190 : 130)) continue; const p: P = [a.x + dx * ea, a.z + dz * ea], q: P = [b.x - dx * eb, b.z - dz * eb];
    if (B.some(o => { if (o === a || o === b) return false; for (const u of [.2, .5, .8]) { const x = p[0] + (q[0] - p[0]) * u - o.x, z = p[1] + (q[1] - p[1]) * u - o.z; if (Math.abs(x * o.ux + z * o.uz) < o.a + 9 && Math.abs(-x * o.uz + z * o.ux) < o.b + 9) return true; } return false; })) continue;
    const w = 9 + 8 * g, base: Link = { a, b, p, q, ya, yb, w, h: 7 + 6 * k, lit: torn ? 0 : Math.max(a.lit, b.lit), hive: hv, torn, seed: Math.floor(e * 65535) }; out.push(base); deg.set(a, (deg.get(a) ?? 0) + 1); deg.set(b, (deg.get(b) ?? 0) + 1);
    if (!torn && hv <= .3 && g > .72) { const y2 = Math.round(ya * .72 / 4.6) * 4.6, e1 = exit(a, y2, dx, dz), e2 = exit(b, y2, -dx, -dz); if (e1 && e2 && d - e1 - e2 > 8) out.push({ ...base, p: [a.x + dx * e1, a.z + dz * e1], q: [b.x - dx * e2, b.z - dz * e2], ya: y2, yb: y2, w: w * .8, seed: base.seed + 1 }); }
  }
  return c.links = out;
}
export { flood };
/** 测试与统计 */
export const stats = () => ({ cells: cells().length, arts: ARTS.length });
export { distLine, RINGS };
