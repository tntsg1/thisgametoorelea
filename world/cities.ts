// 沿海几座城的边界和出城的河，给平原水网用：场地里的水由城市自己画，水网从外面接上。改了城市规划里的水系，要重跑 province.ts。
// 场地合并进来以后在 CITIES 里加一条；没有代码的先用圆占住。
import { site } from '../src/shared/geo.ts';
import { smooth } from '../src/shared/noise.ts';
import { warpLL } from '../src/shared/terrain.ts';
import * as YS from '../src/scenes/city/sites/yunshang/plan.ts';
import * as YX from '../src/scenes/city/sites/yunxia/plan.ts';
import { edge as lxEdge } from '../src/scenes/city/sites/lixiang/plan.ts';

/** 出城的一条水道：从城里往外的走线（已换算成河网用的坐标），水位、半宽；into：水往城里流，不然往外流 */
export interface Port { p: [number, number][]; lv: number; hw: number; into: boolean }
export interface City { id: string; /** 场地管着这里的程度 0–1 */ at(lon: number, lat: number): number; ports(): Port[] }
type P = readonly [number, number];
/** 取一条河从城里（权重够大）到端点的一段，再顺着方向往外延到场地管不着的地方 */
function out(key: string, w: (x: number, z: number) => number, path: readonly P[], lv: number, hw: number): Port[] {
  const f = site(key), o: Port[] = []; for (const end of [0, 1]) { const q = end ? [...path] : [...path].reverse(), e = q[q.length - 1]; if (w(e[0], e[1]) > .995 && w(e[0] + (e[0] - q[q.length - 6]![0]) * 4, e[1] + (e[1] - q[q.length - 6]![1]) * 4) > .9) continue; let i = q.length - 1; while (i > 0 && w(q[i][0], q[i][1]) < .97) i--; const r: P[] = q.slice(Math.max(0, i - 1)), a = q[Math.max(0, q.length - 6)], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, dx = (e[0] - a[0]) / l, dz = (e[1] - a[1]) / l;
    for (let s = 1; s < 40; s++) { const c: P = [e[0] + dx * s * 200, e[1] + dz * s * 200]; r.push(c); if (w(c[0], c[1]) < .04) break; } o.push({ p: r.map(c => warpLL(f.dir(c[0], c[1]))), lv, hw, into: true }); } return o;
}
const local = (key: string, w: (x: number, z: number) => number) => { const f = site(key), D = Math.PI / 180, R = 6371000, q: [number, number, number] = [0, 0, 0]; return (lon: number, lat: number) => { const a = lon * D, b = lat * D, c = Math.cos(b); f.toLocal([Math.sin(a) * c * R, Math.sin(b) * R, Math.cos(a) * c * R], q); return Math.abs(q[0]) > 40000 || Math.abs(q[2]) > 40000 ? 0 : w(q[0], q[2]); }; };
const lx = (x: number, z: number) => 1 - smooth(4700, 6300, lxEdge(x, z)), yd = (x: number, z: number) => 1 - smooth(9200, 10200, Math.hypot(x * .97, z));
export const CITIES: City[] = [
  { id: 'yunxia', at: local('ll:120.9,30.1', YX.weightAt), ports: () => [] },
  { id: 'yunshang', at: local('ll:121.9,32.7', YS.weightAt), ports: () => [...YS.canals.slice(1).flatMap(c => out('ll:121.9,32.7', YS.weightAt, c.p as P[], YS.CLV, c.hw)), ...YS.tribs.flatMap(c => out('ll:121.9,32.7', YS.weightAt, c.p as P[], YS.LV, c.hw))] },
  { id: 'lixiang', at: local('lixiang:', lx), ports: () => [] },
  { id: 'yongdong', at: local('ll:117.55,31.95', yd), ports: () => [] },
  // 海涯：场地还没做，先用圆占住，水网不进城；一号只占湾头那一块，海湾照画
  { id: 'haibei', at: local('ll:108.1,22.6', (x, z) => 1 - smooth(5200, 6200, Math.hypot(x, z))), ports: () => [] },
  { id: 'ding1', at: local('ll:108.4,21.65', (x, z) => 1 - smooth(3600, 4600, Math.hypot((x - 1500) * .8, z + 1200))), ports: () => [] },
  { id: 'baolei', at: local('ll:108.4,21.65', (x, z) => 1 - smooth(700, 1100, Math.hypot(x + 1600, z + 6000))), ports: () => [] },
  { id: 'ding10', at: local('ll:112.3,21.52', (x, z) => 1 - smooth(1900, 2400, Math.hypot(x + 500, z))), ports: () => [] },
  { id: 'faguang', at: local('ll:111.96,21.42', (x, z) => 1 - smooth(1900, 2600, Math.hypot(x, z))), ports: () => [] },
  // 百越：三座港口、旧城和大树先用圆占住，溪流和潮沟从旁边绕
  { id: 'shutiao', at: local('ll:103.895,1.2935', (x, z) => 1 - smooth(2900, 3700, Math.hypot(x * .92, z + 1100))), ports: () => [] },
  { id: 'youtiao', at: local('ll:103.947,1.144', (x, z) => 1 - smooth(1500, 2100, Math.hypot(x * .8, z - 300))), ports: () => [] },
  { id: 'mantou', at: local('ll:103.434,-0.566', (x, z) => 1 - smooth(1700, 2400, Math.hypot(x + 500, z * .85))), ports: () => [] },
  { id: 'shilong', at: local('ll:103.829,1.2712', (x, z) => 1 - smooth(900, 1400, Math.hypot(x + 300, z + 400))), ports: () => [] },
  { id: 'lifetree', at: local('ll:103.862,2.19', (x, z) => 1 - smooth(800, 1300, Math.hypot(x, z))), ports: () => [] },
];
export const inCities = (lon: number, lat: number): number => { let m = 0; for (const c of CITIES) m = Math.max(m, c.at(lon, lat)); return m; };
