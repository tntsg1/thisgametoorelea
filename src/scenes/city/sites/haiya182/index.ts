// 堡垒镇（原来是 182 号避难所的地表前哨，后来的两万人聚居地）：外圈排屋围成的高墙、窄巷、广场。788 章以前北侧完整，被变种人占着；788 起北侧被机炮打垮，联盟在广场扎营清理地下的 182 号避难所；797 以后没有人。
// 规划见 plan.ts，进度见 docs/cloud/进度-海涯-海岸.md。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { mix, smooth } from '../../../../shared/noise.ts';
import { Z, wn, type Site, type SiteDef } from '../../site.ts';
import type { Fire } from '../../fx.ts';
import { dem } from './dem.ts';
import { places } from './places.ts';
import { BOX, LINES, LV, RIM, SITE, SQUARE, T, hills, sdPoly, trackD, weightAt } from './plan.ts';

const height = (x: number, z: number): number => { const d = sdPoly(RIM, x, z), out = mix(LV - .3, dem(x, z) + hills(x, z) + .8 * wn(x, z, 90, 191), smooth(8, 190, d)); return d < 6 ? LV + .1 * wn(x, z, 40, 192) * smooth(0, -20, d) : out; };
function ground(x: number, z: number, g: Ground): void {
  const d = sdPoly(RIM, x, z); g.h = height(x, z); g.water = -Infinity; if (d < 0) { g.veg = sdPoly(SQUARE, x, z) < 0 ? 0 : .04; g.surf = Surf.Dirt; g.surfW = .9; return; }
  const n = wn(x, z, 70, 193), open = smooth(9, 26, d + 8 * n) * smooth(3.4, 8, trackD(x, z)); g.veg = open; if (open < .5) { g.surf = n > 0 ? Surf.Dirt : Surf.DryGrass; g.surfW = .8; } else { g.surf = Surf.Forest; g.surfW = .55; }
}
const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const open = (): Site => ({
  center: [0, 0], weight: weightAt, ground, plain: height, lake: () => 1e4, region, lines: LINES, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .8, ruin: () => 0, worn: () => 1, marks: () => 0, farm: () => 'none', places, place: (x, z, m) => sdPoly(RIM, x, z) < m ? 'town' : undefined, lit: (_id, ch) => ch >= 788 && ch < 797,
});
/** 788–789 北边一片还在冒烟 */ const smoke: Fire[] = [{ at: [[-46, -150, 90, .7], [18, -118, 70, .6], [62, -160, 110, .8], [-12, -82, 60, .5], [96, -96, 70, .5]], from: T.fall, to: T.calm, black: true }, { at: [[30, -140, 60, .4], [-60, -110, 50, .35], [70, -70, 45, .3]], from: T.calm, to: 791 }];
const changes = new Set<number>([...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const haiya182: SiteDef = { id: 'haiya182', siteKey: SITE, bounds: [...BOX], top: 90, changesAt: [...changes].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
