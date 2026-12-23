// 瑞谷市：战前的小城市，缺粮缺水缺电以后荒了两百年（373、384）。城里有香菱街 79 号图书馆（79 号避难所的地上入口）、五层商场，南郊有 417 号小镇和卡廷驿站。
// 规划见 plan.ts 和 docs/cloud/瑞谷市-规划.md；东边山里的炮兵阵地、山谷、爆炸点在 eastplan.ts 和 east.ts。
import { clamp } from '../../../../shared/noise.ts';
import { Z, cutBy, within, wn, type Site, type SiteDef } from '../../site.ts';
import { build, ruinAt } from './build.ts';
import { places } from './places.ts';
import { LAND, LINES, LOTS, SITE, denseAt, linkAt, slices, turfAt, weightAt, wildAt, zoneAt } from './plan.ts';
import { eastGround, eastPatches, eastWeight } from './eastplan.ts';
import { campPatch, creekD, ground as city, plain, riverD } from './terrain.ts';
import type { Ground } from '../../../../../contracts/world.ts';

/** 7.4 公里以东和 6.4 公里以北只有山里几十小块，没有街道和通用的楼 */
const hills = (x: number, z: number) => x > 7400 || z < -6400, g0: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }, weight = (x: number, z: number) => hills(x, z) ? eastWeight(x, z) : weightAt(x, z), ground = (x: number, z: number, g: Ground) => hills(x, z) ? eastGround(x, z, g) : city(x, z, g);
const OPEN = new Set(['shengdao', 'zhongshan', 'dongyi', 'xiyi', 'xier', 'nanyi', 'w1', 'w3', 'd_417', 'xiangling', 'fuji', 'swroad']), place = within(LOTS.map(q => [q.id, q.p]));
/** 切分的范围：比完全归规划管的地方再大一圈，西边和落叶城的交界是一条直线 */
const REGION = LAND.map(([x, z]) => { const l = Math.hypot(x - 500, z - 1500); return [x + (x - 500) / l * 480, z + (z - 1500) / l * 480] as [number, number]; });
/** 引擎自动切出来的街，按中点的分区决定画不画。这三条的中点落在手工场地里，不处理的话整条街都会丢掉，只剩一条空地。中点按周围的分区算，街在场地边上断开 */
const KNOTS: [number, number][] = [[1587.5, -736.5], [-4043.5, 2484.5], [-1758.5, -2137]];
const open = (): Site => ({
  center: [600, -600], weight, ground, plain: (x, z) => hills(x, z) ? (eastGround(x, z, g0), g0.h) : plain(x, z), river: (x, z) => hills(x, z) ? 1e4 : riverD(x, z), creek: (x, z) => hills(x, z) ? 1e4 : creekD(x, z), region: REGION, lines: LINES, split: () => slices().reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  zone: (x, z) => zoneAt(x, z, KNOTS.some(q => Math.hypot(x - q[0], z - q[1]) < 3) ? undefined : place(x, z)), dense: denseAt, wild: wildAt, turf: turfAt, ruin: ruinAt, worn: (x, z) => clamp(.42 + .3 * wildAt(x, z)),
  // 引擎问街道时会给 240 米的外扩，那是给高架用的；这里的铁路和公路只要让开几十米
  keepOut: (x, z, m) => hills(x, z) || linkAt(x, z) < 12 + Math.min(m, 24),
  sizes: { [Z.Urban]: [3.4e5, 1.5e4], [Z.OldRes]: [3.2e5, 1.15e4], [Z.Estate]: [4e5, 3e4], [Z.Industry]: [4.4e5, 4.6e4], [Z.Village]: [6e5, 2.2e4], [Z.Place]: [3.4e5, 1.6e4] },
  // 出城以后有人走的只有几条：去小镇、驿站的和省道，别的路头都长满了草
  trail: (x, z, id) => !(id && OPEN.has(id)) && denseAt(x, z) < .64 + .16 * wn(x, z, 210, 47),
  farm: () => 'none' /* 荒田由 terrain.ts 的 fields 画在地形里 */, build, places, place, lit: () => true,
});
const at = new Set<number>([...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const ruigu: SiteDef = { id: 'ruigu', siteKey: SITE, bounds: [-5320, -9200, 19400, 9600], top: 68, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches: [...eastPatches, campPatch], open };
