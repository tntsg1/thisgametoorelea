// 一座城市的路网和缓存：手工干道 → 大街区（cell）→ 递归切出街坊（block）→ 建筑记录。规划来自 Site，这里只管切和存。
// 同时可以有几座城市；镜头离开一会儿，整座城市连同它的规划一起丢掉，回来再算，结果相同。
import type { TerrainPatch, Ground } from '../../../contracts/world.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { clamp, mix, noise2, rng, smooth } from '../../shared/noise.ts';
import { M, Use, clip, lowrise, raise, rubble, urbanBlock, type Bld, type Block, type Ctx, type Full, type Link, type Street } from './city.ts';
import { form } from './mega.ts';
import { areaOf, bbox, centroid, distLine, hitBox, inset, inside, sdPoly, splitLoop, subdivide, type Box, type Cut, type P, type Poly } from './poly.ts';
import { Links, Net, Recs, blank, keepBld } from './recs.ts';
import { C, TURF, mx } from './pal.ts';
import type { StyName } from './styles.ts';
import { reach, RoadCls, Z, cutBy, drawn, isBuilt, type Line, type SiteDef } from './site.ts';
import { SITES } from './sites/index.ts';

/** 大街区。清泉市有两千多格一直留着，坐标全排在一个数组里（写成对象要 8 MB），用到时再还原 */
export class Cell {
  /** 街坊和街道、建筑记录、连廊：用到才算，久不用的扔掉 */ net?: Net; recs?: Recs; links?: Links;
  constructor(readonly i: number, readonly z: Z, private f: Float64Array, private o: number) {}
  get c(): P { return [this.f[this.o + 4], this.f[this.o + 5]]; }
  get b(): Box { const { f, o } = this; return { x0: f[o], z0: f[o + 1], x1: f[o + 2], z1: f[o + 3] }; }
  hit(b: Box) { const { f, o } = this; return f[o] < b.x1 && f[o + 2] > b.x0 && f[o + 1] < b.z1 && f[o + 3] > b.z0; }
  get poly(): Poly { const { f, o } = this, n = f[o + 6], p: P[] = new Array(n), e: number[] = new Array(n); for (let k = 0, j = o + 7; k < n; k++, j += 3) { p[k] = [f[j], f[j + 1]]; e[k] = f[j + 2]; } return { p, e }; }
}

