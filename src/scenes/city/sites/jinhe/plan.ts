// 锦河市的总体布局：外缘、十一个城区中心、河、道路、铁路、手工场地。坐标 jinhe:，米，x 向东、z 向南。
// 依据：混凝土楼房立在葱郁的平原上，少数城区有很高的楼，多数城区是一个高中心围着一片低矮的“水泥盒子”（559）；没有母巢、没挨过核弹（574）；窗户全空，像一排排墓碑（561、587）；
// 路上全是废车（599、602）；街道十几米宽、一百来米长，十字路口横着倒塌的高架桥（599、603）；地铁四通八达，从南郊通到北边前线（606）。
// 七个地点的位置取自 reference/anchors.json。外形、街道、河、铁路、各城区的楼高都是推测。
import { clamp, smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';

export const SITE = 'jinhe:';
export const BOX: [number, number, number, number] = [-7000, -8400, 7800, 13900];
/** 联盟从北边打进来（598）、旧奇点城（604）、围墙炸开（605）、主楼倾倒（612）、灰雾散掉（613）、残部投降（614）、长满草（902） */
export const T = { chimei: 525, fog: 597, war: 598, north: 603, wall: 605, fall: 612, clear: 613, end: 614, /** 联盟撤走，城又空了（推测） */ leave: 660, green: 902 } as const;
export const hash = (i: number, j: number): number => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const smin = (a: number, b: number, k: number): number => { const h = clamp(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };

// ───────── 高低 ─────────
/** 绕过城西南角的干流（归地形会话）：中线和水面，从做好的盆地里量的 */
export const TRUNK: P[] = [[-12748, -15978], [-11684, -14549], [-10467, -13140], [-9744, -12133], [-9322, -10924], [-8904, -10283], [-8193, -8779], [-7631, -7611], [-7430, -5889], [-7834, -4629], [-8150, -3576], [-8256, -2417], [-8063, -451], [-8307, 483], [-8330, 1759], [-8025, 3152], [-7491, 4399], [-7124, 5634], [-7231, 7370], [-6729, 8035], [-6009, 9123], [-5423, 10021], [-4496, 10762], [-3923, 11819], [-3226, 13177], [-1930, 14210], [-556, 15407], [-288, 15949]], TLV = [476.6, 474.1, 473.4, 472.8, 471.7, 469.9, 467, 465.4, 463.7, 462.6, 462.3, 462.2, 461.5, 460.9, 459.8, 458.8, 457.6, 456.3, 455.2, 454.3, 453.2, 452.3, 450.9, 448.3, 443.5, 441.3, 439.2, 438.4];
/** 离干流多远（米）、那里的水面 */
export function trunk(x: number, z: number): { d: number; w: number } { let d = 1e9, w = 0; for (let i = 0; i + 1 < TRUNK.length; i++) { const [ax, az] = TRUNK[i], ex = TRUNK[i + 1][0] - ax, ez = TRUNK[i + 1][1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)), e = Math.hypot(x - ax - ex * t, z - az - ez * t); if (e < d) { d = e; w = TLV[i] + (TLV[i + 1] - TLV[i]) * t; } } return { d, w }; }
/** 平原：城心 471.6 米，往北每公里升一米二，往南每公里降一米六，靠近干流的地方斜进浅谷。和盆地草稿的公式一样，以后接得上 */
export function flat(x: number, z: number): number { const n = -z / 1000, p = 471.56 + n * (1.42 - .23 * Math.tanh(n / 3)) - x / 1000 * .2, t = trunk(x, z); return smin(p, t.w + 4.4 + t.d * .0021, 3); }

// ───────── 外缘 ─────────
/** 建成区外缘：顺着出城的大路伸出去几条，中间凹进来的是林子和荒田 */
export const OUT: P[] = curve([[-4500, -6050], [-3600, -6500], [-2850, -5650], [-1900, -5950], [-1150, -6900], [-250, -7150], [500, -6350], [1500, -5650], [2500, -5900], [3500, -6600], [4600, -6350], [4900, -5300], [4500, -4300], [5250, -3600], [5500, -2700], [4950, -1900], [5900, -1300], [6350, -300], [5850, 700], [4950, 1300], [4800, 2200], [5500, 3000], [5400, 4000], [4400, 4500], [3300, 4350], [2500, 4900], [2200, 5900], [1900, 6900], [900, 7300], [100, 6700], [-500, 5900], [-1400, 5150], [-2500, 5050], [-3500, 4650], [-4300, 3900], [-4100, 2900], [-4400, 2000], [-5150, 1300], [-4700, 400], [-4500, -500], [-5250, -1200], [-5500, -2150], [-4850, -2950], [-4500, -3750], [-5100, -4600], [-5150, -5500]], 120, true);
/** 南郊：干流南岸一小片厂房（606） */ const SUB: P[] = curve([[250, 11650], [900, 11400], [1650, 11700], [1850, 12300], [1550, 12950], [800, 13150], [150, 12850], [-50, 12250]], 100, true);
export const LAND: P[] = [[-6300, -5200], [-5600, -7000], [-3600, -7700], [-300, -8000], [2600, -7300], [5600, -7300], [6500, -5200], [6700, -2600], [7200, -400], [6700, 1600], [6700, 3600], [5600, 5400], [3700, 6000], [2800, 7700], [400, 8200], [-1200, 7000], [-3200, 6000], [-5000, 4600], [-5600, 2400], [-6100, 800], [-6400, -1800]], SOUTH: P[] = [[-700, 11600], [200, 10950], [1300, 10900], [2400, 11450], [2550, 12600], [1900, 13500], [500, 13600], [-600, 13000]];
const land = new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, 9600, 100, (x, z) => sdPoly(LAND, x, z)), south = new Field(-1700, 10200, 3500, 14300, 80, (x, z) => sdPoly(SOUTH, x, z)), outer = new Field(BOX[0] - 200, BOX[1], BOX[2] + 200, 9600, 80, (x, z) => sdPoly(OUT, x, z)), sub = new Field(-1700, 10200, 3500, 14300, 60, (x, z) => sdPoly(SUB, x, z));
/** 1 = 完全按规划。四周两公里慢慢交给真实地形，离干流四百米以内一律不管 */
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); if (e <= 6) return 0; const d = z > 9000 ? south.at(x, z) : land.at(x, z), n = wn(x, z, 620, 21); return (1 - smooth(-60, z > 9000 ? 380 : 560, d + 110 * n)) * smooth(6, 90, e) * smooth(420, 900, trunk(x, z).d); };
/** 离建成区多远（米），里面是负数，边界进进退退 */
export const outAt = (x: number, z: number): number => z > 9000 ? sub.at(x, z) + 60 * wn(x, z, 320, 23) : outer.at(x, z) + 190 * wn(x, z, 900, 22) + 70 * wn(x, z, 310, 23);

