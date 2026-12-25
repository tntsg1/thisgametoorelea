// 卫府荒原上散着的混凝土堆：在哪、多大。和百越的农场一样借用“线路”分段加载：一排排东西向的线，每条管南北各二百五十米。
// 依据：旧卫府市消失得很彻底，一望无际的荒原上散着一堆堆混凝土（728）。疏密、每堆的大小和样子是推测。
// 只有数据和坐标，不引用 links.ts（它要引用这里）。
import { hash3, noise2, smooth } from '../../shared/noise.ts';
import { bank, basin, level } from '../../shared/basin.ts';
import { make } from './by.plan.ts';
import type { Link } from './links.ts';

/** 旧城的中心，见 data/coords.json 的 weifu_ruin */ const C = [108.0, 24.056] as const, KX = 101.2, KY = 111.195;
/** 一排管多宽（公里）、一格多长（米） */ const ROW = .5, SLOT = 70;
/** 卫府军事基地、昆镇、卫府城的场地自己摆，这里让开：西、东、南、北 */ export const SITE = [107.9306, 108.0156, 24.003, 24.0741] as const;
/** 铁路两边让开 */ const RAIL = [107.9995, .16] as const;
export interface Heap { s: number; u: number; /** 半径、堆高（米） */ R: number; H: number; /** 0 土堆上压着楼板 1 摊在地上 2 带几根断柱、半截墙 */ kind: 0 | 1 | 2; seed: number }
const HP = new Map<string, Heap[]>();
export function heaps(l: Link): Heap[] {
  let o = HP.get(l.id); if (o) return o; HP.set(l.id, o = []); const lat0 = l.lat[0], n = Math.floor(l.len / SLOT);
  for (let i = 0; i < n; i++) { const h = (k: number) => hash3(i, k, l.seed), s = (i + .15 + .7 * h(1)) * SLOT, u = (h(2) - .5) * 470, lon = l.lon[0] + (l.lon[l.n - 1] - l.lon[0]) * s / l.len, lat = lat0 - u / 1000 / KY, x = (lon - C[0]) * KX, y = (lat - C[1]) * KY, r = Math.hypot(x, y * 1.15);
    const d = .55 * (1 - smooth(3, 9, r)) * smooth(-.25, .45, noise2(x / 1.1, y / 1.1, 57)) + .035 * (1 - smooth(9, 14.5, r)); if (h(3) > d) continue;
    if (lon > SITE[0] && lon < SITE[1] && lat > SITE[2] && lat < SITE[3] || Math.abs(lon - RAIL[0]) * KX < RAIL[1] || bank(lon, lat).d < .32 || basin(lon, lat) < .97) continue;
    const k = h(4), b = h(5), R = 5 + 11 * b * b + (k > .55 && k < .8 ? 4 : 0); o.push({ s, u, R, H: k > .55 && k < .8 ? .35 : .8 + R * (.10 + .07 * h(6)), kind: k < .55 ? 0 : k < .8 ? 1 : 2, seed: Math.floor(h(7) * 9999) }); }
  return o;
}
export function heapRows(q0: number): Link[] {
  const o: Link[] = []; for (let j = 0, lat = 24.0; lat < 24.19; lat += ROW / KY, j++) { const w = Math.sqrt(Math.max(0, 14.5 ** 2 - ((lat - C[1]) * KY * 1.15) ** 2)) / KX; if (w < .02) continue; const N = Math.ceil(w * 2 * KX * 2.5), ll = Array.from({ length: N + 1 }, (_, i): [number, number] => [C[0] - w + 2 * w * i / N, lat]), L = make('haiya', (q0 + j) * 101 + 7, { id: `jc_heap_${j}`, kind: 'net', name: '荒原上的混凝土堆', from: 0, hw: 250 }, ll, 0, 'heap'); for (let i = 0; i < L.n; i++) L.y[i] = level(L.lon[i], L.lat[i]); if (heaps(L).length) o.push(L); }
  return o;
}
