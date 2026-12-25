// 一号定居点：变种人的滩头阵地（601–786）→ 登陆营地（786）→ 浮动码头和集装箱营房（814）→ 集装箱小镇（819）→ 港口城市（899 起），东边是威兰特街（907）和航天产业园（1066）。
// 规划见 plan.ts，进度见 docs/cloud/进度-海涯-海岸.md。
import { Z, type Site, type SiteDef } from '../../site.ts';
import { sdPoly } from '../../poly.ts';
import type { Fire } from '../../fx.ts';
import { places } from './places.ts';
import { BOX, CITY, LINES, SITE, weightAt } from './plan.ts';
import { shoreD } from './plan.ts';
import { ground, patches, plain } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const open = (): Site => ({
  center: [-60, -300], weight: weightAt, ground, plain, lake: shoreD, region, lines: LINES, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => 0, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => sdPoly(CITY, x, z) < m ? 'town' : undefined, lit: (_id, ch) => ch >= 786,
});
/** 登陆那几天滩头的烟；内陆烧尸体的坑一直烧到 791 */ const smoke: Fire[] = [{ at: [[676, -4133, 95, .7], [734, -4109, 80, .6], [728, -4159, 70, .5]], from: 786, to: 791, black: true, R: 1400 }, { at: [[-620, -260, 90, .6], [240, -340, 110, .7], [900, -180, 80, .55], [1300, -520, 100, .6], [-1100, -90, 70, .5]], from: 786, to: 787, black: true, R: 1400 }];
const changes = new Set<number>([786, 787, 791, ...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const haiya1: SiteDef = { id: 'haiya1', siteKey: SITE, bounds: [...BOX], top: 90, changesAt: [...changes].filter(c => c > 1).sort((a, b) => a - b), patches, smoke, open };
