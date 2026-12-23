// 实例方块：远处的矮楼，以及 14 公里以外的全部楼（高楼叠成两三段，保住收分的轮廓）。一栋楼一个实例，80 字节，十个三角形；同样的楼做成网格要几百到上千字节。
// 位置、朝向、高度、颜色取自同一份建筑记录，和近处的网格重合。按高度从高到低排好，离得越远只画前面那一段。
import { clamp } from '../../shared/noise.ts';
import { M, type Bld } from './city.ts';
import { LY, SI } from './styles.ts';

export interface Boxes { /** 实例矩阵 */ mat: Float32Array; /** 墙：层、样式、种子、墙脚遮蔽 */ a: Uint8Array; /** 墙色、磨损 */ b: Uint8Array; /** 绿化、熏黑、灯光、菌毯 */ c: Uint8Array; /** 屋顶色、屋顶层（加 128 表示长了草） */ d: Uint8Array; /** [高度, 到此为止的实例数] */ cut: [number, number][] }
/** 这些楼远处用方块就够；更高的要看得出收分和楼顶，断楼和瓦砾要看得出形状 */
export const boxy = (q: Bld) => q.h * q.keep <= 130 && q.h <= 150 && !q.fallen && q.m !== M.Custom && q.m !== M.Rubble;
const u8 = (v: number) => Math.round(clamp(v) * 255), SINK = 2.5;
/** all：连巨楼也画成几段方块 */
export function boxes(list: Bld[], foot: (q: Bld) => number, cx: number, cy: number, cz: number, all: boolean, dark?: (q: Bld) => boolean): Boxes | undefined {
  const L: { q: Bld; h: number; y0: number; k: number }[] = [];
  for (const q of list) { if (all ? q.fallen || q.m === M.Custom || q.m === M.Rubble : !boxy(q)) continue; const h = q.h * q.keep + (q.m === M.House ? q.b * .35 : 0), t = q.seed % 13 / 13, st = q.keep < 1 || h < 130 ? [[1, 1]] : h < 260 ? [[.8 + .1 * t, 1], [1, .66]] : [[.55 + .16 * t, 1], [.84 + .06 * t, .78], [1, .42 + .16 * t]]; let y0 = 0; for (const [e, k] of st) { L.push({ q, h: h * e, y0, k }); y0 = h * e; } }
  if (!L.length) return; L.sort((p, q) => q.h - p.h); const n = L.length, mat = new Float32Array(n * 16), a = new Uint8Array(n * 4), b = new Uint8Array(n * 4), c = new Uint8Array(n * 4), d = new Uint8Array(n * 4), cut: [number, number][] = []; let next = 1e9;
  L.forEach(({ q, h, y0, k }, i) => {
    if (h < next) { cut.push([h, i]); next = h * .9; } const x = q.x - cx, z = q.z - cz, A = q.a * k, B = q.b * k, j = i * 4, sink = y0 ? 0 : SINK;
    mat.set([q.ux * A, 0, q.uz * A, 0, 0, h - y0 + sink, 0, 0, -q.uz * B, 0, q.ux * B, 0, x, foot(q) + y0 - sink - cy - (x * x + z * z) / 12742000, z, 1], i * 16);
    a.set([LY[q.mat], SI[q.sty], q.seed & 255, u8(clamp(.84 - q.h / 1500, .46, .84) + (y0 ? .25 : 0))], j); b.set([u8(q.tint[0]), u8(q.tint[1]), u8(q.tint[2]), u8(q.wear)], j); c.set([u8(q.green), u8(q.soot), dark?.(q) ? 0 : u8(q.lit), u8(q.hive)], j);
    d.set([u8(q.rtint[0]), u8(q.rtint[1]), u8(q.rtint[2]), LY[q.roof] + (q.green > .62 && q.lit <= .2 ? 128 : 0)], j);
  }); cut.push([0, n]); return { mat, a, b, c, d, cut };
}
/** 单位方块：没有底面。u 是沿墙的 0–1 */
export const CUBE = (() => {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], f = (p: number[][], n: number[]) => { const k = pos.length / 3; p.forEach((q, i) => { pos.push(...q); nor.push(...n); uv.push(i === 1 || i === 2 ? 0 : 1, 0); }); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); };
  f([[-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1]], [0, 0, -1]); f([[1, 0, -1], [1, 0, 1], [1, 1, 1], [1, 1, -1]], [1, 0, 0]); f([[1, 0, 1], [-1, 0, 1], [-1, 1, 1], [1, 1, 1]], [0, 0, 1]); f([[-1, 0, 1], [-1, 0, -1], [-1, 1, -1], [-1, 1, 1]], [-1, 0, 0]); f([[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [0, 1, 0]);
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint16Array(idx) };
})();