// ───────── 河 ─────────
/** 穿城的小河（推测）：从北边的山里下来，城里两岸砌了堤，在城西南汇进干流 */
const RIV: P[] = curve([[-4200, -14600], [-3650, -13000], [-3300, -11400], [-2700, -9900], [-2500, -8500], [-2050, -7200], [-2150, -6000], [-1750, -4900], [-2000, -3700], [-1850, -2500], [-2150, -1400], [-1950, -300], [-2300, 800], [-1950, 1800], [-2150, 2900], [-1900, 3900], [-2350, 5000], [-2250, 6100], [-2750, 7100], [-2900, 8000], [-3500, 9100], [-3650, 10100], [-4390, 11050]], 60);
const RLV: number[] = [], RHW: number[] = []; { let m = 1e9; RIV.forEach((p, i) => { const k = i / (RIV.length - 1), end = trunk(p[0], p[1]); m = Math.min(m, flat(p[0], p[1]) - 1.6 - 2.8 * smooth(.25, .4, k), 450.9 + end.d * .0031 + 40 * (1 - smooth(.55, .7, k))); m = Math.max(m, end.d < 1500 ? end.w + .05 : 0) /* 不低于它汇进去的干流 */; RLV.push(m); RHW.push(5 + 19 * smooth(0, .6, k)); }); }
const riv = new Path([RIV], 700, RLV), rivW = new Path([RIV], 700, RHW);
export const RBOX: [number, number, number, number] = [-5000, -14900, -1000, 11300];
export interface Shore { d: number; lv: number; hw: number }
export function riverAt(x: number, z: number): Shore | undefined { const a = riv.near(x, z); if (!a) return; const hw = rivW.near(x, z)!.v, wild = outAt(x, z) > 0 || z < -7300 ? 1 : .25; return { d: a.d - hw - (a.d < 160 ? wild * (hw * .35 * wn(x, z, 110, 31) + 1.6 * wn(x, z, 26, 32)) : 0), lv: a.v, hw }; }
/** 公园里的湖（推测） */
export const LAKE: P[] = curve([[1700, 1480], [1960, 1390], [2230, 1500], [2380, 1700], [2290, 1930], [2060, 1990], [1900, 1860], [1700, 1830], [1600, 1650]], 40, true), LAKE_Y = 466.4;
const lakeF = new Field(1300, 1100, 2700, 2300, 20, (x, z) => sdPoly(LAKE, x, z)); export const lakeAt = (x: number, z: number): number => x > 1300 && x < 2700 && z > 1100 && z < 2300 ? lakeF.at(x, z) + 4 * wn(x, z, 60, 34) : 1e4;

