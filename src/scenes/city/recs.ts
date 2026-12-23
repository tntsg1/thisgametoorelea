// 建筑记录的紧凑存法。一栋楼写成对象要六百字节，全城近二十万栋；这里每栋 192 字节，用到哪几栋再还原成对象。
// 数值原样存双精度：各个细节级别、地面贴图读到的必须和刚生成时一模一样。
import type { Bld, M } from './city.ts';
import type { Box } from './poly.ts';
import { LAYERS, LY, SI, type Layer, type StyName } from './styles.ts';

const NAMES = Object.keys(SI) as StyName[], TAGS = ['', 'jushi', 'alliance', 'hotel', 'smoke', 'tower'], F = 22, U = 8, NONE = 65535;
export class Recs {
  readonly n: number; private f: Float64Array; private u: Uint16Array;
  constructor(bs: Bld[]) {
    this.n = bs.length; const f = this.f = new Float64Array(this.n * F), u = this.u = new Uint16Array(this.n * U); let i = 0, j = 0;
    for (const b of bs) {
      f[i] = b.x; f[i + 1] = b.z; f[i + 2] = b.ux; f[i + 3] = b.uz; f[i + 4] = b.a; f[i + 5] = b.b; f[i + 6] = b.h; f[i + 7] = b.keep; f[i + 8] = b.lean; f[i + 9] = b.dir; f[i + 10] = b.wear; f[i + 11] = b.green; f[i + 12] = b.soot; f[i + 13] = b.lit; f[i + 14] = b.hive; f[i + 15] = b.y ?? NaN;
      for (let k = 0; k < 3; k++) { f[i + 16 + k] = b.tint[k]; f[i + 19 + k] = b.rtint[k]; }
      if (!(b.seed >= 0 && b.seed < 65536) || SI[b.sty] === undefined || LY[b.mat] === undefined || LY[b.roof] === undefined) throw new Error(`楼的记录写错了：${JSON.stringify(b)}`); let tag = TAGS.indexOf(b.tag ?? ''); if (tag < 0) tag = TAGS.push(b.tag!) - 1; u[j] = b.m; u[j + 1] = SI[b.sty]; u[j + 2] = LY[b.mat]; u[j + 3] = LY[b.roof]; u[j + 4] = b.seed; u[j + 5] = b.from ?? NONE; u[j + 6] = b.to ?? NONE; u[j + 7] = (b.fallen ? 1 : 0) | (b.pre ? 2 : 0) | tag << 2; i += F; j += U;
    }
  }
  at(q: number): Bld {
    const f = this.f, u = this.u, i = q * F, j = q * U, y = f[i + 15], t = u[j + 7]; return { x: f[i], z: f[i + 1], ux: f[i + 2], uz: f[i + 3], a: f[i + 4], b: f[i + 5], h: f[i + 6], m: u[j] as M, sty: NAMES[u[j + 1]], mat: LAYERS[u[j + 2]] as Layer, tint: [f[i + 16], f[i + 17], f[i + 18]], roof: LAYERS[u[j + 3]] as Layer, rtint: [f[i + 19], f[i + 20], f[i + 21]], seed: u[j + 4],
      keep: f[i + 7], lean: f[i + 8], dir: f[i + 9], fallen: (t & 1) > 0, wear: f[i + 10], green: f[i + 11], soot: f[i + 12], lit: f[i + 13], hive: f[i + 14], y: y === y ? y : undefined, from: u[j + 5] === NONE ? undefined : u[j + 5], to: u[j + 6] === NONE ? undefined : u[j + 6], pre: (t & 2) > 0, tag: t >> 2 ? TAGS[t >> 2] : undefined };
  }
  /** 楼心落在范围内的（含左上边，不含右下边） */
  *in(b: Box): Generator<Bld> { const f = this.f; for (let q = 0, i = 0; q < this.n; q++, i += F) if (f[i] >= b.x0 && f[i] < b.x1 && f[i + 1] >= b.z0 && f[i + 1] < b.z1) yield this.at(q); }
  /** 占地可能碰到范围的：外扩楼的半长加半宽再加 m 米 */
  *near(b: Box, m: number): Generator<Bld> { const f = this.f; for (let q = 0, i = 0; q < this.n; q++, i += F) { const R = f[i + 4] + f[i + 5] + m; if (f[i] > b.x0 - R && f[i] < b.x1 + R && f[i + 1] > b.z0 - R && f[i + 1] < b.z1 + R) yield this.at(q); } }
  all(): Bld[] { return Array.from({ length: this.n }, (_, q) => this.at(q)); }
  get bytes() { return this.f.byteLength + this.u.byteLength; }
}
