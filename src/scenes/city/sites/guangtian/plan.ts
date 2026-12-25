// 广田市的总体布局（601–）。坐标 ll:107.585,23.295，米，x 向东、z 向南。
// 书里写到的：战前常住人口超过八百万的大城，两百年后只剩锈路牌还记得名字；四周是“天国”，城里没有长菌；火炬教会的骑士团和擅长设陷阱的“瘸腿”氏族占着这里；
// 军团第 37 万人队先用坦克切断所有出城的路，再从十几个方向往里打了三天，最后把人困在一栋废弃的百货大楼里，附近的体育馆里关着俘虏（796）；残部后来撤去罗松山（801）。
// 离海北市约一百公里，在它的西北边（796）。城的形状、街道、江和各处方位都是推测：放在真实的江边盆地里，江从西北流到东南，把城分成两半（Jev .64）。
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { Course, levee } from '../../course.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { RIVERS, dem } from './dem.ts';

export const SITE = 'll:107.585,23.295', BOX: [number, number, number, number] = [-8600, -7700, 8900, 8900];
/** 菌毯长出来、军团合围、打下来、军团开走、菌毯清完后长草 */
export const T = { veil: 601, siege: 794, taken: 797, gone: 803, green: 830 } as const;

// ───────── 外缘 ─────────
export const OUT: P[] = curve([[-6200, -1500], [-5400, -2900], [-4500, -4350], [-3000, -5050], [-1300, -5300], [500, -4900], [1900, -5350], [3300, -4600], [3700, -3300], [4700, -2100], [5500, -900], [6600, -300], [7200, 900], [6900, 2400], [6000, 3400], [6300, 4800], [5500, 6100], [4300, 7000], [2900, 7300], [1400, 6700], [100, 6900], [-1300, 6000], [-2000, 4800], [-3300, 4300], [-4200, 3200], [-5600, 2500], [-6200, 1300], [-5500, 100]], 100, true);
export const LAND: P[] = [[-7900, -2600], [-7000, -4200], [-5400, -5600], [-3200, -6500], [-600, -6700], [2300, -6700], [4600, -5700], [5600, -3700], [7300, -1900], [8000, 300], [8000, 3000], [7500, 5400], [6700, 7300], [4600, 8200], [1400, 8000], [-1300, 7300], [-3000, 5900], [-4700, 4700], [-6700, 3600], [-7700, 1700]];
const land = new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 130, (x, z) => sdPoly(LAND, x, z)), outer = new Field(BOX[0] - 300, BOX[1] - 300, BOX[2] + 300, BOX[3] + 300, 100, (x, z) => sdPoly(OUT, x, z));
export const weightAt = (x: number, z: number) => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e <= 6 ? 0 : (1 - smooth(-60, 560, land.at(x, z) + 150 * wn(x, z, 620, 21))) * smooth(6, 90, e); };
/** 建成区往外为正（米） */
export const outAt = (x: number, z: number) => outer.at(x, z) + 260 * wn(x, z, 1050, 22) + 90 * wn(x, z, 340, 23);

// ───────── 江 ─────────
/** 大江（半宽 170 米）和三条支流，和引擎画的真实河道接上 */
const course = new Course(RIVERS.filter(r => Math.max(...r.filter((_, i) => i % 4 === 3)) > 12), 900); export const riverAt = (x: number, z: number) => course.at(x, z), riverD = (x: number, z: number) => course.d(x, z);

