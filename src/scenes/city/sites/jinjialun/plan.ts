// 金加仑港：婆罗行省东海岸最大的聚居地和最大的港口，百万人口。规划和分期。坐标 jinjialun:，米，x 向东、z 向南，原点在码头前沿的正中。
// 写到的：一根根混凝土码头伸进海里，拥挤的城区沿海岸横卧（696）；港口后面几条装着路灯的郁金香街，被环形的骑士一路圈起来（696、699）；总督府在西北、地势高，罗威尔营地在东北、临近黑水街，两处连线和海岸平行（699、701、704）；
//   克拉芭市场在总督府以北五公里，北部城区正中，四周是四四方方的民房（706、707）；总督府前六百米的房子被拆光（705）；前线离城区不到一公里，阵地宽十几公里（708）；营地以北、靠近永流河的荒原是红土地（701、703）；
//   钢铁厂和水泥厂（713）；沿海岸的货运铁路、第一条地铁、廉租房代替窝棚、路灯沿主干道往外铺（770）；远郊一排排方块楼（829）；郊区机场（842）；高楼多了一倍，街道变宽，车多了（1032）。
// 推测：每条街的走向，城有多宽多深，工厂、机场、战俘营、火车站的位置。海在南面是从“总督府西北、营地东北、连线平行于海岸”推出来的。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Field, inside, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';

export const SITE = 'jinjialun:';
/** 登陆、拿下营地、拆房、决战、停火、开工、廉租房、通车、郊区、机场、明珠、汽车 */
export const T = { land: 696, camp: 699, gap: 705, battle: 707, truce: 709, build: 713, renew: 745, city: 768, suburb: 829, air: 836, jewel: 934, cars: 1030 } as const;
export const BOX: [number, number, number, number] = [-8000, -10700, 8600, 2300];

