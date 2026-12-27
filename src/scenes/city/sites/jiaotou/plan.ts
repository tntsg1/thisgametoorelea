// 蕉头湾的规划数据。坐标 ll:81.19,16.18，米，x 向东、z 向南，原点在蕉头村西边。只放数据和几何，不画东西。
// 依据（714–715、754、770、947、960）：海湾的岸线近十公里，南北两条地势较高的半岛挡住风浪；永流河的一条支流从这里入海，内河两岸树丛茂密，渔船进去躲风暴，人躲进附近备好的庇护所；
// 湾里地势低的地方是蕉头村；一艘搁浅的旧货船在海滩正中间，改成了旅馆“弃船之乡”；停火以后联盟在北边半岛插了一面旗就走了，帝国的猛虎军在南边半岛上砍树挖壕沟，渔民都跑了，整片海滩只剩旅馆亮着灯；
// 715 章起这里成了走私口岸，货放在村里，交割在旅馆；754 章帝国东部大半的货从这里出；947 章有人在附近看好了建厂的地；960 章做买卖的帮派说不要这里了。
// 推测的：村子多大、街怎么走、码头和货棚在哪儿、船多长、壕沟的走向。房子照这片海岸真实的渔村来：圆形土墙、尖顶茅草，能抗大风。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Path, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { RIVERS, dem } from './dem.ts';

export const SITE = 'll:81.19,16.18', BOX: [number, number, number, number] = [-1500, -1500, 1500, 2000];
/** dig 两军进驻、渔民跑光；deal 走私口岸开张；boom 生意做大；lot 看好的厂址；end 帮派不要了；fall 帝国没了，壕沟废弃 */
export const T = { dig: 711, deal: 715, boom: 754, fall: 839, lot: 947, end: 961 } as const;
/** 归规划管的地：村子和海滩 */
export const HOLD: P[] = [[-330, -640], [-120, -800], [250, -850], [470, -760], [620, -640], [560, -420], [470, -150], [460, 200], [480, 700], [500, 1180], [300, 1330], [60, 1240], [-40, 900], [-210, 560], [-360, 200], [-400, -260]];
/** 街：海边一条，后面一条，几条横的，北头通河边的泊位 */
export const STREETS: { id: string; p: P[]; hw: number }[] = [
  { id: 'sea', p: [[404, -570], [318, -410], [214, -230], [150, -60], [122, 110], [124, 300], [142, 520], [150, 740]], hw: 2.8 },
  { id: 'back', p: [[210, -640], [120, -430], [24, -230], [-36, -30], [-52, 160], [-30, 330]], hw: 2.4 },
  { id: 'n', p: [[404, -570], [210, -640], [20, -600], [-90, -480]], hw: 2.2 }, { id: 'mid', p: [[214, -230], [24, -230], [-150, -260], [-260, -250]], hw: 2.4 },
  { id: 's', p: [[122, 110], [-52, 160], [-190, 130]], hw: 2.2 }, { id: 'ship', p: [[124, 300], [-30, 330], [-120, 420]], hw: 2.4 }, { id: 'river', p: [[210, -640], [262, -800], [330, -940], [392, -1046]], hw: 2 },
];
/** 出村的土路：往西接内地，往南沿海岸到半岛上的兵营 */
export const OUT: P[] = [[-260, -250], [-520, -190], [-900, -120], [-1500, -90]], SOUTH: P[] = [[150, 740], [170, 1120], [60, 1700], [-60, 2600], [120, 3700], [620, 4700], [1360, 5500], [1900, 5960]];
const sp = new Path(STREETS.map(s => s.p), 120), op = new Path([OUT], 200); export const streetD = (x: number, z: number): number => sp.near(x, z)?.d ?? 1e4, outD = (x: number, z: number): number => op.near(x, z)?.d ?? 1e4;
export const LINES: Line[] = [road('out', OUT, 2.8, RoadCls.Dirt, { from: 1, ruin: .1, lamps: false, through: true })];
/** 旅馆：船身中点、船头朝陆地 */ export const SHIP = { x: 196, z: 392, a: Math.PI + .3, L: 92, B: 15 } as const;
/** 河边泊位（中心线 14.6 一段的西南岸） */ export const LANDING: P = [408, -1066];
/** 货场：旅馆西南、街里边的一块空地 */ export const YARD = { x0: 10, z0: 440, x1: 126, z1: 690 } as const;
/** 看好的厂址（947） */ export const LOT: P[] = [[-330, 260], [-170, 210], [-120, 390], [-280, 440]];
/** 北半岛的旗，南半岛的壕沟、兵营和哨位 */ export const FLAG: P = [6380, -3700];
export const TRENCH: P[][] = [[[1180, 6020], [1420, 5960], [1660, 6040], [1900, 5990], [2150, 5880], [2420, 5860], [2680, 5800], [2960, 5860], [3240, 5790], [3520, 5700], [3820, 5660], [4120, 5560]], [[1500, 6190], [1800, 6210], [2120, 6110], [2440, 6090], [2760, 6070], [3080, 6060], [3380, 5980], [3700, 5930]]];
export const CAMP: P = [2340, 6290];

