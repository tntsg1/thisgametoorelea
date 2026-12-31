// 有人住的聚落夜里有哪些灯（在 Worker 里算）。只列位置、强度和照亮的范围，怎么画见 nightlights.ts。
// 有没有人住由各场地按章节自己决定，这里不另外登记。位置取自场景的同一份布局：路灯和近处路边的灯杆是同一批点，窗光按每栋楼亮灯的面积折算，所以远近对得上。
import type { Ground } from '../../contracts/world.ts';
import type { Bld, Street } from '../scenes/city/city.ts';
import type { Item } from '../scenes/city/kit.ts';
import { Mesh } from '../scenes/city/mesh.ts';
import { deckHeads, lamped, resample } from '../scenes/city/roads.ts';
import { town } from '../scenes/city/town.ts';

/** 路灯：强度（辐亮度 × 平方米）、照亮的半径（米）、灯头离地高度（米） */
export const LAMP = { I: 5, R: 13, H: 6.5, /** 理想城满地白石板，同样的灯照上去比沥青亮，灯下看不出明暗：照地的灯都打这个折 */ WHITE: .6 };
/** 近处照明（mesh.ts 折算的光强）和这里的强度之比 */
const NEAR = 6;
export interface Lamps { id: string; /** 在所在城市坐标系里的中心 */ x: number; y: number; z: number; r: number; /** 每盏五个数：相对中心的 x、y、z，强度，半径。路灯强度取负数，和窗光区分；冷白灯半径取负数 */ data: Float32Array }

/** 一条路上的灯头位置。和 roads.ts 的 furniture 同一算法：每 36 米一盏，左右交替；哪些路有灯由 lamped 决定 */
export function heads(s: Street): [number, number][] {
  if (!lamped(s)) return [];
  const q = resample(s.p, 9), L = q[q.length - 1].s, out: [number, number][] = [];
  for (let i = 0; i < q.length; i += 4) { const e = q[i]; if (e.s < (s.h0 ?? 0) + 5 || e.s > L - (s.h1 ?? 0) - 5) continue; const d = i % 8 ? 1 : -1, u = d * (s.hw - .7); out.push([e.p[0] - e.t[1] * u, e.p[1] + e.t[0] * u]); }
  return out;
}
/** 一座城市在这一章亮着的灯，每个聚落一份；清泉市以外的城市再加上有人维护的干道，按三公里一格分开 */
export function lampsAt(ch: number, city = 'qingquan'): Lamps[] {
  const era = ch < -1 && city === 'qingquan'; /* 战前只有清泉市的北郊排了灯，三年战争时到处都是黑的 */ if (ch < 1 && !era) return []; const T = era ? town(city, ch).at(ch) : town(city), /** 理想城的灯是冷白的，照到地上也是 */ R = T.s.webs ? -LAMP.R : LAMP.R, dim = T.s.webs ? LAMP.WHITE : 1, home = city === 'qingquan', on = (q: { from?: number; to?: number }) => (q.from === undefined || ch >= q.from) && (q.to === undefined || ch < q.to);
  // 地面要算上随章节出现的坑和坝，灯才不会悬空
  const g: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }, ps = home ? [] : T.def.patches ?? [], gy = (x: number, z: number) => { const h = T.y(x, z); if (!ps.length) return h; T.s.ground(x, z, g); for (const p of ps) if (x > p.bounds[0] && x < p.bounds[2] && z > p.bounds[1] && z < p.bounds[3]) p.apply(x, z, ch, g); return g.h; };
  type Post = [x: number, z: number, /** 灯头海拔；没有就按地面加灯杆高 */ y?: number]; const pack = (id: string, x: number, z: number, posts: Post[], blds: Bld[], items: Item[]): Lamps => {
    const y = gy(x, z), a: number[] = []; let r = 0;
    const add = (px: number, py: number, pz: number, I: number, R: number) => { const dx = px - x, dz = pz - z; a.push(dx, py - y - (dx * dx + dz * dz) / 12742000 /* 地球曲率 */, dz, I < 0 ? I * dim : I /* 负的才照地面，正的只是亮点 */, R); r = Math.max(r, Math.hypot(dx, dz)); };
    for (const [px, pz, py] of posts) add(px, py ?? gy(px, pz) + LAMP.H, pz, -LAMP.I * (.7 + .6 * (Math.abs(Math.sin(px * 12.9898 + pz * 78.233) * 43758.5453) % 1)) /* 灯有新有旧，亮度差三成 */, R);
    for (const b of blds) if (on(b) && !b.pre && !b.fallen && b.lit > .08) { const H = b.h * b.keep, I = Math.min(b.lit * (b.a + b.b) * H * .005, 5) * (.4 + 1.2 * ((b.seed >>> 3) % 97 / 97)); /* 太弱的看不见，不列 */ if (I > .08) add(b.x, (b.y ?? gy(b.x, b.z)) + Math.min(4, H * .5), b.z, I, Math.min(60, Math.hypot(b.a, b.b)) + 5); }
    for (const { lamps: q } of items) if (q) for (let i = 0; i < q.length; i += 5) add(q[i], gy(q[i], q[i + 1]) + q[i + 2], q[i + 1], -q[i + 3], q[i + 4]);
    // 没有另外写明的，把构件按中景画一遍，里面发光的东西折算成灯：近处照亮地面的也是它们，所以远近对得上
    const m = new Mesh(x, z, y); for (const i of items) if (!i.lamps && i.min < 2 && (i.max ?? 3) > 0) i.build(m, gy(i.x, i.z), 1, gy); m.close();
    for (let i = 0; i < m.lamps.length; i += 7) { const [X, Y, Z, J, cr, , cb] = m.lamps.slice(i, i + 7), I = J / NEAR; if (I < .08) continue; const h = Y + y + (X * X + Z * Z) / 12742000 - gy(X + x, Z + z); /* 坑道、升降井里的灯照不到地面 */ if (h < -.5) continue; const R = Math.min(26, Math.max(3.2, h * 2)); /* 三十米以上的照不到地面，只是一个亮点 */ const high = h > 30; add(X + x, Y + y + (X * X + Z * Z) / 12742000, Z + z, high ? Math.min(I, 5) : -Math.min(I, 20), high ? 5 : cb > cr ? -R : R); }
    m.free();
    return { id, x, y, z, r: r + 60, data: new Float32Array(a) };
  };
  const out = T.s.places.filter(p => !era || p.id.startsWith('old_')).filter(p => !T.s.lit || T.s.lit(p.id, ch)).map(p => { const e = p.era(ch); return pack(p.id, (p.b.x0 + p.b.x1) / 2, (p.b.z0 + p.b.z1) / 2, e.streets.filter(on).flatMap(heads), e.blds, e.items); });
  if (!home) {
    const G = 3000, at = new Map<string, Post[]>(); for (const q of [...T.mainRoads({ x0: -1e6, z0: -1e6, x1: 1e6, z1: 1e6 }).filter(on).flatMap(heads), ...deckHeads(T)] as Post[]) { if (T.s.weight(q[0], q[1]) < 1) continue; const k = Math.floor(q[0] / G) + ',' + Math.floor(q[1] / G); let l = at.get(k); if (!l) at.set(k, l = []); l.push(q); }
    for (const [k, l] of at) { const [i, j] = k.split(','); out.push(pack(`${city}:road:${k}`, (+i + .5) * G, (+j + .5) * G, l, [], [])); }
  }
  return out.filter(q => q.data.length);
}
