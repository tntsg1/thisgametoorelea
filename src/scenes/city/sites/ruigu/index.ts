// 瑞谷市：战前的小城市，缺粮缺水缺电以后荒了两百年（373、384）。城里有香菱街 79 号图书馆（79 号避难所的地上入口）、五层商场，南郊有 417 号小镇和卡廷驿站。
// 规划见 plan.ts 和 docs/cloud/瑞谷市-规划.md；东边山里的炮兵阵地、山谷、爆炸点在 eastplan.ts 和 east.ts。
import { clamp } from '../../../../shared/noise.ts';
import { Z, cutBy, within, wn, type Site, type SiteDef } from '../../site.ts';
import { build, ruinAt } from './build.ts';
import { places } from './places.ts';
import { LAND, LINES, LOTS, SITE, denseAt, linkAt, slices, turfAt, weightAt, wildAt, zoneAt } from './plan.ts';
import { eastGround, eastPatches, eastWeight, spotOf } from './eastplan.ts';
import { GUNS } from './dem.ts';
import { clearAt } from './scrline.ts';
import type { Fire } from '../../fx.ts';
import { campPatch, creekD, ground as city, plain, riverD } from './terrain.ts';
import type { Ground } from '../../../../../contracts/world.ts';

/** 7.4 公里以东和 6.4 公里以北只有山里几十小块，没有街道和通用的楼 */
const hills = (x: number, z: number) => x > 7400 || z < -6400, g0: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }, weight = (x: number, z: number) => hills(x, z) ? eastWeight(x, z) : weightAt(x, z), ground = (x: number, z: number, g: Ground) => hills(x, z) ? eastGround(x, z, g) : city(x, z, g);
const OPEN = new Set(['shengdao', 'zhongshan', 'dongyi', 'xiyi', 'xier', 'nanyi', 'w1', 'w3', 'd_417', 'xiangling', 'fuji', 'swroad']), place = within(LOTS.map(q => [q.id, q.p]));
/** 切分的范围：比完全归规划管的地方再大一圈，西边和落叶城的交界是一条直线 */
const REGION = LAND.map(([x, z]) => { const l = Math.hypot(x - 500, z - 1500); return [x + (x - 500) / l * 480, z + (z - 1500) / l * 480] as [number, number]; });
const open = (): Site => ({
  center: [600, -600], weight, ground, plain: (x, z) => hills(x, z) ? (eastGround(x, z, g0), g0.h) : plain(x, z), river: (x, z) => hills(x, z) ? 1e4 : riverD(x, z), creek: (x, z) => hills(x, z) ? 1e4 : creekD(x, z), region: REGION, lines: LINES, split: () => slices().reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  zone: (x, z) => zoneAt(x, z, place(x, z)), dense: denseAt, wild: wildAt, turf: turfAt, marks: (x, z) => clamp(.3 + .22 * wn(x, z, 520, 61)), ruin: ruinAt, worn: (x, z) => clamp(.42 + .3 * wildAt(x, z)),
  // 引擎问街道时会给 240 米的外扩，那是给高架用的；这里的铁路和公路只要让开几十米
  keepOut: (x, z, m) => hills(x, z) || linkAt(x, z) < 12 + Math.min(m, 24) || clearAt(x, z, Math.min(m, 16)),
  sizes: { [Z.Urban]: [3.4e5, 1.5e4], [Z.OldRes]: [3.2e5, 1.15e4], [Z.Estate]: [4e5, 3e4], [Z.Industry]: [4.4e5, 4.6e4], [Z.Village]: [6e5, 2.2e4], [Z.Place]: [3.4e5, 1.6e4] },
  // 出城以后有人走的只有几条：去小镇、驿站的和省道，别的路头都长满了草
  trail: (x, z, id) => !(id && OPEN.has(id)) && denseAt(x, z) < .64 + .16 * wn(x, z, 210, 47),
  farm: () => 'none' /* 荒田由 terrain.ts 的 fields 画在地形里 */, build, places, place, lit: () => true,
});
/** 冒烟的地方：坠机（376）、烧了一夜的山火（380）、通讯点院里的浓烟（399）、断翼和运输机（402）、被还击的炮位（402、403） */
const B = spotOf('blast'), smoke: Fire[] = [
  { at: [[-1798, -2124, 120, .8]], from: 376, to: 378, black: true },
  { at: [[B.x + 40, B.z - 60, 260, .6], [B.x - 95, B.z + 20, 210, .55], [B.x + 10, B.z + 105, 190, .5], [B.x + 120, B.z + 50, 160, .45]], from: 380, to: 381, R: 700 },
  { at: [[2440, 866, 95, .85], [2405, 846, 70, .6]], from: 399, to: 401, black: true },
  { at: [[-4504, -3050, 150, .85], [-4464, -3078, 90, .7]], from: 402, to: 404, black: true }, { at: [[-3562, -3420, 120, .8]], from: 402, to: 404, black: true },
  { at: GUNS.slice(0, 32).map(([x, z], i): [number, number, number, number] => [x + 4, z - 3, 80 + i * 37 % 90, .5 + i % 4 * .08]), from: 403, to: 405, black: true, R: 6500 },
];
const at = new Set<number>([...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const ruigu: SiteDef = { id: 'ruigu', siteKey: SITE, bounds: [-5320, -9200, 19400, 9600], top: 68, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches: [...eastPatches, campPatch], smoke, open };
