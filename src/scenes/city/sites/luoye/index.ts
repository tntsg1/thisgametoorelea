// 落叶城：军团的落叶营地（382–405）→ 改名后的工地和流民营地（422）→ 以火车站为中心的转运城市（517 起）。东边一公里外是航空陆战队的驻地，飞艇停在上面（377–409）。
// 规划见 plan.ts 和 docs/cloud/落叶城-规划.md。和瑞谷市共用坐标系，在 x = −5320 处接上。
import { Z, type Site, type SiteDef } from '../../site.ts';
import { sdPoly } from '../../poly.ts';
import { places } from './places.ts';
import { AIR, BASE, BOX, CITY, FENCE, LINES, LOBES, POND, POW, SITE, STONE, creekAt, hwyAt, riverAt, weightAt } from './plan.ts';
import { CHANGES, ground, patch, plain } from './terrain.ts';

const spots: [string, (x: number, z: number) => number][] = [['town', (x, z) => sdPoly(CITY, x, z)], ['camp', (x, z) => sdPoly(FENCE, x, z)], ['base', (x, z) => Math.hypot(x - BASE.x, z - BASE.z) - BASE.r - 90], ['air', (x, z) => Math.max(Math.abs(x - AIR.x) - AIR.L - 60, Math.abs(z - AIR.z) - 150)], ['pow', (x, z) => Math.hypot(x - POW.x, z - POW.z) - 210], ['stone', (x, z) => Math.hypot(x - STONE[0], z - STONE[1]) - 34], ['shore', (x, z) => Math.hypot(x + 6625, z + 6880) - 62], ...LOBES.map((l): [string, (x: number, z: number) => number] => [l.id, (x, z) => Math.hypot(x - l.x, z - l.z) - l.r])];
const place = (x: number, z: number, m: number) => spots.find(([, f]) => f(x, z) < m)?.[0];
const open = (): Site => ({
  center: [-8150, -2400], weight: weightAt, ground, plain, river: (x, z) => Math.min(riverAt(x, z)?.d ?? 1e4, x < -9780 && x > -10100 && z < -2780 && z > -2920 && hwyAt(x, z) < 60 ? Math.abs(x + 9945) - 118 : 1e4), creek: (x, z) => creekAt(x, z)?.d ?? 1e4, lake: (x, z) => Math.hypot(x - POND.x, z - POND.z) - POND.r + 60,
  region: [[-13000, -8000], [-5320, -8000], [-5320, 900], [-13000, 900]], lines: LINES, split: () => [{ p: [[-13000, -8000], [-5320, -8000], [-5320, 900], [-13000, 900]], e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => 0, marks: () => .45, farm: () => 'none', places, place, lit: () => true,
});
const changes = new Set<number>([...CHANGES, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const luoye: SiteDef = { id: 'luoye', siteKey: SITE, bounds: [...BOX], top: 46, changesAt: [...changes].filter(c => c > 1).sort((a, b) => a - b), patches: [patch(weightAt)], open };
