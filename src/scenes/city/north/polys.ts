// 北郊手工场地的范围、林草和挖土。只有数据，不引用 plan.ts（plan.ts 和 terrain.ts 都要用它）。
import { noise2, smooth } from '../../../shared/noise.ts';
import { PA, PODAO } from '../home/cut_n.ts';
import { OUT } from '../out/polys.ts';
import { RUINS } from '../ruins/polys.ts';
import { bbox, inside, sdPoly, type Box, type P } from '../poly.ts';

export interface NorthSite { id: string; p: P[]; b: Box; /** 林草多少 0–1，引擎按它长树 */ veg(x: number, z: number): number; /** 相对原地面的挖填，米 */ dig?(x: number, z: number): number }
const site = (id: string, p: P[], veg: NorthSite['veg'], dig?: NorthSite['dig']): NorthSite => ({ id, p, b: bbox(p), veg, dig });
/** 椭圆的归一化半径：1 在边上 */
const el = (x: number, z: number, cx: number, cz: number, a: number, b: number) => Math.hypot((x - cx) / a, (z - cz) / b);

/** 冬柳营地：村子空着，外面一圈砍掉的树，再外面是林子 */
export const CAMP_O: P = [7000, -13000];
const camp = site('dongliu', [[6790, -13190], [7000, -13250], [7210, -13190], [7270, -13000], [7215, -12790], [7000, -12720], [6800, -12780], [6740, -12990]], (x, z) => { const r = el(x, z, 7000, -13000, 100, 82) + noise2(x / 34, z / 34, 71) * .16, road = Math.abs(x - 7006 - (z + 12915) * .1) < 9 && z > -12920; return road ? 0 : smooth(1.16, 1.5, r) * (.72 + .28 * noise2(x / 50, z / 50, 72)); });

/** 废弃工地：曙光路和长菱高架之间。基坑挖下去三米多 */
export const YARD_O: P = [365, -1510];
/** 三个地基坑：中心和半宽，工地坐标 */ export const YARD_PITS = [[-49, -127, 14, 38], [76, -22, 18, 11], [99, -146, 11, 20]] as const;
const yard = site('feigongdi', [[215, -1290], [505, -1300], [512, -1720], [272, -1730]], (x, z) => .1 + .25 * smooth(.1, .6, noise2(x / 40, z / 40, 75)), (x, z) => { const d = Math.min(...YARD_PITS.map(([s, t, a, b]) => Math.max(Math.abs(x - YARD_O[0] - s) - a, Math.abs(z - YARD_O[1] - t) - b))); return -3.4 * (1 - smooth(0, 2.4, d)); });

/** 公园北门外的公寓区：西边是出北门的大路，东边是长菱高架 */
export const APTS_O: P = [340, -880];
const apts = site('beiqu', [[196, -1275], [526, -1275], [544, -1000], [594, -600], [604, -500], [44, -500], [80, -690], [122, -890]], (x, z) => { const s = x - APTS_O[0], t = z - APTS_O[1]; return smooth(285, 320, t) * .75 + (.07 + .22 * smooth(.1, .6, noise2(x / 38, z / 38, 79))) * (Math.hypot(s, t) > 40 ? 1 : 0); });

/** 第七研究所：菱湖东南岸和公园之间，正面朝东南。第 1037 章以前是湖边的林子 */
export const LAB7_O: P = [-332, 522];
/** 湿地公园的停车场和旁边的下水道口：疗养院东南面（12） */
export const LOT_O: P = [84, 402], PIPE: P = [152, 446], PIPE_A = 2.5;
const pc = Math.cos(PIPE_A), ps = Math.sin(PIPE_A), lot = site('tingche', [[4, 334], [150, 334], [200, 380], [204, 506], [120, 526], [2, 500]], (x, z) => { const s = x - LOT_O[0], t = z - LOT_O[1], u = (x - PIPE[0]) * pc + (z - PIPE[1]) * ps, v = Math.abs(-(x - PIPE[0]) * ps + (z - PIPE[1]) * pc); return s < 48 && s > -57 && t > -48 && t < 42 || Math.abs(t) < 9 && s < 0 || v < 9 && u > -12 && u < 52 ? 0 : .5; },
  // 管口前面挖出来的沟，管子上面堆的土
  (x, z) => { const u = (x - PIPE[0]) * pc + (z - PIPE[1]) * ps, v = Math.abs(-(x - PIPE[0]) * ps + (z - PIPE[1]) * pc); return u > .6 ? -3.2 * (1 - smooth(16, 50, u)) * (1 - smooth(2.2, 6.6 + u * .05, v)) : u > -26 ? 1.25 * smooth(-26, -14, u) * (1 - smooth(4, 10, v)) : 0; });
