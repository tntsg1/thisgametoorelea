// 方块楼：远处的矮楼，以及 14 公里以外的全部楼（高楼叠成两三段，保住收分的轮廓）。一段 48 字节，十个三角形；同样的楼做成网格要几百到上千字节。怎么画见 boxmesh.ts。
// 位置、朝向、高度、颜色取自同一份建筑记录，和近处的网格重合。按高度从高到低排好，离得越远只画前面那一段。
import { clamp } from '../../shared/noise.ts';
import { M, type Bld } from './city.ts';
import { LY, SI } from './styles.ts';

/** 一行放多少个方块；每个方块占三个纹素 */
export const ROW = 512;
export interface Boxes { /** 个数 */ n: number; /** 贴图数据，宽 ROW × 3，每个纹素四个 32 位数。依次是：两条水平轴的 x、z；底面中心和高度；a、b、c、d 四组字节 */ tex: Uint32Array; /** [高度, 到此为止的个数] */ cut: [number, number][] }
/** 还原成矩阵和四组字节。a 墙的层、样式、种子、墙脚遮蔽；b 墙色、磨损；c 绿化、熏黑、灯光、菌毯；d 屋顶色、屋顶层（加 128 表示长了草） */
export function expand(q: Boxes): { mat: Float32Array; a: Uint8Array; b: Uint8Array; c: Uint8Array; d: Uint8Array } {
  const f = new Float32Array(q.tex.buffer, q.tex.byteOffset, q.tex.length), u = new Uint8Array(q.tex.buffer, q.tex.byteOffset, q.tex.byteLength), mat = new Float32Array(q.n * 16), [a, b, c, d] = [0, 1, 2, 3].map(() => new Uint8Array(q.n * 4));
  for (let i = 0; i < q.n; i++) { const o = i * 12, m = i * 16; mat[m] = f[o]; mat[m + 2] = f[o + 1]; mat[m + 8] = f[o + 2]; mat[m + 10] = f[o + 3]; mat[m + 12] = f[o + 4]; mat[m + 13] = f[o + 5]; mat[m + 14] = f[o + 6]; mat[m + 5] = f[o + 7]; mat[m + 15] = 1; [a, b, c, d].forEach((t, k) => t.set(u.subarray((o + 8 + k) * 4, (o + 9 + k) * 4), i * 4)); }
  return { mat, a, b, c, d };
}
/** 这些楼远处用方块就够；更高的要看得出收分和楼顶，断楼和瓦砾要看得出形状 */
export const boxy = (q: Bld) => q.h * q.keep <= 130 && q.h <= 150 && !q.fallen && q.m !== M.Custom && q.m !== M.Rubble;
const u8 = (v: number) => Math.round(clamp(v) * 255), SINK = 2.5;
/** 逐栋收方块，收完再按高度排好。收的时候每个方块占 96 字节，楼本身不用留着 */
export class BoxSet {
  private n = 0; private mat = new Float32Array(1024 * 16); private u = new Uint8Array(1024 * 16); /** 这一段的顶，排序用 */ private h = new Float64Array(1024);
  /** all：连巨楼也画成几段方块；dark：这些楼的窗光另外画 */
  constructor(private foot: (q: Bld) => number, private cx: number, private cy: number, private cz: number, private all: boolean, private dark?: (q: Bld) => boolean) {}
  add(q: Bld): void {
    if (this.all ? q.fallen || q.m === M.Custom || q.m === M.Rubble : !boxy(q)) return; const H = q.h * q.keep + (q.m === M.House ? q.b * .35 : 0), t = q.seed % 13 / 13, st = q.keep < 1 || H < 130 ? [[1, 1]] : H < 260 ? [[.8 + .1 * t, 1], [1, .66]] : [[.55 + .16 * t, 1], [.84 + .06 * t, .78], [1, .42 + .16 * t]], x = q.x - this.cx, z = q.z - this.cz, y = this.foot(q); let y0 = 0;
    for (const [e, k] of st) {
      if ((this.n + 1) * 16 > this.mat.length) { const g = <T extends Float32Array | Uint8Array | Float64Array>(a: T): T => { const b = new (a.constructor as new (n: number) => T)(a.length * 2); b.set(a as never); return b; }; this.mat = g(this.mat); this.u = g(this.u); this.h = g(this.h); }
      const h = H * e, i = this.n++, j = i * 16, m = this.mat, u = this.u, A = q.a * k, B = q.b * k, sink = y0 ? 0 : SINK; this.h[i] = h;
      m[j] = q.ux * A; m[j + 2] = q.uz * A; m[j + 5] = h - y0 + sink; m[j + 8] = -q.uz * B; m[j + 10] = q.ux * B; m[j + 12] = x; m[j + 13] = y + y0 - sink - this.cy - (x * x + z * z) / 12742000; m[j + 14] = z; m[j + 15] = 1;
      u[j] = LY[q.mat]; u[j + 1] = SI[q.sty]; u[j + 2] = q.seed & 255; u[j + 3] = u8(clamp(.84 - q.h / 1500, .46, .84) + (y0 ? .25 : 0)); u[j + 4] = u8(q.tint[0]); u[j + 5] = u8(q.tint[1]); u[j + 6] = u8(q.tint[2]); u[j + 7] = u8(q.wear); u[j + 8] = u8(q.green); u[j + 9] = u8(q.soot); u[j + 10] = this.dark?.(q) ? 0 : u8(q.lit); u[j + 11] = u8(q.hive);
      u[j + 12] = u8(q.rtint[0]); u[j + 13] = u8(q.rtint[1]); u[j + 14] = u8(q.rtint[2]); u[j + 15] = LY[q.roof] + (q.green > .62 && q.lit <= .2 ? 128 : 0); y0 = h;
    }
  }
  done(): Boxes | undefined {
    const n = this.n, H = this.h; if (!n) return; const at = new Uint32Array(n).map((_, i) => i).sort((p, q) => H[q] - H[p] || p - q), tex = new Uint32Array(Math.ceil(n / ROW) * ROW * 12), f = new Float32Array(tex.buffer), u = new Uint8Array(tex.buffer), M = this.mat, cut: [number, number][] = []; let next = 1e9;
    for (let i = 0; i < n; i++) { const o = at[i], j = o * 16, h = H[o]; if (h < next) { cut.push([h, i]); next = h * .9; } const e = i * 12; f[e] = M[j]; f[e + 1] = M[j + 2]; f[e + 2] = M[j + 8]; f[e + 3] = M[j + 10]; f[e + 4] = M[j + 12]; f[e + 5] = M[j + 13]; f[e + 6] = M[j + 14]; f[e + 7] = M[j + 5]; for (let k = 0; k < 16; k++) u[(e + 8) * 4 + k] = this.u[j + k]; }
    cut.push([0, n]); return { n, tex, cut };
  }
}
/** 单位方块：没有底面。u 是沿墙的 0–1 */
export const CUBE = (() => {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], f = (p: number[][], n: number[]) => { const k = pos.length / 3; p.forEach((q, i) => { pos.push(...q); nor.push(...n); uv.push(i === 1 || i === 2 ? 0 : 1, 0); }); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); };
  f([[-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1]], [0, 0, -1]); f([[1, 0, -1], [1, 0, 1], [1, 1, 1], [1, 1, -1]], [1, 0, 0]); f([[1, 0, 1], [-1, 0, 1], [-1, 1, 1], [1, 1, 1]], [0, 0, 1]); f([[-1, 0, 1], [-1, 0, -1], [-1, 1, -1], [-1, 1, 1]], [-1, 0, 0]); f([[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [0, 1, 0]);
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint16Array(idx) };
})();
