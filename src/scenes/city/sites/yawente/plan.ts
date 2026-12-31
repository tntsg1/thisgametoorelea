// 亚文特城（842–1061）：南方军团的首府。坐标系 yawente:，米，x 向东、z 向南，原点在世界之塔。
// 写到的（括号里是章号）：自由民上百万，加上非自由民有两三百万（842）；金属和水泥浇筑的“铸造世界”（937）；世界之塔在正中心，合金外壳，像一把从天上插进地里的长刀，一个半世纪前是垂直加工中心（937）；
// 总指挥部、总参谋长的宅子离塔不远（937、966）；会议大楼、战争部、议会大楼、荣军路的医院（939、967、970）；老城区的 17 号街离人才市场两条街（976）；
// 城外一圈战壕和掩体，南边有主要入口（963、964）；城北有一栋物流大楼，从那里能看见塔和东北郊停工的公寓楼（968、969）；城西 970 章以后建集装箱港口（970、975）；第 11 号监狱（979）；城外的联盟基地有停机坪（984）。
// 推测的：八百米一格的街网和朝向、城有多大、每样东西的具体位置、铁路怎么走、城外的田和村子。地形是真实的摩洛哥西北角，西边临大西洋。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Field, Path, areaOf, bbox, centroid, curve, inside, sdPoly, type P, type Poly } from '../../poly.ts';
import { RoadCls, Z, cutBy, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export { areaOf, bbox, centroid, clamp, inside, mix, noise2, rng, sdPoly, smooth, wn };
export const { PI, cos, sin, hypot, abs, max, min, round, floor, atan2, ceil, sqrt } = Math, TAU = PI * 2;
export const SITE = 'yawente:', A = .14, CA = cos(A), SA = sin(A);
/** 街网的坐标：s 大致往东，t 大致往南 */
export const U = (s: number, t: number): P => [CA * s - SA * t, SA * s + CA * t], L = (x: number, z: number): P => [CA * x + SA * z, -SA * x + CA * z];
export const us = (p: P[]): P[] => p.map(q => U(q[0], q[1])), rect = (s0: number, t0: number, s1: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]], lot = (s0: number, t0: number, s1: number, t1: number): P[] => us(rect(s0, t0, s1, t1));
/** 会变样的章号：围城、触须爬出来、导弹打穿塔腰、城破、阅兵、港口开始运转 */
export const T = { siege: 963, flesh: 965, hit: 966, fall: 967, parade: 970, after: 971, port: 975 } as const;

