// 猛犸城：婆罗行省东北角的港口，塔桑河出海口的西岸，八十来万人，全州唯一的大聚居地。坐标 ll:87.9,21.81，米，x 向东、z 向南。规划和分期。
// 写到的：在州的东海岸（779），新港口建在塔桑河出海口（772）；一圈防野兽的木栅栏，像个很大的村子；河堤炸开以后窝棚和砖房整片塌掉，地基打得牢的贵族宅子、教堂、商人的房子留了下来，城主府成了抵抗军的指挥部（779）；码头广场上公审，城外的荒地租给银月教会做教区（780）；深水港和铁路（785）；
//   教区照着银月湾最好的街区来修，海关、旅馆、小吃街（807、808）；城里是两边有明沟的泥巴路和望不到头的窝棚；工厂在临海的高地上，一条水泥公路通港口，作坊沿公路排到火车站，外圈是一排排玉米楼；煤炭发电站；当局盖的保障住宅（809）；猛犸大学（864）；街两边换成刷红白漆的水泥房（953）；市政厅前开枪（954）；戒严、机场（958）；港口外面一排排混凝土格子楼（1035）。
// 推测：每样东西的具体位置、街网、小河的走向、房子哪一年盖。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Field, inside, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:87.9,21.81';
/** 洪水、退水、教区动工、深水港和铁路、大理石街区、李斯特的工厂、保障住宅、大学、红白水泥房、市政厅开枪、戒严、格子楼、教区背后的长条格子楼开工和立齐 */
export const T = { flood: 778, drain: 780, parish: 781, port: 785, marble: 800, works: 803, flats: 808, dam: 848, uni: 862, red: 930, siege: 954, law: 957, calm: 962, grid: 990, slab: 1012, slabs: 1031 } as const;
export const BOX: [number, number, number, number] = [-7400, -7000, 4300, 5200];
/** 码头前沿的地坪 */ export const YQ = 4;

// ───────── 港口的坐标：s 沿岸往东北，t 往海里（内陆是负的），原点在码头前沿正中 ─────────
export const PORT = { x: 900, z: 994, g: -.692 } as const; const CG = Math.cos(PORT.g), SG = Math.sin(PORT.g);
export const pw = (s: number, t: number): P => [PORT.x + s * CG - t * SG, PORT.z + s * SG + t * CG];
export const ps = (x: number, z: number): P => { const u = x - PORT.x, v = z - PORT.z; return [u * CG + v * SG, v * CG - u * SG]; };
export const pr = (s0: number, t0: number, s1: number, t1: number): P[] => [pw(s0, t0), pw(s1, t0), pw(s1, t1), pw(s0, t1)];
/** 码头前沿的半长、教区往内陆的深度 */ export const HS = 900, DEEP = 1090;

