// 西帆港：婆罗行省西海岸最大的租借港，一百多万人。坐标 ll:72.84,18.95，米，x 向东、z 向南。规划和分期。
// 写到的：位置像孟买（770）；军团在西海岸挑了很久才选中这里（826）；刚建好的混凝土码头，后面是黄土地上密密麻麻的窝棚（715）；码头前是不宽的泥巴路（716）；四五米宽的砖石街两边是一排排红砖洋房，集市上能租带棚子的货摊（759）；
//   钢铁厂、水泥厂（776、818），棉纺厂、制糖厂（822）；一条条码头的泊位塞得满满当当，没有电气化的装卸设备（815）；大理石建筑和豪华路灯（819）；市政厅、银行、邮局（818）；港口区一万人上下，和别的城区之间有几条街相连，夜莺街是其中一个出口（822）；仓库起火、路障、城破（822–824）；
//   380 毫米舰炮把港口区轰成废墟（825）；窝棚又长出来（843），城北有哨卡（844），花岗岩监狱没挨炮火（845），法院（846）；三十支万人队登陆（849），机场和近百架战斗机，港口北边的车站和铁路挨炸（851、852），后来修好（877）；市政厅和法院归还给当地人（955）。
// 推测：每样东西在半岛上的位置、街网、码头的根数、房子哪一年盖起来。码头朝东，因为孟买半岛的东侧才有遮挡、水又深。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Field, inside, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:72.84,18.95';
/** 码头建好、总督上任、砖石街、工厂、大理石楼、仓库起火、炮击、重新开港、南方军团增兵、窝棚重建、空袭、铁路修好 */
export const T = { quay: 715, govern: 716, brick: 736, works: 776, marble: 800, fire: 822, shell: 825, reopen: 834, army: 841, regrow: 843, raid: 851, mend: 877, home: 955 } as const;
export const BOX: [number, number, number, number] = [-6700, -8200, 3600, 7700];
/** 码头前沿的地坪 */ export const YQ = 4;

// ───────── 港口的坐标：s 沿码头前沿往北，t 往海里，原点在前沿正中 ─────────
export const PORT = { x: 881, z: 1480, g: -1.3399 } as const; const CG = Math.cos(PORT.g), SG = Math.sin(PORT.g);
export const pw = (s: number, t: number): P => [PORT.x + s * CG - t * SG, PORT.z + s * SG + t * CG];
export const ps = (x: number, z: number): P => { const u = x - PORT.x, v = z - PORT.z; return [u * CG + v * SG, v * CG - u * SG]; };
/** 港口坐标里的一块矩形 */ export const pr = (s0: number, t0: number, s1: number, t1: number): P[] => [pw(s0, t0), pw(s1, t0), pw(s1, t1), pw(s0, t1)];
/** 码头前沿的半长、港口区往内陆的深度 */ export const HS = 1500, DEEP = 1060;

