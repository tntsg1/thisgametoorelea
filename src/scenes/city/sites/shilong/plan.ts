// 施隆市旧址的平面：滨海港区在原点，住宅区在西北一公里（667），信号接收站在北边（674、677）。
// 写到的：高楼和别墅一点痕迹都没留下，剩下的是排水系统和公路的残块，四分五裂（667）；台风、海啸、地震和疯长的草木把城抹掉了（667、681）。
// 推测的：路网、高架、排水渠的走向，信号站的位置。
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { dem } from './dem.ts';

export const SITE = 'll:103.829,1.2712';
export const T = { found: 667, comb: 669, march: 674, fight: 677, scar: 678, heal: 685 } as const;
export const PIT = { x: -640, z: -760, r: 7.6, deep: 16.5, water: 13.2 }, STATION: P = [260, -1560], PORT: P = [120, 330];
/** 旧路：沿海大道、三条南北向的街、两条横街。只剩树冠上淡淡的线 */
export const ROADS: P[][] = [
  [[-780, 40], [-420, 150], [0, 190], [600, 165], [1150, 170], [1620, 60]], [[-60, 200], [-90, -400], [-60, -1000], [40, -1540], [60, -2150]], [[720, 160], [700, -500], [760, -1180], [900, -1750]],
  [[-820, -60], [-700, -420], [-600, -820], [-560, -1300]], [[-960, -560], [-400, -640], [300, -560], [1000, -620], [1560, -500]], [[-760, -1150], [-60, -1080], [740, -1120], [1420, -1050]],
];
/** 断掉的高架快速路：从港区东边斜着往西北 */
export const VIADUCT: P[] = [[1500, -160], [1080, -380], [620, -720], [180, -1130], [-300, -1420], [-760, -1560]];
/** 排水渠：从信号站南边一直通到海 */
export const DRAIN: P[] = [[330, -1420], [380, -1180], [360, -860], [410, -520], [390, -180], [440, 120], [430, 372]];

export interface At { d: number; s: number; L: number; t: P }
/** 离折线多远、走到第几米、那一段的方向 */
export function near(q: P[], x: number, z: number): At { let d = 1e9, s = 0, L = 0, t: P = [1, 0]; for (let i = 0; i + 1 < q.length; i++) { const a = q[i], b = q[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (l * l)), e = Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k); if (e < d) { d = e; s = L + l * k; t = [dx / l, dz / l]; } L += l; } return { d, s, L, t }; }
export function walk(q: P[], s: number): { p: P; a: number } { for (let i = 0; i + 1 < q.length; i++) { const a = q[i], b = q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === q.length - 2) { const k = clamp(s / l); return { p: [mix(a[0], b[0], k), mix(a[1], b[1], k)], a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; } s -= l; } return { p: q[0], a: 0 }; }
export const len = (q: P[]) => q.reduce((L, b, i) => i ? L + Math.hypot(b[0] - q[i - 1][0], b[1] - q[i - 1][1]) : 0, 0);
/** 渠底的高程：一路往下，出海口在海面以下一点 */
const BED = (() => { const L = len(DRAIN), n = 40, h: number[] = []; let low = 1e9; for (let i = 0; i <= n; i++) { const { p } = walk(DRAIN, L * i / n); low = Math.min(low, dem(p[0], p[1]) - 2.6); h.push(low); } for (let i = 0; i <= n; i++) h[i] = Math.min(h[i], mix(h[0], -1.2, i / n) + 3); return (s: number) => { const x = clamp(s / L) * n, i = Math.min(n - 1, Math.floor(x)); return mix(h[i], h[i + 1], x - i); }; })();
export const bed = BED;
/** 没挖坑、没挖渠时的地面 */
export const flat = (x: number, z: number): number => { const h = dem(x, z), k = smooth(1.2, 3, h); return h + k * (.5 * noise2(x / 34, z / 34, 71) + .22 * noise2(x / 9, z / 9, 72)); };
export const pitD = (x: number, z: number) => Math.hypot(x - PIT.x, z - PIT.z);
export function lay(x: number, z: number): number {
  let h = flat(x, z); const r = near(DRAIN, x, z); if (r.d < 16) h = mix(Math.min(h, bed(r.s)), h, smooth(3.4, 7.5, r.d + 1.6 * noise2(x / 11, z / 11, 73)));
  const d = pitD(x, z); if (d < 14) h -= PIT.deep * smooth(PIT.r + 2.6, PIT.r + .4, d); return h;
}
/** 炮火从信号站往正北延伸五百米（677） */
export const scar = (x: number, z: number): number => { const u = x - STATION[0], v = STATION[1] - z; return smooth(-90, -40, v) * smooth(530, 480, v + 26 * noise2(x / 40, 7, 74)) * smooth(92, 66, Math.abs(u) + 24 * noise2(x / 31, z / 31, 75)); };
/** 旧路在树冠上留下的缝 */
export const seam = (x: number, z: number): number => { let k = 0; for (const q of ROADS) { const d = near(q, x, z).d; if (d < 16) k = Math.max(k, smooth(9, 3.5, d + 2.4 * noise2(x / 15, z / 15, 76))); } const v = near(VIADUCT, x, z).d; if (v < 22) k = Math.max(k, smooth(13, 6, v + 3 * noise2(x / 17, z / 17, 77))); return k * smooth(-.55, -.1, noise2(x / 74, z / 74, 78)); };
