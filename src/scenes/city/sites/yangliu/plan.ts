// 洋流发电站（661–976）的平面：涡轮排在哪、哪一章是什么样子、海面上的滚筒。只有数据和算式，地图场地和场景模块（src/scenes/shanhu/flow.ts）都从这里取。
// 写到的：直径十几米的圆环嵌进海床，中间是大叶轮，机组十几米高，海床水深一百多米（685、686）；海面上原来有大片橙黄色滚筒随浪起伏，像麦田（685）；661 到 776 之间是废墟，断电缆缠着、碎片和乱石铺成一片，还有几台在转，海面只剩一个浮标（685）；776 起百越公司从海底部分开始重建，到 975 还在扩（726、776、975）。
// 推测：三排、每排六台，一台直径十六米多；哪几台还在转；重建分三步（776 六台、853 十二台、900 全部并多出一排），海面的滚筒 900 才铺回来。686 章有海怪死在上面，不画。
import { noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';

export const SITE = 'll:112.02,6.96';
export const T = { blown: 661, build: 776, more: 853, full: 900 } as const;
export const ALL = [T.blown, T.build, T.more, T.full];
/** 海床海拔 */ export const DEEP = -128;
/** 水流的方向：涡轮的轴 */ export const FLOW = .32;
/** 圆环半径；圆心离海床多高：下面三米埋着 */ export const RING = 8.3, HUB = 5.4;
export type State = 'run' | 'dead' | 'new';
export interface Unit { x: number; z: number; /** 轴向 */ a: number; /** 倒了多少（弧度）、朝哪边倒 */ lean: number; dir: number; /** 圆环缺掉的一段：起点、宽度 */ gap: [number, number]; /** 还剩几片叶子（按位） */ blades: number; /** 炸过以后还在转 */ alive: boolean; /** 哪一章换成新的 */ fix: number; /** 哪一章才有 */ from: number; seed: number }
const rot = (s: number, t: number): P => { const c = Math.cos(FLOW), d = Math.sin(FLOW); return [c * s - d * t, d * s + c * t]; };
const h = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
export const UNITS: Unit[] = Array.from({ length: 24 }, (_, i): Unit => {
  const row = Math.floor(i / 6), ext = row === 3, [x, z] = rot((i % 6 - 2.5) * 74 + (row & 1 ? 37 : 0) + (h(i, 1) - .5) * 9, (row - 1) * 92 + (h(i, 2) - .5) * 14), alive = i === 4 || i === 9 || i === 14, hurt = h(i, 3);
  return { x, z, a: FLOW + (h(i, 4) - .5) * .06, alive, lean: alive ? 0 : hurt > .62 ? 1.1 + h(i, 5) * .38 : hurt * .55, dir: h(i, 6) * 6.283, gap: alive ? [0, 0] : [h(i, 7) * 6.283, hurt > .3 ? .5 + h(i, 8) * 1.9 : 0], blades: alive ? 31 : Math.floor(h(i, 9) * 31), fix: ext ? T.full : [T.build, T.more, T.full][Math.floor((i * 7 % 18) / 6)], from: ext ? T.full : 0, seed: i * 37 % 251 };
});
/** 这一台在这一章是什么样子；没有就返回 undefined */
export const state = (u: Unit, ch: number): State | undefined => ch < u.from ? undefined : ch < T.blown ? 'run' : ch >= u.fix ? 'new' : u.alive ? 'run' : 'dead';
/** 有没有在转 */ export const turning = (u: Unit, ch: number): boolean => { const s = state(u, ch); return s === 'run' || s === 'new'; };
/** 海面的滚筒：一排排横在浪里 */ export const FIELD = { rows: 18, n: 24, gap: 26, pitch: 14.6, /** 滚筒半径、半长 */ r: 1.5, a: 5.6 } as const;
export const floats = (ch: number): boolean => ch < T.blown || ch >= T.full;
/** 只剩下的那个浮标（685） */ export const BUOY: P = [120, -160];

const box = 660, n = (x: number, z: number, s: number, k: number) => noise2((x * .8 + z * .6) / s, (z * .8 - x * .6) / s, k);
export const BOX = [-box, -box, box, box] as const;
export const unitD = (x: number, z: number): number => { let d = 1e9; for (const u of UNITS) d = Math.min(d, Math.hypot(x - u.x, z - u.z)); return d; };
export const bed = (x: number, z: number): number => { const k = smooth(8, 30, unitD(x, z)); return DEEP + k * (1.5 * n(x, z, 120, 71) + .9 * n(x, z, 37, 72)) + .3 * n(x, z, 11, 73); };
export const reach = (x: number, z: number): number => 1 - smooth(470, 620, Math.hypot(x, z) + 40 * n(x, z, 160, 74));
/** 礁石的程度：乱石滩，机组脚下干净 */
export const wild = (x: number, z: number): number => smooth(9, 26, unitD(x, z)) * (.2 + .7 * smooth(-.25, .4, n(x, z, 90, 75) + .5 * n(x, z, 28, 76)));
