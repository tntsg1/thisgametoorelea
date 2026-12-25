// 沙洲岛：南岸七万人的城 → 警卫队起义（761）→ 联盟登陆，北岸滩头、南边浅滩挨炮、公路炸断（762）→ 投降，雷达站、导弹发射架、电缆和淡水管道（764）→ 重建（781）→ 修好（804）→ 长大（1043，推测）。
// 规划见 plan.ts，外形见 isle.ts，资料见 docs/cloud/资料-南部海域.md。
import type { Fire } from '../../fx.ts';
import { centroid } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { fromF } from '../nanhai/ground.ts';
import { places } from './places.ts';
import { BOX, LINES, LOT, OUT, PORT, SITE, T, cityD } from './plan.ts';
import { land } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0, { weightAt, ground, plain, patches } = land;
const open = (): Site => ({ center: [0, -200], weight: weightAt, ground, plain, lake: land.dry, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => cityD(x, z) < m ? 'town' : undefined, lit: () => true });
const c = centroid(LOT.power), k = centroid(OUT.cannery), q = fromF(PORT.f, 500, -90), smoke: Fire[] = [{ at: [[c[0] - 70, c[1] - 90, 54, .7, 30]], from: 1, to: T.war, R: 2400 }, { at: [[c[0] - 70, c[1] - 90, 54, .7, 30]], from: T.calm, to: 9999, R: 2400 }, { at: [[k[0] + 110, k[1] - 20, 34, .4, 18]], from: 1, to: 9999, R: 1500 }, { at: [[c[0] + 110, c[1] - 44, 8, 1.6, 60], [q[0], q[1], 4, 1.1, 40], [2050, 700, 2, 1.2, 46], [1750, 1000, 2, 1, 36]], from: T.war, to: T.calm, R: 5200 }];
const changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to])]);
export const shazhou: SiteDef = { id: 'shazhou', siteKey: SITE, bounds: [...BOX], top: 220, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
