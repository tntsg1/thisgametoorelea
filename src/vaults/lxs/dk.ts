// 沙漠底下断开的洋流管道和沙虫巢穴的规格。形状见 dk.plan.ts，几何见 dk1.ts，着色见 tube.ts。
import type { Spec } from '../spec.ts';
import { deep } from '../hy/deep.ts';
import { AT, R, REF, RO, SR, SB, SX, SZ, Y3, YC, ZB, ZE, hollow, sand } from './dk.plan.ts';
import { BAY, inPipe } from './yl.plan.ts';
const PX = 330, BED = YC - RO - 6, HOLE: [number, number, number, number] = [-PX, 0, PX, 380];
export const SHACHAO: Spec = { ...deep({
  id: 'shachao', anchor: 'shachao', at: { x: AT.x, z: AT.z, ground: REF }, since: -1, title: '沙虫巢穴', sub: '断开的洋流管道 · 管底在地下 192 米', entry: [0, 0], over: 160, big: 1.6, auto: [0, 0], front: true,
  look: { x: 34, y: -98, z: 0, d: 300, tilt: 78, heading: 0 }, pit: HOLE, reach: 330, bed: BED, dig: { bare: 1, du: 6, s: 9 },
  note: '大荒漠底下的洋流管道破裂以后，淡化过的海水渗进岩层，成了丰富的地下水（第 502 章）；沙虫的巢穴和这些管道的走向重合，79 号避难所的生物研究所查过一处，窝就长在破损的管道上（第 529 章）；沙虫像一条巨大的蚯蚓，不挪窝（第 422 章）。这一处的位置、深度、断口、洞道和积水的样子都是推测。',
  floors: [
    { tag: '断口', name: '断口和沙虫的窝', y: Y3, h: 150, A: 100, B: 60, step: 0, up: 0, side: true, amb: .012, base: Y3 - BED, pit: HOLE, say: '第 529 章讲到它', look: { x: 24, y: -118, z: 0, d: 168, tilt: 82, heading: 0 },
      zones: [{ x0: -58, z0: ZB, w: 178, d: -ZB, h: 152, n: 534, cv: 2.4, vy: 62 }],
      about: '沙漠底下一处塌开的断口。管顶和一侧的管片掉了下来，沙子从地面的沙坑漏进来，堆成四十多米高的沙堆，把管子堵死，后面的水流不过去，积成一潭深水，顺着裂口往岩层里渗。沙虫就把窝安在水边：洞壁上几个圆洞是它钻出来的，身子从右边的洞道里伸出来，翻过沙堆，钻进水里，头藏在水底。水边的沙地上常有辐射蝎。原文写到巢穴长在破损的管道上，断口的样子是推测。',
      rooms: [['沙堆', SX, -12, -1e9, 1e9, 82], ['积水', -34, -30, -1e9, 1e9, 50], ['沙虫的洞道', 170, -3, -1e9, 1e9, 100], ['窝', 86, -34, -1e9, 1e9, 74], ['塌下来的管片', -6, -14, -1e9, 1e9, 60]] },
    { tag: '主管', name: '没断的一段', y: Y3, h: R * 2, A: 60, B: 60, step: 0, up: 0, side: true, amb: .012, base: Y3 - BED, pit: HOLE, say: '第 502 章讲到它的来历', look: { x: -18, y: YC + 16, z: 0, d: 62, tilt: 87, heading: 0 },
      zones: [{ x0: -52, z0: 0, w: 104, d: BAY, h: R * 2, n: 416, cv: 1.5, vy: 66, loop: true }],
      about: '断口后面的管子还是好的，和丰饶之都底下那根一样粗。水不流了，净化环也停了，两百年以后只剩零星几盏灯亮着。',
      rooms: [['检修道', -46, -120, -1e9, 1e9, 60], ['停了的净化环', 0, -180, -1e9, 1e9, 90], ['不流动的水', -8, -128, -1e9, 1e9, 60], ['还亮着的灯', 36, -252, -1e9, 1e9, 70]] },
  ],
  within: (tag, x, y, z) => { const Y = y + Y3; return z < -1 && (tag === '主管' ? z < ZB && z > ZE && inPipe(x, Y, z) : z > ZB && Y > sand(x, z) && hollow(x, Y, z) < 0); },
  label: { 断口: [122, 0], 主管: [-RO - 8, 0] }, under: { 断口: ['主管'], 主管: ['断口'] },
  solids: [{ lv: 1, y0: Y3, y1: SB - 22, b: [-60, ZB, 120, 0] }, { lv: 2, y0: YC - RO, y1: YC + RO, b: [-RO, ZB - 60, RO, ZB] }],
}), see: { 1: [2], 2: [1] }, bore: [SX, SZ, SR + 2, SB + 9], tube: () => [2, .35, 900, .5], span: [ZE, 0], ruin: 1, lock: true, soil: true, tone: 'solid', fine: 2, noun: '一段' };
