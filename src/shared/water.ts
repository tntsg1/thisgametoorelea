// 内陆水位和河道。海平面以下不一定是海：盆地是陆地，里海、死海和大湖各有自己的水面。河道取自 world/rivers.json。
// 主线程算好每个河段的水位，再整份发给 Worker；两边用同一份数据，所以地块、地面查询和镜头碰撞一致。
import { canyon } from './gorge.ts';
import { D2R, R } from './geo.ts';

/**
 * 水面不在 0 米的地方：[西, 东, 南, 北, 水面海拔]，靠前的优先。DRY 表示低于海平面但没有水。底图在大湖处存的是湖底高程，所以大湖也要登记水面。
 * 来源是 world/draw.py 的 LOW；那里的死亡谷和死海方框碰到了真正的海，这里拆细，并补上底图里另外几处。
 */
export const DRY = -1e5; /** 干流的漫滩宽，支流按河宽算 */ export const MAIN_WF = 420; /** 峡谷里没有漫滩，水边就是山 */ const GORGE_WF = 26;
export const LOWLAND: readonly (readonly [number, number, number, number, number, string])[] = [
  [87, 92, 41.6, 43.8, DRY, '吐鲁番'], [24.8, 30, 28, 30.8, DRY, '盖塔拉'], [30, 31.1, 29, 29.7, DRY, '法尤姆'], [20.2, 22.5, 29.2, 30.6, DRY, '锡尔特'], [4, 9.3, 32.8, 35, DRY, '杰里德'],
  [35.2, 35.9, 30.2, 32.95, -390, '死海'], [35, 35.2, 30.2, 31.4, DRY, '死海南'], [40, 40.8, 12.8, 14.75, DRY, '阿法尔'], [40.8, 41.2, 12.8, 14.2, DRY, '阿法尔东'],
  [136, 141, -32, -26.5, DRY, '艾尔湖'], [-117.4, -116.2, 35.4, 36.8, DRY, '死亡谷'], [-116.5, -115, 32.3, 34, DRY, '索尔顿'], [-66.2, -64.6, -40.6, -39.8, DRY, '瓜利乔'],
  [53.4, 55.5, 42.4, 43.8, DRY, '卡拉吉耶'], [45, 56, 36, 50, -28, '里海'], [43.5, 45, 44, 50, DRY, '里海西'],
  [103.4, 110.2, 51.3, 56, 456, '贝加尔'], [-80, -76, 43.1, 44.4, 75, '安大略'], [-83.6, -78.7, 41.3, 42.95, 174, '伊利'], [-92.4, -84.4, 46.4, 49.1, 183, '苏必利尔'], [-88.2, -80, 41.5, 46.4, 176, '密歇根和休伦'],
];
/** 一地的基准水面：开阔海洋为 0，低地为各自的湖面，干盆地为 DRY */
export function seaLevel(lon: number, lat: number): number { for (const b of LOWLAND) if (lon > b[0] && lon < b[1] && lat > b[2] && lat < b[3]) return b[4]; return 0; }