// ───────── 海岸 ─────────
/** 和 world/poluo.ts 的 JCOAST 是同一条（那边 y 向北），中间的码头前沿拉直 */
export const COAST: P[] = [[-17000, 7700], [-13500, 6300], [-10600, 4500], [-8200, 2300], [-6300, 900], [-4200, 200], [-2300, 0], [0, 0], [2500, 0], [4600, -260], [6600, -900], [8600, -2200], [10800, -4300], [13600, -6700], [17000, -8800]];
/** 直码头的两头 */ export const Q0 = -2100, Q1 = 2300, YQ = 4.2;
/** 伸进海里的混凝土码头：中线 x、半宽、长度。最南边、最长的一根停过潜艇（696） */
export const PIERS: { x: number; hw: number; L: number; kind: 'gen' | 'sub' | 'pass' | 'ore' | 'fish' }[] = [{ x: -1760, hw: 21, L: 420, kind: 'ore' }, { x: -1080, hw: 18, L: 560, kind: 'gen' }, { x: -380, hw: 19, L: 660, kind: 'gen' }, { x: 330, hw: 20, L: 780, kind: 'sub' }, { x: 1040, hw: 17, L: 520, kind: 'pass' }, { x: 1800, hw: 11, L: 330, kind: 'fish' }];
/** 两道弯的大码头，从海上看就是一对牛角（696）。弯度和长短是推测 */
export const HORNS: P[][] = [[[-2420, -10], [-2900, 330], [-3110, 800], [-2990, 1270], [-2560, 1610]], [[2640, -20], [3130, 300], [3350, 760], [3240, 1230], [2820, 1570]]];
const shoreZ = (x: number): number => { let i = 0; while (i < COAST.length - 2 && x > COAST[i + 1][0]) i++; const a = COAST[i], b = COAST[i + 1]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
let coast: Field | undefined;
/** 离水边多远，岸上为正。码头以外的岸线自然弯曲 */
export const dry = (x: number, z: number): number => { const o = smooth(0, 500, Math.max(Q0 - 60 - x, x - Q1 - 60)); const v = x < BOX[0] - 400 || z < BOX[1] - 400 || x > BOX[2] + 400 || z > BOX[3] + 400 ? shoreZ(x) - z : (coast ??= new Field(BOX[0] - 400, BOX[1] - 400, BOX[2] + 400, BOX[3] + 400, 50, (a, b) => { let d = 1e9; for (let i = 0; i + 1 < COAST.length; i++) { const [ax, az] = COAST[i], [bx, bz] = COAST[i + 1], ex = bx - ax, ez = bz - az, t = clamp(((a - ax) * ex + (b - az) * ez) / (ex * ex + ez * ez)); d = Math.min(d, Math.hypot(a - ax - ex * t, b - az - ez * t)); } return b < shoreZ(a) ? d : -d; })).at(x, z); return v + o * (46 * wn(x, z, 620, 71) + 16 * wn(x, z, 170, 72)); };

// ───────── 城的范围 ─────────
/** 解放以前房子盖到哪里 */
export const LAND: P[] = [[-5000, 700], [-5350, -500], [-5000, -1700], [-4450, -2900], [-4200, -4200], [-3950, -5600], [-3700, -7100], [-3000, -8250], [-1650, -8700], [-100, -8550], [1300, -8050], [2350, -7100], [3050, -5800], [3700, -4500], [4450, -3400], [4900, -2200], [4800, -1000], [4700, 300]];
/** 归规划管的一片：前线的战壕、机场、战俘营都在里面 */
export const REACH: P[] = [[-7300, 2100], [-7600, 0], [-7300, -3000], [-6900, -6600], [-5600, -8900], [-3000, -10000], [0, -10250], [2800, -9700], [4600, -8200], [6000, -6900], [8100, -5800], [8250, -3400], [7400, -1500], [6500, -200], [6000, 1500], [4200, 2900], [-5000, 2900]];
let land: Field | undefined, reach: Field | undefined;
export const landAt = (x: number, z: number): number => (land ??= new Field(BOX[0], BOX[1], BOX[2], BOX[3], 90, (a, b) => sdPoly(LAND, a, b))).at(x, z);
export const reachAt = (x: number, z: number): number => (reach ??= new Field(BOX[0], BOX[1], BOX[2], BOX[3], 100, (a, b) => sdPoly(REACH, a, b))).at(x, z);
/** 到真实地形那条过渡带的距离，−650 开始过渡 */ export const brimAt = (x: number, z: number): number => reachAt(x, z) + 160 * wn(x, z, 900, 21) + 60 * wn(x, z, 260, 22);
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e <= 6 ? 0 : (1 - smooth(-650, 60, brimAt(x, z))) * smooth(6, 220, e); };
/** 城缘往外为正；后来往外长了一圈（829） */
export const outAt = (x: number, z: number): number => landAt(x, z) + 260 * wn(x, z, 900, 23) + 190 * wn(x, z, 330, 24);

