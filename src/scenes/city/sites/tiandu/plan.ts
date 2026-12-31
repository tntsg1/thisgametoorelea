// 天都：西岚帝国的都城，后来是婆罗国的首都，几百万人。坐标 tiandu:（76.56,19.03），米，x 向东、z 向南。规划和分期。
// 写到的：天宫是一块扁平的长方体，墙面陡直，照得出人影，悬在离地十米的空中，只有一道大理石阶梯连着地面，里面裹着一艘货运星舰（697）；从大门进去穿过一排开满花的长廊到宴会厅（698）；
//   五十万人围城五天，巷战打到宫门前，全城起火（832）；北门口有卖糊糊的摊子和旗杆，城外有商人住的旅馆（836）；路修得很差，地图上只有几条干道和一大片一大片的街区（837）；使团从西门进城，西门到皇宫是一条笔直的长街（838）；
//   皇家铸币局改成银行（839），宫里有地牢（841），进城要排队检查，街边的摊子又多起来（841）；城外用铲子挖出来的跑道（850），后来是军用机场（860、876、880）；东门外是内河港口，十几艘运输船一起靠岸，城北是军事基地（864）；统领府（864、879、882）；
//   大学先只有一块牌子（866），后来开课（1034）；皇家印刷厂改名第一印刷厂（871）；学院在天宫一角搭考察站，科研船停在广场上（875、877）；北边临河的村子闹疫病，联盟的战地医院把它隔离（876）；天宫提前砸下来，台阶先碎，广场陷下去一人深，四周的房子塌了一圈，灰一直漫到城墙（880）；空军来炸，只炸塌了些旧房子（899）；大学在动乱里没有被烧（1034）。
// 推测：城的大小、城墙的走法、每一样东西的方位、南门、街怎么拐、房子的样子。城放在河湾里：东门出去三百多米就是码头，北郊夹在城墙和河之间。
import { clamp, smooth } from '../../../../shared/noise.ts';
import { Field, Path, inside, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { Course, levee } from '../../course.ts';
import { RIVERS, dem } from './dem.ts';

export const SITE = 'tiandu:';
/** 围城、城破、换了旗、新衙门盖好、挖跑道、机场扩建、学院的船来、大学挂牌、村子隔离、天宫砸下来、清出路来、挨炸、大学盖好 */
export const T = { siege: 830, fall: 832, coup: 839, open: 841, seat: 846, strip: 850, air: 860, ship: 864, sign: 866, sick: 876, crash: 880, clear: 884, bomb: 899, uni: 905 } as const;
export const BOX: [number, number, number, number] = [-400, -9200, 9200, 3500];
/** 天宫的正中，也是城的中心 */ export const HUB: P = [4150, -650];
const at = (dx: number, dz: number): P => [HUB[0] + dx, HUB[1] + dz];

// ───────── 城墙 ─────────
/** 三层长方形城墙的半宽、半深（以天宫正中为准，设计图的尺寸，推测） */
export const OUTER = [2960, 2300] as const, MIDDLE = [2000, 1500] as const, INNER = [1000, 780] as const;
/** 棋盘式次街离天宫正中的偏移：南北向的几条、东西向的几条 */ export const GRID_X = [-2500, -1540, -500, 500, 1540, 2500] as const, GRID_Z = [-2050, -1120, -420, 420, 1120, 2050] as const;
/** 外墙，顺时针，从北门起；北门两边各是一段的起讫 */
export const WALL: P[] = ([[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as P[]).map(([s, t]) => at(s * OUTER[0], t * OUTER[1]));
/** 四座门：编号、位置、门洞朝外的方向（弧度，0 朝东，顺时针往南） */
export const GATES = [{ id: 'n', p: at(0, -OUTER[1]), g: -Math.PI / 2 }, { id: 'e', p: at(OUTER[0], 0), g: 0 }, { id: 's', p: at(0, OUTER[1]), g: Math.PI / 2 }, { id: 'w', p: at(-OUTER[0], 0), g: Math.PI }] as const;
export const gateOf = (id: 'n' | 'e' | 's' | 'w'): (typeof GATES)[number] => GATES.find(q => q.id === id)!;
/** 到长方形（半宽 a、半深 b）边线的距离，里面为负 */
export const boxD = (x: number, z: number, [a, b]: readonly [number, number]): number => { const u = Math.abs(x - HUB[0]) - a, v = Math.abs(z - HUB[1]) - b; return Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)); };
/** 离里面两道城墙中线多远 */ export const innerD = (x: number, z: number): number => Math.min(Math.abs(boxD(x, z, INNER)), Math.abs(boxD(x, z, MIDDLE)));
/** 在西门长街两边时，离街中线多远；别处很大 */ export const westD = (x: number, z: number): number => x > HUB[0] - OUTER[0] && x < HUB[0] - 250 ? Math.abs(z - HUB[1]) : 1e4;
let wall: Field | undefined;
/** 到城墙的距离，城里为负 */ export const wallAt = (x: number, z: number): number => (wall ??= new Field(BOX[0] - 300, BOX[1] - 300, BOX[2] + 300, BOX[3] + 300, 40, (a, b) => sdPoly(WALL, a, b))).at(x, z);
export const hubD = (x: number, z: number): number => Math.hypot(x - HUB[0], z - HUB[1]);

// ───────── 河 ─────────
const course = new Course(RIVERS, 900); export const riverAt = (x: number, z: number) => course.at(x, z), riverD = (x: number, z: number): number => course.d(x, z);
/** 绕过城北和城东的那条支流（窄的），和北边的永流河 */ export const BRANCH = RIVERS.find(r => r[3] < 100)!, MAIN = RIVERS.find(r => r[3] > 100)!;

// ───────── 单独画的地方 ─────────
export interface Lot { id: string; x: number; z: number; /** 局部 s 轴的朝向 */ r: number; a: number; b: number; p: P[]; /** 整平时外面的缓坡 */ soft: number }
const lot = (id: string, x: number, z: number, a: number, b: number, r = 0, soft = 60): Lot => ({ id, x, z, r, a, b, soft, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([s, t]) => [x + s * Math.cos(r) - t * Math.sin(r), z + s * Math.sin(r) + t * Math.cos(r)]) });
/** 天宫的半深、半宽、底面、里面的地面、墙顶。底面离广场十米出头（697、879） */ export const SKY = { A: 84, B: 126, Y0: 10.6, YD: 14, YT: 35 } as const;
/** 广场往西多留一截，放台阶 */ export const PLAZA = { w: 262, e: 176, n: 206, s: 206 } as const;
export const LOTS: Lot[] = [
  lot('plaza', HUB[0] - (PLAZA.w - PLAZA.e) / 2, HUB[1], (PLAZA.w + PLAZA.e) / 2, PLAZA.n, 0, 90),
  lot('seat', 4800, -1210, 96, 84, .06), lot('bank', 3420, -758, 46, 36, .02), lot('press', 3080, 210, 66, 48, .08), lot('board', 4770, -20, 40, 34, -.05), lot('jail', 3430, -1330, 52, 46, .1), lot('guest', 3470, 40, 60, 46, .04),
  lot('uni', 4840, 1180, 168, 138, .1), lot('bazaar', 5560, -760, 96, 52, .03), lot('shrine', 2700, -1500, 44, 44, .3),
  lot('base', 4960, -4330, 400, 250, .05, 80), lot('air', 2160, -4760, 960, 300, -.05, 160), lot('medic', 3700, -4220, 92, 66, -.04), lot('inn', 3880, -3790, 40, 30, .02, 30),
  lot('village', 4250, -8380, 190, 120, .44, 40),
];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
/** 码头区：东门外的河岸 */ export const PORT: P[] = [[7170, -700], [7500, -700], [7470, -560], [7400, -430], [7345, -150], [7326, 60], [7343, 250], [7400, 520], [7540, 790], [7300, 800], [7170, 420], [7165, -200]];
const ALL: [string, P[]][] = [...LOTS.map((q): [string, P[]] => [q.id, q.p]), ['port', PORT]], BB = ALL.map(([, q]) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of q) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; });
/** 落在哪块单独画的地里（外扩 m 米） */
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (let i = 0; i < ALL.length; i++) { const b = BB[i]; if (x < b[0] - m || x > b[2] + m || z < b[1] - m || z > b[3] + m) continue; if (sdPoly(ALL[i][1], x, z) < m) return ALL[i][0]; } return undefined; };