// ───────── 街网 ─────────
/** 一格多宽；格线在 400 + 800k，其中 1200 + 2400m 是主干道 */
export const G = 800, MAJOR = 17, MINOR = 9; const hwK = (k: number): number => ((k - 1) % 3 + 3) % 3 === 0 ? MAJOR : MINOR, lineAt = (k: number): number => 400 + G * k;
/** 场地的范围（街网坐标），边正好是主干道 */
export const R0 = { s0: -20400, t0: -13200, s1: 13200, t1: 13200 } as const, REGION: P[] = lot(R0.s0, R0.t0, R0.s1, R0.t1);
export const BOX: [number, number, number, number] = (() => { const b = bbox(REGION); return [floor(b.x0), floor(b.z0), ceil(b.x1), ceil(b.z1)]; })();
/** 一格是不是城区。城缘是一级一级的台阶，不是圆的 */
export const urban = (i: number, j: number): boolean => { if (i > 11 || j < -13) return false; const [x, z] = U(i * G, j * G), r = hypot(i, j * 1.02) * G; return r < 9700 + 900 * wn(x, z, 5200, 3) + 420 * wn(x, z, 1900, 4); };
export const cellOf = (s: number, t: number): [number, number] => [round(s / G), round(t / G)];
/** 老城：不按方格走，街是弯的 */
export const OLD = { s0: -3600, t0: -1200, s1: -1200, t1: 1200 } as const, inOld = (i: number, j: number): boolean => i >= -4 && i <= -2 && abs(j) <= 1;
/** 阅兵走的大道：从塔前的广场往南，两边是议会大楼和会议大楼 */
export const AXIS = { t0: 400, t1: 3600, hw: 42 } as const;
/** 铁路：东西干线从城南穿过去，编组场以西岔出一条往南 */
export const RAIL = { t: 4800, s: -4800, hw: 26 } as const;
/** 17 号街：老城东边那条弯街，离人才市场隔两条街 */
export const S17: P[] = [[-1560, -1200], [-1640, -860], [-1720, -430], [-1660, 0], [-1580, 380], [-1650, 800], [-1600, 1200]];
const OLDST: { id: string; p: P[]; hw: number }[] = [{ id: 's17', p: S17, hw: 6.5 }, { id: 'old1', p: [[-3600, -420], [-3000, -330], [-2480, -520], [-1980, -340], [-1660, -260], [-1200, -400]], hw: 7 }, { id: 'old2', p: [[-3600, 440], [-3050, 560], [-2400, 380], [-1960, 520], [-1600, 460], [-1200, 400]], hw: 7 }, { id: 'old3', p: [[-2740, -1200], [-2620, -700], [-2820, -160], [-2640, 420], [-2760, 1200]], hw: 6.5 }];
const step = (a: P, b: P, d = 200): P[] => { const n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / d)); return Array.from({ length: n + 1 }, (_, i) => U(mix(a[0], b[0], i / n), mix(a[1], b[1], i / n))); };
const ok = { ruin: 0, through: true } as const;
const GRID: Line[] = (() => {
  const o: Line[] = [], K0 = -26, K1 = 16, J0 = -17, J1 = 16; // 每条格线只画挨着城区的那几段；主干道在城外接着走，窄一些
  for (const v of [true, false]) for (let k = v ? K0 : J0; k < (v ? K1 : J1); k++) { const hw = hwK(k), c = lineAt(k); if (v ? c <= R0.s0 || c >= R0.s1 : c <= R0.t0 || c >= R0.t1) continue; let run: [number, boolean, number] | undefined; const lo = v ? J0 : K0, hi = v ? J1 : K1;
    const flush = (e: number): void => { if (!run) return; const [f, city] = run, a = max(v ? R0.t0 + 260 : R0.s0 + 260, f * G - 400), b = min(v ? R0.t1 - 260 : R0.s1 - 260, e * G - 400); if (b - a > 100) o.push({ id: (v ? 'v' : 'h') + k + '_' + f, pts: v ? step([c, a], [c, b]) : step([a, c], [b, c]), hw: city ? hw : 4.6, cls: city ? hw > 10 ? RoadCls.Art : RoadCls.St : RoadCls.New, ...ok }); run = undefined; };
    for (let q = lo; q <= hi; q++) { const [a, b] = v ? [[k, q], [k + 1, q]] : [[q, k], [q, k + 1]], city = urban(a[0], a[1]) || urban(b[0], b[1]), cut = inOld(a[0], a[1]) && inOld(b[0], b[1]), want = !cut && (city || hw > 10), kind = city; if (run && (!want || run[1] !== kind)) flush(q); if (want && !run) run = [q, kind, k]; } flush(hi + 1); }
  return o;
})();
const LOCAL: Line[] = OLDST.map(l => ({ id: l.id, pts: curve(us(l.p), 60), hw: l.hw, cls: RoadCls.St, ...ok }));
/** 去港口的公路：接着 t = −1200 那条主干道往西 */
export const LINES: Line[] = [...GRID, ...LOCAL, { id: 'axis', pts: step([0, AXIS.t0], [0, AXIS.t1]), hw: 15, cls: RoadCls.Art, ...ok }, { ...road('portrd', us([[-12000, -1200], [-14000, -1150], [-15600, -900], [-16700, -520]]), 7, RoadCls.New, ok), from: T.parade }];
/** 第一级大街区：城里八百米一格，老城整片切成弯街，城外两公里四一格 */
export function cells(): Poly[] {
  const o: Poly[] = [], box = (s0: number, t0: number, s1: number, t1: number, e: number[]): void => { o.push({ p: lot(s0, t0, s1, t1), e }); };
  for (let K = -8; K <= 5; K++) for (let J = -5; J <= 5; J++) {
    const S0 = -1200 + 2400 * K, T0 = -1200 + 2400 * J, small: [number, number][] = []; for (let i = K * 3 - 1; i <= K * 3 + 1; i++) for (let j = J * 3 - 1; j <= J * 3 + 1; j++) small.push([i, j]);
    if (!small.some(q => urban(q[0], q[1]))) { /* 干线从中间过的格子也切成两半 */ const rail = J === 2, south = K === -2 && J > 2, h = 6; if (rail) { box(S0, T0, S0 + 2400, T0 + 1200, [h, h, 12, h]); box(S0, T0 + 1200, S0 + 2400, T0 + 2400, [12, h, h, h]); } else if (south) { box(S0, T0, S0 + 1200, T0 + 2400, [h, 12, h, h]); box(S0 + 1200, T0, S0 + 2400, T0 + 2400, [h, h, h, 12]); } else box(S0, T0, S0 + 2400, T0 + 2400, [h, h, h, h]); continue; }
    if (K === -1 && J === 0) { let c: Poly[] = [{ p: lot(OLD.s0, OLD.t0, OLD.s1, OLD.t1), e: [MAJOR, MAJOR, MAJOR, MAJOR] }]; for (const l of LOCAL) c = cutBy(c, l); o.push(...c.filter(q => areaOf(q.p) > 900)); continue; }
    for (const [i, j] of small) { const s = i * G, t = j * G, n = hwK(j - 1), e = hwK(i), f = hwK(j), w = hwK(i - 1); if (j === 6) { box(s - 400, t - 400, s + 400, t, [n, e, RAIL.hw, w]); box(s - 400, t, s + 400, t + 400, [RAIL.hw, e, f, w]); } else if (i === -6 && j > 6) { box(s - 400, t - 400, s, t + 400, [n, RAIL.hw, f, w]); box(s, t - 400, s + 400, t + 400, [n, e, f, RAIL.hw]); } else if (i === 0 && j >= 1 && j <= 4) { box(s - 400, t - 400, s, t + 400, [n, AXIS.hw, f, w]); box(s, t - 400, s + 400, t + 400, [n, e, f, AXIS.hw]); } else box(s - 400, t - 400, s + 400, t + 400, [n, e, f, w]); }
  }
  return o;
}

