// 银月湾：真实海岸是一道低崖，崖后是平行的长岭和谷地。这里把崖后的低地挖成朝西开口的月牙湾，河从北边的谷里进湾头，淤出一片零碎小岛。
// 同一个 ground() 给两处用：驼峰一带的 15 角秒底图（shapeTuofeng，不带小岛），和三十来米一格的细层（bay.ts 写 assets/earth/yinyue.bin）。
// 依据：半弧形像一弯月牙（1035）；水道在建筑之间穿行，零碎的小岛（433）；河从山里一直流到湾里（433）；骆驼城在海湾西南角（433）；港里能停巨型油轮，岸上有库区（690）；一座造船厂（659）。轮廓、尺寸、水深都是推测。
import { clamp, G, gnoise3, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { MY } from './kit.ts';
import { away, blobs } from './plain.ts';
import { lerp, near, noise, sd, shaper, type Dem, type P } from './shape.ts';

/** 原点，坐标都是公里：x 向东、y 向北 */ export const YY: P = [92.3, 21.3];
const KY = MY / 1000, KX = KY * Math.cos(YY[1] * D2R);
export const toKm = (lon: number, lat: number): P => [(lon - YY[0]) * KX, (lat - YY[1]) * KY], toLL = (x: number, y: number): P => [YY[0] + x / KX, YY[1] + y / KY];
/** 细层网格：中心和半宽、半高（公里），格距（米） */ export const FINE = { at: [-13.2, -.5] as P, half: [19.5, 18.5] as P, cell: 32 };

/** 湾的水面。西边一直画到外海 */
const BAY: P[] = [[-60, 34], [-38, 15], [-34.6, 9.2], [-32, 8], [-29.8, 9.4], [-27.4, 11.1], [-24.4, 12.7], [-20.6, 13.8], [-16.4, 13.9], [-12.2, 12.6], [-8.4, 10.4], [-4.9, 8.4], [-1.7, 7.3], [.8, 6.3], [1.7, 4.2], [1.5, 1.8], [1.9, -.6], [1.2, -2.8], [.2, -4.9], [-1.7, -6.5], [-4.2, -8], [-6.9, -10], [-10.6, -12.4], [-15, -13.8], [-19.2, -13.7], [-22.6, -12.6], [-25.2, -11], [-27.6, -9.2], [-30, -9.4], [-34.5, -13], [-60, -34]];
/** 两头的岬角：越往外越窄越低。w 半宽，h 高 */
const CAPES: { p: P[]; w: number[]; h: number[] }[] = [
  { p: [[-27.6, 12.8], [-29.4, 10.7], [-30.9, 8.6], [-31.5, 7]], w: [1.5, 1.15, .72, .26], h: [38, 44, 31, 13] },
  { p: [[-23.6, -13.9], [-25.7, -12], [-27.5, -9.9], [-28.2, -8.4]], w: [1.6, 1.15, .68, .24], h: [36, 37, 25, 12] }];
/** 原来的长岭只剩几座山头露在水面上，两头各沉下去：走线、脊有多高、多宽（公里） */ const SPINE: P[] = [[-13.9, 9.3], [-13, 7.2], [-12.6, 4.8], [-11.5, 2.5], [-11.2, .2], [-10, -1.9], [-9.3, -3.6]], SH = [-6, 34, 70, -12, 60, -8, 24], SWD = [.36, .5, .8, .36, .62, .3, .3];
/** 零散的礁石：中心、半宽（公里）、高（米） */ const ROCKS: [number, number, number, number][] = [[-8.5, 6.1, .17, 12], [-14.9, 3.6, .13, 8], [-32.2, 5.9, .14, 15], [-31.7, 5.3, .07, 6], [-28.9, -7.5, .13, 12], [-29.4, -7.1, .06, 5]];
/** 河进湾以前的一段，和 rivers.json 里的 zhuobaer 是同一条 */ export const MOUTH: P[] = [[-14.4, 26.6], [-12.9, 22.6], [-10.6, 19.3], [-7.4, 16.9], [-4.2, 14.9], [-1.4, 12.4], [.4, 9.6], [1.1, 7.1], [.8, 5.6]];
/** 穿过小岛的大水道：走线、半宽（公里）、水深（米） */
const CANALS: { p: P[]; w: number[]; d: number }[] = [
  { p: [[1.1, 7.1], [.7, 5.3], [-.5, 3.9], [-.2, 2.3], [-1.2, 1], [-1, -.5], [-2.1, -1.6], [-1.9, -3], [-3.1, -4], [-4.9, -4.7]], w: [.17, .12, .1, .09, .085, .085, .095, .11, .15, .24], d: 5.5 },
  { p: [[1.1, 7.1], [-.7, 6.2], [-2.2, 5.6], [-3.7, 5.4], [-5.6, 4.8]], w: [.15, .1, .1, .14, .26], d: 4.5 }, { p: [[-.2, 2.3], [-1.9, 2.6], [-3.3, 1.9], [-5.4, 2.1]], w: [.07, .065, .085, .2], d: 4 },
  { p: [[-1, -.5], [.1, -1.5], [.3, -3], [-.8, -4.2], [-1.6, -5.4], [-3.4, -6.3]], w: [.06, .07, .07, .08, .1, .2], d: 4 }];
/** 折线磨成顺滑的曲线，每段分四份 */ const bend = (p: P[]): P[] => { const o: P[] = [], q = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))]; for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < 4; k++) { const t = k / 4, f = (j: 0 | 1) => { const a = q(i - 1)[j], b = q(i)[j], c = q(i + 1)[j], d = q(i + 2)[j]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); }; o.push([f(0), f(1)]); } o.push(p[p.length - 1]); return o; };
for (const c of CANALS) { const w = c.w, n = (w.length - 1) * 4; c.p = bend(c.p); c.w = Array.from({ length: n + 1 }, (_, i) => lerp(w, i / 4)); }
/** 油轮走的航道：从外海到库区码头前 */ const LANE: P[] = bend([[-60, -2], [-36, -1.6], [-28, -1.4], [-21, -3], [-14, -5.6], [-9, -7.3], [-5.9, -7.7]]), LW = .3, LD = 16.5;
/** 库区的岸线（近岸就深）、造船厂的小湾 */ const QUAY: P[] = [[-3.1, -7.2], [-6.3, -9.5]], COVE: P[] = [[-10.3, 10.2], [-9.5, 11.9], [-9.2, 13.1]], CW = [.62, .42, .16], CD = [9.5, 8, 1.6];

