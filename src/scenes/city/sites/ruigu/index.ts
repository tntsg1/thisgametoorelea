// 瑞谷市：战前的小城市，缺粮缺水缺电以后荒了两百年（373、384）。城里有香菱街 79 号图书馆（79 号避难所的地上入口）、五层商场，南郊有 417 号小镇和卡廷驿站。
// 规划见 plan.ts 和 docs/cloud/瑞谷市-规划.md；东边山里的炮兵阵地、山谷、爆炸点是另一个场地 east.ts。
import { clamp } from '../../../../shared/noise.ts';
import { Z, cutBy, within, type Site, type SiteDef } from '../../site.ts';
import { build, ruinAt } from './build.ts';
import { places } from './places.ts';
import { CITY_BOX, LAND, LINES, LOTS, SITE, denseAt, linkAt, slices, turfAt, weightAt, wildAt, zoneAt } from './plan.ts';
import { base, creekD, ground, plain, riverD } from './terrain.ts';

const place = within(LOTS.map(q => [q.id, q.p]));
/** 切分的范围：比完全归规划管的地方再大一圈，西边和落叶城的交界是一条直线 */
const REGION = LAND.map(([x, z]) => { const l = Math.hypot(x - 500, z - 1500); return [x + (x - 500) / l * 480, z + (z - 1500) / l * 480] as [number, number]; });
const open = (): Site => ({
  center: [600, -600], weight: weightAt, ground, plain, river: riverD, creek: creekD, region: REGION, lines: LINES, split: () => slices().reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  zone: (x, z) => zoneAt(x, z, place(x, z)), dense: denseAt, wild: wildAt, turf: turfAt, ruin: ruinAt, worn: (x, z) => clamp(.42 + .3 * wildAt(x, z)),
  // 引擎问街道时会给 240 米的外扩，那是给高架用的；这里的铁路和公路只要让开几十米
  keepOut: (x, z, m) => linkAt(x, z) < 12 + Math.min(m, 24),
  sizes: { [Z.Urban]: [3.4e5, 1.5e4], [Z.OldRes]: [3.2e5, 1.15e4], [Z.Estate]: [4e5, 3e4], [Z.Industry]: [4.4e5, 4.6e4], [Z.Village]: [6e5, 2.2e4], [Z.Place]: [3.4e5, 1.6e4] },
  farm: () => 'idle', build, places, place, lit: () => true,
});
const at = new Set<number>([...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const ruigu: SiteDef = { id: 'ruigu', siteKey: SITE, bounds: CITY_BOX, top: 68, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), open };
void base;
