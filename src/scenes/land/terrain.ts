// 城际线路对地面的改动（路堤、路堑、洞口、路肩、边沟）和远处的路面贴图。纯函数，主线程和 Worker 都会执行。
// 桥和隧道段不动地面：桥墩、桥面、洞门是实体，在 build.ts。
import { ring } from './jc.ring.ts';
import type { GroundOverlay, TerrainPatch } from '../../../contracts/world.ts';
import { yardPatch } from './yard.ts';
import { clamp, mix, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { C as MC, mx } from '../city/pal.ts';
import type { RGB } from '../city/city.ts';
import { torn, MED, SLAB, arid, buried, drift, gone, half, links, loose, lost, manned, nz, sanded, since, type Link, type Local } from './links.ts';
import { heapPaint } from './jc.heap.ts';
import { paint, till, turns } from './estate.ts';
import { HALF, apron, gate, huts, part, parts, plot, roofAt, things } from './plan.ts';

/** Surf 的编号。contracts 里是 const enum，这里直接写数 */
const DRY = 2, DIRT = 5, SAND = 7, GRAVEL = 8, ROCK = 9, ASPHALT = 12, RUBBLE = 15;
/** 边坡最远放多宽；有服务区、村落的地方再多出平台的宽度；网格边长 */ const REACH = 66, WIDE = 92, CELL = 160;
interface Hit { d: number; /** 黄土区 */ loess: number; /** 干旱区 */ dry: number; /** 沿线超出端点的距离 */ over: number; /** 1 端点外是隧道 */ cap: number; /** 端点处的埋深 */ dep: number; y: number; s: number; u: number }
const H: Hit = { d: 0, loess: 0, dry: 0, over: 0, cap: 0, dep: 0, y: 0, s: 0, u: 0 };
const key = (i: number, j: number) => (i + 2048) * 4096 + j + 2048;
/** 每段线路一份：贴地的小段按格登记，用到时才建 */
class Bed {
  private grid?: Map<number, number[]>; readonly stops; readonly farms: boolean; /** 这一片最早和最晚开通的章号 */ readonly from: [number, number]; constructor(readonly q: Local, /** 离中线多远以内要管，不写按有没有沿线场地定 */ readonly reach = 0) { const { l, i0, x } = q, a = l.s[i0] - 200, b = l.s[i0 + x.length - 1] + 200; this.stops = things(l).stops.filter(t => t.kind !== 'halt' && t.s > a && t.s < b); this.farms = this.stops.some(t => t.kind === 'estate'); { const o = Array.from(x, (_, i) => since(l, l.s[i0 + i])); this.from = [Math.min(...o), Math.max(...o)]; } }
  private build() { const g = this.grid = new Map<number, number[]>(), { l, i0, x, z } = this.q; for (let i = 0; i + 1 < x.length; i++) { if (l.t[i0 + i] || l.t[i0 + i + 1]) continue; const s0 = l.s[i0 + i], s1 = l.s[i0 + i + 1], R = this.reach || REACH + (this.stops.some(t => s1 > t.s - HALF[t.kind] - 70 && s0 < t.s + HALF[t.kind] + 70) ? WIDE : 0), a = Math.floor((Math.min(x[i], x[i + 1]) - R) / CELL), b = Math.floor((Math.max(x[i], x[i + 1]) + R) / CELL), c = Math.floor((Math.min(z[i], z[i + 1]) - R) / CELL), d = Math.floor((Math.max(z[i], z[i + 1]) + R) / CELL); for (let u = a; u <= b; u++) for (let v = c; v <= d; v++) { const k = key(u, v), e = g.get(k); if (e) e.push(i); else g.set(k, [i]); } } return g; }
  /** 桥跨：离中线 M 米以内的，返回桥面高程和离中线多远 */ private spans?: Map<number, number[]>; private sp = { y: 0, u: 0 };
  span(px: number, pz: number, M: number): { y: number; u: number } | undefined {
    const { l, i0, x, z } = this.q; if (!this.spans) { const g = this.spans = new Map(); for (let i = 0; i + 1 < x.length; i++) { if (l.t[i0 + i] !== 1 && l.t[i0 + i + 1] !== 1) continue; const a = Math.floor((Math.min(x[i], x[i + 1]) - 30) / CELL), b = Math.floor((Math.max(x[i], x[i + 1]) + 30) / CELL), c = Math.floor((Math.min(z[i], z[i + 1]) - 30) / CELL), d = Math.floor((Math.max(z[i], z[i + 1]) + 30) / CELL); for (let u = a; u <= b; u++) for (let v = c; v <= d; v++) { const k = key(u, v), e = g.get(k); if (e) e.push(i); else g.set(k, [i]); } } }
    const c = this.spans.get(key(Math.floor(px / CELL), Math.floor(pz / CELL))); if (!c) return; let m = M * M, ok = false; for (const i of c) { const dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], L2 = dx * dx + dz * dz || 1, r = ((px - x[i]) * dx + (pz - z[i]) * dz) / L2; if (r < 0 || r > 1) continue; const ex = px - x[i] - dx * r, ez = pz - z[i] - dz * r, d = ex * ex + ez * ez; if (d < m) { m = d; ok = true; this.sp.y = l.y[i0 + i] + (l.y[i0 + i + 1] - l.y[i0 + i]) * r; } } if (!ok) return; this.sp.u = Math.sqrt(m); return this.sp;
  }
  /** 离 (px, pz) 最近的贴地小段 */
  hit(px: number, pz: number): Hit | undefined {
    const c = (this.grid ?? this.build()).get(key(Math.floor(px / CELL), Math.floor(pz / CELL))); if (!c) return; const { l, i0, x, z } = this.q; let m = (this.reach || (this.stops.length ? REACH + WIDE : REACH)) ** 2, best = -1, bu = 0, bo = 0;
    for (const i of c) { const dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], L2 = dx * dx + dz * dz || 1, r = ((px - x[i]) * dx + (pz - z[i]) * dz) / L2, u = r < 0 ? 0 : r > 1 ? 1 : r, ex = px - x[i] - dx * u, ez = pz - z[i] - dz * u, d = ex * ex + ez * ez; if (d < m) { m = d; best = i; bu = u; bo = (r < 0 ? -r : r > 1 ? r - 1 : 0) * Math.sqrt(L2); } }
    if (best < 0) return; const k = i0 + best, dx = x[best + 1] - x[best], dz = z[best + 1] - z[best], L = Math.hypot(dx, dz) || 1; H.u = ((pz - z[best]) * dx - (px - x[best]) * dz) / L; H.y = l.y[k] + (l.y[k + 1] - l.y[k]) * bu; H.s = l.s[k] + L * bu; H.over = 0; H.cap = 0; H.d = Math.sqrt(m); H.loess = smooth(34.3, 35.1, l.lat[k]); H.dry = arid(l, k);
    if (bo > 0) { const e = bu ? k + 2 : k - 1; if (e < 0 || e >= l.n || l.t[e]) { H.over = bo; H.dep = Math.max(0, l.dg[bu ? k + 1 : k]); H.cap = e >= 0 && e < l.n && l.t[e] === 2 ? 1 : 0; } } return H;
  }
}
const soilAt = (x: number, z: number) => nz(x / 47, z / 47, 61);
/** 路面半宽。隔离带、路肩都算在里面 */
const shoulder = (l: Link) => l.kind === 'rail' ? 1.2 : l.kind === 'exp' ? 1.6 : 1;
/** 桥跨下面：地面不能高过梁底，树不能从桥面穿出来 */
function under(b: Bed, x: number, z: number, g: GroundX, det: number, k: number) {
  const l = b.q.l, w = l.hw + 5, q = b.span(x, z, w + Math.max(2, det)); if (!q) return; const e = 1 - smooth(l.hw + 1, w + det * .5, q.u); g.veg *= 1 - k * e * (1 - smooth(13, 22, q.y - g.h)); const top = q.y - 1.1 + Math.max(0, q.u - l.hw - .8) * 1.2; if (g.h > top) g.h += (top - g.h) * k;
}
function apply(b: Bed, x: number, z: number, g: GroundX, ch: number) {
  bed(b, x, z, g, ch); if (!b.farms || (g.detail ?? 4) > 90) return; const q = b.hit(x, z); if (!q || q.over) return; const l = b.q.l; for (const s of b.stops) if (s.kind === 'estate') { const d = (q.s - s.s) * s.side, t = q.u * s.side - l.hw; if (t > 2 && t < 128 && Math.abs(d) < 132) till(l, s, ch, d, t, g); }
}
function bed(b: Bed, x: number, z: number, g: GroundX, ch: number) {
  const l = b.q.l, det = g.detail ?? 4, k = 1 - smooth(l.hw * 2, l.hw * 4.5, det); if (det > 100) return; if (k > 0) under(b, x, z, g, det, k); const q = b.hit(x, z); if (!q) return; const hw = half(l, q.s);
  // 线路两侧的净空：通车的线两边十几米不留树。格子比走廊宽时按占的比例减，远处林子里仍看得出一条线
  if (!q.over) { const c = hw + (l.ruin < .25 ? l.kind === 'rail' ? 11 : 8 : 3) + 3 * soilAt(x, z), r = Math.max(det * .5, 1.5), w = clamp((Math.min(q.u + r, c) - Math.max(q.u - r, -c)) / (2 * r)); g.veg *= 1 - w * (l.ruin < .25 ? .88 : .5 * (1 - k)); }
  if (k <= 0) return;
  // 横向按路堑或路堤放坡
  const lat = Math.abs(q.u), ap = b.stops.length && !q.over && (l.kind !== 'rail' || ch >= manned(l, q.s)) ? apron(l, q.s, q.u, ch) : 0, soil = soilAt(x, z); let e = Math.max(0, lat - hw - shoulder(l) - ap); if (q.over && !q.cap) { /* 桥头：正面一比一收下去，两侧接路堤边坡，转角略圆；荒废的桥头被水冲得参差 */ const f = q.over * 1.5; e = (e ** 4 + f ** 4) ** .25 * (1 + (.12 + .3 * l.ruin) * (nz(x / 15, z / 15, 66) - .5)); } if (e > REACH) return; const h = g.h, y = q.y;
  // 深路堑每十米留一级两米宽的台阶
  const toe = .45 + 1.1 * nz(x / 14, z / 14, 72) /* 矮坡的坡脚有进有退，不是一条直线 */, st = e * (1 + .2 * soil), f = st / 12, bench = Math.floor(f) * 10 + Math.min(1, (f - Math.floor(f)) * 1.2) * 10, hi = y + (bench + e * e * .012) * mix(mix(.26, .14, q.dry) * toe, 1, smooth(mix(.8, 2, q.dry), mix(5, 11, q.dry), h - y)), /* 高差小的地方坡放缓，不然半米高的坎会在路边拉成一条细线 */ fs = .60 + .10 * soil, fw = 8 / fs + 2, fb = Math.floor(e / fw), lo = q.cap ? h : y - (fb * 8 + Math.min(8, (e - fb * fw) * fs)) * (q.over ? 1 : mix(mix(.45, .25, q.dry) * toe, 1, smooth(mix(.6, 1.2, q.dry), mix(3.5, 7, q.dry), y - h))) - Math.max(0, e - 32) ** 2 * .035; /* 路堤：直坡，每八米高留一级两米宽的护坡道；太远还没落地的（陡山坡上）再收紧 */ const deep = sanded(l) && h > y /* 沙丘压着的地方不挖开 */; let t = deep ? h : h > hi ? hi : h < lo ? lo : h;
  if (q.cap) { // 洞门后面：盒子里压到轨面，盒子外面按端坡收上去
    const w = gate(l), inn = lat < w.W - .4, /* 一格网格跨过去的斜面不能露在洞里：往后、往外各让出一格 */ back = w.deep + .3 + Math.min(det, 3), free = Math.min(w.free + det * .5, w.W - 1.4), top = !inn ? hi + q.over * 1.3 : q.over > back ? y + roofAt(w, q.dep) - .4 + (q.over - back) * .9 /* 从洞顶的高度起缓缓接回山坡，不留断面 */ : lat < free ? y : y + 8 * (lat - free) / (w.W - .4 - free); t = Math.min(h, top); if (q.over < w.deep + 6) { if (lat < w.W + 2.5) g.veg *= 1 - k; if (lat < w.W && q.over < back + 1.5) { g.surf = DIRT; g.surfW = k; } /* 植被清零只清树，草地上还会零星长灌木和枯树，洞里要换成泥土 */ } }
  // 路堑的边沟。深浅随路堑慢慢变，不在某个高差突然出现；荒废的路和沙地里早填平了大半；网格比沟宽时不挖，免得成一条虚线
  if (!deep && h > y + .5 && e > 0 && e < 2.6 && !q.over) t -= .45 * smooth(.5, 2, h - y) * (1 - .7 * Math.max(smooth(.25, .6, l.ruin), q.dry)) * (1 - smooth(1, 2, det)) * smooth(0, .7, e) * (1 - smooth(1.6, 2.6, e));
  let sg = 0, film = 0; /* film：沙子薄薄盖一层，沙舌的边不是一条线 */ if (sanded(l) && !q.over) { const v = y + drift(l, q.s, q.u); sg = smooth(-.3, .3, v - t); film = lat > hw + 1 ? smooth(-2.6, .2, v - t) * smooth(.3, .62, nz(x / 8, z / 8, 74) * .5 + nz(x / 31, z / 31, 75) * .5) * .8 : 0; if (v > t) t = v; }
  const moved = Math.abs(t - h); g.h = h + (t - h) * k; if (g.water > -1e8 && g.h > g.water + .3) g.water = -Infinity;
  if (sg > .5 || deep && h > y + .35) { if (sg > 0) { g.surf = SAND; g.surfW = k * Math.max(.45, film, smooth(.5, 1, sg) * .92); g.veg *= 1 - k * sg; g.ridge = 0; } return; }
  if (lat < hw + shoulder(l) && !q.over) { // 路面和路肩。路肩外沿权重收到零，类型换号的地方才没有锯齿
    const edge = smooth(hw - .4, hw + .6, lat), out = 1 - smooth(hw + shoulder(l) * .35, hw + shoulder(l) - .15, lat), bu = buried(l, q.s, q.u); g.ridge = 0; if (l.kind === 'rail') { g.surf = GRAVEL; g.surfW = k * (1 - edge * .55) * out; g.veg *= 1 - k * (.96 - edge * .4); return; }
    const w = Math.max(edge * .8, bu); if (w < .5) { g.surf = sanded(l) ? DIRT /* 板底下的垫层；露出来的沥青迎着低太阳会白得刺眼 */ : ASPHALT; g.surfW = k * (1 - bu * .9); } else { g.surf = bu > .5 ? sanded(l) ? SAND : DIRT : GRAVEL; g.surfW = k * (bu > .5 ? .5 - .34 * smooth(.5, .95, bu) /* 全盖住的地方只剩一点土色，远看路还连得起来 */ : .75 - bu * .5) * out; } g.veg *= 1 - k * (1 - Math.max(bu * .92, edge * .45)); return;
  }
  if (sanded(l) && g.surf === SAND && g.surfW > .3) return; /* 原来就是沙地，路基上也盖着沙 */
  if (film > .06) { g.surf = SAND; g.surfW = k * film; g.veg *= 1 - k * film * .8; return; }
  if (ap && e <= 0 && (l.kind === 'rail' || l.id === 'jc_old')) { /* 哨站、桥头营地的院子：碎石和踩实的土 */ const c = nz(x / 9, z / 9, 64); g.ridge = 0; g.surf = c > .52 ? GRAVEL : DIRT; g.surfW = k * (.6 + .35 * Math.abs(c - .52) * 4); g.veg *= 1 - k * .97; return; }
  if (ap && e <= 0) { // 服务区的铺装：两百年下来大半被土和草盖住，只剩一片片露着
    const c = nz(x / 23, z / 23, 62) * .8 + .32 * nz(x / 6, z / 6, 63) + .22 * smooth(ap * .45, ap, lat - hw), w = 1 - smooth(.42, .72, c); g.ridge = 0; g.surf = w > .02 ? ASPHALT : sanded(l) ? SAND : DIRT; /* 混凝土的底色在太阳下发白，两百年的场地用旧沥青的灰 */ g.surfW = k * (w > .02 ? w * .55 : .12 * smooth(.72, .8, c)); g.veg *= 1 - k * (1 - smooth(.46, .74, c)) * .97; return; }
  if (moved > .15) { const c = clamp((moved - .15) / 2.85) * k * smooth(0, 2.4, e), c0 = smooth(.15, 1.5, moved) * k * smooth(0, 2.4, e), up = h > t, hd = up && q.loess < .5 ? Math.min((moved - 1.6) / 1.6, (soil - .36) * 9) : -1, hard = hd > 0; const old = smooth(.25, .5, l.ruin), W = c * (hard ? .85 * smooth(0, 1, hd) : (up ? .5 * smooth(0, .8, -hd) : .3) * (1 - old * .75)); /* 荒废两百年的边坡早就长满了，只有石壁还露着。原来是田地、沙地的，先退掉原来的再换，不然整条边坡换成一个颜色，外沿一条直边 */ if (c0 < .6) g.surfW *= 1 - smooth(0, .6, c0); else { g.surf = hard ? ROCK : up ? DIRT : l.land === 'luoxia' && q.dry > .5 ? GRAVEL : DRY; g.surfW = W * smooth(.6, 1, c0); } if (!up && g.water > -1e8 && t < g.water + 2.2) { /* 填到水边的坡脚砌了石头护坡 */ const r = k * smooth(.4, 1.6, moved) * (1 - smooth(1.2 + 1.2 * soil, 2.2 + soil, t - g.water)); if (r > .3) { g.surf = RUBBLE; g.surfW = r * .85; g.ridge = .2; } g.veg *= 1 - r; } if (hard) g.ridge = .35 * c; g.veg *= 1 - c * (hard ? .8 : (up ? .55 : .3) * (1 - old)); }
  // 村落：房基上不长树，院子里踩实的土
  for (const s of b.stops) if (s.kind === 'village' && Math.abs(q.s - s.s) < 130) for (const o of huts(l, s)) { const a = Math.max(Math.abs(q.s - o.s) - Math.max(o.w, o.turn > 1 ? o.d : 0), Math.abs(q.u - o.u) - Math.max(o.d, o.turn > 1 ? o.w : 0)); if (a > 7) continue; const w = 1 - smooth(1, 7, a); g.veg *= a < 1.6 ? o.keep > .5 ? 0 : .45 : 1 - .4 * w; if (g.surfW < w * .4) { g.surf = DIRT; g.surfW = w * .4; } }
}
const beds = links().filter(l => !loose(l)).flatMap(l => parts(l).map((_, i) => ({ id: `land:${l.id}:${i}`, l, b: new Bed(part(l, i)) })));
const at = (l: Link, b?: Bed) => { const o = new Set<number>(b?.stops.flatMap(t => turns(l, t)).filter(c => c > l.from)); if (b) { for (const c of b.from) o.add(c); for (const t of b.stops) if (t.kind === 'post') o.add(manned(l, t.s)); } else o.add(l.from); o.delete(0); return o.size ? [...o].sort((x, y) => x - y) : undefined; }, grow = (b: Local['box'], m: number): Local['box'] => [b[0] - m, b[1] - m, b[2] + m, b[3] + m];
/** 输电线下面砍出来的走廊：通着电的线有人年年清，荒废的只比林子稀一点。只长草和零星灌木 */
const cut = (b: Bed, x: number, z: number, g: GroundX) => { const l = b.q.l, det = g.detail ?? 4; if (det > 70 || g.water > g.h) return; const q = b.hit(x, z); if (!q || q.over) return; const c = 17 + 9 * nz(x / 70, z / 70, 67) + 5 * (nz(x / 17, z / 17, 68) - .5), r = Math.max(det * .5, 2), w = clamp((Math.min(q.u + r, c) - Math.max(q.u - r, -c)) / (2 * r)) * (l.ruin > .3 ? .55 : 1); if (w > .02) g.veg *= 1 - w * (.70 + .26 * smooth(.3, .6, nz(x / 38, z / 38, 69))); };
const lines = links().filter(l => l.kind === 'power').flatMap(l => parts(l).map((_, i) => ({ id: `land:${l.id}:${i}`, l, b: new Bed(part(l, i)) })));
/** 淡水管道的走廊：砍掉一条林子，旁边一条施工便道。水里不动 */
const lay = (b: Bed, x: number, z: number, g: GroundX) => { const det = g.detail ?? 4; if (det > 40 || g.h < .4) return; const q = b.hit(x, z); if (!q || q.over) return; const n = nz(x / 14, z / 14, 191) - .5, c = 14 + 7 * n, r = Math.max(det * .5, 1.5), w = clamp((Math.min(q.u + r, c) - Math.max(q.u - r, -c)) / (2 * r)); if (w <= 0) return; g.veg *= 1 - w * .94; if (det < 5) { const e = Math.abs(q.u - 5.6) - 1.9 + n * 1.6; if (g.surfW < w * .55) { g.surf = e < 0 ? DIRT : 1; g.surfW = w * (e < 0 ? .9 : .55); } } };
const plots = links().filter(l => l.kind === 'pipe').flatMap(l => parts(l).map((_, i) => ({ id: `land:${l.id}:${i}`, l, b: new Bed(part(l, i), 34) })));
const turned = (l: Link) => [l.from, ...l.turn ?? []].filter(c => c > 0);
export const patches: TerrainPatch[] = [yardPatch, ring, ...plots.map(({ id, l, b }): TerrainPatch => ({ id, siteKey: b.q.key, bounds: grow(b.q.box, b.reach), order: 24, changesAt: turned(l), apply(x, z, ch, g: GroundX) { if (ch >= l.from) lay(b, x, z, g); } })), ...lines.map(({ id, l, b }): TerrainPatch => ({ id, siteKey: b.q.key, bounds: grow(b.q.box, REACH), order: 24, changesAt: at(l), apply(x, z, ch, g) { if (ch >= l.from) cut(b, x, z, g); } })), ...beds.map(({ id, l, b }): TerrainPatch => ({ id, siteKey: b.q.key, bounds: grow(b.q.box, REACH + (b.stops.length ? WIDE : 0)), order: 25, changesAt: at(l, b), apply(x, z, ch, g) { if (ch >= b.from[0] && (ch >= b.from[1] || ch >= since(l, b.hit(x, z)?.s ?? 0))) apply(b, x, z, g, ch); } }))];