// ───────── 单独做的地方 ─────────
const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const box = (x: number, z: number, a: number, b: number, r = 0): P[] => ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * Math.cos(r) - v * Math.sin(r), z + u * Math.sin(r) + v * Math.cos(r)]);
/** 骑士一路：围着郁金香街的环线马路（699、715） */
export const RING: P[] = [[-1480, -400], [-1580, -760], [-1500, -1230], [-1180, -1500], [-560, -1580], [100, -1600], [760, -1570], [1290, -1470], [1580, -1180], [1640, -740], [1540, -400], [760, -372], [0, -372], [-760, -372]];
export const GOV = { x: -2230, z: -1960, a: 118, b: 104, r: .1, h: 15 }, CAMP = { x: 2720, z: -2290, a: 236, b: 182, r: -.05 }, KLAPPA = { x: -1690, z: -6815, a: 292, b: 196, r: .03 };
export const DYE = { x: 3560, z: -3640, a: 176, b: 128, r: .08 }, STEEL = { x: -5980, z: -760, a: 760, b: 480, r: .24 }, CEMENT = { x: -6350, z: -2250, a: 372, b: 252, r: .2 }, POW = { x: -5650, z: -6050, a: 190, b: 150, r: .3 }, AIR = { x: 6350, z: -4550, a: 1420, b: 520, r: -.42 }, STATION = { x: 420, z: -1905, a: 170, b: 62, r: .02 };
/** 糖电布联合厂：600 米长的一座楼，加上锅炉房、甘蔗场和蒸发池 */ export const WORKS = { x: 3420, z: -1150, a: 396, b: 196, r: -.03 };
/** 远郊的方块楼（829），一片八栋，挨着东边的纺织厂、西边的钢铁厂和水泥厂 */ export const BLOCKS = [{ x: 5560, z: -2230, a: 330, b: 232, r: 1.12 }, { x: -5150, z: -3560, a: 330, b: 232, r: 1.4 }, { x: 4560, z: -6460, a: 330, b: 232, r: .9 }, { x: -4720, z: -5150, a: 330, b: 232, r: 1.45 }];
export const LOTS: [string, P[]][] = [['works', box(WORKS.x, WORKS.z, WORKS.a, WORKS.b, WORKS.r)], ...BLOCKS.map((q, k): [string, P[]] => ['block' + k, box(q.x, q.z, q.a, q.b, q.r)]),
  ['port', [[-2160, -330], [2360, -330], [2360, 860], [-2160, 860]]], ['tulip', [[-1390, -470], [1430, -470], [1500, -760], [1450, -1130], [1200, -1370], [740, -1470], [100, -1500], [-540, -1480], [-1120, -1400], [-1400, -1180], [-1470, -760]]], ['gov', box(GOV.x, GOV.z, GOV.a + 26, GOV.b + 26, GOV.r)], ['camp', box(CAMP.x, CAMP.z, CAMP.a + 34, CAMP.b + 34, CAMP.r)], ['klappa', box(KLAPPA.x, KLAPPA.z, KLAPPA.a, KLAPPA.b, KLAPPA.r)],
  ['dye', box(DYE.x, DYE.z, DYE.a, DYE.b, DYE.r)], ['steel', box(STEEL.x, STEEL.z, STEEL.a, STEEL.b, STEEL.r)], ['cement', box(CEMENT.x, CEMENT.z, CEMENT.a, CEMENT.b, CEMENT.r)], ['pow', box(POW.x, POW.z, POW.a, POW.b, POW.r)], ['air', box(AIR.x, AIR.z, AIR.a, AIR.b, AIR.r)], ['station', box(STATION.x, STATION.z, STATION.a, STATION.b, STATION.r)]];
export const lot = (id: string): P[] => LOTS.find(q => q[0] === id)![1];

/** 总督府以北拆出来的六百米空地（705、706），一直到停火以后才重新盖 */
export const gapAt = (x: number, z: number): number => { const u = Math.abs(x - GOV.x + (z - GOV.z) * .06) - 330 - 40 * wn(x, z, 210, 51), v = Math.max(z + 1780, -(z + 2680 + 50 * wn(x, z, 160, 52))); return Math.max(u, v); };
/** 打得最惨的一带：从总督府到克拉芭市场（707、709） */
export const warAt = (x: number, z: number): number => { const t = clamp((z - GOV.z) / (KLAPPA.z - GOV.z)), cx = mix(GOV.x, KLAPPA.x, t); return clamp((1 - smooth(500, 1500, Math.abs(x - cx - 260 * wn(x, z, 900, 53)))) * smooth(-1700, -2300, z) * smooth(-8900, -8200, z) + .35 * wn(x, z, 300, 54)); };

