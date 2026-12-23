// 瑞谷市城区一侧的总体布局：分区、道路、河、各处手工场地。坐标 ll:108.02,32.87，米，x 向东、z 向南，原点是市中心。
// 每一项后面的数字是依据的章号；写“推测”的是原文没有交代、按常理补的。完整说明见 docs/cloud/瑞谷市-规划.md。
// 地面高度全部照真实地形（dem.ts），这里不抬高也不压低。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { links } from '../../../land/links.ts';
import { site } from '../../../../shared/geo.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { CREEK as C0, RIVER as R0 } from './dem.ts';
import { CITY_BOX, SITE } from './lobes.ts';
export { CITY_BOX, SITE };

// ───────── 时间 ─────────
/** 章号：通讯气球之前、攻击机坠城、图书馆换主人、死爪战、搬空、商场塌顶、决战、省道接通、铁路、避难所对外、研究基地 */
export const T = { calm: 372, crash: 376, clear: 382, deal: 384, camp: 386, siege: 387, sw: 388, ambush: 393, empty: 396, mall: 399, works: 400, war: 403, after: 405, road: 414, ring: 422, rail: 517, vault: 518, lab: 612 } as const;

// ───────── 水 ─────────
const pts = (a: number[]) => { const p: P[] = [], lv: number[] = [], hw: number[] = []; for (let i = 0; i < a.length; i += 4) { p.push([a[i], a[i + 1]]); lv.push(a[i + 2]); hw.push(a[i + 3]); } return { p, lv, hw }; };
/** 穿城的河（河网里真有这条，书里没写）和东边汇进来的小溪 */
export const RIVER = pts(R0), CREEK = pts(C0);
const river = new Path([RIVER.p], 900, RIVER.lv), riverW = new Path([RIVER.p], 900, RIVER.hw), creek = new Path([CREEK.p], 420, CREEK.lv), creekW = new Path([CREEK.p], 420, CREEK.hw);
export interface Shore { d: number; lv: number; hw: number }
/** 离水边多远、水位、半宽。远处返回 undefined */
export function riverAt(x: number, z: number): Shore | undefined { const a = river.near(x, z); if (!a) return; const hw = riverW.near(x, z)!.v; return { d: a.d - hw - (a.d < 200 ? hw * .1 * wn(x, z, 90, 31) + 1.6 * wn(x, z, 26, 32) : 0), lv: a.v, hw }; }
export function creekAt(x: number, z: number): Shore | undefined { const a = creek.near(x, z); if (!a) return; const hw = Math.max(2.6, creekW.near(x, z)!.v); return { d: a.d - hw - (a.d < 60 ? .8 * wn(x, z, 24, 33) : 0), lv: a.v, hw }; }

