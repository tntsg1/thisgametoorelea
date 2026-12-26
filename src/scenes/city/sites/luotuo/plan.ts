// 骆驼城：驼峰王国的王都（433–882）。坐标 ll:92.138,21.154，米，x 向东、z 向南。
// 写到的：在海湾的西南角，全国三分之一的人住在这里，约五十万（433）；拿它的位置和拉文纳相比（433）；沙海之灵教的教皇在这里（882）；联盟很早就在这里设了使馆，后来在这里活动的人不如银月湾多（683）；国王和大祭司都在王国里（451）。
// 推测：城里的一切样子。红砖的教堂和圆钟楼、金底的镶嵌画取自拉文纳；红墙平顶、中间带天井的院子、拱顶市场、商队客栈和骆驼市场，取自沙漠商路上的老城。和水上的银月城相反，这是一座陆地上的、靠骆驼吃饭的城。
import { clamp, hash3, mix, rng, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { areaOf, bbox, centroid, distLine, inside, inset, obb, rectIn, sdPoly, split, splitLoop, type Box, type Cut, type P, type Poly } from '../../poly.ts';
import { dem } from './dem.ts';

export const { PI, cos, sin, hypot, abs, max, min, round, floor, atan2, ceil, sqrt } = Math, TAU = PI * 2;
export const SITE = 'll:92.138,21.154';
/** 会变样的章号：联盟的使馆（推测和雄狮城通商同时）、西岚的军舰来了以后海边加了炮、铁路通到银月湾以后有了电 */ export const T = { embassy: 454, guard: 659, power: 727 } as const;
export const BOX: [number, number, number, number] = [-4700, -3900, 4500, 4000];

// ───────── 地形 ─────────
/** 城里的地面：从海边往南慢慢升高 */ export const level = (z: number): number => 13.1 + .0032 * z;
/** 城墙 */
export const WALL: P[] = [[-2300, -2080], [-1500, -2260], [-620, -2310], [760, -2310], [1600, -2260], [2350, -1960], [2640, -1250], [2600, -400], [2280, 330], [1650, 830], [750, 1060], [-380, 1090], [-1300, 930], [-2020, 520], [-2480, -130], [-2640, -900], [-2560, -1600]];
/** 老港：码头面的位置和标高，两道防波堤 */ export const PORT = { x0: -560, x1: 880, z: -2640, y: 3.1 } as const;
export const MOLES: P[][] = [[[PORT.x0, PORT.z], [-690, -2850], [-640, -3090], [-400, -3270]], [[PORT.x1, PORT.z], [1010, -2850], [950, -3110], [560, -3330], [120, -3400]]];
/** 盐田 */ export const SALT = { x0: -4330, z0: -2930, x1: -2930, z1: -2130, y: .75 } as const;
let SH: number[] | undefined; const X0 = -5200, SD = 40;
/** 天然岸线在这一列的 z：高程过零点 */
const coast = (x: number): number => { SH ??= Array.from({ length: 261 }, (_, i) => { const u = X0 + i * SD; let z = -1500; while (z > -4600 && dem(u, z) > .35) z -= 8; return z; }); const f = clamp((x - X0) / SD, 0, 259.99), i = floor(f), at = (k: number) => { let s = 0, n = 0; for (let j = -4; j <= 4; j++) { const v = SH![max(0, min(260, k + j))]; s += v; n++; } return s / n; }; return mix(at(i), at(i + 1), f - i) + 9 * wn(x, 0, 190, 81) + 4 * wn(x, 9, 60, 82); };
/** 离水边多远，岸上为正 */
export const dry = (x: number, z: number): number => { const k = smooth(PORT.x0 - 4, PORT.x0, x) * smooth(PORT.x1 + 4, PORT.x1, x); let d = z - coast(x); if (k > 0) d = mix(d, z - PORT.z, k); return d; };
export const nat = (x: number, z: number): number => dem(x, z);

// ───────── 手工做的地块 ─────────
export const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const boxD = (r: readonly P[], x: number, z: number): number => { const a = max(r[0][0] - x, x - r[2][0]), b = max(r[0][1] - z, z - r[2][1]); return a > 0 && b > 0 ? hypot(a, b) : max(a, b); };
export const LOT = { dome: rect(-330, -1210, 330, -540), palace: rect(-1560, -90, -760, 500), bazaar: rect(560, -1590, 1060, -1190), embassy: rect(-600, -215, -420, -55), baths: rect(470, -250, 640, -90), khan: rect(2130, -1085, 2430, -815), mosaic: rect(-930, -1530, -780, -1400), abbey: rect(-1720, -1560, -1530, -1370) } as const;
export type Own = keyof typeof LOT; const OWNS = Object.values(LOT);
export const taken = (x: number, z: number, m: number): boolean => OWNS.some(r => boxD(r, x, z) < m);
/** 城门：名字、位置、朝外的方向 */
export const GATE = { harbour: { at: [100, -2310] as P, a: -PI / 2 }, east: { at: [2617, -760] as P, a: 0 }, south: { at: [180, 1075] as P, a: PI / 2 }, west: { at: [-2634, -860] as P, a: PI }, petra: { at: [2475, -1639] as P, a: -.41 }, palm: { at: [-1660, 725] as P, a: 2.09 } } as const;
/** 大街：走线、半宽。都整条穿过城，中间被广场盖住的一段不画 */
export const MAIN: { p: P[]; hw: number }[] = [
  { p: [[-2760, -870], [-2000, -800], [-1200, -790], [-330, -742], [330, -742], [1100, -700], [1900, -728], [2760, -766]], hw: 12 },
  { p: [[100, -2420], [70, -1800], [20, -1210], [0, -540], [-50, -60], [40, 480], [190, 1200]], hw: 10 },
  { p: [[2620, -1700], [1900, -1420], [1100, -1160], [330, -930], [-200, -700]], hw: 6.5 }, { p: [[-1730, 850], [-1640, 560], [-1610, -120], [-1180, -480], [-330, -640], [200, -760]], hw: 6.5 },
  { p: [[-1900, -2330], [-1300, -1700], [-740, -1330], [-330, -1130], [200, -640]], hw: 6 }, { p: [[-200, -860], [330, -600], [900, -300], [1500, 130], [2080, 680]], hw: 6 }];
/** 王宫北门外的御道 */ export const KING: P[] = [[-1160, -40], [-1162, -300], [-1172, -560]];
/** 老城墙拆掉以后留下的环街 */
const LOOP: P[] = Array.from({ length: 48 }, (_, i) => { const a = (i + .4) / 48 * TAU, k = 1 + .06 * sin(a * 3 + 1) + .035 * sin(a * 5); return [cos(a) * 1420 * k + 40, sin(a) * 900 * k - 720]; });

// ───────── 街坊和房子 ─────────
export interface House { x: number; z: number; g: number; a: number; b: number; fl: number; seed: number; /** 哪几面临街：1 −t，2 +s，4 +t，8 −s */ mask: number; k: 'riad' | 'flat' | 'shop' }
export interface Block { p: P[]; b: Box; c: P; seed: number; h: House[]; court: [number, number, number][]; /** 小广场，kirk 为真的有教区教堂 */ campo?: { x: number; z: number; g: number; a: number; b: number; kirk: boolean }; d: number }
export interface Lane { p: P[]; hw: number; seed: number }
let town: { blocks: Block[]; lanes: Lane[] } | undefined;
export const drop = (): void => { town = undefined; };
export const boxIn = (p: P[]): { cx: number; cz: number; ux: number; uz: number; a: number; b: number } | undefined => { const o = obb(p), c = centroid(p); for (let k = .985; k > .5; k -= .055) for (const [x, z] of [[o.cx, o.cz], c]) if (rectIn(p, x, z, o.ux, o.uz, o.a * k, o.b * k)) return { cx: x, cz: z, ux: o.ux, uz: o.uz, a: o.a * k, b: o.b * k }; return undefined; };
/** 一刀一刀往下切，刀口斜一点、弯一点，巷子就不是横平竖直 */
export function carve(v: Poly, target: (c: P) => number, hw: (A: number) => number, r: () => number, cuts: Cut[], d = 0): Poly[] {
  const A = areaOf(v.p); if (A < target(centroid(v.p)) * (.75 + r() * .55) || d > 14) return [v]; const o = obb(v.p); if (o.b < 8) return [v];
  const t = (r() - .5) * .36 * o.a, w = (r() - .5) * (o.a > o.b * 1.2 ? .34 : .16), x = -o.uz + o.ux * w, z = o.ux + o.uz * w, R = o.b * 2.4, B = (r() - .5) * .2 * min(o.b, 120), q: P = [o.cx + o.ux * t, o.cz + o.uz * t], L: P[] = hw(A) > 0 ? [[q[0] - x * R, q[1] - z * R], [q[0] - x * o.b * .4 + o.ux * B, q[1] - z * o.b * .4 + o.uz * B], [q[0] + x * o.b * .35 - o.ux * B * .6, q[1] + z * o.b * .35 - o.uz * B * .6], [q[0] + x * R, q[1] + z * R]] : [[q[0] - x * R, q[1] - z * R], [q[0] + x * R, q[1] + z * R]];
  const parts = split(v, L, hw(A), cuts); return parts.length < 2 ? [v] : parts.flatMap(k => carve(k, target, hw, r, cuts, d + 1));
}
/** 离市中心近还是远：1 在正中，0 在城墙边 */ export const dens = (x: number, z: number): number => clamp(1.12 - hypot(x / 2500, (z + 680) / 1700) + .12 * wn(x, z, 620, 83));
export const mainD = (x: number, z: number): number => min(distLine(KING, x, z) - 10, ...MAIN.map(m => distLine(m.p, x, z) - m.hw)), loopD = (x: number, z: number): number => distLine(LOOP, x, z, true) - 5.2;
export function lay(): NonNullable<typeof town> {
  if (town) return town; const cuts: Cut[] = [], blocks: Block[] = [], r = rng(433), inn = inset({ p: WALL, e: WALL.map(() => 17) })!; let q: Poly[] = [{ p: inn.p, e: inn.p.map(() => 0) }];
  for (const m of MAIN) q = q.flatMap(v => split(v, m.p, m.hw)); q = q.flatMap(v => splitLoop(v, LOOP, 5.2)); const grow = (o: readonly P[], e: number): P[] => rect(o[0][0] - e, o[0][1] - e, o[2][0] + e, o[2][1] + e), free = () => { q = q.filter(v => { const c = centroid(v.p); return !OWNS.some(o => boxD(o, c[0], c[1]) < -3); }); };
  for (const o of [LOT.dome, LOT.palace]) q = q.flatMap(v => splitLoop(v, grow(o, 5), 4)); free(); q = q.flatMap(v => split(v, KING, 10)); q = q.flatMap(v => carve(v, () => 110000, () => 4.4, r, cuts));
  /* 小一些的手工地块：在它所在的那一片里沿四条边切开 */ for (const o of OWNS.slice(2)) { const g = grow(o, 4), [x0, z0] = g[0], [x1, z1] = g[2], L = 4000, hit = (v: Poly) => { const b = bbox(v.p); return b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0 && (g.some(c => inside(v.p, c[0], c[1])) || v.p.some(c => boxD(g, c[0], c[1]) < 0)); }; for (const l of [[[x0, -L], [x0, L]], [[x1, -L], [x1, L]], [[-L, z0], [L, z0]], [[-L, z1], [L, z1]]] as P[][]) q = q.flatMap(v => hit(v) ? split(v, l, 3.4, cuts) : [v]); } free();
  const got = q.flatMap(v => carve(v, c => mix(11800, 7200, dens(c[0], c[1])), A => A > 60000 ? 3.6 : A > 26000 ? 2.6 : 1.8, r, cuts)), lanes: Lane[] = [];
  /* 街道切成短段，落在手工地块里的不要 */ const lane = (p: P[], hw: number) => { let run: P[] = []; const end = () => { if (run.length > 1) lanes.push({ p: run, hw, seed: lanes.length & 65535 }); run = []; }; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / 45)); for (let k = 0; k <= n; k++) { if (k === n && i + 2 < p.length) continue; const v: P = [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]; if (taken(v[0], v[1], hw - 5) || wallD(v[0], v[1]) > -6) { end(); continue; } run.push(v); if (run.length > 5) { const l = run[run.length - 1]; end(); run = [l]; } } } end(); };
  for (const m of MAIN) lane(m.p, m.hw); lane([...LOOP, LOOP[0]], 5.2); lane([[-1160, -96], [-1162, -300], [-1168, -472]], 10); /* 巷子的端头缩回大街边上，不铺到大街上去 */ const clear = (x: number, z: number) => min(mainD(x, z), loopD(x, z)) > .1, trimEnd = (p: P[]): P[] | undefined => { const o = p.map(v => [v[0], v[1]] as P); while (o.length > 1 && !clear(...o[o.length - 1])) { const a = o[o.length - 2], b = o[o.length - 1]; if (!clear(...a)) { o.pop(); continue; } let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (clear(mix(a[0], b[0], m), mix(a[1], b[1], m))) lo = m; else hi = m; } o[o.length - 1] = [mix(a[0], b[0], lo), mix(a[1], b[1], lo)]; break; } return o.length > 1 ? o : undefined; };
  for (const k of cuts) { const a = trimEnd(k.p), b = a && trimEnd(a.reverse()); if (b) lane(b, k.hw); }
  got.forEach((v, i) => {
    const w = inset(v, .9)?.p; if (!w || areaOf(w) < 160) return; const c = centroid(w), d = dens(c[0], c[1]), seed = (i * 29 + 7) & 65535, k: Block = { p: w, b: bbox(w), c, seed, h: [], court: [], d }; blocks.push(k); const rr = rng(seed), h0 = hash3(i, 5, 433);
    if (h0 < .04 && areaOf(w) > 2600) { const o = boxIn(w); if (o && o.b > 19) { k.campo = { x: o.cx, z: o.cz, g: atan2(o.uz, o.ux), a: o.a, b: o.b, kirk: h0 < .023 }; return; } }
    const T = mix(500, 350, d), lots = carve({ p: w, e: w.map(() => 0) }, () => T * (.75 + rr() * .7), () => 0, rr, []);
    for (const l of lots) {
      const o = boxIn(l.p); if (!o || o.b < 2.8 || o.a < 3.2) continue; let { a, b } = o, g = atan2(o.uz, o.ux); if (taken(o.cx, o.cz, 3 + min(a, b))) continue; const C = cos(g), S = sin(g), out = (s: number, t: number) => !inside(w, o.cx + C * s - S * t, o.cz + S * s + C * t), f = [out(0, -b - 1.6), out(a + 1.6, 0), out(0, b + 1.6), out(-a - 1.6, 0)], sd = floor(rr() * 60000);
      if (!f.some(Boolean) && rr() < .34) { k.court.push([o.cx, o.cz, sd]); continue; }
      const at = [[S, -C, b], [C, S, a], [-S, C, b], [-C, -S, a]].map(([x, z, e]) => mainD(o.cx + x * (e + 3), o.cz + z * (e + 3))), ord = [0, 1, 2, 3].sort((x, y) => (f[y] ? 1 : 0) - (f[x] ? 1 : 0) || at[x] - at[y]), top = ord[0]; let mask = 0; for (let j = 0; j < 4; j++) if (f[(top + j) % 4]) mask |= 1 << j; g += top * PI / 2; if (top % 2) [a, b] = [b, a];
      const front = f[top] && at[top] < 3.5, fl = clamp(round(.55 + d * 1.75 + rr() * 1.5 + (front ? .7 : 0)), 1, 4); k.h.push({ x: o.cx, z: o.cz, g, a: a + .16, b: b + .16, fl, seed: sd, mask, k: front ? 'shop' : min(a, b) > 6.3 ? 'riad' : 'flat' });
    }
  });
  return town = { blocks, lanes };
}

