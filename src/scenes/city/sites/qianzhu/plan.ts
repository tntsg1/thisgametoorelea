// 千柱之城塔桑：西岚帝国的圣城，立着一千根图腾柱。坐标 ll:81.19,17.53，米，x 向东、z 向南。只放数据和几何，不画东西。
// 写到的：每族供的神灵各有一根图腾柱，柱上缠着铁索，罗威尔不在千柱之列（706、708、711、770）；驮日神牛是众神之首，再早是月神（702、708）；鼠族也有自己的一根（764）；每年大量信徒来朝拜（711）；
//   城东是山林，东郊挖了十几公里宽的战壕，看得见永流河，交战区里的房子和田都清掉了（709、711）；联盟在河边插了一面旗，离战壕约一公里（711）；再往西一步就是这座城（754）；一千根柱子一直立着（839、880、957）。
// 推测的：柱子怎么排、街道怎么走、房子什么样、柱子多高、大庙、浴池、客栈。城中心是一座真实地形里就有的缓丘，柱子在丘上最密，往外变稀；街是一圈圈的转柱环路，加几条通到丘顶的直道。
import { clamp, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Path, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:81.19,17.53';
/** dig 灰狼军撤到城东挖战壕；flag 联盟插旗；fall 帝国没了，战壕废弃 */ export const T = { dig: 709, flag: 711, fall: 839 } as const;
/** 丘顶，也是城的中心 */ export const HUB: P = [-925, 1050], TOP = 97.4;
export const BOX: [number, number, number, number] = [HUB[0] - 2300, HUB[1] - 2300, HUB[0] + 2300, HUB[1] + 2300];
export const TAU = Math.PI * 2;
/** 到丘顶的距离和方位（0 朝东，顺时针往南） */ export const polar = (x: number, z: number): [number, number] => [Math.hypot(x - HUB[0], z - HUB[1]), Math.atan2(z - HUB[1], x - HUB[0])];
/** 环路不是正圆：按方位鼓一点、瘪一点 */ const bulge = (a: number): number => 1 + .055 * noise2(Math.cos(a) * 1.3 + 4, Math.sin(a) * 1.3, 171) + .03 * noise2(Math.cos(a) * 3.1, Math.sin(a) * 3.1 + 9, 172);
export const spot = (R: number, a: number): P => { const k = R * (R > 200 ? bulge(a) : 1); return [HUB[0] + Math.cos(a) * k, HUB[1] + Math.sin(a) * k]; };
/** 折合成正圆时的半径 */ export const radius = (x: number, z: number): number => { const [d, a] = polar(x, z); return d > 200 ? d / bulge(a) : d; };

// ───────── 街 ─────────
/** 转柱环路，从丘脚往外 */ export const RINGS = [432, 640, 860, 1100, 1370] as const;
/** 四条朝圣大道，东门对着永流河；另有四条次要的直道只到第一圈环路 */ export const AXES = [.06, 1.64, 3.2, 4.76] as const, MINOR = [.86, 2.42, 3.98, 5.52] as const;
const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const ray = (a: number, r0: number, r1: number, k: number, step = 90): P[] => { const n = Math.max(2, Math.round((r1 - r0) / step)); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = r0 + (r1 - r0) * t; return spot(r, a + k * Math.sin(t * Math.PI) * 40 / r); }); };
const A = RoadCls.Art, S = RoadCls.St, L = RoadCls.Lane, D = RoadCls.Dirt;
export const EAST: P[] = [spot(RINGS[4] - 10, AXES[0]), spot(1650, AXES[0]), [1050, 1130], [1500, 1180]];
const lanes = (): Line[] => { const out: Line[] = [], all = [...AXES, ...MINOR]; let n = 0; for (let k = 0; k < 4; k++) { const [r0, r1] = [RINGS[k], RINGS[k + 1]], m = Math.round(TAU * (r0 + r1) / 2 / 128), o = hash(k, 7) * .3; for (let i = 0; i < m; i++) { const a = (i + o + .4 * (hash(k * 9 + 1, i) - .5)) / m * TAU; if (all.some(q => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * (r0 + r1) / 2 < 52)) continue; out.push(road('l' + n++, ray(a, r0, r1, hash(k, i) - .5, 70), hash(i, k) < .3 ? 2.6 : 1.9, L, { ruin: .1, lamps: false })); } } return out; };
export const LINES: Line[] = [
  ...RINGS.map((R, i) => road('ring' + i, Array.from({ length: 28 + i * 6 }, (_, j) => spot(R, j / (28 + i * 6) * TAU)), i === 0 ? 7.5 : i === 4 ? 5.5 : 4.4, i === 0 ? A : S, { closed: true, ruin: .06, lamps: false, through: true })),
  ...AXES.map((a, i) => road('ax' + i, ray(a, RINGS[0], RINGS[4], 0, 130), 6.5, A, { ruin: .06, lamps: false, through: true })),
  ...MINOR.map((a, i) => road('mi' + i, ray(a, RINGS[0], RINGS[4], i % 2 ? 1 : -1, 110), 3.4, S, { ruin: .1, lamps: false, through: true })),
  ...lanes(),
  road('east', EAST, 5, D, { lamps: false, through: true }), road('south', [spot(RINGS[4], AXES[1]), spot(1700, AXES[1] + .03), [-1130, 3230]], 4, D, { lamps: false, through: true }), road('west', [spot(RINGS[4], AXES[2]), spot(1700, AXES[2] + .05), [-3120, 720]], 4, D, { lamps: false, through: true }), road('north', [spot(RINGS[4], AXES[3]), spot(1700, AXES[3] - .04), [-900, -1130]], 4, D, { lamps: false, through: true }),
];
/** 切街坊的次序：先用两条贯穿丘顶的大道把整片切成四块，环路碰到边才切得开；再切次要的直道、小巷和出城的路 */
export const CUTS: Line[] = (() => { const far = (a: number): P => [HUB[0] + Math.cos(a) * 2700, HUB[1] + Math.sin(a) * 2700], arm = (i: number): P[] => [far(AXES[i]), spot(1500, AXES[i]), ...LINES.find(l => l.id === 'ax' + i)!.pts.slice().reverse(), spot(300, AXES[i])], through = (i: number, j: number): Line => ({ id: 'cut' + i, pts: [...arm(i), HUB, ...arm(j).reverse()], hw: 6.5, cls: RoadCls.Art, raw: true }); return [through(0, 2), through(1, 3), ...RINGS.flatMap((R, k) => AXES.map((a, i): Line => { const b = i < 3 ? AXES[i + 1] : AXES[0] + TAU, u = 26 / R; return { id: `arc${k}${i}`, pts: Array.from({ length: 25 }, (_, j) => spot(R, a - u + (b - a + 2 * u) * j / 24)), hw: k ? 4.4 : 7.5, cls: S, raw: true }; })), ...LINES.filter(l => /^(mi|l\d)/.test(l.id))]; })();
/** 石板路：环路和四条大道 */ export const stoned = (id?: string): boolean => /^(ring|ax)/.test(id ?? '');
/** 离四条大道的中线多远（丘坡、城里、城门外都算） */ export const axisD = (x: number, z: number): number => { const [d, a] = polar(x, z); let m = 1e4; if (d < 1660) for (const q of AXES) { const w = a - q; if (Math.cos(w) > 0) m = Math.min(m, Math.abs(Math.sin(w)) * d); } return m; };
let net: Path | undefined; /** 离最近一条街的中线多远 */ export const streetD = (x: number, z: number): number => (net ??= new Path(LINES.map(l => l.closed ? [...l.pts, l.pts[0]] : l.pts), 90)).near(x, z)?.d ?? 1e4;

