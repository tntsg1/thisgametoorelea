// 海涯行省：书里写到的几处地方，先把 15 角秒底图修出合适的地势，再交给 province.ts 算河。
// 真实地形大多合用，只动七处：十峰山和它两边的河、海北市的缓坡平地、莱山市的山脚平地、一号定居点的海湾和两座丘陵、十号定居点的小湾、岩山市的盆地、发光海的弹坑。依据见 docs/cloud/资料-海涯行省.md，具体形状是推测。
import { clamp, G, gnoise3, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { MY } from './kit.ts';
import { away, blobs } from './plain.ts';

/** province.ts 读进来的底图：每度 k 格，行从北到南，data 乘 scale 是米 */
export interface Dem { w: number; h: number; lon0: number; lat1: number; data: Int16Array; scale?: number }
type P = readonly [number, number];
const noise = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
/** 到多边形边界的距离（米），里面为负 */
function sd(poly: readonly P[], x: number, y: number): number { let d = 1e18, s = 1; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) s = -s; } return s * Math.sqrt(d); }

export function shapeHaiya(m: Dem, log: (...a: unknown[]) => void): void {
  const { w, h, data } = m, SC = m.scale ?? 1, k = Math.round(w / 14.2), z = Float32Array.from(data, v => v * SC); if (k !== 240) throw new Error('海涯的底图要 15 角秒');
  // 底图的海湾里有几处错误：紧挨着岸就深六七十米。按离岸远近给水深一个上限；西边的内海本来就浅，管得远一些
  { const main = new Uint8Array(z.length); blobs(w, h, c => z[c] > 0, q => { if (q.length > 3000) for (const c of q) main[c] = 1; }); const off = away(w, h, c => main[c] === 1, 200), KM = MY / k / 1000 * .95; let n = 0; for (let c = 0; c < z.length; c++) { if (z[c] >= 0) continue; const lon = m.lon0 + (c % w + .5) / k, lat = m.lat1 - ((c / w | 0) + .5) / k, D = off[c] * KM, v = lon < 109.3 && lat > 20.5 ? D < 40 ? -(5 + D) : -1e9 : D < 6 ? -(12 + 7 * D) : -1e9; if (z[c] < v) { z[c] = v; n++; } } log('海涯：近岸错误的深坑削平', n, '格'); }
  /** 以一点为原点，半径 rad 米以内的格子都改一遍：x 东、y 北（米） */
  const each = (lon: number, lat: number, rad: number, f: (x: number, y: number, z: number, c: number) => number) => { const c = Math.cos(lat * D2R) * MY, X = (lon - m.lon0) * k, Y = (m.lat1 - lat) * k, rx = rad / c * k, ry = rad / MY * k; for (let j = Math.max(0, Math.ceil(Y - ry - .5)); j < Math.min(h, Y + ry); j++) for (let i = Math.max(0, Math.ceil(X - rx - .5)); i < Math.min(w, X + rx); i++) { const x = (i + .5 - X) / k * c, y = (Y - j - .5) / k * MY, q = j * w + i; if (x * x + y * y < rad * rad) z[q] = f(x, y, z[q], q); } };
  /** 一片缓坡平地：r 以内只留 keep 成的起伏，到 r + fade 回到原样。lv 是中心海拔，se、sn 是往东、往北每米升多少；dome 让中间略高，溪流从两边绕过去 */
  const flat = (lon: number, lat: number, r: number, fade: number, lv: number, o: { keep?: number; se?: number; sn?: number; dome?: number } = {}) => each(lon, lat, r + fade, (x, y, v) => { const d = Math.hypot(x, y), p = lv + x * (o.se ?? 0) + y * (o.sn ?? 0) + (o.dome ?? 0) * (1 - smooth(0, r + fade * .6, d)); return v + (p + (v - p) * (o.keep ?? .08) - v) * (1 - smooth(r, r + fade, d)); });

  // ── 十峰山：真实地形在这里是红水河的宽谷，书里是南北走向、八十里长的一串高山，翻过去才到海涯。大河改走山北（过河就是山），山东侧留一条谷地给莱山市流出来的河 ──
  { const LO = 107.9914, LA = 23.78, kc = Math.cos(LA * D2R) * MY, at = (lon: number, lat: number): P => [(lon - LO) * kc, (lat - LA) * MY];
    // 峰名、位置、海拔。有名字的五座按书里的距离，别的五座是补的（推测）
    const PK: [string, P, number][] = [['府山', at(107.9918, 23.9493), 1240], ['黑云峰', at(107.9916, 23.8954), 1660], ['断刃山', at(107.9914, 23.8326), 1430], ['', at(107.967, 23.813), 1620], ['', at(108.009, 23.792), 1780], ['血山', at(107.9912, 23.7698), 2960], ['', at(108.011, 23.744), 1880], ['', at(107.968, 23.728), 1540], ['', at(107.999, 23.711), 1290], ['莱山', at(107.975, 23.695), 1010]];
    /** 到折线的距离和走到第几段 */ const near = (l: readonly P[], x: number, y: number): [number, number] => { let d = 1e18, u = 0; for (let i = 0; i + 1 < l.length; i++) { const ex = l[i + 1][0] - l[i][0], ey = l[i + 1][1] - l[i][1], t = clamp(((x - l[i][0]) * ex + (y - l[i][1]) * ey) / (ex * ex + ey * ey)), q = (x - l[i][0] - ex * t) ** 2 + (y - l[i][1] - ey * t) ** 2; if (q < d) { d = q; u = i + t; } } return [Math.sqrt(d), u]; };
    const line = PK.map(q => q[1]), wei = [at(107.690, 23.955), at(107.735, 23.962), at(107.785, 23.99), at(107.835, 23.97), at(107.885, 23.998), at(107.94, 24.006), at(107.992, 24.003), at(108.03, 23.972), at(108.052, 23.935), at(108.075, 23.912)], /* 莱山河：从城西北绕过去，贴着矮丘南脚往东，再沿山东侧往北 */ lai = [at(107.9191, 23.5444), at(107.9293, 23.5581), at(107.9363, 23.5746), at(107.9387, 23.5912), at(107.9505, 23.6034), at(107.9677, 23.6106), at(107.9866, 23.6156), at(108.0054, 23.6192), at(108.0243, 23.6236), at(108.044, 23.655), at(108.052, 23.69), at(108.066, 23.742), at(108.086, 23.79), at(108.091, 23.83)], LL = [211.5, 209, 206.5, 204, 201.5, 198.5, 195, 191.5, 187.5, 184.5, 181, 178, 175, 173];
    /** 原来穿过莱山市的河床垫平 */ const bed = [at(107.9363, 23.5502), at(107.9457, 23.5420), at(107.9677, 23.5473), at(107.9771, 23.5531), at(107.9803, 23.5602), at(107.9929, 23.5718), at(108.0023, 23.5818), at(108.0109, 23.5912), at(108.0180, 23.6005), at(108.0227, 23.6106)], BL = [216, 214, 209, 207, 206, 204, 202, 200, 198, 196];
    /** 从莱山东麓下来进城的谷地 */ const dale = [at(108.004, 23.690), at(108.012, 23.668), at(108.011, 23.645), at(108.018, 23.622)], DL = [262, 226, 208, 194], lerp = (l: number[], u: number) => { const i = Math.min(l.length - 2, Math.floor(u)); return l[i] + (l[i + 1] - l[i]) * (u - i); };
    each(LO, LA, 44000, (x, y, v) => {
      const [dw, uw] = near(wei, x, y), [dl, ul] = near(lai, x, y), [d, u] = near(line, x, y), n1 = noise(x / 3600, y / 3600, 4.4), n2 = noise(x / 1500, y / 1500, 7.3), lw = 203 - 35 * uw / (wei.length - 1), ll = lerp(LL, ul), [db, ub] = near(bed, x, y), lb = lerp(BL, ub); if (v < lb) v += (lb - v) * smooth(1700, 700, db);
      // 西边原来的河谷垫成朝北的缓坡，水往新河道里流
      if (x < 1500 && y > -14000 && y < 21000 && x > -31000) { const low = 206 + Math.min(dw, 26000) * .0016, k = smooth(1500, -500, x) * smooth(-14000, -11000, y); if (v < low + 20) v += (low + (v - 180) * .12 - v) * k * smooth(low + 20, low, v); }
      // 山体：峰是一座座锥，峰间的鞍部降到六成；山脚曲曲折折，支脊往两边伸
      const i = Math.min(PK.length - 2, Math.floor(u)), t = u - i, a = PK[i][2], b = PK[i + 1][2], cr = Math.min(a, b) * .60 + (Math.max(a, b) - Math.min(a, b)) * .12 * (a > b ? 1 - t : t), W = 3300 + cr * 2.2, q = d / W * (1 + .55 * n1 + .28 * n2), body = q < 1 ? cr * (1 - q) ** 1.15 : 0; let m = body;
      for (const [, c, H] of PK) { const r = Math.hypot(x - c[0], y - c[1]) * (1 + .22 * n1 + .16 * n2), R = 1500 + H * 1.55; if (r < R) m = Math.max(m, H * (1 - r / R) ** 1.22 * (.86 + .14 * smooth(0, 900, r)) + H * .14 * Math.exp(-r / 420)); }
      // 莱山和城之间：几列一两百米的矮丘，中间一条进城的谷地
      { const lat = LA + y / MY, k = smooth(23.624, 23.636, lat) * smooth(23.700, 23.672, lat) * smooth(-7200, -4600, x) * smooth(6200, 3800, x); if (k > 0) { const [dd, ud] = near(dale, x, y), n3 = noise(x / 1350, y / 1000, 6.1), n4 = noise(x / 560, y / 640, 1.7), h0 = 196 + (lat - 23.624) / .06 * 46, hill = Math.max(0, 70 + 330 * n3 + 190 * n4), t = h0 + hill * smooth(260, 1100, dd * (1 + .5 * n2)), f = lerp(DL, ud); v += (t + (v - t) * .3 - v) * k; if (dd < 900 && v > f) v = f + (v - f) * smooth(180, 900, dd * (1 + .4 * n2)); } }
      if (m > 0) { const rid = 1 - Math.abs(noise(x / 1700, y / 1250, 2.9)) * 2.4, g = 170 + m * (.90 + .17 * rid); const k = Math.max(0, g - v); v += k * smooth(0, 160, m); }
      // 两条河谷：谷底几百米宽，两壁到处不一样陡
      const cut = (D: number, L: number, half: number) => { const e = Math.max(0, D - half * (1 + .5 * n2)), top = L + 2 + e * (.13 + .10 * n1) + e * e * 5e-5; if (v > top) v = top + (v - top) * smooth(1600, 4200, e); };
      cut(dw, lw, 620); cut(dl, ll, 700); return v; });
    log('海涯：十峰山，最高', Math.max(...PK.map(q => q[2])), '米'); }

  // ── 海北市：废城半径约五公里，北高南低；城南推平的机场在往南四公里 ──
  flat(108.1, 22.6, 5400, 3600, 154, { sn: .0042, dome: 7, keep: .07 }); flat(108.1604, 22.6432, 900, 1100, 171, { keep: .1 });
  // ── 莱山市：十峰山脚下。山、温泉和工业园都照真实地形，只把城区那块磨平 ──
  flat(107.9904, 23.5544, 2300, 2200, 203, { sn: -.001, se: .0008, keep: .22 });
  // ── 一号定居点：面南的海湾，湾头是登陆的滩，北边和东边是能盖城的平原 ──
  { const bay: P[] = [[-3500, -1250], [-2900, -720], [-1800, -400], [0, -270], [1600, -330], [2700, -600], [3500, -1150], [4100, -1900], [4500, -2700], [3700, -3500], [3900, -4500], [4300, -5400], [3300, -6300], [3100, -7400], [4300, -8800], [6500, -10600], [9500, -12600], [10500, -16500], [-11000, -16500], [-9500, -11500], [-7200, -8800], [-5200, -6900], [-4200, -5600], [-4600, -4300], [-3900, -3200], [-4100, -2100]];
    each(108.4, 21.65, 15500, (x, y, v) => { const head = smooth(-1300, -500, y) * (1 - smooth(2600, 3600, Math.abs(x))), wob = (470 * noise(x / 4100, y / 4100, 3.7) + 300 * noise(x / 1700, y / 1700, 5.2) + 150 * noise(x / 760, y / 760, 8.1)) * (1 - .8 * head), d = sd(bay, x, y) + wob;
      if (d < 0) return Math.min(v, -Math.min(13.5 - 4 * smooth(-9000, -13500, y), .5 - d * .0105));
      // 平原：从滩头往里慢慢升高，一直铺到城东
      const east = smooth(9500, 6500, x) * smooth(-4300, -3000, x) * smooth(5600, 3800, y) * smooth(-900, -500, y), p = 2.4 + Math.min(9, d * .0021) + 1.1 * noise(x / 1500, y / 1500, 1.3) * smooth(300, 1200, d); if (east > 0) v += (p + clamp(v - p, -1, 14) * .16 - v) * east;
      return d < 500 && v > 0 ? Math.min(v, 1.6 + d * .03 + Math.max(0, d - 200) * .1) : v; }); }
  // 堡垒镇：两座丘陵夹着的一块平地，在一号以北约六公里
  each(108.3845, 21.704, 3200, (x, y, v) => { const hill = (cx: number, cy: number, a: number, sx: number, sy: number) => a * Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2), d = Math.hypot(x, y * .8), p = 13 + y * .002, t = v + (p + (v - p) * .15 - v) * (1 - smooth(500, 1300, d)); return Math.max(t, 0) + hill(-1220, 150, 88, 430, 780) + hill(1260, -120, 74, 420, 700) + hill(1500, 1500, 42, 420, 420); });
  // ── 十号定居点：礁石海岸上朝南的小湾，金色海岸号搁在湾西头的沙滩上 ──
  { const cove: P[] = [[-6500, -150], [-4600, -190], [-3300, -330], [-2200, -455], [-1100, -455], [-200, -400], [550, -510], [1000, -860], [1150, -1350], [700, -1800], [-150, -1950], [-800, -2350], [-1700, -2300], [-2350, -2800], [-3500, -2750], [-4100, -3400], [-5300, -3800], [-6500, -3500]];
    each(112.3, 21.52, 7000, (x, y, v) => { const d = sd(cove, x, y) + (330 * noise(x / 1900, y / 1900, 5.5) + 190 * noise(x / 800, y / 800, 2.8)) * smooth(-550, -1300, y); if (d < 0) return Math.min(v, -Math.min(9, .5 - d * .009)); if (y > -600) { const r = Math.hypot(x + 300, y - 100), p = 3.2 + Math.min(7, d * .0075) + Math.max(0, x + 2600) * .0004; v += (p + (v - p) * .12 - v) * (1 - smooth(1300, 2300, r)); if (d < 420 && v > 0) v = Math.min(v, 1.7 + d * .012); } return v; });
    flat(112.3194, 21.6999, 550, 800, 15, { keep: .15 }); }
  // ── 岩山市：群山里一块盆地，北边一道口子出水 ──
  each(112.2, 22.45, 9500, (x, y, v) => { const d = Math.hypot(x, y), a = Math.atan2(x, y), gap = 1 - smooth(.16, .42, Math.abs(a + .05)), ring = Math.exp(-(((d - 6000) / 1300) ** 2)) * (1 - gap), top = 560 + 150 * noise(x / 2300, y / 2300, 2.2) + 60 * noise(x / 900, y / 900, 6.4); if (v < top) v += (top - v) * ring * .9; if (d > 2500 && gap > 0) v = Math.max(v, v + (286 - (d - 2500) * .012 - v) * gap) /* 出水口的谷底垫缓，不然溪水会把盆地切出深沟 */; const p = 292 - y * .003 + 3 * noise(x / 1400, y / 1400, 9.1) + Math.max(0, d - 2600) * .012, t = 1 - smooth(3700, 5300, d); return v + (p + (v - p) * .04 - v) * t; });
  // ── 发光海：两百年前炸出来的弹坑，直径约二点六公里，南边和海通着 ──
  each(111.96, 21.42, 3400, (x, y, v) => { const d = Math.hypot(x, y), rim = 9 * Math.exp(-(((d - 1720) / 330) ** 2)) * (y < -500 && Math.abs(x) < 700 ? .1 : 1); if (d < 1300) return Math.min(v, -Math.min(24, 1 + (1300 - d) * .034)); const e = 2.5 + (d - 1300) * .02; return Math.max(v < 0 && y < -600 ? v : Math.max(v, e + (v - e) * smooth(1500, 2400, d)), v > 0 || y > -600 ? Math.min(12, rim + 2) * (1 - smooth(1900, 2600, d)) : v); });
  for (let c = 0; c < z.length; c++) data[c] = Math.round(z[c] / SC);
}
