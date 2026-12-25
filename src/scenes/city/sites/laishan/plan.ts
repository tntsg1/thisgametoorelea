// 莱山市的总体布局（755–803）。坐标 ll:107.99,23.554，米，x 向东、z 向南。
// 书里写到的：从十峰山下来的第一站；进城的高架路断成两截，“前方 5 公里”的高速路牌横歪在混凝土堆里（755）；灰绿色的浓雾里全是废楼；郊区有座出名的温泉（755）；
// 郊区还有荒废的轻工业园，西南侧打过一仗（758）；战线从城北推到南郊（764），再到全城控制（772）。城的大小、街道和各处方位都是推测。
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { Course, levee } from '../../course.ts';
import { RIVERS, dem } from './dem.ts';

export const SITE = 'll:107.99,23.554', BOX: [number, number, number, number] = [-5000, -6600, 5000, 5200];
/** 菌毯长出来、联军到城北、净化站开始、推过城北、到南郊、全城干净、开春长草 */
export const T = { veil: 601, war: 755, purge: 757, north: 758, south: 764, held: 772, green: 830 } as const;

/** 城在河的东岸，西岸只有一小片；东边一道矮岭把城和工业园隔开 */
export const OUT: P[] = curve([[-520, -1500], [160, -1850], [420, -2280], [1080, -2640], [1700, -2380], [1720, -1500], [1880, -700], [1660, 240], [1900, 980], [1560, 1980], [1160, 2920], [300, 3180], [-520, 2860], [-860, 2050], [-1420, 1500], [-1980, 1080], [-2060, 420], [-1500, -160], [-1180, -900]], 80, true);
/** 轻工业园（东北郊，河东岸的平地）的外缘 */
export const PARK: P[] = curve([[2560, -4060], [3500, -4280], [4160, -3860], [4120, -3080], [3300, -2820], [2480, -3060]], 80, true);
export const LAND: P[] = [[-4300, -2500], [-3100, -2700], [-1900, -2500], [-500, -2700], [900, -3500], [1500, -4400], [1900, -6200], [3700, -6400], [4300, -5000], [4650, -4300], [4600, -2700], [2900, -1700], [2700, -300], [2600, 2100], [1900, 4800], [-300, 4900], [-1500, 3200], [-2500, 1900], [-2900, 700], [-2500, -500], [-4200, -800]];
const land = new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 90, (x, z) => sdPoly(LAND, x, z)), outer = new Field(BOX[0], BOX[1], BOX[2], BOX[3], 70, (x, z) => Math.min(sdPoly(OUT, x, z), sdPoly(PARK, x, z)));
export const weightAt = (x: number, z: number) => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e <= 6 ? 0 : (1 - smooth(-60, 480, land.at(x, z) + 120 * wn(x, z, 560, 21))) * smooth(6, 90, e); };
export const outAt = (x: number, z: number) => outer.at(x, z) + 170 * wn(x, z, 720, 22) + 60 * wn(x, z, 260, 23);

/** 绕过城西北的那条河，和引擎画的真实河道接上；穿城的小沟早就改成了暗渠，不画 */
const course = new Course(RIVERS.slice(0, 1)); export const riverAt = (x: number, z: number) => course.at(x, z), riverD = (x: number, z: number) => course.d(x, z);
export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number; p: P[]; soft: number }
const lot = (id: string, x: number, z: number, r: number, a: number, b: number, soft = 90): Lot => ({ id, x, z, r, a, b, soft, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([s, t]) => [x + s * Math.cos(r) - t * Math.sin(r), z + s * Math.sin(r) + t * Math.cos(r)]) });
/** 净化站：编号、位置、朝向、大小、立起来和撤走的章。相互离开六百米以上（757） */
export const STATIONS: [string, number, number, number, boolean, number, number][] = [
  ['jd', 1980, -3300, .4, true, T.purge, T.held], ['z1', 1120, -3060, 1.1, false, T.purge, T.south], ['z2', 2060, -4040, -.5, false, T.purge, T.south], ['z3', 2700, -4760, .2, false, T.purge, T.south],
  ['z4', 2300, -2420, .7, false, T.north, T.held], ['z5', 460, -1960, .1, false, 760, T.held], ['z6', -260, -1040, .3, false, 760, T.held], ['z7', 760, -900, -.2, false, 761, T.held], ['z8', -480, 620, .1, false, 762, T.held], ['z9', 900, 980, .5, false, 763, T.held], ['z10', 140, 2140, .2, false, T.south, 790], ['z11', 420, 3560, -.3, true, T.south, 790],
];
export const LOTS: Lot[] = [lot('spring', -3300, -1640, .5, 190, 130, 150), lot('duan', 3010, -5010, 2.07, 120, 46, 40), lot('shell', 2560, -3180, .3, 62, 62, 20), ...STATIONS.map(([id, x, z, r, big]) => lot(id, x, z, r, big ? 74 : 32, big ? 62 : 27, 40))];
export const lotOf = (id: string) => LOTS.find(q => q.id === id)!;
const LOC = LOTS.map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r) }));
export function plain(x: number, z: number): number {
  let h = dem(x, z) + noise2(x / 70, z / 70, 41) * .5 + noise2(x / 21, z / 21, 42) * .1; const o = outAt(x, z); if (o < 500) h = mix(h, mix(h, dem(z < -2700 ? 3300 + (x - 3300) * .4 : x * .8, z < -2700 ? -3500 + (z + 3500) * .4 : z * .8), .4), 1 - smooth(-600, 500, o));
  for (const q of LOC) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > 700) continue; const s = dx * q.c + dz * q.s, t = dz * q.c - dx * q.s, d = Math.max(0, Math.abs(s) - q.a, Math.abs(t) - q.b) / q.soft; if (d < 1) h = mix(mix(dem(q.x, q.z), h, q.id === 'spring' ? .25 : .5), h, smooth(0, 1, d)); }
  return levee(h, riverAt(x, z), 3.4, 170);
}