// ───────── 地面 ─────────
/** 浴池：石阶一级级下到水里。中心、转角、半长半宽（水面）、水面海拔 */
export const POOLS = [{ c: spot(752, AXES[3] + .3), g: AXES[3] + .3 + Math.PI / 2, a: 46, b: 27 }, { c: spot(980, AXES[1] - .34), g: AXES[1] - .34 + Math.PI / 2, a: 30, b: 30 }].map(q => ({ ...q, y: dem(q.c[0], q.c[1]) - 3.4 }));
/** 到水边的距离，水里是负数 */
export const poolD = (x: number, z: number): number => { let d = 1e4; for (const q of POOLS) { const c = Math.cos(q.g), s = Math.sin(q.g), u = Math.abs((x - q.c[0]) * c + (z - q.c[1]) * s) - q.a, v = Math.abs((z - q.c[1]) * c - (x - q.c[0]) * s) - q.b; d = Math.min(d, Math.max(u, v)); } return d; };
/** 丘顶平台的半径 */ export const TERRACE = 104;
/** 不含浴池的地面 */
export function plain(x: number, z: number): number {
  const [d] = polar(x, z); let h = dem(x, z) + (.5 * wn(x, z, 170, 173) + .18 * wn(x, z, 46, 174)) * smooth(TERRACE + 20, 300, d); if (d < 330) h = TOP + (h - TOP) * smooth(TERRACE, 330, d); for (const q of POOLS) { const r = Math.hypot(x - q.c[0], z - q.c[1]); if (r < 150) { const w = q.y + 3.4, k = smooth(140, 78, r); h += (w - h) * k; } } return h;
}
export const shape = (x: number, z: number): number => { const h = plain(x, z), d = poolD(x, z); return d < 14 ? h - 5.4 * smooth(10.5, -1, d) : h; };
/** 城缘往外为正 */ export const outAt = (x: number, z: number): number => { const [, a] = polar(x, z); return radius(x, z) - 1450 - 110 * noise2(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 175) - 60 * wn(x, z, 210, 176); };
export const weightAt = (x: number, z: number): number => { const [d] = polar(x, z), e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e < 6 ? 0 : (1 - smooth(1880, 2230, d + 70 * wn(x, z, 300, 177))) * smooth(6, 60, e); };
export const REGION: P[] = Array.from({ length: 40 }, (_, i) => [HUB[0] + Math.cos(i / 40 * TAU) * 2280, HUB[1] + Math.sin(i / 40 * TAU) * 2280] as P);

