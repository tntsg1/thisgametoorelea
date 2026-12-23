// 拾荒营地“回收站”和旧战场（438、439）。平面和地面见 plan.ts，战场见 field.ts，营地见 camp.ts。
import type { P } from '../../poly.ts';
import { RoadCls, Z, road, within, type Site, type SiteDef } from '../../site.ts';
import { camp } from './camp.ts';
import { field } from './field.ts';
import { CAMP, R, ROAD, SITE, SPUR, WAR, ground, patch, plain, weightAt } from './plan.ts';

const box: P[] = [[-R, -R], [R, -R], [R, R], [-R, R]];
const open = (): Site => ({
  center: [0, 0], weight: weightAt, ground, plain, region: box, split: () => [{ p: box, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [8e7, 8e7], [Z.Place]: [8e7, 8e7] },
  lines: [road('track', ROAD, 3.2, RoadCls.Dirt, { from: CAMP, through: true }), road('spur', SPUR, 2.4, RoadCls.Dirt, { from: CAMP, through: true })],
  zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => 0, farm: () => 'none', trail: (x, z, id) => id === 'track' && Math.hypot(x, z) > 1500,
  places: [camp, field], place: within([['hs:camp', camp.poly!]]), lit: id => id === 'hs:camp',
});
export const huishou: SiteDef = { id: 'huishou', siteKey: SITE, bounds: [-R, -R, R, R], top: 17, changesAt: [WAR, CAMP], patches: [patch], open };
