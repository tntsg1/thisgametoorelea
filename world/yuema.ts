// 跃马行省：水坝城一带。底子是真实地形，山谷里本来就有一座水库；这里把水面抬高、把谷口收紧，再把坝下的平原磨平，然后交给 province.ts 算河。
// 依据：水坝城在河谷行省东边的跃马行省，人口六七十万（528、950）。坝和城的样子原文没有写，水位、坝高、城的位置都是推测。
import { clamp, smooth } from '../src/shared/noise.ts';
import { MY } from './kit.ts';
import { near, noise, shaper, type Dem, type P } from './shape.ts';

/** 场地原点（谷口），和 world/layout.py 一致 */ export const SHUIBA: P = [116.262, 30.447];
/** 水库的水面和坝顶（米） */ export const LAKE = 96, CREST = 101.5;
/** 坝轴：从南岸到北岸，米，x 东、y 北，相对原点 */ export const AXIS: P[] = [[-1830, 1890], [-1140, 2840]];
/** 坝下的河：出峡谷，在城里拐两个弯，往东南流进平原 */
export const COURSE: P[] = [[-1485, 2365], [-1240, 2150], [-900, 1860], [-450, 1540], [-100, 1150], [170, 760], [310, 300], [400, -160], [580, -760], [860, -1480], [1260, -2280], [1900, -3000], [2500, -3900], [3000, -5200], [3900, -6900], [5000, -8600]], LEVEL = [46, 45.8, 45.3, 44.7, 44, 43.3, 42.5, 41.7, 40.7, 39.5, 38.3, 37.2, 36, 34.6, 33, 31.6];
export const lvAt = (u: number): number => { const i = Math.min(LEVEL.length - 2, Math.floor(u)); return LEVEL[i] + (LEVEL[i + 1] - LEVEL[i]) * (u - i); };
export const holdYuema = (lon: number, lat: number): number => { const x = (lon - SHUIBA[0]) * MY * .862, y = (lat - SHUIBA[1]) * MY; return 1 - smooth(6500, 9500, Math.hypot(x - 800, y + 600)); };

export function shapeYuema(m: Dem, log: (...a: unknown[]) => void): void {
  const { w, h } = m, k = 240, s = shaper(m, k), { z, each, commit } = s, [a, b] = AXIS, ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey), c0 = (lon: number, lat: number) => Math.floor((m.lat1 - lat) * k) * w + Math.floor((lon - m.lon0) * k);
  /** 坝轴坐标：s 沿坝轴，t 往下游为正 */ const st = (x: number, y: number): P => { const px = x - a[0], py = y - a[1]; return [(px * ex + py * ey) / L, (px * ey - py * ex) / L]; };
  // 坝址：河床两百多米宽，两岸山坡陡，坝顶高程处约七百米宽
  each(SHUIBA[0], SHUIBA[1], 5200, (x, y, v) => { const [u, t] = st(x, y), e = Math.abs(u - L / 2); if (Math.abs(t) > 1500 || e > 1500) return v; const bed = t < 0 ? 52 : 47 - t * .002, wall = bed + Math.max(0, e - 150) * .30 + Math.max(0, e - 420) * .22, f = smooth(1500, 500, Math.abs(t)) * smooth(1500, 700, e); const q = t > 0 || e > 350 ? wall + 14 * noise(x / 420, y / 420, 3.3) * smooth(250, 600, e) : wall; let r = v + (Math.min(Math.max(q, e > 420 ? v * .8 : 0), Math.max(v, q)) - v) * f; if (Math.abs(t) < 330 && e < 620) r = Math.max(r, CREST); return r; });
  // 水面：从谷里往外淹，过不了坝
  { const S = [c0(116.215, 30.49)], on = new Uint8Array(z.length); on[S[0]] = 1; for (let i = 0; i < S.length; i++) { const c = S[i], x = c % w; for (const d of [-w, -1, 1, w]) { const e = c + d; if (e < 0 || e >= z.length || Math.abs(e % w - x) > 1 || on[e] || z[e] >= LAKE - .4) continue; on[e] = 1; S.push(e); } } if (S.length > 1500) throw new Error('水库漏了：' + S.length); for (const c of S) z[c] = LAKE; log('跃马：水库', (S.length * .463 * .399).toFixed(0), '平方公里'); void h; }
  // 坝下的平原：去掉房屋树木的毛刺，从谷口往东南缓缓降低，河在里面切下去四五米
  each(SHUIBA[0], SHUIBA[1], 13000, (x, y, v) => { const [d, u] = near(COURSE, x, y), lv = lvAt(u), far = Math.hypot(x - 1200, y + 1600), f = smooth(9000, 5200, far) * smooth(110, 74, v) * smooth(3100, 2300, y); if (f <= 0) return v; const p = lv + 4.6 + Math.min(9, d * .0021) + 1.3 * noise(x / 1700, y / 1700, 5.1) * smooth(200, 900, d); return v + (p + clamp(v - p, -3, 30) * .3 - v) * f; });
  // 河床：沿着河线的格子降到水面，出水口从坝身正中过，侵蚀那一步才不会把水引到两边的山里去
  each(SHUIBA[0], SHUIBA[1], 11000, (x, y, v) => { const [d, u] = near(COURSE, x, y), [q, t] = st(x, y); if (Math.abs(q - L / 2) < 260 && t > -520 && t < 260) return Math.min(v, LAKE - .3); return d < 250 ? Math.min(v, lvAt(u) + .8) : v; });
  commit();
}
