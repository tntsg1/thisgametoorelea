// 石头村和州界：猛犸州西南角的一块高地，坐标 ll:87.05,22.35，米，x 向东、z 向南。规划和分期。
// 写到的：石头村在猛犸州西南角，离塔桑河远，附近没有小河也没有湖，地不好种，村民勉强糊口；往南五六里是马州的界碑；灰狼军把村子烧了，叫人往南走（783）；沿州界烧掉一百多个村子（783）。
//   灰狼军打了近半年，退回州界；雨季来得早，装甲车陷在泥里；歪歪扭扭的战壕，枯草上的火被雨浇灭，伤兵，将军的军帐，战壕外是村庄的废墟；还剩三万人，方圆百里不见村庄（848）。
// 推测：高地上的具体位置，每一户、每一段战壕、每辆陷住的战车的位置和样子，营地怎么排，界碑的样子。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { distLine, inside, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:87.05,22.35', BOX: [number, number, number, number] = [-800, -2200, 7200, 5200];
/** 烧村、烧完、退回州界、最后一夜、打完、长草 */ export const T = { burn: 783, ash: 785, back: 847, last: 848, over: 849, grass: 874 } as const;

// ───────── 路 ─────────
const D = RoadCls.Dirt; export const ZHU: P[] = [[3480, -3800], [3640, -2200], [3700, -1400], [3780, -700], [3850, -150], [3950, 500], [4050, 1200], [3985, 1900], [3945, 2560], [3965, 3200], [4090, 3800], [4020, 4500], [4110, 6400]];
const HENG: P[] = [[-2400, 150], [-300, -60], [500, -300], [1200, -480], [1900, -420], [2600, -190], [3300, -90], [3850, -150], [4600, -290], [5400, -200], [6300, -240], [8800, -60]], JIE: P[] = [[-2400, 1900], [-200, 1820], [700, 2040], [1500, 2170], [2300, 2720], [3100, 2830], [3945, 2700], [4760, 2880], [5700, 2790], [6500, 2860], [8800, 2820]];
export const LINES: Line[] = [road('zhu', ZHU, 2.8, D), road('heng', HENG, 1.8, D), road('jie', JIE, 1.8, D)], CUTS = LINES;
/** 大路在这个纬线上的位置 */ export const zhuX = (z: number): number => { const L = LINES[0].pts; for (let i = 0; i + 1 < L.length; i++) if (z >= L[i][1] && z <= L[i + 1][1]) return mix(L[i][0], L[i + 1][0], (z - L[i][1]) / (L[i + 1][1] - L[i][1] || 1)); return L[0][0]; };
export const roadD = (x: number, z: number): number => Math.min(...LINES.map(l => distLine(l.pts, x, z)));

// ───────── 单独做的地方 ─────────
const box = (x: number, z: number, a: number, b: number): P[] => [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
/** 战壕：西段、东段，敌人在北边 */ export const TW: P[] = [[2350, 2350], [2470, 2290], [2560, 2270], [2660, 2370], [2760, 2400], [2880, 2300], [3010, 2310], [3110, 2420], [3230, 2450], [3340, 2350], [3480, 2360], [3590, 2470], [3700, 2500], [3800, 2420], [3895, 2440]], TE: P[] = [[3995, 2470], [4090, 2530], [4180, 2540], [4290, 2430], [4400, 2400], [4520, 2500], [4640, 2520], [4750, 2430], [4870, 2420], [5000, 2540], [5120, 2570], [5260, 2480], [5400, 2480], [5560, 2610], [5700, 2620], [5830, 2550], [5960, 2560]];
export interface Lot { id: string; p: P[]; c: P }
export const LOTS: Lot[] = [
  { id: 'village', p: box(3860, -170, 250, 190), c: [3860, -170] }, { id: 'clay', p: box(2930, 760, 170, 130), c: [2930, 760] }, { id: 'old', p: box(4440, 1960, 150, 110), c: [4440, 1960] }, { id: 'mud', p: box(3240, 1800, 480, 270), c: [3240, 1800] }, { id: 'hq', p: box(4110, 2690, 175, 105), c: [4110, 2690] },
  { id: 'west', p: box(3110, 2420, 790, 170), c: [3110, 2420] }, { id: 'east', p: [[3960, 2350], [6010, 2350], [6010, 2690], [4300, 2690], [4300, 2580], [3960, 2580]], c: [4980, 2500] }, { id: 'camp', p: box(4250, 3420, 560, 300), c: [4250, 3420] },
];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (const q of LOTS) if (m ? sdPoly(q.p, x, z) < m : inside(q.p, x, z)) return q.id; return undefined; };

// ───────── 分区和地面 ─────────
export const slopeAt = (x: number, z: number): number => Math.hypot(dem(x + 80, z) - dem(x - 80, z), dem(x, z + 80) - dem(x, z - 80)) / 160;
/** 离村子多远算田：薄田零零碎碎，只在缓坡上 */
export const fieldAt = (x: number, z: number): boolean => { const a = Math.hypot(x - 3860, (z + 170) * 1.15), b = Math.hypot(x - 4440, z - 1960), n = wn(x, z, 330, 31); return (a > 170 && a < 760 + 330 * n || b > 120 && b < 420 + 160 * n) && slopeAt(x, z) < .062 && wn(x, z, 190, 33) > -.34; };
/** 高地上的石头窝：露出地面的岩石多 */ export const stony = (x: number, z: number): number => clamp(.2 + 1.1 * wn(x, z, 260, 34) + 3 * (slopeAt(x, z) - .05));
/** 打仗那片地被炮火翻过：0 到 1 */ export const scar = (x: number, z: number): number => smooth(420, 60, Math.min(distLine(TW, x, z), distLine(TE, x, z), Math.hypot((x - 3240) / 1.5, z - 1800) - 120));
export const zoneAt = (x: number, z: number, p: string | undefined): Z => p ? Z.Place : fieldAt(x, z) ? Z.Field : Z.Wild;
export const plain = (x: number, z: number): number => dem(x, z) + .5 * wn(x, z, 210, 35) + .22 * wn(x, z, 70, 36);
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 620, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 41)); };
export { clamp, dem, mix, smooth, wn, type P };
