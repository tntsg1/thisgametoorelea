// 薯条港：没有人的沙滩和雨林（630）→ 帐篷和土墙（666）→ 木码头和酒馆（677）→ 月族的草屋、窝棚（680、684）→ 高地基地（691）→ 木屋、商业街、西边工业区（717）→ 三层小洋房、市政厅、沿海大街（753 起）。
// 规划见 plan.ts，进度见 docs/cloud/进度-百越-薯条港.md。
import { Z, type Site, type SiteDef } from '../../site.ts';
import { sdPoly } from '../../poly.ts';
import { places } from './places.ts';
import { BOX, CITY, LINES, SITE, T, beach, weightAt } from './plan.ts';
import { ground, patches, plain } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const open = (): Site => ({
  center: [-60, -300], weight: weightAt, ground, plain, lake: beach, region, lines: LINES, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => 0, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => sdPoly(CITY, x, z) < m ? 'town' : undefined, lit: (_id, ch) => ch >= T.camp,
});
const changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const shutiao: SiteDef = { id: 'shutiao', siteKey: SITE, bounds: [...BOX], top: 45, changesAt: [...changes].filter(c => c > 1).sort((a, b) => a - b), patches, open };