// ───────── 分区 ─────────
/** 建成区外缘：东西约十一公里、南北约八公里（建成以后荒了两百年，边上已经长回树林） */
export const OUT: P[] = curve([[-5230, -1900], [-4750, -2850], [-3900, -2850], [-3200, -3200], [-2100, -3650], [-500, -3850], [700, -3400], [1700, -2800], [2900, -2000], [4000, -1700], [5000, -1250], [6050, -850], [6230, -100], [5850, 900], [5250, 1750], [4750, 2850], [4150, 3750], [3000, 4350], [1900, 4200], [600, 3800], [-600, 4100], [-1900, 3900], [-3000, 3500], [-4100, 2850], [-4850, 1900], [-5230, 600]], 160, true);
/** 完全归规划管的范围：建成区、南郊、417 号小镇、卡廷驿站。北边和东北边是山，留给真实地形 */
export const LAND: P[] = [[-5320, -4500], [-2400, -4950], [-300, -5150], [900, -4450], [2100, -3500], [3100, -2750], [4300, -2350], [5500, -1950], [7300, -1950], [7300, -500], [6800, 1200], [6300, 2400], [5900, 3600], [5500, 5200], [5000, 7000], [3700, 8300], [1500, 8900], [-1500, 9000], [-4000, 8900], [-5320, 8500]];
const land = new Field(CITY_BOX[0] - 200, CITY_BOX[1] - 200, CITY_BOX[2] + 200, CITY_BOX[3] + 200, 100, (x, z) => sdPoly(LAND, x, z)), outer = new Field(CITY_BOX[0] - 600, CITY_BOX[1], CITY_BOX[2], CITY_BOX[3], 80, (x, z) => sdPoly(OUT, x, z));
/** 1 = 按规划。规划地面就是真实高程，所以过渡带不用很宽 */
export const weightAt = (x: number, z: number) => { const e = Math.min(x - CITY_BOX[0], CITY_BOX[2] - x, z - CITY_BOX[1], CITY_BOX[3] - z); return e <= 6 ? 0 : (1 - smooth(-60, 330, land.at(x, z) + 90 * wn(x, z, 520, 21))) * smooth(6, 90, e); };
/** 建成区往外为正（米），边界进进退退 */
export const outAt = (x: number, z: number) => outer.at(x, z) + 190 * wn(x, z, 900, 22) + 60 * wn(x, z, 300, 23);
/** 城区的几片：城中、东区、北区、西区、西区工厂、南部城区、东南仓库 */
export type Ward = 'core' | 'east' | 'north' | 'west' | 'works' | 'south' | 'depot' | 'none';
export const NAMES: Record<Ward, string> = { core: '城中', east: '东区', north: '北区', west: '西区', works: '西区工厂', south: '南部城区', depot: '东南仓库', none: '' };
/** 片区的分界是河、小溪和大路，外加一点弯曲 */
export function ward(x: number, z: number): Ward {
  if (outAt(x, z) > 0) return 'none'; const u = x + 120 * wn(x, z, 700, 24), v = z + 120 * wn(x, z, 700, 25); const s = side(x, z);
  if (s < 0) { if (u < -3500 && v < -900 || u < -2500 && v < -1900 + (u + 3500) * .6) return 'works'; return v - (u + 5200) * .02 < 1230 && u < -650 ? 'west' : 'south'; }
  if (u > 1880 + v * .03) return v > 2250 || u > 4400 && v > 1500 ? 'depot' : 'east'; return v < -2150 + u * .1 || u < -900 ? 'north' : 'core';
}
/** 河的哪一边：正数是东北岸 */
const bank = new Path([RIVER.p], 9000, undefined, 2048);
export function side(x: number, z: number): number { const q = bank.near(x, z); if (!q) return 1; const a = bank.a[q.i], b = bank.b[q.i]; return (b[1] - a[1]) * (x - a[0]) - (b[0] - a[0]) * (z - a[1]) > 0 ? q.d : -q.d; }

