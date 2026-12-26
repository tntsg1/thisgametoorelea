// 沿线摆什么、摆在哪里：桥跨和桥墩、洞门、电线杆、输电塔、服务区、村落。只算位置，不建模型。
// 主线程按这里的位置去查地面高度，Worker 按同一份位置建模型，两边算出来完全一样。
import { clamp, hash3 } from '../../shared/noise.ts';
import { chunk, cut, links, loose, lost, nz, seg, spotsOf, type Link, type Local } from './links.ts';
import { heaps } from './jc.plan.ts';
import { LANDS } from './lands.ts';
import { ARCH } from './steel.ts';
import { camped } from './oldbridge.ts';

export const LEN = 16000, STEP = 480;
let CH: Map<string, Local> | undefined; /** 第 c 个大段的局部坐标 */
export const part = (l: Link, c: number): Local => { const k = l.id + c; let q = (CH ??= new Map()).get(k); if (!q) { const [a, b] = parts(l)[c]; CH.set(k, q = chunk(l, a, b)); } return q; };
const PS = new Map<string, [number, number][]>(); export const parts = (l: Link): [number, number][] => { let p = PS.get(l.id); if (!p) PS.set(l.id, p = cut(l, LEN)); return p; };
export interface At { x: number; z: number; y: number; tx: number; tz: number }
/** 里程 s 处的位置和方向。可以略微超出这个大段的两端 */
export function at(q: Local, s: number, o: At = { x: 0, z: 0, y: 0, tx: 1, tz: 0 }): At { const { l, i0, x, z } = q, i = Math.max(0, Math.min(x.length - 2, seg(l, s) - i0)), k = i0 + i, L = l.s[k + 1] - l.s[k] || 1, u = (s - l.s[k]) / L, dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], D = Math.hypot(dx, dz) || 1; o.x = x[i] + dx * u; o.z = z[i] + dz * u; o.y = l.y[k] + (l.y[k + 1] - l.y[k]) * u; o.tx = dx / D; o.tz = dz / D; return o; }

