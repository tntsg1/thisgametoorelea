// 建筑记录的紧凑存法。一栋楼写成对象要六百字节，全城近二十万栋；这里每栋 192 字节，用到哪几栋再还原成对象。
// 数值原样存双精度：各个细节级别、地面贴图读到的必须和刚生成时一模一样。
import type { Block, Bld, Link, M, Street, Use } from './city.ts';
import { discard, release } from './mem.ts';
import type { RoadCls, Z } from './plan.ts';
import { hitBox, type Box, type P } from './poly.ts';
import { LAYERS, LY, SI, type Layer, type StyName } from './styles.ts';

const NAMES = Object.keys(SI) as StyName[], TAGS = ['', 'jushi', 'alliance', 'hotel', 'smoke', 'tower', 'slum', 'stack', 'spire', 'neat'], F = 22, U = 8, NONE = 65535;
export const blank = (): Bld => ({ x: 0, z: 0, ux: 1, uz: 0, a: 0, b: 0, h: 0, m: 0 as M, sty: 'plain', mat: 'concrete', tint: [0, 0, 0], roof: 'concrete', rtint: [0, 0, 0], seed: 0, keep: 1, lean: 0, dir: 0, fallen: false, wear: 0, green: 0, soot: 0, lit: 0, hive: 0, y: undefined, from: undefined, to: undefined, pre: false, tag: undefined }), keepBld = (q: Bld): Bld => ({ ...q, tint: [...q.tint], rtint: [...q.rtint] });
export class Recs {
  n = 0; private f: Float64Array; private u: Uint16Array;
  constructor(bs: Bld[], room = bs.length) { this.f = new Float64Array(room * F); this.u = new Uint16Array(room * U); for (const b of bs) this.push(b); }
  /** 抄一份进来，b 之后可以接着改 */
  push(b: Bld): void {
      if ((this.n + 1) * F > this.f.length) { const f = this.f, u = this.u, N = Math.max(64, this.n * 2); this.f = new Float64Array(N * F); this.u = new Uint16Array(N * U); this.f.set(f); this.u.set(u); release(f); release(u); } const { f, u } = this, i = this.n * F, j = this.n * U; this.n++;
      f[i] = b.x; f[i + 1] = b.z; f[i + 2] = b.ux; f[i + 3] = b.uz; f[i + 4] = b.a; f[i + 5] = b.b; f[i + 6] = b.h; f[i + 7] = b.keep; f[i + 8] = b.lean; f[i + 9] = b.dir; f[i + 10] = b.wear; f[i + 11] = b.green; f[i + 12] = b.soot; f[i + 13] = b.lit; f[i + 14] = b.hive; f[i + 15] = b.y ?? NaN;
      for (let k = 0; k < 3; k++) { f[i + 16 + k] = b.tint[k]; f[i + 19 + k] = b.rtint[k]; }
      if (!(b.seed >= 0 && b.seed < 65536) || SI[b.sty] === undefined || LY[b.mat] === undefined || LY[b.roof] === undefined) throw new Error(`楼的记录写错了：${JSON.stringify(b)}`); let tag = TAGS.indexOf(b.tag ?? ''); if (tag < 0) tag = TAGS.push(b.tag!) - 1; u[j] = b.m; u[j + 1] = SI[b.sty]; u[j + 2] = LY[b.mat]; u[j + 3] = LY[b.roof]; u[j + 4] = b.seed; u[j + 5] = b.from ?? NONE; u[j + 6] = b.to ?? NONE; u[j + 7] = (b.fallen ? 1 : 0) | (b.pre ? 2 : 0) | tag << 2;
  }
  /** 还原第 q 栋，写进 o */
  read(q: number, o: Bld): Bld {
    const f = this.f, u = this.u, i = q * F, j = q * U, y = f[i + 15], t = u[j + 7]; o.x = f[i]; o.z = f[i + 1]; o.ux = f[i + 2]; o.uz = f[i + 3]; o.a = f[i + 4]; o.b = f[i + 5]; o.h = f[i + 6]; o.keep = f[i + 7]; o.lean = f[i + 8]; o.dir = f[i + 9]; o.wear = f[i + 10]; o.green = f[i + 11]; o.soot = f[i + 12]; o.lit = f[i + 13]; o.hive = f[i + 14]; o.y = y === y ? y : undefined;
    for (let k = 0; k < 3; k++) { o.tint[k] = f[i + 16 + k]; o.rtint[k] = f[i + 19 + k]; } o.m = u[j] as M; o.sty = NAMES[u[j + 1]]; o.mat = LAYERS[u[j + 2]] as Layer; o.roof = LAYERS[u[j + 3]] as Layer; o.seed = u[j + 4]; o.from = u[j + 5] === NONE ? undefined : u[j + 5]; o.to = u[j + 6] === NONE ? undefined : u[j + 6]; o.fallen = (t & 1) > 0; o.pre = (t & 2) > 0; o.tag = t >> 2 ? TAGS[t >> 2] : undefined; return o;
  }
  at(q: number): Bld { return this.read(q, blank()); }
  /** 楼心落在范围内的（含左上边，不含右下边）。one：一直写进同一个对象，给看一眼就过的地方用，要留下的用 keepBld 抄一份 */
  *in(b: Box, one?: Bld): Generator<Bld> { const f = this.f; for (let q = 0, i = 0; q < this.n; q++, i += F) if (f[i] >= b.x0 && f[i] < b.x1 && f[i + 1] >= b.z0 && f[i + 1] < b.z1) yield this.read(q, one ?? blank()); }
  /** 占地可能碰到范围的：外扩楼的半长加半宽再加 m 米。每次给的是同一个对象，不能留着 */
  *near(b: Box, m: number): Generator<Bld> { const f = this.f, o = blank(); for (let q = 0, i = 0; q < this.n; q++, i += F) { const R = f[i + 4] + f[i + 5] + m; if (f[i] > b.x0 - R && f[i] < b.x1 + R && f[i + 1] > b.z0 - R && f[i + 1] < b.z1 + R) yield this.read(q, o); } }
  /** 从头到尾逐栋，one 同上 */
  *each(one: Bld): Generator<Bld> { for (let q = 0; q < this.n; q++) yield this.read(q, one); }
  all(): Bld[] { return Array.from({ length: this.n }, (_, q) => this.at(q)); }
  /** 抄一份大小正好的 */ copy(): Recs { const q = new Recs([]); q.f = this.f.slice(0, this.n * F); q.u = this.u.slice(0, this.n * U); q.n = this.n; return q; }
  get bytes() { return this.f.byteLength + this.u.byteLength; }
  /** 不再用了，见 mem.ts */ free() { discard(this.f, this.u); }
}

