// 岩壁网格两头以外、以及远处网格还没加载时，崖面是普通地形，颜色跟着卫星底图走，和红褐色的岩层对不上。
// 这里按同一条崖面剖面，把每层岩石的颜色画到地面贴图上：平面上的一条带子对应崖上的一层。
import type { GroundOverlay } from '../../../contracts/world.ts';
import { MAT } from '../../shared/style.ts';
import { rng, smooth } from '../../shared/noise.ts';
import { CITY, SITE, backAt, footA, front1, fromAxis, frontW, frontX, side1, yardW } from './plan.ts';

const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mixc = (a: string, b: string, t: number) => { const p = hex(a), q = hex(b); return p.map((v, i) => v + (q[i] - v) * t); };
const MEAN = mixc(MAT.sand, MAT.soil, .5), ROCKS = [mixc(MAT.sand, MAT.soil, .45), mixc(MAT.rust, MAT.soil, .55), mixc(MAT.soil, MAT.graphite, .45), mixc(MAT.sand, MAT.soil, .2), mixc(MAT.sand, MAT.soil, .35)];
/** 二十一米一层，颜色和岩壁材质是同一组 */
const N = 27, TONE = (() => { const r = rng(4471); return Array.from({ length: N }, () => { const q = r(), c = ROCKS[q < .34 ? 0 : q < .56 ? 1 : q < .72 ? 2 : q < .86 ? 3 : 4], k = .84 + r() * .26; return `rgb(${MEAN.map((v, i) => Math.round((v + (c[i] - v) * .55) * k)).join(' ')})`; }); })();
/** 一段崖面：沿程每隔几米一列，每列从崖脚到崖顶 N+1 个点 */
interface Sheet { p: Float32Array; n: number; al: Float32Array; box: number[] }
let sheets: Sheet[] | undefined;
function sheet(n: number, at: (i: number, k: number) => readonly number[], al: (i: number) => number): Sheet { const p = new Float32Array(n * (N + 1) * 2), a = new Float32Array(n), box = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { a[i] = al(i); for (let k = 0; k <= N; k++) { const q = at(i, k / N), o = (i * (N + 1) + k) * 2; p[o] = q[0]; p[o + 1] = q[1]; box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[1]); box[2] = Math.max(box[2], q[0]); box[3] = Math.max(box[3], q[1]); } } return { p, n, al: a, box }; }
const build = (): Sheet[] => [1, -1].flatMap(s => [
  sheet(112, (i, k) => { const z = (640 + i * 24) * s; return [frontX(z) - frontW(z) + backAt(front1(z), k), z]; }, i => yardW(-900, 640 + i * 24)),
  sheet(260, (i, k) => { const l = CITY + 60 + i * 44; return fromAxis(l, (footA(l, s) + backAt(side1(l, s), k)) * s); }, i => 1 - smooth(14600, 16400, CITY + 60 + i * 44)),
]);
export const cliffPaint: GroundOverlay = { id: 'rift:cliffs', siteKey: SITE, bounds: [-900, -10200, 11600, 4200], order: 29, draw(c, v) {
  if (v.pxPerM < .008) return; const m = 60; c.save(); for (const q of sheets ??= build()) { if (q.box[0] > v.maxX + m || q.box[2] < v.minX - m || q.box[1] > v.maxZ + m || q.box[3] < v.minZ - m) continue; const W = N + 1;
    // 只画和这张贴图沾边的几列；沿程渐隐，按八列一段给透明度
    for (let i0 = 0; i0 + 1 < q.n; i0 += 8) { const i1 = Math.min(q.n - 1, i0 + 8), al = q.al[(i0 + i1) >> 1]; if (al < .02) continue; let hit = false; for (let i = i0; i <= i1 && !hit; i += 2) for (const k of [0, N]) { const o = (i * W + k) * 2; if (q.p[o] > v.minX - 420 && q.p[o] < v.maxX + 420 && q.p[o + 1] > v.minZ - 420 && q.p[o + 1] < v.maxZ + 420) hit = true; } if (!hit) continue; c.globalAlpha = .9 * al;
      for (let k = 0; k < N; k++) { c.fillStyle = TONE[k]; c.beginPath(); for (let i = i0; i <= i1; i++) { const o = (i * W + k) * 2; if (i > i0) c.lineTo(q.p[o], q.p[o + 1]); else c.moveTo(q.p[o], q.p[o + 1]); } for (let i = i1; i >= i0; i--) { const o = (i * W + k + 1) * 2; c.lineTo(q.p[o], q.p[o + 1]); } c.closePath(); c.fill(); } }
  } c.restore(); } };
