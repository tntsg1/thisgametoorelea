// 70 号避难所的备用入口（723–725），在地图上的真实位置：海底峡谷东壁那个洞的尽头，齿轮门后面的仓库和长廊的头一段。整座避难所见 s70.ts，这里用同一套仓库的画法（v70deep.ts），门正好对着 scenes/city/sites/beiyong 的那扇。
// 坐标：局部的 x 反着地图的 x（turn 是 180 度），齿轮门在局部 x = 226，也就是场地里 x = 1830 附近；空地海拔 −379 米，这里的海床大约 −244 米，仓库在海床下面 135 米。
import type { Spec } from '../spec.ts';
import { deep } from './deep.ts';
import { DOOR, H, HALLWAY, WARE } from './s70.ts';
/** 入口取在仓库正中；门的中线（局部 x = 228）落在场地的 x = 1830 */ const MID = 182, AT = 1830 + DOOR.x + 2 - MID, BACK = 96;
/** 海床到仓库地面 */ export const DOWN = 135.5;
export const S70B: Spec = deep({
  id: '70b', anchor: 'v70_beiyong', at: { x: AT, z: 0, ground: [1880, 0] }, turn: Math.PI, title: '70 号避难所 · 备用入口', sub: '海底峡谷的洞后面 · 工程入口仓库', entry: [MID, 0], big: 1.4,
  floors: [{ tag: '仓库', name: '工程入口仓库', y: -DOWN, h: H.works, A: 226, B: 40, step: 6, say: '备用入口，第 725 章打开', amb: .05, look: { x: 170, z: -2, d: 142, tilt: 48 },
    zones: [{ x0: WARE[0] - 1, z0: WARE[1] - 1, w: 90, d: 66, n: 900, cv: .95 }, { x0: BACK - 2, z0: -7, w: WARE[0] - BACK + 3, d: 14, h: 9, n: 420, cv: .7 }], pit: [86, -62, 254, 62],
    about: '海豚号从洞里浮上来，码头边是一片空地，空地尽头就是这扇齿轮门（第 723 章）。门没有接进避难所的安保系统，旁边的岩壁上刻着当年的人留下的话，积了一层灰（第 723–725 章）。门后是一座又大又空的仓库，第 725 章一千多人挤在这里等着开门；终端机接着主服务器，管理者的权限在这里改。往里是长廊，通向近三公里外的避难所（仓库的尺寸和设备是推测）。',
    rooms: [['齿轮门', 218, 0], ['空旷的仓库', 182, 6], ['终端机', 150, -28], ['长廊', 116, 0], ['通往避难所', 99, 0]] }],
  look: { x: 172, y: -DOWN + 6, z: 0, d: 196, tilt: 44, heading: 0 }, pit: [90, -58, 250, 58], reach: 132, auto: [16, 70], over: 60, tall: ['cap'],
  within: (_, x, y, z) => y < H.works && (x > WARE[0] && x < WARE[2] && z > WARE[1] && z < WARE[3] || x > BACK && x <= WARE[0] && Math.abs(z) < HALLWAY.b && y < HALLWAY.h),
  solids: [{ lv: 1, y0: -DOWN - .5, y1: -DOWN + H.works, b: [WARE[0], WARE[1], WARE[2], WARE[3]] }], label: { 仓库: [182, 20] },
  note: '齿轮门、空旷的仓库、终端机、长廊按第 723–725 章；仓库的尺寸、墙上的框架和起重机是推测。',
});