// ───────── 道路 ─────────
const A = RoadCls.Art, S = RoadCls.St, X = RoadCls.Exp, snap = { ruin: .85, hang: 'snap', raw: true } as const;
/** 老城街网的朝向 */ export const TURN = .42;
const fr = (ox: number, oz: number, t: number) => (...p: P[]): P[] => p.map(([u, v]) => [Math.round(ox + u * Math.cos(t) - v * Math.sin(t)), Math.round(oz + u * Math.sin(t) + v * Math.cos(t))]);
export const CORE = fr(600, 1900, TURN), EAST = fr(4150, 900, -.12);
/** 名字是推测 */
export const LINES: Line[] = [
  // 环城高架：过江的两处桥都断了
  road('huan1', [[-280, -420], [-900, 60], [-1450, 900], [-1600, 1900], [-1180, 2900], [-300, 3750], [900, 4300], [2100, 4560], [2860, 4560]], 14, X, snap),
  road('huan2', [[3560, 4400], [4560, 4060], [5260, 3000], [5560, 1800], [5380, 640], [4700, -260], [3500, -900], [2560, -1280]], 14, X, snap),
  road('huan3', [[2060, -1420], [1300, -1520], [640, -1300], [330, -1010]], 14, X, snap),
  road('jianshe', [[-8600, 1000], [-7300, 760], [-6050, 640], [-4800, 1000], [-3300, 1250], [-1900, 1250], ...CORE([-1300, 60], [-500, 0], [350, 0], [1080, -40]), [2300, 2060], [3120, 1660], [3700, 1240], ...EAST([0, 0], [900, 0]), [6200, 560], [7480, 820], [8900, 1250]], 16, A, { ruin: .7, through: true }),
  road('zhongzhou', [[-760, 8700], [-420, 7060], [-260, 5700], [-120, 4300], [120, 3150], ...CORE([0, 480], [0, -300], [0, -900]), [1180, 460], [1150, -260], [1080, -1100], [980, -2500], [900, -3900], [880, -5500], [700, -7600]], 15, A, { ruin: .7, through: true }),
  road('binjiang', [[-6300, -4950], [-5250, -3400], [-4300, -2650], [-3100, -1980], [-2100, -1280], [-1150, -480], [-150, 80], [820, 760], [1500, 1400], [2130, 2400], [2620, 3700], [2720, 5000], [2900, 6050], [3800, 6900], [4650, 7150], [5600, 8700]], 11, A, { ruin: .75, through: true }),
  road('dongan', [[-4300, -4000], [-3000, -3050], [-1900, -2380], [-700, -1560], [420, -960], [1150, -260], [2350, 380], [3000, 1420], [3560, 2500], [3860, 3700], [3900, 5200], [4500, 6100], [5600, 6900]], 11, A, { ruin: .75, through: true }),
  road('dongsan', [[3350, -7500], [3480, -5080], [3300, -3700], [3450, -2300], ...EAST([-300, -2300], [0, -1100], [0, 0], [120, 1200], [380, 2500]), [5000, 4500], [5200, 5700], [4650, 7150]], 12, A, { ruin: .75, through: true }),
  road('beicheng', [[-2950, -5420], [-2600, -4100], [-1500, -3700], [-300, -3350], [900, -3250], [2100, -3150], [3400, -2900], [4500, -2500], [5250, -2350], [6900, -3300]], 11, A, { ruin: .75, through: true }),
  road('xicheng', [[-8300, -2500], [-6900, -700], [-5700, -500], [-4300, -500], [-3000, -240], [-1900, 160], [-900, 700], ...CORE([-700, -500], [0, -560], [560, -620])], 11, A, { ruin: .75, through: true }),
  road('nancheng', [[-6600, 4000], [-5150, 3080], [-3900, 2350], [-2700, 2250], [-1700, 2500], ...CORE([-1400, 1250], [-700, 1100], [0, 1080], [800, 1060], [1500, 900])], 11, A, { ruin: .75, through: true }),
  road('nanjiao', [[-3900, 6300], [-2560, 5100], [-1500, 4350], [-120, 4300], [1200, 5100], [2720, 5000]], 9, S, { ruin: .8 }),
  road('dongjiao', [[5300, 640], [5700, 2100], [5900, 3300], [6500, 4100], [8300, 5100]], 10, A, { ruin: .75, through: true }),
  road('xier', [[-3500, -4300], [-3600, -2300], [-3300, -900], [-3300, 1250], [-3100, 2500], [-2700, 3900], [-2560, 5100]], 9, S, { ruin: .8 }),
  road('wusi', CORE([-900, -1100], [-880, 0], [-860, 1090], [-760, 2100]), 8, S, { ruin: .8 }), road('renmin', CORE([680, -760], [680, 0], [700, 1070], [640, 2100]), 9, S, { ruin: .8 }),
];

// ───────── 手工场地 ─────────
export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number; p: P[] }
const lot = (id: string, x: number, z: number, r: number, a: number, b: number): Lot => ({ id, x, z, r, a, b, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([s, t]) => [x + s * Math.cos(r) - t * Math.sin(r), z + s * Math.sin(r) + t * Math.cos(r)]) });
const [MALL] = CORE([330, 290]), [GYM] = CORE([-560, 420]);
/** 出城的十二个口子：位置、朝城里的方向（弧度，x 向东为 0）。坦克在这里把路切断（796） */
export const GATES: [number, number, number][] = ([[-6560, 640], [-5250, -3400], [-2950, -5420], [880, -5500], [3480, -5080], [5250, -2350], [7480, 820], [6500, 4100], [4650, 7150], [-420, 7060], [-2560, 5100], [-5150, 3080]] as P[]).map(([x, z]) => { // 落到最近的干道上，朝向跟着路，冲着城里
  let b: [number, number, number] = [x, z, 0], m = 1e18; for (const l of LINES) if (l.cls !== RoadCls.Exp) for (let i = 0; i + 1 < l.pts.length; i++) { const p = l.pts[i], q = l.pts[i + 1], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < m) { m = d; const t = Math.atan2(q[1] - p[1], q[0] - p[0]), f = Math.cos(t) * (MALL[0] - x) + Math.sin(t) * (MALL[1] - z) < 0; b = [p[0], p[1], f ? t + Math.PI : t]; } } return b; });
