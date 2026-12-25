// 20 号避难所聚居地遗址：楼层、取景和说明。几何见 v20ramp.ts（斜道和门厅）、v20way.ts（长隧道）、v20plaza.ts（广场）。
// 写到的：废城底下一条斜着往下的通道，两辆战车并排走都不挤，约废土纪元 50 年修成、70 年前后被埋；第 799 章被威兰特人挖出来；往里很长，尽头是广场，有长椅、刻着名字和预言的石碑，几千具骸骨（800）。
import { deep } from './deep.ts';
import { AT, HALL, PLAZA, RAMP, ry, TURN, WAY, wy } from './v20s.plan.ts';
const SLIT: [number, number][] = [[-1e9, 630], [799, 800]], SAY = '约废土纪元 50 年修成，70 年前后被埋，第 799 章挖开';
export const SY = { B1: -37, B2: -38.4, B3: -42.4 }, SH = { B1: 38, B2: 9.6, B3: 19 };
export const V20S = deep({
  id: 'v20s', anchor: 'v20_settle', at: AT, turn: TURN, title: '20 号避难所聚居地遗址', sub: '海北市废城下面', entry: [0, 0], over: 150, ruin: .55,
  look: { x: -78, y: -36, z: 46, d: 405, tilt: 43, heading: 0 }, pit: [-280, -52, 104, 176], reach: 60, auto: [12, 45], big: 1.6,
  note: '斜道、长隧道、广场、长椅、石碑和骸骨按第 799、800 章；深度、长度、隧道两边住人的窑洞和广场的样子是推测。石碑上的字只画成刻痕，不编内容。第 799 章以前斜道埋着，里面没有灯，剖面只给一点底光看清轮廓。',
  floors: [
    { tag: 'B1', name: '斜道', y: SY.B1, h: SH.B1, A: 60, B: 90, step: 1e4, up: 1e4, say: SAY, lit: SLIT, look: { x: 82, y: -24, z: 100, d: 212, tilt: 55, heading: 0 }, pit: [48, -30, 118, 176], amb: .11,
      zones: [0, 1, 2, 3].map(i => { const z = RAMP.z1 + 39 * i, y = ry(z) - .8; return { x0: 72, z0: z - .5, w: 20, d: 40, y: y - SY.B1, h: 15, n: 260, cv: .6 }; }).concat([{ x0: HALL[0] - 1, z0: HALL[1] - 1, w: 28, d: 28, y: 0, h: 9.6, n: 260, cv: .6 }]),
      about: '接着地面上挖开的口子往下走，地下的部分一百五十多米长，降二十五米。两条车道各四米多宽，两辆战车并排走都不挤（第 799 章）。中间一条齿轨和一根钢索，是当年往下送设备用的（推测）。上头三十来米原先被碎混凝土填死，威兰特人清出来以后重新撑了钢拱。走到底是门厅，推拉的防爆门卡在半开的地方。',
      rooms: [['挖开的口子', RAMP.x, 172], ['重新支护的一段', RAMP.x, 136], ['斜道', RAMP.x, 84], ['门厅', 84, -3], ['绞车', 82, -12], ['防爆门', 70, -2], ['登记处', 92, 2]] },
    { tag: 'B2', name: '长隧道', y: SY.B2, h: SH.B2, A: 200, B: 20, step: 1e4, up: 1e4, say: SAY, lit: SLIT, look: { x: -62, y: -36, z: 3, d: 206, tilt: 41 }, pit: [-206, -24, 78, 20], amb: .11,
      zones: [0, 1, 2, 3, 4].map(i => ({ x0: WAY.x1 - .5 + i * 53.3, z0: -14.6, w: 54.4, d: 25, h: 9.4, n: 420, cv: .56 })),
      about: '两百六十多米长，地面缓缓往西低下去。两边的岩壁里掏出一间间窑洞，北边上下两层，外面挑出走廊；一间住一户，靠门厅一头是仓库和作坊，中段是集市、诊所和学堂，再往里是住家。路中间铺着手推车的窄轨。东西都还摆在原处，落了一百多年的灰（窑洞和用途是推测）。',
      rooms: [['仓库', 52, -10], ['作坊', 20, -10], ['集市', -20, -2], ['诊所', -38, -10], ['学堂', -57, -10], ['住家（北）', -110, -10], ['住家（南）', -110, 6], ['水房', -88, 6], ['粮仓', 34, 6], ['培植间', -8, 6], ['塌方', -150, -2]].map(([a, b, c]) => [a, b, c] as [string, number, number]) },
    { tag: 'B3', name: '广场', y: SY.B3, h: SH.B3, A: 44, B: 44, step: 1e4, up: 1e4, say: SAY, lit: SLIT, look: { x: PLAZA.x, y: -40, z: PLAZA.z + 1, d: 92, tilt: 46 }, pit: [-280, -52, -182, 48], amb: .11,
      zones: [{ x0: PLAZA.x - 38, z0: PLAZA.z - 38, w: 76, d: 76, h: 12, n: 640, cv: .62 }],
      about: '隧道尽头是一座圆形的广场，直径七十多米，一圈圈台阶往下，摆着长椅，当中立着石碑，碑上刻着名字和预言。地上、台阶上、长椅上是几千具骸骨（第 800 章），多数靠在一起，随身的东西放在旁边。搜索队铺了木板走道，不踩到骸骨。',
      rooms: [['石碑', PLAZA.x, PLAZA.z], ['名字墙', PLAZA.x, PLAZA.z - 9], ['东边的入口', PLAZA.x + 30, PLAZA.z], ['台阶和长椅', PLAZA.x - 20, PLAZA.z - 20], ['边缘走廊', PLAZA.x, PLAZA.z - 35], ['搜索队的灯', PLAZA.x + 14, PLAZA.z + 12]] },
  ],
  within(tag, x, y, z) {
    if (tag === 'B1') { const f = y + SY.B1; return Math.abs(x - RAMP.x) < 5.6 && z > 9 && z < 168 && f > ry(z) && f < ry(z) + 6.6 || x > HALL[0] && x < HALL[2] && z > HALL[1] && z < HALL[3] && f < -28.6; }
    if (tag === 'B2') { const f = y + SY.B2 - wy(x), d = Math.abs(z - WAY.z); return x > WAY.x1 && x < WAY.x0 && f > -.2 && (d < WAY.b ? f < 3 + 5.4 * Math.sqrt(1 - (d / WAY.b) ** 2) : z < WAY.z && d < 11 ? f < 6.2 : d < 11 && f < 2.9); }
    const r = Math.hypot(x - PLAZA.x, z - PLAZA.z) / PLAZA.R; return r < 1 && y + SY.B3 < PLAZA.rim + 5 + 9.4 * Math.sqrt(1 - r * r);
  },
});
