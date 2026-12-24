// 红河镇一带的总体布局：据点、垃圾山、道路、沙化的范围。坐标 ll:110.2427,32.6682，米，x 向东、z 向南，原点是红河镇中心（地图标注处）。
// 每一项后面的数字是依据的章号；写“推测”的是原文没有交代、按常理补的。完整说明见 docs/cloud/红河镇-规划.md。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { ramp, type Mine, type Pit } from './mound.ts';

export const SITE = 'll:110.2427,32.6682';
/** 开战、战线僵持、联盟基地、蛇氏族撤走改名红河联盟、铁路和北方矿山投产以后买卖冷清 */
export const T = { war: 255, trench: 265, base: 277, peace: 343, slump: 520 } as const;

// ───────── 沙化荒地 ─────────
/** 污染、沙化、板结的一片（45、250）。北边到战前公路，西边到丘陵脚下，外面慢慢长回草和林子 */
export const LAND: P[] = [[-8750, -3700], [-7600, -4300], [-6300, -4700], [-4800, -5350], [-2600, -5450], [-1000, -5400], [150, -4620], [1400, -3850], [3300, -3300], [5000, -2560], [6700, -1500], [7600, -200], [7700, 2500], [7000, 5200], [5400, 6500], [3000, 7100], [500, 7000], [-1900, 6300], [-4100, 5100], [-5900, 3300], [-7600, 1700], [-8800, 500]];
export const BOX: [number, number, number, number] = [-10400, -7650, 9400, 8400];
/** 图纸用的距离场，第一次用到才算 */
let land: Field | undefined; export const landAt = (x: number, z: number) => (land ??= new Field(BOX[0], BOX[1], BOX[2], BOX[3], 100, (a, b) => sdPoly(LAND, a, b))).at(x, z);
/** 1 = 按规划。过渡带有一公里多宽，边界进进退退 */
export const weightAt = (x: number, z: number) => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e <= 6 ? 0 : (1 - smooth(-60, 1050, landAt(x, z) + 210 * wn(x, z, 900, 21) + 70 * wn(x, z, 260, 22))) * smooth(6, 220, e); };

// ───────── 垃圾山 ─────────
const pit = (s: number, t: number, a: number, b: number, y: number, n: number, hb: number, wb: number, seed: number): Pit => ({ s, t, a, b, y, n, hb, wb, seed });
const B1 = pit(120, 250, 150, 118, 3, 6, 9.5, 17, 1), B2 = pit(-330, 215, 66, 58, 5, 4, 8, 13, 2), M1 = pit(-60, 235, 126, 98, 2, 5, 9, 18, 3), M2 = pit(250, 60, 58, 46, 26, 3, 8, 12, 4), K1 = pit(-70, 150, 78, 60, 1.5, 4, 8, 13, 5), E1 = pit(-140, -205, 96, 78, 2, 4, 8.5, 15, 6), F1 = pit(40, 165, 74, 60, 1.5, 3, 8, 13, 7), O1 = pit(140, -190, 92, 74, 3, 4, 8, 15, 8);
/** 几座垃圾山（250、333）。黑石、迷雾山是写明的两座矿（333、304），其余是推测：叙述里不止一座矿（304） */
export const MINES: Mine[] = [
  { id: 'heishi', name: '黑石矿场', x: 2900, z: -2200, a: 640, b: 430, r: .35, H: 74, seed: 3, look: 'black', pits: [B1, B2], tracks: [ramp(B1, 1.02, -.36, [[170, 560, 0], [172, 450, 1]], 4.6, [[60, 40, 66], [-90, 10, 74], [-250, 30, 72]]), ramp(B2, 1.9, .5, [[-350, 420, 0]], 3.6)] },
  { id: 'miwu', name: '迷雾山矿场', x: -2600, z: -3400, a: 520, b: 400, r: -.5, H: 60, seed: 7, look: 'pale', pits: [M1, M2], tracks: [ramp(M1, 2.0, .4, [[-130, 520, 0], [-125, 420, .5]], 4.4, [[60, 20, 52], [150, 30, 50]])] },
  { id: 'xikuang', name: '马蹄镇旁的矿', x: -7560, z: -2820, a: 330, b: 250, r: .2, H: 38, seed: 11, look: 'copper', pits: [K1], tracks: [ramp(K1, 1.1, -.5, [[0, 330, 0], [-20, 250, .5]], 3.8, [[-60, -20, 36]])] },
  { id: 'dongkuang', name: '东边的矿', x: 5550, z: -350, a: 430, b: 320, r: 4.242, H: 48, seed: 17, look: 'rust', pits: [E1], tracks: [ramp(E1, -1.9, -.45, [[-190, -420, 0], [-180, -330, .5]], 4, [[-40, 10, 45]])] },
  { id: 'nankuang', name: '南边的小矿', x: 1250, z: 3450, a: 290, b: 230, r: -.8, H: 32, seed: 23, look: 'rust', pits: [F1], tracks: [ramp(F1, 1.7, .55, [[20, 330, 0], [24, 250, .4]], 3.6)] },
  { id: 'laokuang', name: '挖空的老矿', x: -3850, z: 2450, a: 560, b: 380, r: -.25, H: 50, seed: 29, look: 'old', pits: [O1], tracks: [ramp(O1, -1.3, .48, [[180, -420, 0], [170, -320, .8]], 3.6)] },
];
export const mineOf = (id: string) => MINES.find(m => m.id === id)!;