// ───────── 道路 ─────────
const A = RoadCls.Art, S = RoadCls.St;
/** 城里的干道。名字是推测，走向按河和分区定。东头接修好的省道 1704（414），北边三条接绕城路（422），西头在 x=−5320 交给落叶城一侧 */
export const LINES: Line[] = [
  road('shengdao', [[6452, -1158], [5750, -900], [4900, -640], [3900, -545], [2900, -470], [1900, -400], [900, -420], [150, -560], [-520, -780], [-980, -1060], [-1330, -1010], [-1640, -560], [-2150, -180], [-3250, -120], [-4300, -260], [-5320, -560]], 13, A, { ruin: .5 }),
  road('zhongshan', [[-420, -4560], [-160, -3500], [240, -2250], [420, -1250], [420, -420], [400, 180], [240, 620], [-60, 890], [-240, 1500], [-330, 2650], [-560, 3700], [-760, 4500], [-840, 5130]], 12, A, { ruin: .5, through: true }),
  road('dongyi', [[2980, -2200], [2900, -1400], [2860, -470], [2920, 500], [3000, 1450], [3300, 2620], [3620, 3600], [3720, 4700], [3780, 6500]], 11, A, { ruin: .55 }),
  road('dongsan', [[5230, -1430], [4960, -660], [4900, 300], [4740, 1400], [4250, 2350], [3300, 2620]], 9, S, { ruin: .55 }),
  road('xiyi', [[-2345, -4350], [-2470, -3400], [-2620, -2560], [-3080, -1830], [-3330, -900], [-3250, -120], [-3200, 1230], [-2920, 2480], [-2620, 3700], [-2700, 4700], [-3500, 5900], [-4330, 6780]], 11, A, { ruin: .55 }),
  road('xier', [[-4440, -4090], [-4510, -3450], [-4480, -2600], [-4400, -1500], [-4300, -260], [-4220, 1250], [-3980, 2380]], 9, S, { ruin: .5, through: true }),
  road('nanyi', [[-5320, 1190], [-4220, 1250], [-3200, 1230], [-1800, 1360], [-230, 1480], [560, 1950], [1000, 2260], [1760, 1740], [2300, 1470], [3000, 1450], [4740, 1400], [5700, 1050]], 11, A, { ruin: .5 }),
  road('naner', [[-3980, 2380], [-2920, 2480], [-1700, 2620], [-330, 2650], [900, 3020], [1800, 3680], [2780, 3010], [3300, 2620]], 9, S, { ruin: .55 }),
  road('beiyi', [[-2620, -2560], [-1300, -2480], [240, -2250], [1500, -2020], [2900, -1400], [3700, -1180]], 9, S, { ruin: .55 }),
  road('binhe', [[420, -420], [-60, -140], [180, 330], [900, 1130], [1330, 1640]], 7, S, { ruin: .5 }),
  // 各片自己的街，走向各不相同：城中顺着河，北区随旧城斜着，西区和南城随两条大路转，东区顺着小溪（推测）
  ...([['c1', [-330, -880], [120, -480], [640, 60], [1180, 690], [1800, 1420]], ['c2', [240, -2250], [820, -1580], [1210, -1060], [1330, -410]], ['c3', [240, 620], [640, 60], [1010, -420]], ['c4', [900, 1130], [1350, 690], [1800, 330], [2380, 420]], ['c5', [420, -1250], [900, -1290], [1300, -1420], [1960, -1240]], ['c6', [1500, -2020], [1330, -1430], [1210, -1060]],
    ['n1', [-3180, -3150], [-2470, -3230], [-1500, -3180], [-160, -3480], [900, -3180]], ['n2', [-1560, -3720], [-1330, -2480], [-1010, -1700], [-520, -780]], ['n3', [-2620, -2560], [-1950, -1820], [-1010, -1700], [-60, -1560], [420, -1250]], ['n4', [820, -3300], [1040, -2700], [900, -2130]],
    ['w1', [-5230, -1180], [-4390, -1050], [-3340, -860], [-2560, -1250]], ['w2', [-2480, -170], [-2350, 560], [-1960, 1330]], ['w3', [-5260, 330], [-4270, 500], [-3230, 420], [-2350, 560], [-1300, 380], [-520, 420]], ['w4', [-1650, -540], [-1300, 380], [-1100, 1390]], ['w5', [-5230, -2230], [-4470, -2090], [-3500, -2330]],
    ['s1', [-4240, 1220], [-3560, 1790], [-2920, 2480], [-2150, 3080], [-1750, 3820]], ['s2', [-2060, 1330], [-1890, 1960], [-1950, 2590], [-1500, 3260], [-560, 3700]], ['s3', [-3080, 1870], [-1890, 1960], [-280, 2060], [560, 1950]], ['s4', [330, 1780], [560, 2370], [900, 3020], [1010, 3900]], ['s5', [-4800, 1220], [-4640, 1900], [-3980, 2380]],
    ['e1', [2380, 420], [2920, 500], [3560, 700], [4180, 660], [4890, 420], [5880, 560]], ['e2', [3700, -545], [3610, 90], [3560, 700], [3700, 1430]], ['e3', [1960, -1240], [2300, -900], [2360, -430], [2380, 420], [2300, 1470]], ['e4', [2890, -1000], [3600, -1080], [4300, -900], [4960, -660]], ['e5', [4300, -590], [4360, -20], [4180, 660], [4200, 1420]], ['e6', [5530, -820], [5430, -180], [5560, 520], [5400, 1180]],
    ['q1', [2300, 1470], [2480, 2260], [2780, 3010], [3120, 4310]], ['q2', [3480, 3180], [4060, 3080], [4870, 2560]], ['q3', [2480, 2260], [3220, 2160], [4250, 2350], [5080, 1980]]] as [string, ...P[]][]).map(([id, ...p]) => road(id, p, id === 'c1' || id === 'e1' || id === 's3' ? 7.5 : 6, S, { ruin: .5 })),
  // 香菱街：图书馆正门前的窄街，只能让十个人左右并排（386、387）
  road('xiangling', [[2880, 10], [3400, -40], [3780, -88], [3968, -70], [4400, -20], [4920, 40]], 4.2, RoadCls.Lane, { ruin: .5, through: true }),
  // 几处打过仗的地方门前的街（393、388、396）。走向是推测
  road('fuji', [[2893, 308], [3210, 324], [3450, 336], [3607, 344]], 6.4, S, { ruin: .7, through: true }), road('swroad', [[-4600, 3060], [-4330, 2760], [-4152, 2592], [-4070, 2560], [-4010, 2480], [-3980, 2380]], 6, S, { ruin: .7, through: true }), road('w6', [[-4288, 40], [-4070, 66], [-3930, 60], [-3220, 90]], 5, S, { ruin: .4 }),
  // 南郊的土路，通到驿站和小聚居地（推测）
  road('d_kating', [[-5320, 7700], [-4900, 7350], [-4693, 7114], [-4702, 6913], [-4630, 6842], [-4502, 6814], [-4330, 6780]], 3, RoadCls.Dirt), road('d_forest', [[-2700, 4700], [-1500, 5000], [-1240, 5300]], 3.2, RoadCls.Dirt), road('d_417', [[-877, 5838], [-874, 5930], [-877, 6031]], 5, S, { ruin: .5 }), road('d_big', [[-565, 5535], [200, 5680], [930, 5785]], 2.6, RoadCls.Dirt), road('d_h1', [[-2700, 4700], [-2640, 5200], [-2570, 5674]], 2.2, RoadCls.Dirt), road('d_h3', [[3760, 6280], [3400, 6240], [3165, 6205]], 2.2, RoadCls.Dirt), road('d_h4', [[-4745, 4775], [-4000, 5000], [-3190, 5430]], 2.2, RoadCls.Dirt), road('d_h6', [[-3023, -3172], [-3170, -3420], [-3128, -3764]], 2.2, RoadCls.Dirt), road('d_h7', [[3120, 4310], [2860, 4600], [2524, 4742]], 2.2, RoadCls.Dirt), road('d_h8', [[-2345, -4350], [-2060, -4640], [-1642, -4838]], 2.2, RoadCls.Dirt), road('d_h9', [[820, -3300], [1000, -3640], [1034, -4008]], 2.2, RoadCls.Dirt), road('d_h10', [[-4440, -4090], [-4300, -4230], [-4262, -4402]], 2.2, RoadCls.Dirt), road('d_h13', [[-2620, 3860], [-3000, 3900], [-3476, 3812]], 2.2, RoadCls.Dirt), road('d_h14', [[-3720, 5118], [-3830, 5210], [-3836, 5286]], 2.2, RoadCls.Dirt), road('d_h15', [[-565, 5535], [-420, 6100], [-126, 6590]], 2.2, RoadCls.Dirt), road('d_h12', [[5080, 1980], [5230, 2130], [5394, 2184]], 2.2, RoadCls.Dirt), road('d_h5', [[2368, 6986], [3100, 6800], [3780, 6480]], 2.2, RoadCls.Dirt), road('d_east', [[3720, 4700], [4600, 4400], [5300, 4100]], 3, RoadCls.Dirt),
];