// ───────── 海岸 ─────────
/** 港口：岸壁顺着真实的海岸线。局部坐标 s 沿岸从北往南，+t 是陆地，−t 是水 */
export const PORT = { x: -17690, z: -3010, a: 2.214, half: 980, back: 720, y: 4.6 } as const; const PC = cos(PORT.a), PS = sin(PORT.a);
export const inP = (x: number, z: number): P => { const u = x - PORT.x, v = z - PORT.z; return [PC * u + PS * v, PS * u - PC * v]; }, outP = (s: number, t: number): P => [PORT.x + PC * s + PS * t, PORT.z + PS * s - PC * t];
export const portD = (x: number, z: number): number => { const [s, t] = inP(x, z); return max(abs(s) - PORT.half, -t, t - PORT.back); };
/** 西海岸，从北到南 */
const COAST: P[] = curve([[-12500, -16900], [-13050, -14100], [-13600, -13000], [-14100, -12000], [-14700, -11000], [-15120, -10000], [-15480, -9000], [-15620, -8000], [-15640, -7000], [-15840, -6000], [-16080, -5000], [-16700, -4180], outP(-PORT.half - 120, 60)], 220).concat([outP(-PORT.half, 0), outP(PORT.half, 0)], curve([outP(PORT.half + 120, 70), [-18760, -1700], [-19480, -1000], [-20180, 0], [-20800, 1000], [-21050, 2000], [-21180, 3000], [-21420, 4000], [-21720, 5000], [-22220, 6000], [-22520, 7000], [-22820, 8000], [-23300, 9400], [-23700, 12000]], 220));
const SEA: P[] = [...COAST, [-27000, 12000], [-27000, -16900]];
const shoreF = new Field(-24500, -16600, -11500, 12000, 60, (x, z) => { const d = sdPoly(SEA, x, z); if (abs(d) > 1400) return d; const hard = smooth(60, 460, portD(x, z)); return d + (52 * wn(x, z, 700, 11) + 22 * wn(x, z, 190, 12)) * hard; });
/** 离岸多远，水里是负数 */ export const shoreD = (x: number, z: number): number => x > -11600 ? 1e4 : shoreF.at(x, z);

