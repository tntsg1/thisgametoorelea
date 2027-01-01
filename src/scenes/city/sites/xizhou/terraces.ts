// 退台山的形状。西洲楼矮、丘陵多、宜居（265、618）；照这几句推测：战前把整面山坡盖成一级一级后退的住宅，下一层的屋顶是上一层的院子。
// 这里只有形状，地形和模型都用它。
import { noise2 } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';

/** 每级高 3.5 米，往里退 7 米，坡度约 27 度 */
export const STEP = { rise: 3.5, run: 7 } as const;
export interface Mound { id: string; x: number; z: number; /** 长轴朝向 */ a: number; /** 山脊半长、从山脊到山脚的距离 */ L: number; R: number; /** 最下面一级的地面标高 */ y0: number; /** 级数 */ n: number; /** 山沟：朝向、宽窄（弧度）、往里凹多少米 */ cut: [number, number, number][] }
/** 南坡正对黎明城的西边这座在翻新，东边这座还是废墟 */
export const MOUNDS: Mound[] = [{ id: 'hillW', x: -1250, z: 1750, a: .5, L: 140, R: 228, y0: 551, n: 26, cut: [[.62, .1, 30], [2.05, .16, 38], [3.9, .12, 34], [5.35, .09, 26]] }, { id: 'hillE', x: 4050, z: 2150, a: .2, L: 100, R: 212, y0: 556, n: 24, cut: [[1.15, .14, 34], [2.9, .1, 26], [4.4, .17, 40]] }];
/** 从山脚往里多少米，山外是负数。山脊微微弯，边线有进有出 */
export function depth(q: Mound, x: number, z: number): number { const c = Math.cos(q.a), s = Math.sin(q.a), dx = x - q.x, dz = z - q.z, u = dx * c + dz * s, v = dz * c - dx * s - 22 * Math.sin(u / 170); const w = Math.atan2(v, u); let k = 0; for (const [a, b, h] of q.cut) { const t = Math.abs(w - a + (w < a - Math.PI ? Math.PI * 2 : 0)) / b; if (t < 3) k += h * Math.exp(-t * t); } return q.R - Math.hypot(Math.max(0, Math.abs(u) - q.L), v) - k * Math.min(1, Math.hypot(u, v) / 120) + 15 * noise2(u / 140 + q.x * .01, v / 140, 414) + 10; }
/** 第 k 级正面的一圈点。同一个 i 在各级上都朝着同一个方向 */
const memo = new Map<string, P[][]>();
export function rings(q: Mound): P[][] {
  const had = memo.get(q.id); if (had) return had;
  const at = (w: number, d: number): P => { const c = Math.cos(w), s = Math.sin(w); let lo = 0, hi = q.L + q.R + 60; for (let i = 0; i < 22; i++) { const r = (lo + hi) / 2; if (depth(q, q.x + c * r, q.z + s * r) > d) lo = r; else hi = r; } return [q.x + c * lo, q.z + s * lo]; };
  // 按半山腰那一圈等分，每格约 11 米
  const M = 720, mid = Array.from({ length: M + 1 }, (_, i) => at(i / M * Math.PI * 2, q.n * STEP.run * .4)), len = [0]; for (let i = 0; i < M; i++) len.push(len[i] + Math.hypot(mid[i + 1][0] - mid[i][0], mid[i + 1][1] - mid[i][1]));
  const N = Math.round(len[M] / 44) * 4, W: number[] = []; for (let i = 0, j = 0; i < N; i++) { const t = i / N * len[M]; while (len[j + 1] < t) j++; W.push((j + (t - len[j]) / (len[j + 1] - len[j])) / M * Math.PI * 2); }
  const out = Array.from({ length: q.n + 1 }, (_, k) => W.map(w => at(w, k * STEP.run))); memo.set(q.id, out); return out;
}
/** 山脚外 m 米的一圈 */
export const around = (q: Mound, m: number, n = 120): P[] => { const o: P[] = []; for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2, c = Math.cos(w), s = Math.sin(w); let lo = 0, hi = q.L + q.R + 140; for (let j = 0; j < 20; j++) { const r = (lo + hi) / 2; if (depth(q, q.x + c * r, q.z + s * r) > -m) lo = r; else hi = r; } o.push([q.x + c * lo, q.z + s * lo]); } return o; };
/** 618 起联盟在旧地基上盖新房：从朝着黎明城的南坡开始，913 起整座住满（范围是推测） */
export function renewed(q: Mound, x: number, z: number, ch: number): boolean { if (q.id !== 'hillW' || ch < 618) return false; if (ch >= 913) return true; const dx = x - q.x, dz = z - q.z; return (dx * .45 + dz * .89) / (Math.hypot(dx, dz) || 1) > (ch >= 800 ? -.3 : .3); }
/** 山体的地面：各级台地的内角连成的斜面，往下让 80 厘米。h 是原来的地面 */
export function raise(x: number, z: number, h: number): { h: number; d: number; q: Mound } | undefined {
  for (const q of MOUNDS) { if (Math.abs(x - q.x) > q.L + q.R + 30 || Math.abs(z - q.z) > q.L + q.R + 30) continue; const d = depth(q, x, z); if (d <= 0) continue; const w = q.n * STEP.run, t = q.y0 + Math.min(d, w) * STEP.rise / STEP.run + Math.max(0, d - w) * .12 - .8; return { h: Math.max(h, Math.min(t, h + d * 1.6)), d, q }; }
  return undefined;
}
