// 银月城的规划：哪些岛砌了石岸、窄水道怎么切、主路和桥、街坊和每一栋房子的位置。坐标是米，原点 92.30°E、21.30°N，x 向东、z 向南。
// 写到的：坐落在泛滥平原上，零碎的小岛，水道在建筑之间穿行（433）；王国最繁忙的港口；城像积木一样，觉得哪里合适就往哪里加（809）；大理石建筑、平整的砖石路（807、809）；港湾是半弧形，像一弯月牙（1035）；贸易市场离码头一公里（690）；两艘外国军舰停在城的正前方（659）。
// 推测：每座岛的轮廓、水道和桥的走向、各处地标在哪座岛上。
import { clamp, mix, rng, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { Field, areaOf, bbox, centroid, distLine, inside, inset, obb, rectIn, split, type Box, type Cut, type P, type Poly } from '../../poly.ts';
import { RAW } from './isles.ts';

export const { PI, cos, sin, hypot, abs, max, min, round, floor, atan2 } = Math;
export const SITE = 'oasis:yinyue', RAD = PI / 180;
/** 会变样的章号：外国军舰来、走，联盟使馆，铁路通车，厂子开工，驻军 */ export const T = { war: 659, calm: 666, embassy: 690, mill: 713, rail: 727, guard: 780 } as const;
/** 石岸的顶面、岛里的地面 */ export const YQ = 2.72, YG = 2.69;
export const DEG = (a: number) => a * RAD;
/** 月牙港：岸线是一段圆弧，正中对着西南 */ export const ARC = { c: [-3691, 5957] as P, r: 1311, a0: -95, a1: 0, mid: -47.5 };
export const onArc = (deg: number, r = ARC.r): P => [ARC.c[0] + cos(deg * RAD) * r, ARC.c[1] + sin(deg * RAD) * r];
const sweep = (a: number, b: number, r: number, st = 3.5): P[] => { const n = Math.ceil(abs(b - a) / st); return Array.from({ length: n + 1 }, (_, i) => onArc(a + (b - a) * i / n, r)); };

const poly = (i: number): P[] => { const o: P[] = []; for (let k = 0; k < RAW[i].length; k += 2) o.push([RAW[i][k], RAW[i][k + 1]]); return o; };
/** 南端的大岛：西南一面削成圆弧 */
const FRONT: P[] = [[-2520, 3820], [-2430, 3945], [-2740, 4170], [-2700, 4400], [-2420, 4555], [-1880, 4490], [-1815, 4550], [-2180, 5190], [-2255, 5640], [-2322, 5930], ...sweep(0, -95, ARC.r), [-3760, 4470], [-3600, 4330], [-3130, 4170]];
const mole = (a: number, b: number): P[] => [...sweep(a, b, ARC.r, 4), ...sweep(b, a, ARC.r + 16, 4)];
/** 两道防波堤，接着圆弧往外伸 */ export const MOLES: { p: P[]; tip: P; a: number }[] = [{ p: mole(.6, 28), tip: onArc(27.4, ARC.r + 8), a: 28 }, { p: mole(-95.6, -118), tip: onArc(-117.4, ARC.r + 8), a: -118 }];
/** 港口外的老炮台 */ export const FORT: P = [-1690, 5800], FORTR = 92;
const ring = (c: P, r: number, n: number, a0 = 0): P[] => Array.from({ length: n }, (_, i) => [c[0] + cos(a0 + i / n * 2 * PI) * r, c[1] + sin(a0 + i / n * 2 * PI) * r]);
/** 城里砌石岸的岛（RAW 的序号）。5 号换成上面那座，28、41 号清掉 */
const TOWN = [2, 6, 26, 23, 25, 15, 39, 10, 7, 13, 32, 50, 43], GONE = [5, 28, 41];

/** 城有多密：沿这条线两边最密 */
const SPINE: P[] = [[-2850, 4900], [-2300, 4300], [-1750, 3500], [-1450, 2500], [-1250, 1950]], ARM: P[] = [[-1750, 3500], [-1050, 3850], [-820, 4600]];
export const dens = (x: number, z: number): number => smooth(1500, 760, min(distLine(SPINE, x, z), distLine(ARM, x, z) + 260) + 260 * wn(x, z, 950, 41));

// ───────── 地标 ─────────
export interface Own { c: P; g: number; a: number; b: number }
const own = (x: number, z: number, deg: number, a: number, b: number): Own => ({ c: [x, z], g: deg * RAD, a, b });
/** 每处的中心、朝向（−t 是正门）、半长、半宽 */
export const LOT = {
  square: { c: onArc(ARC.mid, ARC.r + 118), g: (ARC.mid - 90) * RAD, a: 150, b: 112 } as Own,
  lord: own(-2205, 4270, 0, 300, 170), bank: own(-2035, 3690, -24, 40, 34), embassy: own(-2255, 2520, -90, 62, 56), market: own(-1600, 4905, -52.6, 150, 86),
  inns: { c: onArc(-17, ARC.r + 32), g: (-17 - 90) * RAD, a: 96, b: 20 } as Own, customs: { c: onArc(-79, ARC.r + 46), g: (-79 - 90) * RAD, a: 74, b: 34 } as Own,
  theatre: own(-1640, 2960, 180, 46, 38), baths: own(-900, 3480, 0, 44, 36), arsenal: own(-3330, 4560, 32, 150, 62), fish: own(-1300, 5310, -46, 120, 34), school: own(-700, 2330, 0, 58, 46),
} as const;
export type OwnId = keyof typeof LOT;
export const local = (o: Own, x: number, z: number): P => { const u = x - o.c[0], v = z - o.c[1], c = cos(o.g), s = sin(o.g); return [c * u + s * v, -s * u + c * v]; };
/** 岸边的货栈：在圆弧上的角度、半长。避开水道口 */ export const SHEDS: [number, number][] = [[-90.6, 15], [-71.5, 20], [-68, 15], [-55.3, 16], [-31.4, 20], [-6.6, 18]];
const OWNS = [...Object.values(LOT), ...SHEDS.map(([d, a]): Own => ({ c: onArc(d, ARC.r + 24), g: (d - 90) * RAD, a: a + 2, b: 11 }))] as Own[];
export const taken = (x: number, z: number, m: number): boolean => { for (const o of OWNS) { const [s, t] = local(o, x, z); if (abs(s) < o.a + m && abs(t) < o.b + m) return true; } return false; };

// ───────── 主路 ─────────
/** 走线和半宽。跨水的地方自动架桥 */
export const MAIN: { p: P[]; hw: number }[] = [
  { p: [[-2652, 4832], [-2560, 4640], [-2575, 4470], [-2650, 4180], [-2520, 3950], [-2470, 3880], [-2300, 3775], [-2100, 3745], [-1900, 3640], [-1500, 3780], [-1000, 3700], [-560, 3790], [-360, 3990], [-60, 4240], [130, 4480], [330, 4700]], hw: 7 },
  { p: [[-1900, 3640], [-1955, 3470], [-1890, 3280], [-1740, 3190], [-1690, 2840]], hw: 5 }, { p: [[-1690, 2840], [-1900, 2735], [-2140, 2735], [-2360, 2700], [-2560, 2560], [-2740, 2480], [-2860, 2640], [-3000, 2900], [-3300, 3050], [-3700, 3100]], hw: 5 },
  { p: [[-1690, 2840], [-1500, 2790], [-1300, 2840], [-1000, 2500], [-700, 2420], [-640, 2050], [-640, 1760], [-800, 1500], [-1000, 1100]], hw: 5 }, { p: [[-2480, 5080], [-2160, 5060], [-1900, 5120], [-1700, 5090], [-1430, 4900], [-1200, 4960], [-900, 5000], [-640, 4960], [-520, 5300]], hw: 6 },
  { p: [[-1000, 3700], [-880, 3960], [-820, 4260], [-740, 4560], [-640, 4960]], hw: 5 }, { p: [[-2740, 2480], [-2700, 2100], [-2690, 1780], [-2660, 1500], [-2600, 1100]], hw: 4.5 }];

export const seg = (a: P, b: P): { c: P; g: number; L: number } => ({ c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], g: atan2(b[1] - a[1], b[0] - a[0]), L: hypot(b[0] - a[0], b[1] - a[1]) });
const hits = (l: P[], m: number): boolean => { for (let i = 0; i + 1 < l.length; i++) { const { L } = seg(l[i], l[i + 1]), n = Math.ceil(L / 12); for (let k = 0; k <= n; k++) if (taken(mix(l[i][0], l[i + 1][0], k / n), mix(l[i][1], l[i + 1][1], k / n), m)) return true; } return false; };
/** 按边退让；一条边都不用退的原样返回 */ const shrink = (q: Poly): P[] | undefined => q.e.some(v => v > 1e-3) ? inset(q)?.p : q.p;
/** 切成小块：每刀都从中段穿过去，略带弧度；不从地标上穿过 */
function carve(q: Poly, T: (x: number, z: number) => number, hw: (A: number) => number, bow: number, r: () => number, cuts: Cut[], m: number, out: Poly[], depth = 0): void {
  const A = areaOf(q.p), c = centroid(q.p); if (A < T(c[0], c[1]) * (.75 + r() * .6) || depth > 11) { out.push(q); return; } const o = obb(q.p); if (o.b < 9) { out.push(q); return; }
  for (let k = 0; k < (m < 0 ? 5 : 22); k++) {
    if (k === 8 || k === 15) { const { a, ux } = o; o.a = o.b; o.b = a; o.ux = -o.uz; o.uz = ux; }
    const t = (r() - .5) * (.34 + (k % 8) * .09) * o.a, b = (r() - .5) * bow * o.b, sk = (r() - .5) * .16, l: P[] = [], n = bow ? 6 : 1; for (let i = 0; i <= n; i++) { const v = (i / n * 2 - 1) * o.b * (n > 1 ? 1.5 : 2.2), s = t + sk * v + b * cos(i / n * PI) * .9 + b * .5 * sin(i / n * PI * 2); l.push([o.cx + o.ux * s - o.uz * v, o.cz + o.uz * s + o.ux * v]); }
    if (m >= 0 && hits(l, m)) continue; const w = hw(A), had = cuts.length, p = split(q, l, w, cuts); if (p.length < 2 || p.some(v => areaOf(v.p) < A * .12)) { cuts.length = had; continue; } for (const v of p) carve(v, T, hw, bow, r, cuts, m, out, depth + 1); return;
  }
  out.push(q);
}