// ───────── 整平的场地（街网坐标） ─────────
export interface Pad { id: string; s0: number; t0: number; s1: number; t1: number; y: number; m: number }
const pad = (id: string, s0: number, t0: number, s1: number, t1: number, m = 160, y?: number): Pad => ({ id, s0, t0, s1, t1, m, y: y ?? round(dem(...U((s0 + s1) / 2, (t0 + t1) / 2)) * 2) / 2 });
export const PADS = {
  tower: pad('tower', -391, -391, 391, 391, 260, 26), hq: pad('hq', -1183, -391, -409, 391), war: pad('war', 409, -391, 1183, 391), parl: pad('parl', -391, 409, -44, 791), conf: pad('conf', 44, 409, 391, 791),
  staff: pad('staff', 409, -1183, 700, -900), tier: pad('tier', -391, -760, -120, -409), market: pad('market', -1183, -760, -820, -409), hall: pad('hall', -1183, 409, -760, 760), hosp: pad('hosp', 2420, -1183, 2790, -880),
  yard: pad('yard', -5183, 4409, -1217, 5191, 260), depot: pad('depot', -4391, -6791, -3809, -6409, 220), idle: pad('idle', 1617, -8783, 3183, -8009, 260), jail: pad('jail', 6009, 2009, 6791, 2791, 240), air: pad('air', -9300, 8640, -6260, 9760, 380), steel: pad('steel', 4017, 6409, 5983, 7583, 260), cast: pad('cast', 3617, -1183, 5191, -409, 260),
} as const; const PL = Object.values(PADS);
export const padD = (q: Pad, x: number, z: number): number => { const [s, t] = L(x, z); return max(q.s0 - s, s - q.s1, q.t0 - t, t - q.t1); };
/** 场地中心和朝向：给手工场地当原点 */ export const mid = (q: Pad): P => U((q.s0 + q.s1) / 2, (q.t0 + q.t1) / 2);
export const near0 = (d: number, u: number, v: number): number => 1 - smooth(u, v, d);
/** 没有码头前沿的坑 */
export function base(x: number, z: number): number {
  let h = dem(x, z); const [s, t] = L(x, z); if (x < -11600) { const c = shoreD(x, z); if (c < 900) { const bank = c < 0 ? -9 * smooth(0, -300, c) - 1.6 * smooth(0, -16, c) - .004 * max(0, -c - 300) : 1.6 + 12 * smooth(0, 420, c) + 10 * smooth(300, 900, c); h = c < 0 ? min(max(h, -90), bank) : min(max(h, 1.2 + min(c, 60) * .03), mix(bank, h, smooth(260, 900, c))); } const p = portD(x, z); if (p < 460 && c > -5) h = mix(h, PORT.y, near0(p, 0, 440)); return h; }
  for (const q of PL) { const d = max(q.s0 - s, s - q.s1, q.t0 - t, t - q.t1); if (d < q.m) h = mix(h, q.y, near0(d, 0, q.m)); } return h;
}