export interface RiverSrc { id: string; width: number; pts: [number, number][]; /** 逐点指定水位（米），null 处照地形算。底图分辨率不够、峡谷被填平的河段用 */ lv?: (number | null)[]; /** 从头到尾一样宽：从别的河分出来的汊流 */ even?: boolean }
/** 省级精细河网（world/province.ts 写的 STR1）：box 为 [西, 东, 南, 北]；len 是每条河的点数；ll 是经纬度，lv 水位，hw 半宽 */
export interface Streams { box: [number, number, number, number]; len: number[]; main: { id: string; line: number }[]; lon: Float32Array; lat: Float32Array; lv: Float32Array; hw: Float32Array; /** 海堤：lv 是堤顶海拔，hw 是堤顶半宽 */ dikes?: Streams; /** 沟渠多的省：窄河的转角少取几个点 */ lean?: boolean }
export async function decodeStreams(buf: ArrayBuffer): Promise<Streams> {
  const n = new DataView(buf).getUint32(4, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), N: number = m.n, b = new Uint8Array(await new Response(new Blob([new Uint8Array(buf, 8 + n)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const col = (k: number, a: number, s: number) => { const o = new Float32Array(N); for (let i = 0, v = 0; i < N; i++) { const j = k * N + i; v = v + (b[j] | b[j + N * 4] << 8) & 0xffff; o[i] = a + v * s; } return o; }, [w, e, so, no] = m.box;
  const a: Streams = { box: m.box, len: m.len, main: m.main, lon: col(0, w, (e - w) / 65535), lat: col(1, so, (no - so) / 65535), lv: col(2, -100, m.lq ?? .1), hw: col(3, 0, .1) }, k = m.dikes ?? 0; if (!k) return a; /* 海堤排在最后几条 */
  const len = a.len.slice(-k), M = N - len.reduce((s, v) => s + v, 0), part = (s: number, e: number, len: number[], main: Streams['main']): Streams => ({ box: a.box, len, main, lon: a.lon.slice(s, e), lat: a.lat.slice(s, e), lv: a.lv.slice(s, e), hw: a.hw.slice(s, e) }); return { ...part(0, M, a.len.slice(0, -k), a.main), dikes: part(M, N, len, []), lean: true };
}
/** 平滑后的河道，每点 ST 个数：x、y、z（米，地球半径上）、水位、半宽、沿河距离、河漫滩宽；off 是每条河的起点序号。fine 之后的河来自精细河网，用细格子登记（CSR） */
export interface RiverData { p: Float32Array; off: Int32Array; fine: number; grid?: { lon0: number; lat0: number; w: number; h: number; start: Int32Array; list: Int32Array }; /** 这个省的海堤，格式相同 */ dikes?: RiverData }
/** RiverData.p 每点的个数 */ export const ST = 7;
const hwAt = (a: number[], t: number) => { const k = Math.max(0, Math.min(1, t)) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(k)); return a[i] + (a[i + 1] - a[i]) * (k - i); };
/** 半宽（米）：t 是沿河的位置 0–1。天水另定：西洲附近主河道至少 1.5 公里宽，比支流宽（405、415） */
export const halfOf = (r: { id: string; width: number; even?: boolean; /** 直接给定的半宽；数组是从头到尾均匀取的几个数，中间内插 */ hw?: number | number[] }, t: number): number => Array.isArray(r.hw) ? hwAt(r.hw, t) : r.hw ? r.hw : r.id === 'tianshui' ? 780 + 320 * Math.min(1, t * 1.6) : HALF[Math.max(1, Math.min(4, r.width))] * (r.even ? 1 : .28 + .72 * Math.min(1, t * 2.2));
const HALF = [0, 90, 170, 320, 560], CELL = 10, PAD = .034, FC = 40; // 半宽（米）按 1–4 级；格子 0.1°；登记时外扩约 3.8 公里；精细河网每度 40 格
const dirOf = (lon: number, lat: number, o: Float64Array, i: number) => { const a = lon * D2R, b = lat * D2R, c = Math.cos(b); o[i] = Math.sin(a) * c * R; o[i + 1] = Math.sin(b) * R; o[i + 2] = Math.cos(a) * c * R; };
/** 精细河道影响两岸的最远距离（离水边，米） */
/** 漫滩外缘到山坡完全不受河影响的距离 */ export const bankW = (hw: number) => 560 + hw * 1.5;
export const reach = (hw: number, wf: number) => wf + bankW(hw);

/** 把折线的转角磨圆。数据里点距几百米，点与点之间走直线，几十米宽的河一个折点转四五十度，看上去就是尖角。圆弧半径约为半宽的五倍，切掉的一段最多占相邻两段的四成；水位、宽度沿弧线内插，不会升高 */
export function roundBends(st: Streams): Streams {
  const o: number[][] = [[], [], [], []], len: number[] = [], F = [st.lon, st.lat, st.lv, st.hw]; let p = 0;
  for (const n of st.len) { const from = o[0].length; for (let i = p; i < p + n; i++) { const keep = () => F.forEach((f, k) => o[k].push(f[i])); if (i === p || i === p + n - 1 || st.hw[i] < 6) { keep(); continue; }
      const k = Math.cos(st.lat[i] * D2R), D = D2R * R, ax = (st.lon[i] - st.lon[i - 1]) * k * D, ay = (st.lat[i] - st.lat[i - 1]) * D, bx = (st.lon[i + 1] - st.lon[i]) * k * D, by = (st.lat[i + 1] - st.lat[i]) * D, A = Math.hypot(ax, ay), B = Math.hypot(bx, by); if (A < 1 || B < 1) { keep(); continue; }
      const t = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / A / B))); const fine = st.lean && st.hw[i] < 16 ? .5 : .24; if (t < fine) { keep(); continue; } const c = Math.min(5 * st.hw[i] * Math.tan(Math.min(t, 2.4) / 2), 3.6 * st.hw[i], A * .4, B * .4), m = Math.min(5, 1 + Math.ceil(t / fine)), u = c / A, v = c / B;
      for (let j = 0; j <= m; j++) { const w = j / m, x = (1 - w) ** 2, y = w * w; F.forEach((f, q) => o[q].push(f[i] + (f[i - 1] - f[i]) * u * x + (f[i + 1] - f[i]) * v * y)); } } p += n; len.push(o[0].length - from); }
  return { box: st.box, main: st.main, len, lon: Float32Array.from(o[0]), lat: Float32Array.from(o[1]), lv: Float32Array.from(o[2]), hw: Float32Array.from(o[3]) };
}