// ───────── 分区 ─────────
export type Ward = 'old' | 'maze' | 'square' | 'mill' | 'edge' | 'field' | 'none';
export function ward(x: number, z: number): Ward {
  const d = dry(x, z), o = outAt(x, z), n = wn(x, z, 640, 25), m = wn(x, z, 230, 26); if (d < 14) return 'none'; if (o > 260 + 120 * n || o > -160 + 150 * n && brimAt(x, z) > -800) return 'field'; if (o > -160 + 150 * n) return 'edge';
  const ring = -sdPoly(RING, x, z); if (ring > -190 - 110 * n && z < -330) return 'old'; if (x > 3700 + 260 * n && z < -700 && z > -4300) return 'mill'; if (x < -4150 + 220 * n && z < -400 && z > -3300) return 'mill';
  if (Math.hypot((x - KLAPPA.x) / 1.35, z - KLAPPA.z) < 980 + 260 * n + 90 * m) return 'square'; return 'maze';
}
/** 829 章以后往外长的方块楼：靠近工厂和车站 */
export const grownAt = (x: number, z: number): boolean => { const o = outAt(x, z); return o < 900 + 260 * wn(x, z, 700, 27) && brimAt(x, z) < -800 && z < -900 && dry(x, z) > 260; };

// ───────── 街道 ─────────
const A = RoadCls.Art, S = RoadCls.St, L = RoadCls.Lane, D = RoadCls.Dirt;
/** 街网的坐标：u 沿海岸，v 往内陆。没人规划过的城，所以整张网是扭着的：干道和小街都是这张网里的线，彼此不会挤成细缝 */
export const net = (u: number, v: number): P => { const k = smooth(300, 1900, v), w = 230 * wn(u, v, 1700, 81) + 85 * wn(u, v, 560, 82), q = 210 * wn(u, v, 1500, 83) + 80 * wn(u, v, 610, 84); return [u * (1 + .05 * clamp(v / 8000)) - .135 * Math.max(0, v - 1500) + w * k, -v - q * k + 22e-6 * u * u * (1 - k) * .6]; };
const ns = (u: number, v0: number, v1: number, o = 17): P[] => { const p: P[] = [net(u, v0)]; for (let v = Math.ceil((v0 + 20) / 130) * 130 + o; v < v1 - 20; v += 130) p.push(net(u, v)); p.push(net(u, v1)); return p; };
const ew = (v: number, u0: number, u1: number, o = 41): P[] => { const p: P[] = [net(u0, v)]; for (let u = Math.ceil((u0 + 20) / 140) * 140 + o; u < u1 - 20; u += 140) p.push(net(u, v)); p.push(net(u1, v)); return p; };
/** 三条北去的干道、沿海的干道和三条横街贯通全城；其余的小街只管两条横街之间的一段，所以多半是丁字路口 */
const US = [-1560, 60, 1420], VS = [1700, 2930, 4240, 5600, 7050, 8350], UE = [-5600, 5400];
function lanes(): Line[] {
  const out: Line[] = []; let n = 0; const bands = [470, ...VS];
  for (let b = 0; b + 1 < bands.length; b++) { const v0 = bands[b], v1 = bands[b + 1]; for (let u = UE[0] + 260, i = 0; u < UE[1] - 200; i++) { const r = hash(b * 31 + 7, i * 17 + 3), t = hash(b * 13 + 5, i * 29 + 11); u += 270 + 250 * r; if (US.some(a => Math.abs(a - u) < 130)) continue; const c = net(u, (v0 + v1) / 2); if (landAt(c[0], c[1]) > 260 || b === 0 && c[0] > -1950 && c[0] < 2050) continue;
    out.push(road('s' + n++, ns(u, v0, v1, 17 + 40 * t), t < .4 ? 4.6 : 3.3, t < .4 ? S : L, { ruin: .14 })); if (r > .35) { const w = v0 + (v1 - v0) * (.36 + .3 * t), u1 = u + 270 + 250 * hash(b * 31 + 7, (i + 1) * 17 + 3); if (!US.some(a => a > u - 40 && a < u1 + 130)) out.push(road('t' + n++, ew(w, u, u1, 60), 3.1, L, { ruin: .14 })); } } }
  return out;
}
const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** 骑士一路外圈的起点 */
export const LINES: Line[] = [
  road('qishi', RING, 8.5, A, { closed: true, ruin: .08, lamps: true, through: true }),
  road('haiW', [[-1500, -470], [-2500, -500], [-3500, -430], [-4700, -80], [-5700, 230], [-6700, 700], [-7700, 1500]], 7, A, { ruin: .12, through: true }), road('haiE', [[1560, -470], [2600, -520], [3700, -640], [5000, -960], [6300, -1500], [7300, -2350], [8500, -3200]], 7, A, { ruin: .12, through: true }),
  road('xibei', ns(US[0], 1180, 9900, 29), 6.8, A, { ruin: .1, through: true }), road('beida', ns(US[1], 1600, 10500, 53), 9, A, { ruin: .1, through: true }), road('dongbei', ns(US[2], 1440, 9300, 71), 6.8, A, { ruin: .1, through: true }),
  ...VS.map((v, i) => road('w' + i, ew(v, i ? UE[0] + 260 * i : -5300, i ? UE[1] - 420 * i : 5200, 41 + 13 * i), i % 2 ? 6 : 5, S, { ruin: .13, through: true })),
  /* 黑水街：罗威尔营地大门前的一条街（699、701） */ road('heishui', ew(2200, 1440, 4380, 23), 5, S, { ruin: .14, through: true }),
  ...lanes(),
  road('ziben', [[-1320, -9600], [600, -9500], [2500, -8700], [4300, -7300]], 4.5, D), road('jichang', [[4300, -2920], [5000, -3500], [5700, -4000]], 6, S, { from: T.air, ruin: .08, through: true }), road('gangqu', [[-4700, -80], [-4900, -900], [-5300, -1900], [-5650, -2500]], 5.5, S, { from: T.build, ruin: .12, through: true }),
];
/** 沿海岸的货运铁路（770），出城后往西 */
export const RAIL: P[] = [[2060, -262], [900, -262], [-900, -262], [-2000, -262], [-2600, -350], [-3500, -300], [-4600, 20], [-5400, 330], [-6500, 860], [-7700, 1620]];