export const LOTS: Lot[] = [lot('mall', MALL[0], MALL[1], TURN, 92, 74), lot('gym', GYM[0], GYM[1], TURN, 126, 104), lot('hq', -7050, -1250, .3, 250, 210), lot('pai', -5960, 640, .14, 46, 34), ...GATES.map(([x, z, r], i) => lot('g' + i, x, z, r, 62, 58))];
export const lotOf = (id: string) => LOTS.find(q => q.id === id)!;
const LOC = LOTS.map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r), y: dem(q.x, q.z), k: q.id[0] === 'g' && q.id !== 'gym' ? .7 : .25, R: q.a + q.b + 160 }));
/** 平整过的地面，江边有堤 */
export function plain(x: number, z: number): number {
  let h = dem(x, z) + noise2(x / 74, z / 74, 41) * .45 + noise2(x / 23, z / 23, 42) * .1; const o = outAt(x, z); if (o < 700) h = mix(h, mix(h, dem(x * .82, z * .82), .4), 1 - smooth(-900, 700, o)); h = levee(h, riverAt(x, z), 4.4, 260);
  for (const q of LOC) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > q.R * 1.5) continue; const d = Math.max(0, Math.abs(dx * q.c + dz * q.s) - q.a, Math.abs(dz * q.c - dx * q.s) - q.b) / 110; if (d < 1) h = mix(mix(Math.max(q.y, h - 3), h, q.k), h, smooth(0, 1, d)); }
  return h;
}

// ───────── 进攻走廊 ─────────
/** 从每个口子弯弯曲曲打到百货大楼，走廊里的楼被火炮犁平（“先炸一遍再推进”，796） */
export const LANES: P[][] = GATES.map(([x, z], i) => { const n = 7, [mx, mz] = MALL, L = Math.hypot(mx - x, mz - z), u = -(mz - z) / L, v = (mx - x) / L; return curve(Array.from({ length: n }, (_, k): P => { const t = k / (n - 1), w = Math.sin(t * Math.PI) * L * .13 * Math.sin(i * 2.4 + t * 4.2); return [x + (mx - x) * t + u * w, z + (mz - z) * t + v * w]; }), 160); });
const lanes = new Path(LANES, 420);
/** 被炮火犁过的程度 0–1：走廊中间最重，离市中心越近越宽 */
export function hitAt(x: number, z: number): number {
  const e = Math.hypot(x - MALL[0], z - MALL[1]), q = lanes.near(x, z), out = 1 - smooth(-260, 40, outAt(x, z)), k = clamp(.62 + .95 * wn(x, z, 640, 54) + .5 * (1 - smooth(900, 2600, e))), w = (80 + 110 * (1 - smooth(800, 5200, e))) * (.55 + .8 * k) + 90 * wn(x, z, 280, 51), a = q ? (1 - smooth(w * .4, w * 1.6, q.d + 60 * wn(x, z, 130, 52))) * (.35 + .65 * k) : 0;
  return clamp(Math.max(a * out, .82 * (1 - smooth(380, 1150, e + 210 * wn(x, z, 380, 53)))));
}

// ───────── 分区 ─────────
/** 市中心的程度：江西岸的老城和江东岸的新城各有一片高楼 */
export const mid = (x: number, z: number) => { const n = 320 * wn(x, z, 700, 70); return Math.max(1 - smooth(420, 2050, Math.hypot(x - 700, z - 1750) + n), .92 * (1 - smooth(300, 1650, Math.hypot(x - 4150, z - 900) + n))); };
export function zoneAt(x: number, z: number, place?: string): Z {
  if (place) return Z.Place; const o = outAt(x, z); if (o > 0) return o < 700 && wn(x, z, 520, 29) > .06 ? Z.Village : Z.Wild; const u = x + 160 * wn(x, z, 820, 24), v = z + 160 * wn(x, z, 820, 25), n = wn(x, z, 760, 30);
  if (v > 5000 && u > 600 || u < -4300 && v < -900 || u > 2300 && v < -3200) return Z.Industry; if (mid(x, z) > .16) return Z.Urban; if (Math.hypot(u - 200, v - 1600) < 2700 && v > -500) return n > .16 ? Z.Estate : Z.OldRes; return n > .34 ? Z.OldRes : n < -.42 ? Z.Unfinished : Z.Estate;
}
export const denseAt = (x: number, z: number) => clamp(smooth(420, -900, outAt(x, z)) * 1.08 + .12 * wn(x, z, 320, 33));
/** 城里没有长菌，两百年里草木从街缝里长回来一些 */
export const wildAt = (x: number, z: number) => clamp(.26 + .34 * smooth(-900, 300, outAt(x, z)) + .24 * wn(x, z, 460, 32) - .1 * mid(x, z));
