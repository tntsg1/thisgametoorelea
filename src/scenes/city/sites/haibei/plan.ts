// 海北市遗址的总体布局（792–1074）。坐标 ll:108.1,22.6，米，x 向东、z 向南。
// 书里写到的：城早就毁了，四周全是“天国”，城里的钢筋混凝土废墟却没有长菌；炎洞氏族占着城中一片废墟垒成堡垒（792）；联盟在城南空地推平地面修跑道（798）；
// 难民营在几公里外（800）；东方军团的万人队驻扎在城边（796、814）；铁路从城边经过，每隔几十公里一座哨站（909）。城的大小、街道和各处的方位都是推测。
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:108.1,22.6', BOX: [number, number, number, number] = [-6600, -5600, 5100, 6800];
/** 空降兵打堡垒、修跑道、难民营、大飞机能降落、难民送走、铁路通车 */
export const T = { drop: 792, taken: 796, pave: 798, camp: 800, run: 804, ship: 814, town: 820, rail: 909 } as const;

// ───────── 外缘 ─────────
/** 建成区外缘：东西约八公里、南北约六公里半。西边顺着旧国道伸出去一条，东北是厂区，南面到旧环路为止，再往南是平地 */
export const OUT: P[] = curve([[-4700, -760], [-3900, -1150], [-3300, -2050], [-2300, -2650], [-1500, -2380], [-760, -3080], [420, -3420], [1450, -2980], [2350, -3240], [3480, -2720], [3900, -1750], [3420, -900], [3560, 60], [4020, 700], [3520, 1560], [2560, 1840], [1980, 2700], [820, 3020], [-300, 2690], [-1280, 2960], [-2420, 2440], [-2900, 1700], [-3650, 1420], [-4020, 460]], 90, true);
export const LAND: P[] = [[-5700, -1900], [-4600, -3400], [-2600, -4300], [-300, -4600], [2400, -4500], [4000, -3700], [4250, -1500], [4250, 1400], [4050, 3000], [3950, 5100], [2600, 5800], [-1500, 5900], [-3500, 4600], [-5000, 2700], [-5700, 700]];
const land = new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 100, (x, z) => sdPoly(LAND, x, z)), outer = new Field(BOX[0] - 600, BOX[1], BOX[2] + 200, BOX[3], 80, (x, z) => sdPoly(OUT, x, z));
export const weightAt = (x: number, z: number) => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e <= 6 ? 0 : (1 - smooth(-60, 560, land.at(x, z) + 150 * wn(x, z, 620, 21))) * smooth(6, 90, e); };
/** 建成区往外为正（米） */
export const outAt = (x: number, z: number) => outer.at(x, z) + 230 * wn(x, z, 950, 22) + 80 * wn(x, z, 320, 23);

// ───────── 手工场地 ─────────
export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number; p: P[] }
const spin = (x: number, z: number, r: number, p: P[]): P[] => p.map(([s, t]) => [x + s * Math.cos(r) - t * Math.sin(r), z + s * Math.sin(r) + t * Math.cos(r)]);
const lot = (id: string, x: number, z: number, r: number, a: number, b: number, p?: P[]): Lot => ({ id, x, z, r, a, b, p: spin(x, z, r, p ?? [[-a, -b], [a, -b], [a, b], [-a, b]]) });
/** 市中心街网的朝向 */
export const TURN = -.14;
/** 堡垒：占下几个旧街坊，西南角顺着大街，东边和北边绕着塌楼走，进退不齐 */
/** 堡垒里各处坐标按这个比例收拢 */
export const FS = .66;
export const FORT: P[] = ([[-330, -210], [-215, -300], [-60, -268], [40, -345], [205, -318], [262, -205], [372, -160], [352, 20], [398, 120], [300, 238], [120, 262], [20, 214], [-150, 268], [-318, 226], [-300, 60], [-362, -60]] as P[]).map(([s, t]) => [s * FS, t * FS]);
export const LOTS: Lot[] = [
  lot('fort', 250, -330, TURN, 420 * FS, 370 * FS, FORT.map(([s, t]) => [s * 1.09, t * 1.09])),
  lot('legion', -3560, -260, .16, 330, 250),
  lot('base', 420, 4210, .07, 1420, 470),
  lot('camp', 2990, 3420, -.24, 330, 235),
  lot('post', 4183, -560, 1.6, 95, 62),
];
export const lotOf = (id: string) => LOTS.find(q => q.id === id)!;
const LOC = LOTS.map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r) }));
/** 场地坐标 */
export const local = (id: string, x: number, z: number): P => { const q = LOC.find(k => k.id === id)!, dx = x - q.x, dz = z - q.z; return [dx * q.c + dz * q.s, dz * q.c - dx * q.s]; };
/** 跑道基地整平后的标高；场地里最高处削下来填最低处 */
let by: number | undefined; const baseY = () => by ??= (() => { let s = 0, n = 0; const q = lotOf('base'); for (let i = -6; i <= 6; i++) for (let j = -2; j <= 2; j++) { const c = Math.cos(q.r), d = Math.sin(q.r), u = i / 6 * q.a, v = j / 2 * q.b; s += dem(q.x + u * c - v * d, q.z + u * d + v * c); n++; } return s / n; })();
const PADS = [{ id: 'base', run: 420, y: baseY }, ...['legion', 'camp', 'post'].map(id => ({ id, run: 160, y: () => dem(lotOf(id).x, lotOf(id).z) }))];
/** 平整过的地面 */
export function plain(x: number, z: number): number {
  let h = dem(x, z) + noise2(x / 74, z / 74, 41) * .5 + noise2(x / 23, z / 23, 42) * .1; const o = outAt(x, z); if (o < 700) { const flat = dem(x * .55, z * .55); h = mix(h, mix(h, flat, .62), 1 - smooth(-900, 700, o)); }
  for (const p of PADS) { const q = lotOf(p.id), [s, t] = local(p.id, x, z), d = Math.max(0, Math.abs(s) - q.a, Math.abs(t) - q.b) / p.run; if (d < 1) h = mix(p.id === 'base' ? p.y() : mix(p.y(), h, .35), h, smooth(0, 1, d)); }
  return h;
}

