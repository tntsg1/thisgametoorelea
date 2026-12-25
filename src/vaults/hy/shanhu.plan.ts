// 珊瑚城的剖面：沿主街（z = 0）把生物研究所、西一居住穹顶、中央穹顶、养殖穹顶、停泊站和它们之间的管道一起切开。楼层、取景和说明；几何在 shanhu*.ts。
// 坐标、尺寸、模块的摆法、哪一章有电，都和地图上的是同一份（scenes/city/sites/shanhu/plan.ts、form.ts）：原点是中央穹顶中心的海床，x 向东，z 向南。
// 写到的：三万人（668）；一团团灯泡一样的透明穹顶，里面是金属结构的楼，气密模块像积木一样三维堆叠，管道把穹顶连起来（723）；中央穹顶是广场，立着四面荧光屏，全开的时候光能透到海面（723）；潜艇停泊站、养鱼的地方（688）；
//   潜艇工厂和反应堆制造厂（722）；666 章断电断氧，764 章亮两成，778 章五成、生物研究所建站，907 章全亮。海豚号货运潜艇近两百米（687）。
// 推测：每一层干什么用、设备和布置、水压和制氧的做法、海豚号舱里的布置。
import { DECK, bulb } from '../../scenes/city/sites/shanhu/form.ts';
import { DOCK, DOCK_ON, T, dome } from '../../scenes/city/sites/shanhu/plan.ts';
import type { Spec } from '../spec.ts';
import { tower, type Floor } from '../tower.ts';
export type Era = [number, number];
/** 一座穹顶的几个高度 */ const of = (id: string) => { const d = dome(id); return { d, B: bulb(d.R) }; };
export const CORE = of('core'), HOME = of('home1'), FARM = of('farm1'), LAB = of('lab');
/** 船坞：地坪高、龙骨线高、筒顶高 */ export const DK = { x: DOCK.x, a: DOCK.a, r: DOCK.r, f: 2.7, ax: 11.9, top: DOCK.y + 6 + DOCK.r } as const;
/** 有电的时期：断电以前和重新来电以后。on 是哪一章来电 */ export const on = (at: number): Era[] => [[-1e9, T.off - 1], [at, 1e9]];
/** 停电的时期 */ export const off = (at: number): Era => [T.off, at - 1];
/** 灯光要烘三份：停电前、停电、来电后。来电后和停电前一样亮 */ const lit = (at: number): [number, number][] => [[-1e9, 600], [T.off, T.off + 1], [at, at + 1]];
/** 各层来电的章号 */ export const ON = { core: CORE.d.on, home: HOME.d.on, farm: FARM.d.on, lab: LAB.d.on, dock: DOCK_ON } as const;
/** 中央穹顶各层的分界：模块第几层起算“环楼” */ export const SPLIT = 16, CY = [CORE.B.h, CORE.B.h + .3 + SPLIT * 4.4, DECK] as const;
/** 单看一层时，剖切面离主街轴线多远：让过广场的看台、天井、鱼缸和水柱 */ export const CUT = { core: 41, home: 13, farm: 11, lab: 5 } as const;
export const HY = [HOME.B.h, HOME.B.h + .3 + 3.8, HOME.B.h + .3 + 7.6] as const, FY = [FARM.B.h, FARM.B.h + .3 + 15] as const, LY = [LAB.B.h, LAB.B.h + .3 + 4.2] as const;
const at = (g: typeof CORE, r = g.B.b * .985) => ({ x: g.d.x, z: 0, A: r, B: r, round: true, sun: 0 }), side = true;
/** 管道层：从研究所到停泊站 */ export const RUN = { x0: Math.round(LAB.d.x - LAB.B.b * 1.1 - 13), x1: DOCK.x - DOCK.a, z0: -92 } as const;
/* 只有朝北的一半有东西，灯光的范围往后挪 */
const run = { x: (RUN.x0 + RUN.x1) / 2, z: (RUN.z0 + 24) / 2, A: (RUN.x1 - RUN.x0) / 2, B: (24 - RUN.z0) / 2, sun: 0 };
const pct = (a: number) => `第 ${T.off} 章断电断氧，第 ${a} 章重新来电`;
const F: (Floor & { side?: boolean; slice?: number })[] = [
  { tag: '连廊', name: '主街：海床上的管道', y: 0, h: 14.6, ...run, n: 1400, cv: 1.8, vy: 12, d: 560, tilt: 64, amb: .3, side, slice: 0, lit: lit(T.fifth), rooms: [['研究所方向', -378, 0], ['有轨车', -167, 0], ['水密门', -130, 0], ['养殖穹顶方向', 156, 0], ['停泊站方向', 340, 0], ['电缆和水管', -176, 6]], about: '穹顶之间用管道相连，从正中最大的一座往四周铺开，像一张蛛网（第 723 章）。主街上的四段粗管道走有轨车，两边是步道，隔一段有一道水密门：哪一座进了水，两头的门就关死。管道架在鞍座上，海床沉降时能自己滑动（粗细、有轨车和水密门是推测）。' },
  { tag: '机舱', name: '中央穹顶机舱', y: .6, h: 13, ...at(CORE, 114), n: 1100, d: 300, amb: .3, lit: lit(ON.core), rooms: [['制氧机', -36, -28], ['海水淡化', 58, -54], ['压舱水泵', -64, 46], ['冷却水换热', 62, 48], ['配电室', 0, -90], ['二氧化碳洗涤塔', 0, 72], ['蓄电池', -78, -2], ['中控室', 44, 0], ['大储罐', -70, -68]], about: '全城的空气和淡水从这里来：海水先淡化，再电解成氧气和氢气；人呼出的二氧化碳由洗涤塔收走，送去养藻。底座里灌着压舱水，穹顶里全是空气，浮力有几百万吨，不压住就会从海床上拔起来（做法是推测）。' },
  { tag: '广场', name: '中央穹顶广场', y: CY[0], h: CY[1] - CY[0], ...at(CORE), n: 1000, cv: 1.3, vy: 36, d: 350, amb: .3, side, slice: CUT.core, lit: lit(ON.core), rooms: [['荧光屏', 0, 16], ['看台', -44, 20], ['市集', 0, -66], ['升降机', 0, 0], ['环街', -77, 0], ['沿玻璃的步道', 109, 0]], about: `全城最大的穹顶，正中是广场，立着四面荧光屏，全部打开时光能一直透到海面（第 723 章）。八十多摞气密模块围着广场，最高的二十六层，一层层往上错开，像积木搭的（第 723 章）。${pct(ON.core)}（看台、市集和升降机是推测）。` },
  { tag: '环楼', name: '中央穹顶的上层模块', y: CY[1], h: 50, ...at(CORE, 139), n: 700, cv: 2.2, vy: 26, d: 380, amb: .3, side, slice: CUT.core, lit: lit(ON.core), rooms: [['空中走廊', 0, -46], ['屋顶花园', -88, -30], ['升降机', 0, 0]], about: '越往上模块越少，屋顶上种着菜和小树。穹顶高处的空气比底下热好几度，凝在玻璃上的水顺着骨架流进集水槽，再回到淡水箱（推测）。' },
  { tag: '瞭望厅', name: '穹顶尖上的瞭望厅', y: CY[2], h: CORE.B.top - CY[2] + 1, ...at(CORE, 40), n: 500, d: 100, amb: .3, lit: lit(ON.core), rooms: [['环形看台', 0, 20], ['升降机', 0, 0], ['逃生舱口', 9, 0]], about: '从广场坐升降机上来，离海床两百一十多米，头顶的海水只剩五六十米。全城的穹顶都在脚下，亮的时候像一群发光的水母（第 778、907 章）。顶上的舱口能对接救生艇（瞭望厅和舱口是推测）。' },
  { tag: '街面', name: '居住穹顶的街面', y: HY[0], h: 4.05, ...at(HOME), n: 800, d: 176, amb: .3, lit: lit(ON.home), rooms: [['天井', HOME.d.x, 0], ['小食店', HOME.d.x - 19, 0], ['杂货铺', HOME.d.x + 19, 0], ['洗衣房', HOME.d.x, 30], ['托儿所', HOME.d.x, -30]], about: `底层是公用的模块：小食店、杂货铺、诊所、洗衣房、托儿所。模块之间的缝就是街，窄的地方只容两个人错身（推测）。${pct(ON.home)}。` },
  { tag: '住家', name: '居住穹顶的一层住家', y: HY[1], h: 3.7, ...at(HOME), n: 900, d: 176, amb: .3, lit: lit(ON.home), rooms: [['天井走道', HOME.d.x + 12, 0], ['长模块的一家', HOME.d.x - 19, 0], ['边上的一家', HOME.d.x + 53, 0]], about: '一间气密模块住一家：长的十二米半，短的将近十米，拆开来能用潜艇拖走。门是水密的，门边有压力表和两只氧气面罩；朝玻璃的一面开着圆角大窗，窗外就是海（布置是推测）。' },
  { tag: '楼上', name: '居住穹顶的上层模块', y: HY[2], h: 84, ...at(HOME, 83.5), n: 700, cv: 1.6, vy: 44, d: 272, amb: .3, side, slice: CUT.home, lit: lit(ON.home), rooms: [['天井', HOME.d.x, 0], ['顶层花园', HOME.d.x + 30, -14], ['靠玻璃的住家', HOME.d.x - 50, -21]], about: '模块三维堆叠，每一层都和下一层错开（第 723 章）。中间留一口天井，升降机和管线都从井里走；一层走廊连着一层，最多的地方叠了二十三层，这一座里就住着两千多人（层数是推测）。' },
  { tag: '鱼池', name: '养殖穹顶的鱼池', y: FY[0], h: FY[1] - FY[0] + 5, ...at(FARM), n: 800, d: 168, amb: .3, side, slice: CUT.farm, lit: lit(ON.farm), rooms: [['大鱼缸', FARM.d.x, 0], ['育苗池', FARM.d.x - 48, 6], ['加工间', FARM.d.x + 22, 0], ['滤水池', FARM.d.x, -34]], about: '城里吃的鱼是自己养的（第 688 章）。正中一座十三米高的圆缸，鱼绕着圈游；缸里的水先过滤，再送去楼上种菜，菜把鱼粪里的养分吸掉，清水流回来（养法是推测）。' },
  { tag: '水培', name: '水培和藻类', y: FY[1], h: 52, ...at(FARM, 71.5), n: 700, cv: 1.5, vy: 26, d: 216, amb: .3, side, slice: CUT.farm, lit: lit(ON.farm), rooms: [['藻管', FARM.d.x, 0], ['水培模块', FARM.d.x + 34, -12], ['外圈的水培模块', FARM.d.x - 38, -28]], about: '一间间水培模块叠上去，灯是紫红色的：叶子只用得上红光和蓝光。中间的藻管吃二氧化碳、吐氧气，是全城的第二套制氧机（推测）。' },
  { tag: '研究所', name: '生物研究所', y: LY[0], h: 4.4, ...at(LAB), n: 700, amb: .3, lit: lit(ON.lab), rooms: [['标本水柱', LAB.d.x, 0], ['解剖室', LAB.d.x, -22, T.half], ['低温库', LAB.d.x + 23, 0, T.half], ['培养室', LAB.d.x - 23, 0, T.half], ['样本闸门', LAB.d.x, 24, T.half]], about: `第 ${T.half} 章起科考团和生物研究所在这里建站，研究深海的变种生物和天庭号残骸上的菌体。样本从闸门进来，先过消毒池，再进手套箱（房间布置是推测）。在那以前这座穹顶是空的。` },
  { tag: '标本楼', name: '研究所的上层', y: LY[1], h: 36, ...at(LAB, 47.5), n: 600, vy: 20, d: 136, amb: .3, side, slice: CUT.lab, lit: lit(ON.lab), rooms: [['标本水柱', LAB.d.x, 0], ['宿舍', LAB.d.x + 20, -8], ['资料室', LAB.d.x - 22, -4]], about: '水柱穿过六层楼，深海的鱼按水深从下往上养。旁边的模块是实验室、资料室和科考团的宿舍（推测）。' },
  { tag: '船坞', name: '停泊站闸室', y: DK.f, h: DK.top - DK.f + .4, x: DK.x, z: 0, A: DK.a, B: DK.r - .6, sun: 0, n: 1000, d: 230, amb: .3, side, slice: 10, lit: lit(ON.dock), rooms: [['海豚号', DK.x, 0], ['闸门', DK.x + 100, 0], ['龙门吊', DK.x - 33, 0], ['卸货站台', DK.x - 60, -20], ['调度室', DK.x - 98, -16], ['排水泵', DK.x + 60, 22]], about: '潜艇在这里停靠（第 688 章）。外面水压二十多个大气压，里面是平常气压，所以要像过船闸一样：开闸进来，坐上龙骨墩，关闸，抽干，人和货才能下船。抽一次水大约两小时（闸室的做法是推测）。' },
  { tag: '海豚号', name: '海豚号货运潜艇', y: 4.4, h: 15.4, x: DK.x + 1, z: 0, A: 97, B: 7.6, sun: 0, n: 1200, cv: .6, d: 218, amb: .3, side, slice: 0, lit: lit(ON.dock), rooms: [['指挥舱', DK.x + 25, 0], ['住舱', DK.x + 48, 0], ['货舱', DK.x - 12, 0], ['反应堆舱', DK.x - 51, 0], ['主机舱', DK.x - 71, 0], ['声呐', DK.x + 91, 0], ['推进电机', DK.x - 86, 0]], about: '近两百米长的货运潜艇，在珊瑚城和各岛之间来回（第 687 章）。两层甲板：中段一整条是货舱，箱子从艇背的舱口吊进来；艇艏是声呐和住舱，围壳底下是指挥舱；艇艉是反应堆、汽轮机和推进电机，中间隔着一道铅墙（舱里的布置是推测）。' },
];
/** 走进一层时还看得见的几层；单看一层时一起画的几层 */
const TIE: [string, string[]][] = [['连廊', ['机舱']], ['机舱', []], ['环楼', ['广场']], ['楼上', ['住家', '街面']], ['水培', ['鱼池']], ['标本楼', ['研究所']], ['船坞', ['海豚号']], ['海豚号', []], ['瞭望厅', ['环楼']]];
export const SHANHU: Spec = tower({
  id: 'shanhu', anchor: 'shanhu', title: '珊瑚城', sub: '海床上的穹顶城市', a: 575, b: 142, top: CORE.B.top + 8, A: 575, B: 142, cut: 0, front: 60, side: 10, apart: true, pale: .35, far: 1.6, look: { x: 36, y: 88, d: 740, tilt: 78 } as { y: number; d: number; tilt: number },
  note: '第 668、723、778 章：建在水深两三百米的海床上，一团团透明穹顶里堆着气密模块，管道把它们连成一张网。这里沿主街切开其中四座穹顶和停泊站，和地图上是同一套尺寸。各层的用途、设备和尺寸是推测。',
  floors: F,
});
{ const S = SHANHU, id = (t: string) => S.levels.find(l => l.tag === t)!.k; S.under = {}; S.see = {}; S.label = {}; for (const f of F) { const l = S.levels[id(f.tag) - 1]; if (f.side) l.side = f.side; if (f.slice !== undefined) l.slice = f.slice; S.label[l.k] = [f.x ?? 0, 0, f.y + Math.min(f.h, 60) * .5]; } for (const [t, u] of TIE) { if (u.length && t !== '瞭望厅') S.under[id(t)] = u.map(id); S.see[id(t)] = u.map(id); } }
