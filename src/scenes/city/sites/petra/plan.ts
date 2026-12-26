// 佩特拉要塞（432–1036）：卓巴尔山脉双头峰之间的山口，翻山去驼峰王国的唯一一条路。坐标 ll:100.3,30.5，米，x 向东、z 向南。
// 写到的：卡在两座山之间，外形像圆形剧场，弧形混凝土墙外面加了石块和木头，墙垛边是铸铁大炮，墙头有轻重机枪（432）；四四方方的民宅从山谷往两边山脊爬，常住七八万人（432）；城门口是集市，泥巴路，两根木棍支着花花绿绿的亚麻布，水果摊挨着卖枪的铺子（432、449）；城里有可以定做弹药的工坊（432）；仙人掌旅馆（433）；到处是猫（433）；白熊骑士团的银行是一间租来的仓库（437）；南边有码头（438）；城主的宫廷是一座城堡，还有监狱和地牢（438、440、441）；飞机停在北边的戈壁滩，后来送给了城主（449、451）；铁路沿着山脚修到这里（683），712 章已经通车；列车上看见城堡和山脉连成一体（1036）。
// 推测：圆场原来是繁荣纪元的山口体育场（二十公里外有度假酒店，433）；所有尺寸；城墙的走线；民宅是毛石砌的，上层抹白灰；街道、广场、神殿、车站的样子。
import { clamp, hash3, mix, rng, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { areaOf, bbox, centroid, distLine, inside, inset, sdPoly, split, splitLoop, type Box, type Cut, type P, type Poly } from '../../poly.ts';
import { boxD, boxIn, carve, rect } from '../luotuo/plan.ts';
import { dem } from './dem.ts';
import { plain } from './land.ts';

export const { PI, cos, sin, hypot, abs, max, min, round, floor, atan2, ceil, sqrt } = Math, TAU = PI * 2;
export { boxD, clamp, hash3, mix, rect, rng, smooth, wn, distLine, inside, sdPoly };
export const SITE = 'll:100.3,30.5';
/** 会变样的章号：银行挂牌、打仗、打赢、飞机送给城主、开始修铁路、通车（也通了电，推测） */ export const T = { bank: 437, war: 438, won: 449, plane: 451, works: 683, train: 712 } as const;
export const BOX: [number, number, number, number] = [-2100, -3100, 2100, 3100];

// ───────── 圆场 ─────────
/** 中心、外圈半轴、看台多深、场地标高 */ export const RING = { c: [60, -180] as P, a: 300, b: 200, d: 52, y: 4134, n: 72 } as const;
export const ringAt = (th: number, d = 0): P => [RING.c[0] + cos(th) * (RING.a - d), RING.c[1] + sin(th) * (RING.b - d)];
/** 离圆场外墙多远，里面为负（近似） */ export const ringD = (x: number, z: number, d = 0): number => { const a = RING.a - d, b = RING.b - d, u = x - RING.c[0], v = z - RING.c[1], k = hypot(u / a, v / b); if (k < 1e-4) return -b; const g = hypot(u / (a * a), v / (b * b)) / k; return (k - 1) / g; };
/** 按弧长等分的角度，第 0 段从正北开始，顺时针 */
let TH: number[] | undefined; export const angles = (): number[] => { if (TH) return TH; const M = 1440, S = [0]; for (let i = 1; i <= M; i++) { const a = ringAt(-PI / 2 + (i - 1) / M * TAU), b = ringAt(-PI / 2 + i / M * TAU); S.push(S[i - 1] + hypot(b[0] - a[0], b[1] - a[1])); } const L = S[M], o: number[] = []; let k = 0; for (let i = 0; i <= RING.n; i++) { const s = i / RING.n * L; while (k < M - 1 && S[k + 1] < s) k++; o.push(-PI / 2 + (k + (s - S[k]) / (S[k + 1] - S[k])) / M * TAU); } return TH = o; };
/** 第 i 段有几层拱：北面四层，断口一边在东、一边在西，南面只剩两层 */ export const tiers = (i: number): number => { const q = (i % RING.n + RING.n) % RING.n; return q < 17 || q > 56 ? 4 : q < 21 || q > 53 ? 3 : 2; };
export const TIER = 12.4;

// ───────── 两翼的城墙 ─────────
/** 西翼：从圆场西头出发，过商队城门，爬到悬崖下面 */ export const WEST: P[] = [[-236, -196], [-290, -236], [-345, -252], [-410, -256], [-520, -244], [-640, -222], [-750, -236], [-860, -276], [-960, -300]];
/** 东翼：过铁路口，爬上东坡 */ export const EAST: P[] = [[356, -196], [415, -200], [500, -194], [620, -172], [740, -152], [850, -136], [950, -134]];
/** 商队城门、铁路口 */ export const GATE: P = [-345, -252], RAILGATE: P = [415, -200];
export const wingD = (x: number, z: number): number => min(distLine(WEST, x, z), distLine(EAST, x, z));
/** 墙的南边（城里）为正 */ export const behind = (x: number, z: number): boolean => { const w = x < RING.c[0] ? WEST : EAST, q = w === WEST ? -1 : 1; let bz = w[0][1]; for (let i = 1; i < w.length; i++) { const a = w[i - 1], b = w[i]; if (x * q >= a[0] * q && x * q <= b[0] * q) { bz = mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); break; } bz = b[1]; } return z > bz; };

