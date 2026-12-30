// 市中心母巢的身体露在地面上的部分（263–640 章活着，640 章起枯死）。
// 原文：身体横跨数公里（637），遍布整个市中心的地下，和这片土地融为一体，前人找到的每个坐标都只是它的一部分（635、636）；菌体猩红（637）；养分都供给了北二环的西娅（637）；
// 坑里空旷，坑底什么都没有（635，这一条按用户的要求没有照做）；别处的大母巢会和钢筋混凝土长在一起，盖住半个城区（145）。
// 推测：坑里露出一颗巨大的肉球（见 HEART），十几条粗根从它底下伸出来，越过坑沿，顺着街道往外伸几公里，路上绞住高楼往上爬，楼与楼之间拉着菌索。根数、粗细、走向、高度都没有写。
// 这个文件只有走向和粗细（贴图、楼的染色、网格共用），网格在 body.ts。
import { clamp, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { CENTER } from '../../plan.ts';
import { Path, type P } from '../../poly.ts';
import { WELL } from '../../../../shared/maw.ts';

const { sin, cos, PI, hypot, max } = Math, TAU = PI * 2;
export const STEP = 50;
/** 弹坑里露出地面的本体，一颗心脏模样的巨大肉球：中心、球心离坑底多高、水平半径、竖向半径。原文写坑里空旷、身体埋在地下（635、636），露出地面是按用户的要求做的；
 * 样子参照第 509 章另一座露在外面的母巢：暗红色，像心脏一样鼓动，连着触须和卵泡。大小是推测。偏在井的东边，井和第 636 章的巨口都在它脚下 */
export const HEART = { x: CENTER[0] + 430, z: CENTER[1] - 40, y: 430, r: 800, h: 880, foot: 640 };
/** 一条根：每 50 米一个点，w 是半宽。主根从肉球底下出来，前 k0 个点在坑里 */
export interface Root { p: P[]; w: number[]; seed: number; k0: number }
/** 绞着高楼往上爬的一束：h 是高，r 是束的半径 */
export interface Climb { x: number; z: number; h: number; r: number; seed: number }
/** 绕开的手工地点：中心和半径（相对市中心） */ const KEEP: [number, number, number][] = [[494, -4589, 330], [-5245, -4457, 420], [2950, -7460, 950]];
const clear = (x: number, z: number, w: number) => KEEP.every(([a, b, r]) => hypot(x - CENTER[0] - a, z - CENTER[1] - b) > r + w);
const grow = (x: number, z: number, a: number, L: number, W: number, seed: number, tip: number): Root => { const p: P[] = [], w: number[] = [], n = Math.round(L / STEP); for (let i = 0; i <= n; i++) { const t = i / n, h = W * (1 - t) ** .8 + tip; if (i > 3 && !clear(x, z, h)) break; p.push([x, z]); w.push(h * (1 + .22 * noise2(i / 5, seed, 141))); a += .2 * noise2(i / 6, seed, 142) + .09 * noise2(i / 2.2, seed, 143); x += cos(a) * STEP; z += sin(a) * STEP; } w[w.length - 1] = 3; return { p, w, seed, k0: 0 }; };
/** 从肉球脚下到坑沿的一段，绕开那口井 */
const link = (t: Root): Root => { const [x1, z1] = t.p[0], a = Math.atan2(z1 - HEART.z, x1 - HEART.x), x0 = HEART.x + cos(a) * (HEART.foot - 90), z0 = HEART.z + sin(a) * (HEART.foot - 90), n = max(2, Math.round(hypot(x1 - x0, z1 - z0) / STEP)), p: P[] = [], w: number[] = []; for (let i = 0; i < n; i++) { const u = i / n, o = 75 * sin(PI * u) * noise2(u * 2.2, t.seed, 147), W = t.w[0] * (1.35 - .35 * u); let x = x0 + (x1 - x0) * u - sin(a) * o, z = z0 + (z1 - z0) * u + cos(a) * o; const e = hypot(x - WELL.x, z - WELL.z), m = 150 + W; if (e < m) { x = WELL.x + (x - WELL.x) / e * m; z = WELL.z + (z - WELL.z) / e * m; } p.push([x, z]); w.push(W * (1 + .2 * noise2(i / 4, t.seed, 148))); } return { p: [...p, ...t.p], w: [...w, ...t.w], seed: t.seed, k0: n }; };
export const ROOTS: Root[] = (() => {
  const out: Root[] = [], r = rng(6370), N = 13; for (let k = 0; k < N; k++) {
    const north = k === 0, a = north ? -PI / 2 + .04 : -PI / 2 + (k + (r() - .5) * .5) / N * TAU, W = north ? 150 : 88 + r() * 80, L = north ? 2750 : 2700 + r() * 2300, t = grow(CENTER[0] + cos(a) * 1440, CENTER[1] + sin(a) * 1440, a, L, W, k + 1, 10); out.push(link(t));
    const nb = 2 + Math.floor(r() * 2); for (let b = 0; b < nb; b++) { const i = Math.floor((.2 + (b + r() * .7) / nb * .6) * t.p.length); if (i < 2 || i + 2 > t.p.length) continue; const [x, z] = t.p[i], q = t.p[i + 1], s = b % 2 ? 1 : -1, d = Math.atan2(q[1] - z, q[0] - x) + s * (.55 + r() * .45), u = grow(x, z, d, L * (.28 + r() * .3), t.w[i] * .62, k * 10 + b + 50, 7); out.push(u); if (u.p.length > 16) { const j = Math.floor(u.p.length * (.35 + r() * .3)), [x1, z1] = u.p[j], q1 = u.p[j + 1]; out.push(grow(x1, z1, Math.atan2(q1[1] - z1, q1[0] - x1) - s * (.6 + r() * .5), L * .22, u.w[j] * .6, k * 10 + b + 200, 5)); } }
  } return out;
})();
export const CLIMBS: Climb[] = (() => { const o: Climb[] = [], r = rng(6371); for (const q of ROOTS) for (let i = q.k0 + 6 + Math.floor(r() * 6); i < q.p.length - 5; i += 9 + Math.floor(r() * 11)) { const w = q.w[i]; if (w < 24) break; const [x, z] = q.p[i]; if (o.some(c => hypot(c.x - x, c.z - z) < 330)) continue; o.push({ x: x + (r() - .5) * w * .6, z: z + (r() - .5) * w * .6, h: 260 + r() ** 1.4 * 640 * clamp(w / 90, .55, 1), r: 22 + w * .2, seed: Math.floor(r() * 1e5) }); } return o; })();
/** 离根有多远：d 到中线，v 是那里的半宽 */ const near = new Path(ROOTS.map(q => q.p), 420); const wide = new Map<string, number>(); for (const q of ROOTS) q.p.forEach((p, i) => { const k = p[0] + ',' + p[1]; wide.set(k, max(wide.get(k) ?? 0, q.w[i])); });
/** 根压住和爬满的地方，0–1 */
export function rootAt(x: number, z: number): number { const h = smooth(1180, 640, hypot(x - HEART.x, z - HEART.z)); return max(h, along(x, z)); }
function along(x: number, z: number): number { const q = near.near(x, z); if (!q) return 0; const a = near.a[q.i], w = wide.get(a[0] + ',' + a[1]) ?? 10; return smooth(w * 1.25 + 190, w * .9, q.d); }
