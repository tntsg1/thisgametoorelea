// 有人住的聚落夜里有哪些灯（在 Worker 里算）。只列位置、强度和照亮的范围，怎么画见 nightlights.ts。
// 位置取自场景的同一份布局：路灯和近处路边的灯杆是同一批点，窗光按每栋楼亮灯的面积折算，所以远近对得上。
import { lamped, resample } from '../scenes/city/roads.ts';
import { town } from '../scenes/city/town.ts';
import type { Bld, Street } from '../scenes/city/city.ts';

/** 清泉市从第几章起有人住。没列出的手工场地一律不亮（别的城市看场地自己：窗户亮不亮、路有没有人修，都随章节给出）；公路镇第 213–1052 章是撤离后的旧址，不亮 */
export const SINCE: Record<string, number> = { jushi: 1, shuguang: 164, park: 16, factory: 193, beite: 1, niuma: 87, brown: 1, airport: 286, yuanxi: 240 };
/** 路灯：强度（辐亮度 × 平方米）、照亮的半径（米）、灯头离地高度（米） */
export const LAMP = { I: 5, R: 13, H: 6.5 };
export interface Lamps { id: string; /** 所在城市坐标系里的中心 */ x: number; y: number; z: number; r: number; /** 每盏五个数：相对中心的 x、y、z，强度，半径。路灯强度取负数，和窗光区分 */ data: Float32Array; /** 每盏路灯六个数：灯下地面的 x、y、z，强度，地面向东、向南的坡度 */ pool: Float32Array }

/** 一条路上的灯头位置。和 roads.ts 的 furniture 同一算法：每 36 米一盏，左右交替；哪些路有灯由 lamped 决定 */
export function heads(s: Street): [number, number][] {
  if (!lamped(s)) return [];
  const q = resample(s.p, 9), L = q[q.length - 1].s, out: [number, number][] = [];
  for (let i = 0; i < q.length; i += 4) { const e = q[i]; if (e.s < (s.h0 ?? 0) + 5 || e.s > L - (s.h1 ?? 0) - 5) continue; const d = i % 8 ? 1 : -1, u = d * (s.hw - .7); out.push([e.p[0] - e.t[1] * u, e.p[1] + e.t[0] * u]); }
  return out;
}
/** 一座城市在这一章亮着的灯，每个聚落一份；清泉市以外的城市再加上有人维护的干道，按三公里一格分开 */
export function lampsAt(ch: number, city = 'qingquan'): Lamps[] {
  if (ch < 1) return []; const T = town(city), home = city === 'qingquan', gy = T.y, on = (q: { from?: number; to?: number }) => (q.from === undefined || ch >= q.from) && (q.to === undefined || ch < q.to);
  const pack = (id: string, x: number, z: number, posts: Iterable<[number, number]>, blds: Bld[]): Lamps => {
    const y = gy(x, z), a: number[] = [], g: number[] = []; let r = 0;
    const add = (px: number, py: number, pz: number, I: number, R: number) => { a.push(px - x, py - y, pz - z, I, R); r = Math.max(r, Math.hypot(px - x, pz - z)); };
    for (const [px, pz] of posts) { const h = gy(px, pz), I = LAMP.I * (.7 + .6 * (Math.abs(Math.sin(px * 12.9898 + pz * 78.233) * 43758.5453) % 1)); /* 灯有新有旧，亮度差三成 */ add(px, h + LAMP.H, pz, -I, LAMP.R); g.push(px - x, h - y, pz - z, I, (gy(px + 12, pz) - gy(px - 12, pz)) / 24, (gy(px, pz + 12) - gy(px, pz - 12)) / 24); }
    for (const b of blds) if (on(b) && !b.pre && !b.fallen && b.lit > .08) { const H = b.h * b.keep, I = Math.min(b.lit * (b.a + b.b) * H * .005, 5) * (.4 + 1.2 * ((b.seed >>> 3) % 97 / 97)); /* 太弱的看不见，不列 */ if (I > .08) add(b.x, (b.y ?? gy(b.x, b.z)) + Math.min(4, H * .5), b.z, I, Math.min(60, Math.hypot(b.a, b.b)) + 5); }
    return { id, x, y, z, r: r + 60, data: new Float32Array(a), pool: new Float32Array(g) };
  };
  const out = T.s.places.filter(p => !home || ch >= (SINCE[p.id] ?? Infinity)).map(p => { const e = p.era(ch); return pack(p.id, (p.b.x0 + p.b.x1) / 2, (p.b.z0 + p.b.z1) / 2, e.streets.filter(on).flatMap(heads), e.blds); });
  if (!home) {
    const G = 3000, at = new Map<string, [number, number][]>(); for (const s of T.mainRoads({ x0: -1e6, z0: -1e6, x1: 1e6, z1: 1e6 })) if (on(s)) for (const q of heads(s)) { if (T.s.weight(q[0], q[1]) < 1) continue; const k = Math.floor(q[0] / G) + ',' + Math.floor(q[1] / G); let l = at.get(k); if (!l) at.set(k, l = []); l.push(q); }
    for (const [k, l] of at) { const [i, j] = k.split(','); out.push(pack(`${city}:road:${k}`, (+i + .5) * G, (+j + .5) * G, l, [])); }
  }
  return out.filter(q => q.data.length);
}
