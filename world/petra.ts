// 卓巴尔山脉、佩特拉山口、北面的高原戈壁、卓巴尔河的峡谷。底图是真实的横断山和阿萨姆谷地，这里改四处，再交给 province.ts 磨出细谷。
// 依据：佩特拉卡在双头峰两座山之间，是翻山去驼峰王国唯一的路（432）；北边是戈壁滩，飞机停在那里（449、451）；山脉往西南延伸，隔断陆路（433）；失落谷南侧约一百公里是山脚的沙丘（443），从失落谷往西一两百公里能看见双头峰（432）；过了佩特拉沿河一直往南到出海口（433）。
// 推测：两座峰的高度和距离，山口宽窄，戈壁的范围和海拔，河的走线（world/zhuobaer.py）。
import { clamp, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { MY } from './kit.ts';
import rivers from './rivers.json';
import { lerp, near, noise, sd, shaper, type Dem, type P } from './shape.ts';

/** 山口中心，坐标都是公里：x 向东、y 向北 */ export const PT: P = [100.3, 30.5];
const KY = MY / 1000, KX = KY * Math.cos(PT[1] * D2R);
export const ptKm = (lon: number, lat: number): P => [(lon - PT[0]) * KX, (lat - PT[1]) * KY], ptLL = (x: number, y: number): P => [PT[0] + x / KX, PT[1] + y / KY];
/** 山口最高处的海拔，要塞就建在这里 */ export const PASS = 4130;
/** 两座尖峰：中心、海拔、朝山口一侧和外侧的半宽、南北半宽（公里） */
export const EARS: { at: P; top: number; in: number; out: number; ns: number }[] = [{ at: [-2.75, .15], top: 5640, in: 2.25, out: 2.9, ns: 3.3 }, { at: [2.7, -.2], top: 5510, in: 2.2, out: 2.8, ns: 3.2 }];
/** 山口的谷底：走线从北到南，谷底海拔，半宽（公里） */
const GAP: P[] = [[1.2, 15], [.6, 10], [.25, 6], [.1, 3], [0, 0], [.05, -2.3], [0, -4.2], [-.55, -6.7], [-.85, -8.9], [-.4, -11.1], [-.2, -13.9]], GH = [4004, 4026, 4058, 4097, PASS, 4097, 4093, 4088, 4083, 4078, 4070], GW = [5, 2.6, 1.15, .6, .42, .46, .5, .62, .72, .7, .6];
/** 主脊：山口两边往西南和东北伸出去，两头并进真实的雪山。海拔是平均的脊高 */
const CREST: P[] = [[-62, -36], [-46, -23], [-32, -12.5], [-20, -5.5], [-9.5, -1.4], [-5.6, -.2], [5.4, -.1], [9.5, 1], [19, 4.2], [31, 7], [45, 13], [60, 23], [80, 29]], CH = [4900, 5250, 5380, 5300, 5230, 5080, 5040, 5190, 5280, 5230, 5080, 4900, 4600];
/** 山北的高原戈壁（经纬度）：失落谷也在里面 */
const GOBI: P[] = [[99.32, 30.36], [99.72, 30.5], [100.05, 30.545], [100.55, 30.56], [100.9, 30.68], [101.3, 30.9], [101.72, 31.1], [101.96, 31.45], [101.92, 31.85], [101.5, 32.08], [100.7, 32.06], [99.95, 31.95], [99.4, 31.55], [99.0, 31.1], [98.98, 30.65]];
/** 戈壁的程度 0–1：里面的谷地填平、山脊压低，只剩零星的石山。溪流不从这里起头 */
export function gobi(lon: number, lat: number): number { if (lon < 98.7 || lon > 102.25 || lat < 30.1 || lat > 32.35) return 0; const [x, y] = ptKm(lon, lat), q = GB ??= GOBI.map(p => ptKm(p[0], p[1])); return smooth(9, -9, sd(q, x, y) + 9 * noise(x / 23, y / 23, 31) + 4 * noise(x / 8, y / 8, 32)); }
let GB: P[] | undefined;
/** 戈壁面的海拔：山脚下的洪积扇高一些，中间低 */
const floorAt = (x: number, y: number): number => 3985 + 34 * noise(x / 47, y / 47, 33) + 11 * noise(x / 12, y / 12, 34) + 2.5 * noise(x / 3.1, y / 3.1, 35) + 165 * Math.exp(-Math.max(0, near(CREST, x, y)[0] - 3.5) / 5.5);

const RIV = (rivers as unknown as { id: string; pts: [number, number][]; lv: number[]; hw: number[] }[]).find(r => r.id === 'zhuobaer')!;
/** 照修过的底图来的程度：两座峰和山口周围八公里，侵蚀少动 */
export const holdPetra = (lon: number, lat: number): number => { const [x, y] = ptKm(lon, lat); return .8 * (1 - smooth(5, 10, Math.hypot(x, y * .75))); };

export function shapeZhuobaer(m: Dem, log: (...a: unknown[]) => void): void {
  const { w, h } = m, k = 240, { z, lon, lat, commit } = shaper(m, k), src = Float32Array.from(z);
  // 到河心的距离（公里）、当地水位、沿河第几点
  const d = new Float32Array(w * h).fill(99), lv = new Float32Array(w * h), at = new Float32Array(w * h), RAD = 16;
  for (let i = 0; i + 1 < RIV.pts.length; i++) {
    const [ax, ay] = RIV.pts[i], [bx, by] = RIV.pts[i + 1], c = Math.cos(ay * D2R) * KY, ex = (bx - ax) * c, ey = (by - ay) * KY, l2 = Math.max(1e-9, ex * ex + ey * ey), rad = ay > 29.9 && ax > 100.1 ? RAD : 6; if (ay < m.lat1 - h / k - .1) break;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - rad / c - m.lon0) * k)), x1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + rad / c - m.lon0) * k)), y0 = Math.max(0, Math.floor((m.lat1 - Math.max(ay, by) - rad / KY) * k)), y1 = Math.min(h - 1, Math.ceil((m.lat1 - Math.min(ay, by) + rad / KY) * k));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const q = y * w + x, qx = (lon(q) - ax) * c, qy = (lat(q) - ay) * KY, t = clamp((qx * ex + qy * ey) / l2), e = Math.hypot(qx - ex * t, qy - ey * t); if (e < d[q]) { d[q] = e; lv[q] = RIV.lv[i] + (RIV.lv[i + 1] - RIV.lv[i]) * t; at[q] = i + t; } }
  }
  // 十来公里内的平均高度：高出它的才算山
  const B = 20, bw = Math.ceil(w / B), bh = Math.ceil(h / B), avg = new Float32Array(bw * bh); { const n = new Uint16Array(bw * bh); for (let c = 0; c < z.length; c++) { const b = ((c / w | 0) / B | 0) * bw + ((c % w) / B | 0); avg[b] += z[c]; n[b]++; } for (let b = 0; b < avg.length; b++) avg[b] /= n[b]; }
  const mean = (c: number) => { const u = clamp((c % w) / B - .5, 0, bw - 1.001), v = clamp((c / w | 0) / B - .5, 0, bh - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * bw + i; return (avg[q] * (1 - a) + avg[q + 1] * a) * (1 - b) + (avg[q + bw] * (1 - a) + avg[q + bw + 1] * a) * b; };
  const n0 = [0, 0, 0]; for (let c = 0; c < z.length; c++) {
    const lo = lon(c), la = lat(c), D = d[c], g = gobi(lo, la), far = lo < 98.6 || la < 29.6; if (far && D > 6) continue; const [x, y] = ptKm(lo, la); let v = z[c];
    if (g > 0) { // 石山只留高的，山脚是缓坡；要塞北面二十来公里和失落谷四周十几公里没有石山
      const open = Math.max(1 - smooth(16, 34, Math.hypot(x * .8, y - 16)), 1 - smooth(13, 24, Math.hypot(x - 86, y - 111))), r = v - mean(c), t = 210 + 190 * noise(x / 31, y / 31, 36) + 900 * open, e = r - t, hill = e > 0 ? e * .72 * (1 - Math.exp(-e / 90)) : 0; v += (floorAt(x, y) + hill + .03 * clamp(r, -400, 400) * (1 - open) - v) * g; n0[0]++; }
    if (D < RAD) { // 沿河：岸边不低于水面，山里挖成陡壁的峡谷。佩特拉到高原盆地的一段，整片谷底垫到河那么高
      const top = at[c] < 90 && lo > 100.05, L = lv[c], n1 = noise(x / 2.3, y / 2.3, 37), n2 = noise(x / .8, y / .8, 38), bank = L + 3 + (top ? D * 62 : D * 26) + Math.max(0, D - .5) * 14 * n1, fr = top ? 1 - smooth(8, RAD, D) : 1 - smooth(1.4, 4, D); if (v < bank) { v += (bank - v) * fr; n0[1]++; }
      if (D < 6) { const cut = smooth(60, 400, v - L), f = .16 + .14 * n1 + (1 - cut) * .5, e = Math.max(0, D - f), cap = L + 4.4 + /* 水位不变的长河段，谷底一样高会被 plain.ts 当成湖面 */ 1.5 * noise(x / .9, y / .9, 39) + 1.2 * noise(x / .37, y / .37, 40) + e * (620 + 190 * n1 + 90 * n2) * (.35 + .65 * cut) + e * e * 30; if (v > cap) { v = cap + (v - cap) * smooth(3.4, 6, D); n0[2]++; } } }
    if (Math.abs(x) < 110 && Math.abs(y) < 60) {
      { const am = smooth(4, 13, Math.abs(x)), a = x + am * 3.4 * noise(x / 14, y / 14, 53) + 1.7 * noise(x / 6, y / 6, 41) + .6 * noise(x / 2, y / 2, 42), b = y + am * 4.6 * noise(x / 14, y / 14, 54) + (.8 + 1.1 * am) * noise(x / 6, y / 6, 43) + .6 * noise(x / 2, y / 2, 44), [q, u] = near(CREST, a, b); // 主脊：脊线高低起伏，两边伸出一道道支脉
        if (q < 14) { const hh = lerp(CH, u) + (110 + 170 * am) * noise(x / 5.2, y / 5.2, 45) + 90 * noise(x / 1.9, y / 1.9, 46), spur = 1 + .42 * noise(x / 3.4, y / 3.4, 47), s = q * 1000 * .40 * Math.max(.45, spur), p = hh - s * (1 - .25 * smooth(2, 8, q)); if (p > v) v = p; } }
      const [q, u] = near(GAP, x + .1 * noise(x / 1.1, y / 1.1, 48) + smooth(1.5, 6, y) * (2.1 * noise(x / 6.3, y / 4.6, 51) + .7 * noise(x / 1.7, y / 1.7, 52)), y); if (q < 14 && y > -15 && y < 17) { const f = lerp(GH, u), e = Math.max(0, q - lerp(GW, u)), wall = f + 280 * Math.min(e, .55) + Math.max(0, e - .55) * 980, on = 1 - smooth(5, 9, q), end = smooth(-14.5, -11, y) * smooth(16.5, 10, y); if (v > wall) v += (wall - v) * on * end; if (v < f + e * 60) v += (f + e * 60 - v) * on * end; }
      for (const p of EARS) { const a = x - p.at[0], b = y - p.at[1], ax = Math.abs(a) / (a * p.at[0] < 0 ? p.in : p.out), by = Math.abs(b) / p.ns, r = (.5 * Math.hypot(ax, by) + .5 * (ax + by)) * (1 + .13 * noise(x / 1.3, y / 1.3, 49)); if (r < 1.25) { const t = p.top - (p.top - PASS + 20) * Math.pow(r, .94) + 45 * noise(x / .6, y / .6, 50) * smooth(0, .3, r); if (t > v) v = t; } }
    }
    z[c] = v;
  }
  void src; log('山北戈壁', n0[0], '格；沿河垫高', n0[1], '挖低', n0[2]); const s = (x: number, y: number) => { const [lo, la] = ptLL(x, y); return Math.round(z[Math.floor((m.lat1 - la) * k) * w + Math.floor((lo - m.lon0) * k)]); };
  log('佩特拉：山口', s(0, 0), '西峰', s(...EARS[0].at as [number, number]), '东峰', s(...EARS[1].at as [number, number]), '北面五、十、二十公里', s(.2, 5), s(.6, 10), s(1, 20), '南面三、十公里', s(0, -3), s(-.6, -10)); commit();
}