// ───────── 海岸和小河 ─────────
/** 和 world/mengma.ts 的岸线一致，中间一段拉直成码头前沿 */
export const COAST: P[] = [[-15800, 13400], [-12600, 12100], [-9300, 10650], [-6700, 8500], [-4700, 6550], [-2950, 4650], [-1450, 3000], pw(-1500, 14), pw(-HS - 90, 0), pw(HS + 90, 0), pw(1560, 10), [3900, -1550], [5500, -3300], [7000, -5150], [8300, -7050], [9500, -9300], [10800, -12000], [-15800, -12000]];
let coast: Field | undefined;
/** 离海多远，岸上为正 */
export const dry = (x: number, z: number): number => { const v = (coast ??= new Field(BOX[0] - 500, BOX[1] - 500, BOX[2] + 500, BOX[3] + 500, 40, (a, b) => -sdPoly(COAST, a, b))).at(x, z), [s] = ps(x, z), o = smooth(0, 360, Math.abs(s) - HS - 70); return v + o * (30 * wn(x, z, 460, 71) + 9 * wn(x, z, 130, 72)); };
/** 穿过老城东边的小河，入海口是老码头（推测） */
const CREEK: P[] = [pw(1550, 420), pw(1552, 60), pw(1530, -210), pw(1600, -640), pw(1470, -1120), pw(1690, -1700), pw(1540, -2300), pw(1740, -2980), pw(1500, -3700), pw(1650, -4500), pw(1370, -5300), pw(1520, -6150), pw(1300, -7100), pw(1420, -8200)];
const seg = (L: P[], x: number, z: number): [number, number] => { let d = 1e9, u = 0; for (let i = 0; i + 1 < L.length; i++) { const [a, b] = L[i], p = L[i + 1][0] - a, q = L[i + 1][1] - b, k = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)), e = Math.hypot(x - a - p * k, z - b - q * k); if (e < d) { d = e; u = i + k; } } return [d, u]; };
let ck: Field | undefined; const creekHW = (t: number): number => mix(34, 5, smooth(120, 5200, -t));
/** 离小河的水边多远，水里为负 */
export const creek = (x: number, z: number): number => { const v = (ck ??= new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 20, (a, b) => { const e = 40 * wn(a, b, 430, 73) + 14 * wn(a, b, 150, 74), [s, t] = ps(a, b), f = smooth(0, 300, -t); void s; return seg(CREEK, a + e * f, b - e * f)[0] - creekHW(t); })).at(x, z); return v; };
/** 小河的水面 */ export const creekY = (t: number): number => .15 + Math.max(0, -t - 900) * .00042;
/** 离最近的水多远 */ export const shoreD = (x: number, z: number): number => Math.min(dry(x, z), creek(x, z));

// ───────── 一块一块单独做的地方：[编号, s0, t0, s1, t1] ─────────
export const RECTS: [string, number, number, number, number][] = [
  ['front', -960, -26, 960, 500], ['depots', -892, -162, 892, -26], ['customs', 8, -294, 122, -178], ['hotel', 138, -294, 252, -178], ['post', -122, -294, -8, -178], ['bank', -122, -424, -8, -308], ['food', 268, -424, 512, -308], ['square', -122, -824, 122, -568], ['chapel', 658, -684, 772, -568], ['school', -512, -684, -398, -568], ['pgate', -40, -1124, 40, -1062],
  ['wharf', 1070, -430, 1440, -40], ['station', -1350, -1570, -1170, -1110], ['shops', -1920, -790, -1400, -640], ['plant', -3010, -1430, -1950, -760], ['power', -2920, -590, -2420, -180], ['dorms', -3990, -1520, -3070, -770],
  ['hall', -200, -2680, 160, -2246], ['court', 292, -2500, 436, -2268], ['jail', 760, -3010, 960, -2810], ['relief', 26, -1820, 160, -1690], ['market', -170, -2010, -26, -1880],
  ['univ', 2950, -3640, 3650, -2800], ['air', -5250, -4960, -3150, -4240], ['base', -3160, -4080, -2620, -3700], ['fgate', 30, -5520, 140, -5430], ['canal', 2820, -5300, 3700, -4600], ['mam', -2330, -5150, -1990, -4890],
];
export const LOTS: [string, P[]][] = RECTS.map(([id, a, b, c, d]): [string, P[]] => [id, pr(a, b, c, d)]);
export const lot = (id: string): P[] => LOTS.find(q => q[0] === id)![1];
/** 落在哪块单独画的地里（外扩 m 米）。都和岸线平行，直接比坐标 */
export const lotAt = (x: number, z: number, m = 0): string | undefined => { const [s, t] = ps(x, z); for (const [id, a, b, c, d] of RECTS) if (s > a - m && s < c + m && t > b - m && t < d + m) return id; return undefined; };

