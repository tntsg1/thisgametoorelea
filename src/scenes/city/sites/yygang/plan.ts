// 海港库区的规划：银月城南边四公里直岸，一条线排开驳船码头、砖货栈、木材场、集装箱堆场、油罐区。坐标和银月城同一个原点，单位米。
// 写到的：码头装卸工把货从驳船上卸下，运往海港库区或一公里外的市场（690）；货里有名贵木材、丝绢、香料、金银（690）；港里从小渔船到巨型油轮都有（690）；商人把双头牛从婆罗运来银月湾卖（692）；港湾里泡着黑铁木，赶走异种（674）。
// 推测：库区在哪一段岸线、分成哪几块、每块的样子；690 章以后联盟商人租了铺面，东段空地改成集装箱堆场；727 章通火车以后接了一条支线。
import type { P } from '../../poly.ts';

export const { PI, cos, sin, hypot, abs, max, min, round, floor } = Math;
export const T = { embassy: 690, rail: 727 } as const;
/** 岸线的中点和方向：+s 沿岸朝西南（外海），+t 朝海 */ export const C: P = [-4700, 8350], G = Math.atan2(.5836, -.812);
const c = cos(G), s = sin(G);
export const loc = (x: number, z: number): P => { const u = x - C[0], v = z - C[1]; return [c * u + s * v, -s * u + c * v]; };
export const wld = (a: number, b: number): P => [C[0] + c * a - s * b, C[1] + s * a + c * b];
/** 码头前沿的两头 */ export const S0 = -1700, S1 = 1950;
/** 码头面、后方地面 */ export const YQ = 5.4;
/** 码头面往岸上铺多宽 */ export const APRON = 34;
export const rect = (s0: number, t0: number, s1: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
export const poly = (s0: number, t0: number, s1: number, t1: number): P[] => rect(s0, t0, s1, t1).map(q => wld(q[0], q[1]));
/** 五段：驳船和牲口、砖货栈、木材场、煤场（后来的集装箱）、油罐 */
export const ZONE = { barge: [-1690, -1110], brick: [-1080, -90], wood: [-60, 510], box: [540, 1170], oil: [1210, 1940] } as const;
/** 沿岸大路、支线铁路、后面一条路 */ export const ROAD = -196, RAILT = -226, BACK = -262;
/** 深进海里的两座油码头 */ export const OIL: { s: number; L: number }[] = [{ s: 1400, L: 300 }, { s: 1762, L: 232 }];
export const BOX: [number, number, number, number] = [-6680, 7110, -2800, 10110];
