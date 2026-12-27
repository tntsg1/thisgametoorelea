// 城际线路：铁路、公路、战前高速公路、输电线。数据由 world/routes.ts 按 world/links.json（河谷）和 world/links-编号.json（别的省）选线生成。
// 主线程和 Worker 都用，纯函数。高程是设计高程（路面、轨底）；类型 0 贴地 1 桥 2 隧道。
import { clamp, hash3, mix, noise2, smooth } from '../../shared/noise.ts';
import { D2R, R, site, type SiteFrame } from '../../shared/geo.ts';
import { B64, LINKS } from './data.ts';
import * as HY from './data.haiya.ts';
import * as BY from './data.baiyue.ts';
import * as JC from './data.jinchuan.ts';
import * as LX from './data.luoxia.ts';
import * as PL from './data.poluo.ts';
import { handmade } from './by.plan.ts';
import { heapRows } from './jc.plan.ts';

export type LinkKind = 'rail' | 'road' | 'exp' | 'power' | /** 近海拦网、管道：手画的，见 by.plan.ts */ 'net' | 'pipe' | /** 卫府荒原的混凝土堆，见 jc.plan.ts */ 'heap';
interface Raw { id: string; kind: string; name: string; hw: number; from: number; ruin: number; cave?: number; ends: readonly number[]; at: number; n: number }
export interface Link { id: string; /** 属于哪个省，和 PROVINCES 的编号一致 */ land: string; /** 隧道已经塌了，洞口堵死 */ cave: boolean; kind: LinkKind; name: string; /** 半宽（米） */ hw: number; /** 出现的章号 */ from: number; /** 损毁程度 0–1 */ ruin: number; n: number; lon: Float64Array; lat: Float64Array; y: Float32Array; /** 地面比设计高程高多少 */ dg: Float32Array; t: Uint8Array; /** 两头接着的城市道路：起点的半宽、损毁程度，终点的半宽、损毁程度；半宽 0 是没有接城市 */ ends: readonly number[]; /** 从起点算的里程（米） */ s: Float64Array; len: number; seed: number; /** 会变样的章号 */ turn?: readonly number[]; /** 拦网上船进出的口子，占全长的比例 */ gates?: readonly number[] }
/** 不是路也不是铁路：没有路基、桥、路面 */ export const loose = (l: Link): boolean => l.kind === 'power' || l.kind === 'net' || l.kind === 'pipe' || l.kind === 'heap';
/** 战前的路，被雨林吞了两百年：只剩路基和排水渠（630、667） */ export const lost = (l: Link): boolean => l.ruin > .85;
/** q0：各省的编号错开，加线路不会改动别的省的随机结果 */
function decode(land: string, list: readonly Raw[], b64: string, q0: number): Link[] {
  const bin = atob(b64), out: Link[] = []; list.forEach((l, q) => {
    let i = l.at, a = 0, b = 0, c = 0; const vi = () => { let u = 0, m = 1, v = 0; do { v = bin.charCodeAt(i++); u += (v & 127) * m; m *= 128; } while (v & 128); return u % 2 ? -(u + 1) / 2 : u / 2; }, n = l.n, L: Link = { id: l.id, land, cave: !!l.cave, kind: l.kind as LinkKind, name: l.name, hw: l.hw, from: l.from, ruin: l.ruin, ends: l.ends, n, lon: new Float64Array(n), lat: new Float64Array(n), y: new Float32Array(n), dg: new Float32Array(n), t: new Uint8Array(n), s: new Float64Array(n), len: 0, seed: (q0 + q) * 101 + 7 };
    for (let k = 0; k < n; k++) { a += vi(); b += vi(); c += vi(); L.lon[k] = a / 1e6; L.lat[k] = b / 1e6; L.y[k] = c / 10; L.dg[k] = vi() / 5; L.t[k] = bin.charCodeAt(i++); if (k) L.s[k] = L.s[k - 1] + Math.hypot((L.lon[k] - L.lon[k - 1]) * Math.cos(L.lat[k] * D2R), L.lat[k] - L.lat[k - 1]) * D2R * R; }
    /* 头顶没有山的隧道是选线以后地面又改过留下来的（卫府城北边那段平地上有过一处），按贴地的路铺 */ for (let k = 0; k < n; k++) if (L.t[k] === 2) { let e = k, m = -99; while (e < n && L.t[e] === 2) m = Math.max(m, L.dg[e++]); if (m < 4 && !L.cave) L.t.fill(0, k, e); k = e; }
    L.len = L.s[n - 1]; out.push(L);
  }); return out;
}
let RAW: Link[] | undefined; /** 选线程序写出来的线，一条是一条 */ export const drafts = (): Link[] => RAW ??= [...decode('hegu', LINKS, B64, 0), ...decode('haiya', HY.LINKS, HY.B64, 100), ...decode('baiyue', BY.LINKS, BY.B64, 200), ...handmade(220), ...heapRows(300), ...decode('jinchuan', JC.LINKS, JC.B64, 400), ...decode('luoxia', LX.LINKS, LX.B64, 500), ...decode('poluo', PL.LINKS, PL.B64, 600).map(l => ({ ...l, turn: [957] }))];
type Spots = readonly (readonly [string, number])[]; const SPOTS = new Map<string, Spots>();
/** 清泉市经尘埃镇、奇点城、马夫镇到卫府，再往南出海，是同一条铁路。选线时分两省各选一条，锦川那条的末端落在海涯那条的一个点上；这里从那个点接成一条，编号还叫 hy_rail，海涯那条接点以北的一截不要 */
function through(L0: Link[]): Link[] {
  for (const [id, v] of Object.entries(LX.STOPS)) SPOTS.set(id, v as Spots); const L = west(L0), a = L.find(l => l.id === 'jc_rail'), b = L.find(l => l.id === 'hy_rail'); for (const [id, v] of [...Object.entries(JC.STOPS), ...Object.entries(HY.STOPS)]) SPOTS.set(id, v as Spots); if (!a || !b) return L;
  let k = 0, m = 9; for (let i = 0; i < b.n; i++) { const d = Math.hypot(b.lon[i] - a.lon[a.n - 1], b.lat[i] - a.lat[a.n - 1]); if (d < m) { m = d; k = i; } }
  const n = a.n + b.n - k - 1, off = a.len - b.s[k], put = <T extends Float64Array | Float32Array | Uint8Array>(o: T, x: T, y: T, add = 0): T => { o.set(x); for (let i = k + 1; i < b.n; i++) o[a.n + i - k - 1] = y[i] + add; return o; };
  const one: Link = { ...b, name: '联盟南下铁路', from: a.from, ends: [a.ends[0], a.ends[1], b.ends[2], b.ends[3]], n, lon: put(new Float64Array(n), a.lon, b.lon), lat: put(new Float64Array(n), a.lat, b.lat), y: put(new Float32Array(n), a.y, b.y), dg: put(new Float32Array(n), a.dg, b.dg), t: put(new Uint8Array(n), a.t, b.t), s: put(new Float64Array(n), a.s, b.s, off), len: b.len + off };
  SPOTS.set('hy_rail', [...SPOTS.get('jc_rail') ?? [], ...(SPOTS.get('hy_rail') ?? []).filter(e => Math.abs(e[1]) > b.s[k] + 400).map(e => [e[0], Math.sign(e[1]) * Math.round(Math.abs(e[1]) + off)] as const)]); return L.filter(l => l !== a).map(l => l === b ? one : l);
}
/** 首尾相接的两条线拼成一条：b 接在 a 的末端，flip 是 b 的末端对着 a，倒过来接 */
function weld(a: Link, b: Link, flip: boolean, o: Partial<Link>): Link {
  const n = a.n + b.n - 1, put = <T extends Float64Array | Float32Array | Uint8Array>(q: T, x: T, y: T, f = (v: number) => v): T => { q.set(x); for (let i = 1; i < b.n; i++) q[a.n + i - 1] = f(y[flip ? b.n - 1 - i : i]); return q; };
  return { ...a, ...o, ends: [a.ends[0], a.ends[1], b.ends[flip ? 0 : 2], b.ends[flip ? 1 : 3]], n, lon: put(new Float64Array(n), a.lon, b.lon), lat: put(new Float64Array(n), a.lat, b.lat), y: put(new Float32Array(n), a.y, b.y), dg: put(new Float32Array(n), a.dg, b.dg), t: put(new Uint8Array(n), a.t, b.t), s: put(new Float64Array(n), a.s, b.s, v => a.len + (flip ? b.len - v : v)), len: a.len + b.len };
}
/** 落叶城到雄狮城的铁路、公路，河谷和落霞各选了一截，接在省界的山谷里；拼成一条，车才不会开到荒地里就没了。编号沿用河谷的 */ let SEAM = 0;
function west(L: Link[]): Link[] {
  const f = (id: string) => L.find(l => l.id === id), a = f('rail_x'), b = f('lx_rail_e'), c = f('hwy_x'), d = f('lx_hwy_e'); if (!a || !b || !c || !d) return L; SEAM = a.len;
  const rail = weld(a, b, true, { land: 'luoxia', name: '落叶城—雄狮城铁路' }), road = weld(c, d, false, { name: '落叶城—雄狮城公路' }); SPOTS.set('rail_x', [...SPOTS.get('lx_rail_e') ?? []].reverse().map(e => [e[0], -Math.sign(e[1]) * Math.round(rail.len - Math.abs(e[1]))] as const));
  return L.filter(l => l !== b && l !== d).map(l => l === a ? rail : l === c ? road : l);
}
let ALL: Link[] | undefined; export const links = (): Link[] => ALL ??= through(drafts());
export const link = (id: string): Link => links().find(l => l.id === id)!;