// ───────── 路 ─────────
/** 商队走的大路：从北边戈壁进城门，穿过集市和全城，到南边的码头 */
export const ROADN: P[] = [[60, -3300], [-20, -2500], [-90, -1700], [-190, -1000], [-300, -560], [-345, -300], [-345, -252]];
export const MAIN: { p: P[]; hw: number }[] = [
  { p: [[-345, -252], [-346, -60], [-338, 70], [-290, 190], [-200, 380], [-110, 600], [-60, 850], [-70, 1150], [-30, 1500], [-20, 1760]], hw: 8 },
  { p: [[60, 0], [60, 330], [10, 470], [-110, 600]], hw: 7 },
  { p: [[-760, 330], [-560, 318], [-243, 290], [60, 262], [250, 280], [372, 300], [560, 320]], hw: 5 }, { p: [[-560, 740], [-80, 730], [250, 720], [372, 760], [760, 790]], hw: 5 },
  { p: [[-800, 1140], [-70, 1150], [300, 1130], [800, 1110]], hw: 5 }, { p: [[-600, 1500], [-30, 1500], [260, 1480], [900, 1500]], hw: 5 }, { p: [[250, 60], [262, 280], [250, 720], [300, 1130], [220, 1480], [60, 1760]], hw: 4.5 }];
export const ROADS: P[] = [[-20, 1760], [-60, 2050], [-70, 2300], [-66, 2700], [-90, 3300]];
/** 铁路的走线（683 起修，712 起通车） */ export const RAIL: P[] = [[640, -3300], [530, -2200], [452, -1300], [420, -700], [415, -200], [424, 100], [440, 330], [440, 720], [420, 1000], [365, 1350], [285, 1700], [232, 2100], [198, 2600], [178, 3300]];
export const railD = (x: number, z: number): number => distLine(RAIL, x, z);
export const mainD = (x: number, z: number): number => min(...MAIN.map(m => distLine(m.p, x, z) - m.hw));
export const roadD = (x: number, z: number): number => min(distLine(ROADN, x, z) - 7, distLine(ROADS, x, z) - 6);