// ───────── 贴图 ─────────
type G = OffscreenCanvasRenderingContext2D; const css = (c: RGB, a = 1) => `rgba(${c.map(v => Math.round(clamp(v) * 255)).join()},${a})`;
const TAR = mx(MC.asphalt, MC.concrete, .3), OLD = mx(mx(MC.asphalt, MC.concrete, .42), MC.soil, .08), /** 锦川湿润，荒了的路积着泥、长着草，比北边的暗 */ GREY = mx(mx(MC.asphalt, MC.concrete, .16), MC.soil, .3, .92), BALLAST = mx(MC.asphalt, MC.sand, .42, 1.02), SHOULDER = mx(MC.soil, MC.sand, .45, .95), DUST = mx(MC.sand, MC.soil, .15, 1.05), /** 和失落谷里那一截一个颜色 */ SEVEN = mx(MC.asphalt, MC.sand, .42, .95), PAINT = mx(MC.ceramic, MC.concrete, .35), STEEL = mx(MC.rust, MC.concrete, .45);
function draw(q: Local, g: G, v: { minX: number; minZ: number; maxX: number; maxZ: number; pxPerM: number }, ch: number) {
  const { l, i0, x, z } = q, px = v.pxPerM, hw = l.hw, M = hw + 4 + 1 / px, far = px < .03, n = x.length, on = (i: number) => (ch > 9999 || since(l, l.s[i0 + i]) <= ch) && Math.max(x[i], x[i + 1]) > v.minX - M && Math.min(x[i], x[i + 1]) < v.maxX + M && Math.max(z[i], z[i + 1]) > v.minZ - M && Math.min(z[i], z[i + 1]) < v.maxZ + M, skip = (i: number) => { const a = l.t[i0 + i], b = l.t[i0 + i + 1]; return a === 2 || b === 2 || !far && (a || b); };
  g.lineJoin = 'round'; g.lineCap = far ? 'round' : 'butt';
  // 远处太细的线按覆盖率变淡，不加粗成一条绳子
  const wide = Math.max(2 * hw, .9 / px), a0 = Math.min(1, .3 + 2 * hw / wide * .7) * (l.kind === 'road' && l.ruin > .6 && far ? .5 : 1) /* 荒废的小路大半被树冠遮着 */, side = sanded(l) ? DUST : SHOULDER, base = sanded(l) ? SEVEN : l.kind === 'rail' ? BALLAST : l.ruin > .25 ? l.land === 'jinchuan' ? GREY : OLD : TAR;
  const run = (w: number, c: string, dash?: number[], off = 0) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash ?? []); let open = false; g.beginPath(); for (let i = 0; i + 1 < n; i++) { if (!on(i) || skip(i)) { open = false; continue; } const dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], L = Math.hypot(dx, dz) || 1, ox = -dz / L * off, oz = dx / L * off; if (!open) { g.moveTo(x[i] + ox, z[i] + oz); if (dash) g.lineDashOffset = l.s[i0 + i]; open = true; } g.lineTo(x[i + 1] + ox, z[i + 1] + oz); } g.stroke(); g.setLineDash([]); };
  if (l.ruin < .25 || px < (sanded(l) ? .012 : .05)) { if (px > .05) run(2 * (hw + 1.4), css(SHOULDER, .55)); run(wide, css(base, a0 * (1 - l.ruin * .35))); if (px < .05) return; }
  else { // 破损的路：一小块一小块画，被土盖住的地方透出下面的地面
    const step = Math.max(3, 1.6 / px), cols = l.kind === 'exp' ? 6 : 3; for (let i = 0; i + 1 < n; i++) { if (!on(i) || skip(i)) continue; const dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, m = Math.max(1, Math.round(L / step)); for (let k = 0; k < m; k++) for (let c = 0; c < cols; c++) { const s = (k + .5) / m * L, hw = half(l, l.s[i0 + i] + s) - .6 /* 比路面网格窄一点，近看边上才不露出贴图的锯齿 */, u = ((c + .5) / cols * 2 - 1) * hw; if (l.kind === 'exp' && !sanded(l) && Math.abs(u) < MED * .5) continue; const a = sanded(l) && gone(l, Math.floor((l.s[i0 + i] + s) / SLAB)) ? 0 : 1 - buried(l, l.s[i0 + i] + s, u); if (a < .06 && !(sanded(l) && px < .3)) continue; const px0 = x[i] + ux * s - uz * u, pz0 = z[i] + uz * s + ux * u, A = L / m / 2 + .15, B = hw / cols + .1; if (px0 < v.minX - 9 || px0 > v.maxX + 9 || pz0 < v.minZ - 9 || pz0 > v.maxZ + 9) continue; g.fillStyle = a < .06 ? css(DUST, .5) /* 远处地面网格粗，沙舌只剩颜色 */ : css(mx(base, side, nz(s / 8 + l.s[i0 + i] / 8, u / 5, 71) * .22), a * .95); g.beginPath(); g.moveTo(px0 - ux * A + uz * B, pz0 - uz * A - ux * B); g.lineTo(px0 + ux * A + uz * B, pz0 + uz * A - ux * B); g.lineTo(px0 + ux * A - uz * B, pz0 + uz * A + ux * B); g.lineTo(px0 - ux * A - uz * B, pz0 - uz * A + ux * B); g.fill(); } }
    if (l.kind === 'exp' && !sanded(l)) run(MED * 2, css(SHOULDER, .7)); return; }
  if (l.kind === 'rail') { if (px > .25 && !torn(l, ch)) { run(2.5, css(mx(MC.soil, MC.graphite, .3, .95)), [.26, .36]); for (const d of [-.72, .72]) run(.12, css(STEEL), undefined, d); } }
  else if (px > .22) { run(.15, css(PAINT, .5), [4, 6]); for (const d of [-1, 1]) run(.13, css(PAINT, .45), undefined, d * (hw - .5)); }
}
const rows = links().filter(l => l.kind === 'heap').flatMap(l => parts(l).map((_, i) => ({ id: `land:${l.id}:${i}`, l, q: part(l, i) })));
export const overlays: GroundOverlay[] = [...rows.map(({ id, l, q }): GroundOverlay => ({ id, siteKey: q.key, bounds: grow(q.box, 270), order: 14, draw(ctx, v) { if (v.pxPerM > .025) heapPaint(q, l, ctx, v); } })), ...beds.map(({ id, l, b }): GroundOverlay => ({ id, siteKey: b.q.key, bounds: grow(b.q.box, b.farms ? 190 : 40), order: 15, changesAt: at(l, b), draw(ctx, v) { if (v.chapter < b.from[0] || v.pxPerM <= .0016) return; if (b.farms && v.pxPerM > .012) for (const s of b.stops) if (s.kind === 'estate') { const o = plot(b.q, s); if (o.x > v.minX - 190 && o.x < v.maxX + 190 && o.z > v.minZ - 190 && o.z < v.maxZ + 190) paint(l, s, v.chapter, o, ctx, v.pxPerM); } draw(b.q, ctx, v, v.chapter < b.from[1] ? v.chapter : 1e9); } }))];