// ───────── 城区 ─────────
export interface Hub { id: string; name: string; x: number; z: number; /** 高楼区半径、最高的楼 */ R: number; h: number }
/** 名字是推测。四座中心有两三百米的高楼，其余只有几十到一百来米 */
export const HUBS: Hub[] = [{ id: 'core', name: '主城', x: -150, z: -700, R: 1150, h: 340 }, { id: 'inst', name: '科学城', x: 60, z: 2200, R: 900, h: 290 }, { id: 'oldq', name: '旧奇点城', x: 250, z: -2650, R: 760, h: 225 }, { id: 'north', name: '北部城区', x: -400, z: -4600, R: 640, h: 150 }, { id: 'west', name: '西城', x: -3600, z: -1300, R: 640, h: 170 }, { id: 'east', name: '东城', x: 3400, z: -500, R: 820, h: 250 }, { id: 'sw', name: '西南城区', x: -3050, z: 2800, R: 540, h: 130 }, { id: 'se', name: '东南城区', x: 3250, z: 3000, R: 580, h: 150 }, { id: 'ne', name: '东北城区', x: 3100, z: -3900, R: 500, h: 110 }, { id: 'nw', name: '西北城区', x: -3500, z: -4300, R: 520, h: 120 }, { id: 'south', name: '南城', x: 300, z: 5200, R: 520, h: 118 }];
/** 最靠近哪个中心，离它有多近：1 在正中，0 在高楼区外缘，负数在外面 */
export function hubAt(x: number, z: number): { h: Hub; k: number } { let b = HUBS[0], k = -9; for (const h of HUBS) { const e = 1 - (Math.hypot(x - h.x, z - h.z) + .34 * h.R * wn(x, z, 420, 70)) / h.R; if (e > k) { k = e; b = h; } } return { h: b, k }; }
/** 城区和城区之间荒掉的绿带、河边的林子、湖边的公园：大于 0 的地方没有街坊，数值是离绿地边多远（米） */
const gapF = new Field(BOX[0] - 200, BOX[1], BOX[2] + 200, 9600, 50, (x0, z0) => {
  const x = x0 + 260 * wn(x0, z0, 1000, 81), z = z0 + 260 * wn(x0, z0, 1000, 82); let a = 1e9, b = 1e9; for (const h of HUBS) { const d = Math.hypot(x - h.x, z - h.z) - .62 * h.R; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  const r = riv.near(x0, z0)?.d ?? 999; return Math.max(10 + 420 * wn(x0, z0, 1500, 83) + 130 * wn(x0, z0, 420, 84) - (b - a) / 2, 78 + 90 * wn(x0, z0, 700, 85) - r, 150 + 60 * wn(x0, z0, 240, 86) - lakeAt(x0, z0)); });
export const gapAt = (x: number, z: number): number => z > 9000 ? -1e3 : gapF.at(x, z);

// ───────── 道路 ─────────
const A = RoadCls.Art, S = RoadCls.St, D = RoadCls.Dirt;
/** 铁路（推测）：战前的干线，从东北进城，贴着东城外缘往南，过干流去南郊 */
export const RAILWAY: P[] = [[6300, -8300], [5700, -7000], [5000, -5700], [4550, -4300], [4650, -3000], [4850, -1700], [4900, -400], [4600, 900], [4350, 2200], [4150, 3500], [3350, 4900], [2450, 6200], [1900, 7400], [1700, 8300]];
/** 大路的名字是推测；连着各个中心，没有一条是直的 */
export const LINES: Line[] = [
  road('zhong', [[-1000, -8300], [-820, -6900], [-560, -5700], [-400, -4600], [-140, -3560], [250, -2650], [40, -1650], [-150, -700], [-260, 350], [-330, 1150], [-430, 1900], [-400, 2700], [-160, 3700], [300, 5200], [560, 6500], [820, 7600], [900, 8330]], 15, A, { ruin: .55, through: true }),
  road('beidajie', [[-6500, -3700], [-5200, -4150], [-3500, -4300], [-1900, -4700], [-400, -4600], [1300, -4300], [3100, -3900], [4550, -4350], [6300, -4700], [7500, -5000]], 12, A, { ruin: .55, through: true }),
  road('jiefang', [[-6700, -2100], [-5250, -1650], [-3600, -1300], [-1900, -1050], [-150, -700], [1650, -350], [3400, -500], [4900, -950], [6300, -700], [7600, -500]], 14, A, { ruin: .55, through: true }),
  road('nanhuan', [[-6300, 1700], [-4700, 2350], [-3050, 2800], [-1650, 2980], [-400, 2700], [640, 2840], [1900, 2720], [3250, 3000], [4300, 3350], [5600, 3500], [7400, 4100]], 12, A, { ruin: .55, through: true }),
  road('xi', [[-4200, -8300], [-3900, -6900], [-3700, -5600], [-3500, -4300], [-3380, -2800], [-3600, -1300], [-3380, 300], [-3300, 1500], [-3050, 2800], [-2900, 4100], [-1700, 4700], [-600, 5000], [300, 5200], [1500, 5300], [2450, 4300], [3250, 3000]], 11, A, { ruin: .55 }),
  road('dong', [[3700, -8300], [3500, -7000], [3400, -5500], [3100, -3900], [3400, -2300], [3400, -500], [3150, 1100], [3250, 3000], [3500, 4300], [4400, 5700]], 11, A, { ruin: .55 }),
  road('xiejie', [[250, -2650], [1300, -2950], [2200, -3500], [3100, -3900]], 10, A, { ruin: .55 }), road('xiejie2', [[250, -2650], [-700, -2900], [-1900, -2900], [-3380, -2800]], 10, A, { ruin: .55 }), road('dongjie', [[250, -2650], [1600, -2250], [3400, -2300], [4700, -2250], [6000, -2500]], 10, A, { ruin: .55 }),
  road('fuxing', [[-5300, 500], [-4300, 350], [-3380, 300], [-2100, 520], [-1200, 620], [-260, 480], [500, 560], [1500, 640], [2400, 860], [3150, 1100], [4600, 900], [6100, 300]], 11, A, { ruin: .55 }),
  road('kexue', [[-3300, 1500], [-2000, 1700], [-1300, 1780], [-430, 1900]], 9, S, { ruin: .55 }), road('kexue2', [[-330, 1520], [290, 1560], [900, 1480], [1420, 1330]], 9, S, { ruin: .55 }), road('gongyuan', [[1500, 640], [1420, 1330], [1500, 2000], [1900, 2720], [2100, 3700], [2450, 4300]], 9, S, { ruin: .55 }),
  // 高架：南北一条在主城东侧，到北边十字路口塌断；东西一条从主城北边过
  road('ring_n', [[1400, -8300], [1250, -7000], [900, -5700], [560, -4900], [420, -4380], [700, -3500], [1150, -2300], [1080, -1300], [1000, -300], [1060, 560], [1240, 1300], [1080, 2100], [1120, 2780], [1250, 3700], [1150, 4600], [1350, 5900], [1350, 7200], [1400, 8300]], 12, RoadCls.Exp, { ruin: .6 }),
  road('ring_e', [[-6600, 200], [-5200, -150], [-3900, -330], [-2500, -400], [-1300, -1650], [-100, -1720], [1080, -1500], [2300, -1350], [3600, -1400], [5000, -1600], [6500, -1600], [7600, -1500]], 12, RoadCls.Exp, { ruin: .6 }),
  // 各城区里的大街
  ...([['c1', [-1080, -1620], [-1020, -900], [-1060, -100], [-1200, 620]], ['c2', [-1060, -100], [-200, -120], [560, -60], [1000, -300]], ['c3', [560, -1560], [540, -560], [560, -60], [500, 560]], ['c4', [-1020, -900], [-1550, -1000], [-1700, -2000], [-1550, -2900]],
    ['q1', [-700, -2900], [-760, -2100], [-600, -1680]], ['q2', [820, -3300], [860, -2480], [780, -1560]], ['q3', [-760, -2100], [60, -2030], [830, -2050]], ['q4', [-140, -3560], [700, -3500], [1500, -3700], [2200, -3500]], ['q5', [-1700, -3700], [-900, -3680], [-140, -3560]],
    ['b1', [-1350, -5700], [-560, -5700], [300, -5500], [900, -5700]], ['b2', [-1350, -5700], [-1200, -4650], [-900, -3680]], ['b3', [300, -5500], [330, -4800], [200, -3560]],
    ['w1', [-4600, -2700], [-4400, -1500], [-4480, -500], [-4300, 350]], ['w2', [-2700, -2850], [-2720, -1180], [-2700, 420]], ['w3', [-4400, -2100], [-3480, -2060], [-2720, -2000]], ['w4', [-4450, -900], [-3500, -560], [-2720, -500]],
    ['n1', [-4600, -5100], [-3600, -5000], [-2700, -5100]], ['n2', [-2800, -5600], [-2700, -4500], [-2650, -3500], [-3420, -3500], [-4400, -3500]],
    ['e1', [2450, -1350], [2400, -450], [2400, 860]], ['e2', [4250, -2280], [4200, -700], [4100, 950]], ['e3', [1500, 300], [2400, 250], [3300, 300], [4150, 250], [5700, 100]], ['e4', [2050, -2300], [2050, -1380]], ['e5', [5650, -1500], [5700, -700], [5600, 350]],
    ['ne1', [2300, -5600], [2350, -4600], [2250, -3500]], ['ne2', [2350, -4900], [3300, -4850], [4600, -5000]], ['ne3', [2650, -3200], [3250, -3100], [4600, -3150]],
    ['s1', [-1350, 5000], [-900, 4200], [-250, 3500]], ['s2', [-250, 3500], [500, 3600], [1250, 3700], [2100, 3700]], ['s3', [560, 6500], [1300, 6350], [2300, 6300]], ['s4', [-600, 5000], [-250, 5900], [560, 6500]], ['s5', [300, 5200], [340, 4350], [500, 3600], [640, 2840]],
    ['sw1', [-4100, 2550], [-3950, 3500], [-2920, 3800]], ['sw2', [-3270, 2000], [-2500, 2150], [-1650, 2980]], ['sw3', [-2300, 2900], [-2350, 3700], [-2920, 3800]], ['se1', [2700, 2870], [2750, 3700], [3450, 3850], [4200, 3900], [5200, 4100]], ['se2', [2300, 2000], [3200, 2100], [4350, 2050]], ['se3', [4250, 3350], [4200, 3900]],
    ['m1', [-1300, 1780], [-1250, 1100], [-1200, 620]], ['m2', [-1250, 1100], [-330, 1150]], ['m3', [-1300, 1780], [-1250, 2450], [-1650, 2980]]] as [string, ...P[]][]).map(([id, ...p]) => road(id, p, id[0] === 'c' || id[0] === 'w' ? 8 : 7, S, { ruin: .55 })),
  // 南郊
  road('nanjiao', [[900, 10900], [840, 11700], [760, 12500], [900, 13500]], 7, S, { ruin: .5, through: true }), road('nanjiao2', [[-600, 12300], [300, 12130], [800, 12150], [1700, 12000], [2500, 12100]], 5, S, { ruin: .5 }),
  // 城外的土路，通到荒村（推测）
  road('d1', [[-5200, -4150], [-5700, -5200], [-5500, -6500]], 3, D), road('d2', [[5600, 3500], [5900, 4600], [5300, 5300]], 3, D), road('d3', [[-2900, 4100], [-3700, 5000], [-4300, 5000]], 3, D), road('d4', [[1300, -4300], [1650, -5600], [2000, -7000]], 3, D),
];
export const RAILS: Line[] = [road('rail', RAILWAY, 7, RoadCls.Rail, { ruin: .5 }), road('spur', [[4850, -1700], [5400, -2100], [5800, -2700], [6000, -3300]], 4, RoadCls.Rail, { ruin: .5 }), road('rail_s', [[1500, 10900], [1420, 11800], [1350, 12600], [1450, 13500]], 5, RoadCls.Rail, { ruin: .5 })];
const exps = new Path(LINES.filter(l => l.cls === RoadCls.Exp).map(l => l.pts), 200); /** 离高架中线多远 */ export const expAt = (x: number, z: number): number => exps.near(x, z)?.d ?? 1e4;
const rails = new Path(RAILS.map(l => l.pts), 200); export const railAt = (x: number, z: number): number => rails.near(x, z)?.d ?? 1e4;
const lanes = LINES.filter(l => l.cls !== D).map(l => ({ hw: l.hw, path: new Path([l.pts], 130) })); /** 离大路边多远 */ export const linkAt = (x: number, z: number): number => { let d = 1e4; for (const q of lanes) { const n = q.path.near(x, z); if (n) d = Math.min(d, n.d - q.hw); } return d; };

// ───────── 分区 ─────────
export type Ward = 'none' | 'park' | 'hub' | 'mid' | 'boxes' | 'rows' | 'flats' | 'works';
const RX = (z: number): number => { for (let i = 0; i + 1 < RAILWAY.length; i++) if (z <= RAILWAY[i + 1][1] || i === RAILWAY.length - 2) { const [a, b] = [RAILWAY[i], RAILWAY[i + 1]]; return a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]); } return 0; };
/** 一处是哪种街坊：中心的高楼、低矮的水泥盒子、成排的六层楼、十几层的小区、厂区 */
export function ward(x: number, z: number): Ward {
  if (outAt(x, z) > 0) return 'none'; if (gapAt(x, z) > 0) return 'park'; if (z > 9000) return 'works'; const u = x + 90 * wn(x, z, 500, 24), v = z + 90 * wn(x, z, 500, 25); if (u > RX(v) + 40 && v < 3000 || v > 6250 || u > 2700 && v < -5300) return 'works';
  const { k } = hubAt(x, z); if (k > 0) return 'hub'; const n = wn(x, z, 1300, 26); if (k > -.5 + .5 * n) return 'mid'; return n > .3 ? 'flats' : n < -.24 ? 'rows' : 'boxes';
}
export const zoneAt = (x: number, z: number, place?: string): Z => { if (place) return Z.Place; const w = ward(x, z); if (w === 'park') return Z.Wild; if (w === 'none') { const o = outAt(x, z), n = wn(x, z, 1500, 46); return o < 420 && n > .1 ? Z.Village : n > -.1 ? Z.Field : Z.Wild; } return w === 'works' ? Z.Industry : w === 'flats' ? Z.Estate : w === 'hub' || w === 'mid' ? Z.Urban : Z.OldRes; };
/** 建成密度：城缘两三百米里变矮变稀 */ export const denseAt = (x: number, z: number): number => clamp(1 - smooth(-330, 40, outAt(x, z)) * .75 - smooth(40, 520, outAt(x, z)) * .25);
/** 草木吞没的程度：河边、城缘、城区之间多，高楼区少 */
export const wildAt = (x: number, z: number): number => { const r = riverAt(x, z)?.d ?? 999; return clamp(.42 + .4 * smooth(-160, 60, gapAt(x, z)) + .32 * smooth(-900, 0, outAt(x, z)) + .34 * wn(x, z, 760, 28) + .2 * (1 - smooth(20, 160, r)) - .22 * clamp(hubAt(x, z).k)); };