/** 一座桥：两端里程、跨数、最高处离地 */
export interface Run { a: number; b: number; n: number; top: number; k: number; /** 省界上的钢铁桥，见 steel.ts */ steel?: boolean; /** 省界上的旧公路桥，见 oldbridge.ts */ /** 旧桥跨中的里程 */ old?: number; /** 这一头接着钢铁桥，不是桥台 */ ja?: boolean; jb?: boolean }
/** 一个洞口：里程、朝山里的方向、洞门上方土有多厚 */
export interface Mouth { s: number; d: 1 | -1; dep: number; k: number; /** 洞塌了，口子里堵着石头 */ shut?: boolean }
/** service 服务区、village 荒村；海涯另有 estate 种植园、post 铁路哨站、halt 停在半路的客车（estate.ts） */
export interface Stop { s: number; side: 1 | -1; kind: 'service' | 'village' | 'toll' | 'estate' | 'post' | 'halt' | /** 旧公路桥两头的营地、哨位 */ 'head' | 'nest'; k: number }
interface Things { runs: Run[]; mouths: Mouth[]; stops: Stop[] } const TH = new Map<string, Things>();
/** 钢铁桥、旧公路桥跨中的位置 */ const STEEL = [109.04708, 30.943424] as const, OLD = [109.614473, 31.014168] as const;
const PITCH: Record<string, number> = { rail: 32, exp: 40, road: 26 };
export function things(l: Link): Things {
  let r = TH.get(l.id); if (r) return r; r = { runs: [], mouths: [], stops: [] }; TH.set(l.id, r); if (loose(l)) return r;
  for (let i = 0; i < l.n;) { const T = l.t[i]; let j = i; while (j + 1 < l.n && l.t[j + 1] === T) j++; if (T) { const a = i > 0 ? i - 1 : i, b = j + 1 < l.n ? j + 1 : j; if (T === 1) { let top = 0; for (let k = i; k <= j; k++) top = Math.max(top, -l.dg[k]); const A = i > 0 && l.t[a] === 2 ? l.s[i] : l.s[a], L = l.s[b] - A, P = PITCH[l.kind] * (top > 90 ? 2.6 : top > 45 ? 2 : 1); r.runs.push({ a: A, b: l.s[b], n: Math.max(1, Math.round(L / P)), top, k: r.runs.length }); }
    else { const shut = l.cave && l.s[b] - l.s[a] > 1500 || undefined; if (i > 0) { const e = l.t[a] === 1 ? i : a; r.mouths.push({ s: l.s[e], d: 1, dep: Math.max(0, l.dg[e]), k: r.mouths.length, shut }); } if (j + 1 < l.n) r.mouths.push({ s: l.s[b], d: -1, dep: Math.max(0, l.dg[b]), k: r.mouths.length, shut }); } } i = j + 1; }
  // 服务区、村落：隔几十公里找一处两边都平的地方（推测）
  const own = l.land !== 'hegu', gap = lost(l) ? 0 : l.kind === 'exp' ? 41000 : l.kind === 'road' && !own ? 23000 : 0; if (gap) for (let s0 = gap * .55, k = 0; s0 < l.len - 3000; s0 += gap, k++) for (let e = 0; e < 60; e++) { /* 到了戈壁就没有村子了 */ if (l.id === 'hwy_x' && l.lat[seg(l, s0)] > 36.8) break; const s = s0 + (e & 1 ? -1 : 1) * (e >> 1) * 260; if (s < 3000 || s > l.len - 3000) continue; const i = seg(l, s - 170), j = seg(l, s + 170) + 1; let ok = true; for (let q = i; q <= j; q++) if (l.t[q] || Math.abs(l.dg[q]) > 3.5) ok = false; if (!ok) continue; r.stops.push({ s, side: hash3(k, l.seed, 5) < .5 ? 1 : -1, kind: l.kind === 'exp' ? 'service' : 'village', k }); break; }
  for (const [kind, s] of own ? spotsOf(l) : []) if (r.stops.every(t => Math.abs(t.s - Math.abs(s)) > 700)) r.stops.push({ s: Math.abs(s), side: s < 0 ? -1 : 1, kind: kind as Stop['kind'], k: 100 + r.stops.length });
  // 海北铁路哨卡往一号方向十公里，居民拦车的地方（910）
  if (l.id === 'hy_rail') { let s0 = 0, m = 9; for (let i = 0; i < l.n; i++) { const d = Math.hypot((l.lon[i] - 108.1408) * .923, l.lat[i] - 22.605); if (d < m) { m = d; s0 = l.s[i]; } } for (let s = s0 + 10000; s < l.len - 2000; s += 200) { const i = seg(l, s - 110), j = seg(l, s + 40) + 1; let ok = true; for (let q = i; q <= j; q++) if (l.t[q]) ok = false; if (ok) { r.stops.push({ s, side: 1, kind: 'halt', k: 99 }); break; } } }
  // 省界上的钢铁桥：把那一段引桥从中间拆开
  if (l.id === 'hy_rail') { let c = -1; for (let i = 0; i + 1 < l.n && c < 0; i++) if ((l.lat[i] - STEEL[1]) * (l.lat[i + 1] - STEEL[1]) <= 0 && Math.abs(l.lon[i] - STEEL[0]) < .004) c = l.s[i] + (l.s[i + 1] - l.s[i]) * (STEEL[1] - l.lat[i]) / (l.lat[i + 1] - l.lat[i] || 1); const q = r.runs.find(e => e.a < c - ARCH.tower && e.b > c + 60); if (q) { const a = c - ARCH.tower, b = c + ARCH.tower, high = (x: number, y: number) => { let t = 0; for (let i = seg(l, x); i < l.n && l.s[i] <= y; i++) if (l.s[i] >= x) t = Math.max(t, -l.dg[i]); return t; }, part = (x: number, y: number, o: Partial<Run>) => { const top = high(x, y); r.runs.push({ a: x, b: y, n: Math.max(1, Math.round((y - x) / (PITCH.rail * (top > 45 ? 2 : 1)))), top, k: r.runs.length, ...o }); }, end = q.b; q.b = a; q.jb = true; q.top = high(q.a, a); q.n = Math.max(1, Math.round((a - q.a) / (PITCH.rail * (q.top > 45 ? 2 : 1)))); part(a, b, { steel: true, n: 1 }); if (end > b + 20) part(b, end, { ja: true }); } }
  // 省界上的旧公路桥：路从北往南走。北头是营地，两头路的两侧都有哨位
  if (l.id === 'jc_old') { let c = -1, m = 1; for (let i = 0; i + 1 < l.n; i++) { const k = Math.cos(OLD[1] / 57.2958), ex = (l.lon[i + 1] - l.lon[i]) * k, ey = l.lat[i + 1] - l.lat[i], u = clamp(((OLD[0] - l.lon[i]) * k * ex + (OLD[1] - l.lat[i]) * ey) / (ex * ex + ey * ey || 1)), d = Math.hypot((OLD[0] - l.lon[i]) * k - ex * u, OLD[1] - l.lat[i] - ey * u); if (d < m) { m = d; c = l.s[i] + (l.s[i + 1] - l.s[i]) * u; } }
    if (m < .0004) { const q = r.runs.find(e => e.a < c && e.b > c); if (q && q.b - q.a < 200) { q.old = c; q.n = 1; /* 桥头正对着桥的一截是直的，再往外路拐过去贴着山走：营地在拐弯以外靠山的一边 */ for (const [s, side, kind] of [[q.a - 210, -1, 'head'], [q.a - 17, -1, 'nest'], [q.a - 17, 1, 'nest'], [q.b + 17, 1, 'nest'], [q.b + 17, -1, 'nest']] as const) r.stops.push({ s, side, kind, k: 900 + r.stops.length }); } } }
  r.stops.sort((a, b) => a.s - b.s); return r;
}
/** 洞门的尺寸：半宽、孔洞 [中心, 半宽]、净高、往里做多深、里面要空出来的半宽 */
/** 洞门正面墙多高。dep：洞口处埋深 */ export const roofAt = (g: { hi: number }, dep: number) => clamp(dep + 1.4, g.hi + 2.2, 17);
export const gate = (l: Link): { W: number; bores: [number, number][]; hi: number; deep: number; free: number } => l.kind === 'exp' ? { W: l.hw + 3.4, bores: [[-6.9, 5.7], [6.9, 5.7]], hi: 6.6, deep: 9.5, free: 13.2 } : l.kind === 'rail' ? { W: 8.6, bores: [[0, 3.5]], hi: 6.9, deep: 9.5, free: 4.1 } : { W: l.hw + 4.6, bores: [[0, 5.3]], hi: 6.6, deep: 9.5, free: 5.9 };
/** 这一跨的样子：0 完好 1 一头塌下来 2 没了 */
export const spanState = (l: Link, r: Run, i: number): 0 | 1 | 2 => { if (l.ruin < .3) return 0; if (lost(l)) { /* 雨林里两百年：大半跨都没了，剩下的多半搭着一头 */ const h = hash3(i + r.k * 131, l.seed, 11); return h < .6 ? 2 : h < .86 ? 1 : 0; } const h = hash3(i + r.k * 131, l.seed, 11) - .18 * (nz(i / 5, r.k * 7 + l.seed, 12) - .5); return h < l.ruin * .16 ? 2 : h < l.ruin * .34 ? 1 : 0; };
/** 村落里的一栋房：里程、离中线、转角、半宽半深、层数、还剩多少（1 完整）、院墙 */
export interface Hut { s: number; u: number; turn: number; w: number; d: number; fl: number; keep: number; gable: boolean; seed: number }
const HU = new Map<string, Hut[]>();
/** 村落的房子各自落在原来的地面上，不推平场地。沿一条巷子疏密不匀地摆 */
export function huts(l: Link, t: Stop): Hut[] { const id = l.id + t.k; let o = HU.get(id); if (o) return o; HU.set(id, o = []); if (t.kind !== 'village') return o; const h = (a: number, b: number) => hash3(a, b + t.k * 31, l.seed + 77); for (let i = 0; i < 46 && o.length < 21; i++) { const s = t.s - 104 + h(i, 1) * 208, u = t.side * (l.hw + 12 + h(i, 2) ** 1.25 * 74), w = 3.6 + h(i, 3) * 3.6, d = 2.8 + h(i, 4) * 1.7; if (o.some(e => Math.abs(e.s - s) < e.w + w + 4 && Math.abs(e.u - u) < e.d + d + 5)) continue; const q = h(i, 5); o.push({ s, u, turn: (h(i, 6) < .8 ? 0 : 1.5708) + (h(i, 7) - .5) * .5, w, d, fl: h(i, 8) < .16 ? 2 : 1, keep: q < .36 ? 1 : q < .72 ? .35 + (q - .36) * 1.4 : .12 + (q - .72) * .8, gable: h(i, 9) < .84, seed: i * 13 + t.k * 97 + l.seed }); } return o; }
/** 服务区的平台：路边一侧多出来的半宽（米），0 表示没有 */
export const DEPTH = { service: 78, village: 86, toll: 20, estate: 120, post: 30, halt: 0, head: 45, nest: 13 } as const, HALF = { service: 105, village: 120, toll: 40, estate: 125, post: 36, halt: 90, head: 46, nest: 15 } as const;
export function apron(l: Link, s: number, u: number, ch = 1e9): number { if (loose(l)) return 0; for (const t of things(l).stops) { if (t.kind === 'village' || t.kind === 'estate' || t.kind === 'halt' || (t.kind === 'head' || t.kind === 'nest') && !camped(ch)) continue; const e = Math.abs(s - t.s) - HALF[t.kind]; if (e < 60 && u * t.side > 0) return DEPTH[t.kind] * (e <= 0 ? 1 : 1 - e / 60); } return 0; }
/** 种植园量地面的格点：列、行、间距（米） */ export const GRID = { n: 25, m: 13, d: 10 } as const;
/** 种植园的局部坐标：原点在路边，朝向（s 沿路、t 往外） */
export function plot(q: Local, t: Stop): { x: number; z: number; a: number; y: number } { const p = at(q, t.s), F = t.side, w = q.l.hw; return { x: p.x - p.tz * F * w, z: p.z + p.tx * F * w, a: Math.atan2(p.tz, p.tx) + (F > 0 ? 0 : Math.PI), y: p.y }; }

