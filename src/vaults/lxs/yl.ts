// 洋流管道的规格：丰饶之都西堤的一处出水口正下方。平面见 yl.plan.ts，几何见 yl1.ts，水和管壁的着色见 tube.ts。
import type { Spec } from '../spec.ts';
import { deep } from '../hy/deep.ts';
import { AFTER, AT, BAY, BED, BEFORE, DD, HA, HD, HT, HX, HY, PUMP, PX, R, RO, SX, TANK, TURN, TW, VALVE, Y3, YC, Z0, Z1, hallAt, inPipe, rings } from './yl.plan.ts';
/** 坑往镜头这边挖到 380 米，斜着才看得到管底 */ const HOLE: [number, number, number, number] = [-PX, 0, PX, 380];
export const YANGLIU: Spec = { ...deep({
  id: 'yangliu', anchor: 'yangliu', at: { x: AT.x, z: AT.z, ground: [AT.x, AT.z], key: 'oasis:fengrao' }, turn: TURN, title: '洋流管道', sub: '丰饶之都西堤 · 管底在地下 192 米', entry: [0, 0], over: 160, big: 1.6, auto: [0, 0], front: true,
  look: { x: 0, y: YC + 62, z: 0, d: 430, tilt: 72, heading: 0 }, pit: HOLE, reach: 330, bed: BED, dig: { bare: 1, du: 6, s: 9 }, hidden: ['back', 'back水'],
  note: '落霞和大荒漠的地下有战前的洋流输送管道，把淡化过的海水送往大裂谷和大陆正中（第 502 章）；沙虫的巢穴和这些管道的走向重合（第 529 章）；河堤里的淡水取之不尽，流进去的脏水也会重新变干净，没有人知道原理（第 431 章）。管道的粗细、走向、净化环、检修道和检修车都是推测。',
  floors: [
    { tag: '河堤', name: '河堤里面', y: 0, h: 100, A: 46, B: 60, step: 0, up: 0, side: true, amb: .03, base: -BED, pit: HOLE, lit: [BEFORE, AFTER], say: '第 431 章讲到它的水', look: { x: 0, y: 44, z: 0, d: 190, tilt: 80, heading: 0 },
      zones: [{ x0: -35, z0: -DD - 1, w: 70, d: DD + 2, h: 96, n: 420, cv: 2.6, vy: 36 }],
      about: '河堤整圈是合金的，里面的淡水取之不尽，脏水流进去也会重新变干净。书里没有写里面的样子，这里按推测画成三间：最下面是泵房，六台大泵把净化大厅的水往上送；中间是阀廊，正中的玻璃房是控制室；最上面是蓄水仓，水从仓底的下水管回到堤脚，从出水口流进两边的水渠，浇灌堤外和堤里的麦田。两百年没有人修，灯坏了一多半，泵还在转。',
      rooms: [['泵房', 0, -20, -1e9, 1e9, 26], ['阀廊和控制室', 0, -4, -1e9, 1e9, 47], ['蓄水仓', 0, -4, -1e9, 1e9, 72], ['下水管', PUMP[0] - 3, -10, -1e9, 1e9, 9]] },
    { tag: '净化大厅', name: '净化大厅', y: HY, h: HT - HY, A: HX, B: 60, step: 0, up: 0, side: true, amb: .03, base: HY - BED, pit: HOLE, lit: [BEFORE, AFTER], say: '书里没有写到这里', look: { x: 0, y: HY + 20, z: 0, d: 200, tilt: 80, heading: 0 },
      zones: [{ x0: -HX - 1, z0: -HD - 1, w: HX * 2 + 2, d: HD + 2, h: HT - HY + 1, n: 640, cv: 3, vy: 16 }],
      about: '主管上方的一间拱顶大厅，宽一百八十米。两口取水井从大厅地面一直通到主管的管顶，四根吸水管插进水里，把水抽上来，经过两边二十座滤塔，再汇进正中的清水池；六根立管从池子里把干净水送进河堤。整间大厅是推测，书里只写了河堤里的水会重新变干净，没有人知道原理。',
      rooms: [['清水池', 0, -60, -1e9, 1e9, 4], ['滤塔', 66, -17, -1e9, 1e9, 28], ['取水井', SX, -2, -1e9, 1e9, -12], ['控制室', 0, -112, -1e9, 1e9, 22]] },
    { tag: '主管', name: '洋流管道', y: Y3, h: R * 2, A: 60, B: 60, step: 0, up: 0, side: true, amb: .03, base: Y3 - BED, pit: HOLE, say: '第 502 章讲到它的来历', look: { x: 0, y: YC, z: 0, d: 172, tilt: 86, heading: 0 },
      zones: [{ x0: -52, z0: 0, w: 104, d: BAY, h: R * 2, n: 416, cv: 1.5, vy: 66, loop: true }],
      about: '内径一百米的主管，水占了下半边，一直往西北流。管壁由四米宽的合金管片拼成，每隔十二米一道环肋；管顶两条灯带，两侧是检修道，一侧走人，一侧跑检修车。每隔六百米一道净化环，水从环下的滤片中间穿过去，盐和泥沙被滤掉，过一道清一截，第三道以后已经是淡水。两百年没有人修，水照样在流，灯坏了一部分。书里只写了管道的来历和漏出来的是淡化过的海水，尺寸和净化的办法是推测。',
      rooms: [['检修道', -46, -8, -1e9, 1e9, 60], ['检修车道', 46, -8, -1e9, 1e9, 60], ['管顶灯带', 17, -30, -1e9, 1e9, 95], ['第一道净化环', 0, rings[0], -1e9, 1e9, 90]] },
  ],
  within: (tag, x, y, z) => z < -1 && (/* y 是离这一层地面多高 */ tag === '主管' ? inPipe(x, y + Y3, z) : tag === '净化大厅' ? z > -HD && y > 0 && y + HY < HT && Math.abs(x) < hallAt(y + HY) : z > -DD && [PUMP, VALVE, TANK].some(q => Math.abs(x) < q[0] && y > q[1] && y < q[2] && (q !== TANK || y > TW + .5))),
  label: { 主管: [RO + 6, 0], 净化大厅: [HX + 8, 0], 河堤: [52, 0] }, under: { 河堤: ['净化大厅', '主管'], 净化大厅: ['河堤', '主管'], 主管: ['河堤', '净化大厅'] },
  solids: [{ lv: 1, y0: 0, y1: 100, b: [-46, -DD, 46, 0] }, { lv: 2, y0: HY, y1: HT, b: [-HX, -HD, HX, 0] }, { lv: 3, y0: YC - RO, y1: YC + RO, b: [-RO, -60, RO, 0] }],
}), tube: ch => ch >= -1 ? [1, 8, 1900, .5] : [0, 8, 2300, .62], span: [Z0, Z1], ruin: ch => ch >= -1 ? .6 : 0, lock: true, soil: true, tone: 'solid', fine: 2, noun: '管段', times: [['战前', -1e9, -2], ['废土时期', -1, 500]] };