const lab7 = site('yan7', [[-316, 392], [-218, 486], [-216, 596], [-280, 640], [-344, 662], [-452, 548], [-420, 490]], () => .16);

/** 五环线高架南沿的写字楼，第二十层是二氧化碳捕集器（160、163） */
export const CO2_O: P = [808, 3706];
const co2 = site('xiezilou', [[738, 3650], [880, 3650], [880, 3768], [738, 3770]], (x, z) => .12 + .3 * smooth(.05, .6, noise2(x / 30, z / 30, 160)) * smooth(24, 40, Math.hypot(x - 808, z - 3700)));

/** 76 号街：公园东门对面到变种人营地，路从中间穿过 */
export const ST76_O: P = [1950, 0];
const st76 = site('jie76', [[1470, -230], [2430, -360], [2440, 200], [1470, 170]], (x, z) => (.3 + .4 * smooth(-.1, .6, noise2(x / 55, z / 55, 77))) * smooth(50, 72, Math.hypot(x - 2296, z + 110)) * smooth(18, 32, Math.abs(z)));

/** 超威电池厂：厂区加外面半个镇子 */
export const BATT_O: P = [13000, -14000];
const battery = site('dianchichang', [[12700, -14210], [13060, -14290], [13330, -14180], [13350, -13900], [13210, -13720], [12860, -13700], [12680, -13880]], (x, z) => .14 + .4 * smooth(.05, .6, noise2(x / 60, z / 60, 78)) * (Math.abs(x - 13010) < 130 && Math.abs(z + 14040) < 110 ? .4 : 1));

/** 中洲航天生态实验基地：坡上的园区、下坡的路、坡底的小镇 */
export const LAB_O: P = [5100, -15300];
const lab = site('zhongzhou', [[4870, -15490], [5270, -15500], [5330, -15410], [5325, -15190], [5240, -15120], [5130, -14960], [5010, -14700], [4985, -14440], [4540, -14430], [4535, -14790], [4760, -14900], [4900, -15100], [4860, -15230]], (x, z) => { const s = x - LAB_O[0], t = z - LAB_O[1], inC = Math.max(Math.abs(s) - 196, Math.abs(t + 8) - 150), inT = Math.max(Math.abs(s + 350) - 200, Math.abs(t - 688) - 158); return Math.max(.16, smooth(2, 14, Math.min(inC, inT + 14))) * (.75 + .25 * noise2(x / 45, z / 45, 84)); });

/** 霜矛部落早期的村子：基地东门外 */
export const TRIBE0_O: P = [268, 5];
const tribe0 = site('shuangmao0', [[200, -78], [338, -78], [338, 86], [200, 86]], () => .05);
/** 霜矛牧场和后来的村镇：曙光城南，砖厂北边 */
export const TRIBE_O: P = [-350, -1450];
const tribe = site('shuangmao', [[-790, -1180], [-560, -1070], [-330, -930], [-60, -1000], [90, -1150], [185, -1650], [190, -1900], [-300, -1960], [-760, -1900], [-880, -1560]], (x, z) => .04 + .14 * smooth(.2, .7, noise2(x / 50, z / 50, 85)));

