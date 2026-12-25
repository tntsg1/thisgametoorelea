// 70 号避难所的备用入口（723–725）的摆法：海底峡谷东壁上的洞、洞里的缓冲闸、尽头的码头和空地、齿轮门。只有数据和算式，地图场地和水下的灯（src/scenes/shanhu/posts.ts）都从这里取。
// 写到的（723–725）：从海底峡谷上方下潜，绕过一根 T 型岩柱，驶进一个庞大的洞穴；当年施工时把这个几百米宽、几公里长的洞封起来排干水，建了缓冲闸，铺钢筋、浇混凝土；尽头是混凝土墙，潜艇在那里上浮出水，洞里水面以上是一片开阔的空地；空地尽头是齿轮状的金属巨门，像纽扣一样锁死在岩体上；门后是仓库。最早是工程入口，完工后留作备用。
// 推测：洞口在峡谷第二段的东壁上（朝着避难所和珊瑚城这一边），洞深 1.9 公里、口上两百米宽，闸门两道，水面比洞底高 44 米，门直径 18 米；725 章以后通了电。门后只做一段前厅。
import { AB, abyss } from '../../../../shared/abyss.ts';
import { noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';

const L0 = 111.9662, A0 = 6.5733, KY = 111194.93, KX = KY * Math.cos(A0 * Math.PI / 180);
export const SITE = `ll:${L0},${A0}`;
/** 723 海豚号驶进来；725 开门、通电 */ export const T = { visit: 723, open: 725 } as const;
export const ALL = [T.visit, T.open, T.open + 1];
/** 洞底海拔 */ export const F = -426;
/** 两道闸门、码头的墙、门所在的岩壁、前厅的尽头 */ export const X = { lock1: 172, lock2: 330, hall: 1290, quay: 1600, door: 1830, back: 1868 } as const;
/** 水面、空地离洞底多高 */ export const WATER = 44, PLAZA = 47;
/** 岩柱：立在洞口外面 */ export const PILLAR = { x: -118, z: 34, h: 86 } as const;
export const DOOR_R = 9;
/** 原来的海床和峡谷壁 */ export const base = (x: number, z: number): number => { abyss(L0 + x / KX, A0 - z / KY, -1800, 4); return AB.h; };
/** 洞的半宽、高 */
export const half = (x: number): number => 100 - 38 * smooth(20, X.lock1 - 8, x) - 16 * smooth(X.lock2 + 6, X.lock2 + 70, x) + 38 * smooth(X.hall, X.hall + 60, x);
export const tall = (x: number): number => 60 - 8 * smooth(20, X.lock1, x) - 12 * smooth(X.lock2 + 6, X.lock2 + 70, x) + 41 * smooth(X.hall - 10, X.hall + 55, x);
/** 岩面有多毛糙：洞口是天然的，两道闸以后抹过混凝土，尽头的大厅顶上还是石头 */ export const raw = (x: number): number => 1 - .86 * smooth(120, X.lock1, x) + .5 * smooth(X.hall, X.hall + 80, x);
/** 洞壁上的一点。u 从 0（北墙脚）到 1（南墙脚） */
export function wall(x: number, u: number, out = 0): [number, number] {
  const f = Math.PI * (1 - u), c = Math.cos(f), s = Math.max(0, Math.sin(f)), k = raw(x), n = k * (3.4 * noise2(x / 31, u * 7, 401) + 1.5 * noise2(x / 9, u * 21, 402) + .6 * noise2(x / 3.6, u * 50, 403)) + out, w = half(x) + n, h = tall(x) + n * .8; return [Math.sign(c) * Math.abs(c) ** .5 * w, s ** .72 * h];
}
/** 从峡谷往里走，原来的岩面第一次高过 y 的地方：洞口的边 */
export function face(z: number, y: number): number { let x = -150; while (x < 200 && base(x, z) < y) x += 3; for (let d = 1.5; d > .2; d /= 2) x += base(x, z) < y ? d : -d; return x; }
export const BOX = [-420, -330, 2040, 330] as const;
/** 挖开以后的地面。洞顶由网格盖回去 */
export function bed(x: number, z: number): number { const b = base(x, z); if (x < -60 || x > X.back || Math.abs(z) > (x > X.door + 8 ? 34 : half(Math.min(x, X.door)) + 8)) return b; const f = F + (x > X.quay + 3 ? PLAZA : .5 * noise2(x / 26, z / 26, 404) * raw(x)); return Math.min(b, f); }
export const cave = (x: number, z: number): boolean => x > -60 && x < X.back && Math.abs(z) < half(x) + 8 && base(x, z) > F + 1;
export const reach = (x: number, z: number): number => smooth(-415, -330, x) * smooth(2035, 1960, x) * smooth(325, 240, Math.abs(z));
/** 洞里的灯：[x, 离洞底多高, z, 强度, 从哪一章起]。725 章通电以后才亮 */
export const LAMPS: [number, number, number, number][] = [[250, 34, 0, 1500], ...Array.from({ length: 7 }, (_, i): [number, number, number, number] => [400 + i * 130, 32, i & 1 ? 9 : -9, 1100]), [1400, 70, 0, 2600], [1540, 72, 0, 3200], [1660, 74, -34, 3000], [1660, 74, 34, 3000], [1780, 72, 0, 3400], [1848, 64, 0, 900]];
export const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
