// 开拓城一带在废城网格里占了哪些街区。大荒漠那一套（楼、着色器）看到这些格子就不画，城市引擎的场地 sites/kaituo 在里面画自己的。
// 依据：0 号避难所的入口、开拓者号、黑石部落、联盟的营地都在一两公里以内（502–504、514）；动力室在裁决者号坠落点的正下方（512）。谁在谁的哪一边是推测。
import { heldLt, heldLtGLSL, type LPlotId } from './letu.ts';
/** 坐标系的原点；左下角那一格在网格里的序号（这一带的街道不转） */
export const KT = { site: 'll:36,6', i: 9772, j: 2009 } as const;
/** 格子换成米（x 东、z 南）：原点、往东一格、往北一格 */ const O = [-403.93, 130.64], U = [407.356, 30.937], V = -333.303;
export const cell = (i: number, j: number): [number, number] => [O[0] + i * U[0], O[1] + i * U[1] + j * V];
/** 街道往东走的时候偏南多少（弧度） */ export const TURN = Math.atan2(U[1], U[0]);
/** 每一处占的格子：起点、几列、几行 */
export const PLOTS = {
  /** 开拓城，原来是联盟的营地 */ town: [0, 0, 2, 2], /** 营地南边的空地：交过火 */ field: [0, -1, 2, 1], /** 两栋斜楼倒下来，搭成十字 */ fallen: [-1, 0, 1, 2], /** 黑石部落 */ tribe: [-3, 0, 2, 1], /** 裁决者号落在这里，下面是动力室 */ crash: [-2, -1, 2, 1],
  /** 工业大厦 */ tower: [-2, -3, 2, 2], /** 电梯的一片“瓦” */ tile: [0, -4, 1, 2], /** 没有顶的大厂房，开拓者号撞在里面 */ hall: [4, -1, 3, 5], /** 核弹坑 */ pit: [7, 0, 2, 2], /** 启蒙会的中继塔 */ gun: [-1, 3, 1, 1], /** 288 号的入口 */ v288: [3, -3, 1, 1],
} as const;
export type PlotId = keyof typeof PLOTS;
const LIST = Object.entries(PLOTS) as [PlotId, readonly [number, number, number, number]][];
/** 战前就有的只有大厦和大厂房，别的地方照常是街区 */ const OLD = new Set<PlotId>(['tower', 'hall']);
/** 这一格归场地画。whole：繁荣纪元 */
export function held(k: number, i: number, j: number, whole = false): PlotId | LPlotId | undefined { if (k) return; const a = i - KT.i, b = j - KT.j; if (a < -3 || a > 8 || b < -4 || b > 4) return heldLt(i, j, whole); for (const [id, q] of LIST) if (a >= q[0] && a < q[0] + q[2] && b >= q[1] && b < q[1] + q[3] && (!whole || OLD.has(id))) return id; }
/** 着色器里同样的判断：I 是格子的序号。E 大于 .5 是繁荣纪元 */
export const heldGLSL = `${heldLtGLSL}
bool held(ivec2 I,float E){ivec2 c=I-ivec2(${KT.i},${KT.j});if(c.x<-3||c.x>8||c.y<-4||c.y>4)return heldL(I,E);${LIST.map(([id, q]) => `if(${OLD.has(id) ? '' : 'E<.5&&'}c.x>=${q[0]}&&c.x<${q[0] + q[2]}&&c.y>=${q[1]}&&c.y<${q[1] + q[3]})return true;`).join('')}return false;}`;
