// 卫府（锦川行省南端，卫河北岸）：府庄（603 以前）→ 空村（604）→ 军事基地（702 开工、728 建成）→ 昆镇（736）→ 灰雾和尸潮（746–751）→ 卫府城（752 定名、764 五万人、907 十七万人）。
// 规划见 plan.ts，原文依据见 docs/cloud/资料-锦川行省.md。
import type { Fire, Ticker } from '../../fx.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { places } from './places.ts';
import { BOX, CITY, LINES, SITE, T, plain, sdPoly, weightAt } from './plan.ts';
import { ground, patches } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0;
const open = (): Site => ({ center: [1000, 1000], weight: weightAt, ground, plain, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => sdPoly(CITY, x, z) < m ? 'town' : undefined, lit: (_id, ch) => ch < T.gone || ch >= T.base });
/** 烧起来的车和帐篷：灰雾那几天（746–751）；城建起来以后，铁路边的厂冒烟 */
const smoke: Fire[] = [{ at: [[1900, 3300, 130, .8], [640, 3720, 110, .7], [1420, 3960, 120, .7], [160, 100, 90, .6], [-60, 3500, 100, .6]], from: T.fog, to: T.won, black: true, R: 3200 }, { at: [[2420, 3120, 60, .5]], from: T.won, to: 754, black: true, R: 900 }, { at: [[1760, -420, 90, .35, 24], [1900, -900, 90, .35, 24]], from: T.big, to: 9999, R: 1200 }];
/** 地标楼外墙上滚动的字幕（916）。屏的大小和位置是推测 */ const SAY = '来了就不想走的好地方', tickers: Ticker[] = [{ at: [1025, 569.07], up: 9.6, w: 75.6, h: 4.8, text: SAY, from: T.slogan, to: 1e9, speed: 3 }, { at: [1025, 558.07], up: 57, w: 40.8, h: 10, text: SAY, from: T.slogan, to: 1e9, speed: 4.5 }];
const changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to]), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const weifu: SiteDef = { id: 'weifu', siteKey: SITE, bounds: [...BOX], top: 330, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, tickers, open };