/** 南下铁路分几段修：到哪个纬度为止、从哪一章起有。616 章从清泉市修起，奇点城先通（推测当章就通），720 章到马夫镇，728 章修到卫府军事基地，740 章工兵在府山凿洞、把路基铺到山脚，814 章全线通车 */
const LAID: readonly (readonly [number, number])[] = [[26.303, 616], [24.967, 720], [24.0145, 728], [23.95, 740], [-90, 814]];
/** 南下铁路在佩特拉要塞旁边的里程：712 章修到这里，山外到银月湾的一段 713 章铺好、727 章通车（和 sites/yinyue 一致） */ let PT = 0; const petra = (l: Link): number => { if (PT) return PT; let m = 9; for (let i = 0; i < l.n; i++) { const d = Math.hypot((l.lon[i] - 100.3) * .862, l.lat[i] - 30.5); if (d < m) { m = d; PT = l.s[i]; } } return PT; };
/** 婆罗的铁路 957 章以后被沿线的人拆走：路基、道砟和一部分枕木还在。861 章打到铁路边上，877 章才修好 */ export const torn = (l: Link, ch: number): boolean => l.kind === 'rail' && !!l.turn && ch >= l.turn[0];
/** 里程 s 处从哪一章起有 */
export const since = (l: Link, s: number): number => l.id === 'rail_x' ? s > SEAM ? 520 : l.from : l.id === 'lx_rail_s' ? s > petra(l) + 2500 ? 713 : 712 : l.id !== 'hy_rail' ? l.from : LAID.find(e => l.lat[seg(l, s)] > e[0])![1];
/** 沿线哨站从哪一章起有人守：马夫镇以北铁路通了就有，往南要到全线通车 */ export const manned = (l: Link, s: number): number => l.id !== 'hy_rail' ? since(l, s) : l.lat[seg(l, s)] > 24.967 ? since(l, s) : 814;
/** 这一章火车能跑到里程多少。910–911 章有一列客车停在海北铁路上，卫府以南不通 */
export function open(l: Link, ch: number): number { if (ch < l.from || torn(l, ch) || l.land === 'poluo' && ch >= 861 && ch < 877) return 0; if (l.id === 'rail_x' && ch < 520) return SEAM; if (l.id === 'lx_rail_s' && ch < 727) return petra(l); if (l.id !== 'hy_rail') return l.len; const y = ch >= 910 && ch < 912 ? 24.0145 : LAID.reduce((o, e) => ch >= e[1] ? e[0] : o, 90); if (y < 0) return l.len; let k = 0; while (k < l.n - 1 && l.lat[k] > y) k++; return l.s[k]; }
/** 选线时量过地面、挑出来的沿线地点：种类、里程（负数在左手边） */ export const spotsOf = (l: Link): Spots => { links(); return SPOTS.get(l.id) ?? []; };