/** 要查地面高度的点 */
export interface Spot { kind: 'pier' | 'pole' | 'tower' | 'hut' | /** 只量高度，不单独画东西 */ 'mark'; s: number; u: number; x: number; z: number; y: number; tx: number; tz: number; k: number; h: number; run?: Run }
export const POLE = 48, TOWER = 390;
/** 战前路两边的排水渠离中线多远 */ export const drainAt = (l: Link): number => l.hw + (l.kind === 'exp' ? 3.6 : 2.6);
/** 拦网、管道每隔几米量一次地面 */ export const SOUND = { net: 20, pipe: 6, drain: 8 } as const;
/** a–b 这一段里要查高度的点，lod 0 只有桥墩和输电塔 */
export function spots(q: Local, a: number, b: number, lod: number): Spot[] {
  const l = q.l, o: Spot[] = [], add = (kind: Spot['kind'], s: number, u: number, k: number, run?: Run) => { const p = at(q, s); o.push({ kind, s, u, x: p.x - p.tz * u, z: p.z + p.tx * u, y: p.y, tx: p.tx, tz: p.tz, k, h: 0, run }); };
  if (l.kind === 'power') { const n = Math.round(l.len / TOWER), d = l.len / n; for (let k = Math.ceil(a / d - 1e-6); k * d < b + d && k <= n; k++) add('tower', k * d, 0, k); return o; }
  if (l.kind === 'heap') { heaps(l).forEach((h, k) => { if (h.s >= a && h.s < b) add('mark', h.s, h.u, k); }); return o; }
  if (l.kind === 'net' || l.kind === 'pipe') { const d = SOUND[l.kind]; for (let k = Math.floor(a / d); k * d < b + d; k++) add('mark', Math.min(l.len, k * d), 0, k); return o; }
  if (lost(l) && lod > 1) for (let k = Math.floor(a / SOUND.drain); k * SOUND.drain < b + SOUND.drain; k++) for (const f of [-1, 1]) add('mark', Math.min(l.len, k * SOUND.drain), f * drainAt(l), k * 2 + (f > 0 ? 1 : 0));
  for (const r of things(l).runs) if (r.a < b && r.b > a) for (let i = 0; i <= r.n; i++) { const s = r.a + (r.b - r.a) * i / r.n; if (s >= a - .01 && s < b - .01 || i === r.n && s === b) add('pier', s, 0, i, r); }
  if (lod > 0 && !lost(l)) { const u = l.kind === 'rail' ? -(l.hw + 5) : l.kind === 'road' ? l.hw + 3.4 : 0; if (u) for (let k = Math.ceil(a / POLE); k * POLE < b + POLE; k++) { const s = k * POLE; if (s > l.len) break; const i = seg(l, s); if (l.t[i] === 2 || l.t[i + 1] === 2 || things(l).runs.some(r => (r.steel || r.old) && s > r.a - 8 && s < r.b + 8)) continue; add('pole', s, u, k); } for (const t of things(l).stops) if (t.kind === 'estate' && t.s >= a && t.s < b) { const o1 = plot(q, t), c = Math.cos(o1.a), e = Math.sin(o1.a); for (let j = 0; j < GRID.m; j++) for (let i = 0; i < GRID.n; i++) { const s = (i - (GRID.n - 1) / 2) * GRID.d, v = j * GRID.d; o.push({ kind: 'hut', s: t.s, u: v, x: o1.x + c * s - e * v, z: o1.z + e * s + c * v, y: o1.y, tx: c, tz: e, k: j * GRID.n + i, h: 0 }); } } else if (t.s >= a && t.s < b) for (const h of huts(l, t)) for (let c = 0; c < 5; c++) add('hut', h.s + (c ? c & 1 ? h.w : -h.w : 0), h.u + (c ? c > 2 ? h.d : -h.d : 0), c); }
  return o;
}
/** 全部小段：第几条线、第几个大段、起止里程 */
export interface Bit { l: Link; c: number; a: number; b: number; /** 有桥、洞口或输电塔，远处也要画 */ big: boolean }
/** land：只要这一片的。别的省伸进这一片（边上多算二十来公里）的线也要，跨省的铁路才不会在省界断掉 */
export function bits(land?: string): Bit[] { const o: Bit[] = [], X = LANDS.find(e => e.id === land)?.box, inn = (l: Link, i: number) => !X || l.lon[i] > X[0] - .2 && l.lon[i] < X[1] + .2 && l.lat[i] > X[2] - .2 && l.lat[i] < X[3] + .2; for (const l of links()) { const own = !land || l.land === land && l.id !== 'hy_rail'; if (!own && !l.lon.some((_, i) => inn(l, i))) continue; const T = things(l); parts(l).forEach(([i, j], c) => { const A = l.s[i], B = l.s[j], n = Math.max(1, Math.round((B - A) / (loose(l) && l.kind !== 'power' ? 240 : STEP))); for (let k = 0; k < n; k++) { const a = A + (B - A) * k / n, b = A + (B - A) * (k + 1) / n; if (!own && !inn(l, seg(l, (a + b) / 2)) || l.kind === 'heap' && !heaps(l).some(h => h.s >= a && h.s < b)) continue; o.push({ l, c, a, b, big: loose(l) && l.kind !== 'heap' || T.runs.some(r => r.a < b && r.b > a && r.top > 7) }); } }); } return o; }