/** 市中心：老火车站到百货大楼那一段 */
export const mid = (x: number, z: number) => 1 - smooth(180, 1150, Math.hypot((x - 90) * 1.15, z - 60) + 220 * wn(x, z, 480, 70));
export function zoneAt(x: number, z: number, place?: string): Z {
  if (place) return Z.Place; const o = outAt(x, z); if (o > 0) return o < 460 && wn(x, z, 420, 29) > .08 ? Z.Village : Z.Wild; if (x > 2000 && z < -2600) return Z.Industry;
  if (mid(x, z) > .2) return Z.Urban; const n = wn(x, z, 560, 30); return z > 1500 || z < -1500 ? n > .12 ? Z.Estate : Z.OldRes : n > .3 ? Z.Estate : Z.OldRes;
}
export const denseAt = (x: number, z: number) => clamp(smooth(330, -520, outAt(x, z)) * 1.08 + .14 * wn(x, z, 260, 33));
export const wildAt = (x: number, z: number) => clamp(.42 + .36 * smooth(-500, 260, outAt(x, z)) + .24 * wn(x, z, 380, 32));
/** 菌毯还盖着多少。联军从北往南推：755 章全盖着，764 章剩南郊，772 章没了 */
export function veilAt(x: number, z: number, ch: number): number {
  if (ch < T.veil || ch >= T.held + 1) return 0; const n = 420 * wn(x, z, 760, 51) + 160 * wn(x, z, 210, 52); let k = smooth(T.veil - 1, T.veil + 6, ch); if (ch >= T.purge) { const f = ch < T.north ? -4300 : ch < 760 ? -3000 : ch < T.south ? mix(-1900, 2300, (ch - 760) / 4) : mix(2500, 5600, (ch - T.south) / 8); k *= smooth(f - 260, f + 260, z + n); }
  for (const [, sx, sz, , big, a, b] of STATIONS) if (ch >= a && ch < b) k *= smooth(big ? 210 : 100, big ? 420 : 230, Math.hypot(x - sx, z - sz) + n * .15); return k;
}
/** 菌毯死掉以后留下的干皮 */
export const huskAt = (x: number, z: number, ch: number) => ch < T.purge || ch >= T.green ? 0 : (1 - veilAt(x, z, ch)) * (1 - smooth(790, T.green, ch));

const A = RoadCls.Art, S = RoadCls.St;
const GAO: P[] = [[3750, -6550], [3500, -5850], [3150, -5280], [2880, -4730], [2520, -4100], [2160, -3600], [1640, -2900], [1100, -2240], [560, -1500], [200, -760], [90, 120], [40, 900], [150, 1800], [430, 2700], [820, 3600], [1100, 4500], [1180, 5150]];
/** 名字是推测。高架在城北断成两截（755），沿河东岸进城 */
export const LINES: Line[] = [
  road('gaojia1', [GAO[0], GAO[1], [3300, -5510], [3145, -5265]], 12, RoadCls.Exp, { ruin: .5, hang: 'snap', raw: true }), road('gaojia2', [[2885, -4740], [2700, -4410], GAO[4], GAO[5], [1800, -3110]], 12, RoadCls.Exp, { ruin: .7, hang: 'snap', raw: true }),
  road('zhengjie', GAO.slice(6), 13, A, { ruin: .7 }), road('jiuguo', [[3950, -6500], [3740, -5750], [3380, -5110], [3160, -4550], [2700, -3960], [2380, -3500], [1640, -2900]], 6, S, { ruin: .8 }),
  road('zhanqian', [[-2900, 420], [-1900, 330], [-700, 120], [90, 120], [900, 60], [1700, -100], [2700, -200]], 11, A, { ruin: .75 }), road('beimen', [[-1500, -1500], [-900, -1080], [-200, -760], [200, -760], [900, -900], [1700, -1060], [2500, -1300]], 9, A, { ruin: .75 }),
  road('yuanqu', [[2520, -4100], [3000, -3700], [3500, -3500], [4400, -3300]], 9, A, { ruin: .75 }), road('nanmen', [[-1800, 1500], [-800, 1700], [150, 1800], [1000, 1720], [2000, 1500]], 9, A, { ruin: .75 }),
  road('dongcheng', [[1640, -2900], [1420, -1800], [1100, -950], [900, 60], [980, 900], [1000, 1720], [760, 2700]], 8, S, { ruin: .8 }), road('xicheng', [[-200, -760], [-480, -300], [-700, 120], [-760, 900], [-800, 1700], [-300, 2700]], 8, S, { ruin: .8 }),
  road('wenquan', [[-1500, -1500], [-2000, -1720], [-2450, -1760], [-2800, -1840], [-3040, -1700], [-3150, -1540]], 5, S, { ruin: .8 }),
];
