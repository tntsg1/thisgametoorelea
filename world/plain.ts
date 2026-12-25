// 平原的水。海拔几米的平地，侵蚀算不出真实的水网，这里另做：
//   分区 → 在地面上撒点连成三角网（边互不相交）→ 从海、大江、湖往内陆淹没，每个点得到唯一的下游和唯一的水位 → 选出河道 → 画弯、加汊道和牛轭湖。
// 每个点只有一个水位、每条边从高的一端流向低的一端，所以不会断、不会倒流；三角网的边不相交，画弯以后再逐段查一遍，所以不会互相穿过。
import { clamp, G as GN, gnoise3, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { blur, Grid, Mesh, MY } from './kit.ts';
import type { Port } from './cities.ts';
import type { Plain } from './regions.ts';

/** 干流：和 province.ts 的 mains() 一样，水位是水面 */
export interface Main { id: string; p: [number, number][]; lv: number[]; hw: number[]; /** 汊道：从大江分出去又并回来 */ side?: boolean }
export interface Lake { /** 水面海拔 */ lv: number; /** 格数 */ n: number; /** 在平原里，由水网接进接出；不在的是山里的水库 */ plain: boolean; x: number; y: number }
export interface Masks { /** 1 海（含和海连通的江口），2 大江 */ sea: Uint8Array; /** 0 不是湖，否则是湖的编号加一 */ lake: Int16Array; lakes: Lake[]; plain: Uint8Array; /** 离海多少公里 */ far: Float32Array }

/** 折线附近的格子：离水边不超过 rad 米的都回调一次 */
export function along(g: Grid, m: { p: [number, number][]; hw: number[] }, rad: number, f: (c: number, d: number, i: number, t: number) => void): void {
  for (let i = 0; i + 1 < m.p.length; i++) {
    const [ax, ay] = m.p[i], [bx, by] = m.p[i + 1], c = Math.cos((ay + by) / 2 * D2R), ex = (bx - ax) * c * MY, ey = (by - ay) * MY, l2 = Math.max(1, ex * ex + ey * ey), r = rad + Math.max(m.hw[i], m.hw[i + 1]), px = r / (MY * c), py = r / MY, B = g.box;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - px - B.lon0) * g.k)), x1 = Math.min(g.w - 1, Math.ceil((Math.max(ax, bx) + px - B.lon0) * g.k)), y0 = Math.max(0, Math.floor((B.lat1 - Math.max(ay, by) - py) * g.k)), y1 = Math.min(g.h - 1, Math.ceil((B.lat1 - Math.min(ay, by) + py) * g.k));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const qx = (g.lon(x) - ax) * c * MY, qy = (g.lat(y) - ay) * MY, t = clamp((qx * ex + qy * ey) / l2), d = Math.hypot(qx - ex * t, qy - ey * t) - (m.hw[i] + (m.hw[i + 1] - m.hw[i]) * t); if (d <= rad) f(y * g.w + x, d, i, t); }
  }
}
/** 连通块：ok 为真的格子按四邻域分块，each 收到一块的全部格子 */
export function blobs(w: number, h: number, ok: (c: number) => boolean, each: (cells: number[]) => void, same?: (a: number, b: number) => boolean): void {
  const n = w * h, seen = new Uint8Array(n); for (let c0 = 0; c0 < n; c0++) { if (seen[c0] || !ok(c0)) continue; const q = [c0]; seen[c0] = 1; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % w; for (const e of [x ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (e >= 0 && e < n && !seen[e] && ok(e) && (!same || same(c, e))) { seen[e] = 1; q.push(e); } } each(q); }
}
/** 到标记格的距离（格），两遍扫描的近似 */
export function away(w: number, h: number, on: (c: number) => boolean, max = 1e9): Float32Array {
  const d = new Float32Array(w * h); for (let c = 0; c < d.length; c++) d[c] = on(c) ? 0 : max; const q = Math.SQRT2;
  for (let y = 0, c = 0; y < h; y++) for (let x = 0; x < w; x++, c++) { let v = d[c]; if (x) v = Math.min(v, d[c - 1] + 1); if (y) { v = Math.min(v, d[c - w] + 1); if (x) v = Math.min(v, d[c - w - 1] + q); if (x < w - 1) v = Math.min(v, d[c - w + 1] + q); } d[c] = v; }
  for (let y = h - 1, c = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, c--) { let v = d[c]; if (x < w - 1) v = Math.min(v, d[c + 1] + 1); if (y < h - 1) { v = Math.min(v, d[c + w] + 1); if (x < w - 1) v = Math.min(v, d[c + w + 1] + q); if (x) v = Math.min(v, d[c + w - 1] + q); } d[c] = v; } return d;
}

/** 大江的汊道和江心洲：每隔二三十公里从江里分出一条，绕着一片洲再并回来。水位和主江同一处一样 */
export function sideArms(g: Grid, k: Masks, mains: Main[], city: (lon: number, lat: number) => number): Main[] {
  const out: Main[] = []; seed = 977; for (const m of mains) { if (m.id !== 'tianshui' && m.id !== 'huanghe') continue; const S = [0], C = Math.cos(31.5 * D2R) * MY; for (let i = 1; i < m.p.length; i++) S.push(S[i - 1] + Math.hypot((m.p[i][0] - m.p[i - 1][0]) * C, (m.p[i][1] - m.p[i - 1][1]) * MY)); const at = (s: number) => { let i = 0; while (i + 2 < S.length && S[i + 1] < s) i++; const t = clamp((s - S[i]) / (S[i + 1] - S[i] || 1)), a = m.p[i], b = m.p[i + 1], ex = (b[0] - a[0]) * C, ey = (b[1] - a[1]) * MY, l = Math.hypot(ex, ey) || 1; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, nx: -ey / l, ny: ex / l, lv: m.lv[i] + (m.lv[i + 1] - m.lv[i]) * t, hw: m.hw[i] + (m.hw[i + 1] - m.hw[i]) * t }; };
    for (let s = 6000 + rnd() * 9000; s < S[S.length - 1] - 16000;) { const H = at(s).hw, L = H * (8 + 5 * rnd()), w = H * (.3 + .22 * rnd()), off = H * (2.1 + 1.3 * rnd()); let best: Main | undefined; for (const side of rnd() < .5 ? [1, -1] : [-1, 1]) { const o: Main = { id: m.id, side: true, p: [], lv: [], hw: [] }; let ok = true; const ph = rnd() * 9; for (let i = 0; i <= 26; i++) { const t = i / 26, q = at(s + L * t), d = side * off * Math.sin(Math.PI * t) ** .8 * (1 + .16 * Math.sin(t * 9 + ph)), x = q.x + q.nx * d / C, y = q.y + q.ny * d / MY, a = Math.floor((x - g.box.lon0) * g.k), b = Math.floor((g.box.lat1 - y) * g.k); if (a < 2 || b < 2 || a >= g.w - 2 || b >= g.h - 2 || !k.plain[b * g.w + a] || k.sea[b * g.w + a] || k.lake[b * g.w + a] || city(x, y) > 0) { ok = false; break; } o.p.push([x, y]); o.lv.push(q.lv); o.hw.push(w * (.8 + .2 * Math.sin(Math.PI * t))); } if (ok) { best = o; break; } } if (best) out.push(best); s += best ? L + H * (8 + 22 * rnd()) : 2500; } } return out;
}
/** 分区：海、大江、湖、平原。z 是原始高程，会就地改：平原去掉房屋树木带来的毛刺，湖底挖下去 */
export function masks(g: Grid, z: Float32Array, mains: Main[], cfg: Plain, noise: (x: number, y: number, wl: number, k: number) => number): Masks {
  const { w, h, n } = g, sea = new Uint8Array(n), lake = new Int16Array(n), lakes: Lake[] = [], cell = g.dy;
  // 海：从东边界和南北边界的海面出发，沿 0 米以下连成一片
  blobs(w, h, c => z[c] <= -.05, q => { if (q.length > 4e4) for (const c of q) sea[c] = 1; });
  // 近海露出来的沙洲（又小又矮）归到海里，由 coast.ts 当沙洲画
  blobs(w, h, c => !sea[c], q => { if (q.length > 500) return; let m = 0; for (const c of q) m = Math.max(m, z[c]); if (m < 6) for (const c of q) { sea[c] = 1; z[c] = .95; } });
  // 大江：水面接近 0 米的一段，江边真实的水面和汊道都算江；水位高的一段抹平，由河网画
  const big = new Uint8Array(n); for (const m of mains) along(g, m, 5200, (c, d, i, t) => { const lv = m.lv[i] + (m.lv[i + 1] - m.lv[i]) * t; if (!sea[c] && m.id === 'tianshui') { if (lv < .3 && z[c] <= -.05) big[c] = 1; else if (lv >= .3 && !big[c]) big[c] = d < 1500 ? 3 : 4; /* 4：江边，里面的水面碎片是汊道，不当湖 */ } });
  for (let c = 0; c < n; c++) if (big[c] === 1) sea[c] = 2;
  // 湖：成片完全一样高的格子（底图里的水面），和不通海的低于 0 米的洼地
  const flat = (a: number, b: number) => Math.abs(z[a] - z[b]) < .051, core = (c: number) => { const x = c % w; if (!x || x === w - 1 || c < w || c >= n - w) return false; let k = 0; for (const e of [c - 1, c + 1, c - w, c + w, c - w - 1, c - w + 1, c + w - 1, c + w + 1]) if (flat(c, e)) k++; return k >= 7; };
  const tw = cfg.twin, take = (q: number[], lv: number) => { if (lakes.length > 32000) return; let sx = 0, sy = 0, sum = 0; for (const c of q) { lake[c] = lakes.length + 1; sx += c % w; sy += c / w | 0; sum++; } lakes.push({ lv, n: sum, plain: false, x: g.lon(sx / sum), y: g.lat(sy / sum) }); };
  const inTwin = (c: number) => { const lo = g.lon(c % w), la = g.lat(c / w | 0); return !!tw && lo > tw[0] && lo < tw[1] && la > tw[2] && la < tw[3]; };
  const has = new Uint8Array(n); for (let c = 0; c < n; c++) if (!sea[c] && big[c] < 3 && z[c] > .05 && core(c)) has[c] = 1;
  blobs(w, h, c => !sea[c] && big[c] < 3 && z[c] > .05 && (has[c] === 1 || [c - 1, c + 1, c - w, c + w].some(e => has[e] && flat(c, e))), q => { let k = 0; for (const c of q) k += has[c]; if (k < 5) return; const lv = z[q[0]]; if (inTwin(q[0])) { q = q.filter(c => noise(g.lon(c % w), g.lat(c / w | 0), 5200, 5) > .2); if (q.length < 12) return; } take(q, lv); }, flat);
  { const low: number[][] = []; blobs(w, h, c => !sea[c] && !lake[c] && z[c] <= -.05, q => { if (q.length >= 6) low.push(q); }); for (const q of low) { const set = new Set(q), rim: number[] = []; for (const c of q) for (const e of [c - 1, c + 1, c - w, c + w]) if (e >= 0 && e < n && !set.has(e) && !sea[e]) rim.push(z[e]); rim.sort((a, b) => a - b); take(q, clamp((rim[rim.length >> 2] ?? 1) - .4, .35, 1.4)); } }
  // 湖里漏掉的碎格补上：四面都是同一个湖、又不高的小块
  blobs(w, h, c => !lake[c] && !sea[c], q => { if (q.length > 7) return; const c0 = q[0], set = new Set(q); let l = 0, ok = true; for (const c of q) for (const e of [c - 1, c + 1, c - w, c + w]) { if (e < 0 || e >= n || set.has(e)) continue; if (!lake[e] || l && lake[e] !== l) ok = false; l = lake[e]; } if (ok && l && z[c0] < lakes[l - 1].lv + 3.5) for (const c of q) lake[c] = l; });
  // 平原：两三公里内起伏不到两三米，坡度千分之二三以内
  const src = Float32Array.from(z); for (let c = 0; c < n; c++) if (src[c] < 0) src[c] = 0; const m1 = blur(src, w, h, 3), sq = new Float32Array(n); for (let c = 0; c < n; c++) sq[c] = (src[c] - m1[c]) ** 2; const v = blur(sq, w, h, 3), m2 = blur(src, w, h, 6), ok = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const c = y * w + x, s = Math.hypot((m2[c + 1] - m2[c - 1]) / 2 / g.dx[y], (m2[c + w] - m2[c - w]) / 2 / cell); ok[c] = sea[c] || lake[c] || Math.sqrt(v[c]) < 2.6 && s < .0028 && m2[c] < 75 ? 1 : 0; }
  const sm = blur(ok, w, h, 4), plain = new Uint8Array(n); blobs(w, h, c => sm[c] > .55 || !!sea[c] || big[c] > 0 && big[c] < 4 || !!lake[c] && sm[c] > .3, q => { if (q.length * cell * cell * .84e-6 < 260) return; let wet = false; for (const c of q) if (sea[c] || big[c]) { wet = true; break; } if (wet) for (const c of q) plain[c] = 1; });
  if (cfg.isle) { const M = cfg.isle; blobs(w, h, c => !sea[c], q => { if (q.length < M) for (const c of q) plain[c] = 0; }); }
  for (let c = 0; c < n; c++) if (lake[c] && plain[c]) lakes[lake[c] - 1].plain = true; for (let c = 0; c < n; c++) if (lake[c] && lakes[lake[c] - 1].plain) plain[c] = 1;
  const far = away(w, h, c => sea[c] === 1); for (let c = 0; c < n; c++) far[c] *= cell / 1000; void smooth;
  return { sea, lake, lakes, plain, far };
}

