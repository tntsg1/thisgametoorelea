// 希望镇（尘埃镇以东三十公里，562–614）和镇南两公里的希望农庄。坐标 ll:107.78,26.80，米，x 向东、z 向南，原点在镇公所前面的广场。
// 书里写到的（括号里是章号）：一千多户（569、573），东南西北四个大门（569），镇中央有公所和一间圆桌会议室（569），教堂也在中央，尖顶铺瓦，原来是间仓库，有后院（573）；
// 灰熊与路灯酒馆、鞣皮坊、老木匠、铁匠、旅馆（569）；西门外是森林（572），北边也有林子（598）；种地、放牛、砍树、打猎的都有（573）。
// 农庄在镇南，三层炮楼立在农田中间，混凝土围墙上架机枪，门楼四米高，墙外一排窝棚，墙里有机库和两架 W-2，跑道拿来晒麦子，一条泥巴路通镇子（570、571）；北边有座废弃矿井（571）；
// 598 灰雾从农庄漫到镇北；614 全镇搬走，只剩空房子，地里还有菌丝。
// 推测的：街怎么走、各家店的位置、教堂哪一章盖好、742 以后荒草长起来。
import { smooth } from '../../../../shared/noise.ts';
import { Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { lazy, plots, settle, warper, type Layout, type Plot } from '../jcvillage/settle.ts';

export const SITE = 'll:107.78,26.80', BOX: [number, number, number, number] = [-3200, -3000, 3200, 3400];
/** 教堂盖好（推测）、堵门挖工事、变种人攻西门、打退以后、灰雾、搬空、荒草（推测） */
export const T = { church: 556, dig: 569, fight: 571, calm: 573, fog: 598, empty: 614, wild: 742 } as const;
export const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const RING: P[] = [[-330, -140], [-262, -222], [-96, -238], [38, -202], [168, -236], [296, -176], [350, -44], [312, 88], [226, 148], [152, 236], [-18, 250], [-146, 200], [-282, 196], [-352, 62]];
const WE: P[] = [[-396, 10], [-250, 22], [-120, 6], [-40, 8], [44, 4], [160, -18], [290, -30], [402, -36]], NS: P[] = [[-20, -282], [-14, -160], [4, -60], [8, 6], [2, 90], [30, 180], [44, 296]], XI: P[] = [[-206, -196], [-194, -110], [-170, 12], [-150, 110], [-142, 170]], DO: P[] = [[190, -200], [176, -120], [166, -18], [192, 80], [178, 176]];
/** 广场、公所、教堂和后院、酒馆、旅馆和停车的院子、皮坊、铁匠铺、木匠铺、牛圈 */
export const LOT = { sq: rect(-32, -20, 46, 34), hall: rect(-34, -64, 28, -24), church: rect(56, -90, 104, -18), bar: rect(50, 158, 86, 192), inn: rect(-70, 142, 4, 214), tan: rect(-302, 62, -246, 116), smith: rect(-98, 26, -62, 58), wood: rect(-150, -74, -102, -34), cow: rect(214, 54, 276, 106) } as const;
export const town: () => Layout = lazy(() => settle({ ring: RING, mains: [[WE, 3.2], [NS, 3.2], [XI, 2.2], [DO, 2.2]], holes: Object.values(LOT), lot: 2300, lane: 1.6, seed: 562, n: 800, a: [3.7, 5.6], b: [3, 4.2], fa: [4.6, 6.6], fb: [3.8, 4.8], two: [.2, .8], gap: .8, set: [.9, 3.6], warp: 11 }));
const W = warper(562, 11);

// ───────── 农庄 ─────────
export const FARM: P = [60, 2030], FR: P[] = ([[-178, -92], [-40, -112], [96, -100], [186, -70], [196, 70], [120, 104], [-60, 112], [-186, 96]] as P[]).map(([x, z]): P => [FARM[0] + x, FARM[1] + z]), GATE: P = [FARM[0] + 6, FARM[1] - 108.6];
/** 矿井口（571） */ export const MINE: P = [980, -1620];

// ───────── 路 ─────────
export const NONG: P[] = curve([W(NS[NS.length - 1]), [60, 700], [20, 1200], [50, 1600], [66, 1840], [66, 1924]], 40), DONGNAN: P[] = curve([[50, 340], [200, 540], [700, 900], [1700, 1760], [3190, 2620]], 50), XIMEN: P[] = curve([W(WE[0]), [-900, -40], [-1900, 60], [-3190, -60]], 50), DONGMEN: P[] = curve([W(WE[WE.length - 1]), [900, 40], [1900, -60], [3190, 40]], 50), BEIMEN: P[] = curve([W(NS[0]), [10, -700], [240, -1200], [700, -1540], [950, -1600]], 40);
export const LINES: Line[] = [road('nong', NONG, 2.4, RoadCls.Dirt, { ruin: .3, lamps: false }), road('dongnan', DONGNAN, 3, RoadCls.Dirt, { ruin: .25, lamps: false }), road('ximen', XIMEN, 2.8, RoadCls.Dirt, { ruin: .3, lamps: false }), road('dongmen', DONGMEN, 2.4, RoadCls.Dirt, { ruin: .4, lamps: false }), road('beimen', BEIMEN, 2, RoadCls.Dirt, { ruin: .6, lamps: false })];
const pw = new Path([NONG, DONGNAN, XIMEN, DONGMEN, BEIMEN], 200); export const wayD = (x: number, z: number): number => pw.near(x, z)?.d ?? 1e4;

// ───────── 地面 ─────────
const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
export const weightAt = (x: number, z: number): number => { const s = edge(x, z), n = 160 * wn(x, z, 620, 35); return smooth(40, 940, s + n * smooth(40, 460, s)); };
export const townD = (x: number, z: number): number => sdPoly(RING, x, z), farmD = (x: number, z: number): number => sdPoly(FR, x, z);
/** 锦河平原北沿：起伏很缓，北边和西北边有矮丘 */
export const plain = (x: number, z: number): number => { const flat = 1 - .82 * (1 - smooth(-20, 160, Math.min(townD(x, z), farmD(x, z)))), hill = smooth(900, 2900, -z * .9 - x * .16 + 260 * wn(x, z, 1000, 51)); return 523.4 - .0014 * Math.max(-600, z) + smooth(150, 1500, edge(x, z) + 260 * wn(x, z, 700, 59)) * hill * (36 + 30 * wn(x, z, 760, 52) + 11 * wn(x, z, 250, 53)) + (3 * wn(x, z, 820, 54) + 1.1 * wn(x, z, 210, 55) + .25 * wn(x, z, 60, 56)) * flat; };
/** 林子：西门外和北边（572、598） */
export const forest = (x: number, z: number): number => { const n = 170 * wn(x, z, 520, 57) + 60 * wn(x, z, 150, 58); return Math.max(smooth(470, 760, -x - .1 * z + n), smooth(520, 860, -z + n)) * (1 - smooth(1500, 2100, z + n)); };
/** 画成密林的程度：靠场地外圈参差地散掉，中间有大大小小的林间空地 */ export const grove = (x: number, z: number): number => { const e = edge(x, z), n = wn(x, z, 900, 211) + .5 * wn(x, z, 300, 212); return forest(x, z) * smooth(-90, 90, e - 1150 + 620 * n) * smooth(-.62, -.42, wn(x, z, 420, 213) + .45 * wn(x, z, 120, 214)); };
/** 农庄西边、南边的小溪 */ const RIV = new Path([[[-2045,1637],[-1688,1614],[-1341,1706],[-1195,1724],[-940,1787],[-740,1932],[-580,2097],[-482,2360],[-212,2579],[272,2762],[790,2941],[1072,3218],[1195,3376]]] as P[][], 300); export const rivD = (x: number, z: number): number => RIV.near(x, z)?.d ?? 1e4;
/** 田：镇子东边、南边一圈，农庄四周一大片 */
export const tilled = (x: number, z: number): number => { const a = townD(x, z), b = farmD(x, z); if (Math.min(a, b) < 7) return 0; const n = wn(x, z, 480, 61) + .5 * wn(x, z, 160, 62), R1 = 430 + 170 * n, R2 = 760 + 260 * n, q = Math.max(1 - smooth(R1 - 50, R1, Math.hypot((x - 110) * .82, z - 110)), 1 - smooth(R2 - 60, R2, Math.hypot((x - FARM[0]) * .8, z - FARM[1]))); return q * smooth(12, 24, rivD(x, z)) * (1 - forest(x, z)) * smooth(7, 24, Math.min(a, b)) * smooth(6, 12, wayD(x, z)) * smooth(0, 14, sdPoly(rect(70, 1850, 280, 1912), x, z)); };
export const fields: () => Plot[] = lazy(() => [...plots({ box: { x0: -900, z0: -700, x1: 1100, z1: 900 }, seed: 5621, ang: .22, row: 2.2, b: [8, 15], a: [16, 40], bend: 80, path: 4, ok: (x, z) => z < 1050 && tilled(x, z) > .5 }), ...plots({ box: { x0: -1250, z0: 1050, x1: 1350, z1: 3100 }, seed: 5701, ang: -.12, row: 2.6, b: [14, 24], a: [34, 80], bend: 90, path: 5, ok: (x, z) => z > 1050 && tilled(x, z) > .5 })]);