// ───────── 街 ─────────
const A = RoadCls.Art, S = RoadCls.St, L = RoadCls.Lane, D = RoadCls.Dirt, TAU = Math.PI * 2;
/** 西门到天宫的长街（838）：笔直，约两公里七 */ export const WEST: P[] = [gateOf('w').p, [HUB[0] - PLAZA.w, -650]];
/** 北门进城的路（697） */ export const NORTH: P[] = [gateOf('n').p, [HUB[0], HUB[1] - PLAZA.n]];
export const EAST: P[] = [[HUB[0] + PLAZA.e, -650], gateOf('e').p];
export const SOUTH: P[] = [[HUB[0], HUB[1] + PLAZA.s], gateOf('s').p];
const OUT_N: P[] = [gateOf('n').p, [4150, -3300], [4100, -3900], [4180, -4300], [4270, -4900], [4300, -5420]], OVER: P[] = [[4320, -5660], [4390, -6300], [4330, -7100], [4240, -7800], [4210, -8260]], OUT_W: P[] = [gateOf('w').p, [600, -630], [-60, -640], [-1200, -700]], OUT_S: P[] = [gateOf('s').p, [4060, 2200], [3900, 2800], [3780, 3300], [3700, 4100]], OUT_E: P[] = [gateOf('e').p, [7230, -600], [7370, -560]];
const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const spot = (R: number, a: number): P => { const k = R * (1 + .06 * Math.sin(a * 3 + 1) + .035 * Math.sin(a * 7 + 2) + .02 * Math.sin(a * 13)); return at(Math.cos(a) * k, Math.sin(a) * k * .985); };
/** 中墙里侧的一圈长方形大街 */ const RING: readonly [number, number] = [MIDDLE[0] - 60, MIDDLE[1] - 60];
const along = (pts: P[], step = 120): P[] => pts.slice(1).flatMap((b, i) => { const a = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + (i === pts.length - 2 ? 1 : 0) }, (_, j): P => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); });
/** 长方形的四个角段，两头各伸过长街和南北大街一点，才切得开 */
const corners = (id: string, [a, b]: readonly [number, number], hw: number): Line[] => ([[1, -1], [1, 1], [-1, 1], [-1, -1]] as const).map(([p, q], i): Line => ({ id: id + i, pts: along([at(p * a, -q * 24), at(p * a, q * b), at(-p * 24, q * b)]), hw, cls: S, raw: true }));
const gridLines = (k: number): [string, P[]][] => [...GRID_X.map((x, i): [string, P[]] => ['gx' + i, [at(x, -OUTER[1] + k), at(x, OUTER[1] - k)]]), ...GRID_Z.map((z, i): [string, P[]] => ['gz' + i, [at(-OUTER[0] + k, z), at(OUTER[0] - k, z)]])];
export const LINES: Line[] = [
  road('west', WEST, 14, A, { ruin: .18, lamps: true, through: true }), road('north', NORTH, 7, A, { ruin: .2, lamps: true, through: true }), road('east', EAST, 6.5, A, { ruin: .2, lamps: true, through: true }), road('south', SOUTH, 5.5, A, { ruin: .22, lamps: false, through: true }),
  road('ring', along([at(-RING[0], -RING[1]), at(RING[0], -RING[1]), at(RING[0], RING[1]), at(-RING[0], RING[1]), at(-RING[0], -RING[1])]).slice(1), 4.8, S, { closed: true, ruin: .2, lamps: false, through: true }),
  ...gridLines(45).map(([id, pts]) => road(id, along(pts), 3.6, S, { ruin: .22, lamps: false, through: true })),
  road('outN', OUT_N, 5, S, { ruin: .3, lamps: false, through: true }), road('over', OVER, 3.6, D, { lamps: false, through: true }), road('outW', OUT_W, 5, S, { ruin: .3, lamps: false, through: true }), road('outS', OUT_S, 4, S, { ruin: .32, lamps: false, through: true }), road('outE', OUT_E, 6, S, { ruin: .2, lamps: true, through: true }),
  road('base', [[4180, -4300], [4400, -4300], [4570, -4310]], 4.5, D, { lamps: false, through: true }), road('air', [[4180, -4300], [3800, -4420], [3420, -4600], [3110, -4690]], 4, D, { lamps: false, through: true, from: T.strip }), road('quay', [[7110, -590], [7230, -480], [7240, -100], [7236, 260], [7300, 620], [7420, 1200], [7300, 1900]], 4, S, { ruin: .2, lamps: false, through: true }),
];
/** 切街坊的次序：先用两条贯穿城心的路把整片切成四块，环路碰到边才切得开；再切小街和出城的路 */
export const CUTS: Line[] = [
  { id: 'cutWE', pts: [[-1300, -700], ...OUT_W.slice(0, -1).reverse(), ...WEST.slice(1), HUB, ...EAST, [7230, -584], [7460, -560], [8400, -500], [10200, -520]], hw: 7, cls: A, raw: true },
  { id: 'cutNS', pts: [[4190, -10200], ...OVER.slice().reverse(), ...OUT_N.slice().reverse(), ...NORTH.slice(1), HUB, ...SOUTH, ...OUT_S.slice(1)], hw: 6, cls: A, raw: true },
  ...corners('cutO', OUTER, 14), ...corners('cutM', MIDDLE, 32), ...corners('cutI', INNER, 32), ...corners('cutR', RING, 4.8),
  ...gridLines(-24).map(([id, pts]): Line => ({ id: 'c' + id, pts: along(pts), hw: 3.6, cls: S, raw: true })), ...LINES.filter(l => /^(base|air|quay)/.test(l.id ?? '')),
];
const axes = [WEST, NORTH, EAST, SOUTH]; let main: Path | undefined, net: Path | undefined;
/** 离四条大街的中线多远 */ export const mainD = (x: number, z: number): number => (main ??= new Path(axes, 200)).near(x, z)?.d ?? 1e4;
/** 离最近一条手工画的街多远 */ export const streetD = (x: number, z: number): number => (net ??= new Path(LINES.map(l => l.closed ? [...l.pts, l.pts[0]] : l.pts), 90)).near(x, z)?.d ?? 1e4;