// ───────── 海岸 ─────────
/** 真实岸线（孟买半岛），东侧中间一段填平、拉直成码头前沿 */
export const COAST: P[] = [[-2338, -14000], [-2338, -10900], [-2300, -10603], [-2222, -10500], [-1500, -10080], [-1258, -9800], [-1171, -9400], [-1258, -8500], [-1351, -8300], [-1600, -8142], [-2200, -8251], [-2486, -8000], [-2647, -7600], [-2766, -6800], [-3028, -6400], [-3134, -5000], [-3103, -4500], [-2968, -4000], [-3514, -3400], [-3900, -3135], [-4124, -2600], [-4529, -2000], [-5568, -900], [-5678, -600], [-5823, 800], [-5845, 2100], [-5730, 2300], [-5300, 2692], [-5000, 2655], [-4500, 2256], [-4129, 1800], [-3949, 1300], [-3600, 923], [-2900, 1124], [-2600, 1410], [-2241, 1600], [-2202, 1700], [-2318, 2000], [-2400, 2587], [-2682, 2800], [-2761, 3000], [-2600, 3232], [-2261, 3400], [-2300, 3469], [-2571, 3600], [-2788, 3900], [-2900, 3952], [-3400, 4004], [-3800, 3895], [-4000, 3990], [-4069, 4100], [-4038, 5600], [-3858, 7000], [-3700, 7164], [-3400, 7265], [-3272, 6800], [-3200, 6743], [-2800, 6797], [-2500, 6627], [-2438, 6200], [-2453, 5400], [-2400, 5295], [-2200, 5209], [-1800, 5239], [-1549, 4800], [-1400, 4699], [-900, 4742], [-700, 4688], [-549, 4500], [-451, 3700], [-300, 3609], [200, 3584], [400, 3330], pw(-HS - 60, 0), pw(HS + 60, 0), [1262, -330], [1268, -700], [1355, -1200], [1290, -1900], [1319, -2000], [1696, -2300], [1800, -2828], [2300, -2956], [2485, -3200], [2437, -3800], [2152, -4200], [2406, -4600], [2403, -5300], [2562, -5600], [3200, -5682], [3400, -6126], [3600, -6012], [3800, -5705], [4000, -5984], [4200, -6063], [4314, -5900], [4345, -5400], [4805, -4800], [5335, -4600], [5800, -4166], [9000, -4127], [9000, -14000]];
let coast: Field | undefined;
/** 离水边多远，岸上为正 */
export const dry = (x: number, z: number): number => { const v = (coast ??= new Field(BOX[0] - 500, BOX[1] - 500, BOX[2] + 500, BOX[3] + 500, 40, (a, b) => -sdPoly(COAST, a, b))).at(x, z), [s] = ps(x, z), o = smooth(0, 300, Math.max(Math.abs(s) - HS - 40, x < -400 ? 900 : 0)); return v + o * (26 * wn(x, z, 420, 71) + 9 * wn(x, z, 120, 72)); };

// ───────── 一块一块单独做的地方 ─────────
export const box = (x: number, z: number, a: number, b: number, r = 0): P[] => ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * Math.cos(r) - v * Math.sin(r), z + u * Math.sin(r) + v * Math.cos(r)]);
export const STEEL = { x: 900, z: -2900, a: 640, b: 400, r: -.12 }, CEMENT = { x: 1660, z: -3760, a: 330, b: 220, r: -.12 }, COTTON = { x: -520, z: -1500, a: 230, b: 150, r: .06 }, SUGAR = { x: 900, z: -4480, a: 230, b: 160, r: -.1 }, STATION = { x: 640, z: -1050, a: 300, b: 86, r: -1.44 }, AIR = { x: -1180, z: -6650, a: 1050, b: 270, r: -.16 }, FORT = { x: -3240, z: 5560, a: 330, b: 300, r: .06 }, GATE = { x: -140, z: -5230, a: 78, b: 70, r: .05 }, FISH = { x: -3180, z: 1010, a: 330, b: 110, r: .28 };
/** 港口区里：[编号, s0, t0, s1, t1] */
export const INNER: [string, number, number, number, number][] = [['depots', -1560, -196, 1560, -26], ['stores', 760, -436, 1500, -204], ['market', -420, -326, -112, -204], ['office', -104, -326, 64, -204], ['square', -176, -1052, 176, -566], ['court', 260, -802, 420, -686], ['prison', 1130, -1052, 1420, -806], ['church', -1330, -1052, -1190, -926], ['hotel', -700, -556, -540, -446]];
export const LOTS: [string, P[]][] = [['front', pr(-HS - 60, -26, HS + 60, 700)], ...INNER.map(([id, a, b, c, d]): [string, P[]] => [id, pr(a, b, c, d)]), ...Object.entries({ steel: STEEL, cement: CEMENT, cotton: COTTON, sugar: SUGAR, station: STATION, air: AIR, fort: FORT, gate: GATE, fish: FISH }).map(([id, q]): [string, P[]] => [id, box(q.x, q.z, q.a, q.b, q.r)])];
export const lot = (id: string): P[] => LOTS.find(q => q[0] === id)![1];
const BB = LOTS.map(([, q]) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of q) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; });
/** 落在哪块单独画的地里（外扩 m 米） */
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (let i = 0; i < LOTS.length; i++) { const b = BB[i]; if (x < b[0] - m || x > b[2] + m || z < b[1] - m || z > b[3] + m) continue; if (sdPoly(LOTS[i][1], x, z) < m) return LOTS[i][0]; } return undefined; };