/** 分区给引擎：单独做的地方、城区、城缘、田 */
export const zoneAt = (x: number, z: number, p: string | undefined): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'none' ? Z.Wild : w === 'field' ? grownAt(x, z) ? Z.OldRes : Z.Field : w === 'mill' ? Z.Industry : w === 'maze' && wn(x, z, 420, 28) > .2 ? Z.Estate : Z.OldRes; };
/** 巷子的半宽：窝棚区四五米一条，越大的一块切得越宽 */
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'maze' || w === 'edge' ? area > 9e4 ? 3 : 2.2 : w === 'square' ? 2.7 : w === 'old' ? 3.4 : undefined; };
export const denseAt = (x: number, z: number): number => { const o = outAt(x, z); return grownAt(x, z) ? 1 : 1 - smooth(-120, 330, o); };
export { inside, rect };

/** 一片一片地翻建：工厂先动工（713），打烂的北城和主街两边先盖廉租楼，770 章大半换完；剩下的窝棚留到街道拓宽、高楼立起来的时候（1032）。章号是推测 */
export const RENEW = [716, 724, 736, 746, 752, 760, 767, 800, 1030] as const;
export const renewAt = (x: number, z: number): number => {
  const w = ward(x, z), n = clamp(.5 + .62 * wn(x, z, 760, 91) + .3 * wn(x, z, 250, 92), 0, .999); if (w === 'old') return 0; if (w === 'field') return grownAt(x, z) ? 800 : 9999; if (w === 'mill') return RENEW[Math.floor(n * 4)]; if (w === 'edge') return n < .4 ? 800 : 9999;
  const k = n - .22 * warAt(x, z) * (z < -2000 ? 1 : 0); return k < .2 ? 746 : k < .34 ? 752 : k < .47 ? 760 : k < .58 ? 767 : k < .8 ? 800 : 1030;
};