// ───────── 坑 ─────────
/** 旧战争留下的大弹坑：位置、半径、深。最大的一口在城东，把一整个街坊和环路炸没了 */
export const PITS: [number, number, number, number][] = [[2180, -760, 190, 19], [-1180, -1290, 120, 12], [-640, 1330, 95, 10], [1520, 1110, 82, 9], [-2260, 620, 105, 11], [960, -2050, 88, 9], [3020, 820, 70, 7], [-2700, -1180, 64, 7]];
/** 离坑沿多远（坑里是负数），和这口坑 */
export function pitAt(x: number, z: number): { d: number; k: number; i: number } { let b = 1e9, k = 0, n = 0; PITS.forEach(([a, c, R, D], i) => { const dx = x - a, dz = z - c, l = Math.hypot(dx, dz); if (l > R * 2.4) return; const r = R * (1 + .14 * noise2(dx / l * 1.7 + i * 5, dz / l * 1.7, 61)), d = l - r; if (d < b) { b = d; k = d < 0 ? -D * (1 - (l / r) ** 2) : D * .13 * Math.exp(-d / (R * .28)); n = i; } }); return { d: b, k, i: n }; }
/** 坑底积的雨水 */
export const poolY = (i: number) => { const [a, c, , D] = PITS[i]; return plain(a, c) - D * .72; };

// ───────── 分区 ─────────
/** 市中心的程度：离步行街越近楼越高 */
export const mid = (x: number, z: number) => 1 - smooth(260, 1750, Math.hypot((x - 60) * .86, z + 180) + 300 * wn(x, z, 620, 70));
export type Ward = 'core' | 'old' | 'west' | 'north' | 'works' | 'south' | 'none';
export function ward(x: number, z: number): Ward {
  if (outAt(x, z) > 0) return 'none'; const u = x + 90 * wn(x, z, 640, 24), v = z + 90 * wn(x, z, 640, 25); if (u > 1750 && v < -620) return 'works'; if (u < -1900) return 'west'; if (v < -1560) return 'north'; if (v > 1180) return 'south'; return u > 720 && v > -520 && v < 1180 && u < 2300 ? 'old' : 'core';
}
/** 被推平的程度：城东的大坑和堡垒一带打得最狠，再加几片随机的瓦砾场 */
export const razed = (x: number, z: number) => clamp(.34 + .5 * wn(x, z, 760, 27) + .3 * wn(x, z, 260, 28) + .55 * (1 - smooth(0, 520, pitAt(x, z).d)) + .22 * smooth(1500, 3400, Math.hypot(x, z)) - .30 * mid(x, z));
export function zoneAt(x: number, z: number, place?: string): Z {
  if (place) return Z.Place; const o = outAt(x, z), p = pitAt(x, z).d; if (p < 14 && o > 0) return Z.Wild; if (o > 0) return o < 620 && wn(x, z, 480, 29) > .18 ? Z.Village : Z.Wild;
  switch (ward(x, z)) { case 'works': return Z.Industry; case 'core': return mid(x, z) > .12 ? Z.Urban : Z.OldRes; case 'old': return Z.OldRes; case 'north': return wn(x, z, 700, 30) > .1 ? Z.Unfinished : Z.Estate; case 'west': case 'south': return wn(x, z, 640, 31) > -.05 ? Z.Estate : Z.OldRes; default: return Z.Wild; }
}
export const denseAt = (x: number, z: number) => { const o = outAt(x, z); return clamp(smooth(420, -760, o) * 1.05 + .12 * wn(x, z, 300, 33)); };
/** 城里没有长菌，草木也少：没人清理的废料下面全是碎混凝土 */
export const wildAt = (x: number, z: number) => clamp(.10 + .3 * smooth(-500, 300, outAt(x, z)) + .16 * wn(x, z, 420, 32));