// ───────── 分区 ─────────
/** 往外走到教区边界还有多远，里面为负 */ export const parishAt = (x: number, z: number): number => { const [s, t] = ps(x, z); return Math.max(Math.abs(s) - 910, -DEEP - t); };
/** 房子沿着土路往外长，路和路之间还是田，所以轮廓是伸出去的几条，不是一个圆：[起点, 终点, 起点多宽, 终点多宽] */
const ARMS: [number, number, number, number, number, number][] = [[-260, -2150, 420, -3150, 1330, 1240], [-900, -2450, -3050, -3080, 900, 330], [200, -3200, 40, -5250, 1020, 470], [900, -2700, 2560, -3060, 980, 400], [-700, -3200, -2050, -4560, 800, 300], [900, -3300, 2150, -4620, 780, 260], [-200, -1900, -1130, -1560, 700, 260], [500, -1900, 1500, -1240, 640, 230]];
/** 老城的范围：往外为正（米） */
export const outAt = (x: number, z: number): number => { const [s, t] = ps(x, z), e = 170 * wn(x, z, 700, 23), f = 170 * wn(z, x, 700, 25); let d = 1e9; for (const [a, b, c, q, r0, r1] of ARMS) { const u = c - a, v = q - b, k = clamp(((s + e - a) * u + (t + f - b) * v) / (u * u + v * v)), w = Math.hypot(s + e - a - u * k, t + f - b - v * k) - mix(r0, r1, k); d = Math.min(d, w); } return d + 210 * wn(x, z, 620, 26) + 80 * wn(x, z, 260, 24); };
/** 后来在城北接着盖的格子楼，也是顺着大路一片一片长出来的 */ const GRIDS: [number, number, number][] = [[-1250, -5250, 620], [-300, -5900, 560], [560, -5650, 640], [1500, -5420, 560], [2050, -4900, 420], [-2300, -4750, 460], [150, -6500, 380], [-2550, -3700, 380]];
const gridAt = (s: number, t: number, x: number, z: number): number => { let d = 1e9; for (const [a, b, r] of GRIDS) d = Math.min(d, Math.hypot(s - a, t - b) - r); return d + 240 * wn(x, z, 640, 38) + 90 * wn(x, z, 240, 39); };
/** 工业区 */ export const millAt = (s: number, t: number): number => Math.max(Math.abs(s + 2560) - 1500, Math.abs(t + 870) - 780);
export type Ward = 'port' | 'slum' | 'flats' | 'grid' | 'mill' | 'edge' | 'field' | 'far' | 'none';
export function ward(x: number, z: number): Ward {
  if (shoreD(x, z) < 14) return 'none'; const [s, t] = ps(x, z), n = wn(x, z, 520, 27); if (Math.abs(s) < 910 && t > -DEEP) return 'port'; if (millAt(s, t) < 40 * n) return 'mill'; if (s > 520 && s < 1330 && t < -1460 && t > -2060) return 'flats';
  const o = outAt(x, z); if (o < -30 + 50 * n) return 'slum'; if (gridAt(s, t, x, z) < 0) return 'grid'; return o < 330 + 130 * n || t > -1300 && s < 1900 && s > -1200 ? 'edge' : o < 950 + 620 * wn(x, z, 1300, 37) + 160 * n ? 'field' : 'far'; // 田开到城外一两公里，边上参差不齐
}
/** 茅棚换成红白水泥房的年份：先是大街两边，再往巷子里 */
export const redAt = (x: number, z: number): number => T.red + Math.floor(20 * clamp(.5 + .5 * wn(x, z, 420, 33)));
/** 地势高、石头地基多的地方，洪水冲得轻一些 */
export const washAt = (x: number, z: number): number => { const [, t] = ps(x, z); return clamp(.86 - .5 * smooth(500, 60, Math.hypot(ps(x, z)[0], t + 2400)) + .2 * wn(x, z, 380, 28) + .25 * smooth(260, 30, creek(x, z))); };
export const denseAt = (x: number, z: number): number => { const w = ward(x, z); return w === 'field' || w === 'far' ? .2 : w === 'edge' ? .5 : 1; };
export const zoneAt = (x: number, z: number, p: string | undefined): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'none' || w === 'far' ? Z.Wild : w === 'field' ? Z.Field : w === 'mill' ? Z.Industry : w === 'port' ? Z.Urban : Z.OldRes; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'slum' || w === 'edge' ? area > 9e4 ? 2.4 : 1.5 : w === 'flats' || w === 'grid' ? 3 : undefined; };

