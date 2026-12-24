// 云下市定居点的存档点：楼层、取景和说明。几何在 camp.ts，外形和 scenes/city/sites/yunxia/camp.ts 的 saveHouse 对齐。
// 原文写到的：母巢处理以后联盟在这里建了存档点（709）；第 730 章开放定居点；后来叫云下市特区（855）。联盟别处的存档点有百来台休眠舱，浴室接了水管（245）。
// 推测的：这一座的大小、分层、哪间屋子做什么。
import { T, lotOf } from '../../scenes/city/sites/yunxia/plan.ts';
import type { Room } from '../spec.ts';
import { tower, type Floor } from '../tower.ts';
/** 屋子的半长、半宽；室内的半长、半宽；在定居点地块里的位置 */
export const HA = 34, HB = 20, A = 33.7, B = 19.7, AT: [number, number] = [-25, -90], CUT = 3;
/** 刚建好；定居点开放以后；成了特区以后 */
export const RAW: [number, number] = [-1e9, T.open - 1], OPEN: [number, number] = [T.open, 1e9], TOWN: [number, number] = [T.open, T.zone - 1], ZONE: [number, number] = [T.zone, 1e9];
const L = lotOf('camp'), c = Math.cos(L.r), s = Math.sin(L.r), at: [number, number] = [L.x + AT[0] * c - AT[1] * s, L.z + AT[0] * s + AT[1] * c];
const F = (tag: string, name: string, y: number, h: number, rooms: Room[], about: string, o: Partial<Floor> = {}): Floor => ({ tag, name, y, h, rooms, about, say: '第 709 章起建成，布置是推测', lit: [[-1e9, 720], [T.open, 760]], ...o });
export const CAMP = Object.assign(tower({
  id: 'yxcamp', anchor: 'yxs_camp', at, turn: L.r, since: T.save, title: '云下市存档点', sub: '两层，一百二十台休眠舱', a: 35.6, b: 25.2, top: 13.6, A, B, cut: CUT, front: 40, side: 10, look: { y: 4, d: 72, tilt: 56, heading: 14 },
  note: '母巢处理以后联盟在云下市建了存档点（第 709 章），第 730 章开放定居点，第 855 章已经叫云下市特区。大小、分层和布置都是推测；百来台休眠舱和接了水管的浴室，参照联盟在别处的存档点（第 245 章）。',
  floors: [
    F('休眠舱', '休眠舱大厅', .5, 4, [['大门', 0, 18], ['接待台', 0, 8], ['任务牌', -7, 12], ['西厅', -21, 0], ['东厅', 21, 0, T.open], ['还没拆箱的休眠舱', 21, 0, -1e9, T.open - 1], ['储物柜', 0, -1], ['浴室', 0, -14], ['楼梯', 6, 2]], '进门是接待台和任务牌，两边各六十台休眠舱，后面是储物柜和接了水管的浴室。刚建好的时候只开了西厅，东厅的舱还装在箱子里；第 730 章定居点开放以后两边都住满了。', { cv: .5, n: 700 }),
    F('办事层', '指挥、食堂和医务', 4.9, 3.6, [['指挥室', -23, -11], ['工兵的地图桌', -23, -11, -1e9, T.open - 1], ['食堂', -20, 10], ['机房', 0, -13], ['休息厅', 0, 11], ['医务室', 25, 11], ['值班宿舍', 13, 11], ['装备库', 23, -11]], '上层是管事的地方：指挥室、机房和备用电源、食堂、医务室、装备库，还有给值班的人睡的铺位。', { cv: .5, n: 700 }),
    F('屋顶', '屋顶设备', 8.9, 5, [['散热风机', 0, -9], ['空调机组', 0, 8], ['检修口', 30, 0], ['天线', 30, -16]], '一百多台休眠舱都要散热，屋顶一排五台大风机，另外三台空调机组给大厅换气。', { sky: 400, lit: undefined }),
  ],
}), {});