// ───────── 大小 ─────────
/** 每种用地的目标面积（平方米）：大街区、街坊 */
const T_CELL: Partial<Record<Z, number>> = { [Z.Crater]: 2.4e6, [Z.Blast]: 2.4e6, [Z.Place]: 2e6, [Z.Field]: 1.5e6, [Z.Village]: 1.6e6 };
const T_BLOCK: Partial<Record<Z, number>> = { [Z.Blast]: 15e4, [Z.Core]: 12e4, [Z.Mega]: 10.5e4, [Z.Mega4]: 9.5e4, [Z.Urban]: 6.2e4, [Z.Industry]: 11e4, [Z.Estate]: 7.5e4, [Z.OldRes]: 3.4e4, [Z.Unfinished]: 8e4, [Z.Village]: 4e4, [Z.Field]: 5.2e4 };
/** 扣掉街道以后平均不到十六米宽的碎条，再往里缩人行道会翻面 */
const sliver = (t: Poly) => { const q = inset(t)?.p; return !q || 2 * areaOf(q) / q.reduce((L, a, i) => { const b = q[(i + 1) % q.length]; return L + Math.hypot(b[0] - a[0], b[1] - a[1]); }, 0) < 16; };
const near = (a: P, b: P) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < .5;
const G = 2048, gk = (i: number, j: number) => (i + 64) * 256 + j + 64;
/** 由坐标得到的 0–1 随机数，与生成顺序无关 */
const hash = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
/** 街坊布局一格约 4 KB，清泉市全部留住也就 10 MB；重排一次会产生几十倍的临时数据，远处一张地面贴图要扫一两千格，所以不轻易扔。名单由各场地合用，满了先扔最早排的 */
const NETS = new Set<Cell>(), NET_MAX = 4000;
/** 建筑记录一格约 11 KB，只留最近用过的。结果是确定的，要用再算（一格不到 1 毫秒） */
const REC_MAX = 280;
function hot(m: Map<number, Cell>, max: number, c: Cell, drop: (c: Cell) => void) { m.delete(c.i); m.set(c.i, c); if (m.size > max) { const [i, o] = m.entries().next().value!; m.delete(i); drop(o); } }
const far = () => 1e4, no = () => 0;
/** 街道的破损度：场地写明完好（0）的城区有人维护，路灯、电线杆齐全；其余按两百年没人管 */
const upkeep = (s: Full, x: number, z: number) => s.worn?.(x, z) ?? (s.ruin(x, z, s.wild(x, z)) < .05 ? .07 : .5);
/** 战前四环外的楼：浅色的陶瓷外墙，一半多的屋顶是花园，其余铺发电的瓦（推测） */
const garden = (b: Bld, k: number) => { if (b.m === M.Custom) return; const c = k < .5 ? mx(C.ceramic, C.alloy, .08) : k < .72 ? mx(C.ceramic, C.sand, .4) : k < .88 ? mx(C.ceramic, C.vaultBlue, .14) : mx(C.ceramic, C.rust, .34); b.tint = mx(c, b.tint, .12); if (b.m !== M.Podium && b.sty !== 'shop' && b.sty !== 'podium' && b.sty !== 'castle') { const e = k * 13 % 1; b.sty = b.h < 34 ? e < .5 ? 'suite' : e < .8 ? 'ribbon' : 'wave' : e < .36 ? 'wave' : e < .6 ? 'pod' : e < .82 ? 'shellH' : 'suite'; } if (b.mat === 'brick' || b.mat === 'concrete_worn') b.mat = 'plaster'; const q = k * 7 % 1; if (q < .62) { b.roof = 'grass'; b.rtint = TURF; } else b.rtint = mx(C.vaultBlue, C.graphite, .6); };
/** 整座城是新的时候，巨楼换成夜里亮灯的样式 */ const LIVE: Partial<Record<StyName, StyName>> = { mega: 'megaL', megaB: 'megaBL', curtain: 'curtainL', curtainG: 'curtainGL' };
export class Town {
  readonly s: Full; used = 0; /** 高架的桥跨，roads.ts 用 */ spans?: unknown;
  private list?: Cell[]; private arts: Street[] = []; private grid = new Map<number, number[]>(); private mains?: (Street & { b: Box })[]; private recs = new Map<number, Cell>(); private g: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
  constructor(readonly def: SiteDef, /** 是不是更早的那一份规划，见 SiteDef.past */ readonly old = false) {
    const s = old ? def.past!.open() : def.open(); this.s = { ...s, lake: s.lake ?? far, river: s.river ?? far, creek: s.creek ?? far, keepOut: s.keepOut ?? (() => false), dense: s.dense ?? (() => 1), wild: s.wild ?? (() => .3), belt: s.belt ?? (() => 6), height: s.height ?? lowrise, hive: s.hive ?? no, place: s.place ?? (() => undefined), farm: s.farm ?? (() => 'idle'),
      ruin: s.ruin ?? ((x, z, w) => clamp(.2 + w * .35 + noise2(x / 700, z / 700, 91) * .2, 0, 1)) };
  }
  /** 地面海拔，与 world.groundAt 相同（weight 为 1 的地方） */ readonly y = (x: number, z: number): number => { this.s.ground(x, z, this.g); return this.g.h; };
  /** 菌毯清干净以后（Site.hiveEnd 的第二个章号起）地面、路面不再带菌色。chunk.ts 和 overlay.ts 开工前按章号设好 */ clean = false; /** 这一章草木是不是枯死的（Site.gloom） */ dead = false; ash = false; /** 这一章烧过的地方（Site.scorch） */ burnt?: (x: number, z: number) => boolean; at(ch: number): this { const q = this.s.scorch; this.burnt = q && ch >= q.from && ch < q.to ? (x, z) => q.at(x, z) > .4 : undefined; this.ash = ch >= (this.s.ash ?? 1e9); this.dead = !!this.s.gloom?.some((a, i, g) => i % 2 === 0 && ch >= a && ch < g[i + 1]); this.clean = ch >= (this.s.hiveEnd ?? [640, 660])[1]; return this; }
  /** 这一章里地面的菌毯，0 没有，1 盖满 */ readonly carpet = (x: number, z: number): number => this.clean ? 0 : this.s.hive(x, z);
  /** 还没铺过路的地方，见 Site.pave */ raw(x: number, z: number, ch: number): boolean { const k = this.s.pave?.(x, z); return k !== undefined && ch < k; }
  /** 没铺过的街按土路画 */ worn(s: Street, ch: number): Street { if (!this.s.pave || s.cls === RoadCls.Dirt || s.id && s.cls === RoadCls.Art) return s; const q = s.p[s.p.length >> 1]; return this.raw(q[0], q[1], ch) ? { ...s, cls: RoadCls.Dirt, lamps: false } : s; }
  /** 有没有积水 */ drowned(x: number, z: number) { this.s.ground(x, z, this.g); return this.g.water > this.g.h + .15; }

