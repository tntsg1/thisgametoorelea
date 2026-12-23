// 巨石城里单独布置的地块：位置、朝向、范围，和补出来的街。括号里的数字是章号。局部坐标：s 沿地块朝向，t 在它右手边（俯视顺时针 90 度），正面一律朝 +t。
// 原文写到的方位：库区离正门很近，隔一条街是贸易站，再往后是本地人的集市（251）；联盟办事处在库区边上（353）；报社是库区附近一栋独立的楼（360）；
// 夜之女王在临近内城、最热闹的街上，市政厅和它隔着好几条街（254、354、517）；工厂主的办公室也在靠内城的街上（535）；内外城交界处有广场（545）；
// 海盗湾在另一条街、靠城边（255、556）；97 号街在西区、贴着巨壁，胡桃木啤酒馆在它和工业区交界的地方（360）；食品厂和钢铁厂是隔壁（535）；预制板公寓在工业区附近（550）；格雷西诊所在西区边缘的小巷里，离工业区不远（358）。
// 没写方位、按功能推测的：71 号街公寓（放在靠近内城、房租贵的一片）、凯特纺织厂（工业区东北角）、灰屋福利院（离正门外的集市一小段路）、市政厅、银行、赌场、电台、医院、学校、监狱、民兵团驻地、军工大厦、人才市场和拍卖行的具体地点。
import { Site, type Era } from '../north/kit.ts';
import { distLine, type P } from '../poly.ts';

