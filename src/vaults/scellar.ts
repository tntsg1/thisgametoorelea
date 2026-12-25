// 几处地下车库、地下室的楼层、取景和说明。几何在 cellar.ts。地面上的楼在 scenes/city 里，位置和朝向与它对齐。
// 原文写到的：百货大楼有两层地下车库，放射源在 B1 货梯旁的门后，走廊尽头是锈了的合金门，里面依次是干掉的种植架、放金属锭和化学品的货架、手摇也能用的工作台（119、120），
// 冬天想拿车库安置流民，通风太差，人都住在一层（212、213）；电视台有双层地下车库，坦克停在东北角，旁边两辆改装的防空卡车，炸过以后塌了四分之一，弹药库在西楼地下一层，铁门上锁，靠墙上千把步枪（318）；
// 金牙别墅的地下室改成五六十平方米的仓库，正中一只橙色、像煤气罐的储气罐，散着零件和拆了一半的仿生人（333、334）；青石百货中心地下商业区分两层，另有一座车库能直接开上地面（303）；
// 南城商业中心的地下车库存着供应南部前线的弹药，投降的部众冲下去拿下（332）。
// 推测的：长宽、层高、柱距、坡道和楼梯在哪一侧，柜台、床铺、车和箱子怎么摆，青石百货的两层各作什么用。
import { STORE, STORE_A } from '../scenes/city/home/cut_g.ts';
import type { Level, Room, Spec } from './spec.ts';
export type Era = [number, number];
type P = [number, number];
/** 把楼的局部坐标换成城市坐标 */
const put = (o: P, a: number, s: number, t: number): P => [o[0] + Math.cos(a) * s - Math.sin(a) * t, o[1] + Math.sin(a) * s + Math.cos(a) * t];
interface Lv { tag: string; name: string; y: number; h: number; open: number; say: string; rooms: Room[]; about: string }
interface Box { A: number; B: number; /** 主体东头接出去的一段：长、半宽 */ ext?: [number, number] }
interface Cellar extends Box { id: string; anchor: string; at: P; ground?: P; turn: number; title: string; sub: string; lv: Lv[]; lit: [number, number][]; amb: number; d: number; note: string; since?: number }
export const SIZE: Record<string, Box> = {
  baihuo: { A: 35, B: 19, ext: [34.4, 5] }, dianshi: { A: 27, B: 26 }, dianyao: { A: 11, B: 8 }, jinya: { A: 4.4, B: 3.3 }, qingbai: { A: 31, B: 24 }, nanshang: { A: 36, B: 26 },
};
function cellar(o: Omit<Cellar, keyof Box>): Spec {
  const { A, B, ext } = SIZE[o.id], E = ext ? A + ext[0] : A, cx = (E - A) / 2, m = A < 5 ? 6.4 : 5, low = o.lv[o.lv.length - 1].y - 1.2, amb: [number, number, number] = [o.amb, o.amb * 1.02, o.amb * .98], n = o.lv.length;
  const levels: Level[] = o.lv.map((l, i) => ({ k: i + 1, y: l.y, h: l.h, r: E, tag: l.tag, name: l.name, open: l.open, on: [1, 1], dado: [0, 0, 0, 0], lit: o.lit, say: l.say }));
  const wide = (k: number) => !!ext && k !== 2, x1 = (k: number) => wide(k) ? E : A;
  return {
    id: o.id, anchor: o.anchor, at: { x: o.at[0], z: o.at[1], ground: o.ground ?? o.at }, turn: o.turn, ...o.since && { since: o.since }, title: o.title, sub: o.sub, entry: [0, 0], axis: true, levels, step: n > 1 ? [-1, 1e4] : [1e4], up: n > 1 ? { 1: -1, 2: 1e4 } : { 1: 1e4 },
    open: [], hidden: ['ceil'], tall: [], apron: [], core: [], see: n > 1 ? { 1: [2], 2: [1] } : {}, under: n > 1 ? { 1: [2] } : {},
    regions: levels.flatMap(l => [{ level: l.k, x0: -A - .5, z0: -B - .5, w: A * 2 + 1, d: B * 2 + 1, h: l.h, amb }, ...ext && l.k === 1 ? [{ level: 1, x0: A - .5, z0: -ext[1] - .5, w: ext[0] + 1, d: ext[1] * 2 + 1, h: l.h, amb }] : []]),
    within(k, x, _y, z) { return Math.abs(x) < A && Math.abs(z) < B || !!ext && k === 1 && x > 0 && x < E && Math.abs(z) < ext[1]; },
    view(k) { return { x: k === 2 ? 0 : cx, y: k ? levels[k - 1].y : levels[n - 1].y + 1, z: 0, d: k === 2 ? o.d * A / E : o.d * (k ? 1 : 1.08), tilt: k ? 40 : 48, heading: 6 }; },
    hole(k) { return [-A - m, -B - m, x1(k) + m, B + m, k ? levels[k - 1].y - 1.2 : low]; }, reach: Math.max(12, B * 1.3), dig: { h: E + m + 1, east: E + m + 1, extra: Math.max(16, B * 1.4), deep: 6 - low, bed: low }, auto: [3, 4.5],
    label: Object.fromEntries(levels.map(l => [l.k, [-A * .7, l.k === 1 ? -B * .5 : B * .4]])) as Record<number, [number, number]>,
    solids: levels.map(l => ({ lv: l.k, y0: l.y - .4, y1: l.y + l.h + .4, b: [-A, -B, A, B] as [number, number, number, number] })),
    rooms: Object.fromEntries(o.lv.map((l, i) => [i + 1, l.rooms])), about: Object.fromEntries(o.lv.map((l, i) => [i + 1, l.about])), note: o.note,
  };
}
export const BH = cellar({
  id: 'baihuo', anchor: 'dept_store', at: put(STORE, STORE_A, 0, 5.4), ground: put(STORE, STORE_A, 0, -20), turn: STORE_A, title: '废弃百货大楼', sub: '两层地下车库和私人庇护所', amb: .2, d: 84, lit: [[-1e9, 110], [120, 300]],
  lv: [
    { tag: 'B1', name: 'B1 车库和私人庇护所', y: -3.7, h: 3, open: 119, say: '第 119 章起被玩家打通', rooms: [['坡道口', -27.3, -17], ['货梯', 31, -4.6], ['备用仓库的走廊', 40, 0], ['穿防化服的骸骨', 44, .6, -9, 119], ['合金门', 45.6, 0], ['种植架', 49.4, 0], ['金属锭和化学品', 55, 0, -9, 119], ['空货架', 55, 0, 120], ['手摇工作台', 60.4, 0, -9, 119], ['生活区', 65.6, 0], ['敞开的休眠舱', 67.4, 3.4], ['放射源', 64.4, -3.6, -9, 119], ['黏菌', -4, 8, -9, 119], ['流民的柴垛', -12, 10, 213, 241]],
      about: '放射源就在货梯旁边那扇门后面。门里是一条走廊，战前大概是备用仓库；尽头一扇锈了的合金门，门口倒着一具穿防化服的骸骨。门后是一座很小的私人庇护所：先是一排排长满青苔的种植架，后面的货架上整整齐齐放着铜锭、钢锭、铬锭、钨锭、化学品和金银锭，再后面是一张自己装的工作台，断电也能手摇。工作台背后还有一扇门，里面是生活区：正对着门的休眠舱早就坏了，旁边的单人床上躺着两具骨架，放射源就在一台像发电机的设备上（第 119 章）。东西第 120 章全部运走。' },
    { tag: 'B2', name: 'B2 车库', y: -7.4, h: 3.1, open: 119, say: '第 119 章起被玩家打通', rooms: [['从 B1 下来的坡道', -12, -16], ['报废的车', 8, 10], ['黏菌和菌毯', 18, -8, -9, 119], ['陷阱', 4, -4, 114, 119], ['水泵和积水坑', -30, 14]],
      about: '玩家和啃食者、爬行者在这一层打了很多次，第 119 章才清干净。第 212 章打算用这两层车库安置过冬的流民，搬进来才发现通风太差，人都改住在地上一层（第 213 章）。' },
  ], note: '两层车库、货梯旁的门、走廊、合金门、种植架、货架、工作台和生活区按第 119、120、212、213 章；尺寸、车辆和各处位置是推测。',
});
const TV: P = [0, 3000], TA = .08;
export const DS = cellar({
  id: 'dianshi', anchor: 'tv_station', at: put(TV, TA, 80, 6), turn: TA, title: '电视台地下车库', sub: '双层地下车库', amb: .19, d: 78, lit: [[-1e9, 300], [318, 630]],
  lv: [
    { tag: 'B1', name: 'B1 车库和修车的地方', y: -4, h: 3.4, open: 318, say: '第 318 章被玩家潜入', rooms: [['坡道口', 2, 24], ['征服者十号坦克', 19, -19, -9, 317], ['改装的防空卡车', 8, -18, -9, 317], ['匠人的工作台', -16, -20, -9, 317], ['炸塌的一角', 17, -17, 318], ['坦克残骸', 19, -19, 318], ['油桶', -22, 10]],
      about: '牙氏族在四新区外的营地，有二三十名匠人在这里修坦克。征服者十号停在东北角，旁边两辆改装过的防空卡车。第 318 章一架自爆无人机贴着地钻进坦克底盘下面，坦克当场报废，四分之一的车库塌了，地上炸出一个大坑。' },
    { tag: 'B2', name: 'B2 车库', y: -8, h: 3.3, open: 318, say: '第 318 章被玩家潜入', rooms: [['从 B1 下来的坡道', -12, -23], ['掠夺者的铺位', -10, 10, -9, 317], ['缴来的物资', 14, 6, -9, 317], ['塌下来的楼板', 17, -17, 318]],
      about: '下面一层存放物资，也住人。原文只说车库有两层，这一层怎么用是推测。第 318 章爆炸以后，东北角的楼板塌到这里。' },
  ], note: '双层车库、坦克和卡车的位置、塌掉四分之一和大坑按第 318 章；尺寸、修车工具和下层用途是推测。',
});
export const DY = cellar({
  id: 'dianyao', anchor: 'tv_ammo', at: put(TV, TA, -72, -20), turn: TA, title: '电视台弹药库', sub: '西楼地下室', amb: .17, d: 32, lit: [[-1e9, 300], [318, 630]],
  lv: [{ tag: 'B1', name: 'B1 弹药库', y: -3.8, h: 3, open: 318, say: '第 318 章被玩家潜入', rooms: [['上锁的铁门', -10.6, 4], ['靠墙的步枪', 0, -7, -9, 317], ['炮弹', 5, 3, -9, 317], ['弹药箱', -3, 1, -9, 317], ['炸塌的地下室', 0, 0, 318]],
    about: '铁门一直锁着，钥匙收在旁边门卫室的抽屉里。靠墙立着上千把步枪，还有许多一百毫米口径的炮弹。第 318 章两名玩家开锁进来，把炸药塞在弹药箱下面，爆炸把整栋西楼掀了起来。' }],
  note: '铁门、步枪数量、炮弹口径和爆炸按第 318 章；尺寸和箱子怎么码是推测。',
});
const VI: P = [-5300, 850], VA = .425;
export const JY = cellar({
  id: 'jinya', anchor: 'jinya_villa', at: put(VI, VA, -45, 45), turn: VA + Math.PI, title: '金牙别墅的地下室', sub: '五六十平方米的仓库', amb: .16, d: 17, lit: [[-1e9, 330]],
  lv: [{ tag: 'B1', name: 'B1 仓库', y: -3.5, h: 2.7, open: 333, say: '第 333 章被玩家打开', rooms: [['扯掉锁的铁门', -4, 2], ['氦-3 燃料棒的储气罐', 0, 0, -9, 334], ['拆了一半的仿生人', 2.4, -2.2], ['零件', -2.6, -2.4]],
    about: '金牙把地下室改成了仓库，五六十平方米，堆满杂物。正中间摆着一台橙色的装置，样子像煤气罐，谁也说不清是什么材料；第 334 章认出来，这是聚变燃料棒的储气罐，里面装着氦-3。别的战利品搬空以后，只有这间仓库原封不动。' }],
  note: '面积、铁门、橙色储气罐、散落的零件和拆了一半的仿生学机器人按第 333、334 章；怎么摆是推测。',
});
const QS: P = [-820, 23640], QA = .1;
export const QB = cellar({
  id: 'qingbai', anchor: 'qs_mall', at: QS, turn: QA, title: '青石百货中心地下', sub: '两层地下商业区和车库', amb: .19, d: 78, lit: [[-1e9, 300], [306, 320], [345, 630]],
  lv: [
    { tag: 'B1', name: 'B1 地下商业区', y: -4.6, h: 3.8, open: 303, say: '第 303 章起能看到', rooms: [['扶梯', 0, 0], ['掠夺者的铺位', -18, 8, -9, 305], ['抢来的东西', 18, -8, -9, 305], ['安置的居民', -18, 8, 306, 344], ['粮食', 18, -8, 306, 344], ['旧铺面', 0, -20]],
      about: '五层圆筒楼下面的地下商业区，牙氏族的千夫长把指挥部设在楼上。第 306 章前后玩家打下县城，大厅改成安置点和临时仓库。铺面、床铺和货物怎么摆是推测。' },
    { tag: 'B2', name: 'B2 商业区和车库', y: -9.2, h: 3.8, open: 303, say: '第 303 章起能看到', rooms: [['直通地面的车库', -18, 0], ['旧超市', 16, -4], ['清点过的缴获', -18, 14, 310, 344], ['缴获的卡车', -20, -12, 306, 344], ['扶梯', 0, 0]],
      about: '东半边是旧超市，西半边是车库，坡道直通地面。第 310 章缴获的枪、弹药、水泥和粮食在百货大楼附近的地下车库里清点；放在这一层是推测。' },
  ], note: '地下商业区两层、车库直通地面按第 303 章，缴获的清单按第 310 章；尺寸、铺面和用途是推测。',
});
const NS: P = [-541.6, 1229.1], NA = -1.152;
export const NB = cellar({
  id: 'nanshang', anchor: 'xz_ammo', at: NS, turn: NA, title: '南城商业中心地下车库', sub: '供应南部前线的弹药库', amb: .19, d: 90, lit: [[-1e9, 300], [332, 630]],
  lv: [{ tag: 'B1', name: 'B1 弹药库', y: -4.9, h: 3.8, open: 332, say: '第 332 章被玩家打下来', rooms: [['坡道口', 30, 24], ['炮弹', -20, -12, -9, 331], ['子弹箱', 4, -12, -9, 331], ['守军的沙袋', 24, 10, -9, 332], ['运弹药的卡车', 12, 10, -9, 331], ['打剩下的箱子', -20, -12, 332], ['弹坑', 14, 4, 332]],
    about: '废弃商业中心的地下车库里藏着一座弹药库，存放供应南部前线的军火。第 332 章狐牙带着不到三支百人队退守到这里；楼的地基牢，炮击和轰炸都没用，最后由投降的猿牙部众冲进车库拿下。' }],
  note: '用途、守军和战斗按第 332、334 章；尺寸和箱子怎么码是推测。',
});
export const CELLARS = [BH, DS, DY, JY, QB, NB];
