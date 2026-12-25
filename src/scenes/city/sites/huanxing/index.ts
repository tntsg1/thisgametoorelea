// 环形岛（海鸥港）：贸易停了、码头空着、龙门吊拆进仓库（661）→ 淡水管道通水、复工（718）→ 岛外修浮动机场（721）→ 跑道头架起导弹（762）→ 越来越热闹（777）→ 长大（1043，推测）。
// 规划见 plan.ts，外形见 isle.ts，叠起来的房子见 stack.ts，工厂见 works.ts，资料见 docs/cloud/资料-南部海域.md。
import type { Fire } from '../../fx.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { on } from './isle.ts';
import { chimneys, places } from './places.ts';
import { BOX, OWN, SITE, T, face } from './plan.ts';
import { land } from './terrain.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0, { weightAt, ground, plain, patches } = land;
const open = (): Site => ({ center: [-900, -2300], weight: weightAt, ground, plain, lake: land.dry, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: none, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => land.dry(x, z) > -m ? 'town' : undefined, lit: () => true });
const a = face(OWN.power.s), c = on(OWN.power.s, OWN.power.t), at = (s: number, t: number): [number, number] => [c[0] + Math.cos(a) * s - Math.sin(a) * t, c[1] + Math.sin(a) * s + Math.cos(a) * t];
/** 电厂的烟囱一直冒烟，工厂的烟囱通水以后才冒（718） */
const smoke: Fire[] = [{ at: [-30, 0, 30].map((s): [number, number, number, number, number] => [...at(s, 74), 82, 1.1, 40]), from: 1, to: 9999, R: 3200 }, { at: chimneys.slice(0, 12).map(([x, z, h]): [number, number, number, number, number] => [x, z, h, .5, 22]), from: T.run, to: 9999, R: 2400 }];
const changes = new Set<number>([...patches.flatMap(q => q.changesAt ?? []), ...places.flatMap(q => q.changesAt), ...smoke.flatMap(f => [f.from, f.to])]);
export const huanxing: SiteDef = { id: 'huanxing', siteKey: SITE, bounds: [...BOX], top: 160, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
