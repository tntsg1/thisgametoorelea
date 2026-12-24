// 手工地点里往下挖的四处：隧道引道、地铁站塌坑、下沉广场、船坞。地面和构件都照这里的尺寸，坑壁那一米多的斜坡藏在挡墙里面。地下水和江水一样高（LV）。
import { mix, noise2 } from '../../../../shared/noise.ts';
import { LV, SPOTS } from './plan.ts';

/** 隧道：引道从 s0 降到 s1，半宽 w；洞口在 s1，往里再挖一段 */
export const RAMP = { s0: -150, s1: 150, w: 14.4, y0: 4.2, y1: -3.4, in: 188 }, rampY = (s: number) => mix(RAMP.y0, RAMP.y1, Math.max(0, Math.min(1, (s - RAMP.s0) / (RAMP.s1 - RAMP.s0))));
/** 地铁：塌坑是个椭圆，露出站厅；东边是有台阶的大出入口 */
export const PIT = { s: 14, t: -16, a: 30, b: 18, y: .35 }, STAIR = { s0: -66, s1: -42, t: 26, w: 5.4, y: .35 };
/** 下沉广场：半长、半宽、地面标高；四周往里再退一圈是店铺 */
export const PLAZA = { a: 50, b: 32, y: .17, deep: 8 }, STEPS = { s0: -50, s1: -33, w: 11 };
/** 船坞：长边沿 t，t0 是坞口（江边），t1 是坞首 */
/** 体育场的球场：沉成一片水塘 */
export const FIELD = { a: 66, b: 46 };
export const DOCK = { s: -110, w: 25, t0: -206, t1: 72, y: -8.2 };

const rect = (s: number, t: number, s0: number, t0: number, s1: number, t1: number) => Math.max(s0 - s, s - s1, t0 - t, t - t1), hole = (d: number, h: number, y: number, w = 1.2) => d <= 0 ? y : d < w ? mix(y, h, d / w) : h;
const DIG: Record<string, (s: number, t: number, h: number) => number> = {
  tunnel: (s, t, h) => hole(rect(s, t, RAMP.s0, -RAMP.w - .8, RAMP.in, RAMP.w + .8), h, Math.min(h, rampY(s) - .15)),
  metro: (s, t, h) => { const u = (s - PIT.s) / PIT.a, v = (t - PIT.t) / PIT.b, d = (Math.hypot(u, v) - 1 + .13 * noise2(s / 9, t / 9, 71)) * PIT.b, a = Math.min(h, hole(d, h, PIT.y + .5 * Math.max(0, noise2(s / 6, t / 6, 72)) + 1.1 * Math.max(0, 1 + d / 5), 2.6)); return Math.min(a, hole(rect(s, t, STAIR.s0, STAIR.t - STAIR.w, STAIR.s1, STAIR.t + STAIR.w), h, STAIR.y - .12)); },
  mall: (s, t, h) => hole(rect(s, t, -PLAZA.a - PLAZA.deep, -PLAZA.b - PLAZA.deep, PLAZA.a + PLAZA.deep, PLAZA.b + PLAZA.deep), h, PLAZA.y + .28 * noise2(s / 17, t / 17, 73)),
  stadium: (s, t, h) => { const d = (Math.hypot(s / FIELD.a, t / FIELD.b) - 1) * FIELD.b, n = noise2(s / 21, t / 21, 74); return Math.min(h, hole(d, h, 1.1 - 1.7 * Math.min(1, Math.max(0, -d / 26 + .5 * n)), 5)); },
  dock: (s, t, h) => Math.min(h, hole(rect(s, t, DOCK.s - DOCK.w - .8, DOCK.t0 - 60, DOCK.s + DOCK.w + .8, DOCK.t1 + .8), h, DOCK.y)),
};
const LOC = new Map(SPOTS.map(q => [q.id, [q.x, q.z, Math.cos(q.r), Math.sin(q.r)]]));
/** 挖过以后的地面高度；没挖到的地方原样返回 */
export function dig(id: string, x: number, z: number, h: number): number { const f = DIG[id]; if (!f) return h; const [a, b, c, d] = LOC.get(id)!, u = x - a, v = z - b; return f(u * c + v * d, v * c - u * d, h); }
export { LV };
