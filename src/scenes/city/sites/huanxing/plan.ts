// 环形岛（海鸥港）的总体布局：顺着带子绕一圈的几条街、一条条横街；西北边是港口、锤子喷泉广场和总督府，东北边是电厂和重工业，南边和北边是一格一格叠起来的住宅，西边口子上有升降桥和蓄水箱，西南岛外是浮动机场。坐标系 shanhu:huanxing。
// 写到的：陆地不到三十平方公里的一半、十万多人（661、720、722）；港口、大理石喷泉和锤子雕像、罐头厂、印刷厂、燃煤电厂、蓄水箱（718）；总督府看得见港口（676）；八百米的跑道（721）；跑道头的导弹发射架（762）；叠起来的房子（788）；自动化工厂的密度（721）。哪一段是什么是推测。
import { rng } from '../../../../shared/noise.ts';
import { Path, areaOf, centroid, inset, obb, sdPoly, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import { wn } from '../../site.ts';
import { plot } from '../nanhai/net.ts';
import { segsOf } from '../nanhai/coast.ts';
import { frontOf, type Quay } from '../nanhai/ground.ts';
import type { Kind, Lot } from '../beidao/plan.ts';
import { INNER, LEN, OUTER, SECTORS, SITE, along, course, local, on, sectorAt, type Sector } from './isle.ts';

export { SITE }; export const BOX: [number, number, number, number] = [-4700, -4700, 4500, 3900];
/** 章号：通水复工、开始修机场、机场修好、跑道头架起导弹、越来越热闹、长大（最后一个是推测） */
export const T = { run: 718, strip: 721, done: 726, war: 762, late: 777, grown: 1043 } as const;
export const WALL_Y = 3.4, PORT = [1310, 2560] as const, QT = 548, PORTQ: Quay = { f: frontOf(on(PORT[1], QT), on(PORT[0], QT)), back: 206, y: 3.8, deep: 14 };
/** 切线方向的角度：plot 和 Site 用它，−t 朝外海、+t 朝潟湖，+s 是中线走的方向 */ export const face = (s: number): number => { const q = along(s); return Math.atan2(q.nx, -q.nz); };
export interface Own { s: number; t: number; a: number; b: number }
const TOWN = 318; /** 单独做的几块地 */
export const OWN = { can: { s: 1418, t: 262, a: 72, b: 50 }, square: { s: 1668, t: 258, a: 56, b: 54 }, gov: { s: 1812, t: 262, a: 74, b: 50 }, print: { s: 1956, t: 270, a: 50, b: 42 }, tanks: { s: 560, t: 14, a: 104, b: 84 }, power: { s: 5720, t: 330, a: 128, b: 112 } } as const satisfies Record<string, Own>;
export const LOT = Object.fromEntries(Object.entries(OWN).map(([k, o]) => [k, plot(...on(o.s, o.t), o.a, o.b, face(o.s))])) as Record<keyof typeof OWN, P[]>;
/** 岸边留给护岸和沿海路的宽 */ export const EDGE = 34; const port = (q: Sector): boolean => q.s1 > PORT[0] - 30 && q.s0 < PORT[1] + 40;
/** 城到哪里为止：朝外、朝里 */ export const outT = (q: Sector): number => port(q) ? TOWN : q.o - EDGE, inT = (q: Sector): number => -(q.i - EDGE);
/** 沿海路：外圈绕着港口后面走，内圈沿潟湖 */ export const ROUT: P[] = course(q => port(q) ? TOWN + 8 : q.o - EDGE + 7), RIN: P[] = course(q => inT(q) - 7);
const rout = new Path([ROUT], 700), rin = new Path([RIN], 700), edgeP = new Path([ROUT, RIN], 400); export const outD = (x: number, z: number): number => rout.near(x, z)?.d ?? 1e3, edgeD = (x: number, z: number): number => edgeP.near(x, z)?.d ?? 1e3, inD = (x: number, z: number): number => rin.near(x, z)?.d ?? 1e3;
/** 护岸：绕岛一圈（港口的岸壁除外） */ const inPort = (x: number, z: number): boolean => { const l = local(x, z); return !!l && l[1] > 200 && l[0] > PORT[0] - 4 && l[0] < PORT[1] + 4; }, end = (s: number): P[] => { const q = sectorAt(s), n = 8; return Array.from({ length: n + 1 }, (_, i) => on(s, -q.i + (q.o + q.i) * i / n)); };
export const RIM: P[] = [...OUTER, ...end(LEN).reverse().slice(1, -1), ...INNER.slice().reverse(), ...end(0).slice(1)]; /* 岸线走向：+t 是水 */ const CWISE = (() => { let A = 0; for (let i = 0; i < RIM.length; i++) { const u = RIM[i], v = RIM[(i + 1) % RIM.length]; A += u[0] * v[1] - v[0] * u[1]; } return A > 0; })();
export const SEG = segsOf(CWISE ? RIM.slice().reverse() : RIM, 20, (x, z) => !inPort(x, z)); const wallP = new Path([RIM], 300); export const wallD = (x: number, z: number): number => inPort(x, z) ? 1e3 : wallP.near(x, z)?.d ?? 1e3;
export const CITY: P[] = [...OUTER.filter((_, i) => i % 4 === 0), ...INNER.slice().reverse().filter((_, i) => i % 4 === 0)];
/** 每一段住人多还是工厂多：工厂占几成 */
const Z: [number, number][] = [[0, .62], [900, .34], [2700, .1], [4600, .84], [7500, .14], [9300, .72], [11000, .1], [13200, .46], [1e9, .4]]; export const plantAt = (s: number): number => { const i = Math.max(0, Z.findIndex(z => s < z[0]) - 1); return Z[i][1]; };
export const STAGES = [1, T.late, T.grown];
let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined;
/** 切分：每块填海区先沿带子切成几排，再切成街坊。住宅的街坊小、巷子窄，工厂的大 */
export function net(): { lots: Lot[]; cuts: Cut[] } {
  const had = NET?.deref(); if (had) return had; const cuts: Cut[] = [], r = rng(661), out: Poly[] = [], strip = (s0: number, s1: number, t: number): P[] => { const n = Math.max(1, Math.round((s1 - s0) / 55)); return Array.from({ length: n + 1 }, (_, i) => on(s0 + (s1 - s0) * i / n, t)); }, own = Object.values(OWN) as Own[], big = Object.values(LOT);
  for (const q of SECTORS) {
    const h0 = q.k ? q.k % 2 ? 3 : 4.4 : 0, h1 = q.s1 < LEN ? q.k % 2 ? 4.4 : 3 : 0, to = outT(q), ti = inT(q), a = q.s0 + (q.k ? h0 : EDGE), b = q.s1 - (q.s1 < LEN ? h1 : EDGE), p = [...strip(a, b, to), ...strip(a, b, ti).reverse()]; let set: Poly[] = [{ p, e: p.map(() => 0) }]; const cut = (l: P[], hw: number) => { set = set.flatMap(o => split(o, l, hw, cuts)); }, f = plantAt((a + b) / 2), row = f > .5 ? 124 : 94;
    if (q.k) { const u = SECTORS[q.k - 1]; cuts.push({ p: [on(q.s0, Math.max(inT(u), ti) - 7), on(q.s0, 0), on(q.s0, Math.min(outT(u), to) + 7)], hw: h0, h0: 5, h1: 5 }); }
    /* 两条沿海路 */ { const u = q.k ? SECTORS[q.k - 1] : undefined, v = SECTORS[q.k + 1]; for (const [f, w] of [[outT, 7], [inT, -7]] as const) { const p0 = strip(q.s0 + (u ? 0 : EDGE - 7), q.s1 - (v ? 0 : EDGE - 7), f(q) + w); if (u && Math.abs(f(u) - f(q)) > 3) p0.unshift(on(q.s0, f(u) + w)); cuts.push({ p: p0, hw: w > 0 ? 4.6 : 4, h0: 0, h1: 0 }); } if (!u) cuts.push({ p: [on(EDGE - 7, ti - 7), on(EDGE - 7, 0), on(EDGE - 7, to + 7)], hw: 4, h0: 0, h1: 0 }); if (!v) cuts.push({ p: [on(LEN - EDGE + 7, ti - 7), on(LEN - EDGE + 7, 0), on(LEN - EDGE + 7, to + 7)], hw: 4, h0: 0, h1: 0 }); }
    /* 绕岛的主街，中线上一条 */ cut(strip(a - 30, b + 30, 0), 6); for (const o of own) if (o.s > a && o.s < b) { const s0 = o.s - o.a - 5, s1 = o.s + o.a + 5, m = o.t - o.b - 5; for (const s of [s0, s1]) if (s > a + 12 && s < b - 12) cut([on(s, ti - 30), on(s, to + 30)], s === s0 ? 4.4 : 3.2); if (m > ti + 30) cut(strip(s0 - 3, s1 + 3, m), 3.2); if (o.t + o.b + 5 < to - 30) cut(strip(s0 - 3, s1 + 3, o.t + o.b + 5), 3.2); }
    for (const [u, v] of [[0, to], [0, ti]] as const) { const n = Math.max(1, Math.round(Math.abs(v - u) / row)); for (let i = 1; i < n; i++) cut(strip(a - 30, b + 30, u + (v - u) * i / n), i % 2 ? 2.3 : 3); }
    set = set.filter(o => { const c = centroid(o.p); return !big.some(s => sdPoly(s, c[0], c[1]) < 0); }); for (const o of set) out.push(...subdivide(o, () => (f > .5 ? 9800 : 4700) * (1 + .3 * wn(o.p[0][0], o.p[0][1], 300, 12)), A => A > 9000 ? 2.6 : 1.7, r, cuts));
  }
  const lots = out.map((o, i): Lot | undefined => { const p = inset(o, 1.6)?.p; if (!p || areaOf(p) < 260) return; const c = centroid(p); if (big.some(s => sdPoly(s, c[0], c[1]) < 4 || p.some(v => sdPoly(s, v[0], v[1]) < 1))) return; const l = local(c[0], c[1]), g = l ? face(l[0]) : 0, b = obb(p); return { p, c, s: l?.[0] ?? 0, t: l?.[1] ?? 0, A: areaOf(p), seed: 1000 + i * 17, ux: Math.cos(g), uz: Math.sin(g), ord: 100 + b.a * 0 }; }).filter((a): a is Lot => !!a);
  const v = { lots, cuts }; NET = new WeakRef(v); return v;
}
/** 每块地盖什么。housing 用 slab 表示、工厂用 ware 表示，真正怎么盖见 stack.ts、works.ts */
export function kindOf(l: Lot): Kind { const r = (l.seed * 5923 % 997) / 997, q = (l.seed * 7919 % 991) / 991, main = Math.abs(l.t) < 60; if (r < .016) return 'park'; if (q < .014 && l.A > 2600) return 'civic'; if (l.s > 850 && l.s < 2700 && l.t > 150) return r < .5 ? 'arcade' : r < .68 ? 'office' : 'slab'; const f = plantAt(l.s); if (q < f && l.A > 1500) return 'ware'; if (main && r < .24) return 'arcade'; return 'slab'; }
/** 热闹：主街、港口、沿海路 */ export const busyAt = (x: number, z: number): number => { const l = local(x, z); if (!l) return 0; const m = Math.abs(l[1]), p = l[0] > 900 && l[0] < 2700 && l[1] > 120; return .62 * Math.max(p ? .8 : .26, Math.exp(-((m / 70) ** 2)), .55 * Math.exp(-((edgeD(x, z) / 40) ** 2))) * (plantAt(l[0]) > .5 ? .6 : 1); };
/** 浮动机场：在西南边的外海上，跑道顺着岸走 */
const SA = local(-2090, 1290)![0], qa = along(SA); export const AIR = { s: SA, a: face(SA), c: on(SA, sectorAt(SA).o + 330), shore: on(SA, sectorAt(SA).o), L: 800 }; void qa;
/** 口子上的升降桥：两头 */ export const MOUTH: [P, P] = [on(LEN, 0), on(0, 0)];