// ───────── 城际线路的走廊 ─────────
const F = site(SITE), near = links().filter(l => l.kind !== 'power').map(l => { const p: P[] = []; for (let i = 0; i < l.n; i++) { if (Math.abs(l.lon[i] - 108.02) > .14 || Math.abs(l.lat[i] - 32.87) > .12) continue; const [x, z] = F.fromLL(l.lon[i], l.lat[i]); if (x > -8000 && x < 9000 && z > -8000 && z < 11000) p.push([x, z]); } return { id: l.id, kind: l.kind, hw: l.hw, p }; }).filter(q => q.p.length > 1);
/** 铁路、绕城路、417 号公路由 src/scenes/land 画。这里只让开 */
export const LINKS = near;
/** 铁路和城里大街的平交道口（517）：a 是钢轨走向，w 是路的走向，hw 路面半宽，y 是道床顶面。街面在这里顺着接到轨面（terrain.ts），道口的设施在 rail.ts */
export interface Xing { id: string; x: number; z: number; y: number; a: number; w: number; hw: number }
export const XING: Xing[] = (() => {
  const o: Xing[] = [], l = links().find(q => q.id === 'rail_w'); if (!l) return o; const R: number[][] = []; for (let i = 0; i < l.n; i++) { if (Math.abs(l.lon[i] - 108.02) > .1 || Math.abs(l.lat[i] - 32.87) > .1) continue; const [x, z] = F.fromLL(l.lon[i], l.lat[i]); R.push([x, z, l.y[i]]); }
  for (const s of LINES) { if (!['shengdao', 'dongsan', 'e1', 'e4', 'e6', 'xiangling', 'dongyi', 'nanyi', 'q3'].includes(s.id)) continue; for (let i = 0; i + 1 < s.pts.length; i++) for (let k = 0; k + 1 < R.length; k++) { const [a, c] = [s.pts[i], s.pts[i + 1]], p = R[k], q = R[k + 1], ux = c[0] - a[0], uz = c[1] - a[1], vx = q[0] - p[0], vz = q[1] - p[1], D = ux * vz - uz * vx; if (Math.abs(D) < 1e-6) continue; const t = ((p[0] - a[0]) * vz - (p[1] - a[1]) * vx) / D, u = ((p[0] - a[0]) * uz - (p[1] - a[1]) * ux) / D; if (t < 0 || t > 1 || u < 0 || u >= 1) continue; o.push({ id: s.id, x: a[0] + ux * t, z: a[1] + uz * t, y: p[2] + (q[2] - p[2]) * u + .5, a: Math.atan2(vz, vx), w: Math.atan2(uz, ux), hw: s.hw }); } } return o;
})();
const lane = near.map(q => ({ ...q, path: new Path([q.p], 160) }));
/** 离走廊边多远（米），负数在里面 */
export const linkAt = (x: number, z: number, only?: string) => { let d = 1e4; for (const q of lane) { if (only && q.kind !== only) continue; const n = q.path.near(x, z); if (n) d = Math.min(d, n.d - q.hw); } return d; };

