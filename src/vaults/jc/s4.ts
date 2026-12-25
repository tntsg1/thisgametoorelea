// 奇部落的巢：旧居民安置点底下的地铁站和大型停车场。几何：B1 在 q1.ts，B2 在 q2.ts，B3 在 q3.ts，零件在 qkit.ts。
// 写到的：锦河市最早的起点底下有地铁站和大型地下停车场，空间很高很宽，变种人住在里面（604、605）；地铁四通八达，教会的武器从南郊仓库沿地铁送进城（606）；614 章残部躲在地铁里，从各个入口出来投降。
// 推测的：层数、尺寸、每一片拿来做什么、660 章以后空掉。
// 地面在 scenes/city/sites/jinhe/den.ts：两口楼梯 (±14, −20)、两条车道 (150, 40) 和 (−150, 60)。这里的原点在场地坐标 (0, 38)。
// 车站在北边，镜头也从北边看：剖面整个转了 180 度，几何文件里的坐标还是场地的方向（+z 朝南），由 turned 转过去；这个文件里 floors 的 rooms、look 等写的也是场地方向，由 S4 换算。
import { deep, type Storey } from '../hy/deep.ts';
import type { R4 } from './kit.ts';
const R = .06, at = (s: number, t: number): [number, number] => [-770 + s * Math.cos(R) - t * Math.sin(R), 1400 + s * Math.sin(R) + t * Math.cos(R)], C0 = at(0, 38);
/** 停车场外墙的半长、半宽，柱距 */ export const A = 84, B = 42, BAY = 8.4;
export const Y = { B1: -7.2, B2: -13.8, B3: -23.4 }, H = { B1: 5.2, B2: 5, B3: 8.4 };
/** 站厅；扶梯的中线、上下两头离中心多远；站台面高、站台半宽、两条线离中线多远；车站两头；隧道画到哪里 */
export const HALL: R4 = [-33.6, -42, 33.6, -16.8], ZE = -29.4, E0 = 30, E1 = 3.8, PH = 1.1, PW = 5.6, TR = 8.4, XS = 62, XT = 97;
/** 两层停车场之间的坡道：中线 z，上口和下口的 x */ export const RZ = 37.8, RX: [number, number] = [-25, 25];
/** 通到外面车道的隧洞中线 */ export const DZ = 21;
/** 部落住着；联盟占着；残部投降（撤走的时间是推测） */ export const HELD: [number, number] = [-1e9, 604], ALLY: [number, number] = [605, 659], YIELD: [number, number] = [614, 640];
/** 教会送武器进来的几章 */ export const ARMS: [number, number] = [598, 604];
const LIT: [number, number][] = [[-1e9, 602], [605, 616], [660, 700]], inR = ([a, b, c, d]: R4, x: number, z: number) => x > a && x < c && z > b && z < d, BOX: R4 = [-A, -B, A, B];
const neg = ([a, b, c, d]: readonly number[]): R4 => [-c, -d, -a, -b], F: Storey[] = ([
  { tag: 'B1', name: 'B1 站厅和上层停车场', y: Y.B1, h: H.B1, A, B, step: -12, n: 1100, lit: LIT, amb: .15, say: '安置点广场下面（第 604 章）', look: { x: 0, z: -3, d: 152, tilt: 50 }, pit: [-103, -66, 103, 52], zones: [{ x0: -99, z0: -60, w: 198, d: 103, h: 7.4 }],
    about: '地铁站厅和停车场连在一起，又高又宽，变种人就住在里面（第 604、605 章）。车位上只剩锈车壳，拆下来的车门和铁皮拼成了窝棚，过道里点着油桶火。两条车道通到广场两边，两口楼梯通到站棚底下。哪一片做什么用是推测。',
    rooms: [['广场下来的楼梯', 14, -40], ['站厅', 0, -21], ['停车场东头', 60, -4], ['停车场西头', -60, -4], ['车道口', 80, 21], ['成片的窝棚', -46, 34], ['下二层的坡道', 0, 37]] },
  { tag: 'B2', name: 'B2 下层停车场', y: Y.B2, h: H.B2, A, B, step: 11, n: 1050, lit: LIT, amb: .13, look: { x: 0, z: 0, d: 142, tilt: 50 }, pit: [-94, -52, 94, 52], zones: [{ x0: -85, z0: -43, w: 170, d: 86, h: 6 }],
    about: '同样大的一层，更黑更挤。中间清出一块空场，几辆车壳垒成高台，图腾和火盆围着；四周是一排排铺位。北面两边原来的泵房和风机房改成了水窖和铁匠铺。这一层写到的只有“大型地下停车场，变种人住在里面”（第 604、605 章），用途都是推测。',
    rooms: [['聚会的空场', 0, 2], ['铺位', -58, 10], ['铺位东片', 58, 10], ['水窖', -60, -30], ['铁匠铺', 60, -30], ['扶梯井', 0, -29], ['上一层的坡道', 0, 37]] },
  { tag: 'B3', name: 'B3 站台和隧道', y: Y.B3, h: H.B3, A: XT, B: 44, step: 33.6, n: 1150, lit: LIT, amb: .13, say: '地铁四通八达（第 606 章）', look: { x: 0, z: -29, d: 118, tilt: 44 }, pit: [-103, -54, 103, -6], zones: [{ x0: -98, z0: -45, w: 196, d: 31, h: 9 }],
    about: '岛式站台，两边各一条线。北面那条停着一列走不动的车，车厢里也住了人；南面那条留着走平板车，教会的武器就从南郊沿地铁送进城（第 606 章）。第 614 章以后，躲在隧道里的残部从各个站口出来投降。站台的样子、列车是推测，隧道往两头继续延伸，这里只画到站外三十多米。',
    rooms: [['站台', 0, ZE], ['住人的列车', -20, ZE - TR], ['运武器的线路', 24, ZE + TR], ['往北的隧道', -82, ZE - TR], ['往南郊的隧道', 82, ZE + TR]] },
] as Storey[]).map(f => ({ ...f, rooms: f.rooms.map(([n, x, z]) => [n, -x, -z] as [string, number, number]), look: { ...f.look, x: -(f.look.x ?? 0), z: -(f.look.z ?? 0) }, pit: neg(f.pit!), zones: f.zones!.map(q => ({ ...q, x0: -q.x0 - q.w, z0: -q.z0 - q.d })) }));
export const S4 = deep({
  id: 'qichao', anchor: 'old_settlement', title: '奇部落的巢', sub: '锦河市旧居民安置点 · 地铁站和停车场', big: 1, entry: [-14, 56], front: true,
  at: { x: C0[0], z: C0[1], ground: C0 }, turn: R + Math.PI, floors: F, look: { x: 0, y: -13, z: 6, d: 150, tilt: 46, heading: 0 }, pit: neg([-105, -68, 105, 54]), reach: 132, over: 40, auto: [40, 60], hidden: ['ceilTE', 'ceilTW'],
  within: (t, X, y, Z) => { const x = -X, z = -Z; return t === 'B3' ? inR([-XS, ZE - 11.6, XS, ZE + 11.6], x, z) || Math.abs(x) < XT && Math.abs(Math.abs(z - ZE) - TR) < 2.6 && y < 5 : inR(BOX, x, z) || t === 'B1' && (Math.abs(Math.abs(x) - 14) < 2.6 && z > -58 && z < 0 || Math.abs(x) < 97 && Math.abs(z - DZ) < 3.5); },
  solids: [{ lv: 1, y0: Y.B1 - .5, y1: Y.B1 + H.B1 + 1, b: [-A - 1, -B - 1, A + 1, B + 1] }, { lv: 2, y0: Y.B2 - .5, y1: Y.B2 + H.B2 + 1, b: [-A - 1, -B - 1, A + 1, B + 1] }, { lv: 3, y0: Y.B3 - .5, y1: Y.B3 + H.B3 + .6, b: neg([-XT, ZE - 13, XT, ZE + 13]) }],
  note: '底下有地铁站和大型停车场、空间又高又宽、变种人住在里面，按第 604、605 章；武器沿地铁运进城按第 606 章；残部投降按第 614 章。层数、尺寸和每一片的用途是推测。',
});