// ───────── 街道 ─────────
const A = RoadCls.Art, S = RoadCls.St, D = RoadCls.Dirt, N = RoadCls.New;
/** 教区的直街（807：平整的砖石路）：横街的 s，长街的 t */
export const CROSS: { s: number; hw: number; main?: boolean }[] = [-780, -650, -520, -390, -260, -130, 0, 130, 260, 390, 520, 650, 780].map(s => ({ s, hw: s ? 3 : 7, main: !s }));
export const LONG: { t: number; hw: number; main?: boolean }[] = [{ t: -170, hw: 4.5 }, { t: -301, hw: 3 }, { t: -431, hw: 3 }, { t: -561, hw: 7, main: true }, { t: -691, hw: 3 }, { t: -831, hw: 3 }, { t: -956, hw: 3 }];
const ZHONG: P[] = [pw(0, -1096), pw(12, -1420), pw(-10, -1850), pw(-20, -2228)], HENG: P[] = [pw(-3400, -3700), pw(-2700, -2960), pw(-1700, -2470), pw(-700, -2250), pw(-20, -2234), pw(700, -2252), pw(1500, -2560), pw(2300, -3000), pw(2920, -3194)], BEI: P[] = [pw(228, -2236), pw(248, -2720), pw(120, -3500), pw(230, -4400), pw(84, -5300), pw(84, -5640), pw(-60, -6500), pw(-260, -8300)];
/** 水泥公路：港口 → 工厂 → 玉米楼 → 出城往西南的前线（807、809） */ export const GONG: P[] = [pw(-930, -100), pw(-1110, -330), pw(-1290, -540), pw(-1560, -622), pw(-2100, -668), pw(-3060, -690), pw(-3960, -730), pw(-4900, -1050), pw(-6500, -1900), pw(-8700, -3400)];
export const LINES: Line[] = [
  road('zhong', ZHONG, 6, A, { ruin: .17 }), road('heng', HENG, 5, S, { ruin: .18 }), road('bei', BEI, 5.5, S, { ruin: .18 }),
  road('gong', GONG, 7, N, { from: T.port }), road('gongb', [pw(-3030, -700), pw(-3034, -1100), pw(-3032, -1500), pw(-2900, -1720), pw(-2300, -1760), pw(-1500, -1700), pw(-1140, -1600), pw(-760, -1500), pw(12, -1420)], 5, N, { from: T.works }),
  road('beiqu', [pw(-905, -1096), pw(-500, -1096), pw(0, -1096), pw(500, -1096), pw(905, -1096), pw(1330, -1000), pw(1500, -900)], 4.5, S, { ruin: .16, from: T.parish }), road('xiqu', [pw(-905, -170), pw(-905, -600), pw(-905, -1096), pw(-1140, -1600)], 4, S, { ruin: .16, from: T.parish }), road('dongqu', [pw(905, -170), pw(905, -600), pw(905, -1096)], 4, S, { ruin: .16, from: T.parish }),
  road('matou', [pw(1240, -430), pw(1180, -1000), pw(900, -1420), pw(480, -1900), pw(228, -2236)], 4, D), road('dong', [pw(1240, -430), pw(1600, -960), pw(2100, -1700), pw(2500, -2500), pw(2700, -3120)], 3.4, D),
  road('mu1', [pw(-1900, -3300), pw(-1000, -3260), pw(140, -3340), pw(1200, -3260), pw(2100, -3500)], 3, D), road('mu2', [pw(-1700, -4300), pw(-800, -4150), pw(200, -4260), pw(1000, -4120), pw(2200, -4300)], 3, D), road('mu3', [pw(-1000, -2290), pw(-1060, -3260), pw(-900, -4150), pw(-1000, -5000)], 2.8, D), road('mu4', [pw(1000, -2330), pw(1060, -3270), pw(960, -4130), pw(1100, -5000)], 2.8, D), road('mu5', [pw(-1140, -1600), pw(-1250, -2000), pw(-1220, -2350)], 3, D),
  road('jichang', [pw(-3400, -3700), pw(-3420, -4240)], 5, N, { from: T.uni }), road('xiaoyuan', [pw(2600, -3090), pw(2860, -2880), pw(3060, -2768), pw(3300, -2758), pw(3560, -2560), pw(3300, -1900), pw(2100, -1700)], 4, N, { from: T.uni }),
];
/** 铁路（785 起）：码头货仓后面 → 火车站 → 贴着老城西南边出城往西；厂里有一条支线 */
export const RAIL: P[] = [pw(860, -94), pw(0, -94), pw(-820, -94), pw(-1060, -150), pw(-1215, -400), pw(-1262, -760), pw(-1262, -1200), pw(-1262, -1600), pw(-1330, -1960), pw(-1760, -2340), pw(-2700, -2660), pw(-3900, -2960), pw(-5400, -3300), pw(-8000, -4400)];
export const SPUR: P[] = [pw(-1262, -780), pw(-1310, -930), pw(-1470, -1030), pw(-1700, -1056), pw(-1960, -1060), pw(-2860, -1060)];
const lineD = (L: P[], x: number, z: number): number => seg(L, x, z)[0];
export const railD = (x: number, z: number): number => Math.min(lineD(RAIL, x, z), lineD(SPUR, x, z));
export const mainD = (x: number, z: number): number => Math.min(lineD(ZHONG, x, z) - 6, lineD(HENG, x, z) - 5, lineD(BEI, x, z) - 5.5);
export const CUTS: Line[] = (() => {
  const raw = (id: string, pts: P[], hw: number): Line => ({ id, pts, hw, cls: S, raw: true }), l = (id: string): P[] => LINES.find(q => q.id === id)!.pts, dense = (L: P[]): P[] => road('x', L, 1, S).pts;
  const on = (id: string, a: P[], b: P[]): Line => raw('k' + id, [...a, ...l(id), ...b], LINES.find(q => q.id === id)!.hw), gb = l('gongb').filter(q => ps(q[0], q[1])[0] < -1160).reverse(); // 每条都要从一条边界通到另一条边界，不然切不开
  return [raw('c1', [...dense([pw(5200, -500), pw(3200, -760), pw(1700, -900), pw(1330, -1000)]), ...l('beiqu').slice(0, -3).reverse().filter(q => ps(q[0], q[1])[0] < 1200), pw(-1140, -1600), ...gb, ...l('gong').filter(q => ps(q[0], q[1])[0] < -3080), [-9400, 4600]], 5), raw('cW', [pw(-905, -1130), pw(-905, -170), pw(-905, 6500)], 4), raw('cE', [pw(905, -1130), pw(905, -170), pw(905, 6500)], 4),
    raw('c2', [pw(-3090, -740), ...l('gong').filter(q => ps(q[0], q[1])[0] > -3050).reverse(), pw(-880, -60)], 7), raw('c3', [pw(-7600, -6200), ...l('heng'), pw(4200, -3500), pw(9400, -4200)], 5), raw('c4', [pw(0, -1070), ...l('zhong'), pw(-20, -2262)], 6), on('bei', [pw(222, -2200)], [pw(-500, -13500)]), raw('cr', dense(RAIL.slice(2)), 9), raw('cQ', [pw(-920, -26), pw(920, -26)], .5),
    ...CROSS.map((c, i) => raw('cc' + i, [pw(c.s, -10), pw(c.s, -1120)], c.hw + 1.6)), ...LONG.map((c, i) => raw('cl' + i, [pw(-920, c.t), pw(920, c.t)], c.hw + 1.6)),
    on('matou', [], [pw(200, -2290)]), on('dong', [], [pw(2760, -3210)]), on('mu1', [pw(-9000, -5200), pw(-2700, -3560)], [pw(3600, -4000), pw(9400, -4900)]), on('mu2', [pw(-9000, -6400), pw(-2400, -4480)], [pw(9400, -5600)]), on('mu3', [pw(-998, -2200)], [pw(-1060, -13500)]), on('mu4', [pw(996, -2220)], [pw(1160, -13500)]), on('mu5', [pw(-1130, -1560)], [pw(-1212, -2430)]), on('jichang', [pw(-3390, -3640)], [pw(-3440, -13500)]), on('xiaoyuan', [pw(2540, -3160)], [pw(2050, -1690)])];
})();

