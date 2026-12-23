// 79 号避难所的楼层、取景和说明。城市在 c79.ts，入口和空中街区在 e79.ts，研究区、装备库、底层在 f79.ts。
// 原文：入口在市立图书馆二楼书架后的升降梯，隧道从四人并行渐宽到两条车道，尽头是齿轮门（384、385）；过了缓冲室和走廊是十数米高的落地窗，方方正正的大厦像直尺一样往下延伸，
// 入口在整座城的最高处（385）；数百米高的回廊、楼间天桥、乳白色的穹顶光（386）；市中心银白色的研究区，正下方是装备库（385、396）；大厦最底层几百平米的房间里放着十二台黑箱（397）。深度、直径和楼距是推测。
import type { Level, Room, Spec } from './spec.ts';
/** 城市地面、每段楼高（三层）、内壁半径、内壁段数、穹顶起拱高度（离城市地面）、穹顶矢高 */
export const Y0 = -420, MH = 12.6, FH = 4.2, RW = 196, NW = 24, YS = NW * MH, DOME = 56;
/** 楼距、半宽、高楼和矮楼的段数、研究楼半径和段数 */
export const PITCH = 52, HALF = 15, TALL = 21, SHORT = 18, RC = 44, CORE = 13;
/** 二十八栋楼的格子坐标；i + j 为偶数的是高楼 */
export const TOWERS: [number, number][] = (() => { const o: [number, number][] = []; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const a = Math.max(Math.abs(i), Math.abs(j)), b = Math.min(Math.abs(i), Math.abs(j)); if (a === 2 || a === 3 && b < 2) o.push([i, j]); } return o; })();
export const segs = (i: number, j: number) => (i + j) & 1 ? SHORT : TALL;
/** 第 396 章拿到管理权限以前，里面全是放养的改造异种 */
export const WILD: [number, number] = [-1e9, 395], OURS: [number, number] = [396, 1e9];
/** 入口层的地面和装备库、底层机房的地面 */
export const YG = +(Y0 + 22 * MH).toFixed(2), YB = Y0 - 16, YL = Y0 + 10 * MH, YR = +(Y0 + MH).toFixed(2);
const LIT: [number, number][] = [[-1e9, 390], [396, 630]], SKY: Level['sky'] = { y: -92, r: RW, ri: 1e4, c: [1.5, 1.44, 1.31] }, LAMPS: Level['lamps'] = [[-1e9, .34], [396, .62]], CITY = { roof: Y0 + TALL * MH, drop: (TALL - SHORT) * MH, pitch: PITCH, half: HALF, rc: RC, top: +(Y0 + CORE * MH).toFixed(2), fh: FH };
export const LEVELS: Level[] = [
  { k: 1, y: YG, h: 12.3, r: 100, tag: '入口', name: '隧道、齿轮门与落地窗', open: 385, on: [1, 1], dado: [.4, .47, .5, 1.3], lit: LIT, say: '第 385 章从图书馆下来' },
  { k: 2, y: Y0, h: 360, r: 198, tag: '都市', name: '地下都市', open: 385, on: [1, 1], sky: SKY, lamps: LAMPS, lit: LIT, city: CITY, say: '第 396 章起由联盟管理' },
  { k: 3, y: YL, h: 12.2, r: 60, tag: '街区', name: '空中街区与天桥', open: 386, on: [1, 1], dado: [.62, .55, .42, 1.1], sky: SKY, lamps: LAMPS, city: { ...CITY, inner: true }, lit: LIT, say: '第 396 章起由联盟管理' },
  { k: 4, y: YR, h: 12.2, r: RC, tag: '研究', name: '中央研究区', open: 392, on: [1, 1], dado: [.6, .68, .72, 1.1], sky: SKY, lamps: LAMPS, city: { ...CITY, inner: true }, lit: LIT, say: '第 396 章起由联盟管理' },
  { k: 5, y: YB, h: 13.4, r: 42, tag: '装备', name: '装备库', open: 396, on: [.6, 1], dado: [.44, .46, .4, 1.4], say: '第 396 章打开' },
  { k: 6, y: YB, h: 13.4, r: 60, tag: '底层', name: '大厦底层：黑箱与反应堆', open: 397, on: [.6, 1], dado: [.42, .47, .5, 1.4], say: '第 397 章清点' },
];
const ROOMS: Record<number, Room[]> = {
  1: [['升降梯', 382, 0], ['隧道', 330, 0], ['两车道宽', 286, 0], ['齿轮门', 263, 0], ['缓冲室', 248, 0], ['走廊', 224, 0], ['落地窗', 200, 0]],
  2: [['研究区', 0, 0], ['中央广场', 0, 62], ['住宅楼', 104, 104], ['办公楼', -104, 52], ['环壁回廊', 0, -190]],
  3: [['空中广场', 104, 8], ['商铺', 92, -8], ['住户回廊', 116, 8], ['天桥', 104, 26], ['小学', 104, 44], ['诊所', 104, 62]],
  4: [['管理者终端', 0, 0], ['培养罐', 0, -30], ['隔离笼', 30, 0], ['解剖室', 0, 30], ['基因测序', -30, 0], ['观察廊', 22, 22]],
  5: [['货运平台', 0, 0], ['重型外骨骼', 0, -28], ['轻型外骨骼', 28, 0], ['枪械', -28, 0], ['车辆', 0, 28], ['天车', 14, 14]],
  6: [['十二台黑箱', -104, 0], ['备料间', -92, -11], ['连廊', -104, 26], ['反应堆', -104, 52], ['配电', -92, 62]],
};
const ABOUT: Record<number, string> = {
  1: '香菱街 79 号是瑞谷市的市立图书馆，二楼书架后面藏着升降梯。底下的隧道越走越宽，从只容四人并行到两条车道那么宽，尽头是齿轮状的合金巨门。门后穿过缓冲室和走廊，一整面十几米高的落地窗对着地下都市。',
  2: '四四方方的大厦像直尺一样排开，一直伸到看不见底的深处，入口正在整座城市的最高处。楼与楼之间架着天桥，穹顶洒下乳白色的光。这里的面积比联盟境内其他避难所加起来还大。管理权落到联盟手里以前，外围被改成研究区，放养着改造过的异种。',
  3: '大厦中段的空中街区：三层通高，四周是商铺和住户门前的回廊，天桥通往隔壁一栋。第 395 章以前这里是异种的地盘。',
  4: '市中心银白色的建筑是研究区，专门研究废土上的物种。罐子里养着改造过的异种，隔离笼、解剖室、测序间围着中间的管理者终端。',
  5: '研究区正下方的装备库，第 396 章打开。',
  6: '大厦最底层几百平米的房间里放着十二台黑箱（第 397 章）。隔壁是给整座城市供电的反应堆，还能运行三个世纪（第 385 章）。',
};
const box = (x: number, z: number, x0: number, z0: number, x1: number, z1: number) => x > x0 && z > z0 && x < x1 && z < z1;
export const S79: Spec = {
  id: '79', anchor: 'v79', title: '79 号避难所', sub: '地下都市', entry: [382, 0], levels: LEVELS, step: [1e4, 12, 12, 12, 12, 12], up: { 1: 1e4, 2: 12 }, big: 2.6, see: { 1: [2], 2: [1, 3, 4], 3: [2], 4: [2] }, under: { 2: [1, 3, 4] },
  regions: [
    { level: 1, x0: 194, z0: -27, w: 80, d: 54, h: 12.3, amb: [.03, .032, .034] }, { level: 1, x0: 274, z0: -7, w: 115, d: 14, h: 9, amb: [.018, .019, .02] },
    { level: 2, x0: -200, z0: -200, w: 400, d: 400, h: MH, n: 1200, cv: 2.5, amb: [.004, .004, .005] }, { level: 2, x0: -200, z0: -200, w: 400, d: 400, y: MH, h: 290, n: 400, cv: 4, vy: 72, amb: [.004, .004, .005] },
    { level: 3, x0: 87, z0: -17, w: 34, d: 34, h: 12.2, n: 250, amb: [.03, .028, .024] }, { level: 3, x0: 87, z0: 17, w: 34, d: 18, h: 12.2, n: 220, amb: [.03, .032, .034] }, { level: 3, x0: 87, z0: 35, w: 34, d: 34, h: 12.2, n: 250, amb: [.03, .029, .027] },
    { level: 4, x0: -46, z0: -46, w: 92, d: 92, h: 12.2, amb: [.026, .03, .033] }, { level: 5, x0: -44, z0: -44, w: 88, d: 88, h: 13.4, amb: [.02, .021, .022] },
    { level: 6, x0: -121, z0: -17, w: 34, d: 34, h: 13.4, n: 280, amb: [.018, .021, .026] }, { level: 6, x0: -121, z0: 17, w: 34, d: 52, h: 13.4, n: 400, amb: [.02, .022, .024] },
  ],
  open: [], hidden: ['ceil', 'ceilS'], tall: ['dome', 'skinW', 'skinN'], apron: ['apron'], core: [],
  within(k, x, y, z) {
    const r = Math.hypot(x, z); switch (k) { case 1: return x > RW && x < 388 && (x < 213 ? Math.abs(z) < 25 : x < 274 ? Math.abs(z) < 11 : Math.abs(z) < 5.4);
      case 2: return r < RW && !(r < RC && y > MH && y < 2 * MH) && !(y > 10 * MH && y < 11 * MH && box(x, z, 89, -15, 119, 67)); case 3: return box(x, z, 89, -15, 119, 15) || box(x, z, 101, 14, 107, 38) || box(x, z, 89, 37, 119, 67); case 4: return r < RC - .5; case 5: return r < 42; default: return box(x, z, -119, -15, -89, 15) || box(x, z, -108, 14, -100, 38) || box(x, z, -119, 37, -89, 67); }
  },
  view(k) { const l = LEVELS[k - 1]; switch (k) { case 0: return { x: 88, y: -262, z: 0, d: 640, tilt: 54, heading: 20 }; case 1: return { x: 262, y: l.y, z: 2, d: 124, tilt: 47, heading: 34 }; case 2: return { x: 0, y: -276, z: 0, d: 590, tilt: 55, heading: 30 }; case 3: return { x: 104, y: l.y + 3, z: 26, d: 80, tilt: 44, heading: 90 }; case 4: return { x: 0, y: l.y, z: 3, d: 93, tilt: 47, heading: 0 }; case 5: return { x: 0, y: l.y, z: 3, d: 91, tilt: 46, heading: 0 }; default: return { x: -104, y: l.y + 2, z: 26, d: 82, tilt: 46, heading: 90 }; } },
  hole(k) { const b = (k ? LEVELS[k - 1].y : YB) - 2.1; switch (k) { case 0: return [-224, -224, 410, 224, b]; case 1: return [182, -42, 402, 42, b]; case 2: return [-224, -224, 224, 224, b]; case 3: return [68, -37, 140, 89, b]; case 6: return [-143, -39, -65, 91, b]; default: return [-68, -68, 68, 68, b]; } },
  reach: 330, dig: { h: 226, east: 414, extra: 334, deep: 456, bed: YB - 2.1 }, bench: [[216, -430, 760, 430, YG - .5 - (YB - 2.1)]],
  label: { 1: [300, 0], 2: [-150, -90], 3: [104, 20], 6: [-104, 30] }, solids: [{ lv: 0, y0: YB, y1: Y0 + YS + 30, c: [0, 0, RW + 2] }, { lv: 1, y0: YG, y1: YG + 9, b: [196, -12, 388, 12] }],
  rooms: ROOMS, about: ABOUT, note: '隧道、落地窗、大厦、天桥、穹顶、研究区、装备库和黑箱按第 384–397 章；深度、直径、楼距和各层的具体布置是推测。',
};