// ───────── 手工场地 ─────────
/** 中心、转角、半长、半宽 */ export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number }
/** 地铁口（606：地铁四通八达）。都在大路边上，位置和站名是推测：[id, 站名, 哪条路, 靠近哪一点, 哪一侧] */
const STOP: [string, string, string, P, number][] = [['m1', '北站', 'zhong', [-300, -4180], 1], ['m2', '北大街', 'beidajie', [-1900, -4700], -1], ['m3', '旧城', 'zhong', [150, -2180], -1], ['m4', '东街', 'xiejie', [1700, -3200], 1], ['m5', '西门', 'jiefang', [-3150, -1230], -1], ['m6', '中山路', 'zhong', [-190, -380], 1], ['m7', '东城', 'jiefang', [3000, -470], 1], ['m8', '西大街', 'fuxing', [-900, 600], -1], ['m9', '南环', 'nanhuan', [2180, 2760], 1], ['m10', '南城', 'zhong', [110, 4600], 1], ['m11', '西南', 'nanhuan', [-2800, 2850], -1], ['m12', '东南', 'nanhuan', [2960, 2930], -1], ['m13', '东北', 'beidajie', [2850, -3970], 1], ['m14', '西北', 'xi', [-3480, -4060], -1]];
export const METRO: (Lot & { name: string })[] = STOP.map(([id, name, line, near, e]) => { const l = LINES.find(q => q.id === line)!; let k = 1, d = 1e9; l.pts.forEach((p, i) => { const q = Math.hypot(p[0] - near[0], p[1] - near[1]); if (i && i < l.pts.length - 1 && q < d) { d = q; k = i; } }); const u = l.pts[k - 1], v = l.pts[k + 1], L = Math.hypot(v[0] - u[0], v[1] - u[1]), tx = (v[0] - u[0]) / L, tz = (v[1] - u[1]) / L, o = l.hw + 16; return { id, name, x: l.pts[k][0] - tz * o * e, z: l.pts[k][1] + tx * o * e, r: Math.atan2(tz, tx) - Math.PI / 2, a: 13, b: 14 }; });
export const LOTS: Lot[] = [{ id: 'inst', x: 30, z: 2300, r: .1, a: 380, b: 330 }, { id: 'mall', x: 720, z: 1020, r: .04, a: 285, b: 190 }, { id: 'den', x: -770, z: 1400, r: .06, a: 250, b: 200 }, { id: 'store', x: 960, z: 12214, r: -.17, a: 95, b: 72 },
  { id: 'oldq', x: 250, z: -2650, r: .12, a: 150, b: 120 }, { id: 'metro', x: 292, z: 1478, r: -.03, a: 74, b: 58 }, { id: 'drop', x: -300, z: -4448, r: -.24, a: 44, b: 74 }, ...METRO,
  /* 各区正中的发酵塔 */ { id: 'ft_core', x: -190, z: -660, r: 0, a: 88, b: 88 }, { id: 'ft_inst', x: 80, z: 1860, r: 0, a: 84, b: 84 }, { id: 'ft_oldq', x: 270, z: -2430, r: 0, a: 78, b: 78 }, { id: 'ft_north', x: -440, z: -4640, r: 0, a: 71, b: 71 }, { id: 'ft_west', x: -3620, z: -1340, r: 0, a: 73, b: 73 }, { id: 'ft_east', x: 3380, z: -540, r: 0, a: 81, b: 81 }, { id: 'ft_sw', x: -3090, z: 2760, r: 0, a: 68, b: 68 }, { id: 'ft_se', x: 3270, z: 2880, r: 0, a: 71, b: 71 }, { id: 'ft_ne', x: 3120, z: -3920, r: 0, a: 66, b: 66 }, { id: 'ft_nw', x: -3520, z: -4260, r: 0, a: 67, b: 67 }, { id: 'ft_south', x: 200, z: 5220, r: 0, a: 67, b: 67 }];
