// 新太空电梯的海上基座（805–1074）。局部坐标：原点在两座巨塔正中，x 朝东，z 朝南，单位米。
// 写到的：基座在南部海域中央，混凝土平台宽得像平原（1024）；两座陶钢巨塔立在平台两侧，像从海底伸出来的双刃矛，又像两艘竖起来的航母，合起来是个“八”字（1024）；
// 升降舱在两塔之间起落，走的是弧线（1023）；从基座能坐潜艇走（1025）；附近有军事基地（1027）；805 章来选址，811 章成立运输公司，849 章起海上施工，1023 章已经投用。
// 推测的：塔高一千五百米、平台的长宽、每样东西的位置，施工分几步，903 章塔身到一半。
import { smooth } from '../../../../shared/noise.ts';
import { sdPoly, type P } from '../../poly.ts';
import { wn } from '../../site.ts';

export const SITE = 'll:111.4,7.8';
/** 甲板比海面高多少 */ export const DECK = 11;
export const T = { survey: 805, start: 849, half: 903, top: 975, run: 1023, late: 1060 } as const;
export const ALL = Object.values(T) as number[];
export const BOX: [number, number, number, number] = [-4300, -4700, 4300, 4700];
/** 平台半宽、半长、切角 */ export const PA = 1300, PB = 2100, CUT = 360;
export const PLAT: P[] = [[-PA + CUT, -PB], [PA - CUT, -PB], [PA, -PB + CUT], [PA, PB - CUT], [PA - CUT, PB], [-PA + CUT, PB], [-PA, PB - CUT], [-PA, -PB + CUT]];
/** 849 章只有中段：先把两座塔的基础围起来 */ export const CORE: P[] = [[-760, -620], [760, -620], [900, -480], [900, 480], [760, 620], [-760, 620], [-900, 480], [-900, -480]];
export const platAt = (ch: number): P[] | undefined => ch < T.start ? undefined : ch < T.half ? CORE : PLAT;
/** 岸壁那一圈由构件铺出来，地形从这里往外沉到构件下面 */ export const RIM = 90;
/** 塔：底部中心离中线多远；塔高 */ export const TX = 350, TH = 1500;
/** 塔盖到几成 */ export const built = (ch: number): number => ch < T.start ? 0 : ch < T.half ? .1 : ch < T.top ? .52 : 1;
/** 升降舱的四个泊位，都在中线上 */ export const PADS = [-165, -55, 55, 165];
/** 军事基地：东边一座小平台，用栈桥连着 */ export const FORT = { x: 2560, z: -700, a: 420, b: 330 };
export const FP: P[] = [[FORT.x - FORT.a + 70, FORT.z - FORT.b], [FORT.x + FORT.a - 70, FORT.z - FORT.b], [FORT.x + FORT.a, FORT.z - FORT.b + 70], [FORT.x + FORT.a, FORT.z + FORT.b - 70], [FORT.x + FORT.a - 70, FORT.z + FORT.b], [FORT.x - FORT.a + 70, FORT.z + FORT.b], [FORT.x - FORT.a, FORT.z + FORT.b - 70], [FORT.x - FORT.a, FORT.z - FORT.b + 70]];
/** 突堤码头：在哪条边、沿边的位置、伸多长 */
export const PIERS: { e: 1 | -1; z: number; len: number }[] = [{ e: -1, z: -1240, len: 420 }, { e: -1, z: -560, len: 420 }, { e: -1, z: 560, len: 420 }, { e: -1, z: 1240, len: 360 }, { e: 1, z: 620, len: 420 }, { e: 1, z: 1300, len: 360 }];

/** 离平台边多远，里面是负数 */
export const off = (x: number, z: number, ch: number): number => { const p = platAt(ch); return Math.min(p ? sdPoly(p, x, z) : 1e6, ch >= T.top ? sdPoly(FP, x, z) : 1e6); };
/** 平台下面是一座削平了顶的海底山：台面 → 岸壁 → 水下的陡坡 */
export const rise = (d: number, x: number, z: number): number => d < -RIM + 4 ? DECK : d < -RIM + 14 ? DECK - 1.4 * (d + RIM - 4) : d < -8 ? DECK - 14 - 60 * smooth(-RIM + 14, -8, d) : -63 - (d + 8) * (.86 + .1 * wn(x, z, 420, 5));
export const keep = (d: number): number => 1 - smooth(500, 2050, d);
export const box = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