export interface Islet { p: P[]; b: Box; seed: number; A: number; plain?: 'mole' | 'fort' | 'lord' }
export interface Bridge { a: P; b: P; hw: number; main: boolean; seed: number }
let base: { isles: Islet[]; canals: Cut[] } | undefined;
/** 砌了石岸的一座座小岛，和切出来的窄水道 */
export function isles(): { isles: Islet[]; canals: Cut[] } {
  if (base) return base; const r = rng(4331), canals: Cut[] = [], o: Islet[] = [], add = (p: P[], plain?: Islet['plain']) => o.push({ p, b: bbox(p), seed: o.length * 37 + 11, A: areaOf(p), plain });
  const src: P[][] = [FRONT, ...TOWN.filter(i => i !== 32).map(poly)]; for (const p of src) { /* 主岛先沿着和港湾平行的弧线挖一条运河 */ const first = p === FRONT ? split({ p, e: p.map(() => 0) }, sweep(-128, 24, ARC.r + 266, 4), 8, canals) : [{ p, e: p.map(() => 0) }]; const got: Poly[] = []; for (const f of first) carve(f, (x, z) => { const d = dens(x, z); return d > .55 ? 36000 : mix(210000, 60000, d / .55); }, A => A > 260000 ? 9 : A > 110000 ? 7 : 5.4, .5, r, canals, 12, got); for (const q of got) { const v = shrink(q); if (v && areaOf(v) > 1500) add(v); } }
  add(poly(32), 'lord'); for (const m of MOLES) add(m.p, 'mole'); add(ring(FORT, FORTR, 10, .2), 'fort'); return base = { isles: o, canals };
}
/** 天然岸线的岛和东岸 */ export const WILD: { p: P[]; b: Box; i: number }[] = RAW.map((_, i) => i).filter(i => !TOWN.includes(i) && !GONE.includes(i)).map(i => { const p = poly(i); return { p, b: bbox(p), i }; });