type Span = readonly [number, number, number, number];
/** 只有一个省的精细河网，和粗河道分开存，省加载进来时单独发给各 Worker */
export const fineRivers = (st: Streams): RiverData => { const q = buildRivers([], () => 0, st); if (st.dikes) q.dikes = buildRivers([], () => 0, st.dikes); return q; };
/** 一份河网里全部大块数据，移交和统计内存用 */
export const riverBuffers = (q: RiverData): ArrayBuffer[] => [q.p.buffer, q.off.buffer, ...(q.grid ? [q.grid.start.buffer, q.grid.list.buffer] : [])].map(b => b as ArrayBuffer).concat(q.dikes ? riverBuffers(q.dikes) : []);
/** 平滑折线、算水位。水位顺流不升；河道穿过山脊时最多下切 260 米，不会挖出两公里深的裂缝。精细河网覆盖的范围（skip，[西, 东, 南, 北]）用它自己的干支流 */
export function buildRivers(src: RiverSrc[], height: (lon: number, lat: number) => number, st?: Streams, skip: readonly Span[] = st ? [st.box] : []): RiverData {
  if (st) st = roundBends(st);
  const out: number[] = [], off = [0], v = new Float64Array(3), u = new Float64Array(3), end = () => { const a = off.at(-1)!, b = out.length / ST; if (b - a > 1) off.push(b); else out.length = a * ST; };
  const inside = (x: number, y: number) => skip.some(b => x > b[0] + .13 && x < b[1] - .13 && y > b[2] + .13 && y < b[3] - .13);
  for (const r of src) {
    let q = r.pts.map(p => [p[0], p[1]]); for (let k = 0; k < 3; k++) q = q.map((p, i) => i && i < q.length - 1 ? [p[0] * .5 + (q[i - 1][0] + q[i + 1][0]) * .25, p[1] * .5 + (q[i - 1][1] + q[i + 1][1]) * .25] : p);
    const lv: number[] = []; let run = 1e9;
    for (const [i, p] of q.entries()) { const k = 1 / Math.max(.2, Math.cos(p[1] * D2R)), v = r.lv?.[i]; if (v != null) { lv.push(v); run = Math.min(run, v); continue; } let m = height(p[0], p[1]); for (let a = 0; a < 6; a++) m = Math.min(m, height(p[0] + Math.sin(a) * .013 * k, p[1] + Math.cos(a) * .013)); run = Math.min(run, m); lv.push(Math.max(run, m - 260)); }
    for (let k = 0; k < 4; k++) for (let i = 1, a = lv[0]; i < lv.length - 1; i++) { const b = lv[i]; lv[i] = b * .5 + (a + lv[i + 1]) * .25; a = b; }
    const n = q.length; let s = 0;
    for (let i = 0; i < n; i++) { const p = q[i], sea = seaLevel(p[0], p[1]), t = i / (n - 1); dirOf(p[0], p[1], v, 0); if (i) s += Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]); u.set(v); if (inside(p[0], p[1])) { end(); continue; } out.push(v[0], v[1], v[2], Math.max(sea <= DRY ? -1e4 : sea + .05, lv[i] - 1.5), halfOf(r, t), s, 0); }
    end();
  }
  const fine = off.length - 1; if (!st) return { p: new Float32Array(out), off: new Int32Array(off), fine };
  const N = st.lon.length, p = new Float32Array(out.length + N * ST), O = new Int32Array(off.length + st.len.length), base = out.length / ST, main = new Map(st.main.map(m => [m.line, m.id])); p.set(out); O.set(off);
  for (let l = 0, i = 0; l < st.len.length; l++) { let s = 0; for (let k = 0; k < st.len[l]; k++, i++) { dirOf(st.lon[i], st.lat[i], v, 0); if (k) s += Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]); u.set(v); p.set([v[0], v[1], v[2], st.lv[i], st.hw[i], s, main.has(l) ? main.get(l) === 'changjiang_up' ? MAIN_WF + (GORGE_WF - MAIN_WF) * canyon(st.lon[i], st.lat[i]) : MAIN_WF : Math.min(1500, Math.max(24, st.hw[i] * 3.2))], (base + i) * ST); } O[off.length + l] = base + i; }
  // 登记到细格子：先数个数，再填
  const [x0, x1, y0, y1] = st.box, w = Math.ceil((x1 - x0) * FC), h = Math.ceil((y1 - y0) * FC), start = new Int32Array(w * h + 1); let list = new Int32Array(0);
  for (let pass = 0; pass < 2; pass++) { const at = pass ? start.slice() : start;
    for (let l = 0, i = 0; l < st.len.length; i++, l++) for (let k = 0; k + 1 < st.len[l]; k++, i++) { const q = (base + i) * ST, pad = (reach(Math.max(p[q + 4], p[q + 4 + ST]), Math.max(p[q + 6], p[q + 6 + ST])) + Math.max(p[q + 4], p[q + 4 + ST])) / (D2R * R), c = pad / Math.cos(st.lat[i] * D2R);
      const a0 = Math.max(0, Math.floor((Math.min(st.lon[i], st.lon[i + 1]) - c - x0) * FC)), a1 = Math.min(w - 1, Math.floor((Math.max(st.lon[i], st.lon[i + 1]) + c - x0) * FC)), b0 = Math.max(0, Math.floor((Math.min(st.lat[i], st.lat[i + 1]) - pad - y0) * FC)), b1 = Math.min(h - 1, Math.floor((Math.max(st.lat[i], st.lat[i + 1]) + pad - y0) * FC));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const g = b * w + a; if (pass) list[at[g]++] = base + i; else start[g + 1]++; } }
    if (!pass) { for (let g = 0; g < w * h; g++) start[g + 1] += start[g]; list = new Int32Array(start[w * h]); } }
  return { p, off: O, fine, grid: { lon0: x0, lat0: y0, w, h, start, list } };
}

