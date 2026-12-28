// 13 号避难所“乐土”的规格：地图上从旧太空电梯基座西北的荒漠底下剖开看，图鉴里也有。平面见 v13.plan.ts，几何见 v13gate.ts、v13city.ts、v13park.ts、v13hub.ts、v13core.ts。
import type { Spec } from '../spec.ts';
import { deep } from '../hy/deep.ts';
import { ANNEX, BX0, BX1, COR, CROWN, DECK, DUCT, GEAR, GREAT, GUARD, HA, HALLA, HB, HEAD, HEAT, HG, HH, HUB, HW, HX, LIFT, LOCK, MEET, PASS, SERV, STREET, SUN, TOPW, WELL, YA, YB, YC, YD, YG, YH, YR, ZB, FH, hypot, inCity, inR, type R4 } from './v13.plan.ts';
const LIT: [number, number][] = [[-1e9, 990], [1050, 1050]], rm = (n: string, r: R4): [string, number, number] => [n, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2], mid = (BX0 + BX1) / 2, bed = YD - 2.1;
export const LETU: Spec = { ...deep({
  id: 'v13', anchor: 'v13', title: '13 号避难所', sub: '乐土 · 旧太空电梯脚下', entry: LIFT, over: 400, big: 2.6, auto: [60, 260],
  look: { x: -95, y: -470, z: 0, d: 1560, tilt: 47, heading: 0 }, pit: [-975, -236, 785, 900], reach: 420, front: true, tall: ['shaft', 'deep'], hidden: ['near'],
  bench: [[-596, -600, -1800, 600, YG - .6 - bed], [-771, -600, -1800, 600, YA - .6 - bed], [596, -600, 1800, 600, YH - .6 - bed]], dig: { du: 7, s: 11 },
  note: '至少一公里深、检查台、滑开的合金墙、长走廊、大厅、平躺着往下沉的齿轮门、拱门、落地窗、两面山崖一样的楼、人造的蓝天和太阳、串着水晶球的管道、博物馆、枢纽、最深处的会议室，按第 987、1006、1043–1050 章。城有多长多宽、多少层、立面的样子、横撑、端墙的风机、城底的水池和反应堆是推测；上面的岩层太厚，图上缩短了八百多米。',
  floors: [
    { tag: '大门', name: '检查台、长走廊和齿轮门', deep: 1000, y: YA, h: HG, A: 232, B: 48, step: 1e4, up: 1e4, lit: LIT, amb: .05, say: '第 987 章走进去', base: 23, look: { x: -836, y: YA + 2, z: 4, d: 262, tilt: 48, heading: 0 }, pit: [-958, -52, -708, 52],
      zones: [{ x0: HALLA[0] - 1, z0: HALLA[1] - 1, w: 40, d: 28, h: HA, n: 320, cv: 1 }, { x0: PASS[0] - 1, z0: PASS[1] - 1, w: 102, d: 15, h: 7.5, n: 700, cv: 1 }, { x0: GREAT[0] - 1, z0: GREAT[1] - 1, w: 86, d: 78, y: -22, h: 22 + HG, n: 640, cv: 1.8 }],
      about: '电梯往下走了至少一公里才停。出来先过检查台，把手臂伸进圆环里验明身份；前面那面看不出缝的合金墙往两边滑开，让出十多米宽的路。走完长走廊是一间大厅，地上平躺着一扇巨大的齿轮门，人站上去，它就像货梯一样往下沉（第 987 章）。第 983 章起启蒙会把人和物资往这里搬。第 1045 章守望者起事，用广播把居民引到大门附近；第 1046 章门锁死了，外面的启蒙会部队退不进来。第 1048 章门重新打开，居民沿这条走廊撤到地面；第 1050 章人走空，门最后一次关上。井壁的齿条、锁销和控制室是推测。',
      rooms: [['电梯', LIFT[0], LIFT[1]], ['检查台', -913, -4.8], ['合金墙', HALLA[2], 5], ['长走廊', -856, 0], ['大厅', -796, -22], ['齿轮门', GEAR.x, GEAR.z], ['闸门控制', GEAR.x, -35]] },
    { tag: '落地窗', name: '拱门、合金通道和落地窗', deep: 1045, y: YG, h: HW, A: 95, B: 42, step: 1e4, up: 1e4, lit: LIT, amb: .05, say: '第 987 章第一次望见整座城', base: 9, look: { x: -690, y: YG + 2, z: 4, d: 196, tilt: 47, heading: 0 }, pit: [-794, -46, -590, 46],
      zones: [{ x0: GEAR.x - WELL - 1, z0: -WELL - 1, w: WELL * 2 + 2, d: WELL * 2 + 2, h: HW, n: 300, cv: 1.1 }, { x0: DUCT[0] - 1, z0: DUCT[1] - 1, w: DUCT[2] - DUCT[0] + 2, d: 12.4, h: 6.6, n: 700, cv: .9 }, { x0: DECK[0] - 1, z0: DECK[1] - 1, w: 46, d: 66, h: HW, n: 480, cv: 1.2 }],
      about: '齿轮门沉到底，原本平整的混凝土墙上现出一道拱门。穿过合金通道，尽头整面墙都是玻璃，脚下就是乐土；想看清哪一处，玻璃就把那里放大（第 987 章）。大厅里的花坛、问讯台和下城的玻璃电梯是推测。',
      rooms: [['井底', GEAR.x, 0], ['拱门', GEAR.x + WELL, 0], ['合金通道', -694, 0], ['落地窗', -602, 0], ['问讯台', DECK[0] + 13, 0], ['花坛', DECK[0] + 8, -20], ['下城的电梯', -610, 29]] },
    { tag: '乐土', name: '地下的乐土', deep: 1675, y: YC, h: CROWN, A: 600, B: 230, step: 12, up: 12, lit: LIT, amb: .006, say: '住得下上百万人', look: { x: 0, y: YC + 372, z: 0, d: 1130, tilt: 48, heading: 0 }, pit: [-640, -250, 640, 860], base: 40,
      zones: [{ x0: -604, z0: -132, w: 1208, d: 264, h: 24, n: 1200, cv: 6 }, { x0: -604, z0: -232, w: 1208, d: 464, y: 24, h: 730, n: 604, cv: 12, vy: 60 }], sky: { y: YC + CROWN, r: 230, ri: 1e4, c: [1.24, 1.26, 1.26] }, city: { roof: YC + YR, drop: 0, pitch: TOPW, half: 0, rc: 0, top: YC, fh: FH, canyon: { at: [SUN[0], YC + SUN[1], SUN[2]], sun: 1.55, strip: 1 } }, lamps: [[-1e9, .55], [1045, .8], [1050, .06]], dusk: [[-1e9, 1], [1045, .5], [1048, .7], [1050, .14]],
      about: '两面的楼像山崖一样对着，头顶是蓝天、白云和一轮人造的太阳，脚下望不到底，外墙的灯带把光一路送到最低的楼层。半透明的管道和桥横在半空，串起一颗颗水晶球，每颗球里是一座小公园：草坪、长椅、卖冰激凌的机器、遛狗的人；长长的车在粗管道里来回跑（第 987 章）。图上按八级退台画，一级八十米：每级顶上一圈花园，横撑把两面岩壁互相顶住，水晶球坐在横撑交汇的地方；两头的端墙一边进风一边出风，热量由城底的水池和聚变堆收走。这些结构是推测。',
      rooms: [['人造太阳', SUN[0], SUN[2]], ['水晶球', -84, -62], ['退台花园', 0, -150], ['人行天桥', -34, 0], ['端墙风机', 590, -90], ['落地窗', -596, 0], ['聚变堆', 150, 0], ['管道和列车', 200, 4]] },
    { tag: '街区', name: '楼里的一段街', deep: 1275, y: YB, h: HB, A: 62, B: 22, step: 1e4, up: 1e4, lit: LIT, amb: .06, say: '第 1006 章参观了城里的博物馆', look: { x: mid, y: YB + 2, z: -180, d: 122, tilt: 46, heading: 0 }, pit: [BX0 - 14, STREET[1] - 12, BX1 + 14, ZB + 12],
      zones: [{ x0: BX0 - 1, z0: STREET[1] - 1, w: BX1 - BX0 + 2, d: 42, h: HB, n: 860, cv: 1 }],
      about: '第六级退台上的一段街：前面是一排树和长椅，后面是博物馆、食堂、商店、诊所和小学，楼上是住户的阳台。博物馆写在第 1006 章；馆里摆的太空电梯模型、登陆舱、地球仪，还有另外几间铺面是推测。',
      rooms: [['博物馆', BX0 + 18, -186], ['食堂', BX0 + 48, -186], ['商店', BX0 + 66, -186], ['诊所', BX0 + 81, -186], ['小学', BX0 + 105, -186], ['沿街的树', mid, ZB - 6]] },
    { tag: '枢纽', name: '轨道枢纽', deep: 1276, y: YH, h: HH, A: 80, B: 90, step: 1e4, up: 1e4, lit: LIT, amb: .05, say: '第 1045 章被守望者占下', base: 12, look: { x: 684, y: YH + 2, z: 4, d: 262, tilt: 50, heading: 0 }, pit: [596, -100, 772, 100],
      zones: [{ x0: HUB[0] - 1, z0: HUB[1] - 1, w: 146, d: 174, h: HH, n: 880, cv: 1.8 }],
      about: '城里的列车都汇到这里：站台、一级级楼梯、通往各区的闸门，机房和广播室也在这座楼里。第 1045 章守望者先占下这里，关掉干线上的列车，封住各区之间的闸门，再从机房向全城广播。站厅中间的水池和小店、二层怎么分间是推测。',
      rooms: [['站厅', 664, 2], ['北站台', 660, -38], ['南站台', 660, 58], ['一区闸门', 640, -84], ['机房', (ANNEX[0] + ANNEX[2]) / 2, -60], ['广播室', (ANNEX[0] + ANNEX[2]) / 2, -19], ['值班室', (ANNEX[0] + ANNEX[2]) / 2, 15]] },
    { tag: '最深处', name: '会议室和机柜间', deep: 1711, y: YD, h: HX, A: 82, B: 50, step: 1e4, up: 1e4, lit: LIT, amb: .05, say: '第 1043–1045 章', look: { x: 4, y: YD + 1, z: -8, d: 176, tilt: 50, heading: 0 }, pit: [-90, -62, 98, 44],
      zones: [{ x0: COR[0] - 1, z0: MEET[1] - 1, w: 150, d: 74, h: HX, n: 1000, cv: 1 }],
      about: '城底再往下，是整座避难所最深的地方：会议室、机柜间，主事的人也在这里办公。乐土没有管理者，主事的人由居民选出来，第 1043 章在任的已经是第十一任。第 1045 章会议室里外交火，外面整条走廊被炸塌。值守室、换热厅和电梯厅是推测。',
      rooms: [rm('会议室', MEET), rm('机柜间', SERV), rm('主事人的办公室', HEAD), rm('值守室', GUARD), ['走廊', -30, -12.5], ['走廊东段', 39, -12.5], rm('换热厅', HEAT), rm('电梯厅', LOCK)] },
  ],
  within: (tag, x, y, z) => { const pit = hypot(x - GEAR.x, z) < WELL; switch (tag) {
    case '大门': return y > -.2 ? inR(HALLA, x, z) || inR(PASS, x, z) || inR(GREAT, x, z) : pit && y > YG - YA + HW - 3;
    case '落地窗': return pit || inR([DUCT[0] - 1, DUCT[1], DUCT[2] + 1, DUCT[3]], x, z) && y < 6.6 || inR([DECK[0], DECK[1], -599.8, DECK[3]], x, z);
    case '乐土': return inCity(x, y, z);
    case '街区': return x > BX0 && x < BX1 && z > STREET[1] && z < ZB && y > -.2 && y < HB;
    case '枢纽': return inR(HUB, x, z);
    default: return [MEET, COR, SERV, HEAD, GUARD, HEAT, LOCK].some(r => inR(r, x, z)); } },
  see: { 大门: ['落地窗'], 落地窗: ['乐土', '大门'], 乐土: ['落地窗', '街区', '枢纽'], 街区: ['乐土'], 枢纽: ['乐土'] }, under: { 乐土: ['落地窗', '街区', '最深处'] },
  label: { 大门: [-856, 10], 落地窗: [-690, 10], 乐土: [0, -120], 街区: [mid, -150], 枢纽: [684, 10], 最深处: [4, 10] },
  solids: [HALLA, PASS, GREAT].map(b => ({ lv: 1, y0: YA - .5, y1: YA + (b === GREAT ? HG : HA), b: b as [number, number, number, number] })).concat([{ lv: 2, y0: YG - .5, y1: YG + HW, b: [GEAR.x - WELL, -WELL, DECK[2], 32] }, { lv: 3, y0: YC - .5, y1: YC + CROWN, b: [-600, -230, 600, 230] }, { lv: 5, y0: YH - .5, y1: YH + HH, b: [...HUB] as [number, number, number, number] }, { lv: 6, y0: YD - .5, y1: YD + HX, b: [-70, -46, 78, 26] }]),
}), times: [['乐土', -1e9, 990], ['起事', 1045, 1046], ['撤离', 1048, 1048], ['关门', 1050, 1050]] };