/** 河道：和 province.ts 的 Line 相同，多一个种类 */
export interface Chan { lon: number[]; lat: number[]; lv: number[]; hw: number[]; main?: string; /** 牛轭湖：两头都不通 */ still?: boolean; /** 人工开的 */ dug?: boolean; /** 海堤：lv 是堤顶，hw 是堤顶半宽 */ dike?: boolean }
/** 泥质海岸外一两公里的点：fed 表示有河从这里入海，不然是一条潮沟 */
export interface Mouth { lon: number; lat: number; hw: number; fed: boolean }
export interface Source { lon: number; lat: number; /** 上游面积（平方公里） */ km2: number; lv: number; /** 山里来的那条河：末点接到水网上 */ line?: Chan }
const enum K { Land, Sea, Main, Lake, Source, Canal }
interface Net { x: number[]; y: number[]; kind: K[]; /** 湖号、运河号 */ id: number[]; lv: number[]; s: number[]; zone: (Zone | undefined)[] }
type Zone = ReturnType<Plain['zone']>;
let seed = 1; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
/** 有向半宽：上游面积（平方公里）→ 米。和山里的河用同一条公式接上 */
export const wide = (km2: number) => clamp(Math.pow(km2, .5), 5, 300);

/** 平原水网。z 会改：河边的地垫到水面以上、太高的岸削低。返回全部河道，山里来的河的末端也接好 */
export function plainNet(g: Grid, z: Float32Array, k: Masks, mains: Main[], src: Source[], cfg: Plain, city: (lon: number, lat: number) => number, ports: Port[], log: (...a: unknown[]) => void): { chans: Chan[]; mouths: Mouth[] } {
  const { w, h, n } = g, B = g.box, la0 = (B.lat0 + B.lat1) / 2, KX = Math.cos(la0 * D2R) * MY, X = (lon: number) => (lon - B.lon0) * KX, Y = (lat: number) => (lat - B.lat0) * MY, LON = (x: number) => B.lon0 + x / KX, LAT = (y: number) => B.lat0 + y / MY, W = X(B.lon1), HH = Y(B.lat1); seed = 20731;
  const at = (x: number, y: number) => { const a = Math.floor(x / KX * g.k), b = Math.floor((B.lat1 - LAT(y)) * g.k); return a < 0 || b < 0 || a >= w || b >= h ? -1 : b * w + a; };
  const zs = blur(Float32Array.from(z, v => Math.max(0, v)), w, h, 2), inCity = (x: number, y: number) => city(LON(x), LAT(y)) > .03;
  const V: Net = { x: [], y: [], kind: [], id: [], lv: [], s: [], zone: [] };
  // ── 撒点 ──
  const G = 1500, cells = new Map<number, number[]>(), key = (x: number, y: number) => Math.floor(y / G) * 4096 + Math.floor(x / G), put = (x: number, y: number, kind: K, id: number, lv: number, s: number, zone?: Zone) => { const i = V.x.length; V.x.push(x); V.y.push(y); V.kind.push(kind); V.id.push(id); V.lv.push(lv); V.s.push(s); V.zone.push(zone); const q = key(x, y), c = cells.get(q); if (c) c.push(i); else cells.set(q, [i]); return i; };
  const close = (x: number, y: number, r: number): number => { let b = -1, m = r * r; const u = Math.floor(x / G), v = Math.floor(y / G), R = Math.ceil(r / G); for (let j = v - R; j <= v + R; j++) for (let i = u - R; i <= u + R; i++) for (const q of cells.get(j * 4096 + i) ?? []) { const d = (V.x[q] - x) ** 2 + (V.y[q] - y) ** 2; if (d < m) { m = d; b = q; } } return b; };
  /** 离干流水边多远（格），干流附近不撒别的点，三角网的边才不会横穿干流 */
  const nearMain = new Float32Array(n).fill(1e9), whose = new Int16Array(n).fill(-1); mains.forEach((m, mi) => along(g, m, 3000, (c, d) => { if (d < nearMain[c]) { nearMain[c] = d; whose[c] = mi; } }));
  mains.forEach((m, mi) => { let s = 1e9; for (let i = 0; i < m.p.length; i++) { const x = X(m.p[i][0]), y = Y(m.p[i][1]); if (i) s += Math.hypot(x - X(m.p[i - 1][0]), y - Y(m.p[i - 1][1])); if (s < 1700 && i < m.p.length - 1) continue; s = 0; const c = at(x, y); if (c < 0 || m.side && close(x, y, 900) >= 0 || city(LON(x), LAT(y)) > .5) continue; put(x, y, K.Main, mi, m.lv[i], 1700); } });
  const srcAt = src.map(q => { const x = X(q.lon), y = Y(q.lat), o = close(x, y, 900); if (o >= 0) return o; return at(x, y) < 0 ? -1 : put(x, y, K.Source, 0, NaN, 1500, cfg.zone(q.lon, q.lat, zs[at(x, y)], k.far[at(x, y)])); });
  // 城里出来的水道：外端是水网的出口（水往城里流）
  const portEnd: Chan[] = [], lane = new Uint8Array(n); for (const q of ports) { const e = q.p[q.p.length - 1], x = X(e[0]), y = Y(e[1]), c = at(x, y); if (c < 0 || !k.plain[c] || k.sea[c] || nearMain[c] < 900 || close(x, y, 500) >= 0) continue; put(x, y, K.Main, -2 - portEnd.length, q.lv, 1900); along(g, { p: q.p, hw: q.p.map(() => q.hw) }, 260, c => { lane[c] = portEnd.length + 1; }); const p = [...q.p].reverse(); portEnd.push({ lon: p.map(a => a[0]), lat: p.map(a => a[1]), lv: p.map(() => q.lv), hw: p.map(() => q.hw), dug: true }); }
  cfg.canals.forEach(([, , p], ci) => { let last = -1; for (let i = 0; i + 1 < p.length; i++) { const ax = X(p[i][0]), ay = Y(p[i][1]), bx = X(p[i + 1][0]), by = Y(p[i + 1][1]), L = Math.hypot(bx - ax, by - ay), m = Math.max(1, Math.round(L / 1900)); for (let j = i ? 1 : 0; j <= m; j++) { const t = j / m, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, c = at(x, y); if (c < 0 || !k.plain[c] || k.lake[c] || k.sea[c] || nearMain[c] < 700) { last = -1; continue; } if (close(x, y, 700) >= 0) continue; last = put(x, y, K.Canal, ci, NaN, 1900, { s: 1900, loop: .15, bend: 0 }); } } void last; });
  // 海里和湖里的点：离岸一两公里排一圈，河口就落在这里
  const shore = away(w, h, c => !k.sea[c] && !k.lake[c], 99); { const list: number[] = []; for (let c = 0; c < n; c++) if (shore[c] > 1.5 && shore[c] < 5 && (k.sea[c] || lakePlain(k, c))) list.push(c); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    for (const c of list) { const x = X(g.lon(c % w)) + (rnd() - .5) * 200, y = Y(g.lat(c / w | 0)) + (rnd() - .5) * 200, l = k.lake[c]; if (nearMain[c] < 600 || inCity(x, y) || close(x, y, k.sea[c] === 2 ? 2400 : l ? 2300 : 2900) >= 0) continue; put(x, y, l ? K.Lake : k.sea[c] === 2 ? K.Main : K.Sea, l ? l - 1 : -1, l ? k.lakes[l - 1].lv : .05, 2600); }
    // 小湖没有离岸一公里半的地方：放在中间
    const got = new Set(V.id.filter((_, i) => V.kind[i] === K.Lake)), best = new Map<number, number>(); for (let c = 0; c < n; c++) { const l = k.lake[c] - 1; if (l < 0 || got.has(l) || !k.lakes[l].plain) continue; const b = best.get(l); if (b === undefined || shore[c] > shore[b]) best.set(l, c); } for (const [l, c] of best) { const x = X(g.lon(c % w)), y = Y(g.lat(c / w | 0)); if (!inCity(x, y) && nearMain[c] > 600) put(x, y, K.Lake, l, k.lakes[l].lv, 1200); } }
  // 陆地：先排方格区的格点，再在空处随机补
  const land = (x: number, y: number) => { const c = at(x, y); return c >= 0 && k.plain[c] && !k.sea[c] && !k.lake[c] && nearMain[c] > 1100 && !inCity(x, y) ? c : -1; }, zoneAt = (x: number, y: number, c: number) => cfg.zone(LON(x), LAT(y), zs[c], k.far[c]);
  const grids = new Map<Zone, number>(); for (let c = 0; c < n; c += 97) if (k.plain[c] && !k.sea[c]) { const q = zoneAt(X(g.lon(c % w)), Y(g.lat(c / w | 0)), c); if (q.grid) grids.set(q, 1); }
  for (const q of grids.keys()) { const [ang, asp, jit] = q.grid!, ca = Math.cos(ang * D2R), sa = Math.sin(ang * D2R), sx = q.s / Math.sqrt(asp), sy = q.s * Math.sqrt(asp), R = Math.hypot(W, HH); for (let j = Math.floor(-R / sy); j * sy < R; j++) for (let i = Math.floor(-R / sx); i * sx < R; i++) { const u = (i + (rnd() - .5) * 2 * jit) * sx, v = (j + (rnd() - .5) * 2 * jit) * sy, x = u * ca - v * sa, y = u * sa + v * ca, c = land(x, y); if (c < 0 || zoneAt(x, y, c) !== q || close(x, y, q.s * .55) >= 0) continue; put(x, y, K.Land, 0, NaN, q.s, q); } }
  { const st = 900, list: number[] = []; for (let j = 0; j * st < HH; j++) for (let i = 0; i * st < W; i++) list.push(j * 4096 + i); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } for (const q of list) { const x = (q % 4096 + rnd()) * st, y = (Math.floor(q / 4096) + rnd()) * st, c = land(x, y); if (c < 0) continue; const o = zoneAt(x, y, c); if (close(x, y, o.s * (o.grid ? .8 : .84)) >= 0) continue; put(x, y, K.Land, 0, NaN, o.s, o); } }
  const N = V.x.length, mesh = new Mesh(V.x, V.y), E: [number, number][] = [];
  // ── 能走水的边 ──
  const lakeOf = (i: number) => V.kind[i] === K.Lake ? V.id[i] : -1, fixed = (i: number) => V.kind[i] === K.Sea || V.kind[i] === K.Main, back: [number, number, number][] = [];
  for (const [a, b] of mesh.edges()) {
    if (fixed(a) && fixed(b)) continue; const la = lakeOf(a), lb = lakeOf(b); if (la >= 0 && la === lb) { E.push([a, b]); continue; } if (la >= 0 && lb >= 0) continue;
    const L = Math.hypot(V.x[a] - V.x[b], V.y[a] - V.y[b]); if (L > 14000) continue; const za = V.zone[a], zb = V.zone[b];
    if (za?.grid && za === zb && V.kind[a] === K.Land && V.kind[b] === K.Land) { const t = ((Math.atan2(V.y[b] - V.y[a], V.x[b] - V.x[a]) / D2R - za.grid[0]) % 90 + 90) % 90; if (Math.min(t, 90 - t) > 20 + za.grid[2] * 60) continue; } // 圩田和垦区只走横平竖直的沟，不走对角
    const m = Math.ceil(L / 300); let ok = true, wet = 0, top = -1e9; for (let i = 1; i < m && ok; i++) { const t = i / m, x = V.x[a] + (V.x[b] - V.x[a]) * t, y = V.y[a] + (V.y[b] - V.y[a]) * t, c = at(x, y); if (c < 0 || inCity(x, y)) { ok = false; break; } if (!k.plain[c]) top = Math.max(top, zs[c]); const l = k.lake[c] - 1; if (l >= 0 && l !== la && l !== lb && k.lakes[l].n > 14) ok = false; if (k.sea[c] && !fixed(a) && !fixed(b)) wet++;
      if (nearMain[c] < 0 && ![a, b].some(q => V.kind[q] === K.Main && V.id[q] === whose[c]) || lane[c] && ![a, b].some(q => V.id[q] === -1 - lane[c])) ok = false; }
    if (!ok || wet > 2) continue; if (top < 0) E.push([a, b]); else back.push([a, b, top]);
  }
  const adj: number[][] = Array.from({ length: N }, () => []); for (const [a, b] of E) { adj[a].push(b); adj[b].push(a); } /** 要穿过一小段岗地的边：只在没有别的出路时走 */ const over = new Map<number, [number, number][]>(); for (const [a, b, t] of back) for (const [p, q] of [[a, b], [b, a]]) { const o = over.get(p); if (o) o.push([q, t]); else over.set(p, [[q, t]]); } const len = (a: number, b: number) => Math.hypot(V.x[a] - V.x[b], V.y[a] - V.y[b]);
  // ── 地面：每个点附近偏低的高度 ──
  const e = new Float64Array(N); for (let i = 0; i < N; i++) { if (V.kind[i] <= K.Lake && V.kind[i] !== K.Land) { e[i] = V.lv[i]; continue; } const c = at(V.x[i], V.y[i]), r = V.s[i] > 3500 ? 3 : 1, o: number[] = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const q = c + y * w + x; if (q >= 0 && q < n && k.plain[q] && !k.sea[q] && !k.lake[q]) o.push(zs[q]); } o.sort((a, b) => a - b); e[i] = o.length ? o[Math.floor(o.length * .25)] : zs[c]; }
  // ── 从出口往内陆淹没：每个点的下游 ──
  const late: [number, number, number][] = [], rec = new Int32Array(N).fill(-1), rank = new Int32Array(N).fill(-1), key2 = new Float64Array(N), order: number[] = [], seen = new Uint8Array(N), heap = new Heap(), lakeIn = new Map<number, number>(), members = new Map<number, number[]>(); for (let i = 0; i < N; i++) { const l = lakeOf(i); if (l >= 0) { const q = members.get(l); if (q) q.push(i); else members.set(l, [i]); } if (fixed(i)) { seen[i] = 1; key2[i] = V.lv[i]; heap.push(V.lv[i], i); } }
  for (let i; (i = heap.pop()) !== undefined;) {
    rank[i] = order.length; order.push(i); const l = lakeOf(i);
    if (V.kind[i] === K.Land || V.kind[i] === K.Source || V.kind[i] === K.Canal) { let bs = -1, br = rec[i]; for (const j of adj[i]) { if (rank[j] < 0) continue; const s = (key2[i] - key2[j] + (V.kind[j] === K.Canal ? .15 : 0)) / len(i, j) * (.8 + .4 * hash(i, j)); if (s > bs) { bs = s; br = j; } } rec[i] = br; }
    if (l >= 0 && !lakeIn.has(l)) { lakeIn.set(l, i); for (const j of members.get(l)!) if (j !== i) { seen[j] = 1; rec[j] = i; key2[j] = key2[i]; heap.push(key2[i], j); } }
    for (const j of adj[i]) if (!seen[j]) { seen[j] = 1; rec[j] = i; key2[j] = Math.max(key2[i] + len(i, j) * 2e-6, e[j]); heap.push(key2[j], j); }
    for (const [j, t] of over.get(i) ?? []) if (!seen[j] && t < e[j] + 16) late.push([Math.max(t, key2[i]), i, j]);
    if (!heap.size && late.length) { late.sort((a, b) => b[0] - a[0]); while (late.length && !heap.size) { const [t, a, b] = late.pop()!; if (seen[b]) continue; seen[b] = 1; rec[b] = a; key2[b] = Math.max(t, e[b]); heap.push(key2[b], b); } }
  }
  // ── 汇水 ──
  const A = new Float64Array(N); for (let i = 0; i < N; i++) if (V.kind[i] === K.Land) A[i] = (V.s[i] / 1000) ** 2; src.forEach((q, i) => { if (srcAt[i] >= 0) A[srcAt[i]] += q.km2; }); for (let j = order.length - 1; j >= 0; j--) { const i = order[j]; if (rec[i] >= 0) A[rec[i]] += A[i]; }
  { let lost = 0; srcAt.forEach((i, j) => { if (i >= 0 && rank[i] < 0) { lost++; log('  没有出路的山溪', src[j].lon.toFixed(2), src[j].lat.toFixed(2), src[j].km2 | 0); } }); log(`水网 ${N} 点，${E.length} 条可用的边，淹到 ${order.length}，断头的山溪 ${lost}`); }
  // ── 水位：想要的是比地面低一点；先从上游往下取最低，再从下游往上保证不倒流 ──
  const free = (i: number) => !fixed(i) && lakeOf(i) < 0, C = new Float64Array(N), Lv = new Float64Array(N); for (let i = 0; i < N; i++) C[i] = free(i) ? e[i] - (.7 + Math.min(2.4, wide(A[i]) * .02)) : lakeOf(i) >= 0 ? k.lakes[lakeOf(i)].lv : V.lv[i];
  for (let j = order.length - 1; j >= 0; j--) { const i = order[j], r = rec[i]; if (r >= 0 && free(r)) C[r] = Math.min(C[r], C[i]); }
  // 顺着从下游到上游的次序定。湖比自己的出口低时把湖抬上来（底图里的小湖常比河床低几米）
  let up = 0; for (const i of order) { const r = rec[i], l = lakeOf(i); if (fixed(i)) Lv[i] = V.lv[i]; else if (l >= 0) { const L = k.lakes[l]; if (lakeIn.get(l) === i && r >= 0 && Lv[r] > L.lv - .02) { up++; L.lv = Lv[r] + .02; } Lv[i] = L.lv; } else Lv[i] = Math.max(C[i], Lv[r] + len(i, r) * 3e-6); } if (up) log(`  抬高了 ${up} 个比出口低的湖`);
  // ── 画哪些边 ──
  const drawn: number[][] = Array.from({ length: N }, () => []), canalOf = (a: number, b: number) => V.kind[a] === K.Canal && V.kind[b] === K.Canal && V.id[a] === V.id[b] ? V.id[a] : -1, kids: number[][] = Array.from({ length: N }, () => []);
  for (const i of order) if (free(i)) { drawn[i].push(rec[i]); drawn[rec[i]].push(i); kids[rec[i]].push(i); }
  // 主干：每个点往上取汇水最大的一支
  const top = new Int32Array(N).fill(-1); for (let i = 0; i < N; i++) if (free(i)) for (const c of kids[i]) if (top[i] < 0 || A[c] > A[top[i]]) top[i] = c;
  const stems: number[][] = []; for (const i of order) if (free(i) && (!free(rec[i]) || top[rec[i]] !== i)) { const p = [rec[i], i]; for (let c = top[i]; c >= 0; c = top[c]) p.push(c); stems.push(p.reverse()); }
  // 主干上的点往前后两点的中间靠，折线变顺
  const ox = V.x.slice(), oy = V.y.slice(); for (let t = 0; t < 6; t++) for (const p of stems) for (let j = 1; j + 1 < p.length; j++) { const i = p[j]; if (V.kind[i] !== K.Land || V.zone[i]?.grid) continue; const f = .22 + .3 * smooth(30, 900, A[i]), x = V.x[i] + ((V.x[p[j - 1]] + V.x[p[j + 1]]) / 2 - V.x[i]) * f, y = V.y[i] + ((V.y[p[j - 1]] + V.y[p[j + 1]]) / 2 - V.y[i]) * f, d = Math.hypot(x - ox[i], y - oy[i]), m = V.s[i] * .3, q = d > m ? m / d : 1; V.x[i] = ox[i] + (x - ox[i]) * q; V.y[i] = oy[i] + (y - oy[i]) * q; }
  // 连通的汊道、横港：和已有的河夹角太小的不要
  const ang = (a: number, b: number) => Math.atan2(V.y[b] - V.y[a], V.x[b] - V.x[a]), clash = (a: number, b: number) => drawn[a].some(c => { const d = Math.abs(ang(a, b) - ang(a, c)); return Math.min(d, 2 * Math.PI - d) < .72; }), links: [number, number, number][] = [];
  for (const [a, b] of E) { if (rec[a] === b || rec[b] === a || rank[a] < 0 || rank[b] < 0) continue; if (lakeOf(a) >= 0 && lakeOf(a) === lakeOf(b)) continue; const cn = canalOf(a, b), za = V.zone[a] ?? V.zone[b]; if (!za) continue; const p = !free(a) || !free(b) ? .3 : za.loop; if (cn < 0 && (hash(b, a) > p || clash(a, b) || clash(b, a) || len(a, b) > za.s * 2.1)) continue; links.push([a, b, cn]); drawn[a].push(b); drawn[b].push(a); }
  // ── 画弯 ──
  const chans: { v: number[]; damp: Float64Array; c: Chan; hw: number[]; dug: boolean; bend: number; ph: number }[] = [], hwOf = (a: number, b: number) => { const cn = canalOf(a, b); return cn >= 0 ? cfg.canals[cn][1] : 0; };
  for (const p of stems) { const hw = p.map((i, j) => { const q = free(i) ? i : p[j - 1], z = V.zone[i] ?? V.zone[q]; let v = Math.max(z?.grid ? 7 : 4.5, wide(A[q]) * (z && !z.grid && z.bend < .5 ? .9 : 1)); if (j) v = Math.max(v, hwOf(p[j - 1], i)); if (j + 1 < p.length) v = Math.max(v, hwOf(i, p[j + 1])); return v; }); const zz = p.map(i => V.zone[i]).filter(Boolean) as Zone[], bend = zz.reduce((a, q) => a + q.bend, 0) / Math.max(1, zz.length); chans.push({ v: p, damp: new Float64Array(p.length).fill(1), c: { lon: [], lat: [], lv: [], hw: [] }, hw, dug: zz.filter(q => q.grid).length * 2 > zz.length || canalOf(p[0], p[1]) >= 0, bend, ph: rnd() * 99 }); }
  for (const [a, b, cn] of links) { const p = Lv[a] >= Lv[b] ? [a, b] : [b, a], z = V.zone[a] ?? V.zone[b], v = cn >= 0 ? cfg.canals[cn][1] : 5.5 + rnd() ** 2 * 9; chans.push({ v: p, damp: new Float64Array(2).fill(1), c: { lon: [], lat: [], lv: [], hw: [] }, hw: [v, v], dug: !cfg.wild, bend: cn >= 0 ? 0 : (z?.bend ?? 0) * (cfg.wild ? 1 : .12), ph: rnd() * 99 }); }
  const joint = new Uint8Array(N); for (let i = 0; i < N; i++) if (drawn[i].length > 2) joint[i] = 1;
  const trace = (q: typeof chans[0]) => { const { v, damp, hw } = q, P = v.map(i => [V.x[i], V.y[i]]), m = P.length, xs: number[] = [], ys: number[] = [], lv: number[] = [], ww: number[] = []; let S = 0; const lead = (i: number) => i < 0 ? [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]] : i >= m ? [2 * P[m - 1][0] - P[m - 2][0], 2 * P[m - 1][1] - P[m - 2][1]] : P[i];
    for (let i = 0; i + 1 < m; i++) { const a = lead(i - 1), b = P[i], c = P[i + 1], d = lead(i + 2), L = Math.hypot(c[0] - b[0], c[1] - b[1]), za = V.zone[v[i]], zb = V.zone[v[i + 1]], straight = za?.grid && zb?.grid || canalOf(v[i], v[i + 1]) >= 0, BF = cfg.wild ? .85 : .3 /* 没人管过的沼泽里，小潮沟弯得一样厉害 */, bend = q.bend * damp[i] * (BF + (1 - BF) * smooth(5, 15, (hw[i] + hw[i + 1]) / 2)), H = (hw[i] + hw[i + 1]) / 2, lam = clamp(H * 21, cfg.wild ? 950 : 1500, 8200), ds = bend > .3 ? clamp(lam / 8, cfg.wild ? 130 : 170, 420) : bend > .08 ? 380 : straight ? 1e9 : 560, k2 = Math.max(1, Math.min(60, Math.round(L / ds)));
      // 切线按弦长分配，长短相间的边不会打圈
      const t0 = Math.hypot(b[0] - a[0], b[1] - a[1]) || L, t2 = Math.hypot(d[0] - c[0], d[1] - c[1]) || L, soft = straight ? 0 : damp[i], tan = (u: number[], p: number[], r: number[], A0: number, A1: number, j: number) => ((p[j] - u[j]) / A0 * A1 + (r[j] - p[j]) / A1 * A0) / (A0 + A1) * L, T0 = [tan(a, b, c, t0, L, 0), tan(a, b, c, t0, L, 1)], T1 = [tan(b, c, d, L, t2, 0), tan(b, c, d, L, t2, 1)]; for (const j of [0, 1]) { const ch = c[j] - b[j]; T0[j] = ch + (T0[j] - ch) * soft; T1[j] = ch + (T1[j] - ch) * soft; }
      const amp = bend > 0 ? Math.min(lam * .27, Math.min(V.s[v[i]], V.s[v[i + 1]], L) * .17) * bend : 0;
      for (let j = i ? 1 : 0; j <= k2; j++) { const t = j / k2, u = t * t, h0 = 2 * u * t - 3 * u + 1, h1 = u * t - 2 * u + t, h2 = -2 * u * t + 3 * u, h3 = u * t - u; let x = b[0] * h0 + T0[0] * h1 + c[0] * h2 + T1[0] * h3, y = b[1] * h0 + T0[1] * h1 + c[1] * h2 + T1[1] * h3;
        if (amp > 8 && j && j < k2) { const g1 = 6 * u - 6 * t, tx = b[0] * g1 + T0[0] * (3 * u - 4 * t + 1) - c[0] * g1 + T1[0] * (3 * u - 2 * t), ty = b[1] * g1 + T0[1] * (3 * u - 4 * t + 1) - c[1] * g1 + T1[1] * (3 * u - 2 * t), l = Math.hypot(tx, ty) || 1, s = S + L * t, ends = (joint[v[i]] || !i ? smooth(0, Math.min(.45, lam * .3 / L), t) : 1) * (joint[v[i + 1]] || i + 2 === m ? smooth(0, Math.min(.45, lam * .3 / L), 1 - t) : 1), f = 6.2832 * s / lam + 3.4 * nz(s / (lam * 2.3), q.ph), o = amp * ends * (Math.sin(f) * clamp(.62 + 1.5 * nz(s / (lam * 1.7), q.ph + 40), .08, 1.25) + .8 * nz(s / (lam * .6), q.ph + 80)), fw = -lam * .055 * bend * ends * Math.sin(2 * f); x += -ty / l * o + tx / l * fw; y += tx / l * o + ty / l * fw; }
        xs.push(x); ys.push(y); const lA = Lv[v[i]], lB = Lv[v[i + 1]]; lv.push(lA + (lB - lA) * t); ww.push(hw[i] + (hw[i + 1] - hw[i]) * t); } S += L; }
    q.c.lon = xs.map(LON); q.c.lat = ys.map(LAT); q.c.lv = lv; q.c.hw = ww; q.c.dug = q.dug; return [xs, ys] as const; };
  // 逐段查交叉：碰上的边把弯收直，再查，直到没有
  const seg: number[][] = []; for (const q of chans) { q.c.lon.length = 0; trace(q); }
  let left = 0; for (let round = 0; round < 9; round++) { const hit = crossings(chans.map(q => ({ x: q.c.lon.map(X), y: q.c.lat.map(Y), hw: q.c.hw }))); left = hit.length; if (round < 1 || !left) log(`  第 ${round + 1} 遍查交叉：${left} 处`); if (!left) break; const dirty = new Set<number>(); for (const [a, i, b, j] of hit) for (const [c, s] of [[a, i], [b, j]]) { const q = chans[c], u = locate(q, s, X, Y, V); for (const f of [u - 1, u, u + 1]) if (f >= 0 && f < q.damp.length) q.damp[f] = round > 3 ? 0 : q.damp[f] * .35; dirty.add(c); } for (const c of dirty) trace(chans[c]); } void seg;
  if (left) { // 收直了还碰上的：多半是主干挪了点。横港直接不要，主干上的点放回原处
    for (let round = 0; round < 6; round++) { const hit = crossings(chans.map(q => ({ x: q.c.lon.map(X), y: q.c.lat.map(Y), hw: q.c.hw }))); if (!hit.length) { left = 0; break; } const gone = new Set<number>(), back = new Set<number>(); for (const [a, i, b, j] of hit) { const link = [a, b].find(c => c >= stems.length); if (link !== undefined) gone.add(link); else for (const [c, s] of [[a, i], [b, j]]) { const q = chans[c], u = locate(q, s, X, Y, V); for (const f of [u, u + 1]) if (q.v[f] !== undefined) back.add(q.v[f]); } } for (const i of back) { V.x[i] = ox[i]; V.y[i] = oy[i]; } for (const c of gone) { chans[c].c = { lon: [], lat: [], lv: [], hw: [] }; } chans.forEach((q, c) => { if (!gone.has(c) && q.c.lon.length && q.v.some(i => back.has(i))) { q.damp.fill(0); trace(q); } }); left = hit.length; } log('  最后还剩交叉', left); }
  // 源头收窄；山里来的河末端接到水网的点上
  src.forEach((q, i) => { const v = srcAt[i], L = q.line; if (!L) return; if (v < 0 || rank[v] < 0) { let d = 9000, p: [number, number] | undefined, lv = 0; for (const m of mains) m.p.forEach((a, j) => { const e = Math.hypot(X(a[0]) - X(q.lon), Y(a[1]) - Y(q.lat)); if (e < d) { d = e; p = a; lv = m.lv[j]; } }); if (p) { L.lon.push(p[0]); L.lat.push(p[1]); L.lv.push(lv); L.hw.push(L.hw[L.hw.length - 1]); for (let j = L.lv.length - 2; j >= 0; j--) L.lv[j] = Math.max(L.lv[j], L.lv[j + 1]); } return; } const m = L.lon.length - 1; L.lon.push(LON(V.x[v])); L.lat.push(LAT(V.y[v])); L.hw.push(L.hw[m]); const end = Lv[v]; for (let j = m, k = 0; j >= 0 && k < 14; j--, k++) L.lv[j] = Math.max(end, Math.min(L.lv[j], end + (m - j + 1) * 2.4)); L.lv.push(end); for (let j = L.lv.length - 2; j >= 0; j--) L.lv[j] = Math.max(L.lv[j], L.lv[j + 1]); });
  const out: Chan[] = [...portEnd]; for (const q of chans) { if (q.c.lon.length < 2) continue; const c = q.c, a = q.v[0]; if (V.kind[a] === K.Land && kids[a].length === 0 && drawn[a].length < 2) { let s = 0; for (let j = 0; j < c.hw.length; j++) { if (j) s += Math.hypot(X(c.lon[j]) - X(c.lon[j - 1]), Y(c.lat[j]) - Y(c.lat[j - 1])); c.hw[j] *= .35 + .65 * smooth(0, 1300, s); } } out.push(c); }
  // 牛轭湖：大一些的自然河旁边，老河湾截断以后留下的弯月形水面，两头不通
  { const S = 160, busy = new Set<number>(), mark = (c: Chan, m: number) => { for (let j = 1; j < c.lon.length; j++) { const ax = X(c.lon[j - 1]), ay = Y(c.lat[j - 1]), bx = X(c.lon[j]), by = Y(c.lat[j]), t = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / S * 1.4)), r = Math.ceil((c.hw[j] + m) / S); for (let i = 0; i <= t; i++) { const u = Math.floor((ax + (bx - ax) * i / t) / S), v = Math.floor((ay + (by - ay) * i / t) / S); for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) busy.add((v + q) * 16384 + u + p); } } }; for (const c of [...out, ...src.flatMap(q => q.line ? [q.line] : [])]) mark(c, 60); let made = 0;
    for (const q of chans) { if (q.dug || q.bend < .4 || q.c.lon.length < 4) continue; const c = q.c, x = c.lon.map(X), y = c.lat.map(Y); let next = 3000 + rnd() * 9000, s = 0; for (let j = 1; j + 1 < x.length; j++) { s += Math.hypot(x[j] - x[j - 1], y[j] - y[j - 1]); if (s < next || c.hw[j] < 11) continue; next = s + 3500 + rnd() * 9000; const H = c.hw[j], r = clamp(H * 21, 1500, 8200) * (.1 + .09 * rnd()), side = rnd() < .5 ? -1 : 1, tx = x[j + 1] - x[j - 1], ty = y[j + 1] - y[j - 1], l = Math.hypot(tx, ty) || 1, nx = -ty / l * side, ny = tx / l * side, cx = x[j] + nx * (H * 1.8 + 90 + r * 1.15), cy = y[j] + ny * (H * 1.8 + 90 + r * 1.15), a0 = Math.atan2(-ny, -nx), open = .55 + rnd() * .5, w0 = H * (.55 + .3 * rnd()), o: Chan = { lon: [], lat: [], lv: [], hw: [], still: true }, M = 15, sq = .72 + .35 * rnd(); let ok = w0 < r * .5;
        for (let i = 0; i <= M && ok; i++) { const t = i / M, a = a0 + open + (6.2832 - 2 * open) * t, k2 = 1 + .12 * Math.sin(a * 3 + q.ph), u = Math.cos(a - a0) * r * 1.15 * k2, v = Math.sin(a - a0) * r * sq * k2, px = cx + Math.cos(a0) * u - Math.sin(a0) * v, py = cy + Math.sin(a0) * u + Math.cos(a0) * v, d = at(px, py); if (d < 0 || !k.plain[d] || k.sea[d] || k.lake[d] || inCity(px, py) || nearMain[d] < 500 || busy.has(Math.floor(py / S) * 16384 + Math.floor(px / S))) ok = false; o.lon.push(LON(px)); o.lat.push(LAT(py)); o.lv.push(c.lv[j] + .1); o.hw.push(w0 * (.35 + .65 * Math.min(1, 3.2 * Math.min(t, 1 - t)))); }
        if (ok) { out.push(o); mark(o, 60); made++; } } } log(`  牛轭湖 ${made} 处`); }
  const km = out.reduce((a, c) => { for (let j = 1; j < c.lon.length; j++) a += Math.hypot(X(c.lon[j]) - X(c.lon[j - 1]), Y(c.lat[j]) - Y(c.lat[j - 1])); return a; }, 0) / 1000; log(`平原河道 ${out.length} 条，点 ${out.reduce((a, c) => a + c.lon.length, 0)}，长 ${km | 0} 公里`);
  const mouths: Mouth[] = []; for (let i = 0; i < N; i++) if (V.kind[i] === K.Sea) { let hw = 0; for (const q of chans) if (q.c.lon.length && q.v.at(-1) === i) hw = Math.max(hw, q.c.hw.at(-1)!); mouths.push({ lon: LON(V.x[i]), lat: LAT(V.y[i]), hw: hw || 9 + rnd() * 16, fed: hw > 0 }); }
  return { chans: out, mouths };
}
/** 真的互相穿过的地方：交点离两条线的端点都不止一个河宽（汇口处的重叠不算）。[线, 段, 位置, 线, 段, 位置] */
export function piercing(L: { x: number[]; y: number[]; hw: number[] }[], slack = 40): [number, number, number, number, number, number][] {
  const o: [number, number, number, number, number, number][] = []; for (const [a, i, b, j] of crossings(L)) { const A = L[a], B = L[b], ax = A.x[i], ay = A.y[i], ex = A.x[i + 1] - ax, ey = A.y[i + 1] - ay, fx = B.x[j + 1] - B.x[j], fy = B.y[j + 1] - B.y[j], D = ex * fy - ey * fx, t = ((B.x[j] - ax) * fy - (B.y[j] - ay) * fx) / D, px = ax + ex * t, py = ay + ey * t, u = ((px - B.x[j]) * fx + (py - B.y[j]) * fy) / (fx * fx + fy * fy || 1), end = (q: { x: number[]; y: number[] }, r: number) => Math.min(Math.hypot(px - q.x[0], py - q.y[0]), Math.hypot(px - q.x[q.x.length - 1], py - q.y[q.y.length - 1])) - r; if (Math.min(end(A, B.hw[j]), end(B, A.hw[i])) > slack) o.push([a, i, t, b, j, u]); } return o;
}
/** 收尾：还互相穿过的地方改成汇口。细的一条在交点断开，上半截汇进去，下半截从这里分出来（或者倒过来流进去），水位跟着改 */
export function untangle(lines: Chan[], cosM: number, log: (...a: unknown[]) => void): void {
  let n = 0, left = 0; for (let round = 0; round < 8; round++) { const L = lines.map(l => l.dike ? { x: [], y: [], hw: [] } : { x: l.lon.map(v => v * cosM * MY), y: l.lat.map(v => v * MY), hw: l.hw }), hit = piercing(L); left = hit.length; if (!left) break; const used = new Set<number>(); for (const [a, i, t, b, j, u] of hit) { const s = lines[a].main || !lines[b].main && lines[a].hw[i] > lines[b].hw[j] ? [b, j, u, a, i, t] : [a, i, t, b, j, u], S = lines[s[0]], O = lines[s[3]]; if (S.main || used.has(s[0]) || used.has(s[3])) continue; used.add(s[0]); n++; const k = s[1], f = s[2], at = (q: number[]) => q[k] + (q[k + 1] - q[k]) * f, o = O.lv[s[4]] + (O.lv[s[4] + 1] - O.lv[s[4]]) * s[5], X = at(S.lon), Y = at(S.lat), hw = at(S.hw), end = S.lv[S.lv.length - 1];
      const D: Chan = { ...S, lon: [X, ...S.lon.slice(k + 1)], lat: [Y, ...S.lat.slice(k + 1)], lv: [o, ...S.lv.slice(k + 1)], hw: [hw, ...S.hw.slice(k + 1)] }; if (o >= end) for (let q = 1; q < D.lv.length; q++) D.lv[q] = Math.min(D.lv[q], o); else { const m = D.lv.length - 1; for (const q of [D.lon, D.lat, D.hw]) q.reverse(); D.lv = D.lv.map((_, q) => end + (o - end) * q / m); }
      for (const q of [S.lon, S.lat, S.lv, S.hw]) q.length = k + 1; S.lon.push(X); S.lat.push(Y); S.hw.push(hw); S.lv = S.lv.map(v => Math.max(v, o)); S.lv.push(o); lines.push(D); } }
  log(`互相穿过的地方改成汇口 ${n} 处，还剩 ${left}`);
}
/** 收尾：一条河的末端不能比它接到的河低。低了就把末端和上游垫到一样高，一轮轮传上去 */
export function settle(lines: Chan[], cosM: number, log: (...a: unknown[]) => void): void {
  const S = 400, grid = new Map<number, [number, number][]>(), key = (x: number, y: number) => Math.floor(y / S) * 65536 + Math.floor(x / S), L = lines.map(l => ({ x: l.lon.map(v => v * cosM * MY), y: l.lat.map(v => v * MY) }));
  L.forEach((l, a) => { if (lines[a].still || lines[a].dike) return; for (let i = 0; i + 1 < l.x.length; i++) { const m = Math.ceil(Math.hypot(l.x[i + 1] - l.x[i], l.y[i + 1] - l.y[i]) / S * 2) + 1, seen = new Set<number>(); for (let j = 0; j <= m; j++) { const k = key(l.x[i] + (l.x[i + 1] - l.x[i]) * j / m, l.y[i] + (l.y[i + 1] - l.y[i]) * j / m); if (seen.has(k)) continue; seen.add(k); const c = grid.get(k); if (c) c.push([a, i]); else grid.set(k, [[a, i]]); } } });
  const join: [number, number, number, number][] = []; L.forEach((l, a) => { if (lines[a].still || lines[a].dike || lines[a].main) return; const e = l.x.length - 1, x = l.x[e], y = l.y[e]; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) for (const [b, j] of grid.get(key(x + u * S, y + v * S)) ?? []) { if (b === a) continue; const o = L[b], ex = o.x[j + 1] - o.x[j], ey = o.y[j + 1] - o.y[j], t = clamp(((x - o.x[j]) * ex + (y - o.y[j]) * ey) / (ex * ex + ey * ey || 1)); if (Math.hypot(x - o.x[j] - ex * t, y - o.y[j] - ey * t) < lines[b].hw[j] + 25) join.push([a, b, j, t]); } });
  let n = 0, round = 0; for (; round < 40; round++) { let any = false; for (const [a, b, j, t] of join) { const A = lines[a], B = lines[b]; const lv = B.lv[j] + (B.lv[j + 1] - B.lv[j]) * t; if (A.lv[A.lv.length - 1] >= lv - .005) continue; any = true; n++; for (let i = A.lv.length - 1; i >= 0 && A.lv[i] < lv; i--) A.lv[i] = lv; } if (!any) break; }
  log(`末端比下游低的垫高 ${n} 次，${round} 轮`);
}
const nz = (a: number, b: number) => { gnoise3(a, b, 7.7); return GN.v; };
const lakePlain = (k: Masks, c: number) => k.lake[c] > 0 && k.lakes[k.lake[c] - 1].plain;
const hash = (a: number, b: number) => { let x = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); x = Math.imul(x ^ x >>> 13, 1274126177); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
/** 折线上第 s 段落在哪条网边上 */
function locate(q: { v: number[]; c: Chan }, s: number, X: (l: number) => number, Y: (l: number) => number, V: Net): number { const x = X(q.c.lon[s]), y = Y(q.c.lat[s]); let b = 0, m = 1e99; for (let i = 0; i + 1 < q.v.length; i++) { const a = q.v[i], c = q.v[i + 1], ex = V.x[c] - V.x[a], ey = V.y[c] - V.y[a], t = clamp(((x - V.x[a]) * ex + (y - V.y[a]) * ey) / (ex * ex + ey * ey || 1)), d = Math.hypot(x - V.x[a] - ex * t, y - V.y[a] - ey * t); if (d < m) { m = d; b = i; } } return b; }
/** 找互相穿过的线段：[线, 段, 线, 段]。共用端点的不算 */
export function crossings(L: { x: number[]; y: number[]; hw: number[] }[]): [number, number, number, number][] {
  const G = 600, cell = new Map<number, number[]>(), sl: number[] = [], si: number[] = [], out: [number, number, number, number][] = [];
  L.forEach((q, l) => { for (let i = 0; i + 1 < q.x.length; i++) { const a = q.x[i], b = q.x[i + 1], c = q.y[i], d = q.y[i + 1], me = sl.length; sl.push(l); si.push(i); const m = Math.max(1, Math.ceil(Math.hypot(b - a, d - c) / G * 1.5)), done = new Set<number>(); for (let k = 0; k <= m; k++) { const t = k / m, u = Math.floor((a + (b - a) * t) / G), v = Math.floor((c + (d - c) * t) / G); for (const [e, f] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) { const h = (v + f) * 8192 + u + e; if (done.has(h)) continue; done.add(h); const o = cell.get(h); if (o) { for (const s of o) if (sl[s] !== l || si[s] < i - 1) if (cut(L[sl[s]], si[s], q, i)) out.push([sl[s], si[s], l, i]); o.push(me); } else cell.set(h, [me]); } } } });
  const seen = new Set<string>(); return out.filter(q => { const k = q.join(); if (seen.has(k)) return false; seen.add(k); return true; });
}
function cut(p: { x: number[]; y: number[] }, i: number, q: { x: number[]; y: number[] }, j: number): boolean { const ax = p.x[i], ay = p.y[i], bx = p.x[i + 1], by = p.y[i + 1], cx = q.x[j], cy = q.y[j], dx = q.x[j + 1], dy = q.y[j + 1], s = (a: number, b: number, c: number, d: number, x: number, y: number) => (c - a) * (y - b) - (d - b) * (x - a), e = 1e-6, L = Math.hypot(bx - ax, by - ay) * Math.hypot(dx - cx, dy - cy) || 1; const a = s(cx, cy, dx, dy, ax, ay) / L, b = s(cx, cy, dx, dy, bx, by) / L, c = s(ax, ay, bx, by, cx, cy) / L, d = s(ax, ay, bx, by, dx, dy) / L; return (a > e && b < -e || a < -e && b > e) && (c > e && d < -e || c < -e && d > e); }
class Heap { get size() { return this.k.length; } private k: number[] = []; private v: number[] = [];
  push(k: number, v: number) { const { k: K, v: V } = this; let i = K.length; K.push(k); V.push(v); while (i) { const p = i - 1 >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop(): number | undefined { const { k: K, v: V } = this; if (!K.length) return; const r = V[0], k = K.pop()!, v = V.pop()!, n = K.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; }
}
