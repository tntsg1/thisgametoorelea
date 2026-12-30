// 洋流管道的规格：丰饶之都西堤的一处出水口正下方。平面见 yl.plan.ts，几何见 yl1.ts，水和管壁的着色见 tube.ts。
import type { Spec } from '../spec.ts';
import { deep } from '../hy/deep.ts';
import { AT, BAY, BED, PX, R, RO, TURN, Y3, YC, Z0, Z1, inPipe, rings } from './yl.plan.ts';
/** 坑往镜头这边挖到 380 米，斜着才看得到管底 */ const HOLE: [number, number, number, number] = [-PX, 0, PX, 380];
export const YANGLIU: Spec = { ...deep({
  id: 'yangliu', anchor: 'yangliu', at: { x: AT.x, z: AT.z, ground: [AT.x, AT.z], key: 'oasis:fengrao' }, turn: TURN, title: '洋流管道', sub: '丰饶之都西堤 · 管底在地下 192 米', entry: [0, 0], over: 160, big: 1.6, auto: [0, 0], front: true,
  look: { x: 0, y: YC + 62, z: 0, d: 430, tilt: 72, heading: 0 }, pit: HOLE, reach: 330, bed: BED, dig: { bare: 1, du: 6, s: 9 }, hidden: ['back', 'back水'],
  note: '落霞和大荒漠的地下有战前的洋流输送管道，把淡化过的海水送往大裂谷和大陆正中（第 502 章）；沙虫的巢穴和这些管道的走向重合（第 529 章）；河堤里的淡水取之不尽，流进去的脏水也会重新变干净，没有人知道原理（第 431 章）。管道的粗细、走向、净化环、检修道和检修车都是推测。',
  floors: [
    { tag: '主管', name: '洋流管道', y: Y3, h: R * 2, A: 60, B: 60, step: 0, up: 0, side: true, amb: .03, base: Y3 - BED, pit: HOLE, say: '第 502 章讲到它的来历', look: { x: 0, y: YC, z: 0, d: 172, tilt: 86, heading: 0 },
      zones: [{ x0: -52, z0: 0, w: 104, d: BAY, h: R * 2, n: 416, cv: 1.5, vy: 66, loop: true }],
      about: '内径一百米的主管，水占了下半边，一直往西北流。管壁由四米宽的合金管片拼成，每隔十二米一道环肋；管顶两条灯带，两侧是检修道，一侧走人，一侧跑检修车。每隔六百米一道净化环，水从环下的滤片中间穿过去，盐和泥沙被滤掉，过一道清一截，第三道以后已经是淡水。两百年没有人修，水照样在流，灯坏了一部分。书里只写了管道的来历和漏出来的是淡化过的海水，尺寸和净化的办法是推测。',
      rooms: [['检修道', -46, -8, -1e9, 1e9, 60], ['检修车道', 46, -8, -1e9, 1e9, 60], ['管顶灯带', 17, -30, -1e9, 1e9, 95], ['第一道净化环', 0, rings[0], -1e9, 1e9, 90]] },
  ],
  within: (_tag, x, y, z) => z < -1 && inPipe(x, y + Y3, z),
  label: { 主管: [RO + 6, 0] }, solids: [{ lv: 1, y0: YC - RO, y1: YC + RO, b: [-RO, -60, RO, 0] }],
}), tube: ch => ch >= -1 ? [1, 8, 1900, .5] : [0, 8, 2300, .62], span: [Z0, Z1], lock: true, soil: true, fine: 2, noun: '管段', times: [['战前', -1e9, -2], ['废土时期', -1, 500]] };