export interface Lot { o: P; a: number; s0: number; t0: number; s1: number; t1: number; /** 从这一章起才占地，之前是普通街区 */ from?: number }
const deg = (d: number) => d * Math.PI / 180;
/** 工业区的坐标轴：s 沿西北段巨壁（向东北），t 朝城里 */
export const IO: P = [-10413, 9091], IA = -.9156;
const ind = (s0: number, t0: number, s1: number, t1: number): Lot => ({ o: IO, a: IA, s0, t0, s1, t1 });
export const LOTS = {
  steel: ind(-130, 12, 190, 288), food: ind(200, 62, 392, 288), saw: ind(-236, 16, -140, 150), slag: ind(-236, 158, -140, 292), arms2: ind(116, 348, 286, 534), cement: ind(-86, 322, 101, 534), power: ind(-262, 346, -100, 484), shops: ind(-58, 550, 232, 636),
  prison: { o: [-10550, 9520], a: deg(1), s0: -58, t0: -66, s1: 58, t1: 106 }, depot: { o: [-10412, 9540], a: deg(1), s0: -64, t0: -80, s1: 62, t1: 78 },
  flats: { o: [-10170, 9890], a: deg(-4), s0: -124, t0: -88, s1: 124, t1: 88, from: 550 }, arms: { o: [-9722, 9602], a: 0, s0: -64, t0: -42, s1: 64, t1: 74 },
  hall: { o: [-8484, 9167], a: -.629, s0: -56, t0: -34, s1: 56, t1: 62 }, neon: { o: [-8632, 9457], a: 2.156, s0: -118, t0: -46, s1: 120, t1: 46 }, square: { o: [-8632, 9457], a: 2.156, s0: 120, t0: -88, s1: 176, t1: 84 },
  hosp: { o: [-8580, 9930], a: Math.PI / 2, s0: -46, t0: -40, s1: 46, t1: 60 }, school: { o: [-8590, 10190], a: Math.PI / 2, s0: -42, t0: -50, s1: 42, t1: 50 }, radio: { o: [-8375, 9345], a: deg(-3), s0: -40, t0: -34, s1: 40, t1: 34 },
  militia: { o: [-8172, 8743], a: .778, s0: -112, t0: 14, s1: 112, t1: 140 }, labor: { o: [-8172, 8950], a: 0, s0: -44, t0: -34, s1: 44, t1: 36 }, auction: { o: [-8066, 8955], a: 0, s0: -44, t0: -29, s1: 46, t1: 34 },
  depotE: { o: [-8085, 9300], a: 0, s0: -68, t0: -60, s1: 68, t1: 62 }, street: { o: [-8097, 9222], a: 0, s0: -92, t0: -33, s1: 90, t1: 33 }, press: { o: [-8100, 9399], a: Math.PI, s0: -34, t0: -27, s1: 36, t1: 33 },
  pirate: { o: [-9092, 8640], a: -Math.PI / 2, s0: -66, t0: -34, s1: 30, t1: 38 }, clinic: { o: [-10276, 9662], a: deg(-4), s0: -30, t0: -20, s1: 30, t1: 20 },
  hovel: ind(-262, 174, -237, 262),
  rat: { o: [-8227, 9270], a: -.07, s0: -12.6, t0: -21, s1: 9.6, t1: 33 },
  apt71: { o: [-8628.4, 9750], a: Math.PI - .053, s0: -19, t0: -37, s1: 19, t1: 38 }, mill: { o: [-9865.1, 9103.5], a: IA + Math.PI / 2, s0: -66, t0: -24, s1: 72, t1: 25 },
} satisfies Record<string, Lot>;
export type LotId = keyof typeof LOTS;
/** 灰屋福利院（552）：在巨壁外面，单独记；lanes 是从正门外的空场通到院门口的巷子，城市坐标，越走越窄 */
export const GREY: { o: P; a: number; s0: number; t0: number; s1: number; t1: number; lanes: [number, P[]][] } = { o: [-7800, 9338], a: Math.PI + .1, s0: -14, t0: -15, s1: 14, t1: 18, lanes: [[2, [[-7790, 9203], [-7784, 9222], [-7793, 9243], [-7810, 9259], [-7808, 9278]]], [1.6, [[-7808, 9278], [-7798, 9294], [-7795, 9308], [-7801, 9320]]], [1.3, [[-7801, 9320], [-7818, 9323], [-7834, 9333]]], [1.4, [[-7801, 9320], [-7801.7, 9327.4]]]] };
/** 城外的墓地（545、1063）：东南门外，离墙根几十米 */
export const GRAVES = { o: [-7892, 10372] as P, a: -Math.PI / 2 - .06, s0: -17, t0: -12, s1: 17, t1: 13 };
/** 西柳木酒馆（552、553）：贫民窟里的两层酒馆，临着去灰屋的那条巷子 */
export const WILLOW = { o: [-7772, 9231] as P, a: Math.PI / 2, s0: -8.4, t0: -7, s1: 8.4, t1: 12 };
export const slumLots = (x: number, z: number, g = 0) => lotAt(GREY, x, z, g) || lotAt(WILLOW, x, z, g) || lotAt(GRAVES, x, z, g);
/** 97 号街：贴着西边的巨壁，从工业区南边一直往南（360） */
export const WEST: P[] = [[-10586, 9668], [-10606, 9780], [-10634, 9930], [-10646, 10030], [-10630, 10140], [-10600, 10250]];
/** 补出来的街：半宽、折线、从哪一章起 */
export const LINKS: { hw: number; p: P[]; from?: number; /** 没有标线的小街 */ lane?: true }[] = [
  { hw: 4.5, p: [[-8006, 9222], [-8190, 9222]] }, { hw: 4, p: [[-8006, 9367], [-8190, 9368]] }, { hw: 3.6, p: [[-8122, 8998], [-8122, 8916]] },
  { hw: 4, p: [[-9722, 9676], [-9736, 9760], [-9752, 9826]] }, { hw: 4, p: WEST, lane: true }, { hw: 3.6, p: [[-10170, 9800], [-10168, 9720], [-10166, 9654]], from: 550 },
];
const cs = new Map<Lot, [number, number, number]>(), turn = (l: Lot) => { let c = cs.get(l); if (!c) cs.set(l, c = [Math.cos(l.a), Math.sin(l.a), Math.hypot(Math.max(-l.s0, l.s1), Math.max(Math.abs(l.t0), l.t1))]); return c; };
export const lotAt = (l: Lot, x: number, z: number, g = 0) => { const dx = x - l.o[0], dz = z - l.o[1], [c, d, R] = turn(l); if (Math.abs(dx) > R + g || Math.abs(dz) > R + g) return false; const s = dx * c + dz * d, t = dz * c - dx * d; return s > l.s0 - g && s < l.s1 + g && t > l.t0 - g && t < l.t1 + g; };
const ALL = Object.values(LOTS) as Lot[];
/** 是不是在单独布置的地块、97 号街两侧或补的街上；g 为负时往里缩 */
export const lotsAt = (ch: number, x: number, z: number, g = 0) => ALL.some(l => ch >= (l.from ?? 0) && lotAt(l, x, z, g)) || x < -10540 + g && z > 9660 && z < 10262 && distLine(WEST, x, z) < 33 + g;
/** 工业区的厂间路，工业区坐标 */
export const INDR: [number, P[]][] = [[5, [[-268, 306], [396, 306]]], [4.5, [[195, 8], [195, 306]]], [4, [[-135, 10], [-135, 306]]], [4.5, [[108, 312], [108, 545], [112, 640]]], [4, [[-93, 312], [-93, 545]]], [4.5, [[-262, 543], [292, 543]]], [3.5, [[-64, 592], [238, 592]]], [4, [[-268, 312], [-268, 545]]], [3.6, [[293, 312], [293, 545]]]];
/** 某一章外城楼房要让开的支路，城市坐标 */
export const sideRoads = (ch: number): { hw: number; p: P[] }[] => [...LINKS.filter(l => ch >= (l.from ?? 0)), ...INDR.map(([hw, p]) => ({ hw, p: p.map(q => inInd(q[0], q[1])) }))];
export const linkAt = (ch: number, x: number, z: number, g = 0) => LINKS.some(l => ch >= (l.from ?? 0) && distLine(l.p, x, z) < l.hw + g);
export const siteOf = (e: Era, id: LotId) => new Site(e, LOTS[id].o, LOTS[id].a);
/** 地块四角，铺地面用 */
export const lotPoly = (id: LotId, g = 0): P[] => { const l = LOTS[id]; return [[l.s0 - g, l.t0 - g], [l.s1 + g, l.t0 - g], [l.s1 + g, l.t1 + g], [l.s0 - g, l.t1 + g]]; };
/** 工业区坐标换成城市坐标 */
export const inInd = (s: number, t: number): P => [IO[0] + Math.cos(IA) * s - Math.sin(IA) * t, IO[1] + Math.sin(IA) * s + Math.cos(IA) * t];
/** 工业区的高烟囱（535：几乎和巨壁一样高）：s, t, 高, 半径, 是否冒烟, 砖砌还是混凝土 */
const TALL: [number, number, number, number, boolean, boolean][] = [[-36, 48, 58, 3.6, true, true], [-36, 74, 55, 3.2, true, false], [60, 60, 52, 3, true, true], [185, 134, 54, 3.2, false, false], [372, 88, 47, 2.6, true, true], [86, 350, 53, 3, true, false], [-224, 380, 57, 3.2, true, true], [-212, 394, 54, 3.2, true, false]];
export const FSTACKS = TALL.map(([s, t, h, R, smoke, brick]) => { const [x, z] = inInd(s, t); return { s, t, x, z, h, R, smoke, brick }; });
