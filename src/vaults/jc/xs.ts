// 血山山底下的洞，规格。形状见 xs.plan.ts，几何见 xs1.ts。
import type { Spec } from '../spec.ts';
import { deep } from '../hy/deep.ts';
import { AT, DX, NX, SITE, TOP, TURN, X1, X2, YA, YD, YH, YN, YP, hollow } from './xs.plan.ts';
/** 变种人还占着；打下来以后 */ export const HELD: [number, number] = [-1e9, 748], TAKEN: [number, number] = [749, 1e9], /** 冠军还站着没动 */ STILL: [number, number] = [-1e9, 747], GONE: [number, number] = [748, 1e9];
const HOLE: [number, number, number, number] = [-300, 0, 290, 380], LIT: [number, number][] = [[-1e9, 740], [749, 760]], ALL = ['宫殿', '洞窟', '祭坛', '母巢'], rest = (t: string): string[] => ALL.filter(q => q !== t);
export const XUESHAN: Spec = { ...deep({
  id: 'xueshan', anchor: 'xueshan', at: { x: AT.x, z: AT.z, ground: [AT.x, AT.z - 215], key: SITE }, turn: TURN, title: '血山山底下的祭坛', sub: '坑道、宫殿、洞窟和深坑里的母巢', entry: [0, 0], over: 340, big: 1.8, auto: [90, 200], front: true,
  look: { x: -28, y: -96, z: 0, d: 540, tilt: 78, heading: 0 }, pit: HOLE, reach: 380, bed: YN - 12, dig: { bare: 1, du: 6, s: 9 },
  note: '山体里是四通八达的坑道，一处宽阔的宫殿里架着熬汤的大锅（第 743、749 章）；祭坛正中央是一座百余米宽的深坑，暗红色的雾从里面冒上来，坑边摆满木头和铁做的器具，母巢藏在坑底（第 748 章）。第 749 章山被打下来，雾慢慢变清。在山的哪一侧、埋多深、洞的形状、坑有多深、母巢长什么样，都是推测。',
  floors: [
    { tag: '宫殿', name: '先知的宫殿', y: YP, h: 30, A: 60, B: 38, step: 0, up: 0, side: true, amb: .012, base: YP - YN + 12, pit: HOLE, lit: LIT, say: '第 743、747、749 章写到它', look: { x: 126, y: -7, z: 0, d: 98, tilt: 76, heading: 0 },
      zones: [{ x0: X1 - 6, z0: -40, w: 140, d: 76, h: 38, y: -2, n: 420, cv: 2.6, vy: 16 }],
      about: '从山脚的洞口进来，坑道拐两个弯就到这里。先知在这座宽阔的宫殿里熬汤：一口大铁锅，底下没有火，汤自己翻着泡，冒出暗红色的烟，变种人挤在四周等着喝。第 749 章以后只剩一口空锅。锅有多大、柱子和火盆是推测。',
      rooms: [['洞口', 206, 0, -1e9, 1e9, 22], ['坑道', 176, -2, -1e9, 1e9, 14], ['大锅', 122, -9, -1e9, 1e9, 8], ['通往洞窟的坑道', 78, -1, -1e9, 1e9, 1]] },
    { tag: '洞窟', name: '冠军的洞窟', y: YH, h: 26, A: 46, B: 36, step: 0, up: 0, side: true, amb: .012, base: YH - YN + 12, pit: HOLE, lit: LIT, say: '第 747 章讲到它', look: { x: 25, y: -23, z: 0, d: 90, tilt: 75, heading: 0 },
      zones: [{ x0: X2 - 4, z0: -38, w: 98, d: 72, h: 78, y: -48, n: 400, cv: 2.6, vy: 30 }],
      about: '又深又黑的洞窟。五十只瘟疫冠军一动不动地站着，像一尊尊雕塑；第 747 章正中央那只先睁开惨绿色的眼睛，其余的跟着醒过来，冲了出去。第 748 章起这里空了。怎么排列、石台和洞的大小是推测。',
      rooms: [['正中央的冠军', 25, -6, -1e9, 747, 9], ['站成一圈的冠军', 25, -22, -1e9, 747, 11], ['空了的石台', 25, -11, 748, 1e9, 6], ['往下折的坑道', -14, -1, -1e9, 1e9, -8]] },
    { tag: '祭坛', name: '祭坛', y: YA, h: 76, A: 108, B: 104, step: 0, up: 0, side: true, amb: .010, base: YA - YN + 12, pit: HOLE, lit: LIT, say: '第 748 章讲到它', look: { x: DX + 4, y: -62, z: -10, d: 250, tilt: 68, heading: 0 },
      zones: [{ x0: -234, z0: -112, w: 222, d: 212, h: 78, y: -4, n: 620, cv: 3.4, vy: 24 }],
      about: '山底下最大的一处洞。正中央是百余米宽的深坑，暗红色的雾从坑里往上冒，站在边上看不见底。坑边摆着各种木头和铁做的器具，把整个洞装点成一座祭坛，一百多个三头六臂的瘟疫僧守在这里。第 749 章雾变清了，器具倒了一地。每样器具的用途没有写，吊架、火盆、铁锣、木桩是推测。',
      rooms: [['深坑', DX, -30, -1e9, 1e9, -6], ['坑边的器具', -196, -30, -1e9, 1e9, 14], ['瘟疫僧', -58, -40, -1e9, 748, 9], ['倒了的器具', -58, -40, 749, 1e9, 9], ['悬在坑口的木架', -164, -44, -1e9, 1e9, 13]] },
    { tag: '母巢', name: '深坑和母巢', y: YN, h: YD - YN + 3, A: 82, B: 82, step: 0, up: 0, side: true, amb: .010, base: 12, pit: HOLE, lit: LIT, say: '第 748 章讲到它', look: { x: NX, y: -166, z: 0, d: 240, tilt: 75, heading: 0 },
      zones: [{ x0: -194, z0: -82, w: 164, d: 164, h: 160, y: -4, n: 540, cv: 3.2, vy: 56 }],
      about: '阿尔法母巢藏在坑底。它把差不多所有的有机质都囤在自己身上，外面几乎没有子实体，所以画成一整团填满坑底、满是沟回的肉，顶上一张嘴往外吐红雾。第 749 章它被小羽吞并，颜色变淡，雾也变清。坑有多深、嘴、肚子里的几个腔和爬上坑壁的菌索是推测。',
      rooms: [['母巢', NX - 40, -30, -1e9, 1e9, 50], ['吐雾的嘴', NX, -8, -1e9, 1e9, 78], ['肚子里的腔', NX - 2, -4, -1e9, 1e9, 24], ['爬上坑壁的菌索', NX + 50, -28, -1e9, 1e9, 94], ['坑壁', NX - 56, -8, -1e9, 1e9, 118]] },
  ],
  within: (tag, x, y, z) => { const Y = y + (tag === '宫殿' ? YP : tag === '洞窟' ? YH : tag === '祭坛' ? YA : YN); return x < 214 && (tag === '宫殿' ? x > X1 : tag === '洞窟' ? x > X2 && x <= X1 : x <= X2 && (tag === '祭坛' ? Y > YD : Y <= YD && Y > TOP - 40)) && hollow(x, Y, z) < -.4; },
  label: { 宫殿: [150, 0], 洞窟: [66, 0], 祭坛: [-226, 0], 母巢: [-188, 0] }, see: Object.fromEntries(ALL.map(t => [t, rest(t)])), under: Object.fromEntries(ALL.map(t => [t, rest(t)])),
  solids: [{ lv: 3, y0: YN, y1: -30, b: [-222, -100, -20, 0] }, { lv: 1, y0: YP - 14, y1: 8, b: [-8, -36, 200, 0] }],
}), bio: ch => [0, ch >= 749 ? 1 : 0, ch >= 749 ? .3 : 1], lock: true, soil: true, tone: 'solid', fine: 2.4, noun: '一处', times: [['变种人占着', 729, 745], ['打下来以后', 749, 750]] };
