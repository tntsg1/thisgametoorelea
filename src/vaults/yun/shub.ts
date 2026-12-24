// 云下市母巢脚下的地铁枢纽：分层、取景和说明。模型在 hub.ts，坑和菌柄的外形和地面共用 scenes/city/sites/yunxia/pit.ts。
// 原文写到的：云下市有母巢（267），企业一直没能除掉它（655），第 658 章列入第一批无害化处理的地区，第 709 章前后联盟在城里建了存档点，第 730 章开放定居点，第 855 章叫特区。
// 推测的：母巢在哪里、长什么样，枢纽有几层、三条线怎么走、坑底的菌室、企业留下的东西、清理的做法。
import type { Level, Room, Solid, Spec } from '../spec.ts';
import { HIVE, T } from '../../scenes/city/sites/yunxia/plan.ts';
import { lip } from '../../scenes/city/sites/yunxia/pit.ts';
/** 挖开的范围、岩体的边、枢纽外墙、圆形断口外面那圈方形大厅的边，都是离中心多远 */
export const HALF = 150, EDGE = 137, W = 132, S = 108;
/** 站厅、一号线、二号线、三号线的地面，菌室的地面 */
export const FY = [-6.8, -13.2, -19.6, -26, -62] as const, RISE = 6.4, SLAB = .9, PF = 1.1, TZ = 9;
export const LIVE: [number, number] = [-1e9, T.cured - 1], WILD: [number, number] = [-1e9, T.save - 1], WORK: [number, number] = [T.save, T.zone - 1], SAFE: [number, number] = [T.save, 1e9], DONE: [number, number] = [T.zone, 1e9];
/** 头顶是一公里多宽的菌伞，太阳照不进来，只有四周漏进来的散射光。坑口的亮处另外由 hub.ts 的 glow() 烘焙 */
const SKY: Level['sky'] = { y: 34, r: 190, ri: 98, c: [.3, .34, .38] }, on: Level['on'] = [1, 1], say = '第 658 章起无害化处理', lit: [number, number][] = [[-1e9, 630], [T.save, 720]];
export const LEVELS: Level[] = [
  { k: 1, y: FY[0], h: 5.5, r: 176, tag: '站厅', name: '站厅', open: 1, on, sky: SKY, lit, say },
  { k: 2, y: FY[1], h: 5.5, r: 176, tag: '一号线', name: '一号线站台与换乘厅', open: 1, on, sky: SKY, lit, say },
  { k: 3, y: FY[2], h: 5.5, r: 176, tag: '二号线', name: '二号线站台', open: 1, on, sky: SKY, lit, say },
  { k: 4, y: FY[3], h: 5.5, r: 176, tag: '三号线', name: '三号线站台与坑底', open: 1, on, sky: SKY, lit, say },
  { k: 5, y: FY[4], h: 33, r: 60, tag: '菌室', name: '坑底菌室', open: 1, on, sky: { y: 34, r: 190, ri: 1e4, c: [.45, .48, .52] }, side: true, lit, say },
];
const L0 = -1e9, C = T.cured, V = T.save, rooms: Record<number, Room[]> = {
  1: [['检票口', 0, 96], ['检票口', 0, -96], ['商铺', 78, 118], ['商铺', -78, -118], ['出入口', 118, 0], ['塌陷的断口', -60, 62], ['菌柄', 0, 0], ['伞菌丛', 74, -70, L0, V - 1], ['清理现场', 70, -74, V, T.zone - 1], ['观察平台', 0, 88, T.zone]],
  2: [['一号线站台', 112, 0], ['一号线站台', -112, 0], ['换乘通道', 72, 92], ['挂在断口上的列车', -96, -10], ['通风机房', 0, 121], ['菌索', -70, 62, L0, V - 1]],
  3: [['二号线站台', 0, 112], ['二号线站台', 0, -112], ['栽进坑里的列车', 8, 92], ['配电室', 121, 20], ['企业的探测桩', -88, 70, L0, V - 1], ['菌毯', 82, -60, L0, C - 1]],
  4: [['三号线站台', 112, 0], ['三号线站台', -112, 0], ['坑底的菌丘', 0, 58, L0, V - 1], ['枯死的菌丘', 0, 58, V], ['塌下来的楼板', -40, -56], ['水泵房', 0, 121], ['泡在水里的轨道', 116, 9]],
  5: [['菌根', 40, 10], ['孢囊柱', 0, 0], ['黑色黏液', 16, 14, L0, C - 1], ['垂下来的菌丝', -20, 22], ['被拖进来的列车', -26, -24], ['岩层', 104, -20]],
};
const about: Record<number, string> = {
  1: '三条地铁线在这里换乘，站厅占满整个街区的地下。中间被菌柄顶穿以后塌成一个大坑，剩下四周的检票口、商铺和出入口。伞菌从地砖缝里长出来，粗细不一的菌索越过断口往街上爬。第 709 章以后联盟来人清理，先拉灯、搭脚手架，把菌肉一块块锯下来运走。整座枢纽的样子是推测。',
  2: '一号线东西向穿过换乘厅。两侧站台离坑近的一头都断了，一节列车挂在断口上，后面的还停在站台边。自动扶梯通往上下两层。',
  3: '二号线南北向。南北两头各有一列车栽进坑里。企业试过很多办法都没能除掉这座母巢（第 655 章），这里留着远行队打下的探测桩和烧焦的地面；具体做过什么没有写，是推测。',
  4: '最深的一条线，东西向，轨道泡在渗水里。塌下来的楼板、轿车和混凝土堆在坑底，被菌肉裹成一座小丘，七股菌柄从小丘里拧着往上长，一直伸到四百多米高的伞盖下面。',
  5: '坑底再往下三十多米。七股菌柄的根从顶上穿下来，撑开成一间拱形的菌室，中间立着一根挂满孢囊的柱子，底下积着黑色黏液。书里没有写过这里，整间菌室是参照别处的母巢推测的。第 658 章以后全部枯死。',
};
export const HUB: Spec = {
  id: 'yxhive', anchor: 'yxs_hive', when: 630, at: { x: HIVE[0], z: HIVE[1], ground: [HIVE[0] + 190, HIVE[1]] }, title: '云下市母巢', sub: '塌陷的地铁枢纽，地下五层', noun: '分层', entry: [0, 0], levels: LEVELS, step: [0, 6, 12, 18, 11], dim: .42, ruin: .9, up: { 1: 0 }, big: 1.3, auto: [60, 240],
  see: { 1: [2, 3, 4], 2: [1, 3, 4], 3: [1, 2, 4], 4: [1, 2, 3], 5: [4] }, under: { 1: [2, 3, 4], 2: [3, 4], 3: [4], 4: [5], 5: [4] },
  regions: LEVELS.map(l => ({ level: l.k, x0: -HALF, z0: -HALF, w: HALF * 2, d: HALF * 2, h: l.k === 5 ? 33 : 6.3, n: l.k === 5 ? 160 : 340, cv: l.k === 5 ? 5 : 2.4, vy: 5, amb: [.14, .14, .14] as [number, number, number] })),
  open: [], hidden: ['ceil'], tall: ['顶', '柄上'], apron: [], core: [], bio: ch => [ch >= T.cured ? 1 : 0, 0],
  within(k, x, y, z) { const r = Math.hypot(x, z), a = Math.atan2(z, x); if (k === 5) return r < 40 - Math.max(0, y - 8) && y > .6; return Math.abs(x) < W - .6 && Math.abs(z) < W - .6 && r > lip(a, k) + (k === 4 ? 14 : .5) && y > .4; },
  view(k) { switch (k) { case 0: return { x: 8, y: -20, z: -18, d: 268, tilt: 50, heading: 24 }; case 5: return { x: 0, y: -46, z: 0, d: 150, tilt: 62, heading: 24 }; default: return { x: 0, y: FY[k - 1], z: 0, d: 330, tilt: 40, heading: 24 }; } },
  hole() { return [-HALF, -HALF, HALF, HALF, -68]; }, dig: { h: HALF + 4, east: HALF + 4, extra: 180, deep: 84, bed: -68 }, reach: 176,
  label: { 1: [-124, 40], 2: [-124, 40], 3: [-124, 40], 4: [-124, 40], 5: [-62, 24] }, solids: [1, 2, 3, 4].map((k): Solid => ({ lv: k, y0: FY[k - 1] - SLAB, y1: FY[k - 1], b: [-W, -W, W, -84] })).concat([{ lv: 5, y0: -66, y1: -28, b: [-EDGE, -EDGE, EDGE, 0] }]),
  rooms, about, note: '有母巢、企业除不掉它、第 658 章起无害化处理，按第 267、655、658 章；它的位置和样子，枢纽的分层、三条线的走向、坑底菌室和清理过程都是推测。',
};
