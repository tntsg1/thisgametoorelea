// 开拓城一带：大荒漠东部工业区里，0 号避难所的入口、开拓者号残骸、黑石部落、联盟的营地挤在两三公里之内。坐标 ll:36,6，米，x 向东、z 向南。规划和分期。
// 写到的：黑石部落住在废厂旁边，铁皮窝棚挤成弯弯曲曲的巷子，近两千变种人；两栋斜楼被炮打倒，搭成交错的一道墙，把战场隔开（502、503）；营地离部落一公里左右，三小时搭起来，占地二十亩，五辆工程车停在当中（504、506）；
//   几千亩的漏顶厂房里趴着开拓者号，外壳瘪了、履带断了，附近有船员弄出来的弹坑（504）；工业大厦是“垂直装配工厂”，占地上千亩，地下二层正中是 0 号的电梯（505、506）；旁边嵌着电梯的一片“瓦”，像机库的棚顶（505）；
//   两艘飞艇都被相位炮打下来，裁决者号落向部落那边，正好压在动力室上面，0 号炸掉以后地面塌陷（510、512）；营地边上留下一个深不见底的弹坑（511）；大厦正门的台阶上立着混凝土石碑（514）；营地改名开拓城（515）；
//   城主要扩建，清理附近的掘地兽（548）；滞留的军人等到零件，修好飞艇走了（593）；将近三千人（618）；进入紧急状态（981）；往 13 号避难所去的北路军从这里出发（1045）。
// 推测：各处的方位和相互的朝向，厂房、大厦的尺寸和构造，营地怎么长成城，街和墙，288 号的入口在哪里。开拓者号出事按第 504 章的“半年前”推到第 306 章前后。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { cell, KT, PLOTS, TURN, type PlotId } from '../../../../shared/kaituo.ts';
import type { P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = KT.site, BOX: [number, number, number, number] = [-2300, -1700, 4000, 2100];
/** 三年战争、开拓者号出事、打部落、扎营、伏击、0 号炸掉、收拾战场、改名、飞艇通航、扩建、288 号、裁决者号修好、近三千人、跨大区的中继站、紧急状态、北路军出发 */
export const T = { war: -1, lost: 306, raid: 503, camp: 504, ambush: 510, blast: 512, clear: 513, name: 515, line: 532, grow: 548, gone: 593, three: 618, hub: 849, alarm: 981, march: 1045, calm: 1051 } as const;
export { PLOTS, TURN, clamp, dem, mix, smooth, wn, type P, type PlotId };

/** 一处的中心、朝向、半长半宽（米）。s 顺着街往东，t 往南 */
export interface Lot { id: PlotId; x: number; z: number; a: number; b: number }
export const LOTS = Object.fromEntries((Object.entries(PLOTS) as [PlotId, readonly [number, number, number, number]][]).map(([id, q]) => { const [x, z] = cell(q[0] + q[2] / 2, q[1] + q[3] / 2); return [id, { id, x, z, a: q[2] * 204.26, b: q[3] * 166.2 }]; })) as Record<PlotId, Lot>;
/** 占的格子的外轮廓（四个角，平行四边形），往外推 m 米 */
export const plotPoly = (id: PlotId, m = 0): P[] => { const q = PLOTS[id], u = m / 408, v = m / 333; return [cell(q[0] - u, q[1] + q[3] + v), cell(q[0] + q[2] + u, q[1] + q[3] + v), cell(q[0] + q[2] + u, q[1] - v), cell(q[0] - u, q[1] - v)]; };
const A = cell(0, 0), B = cell(1, 0), C = cell(0, 1), grid = (x: number, z: number): [number, number] => { const i = (x - A[0]) / (B[0] - A[0]); return [i, (z - A[1] - i * (B[1] - A[1])) / (C[1] - A[1])]; };
const HOLD = Object.entries(PLOTS) as [PlotId, readonly [number, number, number, number]][], owner = (i: number, j: number): PlotId | undefined => { for (const [id, q] of HOLD) if (i >= q[0] && i < q[0] + q[2] && j >= q[1] && j < q[1] + q[3]) return id; return undefined; };
/** 归哪一处 */ export const plotAt = (x: number, z: number, m = 0): PlotId | undefined => { const [i, j] = grid(x, z), a = owner(Math.floor(i), Math.floor(j)); if (a || !m) return a; const u = m / 408, v = m / 333; for (const s of [-1, 1]) for (const t of [-1, 0, 1]) { const q = owner(Math.floor(i + s * u), Math.floor(j + t * v)) ?? owner(Math.floor(i + t * u), Math.floor(j + s * v)); if (q) return q; } return undefined; };
/** 离自己这一处的边多远（米），邻处不算 */ export const rim = (id: PlotId, x: number, z: number): number => { const [i, j] = grid(x, z), q = PLOTS[id]; return Math.min((i - q[0]) * 407.4, (q[0] + q[2] - i) * 407.4, (j - q[1]) * 333.3, (q[1] + q[3] - j) * 333.3); };
/** 离占的格子的边多远：里面为正，外面为负 */
export function depth(x: number, z: number): number {
  const [i, j] = grid(x, z), I = Math.floor(i), J = Math.floor(j), me = !!owner(I, J); let d = me ? 320 : 400;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b || !!owner(I + a, J + b) === me) continue; const u = a ? (a > 0 ? 1 - (i - I) : i - I) * 407.4 : 0, v = b ? (b > 0 ? 1 - (j - J) : j - J) * 333.3 : 0; d = Math.min(d, Math.hypot(u, v)); } return me ? d : -d;
}
export const weightAt = (x: number, z: number): number => x < BOX[0] + 60 || x > BOX[2] - 60 || z < BOX[1] + 60 || z > BOX[3] - 60 ? 0 : smooth(-7, 13, depth(x, z) + 3 * wn(x, z, 26, 3));

// ───────── 地面 ─────────
/** 营地和后来的城：把起伏压掉一半 */ const TY = dem(LOTS.town.x, LOTS.town.z);
export const plain = (x: number, z: number): number => { const h = dem(x, z), q = LOTS.town, d = Math.max(Math.abs(x - q.x) - q.a, Math.abs(z - q.z) - q.b); return d > 60 ? h : mix(mix(h, TY, .6), h, smooth(-40, 60, d)); };
/** 三个坑：核弹坑、营地边上打出来的深坑、动力室塌陷。[x, z, 半径] */
export const NUKE: [number, number, number] = [LOTS.pit.x, LOTS.pit.z, 126], DEEP: [number, number, number] = [LOTS.field.x + 96, LOTS.field.z + 14, 46], SINK: [number, number, number] = [LOTS.crash.x - 30, LOTS.crash.z - 26, 104];
/** 坑里低多少、坑沿高多少。steep 越大壁越陡 */
export const bowl = (x: number, z: number, c: readonly number[], deep: number, lip: number, steep: number, rough = .1): number => { const R = c[2], q = Math.hypot(x - c[0], z - c[1]) / R * (1 + rough * wn(x, z, R * .8, 61) + rough * .5 * wn(x, z, R * .28, 62)); return q > 2.4 ? 0 : q < 1 ? -deep * (1 - q ** steep) + lip * q ** 6 : lip * ((2.4 - q) / 1.4) ** 2.2; };
/** 部落底下的洞口 */ export const DEN: [number, number, number] = [LOTS.tribe.x - 214, LOTS.tribe.z + 62, 13];
