// 占位记号：人、树、圆柱、圆台这些没有箱体的东西站在哪里。free() 找空地时一起避开，免得把椅子摆到人身上、让人站进柱子里。
import type { Kit } from '../kit.ts';
const AT = new WeakMap<Kit, number[]>();
/** 记下一处：楼面坐标 (x, z)，半径 r，脚底离楼面 y。重复用的部件里面不记，那里的坐标不是楼面的 */
export const note = (k: Kit, x: number, z: number, r: number, y = 0): undefined => { if (k['rec']) return; const [X, Y, Z] = k.w(x, y, z); let q = AT.get(k); if (!q) AT.set(k, q = []); q.push(X, Z, r, Y); };
/** 楼面标高 Y 上记过的地方：[x, z, r, y, …] */ export const noted = (k: Kit) => AT.get(k) ?? [];
