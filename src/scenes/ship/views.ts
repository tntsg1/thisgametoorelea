// 资料卡里和钢铁之心号有关的按钮：从头看一遍“跳伞抢飞艇”，或者飞到艇身某一处去看。
import type { World } from '../../../contracts/world.ts';
import { berth } from './fleet.ts';

/** 名字、第几章、几点、眼睛在艇上的哪里、看艇上的哪里 [艇首方向, 右舷, 高]，米 */
type Spot = [name: string, ch: number, hour: number, eye: [number, number, number], at: [number, number, number]];
const spot = ([name, ch, hour, e, a]: Spot) => ({ name, go(w: World) {
  const b = berth(ch); if (!b) return; w.setChapter(ch); w.set({ hour, weather: 'clear' }); const c = Math.cos(b.a), d = Math.sin(b.a), f = (q: number[]) => [b.x + q[0] * c - q[1] * d, b.z + q[0] * d + q[1] * c, b.y(ch) + q[2]], p = f(e), q = f(a), dx = q[0] - p[0], dz = q[1] - p[1], D = Math.hypot(dx, dz), h = p[2] - q[2];
  void w.flyTo({ siteKey: b.key, x: q[0], z: q[1], y: q[2] - w.groundAt(b.key, q[0], q[1]), distance: Math.hypot(D, h), tilt: Math.atan2(D, h) * 57.29578, heading: Math.atan2(dx, -dz) * 57.29578 });
} });
const SPOTS: Spot[] = [
  ['全貌', 385, 10, [430, 330, -20], [10, 0, -4]], ['艇首的十二门炮', 385, 9, [338, 92, -58], [196, 0, -20]], ['肚子底下的炮塔', 385, 10, [190, 104, -122], [88, 0, -36]], ['护盾发生器和艇名', 385, 9, [140, 128, 26], [94, 20, 6]], ['排烟岛和散热片', 385, 11, [-196, 132, 108], [-92, 10, 34]], ['桨和进气口', 385, 9, [148, 150, 30], [42, 84, 8]],
  ['右翼断了', 404, 10, [150, 240, 90], [20, 0, 0]], ['吊着翼修', 407, 10, [200, 330, 60], [20, 0, 0]], ['迫降在开拓城边上', 510, 15, [330, 260, 60], [0, 0, -10]], ['停在榆木区边上', 518, 15, [430, 330, 40], [0, 0, -20]], ['锦河市郊', 590, 9, [-420, 330, 120], [0, 0, 0]], ['和忠诚号并排', 745, 15, [420, -300, -60], [0, 0, -10]],
];
const battle = { name: '从头看一遍', go(w: World) { w.emit('open', { panel: 'battle' }); } };
/** 时间轴上的记号：第几章、点了演什么 */
export const SCENES = [{ ch: 402, name: '跳伞抢飞艇', to: '第 402–404 章', panel: 'battle' }] as const;
export const SHIP_TOURS = [
  { at: ['gangtiezhixin', 'luoye', 'luoye_ridge', 'luoye_marine'], title: '大场面：跳伞抢飞艇', note: '第 402–404 章，压成两分多钟从头演到尾。镜头自动走，拖动就变成自己看，也能暂停、往回拖。飞机怎么排、人从哪里跑到哪里是推测。', list: [battle] },
  { at: ['gangtiezhixin'], title: '飞过去看', note: '它跟着故事换地方，点了会把时间轴移到那一章。腹部和两舷的炮塔、护盾发生器、排烟岛、散热片的样子和位置是推测，书里没有写。', list: SPOTS.map(spot) },
];
