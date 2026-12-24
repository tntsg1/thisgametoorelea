// 学院两种仿生人的内部（i_clone 右边那台、T 系列）：骨架、头部用 droidin.ts 的公用零件，胸腹的设备各排各的。
// 原文只写到前臂连着折叠短刀、动作极快、沿用人联时代的编号（476、477、481、484），内部全部是推测。
import type { B, V3 } from './geo.ts';
import type { Model } from './skin.ts';
import { head, type Head, type Pose } from './body.ts';
import { Field } from './sdf.ts';
import { board, bones, brain, cooler, cranium, frameOf, gyro, pack, pump, push, radio, wire } from './droidin.ts';

/** 眼睛、头部坐标：和外面那层脸用同一套参数 */
export const skull = (J: Pose): Head => head(new Field(), J.hd, J.face, J.s, { ear: 1, brow: .8, lid: .4 });
const S2 = [1, -1] as const;
/** 公用部分：骨架、头、颈根配电板、骨盆里的陀螺 */
const base = (b: B, J: Pose, o: { ring: string; rams?: boolean; n: number; k?: number }) => { const s = J.s, C = frameOf(J); bones(b, J, { ring: o.ring, rams: o.rams, k: o.k }); cranium(b, skull(J), J, { n: o.n, ring: o.ring }); board(b, C(0, 1.432, .000), .140 * s, .042 * s); gyro(b, C(0, .985, .022), .036 * s); return C; };
/** 充电架前的那台：干杂活的型号，胸里两组电芯，腹里控制箱和散热器，背上通着充电触点 */
export const helperIn = (b: B, J: Pose) => {
  const s = J.s, C = base(b, J, { ring: 'dcel', n: 6 }); for (const q of S2) { pack(b, C, [q * .072, 1.312, .004], .080, .150, .080, s); wire(b, 'dorg', [C(q * .058, 1.392, .010), C(q * .045, 1.415, -.020), C(q * .020, 1.400, -.055)], .0042 * s); b.m('dcu').tube([C(q * .035, 1.330, -.150), C(q * .035, 1.330, -.110), C(q * .050, 1.300, -.070), C(q * .060, 1.260, -.030)], .0070 * s, { n: 14, seg: 9 }); }
  pump(b, C(0, 1.350, .016), .024 * s); brain(b, C(0, 1.198, .004), .140 * s, .046 * s, .068 * s); cooler(b, C(0, 1.120, .008), .140 * s, .072 * s, .052 * s); wire(b, 'dblu', [C(.020, 1.385, .018), C(.030, 1.405, 0), C(.028, 1.36, -.040), C(.040, 1.25, -.030), C(.066, 1.155, -.010)], .0050 * s); wire(b, 'dred', [C(-.020, 1.312, .018), C(-.026, 1.27, .022), C(-.040, 1.232, -.018), C(-.066, 1.155, -.010)], .0050 * s); brain(b, C(0, 1.050, .006), .110 * s, .036 * s, .050 * s, 'damb', 3);
};
/** T 系列：竖着一根供电母排，两侧收发机架，下面一排短时放电的电容，四肢用直线作动器 */
export const tseriesIn = (b: B, J: Pose) => {
  const s = J.s, C = base(b, J, { ring: 'dyel', rams: true, n: 9, k: 1.04 }); for (const q of S2) { radio(b, C(q * .074, 1.322, .002), .076 * s, .158 * s, .078 * s, 5); for (let i = 0; i < 3; i++) wire(b, i === 1 ? 'dyel' : 'dblk', [C(q * (.060 + i * .015), 1.402, .028), C(q * (.050 + i * .010), 1.440, .010), C(q * (.022 + i * .006), 1.448, -.030), C(q * (.012 + i * .005), 1.436, -.085)], .0030 * s); }
  b.m('dcu').tube([C(0, 1.240, .008), C(0, 1.320, .012), C(0, 1.405, -.006), C(0, 1.430, -.080)], .0095 * s, { n: 14, sec: [[-1, -.6], [1, -.6], [1, .6], [-1, .6]] }); b.m('dyel'); for (const y of [1.258, 1.32, 1.382]) b.box(C(0, y, .011), [.030 * s, .006 * s, .026 * s], .001);
  // 放电电容：两排立着的圆罐，下面一条铜排
  b.m('dfr').box(C(0, 1.158, -.004), [.150 * s, .005 * s, .070 * s], .001); for (const [z, n] of [[-.018, 6], [.014, 6]] as const) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .0235, p = C(x, 1.162, z), c = C(x, 1.222, z); b.m(i % 2 ? 'dcel' : 'dmo').cyl(p, c, .0102 * s, .0102 * s, .001, 16); b.m('dro').cyl(c, C(x, 1.227, z), .0050 * s, .0045 * s, 0, 10); } b.m('dcu').box(C(0, 1.229, .014), [.138 * s, .003 * s, .008 * s], 0).box(C(0, 1.229, -.018), [.138 * s, .003 * s, .008 * s], 0);
  cooler(b, C(0, 1.108, .006), .130 * s, .064 * s, .048 * s); brain(b, C(0, 1.044, .004), .118 * s, .040 * s, .052 * s, 'damb', 4);
  // 折刀的驱动：前臂里一根快速作动器，和一只贴着肘的储能罐
  for (const a of J.arms) { const L = (k: number, d: V3): V3 => [0, 1, 2].map(i => a.e[i]! + (a.w[i]! - a.e[i]!) * k + d[i]! * s) as V3, q = Math.sign(a.h[0]); push(b, L(.16, [q * .022, .012, 0]), L(.90, [q * .020, .010, 0]), .0085 * s, .60, 'dred'); }
};
const R = (name: string, at: V3, dir: V3, r: number) => ({ name, at, dir, inner: true, r, guess: true });
/** o 是展品里的位置换算 */
export const roomsHelper = (L: (x: number, y: number, z: number) => V3, D: (x: number, y: number, z: number) => V3): NonNullable<Model['parts']> => [R('叠层计算单元', L(0, 1.77, .02), D(.2, 1, .6), .16), R('电芯组', L(.075, 1.35, .05), D(.8, .4, 1), .16), R('散热器和风扇', L(.03, 1.16, .05), D(.8, .1, 1), .14), R('陀螺平衡仪', L(0, 1.025, .06), D(-.5, -.2, 1), .12), R('人工肌束', L(-.105, .76, .05), D(-.8, .1, 1), .18), R('膝关节伺服', L(-.116, .55, .06), D(-.8, -.1, 1), .14)];
export const ROOMST: NonNullable<Model['parts']> = [R('叠层计算单元', [0, 1.80, .03], [.3, 1, .4], .16), R('收发机架', [.078, 1.40, .05], [.8, .5, 1], .16), R('供电母排', [0, 1.36, .03], [-.6, .4, 1], .12), R('放电电容', [-.04, 1.255, .03], [-.8, 0, 1], .12), R('髋关节伺服', [-.105, .985, .05], [-1, .1, .6], .14), R('折刀的快速作动器', [.315, 1.31, .18], [1, .3, .6], .16)];