/** 里程 s 处在第几段 */
export function seg(l: Link, s: number): number { let a = 0, b = l.n - 2; while (a < b) { const m = a + b + 1 >> 1; if (l.s[m] <= s) a = m; else b = m - 1; } return a; }
/** 一段线路换到局部坐标：第 i0 到 i1 个点 */
export interface Local { l: Link; i0: number; key: string; f: SiteFrame; x: Float64Array; z: Float64Array; box: [number, number, number, number] }
export function local(l: Link, i0: number, i1: number, key: string): Local { const f = site(key), n = i1 - i0 + 1, x = new Float64Array(n), z = new Float64Array(n), box: Local['box'] = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const p = f.fromLL(l.lon[i0 + i], l.lat[i0 + i]); x[i] = p[0]; z[i] = p[1]; box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]); } return { l, i0, key, f, x, z, box }; }
const keyAt = (l: Link, i: number) => `ll:${l.lon[i].toFixed(3)},${l.lat[i].toFixed(3)}`;
/** 把整条线切成约 len 米一段 */
export function cut(l: Link, len: number): [number, number][] { const o: [number, number][] = []; let a = 0; for (let i = 1; i < l.n; i++) if (l.s[i] - l.s[a] >= len || i === l.n - 1) { o.push([a, i]); a = i; } return o; }
export const chunk = (l: Link, a: number, b: number): Local => local(l, a, b, keyAt(l, a + b >> 1));

