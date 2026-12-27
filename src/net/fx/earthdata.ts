// 首页地球的数据格式。由 tools/net_globe.mjs 生成，存在 assets/net/earth.bin。
import { LAYOUT } from '../../atlas/places.ts';
import { META } from '../../atlas/data.ts';

export const STEP = .25, LAT0 = -56, ROWS = 541, COLS = 1440;
/** 行省范围和归属表的指纹：改了以后要重新生成，测试会查 */
export const stamp = (): string => { let a = 2166136261; const s = JSON.stringify([LAYOUT.provinces, LAYOUT.states, META.own]); for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 16777619); return (a >>> 0).toString(36); };
export interface EarthData { /** 每一片用哪个地点去查归属 */ groups: string[]; stamp: string; /** 0 是海，其余是高度的平方根 */ H: Uint8Array; /** 属于哪一片。254 没有划分，255 是海 */ A: Uint8Array; /** 折线：点数、两边的片号（各占 8 位），后面是经纬度的一百倍 */ L: Int16Array }
export async function decodeEarth(b: ArrayBuffer): Promise<EarthData> {
  const u = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), q = JSON.parse(new TextDecoder().decode(u.subarray(0, 4096))) as { groups: string[]; stamp: string; lines: number }, n = ROWS * COLS, H = u.slice(4096, 4096 + n), A = u.slice(4096 + n, 4096 + n * 2);
  for (const p of [H, A]) for (let j = 0; j < ROWS; j++) for (let i = 1, k = j * COLS + 1; i < COLS; i++, k++) p[k] = p[k] + p[k - 1] & 255; return { ...q, H, A, L: new Int16Array(u.buffer.slice(4096 + n * 2, 4096 + n * 2 + q.lines * 2)) };
}