// ───────── 手工做的地块 ─────────
/** 集市：城门里一长条，南头开口 */ export const MARKET: P[] = [[-452, -232], [-262, -222], [-244, -120], [-200, 10], [-150, 120], [-250, 150], [-452, 132]];
export const LOT = { hotel: rect(-452, 150, -374, 214), bank: rect(-226, 158, -146, 222), arms: rect(-452, 372, -330, 462), plaza: rect(-24, 34, 144, 176), temple: rect(4, 184, 116, 250), grove: rect(-132, 162, -72, 222), station: rect(372, 320, 470, 736) } as const;
const OWNS = Object.values(LOT); export const taken = (x: number, z: number, m: number): boolean => OWNS.some(r => boxD(r, x, z) < m) || sdPoly(MARKET, x, z) < m || ringD(x, z) < m + 9 || railD(x, z) < m + 7;
/** 码头：河从这里开始能走船 */ export const DOCK = { x: 14, z0: 2380, z1: 2720 } as const;
/** 卓巴尔河：从山谷南口流出来，前三百多米挖宽成港池 */ export const RIVER: P[] = [[47, 2356], [46, 2740], [30, 3140], [10, 3940]];
export const riverD = (x: number, z: number): number => distLine(RIVER, x, z) - mix(32, 19, smooth(2690, 2800, z)); export const waterY = (z: number): number => 4090.9 - max(0, z - 2700) * .0015;
/** 南边的城区到哪里为止：参差的一条线 */ export const south = (x: number, z: number): number => 1640 + 190 * wn(x, 9, 330, 47) + 50 * wn(x, z, 60, 48);

// ───────── 地形 ─────────
export const nat = (x: number, z: number): number => dem(x, z);
export const steep = (x: number, z: number): number => hypot(dem(x + 12, z) - dem(x - 12, z), dem(x, z + 12) - dem(x, z - 12)) / 24;
/** 谷底的边：z 每二十米一行，山坡从这里开始 */
const Z0 = -240, Z1 = 1800, DZ = 20; let EDGE: [number[], number[]] | undefined;
const raw = (z: number, s: number): number => { const base = dem(s < 0 ? -150 : 250, z); let x = s < 0 ? -300 : 380; while (abs(x) < 900 && dem(x, z) < base + 30) x += s * 6; return x; };
export function edge(z: number, s: number): number { EDGE ??= [-1, 1].map(q => { const o = Array.from({ length: (Z1 - Z0) / DZ + 1 }, (_, i) => raw(Z0 + i * DZ, q)); return o.map((_, i) => { let t = 0, n = 0; for (let j = -5; j <= 5; j++) { const v = o[clamp(i + j, 0, o.length - 1)], w = 6 - abs(j); t += v * w; n += w; } return t / n; }); }) as [number[], number[]]; const l = EDGE[s < 0 ? 0 : 1], f = clamp((z - Z0) / DZ, 0, l.length - 1.001), i = floor(f); return mix(l[i], l[i + 1], f - i); }

