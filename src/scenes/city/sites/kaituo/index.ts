// 开拓城一带：大荒漠东部工业区。0 号避难所的入口（工业大厦）、开拓者号残骸、黑石部落、联盟的营地和后来的开拓城。
// 只占废城网格里的几十格（见 src/shared/kaituo.ts），别的街区还是大荒漠那一套。规划和依据见 plan.ts，资料见 docs/cloud/资料-大荒漠.md。
import type { P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { hall, pit } from './hall.ts';
import { ground, patches, weight } from './land.ts';
import { BOX, SITE, T, dem, plain, plotAt } from './plan.ts';
import { tile } from './tile.ts';
import { tower } from './tower.ts';
import { town } from './town.ts';
import { tribe } from './tribe.ts';
import { crash, fallen, field, gun, v288 } from './war.ts';
import type { Fire } from '../../fx.ts';
import { LOTS } from './plan.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = (): number => 0, places = [tower, hall, tribe, fallen, crash, field, town, tile, gun, pit, v288];
const { crash: C, tribe: B, town: N, tower: W } = LOTS;
/** 部落的炊烟、打下来那天的火、坠毁的飞艇、反应堆炸掉以后冒的灰、大厦工地 */
const smoke: Fire[] = [
  { at: [[B.x - 60, B.z + 96, 60, .3, 3], [B.x + 210, B.z - 4, 50, .26, 3], [B.x + 40, B.z - 10, 80, .35, 20]], from: 1, to: T.raid, R: 500 },
  { at: [[B.x - 90, B.z + 20, 260, .8, 2], [B.x + 120, B.z + 60, 220, .7, 2], [B.x + 260, B.z - 30, 200, .6, 2], [LOTS.fallen.x, LOTS.fallen.z, 240, .7, 4]], from: T.raid, to: T.camp, black: true, R: 1600 },
  { at: [[C.x - 60, C.z - 20, 380, 1, 20], [C.x + 90, C.z - 30, 300, .85, 20], [N.x - 40, N.z - 150, 140, .5, 24]], from: T.ambush, to: T.blast, black: true, R: 2200 },
  { at: [[C.x - 30, C.z - 26, 420, .95, -12]], from: T.blast, to: T.name, R: 1800 },
  { at: [[N.x - 316, N.z - 250, 60, .3, 24], [N.x - 246, N.z - 180, 60, .3, 24]], from: T.three, to: 1e9, R: 600 },
];
const open = (): Site => ({ center: [0, -200], weight, ground, plain, lake: () => 1e9, region, lines: [], zone: (x, z) => plotAt(x, z) ? Z.Place : Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, dense: none, wild: () => .06, ruin: none, worn: () => .9, marks: none, debris: false, yards: false, cars: 0, alley: () => 1.7, places, place: (x, z) => plotAt(x, z) ? 'kaituo' : undefined, farm: () => 'none', lit: (_id, ch) => ch >= T.three });
const at = new Set<number>([...places.flatMap(p => p.changesAt), ...patches.flatMap(p => p.changesAt ?? []), ...smoke.flatMap(f => [f.from, f.to])]);
export const kaituo: SiteDef = { id: 'kaituo', siteKey: SITE, bounds: [...BOX], top: 920, changesAt: [...at].filter(c => c !== 1 && c < 9000).sort((x, y) => x - y), patches, smoke, open };
void [dem, W];