// ───────── 手工场地 ─────────
export interface Lot { id: string; name: string; /** 中心 */ x: number; z: number; /** 半长、半宽、转角（弧度） */ a: number; b: number; r: number; p: P[] }
const lot = (id: string, name: string, x: number, z: number, a: number, b: number, r = 0): Lot => { const c = Math.cos(r), s = Math.sin(r); return { id, name, x, z, a, b, r, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]) }; };
/** 图书馆的转角；升降梯固定在 (3800, −200)，和 79 号避难所的剖面对齐（src/vaults/s79.ts 的 entry） */
export const LIFT: P = [3800, -200], TURN = .1, LIB: P = [LIFT[0] + 62 * Math.cos(TURN), LIFT[1] + 62 * Math.sin(TURN)];
export const LOTS: Lot[] = [
  lot('library', '市立图书馆（香菱镇）', LIB[0] + 6, LIB[1] - 48, 98, 150, TURN),
  lot('mall', '五层商场', 1500, -800, 104, 92, .06),
  lot('hq', '西区指挥部楼', -4000, 0, 62, 48, -.05),
  lot('ambush', '伏击街', 3330, 330, 120, 36, .05),
  lot('comms', '临时通讯点', 2420, 860, 58, 46, .076),
  lot('swgate', '西南进城路口', -4120, 2560, 105, 90, .1),
  lot('trench', '南城工事', -330, 2900, 150, 110, .06),
  lot('crash', '攻击机残骸', -1820, -2130, 62, 46, .35),
  lot('wing', '飞艇断翼碎片', -4500, -3050, 88, 72, .04), lot('plane', '运输机残骸', -3560, -3420, 82, 56, -.3),
  lot('town417', '417 号小镇', -1000, 5500, 420, 330, .08),
  lot('kating', '卡廷驿站', -4500, 7000, 170, 140, -.12),
  lot('inn', '省道驿站', 6623, -1247, 120, 62, .2),
  // 森林边缘的小聚居地。军团搬空了将近十七座（385），连卡廷驿站一共做十七处；位置是推测，都挑在平地上
  lot('hbig', '有土炮的聚居地', 1040, 5800, 95, 75, .15), lot('h1', '小聚居地', -2560, 5720, 44, 36, .3), lot('h2', '小聚居地', 4560, 4600, 42, 36, -.35), lot('h3', '小聚居地', 3120, 6200, 40, 34, .7), lot('h4', '小聚居地', -4800, 4760, 45, 35, -.1), lot('h5', '小聚居地', 2320, 7000, 38, 36, .5),
  lot('h6', '小聚居地', -3120, -3800, 46, 33, .62), lot('h7', '小聚居地', 2480, 4760, 50, 30, -.5), lot('h8', '小聚居地', -1600, -4840, 41, 37, .15), lot('h9', '小聚居地', 1040, -4040, 47, 32, -.22), lot('h10', '小聚居地', -4240, -4440, 39, 35, 1.1), lot('h11', '小聚居地', -2480, 3880, 43, 34, 1.42), lot('h12', '小聚居地', 5440, 2200, 48, 34, .38), lot('h13', '小聚居地', -3520, 3800, 44, 37, .85), lot('h14', '小聚居地', -3840, 5320, 40, 33, -.75), lot('h15', '小聚居地', -80, 6600, 49, 31, .1),
];
export const lotOf = (id: string) => LOTS.find(q => q.id === id)!;