/** 几处要盖城的平地：中心、半宽半高（公里）、平原从岸边往里多宽 */
const FLATS: { at: P; r: P; w: number; /** 岸边多高、每公里升多少（米） */ lo: number; up: number }[] = [
  { at: [1.6, .4], r: [4.4, 6.6], w: 2.9, lo: 2.5, up: 1.1 }, { at: [-16.8, -15.6], r: [5.8, 5], w: 3.7, lo: 3.4, up: 3.1 }, { at: [-3.9, -10], r: [3.9, 3.4], w: 2.9, lo: 3.6, up: 1.3 }, { at: [-8.6, 12.2], r: [2.2, 2.2], w: 1.2, lo: 2.6, up: 2.4 }];

/** 湾头的小岛有多密：1 挨在一起，0 开阔的水面 */ const crowd = (x: number, y: number): number => smooth(-8.8, -2.4, x + .9 * noise(x / 2.7, y / 2.7, 61)) * smooth(-6.4, -4.4, y + .3 * x + .8) * smooth(8.6, 6.6, y + .1 * x);
/** 一层弯曲的水道：噪声为零的地方是水道中线，用坡度换算成离中线多远（公里）。wl 起伏的波长，顺着水流（东西向）拉长 */
const vein = (x: number, y: number, wl: number, k: number): number => { gnoise3(x / wl / 1.45, y / wl, k); return Math.abs(G.v) / Math.max(.55, Math.hypot(G.x / 1.45, G.y)) * wl; };
/** 小岛的岸线：离岸多远（公里），岛上为正。三层宽窄不同的水道互相穿插，岛就有长有弯、两头尖；越往外岛越稀 */
function islets(x: number, y: number): number {
  const a = x + .07 * noise(x / .5, y / .5, 71) + .022 * noise(x / .17, y / .17, 72), b = y + .07 * noise(x / .5, y / .5, 73) + .022 * noise(x / .17, y / .17, 74), n = noise(x / 1.9, y / 1.9, 77), c = crowd(x, y);
  const e = [vein(a, b, 2.3, 201.3) - .1 - .07 * (1 - c), vein(a, b, 1.55, 207.9) - .06 - .05 * (1 - c), vein(a, b, 1.1, 213.1) - .036 - .04 * (1 - c), (c - .5) * 1.15 + .8 * noise(a / .95, b / .7, 78) + .1]; if (n > .16) e[2] = 9;
  let q = 0; for (const v of e) q += Math.exp(-v / .035); return -.035 * Math.log(q);
}