/** 榆木区：埋在林子里的老城区，地势比四周高出一截 */
export const YUMU_O: P = [-7600, -17600];
const YL: [number, number, number, number][] = [[0, 0, 250, 200], [215, 4, 142, 92], [-222, -200, 148, 116], [58, -215, 104, 124], [-190, 140, 158, 116], [36, 235, 104, 130], [214, 160, 104, 92], [-385, 34, 88, 56], [-110, -140, 110, 90]];
/** 榆木区老城的疏密：中间一片，沿几条路伸出去的几片，1 在片中心，0 在边上，负数是林子。s、t 是场地自己的坐标 */
export const yumuD = (s: number, t: number) => { let d = -9; for (const [x, z, a, b] of YL) d = Math.max(d, 1 - Math.hypot((s - x) / a, (t - z) / b)); return d + .24 * noise2(s / 66, t / 66, 88) + .1 * noise2(s / 23, t / 23, 89); };
const yl = (x: number, z: number): P => { const u = x - YUMU_O[0], v = z - YUMU_O[1], c = Math.cos(.16), d = Math.sin(.16); return [c * u + d * v, c * v - d * u]; };
/** 场地的边：从中心往外一圈，每个方向取老城最远伸到的地方，再让出十来米 */
const YE: P[] = Array.from({ length: 84 }, (_, i) => { const w = i / 84 * 6.28318, c = Math.cos(w), d = Math.sin(w); let R = 120; for (let q = 120; q < 520; q += 8) if (yumuD(c * q, d * q) > -.04) R = q; const u = c * (R + 12), v = d * (R + 12), C = Math.cos(.16), D = Math.sin(.16); return [YUMU_O[0] + C * u - D * v, YUMU_O[1] + D * u + C * v]; });
const yumu = site('yumu', YE, (x, z) => { const [s, t] = yl(x, z), d = yumuD(s, t); return (1 - .72 * smooth(-.16, .3, d)) * (.8 + .2 * noise2(x / 40, z / 40, 86)); }, (x, z) => { const [s, t] = yl(x, z); return 15 * smooth(-.05, .95, 1.02 - Math.hypot((s + 20) / 430, (t - 10) / 360) + .3 * noise2(s / 170, t / 170, 90)) + 2.2 * noise2(x / 60, z / 60, 87); });
/** 军团的火炮阵地 */
export const PAO_O: P = [-6600, -18600];
const pao = site('yumu_pao', [[-6760, -18660], [-6640, -18750], [-6470, -18720], [-6430, -18600], [-6500, -18480], [-6700, -18460]], (x, z) => { const s = x - PAO_O[0], t = z - PAO_O[1], c = Math.cos(.35), d = Math.sin(.35), u = c * s - d * t, v = d * s + c * t; return .75 * smooth(0, 14, Math.max(Math.abs(u) - 114, Math.abs(v) - 66)) + .04; });
/** 林场和铁路岔线 */
export const LIN_O: P = [-2050, -17700];
const lin = site('yumu_lin', [[-2200, -17850], [-1860, -17850], [-1720, -17800], [-1560, -17720], [-1560, -17560], [-1880, -17550], [-2200, -17560]], (x, z) => { const s = x - LIN_O[0], t = z - LIN_O[1], a = Math.max(Math.abs(s + 40) - 50, Math.abs(t + 40) - 42), b = Math.max(Math.abs(s - 60) - 56, Math.abs(t - 32) - 46), road = Math.abs(t - 14 - Math.max(0, s + 20) * .1) - 7, rl = Math.abs((s - 418) * .934 - (t - 24) * .358) - 26; return .85 * smooth(0, 10, Math.min(a, b, road, rl)); });

/** 以 o 为原点、朝向 a 的矩形范围 */
const rect = (o: P, a: number, s0: number, s1: number, t0: number, t1: number): P[] => ([[s0, t0], [s1, t0], [s1, t1], [s0, t1]] as P[]).map(([s, t]) => [o[0] + Math.cos(a) * s - Math.sin(a) * t, o[1] + Math.sin(a) * s + Math.cos(a) * t]);
/** 复原区四处边界哨所：场内不长树，界桩一线只留矮草 */
const post = (id: string, o: P, a: number, wing: number, hw: number) => site(id, rect(o, a, -46, 48, -wing - 6, wing + 6), (x, z) => { const s = Math.cos(a) * (x - o[0]) + Math.sin(a) * (z - o[1]), t = -Math.sin(a) * (x - o[0]) + Math.cos(a) * (z - o[1]); return .7 * smooth(hw + 26, hw + 40, Math.abs(t)) * smooth(8, 20, Math.abs(s - 17)); });
export const NORTH_O: P = [-3434.3, -25892.6], WEST_O: P = [-9149.7, -12691.9], SOUTH_O: P = [-87.6, 3436.8], EAST_O: P = [8903, -10875.4];
const posts = [post('shao_bei', NORTH_O, -1.758, 82, 15), post('shao_xi', WEST_O, -2.982, 74, 13), post('shao_nan', SOUTH_O, 1.4276, 66, 11), post('shao_dong', EAST_O, -.1206, 78, 14)];
/** 花园街站：站口、街区和南面的防线 */
export const HUAYUAN_O: P = [2147, 3190];
const huayuan = site('huayuan', rect(HUAYUAN_O, 1.7, -152, 332, -132, 148), (x, z) => .12 + .2 * smooth(.1, .6, noise2(x / 40, z / 40, 88)));
/** 新世界百货和 7 号线地铁站：占满路口的一个街坊 */
export const MALL_O: P = [2955, 2001], MALL_A = .038;
const mall = site('xinshijie', [[3028.6, 1966.3], [3024.8, 2044.5], [2882, 2039.1], [2883.8, 1958.1]], () => .04);

