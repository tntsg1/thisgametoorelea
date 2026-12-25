// 岩山市遗址：群山里的度假城，战后空了两百年，被掠夺者占着；919 章南方军团在废楼里设了据点，921 章核弹在上空爆炸。
// 规划见 plan.ts，进度见 docs/cloud/进度-海涯-海岸.md。
import type { P } from '../../poly.ts';
import { Z, cutBy, type Site, type SiteDef } from '../../site.ts';
import type { Fire } from '../../fx.ts';
import { mossOf } from '../laishan/moss.ts';
import { TURN, build } from './build.ts';
import { places } from './places.ts';
import { BOX, HC, LINES, SITE, T, clamp, denseAt, lakeD, lotAt, noise2, rng, roadD, ruinAt, slices, smooth, weightAt, wildAt, wn, zoneAt } from './plan.ts';
import { burnt, creekD, ground, patches, plain } from './terrain.ts';

/** “天国”：601 章盖满全城，790 章前后被联军清掉，剩一层灰褐的干皮，到 860 章褪尽（heaven.ts 的进度） */
const veil = mossOf({ box: BOX, from: 601, to: 860, live: 789, veil: (x, z, ch) => ch > 789 || lakeD(x, z) < 4 ? 0 : clamp(.78 + .4 * noise2(x / 340, z / 340, 443)), husk: (x, z, ch) => ch < 790 || lakeD(x, z) < 4 ? 0 : (1 - (ch - 790) / 70) * clamp(.72 + .4 * noise2(x / 340, z / 340, 443)), edge: (x, z) => weightAt(x, z) * smooth(.02, .3, denseAt(x, z)) });
const REGION: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const open = (): Site => ({
  center: HC, weight: weightAt, ground, plain, lake: lakeD, creek: creekD, region: REGION, lines: LINES, split: () => slices().reduce(cutBy, [{ p: REGION, e: [0, 0, 0, 0] }]),
  zone: (x, z) => zoneAt(x, z, lotAt(x, z, 0)), dense: denseAt, wild: wildAt, turf: (x, z) => clamp(wildAt(x, z) + .25 + .2 * wn(x, z, 240, 441)), marks: (x, z) => clamp(.26 + .2 * wn(x, z, 520, 442)), ruin: ruinAt, worn: () => .7,
  sizes: { [Z.Urban]: [3.2e5, 1.5e4], [Z.OldRes]: [3e5, 1.2e4], [Z.Estate]: [3.6e5, 2.1e4], [Z.Place]: [3.2e5, 1.6e4] }, trail: (x, z, id) => id === 'jin' ? roadD(x, z) > 40 : denseAt(x, z) < .5, farm: () => 'none', over: (g, v) => { veil(g, v); burnt(g, v); }, build, places, place: lotAt, lit: () => true, turn: TURN, gloom: [601, 830, T.blast, 9999], ash: T.blast,
});
const r = rng(9210), fires = (n: number, R: number, h: number): [number, number, number, number][] => Array.from({ length: n }, (_, i) => { const a = i * 2.399, d = R * Math.sqrt((i + .5) / n); return [HC[0] + Math.cos(a) * d, HC[1] + Math.sin(a) * d, h * (.6 + r() * .8), .45 + r() * .4]; });
/** 核爆以后满城着火，两章以后只剩零星的烟；917 起掠夺者的几处营火 */
const smoke: Fire[] = [{ at: fires(34, 2300, 240), from: T.blast, to: T.blast + 1, black: true, R: 3200 }, { at: fires(20, 2000, 130), from: T.blast + 1, to: T.ash, black: true, R: 3000 }, { at: fires(8, 1500, 60), from: T.ash, to: 930, R: 2400 }, { at: [[60, 40, 26, .25], [-620, -900, 22, .22], [980, -420, 24, .22]], from: T.gang, to: T.blast }];
const at = new Set<number>([601, 790, 800, 815, 830, 845, 860, T.blast, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const yanshan: SiteDef = { id: 'yanshan', siteKey: SITE, bounds: [...BOX], top: 92, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches, smoke, open };