// ───────── 地面 ─────────
const LOC = LOTS.map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r), h: dem(q.x, q.z) }));
/** 不含河床的地面：真实地形；单独画的地方整平一点；河边垫高 */
export function plain(x: number, z: number): number {
  let h = dem(x, z) + .35 * wn(x, z, 160, 51) + .12 * wn(x, z, 44, 52);
  for (const q of LOC) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > q.a + q.b + q.soft * 2) continue; const u = dx * q.c + dz * q.s, v = dz * q.c - dx * q.s, d = Math.max(0, Math.abs(u) - q.a, Math.abs(v) - q.b) / q.soft; if (d < 1) h = q.h + (h - q.h) * smooth(0, 1, d); }
  return levee(h, riverAt(x, z), 3.4, 150);
}
const MID: P[] = [[-760, 7640], [-600, 7500], [-460, 7451], [-300, 7471], [60, 7371], [240, 7389], [430, 7434], [630, 7514], [750, 7581], [890, 7647]], midAt = (z: number): number => { for (let i = 0; i + 1 < MID.length; i++) if (z < MID[i + 1][0]) return MID[i][1] + (MID[i + 1][1] - MID[i][1]) * clamp((z - MID[i][0]) / (MID[i + 1][0] - MID[i][0])); return MID[MID.length - 1][1]; };
/** 码头那一段是石砌的岸，只在西岸 */ export const quayAt = (x: number, z: number): number => x > 7100 && x < midAt(z) ? smooth(-760, -640, z) * smooth(800, 640, z) : 0;

