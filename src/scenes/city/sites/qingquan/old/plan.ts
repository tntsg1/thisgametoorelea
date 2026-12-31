// 清泉市北郊的休闲区，战前的样子：贝特街儿童乐园、布朗农庄、湿地公园和疗养院、花园街站、五环的落地坡道，和把它们连起来的林荫路。只有数据，地形、分区和模型都用它。
// 写到的：儿童乐园有大草坪、很多游乐设施，正中是五层的古典城堡（4）；农庄战前是田园风格的农家乐（36）；疗养院三层，在公园正中（20、47）；花园街站在乐园和农庄之间（267）；五环外没有立体公路网（143）。
// 推测的：园里怎么摆、林荫路和水渠的走线、坡口式的站台、立体车道在五环落到地面的样子。
import { mix, smooth } from '../../../../../shared/noise.ts';
import { BEITE, BROWN, CREEK, PARK } from '../../../plan.ts';
import { EAST } from '../east/plan.ts';
import { bbox, curve, distLine, inside, offsetLine, sdPoly, type Box, type P } from '../../../poly.ts';

export const CASTLE: P = [-60, 3010], NORTH_GATE: P = [-60, 2612], EAST_GATE: P = [226, 3040], SOUTH_GATE: P = [-78, 3326];
/** 花园街站：坡口的中心和走向（+s 往南，往市区），半长、坡口半宽、站台面半宽、深 */
export const STN: P = [2147, 3190], STN_A = 1.7, STN_L = 84, STN_W = 27, STN_B = 13.5, STN_D = 8.6;
const sc = Math.cos(STN_A), ss = Math.sin(STN_A);
export const stn = (x: number, z: number): P => { const u = x - STN[0], v = z - STN[1]; return [u * sc + v * ss, -u * ss + v * sc]; };
/** 坡口挖下去多深。两头收成尖，像一片柳叶 */
export function stnCut(x: number, z: number): number { const [s, t] = stn(x, z), k = 1 - (s / STN_L) ** 2; if (k <= 0) return 0; const w = STN_W * k ** .5; return (STN_D + 3) * smooth(w, w * .76, Math.abs(t)) * smooth(0, .15, k); /* 比画出来的坡面深，地表不会从坑里冒出来 */ }

/** 林荫路：站前到乐园东门、乐园北门到公园、站前到农庄 */
export const GREEN: P[][] = [
  curve([[226, 3040], [420, 3050], [640, 3088], [900, 3112], [1180, 3140], [1500, 3166], [1800, 3180], [2104, 3186]], 14),
  curve([[-60, 2600], [-58, 2500], [30, 2200], [70, 1900], [92, 1500], [60, 1150], [10, 900]], 14),
  curve([[2150, 3096], [2138, 2960], [2122, 2800], [2092, 2640], [2066, 2480], [2058, 2330], [2084, 2200]], 14),
  curve([[1088, 3700], [1100, 3560], [1140, 3340], [1180, 3170]], 12),
];
/** 林荫路两边一共多宽（半宽） */ export const GW = 27;
const strip = (l: P[], w: number): P[] => [...offsetLine(l, w), ...offsetLine(l, -w).reverse()];

// ───────── 五环落地坡道 ─────────
/** 四对车道：在四环叠成一摞，往北一边下降一边展开，到五环边落地掉头。c(u)：u 从 0（四环）到 1（五环） */
const MID = curve([[1090, 8262], [1230, 8250], [1330, 8196], [1384, 8080], [1402, 7900], [1424, 6900], [1424, 5900], [1392, 5000], [1290, 4300], [1150, 3900], [1085, 3716]], 20), cum = MID.reduce<number[]>((o, p, i) => { o.push(i ? o[i - 1] + Math.hypot(p[0] - MID[i - 1][0], p[1] - MID[i - 1][1]) : 0); return o; }, []);
export const FAN_LEN = cum[cum.length - 1], LANES = 8, GAP = 38;
export function fanMid(u: number): [number, number, number, number] { const d = Math.max(0, Math.min(1, u)) * FAN_LEN; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const a = MID[i - 1], b = MID[i], L = cum[i] - cum[i - 1] || 1, k = (d - cum[i - 1]) / L; return [mix(a[0], b[0], k), mix(a[1], b[1], k), (b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
export const spread = (u: number) => GAP * smooth(.3, .97, u), sink = (u: number) => 1 - (.45 * Math.min(1, Math.max(0, (u - .05) / .9)) + .55 * smooth(.05, .95, u));
const FAN: P[] = (() => { const l: P[] = [], r: P[] = []; for (let i = 0; i <= 40; i++) { const u = i / 40, [x, z, dx, dz] = fanMid(u), w = spread(u) * (LANES - 1) / 2 + 34; l.push([x - dz * w, z + dx * w]); r.push([x + dz * w, z - dx * w]); } return [...l, ...r.reverse()]; })();

export interface Zone { id: string; p: P[]; b: Box }
const zone = (id: string, p: P[]): Zone => ({ id, p, b: bbox(p) });
const stnPoly: P[] = ([[-128, -64], [118, -64], [132, -30], [132, 40], [118, 66], [-128, 66]] as P[]).map(([s, t]) => [STN[0] + s * sc - t * ss, STN[1] + s * ss + t * sc]);
export const ZONES: Zone[] = [zone('old_beite', BEITE), zone('old_brown', BROWN), zone('old_park', PARK), zone('old_stn', stnPoly), zone('old_g0', strip(GREEN[0], GW)), zone('old_g1', strip(GREEN[1], GW)), zone('old_g2', strip(GREEN[2], GW)), zone('old_g3', strip(GREEN[3], GW)), zone('old_fan', FAN), ...EAST];
/** 战前的手工场地；m 是外扩的米数 */
export function oldAt(x: number, z: number, m = 0): string | undefined { for (const q of ZONES) { const b = q.b; if (x < b.x0 - m || x > b.x1 + m || z < b.z0 - m || z > b.z1 + m) continue; if (inside(q.p, x, z) || m > 0 && distLine(q.p, x, z, true) < m) return q.id; } return undefined; }

// ───────── 水渠 ─────────
/** 战前是一条人工修的浅水渠，从湖边引水，穿过公园，到五环边进暗渠；战后没人管，两百年里冲成了小溪。走线和后来的小溪一样 */
export const BROOK_END = 3446, brookOn = (z: number) => z < BROOK_END;
export const BROOK: P[] = CREEK.filter(p => p[1] < BROOK_END + 20);
/** 乐园正南的楼要矮，冬至正午影子才不会落到草坪上（太阳高 33.8 度） */
export const sunCap = (x: number, z: number): number => { if (z < 2800 || z > 4600 || x < -1300 || x > 1200) return Infinity; const d = sdPoly(BEITE, x, z); return d > 1000 ? Infinity : Math.max(14, 8 + d * .62); };