// ───────── 引擎要的几张图 ─────────
/** 切地用的走线：干道两头要接到规划范围的边上才切得开，画出来的路仍到原来的地方为止。数字是两头各延长多少米 */
const FAR: Record<string, [number, number]> = { shengdao: [2600, 900], zhongshan: [1400, 4600], dongyi: [1800, 3400], dongsan: [1500, 220], xiyi: [1400, 2600], xier: [1200, 220], nanyi: [900, 2200], w1: [700, 120], w3: [700, 120], w5: [700, 160], s5: [220, 220], n2: [1600, 200], n4: [1500, 200], q1: [200, 260], e1: [120, 1800], xiangling: [60, 60] };
export const slices = (): Line[] => { const out = (a: P, b: P, d: number): P => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * d, a[1] + (a[1] - b[1]) / l * d]; }, one = (l: Line): Line => { const p = l.pts, n = p.length, [a, b] = FAR[l.id] ?? [110, 110]; return { ...l, raw: true, pts: [out(p[0], p[1], a), ...p, out(p[n - 1], p[n - 2], b)] }; }; return [...LINES.filter(l => !l.id.startsWith('d_')).map(one), ...SEAMS.map((pts, i): Line => ({ id: 'seam' + i, pts, hw: 0, cls: S, raw: true }))]; };
/** 只用来切地、不画出来的线：城外的荒地和旧田沿不同方向，不成一张棋盘 */
export const SEAMS: P[][] = [[[-5700, 5250], [-4200, 5050], [-2650, 4550], [-900, 4650]], [[-3500, 5900], [-2300, 7300], [-1900, 9400]], [[-830, 4900], [900, 4700], [2700, 4900]], [[-5600, 6300], [-4100, 6480], [-3500, 5900]], [[2700, 7100], [1100, 7400], [-900, 8900]], [[3780, 5600], [4700, 5900], [5700, 5400]], [[4200, 4100], [5300, 5000], [6100, 5300]], [[-5600, -3500], [-3600, -3700], [-2400, -4100]], [[-1700, -3800], [-1300, -5200]], [[900, -3500], [500, -4700]], [[-5700, 3500], [-4100, 3300], [-3000, 3700]]];
export function zoneAt(x: number, z: number, place?: string): Z {
  if (place) return Z.Place; const o = outAt(x, z), w = ward(x, z); if (w === 'none') return z > 2500 && o < 800 + 620 * wn(x, z, 1300, 26) && side(x, z) < 0 ? Z.Village : z > 0 && o < 3600 && wn(x, z, 1500, 27) > .22 ? Z.Field : Z.Wild;
  if (o > -260 && w !== 'works' && w !== 'depot') return Z.OldRes; switch (w) { case 'core': return Z.Urban; case 'east': return x < 4700 && z > -1100 && z < 1000 ? Z.Urban : Z.OldRes; case 'north': return Z.OldRes; case 'west': return Z.Estate; case 'works': case 'depot': return Z.Industry; default: return wn(x, z, 800, 28) > .25 ? Z.Estate : wn(x, z, 1100, 29) > -.15 ? Z.Urban : Z.OldRes; }
}
export const denseAt = (x: number, z: number) => { const o = outAt(x, z); return z > 2500 && side(x, z) < 0 && o > -100 ? Math.max(.5 * smooth(-.02, .3, wn(x, z, 300, 53)) * (1 - smooth(700, 1500, o)) /* 塌掉的农舍一簇一簇的，中间是荒地 */, 1 - smooth(-420, 60, o)) : 1 - smooth(-460, 40, o); };
/** 城里的草木：空了两百年，多数街区的院子已经长满灌木和半大的树，几片成林；香菱街一带有人走动，路面踩得出来（384） */
export const wildAt = (x: number, z: number) => clamp(.42 + .34 * smooth(-900, 100, outAt(x, z)) + .32 * wn(x, z, 1100, 30) + .2 * noise2(x / 300, z / 300, 31) - .22 * (1 - smooth(160, 620, Math.hypot(x - 3860, z + 90))) - .8 * (1 - smooth(70, 130, Math.hypot(x + 4500, z + 3050))) /* 断翼砸过的一段路边没有大树 */, .06, .8);
/** 院子和空地上的草：比树多得多，几乎每个院子都长满了；香菱街馆前一带有人踩，稀一些 */
export const turfAt = (x: number, z: number) => clamp(.68 + .22 * wn(x, z, 700, 33) + .14 * noise2(x / 210, z / 210, 34) - .26 * (1 - smooth(120, 460, Math.hypot(x - 3860, z + 90))), .3, .95);
