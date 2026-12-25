// 天庭号空间站残骸（657–1074）的摆法：圆盘怎么斜插在海床里、哪里断了、触须往哪爬、778 章以后科考的灯和营地在哪。只有数据和算式，地图场地和水下的灯（src/scenes/shanhu/posts.ts）都从这里取。
// 写到的：巨型银色环形圆盘空间站，三年战争里跟着太空电梯坠落在 70 号避难所附近（657）；坠海以后半埋在海床里，被母巢的猩红色触须缠满、填满里面（657、667），母巢不发光；离珊瑚城五公里（668）；778 章起开放调查，外面有灯和科考的船；804 章起要先开发它再建太空电梯。
// 推测：斜着插进去的角度和朝向、断掉的一段和落在哪里、破口、营地、切割的平台。外形和尺寸照图鉴里坠落以前的那一座（src/gallery/models/tianting.ts）：外环半径 268 米、厚 68 米，圆盘半径 190 米，十二道环肋，六根辐条，中轴停泊塔。
import { noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';

export const SITE = 'll:112.043,6.585';
/** 778 开放调查；804 开始切割开发 */ export const T = { survey: 778, works: 804 } as const;
export const ALL = [T.survey, T.works];
/** 海床海拔 */ export const DEEP = -286;
export const RO = 268, RI = 214;
/** 倾角、翘起来的一侧朝哪边（从 +x 往 +z 量）、中心离海床多高 */ export const TILT = .27, HEAD = .62, UP = 20;
/** 断掉的一段外环，方位从翘起的一侧量起 */ export const GAP: [number, number] = [Math.PI / 6, Math.PI / 3];
export type V = [number, number, number];
const ct = Math.cos(TILT), st = Math.sin(TILT), ch = Math.cos(HEAD), sh = Math.sin(HEAD);
/** 圆盘坐标（半径、方位、离盘面的高度）换成场地坐标，y 从海床平均高度算起 */
export const W = (r: number, a: number, h: number): V => { const x = r * Math.cos(a), z = r * Math.sin(a), X = x * ct - h * st; return [X * ch - z * sh, x * st + h * ct + UP, X * sh + z * ch]; };
/** 方向，同上 */ export const N = (r: number, a: number, h: number): V => { const p = W(r, a, h), q = W(0, 0, 0); return [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; };
/** 地面坐标换成圆盘底下的：x 指向翘起的一侧 */ export const under = (x: number, z: number): P => [x * ch + z * sh, z * ch - x * sh];
/** 落在旁边的那一段外环：中心、转角、倾角 */ export const CHUNK = { x: 232, z: 300, a: 1.9, lean: .62, y: 16 } as const;
const cc = Math.cos(CHUNK.a), cs = Math.sin(CHUNK.a), lc = Math.cos(CHUNK.lean), ls = Math.sin(CHUNK.lean), AM = (GAP[0] + GAP[1]) / 2;
export const W2 = (r: number, a: number, h: number): V => { const x = r * Math.cos(a - AM) - 241, z = r * Math.sin(a - AM), X = x * lc - h * ls, Y = x * ls + h * lc; return [CHUNK.x + X * cc - z * cs, Y + CHUNK.y, CHUNK.z + X * cs + z * cc]; };

const n = (x: number, z: number, s: number, k: number) => noise2((x * .83 + z * .55) / s, (z * .83 - x * .55) / s, k);
export const BOX = [-760, -760, 760, 760] as const;
/** 海床：低的一侧推起一道土埂，高的一侧底下掏空一些，外面是撞出来的辐射状浅沟 */
export function bed(x: number, z: number): number {
  const [u] = under(x, z), r = Math.hypot(x, z), a = Math.atan2(z, x), low = smooth(-10, -170, u); return DEEP + 11 * low * Math.exp(-(((r - 288) / 40) ** 2)) * (.7 + .5 * n(x, z, 60, 81)) - 5 * smooth(20, 200, u) * smooth(330, 220, r) + 2.4 * n(x, z, 140, 82) + 1.2 * n(x, z, 36, 83) + .35 * n(x, z, 11, 84) + 1.8 * smooth(280, 340, r) * smooth(560, 380, r) * noise2(a * 7, r / 190, 85);
}
export const reach = (x: number, z: number): number => 1 - smooth(545, 720, Math.hypot(x, z) + 34 * n(x, z, 170, 86));
/** 礁石的程度：残骸底下没有光，不长东西 */ export const wild = (x: number, z: number): number => smooth(290, 400, Math.hypot(x, z)) * smooth(24, 60, Math.hypot(x - CHUNK.x, z - CHUNK.z) - 60) * (.1 + .6 * smooth(0, .5, n(x, z, 110, 87) + .5 * n(x, z, 30, 88)));
/** 科考的灯杆：[x, z, 朝向]，都照着残骸 */
export const MASTS: [number, number, number][] = [[338, 118], [300, 214], [150, 322], [20, 336], [318, -40], [196, -262], [-60, -330], [268, 250]].map(([x, z]) => [x, z, Math.atan2(-z, -x)]);
/** 营地 */ export const CAMP: P = [392, 26];
/** 海面上的科考船 */ export const SHIP: P = [300, -330];
/** 切割的平台：贴着外环的断口搭起来 */ export const CUT: P = [80, 224];
/** 中心附近的地面方位角、离中心多远 */ export const polar = (r: number, a: number): P => [Math.cos(a) * r, Math.sin(a) * r];