/** 查询结果：d 为到河岸的距离（负数在水里），lv 水位，hw 半宽，wf 河漫滩宽（0 表示粗河道），s 沿河距离，l 横向位置（米，河心为 0，左岸为正） */
export const RV = { d: 1e9, lv: 0, hw: 0, wf: 0, s: 0, l: 0, /** 水流方向（单位向量，拐弯处已接顺） */ tx: 1, ty: 0, tz: 0, /** 坡降：每走一米下降多少米 */ fall: 0 };
/** 第二近的另一条河，汇流处用来把两边的河岸接顺；没有时 d 为 1e9 */ export const RV2 = { ...RV };
interface Part { q: RiverData; rid: Int32Array; /** 粗河道按 0.1° 的格子登记 */ cells: Map<number, number[]>; count: number }
/** 河道查询。粗河道一份，每个省的精细河网各一份；两份叠着的地方（锦川和海涯、锦川和河谷）用离边更远的那一份 */
export class Rivers {
  private parts = new Map<string, Part>(); private dikes = new Map<string, Part>();
  constructor(q: RiverData) { this.set('', q); }
  get diked(): boolean { return this.dikes.size > 0; }
  get count(): number { let n = 0; for (const p of this.parts.values()) n += p.count; return n; }
  /** 装上或换掉一份；q 不给时拿掉 */
  set(id: string, q?: RiverData): void {
    if (!q) { this.parts.delete(id); this.dikes.delete(id); return; }
    if (q.dikes) { const d = q.dikes, rid = new Int32Array(d.p.length / ST); for (let r = 0; r + 1 < d.off.length; r++) rid.fill(r, d.off[r], d.off[r + 1]); this.dikes.set(id, { q: d, rid, cells: new Map(), count: 0 }); }
    const { p, off } = q, cells = new Map<number, number[]>(); let n = 0; const rid = new Int32Array(p.length / ST); for (let r = 0; r + 1 < off.length; r++) rid.fill(r, off[r], off[r + 1]);
    for (let r = 0; r < q.fine; r++) for (let i = off[r]; i + 1 < off[r + 1]; i++, n++) {
      const a = Rivers.ll(p, i), b = Rivers.ll(p, i + 1); let dx = b[0] - a[0]; if (dx > 180) dx -= 360; else if (dx < -180) dx += 360; const k = PAD / Math.max(.1, Math.cos(Math.max(Math.abs(a[1]), Math.abs(b[1])) * D2R)), x0 = Math.min(a[0], a[0] + dx) - k, x1 = Math.max(a[0], a[0] + dx) + k, y0 = Math.min(a[1], b[1]) - PAD, y1 = Math.max(a[1], b[1]) + PAD;
      for (let y = Math.floor((y0 + 90) * CELL); y <= (y1 + 90) * CELL; y++) for (let x = Math.floor((x0 + 180) * CELL); x <= (x1 + 180) * CELL; x++) { const key = y * 3600 + ((x % 3600) + 3600) % 3600, c = cells.get(key); if (c) c.push(i); else cells.set(key, [i]); }
    }
    this.parts.set(id, { q, rid, cells, count: n });
  }
  private static ll(p: Float32Array, i: number): [number, number] { const x = p[i * ST], y = p[i * ST + 1], z = p[i * ST + 2]; return [Math.atan2(x, z) / D2R, Math.asin(Math.max(-1, Math.min(1, y / R))) / D2R]; }
  /** 离 (x,y,z) 最近的河段。lon/lat 用来找格子。附近没有河时返回 false */
  near(lon: number, lat: number, x: number, y: number, z: number): boolean {
    let s0: Part | undefined, dp = 0; for (const s of this.parts.values()) { const g = s.q.grid; if (g) { const a = (lon - g.lon0) * FC, b = (lat - g.lat0) * FC, q = Math.min(a, b, g.w - a, g.h - b); if (q > dp) { dp = q; s0 = s; } } }
    if (s0) { const g = s0.q.grid!, c = Math.floor((lat - g.lat0) * FC) * g.w + Math.floor((lon - g.lon0) * FC), e = g.start[c + 1]; if (e > g.start[c]) { this.find(s0, g.list, g.start[c], e, x, y, z, true); if (RV.d < 1e8) return true; } }
    const key = Math.floor((lat + 90) * CELL) * 3600 + (Math.floor((lon + 180) * CELL) % 3600 + 3600) % 3600; for (const s of this.parts.values()) { const c = s.cells.get(key); if (!c) continue; this.find(s, c, 0, c.length, x, y, z, false); return RV.d < 2600; } return false;
  }
  /** 最近的一段海堤，结果写进 RV（用完要重新 near）。附近没有时返回 false */
  dike(lon: number, lat: number, x: number, y: number, z: number): boolean { for (const s of this.dikes.values()) { const g = s.q.grid!, a = Math.floor((lon - g.lon0) * FC), b = Math.floor((lat - g.lat0) * FC); if (a < 0 || b < 0 || a >= g.w || b >= g.h) continue; const c = b * g.w + a, e = g.start[c + 1]; if (e > g.start[c]) { this.find(s, g.list, g.start[c], e, x, y, z, true); return RV.d < 260; } } return false; }
  /** lim：离得比自己的影响范围还远的河不算。小溪管六百米，大河管一公里多，不剔掉的话，近处的小溪会挡住远一点的大河，大河的岸坡就断成直壁 */
  private find(s: Part, c: ArrayLike<number>, from: number, to: number, x: number, y: number, z: number, lim: boolean): void {
    const p = s.q.p, id = s.rid; let m = 1e9, bi = -1, bt = 0, br = -1, m2 = 1e9, bi2 = -1, bt2 = 0;
    for (let k = from; k < to; k++) { const o = c[k] * ST, ax = p[o], ay = p[o + 1], az = p[o + 2], ex = p[o + ST] - ax, ey = p[o + ST + 1] - ay, ez = p[o + ST + 2] - az, dx = x - ax, dy = y - ay, dz = z - az, l = ex * ex + ey * ey + ez * ez, t = l > 0 ? Math.max(0, Math.min(1, (dx * ex + dy * ey + dz * ez) / l)) : 0, fx = dx - ex * t, fy = dy - ey * t, fz = dz - ez * t, d = Math.sqrt(fx * fx + fy * fy + fz * fz) - (p[o + 4] + (p[o + ST + 4] - p[o + 4]) * t); if (d >= m2 || lim && d > 500 && d >= reach(p[o + 4] + (p[o + ST + 4] - p[o + 4]) * t, p[o + 6] + (p[o + ST + 6] - p[o + 6]) * t)) continue; if (d < m) { const r = id[c[k]]; if (r !== br) { m2 = m; bi2 = bi; bt2 = bt; br = r; } m = d; bi = o; bt = t; } else if (d < m2 && id[c[k]] !== br) { m2 = d; bi2 = o; bt2 = t; } }
    this.put(s, RV, m, bi, bt, x, y, z); this.put(s, RV2, m2, bi2, bt2, x, y, z);
  }
  private put(s: Part, V: typeof RV, m: number, bi: number, t: number, x: number, y: number, z: number): void {
    const p = s.q.p; if (bi < 0) { V.d = 1e9; return; } const o = bi, e = o + ST, ex = p[e] - p[o], ey = p[e + 1] - p[o + 1], ez = p[e + 2] - p[o + 2], dx = x - p[o], dy = y - p[o + 1], dz = z - p[o + 2];
    V.d = m; V.lv = p[o + 3] + (p[e + 3] - p[o + 3]) * t; V.hw = p[o + 4] + (p[e + 4] - p[o + 4]) * t; V.s = p[o + 5] + (p[e + 5] - p[o + 5]) * t; V.wf = p[o + 6] + (p[e + 6] - p[o + 6]) * t; V.l = (x * (ey * dz - ez * dy) + y * (ez * dx - ex * dz) + z * (ex * dy - ey * dx)) < 0 ? -(m + V.hw) : m + V.hw;
    // 流向：两端顶点各取前后两点的连线，中间按位置过渡
    const i = bi / ST, id = s.rid[i], a = i > 0 && s.rid[i - 1] === id ? o - ST : o, b = e + ST < p.length && s.rid[i + 2] === id ? e + ST : e; let X = 0, Y = 0, Z = 0;
    for (const [f, g, w] of [[a, e, 1 - t], [o, b, t]] as const) { const x0 = p[g] - p[f], y0 = p[g + 1] - p[f + 1], z0 = p[g + 2] - p[f + 2], k = w / (Math.hypot(x0, y0, z0) || 1); X += x0 * k; Y += y0 * k; Z += z0 * k; }
    const L = Math.hypot(X, Y, Z) || 1; V.tx = X / L; V.ty = Y / L; V.tz = Z / L; V.fall = Math.max(0, p[a + 3] - p[b + 3]) / Math.max(1, p[b + 5] - p[a + 5]);
    /* 峡谷里的急滩只有几百米长，前后一平均就没了：取相邻两段里陡的那段 */ if (V.wf < 40 && V.hw > 26) { const f = (i: number, j: number) => j > i ? Math.max(0, p[i + 3] - p[j + 3]) / Math.max(1, p[j + 5] - p[i + 5]) : 0, c = f(o, e); V.fall = Math.max(V.fall, Math.max(c, f(a, o)) * (1 - t) + Math.max(c, f(e, b)) * t); }
  }
}
