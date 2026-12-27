// 手机网页用的线条和点：每个数存成两个字节，再压缩。电脑上现算要一两秒，手机上直接读。
/** 一组数：每 s 个数一组，每一栏各有自己的最大值 */
export interface Head { n: number; s: number; k: number[] }
export function pack(L: [Float32Array, number][]): Uint8Array {
  const H: Head[] = L.map(([a, s]) => ({ n: a.length, s, k: Array.from({ length: s }, (_, j) => { let m = 1e-9; for (let i = j; i < a.length; i += s) m = Math.max(m, Math.abs(a[i])); return m; }) }));
  const head = new TextEncoder().encode(JSON.stringify(H)), n = L.reduce((q, [a]) => q + a.length, 0), at = 4 + head.length + (head.length & 1), o = new Uint8Array(at + n * 2), I = new Int16Array(o.buffer, at); new DataView(o.buffer).setUint32(0, head.length, true); o.set(head, 4); let p = 0;
  L.forEach(([a, s], i) => { for (let j = 0; j < a.length; j++) I[p++] = Math.round(a[j] / H[i].k[j % s] * 32767); }); return o;
}
export async function unpack(z: Uint8Array): Promise<Float32Array[]> {
  const o = new Uint8Array(await new Response(new Blob([z as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), l = new DataView(o.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(o.subarray(4, 4 + l))) as Head[], I = new Int16Array(o.buffer, 4 + l + (l & 1)); let p = 0;
  return H.map(({ n, s, k }) => { const a = new Float32Array(n); for (let j = 0; j < n; j++) a[j] = I[p++] / 32767 * k[j % s]; return a; });
}
/** 模型的小图有一百八十多张，一次发布最多 256 个文件，所以合成 24 份；这里算一张图在哪一份 */
export const PACKS = 24, packAt = (id: string) => [...id].reduce((s, a) => s + a.charCodeAt(0), 0) % PACKS;