// ───────── 道路 ─────────
const A = RoadCls.Art, S = RoadCls.St;
const fr = (ox: number, oz: number, t: number) => (...p: P[]): P[] => p.map(([u, v]) => [Math.round(ox + u * Math.cos(t) - v * Math.sin(t)), Math.round(oz + u * Math.sin(t) + v * Math.cos(t))]);
export const CORE = fr(0, 0, TURN);
/** 铁路（909 年后）：从北边下来，沿城东外缘往南去海岸 */
export const RAIL: P[] = curve([[3150, -5600], [3700, -4300], [4180, -3000], [4310, -1700], [4170, -500], [4260, 800], [4330, 2200], [4180, 3600], [3950, 5200], [3900, 6800]], 90);
/** 名字是推测 */
export const LINES: Line[] = [
  // 快速路：桥面断成一截一截，城东那一段掉进了弹坑
  road('ring1w', [[-1640, 2260], [-1900, 1300], [-1830, 300], [-1980, -700], [-1700, -1560], [-980, -1900]], 13, RoadCls.Exp, { ruin: .95, hang: 'snap', raw: true }),
  road('ring1n', [[-160, -2060], [800, -2010], [1560, -1610], [1900, -1240]], 13, RoadCls.Exp, { ruin: .95, hang: 'snap', raw: true }),
  road('ring1e', [[2130, -330], [2080, 600], [1640, 1560], [820, 1960], [20, 1990]], 13, RoadCls.Exp, { ruin: .95, hang: 'snap', raw: true }),
  road('dajie', [[-6500, -560], [-5200, -420], [-4300, 160], [-3300, 330], [-2500, 380], ...CORE([-1700, 90], [-800, 70], [0, 70], [900, 70], [1700, 60]), [2600, -240], [3500, -40], [4600, 160], [5050, 240]], 14, A, { ruin: .8 }),
  road('zhonglu', [[-900, -5500], [-760, -4400], [-560, -3300], ...CORE([-200, -2400], [-170, -1500], [-170, -720], [-170, 0], [-170, 800], [-120, 1700]), [60, 2700], [120, 3500]], 13, A, { ruin: .8 }),
  road('beijie', [[-3500, -1500], [-2600, -1300], ...CORE([-1700, -900], [-820, -760], [0, -760], [760, -760], [1500, -900]), [2500, -1500], [3400, -1900]], 10, A, { ruin: .85 }),
  road('dongjie', CORE([660, -2700], [660, -1700], [660, -760], [660, 70], [640, 900], [700, 1700], [900, 2700]), 10, A, { ruin: .85 }),
  road('nanlu', [[-3400, 1300], [-2500, 1260], ...CORE([-1500, 900], [-700, 900], [0, 880], [800, 900], [1600, 1000]), [2700, 1300], [3700, 1050]], 10, A, { ruin: .85 }),
  road('xilu', [[-3000, -2300], [-2900, -1200], [-2760, -200], [-2660, 700], [-2500, 1500], [-2100, 2600]], 9, S, { ruin: .85 }),
  road('chang', [[1900, -3150], [2300, -2300], [2620, -1500], [2900, -500], [2860, 500], [2660, 1500]], 9, S, { ruin: .85 }),
  // 联盟修的路：从基地绕开废城接到海岸公路和难民营
  road('junlu', [[1760, 3790], [2300, 3560], [2700, 3330]], 5, RoadCls.New, { from: T.camp, ruin: 0 }),
  road('haian', [[-960, 3560], [-1500, 3500], [-2600, 3300], [-3300, 2300], [-3900, 1000], [-3760, 0]], 6, RoadCls.New, { from: T.town, ruin: 0 }),
  road('gonglu', [[1790, 4420], [2600, 4700], [3300, 5300], [3500, 6700]], 6, RoadCls.New, { from: T.ship, ruin: 0 }),
];
/** 铁轨、路基和列车由城外系统画（src/scenes/land 的 hy_rail，814 章起，顺着 RAIL 走），这里不再画一遍，只让楼和路避开 */
export const RAILS: Line[] = [];
const railP = new Path([RAIL], 300); export const railAt = (x: number, z: number) => railP.near(x, z)?.d ?? 1e4;
