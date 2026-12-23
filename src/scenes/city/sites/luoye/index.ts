// 落叶城：军团的落叶营地（382–405）→ 改名后的工地和流民营地（422）→ 以火车站为中心的转运城市（517 起）。东边一公里外是航空陆战队的驻地，飞艇停在上面（377–409）。
// 规划见 plan.ts 和 docs/cloud/落叶城-规划.md。和瑞谷市共用坐标系，在 x = −5320 处接上。
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { Fire } from '../../fx.ts';
import { sdPoly } from '../../poly.ts';
import { places } from './places.ts';
import { AIR, BASE, BOX, CITY, FENCE, LINES, LOBES, POND, POW, SITE, STONE, creekAt, hwyAt, riverAt, weightAt } from './plan.ts';
import { CHANGES, ground, patch, plain } from './terrain.ts';
import { WRECKS, wreckPatch } from './wreckplan.ts';

const spots: [string, (x: number, z: number) => number][] = [['town', (x, z) => sdPoly(CITY, x, z)], ['camp', (x, z) => sdPoly(FENCE, x, z)], ['base', (x, z) => Math.hypot(x - BASE.x, z - BASE.z) - BASE.r - 90], ['air', (x, z) => Math.max(Math.abs(x - AIR.x) - AIR.L - 60, Math.abs(z - AIR.z) - 150)], ['pow', (x, z) => Math.hypot(x - POW.x, z - POW.z) - 210], ['stone', (x, z) => Math.hypot(x - STONE[0], z - STONE[1]) - 34], ['shore', (x, z) => Math.hypot(x + 6625, z + 6880) - 62], ...LOBES.map((l): [string, (x: number, z: number) => number] => [l.id, (x, z) => Math.hypot(x - l.x, z - l.z) - l.r])];
const place = (x: number, z: number, m: number) => spots.find(([, f]) => f(x, z) < m)?.[0];
const open = (): Site => ({
  center: [-8150, -2400], weight: weightAt, ground, plain, river: (x, z) => Math.min(riverAt(x, z)?.d ?? 1e4, x < -9780 && x > -10100 && z < -2780 && z > -2920 && hwyAt(x, z) < 60 ? Math.abs(x + 9945) - 118 : 1e4), creek: (x, z) => creekAt(x, z)?.d ?? 1e4, lake: (x, z) => Math.hypot(x - POND.x, z - POND.z) - POND.r + 60,
  region: [[-13000, -8000], [-5320, -8000], [-5320, 900], [-13000, 900]], lines: LINES, split: () => [{ p: [[-13000, -8000], [-5320, -8000], [-5320, 900], [-13000, 900]], e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => 0, marks: () => .45, farm: () => 'none', places, place, lit: () => true,
});
/** 冒烟的地方。404：火箭炮把驻地烧成火海；405：落叶营地打了一仗，山头和坡下还在冒烟；517 起是工厂的烟囱：[x, z, 烟囱高]，坐标和 town.ts 的厂房对齐 */
export const FLUES: Record<number, [number, number, number][]> = {
  517: [[-7633, -2427, 24], [-8655, -2436, 24], [-8640, -2734, 24], [-8822, -2396, 30], [-8881, -2531, 30], [-7254, -2711, 30], [-8004, -1699, 24], [-8793, -1751, 24], [-6991, -2835, 36], [-8516, -1643, 30], [-7532, -1685, 24]],
  556: [[-7201, -2540, 36], [-8324, -1613, 30], [-9097, -2678, 36], [-6836, -2972, 30], [-8033, -1505, 30], [-6799, -2431, 24], [-8412, -1520, 36], [-7628, -1334, 36], [-9397, -2651, 30]],
  618: [[-7892, -1408, 24], [-8228, -1366, 36], [-7737, -1240, 24], [-6674, -2661, 24], [-8894, -1312, 24], [-7470, -1296, 36], [-9012, -1416, 24], [-7181, -1345, 24]],
};
const ring = (n: number, R: number, x0: number, z0: number, h: number): [number, number, number, number][] => Array.from({ length: n }, (_, i) => { const a = i * 2.399, d = R * Math.sqrt((i + .5) / n); return [x0 + Math.cos(a) * d, z0 + Math.sin(a) * d, h * (.7 + i * 37 % 60 / 100), .5 + i % 4 * .09]; });
const down = (lift: boolean, n: number, h: number) => WRECKS.filter(w => w.lift === lift).slice(0, n).map((w, i): [number, number, number, number] => [w.x + 2, w.z, h * (.7 + i * 37 % 50 / 80), .5 + i % 3 * .1]);
const smoke: Fire[] = [
  { at: down(false, 12, 85), from: 376, to: 378, black: true }, { at: down(true, 12, 110), from: 402, to: 404, black: true },
  { at: ring(14, 118, BASE.x, BASE.z, 170), from: 404, to: 405, black: true }, { at: ring(8, 110, BASE.x, BASE.z, 70), from: 405, to: 407 },
  { at: [[-7610, -5080, 90, .6], [-7560, -5020, 70, .5], [-7690, -5060, 80, .55], [-7470, -4960, 60, .5], [-7330, -4560, 55, .45], [-7180, -4120, 75, .6], [-7420, -4300, 60, .5], [-7560, -4420, 50, .45]], from: 405, to: 406, black: true, R: 900 },
  ...Object.entries(FLUES).map(([c, q]): Fire => ({ at: q.map(([x, z, h], i) => [x, z, 70 + i * 47 % 70, .3 + i % 3 * .08, h]), from: +c, to: 1e9, R: 2200 })),
];
const changes = new Set<number>([...CHANGES, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const luoye: SiteDef = { id: 'luoye', siteKey: SITE, bounds: [...BOX], top: 46, changesAt: [...changes].filter(c => c > 1).sort((a, b) => a - b), patches: [patch(weightAt), wreckPatch], smoke, open };