// ───────── 手工场地 ─────────
export interface Lot { id: string; name: string; x: number; z: number; /** 半长、半宽、转角 */ a: number; b: number; r: number; p: P[] }
const lot = (id: string, name: string, x: number, z: number, a: number, b: number, r = 0): Lot => { const c = Math.cos(r), s = Math.sin(r); return { id, name, x, z, a, b, r, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]) }; };
export const LOTS: Lot[] = [
  lot('mati', '马蹄镇', -7000, -1000, 250, 205, .04),
  lot('garrison', '联盟驻地', -6200, 400, 112, 112, .12),
  lot('miners', '矿业协会会议厅', 350, -250, 128, 112, -.12),
  lot('horseshoe', '马蹄铁商行', -550, 300, 150, 124, .22),
  lot('rhino', '灰犀牛商会', 850, 700, 158, 128, -.3),
  lot('trade', '交易站和酒馆', 70, 420, 128, 104, .1),
  lot('gunmen', '枪手行会', -260, -560, 88, 76, .35), lot('gunmen2', '另一家枪手行会（推测）', -470, -165, 52, 44, .08), lot('gunmen3', '第三家枪手行会（推测）', 60, -650, 52, 44, 1.4),
  lot('chem', '化工业基地', 4150, 3650, 1080, 760, .12),
  ...MINES.map(m => lot(m.id, m.name, m.x, m.z, m.a + 190, m.b + 230, m.r)),
];
export const lotOf = (id: string) => LOTS.find(q => q.id === id)!;

// ───────── 道路 ─────────
const D = RoadCls.Dirt;
/** 据点之间踩出来、压出来的土路（走向是推测）。西头接清泉来的旧道，南头接去垃圾城的路，北头接去鹿头山的土路 */
export const LINES: Line[] = [
  road('r_mati', [[-8105, -1004], [-7640, -1012], [-7262, -1010]], 4.4, D),
  road('r_east', [[-6752, -990], [-6100, -760], [-4900, -420], [-3300, -240], [-1900, 60], [-1000, 200], [-560, 80], [-150, 60], [60, 210], [620, 330], [1200, 260]], 4.6, D),
  road('r_garr', [[-6752, -990], [-6724, -860], [-6690, -640], [-6540, -300], [-6330, -20], [-6215, 286]], 3.6, D),
  road('r_xik', [[-7300, -1012], [-7298, -1120], [-7262, -1300], [-7310, -1700], [-7480, -2200], [-7575, -2385]], 3.8, D),
  road('r_miwu', [[-1000, 200], [-1350, -900], [-1950, -1900], [-2300, -2560], [-2470, -2880]], 4, D),
  road('r_heishi', [[620, 330], [900, -300], [1500, -900], [2100, -1290], [2520, -1400], [2770, -1395], [2836, -1524]], 4.4, D),
  road('r_dong', [[1200, 260], [2500, 380], [3900, 200], [4800, 220], [5070, 150], [5216, 34]], 4, D),
  road('r_nan', [[60, 210], [250, 900], [480, 1800], [850, 2700], [810, 3080], [850, 3500], [1040, 3920], [1700, 5000], [2004, 5804]], 4.6, D),
  road('r_rhino', [[620, 330], [760, 470], [820, 560]], 3.8, D),
  road('r_bei', [[-150, 60], [-60, -700], [120, -1900], [260, -3200], [599, -4592]], 4, D),
  road('r_chem', [[850, 2700], [1900, 2900], [2700, 3180], [3050, 3400]], 4.4, RoadCls.St, { ruin: .8 }),
  road('r_nank', [[1040, 3920], [1330, 3960], [1560, 3850], [1572, 3738]], 3.4, D),
  road('r_lao', [[-1900, 60], [-2600, 900], [-3250, 1700], [-3560, 1930], [-3770, 1950]], 3, D),
];

// ───────── 荒村 ─────────
/** 战前的几个村子，空了两百年（推测） */
export const VILLAGES: [number, number, number][] = [[-4700, -2300, 330], [-1300, 3700, 380], [2300, 1700, 300], [6300, 3300, 300], [-5600, 1700, 260], [-300, -2500, 260]];
export const villageAt = (x: number, z: number) => { let k = 0; for (const [a, b, R] of VILLAGES) k = Math.max(k, 1 - smooth(R * .55, R, Math.hypot(x - a, z - b) + 60 * wn(x, z, 170, 24))); return k; };
export const zoneAt = (x: number, z: number, place?: string): Z => place ? Z.Place : Z.Wild;
/** 沙化的程度：中间最重，边上长回草 */
export const bareAt = (x: number, z: number) => clamp(1 - smooth(-1500, 500, landAt(x, z) + 420 * wn(x, z, 1300, 25)) + .18 * noise2(x / 340, z / 340, 26));