// ───────── 一千根柱子 ─────────
export type Beast = 'ox' | 'wolf' | 'leopard' | 'tiger' | 'snake' | 'rat' | 'moon' | 'elephant' | 'lion' | 'horse' | 'mammoth' | 'croc' | 'monkey' | 'eagle' | 'ram' | 'deer' | 'boar' | 'bear' | 'fish' | 'fox';
/** 十二个大族，柱子立在丘顶平台上，围着驮日神牛 */ export const CHIEFS: Beast[] = ['wolf', 'elephant', 'leopard', 'horse', 'lion', 'snake', 'tiger', 'mammoth', 'ram', 'eagle', 'croc', 'bear'];
const MANY: Beast[] = ['ox', 'wolf', 'leopard', 'tiger', 'snake', 'elephant', 'lion', 'horse', 'croc', 'monkey', 'eagle', 'ram', 'deer', 'boar', 'bear', 'fish', 'fox', 'mammoth'];
export interface Pillar { x: number; z: number; /** 正脸朝哪边 */ g: number; H: number; /** 柱身半径 */ r: number; kind: Beast; /** 0 红砂石，1 灰石，2 整根大木，3 刷白的石柱 */ make: 0 | 1 | 2 | 3; seed: number; /** 0 神牛，1 大族，2 丘上，3 城里 */ rank: 0 | 1 | 2 | 3 }
export const COUNT = 1000, HILL = 446;
let all: Pillar[] | undefined;
/** 泊松式撒点：丘上每根相隔二十多米，城缘上百米。放不进街道、浴池 */
export function pillars(): Pillar[] {
  if (all) return all; const r = rng(1001), out: Pillar[] = [{ x: HUB[0], z: HUB[1], g: AXES[0], H: 66, r: 4.3, kind: 'ox', make: 0, seed: 1, rank: 0 }], cell = new Map<number, Pillar[]>(), C = 60, key = (x: number, z: number): number => Math.floor(x / C) * 4096 + Math.floor(z / C);
  const add = (p: Pillar): void => { out.push(p); const k = key(p.x, p.z); (cell.get(k) ?? cell.set(k, []).get(k)!).push(p); }, free = (x: number, z: number, d: number): boolean => { const n = Math.ceil(d / C), i = Math.floor(x / C), j = Math.floor(z / C); for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) for (const q of cell.get(a * 4096 + b) ?? []) if (Math.hypot(q.x - x, q.z - z) < d) return false; return true; };
  CHIEFS.forEach((kind, i) => { const a = AXES[0] + (i + .5) / 12 * TAU, p = spot(47, a); add({ x: p[0], z: p[1], g: a, H: 34 + (i * 5 % 7) * 1.2, r: 2.15, kind, make: i % 4 === 3 ? 1 : 0, seed: 20 + i, rank: 1 }); });
  // 丘上四百多根
  let miss = 0; while (out.length < 452 && miss < 60000) { const a = r() * TAU, d = Math.sqrt(116 ** 2 + r() * (HILL ** 2 - 116 ** 2)), p = spot(d, a), gap = 19 + 14 * smooth(120, 430, d); if (d > HILL - 24 || AXES.some(q => Math.abs(Math.sin(a - q)) * d < 11 && Math.cos(a - q) > 0) || !free(p[0], p[1], gap * (1 - miss / 90000))) { miss++; continue; } const w = r(); add({ x: p[0], z: p[1], g: a + (r() - .5) * .5, H: 11 + 15 * w * w + 7 * smooth(400, 130, d), r: .62 + .5 * w + .12 * r(), kind: MANY[Math.floor(r() * MANY.length)], make: r() < .5 ? 0 : r() < .45 ? 1 : r() < .7 ? 2 : 3, seed: 100 + out.length, rank: 2 }); }
  // 城里的五百多根，越往外越稀
  miss = 0; while (out.length < COUNT - 2 && miss < 200000) { const a = r() * TAU, u = r(), d = 470 + 960 * u ** 1.25, p = spot(d, a), gap = (44 + 50 * smooth(460, 1400, d)) * (1 - .55 * smooth(0, 60000, miss)); if (streetD(p[0], p[1]) < 9.5 || poolD(p[0], p[1]) < 20 || !free(p[0], p[1], gap)) { miss++; continue; } const w = r(); add({ x: p[0], z: p[1], g: a + (r() - .5) * .8, H: 10 + 13 * w * w + 3 * r(), r: .55 + .42 * w + .1 * r(), kind: MANY[Math.floor(r() * MANY.length)], make: r() < .44 ? 0 : r() < .4 ? 1 : r() < .75 ? 2 : 3, seed: 100 + out.length, rank: 3 }); }
  // 不可接触的两族立在城缘：鼠族的矮柱（764），月族早已失势的月神柱（708）
  for (const [kind, R, a, H] of [['rat', 1446, AXES[2] + .33, 7.5], ['moon', 1452, AXES[3] - .42, 19]] as const) { const p = spot(R, a); add({ x: p[0], z: p[1], g: a + Math.PI, H, r: kind === 'moon' ? 1.3 : .5, kind, make: 1, seed: kind === 'moon' ? 77 : 78, rank: 3 }); }
  return all = out;
}
/** 离最近的柱子多远（只看附近） */
let grid: Map<number, Pillar[]> | undefined; export const pillarD = (x: number, z: number): number => { if (!grid) { grid = new Map(); for (const p of pillars()) { const k = Math.floor(p.x / 50) * 4096 + Math.floor(p.z / 50); (grid.get(k) ?? grid.set(k, []).get(k)!).push(p); } } let d = 50; const i = Math.floor(x / 50), j = Math.floor(z / 50); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const p of grid.get(a * 4096 + b) ?? []) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - p.r); return d; };
/** 铁索：每根柱子拉到附近的一两根，丘顶的十二根都拉到神牛柱上。两头在柱高的几成处 */
export interface Chain { a: Pillar; b: Pillar; ya: number; yb: number; /** 粗细 */ w: number; sag: number }
let links: Chain[] | undefined; export function chains(): Chain[] {
  if (links) return links; const ps = pillars(), out: Chain[] = [], seen = new Set<number>(), r = rng(1002), tie = (i: number, j: number, w: number, ya = .8, yb = .8): void => { const k = Math.min(i, j) * 2048 + Math.max(i, j); if (i === j || seen.has(k)) return; seen.add(k); const [a, b] = [ps[i], ps[j]], D = Math.hypot(a.x - b.x, a.z - b.z); out.push({ a, b, ya: a.H * ya, yb: b.H * yb, w, sag: D * (.05 + .05 * r()) }); };
  for (let i = 1; i <= 12; i++) { tie(0, i, .42, .74, .86); tie(i, i % 12 + 1, .3, .7, .7); }
  for (let i = 13; i < ps.length; i++) { const p = ps[i], q = ps.map((v, j) => [Math.hypot(v.x - p.x, v.z - p.z), j] as const).filter(v => v[1] > 0 && v[1] !== i && v[0] < 105 && (p.rank === 3 || ps[v[1]].rank !== 1 || v[0] < 80)).sort((u, v) => u[0] - v[0]).slice(0, 4), n = p.rank === 2 ? 1 + (r() < .45 ? 1 : 0) : 1 + (r() < .7 ? 1 : 0); for (let k = 0; k < Math.min(n, q.length); k++) tie(i, q[k][1], .13 + .05 * r(), .66 + .2 * r(), .66 + .2 * r()); }
  return links = out;
}

