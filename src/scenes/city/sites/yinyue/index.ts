// 银月城：驼峰王国的港口城市，盖在河口的零碎小岛上。规划见 plan.ts，资料见 docs/cloud/资料-落霞行省.md。
import type { Fire } from '../../fx.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { css, line } from '../../paper.ts';
import { MC, mx } from './kit.ts';
import { BOX, dry, ground, plain, weight } from './land.ts';
import { SITE, isles } from './plan.ts';
import { cityPlace } from './town.ts';
import { marks } from './marks.ts';
import { port, smoke as stacks } from './port.ts';
import { east, smoke as mills } from './east.ts';
import { ruralPlace } from './rural.ts';

/** 大片水面、田地和铁路远看不涂成水泥灰 */ const bare = (p: Place): Place => ({ ...p, poly: [] });
const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0, places = [cityPlace, ...marks, bare(port), ...east.map(p => p.id === 'yy:lines' ? bare(p) : p), bare(ruralPlace)], WATER = css(mx(mx(MC.vaultBlue, MC.olive, .36), MC.graphite, .25, .62), .95);
const open = (): Site => ({ center: [-2000, 3700], weight, ground, plain, lake: dry, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => dry(x, z) > -m ? 'town' : undefined, lit: () => true,
  water: (g, v) => { /* 远处地形网格粗，窄水道靠贴图保持清楚 */ g.lineCap = 'butt'; for (const c of isles().canals) { if (c.p.every(q => q[0] < v.minX - 200 || q[0] > v.maxX + 200 || q[1] < v.minZ - 200 || q[1] > v.maxZ + 200)) continue; g.beginPath(); line(g, c.p); g.lineWidth = c.hw * 2; g.strokeStyle = WATER; g.stroke(); } } });
const smoke: Fire[] = [...stacks, ...mills];
export const yinyue: SiteDef = { id: 'yinyue', siteKey: SITE, bounds: [...BOX], top: 110, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), smoke, open };
