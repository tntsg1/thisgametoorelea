// 尘埃镇（锦河市以北五十公里，525–903）的总体布局。坐标 ll:107.48,26.80，米，x 向东、z 向南，原点在镇中间的小广场。
// 书里写到的（括号里是章号）：在锦河市郊区、森林边缘的缓坡上，两三百户，外面一圈一米高的矮墙，里面一座花岗岩炮楼（525）；正门是两人高的栅栏门，门外有树林和土坡，镇里有磨坊、风车（559）；
// 矮墙上有射击孔（559）；正北两公里有一座废弃伐木场，南侧有能降飞机的空地（559）；往北是载具开不进去的森林和丘陵（568）；被烧光（567）；728 以前重建好，铁路从旁边过；
// 902 章一片片金黄的稻田，收割机、翻耕机、园艺机器人，简易车站外面就是整齐的混凝土高墙，正门上方刻着浮雕，仍然修炮楼，只有百来户。
// 推测的：街怎么走、各栋房子的位置、614 开始重建、车站和铁路的具体走向。
import { mix, smooth } from '../../../../shared/noise.ts';
import { Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { lazy, plots, settle, warper, type Layout, type Plot } from '../jcvillage/settle.ts';

export const SITE = 'll:107.48,26.80', BOX: [number, number, number, number] = [-3200, -3300, 3200, 3000];
/** 章号：供起三位“神”、门外来了几百人、打退以后、烧毁、火灭了、开始重建（推测）、重建好并通火车、稻子熟了 */
export const T = { gods: 525, raid: 559, calm: 561, burn: 567, cold: 569, start: 614, done: 728, rice: 902 } as const;
export const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** 墙圈顺着坡势，不是圆的：西北角伸出去包住磨坊，南边沿着水沟斜着走 */ const RING: P[] = [[-214, -152], [-150, -166], [-96, -112], [20, -136], [112, -120], [196, -84], [214, 10], [190, 74], [120, 92], [84, 150], [-20, 164], [-70, 120], [-160, 112], [-186, 30], [-172, -60]], big = RING.map(([x, z]): P => [x * 1.24, z * 1.24]);
const EW: P[] = [[318, 26], [180, 14], [36, 4], [-60, 0], [-150, -14], [-290, -24]], NS: P[] = [[62, -226], [50, -130], [42, -70], [37, -12], [10, 62], [-14, 150], [-26, 236]];
/** 广场、炮楼、谷仓、祠堂、磨坊、镇长家 */
export const LOT = { sq: rect(-28, -25, 32, 27), keep: rect(-20, -66, 24, -29), barn: rect(52, -72, 104, -34), shrine: rect(-90, 14, -52, 50), mill: rect(-190, -128, -154, -94), mayor: rect(52, 26, 92, 62) } as const;
const base = { holes: Object.values(LOT), seed: 525, gap: .8, a: [3.6, 5.4] as [number, number], b: [2.9, 3.9] as [number, number], fa: [4.2, 6] as [number, number], fb: [3.4, 4.4] as [number, number], two: [.04, .3] as [number, number], set: [1.2, 4.4] as [number, number] };
/** 老镇子：两百六十来户；重建以后墙圈大了一圈，只有百来户，房子和院子都宽敞（902） */
export const old: () => Layout = lazy(() => settle({ ...base, ring: RING, mains: [[EW, 2.8], [NS, 2.2]], lot: 1900, lane: 1.5, n: 262 }));
export const fresh: () => Layout = lazy(() => settle({ ...base, ring: big, mains: [[EW, 3.6], [NS, 3]], lot: 3600, lane: 2.2, n: 132, seed: 728, a: [4.8, 6.6], b: [3.6, 4.6], fa: [5.2, 7], fb: [4, 5], two: [.5, .9], gap: 3.4, set: [2.4, 5], warp: 7 }));
/** 大门、北边去伐木场的小门：从墙和街的交点取 */
export const gateOf = (l: Layout, i: number, e: boolean): { at: P; a: number } => { const q = l.roads[i].p, s = e ? q : q.slice().reverse(); for (let k = 0; k + 1 < s.length; k++) if (sdPoly(l.ring, s[k + 1][0], s[k + 1][1]) < 0) { let lo = 0, hi = 1; for (let n = 0; n < 16; n++) { const m = (lo + hi) / 2; if (sdPoly(l.ring, mix(s[k][0], s[k + 1][0], m), mix(s[k][1], s[k + 1][1], m)) < 0) hi = m; else lo = m; } return { at: [mix(s[k][0], s[k + 1][0], hi), mix(s[k][1], s[k + 1][1], hi)], a: Math.atan2(s[k][1] - s[k + 1][1], s[k][0] - s[k + 1][0]) }; } return { at: s[0], a: 0 }; };

// ───────── 铁路、公路、伐木场 ─────────
/** 铁路从省界的江那边过来，绕过镇子东边，往南去奇点城。选线脚本照着它走 */
export const RAIL: P[] = curve([[3190, -1250], [2300, -1010], [1400, -720], [820, -470], [500, -210], [404, 60], [432, 420], [560, 1000], [740, 1900], [880, 2990]], 36);
/** 往南去锦河市和奇点城的路、往东去希望镇的路、往北进山的伐木道 */
export const NAN: P[] = curve([[312, 25], [338, 36], [352, 78], [356, 190], [352, 420], [384, 900], [470, 1600], [610, 2300], [690, 2990]], 50), DONG: P[] = curve([[355, 190], [440, 236], [700, 318], [1400, 420], [2300, 380], [3190, 440]], 50), BEI: P[] = curve([[70, -240], [92, -420], [40, -800], [120, -1200], [84, -1600], [112, -1880]], 50);
export const LINES: Line[] = [road('nan0', NAN, 2.8, RoadCls.Dirt, { to: T.start, ruin: .3, lamps: false }), road('nan', NAN, 3.8, RoadCls.New, { from: T.start, ruin: .05, lamps: false, through: true }), road('dong', DONG, 2.8, RoadCls.Dirt, { ruin: .3, lamps: false }), road('bei', BEI, 2.2, RoadCls.Dirt, { ruin: .6, lamps: false })];
const pr = new Path([RAIL], 300), pw = new Path([NAN, DONG, BEI], 200); export const railD = (x: number, z: number): number => pr.near(x, z)?.d ?? 1e4, wayD = (x: number, z: number): number => pw.near(x, z)?.d ?? 1e4;
/** 伐木场的院子、南侧能降飞机的空地 */ export const YARD: P[] = [[-30, -2230], [130, -2262], [262, -2206], [276, -2060], [214, -1956], [40, -1946], [-44, -2040]], PAD: P[] = [[-30, -1932], [70, -1950], [214, -1938], [252, -1850], [196, -1752], [60, -1728], [-48, -1790]];
/** 大门外的树林：攻打的人拿树干当掩体（559），铺铁路的时候砍掉大半 */ export const WOOD: P[] = [[362, -330], [560, -360], [800, -250], [860, -20], [820, 250], [600, 330], [430, 300], [384, 120], [372, -60]];

// ───────── 地面 ─────────
const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
export const weightAt = (x: number, z: number): number => { const s = edge(x, z), n = 160 * wn(x, z, 620, 15); return smooth(40, 1080, s + n * smooth(40, 500, s)); };
/** 缓坡：往南慢慢低下去，镇子在坡上，再往北是起伏的林子 */
export const plain = (x: number, z: number): number => { const n = -z, hill = smooth(640, 3300, n + 300 * wn(x, z, 1100, 21)), town = 1 - smooth(-30, 170, sdPoly(big, x, z)); return 530 - .0011 * Math.max(0, z) + smooth(150, 1500, edge(x, z) + 260 * wn(x, z, 700, 29)) * (15 * smooth(-40, 1000, n) + hill * (46 + 34 * wn(x, z, 820, 22) + 13 * wn(x, z, 270, 23))) + (2.6 * wn(x, z, 760, 24) + .9 * wn(x, z, 190, 25) + .25 * wn(x, z, 60, 26)) * (1 - .8 * town) * (.12 + .88 * smooth(18, 150, railD(x, z))) /* 铁轨两边平一些，站台和正线才在一个高度上 */; };
/** 北边的森林从哪里开始 */ export const forest = (x: number, z: number): number => smooth(430, 800, -z + 150 * wn(x, z, 420, 27) + 60 * wn(x, z, 130, 28));
/** 画成密林的程度：靠场地外圈参差地散掉，中间有大大小小的林间空地 */ export const grove = (x: number, z: number): number => { const e = edge(x, z), n = wn(x, z, 900, 201) + .5 * wn(x, z, 300, 202); return forest(x, z) * smooth(-90, 90, e - 1150 + 620 * n) * smooth(-.62, -.42, wn(x, z, 420, 203) + .45 * wn(x, z, 120, 204)); };
/** 离墙多远（里面是负数）：重建以后墙圈往外扩了一圈 */ export const townD = (x: number, z: number, late = true): number => sdPoly(late ? big : RING, x, z);
/** 盆地里的河：从镇西绕到镇南，岸边两百米不开田 */ const RIV = new Path([[[-3187,-2773],[-3061,-2415],[-3061,-2195],[-3141,-1729],[-3192,-1547],[-3017,13],[-2893,264],[-2635,712],[-2096,1403],[-1744,1846],[-1631,2113],[-1412,2690],[-1319,2780],[-846,2914],[573,2968],[986,2574],[1260,2425],[1803,2283],[2227,2167],[2539,2161],[3127,2370]],[[-2423,-3242],[-2843,-2853],[-2986,-2666],[-3047,-2496]],[[3190,218],[2925,613],[2844,869],[2619,1365],[2491,1697],[2504,1931],[2533,2060]],[[-3183,2175],[-2910,2637],[-2753,2890],[-1272,2959],[-949,2903]]] as P[][], 400); export const rivD = (x: number, z: number): number => RIV.near(x, z)?.d ?? 1e4;
/** 开出来的田：老镇子只有近处一圈，重建以后机器种得过来，一直开到两公里外 */
export const tilled = (x: number, z: number, late: boolean): number => {
  const d = townD(x, z, late); if (d < 8) return 0; const n = wn(x, z, 520, 31) + .5 * wn(x, z, 170, 32), R = late ? 1750 + 420 * n : 470 + 190 * n, q = Math.hypot((x - (late ? 120 : -40)) * (late ? .84 : .8), z - (late ? 560 : 130)); return smooth(R, R - 60, q) * smooth(70, 110, rivD(x, z)) * (1 - forest(x, z)) * smooth(8, 26, d) * smooth(late ? 22 : 9, late ? 30 : 16, Math.min(railD(x, z), 1e4)) * smooth(7, 13, wayD(x, z)) * (late ? smooth(-10, 20, sdPoly(rect(320, -60, 440, 250), x, z)) : smooth(0, 30, sdPoly(WOOD, x, z)));
};
export const oldPlots: () => Plot[] = lazy(() => plots({ box: { x0: -900, z0: -480, x1: 900, z1: 950 }, seed: 5251, ang: .12, row: 2.2, b: [7, 14], a: [13, 34], bend: 70, path: 4, ok: (x, z) => tilled(x, z, false) > .5 }));
export const bigPlots: () => Plot[] = lazy(() => plots({ box: { x0: -2300, z0: -700, x1: 2500, z1: 2500 }, seed: 9021, ang: -.16, row: 3, b: [20, 34], a: [55, 120], bend: 120, path: 6, ok: (x, z) => tilled(x, z, true) > .5 }));