// ───────── 房子 ─────────
export interface House { x: number; z: number; g: number; a: number; b: number; fl: number; seed: number; /** 房基的海拔 */ y: number; /** 哪几面临街：1 −t，2 +s，4 +t，8 −s */ mask: number; k: 'flat' | 'hill' | 'shop'; /** 山坡上第几层台地 */ row?: number }
export interface Block { p: P[]; b: Box; c: P; seed: number; h: House[]; open: [number, number, number][] }
export interface Lane { p: P[]; hw: number; seed: number }
/** 山坡上连接两层台地的石阶：脚下、方向、长、升高 */ export interface Stair { x: number; z: number; y: number; g: number; L: number; H: number; seed: number }
let town: { blocks: Block[]; lanes: Lane[]; hill: House[]; stairs: Stair[] } | undefined; export const drop = (): void => { town = undefined; };
export const FLOOR = (): P[] => { const o: P[] = []; for (let z = -40; z <= 1760; z += 60) o.push([edge(z, 1) - 3, z]); for (let z = 1760; z >= -40; z -= 60) o.push([edge(z, -1) + 3, z]); return o; };
/** 房子有多密：中间 1，南头和高处稀 */ export const dens = (x: number, z: number): number => clamp(1.1 - max(0, z - 700) / 1500 - max(0, abs(x) - 500) / 1500 + .16 * wn(x, z, 380, 41));
export const FH = 3.05;
const ROW = 15.6;
export function lay(): NonNullable<typeof town> {
  if (town) return town; const cuts: Cut[] = [], r = rng(432), blocks: Block[] = [], lanes: Lane[] = [], hill: House[] = [], stairs: Stair[] = []; const poly = FLOOR(); let q: Poly[] = [{ p: poly, e: poly.map(() => 0) }];
  for (const m of MAIN) q = q.flatMap(v => split(v, m.p, m.hw)); q = q.flatMap(v => split(v, RAIL, 8)); q = q.flatMap(v => splitLoop(v, Array.from({ length: 60 }, (_, i) => ringAt(i / 60 * TAU, -14)), 3)); q = q.flatMap(v => splitLoop(v, MARKET, 3));
  for (const o of OWNS) { const g = rect(o[0][0] - 3, o[0][1] - 3, o[2][0] + 3, o[2][1] + 3), [x0, z0] = g[0], [x1, z1] = g[2], L = 3000, hit = (v: Poly) => { const b = bbox(v.p); return b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0; }; for (const l of [[[x0, -L], [x0, L]], [[x1, -L], [x1, L]], [[-L, z0], [L, z0]], [[-L, z1], [L, z1]]] as P[][]) q = q.flatMap(v => hit(v) && areaOf(v.p) < 9e4 || hit(v) && g.some(c => inside(v.p, c[0], c[1])) ? split(v, l, 2.6, cuts) : [v]); }
  const free = (v: Poly) => { const c = centroid(v.p); return !taken(c[0], c[1], -4) && c[1] < south(c[0], c[1]) + 30; }; q = q.filter(free); const got = q.flatMap(v => carve(v, c => mix(7600, 4300, dens(c[0], c[1])), A => A > 30000 ? 2.9 : A > 12000 ? 2.1 : 1.5, r, cuts)).filter(free);
  const lane = (p: P[], hw: number) => { let run: P[] = []; const end = () => { if (run.length > 1) lanes.push({ p: run, hw, seed: lanes.length & 65535 }); run = []; }; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / 36)); for (let k = 0; k <= n; k++) { if (k === n && i + 2 < p.length) continue; const v: P = [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]; if (taken(v[0], v[1], hw < 4 ? 1 : -4) || railD(v[0], v[1]) < 9 || v[0] < edge(v[1], -1) - 4 || v[0] > edge(v[1], 1) + 4 || v[1] < -30 || hw < 4 && v[1] > south(v[0], v[1])) { end(); continue; } run.push(v); if (run.length > 4) { const l = run[run.length - 1]; end(); run = [l]; } } } end(); };
  for (const m of MAIN) lane(m.p, m.hw); for (const k of cuts) lane(k.p, k.hw);
  got.forEach((v, i) => {
    const w = inset(v, .7)?.p; if (!w || areaOf(w) < 130) return; const c = centroid(w), d = dens(c[0], c[1]), seed = (i * 31 + 11) & 65535, k: Block = { p: w, b: bbox(w), c, seed, h: [], open: [] }; blocks.push(k); const rr = rng(seed); if (hash3(i, 3, 432) < .035 && areaOf(w) > 1500) { k.open.push([c[0], c[1], seed]); return; }
    const TT = mix(250, 165, d); for (const l of carve({ p: w, e: w.map(() => 0) }, () => TT * (.7 + rr() * .8), () => 0, rr, [])) {
      const o = boxIn(l.p); if (!o || o.b < 2.4 || o.a < 2.8) continue; let { a, b } = o, g = atan2(o.uz, o.ux); if (taken(o.cx, o.cz, 1 + min(a, b)) || o.cz > south(o.cx, o.cz)) continue; const C = cos(g), S = sin(g), out = (s: number, t: number) => !inside(w, o.cx + C * s - S * t, o.cz + S * s + C * t), f = [out(0, -b - 1.5), out(a + 1.5, 0), out(0, b + 1.5), out(-a - 1.5, 0)], sd = floor(rr() * 60000); if (rr() > .62 + .36 * d || !f.some(Boolean) && rr() < .5) { k.open.push([o.cx, o.cz, sd]); continue; }
      const at = [[S, -C, b], [C, S, a], [-S, C, b], [-C, -S, a]].map(([x, z, e]) => mainD(o.cx + x * (e + 2), o.cz + z * (e + 2))), ord = [0, 1, 2, 3].sort((x, y) => (f[y] ? 1 : 0) - (f[x] ? 1 : 0) || at[x] - at[y]), top = ord[0]; let mask = 0; for (let j = 0; j < 4; j++) if (f[(top + j) % 4]) mask |= 1 << j; g += top * PI / 2; if (top % 2) [a, b] = [b, a]; const front = f[top] && at[top] < 3, y = min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => plain(o.cx + cos(g) * s * a - sin(g) * t * b, o.cz + sin(g) * s * a + cos(g) * t * b)));
      k.h.push({ x: o.cx, z: o.cz, g, a: a + .1, b: b + .1, y: y - .15, fl: clamp(round(.9 + d * 1.1 + rr() * 1.4 + (front ? .5 : 0)), 1, 4), seed: sd, mask: mask || 1, k: front ? 'shop' : 'flat' });
    }
  });
  /* 两边山坡：和坡脚平行的一层层台地，房子背靠山，正面朝着山谷 */ for (const s of [-1, 1]) for (let k = 0; k < 40; k++) {
    let z = -230, gap = 0; const at = (z: number): number => edge(z, s) + s * (9 + k * ROW) + 3.2 * wn(z, k * 9, 90, 43); while (z < 1780) {
      const h0 = hash3(floor(z * 3), k, s + 50), w = 8 + h0 * 7.5, zc = z + w / 2, x = at(zc), sl = steep(x, zc), y = plain(x, zc), tx = at(zc + 5) - at(zc - 5), a = atan2(10, tx) /* 台地的走向 */; z += w + (h0 > .8 ? 1.4 : .25); gap += w;
      if (gap > 74) { gap = 0; z += 3.2; const x0 = at(z - 1.6), x1 = at(z - 1.6) + s * ROW, y0 = plain(x0 - s * 6.6, z - 1.6), y1 = plain(x1 - s * 6.6, z - 1.6); if (sl < .86 && y < 4470 && behind(x, z) && z < south(x, z) + 40 && wingD(x0, z) > 12 && x0 > BOX[0] && dens(x0, z) > .12) stairs.push({ x: x0 - s * 6.6, z: z - 1.6, y: y0, g: s > 0 ? 0 : PI, L: ROW, H: y1 - y0, seed: (k * 53 + floor(z)) & 4095 }); }
      const d = dens(x, zc) * (1 - k / 46); if (sl > .8 || zc > south(x, zc) + 60 || y > 4452 + 18 * wn(x, zc, 200, 44) || !behind(x, zc) || wingD(x, zc) < 13 || ringD(x, zc) < 26 || railD(x, zc) < 13 || abs(mainD(x, zc)) < 0 || sdPoly(MARKET, x, zc) < 6 || taken(x, zc, 7) || hash3(floor(zc), k, s + 7) > .32 + .72 * d) continue;
      const g = s > 0 ? a - PI : a /* −t 朝着山谷 */, dd = 3.9 + h0 * 1.2, q = [[-1, -1], [1, -1]].map(([u, v]) => plain(x + cos(g) * u * w * .45 - sin(g) * v * dd, zc + sin(g) * u * w * .45 + cos(g) * v * dd)), fl = clamp(round(1.3 + d * 1.1 + hash3(floor(zc), k, 9) * 1.1 + sl * 1.3), 1, 4); hill.push({ x, z: zc, g, a: w / 2, b: dd, y: min(...q) - .5, fl, seed: floor(hash3(floor(zc * 7), k, s + 90) * 60000), mask: 1 | (h0 > .8 ? 2 : 0), k: 'hill', row: k });
    }
  }
  return town = { blocks, lanes, hill, stairs };
}