/** 牛马砖厂：湿地公园西北角，湖和小河之间（87、91、109）。s 顺着湖岸往东南，t 朝湖；取土坑分两级挖下去 */
export const NIUMA_O: P = [-535, -770], NIUMA_A = .72;
const nmA = (s: number, t: number): P => [NIUMA_O[0] + Math.cos(NIUMA_A) * s - Math.sin(NIUMA_A) * t, NIUMA_O[1] + Math.sin(NIUMA_A) * s + Math.cos(NIUMA_A) * t];
/** 砖厂东门到前哨基地北门外的路；第 285 章起两边是商业街 */
export const KILN_ROAD: P[] = [nmA(76, -58), nmA(150, -44), [-300, -566], [-196, -468], [-96, -372], [-30, -292], [-3, -232]];
const pitD = (s: number, t: number, a: number, b: number) => { const u = s + 124, v = (t + 34) * a / b; return Math.hypot(u, v) - a - 4.5 * noise2(s / 13, t / 13, 91) - 2.4 * noise2(s / 5, t / 5, 93); };
const niuma = site('niuma', [[-166, -74], [-120, -86], [78, -84], [152, -70], [152, 48], [-20, 52], [-84, 40], [-166, 8]].map(([s, t]) => nmA(s, t)), (x, z) => { const dx = x - NIUMA_O[0], dz = z - NIUMA_O[1], c = Math.cos(NIUMA_A), d = Math.sin(NIUMA_A), s = c * dx + d * dz, t = -d * dx + c * dz; return .5 * smooth(6, 20, Math.min(Math.max(Math.abs(s) - 86, -52 - t, t - 34), Math.max(Math.abs(s - 110) - 36, Math.abs(t) - 40), Math.max(Math.abs(s + 124) - 34, Math.abs(t + 34) - 30)) + 4 * noise2(x / 15, z / 15, 90)); },
  (x, z) => { const dx = x - NIUMA_O[0], dz = z - NIUMA_O[1], c = Math.cos(NIUMA_A), d = Math.sin(NIUMA_A), s = c * dx + d * dz, t = -d * dx + c * dz, ramp = smooth(-104, -92, s) * smooth(9, 5, Math.abs(t + 30)); return -(1.7 * (1 - smooth(-1, 1.6, pitD(s, t, 30, 24))) + 1.9 * (1 - smooth(-1, 1.6, pitD(s + 4, t, 18, 14)))) * (1 - ramp); });

/** 曙光城南的隧道坡道：工地和铁路两边不长树，外圈还是林子 */
const podao = site('podao', rect(PODAO, PA, -150, 270, -34, 46), (x, z) => { const s = PODAO[1] - z, t = x - PODAO[0]; return .8 * smooth(0, 12, Math.max(-128 - s, t - 34 - 5 * noise2(z / 23, 3, 90), Math.min(s - 120, Math.abs(t + 8) - 13), -t - 27)); });

/** 65 号街钟楼：长菱高架和 65 号街路口的东北角，正门朝南对着街 */
export const BELL_O: P = [1674, 5888];
const bell = site('zhonglou', rect(BELL_O, 0, -58, 58, -46, 44), () => .04);
/** 新联合加油站：旧县道北侧，离长久农庄十公里（207） */
export const GAS_O: P = [7643, -16477], GAS_A = .14;
const gas = site('jiayouzhan', rect(GAS_O, GAS_A, -52, 52, -36, 50), (x, z) => { const s = Math.cos(GAS_A) * (x - GAS_O[0]) + Math.sin(GAS_A) * (z - GAS_O[1]), t = -Math.sin(GAS_A) * (x - GAS_O[0]) + Math.cos(GAS_A) * (z - GAS_O[1]); return .6 * smooth(-4, 10, Math.max(Math.abs(s) - 40, -26 - t, t - 24)); });
/** 新屋社区大学：长久农庄正北约两公里半的旧城区 */
export const XINWU_O: P = [0, -12700];
const college = site('xinwu', rect(XINWU_O, .06, -126, 126, -78, 132), (x, z) => .2 + .5 * smooth(70, 120, Math.max(Math.abs(x - XINWU_O[0]), Math.abs(z - XINWU_O[1]))));