/** 湾和两岸的地面：z 是原来的高程（米）。fine 画小岛和水道 */
export function ground(x0: number, y0: number, z: number, fine = false): number {
  if (x0 < -46 || x0 > 14 || y0 < -26 || y0 > 30) return z;
  const nq = 1 - smooth(1.7, .8, near(QUAY, x0, y0)[0]), am = nq * smooth(-46, -34, x0), x = x0 + am * (.42 * noise(x0 / 3.4, y0 / 3.4, 11) + .26 * noise(x0 / 1.3, y0 / 1.3, 12) + .09 * noise(x0 / .43, y0 / .43, 13)), y = y0 + am * (.42 * noise(x0 / 3.4, y0 / 3.4, 14) + .26 * noise(x0 / 1.3, y0 / 1.3, 15) + .09 * noise(x0 / .43, y0 / .43, 16));
  let s = sd(BAY, x, y); { const [d, u] = near(COVE, x, y); s = Math.min(s, d - lerp(CW, u)); }
  const n1 = noise(x0 / 1.6, y0 / 1.6, 21), n2 = noise(x0 / .5, y0 / .5, 22); let cape = -9, ch = 0; for (const c of CAPES) { const [d, u] = near(c.p, x, y), k = lerp(c.w, u) - d; if (k > cape) { cape = k; ch = lerp(c.h, u) * smooth(0, .75, k / lerp(c.w, u)) * (1 + .22 * n1 + .16 * n2); } }
  let v = z;
  if (s > 0) {
    let W = .3, lo = 1.4, up = 0, tw = 0; for (const f of FLATS) { const k = 1 - smooth(.72, 1.25, Math.hypot((x0 - f.at[0]) / f.r[0], (y0 - f.at[1]) / f.r[1])); if (k <= 0) continue; W = Math.max(W, .3 + (f.w - .3) * k); lo += f.lo * k; up += f.up * k; tw += k; } lo = 1.4 + (lo - 1.4) / Math.max(1, tw); up /= Math.max(1, tw);
    if (z > 0) { const wild = z * (1 - Math.exp(-(1.2 + s * 170 * (1 + .6 * n1 + .35 * n2)) / z)), pl = lo + up * Math.min(s, W * 1.4) + (.7 * n1 + .35 * n2) * smooth(.1, .5, s) + Math.max(0, wild - 8) * .05, k = smooth(W * .55, W * 1.65, s + .5 * n1 * W + .1 * n2); v = Math.max(.9, pl + (wild - pl) * k); if (z < v) v += (Math.max(z, .9) - v) * (1 - smooth(0, .4, tw)); } else if (tw > .5) v = Math.max(z, lo); }
  else {
    // 湾里：近岸缓，中间十来米，湾口深一些；湾头是河泥淤的浅滩
    const D = -s, sh = crowd(x0, y0), sho = smooth(0, .25, crowd(x0 + 1.1, y0)), deep = 12.4 + 3.2 * smooth(-14, -28, x0) + .9 * n1; let t = -Math.min(deep, .35 + 3.4 * D + .5 * D * D * .4); t += (-(1.5 + .7 * clamp(.5 + n1) + 1.1 * (1 - sh)) - t) * Math.max(sh, sho * .8) * (t < -1.5 ? 1 : 0); const q = near(QUAY, x0, y0)[0] * (1 + .15 * n1); if (q < 1.5) t = Math.min(t, t + (-15 * smooth(0, .11, D) - t) * smooth(1.5, .55, q));
    { const [d, u] = near(COVE, x, y); const k = d / lerp(CW, u); if (k < 1.6) t = Math.min(t, t + (-lerp(CD, u) * smooth(0, .16, D) - t) * smooth(1.6, .5, k + .3 * n2)); }
    { const [d, u] = near(SPINE, x + .12 * n2, y), k = d / lerp(SWD, u); if (k < 3.2) { /* 朝外海的一面是崖，背后缓 */ const a = lerp(SH, u) * 1.25 + 26 * noise(x0 / .9, y0 / .9, 24) + 12 * n2, e = k * (1 + .22 * noise(x0 / .35, y0 / .35, 25)); t = Math.max(t, a * (1 - smooth(.35, 1.02, e)) * (1 + .3 * n2) - 10 * smooth(.7, 1.5, e) - 3 * smooth(1, 3, k)); } }
    if (x0 < -26 && z < 0) t = Math.min(t, Math.max(z, -16)); const out = smooth(-31.4, -34.6, x0); v = t + (Math.min(z, -4) - t) * out;
    for (const [a, b, r, h] of ROCKS) { const u = (x - a) * .956 + (y - b) * .292, w = (y - b) * .956 - (x - a) * .292, q = Math.hypot(u, w * .55) / r * (1 + .16 * n2); if (q < 3) v = Math.max(v, q < 1 ? h * (1 - q * q) ** .7 * (1 + .25 * noise(x0 / .23, y0 / .23, 23)) + .9 : 0 - (q - 1) * r * 1000 * .035); }
    if (fine && sh + sho > 0) { const e = Math.min(islets(x0, y0), D - .075); let cs = 9, cd = 0; for (const c of CANALS) { const [d, u] = near(c.p, x0 + .05 * n2, y0 + .05 * n1), k = d - lerp(c.w, u); if (k < cs) { cs = k; cd = c.d; } } const q = Math.min(e, cs); if (q > 0) { /* 少数岛上有个小石丘 */ const kn = 15 * smooth(.34, .62, noise(x0 / .8, y0 / .8, 79)) * smooth(.05, .22, q); v = Math.max(v, .9 + 2.1 * smooth(0, .08, q) + (.55 * n1 + .3 * n2) * smooth(.04, .2, q) + kn); } else if (v < 0 && sh > .02) { v = Math.min(v, -(.5 + 2.6 * smooth(0, .05, -q))); } if (cs < 0) v = Math.min(v, -cd * smooth(0, .055, -cs) - .3); }
    { const [d] = near(LANE, x0, y0), q = d * (1 + .1 * n1) - LW; if (q < 1.4) v = Math.min(v, -LD + Math.max(0, q) * 1000 * .012); const r = Math.hypot(x0 + 6, y0 + 7.6) - .85; if (r < .8 && s < -.1) v = Math.min(v, -15 + Math.max(0, r) * 1000 * .022); } }
  if (cape > 0) v = Math.max(v, .9 + ch); else if (cape > -.5 && v < 0) v = Math.max(v, -.4 + cape * 1000 * .022);
  // 进湾以前的河谷：两边一两公里是河漫滩，再外面慢慢回到坡上
  if (s > 0) { const [d, u] = near(MOUTH, x0, y0); if (d < 5) { const lv = lerp([2.4, 2, 1.6, 1.2, .9, .6, .3, .1, .1], u), e = Math.max(0, d - 1.15 * (1 + .45 * n1)), cap = lv + 1.9 + .5 * n1 + e * 9 + e * e * 26; if (v > cap) v = cap + (v - cap) * smooth(3.4, 5, d); if (d < 1.4 && v < lv + 1.3) v = lv + 1.3; } }
  return v;
}