const near = (list: { p: P[]; b: Box }[], x: number, z: number, m: number): number => { let d = m, on = false; for (const q of list) { const b = q.b; if (x < b.x0 - m || x > b.x1 + m || z < b.z0 - m || z > b.z1 + m) continue; const e = distLine(q.p, x, z, true); if (e < d) d = e; if (!on && inside(q.p, x, z)) on = true; } return on ? d : -d; };
/** 离石岸多远：岛上是正数，水里是负数，八十米封顶 */ export const quayAt = (x: number, z: number): number => near(isles().isles, x, z, 80);
let qf: Field | undefined, wf: Field | undefined;
export const QB: Box = { x0: -5000, z0: 550, x1: 700, z1: 6700 };
export const quayD = (x: number, z: number): number => x < QB.x0 || x > QB.x1 || z < QB.z0 || z > QB.z1 ? -80 : (qf ??= new Field(QB.x0, QB.z0, QB.x1, QB.z1, 6, quayAt)).at(x, z);
/** 离天然岸线多远，二百二十米封顶 */ export const wildD = (x: number, z: number): number => (wf ??= new Field(-6400, -3600, 3400, 7300, 20, (a, b) => near(WILD, a, b, 220))).at(x, z);

/** 折线跨水的地方：从这边石岸到那边石岸 */
function spans(p: P[], hw: number, main: boolean, seed: number): Bridge[] {
  const o: Bridge[] = [], land = (q: P) => quayAt(q[0], q[1]) > .05 || wildD(q[0], q[1]) > 6; let a: P | undefined, prev = p[0], on = land(p[0]); for (let i = 0; i + 1 < p.length; i++) { const { L } = seg(p[i], p[i + 1]), n = Math.ceil(L / 1.2); for (let k = 1; k <= n; k++) { const q: P = [mix(p[i][0], p[i + 1][0], k / n), mix(p[i][1], p[i + 1][1], k / n)], v = land(q); if (on && !v) a = prev; else if (!on && v && a) { if (hypot(q[0] - a[0], q[1] - a[1]) > 5) o.push({ a, b: q, hw, main, seed: seed + o.length * 7 }); a = undefined; } on = v; prev = q; } } return o;
}
let br: Bridge[] | undefined;
export function bridges(): Bridge[] {
  if (br) return br; const o: Bridge[] = MAIN.flatMap((m, i) => spans(m.p, m.hw, true, i * 61 + 5)), far = (c: P, d: number) => o.every(v => { const m = seg(v.a, v.b).c; return hypot(m[0] - c[0], m[1] - c[1]) > d; });
  /* 两条主路在同一处过河只留一座 */ for (let i = o.length - 1; i > 0; i--) if (o.slice(0, i).some(v => hypot(v.a[0] - o[i].a[0], v.a[1] - o[i].a[1]) < 14)) o.splice(i, 1);
  let n = 0; for (const c of isles().canals) { const r = rng(n * 13 + 3), L = c.p.reduce((s, q, i) => i ? s + hypot(q[0] - c.p[i - 1][0], q[1] - c.p[i - 1][1]) : 0, 0), k = max(1, round(L / 125)); n++; if (L < 40) continue; for (let i = 0; i < k; i++) { let d = L * (i + .3 + r() * .4) / k, j = 1; while (j < c.p.length - 1) { const l = hypot(c.p[j][0] - c.p[j - 1][0], c.p[j][1] - c.p[j - 1][1]); if (d <= l) break; d -= l; j++; } const { g, L: l } = seg(c.p[j - 1], c.p[j]), u = clamp(d / l), m: P = [mix(c.p[j - 1][0], c.p[j][0], u), mix(c.p[j - 1][1], c.p[j][1], u)], nx = -sin(g), nz = cos(g), w = c.hw + .1, a: P = [m[0] - nx * w, m[1] - nz * w], b: P = [m[0] + nx * w, m[1] + nz * w];
    if (dens(m[0], m[1]) < .06 || !far(m, 34) || quayAt(a[0] - nx * 5, a[1] - nz * 5) < 3 || quayAt(b[0] + nx * 5, b[1] + nz * 5) < 3 || taken(m[0], m[1], 14)) continue; o.push({ a, b, hw: 1.5 + r() * .9, main: false, seed: n * 5 + i }); } }
  return br = o;
}

