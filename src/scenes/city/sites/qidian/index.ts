// 松果木农庄（558 章写到，之前就有；到 613 章）和奇点城（614 改名，902 年二十万人），锦河市以东二十五公里。规划见 plan.ts，依据见 docs/cloud/资料-锦川行省.md。
import type { Fire } from '../../fx.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { BURN } from './slum.ts';
import { places } from './places.ts';
import { BOX, LINES, SITE, T, at, cityD, plain, un, weightAt, wetland } from './plan.ts';
import { ground, patches } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0;
const open = (): Site => ({ center: at(200, 600), wetland, weight: weightAt, ground, plain, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .9, farm: () => 'none', places, place: (x, z, m) => { const [s, t] = un(x, z); return cityD(s, t) < m ? 'town' : undefined; }, lit: (_id, ch) => ch >= T.farm });
/** 614–616 烧地的烟，汽水厂的蒸汽 */
const smoke: Fire[] = [{ at: BURN.map(([s, t], i): [number, number, number, number] => [...at(s, t), 60 + i * 17 % 50, .7]), from: T.name, to: T.square, R: 1200 }, { at: [[...at(1690, -556), 10, .4]], from: T.big, to: 9999, steam: true, R: 260 }];
const changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to]), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const qidian: SiteDef = { id: 'qidian', siteKey: SITE, bounds: [...BOX], top: 60, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
