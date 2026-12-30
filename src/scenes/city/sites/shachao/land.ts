// 沙虫巢穴上面的地面：沙丘中间一个漏斗形的沙坑。地下的剖面也用这里的高度，见 vaults/lxs/dk.ground.ts。
import { smooth, wn } from '../oasis/plan.ts';
import { funnel, SR, SX, SZ } from '../../../../vaults/lxs/dk.plan.ts';
import { dem } from './dem.ts';
const { hypot, max, min } = Math, WX = -.74, WZ = -.673;
export const E = 1500;
/** 一道道沙丘：迎风面缓，背风面陡 */
const dune = (x: number, z: number, L: number, k: number): number => { const f = ((x * WX + z * WZ + L * .55 * wn(x, z, L * 2.2, k)) / L % 1 + 1) % 1, s = f < .24 ? f / .24 : 1 - (f - .24) / .76; return s * s * (3 - 2 * s) * (.35 + .65 * smooth(-.6, .7, wn(x, z, L * 3, k + 1))); };
/** 坑底塌穿的竖洞：打开剖面时这一截由剖面里的洞接上 */
const drop = (d: number): number => -30 * smooth(SR - .5, SR - 4, d);
/** 沙坑外沿一圈隆起的沙 */
const rim = (d: number): number => 3.2 * Math.exp(-(((d - 122) / 26) ** 2));
/** 管子是在三年战争以后塌的：战前这里只有沙丘 */ export const since = -1;
export const height = (x: number, z: number, ch = 0): number => { const old = ch < since, d = hypot(x - SX, z - SZ), far = old ? 1 : smooth(110, 330, d), flat = smooth(520, 180, d), h0 = dem(SX, SZ); return dem(x, z) * (1 - flat) + h0 * flat + (15 * dune(x, z, 310, 11) + 4.5 * dune(x, z, 96, 21)) * (.12 + .88 * far) * smooth(E * .98, E * .7, hypot(x, z)) + (old ? 0 : funnel(x, z) + rim(d) + drop(d)); };
/** 洞口一圈沙子站不住，露出底下的岩层：0 是沙，1 是岩石 */ export const bare = (x: number, z: number): number => max(0, min(1, smooth(27, 13, hypot(x - SX, z - SZ) + 7 * wn(x, z, 15, 5) + 3 * wn(x, z, 5, 9))));
