// 马夫镇（锦川行省中部，727–942）的总体布局。坐标 ll:108.00,25.00，米，x 向东、z 向南，原点在镇中间的广场。
// 书里写到的（括号里是章号）：在一片茂盛的红树林旁边，离奇点城约一百五十公里，两三千户、七八千人；先是养马换马的地方，后来养牛羊、给过路人歇脚；很多人家是两层木屋，梯子在外面；
// 广场上有公告栏；联盟的铁路修到这里（727），往南再没有人烟（728）；天水的支流经过这一带（727）；卖牛奶、马奶和烤肠（728、733）；旧仓库里有一台从城里拖回来的坦克（741、742），车站有装卸吊车（742）；
// 灰雾边缘，难民往这里逃（746），装甲部队穿过附近的荒原（747）；902 还没有多少机器种地；906 列车从月台边开过。
// 推测的：街怎么走、马场和牧场的位置、水道的形状、铁路 702 章开始往这里修、760 以后镇子长大。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { lazy, plots, settle, warper, type Layout, type Plot } from '../jcvillage/settle.ts';

export const SITE = 'll:108,25', BOX: [number, number, number, number] = [-3600, -3700, 3600, 3700];
/** 开始修铁路（推测）、通车、改成旅馆酒馆、坦克装车、坦克运走、雾边、装甲部队、雾散（推测）、长大（推测）、902 */
export const T = { lay: 702, rail: 720, inn: 733, load: 741, sold: 742, fog: 746, march: 747, clear: 752, grow: 800, late: 902 } as const;
export const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** 没有围墙：房子到边上自己稀下去 */ export const RING: P[] = [[-440, -250], [-300, -350], [-90, -310], [60, -392], [270, -330], [410, -190], [424, 60], [400, 250], [262, 372], [60, 318], [-120, 402], [-310, 330], [-420, 180], [-486, -40]];
const MAIN: P[] = [[-470, -96], [-330, -60], [-180, -34], [-60, -8], [40, 4], [170, 22], [300, 36], [440, 40]], NS: P[] = [[96, -420], [70, -260], [30, -130], [6, -40], [-4, 50], [-30, 170], [-20, 290], [-50, 420]], W1: P[] = [[-250, -330], [-226, -190], [-250, -50], [-224, 90], [-260, 220], [-230, 330]], E1: P[] = [[262, -330], [238, -190], [250, -80], [238, 30], [262, 150], [240, 330]];
/** 广场、牲口市、马场（赛马的跑道是推测）、旧仓库、奶站、镇公所 */
export const LOT = { sq: rect(-44, -44, 36, 40), hall: rect(-40, -82, 20, -48), market: rect(-196, 44, -96, 116), old: rect(-392, 40, -336, 84), dairy: rect(60, 62, 118, 104), smoke: rect(126, -66, 176, -30) } as const;
const all: () => Layout = lazy(() => settle({ ring: RING, mains: [[MAIN, 3.6], [NS, 3.4], [W1, 2.6], [E1, 2.6]], holes: Object.values(LOT), lot: 3000, lane: 2, seed: 727, n: 1500, a: [4, 5.8], b: [3.3, 4.4], fa: [5, 7], fb: [3.8, 4.8], two: [.66, .94], gap: 1, set: [2, 5], warp: 15 }));
/** 靠边的房子按离边多远抽掉一些 */ export const town: () => Layout = lazy(() => { const L = all(), r = (k: number) => (k * 7919 % 997) / 997; return { ...L, houses: L.houses.filter(h => sdPoly(RING, h.x, h.z) < -8 - 92 * r(h.k) * r(h.k + 31)) }; });
const W = warper(727, 15);
/** 镇子南边的马场、东北和南边的围栏牧场 */ export const TRACK: [P, number, number, number] = [[-150, 590], 150, 78, .1], PENS: P[][] = [[[470, -520], [760, -560], [820, -330], [560, -270], [462, -330]], [[-620, -560], [-360, -640], [-270, -420], [-430, -330], [-560, -380]], [[120, 470], [360, 440], [420, 640], [260, 760], [90, 680]]];