/** 第三生态保护园（巨蛋）：原点是 401 号避难所的锚点。北边、东边、南边贴着现有街道的路缘，西边连街道一起划进来（倒下的高楼压在上面），再往西到地铁站口 */
export const ECO_O: P = [19730, 8670];
const eco = site('baohuyuan', ([[-140, -100.3], [142, -129.9], [157, 25], [159, 40], [170, 155], [-36, 175], [-47, 70], [-67.7, 70], [-71.5, 27], [-75, 9], [-140, 15.9]] as P[]).map(q => [q[0] + ECO_O[0], q[1] + ECO_O[1]]), (x, z) => { const s = x - ECO_O[0], t = z - ECO_O[1], d = Math.hypot((s - 70) / 80, (t + 12) / 68); return t > 40 && s > 0 ? .12 : .85 * smooth(1, 1.12, d) * (s < -44 && s > -80 ? .35 : 1); });

/** 开拓者号停驻地北边的废弃城镇（142、144）：东边挨着公路，医院在西头。坡道朝北伸进主楼底下，数值是相对街面的 t */
export const TOWN_O: P = [1180, -13630], TOWN_RAMP = { s: -254, t0: -14, t1: -42, t2: -52, b: 3.3, d: 4.2 };
export const townRamp = (t: number) => TOWN_RAMP.d * Math.max(0, Math.min(1, (TOWN_RAMP.t0 - t) / (TOWN_RAMP.t0 - TOWN_RAMP.t1)));
const town = site('beizhen', ([[-300, -200], [366, -200], [560, 200], [-300, 200]] as P[]).map(q => [q[0] + TOWN_O[0], q[1] + TOWN_O[1]]), (x, z) => { const s = x - TOWN_O[0], t = z - TOWN_O[1]; return .5 * smooth(16, 40, Math.abs(t)) * (s < -136 && t > -104 && t < -4 ? .15 : 1); }, (x, z) => { const s = x - TOWN_O[0], t = z - TOWN_O[1], e = Math.max(Math.abs(s - TOWN_RAMP.s) - TOWN_RAMP.b, TOWN_RAMP.t2 - t), D = townRamp(t); return e > 1.8 || D < .12 ? 0 : -(D + .4) * Math.min(1, (1.8 - e) / 1.6); });

/** 北郊体育馆（96）：占一个空街坊，大门朝南；东墙外有下到地下室的小院，数值相对 GYM_O */
export const GYM_O: P = [2946, -3112], GYM_PIT = { s: 53.6, t: -14, a: 7, b: 4.2, d: 4.1 };
const gym = site('tiyuguan', [[2831, -3224], [3058, -3228], [3060, -2992], [2833, -2988]], (x, z) => { const s = x - GYM_O[0], t = z - GYM_O[1]; return .6 * smooth(0, 8, Math.max(Math.abs(s) - 106, Math.abs(t) - 116)); }, (x, z) => { const s = x - GYM_O[0], t = z - GYM_O[1], e = Math.max(Math.abs(s - GYM_PIT.s) - GYM_PIT.a, Math.abs(t - GYM_PIT.t) - GYM_PIT.b); return e > 1.5 ? 0 : -(GYM_PIT.d + .4) * Math.min(1, (1.5 - e) / 1.3); });

/** 1101 号街的商业综合体（258）：商场临南面的街，东边断楼的上半截倒过街去 */
export const M11_O: P = [-1395, 4200], M11_A = -.0873;
const m11 = site('jie1101', ([[-79, -91], [204, -91], [204, 190], [164, 190], [164, 119], [-79, 119]] as P[]).map(([s, t]) => [M11_O[0] + Math.cos(M11_A) * s - Math.sin(M11_A) * t, M11_O[1] + Math.sin(M11_A) * s + Math.cos(M11_A) * t] as P), () => .05);

