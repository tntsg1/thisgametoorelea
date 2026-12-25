// 北岛：平时（721 以前）→ 宵禁、军舰进出（722）→ 登陆战，军港到城边被舰炮犁平（774）→ 废墟（776）→ 到处是工地（781）→ 修好、更大（804）→ 工业区（1043）。
// 规划见 plan.ts 和 docs/cloud/北岛-规划.md，资料见 docs/cloud/资料-南部海域.md。
import type { Fire } from '../../fx.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { shore } from './isle.ts';
import { places } from './places.ts';
import { BOX, LINES, SITE, T, cityD, navyD, yardD } from './plan.ts';
import { CHIM } from './heavy.ts';
import { ground, patches, plain, weightAt } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0;
/** 离水多远：填海填出来的军港、船厂也是地 */
const dry = (x: number, z: number): number => Math.max(shore(x, z), -navyD(x, z), -yardD(x, z));
const open = (): Site => ({ center: [0, 500], weight: weightAt, ground, plain, lake: dry, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => cityD(x, z) < m ? 'town' : undefined, lit: () => true });
/** 登陆战那两章，港口、军营、船厂在烧；平时电厂的烟囱冒烟 */
const smoke: Fire[] = [{ at: [[2260, 3300, 150, 1], [2420, 4200, 120, .9], [2900, 3500, 110, .8], [2700, 2300, 120, .8], [1800, 1900, 90, .7], [-2360, 3400, 100, .7]], from: T.war, to: T.ruin, black: true, R: 4200 }, { at: [[2320, 3500, 60, .4], [2850, 3900, 60, .4]], from: T.ruin, to: 778, black: true, R: 1200 }, { at: [[...CHIM[0], 150, .5, 92], [...CHIM[1], 150, .5, 92]], from: 1, to: T.war, R: 2200 }, { at: [[...CHIM[0], 150, .5, 92], [...CHIM[1], 150, .5, 92]], from: 778, to: 9999, R: 2200 }];
const changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to]), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const beidao: SiteDef = { id: 'beidao', siteKey: SITE, bounds: [...BOX], top: 420, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