// ───────── 铁路、公路、水道 ─────────
/** 铁路从奇点城来，贴着镇子东边往南去卫府 */ export const RAIL: P[] = curve([[1240, -3690], [1010, -2500], [700, -1300], [556, -500], [540, 40], [548, 480], [620, 1300], [560, 2400], [420, 3690]], 40);
export const BEI: P[] = curve([W(NS[0]), [130, -700], [420, -1500], [760, -2600], [980, -3690]], 50), NAN: P[] = curve([W(NS[NS.length - 1]), [10, 700], [180, 1400], [260, 2500], [120, 3690]], 50), DONG: P[] = curve([W(MAIN[MAIN.length - 1]), [600, 56], [1300, -80], [2400, 60], [3590, -40]], 50);
export const LINES: Line[] = [road('bei', BEI, 3, RoadCls.Dirt, { ruin: .25, lamps: false }), road('nan', NAN, 2.8, RoadCls.Dirt, { ruin: .4, lamps: false }), road('dong', DONG, 2.4, RoadCls.Dirt, { ruin: .4, lamps: false })];
const pr = new Path([RAIL], 300), pw = new Path([BEI, NAN, DONG], 200); export const railD = (x: number, z: number): number => pr.near(x, z)?.d ?? 1e4, wayD = (x: number, z: number): number => pw.near(x, z)?.d ?? 1e4;
/** 水道：一条主河汊、两条岔出去的浅沟 */ export const CREEK: P[] = curve([[-1500, -3690], [-1360, -2600], [-900, -1700], [-1010, -900], [-660, -330], [-640, 120], [-900, 700], [-820, 1400], [-1300, 2300], [-1640, 3000], [-1904, 3690]], 40), ARM: P[] = curve([[-660, -330], [-900, -160], [-1180, -260], [-1500, 60], [-1420, 500], [-1000, 660]], 30), ARM2: P[] = curve([[-1010, -900], [-1400, -760], [-1600, -1100], [-2000, -900]], 30);
const pc = new Path([CREEK], 900), pa = new Path([ARM, ARM2], 700); /** 离水边多远，负数在水里 */ export const creekD = (x: number, z: number): number => Math.min((pc.near(x, z)?.d ?? 900) - (24 + 9 * wn(x, z, 260, 81)) * mix(.2, 1, smooth(-3300, -1500, z)) * mix(1, .26, smooth(2000, 3400, z)) /* 上游从湿地里慢慢汇出来，下游接上原野上的小河 */, (pa.near(x, z)?.d ?? 700) - 9 - 5 * wn(x, z, 160, 82));
/** 水面海拔 */ export const WL = 239.4;

// ───────── 地面 ─────────
const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
export const weightAt = (x: number, z: number): number => { const s = edge(x, z), n = 180 * wn(x, z, 640, 83); return smooth(40, 1040, s + n * smooth(40, 480, s)); };
export const townD = (x: number, z: number): number => sdPoly(RING, x, z);
/** 红树林：主河汊两边几百米，靠镇子一侧收住 */ export const swamp = (x: number, z: number): number => { const d = pc.near(x, z)?.d ?? 900, R = 420 + 190 * wn(x, z, 620, 84) + 70 * wn(x, z, 170, 85), s = smooth(-1050, -560, x + 170 * wn(x, z, 380, 94)) * smooth(-1500, -700, z) * (1 - smooth(700, 1500, z)) /* 镇子对面那一段才收窄 */, e = R + (60 + 60 * wn(x, z, 210, 86) - R) * s; return (1 - smooth(Math.max(20, e - 60), e, d)) * smooth(-2500, -1700, z + 420 * wn(x, z, 520, 95)) * (1 - smooth(1500, 2400, z + 420 * wn(x, z, 520, 96))); };
export const plain = (x: number, z: number): number => {
  const flat = .16 + .84 * smooth(-20, 220, Math.min(townD(x, z), Math.max(0, railD(x, z) - 12) * 2)), hill = smooth(1300, 3300, Math.hypot(x - 500, z) + 300 * wn(x, z, 900, 87)), dry = 242.6 + (2.2 * wn(x, z, 900, 88) + 1 * wn(x, z, 240, 89) + .3 * wn(x, z, 70, 90)) * flat + hill * (1.5 + 4 * wn(x, z, 760, 91)), d = creekD(x, z), k = swamp(x, z), mud = WL + .32 + .5 * wn(x, z, 46, 92) + .22 * wn(x, z, 17, 93), land = mix(dry, mud, k), bank = smooth(-3, 34, d);
  return d < -3 ? WL - .5 - 1.7 * smooth(-3, -20, d) : mix(WL - .5, land, k > .5 ? smooth(-3, 9, d) : bank);
};
export const waterAt = (x: number, z: number, h: number): number => h < WL && (creekD(x, z) < 14 || swamp(x, z) > .45) ? WL : -Infinity;
/** 种的地：镇子东边、北边一圈，不多（902） */ export const tilled = (x: number, z: number): number => { const d = townD(x, z); if (d < 20) return 0; const n = wn(x, z, 480, 94) + .5 * wn(x, z, 160, 95), R = 800 + 220 * n, q = Math.hypot((x - 260) * .8, (z + 60) * 1); return smooth(R, R - 60, q) * smooth(20, 40, d) * smooth(14, 24, railD(x, z)) * smooth(6, 12, wayD(x, z)) * (1 - smooth(.02, .2, swamp(x, z))) * smooth(40, 80, creekD(x, z)) * Math.min(...PENS.map(p => smooth(4, 16, sdPoly(p, x, z)))) * smooth(0, 30, Math.hypot((x - TRACK[0][0]) / 200, (z - TRACK[0][1]) / 125) * 100 - 100); };
export const fields: () => Plot[] = lazy(() => plots({ box: { x0: -900, z0: -1150, x1: 1500, z1: 1100 }, seed: 7271, ang: .34, row: 2.6, b: [10, 19], a: [22, 58], bend: 90, path: 5, ok: (x, z) => tilled(x, z) > .5 }));
export { clamp };