export const lotOf = (id: string): Lot => LOTS.find(l => l.id === id)!;
export const local = (l: Lot, x: number, z: number): P => { const c = Math.cos(l.r), s = Math.sin(l.r), dx = x - l.x, dz = z - l.z; return [dx * c + dz * s, dz * c - dx * s]; }, world = (l: Lot, s: number, t: number): P => [l.x + s * Math.cos(l.r) - t * Math.sin(l.r), l.z + s * Math.sin(l.r) + t * Math.cos(l.r)];
export const rect = (l: Lot): P[] => [world(l, -l.a, -l.b), world(l, l.a, -l.b), world(l, l.a, l.b), world(l, -l.a, l.b)];
/** 离场地边多远，里面是负数 */ export const lotD = (l: Lot, x: number, z: number): number => { const [s, t] = local(l, x, z); return Math.max(Math.abs(s) - l.a, Math.abs(t) - l.b); };

// ───────── 往地下去的口子 ─────────
/** 坐标在各自的场地里，沿 da 方向往下走；hw 半宽、len 坡长、dep 深、in 是坡底往里还有多长（上面盖着板） */ export interface Dive { lot: string; s: number; t: number; da: number; hw: number; len: number; dep: number; in: number }
const PI = Math.PI, ramp = (lot: string, s: number, t: number, da: number): Dive => ({ lot, s, t, da, hw: 3.5, len: 17, dep: 3.7, in: 9 }), stair = (lot: string, s: number, t: number, da: number): Dive => ({ lot, s, t, da, hw: 2.6, len: 9.5, dep: 4.4, in: 6 });
export const DIVES: Dive[] = [ramp('inst', -64, -20, PI), ramp('inst', -190, 60, 0), ramp('inst', 196, 66, PI), ramp('inst', 262, 180, -PI / 2), ramp('den', 150, 40, PI / 2), ramp('den', -150, 60, PI / 2), ramp('mall', -238, 150, 0), ramp('mall', 236, 150, PI), ramp('store', 66, 34, PI),
  stair('den', -14, -20, PI / 2), stair('den', 14, -20, PI / 2), stair('metro', -34, 6, PI), stair('metro', 34, 6, 0), stair('metro', -8, 40, PI), stair('metro', 8, 40, 0), ...METRO.map(m => stair(m.id, 0, -6, PI / 2))];
const WELLS = DIVES.map(d => { const q = lotOf(d.lot), p = world(q, d.s, d.t); return { x: p[0], z: p[1], c: Math.cos(q.r + d.da), s: Math.sin(q.r + d.da), d }; });
/** 坡道处地面往下挖多少。地面网格约两米一格，所以挖得比坡道宽、也更深，坡面和四周的铺装由构件画 */
export function diveAt(x: number, z: number): number { for (const w of WELLS) { const dx = x - w.x, dz = z - w.z; if (Math.abs(dx) + Math.abs(dz) > 60) continue; const u = dx * w.c + dz * w.s, v = Math.abs(dz * w.c - dx * w.s), { hw, len, dep, in: n } = w.d; if (u < 0 || u > len + n + 3.6 || v > hw + 3.4) continue; return (dep * Math.min(1, u / len) + 1.1 * smooth(0, 2.4, u)) * (1 - smooth(hw + 1.6, hw + 3.4, v)) * (1 - smooth(len + n + 1.8, len + n + 3.6, u)); } return 0; }
