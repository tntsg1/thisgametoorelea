// 拉肯号巡洋舰与飞鱼号、捍卫号驱逐舰。外形在 cruiser.ts 和 destroyer.ts，剖开的是拉肯号，内部在 cruiserin.ts
import { cruiser } from './cruiser.ts';
import { INNER, LAMPS } from './cruiserin.ts';
import { destroyer } from './destroyer.ts';
import { B } from './geo.ts';
import { SEA } from './naval.ts';
import { SEAIN } from './navalin.ts';
import type { Model } from './skin.ts';

const fleet: Model = {
  tol: .045, view: [46, 14, 1], cut: [-1, 0, 0, 0], lights: LAMPS, glow: { lo: [-9, 1.4, -88], hi: [.6, 27, 80], h: [.75, .55, .8], reach: 4, level: 3.2 }, inner: INNER,
  mats: { ...SEA, ...SEAIN },
  make(b: B) { cruiser(b); b.at([-30, 0, 34], 0, () => destroyer(b, { band: 'red' })); b.at([-52, 0, -8], 0, () => destroyer(b, { band: 'yel', one: true, aim: [.5, .5, Math.PI - .5, Math.PI - .5] })); },
  rows: [['拉肯号', '巡洋舰，专门对付驱逐舰', 773], ['飞鱼号、捍卫号', '驱逐舰', 773], ['全长', '拉肯号 172 米，驱逐舰 118 米', undefined, true], ['拉肯号主炮', '12 门 150 毫米速射炮', undefined, true], ['驱逐舰主炮', '8 门 150 毫米炮', undefined, true], ['动力', '燃油锅炉和汽轮机', undefined, true]],
  parts: [{ name: '拉肯号', at: [8.4, 9.6, 58], ch: 773 }, { name: '飞鱼号', at: [-30, 15.5, 53], dir: [0, 1, 0], ch: 773 }, { name: '捍卫号', at: [-52, 17, -9], dir: [0, 1, 0], ch: 773 }, { name: '三联装速射炮', at: [2.4, 14.6, 48.6], guess: true }, { name: '火控指挥仪', at: [1.2, 27.4, 20.4], guess: true }, { name: '100 毫米两用炮', at: [7.6, 13.4, -2], guess: true }, { name: '螺旋桨和舵', at: [4.4, 4.0, -74], guess: true },
    { name: '前锅炉舱', at: [0, 6.4, 9], inner: true, guess: true, r: 6 }, { name: '后锅炉舱', at: [0, 6.4, -14], inner: true, guess: true, r: 6 }, { name: '汽轮机和减速齿轮', at: [0, 5.8, -31], inner: true, guess: true, r: 6 }, { name: '前弹药库', at: [0, 6, 41], inner: true, guess: true, r: 7 }, { name: '扬弹筒', at: [0, 9, -46], inner: true, guess: true, r: 6 }, { name: '炮塔战斗室', at: [0, 16.6, 34.6], inner: true, guess: true, r: 4 }, { name: '驾驶台', at: [-1, 21, 23], inner: true, guess: true, r: 5 }, { name: '指挥舱', at: [-2, 7.4, 21], inner: true, guess: true, r: 5 }, { name: '船员住舱', at: [-2, 11, 54.6], inner: true, guess: true, r: 5 }, { name: '锚链舱', at: [-1, 7, 68.3], inner: true, guess: true, r: 5 }, { name: '舵机舱', at: [-1, 9.2, -76], inner: true, guess: true, r: 5 }, { name: '双层底油水舱', at: [0, 2.6, 25], inner: true, guess: true, r: 6 }],
  tick(t, n) { const r = n('rad'); if (r) r.rotation.y = t * .5; },
};
export const northfleet: Record<string, Model> = { v_northfleet: fleet };
