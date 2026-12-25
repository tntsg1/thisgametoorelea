// 油条港的平面：海在北边，沙滩朝北；码头在正中，镇子在码头后面，军营在镇子西南的缓坡上，种植园在最外圈。
// 写到的：733 章中午一万人上岸扎营，当天搭好一座简易木码头，沿岸拉水下拦网，岸上没有一间房子；752 章有军营（独栋小木屋，万夫长自己住一座）、码头、仓库、工地、种植园，外地商人来置办产业；
// 769 章打算翻修港口，要钢铁水泥，招工；791 章一部分士兵坐船离开；872 章起是有名字的贸易港；922 章不少包工头带着器械去两百公里外开工。
// 推测的：每样东西的位置和尺寸、800 章建成的混凝土码头和两台小吊机、街道的走向、872 章以后营房改成民房。
import { noise2, smooth } from '../../../../shared/noise.ts';
import { sdPoly, type P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:103.947,1.144';
export const T = { land: 733, camp: 734, town: 752, work: 769, leave: 791, after: 792, port: 800, trade: 872, send: 922, late: 923 } as const;
export const ALL = Object.values(T) as number[];
export const BOX: [number, number, number, number] = [-1950, -1500, 1850, 1750];
/** 岸线：真实地形里海拔为零的地方，左右各七十五米平均过 */
const SH = (() => { const raw = Array.from({ length: 161 }, (_, i) => { const x = -2000 + i * 25; let a = -700, z = a; while (z < 700 && dem(x, z) < 0) z += 5; a = z - 5; let b = z; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (dem(x, m) < 0) a = m; else b = m; } return b; }); return raw.map((_, i) => { let s = 0, n = 0; for (let k = -3; k <= 3; k++) if (raw[i + k] !== undefined) { s += raw[i + k]; n++; } return s / n; }); })();
export const shore = (x: number): number => { const u = Math.max(0, Math.min(159.999, (x + 2000) / 25)), i = Math.floor(u), t = u - i; return SH[i] + (SH[i + 1] - SH[i]) * t; };
/** 离岸 d 米（往里为正）的点，和那里岸线的走向 */
export const at = (x: number, d: number): P => [x, shore(x) + d];
export const ang = (x: number): number => Math.atan2(shore(x + 40) - shore(x - 40), 80);
/** 顺着岸线的一条线 */
export const along = (x0: number, x1: number, d: number, step = 40): P[] => { const n = Math.max(1, Math.round(Math.abs(x1 - x0) / step)); return Array.from({ length: n + 1 }, (_, i) => at(x0 + (x1 - x0) * i / n, d)); };
/** 岸线坐标里的一块矩形 */
export const strip = (x0: number, x1: number, d0: number, d1: number): P[] => [...along(x0, x1, d0), ...along(x1, x0, d1)];

export const PIER = 40, WHARF = { x: 236, len: 330, w: 7, y: 3.4, head: 176, hw: 12 };
export const COAST = 96, BACK = 196, THIRD = 312;
export const CAMP = { x0: -704, x1: -76, d0: 236, d1: 652, gate: -400, parade: { x0: -512, x1: -290, d0: 262, d1: 374 } };
export const FARM: { x0: number; x1: number; d0: number; d1: number }[] = [{ x0: 96, x1: 800, d0: 452, d1: 690 }, { x0: -990, x1: -736, d0: 132, d1: 652 }];
/** 铁丝网 */
export const RIM: P[] = [[-1004, 74], [-1004, 704], [-700, 712], [0, 712], [812, 704], [812, 74]];

const LAND: P[] = [[-620, -30], [620, -30], [600, 82], [-600, 82]], HUTS: P[] = [[-724, -30], [560, -30], [540, 200], [90, 300], [-96, 640], [-700, 640]], TOWN: P[] = [[-986, -30], [796, -30], [796, 690], [-986, 696]];
/** 砍掉了多少林子 0–1 */
export function cleared(x: number, z: number, ch: number): number { if (ch < T.land) return 0; const d = z - shore(x), q = ch < T.camp ? LAND : ch < T.town ? HUTS : TOWN; return smooth(46, -26, sdPoly(q, x, d) - 40 + 20 * wn(x, z, 44, 11) + 44 * wn(x, z, 210, 12) - (ch < T.town ? 0 : 200) * Math.max(0, wn(x, z, 330, 13) - .1)); }
/** 没动过的地面：真实地形加一点起伏 */
export const flat = (x: number, z: number): number => { const h = dem(x, z), k = smooth(1.2, 3, h); return h + k * (.22 * noise2(x / 46, z / 46, 71) + .08 * noise2(x / 13, z / 13, 72)); };
/** 混凝土码头前面挖深的港池：0–1，边上三百米过渡 */
export const basin = (x: number, z: number): number => { const s = x - WHARF.x, o = shore(WHARF.x) - WHARF.len - z; return smooth(300, 0, Math.max(0, Math.abs(s) - 120)) * smooth(-150, -8, o) * smooth(480, 160, o); };
export const out = (x: number, z: number): number => Math.hypot((x + 60) / 1860, (z - 120) / 1590) + .05 * wn(x, z, 300, 3);