// ───────── 城外 ─────────
/** 城外的路：走线、半宽 */
export const ROADS: { p: P[]; hw: number }[] = [{ p: [[2640, -762], [3000, -790], [3500, -900], [4100, -1150], [4700, -1500]], hw: 9 }, { p: [[2500, -1650], [2900, -1900], [3500, -2150], [4100, -2300], [4700, -2350]], hw: 6 }, { p: [[180, 1085], [260, 1500], [200, 2000], [420, 2700], [300, 3400], [380, 4100]], hw: 7 }, { p: [[-2640, -862], [-3000, -1050], [-3300, -1500], [-3420, -2060]], hw: 6 }, { p: [[-3000, -1050], [-3700, -1000], [-4800, -1150]], hw: 5 }, { p: [[-1668, 735], [-1850, 1100], [-2200, 1500], [-2300, 2100]], hw: 5 }, { p: [[100, -2320], [100, -2630]], hw: 10 }];
export const roadD = (x: number, z: number): number => min(...ROADS.map(r => distLine(r.p, x, z) - r.hw));
/** 引水桥：从南边山脚的水池到南墙里的水塔 */ export const AQUA: P[] = [[1760, 3560], [1690, 3000], [1450, 2350], [1180, 1700], [960, 1200], [905, 985]]; export const HEAD = 31.4, TAIL = 27.6;
/** 骆驼市场、商队客栈、赛道、王陵 */ export const MARKET = rect(2760, -700, 3420, -180), INNS = rect(2760, -1330, 3420, -860), RACE = { c: [3420, 460] as P, a: 330, b: 150 }, TOMB = rect(2560, -2480, 2900, -2160);
export const OUTS = [MARKET, INNS, TOMB, rect(RACE.c[0] - RACE.a - RACE.b - 60, RACE.c[1] - RACE.b - 60, RACE.c[0] + RACE.a + RACE.b + 60, RACE.c[1] + RACE.b + 60), rect(1580, 3420, 1960, 3760)];
export const outD = (x: number, z: number): number => min(...OUTS.map(r => boxD(r, x, z)));
export const wallD = (x: number, z: number): number => sdPoly(WALL, x, z);
export const saltD = (x: number, z: number): number => boxD(rect(SALT.x0, SALT.z0, SALT.x1, SALT.z1), x, z);
/** 城外的田和枣椰林：绕着城一圈圈排的地块 */
export type Crop = 'dates' | 'wheat' | 'veg' | 'orchard' | 'fallow';
export interface Field1 { p: P[]; c: P; u: P; k: Crop; seed: number }
const CC: P = [0, -640], NA = 72; let RW: number[] | undefined, FL: (Field1 | undefined)[] | undefined; const NR = 6, RD = 128;
const rw = (f: number): number => { RW ??= Array.from({ length: NA }, (_, i) => { const a = i / NA * TAU; let r = 800; while (r < 4000 && wallD(CC[0] + cos(a) * r, CC[1] + sin(a) * r) < 0) r += 10; return r; }); const i = floor(f), k = f - i; return mix(RW[(i % NA + NA) % NA], RW[((i + 1) % NA + NA) % NA], k); };
const spot = (i: number, r: number): P => { const a = i / NA * TAU; return [CC[0] + cos(a) * r, CC[1] + sin(a) * r]; };
export function fields(): (Field1 | undefined)[] {
  if (FL) return FL; const o: (Field1 | undefined)[] = []; for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const jt = 14 * (hash3(i, j, 61) - .5), a = rw(i) + 62 + j * RD, b = rw(i + 1) + 62 + j * RD, p: P[] = [spot(i + .035, a + 6 + jt), spot(i + .035, a + RD - 6), spot(i + .965, b + RD - 6), spot(i + .965, b + 6 + jt)], c = centroid(p), h = hash3(i, j, 62), near = (m: number) => p.concat([c]).some(v => roadD(v[0], v[1]) < m || outD(v[0], v[1]) < m || saltD(v[0], v[1]) < m || dry(v[0], v[1]) < 90 || distLine(AQUA, v[0], v[1]) < m + 4 || v[0] < BOX[0] + 350 || v[0] > BOX[2] - 350), hs = p.map(v => nat(v[0], v[1])), bad = near(9) || max(...hs) > 27 || max(...hs) - min(...hs) > 7 || h > .93 - j * .05;
    o.push(bad ? undefined : { p, c, u: [cos((i + .5) / NA * TAU), sin((i + .5) / NA * TAU)], k: (['dates', 'dates', 'wheat', 'veg', 'dates', 'orchard', 'wheat', 'fallow', 'veg'] as Crop[])[floor(hash3(i, j, 63) * 9)], seed: i * 40 + j }); } return FL = o;
}
/** 这里是不是田；是就返回那一块 */
export const fieldAt = (x: number, z: number): Field1 | undefined => { const a = ((atan2(z - CC[1], x - CC[0]) / TAU % 1) + 1) % 1 * NA, r = hypot(x - CC[0], z - CC[1]), j = floor((r - rw(a) - 62) / RD); if (j < 0 || j >= NR) return undefined; const f = fields()[floor(a) % NA * NR + j]; return f && inside(f.p, x, z) ? f : undefined; };
export { clamp, hash3, mix, smooth, wn };