/** 海岸的样子由开阔程度定：0–.25 红树林滩，.35–.45 窄沙滩，再大是宽沙滩和崖。v 是按水面算出来的 */
export function shoreKind(x: number, y: number, v: number): number {
  if (v < 0) return v; const c = crowd(x, y), n = noise(x / 3.3, y / 3.3, 91) + .4 * noise(x / 1.2, y / 1.2, 92);
  // 库区、造船厂、骆驼城的岸：窄滩，外面很快就深
  if (near(QUAY, x, y)[0] < 1.6 || near(COVE, x, y)[0] < 1.4 || Math.hypot(x + 16.8, y + 14) < 4.2) return .42;
  /* 石岛和岬角四面是礁石和崖 */ if (CAPES.some(q => near(q.p, x, y)[0] < 1.7) || near(SPINE, x, y)[0] < 1.6 || ROCKS.some(q => Math.hypot(x - q[0], y - q[1]) < q[2] * 3)) return .85;
  // 湾头：外沿的小岛是红树林，里面盖城的几十座是干的窄滩；两边的长岸沙滩和泥滩一段隔一段
  if (c > 0 || x > -6 && y > -7) { const core = smooth(.45, .8, c + .25 * n) + (x > -.5 ? 1 : 0); return core > .5 ? .4 : Math.min(v, .12); }
  const nr = smooth(-13, -6, x), sandy = smooth(-.18, .12, n - .5 * nr); return Math.min(v, .12 + (.9 - .12) * sandy);
}

