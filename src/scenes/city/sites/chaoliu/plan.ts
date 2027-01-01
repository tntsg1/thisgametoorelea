// 薯条港的洋流发电站（717 在施工）：海峡中间最深的一段海床，离城九公里多。只有数据和算式，地图场地和转动的叶轮（src/scenes/shanhu/flow.ts）都从这里取。
// 写到的只有：海峡的海床上有洋流发电站，717 章还在施工。位置、二十八台、排成四排、753 起全部转起来都是推测；机组的样子沿用 685、686 章写过的圆环涡轮。
import { noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import type { Unit } from '../yangliu/plan.ts';

export const SITE = 'll:103.877,1.2067';
export const T = { start: 717, full: 753 } as const;
/** 海床海拔 */ export const DEEP = -52;
/** 水顺着海峡东西来回流，涡轮的轴也朝东西 */ export const FLOW = 1.42;
const COLS = 7, ROWS = 4, rot = (s: number, t: number): P => { const c = Math.cos(FLOW), d = Math.sin(FLOW); return [c * s - d * t, d * s + c * t]; }, h = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
export const UNITS: Unit[] = Array.from({ length: COLS * ROWS }, (_, i): Unit => { const row = Math.floor(i / COLS), [x, z] = rot((i % COLS - 3) * 62 + (row & 1 ? 31 : 0), (row - 1.5) * 104); return { x, z, a: FLOW + (h(i, 4) - .5) * .05, alive: true, lean: 0, dir: 0, gap: [0, 0], blades: 31, fix: T.start, from: i % 7 < 2 ? T.start : T.full, seed: 300 + i } as Unit; });
/** 有没有装好。潮水往回流的时候叶轮照样转 */ export const turning = (u: Unit, ch: number): boolean => ch >= u.from;
/** 集电站在靠城的一头 */ export const HUBS: P = rot(-262, 0);
/** 每一排机组的电缆沿排走到集电站，正好压在各台的短电缆头上 */ export const CABLES: P[][] = Array.from({ length: ROWS }, (_, r) => { const s1 = 3 * 62 + (r & 1 ? 31 : 0), t = (r - 1.5) * 104 - 5.2; return [[s1, t], [-214, t], [-250, t * .12]].map(q => rot(q[0], q[1])); });
const box = 660, n = (x: number, z: number, s: number, k: number) => noise2((x * .8 + z * .6) / s, (z * .8 - x * .6) / s, k);
export const BOX = [-box, -box, box, box] as const;
export const unitD = (x: number, z: number): number => { let d = Math.hypot(x - HUBS[0], z - HUBS[1]) - 6; for (const u of UNITS) d = Math.min(d, Math.hypot(x - u.x, z - u.z)); return d; };
export const bed = (x: number, z: number): number => { const k = smooth(8, 30, unitD(x, z)); return DEEP + k * (1.1 * n(x, z, 130, 81) + .5 * n(x, z, 37, 82)) + .2 * n(x, z, 11, 83); };
export const reach = (x: number, z: number): number => 1 - smooth(440, 620, Math.hypot(x, z) + 30 * n(x, z, 160, 84));
/** 沙底上零散的礁石，机组脚下干净 */
export const wild = (x: number, z: number): number => smooth(9, 26, unitD(x, z)) * (.1 + .5 * smooth(0, .5, n(x, z, 90, 85) + .5 * n(x, z, 28, 86)));