/** 0–1 的平滑噪声 */
export const nz = (x: number, y: number, s: number): number => .5 + .5 * noise2(x, y, s);
/** 路面半宽。从城里接出来的头九十米由城里那条路的宽度渐变过来 */
export function half(l: Link, s: number): number { const [a, , b] = l.ends, t = l.len - s, d = (c: number) => Math.min(6, c - l.hw); if (l.kind === 'rail') return l.hw; return l.hw + (a && s < 90 ? d(a) * (1 - smooth(0, 90, s)) : b && t < 90 ? d(b) * (1 - smooth(0, 90, t)) : 0); }
/** 损毁程度。城边一公里内有人走，跟城里那条路一样，往外才荒下去 */
export function worn(l: Link, s: number, top = 1): number { const [a, p, b, q] = l.ends, t = l.len - s, k = (c: number) => Math.min(l.ruin, c < .4 ? .12 : c, top); return a && s < 1200 ? mix(k(p), l.ruin, smooth(60, 1200, s)) : b && t < 1200 ? mix(k(q), l.ruin, smooth(60, 1200, t)) : l.ruin; }
/** 路面被泥土和草盖住的程度 0–1：s 里程，u 离中线（向右为正）。地面、贴图、近处的路面都按它来，三者对得上 */
/** 7 号公路：战前就荒了，沙丘比路面高的地方整个埋在底下 */ export const sanded = (l: Link): boolean => l.kind === 'exp' && l.land === 'luoxia';
/** 干旱的程度 0–1：没有草，边坡缓。北边的戈壁，落霞高原上的戈壁 */ export const arid = (l: Link, k: number): number => Math.max(smooth(36, 37.4, l.lat[k]), l.land === 'luoxia' ? smooth(28.6, 30, l.lat[k]) * (1 - smooth(102.2, 103.2, l.lon[k])) : 0);
/** 7 号公路两边的积沙比路面高多少（米）：一道道沙舌斜着压过路面，中间露出路基 */
export function drift(l: Link, s: number, u: number): number { const q = s + u * 1.2, b = nz(q / 71, u / 34, l.seed + 2), a = nz(q / 240, u / 130, l.seed + 1); /* 两边各铺多远，一段一段不一样 */ const far = 17 + 50 * smooth(.32, .68, nz(q / 170, u < 0 ? 3 : 8, l.seed + 4)); return (a * .66 + b * .3 + nz(s / 17, u / 12, l.seed + 3) * .04 - .5) * 15 - .5 - 8 * smooth(far * .45, far, Math.abs(u) + 26 * (b - .5)) - 6 * (1 - smooth(0, 260, s)); }
/** 7 号公路的路面一块二十四米。这一块还在不在 */ export const SLAB = 24, gone = (l: Link, k: number): boolean => hash3(k, 7, l.seed) < .17;
export function buried(l: Link, s: number, u: number): number { const r = worn(l, s, .12); const free = l.ends[0] && s < 420 ? smooth(40, 420, s) : l.ends[2] && l.len - s < 420 ? smooth(40, 420, l.len - s) : 1; if (r < .1 || free <= 0 || l.kind === 'rail') return 0; if (sanded(l)) { const k = seg(l, s), d = l.s[k + 1] - l.s[k]; const dune = Math.max(smooth(-.45, .1, drift(l, s, u)), smooth(-.5, .3, mix(l.dg[k], l.dg[k + 1], d > 0 ? clamp((s - l.s[k]) / d) : 0) + (nz(s / 31, u / 7, l.seed) - .5) * .8)); return dune; } const e = Math.abs(u) / half(l, s), big = nz(s / 210, l.seed, 41), mid = nz(s / 26, u / 9 + l.seed * 3, 42), fine = nz(s / 6.5, u / 4 + l.seed, 43); return clamp(smooth(1.04 - r * .74, 1.26 - r * .74, /* 一块块地盖，中间露着路面，不会几百米连成一条光秃秃的土带 */ big * .46 + mid * .58 + fine * .30 + e * e * .3 - (1 - free) * .9)); }
/** 高速公路中间的隔离带半宽 */ export const MED = 1.3;