/** 68 号街的第一道防线（268–279），和它南面八百米、67 号街的天桥（278）：都在长菱高架西边 */
export const F68_O: P = [1322, 4750], B67_O: P = [1310, 5500], B67_A = -.02;
const f68 = site('jie68', ([[-132, -110], [133, -110], [133, -14], [180, -14], [180, 14], [133, 14], [133, 130], [-132, 130]] as P[]).map(q => [q[0] + F68_O[0], q[1] + F68_O[1]]), () => .06);
const b67 = site('jie67', rect(B67_O, B67_A, -95, 58, -80, 66), () => .06);

/** 溪边的石膏矿（44）：s 顺着溪水，−t 是东北岸。岸坡在 t = −12 到 2 之间落下去四米，两级台阶挖进坡里 */
export const GYP_O: P = [-260, -680], GYP_A = .675;
const bank = (t: number) => { const Y = [0, -.2, -.7, -1.4, -2.2, -2.9, -3.6], i = Math.max(0, Math.min(5.999, (t + 12) / 2)), k = Math.floor(i); return Y[k] + (Y[k + 1] - Y[k]) * (i - k); };
const gyp = site('shigao', rect(GYP_O, GYP_A, -40, 40, -52, 24), (x, z) => { const dx = x - GYP_O[0], dz = z - GYP_O[1], s = Math.cos(GYP_A) * dx + Math.sin(GYP_A) * dz, t = Math.cos(GYP_A) * dz - Math.sin(GYP_A) * dx; return t > -2 ? 0 : .7 * smooth(13, 24, Math.max(Math.abs(s), Math.abs(t + 13) * 1.05)); }, (x, z) => { const dx = x - GYP_O[0], dz = z - GYP_O[1], s = Math.abs(Math.cos(GYP_A) * dx + Math.sin(GYP_A) * dz), t = Math.cos(GYP_A) * dz - Math.sin(GYP_A) * dx; if (s > 15 || t < -21 || t > -1) return 0; const g = t > -14.6 ? s < 13.6 ? -2.9 : -2.9 + 2.9 * (s - 13.6) / 1.4 : s < 10.6 ? -1.5 * smooth(-21, -20.2, t) : 0; return Math.min(0, g - bank(t)); });

/** 远溪镇北面丘陵上的八座哨所（240）：第三个数 1 是旁边立着高压电塔，2 是塔折了半截。山头比四周高出十来米；场地的 +s 朝北 */
export const HILL: [number, number, number][] = [[-6050, -28600, 0], [-5380, -28980, 1], [-4780, -28560, 0], [-4180, -28840, 1], [-3580, -28620, 2], [-2960, -28980, 0], [-2380, -28560, 1], [-1820, -28120, 0]], HILL_A = -Math.PI / 2;
const hills = HILL.map(([x, z], k) => site('qiu' + (k + 1), Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * .3927) * 92, z + Math.sin(i * .3927) * 92] as P), (u, v) => .8 * smooth(26, 60, Math.hypot(u - x, v - z)), (u, v) => { const d = Math.hypot(u - x, v - z); return (9 + k % 3 * 1.6) * (1 - smooth(16, 90, d)); }));

/** 老工业区东边的两个空街坊：图佳印刷厂（648、650）和面粉厂（650），大门都朝南，两处相距七百米 */
export const PRESS_O: P = [1154, -4646], FLOUR_O: P = [796, -5250];
const pressLot = site('yinshua', ([[-101, -107], [101, -107], [101, 109], [-101, 109]] as P[]).map(q => [q[0] + PRESS_O[0], q[1] + PRESS_O[1]]), () => 0), flourLot = site('mianfen', ([[-61, -95], [61, -95], [61, 95], [-61, 95]] as P[]).map(q => [q[0] + FLOUR_O[0], q[1] + FLOUR_O[1]]), () => 0);

export const NORTH: NorthSite[] = [...OUT, ...RUINS, apts, lab7, co2, niuma, camp, yard, st76, battery, lab, tribe0, tribe, yumu, pao, lin, ...posts, huayuan, mall, podao, bell, gas, college, eco, lot, town, gym, m11, f68, b67, gyp, pressLot, flourLot, ...hills];
export const northAt = (x: number, z: number): NorthSite | undefined => { for (const s of NORTH) { const b = s.b; if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inside(s.p, x, z)) return s; } return undefined; };
/** 到场地边缘的距离（里面为正），挖填在边上收口 */
export const northIn = (s: NorthSite, x: number, z: number) => -sdPoly(s.p, x, z);