/** 一格里的连廊。写成对象时每条都拖着两头的整栋楼，理想城一个线程要 12 MB；这里两头的楼只记它在这一格建筑记录里是第几栋，用到再还原。同一次还原里，同一栋楼是同一个对象 */
export class Links {
  private f: Float64Array; readonly n: number;
  /** no 是每栋楼在 R 里的编号 */ constructor(L: Link[], private R: Recs, no: Map<Bld, number>) {
    const f = this.f = new Float64Array(L.length * 14); this.n = L.length;
    L.forEach((l, i) => f.set([no.get(l.a)!, no.get(l.b)!, l.p[0], l.p[1], l.q[0], l.q[1], l.ya, l.yb, l.w, l.h, l.lit, l.hive, l.seed, (l.torn ? 1 : 0) | (l.neat ? 2 : 0)], i * 14));
  }
  all(): Link[] { const B: Bld[] = [], b = (k: number) => B[k] ??= this.R.at(k), f = this.f; return Array.from({ length: this.n }, (_, i) => { i *= 14; return { a: b(f[i]), b: b(f[i + 1]), p: [f[i + 2], f[i + 3]], q: [f[i + 4], f[i + 5]], ya: f[i + 6], yb: f[i + 7], w: f[i + 8], h: f[i + 9], lit: f[i + 10], hive: f[i + 11], seed: f[i + 12], torn: (f[i + 13] & 1) > 0, neat: (f[i + 13] & 2) > 0 || undefined }; }); }
  /** 不再用了，见 mem.ts */ free() { discard(this.f); }
}

