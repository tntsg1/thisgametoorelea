// 北郊手工场地的范围、林草和挖土。只有数据，不引用 plan.ts（plan.ts 和 terrain.ts 都要用它）。
import { noise2, smooth } from '../../../shared/noise.ts';
import { bbox, inside, sdPoly, type Box, type P } from '../poly.ts';

export interface NorthSite { id: string; p: P[]; b: Box; /** 林草多少 0–1，引擎按它长树 */ veg(x: number, z: number): number; /** 相对原地面的挖填，米 */ dig?(x: number, z: number): number }
const site = (id: string, p: P[], veg: NorthSite['veg'], dig?: NorthSite['dig']): NorthSite => ({ id, p, b: bbox(p), veg, dig });
/** 椭圆的归一化半径：1 在边上 */
const el = (x: number, z: number, cx: number, cz: number, a: number, b: number) => Math.hypot((x - cx) / a, (z - cz) / b);

/** 冬柳营地：村子空着，外面一圈砍掉的树，再外面是林子 */
export const CAMP_O: P = [7000, -13000];
const camp = site('dongliu', [[6790, -13190], [7000, -13250], [7210, -13190], [7270, -13000], [7215, -12790], [7000, -12720], [6800, -12780], [6740, -12990]], (x, z) => { const r = el(x, z, 7000, -13000, 100, 82) + noise2(x / 34, z / 34, 71) * .16, road = Math.abs(x - 7006 - (z + 12915) * .1) < 9 && z > -12920; return road ? 0 : smooth(1.28, 1.75, r) * (.72 + .28 * noise2(x / 50, z / 50, 72)); });

export const NORTH: NorthSite[] = [camp];
export const northAt = (x: number, z: number): NorthSite | undefined => { for (const s of NORTH) { const b = s.b; if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inside(s.p, x, z)) return s; } return undefined; };
/** 到场地边缘的距离（里面为正），挖填在边上收口 */
export const northIn = (s: NorthSite, x: number, z: number) => -sdPoly(s.p, x, z);
