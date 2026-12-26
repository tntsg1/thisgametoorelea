// 南部海域的岛：每座岛一张几十米一格的地形，加上离岸距离、开阔程度、礁石程度和溪流。文件由 world/isles.ts 生成，启动时读一次，主线程和每个 Worker 各留一份。
// 地形和省级高程走同一条路：terrain.ts 的 base() 先问这里，岛的范围内换成岛的高程，离网格边两公里起接回真实的海底。
import { D2R, R } from './geo.ts';
import { clamp, smooth } from './noise.ts';
import { bilinear, halve, prominence, type Fine, type HeightGrid } from './terrain.ts';
import { fineRivers, type Rivers, type Streams } from './water.ts';

export interface Isle { id: string; name: string; /** [西, 东, 南, 北] */ box: [number, number, number, number]; /** 高程各级 */ pv: HeightGrid[]; /** 离岸多远（米），陆上为正 */ sd: HeightGrid; op: HeightGrid; rock: HeightGrid; rel: HeightGrid; hard: HeightGrid; /** 沙滩宽度的倍数 */ beach: number; cos: number; /** 每级一格多少米 */ cell: number[]; f: Fine; streams?: Streams }
/** 所有岛的外框 */ export const ISLE_BOX = { lon0: 180, lon1: -180, lat0: 90, lat1: -90 };
/** isleAt 的结果：w 占多少，d 离岸（米），op 开阔程度（-1 离岸远），rock 礁石，rel 起伏（米），hard 岸有多陡（0 沙滩 – 1 崖），k 用第几级 */
export const IS: { q?: Isle; w: number; k: number; d: number; op: number; rock: number; rel: number; hard: number } = { w: 0, k: 0, d: 0, op: -1, rock: 0, rel: 0, hard: 0 };
/** 这一处在哪座岛的范围里。step：能表现的最小波长（米），决定用第几级高程 */
export function isleAt(list: readonly Isle[], lon: number, lat: number, step: number): boolean {
  if (lon < ISLE_BOX.lon0 || lon > ISLE_BOX.lon1 || lat < ISLE_BOX.lat0 || lat > ISLE_BOX.lat1) return false;
  for (const q of list) { const b = q.box; if (lon <= b[0] || lon >= b[1] || lat <= b[2] || lat >= b[3]) continue; const m = Math.min((lon - b[0]) * q.cos, (b[1] - lon) * q.cos, lat - b[2], b[3] - lat) * D2R * R; IS.w = smooth(60, 1900, m); if (IS.w <= 0) return false; IS.q = q; let k = 0; while (k + 1 < q.cell.length && q.cell[k + 1] <= step) k++; IS.k = k;
    IS.d = bilinear(q.sd, lon, lat); IS.op = Math.abs(IS.d) < 1500 ? clamp(bilinear(q.op, lon, lat) / 14) : -1; IS.rock = clamp(bilinear(q.rock, lon, lat) / 15); IS.rel = bilinear(q.rel, lon, lat) * 3; IS.hard = bilinear(q.hard, lon, lat) / 15; return true; }
  return false;
}
/** 岛上的溪装进河网 */
export const isleRivers = (list: readonly Isle[], to: Rivers): void => { for (const q of list) if (q.streams) to.set('岛:' + q.id, fineRivers(q.streams)); };
/** 细层文件：岛礁，和银月湾（world/bay.ts）。每份开头四个字母，拼成一份再解 */ export const ISLE_FILES = ['isles', 'yinyue'] as const;
export function joinIsles(list: readonly ArrayBuffer[]): ArrayBuffer { const o = new Uint8Array(4 + list.reduce((a, b) => a + b.byteLength - 4, 0)); let p = 4; o.set(new Uint8Array(list[0], 0, 4)); for (const b of list) { o.set(new Uint8Array(b, 4), p); p += b.byteLength - 4; } return o.buffer; }
/** 解开 ISL1 */
export async function decodeIsles(buf: ArrayBuffer): Promise<Isle[]> {
  const dv = new DataView(buf), out: Isle[] = []; for (let p = 4; p + 8 <= buf.byteLength;) {
    const nh = dv.getUint32(p, true), nb = dv.getUint32(p + 4, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, p + 8, nh))) as { id: string; name: string; box: [number, number, number, number]; w: number; h: number; scale: number; beach: number; len: number[] }, u = new Uint8Array(await new Response(new Blob([new Uint8Array(buf, p + 8 + nh, nb)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); p += 8 + nh + nb; let at = 0;
    const plane = (w: number, h: number) => { const N = w * h, a = new Int16Array(N); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const d = u[at + i] | u[at + i + N] << 8; a[i] = d + (!y ? x ? a[i - 1] : 0 : !x ? a[i - w] : a[i - 1] + a[i - w] - a[i - w - 1]); } at += N * 2; return a; };
    const { w, h, box } = m, W = w >> 1, H = h >> 1, grid = (w: number, h: number, data: Int16Array, scale = 1): HeightGrid => ({ w, h, lon0: box[0], lon1: box[1], lat0: box[2], lat1: box[3], data, ox: 0, oy: 0, cw: w, ch: h, scale }), z = grid(w, h, plane(w, h), m.scale), sd = grid(W, H, plane(W, H)), c = plane(W, H), hard = grid(W, H, plane(W, H)), part = (s: number, k: number, o = 0) => grid(W, H, Int16Array.from(c, v => Math.max(0, (v >> s & k) - o)));
    const pv = [z]; while (pv.at(-1)!.w > 60) pv.push(halve(pv.at(-1)!));
    const n = m.len.reduce((a, b) => a + b, 0), col = (k: number, a: number, s: number) => { const o = new Float32Array(n); for (let i = 0, v = 0; i < n; i++) { const j = at + k * n + i; v = v + (u[j] | u[j + n * 4] << 8) & 0xffff; o[i] = a + v * s; } return o; };
    const streams: Streams | undefined = n ? { box: [...box], len: m.len, main: [], lon: col(0, box[0], (box[1] - box[0]) / 65535), lat: col(1, box[2], (box[3] - box[2]) / 65535), lv: col(2, -100, .1), hw: col(3, 0, .1) } : undefined;
    out.push({ id: m.id, name: m.name, box, pv, sd, op: part(0, 15, 1), rock: part(4, 15), rel: part(8, 127), hard, beach: m.beach, cos: Math.cos((box[2] + box[3]) / 2 * D2R), cell: pv.map(g => (box[3] - box[2]) / g.h * D2R * R), f: { pv: z, tp: prominence(z) }, streams });
    ISLE_BOX.lon0 = Math.min(ISLE_BOX.lon0, box[0]); ISLE_BOX.lon1 = Math.max(ISLE_BOX.lon1, box[1]); ISLE_BOX.lat0 = Math.min(ISLE_BOX.lat0, box[2]); ISLE_BOX.lat1 = Math.max(ISLE_BOX.lat1, box[3]);
  } return out;
}
