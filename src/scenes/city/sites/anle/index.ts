// 安乐岛：海军后勤基地和潜艇工厂 → 珊瑚城的人来了（668）→ 山北坡挨了两发（726）→ 造“海螺”号潜母（730–764）→ 宵禁（761）→ 投降（764）→ 修好（804）→ 长大（1043，推测）。
// 规划见 plan.ts，外形见 isle.ts，资料见 docs/cloud/资料-南部海域.md。
import type { Fire } from '../../fx.ts';
import { centroid } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { fromF } from '../nanhai/ground.ts';
import { places } from './places.ts';
import { BOX, LINES, OUT, PITS, SITE, T, YARD, cityD } from './plan.ts';
import { land } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0, { weightAt, ground, plain, patches } = land;
const open = (): Site => ({ center: [0, -200], weight: weightAt, ground, plain, lake: land.dry, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => cityD(x, z) < m ? 'town' : undefined, lit: () => true });
const y = (s: number): [number, number] => fromF(YARD.f, s, -142), p = centroid(OUT.power), up = (s: number, h: number): [number, number, number, number, number] => [...y(s), h, .5, 22];
/** 老厂房和电厂的烟囱；726 章山北坡还在冒烟 */
const smoke: Fire[] = [{ at: [up(440, 45), up(610, 55), [p[0] - 10, p[1] - 84, 48, .6, 26]], from: 1, to: 9999, R: 2200 }, { at: PITS.map(([x, z]): [number, number, number, number, number] => [x, z, 2, 1.4, 60]), from: T.hit, to: T.hit + 1, R: 5200 }];
const changes = new Set<number>([...patches.flatMap(q => q.changesAt ?? []), ...places.flatMap(q => q.changesAt), ...smoke.flatMap(f => [f.from, f.to])]);
export const anle: SiteDef = { id: 'anle', siteKey: SITE, bounds: [...BOX], top: 620, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
