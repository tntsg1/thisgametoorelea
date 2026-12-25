// 巴威岛：故事开始时的渔镇 → 珊瑚城撤来的人住进帐篷和板房（668）→ 一排排楼盖好，帐篷营地变成学校（690）→ 外来的工人来修岛（781）→ 修好（804）→ 更大一点（1043）。
// 规划见 plan.ts，外形见 isle.ts，资料见 docs/cloud/资料-南部海域.md。
import type { Fire } from '../../fx.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { shore } from './isle.ts';
import { places } from './places.ts';
import { BOX, LINES, SITE, cityD } from './plan.ts';
import { ground, patches, plain, weightAt } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0;
const open = (): Site => ({ center: [300, -300], weight: weightAt, ground, plain, lake: shore, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => cityD(x, z) < m ? 'town' : undefined, lit: () => true });
/** 发电站的烟囱 */
const smoke: Fire[] = [{ at: [[915, -358, 34, .4, 22]], from: 1, to: 9999, R: 1400 }];
const changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to])]);
export const bawei: SiteDef = { id: 'bawei', siteKey: SITE, bounds: [...BOX], top: 420, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
