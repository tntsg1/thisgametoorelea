// 0 号避难所的规格：地图上从工业大厦底下剖开看，图鉴里也有。平面见 v0.plan.ts，几何见 v0kit.ts、v0a.ts（漏斗厅、门前、大厅）、v0b.ts（大道、X 区、走廊和机房）、v0c.ts（X-13、反应堆）。
import type { Spec } from '../spec.ts';
import { deep } from '../hy/deep.ts';
import { ARCH, AT, BAT, BX, CORE, CRY, CTL, FUN, H, HOME, inside, MEET, OFFICE, PLAY, ROOMS, SRV, TURN, YB, YV } from './v0.plan.ts';
const mid = (r: number[]): [number, number] => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], rm = (n: string, r: number[]): [string, number, number] => [n, ...mid(r)];
const LIT: [number, number][] = [[-1e9, 508], [509, 511], [512, 630]];
export const S0: Spec = { ...deep({
  id: 'v0', anchor: 'v0', at: AT, turn: TURN, title: '0 号避难所', sub: '大荒漠 · 工业大厦地下', entry: [0, 0], over: 900, big: 1.8, auto: [24, 60],
  look: { x: 252, y: YV + 40, z: -10, d: 640, tilt: 58, heading: 0 }, pit: [-46, -104, 530, 62], reach: 135, front: true, tall: ['shaft'], hidden: ['near'],
  note: '漏斗形的厅、小电梯、齿轮门、旁边的通道、大厅、窄走廊、X-13、管理者办公室、裹着反应堆的母巢、冷却剂和没有完工这几件事按第 505–512 章。深度、尺寸、别的 X 区、主机房、蓄电池、冷却剂罐和母巢出现的早晚是推测。第 512 章约一万吨当量的炸弹在里面炸开，之后画的是塌掉的样子，灯光只为看清轮廓。',
  floors: [
    { tag: 'B2', name: '大厦地下二层', y: YB, h: FUN.h, A: 36, B: 36, step: 1e4, up: 1e4, lit: [[-1e9, -1], [1, 630]], amb: .17, say: '工业大厦底下', base: FUN.deep + 2.1, look: { x: 0, y: YB, z: 0, d: 92, tilt: 48 }, pit: [-46, -46, 46, 46], zones: [{ x0: -36, z0: -36, w: 72, d: 72, y: -FUN.deep, h: FUN.h + FUN.deep, n: 520, cv: .8 }],
      about: '避难所的入口藏在工业大厦地下二层的正中（第 506 章）。整个厅像一只嵌在地里的漏斗，一圈圈台阶往下收，四条走廊从四面通到中间那部小电梯，看着像没装座椅的环形剧场。大荒漠里雨水时有时无，墙上长过藤蔓，又都枯了，墙角是一片片霉斑。电梯先扫描来人的身份，再决定开不开门。',
      rooms: [['电梯', 0, 0], ['台阶', 14, -14], ['走廊', -26, 0], ['走廊', 26, 0], ['走廊', 0, -26], ['枯藤', -21, -21]] },
    { tag: '主层', name: '避难所', y: YV, h: H.core, A: 526, B: 96, step: 1e4, up: 1e4, lit: LIT, amb: .075, say: '只有一层', look: { x: 254, y: YV + 2, z: -18, d: 455, tilt: 52 }, pit: [-24, -104, 530, 62],
      zones: [{ x0: -2, z0: -9, w: 151, d: 20, h: 7, n: 900, cv: .8 }, { x0: 149, z0: -22, w: 57, d: 44, h: 11, n: 420, cv: .8 }, { x0: 175, z0: -90, w: 225, d: 68, h: 9.5, n: 1050, cv: 1.1 }, { x0: 206, z0: 1, w: 240, d: 44, h: 9, n: 1100, cv: .9 }, { x0: 400, z0: -92, w: 94, d: 49, h: 8.6, n: 620, cv: .8 }, { x0: 446, z0: -24, w: 68, d: 48, h: 18, n: 520, cv: .9 }],
      about: '第 0 号，不在编号序列里：计划开了头就停了，钱花掉不到两成，真正完工的只有大厅、X-13、动力室和几条走廊，别的 X 区还是毛坯的石洞（第 508、512 章；毛坯的样子是推测）。电梯下来迎面是关着的齿轮门，旁边的通道开着。大厅的终端管着各处的门；左边一道合金门通向窄走廊和一排 X 区。第 330 章前后有人把母巢扔在反应堆上，此后菌斑一路长到大厅，只有 X-13 开着正压，里面还是干净的。第 509 章冷却剂从顶上灌下来，把母巢冻住，灯也换成备用电源；第 512 章整座被炸塌。',
      rooms: [['电梯', 0, 0], ['齿轮门', 16, 0], ['没修完的主隧道', 80, 0], ['旁边的通道', 80, 7], ['大厅', 184, 4], ['终端', 155, -9], ['合金门和窄走廊', 180, -32], ['X 区大道', 288, -54], ...[0, 1, 2, 3, 4, 5].flatMap((i): [string, number, number][] => [[`X-${i * 2 + 1}（毛坯）`, BX(i), -74], [`X-${i * 2 + 2}（毛坯）`, BX(i), -37]]), ['X-13 的门', 400, -54], rm('档案室', ARCH), rm('摆折叠椅的房间', MEET), rm('生活区和休眠舱', HOME), rm('神经连接室', PLAY), ['拐角', 300, 38], rm('管理者办公室', OFFICE), rm('主机房', SRV), rm('备用蓄电池', BAT), rm('冷却剂罐', CRY), rm('动力室控制间', CTL), ['反应堆', CORE.x, CORE.z]] },
  ],
  within: (tag, x, y, z) => tag === 'B2' ? (Math.hypot(x, z) < FUN.R || Math.min(Math.abs(x), Math.abs(z)) < 1.9 && Math.max(Math.abs(x), Math.abs(z)) < 34.4) && y > -FUN.deep - .2 && y < FUN.h : inside(x, y, z),
  solids: [{ lv: 1, y0: YB - FUN.deep - .5, y1: YB + FUN.h, c: [0, 0, FUN.R] }, ...ROOMS.map(([r, h]) => ({ lv: 2, y0: YV - .5, y1: YV + h, b: r })), { lv: 2, y0: YV - .5, y1: YV + H.core, c: [CORE.x, CORE.z, CORE.r2] }],
}), ruin: ch => ch < 1 ? .15 : ch < 512 ? .45 : 1, times: [['停工', -1e9, -1], ['母巢', 330, 507], ['冻住', 509, 510], ['炸塌', 512, 513]] };
