// 百越行省：真实底图正好是一条东西向的浅海峡，北岸低丘、南岸沼泽林。这里只修书里写到的几处，再交给 province.ts 算河。
// 动了八处：薯条港的沙滩湾和两头的岬角、西北高地、西边的深水岸线、施隆市旧址的平地；柔佛那条窄水道的西段（远处的底图上本来就是陆地）；油条港的沙滩；馒头港的岸和进港水道；生命之树的林地。
// 依据见 docs/cloud/资料-百越行省.md，具体形状是推测。
import { clamp, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { MY } from './kit.ts';
import { away, blobs } from './plain.ts';
import { lerp, near, noise, shaper, type Dem, type P } from './shape.ts';

/** 三座港口、旧城和大树的位置，和 world/layout.py 一致 */
export const SHUTIAO: P = [103.895, 1.2935], YOUTIAO: P = [103.947, 1.144], MANTOU: P = [103.434, -.566], SHILONG: P = [103.829, 1.2712], TREE: P = [103.862, 2.19];

/** 各处照修过的底图来的范围：全照的半径、到哪里放开（米）。侵蚀和滩涂都不改这里面 */
const HOLD: [P, number, number][] = [[SHUTIAO, 3600, 7000], [YOUTIAO, 2300, 5000], [MANTOU, 2300, 5600], [SHILONG, 1100, 2400], [TREE, 1000, 2000]];
export const holdBaiyue = (lon: number, lat: number): number => { let u = 0; for (const [p, a, b] of HOLD) { if (Math.abs(lat - p[1]) > .07 || Math.abs(lon - p[0]) > .07) continue; u = Math.max(u, 1 - smooth(a, b, Math.hypot(lon - p[0], lat - p[1]) * MY)); } return u; };

export function shapeBaiyue(m: Dem, log: (...a: unknown[]) => void): void {
  const { w, h } = m, k = Math.round(w / 10.2); if (k !== 240) throw new Error('百越的底图要 15 角秒'); const { z, each, flat, lon, lat, commit } = shaper(m, k);
  // 底图的海湾和河口里有错误的深坑：按离岸远近给水深一个上限。苏门答腊西岸是真的陡坡，不动
  { const main = new Uint8Array(z.length); blobs(w, h, c => z[c] > 0, q => { if (q.length > 1500) for (const c of q) main[c] = 1; }); const off = away(w, h, c => main[c] === 1, 20), KM = MY / k / 1000 * .97; let n = 0;
    for (let c = 0; c < z.length; c++) if (z[c] < 0 && (lat(c) > 1.2 || lon(c) > 102)) { const D = off[c] * KM, v = D < 5 ? -(12 + 9 * D) : -1e9; if (z[c] < v) { z[c] = v; n++; } } log('百越：近岸错误的深坑削平', n, '格'); }
  // 海峡的海床浅：三十五米以下压平，往两头慢慢放开
  for (let c = 0; c < z.length; c++) if (z[c] < -35) { const a = lon(c), b = lat(c), f = smooth(102.6, 103.3, a) * smooth(104.9, 104.4, a) * smooth(.3, .7, b) * smooth(1.75, 1.5, b); z[c] -= (z[c] + 35) * .86 * f; }

  // ── 把北岸的岛和内陆连起来：窄水道的西段淤成低洼的沼泽，两头留作河口 ──
  { const O: P = [103.735, 1.44], c = Math.cos(O[1] * D2R) * MY, at = (a: number, b: number): P => [(a - O[0]) * c, (b - O[1]) * MY], ch = [at(103.640, 1.352), at(103.655, 1.385), at(103.672, 1.412), at(103.690, 1.434), at(103.714, 1.446), at(103.742, 1.448), at(103.765, 1.452), at(103.785, 1.466), at(103.808, 1.474), at(103.832, 1.468), at(103.852, 1.455), at(103.868, 1.443)], LV = [-.6, .7, 1.4, 2.1, 2.9, 3.6, 3.3, 2.6, 1.9, 1.2, .5, -.6]; let n = 0;
    each(O[0], O[1], 19000, (x, y, v) => { const [d, u] = near(ch, x, y); if (d > 1900 || u <= 0 || u >= ch.length - 1.001) return v; const p = lerp(LV, u) + Math.max(0, d - 400) * .0035 + .5 * noise(x / 1300, y / 1300, 4.1); if (v < p) { if (v < 0) n++; return v + (p - v) * smooth(1900, 1300, d); } return v; }); log('百越：窄水道西段填平', n, '格'); }

  // ── 薯条港：向南的弧形沙滩，两头各有一处礁石岬角；西边接着一段滩，再过去是深水岸线 ──
  { const co: P[] = [[-9400, -3350], [-8300, -3080], [-7300, -2930], [-6400, -2860], [-5500, -2760], [-4900, -2560], [-4200, -2060], [-3500, -1620], [-2950, -1330], [-2620, -1290], [-2330, -1010], [-2050, -640], [-1500, -290], [-800, -60], [0, 0], [800, 30], [1500, 130], [2050, 260], [2400, 190], [2780, 330], [3000, 640], [3500, 860], [4560, 1150], [5800, 1420], [7226, 1700]];
    /** 离岸线多远，陆上为正 */ const from = (x: number, y: number): number => { let i = 0; while (i < co.length - 2 && x > co[i + 1][0]) i++; const a = co[i], b = co[i + 1], Y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]), d = near(co, x, y)[0]; return y > Y ? d : -d; };
    const bump = (x: number, y: number, cx: number, cy: number, a: number, sx: number, sy = sx) => a * Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2);
    const ridge: P[] = [[-1500, 1700], [-2300, 2250], [-3300, 2350], [-4400, 1950], [-5300, 1600]], RH = [56, 33, 27, 29, 27];
    const brook: P[] = [[-4300, 3700], [-3000, 4050], [-1500, 4100], [200, 3950], [1900, 3500], [3300, 2700], [4000, 1900], [4300, 900]], BL = [4.8, 4.3, 3.7, 3, 2.3, 1.5, .8, -.6];
    each(SHUTIAO[0], SHUTIAO[1], 9800, (x, y, v) => {
      const d = from(x, y), e = smooth(-7000, -5900, x) * smooth(6600, 4400, x);
      if (d < 0) { // 沙滩外缓缓变深；工业区那一段近岸就深；岬角外是浅礁
        const D = -d, dk = smooth(-4400, -5100, x), be = Math.min(10.5, .6 + D * .015), dp = Math.min(13, 2 + D * .07), rf = Math.max(bump(x, y, -2600, -1700, 1, 420, 520), bump(x, y, 2650, -150, 1, 420, 460)), t = -((be + (dp - be) * dk) * (1 - .55 * rf)), a = smooth(3300, 1500, D) * e; return v + (t - v) * a; }
      if (e <= 0) return v; const dune = d < 260 ? d * .012 : 3.1 + (d - 260) * .0021, p = Math.min(8.5, dune) + .8 * noise(x / 1400, y / 1400, 2.7) * smooth(300, 900, d), core = smooth(-6800, -5600, x) * smooth(4400, 3200, x) * smooth(4600, 3300, y) * smooth(-7000, -4200, x); let q = v + (p + clamp(v - p, -1, 20) * .14 - v) * Math.max(core, smooth(900, 200, d) * e);
      // 西北高地：平顶，东南坡陡一些，往西接上真实的低丘
      { const r = Math.hypot(x + 1500, (y - 1700) * 1.12) * (1 + .13 * noise(x / 700, y / 700, 5.8)), top = 50 + 6 * smooth(500, 0, r) + 2 * noise(x / 500, y / 500, 1.9), a = 1 - smooth(480, 1080, r), [dr, u] = near(ridge, x, y), b = lerp(RH, u) * (1 - smooth(120, 760, dr * (1 + .3 * noise(x / 800, y / 800, 7.7)))); q = Math.max(q, p + (top - p) * a, p + (b - p * .5) * (b > 0 ? 1 : 0)); }
      if (d > 300) q = Math.max(q, Math.min(p, 2.2)); // 真实底图里有几格低于海面的，垫起来
      // 山后下来的小溪从港口北面绕到东边入海，不从街上过
      { const [dw, uw] = near(brook, x, y), t = lerp(BL, uw) + Math.max(0, dw - 90) * .0045; if (dw < 900 && q > t) q += (t - q) * smooth(900, 420, dw); }
      // 两头的岬角
      return q + bump(x, y, -2480, -640, 27, 330, 400) + bump(x, y, 2620, 760, 30, 340, 430); });
    log('百越：薯条港的岸'); }

  // ── 施隆市旧址外面的水道：南边一座岛挡着，近岸就有十米深 ──
  { const O: P = [103.829, 1.264], at = (a: number, b: number): P => [(a - O[0]) * MY, (b - O[1]) * MY], lane = [at(103.796, 1.2665), at(103.807, 1.2650), at(103.818, 1.2640), at(103.829, 1.2638), at(103.839, 1.2640), at(103.849, 1.2625), at(103.858, 1.2605)]; each(O[0], O[1], 4600, (x, y, v) => { const d = near(lane, x, y)[0] * (1 + .15 * noise(x / 900, y / 900, 2.2)); return Math.min(v, v + (-11.5 - v) * smooth(620, 300, d)); }); }
  // ── 施隆市旧址：港区是海边一块平地，往西北一公里是缓坡上的住宅区 ──
  flat(SHILONG[0], SHILONG[1], 480, 520, 4.2, { keep: .15, sn: .002 }); flat(103.8222, 1.2771, 420, 520, 17, { keep: .3, sn: .008, se: -.004 });

  // ── 油条港：正对岸的一段沙滩，背后一两公里是真实的低丘 ──
  { const co: P[] = [[-3600, -900], [-2700, -330], [-1700, 40], [-800, 170], [0, 190], [900, 150], [1800, 10], [2600, 60], [3400, 260], [4300, 420]];
    each(YOUTIAO[0], YOUTIAO[1], 5200, (x, y, v) => { let i = 0; while (i < co.length - 2 && x > co[i + 1][0]) i++; const a = co[i], b = co[i + 1], Y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]), D = near(co, x, y)[0], e = smooth(-3900, -2500, x) * smooth(4500, 3000, x);
      if (y > Y) { const t = -Math.min(11, .4 + D * .0098); return v + (t - v) * e * smooth(2600, 1100, D); }
      const p = Math.min(3.1, D * .012) + Math.max(0, D - 260) * .0042 + .7 * noise(x / 1300, y / 1300, 6.3) * smooth(300, 800, D), f = smooth(1500, 1050, D) * e; return v + (p + clamp(v - p, -1, 30) * .14 - v) * f; }); log('百越：油条港的岸'); }

  // ── 馒头港：沼泽林边上的沙岸，岸前本来是很浅的泥湾；一条潮沟冲出来的水道从港前通到湾外的深水 ──
  { const co: P[] = [[-700, -4200], [-430, -3000], [-260, -1900], [-60, -900], [0, 0], [-40, 900], [-200, 1900], [-60, 2900]], lane: P[] = [[1250, -260], [1900, -420], [2900, -760], [4800, -1500], [7200, -2500], [9800, -3700], [12600, -5000], [15500, -6100]];
    each(MANTOU[0], MANTOU[1], 17000, (x, y, v) => { let i = 0; while (i < co.length - 2 && y > co[i + 1][1]) i++; const a = co[i], b = co[i + 1], X = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + 130 * noise(y / 1900, .5, 6.6), D = Math.max(0, near(co, x, y)[0] - 30), e = smooth(-4000, -2700, y) * smooth(2800, 1800, y);
      if (x < X) { const p = Math.min(2.7, D * .011) + Math.max(0, D - 250) * .0011 + .5 * noise(x / 1200, y / 1200, 3.4) * smooth(300, 800, D); return D < 1900 ? v + (p + (v - p) * .15 - v) * e * smooth(1900, 1300, D) : v; }
      let q = v; if (D < 1500) q += (-Math.min(2.6, .3 + D * .009) - v) * e * smooth(1500, 900, D);
      const [d, u] = near(lane, x, y), r = d * (1 + .16 * noise(x / 1500, y / 1500, 8.8)), dp = 8.8 - .5 * smooth(0, 7, u); return Math.min(q, -dp * (1 - smooth(330, 900, r))); }); log('百越：馒头港的岸和进港水道'); }

  // ── 生命之树：山间一片平缓的林地 ──
  flat(TREE[0], TREE[1], 900, 1700, 46, { keep: .22, sn: -.0012 });
  commit();
}