// ───────── 分区 ─────────
/** hill 柱林；bazaar 第一、二圈的铺面和客栈；town 民房；edge 城缘带菜地的土屋；camp 朝圣者的帐篷地；field 田和树林 */
export type Ward = 'hill' | 'bazaar' | 'town' | 'edge' | 'camp' | 'field';
export function ward(x: number, z: number): Ward { const R = radius(x, z), o = outAt(x, z), [, a] = polar(x, z); if (R < RINGS[0]) return 'hill'; if (o > -30) { const e = Math.abs(Math.atan2(Math.sin(a - AXES[0]), Math.cos(a - AXES[0]))), s = Math.abs(Math.atan2(Math.sin(a - AXES[1]), Math.cos(a - AXES[1]))); return o < 270 && Math.min(e, s) < .3 ? 'camp' : o < 120 ? 'edge' : 'field'; } return R < RINGS[1] + 12 ? 'bazaar' : 'town'; }
export const zoneAt = (x: number, z: number, lot?: string): Z => { const w = ward(x, z); return lot || w === 'hill' || w === 'camp' ? Z.Place : w === 'field' ? Z.Field : Z.OldRes; };
export const denseAt = (x: number, z: number): number => clamp(1 - smooth(-120, 200, outAt(x, z)));

// ───────── 单独画的几块地 ─────────
const sector = (r0: number, r1: number, a0: number, a1: number): P[] => [...Array.from({ length: 5 }, (_, i) => spot(r0, a0 + (a1 - a0) * i / 4)), ...Array.from({ length: 5 }, (_, i) => spot(r1, a1 + (a0 - a1) * i / 4))];
/** 打铁索的作坊：西边第三、四圈之间 */ export const FORGE = { R: 978, a: AXES[2] - .16 }, TELE = { R: 750, a: AXES[0] - .17 };
export const LOTS: [string, P[]][] = [['forge', sector(RINGS[2] + 12, RINGS[3] - 12, FORGE.a - .062, FORGE.a + .062)], ['tele', sector(RINGS[1] + 10, RINGS[2] - 10, TELE.a - .06, TELE.a + .06)]];
/** 在不在单独画的地里（m 是外扩） */ export const lotAt = (x: number, z: number, m = 0): string | undefined => LOTS.find(q => sdPoly(q[1], x, z) < m)?.[0];
