// 猛犸州：婆罗行省的东北角。底子是真实地形，只修猛犸城一带的岸线、临海的高地和进港的水道，再交给 province.ts 算河。
// 依据：猛犸城在州的东海岸，离银月湾不到六百公里（779）；新港口建在塔桑河的出海口（772）；海轮能靠岸，有深水港（785）；工厂在临海地势较高的地方（809）。
// 推测：放在河口最外面的西岸；高地是真实地图上的老沙堤，加高了三四米；进港水道的走线和深度。
import { clamp, smooth } from '../src/shared/noise.ts';
import { MY } from './kit.ts';
import { away, blobs } from './plain.ts';
import { near, noise, shaper, type Dem, type P } from './shape.ts';

/** 和 world/layout.py 一致 */ export const MENGMA: P = [87.90, 21.81];
export const holdMengma = (lon: number, lat: number): number => Math.abs(lat - MENGMA[1]) > .14 || Math.abs(lon - MENGMA[0]) > .15 ? 0 : 1 - smooth(9500, 13500, Math.hypot((lon - MENGMA[0]) * .9285, lat - MENGMA[1]) * MY);

/** 岸线：西南到东北，海在东南。米，x 东、y 北 */
export const MCOAST: P[] = [[-15800, -13400], [-12600, -12100], [-9300, -10650], [-6700, -8500], [-4700, -6550], [-2950, -4650], [-1450, -3000], [250, -1500], [2150, -20], [3900, 1550], [5500, 3300], [7000, 5150], [8300, 7050], [9500, 9300], [10800, 12000], [12200, 15200]];
/** 临海的高地：走线、半宽、比海面高多少 */ export const MRIDGE: P[] = [[-7600, -7300], [-5600, -5600], [-3700, -3750], [-2300, -2350]], RW = 1150, RH = 10.2;
/** 进港水道：从码头前沿到河口外的深水 */ export const MCHAN: P[] = [[1150, -1850], [2300, -3000], [4300, -5200], [6900, -8200], [9800, -11600], [12600, -14700]];

export function shapeMengma(m: Dem, log: (...a: unknown[]) => void): void {
  const { w, h } = m, k = 240, { z, each, commit } = shaper(m, k);
  // 底图近岸有错误的深坑，按离岸远近给水深一个上限；河口的主槽是真的，留着
  { const main = new Uint8Array(z.length); blobs(w, h, c => z[c] > 0, q => { if (q.length > 1500) for (const c of q) main[c] = 1; }); const off = away(w, h, c => main[c] === 1, 20), KM = MY / k / 1000 * .96; let n = 0;
    for (let c = 0; c < z.length; c++) if (z[c] < 0) { const D = off[c] * KM, v = D < 6 ? -(9 + 6 * D) : -1e9; if (z[c] < v) { z[c] = v; n++; } } log('猛犸：近岸错误的深坑削平', n, '格'); }
  each(MENGMA[0], MENGMA[1], 19000, (x, y, v) => {
    const f = smooth(17500, 12500, Math.hypot(x, y)); if (f <= 0) return v; const co = MCOAST, [d, u] = near(co, x, y), i = Math.min(co.length - 2, Math.floor(u)), a = co[i], b = co[i + 1], land = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0; let q: number;
    if (land) { const [r] = near(MRIDGE, x, y), p = Math.min(1.9, .5 + d * .008) + Math.min(2.1, d * .0006) + .5 * noise(x / 1700, y / 1700, 4.7) * smooth(250, 1000, d); q = p + clamp(v - p, -.6, 5) * .22; q = Math.max(q, q + (RH + .7 * noise(x / 900, y / 900, 2.2) - q) * (1 - smooth(RW * .55, RW * 1.45, r)) * smooth(60, 420, d)); }
    else { const [c] = near(MCHAN, x, y), s = -Math.min(7, .7 + d * .0042), t = Math.min(v, s); q = d < 2600 ? s + (t - s) * smooth(900, 2600, d) : t; q = Math.min(q, -13 * (1 - smooth(260, 620, c)) + -.7); }
    return v + (q - v) * f; }); log('猛犸：城的岸线、高地、水道');
  commit();
}