// ───────── 地面 ─────────
/** 平整过的几块地：[编号, 海拔, 坡脚多宽] */ const FLAT: [string, number, number][] = [['plant', 9, 150], ['dorms', 8.6, 140], ['shops', 6.6, 90], ['power', 6, 120], ['station', 4.6, 90], ['hall', 5.4, 90], ['univ', 4.6, 140], ['air', 4.4, 200], ['base', 4.4, 120], ['wharf', 3.1, 70], ['court', 4.8, 60], ['jail', 4.4, 60]];
/** 每块地哪一章填平；没列出来的一直都是平的 */ const FROM: Record<string, number> = { plant: T.port + 8, dorms: T.works, shops: T.works, power: T.port + 12, station: T.port - 2, univ: T.uni - 3, air: T.uni, base: T.flood, court: T.uni };
export const plain = (x: number, z: number, ch = 9999): number => {
  const [s, t] = ps(x, z), d = dry(x, z), port = ch < T.parish ? 0 : 1 - smooth(0, 220, Math.max(Math.abs(s) - 930, -DEEP - 30 - t)), real = Math.max(1.1 + .01 * Math.min(d, 190), dem(x, z)), o = smooth(200, -300, outAt(x, z));
  let h = mix(real, 3.5 + .5 * wn(x, z, 330, 35) + .28 * wn(x, z, 130, 36), o); h = mix(h, YQ + Math.max(0, -t - 200) * .0011, port);
  for (const [id, y, w] of FLAT) { if (ch < (FROM[id] ?? 0)) continue; const q = RECTS.find(k => k[0] === id)!, e = Math.max(q[1] - s, s - q[3], q[2] - t, t - q[4]); if (e < w) h = mix(h, y, smooth(w, 0, e)); }
  return h;
};
/** 这一章还没动工的地方：填地、码头、厂区。返回 false 就不用再算 */
export const rawAt = (x: number, z: number, ch: number): boolean => { if (ch >= T.uni) return false; const [s, t] = ps(x, z); if (ch <= T.parish && Math.abs(s) < HS + 560 && t > -DEEP - 260) return true; if (ch < T.port + 8 && millAt(s, t) < 220) return true; for (const [id, , w] of FLAT) if (ch < (FROM[id] ?? 0)) { const q = RECTS.find(k => k[0] === id)!; if (s > q[1] - w && s < q[3] + w && t > q[2] - w && t < q[4] + w) return true; } return false; };
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 640, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 31)) * smooth(-1700, -800, dry(x, z)); };
/** 洪水的水面（778 最深，779 剩下水洼）；没有洪水返回 -Infinity */
export const floodY = (x: number, z: number, ch: number): number => ch < T.flood || ch >= T.drain ? -Infinity : ch === T.flood ? 4.3 : 3.6;
export type { P };
export { clamp, dem, inside, mix, sdPoly, smooth, wn };
