// 20 号工业园：海北市东偏北约 7.8 公里的一片战前工业园，20 号避难所的入口在中间一栋制药公司大楼里。大楼见 hulk.ts，楼里面和避难所见 src/vaults/hy/。
// 写到的：废弃的战前工业园，入口在园区中间（791）；大楼外墙毁得认不出招牌，主体结构完好；外面有监控和巡逻的无人机（792）；第 793 章起归联盟。
// 推测的：园区的大小和路网，厂房的样子，联盟车队停在哪里。坐标以避难所入口（货梯井）为原点，x 向东，z 向南，单位米。
import type { Ground } from '../../../../../contracts/world.ts';
import { mix, noise2, smooth } from '../../../../shared/noise.ts';
import type { P, Poly } from '../../poly.ts';
import { RoadCls, Z, road, within, wn, type Line, type Site, type SiteDef } from '../../site.ts';
import { dem } from './dem.ts';
import { ALLY, pharma, YARD } from './hulk.ts';

const R = 1450, X0 = -430, X1 = 640, Z0 = -330, Z1 = 760;
const box: P[] = [[-R, -R], [R, -R], [R, R], [-R, R]];
/** 离园区边界多远，里面是负数 */
const out = (x: number, z: number) => { const a = Math.max(X0 - x, x - X1), b = Math.max(Z0 - z, z - Z1); return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); };
const weight = (x: number, z: number): number => 1 - smooth(90, 560, out(x, z) + 150 * wn(x, z, 520, 21));
/** 大楼和门前空地：整平的一块 */
const PAD = dem(10, 0), pad = (x: number, z: number) => 1 - smooth(4, 46, Math.max(Math.abs(x - 14) - 62, Math.abs(z - 8) - 44));
const plain = (x: number, z: number): number => { const q = pad(x, z), h = dem(x, z) + noise2(x / 60, z / 60, 31) * .35; return q > 0 ? mix(h, PAD, q) : h; };
const ground = (x: number, z: number, g: Ground): void => { g.h = plain(x, z); g.water = -Infinity; const n = wn(x, z, 210, 33); g.surf = 0; g.surfW = 0; const d = out(x, z); g.veg = d < 0 ? .16 + .14 * n : .42 + .22 * n; if (pad(x, z) > .5) g.veg = .06; };
const ST = RoadCls.St, old = { ruin: .8, lamps: false };
/** 园区的路网：竖的、横的，各带半宽。直路直角，不走曲线 */
const VX: [number, number][] = [[X0, 5], [-150, 4.5], [190, 4.5], [430, 4.5], [X1, 5]], HZ: [number, number][] = [[Z0, 5], [-120, 4.5], [96, 5.5], [300, 7], [520, 4.5], [Z1, 5]];
const cells = (): Poly[] => { const xs: [number, number][] = [[-R, 0], ...VX, [R, 0]], zs: [number, number][] = [[-R, 0], ...HZ, [R, 0]], o: Poly[] = [], inX = (i: number) => i > 0 && i < xs.length - 2, inZ = (j: number) => j > 0 && j < zs.length - 2;
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const [x0, e3] = xs[i], [x1, e1] = xs[i + 1], [z0, e0] = zs[j], [z1, e2] = zs[j + 1]; o.push({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], e: [inX(i) ? e0 : 0, inZ(j) ? e1 : 0, inX(i) ? e2 : 0, inZ(j) ? e3 : 0] }); } return o; };
const line = (id: string, a: P, b: P, hw: number): Line => ({ id, pts: [a, b], hw, cls: ST, ...old });
const open = (): Site => ({
  center: [100, 200], weight, ground, plain, region: box, split: cells, sizes: { [Z.Wild]: [8e7, 8e7], [Z.Place]: [8e7, 8e7], [Z.Industry]: [9e5, 4.6e4] },
  lines: [...VX.map(([x, h], i) => line('v' + i, [x, Z0], [x, Z1], h)), ...HZ.map(([z, h], i) => line('h' + i, [X0, z], [X1, z], h)), road('west', [[-1440, 1290], [-1050, 960], [-760, 560], [-560, 330], [X0, 300]], 6, RoadCls.Art, { ...old, ruin: .75 }), road('east', [[X1, 300], [820, 306], [1080, 360], [1440, 420]], 6, RoadCls.Art, { ...old, ruin: .75 })],
  zone: (x, z) => out(x, z) < 0 ? Z.Industry : Z.Wild, dense: (x, z) => out(x, z) < 0 ? 1 : 0, wild: (x, z) => out(x, z) < 0 ? .38 : .7, ruin: () => .74, worn: () => .85, marks: () => .25, turf: () => .6, farm: () => 'none', height: () => 16,
  trail: (x, z) => out(x, z) > 380, places: [pharma], place: within([['hy20:pharma', YARD]]), lit: () => true,
});
export const haiya20: SiteDef = { id: 'haiya20', siteKey: 'll:108.16041464,22.64315611', bounds: [-R, -R, R, R], top: 60, changesAt: [ALLY], open };