  // ───────── 第一级：手工干道切分 ─────────
  cells(): Cell[] {
    if (this.list) return this.list; const s = this.s, rnd = rng(this.def.id + '-net'); let ps: Poly[] = s.split?.() ?? s.lines.reduce(cutBy, [{ p: s.region, e: s.region.map(() => 0) }]);
    // 第二级：干道间再切成约 1 平方公里的大街区；郊外的切大一些
    const cuts: Cut[] = [], zc = (c: P) => s.zone(c[0], c[1]);
    ps = ps.flatMap(q => subdivide(q, c => { const z = zc(c); return s.sizes?.[z]?.[0] ?? T_CELL[z] ?? (isBuilt(z) ? 1.05e6 : 5e6); }, A => A > 2.6e6 ? 20 : 16, rnd, cuts));
    const mask = (x: number, z: number) => !!s.place(x, z, 4) || s.lake(x, z) < 12 || s.river(x, z) < 20 || s.keepOut(x, z, 60);
    // 街画不画、画成什么，看它中点在哪种用地里。中点落在手工场地里的，往两头挪着看；场地里的那一段由 mask 切掉，其余照画
    const kind = (p: P[]): Z => { const a = p[0], b = p[p.length - 1]; for (const t of [.5, .38, .62, .25, .75, .12, .88]) { const z = zc([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); if (z !== Z.Place) return z; } return Z.Place; };
    for (const c of cuts) { const z = kind(c.p), b = isBuilt(z); if (!b && z !== Z.Village && z !== Z.Field) continue; for (const p of clip(c.p, b ? (x, z) => mask(x, z) || s.dense(x, z) < .15 : mask)) { const w = p[p.length >> 1], paved = b && s.dense(w[0], w[1]) > .45; if (b && !paved && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 90) continue; /* 出了城就断掉，城缘只剩土路 */ this.arts.push({ p, h0: near(p[0], c.p[0]) ? c.h0 : 0, h1: near(p[p.length - 1], c.p[c.p.length - 1]) ? c.h1 : 0, hw: paved ? c.hw : 3.2, cls: paved ? RoadCls.Art : RoadCls.Dirt, seed: this.arts.length * 7 + 3, ruin: upkeep(s, w[0], w[1]) }); } }
    const f = new Float64Array(ps.reduce((n, q) => n + 7 + q.p.length * 3, 0)); let o = 0; const C = this.list = ps.map((q, i) => { const c = centroid(q.p), b = bbox(q.p), at = o; f.set([b.x0, b.z0, b.x1, b.z1, c[0], c[1], q.p.length], o); o += 7; q.p.forEach((p, k) => { f[o++] = p[0]; f[o++] = p[1]; f[o++] = q.e[k]; }); return new Cell(i, zc(c), f, at); });
    for (const c of C) { const b = c.b; for (let i = Math.floor(b.x0 / G); i <= Math.floor(b.x1 / G); i++) for (let j = Math.floor(b.z0 / G); j <= Math.floor(b.z1 / G); j++) { const k = gk(i, j); let q = this.grid.get(k); if (!q) this.grid.set(k, q = []); q.push(c.i); } }
    return C;
  }
  cellsIn(b: Box): Cell[] { const C = this.cells(), s = new Set<number>(); for (let i = Math.floor(b.x0 / G); i <= Math.floor(b.x1 / G); i++) for (let j = Math.floor(b.z0 / G); j <= Math.floor(b.z1 / G); j++) for (const k of this.grid.get(gk(i, j)) ?? []) s.add(k); return [...s].map(i => C[i]).filter(c => c.hit(b)); }
  /** 与范围相交的干道（手工 + 二级切分）。含环线和高架。 */
  /** 出了城的路头：场地说已经荒掉的一段窄成长满草的旧路痕迹（见 Site.trail） */
  private taper(s: Street): Street[] {
    const f = this.s.trail; if (!f || s.cls === RoadCls.Dirt || s.cls === RoadCls.Rail || s.cls === RoadCls.New || s.cls === RoadCls.Exp) return [s]; const p = clip(s.p, no as () => never, 12)[0] ?? s.p, n = p.length, gone = (q: P) => f(q[0], q[1], s.id); let a = 0, b = 0; while (a < n && gone(p[a])) a++; while (b < n - a && gone(p[n - 1 - b])) b++; if (a < 3) a = 0; if (b < 3) b = 0; if (!a && !b) return [s];
    const old = (q: P[]): Street => ({ ...s, p: q, hw: 2.4, cls: RoadCls.Dirt, ruin: .9, id: undefined, h0: 0, h1: 0 }); if (a >= n) return [old(s.p)]; return [{ ...s, p: p.slice(a, n - b), h0: a ? 0 : s.h0, h1: b ? 0 : s.h1 }, ...a ? [old(p.slice(0, a + 1))] : [], ...b ? [old(p.slice(n - b - 1))] : []].filter(q => q.p.length > 1);
  }
  mainRoads(b: Box, g = 0): Street[] {
    if (!this.mains) { this.cells(); const s = this.s, m = (l: Line) => (x: number, z: number) => s.lake(x, z) < 4 || l.cls !== RoadCls.New && !l.through && !!s.place(x, z, 0) || !!s.cutLine?.(l, x, z);
      this.mains = [...s.lines.flatMap((l, i) => { const p = l.closed ? [...l.pts, l.pts[0]] : drawn(l); return clip(p, m(l), 40, !!s.solid).map(q => ({ p: q, hw: l.hw, cls: l.cls, seed: 900 + i, id: l.id, ruin: l.ruin ?? (l.cls === RoadCls.New ? .1 : undefined) /* 联盟修的路有人养护，不长草，也没有弃置的车 */, lamps: l.lamps ?? (l.cls === RoadCls.New && l.ruin === undefined ? false : undefined), from: l.from, to: l.to, hang: l.hang })); }), ...this.arts].flatMap(q => this.taper(q)).map(q => { const k = q.p[q.p.length >> 1]; return { ...q, b: bbox(q.p), ...this.glow(q, k) }; }); }
    return this.mains.filter(s => hitBox(s.b, b, s.hw + g));
  }

  /** 发光的磁悬浮路面：理想城，和整座都是新的城 */
  private glow(q: { cls: RoadCls; ruin?: number; lamps?: boolean; hang?: Street['hang'] }, k: P): Partial<Street> { const s = this.s; return s.fresh && q.cls !== RoadCls.Dirt && q.cls !== RoadCls.Rail ? { lume: true, ruin: 0, lamps: true, hang: undefined } : { lume: s.solid?.(k[0], k[1]) || undefined }; }

  // ───────── 第三级：街坊 ─────────
  /** 一格的街坊和街道 */
  net(c: Cell): Net { if (!c.net) { const q = this.makeNet(c); c.net = new Net(q.blocks, q.streets); NETS.add(c); if (NETS.size > NET_MAX) { const o = NETS.values().next().value!; NETS.delete(o); o.net?.free(); o.net = undefined; } } return c.net; }
  /** 还原街坊、街道。给了范围就只还原碰得到的街坊 */
  blocks(c: Cell, v?: Box): Block[] { return [...this.net(c).blocks(v)]; }
  streets(c: Cell, v?: Box, m = 0): Street[] { return [...this.net(c).streets(v, m)]; }
  /** 整块交给场地盖的大街区，见 Site.mono */ mono(c: Cell): boolean { return (isBuilt(c.z) || c.z === Z.Place) && !!this.s.mono?.(c.c[0], c.c[1]); }
  private makeNet(c: Cell): { blocks: Block[]; streets: Street[] } {
    if (this.mono(c)) return { streets: [], blocks: subdivide(c.poly, () => 1.4e5, () => 0, rng(c.i * 7919 + 17), []).map((q, i) => { const ct = centroid(q.p); return { curb: q.p, lot: q.p, c: ct, b: bbox(q.p), z: c.z, seed: c.i * 1013 + i * 37 | 0, wild: this.s.fresh ? .7 /* 整片草地，不铺台地 */ : Math.max(.7, this.s.wild(ct[0], ct[1])), belt: this.s.belt(ct[0], ct[1]), use: this.s.fresh ? Use.Park : Use.Wood /* 荒了以后全是林子 */ }; }).filter(b => this.s.river(b.c[0], b.c[1]) > 0 && this.s.lake(b.c[0], b.c[1]) > 0 && !this.s.place(b.c[0], b.c[1], 0)) };
    const s = this.s, rnd = rng(c.i * 7919 + 17), cuts: Cut[] = [], out: Block[] = [], streets: Street[] = [];
    const tz = (q: P) => s.zone(q[0], q[1]), // 荒野的格子很大。中心是荒野、边角已经进了城的，继续切到街坊大小，否则城区边界会沿着大格子的直边走
      sized = (z: Z) => s.sizes?.[z]?.[1] ?? T_BLOCK[z], edge = (p: P[]) => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; for (const k of [0, .33, .67]) { const z = tz([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); if (isBuilt(z)) return sized(z); } } },
      parts = subdivide(c.poly, (q, p) => s.parcel?.(q[0], q[1]) ?? sized(tz(q)) ?? (s.belt(q[0], q[1]) < 6 ? 6e4 : edge(p) ?? 9e5), (A, q) => { const z = c.z, own = s.alley?.(q[0], q[1], A); return own !== undefined ? own : z === Z.Field ? A > 2e5 ? 3 : 1.6 : z === Z.OldRes || z === Z.Village ? A > 1e5 ? 7 : 4.5 : A > 3e5 ? 13 : A > 1.6e5 ? 10.5 : 8; }, rnd, cuts, 0, s.wry);
    const skip = (x: number, z: number) => !!s.place(x, z, 2) || s.lake(x, z) < 10 || s.river(x, z) < 16 || s.creek(x, z) < 1 || s.keepOut(x, z, 240);
    for (const k of cuts) { const m = k.p[0], n = k.p[k.p.length - 1], z = tz([(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]); const dn = z === Z.Field || z === Z.Village ? 1 : s.dense((m[0] + n[0]) / 2, (m[1] + n[1]) / 2); if (z === Z.Wild || dn < .12 + .3 * hash(m[0], m[1])) continue; for (const p of clip(k.p, skip)) streets.push({ p, h0: near(p[0], m) ? k.h0 : 0, h1: near(p[p.length - 1], n) ? k.h1 : 0, hw: k.hw, cls: z === Z.Field || z === Z.Village || dn < .5 ? RoadCls.Dirt : k.hw > 7.5 ? RoadCls.St : RoadCls.Lane, seed: c.i * 131 + streets.length, ruin: upkeep(s, (m[0] + n[0]) / 2, (m[1] + n[1]) / 2), lume: s.fresh && z !== Z.Field && z !== Z.Village || s.solid?.((m[0] + n[0]) / 2, (m[1] + n[1]) / 2) || undefined }); }
    const trims = s.places.filter(e => e.trim), todo = [...parts], cut = parts.length; for (let k = 0; k < todo.length; k++) { const q = todo[k];
      const seed = (c.i * 1013 + out.length * 37) | 0, r = rng(seed), ct = centroid(q.p); let z = tz(ct); const belt = s.belt(ct[0], ct[1]);
      // 压着手工场地边界、中心落在场地里的街坊：留下场地外面那一块，不然边上会空出一圈灰地
      if (k < cut && (z === Z.Place || trims.length && isBuilt(z))) { const pl = z === Z.Place ? s.places.find(e => e.poly && e.poly.length > 2 && inside(e.poly, ct[0], ct[1])) : trims.find(e => hitBox(e.b, bbox(q.p)) && q.p.some((a, i) => { const b = q.p[(i + 1) % q.p.length]; return [0, .25, .5, .75].some(t => sdPoly(e.poly!, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < -5); })); if (pl && !pl.whole) for (const t of splitLoop(q, pl.poly!, 2.5)) { const u = centroid(t.p), y = tz(u); if (areaOf(t.p) > 900 && !inside(pl.poly!, u[0], u[1]) && isBuilt(y) && !(pl.trim && sliver(t))) todo.push(t); } if (pl || z === Z.Place) continue; }
      if (z === Z.Place || z === Z.Crater || s.lake(ct[0], ct[1]) < 0 || s.river(ct[0], ct[1]) < 0) continue;
      const curb = inset(q); if (!curb) continue; const walk = z === Z.Field ? .5 : z === Z.OldRes || z === Z.Village ? 2.5 : z === Z.Estate || z === Z.Unfinished ? 6 : 5, lot = inset({ p: curb.p, e: curb.p.map(() => walk) });
      const w = s.wild(ct[0], ct[1]), t = r(); let use = Use.Built;
      if (z === Z.Field) use = Use.Field; else if (z === Z.Wild) use = belt < 6 ? Use.Wood : Use.Wild;
      else if (z !== Z.Village && s.dense(ct[0], ct[1]) < .04 + .34 * hash(ct[1], ct[0])) use = Use.Wild;
      else if (!lot || areaOf(lot.p) < 500) use = Use.Plaza; else if (s.solid?.(ct[0], ct[1]) || s.full?.(ct[0], ct[1])) use = Use.Built; else if (z !== Z.Industry && t < .05 + w * .05) use = Use.Park; else if ((z !== Z.OldRes || s.neat) && t < .1 + w * .05) use = Use.Plaza; else if (!s.fresh && (z === Z.Blast ? t < .5 : t < .1 + w * .09)) use = Use.Rubble;
      out.push({ curb: curb.p, lot: lot?.p ?? curb.p, c: ct, b: bbox(curb.p), z, seed, wild: w, belt, use });
    }
    return { blocks: out, streets };
  }

  // ───────── 第四级：建筑 ─────────
  /** 某个大街区内的建筑记录 */
  records(c: Cell): Recs { if (!c.recs) { const q = this.work; q.n = 0; for (const b of this.makeBlds(c)) q.push(b); c.recs = q.copy(); } hot(this.recs, REC_MAX, c, o => { o.recs?.free(); o.links?.free(); o.recs = o.links = undefined; }); return c.recs; }
  /** 逐栋取大街区里楼心落在范围内的楼。hold 为假时算完就丢，给一次扫过几百格的远景用；one 见 Recs.in */
  *scan(c: Cell, b: Box, hold: boolean, one?: Bld): Generator<Bld> { if (hold || c.recs) yield* this.records(c).in(b, one); else for (const q of this.makeBlds(c, false)) if (q.x >= b.x0 && q.x < b.x1 && q.z >= b.z0 && q.z < b.z1) yield q; }
  /** 某个大街区内的全部建筑。每次都是新的对象，改了不影响记录 */
  buildings(c: Cell): Bld[] { return this.records(c).all(); }
  /** 记录先写进这里，量好大小再抄出去 */ private work = new Recs([], 64);
  /** 逐个街坊生成，交出一批就丢：整格攒着会熬过小回收，在老生代里越堆越多 */
  private *makeBlds(c: Cell, fine = true): Generator<Bld> { if (this.mono(c)) { const q = c.poly; yield* this.s.quarter!(q.p, q.e, c.c, c.i, this.y, fine); return; } for (const bl of this.net(c).blocks()) yield* this.finish(this.blockBlds(bl), bl.z === Z.Village && this.s.dense(bl.c[0], bl.c[1]) <= 0); }
  private blockBlds(bl: Block): Bld[] {
    const s = this.s; if (bl.use === Use.Built || bl.use === Use.Rubble) {
      const r = rng(bl.seed ^ 0x5bd1), hv = s.hive(bl.c[0], bl.c[1]), ruin = s.ruin(bl.c[0], bl.c[1], bl.wild), x: Ctx = { s, r, bl, out: [], ruin: bl.use === Use.Rubble ? 1.6 : bl.z === Z.Village && s.dense(bl.c[0], bl.c[1]) <= 0 ? Math.max(ruin, .85) : ruin, hive: hv };
      if (bl.use === Use.Rubble && s.debris !== false && r() < .55) { rubble(x); return x.out; }
      raise(x); if (s.fresh) for (const b of x.out) { const k = (b.seed * 7919 & 1023) / 1023; b.keep = 1; b.fallen = false; b.lean = b.green = b.soot = b.hive = 0; b.wear = .05; b.lit = .35 + .5 * k; b.sty = LIVE[b.sty] ?? b.sty; if (bl.belt > 4 && bl.z !== Z.Industry) garden(b, k); } return x.out;
    } if (bl.use === Use.Wood) { // 被森林吞没的街坊：只剩零星残楼
      const r = rng(bl.seed ^ 0x77), x: Ctx = { s, r, bl, out: [], ruin: 1.3, hive: 0 }; urbanBlock({ ...x, bl: { ...bl, wild: 1 } }); return x.out.filter(() => r() < .16);
    } return [];
  }
  private finish(out: Bld[], hamlet = false): Bld[] {
    const s = this.s;
    // 通用厂区会盖出两百米的装置塔和烟囱，小城市用不上：都压到 top 以内，烟囱可以再高一点
    const top = this.def.top; for (const q of out) { const lim = q.m === M.Chimney ? top + 25 : top; if (q.h > lim) { q.h = Math.round(lim * (.55 + .45 * (q.seed % 97 / 97))); if (q.m === M.Tower && q.h < 60) q.m = M.Box; } }
    for (const l of s.lines) if (l.clear) out = out.filter(q => distLine(l.pts, q.x, q.z) > l.hw + 1 + Math.min(q.a, q.b));
    if (hamlet) return out.filter(q => hash(q.x, q.z) < .62); // 城外的村子不在城区密度里：空了两百年，塌掉三四成
    return out.filter(q => { const k = s.dense(q.x, q.z); if (k >= 1) return true; if (hash(q.x, q.z) > k * 1.15) return false; if (q.h > 14 && q.m !== M.Rubble) q.h = Math.max(4, Math.round(q.h * (.3 + .7 * k) / 3.2)) * 3.2; q.green = clamp(q.green + .3 * (1 - k), 0, .8); return true; });
  }
  /** 巨楼之间的连廊：大街区内两两配对，不穿过第三栋楼；四分之一左右断开滑落，菌毯深处的换成肉索 */
  links(c: Cell): Link[] {
    if (c.links) return c.links.all(); const B: Bld[] = [], R = this.records(c), no = new Map<Bld, number>(); let at = -1; for (const b of R.each(blank())) { at++; if (!b.fallen && b.lean < .02 && (b.m === M.Mega && b.h * b.keep > 200 || b.m === M.Tower && b.h * b.keep > 260)) { const q = keepBld(b); no.set(q, at); B.push(q); } } const out: Link[] = [], r = rng(c.i * 547 + 29), web = this.s.webs ?? 0, most = web ? 3 : 1, deg = new Map<Bld, number>(), pr: [number, Bld, Bld][] = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const d = Math.hypot(B[i].x - B[j].x, B[i].z - B[j].z); if (d < 260) pr.push([d, B[i], B[j]]); } pr.sort((p, q) => p[0] - q[0]);
    for (const [d, a, b] of pr) {
      const hv = Math.min(a.hive, b.hive), t = r(), k = r(), e = r(), g = r(); if ((deg.get(a) ?? 0) > most || (deg.get(b) ?? 0) > most || t > Math.max(web, hv > .3 ? .62 : .3)) continue; const dx = (b.x - a.x) / d, dz = (b.z - a.z) / d, top = Math.min(a.h * a.keep, b.h * b.keep) * .86, ya = Math.round(top * (.3 + .62 * k) / 4.6) * 4.6, torn = !web && !this.s.fresh && hv <= .3 && e < .27, ea = exit(a, ya, dx, dz); if (!ea) continue;
      const g0 = d - ea - exit(b, ya, -dx, -dz), yb = torn ? Math.max(30, ya - g0 * (.45 + .7 * g)) : ya, eb = exit(b, yb, -dx, -dz), L = d - ea - eb; if (!eb || L < 11 || L > (hv > .3 || web ? 190 : 130)) continue; const p: P = [a.x + dx * ea, a.z + dz * ea], q: P = [b.x - dx * eb, b.z - dz * eb];
      if (B.some(o => { if (o === a || o === b) return false; for (const u of [.2, .5, .8]) { const x = p[0] + (q[0] - p[0]) * u - o.x, z = p[1] + (q[1] - p[1]) * u - o.z; if (Math.abs(x * o.ux + z * o.uz) < o.a + 9 && Math.abs(-x * o.uz + z * o.ux) < o.b + 9) return true; } return false; })) continue;
      const w = 9 + 8 * g, base: Link = { a, b, p, q, ya, yb, w, h: 7 + 6 * k, lit: torn ? 0 : Math.max(a.lit, b.lit), hive: hv, torn, seed: Math.floor(e * 65535), neat: web > 0 || undefined }; out.push(base); deg.set(a, (deg.get(a) ?? 0) + 1); deg.set(b, (deg.get(b) ?? 0) + 1);
      if (!torn && hv <= .3 && g > (web ? .3 : .72)) { const y2 = Math.round(ya * .72 / 4.6) * 4.6, e1 = exit(a, y2, dx, dz), e2 = exit(b, y2, -dx, -dz); if (e1 && e2 && d - e1 - e2 > 8) out.push({ ...base, p: [a.x + dx * e1, a.z + dz * e1], q: [b.x - dx * e2, b.z - dz * e2], ya: y2, yb: y2, w: w * .8, seed: base.seed + 1 }); }
    }
    c.links = new Links(out, R, no); return out;
  }
  /** 测试与统计 */ stats() { return { cells: this.cells().length, arts: this.arts.length }; }
}
/** 从楼心朝 (dx, dz) 方向，在离楼脚 y 米处穿出墙面的距离 */
function exit(b: Bld, y: number, dx: number, dz: number): number {
  const ds = dx * b.ux + dz * b.uz, dt = -dx * b.uz + dz * b.ux; let far = 0; for (const g of form(b).segs) { if (y < g.y0 || y >= g.y1) continue; const k = (y - g.y0) / (g.y1 - g.y0), [s, t, a, c] = g.p.map((v, i) => v + (g.q[i] - v) * k), u0 = (s - a) / (ds || 1e-9), u1 = (s + a) / (ds || 1e-9), v0 = (t - c) / (dt || 1e-9), v1 = (t + c) / (dt || 1e-9), n = Math.max(Math.min(u0, u1), Math.min(v0, v1)), f = Math.min(Math.max(u0, u1), Math.max(v0, v1)); if (f > Math.max(n, 0) && f > far) far = f; }
  return far;
}

// ───────── 名册 ─────────
const TOWNS = new Map<string, Town>(), PAST = new Map(SITES.flatMap(d => d.past ? [[d.id, d.past.until] as const] : [])), IDLE = 45e3; let last: Town | undefined, calls = 0;
/** 取一座城市，第一次用到才算规划。别的城市超过 45 秒没用到就丢掉 */
export function town(id: string, /** 不写就是平常那一份规划 */ ch = 1): Town {
  const old = ch < (PAST.get(id) ?? -99); if (last?.def.id === id && last.old === old && ++calls & 63) return last; const key = old ? id + '~' : id; let t = TOWNS.get(key); if (!t) { const d = SITES.find(q => q.id === id); if (!d) throw new Error('没有登记的场地 ' + id); TOWNS.set(key, t = new Town(d, old)); }
  const now = performance.now(); if (last) last.used = now; t.used = now; last = t; for (const [k, o] of TOWNS) if (now - o.used > IDLE) { TOWNS.delete(k); for (const p of o.s.places) p.free?.(); } return t;
}
reach.town = town;
/** 场地对地形的改动：region 内按 Site.ground，边缘按 Site.weight 接回底图 */
export const region = (d: SiteDef): TerrainPatch => { const tmp: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }; return { id: d.id === 'qingquan' ? 'scenes:region' : 'scenes:' + d.id, siteKey: d.siteKey, bounds: d.bounds, order: 0, changesAt: d.past ? [d.past.until] : undefined, apply(x, z, ch, g) {
  const s = town(d.id, ch).s, nd = s.wetland?.(x, z) ? (g as GroundX).nd ?? 1e9 : 1e9, w = s.weight(x, z) * (nd < 130 ? smooth(10, 130, nd) : 1); if (w <= 0) return; s.ground(x, z, tmp); if (w >= 1) { Object.assign(g, tmp); return; }
  const sea = (g as GroundX).sea ?? 0, water = g.water < -1e8 && sea > 1 && g.h < sea ? sea /* 天然的湖把水位记在基准水面里，接过来时当成有水，不然接口处会露出一条地 */ : g.water; g.h = mix(g.h, tmp.h, w); g.water = tmp.water > -1e8 && water > -1e8 ? mix(water, tmp.water, w) /* 同一条河接过来，两边都有水 */ : tmp.water > -1e8 && w > .15 ? mix(g.h - .5, tmp.water, smooth(.15, 1, w)) : water > -1e8 ? mix(water, tmp.h - 1, w) /* 天然的河流进场地、场地里没有它：水面跟着地面过渡，越来越浅，到里面就干了；停在原来的高度会竖成一面水墙 */ : water; g.veg = mix(g.veg, tmp.veg, w); if (w > .45) { g.surf = tmp.surf; g.surfW = tmp.surfW * smooth(.45, 1, w); }
} }; };
export const patches: TerrainPatch[] = SITES.flatMap(d => [region(d), ...d.patches ?? []]);
