// 双精度三维向量小工具。世界坐标超出单精度范围，镜头和裁剪都用这里的函数，不用 Three.js 的 Vector3。
import type { V3 } from './geo.ts';
export const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: ArrayLike<number>) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: ArrayLike<number>): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: ArrayLike<number>, b: ArrayLike<number>): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const add = (a: ArrayLike<number>, b: ArrayLike<number>, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: ArrayLike<number>, b: ArrayLike<number>): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: ArrayLike<number>, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
/** 绕单位轴 k 转 t 弧度 */
export const rotate = (v: ArrayLike<number>, k: ArrayLike<number>, t: number): V3 => { const c = Math.cos(t), s = Math.sin(t), d = dot(k, v) * (1 - c), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
/** 把单位向量 a 转到 b 的最短旋转：返回轴和角 */
export const arc = (a: ArrayLike<number>, b: ArrayLike<number>): { k: V3; t: number } | undefined => { const c = cross(a, b), s = len(c); return s < 1e-15 ? undefined : { k: scale(c, 1 / s), t: Math.atan2(s, dot(a, b)) }; };
/** 当地东、北方向；极点处取固定方向，不出现非数 */
export const eastNorth = (u: ArrayLike<number>): [V3, V3] => { const c = Math.hypot(u[0], u[2]), e: V3 = c < 1e-9 ? [1, 0, 0] : [u[2] / c, 0, -u[0] / c]; return [e, cross(u, e)]; };
/** 射线与球心在原点、半径 r 的球的交点距离；far 取远交点 */
export const raySphere = (o: ArrayLike<number>, d: ArrayLike<number>, r: number, far = false): number | undefined => { const b = dot(o, d), q = b * b - (dot(o, o) - r * r); if (q < 0) return; const s = Math.sqrt(q), t = far ? -b + s : -b - s; return t > 0 ? t : undefined; };