// ───────── 分区 ─────────
/** court 内墙里的大宅院；town 瓦顶民房；slum 城墙根和零散的窝棚；edge 城门外的棚户；camp 天王军围城时的帐篷地；field 田 */
export type Ward = 'court' | 'town' | 'slum' | 'edge' | 'field' | 'none';
/** 城外的棚户伸出去多远：城门外沿着大路伸得长 */
const reachOut = (x: number, z: number): number => { let k = 0; for (const g of GATES) k = Math.max(k, 1 - Math.hypot(x - g.p[0], z - g.p[1]) / 1100); return 80 + 560 * clamp(k) ** 1.2; };
/** 城缘往外为正（算上城外的棚户） */ export const outAt = (x: number, z: number): number => { const w = wallAt(x, z); return w < 0 ? w - 60 : w - reachOut(x, z) + 60 * wn(x, z, 260, 53); };
export function ward(x: number, z: number): Ward {
  if (riverD(x, z) < 12) return 'none'; const w = wallAt(x, z); if (w > 0) return w < 16 ? 'none' : outAt(x, z) < 0 ? 'edge' : 'field'; if (w > -13) return 'none';
  const d = hubD(x, z), n = wn(x, z, 420, 54); if (boxD(x, z, INNER) < 0) return 'court'; if (w > -330 - 180 * n || wn(x, z, 620, 55) > .55 && d > 1250) return mainD(x, z) < 70 ? 'town' : 'slum'; return 'town';
}
export const denseAt = (x: number, z: number): number => clamp(1 - smooth(-30, 150, outAt(x, z)));
export const zoneAt = (x: number, z: number, p?: string): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'none' ? Z.Wild : w === 'field' ? Z.Field : Z.OldRes; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'slum' || w === 'edge' ? area > 9e4 ? 1.9 : 1.2 : w === 'town' ? area > 9e4 ? 2.3 : 1.5 : w === 'court' ? 2.4 : undefined; };