/** 照修过的底图来的程度：细层的范围和它外面三公里。侵蚀和滩涂都不改这里面 */
export const holdBay = (lon: number, lat: number): number => { const [x, y] = toKm(lon, lat), d = Math.hypot(Math.max(0, Math.abs(x - FINE.at[0]) - FINE.half[0]), Math.max(0, Math.abs(y - FINE.at[1]) - FINE.half[1])); return 1 - smooth(.5, 3.5, d); };
export function shapeTuofeng(m: Dem, log: (...a: unknown[]) => void): void {
  const { w, h } = m, k = Math.round(w / 4.6); if (k !== 240) throw new Error('驼峰一带的底图要 15 角秒'); const { z, lon, lat, commit } = shaper(m, k);
  // 近岸有几处错误的深坑：按离岸远近给水深一个上限
  { const main = new Uint8Array(z.length); blobs(w, h, c => z[c] > 0, q => { if (q.length > 800) for (const c of q) main[c] = 1; }); const off = away(w, h, c => main[c] === 1, 20), KM = MY / k / 1000 * .97; let n = 0; for (let c = 0; c < z.length; c++) if (z[c] < 0) { const D = off[c] * KM, v = D < 7 ? -(8 + 7 * D) : -1e9; if (z[c] < v) { z[c] = v; n++; } } log('近岸错误的深坑削平', n, '格'); }
  let n = 0; for (let c = 0; c < z.length; c++) { const [x, y] = toKm(lon(c), lat(c)), v = ground(x, y, z[c]); if (v !== z[c]) { z[c] = v; n++; } } log('银月湾改了', n, '格'); commit();
}