// ───────── 街坊和房子 ─────────
/** 门脸的位掩码：1 朝 −t，2 朝 +s，4 朝 +t，8 朝 −s。pal：大水道边的府邸 */
export interface House { x: number; z: number; g: number; a: number; b: number; fl: number; seed: number; mask: number; pal: boolean; /** 后面、侧面也看得见水 */ wet: boolean }
export interface Block { p: P[]; b: Box; c: P; seed: number; h: House[]; /** 小广场 */ campo?: { x: number; z: number; g: number; a: number; b: number; kirk: boolean }; /** 院子里的树 */ court: [number, number, number][]; d: number }
export interface Lane { p: P[]; hw: number; seed: number }
let town: { blocks: Block[]; lanes: Lane[]; green: { p: P[]; c: P; seed: number }[] } | undefined;
export const drop = (): void => { town = undefined; };
function boxIn(p: P[]): { cx: number; cz: number; ux: number; uz: number; a: number; b: number } | undefined { const o = obb(p), c = centroid(p); for (let k = .985; k > .5; k -= .055) for (const [x, z] of [[o.cx, o.cz], c]) if (rectIn(p, x, z, o.ux, o.uz, o.a * k, o.b * k)) return { cx: x, cz: z, ux: o.ux, uz: o.uz, a: o.a * k, b: o.b * k }; return undefined; }
export function lay(): NonNullable<typeof town> {
  if (town) return town; const blocks: Block[] = [], lanes: Lane[] = [], green: { p: P[]; c: P; seed: number }[] = [], B = bridges().map(b => ({ ...seg(b.a, b.b), hw: b.hw + 1.1 }));
  const open = (x: number, z: number, m: number) => { for (const b of B) { const u = x - b.c[0], v = z - b.c[1], s = cos(b.g) * u + sin(b.g) * v, t = -sin(b.g) * u + cos(b.g) * v; if (abs(s) < b.L / 2 + 13 + m && abs(t) < b.hw + m) return true; } return false; };
  for (const q of isles().isles) {
    if (q.plain) continue; const r = rng(q.seed), c = centroid(q.p), d = dens(c[0], c[1]), n = q.p.length, sg = Math.sign(q.p.reduce((s, a, i) => { const b = q.p[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0));
    /* 临大水面的一边留宽阔的堤岸，窄水道一边是小路，或者房子直接立在水边 */ const side = r(), e = q.p.map((a, i) => { const b = q.p[(i + 1) % n], { c: m, g } = seg(a, b), x = sin(g) * sg, z = -cos(g) * sg, wide = quayAt(m[0] + x * 26, m[1] + z * 26) < -20, on = hypot(m[0] - ARC.c[0], m[1] - ARC.c[1]) < ARC.r + 6; return on ? 26 : wide ? 8.4 : (sin(g * 1 + side * 6) > 0) === side > .5 ? 4.2 : .7; });
    const inn = inset({ p: q.p, e }); if (!inn) continue; let parts: Poly[] = [{ p: inn.p, e: inn.p.map(() => 0) }]; const cuts: Cut[] = []; for (const m of MAIN) { const had = cuts.length; parts = parts.flatMap(v => split(v, m.p, m.hw, cuts)); for (const k of cuts.slice(had)) lanes.push({ p: k.p, hw: m.hw, seed: lanes.length }); cuts.length = 0; }
    if (d < .07) { for (const v of parts) { const w = shrink(v); if (w && areaOf(w) > 900) green.push({ p: w, c: centroid(w), seed: green.length }); } continue; }
    const got: Poly[] = []; for (const v of parts) carve(v, () => mix(4600, 2700, d), () => 1.25 + r() * .9, 0, r, cuts, -1, got); for (const k of cuts) lanes.push({ p: k.p, hw: k.hw, seed: lanes.length });
    let camp = -1, best = 1e9; if (q.A > 14000) got.forEach((v, i) => { const w = centroid(v.p), k = hypot(w[0] - c[0], w[1] - c[1]) + (areaOf(v.p) < 900 ? 400 : 0) + (taken(w[0], w[1], 26) ? 1e4 : 0); if (k < best) { best = k; camp = i; } });
    got.forEach((v, i) => {
      const w = shrink(v); if (!w || areaOf(w) < 60) return; const bc = centroid(w), seed = (blocks.length * 29 + 7) & 65535, k: Block = { p: w, b: bbox(w), c: bc, seed, h: [], court: [], d }; blocks.push(k); const rr = rng(seed);
      if (i === camp) { const o = boxIn(w); if (o) { k.campo = { x: o.cx, z: o.cz, g: atan2(o.uz, o.ux), a: o.a, b: o.b, kirk: o.b > 13 && o.a > 20 && q.seed % 3 > 0 }; return; } }
      if (d < .3 && rr() > d * 2.6 + .15) { k.court.push([bc[0], bc[1], 0]); return; }
      const lots: Poly[] = [], T = mix(250, 175, d) * (.8 + rr() * .6), none: Cut[] = []; const grand = (() => { for (let j = 0; j < w.length; j++) { const p0 = w[j], p1 = w[(j + 1) % w.length], { c: m, g, L } = seg(p0, p1); if (L > 14) for (const f of [-1, 1]) if (quayD(m[0] - sin(g) * f * 34, m[1] + cos(g) * f * 34) < -16) return true; } return false; })();
      carve({ p: w, e: w.map(() => 0) }, () => grand ? T * 1.9 : T, () => 0, 0, rr, none, -1, lots);
      for (const l of lots) {
        const o = boxIn(l.p); if (!o || o.b < 2.6 || o.a < 3) continue; let { a, b } = o, g = atan2(o.uz, o.ux); if (taken(o.cx, o.cz, max(a, b)) || open(o.cx, o.cz, min(a, b) * .9)) continue;
        /* 哪几面朝外 */ const C = cos(g), S = sin(g), out = (s: number, t: number) => !inside(w, o.cx + C * s - S * t, o.cz + S * s + C * t), f = [out(0, -b - 1.4), out(a + 1.4, 0), out(0, b + 1.4), out(-a - 1.4, 0)], sd = floor(rr() * 60000);
        if (!f.some(Boolean)) { if (rr() < .6) { k.court.push([o.cx, o.cz, sd]); continue; } } const wets = f.map((v, j) => v ? quayD(o.cx + [S, C, -S, -C][j] * ([b, a, b, a][j] + 30), o.cz + [-C, S, C, -S][j] * ([b, a, b, a][j] + 30)) : 99), ord = [0, 1, 2, 3].sort((x, y) => (f[y] ? 1 : 0) - (f[x] ? 1 : 0) || wets[x] - wets[y]), top = ord[0];
        let mask = 0; for (let j = 0; j < 4; j++) if (f[(top + j) % 4]) mask |= 1 << j; g += top * PI / 2; if (top % 2) [a, b] = [b, a]; const wide = wets[top] < -14, h = d * 3.1 + rr() * 1.7 + (wide ? .8 : 0) - (f.some(Boolean) ? 0 : 1.6); k.h.push({ x: o.cx, z: o.cz, g, a: a + .12, b: b + .12, fl: clamp(round(h), 1, 5), seed: sd, mask, pal: wide && a > 5.2, wet: wets[top] < 0 });
      }
    });
  }
  return town = { blocks, lanes, green };
}

// ───────── 东岸 ─────────
/** 垫平的场地：车站、工厂、驻军营地。中心、半长、半宽、标高 */
export const PADS = [{ c: [682, 4620] as P, a: 118, b: 320, y: 3 }, { c: [1230, 4870] as P, a: 210, b: 270, y: 3.4 }, { c: [640, 5560] as P, a: 230, b: 190, y: 3 }];
export const padD = (x: number, z: number): number => min(...PADS.map(q => max(abs(x - q.c[0]) - q.a, abs(z - q.c[1]) - q.b)));
/** 铁路：从车站往北，绕过村子，朝东北出去 */ export const RAIL: P[] = [[682, 4980], [682, 4260], [700, 4060], [760, 3860], [880, 3640], [1060, 3400], [1300, 3120], [1580, 2820], [1880, 2520], [2200, 2220]];
export const ROADS: P[][] = [[[330, 4700], [430, 4668], [592, 4620]], [[430, 4668], [452, 5000], [520, 5290], [560, 5360]], [[560, 5020], [800, 5040], [1020, 4960]], [[592, 4420], [560, 4180], [420, 3900]]];
/** 不种地、不盖村子的地方 */ export const busy = (x: number, z: number): boolean => padD(x, z) < 24 || distLine(RAIL, x, z) < 22 || ROADS.some(r => distLine(r, x, z) < 16);