// ───────── 城里遭过的灾 ─────────
/** 到天宫砸下来的那块地的边有多远 */ export const slabD = (x: number, z: number): number => Math.hypot(Math.max(0, Math.abs(x - HUB[0]) - SKY.A), Math.max(0, Math.abs(z - HUB[1]) - SKY.B));
/** 天宫砸下来震塌的程度：周围塌了一圈，再往外两条街只掉瓦（880） */ export const quakeAt = (x: number, z: number): number => { const d = slabD(x, z) + 40 * wn(x, z, 130, 56); return clamp(1.15 - Math.max(0, d - 90) / 330); };
/** 城破那几天烧掉的：从北门往天宫一路打过去，北城烧得最重（832） */ export const burntAt = (x: number, z: number): number => { const n = .5 + .5 * wn(x, z, 340, 57), k = z < HUB[1] ? 1 : smooth(500, -700, z - HUB[1]) * .5; return clamp(k * (1 - smooth(140, 760, mainD(x, z))) * 1.05 + k * .42 - .62 * n + .1); };
/** 899 章的炸弹落点：中心和半径。只炸塌了一些旧房子 */
export const BOMBS: [number, number, number][] = Array.from({ length: 16 }, (_, i) => { const a = hash(i, 3) * TAU, r = 900 + 1700 * hash(i, 5), p = spot(r, a); return [p[0], clamp(p[1], HUB[1] - OUTER[1] + 90, HUB[1] + OUTER[1] - 90), 36 + 34 * hash(i, 7)]; });
export const bombAt = (x: number, z: number): number => { let k = 0; for (const [a, b, r] of BOMBS) k = Math.max(k, 1 - Math.hypot(x - a, z - b) / r); return clamp(k * 1.8); };

// ───────── 范围 ─────────
/** 画到哪里为止：城、北郊到永流河边的一条、河港对岸 */
const LAND: P[] = [[560, -650], [700, -2600], [900, -4900], [1300, -5700], [3300, -6100], [3500, -7900], [3650, -8720], [5000, -8500], [5100, -7600], [5000, -6200], [5700, -5200], [6900, -4400], [7900, -3300], [8350, -2300], [8300, -900], [8000, 300], [8250, 1700], [7300, 2350], [5900, 2900], [3800, 3050], [2000, 2500], [880, 1850], [900, 900]];
let land: Field | undefined;
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); if (e <= 6) return 0; const d = (land ??= new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 80, (a, b) => sdPoly(LAND, a, b))).at(x, z) + 70 * wn(x, z, 480, 58) * smooth(0, 300, e); return (1 - smooth(-20, 380, d)) * smooth(6, 90, e); };
export const REGION: P[] = [[BOX[0] + 60, BOX[1] + 60], [BOX[2] - 60, BOX[1] + 60], [BOX[2] - 60, BOX[3] - 60], [BOX[0] + 60, BOX[3] - 60]];
void inside; void L;
