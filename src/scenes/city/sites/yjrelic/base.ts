// 云间行省战前遗存的共用骨架：六处小场地（四个协防区、两个工业区）用同一套地形整平、路基切坡和场地登记。
// 书里只有名字（145、448），没有任何描写，这六处的样子、位置、兵器和设备全部是推测。
import type { Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { Path, curve, sdPoly, type P } from '../../poly.ts';
import { Z, within, wn, type Line, type Site as Def, type SiteDef } from '../../site.ts';
import { Site } from '../yunshang/bits.ts';

type H = (x: number, z: number) => number;
/** 一块整平的地：多边形里面是 y，往外 soft 米接回原来的坡 */
export interface Pad { p: P[]; y: number; soft: number }
export const disc = (x: number, z: number, r: number, k = 1, n = 20): P[] => Array.from({ length: n }, (_, i) => { const a = i / n * 6.28318; return [x + Math.cos(a) * r, z + Math.sin(a) * r * k]; });
/** 转了 r 弧度的矩形 */
export const lot = (x: number, z: number, a: number, b: number, r = 0): P[] => { const c = Math.cos(r), s = Math.sin(r); return ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]); };

/** 山路的路基：沿线取原地面，抹平、限坡，再把两边的山坡切开或垫高。at() 返回改过的地面 */
export class Bench {
  readonly pts: P[]; private path?: Path;
  constructor(pts: P[], private w: number, private soft: number, private base: H, private grade = .1, private step = 12) { this.pts = curve(pts, step); }
  private open(): Path {
    const p = this.pts, n = p.length, d = p.map((q, i) => i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0); let y = p.map(q => this.base(q[0], q[1]));
    for (let k = 0; k < 14; k++) y = y.map((v, i) => i && i < n - 1 ? (y[i - 1] + 2 * v + y[i + 1]) / 4 : v);
    for (let k = 0; k < 3; k++) { for (let i = 1; i < n; i++) y[i] = clamp(y[i], y[i - 1] - this.grade * d[i], y[i - 1] + this.grade * d[i]); for (let i = n - 2; i >= 0; i--) y[i] = clamp(y[i], y[i + 1] - this.grade * d[i + 1], y[i + 1] + this.grade * d[i + 1]); }
    return this.path = new Path([p], this.w + this.soft, y, 128);
  }
  near(x: number, z: number) { return (this.path ?? this.open()).near(x, z); }
  at(x: number, z: number, h: number): number { const q = this.near(x, z); return q ? mix(q.v, h, smooth(this.w, this.w + this.soft, q.d)) : h; }
}
/** 先切路，再整平场地 */
export const shape = (h: number, x: number, z: number, roads: Bench[], pads: Pad[]): number => { for (const r of roads) h = r.at(x, z, h); for (const q of pads) { const d = sdPoly(q.p, x, z); if (d < q.soft) h = mix(q.y, h, smooth(0, q.soft, d)); } return h; };

export interface Relic {
  id: string; /** 坐标系：ll:经度,纬度 */ key: string; /** 完全由这里说了算的半径，往外再过渡 .45 倍 */ R: number; /** 最高的东西（米） */ top: number;
  open(): { ground(x: number, z: number, g: Ground): void; plain: H; lines: Line[]; /** [编号, 场地多边形, 往里放东西]。编号以 ~ 开头的只登记构件，不占地：野地里的线路、护栏、石头 */ works: [string, P[], (S: Site, e: Era) => void, /** 画笔原点和朝向 */ [number, number, number]?][]; wild?: H; keepOut?: (x: number, z: number, m: number) => boolean; belt?: H; zone?: (x: number, z: number) => Z | undefined; sea?: H };
}
export const relic = (o: Relic): SiteDef => ({
  id: o.id, siteKey: o.key, bounds: [-o.R * 1.62, -o.R * 1.62, o.R * 1.62, o.R * 1.62], top: o.top, changesAt: [],
  open(): Def {
    const q = o.open(), at = within(q.works.filter(w => w[0][0] !== '~').map(w => [w[0], w[1]])), places: Place[] = q.works.map(([id, p, f, c]) => { const w = place(o.id + ':' + id, p, [], (_ch, e) => f(new Site(e, c ? [c[0], c[1]] : [0, 0], c?.[2] ?? 0), e)); return id[0] === '~' ? { ...w, poly: [] } : w; });
    const B = o.R * 1.25;
    return {
      center: [0, 0], weight: (x, z) => 1 - smooth(1, 1.42, Math.hypot(x, z) / o.R + .09 * wn(x, z, o.R * .7, 3)), plain: q.plain, ground: q.ground, region: [[-B, -B], [B, -B], [B, B], [-B, B]], lines: q.lines, lake: q.sea,
      zone: (x, z) => at(x, z) ? Z.Place : q.zone?.(x, z) ?? Z.Wild, dense: () => 0, wild: q.wild ?? (() => .7), belt: q.belt, keepOut: q.keepOut, ruin: () => .95, worn: () => .95, marks: () => .1, places, place: at,
    };
  },
});