/** 一格的街坊和街道，全部排进一个双精度数组：每格约 4 KB，写成对象要 18 KB */
export class Net {
  private f: Float64Array; readonly nb: number; readonly ns: number; private s0: number;
  constructor(bs: Block[], ss: Street[]) {
    const o: number[] = [], pts = (p: P[]) => { for (const q of p) o.push(q[0], q[1]); }; this.nb = bs.length; this.ns = ss.length;
    for (const b of bs) { const same = b.lot === b.curb; o.push(b.curb.length, same ? 0 : b.lot.length, b.c[0], b.c[1], b.b.x0, b.b.z0, b.b.x1, b.b.z1, b.z, b.seed, b.wild, b.belt, b.use); pts(b.curb); if (!same) pts(b.lot); } this.s0 = o.length;
    for (const s of ss) { o.push(s.p.length, s.hw, s.cls, s.seed, s.ruin ?? NaN, s.h0 ?? 0, s.h1 ?? 0, +!!s.lamps + (s.flat ? 2 : 0) + (s.lamps === false ? 4 : 0) + (s.lume ? 8 : 0) + (s.bare ? 16 : 0)); pts(s.p); } this.f = new Float64Array(o);
  }
  /** 不再用了，见 mem.ts */ free() { discard(this.f); }
  private pts(i: number, n: number): P[] { const p: P[] = new Array(n); for (let k = 0; k < n; k++) p[k] = [this.f[i + k * 2], this.f[i + k * 2 + 1]]; return p; }
  /** 街坊；给了范围就只还原碰得到的 */
  *blocks(v?: Box): Generator<Block> {
    const f = this.f; for (let q = 0, i = 0; q < this.nb; q++) { const n = f[i], m = f[i + 1], b: Box = { x0: f[i + 4], z0: f[i + 5], x1: f[i + 6], z1: f[i + 7] }; if (!v || hitBox(b, v)) { const curb = this.pts(i + 13, n); yield { curb, lot: m ? this.pts(i + 13 + n * 2, m) : curb, c: [f[i + 2], f[i + 3]], b, z: f[i + 8] as Z, seed: f[i + 9], wild: f[i + 10], belt: f[i + 11], use: f[i + 12] as Use }; } i += 13 + (n + m) * 2; }
  }
  /** 街道；给了范围就只还原离它不到半宽加 m 米的 */
  *streets(v?: Box, m = 0): Generator<Street> { const f = this.f; for (let q = 0, i = this.s0; q < this.ns; q++) { const n = f[i], r = f[i + 4]; if (v) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = i + 8; k < i + 8 + n * 2; k += 2) { if (f[k] < a) a = f[k]; if (f[k] > c) c = f[k]; if (f[k + 1] < b) b = f[k + 1]; if (f[k + 1] > d) d = f[k + 1]; } if (!hitBox({ x0: a, z0: b, x1: c, z1: d }, v, f[i + 1] + m)) { i += 8 + n * 2; continue; } } yield { p: this.pts(i + 8, n), hw: f[i + 1], cls: f[i + 2] as RoadCls, seed: f[i + 3], ruin: r === r ? r : undefined, h0: f[i + 5], h1: f[i + 6], ...(f[i + 7] & 5 ? { lamps: (f[i + 7] & 1) > 0 } : {}), ...(f[i + 7] & 2 ? { flat: true } : {}), ...(f[i + 7] & 8 ? { lume: true } : {}), ...(f[i + 7] & 16 ? { bare: true } : {}) }; i += 8 + n * 2; } }
}
