// 赛里克岛的规划。坐标系 ll:97.9,6，米，x 向东、z 向南。
// 写到的（923）：几平方公里的小岛，周围海域没有名字，离百越海峡不到五百海里；南海联盟提前在岛上布了岸基反舰电磁炮。
// 推测：岛在海峡西口外、正对从婆罗海来的航路；一条山脊横贯全岛，南面一条小谷通到湾里。四座炮沿山脊分开，朝西到东北，火控雷达在最高处；营地、电站和码头藏在背风的南谷里；上山一条土路按坡度绕着走。舰队要来是 917 章定的，炮位 918 章起在。
import { mix, smooth } from '../../../../shared/noise.ts';
import { curve, type P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:97.9,6', BOX: [number, number, number, number] = [-1160, -980, 1220, 860], T = { on: 918 } as const;
/** 炮位：位置和炮口朝向（0 朝东，π 朝西，−π/2 朝北） */
export const GUNS: readonly { x: number; z: number; a: number }[] = [{ x: -478, z: 138, a: 3.05 }, { x: -80, z: -340, a: -2.62 }, { x: 330, z: -662, a: -1.95 }, { x: 770, z: -326, a: -.95 }];
/** 火控雷达和射击指挥所，山脊最高处 */ export const CMD: P = [470, -590];
/** 电站：南谷的谷头，挨着山脚 */ export const POWER: P = [330, 66];
/** 直升机坪 */ export const PAD: P = [862, 350];
/** 码头：从滩上往南伸过礁盘，尽头水深五米 */ export const PIER = { x: 610, z: 425, len: 260, w: 2.9 } as const;
/** 营地里清出来的几块，中间留着树遮挡：帐篷、伙房、板房、车场、油料、滩头 [x0, z0, x1, z1] */
export const LOTS: readonly [number, number, number, number][] = [[557, 196, 616, 232], [637, 254, 690, 271], [650, 282, 756, 343], [474, 308, 508, 384], [500, 252, 526, 272], [566, 392, 690, 428]];
const line = (p: P[]): P[] => curve(p, 14);
/** 土路：码头 → 营地 → 谷头 → 鞍部，再沿山脊往两头 */
export const ROADS: P[][] = [
  line([[610, 432], [606, 372], [578, 306], [524, 240], [452, 196], [368, 140], [300, 96], [236, 56], [190, 22], [152, -8], [126, -52], [92, -108], [44, -148], [10, -188], [-14, -240], [-44, -284]]),
  line([[-44, -284], [-86, -244], [-124, -182], [-172, -112], [-222, -60], [-292, 10], [-364, 60], [-430, 104], [-456, 124]]),
  line([[-44, -284], [-8, -344], [56, -406], [104, -444], [188, -514], [248, -562], [300, -606], [322, -640]]),
  line([[300, -606], [396, -606], [472, -548], [560, -462], [632, -412], [704, -364], [752, -338]]),
];
interface Spot { x: number; z: number; r: number; R: number; h: number }
const at = (x: number, z: number, r: number, R: number, h?: number): Spot => ({ x, z, r, R, h: h ?? dem(x, z) });
/** 找平的几块。炮位压低一米多，胸墙才挡得住 */
export const SPOTS: readonly Spot[] = [...GUNS.map(g => at(g.x, g.z, 15, 34, dem(g.x, g.z) - 1.2)), at(...CMD, 17, 36), at(...POWER, 20, 44, 5), at(...PAD, 20, 40, 3.6)];
/** 每条路六米一点，纵坡抹匀 */
const PROF = ROADS.map(p => { const q: number[][] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = 0; k < n; k++) q.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); } q.push([...p[p.length - 1]]); const h = q.map(v => Math.max(2.3, dem(v[0], v[1]))); return q.map((v, i) => { let s = 0, w = 0; for (let k = -8; k < 9; k++) { const e = h[Math.min(h.length - 1, Math.max(0, i + k))], c = 9 - Math.abs(k); s += e * c; w += c; } return [v[0], v[1], s / w]; }); });
const ROAD = PROF.flat();
/** 离路中线多远，和那里路面的海拔 */
export function roadAt(x: number, z: number): [number, number] { let d = 1e12, s = 0, w = 0; for (const q of ROAD) { const e = (x - q[0]) ** 2 + (z - q[1]) ** 2; if (e < d) d = e; if (e < 900) { const k = 1 / (e + 6) ** 2; s += k * q[2]; w += k; } } return [Math.sqrt(d), w ? s / w : 0]; }
export function campD(x: number, z: number): number { let d = 1e9; for (const [a, b, c, e] of LOTS) { const u = Math.max(a - x, x - c), v = Math.max(b - z, z - e); d = Math.min(d, u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v)); } return d; }
/** 清掉树的地方：0 边上，负数在里面 */
export const cleared = (x: number, z: number, rd = roadAt(x, z)[0]): number => { let d = Math.min(rd - 4.2, campD(x, z)); for (const s of SPOTS) d = Math.min(d, Math.hypot(x - s.x, z - s.z) - s.r - 3); return d; };
/** 炮口前面砍出来的射界：一百来米长的扇面，只留矮灌丛。负数在里面 */
export function fan(x: number, z: number): number { let d = 1e9; for (const g of GUNS) { const u = x - g.x, v = z - g.z, r = Math.hypot(u, v); if (r > 190) continue; const a = Math.abs(Math.atan2(v * Math.cos(g.a) - u * Math.sin(g.a), u * Math.cos(g.a) + v * Math.sin(g.a))); d = Math.min(d, Math.max(r - 112, (a - .92) * Math.max(r, 20))); } return d + 7 * wn(x, z, 30, 12); }
/** 有工事的地方才归场地管，别处是岛本身的地面 */
export const weight = (x: number, z: number): number => x < BOX[0] + 60 || z < BOX[1] + 60 || x > BOX[2] - 60 || z > BOX[3] - 60 ? 0 : 1 - smooth(16, 60, Math.min(cleared(x, z), fan(x, z)));
export function level(x: number, z: number): number {
  let h = dem(x, z) + .16 * wn(x, z, 26, 8); const c = campD(x, z); if (c < 30) h = mix(h, Math.max(2.5, 2.7 + (h - 2.7) * .45), 1 - smooth(-6, 26, c)); const [d, y] = roadAt(x, z); if (d < 13) h = mix(h, y - .06 * Math.min(d, 3), 1 - smooth(2.9, 13, d)); for (const s of SPOTS) { const q = Math.hypot(x - s.x, z - s.z); if (q < s.R) h = mix(h, s.h, 1 - smooth(s.r, s.R, q)); } return h;
}