// ───────── 城的范围和分区 ─────────
/** 往内陆走到港口区边界还有多远，边界里面为负 */
export const portAt = (x: number, z: number): number => { const [s, t] = ps(x, z); return Math.max(Math.abs(s) - 1566, -DEEP - t, t); };
/** 城缘往外为正：北边到哨卡，南边到海角的脖子，西边那道山脊只有零星宅子 */
export const outAt = (x: number, z: number): number => { const n = 260 * wn(x, z, 900, 23) + 150 * wn(x, z, 330, 24); return Math.max(-4550 - z, z - 4250, -4350 - x + .32 * Math.max(0, -z - 400)) + n; };
/** 房子随年份往外长：715 章只有靠近码头和老城的一半 */
export const lateAt = (x: number, z: number): number => { const d = Math.min(Math.max(0, portAt(x, z)), Math.hypot(x + 1500, z - 2500) - 700); return d < 900 + 300 * wn(x, z, 500, 25) ? 0 : d < 2300 + 500 * wn(x, z, 700, 26) ? 728 : 748; };
export type Ward = 'port' | 'old' | 'rows' | 'moss' | 'mill' | 'edge' | 'hill' | 'cape' | 'field' | 'none';
const mills = [STEEL, CEMENT, COTTON, SUGAR];
export function ward(x: number, z: number): Ward {
  if (dry(x, z) < 14) return 'none'; const p = portAt(x, z), o = outAt(x, z), n = wn(x, z, 520, 27); if (p < 0) return 'port'; if (z > 4300) return 'cape'; if (x < -4150 + 200 * n + .3 * Math.max(0, -z - 400) && z > -2300) return 'hill';
  if (o > 330 + 120 * n) return 'field'; if (o > -130 + 140 * n) return 'edge'; if (Math.hypot((x + 1560) / 1.02, z - 2560) < 830 + 170 * n) return 'old';
  if (x > 260 && z < -420 && z > -4700) return 'mill'; let f = 1e9; for (const q of mills) f = Math.min(f, Math.hypot(Math.max(0, Math.abs(x - q.x) - q.a), Math.max(0, Math.abs(z - q.z) - q.b))); return Math.min(p, f) < 330 + 190 * n ? 'rows' : 'moss';
}
/** 暴动和炮击波及的一圈：港口区外面几百米（822、825） */
export const burntAt = (x: number, z: number): number => clamp((1 - smooth(120, 620, portAt(x, z) + 160 * wn(x, z, 260, 28))) + .25 * wn(x, z, 120, 29));
export const denseAt = (x: number, z: number): number => { const w = ward(x, z); return w === 'hill' ? .35 : w === 'cape' ? .2 : 1 - smooth(-80, 420, outAt(x, z)); };
export const zoneAt = (x: number, z: number, p: string | undefined): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'none' || w === 'cape' ? Z.Wild : w === 'field' ? Z.Field : w === 'mill' ? Z.Industry : w === 'hill' ? Z.Village : Z.OldRes; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'moss' || w === 'edge' ? area > 9e4 ? 2 : 1.3 : w === 'rows' ? 2.6 : w === 'old' ? 2.2 : undefined; };