export interface House { x: number; z: number; g: number; R: number; round: boolean; b: number; seed: number; k: number }
/** 沿街两边的圆茅屋和长屋，门朝街 */
export const HOUSES: House[] = (() => {
  const o: House[] = [], r = rng(714), hit = (x: number, z: number, a: number): boolean => o.some(q => Math.hypot(q.x - x, q.z - z) < q.R + a + 2.6) || Math.hypot(x - SHIP.x, z - SHIP.z) < 62 || sdPoly(HOLD, x, z) > -34 || shape(x, z) < 2.35 || (x > YARD.x0 - 8 && x < YARD.x1 && z > YARD.z0 - 8 && z < YARD.z1 + 8);
  for (const s of STREETS) { if (s.id === 'river') continue; for (let i = 0; i + 1 < s.p.length; i++) { const [a, b] = [s.p[i], s.p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (const e of [-1, 1]) for (const row of [0, 1]) { let v = 6 + r() * 6; while (v < L - 5) { const round = r() < .62, R = round ? 2.7 + r() * 1.1 : 3.6 + r() * 1.8, d = s.hw + 5 + R + row * 14 + r() * 3.4, x = a[0] + u[0] * v - u[1] * e * d, z = a[1] + u[1] * v + u[0] * e * d; v += R * 2 + 4.5 + r() * 8; if (r() < (row ? .72 : .4) || streetD(x, z) < s.hw + R + 1.4 || hit(x, z, R)) continue; o.push({ x, z, g: Math.atan2(u[1], u[0]) + (e > 0 ? 0 : Math.PI) + (r() - .5) * .3, R, round, b: 2.3 + r() * .7, seed: 714 + o.length * 7, k: r() }); } } } }
  return o;
})();

// ───────── 地面 ─────────
/** 河在这里多远：正数是岸上 */
export const riverD = (x: number, z: number): number => { const q = RIVERS[0]; let d = 1e9; for (let i = 0; i + 7 < q.length; i += 4) { const ax = q[i], az = q[i + 1], bx = q[i + 4], bz = q[i + 5], l = (bx - ax) ** 2 + (bz - az) ** 2, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l); d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) - q[i + 3]); } return d; };
export function shape(x: number, z: number): number { const real = dem(x, z), n = noise2(x / 34, z / 34, 715); /* 沙丘：高潮线后面一道矮沙脊 */ const dune = .55 * smooth(1.7, 2.7, real) * smooth(4, 3, real) * (.5 + n); return real + (real > .3 ? dune + .12 * n : 0); }
export const weightAt = (x: number, z: number): number => 1 - smooth(-64, 34, sdPoly(HOLD, x, z) + 24 * wn(x, z, 130, 716));
export { clamp, dem, mix, noise2, sdPoly, wn };