// ───────── 铁路 ─────────
export const RAILS: Line[] = [
  { id: 'railew', pts: step([R0.s0 + 300, RAIL.t], [PADS.yard.s0 + 20, RAIL.t], 160), hw: 5.4, cls: RoadCls.Rail, ruin: 0 }, { id: 'raile', pts: step([PADS.yard.s1 - 20, RAIL.t], [R0.s1 - 300, RAIL.t], 160), hw: 5.4, cls: RoadCls.Rail, ruin: 0 },
  { id: 'rails', pts: step([RAIL.s, PADS.yard.t1 - 10], [RAIL.s, R0.t1 - 300], 160), hw: 5.4, cls: RoadCls.Rail, ruin: 0 },
  { ...road('railport', [U(-12900, 4794), U(-13700, 4640), U(-14500, 3900), U(-15300, 2500), U(-16100, 1300), outP(700, 760), outP(300, 660), outP(-300, 640), outP(-820, 640)], 3.4, RoadCls.Rail, { ruin: 0 }), from: T.parade }];
const railP = new Path(RAILS.map(l => l.pts), 400); export const railD = (x: number, z: number): number => railP.near(x, z)?.d ?? 1e4;
const s17P = new Path([curve(us(S17), 60)], 300); export const s17D = (x: number, z: number): number => s17P.near(x, z)?.d ?? 1e4;

// ───────── 南边的防线 ─────────
/** 从城的南缘到最外面一道战壕（街网坐标）。主要入口开在 s = 1200 的主干道上 */
export const FRONT = { s0: -3300, t0: 10460, s1: 5700, t1: 12500, gate: 1200 } as const;
export const frontD = (x: number, z: number): number => { const [s, t] = L(x, z); return max(FRONT.s0 - s, s - FRONT.s1, FRONT.t0 - t, t - FRONT.t1); };
/** 东边铁路支线上的列车炮（966） */ export const GUNS = { s: 11500, t: 4800 } as const;

// ───────── 分区 ─────────
export const cityZone = (i: number, j: number): Z => {
  if (max(abs(i), abs(j)) <= 1) return Z.Core; if (inOld(i, j)) return Z.OldRes; if (i >= 2 && i <= 4 && j >= -3 && j <= -1) return Z.Estate; const r = hypot(i, j), [x, z] = U(i * G, j * G); if (abs(j - 6) <= 1 && abs(i) > 1) return Z.Industry; if (i === -6 && j > 6 || i === -5 && j > 6) return Z.Industry;
  if (r < 4.7) return Z.Urban; const k = wn(x, z, 3100, 5) + .42 * wn(x, z, 1200, 6) + (r > 8 ? .16 : 0); return k > -.06 ? Z.Industry : Z.Urban;
};
/** 离城区多远（粗略，按格算） */
export const cityD = (s: number, t: number): number => { const [i, j] = cellOf(s, t); if (urban(i, j)) return -1; let d = 1e4; for (let a = i - 3; a <= i + 3; a++) for (let b = j - 3; b <= j + 3; b++) if (urban(a, b)) d = min(d, hypot(max(0, abs(s - a * G) - 400), max(0, abs(t - b * G) - 400))); return d; };
export function zone(x: number, z: number): Z {
  const [s, t] = L(x, z), [i, j] = cellOf(s, t); if (urban(i, j)) return cityZone(i, j); if (shoreD(x, z) < 60 || portD(x, z) < 60) return Z.Wild; if (frontD(x, z) < 80) return Z.Wild; const d = cityD(s, t), k = wn(x, z, 1500, 35); if (d < 700 + 500 * k && wn(x, z, 900, 37) > -.1) return Z.Village; if (wn(x, z, 2100, 38) > .52) return Z.Village; return dem(x, z) < 92 && k > -.45 ? Z.Field : Z.Wild;
}
void noise2; void floor; void sqrt; void atan2; void TAU; void SITE; void inside; void centroid;
