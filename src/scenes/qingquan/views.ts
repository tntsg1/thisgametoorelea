// 清泉市市中心样板的机位：资料卡里一排按钮，点一下切到对应的年代和时刻，飞到那里。
import type { World } from '../../../contracts/world.ts';
import { CENTER } from '../city/plan.ts';
import { bow, place } from '../city/sites/qingquan/core/form.ts';

/** 沿街的位置、离中线多远、离地多高；先是镜头，后是看的地方。中线跟着楼一起弯 */
export interface View { name: string; from: [number, number, number]; to: [number, number, number]; ch: number; hour: number }
export const VIEWS: View[] = [
  { name: '总览', from: [900, 1000, 1500], to: [-40, -20, 560], ch: -2, hour: 16 },
  { name: '车流峡谷', from: [-60, -100, 430], to: [240, -100, 380], ch: -2, hour: 15 },
  { name: '停靠口', from: [-20, -88, 318], to: [14, -66, 303], ch: -2, hour: 15 },
  { name: '花园峡谷', from: [-125, 12, 420], to: [100, -10, 330], ch: -2, hour: 15 },
  { name: '空中森林', from: [75, -14, 235], to: [-3, 35, 190], ch: -2, hour: 15 },
  { name: '换层圆环', from: [-40, -100, 400], to: [64, -100, 352], ch: -2, hour: 15 },
  { name: '超市', from: [27, -49, 313], to: [8, 4, 303], ch: -2, hour: 15 },
  { name: '入夜', from: [900, 1000, 1500], to: [-40, -20, 560], ch: -2, hour: 18.8 },
  { name: '两百年后', from: [-60, -100, 170], to: [240, -100, 150], ch: 85, hour: 15 },
];
export function target(v: View) {
  const at = ([s, c]: number[]) => place(s, c + bow(s)), a = at(v.from), b = at(v.to), dx = b[0] - a[0], dz = b[1] - a[1], w = Math.hypot(dx, dz), h = v.from[2] - v.to[2];
  return { siteKey: 'qingquan:', x: b[0], z: b[1], y: v.to[2], distance: Math.hypot(w, h), tilt: Math.atan2(w, h) * 57.29578, heading: Math.atan2(dx, -dz) * 57.29578 };
}
export const look = (w: World, v: View) => { w.setChapter(v.ch); w.set({ hour: v.hour, weather: 'clear' }); void w.flyTo(target(v)); };
/** 战前版的两组机位：看的地方（离 404 号避难所多远，东、南，米）、离地多高，镜头多远、俯角、朝向、几点 */
type Stop = [name: string, x: number, z: number, y: number, d: number, tilt: number, head: number, hour: number];
const go = ([name, x, z, y, distance, tilt, heading, hour]: Stop, _i = 0, _l: Stop[] = [], ch = -2, siteKey = 'qingquan:') => ({ name, go(w: World) { w.setChapter(ch); w.set({ hour, weather: 'clear' }); void w.flyTo({ siteKey, x, z, y, distance, tilt, heading }); } });
/** 从哪里看到哪里：镜头的东、南、高，看的地方的东、南、高（米），几点 */
type Eye = [name: string, x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, hour: number];
const eye = (ch: number) => ([name, x0, z0, y0, x1, z1, y1, hour]: Eye) => { const dx = x1 - x0, dz = z1 - z0, w = Math.hypot(dx, dz), h = y0 - y1; return go([name, x1, z1, y1, Math.hypot(w, h), Math.atan2(w, h) * 57.29578, Math.atan2(dx, -dz) * 57.29578, hour], 0, [], ch); };
/** at：在哪些地点的资料卡里出现 */
export const TOURS = [
  { at: ['jushi_wall', 'jushi_gate', 'jushi'], title: '巨壁：一座围着城的水坝', note: '高 60 米。颜色深的下半截是最早的墙，上半截是后来加高的。里侧一段是台阶宿舍，一段是三层货库，货车、叉车和人可以拿来比大小。断面和里侧的布置是推测。', list: ([
    ['正门外', -7860, 9150, 14, -7965, 9088, 26, 10], ['从窝棚区抬头看', -7850, 9700, 4, -7920, 9660, 40, 9], ['货库和升降机', -7987, 9590, 26, -7942, 9612, 20, 14], ['台阶宿舍', -8060, 9640, 45, -7950, 9660, 30, 10], ['正在加高的墙顶', -7962, 9560, 67, -7930, 9760, 60, 10], ['正门里侧', -8060, 9108, 9, -7985, 9068, 18, 15], ['夜里', -8060, 9560, 30, -7975, 9600, 26, 20.5], ['全城', -8900, 8900, 900, -8950, 9900, 0, 15],
  ] as Eye[]).map(eye(500)) },
  { at: ['pioneer_stop', 'xingdong', 'kaituozhe'], title: '停在营地边上的开拓者号', note: '四座平台各 50 米见方，两行两列。高度约 52 米，这一项是推测；旁边的重型卡车长十来米，可以拿来比大小。', list: ([
    ['全貌', 0, -10205, 20, 340, 64, 25, 10], ['履带旁', -52, -10150, 14, 74, 87, -28, 15], ['卸货的机械臂', -38, -10142, 16, 100, 80, 24, 14], ['从营地看', 0, -10190, 26, 190, 84, 8, 16], ['车辙', 130, -10190, 14, 190, 83, 284, 10],
  ] as Stop[]).map((v, i, l) => go(v, i, l, 150)) },
  { at: ['pioneer_wreck', 'kaituozhe'], title: '厂房里的残骸', note: '撞在一座没了屋顶的大厂房里，四座平台歪着挤在一起。四周散着机械臂和集装箱。', list: ([
    ['残骸全貌', 1772, -144, 20, 330, 58, 215, 16], ['舰身下面', 1700, -160, 14, 130, 80, 75, 16],
  ] as Stop[]).map((v, i, l) => go(v, i, l, 560, 'll:36,6')) },
  { at: ['pioneer_wreck'], title: '这座厂房战前的样子（推测）', note: '一座总装厂，每个工位装一座平台。', list: ([['总装线', 1690, -150, 16, 150, 80, 75, 14]] as Stop[]).map((v, i, l) => go(v, i, l, -2, 'll:36,6')) },
  { at: ['qq_core', 'qingquan'], title: '两百年后的废墟（推测）', note: '和战前是同一批楼，坏在原来的位置。拖动时间轴到战前，可以在同一个地方对比。报废列车一节 25 米，整列 400 米。', list: ([
    ['全城', 0, 6000, 300, 9000, 76, 0, 15], ['楼脚', 12885, 12555, 20, 300, 86, 90, 10], ['楼间峡谷', 6883, 9382, 170, 240, 80, 94, 15], ['报废列车', 12888, 12600, 10, 230, 80, 8, 15.5], ['高空营地', 9040, 8987, 122, 110, 76, -60, 11], ['断环和斜塔', 4362, 13606, 500, 2600, 78, -30, 16], ['母巢边上', 600, 17500, 300, 5200, 72, 0, 16],
  ] as Stop[]).map((v, i, l) => go(v, i, l, 630)) },
  { at: ['qq_core'], title: '战前的一条空中街（推测）', note: '离地 340 米，穿过五座住宅楼。住户坐电梯下来就到，从东到西是车站、货梯、菜场、加工台、餐馆、学校、诊所。', list: ([
    ['磁悬浮站', 195, 10640, 344, 50, 76, 285, 14], ['货梯', 92, 10690, 345, 62, 66, 167, 14], ['菜场', -36, 10693, 343.2, 14, 83, 55, 10], ['加工台', -171, 10724, 345, 62, 66, 347, 14], ['餐馆', -243, 10741, 345, 62, 64, 347, 14], ['学校', -418, 10781, 345, 88, 62, 347, 14], ['诊所', -606, 10818, 345, 50, 64, 347, 14], ['观景台', -792, 10867, 343.4, 30, 80, 77, 10], ['夜市', -36, 10693, 343.2, 14, 83, 55, 21],
  ] as Stop[]).map(go) },
  { at: ['qq_core'], title: '战前的北郊（推测）', note: '五环外不走空中的路，车从坡道落到地面。', list: ([
    ['贝特街', -40, 3000, 12, 620, 58, 0, 15], ['布朗农庄', 2150, 2060, 6, 430, 58, 20, 15], ['花园街站', 2147, 3190, 4, 190, 58, 10, 14], ['五环坡道', 1330, 4500, 40, 900, 66, 170, 15],
  ] as Stop[]).map(go) },
  { at: ['qq_core', 'ecopark', 'dongqu_station', 'dongqu_plaza', 'dongqu_theatre'], title: '战前的东区（推测）', note: '巨蛋是动物园，正式名字叫第三生态保护园。外面一圈商场有四层，二楼有桥通进园里。', list: ([
    ['巨蛋和商圈', 19800, 8690, 16, 330, 66, 0, 14], ['动物园大门', 19800, 8738, 7, 50, 80, -12, 14], ['大象馆', 19843, 8673, 2, 27, 80, 115, 13], ['园里的步道', 19800, 8658, 14, 120, 72, -30, 14], ['三号生态园车站', 19612, 8670, 4, 56, 76, 50, 14], ['商业广场', 19148, 7746, 6, 110, 78, -20, 14], ['东区剧院', 18627, 9470, 6, 60, 82, -15, 20], ['夜景', 19800, 8690, 12, 250, 70, 0, 21],
  ] as Stop[]).map(go) },
  { at: ['qq_core'], title: '战前的东南产业区（推测）', note: '坯料从地铁进来，做成衣服、家具和电器，再从地铁送进城。没有高炉，也没有烟囱。', list: ([
    ['全景', 9180, 24700, 8, 480, 66, 0, 14], ['坯料仓', 8960, 24610, 16, 150, 76, 270, 14], ['家具厂', 9262, 24588, 4, 46, 84, -18, 14], ['机器人维修厂', 9545, 24540, 10, 150, 76, 0, 14], ['回收站', 9545, 24775, 18, 120, 76, 0, 14], ['货运地铁站', 9200, 24982, 0, 200, 68, -50, 14],
  ] as Stop[]).map(go) },
];
/** 市中心母巢的机位：看的地方离市中心多远（东、南，米）、离地多高，镜头多远、俯角、朝向 */
const NEST: { name: string; at: [number, number, number]; d: number; tilt: number; head: number; ch: number }[] = [
  { name: '太空', at: [430, -40, 0], d: 160000, tilt: 5, head: 0, ch: 630 }, { name: '高空', at: [430, -40, 0], d: 26000, tilt: 42, head: 0, ch: 630 }, { name: '全景', at: [430, -40, 300], d: 3600, tilt: 72, head: 60, ch: 630 }, { name: '近看', at: [1000, 900, 120], d: 700, tilt: 80, head: -30, ch: 630 },
  { name: '坑底', at: [500, -1700, 25], d: 260, tilt: 86, head: 150, ch: 630 }, { name: '巨口破土', at: [-360, 80, 10] /* 镜头 350 米以外，才不会自动进地下剖面 */, d: 385, tilt: 48, head: 20, ch: 637 }, { name: '陨落以后', at: [430, -40, 200], d: 3600, tilt: 70, head: 60, ch: 641 },
];
const shot = (v: typeof NEST[number]) => ({ siteKey: 'qingquan:', x: CENTER[0] + v.at[0], z: CENTER[1] + v.at[1], y: v.at[2], distance: v.d, tilt: v.tilt, heading: v.head });
export const nest = NEST.map(v => ({ name: v.name, go(w: World) { w.setChapter(v.ch); w.set({ hour: 14, weather: 'clear' }); void w.flyTo(shot(v)); } }));
/** 从搜索、列表进来：不改章号，先看地面上的全景，地下另有按钮。自动天气碰上下雨什么都看不清，所以换成晴天的下午 */
export const toNest = (w: World) => { w.set({ hour: 14, weather: 'clear' }); void w.flyTo(shot(NEST[2])); };