// ───────── 街道 ─────────
const A = RoadCls.Art, S = RoadCls.St, L = RoadCls.Lane, D = RoadCls.Dirt;
/** 港口区的直街：横街（往海边去）的 s，和长街（平行于码头）的 t。main 是宽的石板大街 */
export const CROSS: { s: number; hw: number; main?: boolean; t0?: number; name?: string }[] = [-1440, -1337, -1180, -1080, -972, -868, -770, -706, -534, -426, -308, -182, -108, 0, 68, 182, 254, 426, 530, 640, 752, 870, 990, 1122, 1428, 1500].map(s => s === 0 ? { s, hw: 6, main: true, t0: -560 } : { s, hw: 2.3, main: false, t0: -200 });
/** 夜莺街：横街里最靠近教堂的一条，往内陆开出口（822） */ export const NIGHT = -1080, GATES = [-1080, -426, 0, 530, 990];
export const LONG: { t: number; hw: number; main?: boolean }[] = [{ t: -200, hw: 3.4 }, { t: -331, hw: 2.3 }, { t: -441, hw: 2.3 }, { t: -561, hw: 6, main: true }, { t: -681, hw: 2.3 }, { t: -807, hw: 2.3 }, { t: -921, hw: 2.3 }];
/** 三条贯通的干道：A 沿港口区背后往北出城，B、C 是港口区南北两头的横路 */
export const MAIN_N: P[] = [pw(-1575, -1072), pw(-600, -1072), pw(600, -1072), pw(1575, -1072), [90, -900], [40, -1900], [-60, -3100], [-110, -4300], [-140, -5230], [-200, -6000], [240, -7000], [420, -8200]];
const SOUTH: P[] = [pw(-1575, -1072), [-760, 3450], [-1250, 4080], [-2050, 4560], [-2760, 4900], [-3240, 5150]];
export const LINES: Line[] = [
  road('bei', MAIN_N, 6.5, A, { ruin: .12, through: true }), road('nan', SOUTH, 5, S, { ruin: .13, through: true }), road('jiao', [[-3240, 5900], [-3340, 6300], [-3480, 6900]], 3, D),
  road('gangN', [pw(1575, -30), pw(1575, -560), pw(1575, -1072), [-560, -520], [-1500, -640], [-2600, -560], [-3500, -760], [-4500, -700], [-5300, -260]], 5, S, { ruin: .13, through: true }),
  road('gangS', [pw(-1575, -30), pw(-1575, -560), pw(-1575, -1072), [-1000, 2700], [-1600, 2560], [-2250, 2420]], 5, S, { ruin: .13, through: true }),
  road('changqu', [[200, -520], [330, -1500], [240, -2300], [180, -2960], [300, -3560], [420, -4100], [560, -4760]], 5, S, { ruin: .14, through: true, from: T.brick }), road('shuini', [[300, -3560], [900, -3480], [1300, -3560]], 4.5, S, { ruin: .14, through: true, from: T.works }),
  road('mu1', [[40, -1900], [-900, -2060], [-1900, -1900], [-2900, -2080], [-3900, -2100]], 3, D), road('mu2', [[-60, -3100], [-1000, -3260], [-2100, -3100], [-3300, -3200]], 3, D), road('mu3', [[-110, -4300], [-1100, -4200], [-2100, -4420], [-2950, -4300]], 2.8, D),
  road('mu4', [[-1500, -640], [-1380, 300], [-1250, 1100], [-1440, 1800], [-1600, 2560], [-1500, 3300], [-1250, 4080]], 3, D), road('mu5', [[-2600, -560], [-2700, 200], [-2620, 900]], 3, D), road('mu6', [[-1900, -1900], [-1780, -3160], [-1900, -4380], [-1700, -5300]], 2.8, D), road('mu7', [[-3500, -760], [-3560, 100], [-3420, 800]], 2.8, D),
  road('mu8', [pw(-426, -1072), [-700, 1500], [-1300, 1340]], 3, D), road('mu9', [pw(530, -1072), [-600, 340], [-1370, 420]], 3, D), road('jichang', [[-200, -6000], [-420, -6260]], 4, S, { from: T.army, ruin: .1, through: true }), road('shan', [[-5300, -260], [-5240, 700], [-5100, 1500], [-5250, 2200]], 3, D), road('shan2', [[-4500, -700], [-4620, 300], [-4480, 1200]], 2.6, D),
];
/** 铁路（776 起）：码头货仓后面 → 车站 → 钢铁厂旁 → 出城往北 */
export const RAIL: P[] = [pw(-1380, -120), pw(0, -120), pw(1380, -120), [1080, -330], [745, -540], [604, -742], [684, -1357], [610, -1760], [215, -2350], [130, -2960], [80, -3700], [40, -4600], [60, -5400], [230, -6300], [560, -7200], [760, -8200]];
/** 离铁路中线多远 */ export const railD = (x: number, z: number): number => { let d = 1e9; for (let i = 2; i + 1 < RAIL.length; i++) { const [a, b] = RAIL[i], u = RAIL[i + 1][0] - a, v = RAIL[i + 1][1] - b, k = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a - u * k, z - b - v * k)); } return d; };
/** 切街坊的次序：先用贯通的干道切成大块，再切港口区里的直街 */
export const CUTS: Line[] = (() => {
  const raw = (id: string, pts: P[], hw: number): Line => ({ id, pts, hw, cls: S, raw: true }), l = (id: string): P[] => LINES.find(q => q.id === id)!.pts;
  return [raw('cA', [[1500, 9000], [-3300, 7900], [-3240, 5150], ...l('nan').slice().reverse(), ...l('bei'), [430, -9500]], 5), raw('cB', [[4600, 200], pw(1575, 200), ...l('gangN'), [-7600, 100]], 4), raw('cC', [[4600, 3400], pw(-1575, 200), ...l('gangS'), [-7600, 2500]], 4), raw('cQ', [pw(-1700, -26), pw(1700, -26)], .5),
    ...CROSS.map((c, i) => raw('cc' + i, [pw(c.s, -10), pw(c.s, -1090)], c.hw + 1)), ...LONG.map((c, i) => raw('cl' + i, [pw(-1595, c.t), pw(1595, c.t)], c.hw + 1)), ...([['mu1', [-7600, -2100]], ['mu2', [-7600, -3200]], ['mu3', [-7600, -4300]], ['mu6', [-1650, -9000]], ['changqu', [760, -9000]], ['shuini', [4600, -3560]], ['mu4'], ['mu5', [-2560, 2900]], ['mu7', [-3380, 2900]], ['mu8'], ['mu9'], ['shan', [-5300, 3200]], ['shan2', [-4420, 3200]]] as [string, P?][]).map(([id, end]) => { const q = LINES.find(k => k.id === id)!; return { ...q, pts: end ? [...l(id), end] : l(id) }; })];
})();

// ───────── 地面 ─────────
export const plain = (x: number, z: number): number => {
  const [s, t] = ps(x, z), d = dry(x, z), port = 1 - smooth(0, 260, Math.max(Math.abs(s) - 1590, -1080 - t)), real = Math.max(1.4 + .012 * Math.min(d, 200), dem(x, z)), flat = YQ + Math.max(0, -t - 230) * .0028; let h = mix(real, flat, port);
  for (const q of [STEEL, CEMENT, AIR, SUGAR, COTTON, STATION]) { const c = Math.cos(q.r), k = Math.sin(q.r), u = (x - q.x) * c + (z - q.z) * k, v = (z - q.z) * c - (x - q.x) * k, e = smooth(170, 0, Math.max(Math.abs(u) - q.a, Math.abs(v) - q.b)); if (e > 0) h = mix(h, q === AIR ? 7 : q === STATION ? 5 : 6, e); }
  return h;
};
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 640, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 31)) * smooth(-1700, -800, dry(x, z)) /* 离岸一公里多就交还给外面的海底，海上看不出方形的边 */; };
export { clamp, dem, inside, mix, sdPoly, smooth, wn };
