// 锦川盆地：在 15 角秒底图上把真实山地改成盆地。平地按 src/shared/basin.ts 的高度铺；边上的山按离平地的远近压低，谷底埋进平地里，
// 露出来的就是一座座真实山体剩下的丘陵，越往外越高，二十多公里外回到原样。
import { bank, channel, FOOT, level, rim } from '../src/shared/basin.ts';
import { clamp } from '../src/shared/noise.ts';
import { shaper, type Dem } from './shape.ts';

export function shapeBasin(m: Dem, s: ReturnType<typeof shaper>, log: (...a: unknown[]) => void): void {
  let flat = 0, foot = 0, cut = 0; for (let c = 0; c < s.z.length; c++) { const lon = s.lon(c), lat = s.lat(c); if (lon < 106.88 || lon > 108.92 || lat < 23.78 || lat > 27.3) continue; const e = rim(lon, lat); if (e >= FOOT) continue; const b = bank(lon, lat); if (channel(lon, b.d)) { s.z[c] = b.w + .8; continue; } if (b.d < 0) { /* 南岸：河滩不高过北岸太多，河才不会往回淌 */ if (b.d > -.7 && channel(lon, 0)) s.z[c] = Math.max(s.z[c], b.w + 4 + -b.d * 6); continue; }
    const v = s.z[c], P = level(lon, lat, b), q = clamp(e / FOOT), f = q * q * (1.9 - .9 * q), low = P + Math.max(0, v - P) * f - 34 * (1 - q) ** 1.5 + Math.min(0, v - P) * f, k = 5 + 9 * q, h = clamp(.5 + (low - P) / (2 * k)), t = e <= 0 ? P : v < P ? v + (P - v) * (1 - f) : P + (low - P) * h + k * h * (1 - h);
    s.z[c] = t; if (e <= 0) flat++; else foot++; cut = Math.max(cut, v - t); } log('锦川盆地：平地', (flat * .196).toFixed(0), '平方公里，丘陵', (foot * .196).toFixed(0), '平方公里，最多削', cut.toFixed(0), '米'); void m;
}
