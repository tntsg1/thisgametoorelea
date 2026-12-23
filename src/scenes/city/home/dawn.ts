// 曙光城（长久农庄一带）。括号里的数字是章号。
// 原文写到的：三米高的钢筋混凝土围墙，四角各一座五米高的梯形炮楼（164）；北门、东门、南门，西门口是当地人的村子；存档点在农庄南侧，仓库靠西；
// 主城区中心是原来的长久农庄，宴会厅与市政厅、存档点隔一条街；北街繁荣，旁边有贸易站和公路旅馆；凯旋广场紧邻北街，后来种上绿植；
// 联盟广场中央是剑形石碑，还在一段段加高，有喷泉和台阶；联盟大厦在市中心南边；使馆街在城东，最富丽堂皇，有大酒店；东边有一片预制板楼（550 前后）。
// 推测的：各楼的尺寸和朝向、院子、车场、货场、摊位、路灯的位置，中心广场的铺地。
import { clamp, noise2, rng, smooth } from '../../../shared/noise.ts';
import { M, PAL, clip, jit, pick, type Bld, type RGB, type Street } from '../city.ts';
import { CONC, GRASS, PAINT, TILE, bunker, bx, ell, fill, street, wallLine, type Era } from '../kit.ts';
import { alliance } from './alliance.ts';
import { EMB, civic, civicAll, inn } from './dawn_civic.ts';
import { built, gapTo, lively, mend, parkAt, quarters, streetsOf } from './dawn_plan.ts';
import { bench, bikes, cart, cistern, goods, life, stall } from '../life.ts';
import { bollard, fountain, gate, joints, pave, planter, portico, spill, stone, white, yardFloor } from './kit.ts';
import { bushes, barrow, board, booth, container, crate, flag, glow, jig, lampPost, pile, Pen, rebar, Site, T, tent, trees, truck, walk } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import { SHUGUANG } from '../plan.ts';
import { areaOf, bbox, centroid, curve, distLine, inside, sdPoly, split, type P, type Poly } from '../poly.ts';
import { RoadCls } from '../site.ts';

const NS: P[] = curve([[60, -8150], [60, -9200], [20, -9800], [60, -10600], [300, -11500], [470, -12200]], 40), EW: P[] = curve([[-1700, -9690], [-1240, -9700], [-700, -9800], [20, -9800], [900, -9760], [1900, -9900], [3000, -10150], [3700, -10190], [4450, -10162]], 40);
/** 战前的两条公路，穿过城区的这一段 */
const HWY: P[][] = [curve([[2075, -8760], [2200, -9200], [2096, -9560], [1950, -9900], [2100, -10900], [2262, -11500], [2240, -11780], [2206, -12001], [2173, -12129]], 40), curve([[4450, -10162], [3700, -10190], [3000, -10120], [2380, -10050], [1955, -9930]], 40)];
const EASTWAY: P[] = curve([[3900, -9280], [3955, -9537], [4005, -9730], [4035, -9908], [4060, -10174]], 40);
export const roads: { p: P[]; hw: number; from?: number; to?: number; /** 没铺面的土路 */ dirt?: boolean; /** 出了城，没有路灯 */ dark?: boolean }[] = [
  { hw: 9, p: NS }, { hw: 9, p: EW },
  { hw: 7, p: curve([[-1700, -10556], [-1350, -10510], [-500, -10580], [60, -10600], [1000, -10700], [2100, -10906], [2330, -10906], [2700, -11020], [3500, -11300]], 40) }, { hw: 7, p: curve([[1000, -8330], [980, -9000], [900, -9760], [1000, -10700], [1200, -12060]], 40) }, { hw: 8, p: HWY[0] },
  { hw: 6, p: curve([[-486, -8090], [-560, -8420], [-620, -9100], [-700, -9800], [-500, -10580], [-455, -11150]], 40) }, { hw: 6, p: curve([[-1500, -9241], [-1200, -9080], [-620, -9000], [60, -9000], [980, -9000], [2250, -9100], [3100, -9120], [3900, -9280]], 40) },
  { hw: 12, from: 415, p: curve([[2110, -10919], [1200, -10996], [-600, -11150], [-960, -11187]], 40) }, { hw: 5, from: 411, p: curve([[3240, -8790], [3180, -8960], [3100, -9130]], 30) },
  // 城东的竖街：先是土路，公寓盖过来以后铺成街，使馆区三条横街都通到这里；东北那条把工业区南边的横路接到东边国道（推测）
  { hw: 3, dirt: true, to: 523, p: EASTWAY }, { hw: 6, from: 523, p: EASTWAY }, { hw: 5, p: curve([[3500, -11300], [3590, -11020], [3640, -10600], [3700, -10190]], 40) },
  // 城边的土路：把出城的几条路头连起来，接上外面的乡道和国道，不留断头（推测）
  { hw: 3, dirt: true, p: curve([[-1700, -10556], [-1668, -10370], [-1583, -10155], [-1640, -9910], [-1700, -9690], [-1640, -9450], [-1500, -9241], [-1290, -8990], [-1112, -8772]], 30) }, { hw: 3, dirt: true, p: curve([[-486, -8090], [-470, -7980], [-488, -7863]], 30) }, { hw: 5, dark: true, p: curve([[1000, -8330], [1160, -8190], [1420, -8070], [1721, -7936]], 30) }, { hw: 3, dirt: true, p: curve([[470, -12200], [660, -12275], [873, -12306], [1060, -12200], [1200, -12060]], 30) } ];
const on = (l: P[], i: 0 | 1, v: number) => { const j = 1 - i; for (let k = 0; k < l.length - 1; k++) { const a = l[k], b = l[k + 1]; if ((a[i] - v) * (b[i] - v) <= 0 && a[i] !== b[i]) return a[j] + (b[j] - a[j]) * (v - a[i]) / (b[i] - a[i]); } return l[0][j]; }, nx = (z: number) => on(NS, 1, z), ez = (x: number) => on(EW, 0, x);
const near2 = (l: P[], x: number, z: number, d: number) => { for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < d) return true; } return false; };
/** 使馆区的路（397 起）：使馆街和南北两条横街从斜着的大路接进来，一直通到城东；东西两头各一条竖街。楼是按这些路切出街区以后再盖的 */
const DIAG = roads[4].p, west = (z: number): P => [on(DIAG, 1, z), z];
export const QUARTER: { p: P[]; hw: number }[] = [
  { hw: 7, p: curve([west(-9566), [2196, -9572], [2500, -9572], [2806, -9572], [3100, -9606], [3700, -9690], [4300, -9770]], 40) },
  { hw: 6, p: curve([west(-9688), [2196, -9699], [2500, -9699], [2806, -9699], [3100, -9742], [3700, -9850], [4300, -9960]], 40) }, { hw: 6, p: curve([west(-9436), [2196, -9447], [2500, -9447], [2806, -9447], [3100, -9468], [3700, -9518], [4300, -9566]], 40) },
  { hw: 4, p: [[2196, -9699], [2196, -9447]] }, { hw: 4, p: [[2806, -9699], [2806, -9447]] } ];
const long = (p: P[], k = 30): P[] => { const a = p[0], b = p[1], y = p[p.length - 1], x = p[p.length - 2]; return [[a[0] * (k + 1) - b[0] * k, a[1] * (k + 1) - b[1] * k], ...p.slice(1, -1), [y[0] * (k + 1) - x[0] * k, y[1] * (k + 1) - x[1] * k]]; }; // 端点正好落在大路上，留着它交点会算漏
/** 按使馆区的路切街坊，中间那块留给使馆街自己排 */
function quarter(ps: Poly[]): Poly[] {
  const c: P = [(EMB[0] + EMB[2]) / 2, -9572], mid = (q: Poly) => inside(q.p, c[0], c[1]), [M, N, S0, W, E] = QUARTER; return ps.flatMap(q => !mid(q) ? [q] : split(q, long(N.p), N.hw).flatMap(t => split(t, long(S0.p), S0.hw)).flatMap(t => !mid(t) ? [t] : split(t, long(W.p, .1), W.hw).flatMap(u => split(u, long(E.p, .1), E.hw)).flatMap(u => mid(u) ? [] : split(u, long(M.p), M.hw))));
}
/** 老围墙 */
export const CORE: P[] = [[-240, -9540], [240, -9540], [260, -10090], [-240, -10110]];
const HALL: P = [-62, -9676], FEAST: P = [-66, -9846], SAVE: P = [112, -9738], SQ: P = [150, -8530], TOWER: P = [150, -8650], TRADE: P = [330, -10380], ARCH: P = [440, -9330];
const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], inR = (x: number, z: number, [x0, z0, x1, z1]: number[], g = 0) => x > x0 - g && x < x1 + g && z > z0 - g && z < z1 + g;
/** 中心城区里单独布置的地块：市政厅和广场、宴会厅、仓库院、警卫队、存档点 */
const LOTS = [[-124, -9786, 8, -9650], [-116, -9866, -8, -9812], [-228, -10098, -98, -9950], [64, -10084, 240, -9930], [66, -9784, 170, -9706]];

/** 厂区里没盖厂房的地块：露天料场、集装箱、停车场、还没开工的荒地（推测） */
function open(S: Site, e: Era, p: P[], bs: Bld[], st: Street[], off: (x: number, z: number) => boolean) {
  const b = bbox(p), r = rng(286 + Math.round(b.x0)), D = [blend(MC.soil, MC.graphite, .4, .8), blend(MC.sand, MC.soil, .4, .95), blend(MC.rust, MC.soil, .5, .8)], heap: [RGB, 'gravel' | 'dirt' | 'rubble'][] = [[blend(MC.graphite, MC.asphalt, .35, .8), 'gravel'], [blend(MC.concrete, MC.sand, .4), 'gravel'], [blend(MC.rust, MC.soil, .55, .8), 'dirt'], [blend(MC.sand, MC.soil, .2), 'gravel']], got: number[][] = [], tries = Math.min(9000, 300 + areaOf(p) / 150);
  for (let i = 0; i < tries; i++) { const x = b.x0 + r() * (b.x1 - b.x0), z = b.z0 + r() * (b.z1 - b.z0), big = i < tries * .4, A = big ? 26 + r() * 24 : 11 + r() * 13, B = big ? 18 + r() * 16 : 9 + r() * 9, R = Math.hypot(A, B), k = r(); if (!inside(p, x, z) || off(x, z) || got.some(q => Math.hypot(q[0] - x, q[1] - z) < (q[2] + R) * .8)) continue; if (bs.some(q => Math.hypot(q.x - x, q.z - z) < Math.hypot(q.a, q.b) * .86 + R * .72)) continue;
    let dir = 0, near = 1e9; for (const s of st) { const d = distLine(s.p, x, z) - s.hw; if (d < near) { near = d; const q = s.p[0], v = s.p[s.p.length - 1]; dir = Math.atan2(v[1] - q[1], v[0] - q[0]); } } const c = Math.cos(dir), d = Math.sin(dir), w = (s: number, t: number): P => [x + c * s - d * t, z + d * s + c * t]; if ([[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]].some(([u, v]) => { const q = w(u * A, v * B); return st.some(s => distLine(s.p, q[0], q[1]) < s.hw + 2.5); })) continue; got.push([x, z, R]); const n = got.length;
    if (k < (big ? .16 : .42)) { S.area([w(-A, -B), w(A, -B), w(A, B), w(-A, B)], blend(MC.olive, MC.straw, .3 + r() * .4, .8), .5); bushes(S, x, z, R * .8, 60, n, .7, .8); continue; }
    S.area([w(-A, -B), w(A, -B), w(A, B), w(-A, B)], blend(CONC, [MC.soil, MC.asphalt, MC.sand][n % 3], .4, .9), .8); for (let j = 0; j < 5; j++) spill(S, ...w((r() - .5) * A * 1.5, (r() - .5) * B * 1.4), 2 + r() * 5, D[j % 3], n * 7 + j);
    if (k < .5) for (let j = 0; j < 4; j++) { const q = w(-A * .62 + j * A * .42, (j % 2 - .5) * B * .7), [h, l] = heap[(n + j) % 4], P0 = 5 + r() * 4; spill(S, q[0], q[1], P0, h, n + j); S.put(q[0], q[1], j, P0 + 2, 0, t => pile(t, P0, P0 * .5, l, jig(h, .95), n + j, .85)); }
    else if (k < .76) for (let j = 0; j < 9; j++) { if ((j * 7 + n) % 5 === 0) continue; const q = w(-A * .66 + (j % 3) * A * .6, -B * .6 + Math.floor(j / 3) * B * .55); S.put(q[0], q[1], dir + (j % 4 === 3 ? 1.571 : 0), 5, 1, t => { container(t, { seed: n + j, c: jig([T.rust, T.blue, T.olive, T.tin][(n + j) % 4], .85) }); }); }
    else for (let j = 0; j < 10; j++) { if ((j * 3 + n) % 4 === 0) continue; const q = w(-A * .7 + (j % 5) * A * .34, j < 5 ? -B * .45 : B * .45); S.put(q[0], q[1], dir + 1.571, 5, 1, t => truck(t, { c: jig([T.olive, T.rust, T.blue][(n + j) % 3], .85), load: (['none', 'crates', 'canvas'] as const)[j % 3], seed: n * 9 + j })); }
  }
}

export function dawn(ch: number, e: Era) {
  const { items, blds, areas, streets } = e, S = new Site(e, [0, 0]), city = ch >= 286; if (!city) for (const p of HWY) e.streets.push(street(p, 14, RoadCls.Hwy, { lamps: false })); if (ch < 164) return;
  for (const q of CORE) items.push(bunker(q[0], q[1]));
  // 围墙在大路经过的地方开门：北门、南门、西门、东门
  const G = city ? 13 : 6.5, gates: [P, number][] = [[[nx(-10099), -10099], 0], [[nx(-9540), -9540], Math.PI], [[-240, ez(-240)], -Math.PI / 2], [[250, ez(250)], Math.PI / 2]], tint = blend(MC.concrete, MC.alloy, 0, 1.21), run = (p: P[]) => wallLine(items, p, 3, .5, { tint, wire: !city });
  const [N0, S0, W0, E0] = [gates[0][0][0], gates[1][0][0], gates[2][0][1], gates[3][0][1]]; run([[-240, W0 - G], CORE[3], [N0 - G, -10101]]); run([[N0 + G, -10098], CORE[2], [251, E0 - G]]); run([[249, E0 + G], CORE[1], [S0 + G, -9540]]); run([[S0 - G, -9540], CORE[0], [-240, W0 + G]]);
  for (const [[x, z], a] of gates) S.put(x, z, a, G + 4, 1, p => gate(p, G, city, ch));
  const C: P = [60, -9850], near = (x: number, z: number) => city ? built(ch, x, z) : Math.hypot((x - C[0]) * (x > C[0] ? .72 : 1.25), z - C[1]) + 330 * noise2(x / 500, z / 500, 33) < 420;
  areas.push({ p: CORE, c: blend(CONC, MC.asphalt, .2) });
  const emb = ch >= 397, live: typeof roads = [...roads.filter(l => ch >= (l.from ?? 0) && ch < (l.to ?? 1e9) && (city || l.hw > 8)), ...(emb ? QUARTER.map(l => { let k = l.p.length; while (k > 2 && l.p[k - 1][0] > 2900 && !near(...l.p[k - 1])) k--; return { ...l, p: l.p.slice(0, k) }; }) /* 通到城东最后一排房子为止 */ : [])]; for (const l of live) streets.push(street(city ? l.p : l.p.filter(q => near(q[0], q[1])), city ? l.hw : 5, l.dirt ? RoadCls.Dirt : RoadCls.New, { lamps: !l.dirt && !l.dark })); const main = new Set(streets.slice(-live.length).filter((_, i) => !QUARTER.some(q => q.p[0] === live[i].p[0])));
  const ways = gapTo(live, bbox(SHUGUANG)), pt: [P, number][] = [[TOWER, 74], [SQ, 84], [TRADE, 78], [[TRADE[0] + 76, TRADE[1] + 2], 44], [ARCH, 95]], lots = civic(ch), busyLot = (x: number, z: number, g: number) => lots.some(q => inR(x, z, q, g)) || pt.some(([q, r]) => Math.hypot(x - q[0], z - q[1]) < r + g), off = (x: number, z: number) => sdPoly(CORE, x, z) < 10 || busyLot(x, z, 0) || ways(x, z) < 7;
  /** 小街不穿过老城和单独布置的地块 */
  const carve = (s0: number, mask: (x: number, z: number) => boolean) => { e.streets = [...e.streets.slice(0, s0), ...e.streets.slice(s0).flatMap(t => clip(t.p, mask, 4).filter(p => Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) > 12).map(p => ({ ...t, p })))]; };
  if (city) {
    quarters(ch, e, S, { off, lot: busyLot, core: CORE, roads: live, all: roads, cut: emb ? quarter : undefined, poly: SHUGUANG }, (p, bs, st, no) => open(S, e, p, bs, st, no));
    core(ch, e, S, carve); square(ch, S, e); triumph(ch, S, e); trade(ch, S, e);
  } else farm(ch, e, S);
  if (city) civicAll(ch, S, e);
  alliance(ch, e, S, TOWER, SQ); e.pack(); if (city) mend(e, main, (x, z) => sdPoly(CORE, x, z) < 8 || busyLot(x, z, 5) || parkAt(ch, x, z, 4));
  if (city) e.yard = [blend(MC.soil, MC.concrete, .35, .9), blend(MC.concrete, MC.sand, .4, .82), blend(MC.soil, MC.olive, .3, .9), blend(MC.rust, MC.concrete, .65, .75), blend(MC.concrete, MC.graphite, .3, .85), blend(MC.sand, MC.soil, .5, .85)];
  const own = city ? LOTS : [[-240, -10110, 260, -9540]]; life(e, { seed: 1640 + ch, cars: ch >= 401 ? .7 : .35, trees: 1.2, yards: 1, walls: .55, infill: .75, keep: (x, z) => own.some(q => inR(x, z, q)) || city && busyLot(x, z, 0) || gates.some(([q]) => Math.hypot(x - q[0], z - q[1]) < G + 12), busy: (x, z) => { if (city) return lively(ch, x, z); if (!near(x, z)) return 0; const c = Math.hypot(x - 40, z + 9800), n = Math.hypot((x - 60) * 1.6, z + 10400), t = Math.hypot(x - 2560, z + 9560); return clamp(.26 + .8 * (1 - smooth(120, 900, Math.min(c, n))) + .4 * (1 - smooth(100, 500, t))); } });
}
/** 中心城区（286 起） */
function core(ch: number, e: Era, S: Site, carve: (s0: number, f: (x: number, z: number) => boolean) => void) {
  const { blds, areas } = e, w = 13, up = ch >= 913 ? 5 : ch >= 618 ? 3 : ch >= 401 ? 2.3 : 1.7, taken = (x: number, z: number, g: number) => LOTS.some(q => inR(x, z, q, g));
  const live2 = (x: number, z: number) => roads.some(l => l.hw > 8 && near2(l.p, x, z, 34));
  // 四个街区：沿街的砖混楼房，越靠十字路口越高
  const Q: P[][] = [[[-230, -10099], [nx(-10086) - w, -10088], [nx(-9815) - w, -9815], [-230, ez(-230) - w]], [[nx(-10084) + w, -10087], [249, -10080], [239, ez(239) - w], [nx(-9815) + w, -9815]], [[-230, ez(-230) + w], [nx(-9785) - w, -9785], [nx(-9552) - w, -9551], [-230, -9551]], [[nx(-9785) + w, -9785], [236, ez(236) + w], [231, -9551], [nx(-9552) + w, -9551]]];
  Q.forEach((p, i) => { const s0 = e.streets.length, n0 = e.blds.length; streetsOf(e, { p, e: p.map(() => 1) }, i % 3 ? 'mid' : 'old', up + (i % 3 ? 1 : .5), 5250 + i * 3, (x, z) => !taken(x, z, 9), st => { e.streets.push(...st); }); carve(s0, (x, z) => taken(x, z, 1.5)); for (const b of e.blds.slice(n0)) if (b.m === M.Box && live2(b.x, b.z)) b.sty = 'shop'; /* 大街两边一楼都是铺面 */ e.pack(); });
  // 市政厅和门前广场：正面朝北，对着大街；隔街是宴会厅
  const [hx, hz] = HALL; areas.push({ p: rect(-122, -9785, 7, -9652), c: pave }, { p: rect(-114, -9779, 0, -9700), c: blend(pave, MC.sand, .3, 1.04) });
  // 走出来、压出来的旧痕：广场被踩暗的几条路线、院子里的车辙和油渍
  // 广场边的摊子和货车（推测）
  for (let i = 0; i < 9; i++) S.put(-108 + i * 11.6, -9660, Math.PI, 3, 1, p => stall(p, { seed: i + 120, w: 1.5, lit: i % 3 ? 0 : .4 })); for (const [i, [x, z]] of ([[-112, -9690], [-4, -9676], [-60, -9666], [-20, -9662]] as P[]).entries()) S.put(x, z, i * 1.3, 3, 2, p => { cart(p, i + 3); goods(p.at(2.4, .6), 1.4, i + 60); });
  for (let i = 0; i < 16; i++) { const x = -218 + (i % 8) * 14.5, z = i < 8 ? -9992 : -10052; if (i % 5 === 3) continue; S.put(x, z, i % 2 ? .05 : Math.PI, 6, 1, p => i % 3 ? goods(p, 3.6, i + 70) : truck(p, { c: jig([T.olive, T.rust, T.blue][i % 3], .85), load: 'crates', seed: i + 70 })); } for (const x of [-92, -28]) areas.push({ p: rect(x - 15, -9768, x + 15, -9748), c: GRASS });
  blds.push(bx(hx, hz, 30, 11, 14.4, 'office', 'concrete', blend(MC.ceramic, MC.sand, .5, 1.03), { rtint: blend(MC.concrete, MC.ceramic, .2), tag: 'civic' }), bx(hx - 40, hz + 2, 9.5, 9, 10.8, 'office', 'concrete', blend(MC.ceramic, MC.sand, .5, .99), { tag: 'civic' }), bx(hx + 40, hz + 2, 9.5, 9, 10.8, 'office', 'concrete', blend(MC.ceramic, MC.sand, .5, .99), { tag: 'civic' }));
  S.put(hx, hz - 11, 0, 26, 1, p => portico(p, 12, 11.2, 3.4)); S.put(hx, -9742, 0, 7, 1, p => fountain(p, 6)); for (const [i, x] of [-14, 0, 14].entries()) S.put(hx + x, -9728, 0, 3, 2, p => flag(p, i === 1 ? 13 : 11, i === 1 ? T.red : T.blue, T.white));
  for (const x of [-116, -88, -36, 2]) S.put(x, -9782, 0, 3, 1, p => lampPost(p, 6.5, true)); for (const [x, z] of [[-106, -9716], [-14, -9716], [-106, -9770], [-14, -9770]]) S.put(x, z, 0, 2, 2, p => planter(p, x)); trees(S, [[-108, -9758, 7], [-78, -9760, 6.5], [-42, -9758, 7], [-14, -9756, 7.5], [-118, -9700, 8], [4, -9704, 7]], 5); for (const x of [-92, -28]) bushes(S, x, -9758, 11, 60, x & 7, .75, .7);
  S.put(-112, -9730, 1.571, 4, 2, p => board(p, { w: 1.9, h: 1.3, c: T.olive, lines: 5, seed: 7 }));
  S.put(-57, -9740, 0, 78, 2, p => joints(p, 60, 42, (s, t) => Math.hypot(s, t + 2) < 7.5 || Math.abs(Math.abs(s + 3) - 32) < 16 && Math.abs(t + 18) < 11)); for (const [i, x] of [-60, -50, -70].entries()) S.put(x, -9780, 0, 4, 2, p => stall(p, { w: 1.6, seed: i + 30, lit: .6 }));
  for (const [x, z] of [[-100, -9738], [-12, -9738], [-82, -9708], [-30, -9708], [-66, -9764], [-48, -9764]]) S.put(x, z, x < -57 ? 1.571 : -1.571, 3, 2, p => bench(p, x & 63)); S.put(-4, -9728, 1.571, 4, 2, p => bikes(p, 7, 3)); for (let i = 0; i < 26; i++) { const x = -119 + i * 4.8; if (Math.abs(x + 60) > 8) S.put(x, -9785.4, 0, 1, 3, p => bollard(p)); }
  // 宴会厅：大坡顶，门口有红灯笼（推测）
  const [fx, fz] = FEAST; areas.push({ p: rect(fx - 48, fz - 19, fx + 48, -9812), c: pave }); blds.push(bx(fx, fz, 27, 12, 8.2, 'hotel', 'brick', blend(MC.rust, MC.canvas, .45, 1.05), { m: M.House, roof: 'roof_tile', rtint: TILE[3] }, Math.PI), bx(fx + 37, fz - 2, 8, 7, 5.4, 'house', 'brick', blend(MC.rust, MC.canvas, .5), { m: M.House, roof: 'roof_tile', rtint: TILE[3] }, Math.PI));
  S.put(fx, fz + 12, Math.PI, 16, 1, p => { portico(p, 8, 5.4, 2.8, blend(MC.rust, MC.canvas, .4)); if (p.lod > 1) { const m = p.f(); for (const s of [-7, -3.5, 3.5, 7]) { glow(m, s, 4.1, -3.2, .22, .5, .22, .8, [1, .42, .22]); m.bar([s, 4.6, -3.2], [s, 5.4, -3.2], .02); } } }); for (const x of [-34, 24]) S.put(fx + x, fz + 24, 0, 3, 1, p => lampPost(p, 6, true)); for (const [i, x] of [-40, -34, 30, 36].entries()) S.put(fx + x, fz + 20, 1.571, 4, 2, p => truck(p, { kind: 'pickup', c: jig([T.olive, T.blue, T.khaki, T.red][i], .8), load: 'none', seed: i }));
  // 存档点：半地下的水泥房子，屋顶一排通风管，外面接着粗管
  const [sx, sz] = SAVE; areas.push({ p: rect(68, -9783, 168, -9708), c: pave }); blds.push(bx(sx, sz, 25, 13, 6.6, 'office', 'concrete', blend(MC.concrete, MC.alloy, .3, 1.06), { tag: 'civic' })); S.put(sx, sz, 0, 34, 1, p => pods(p)); for (const x of [74, 160]) S.put(x, -9779, 0, 3, 1, p => lampPost(p, 6, true)); S.put(sx - 34, sz - 24, 0, 4, 2, p => board(p, { w: 1.6, h: 1.1, c: T.blue, lines: 4, seed: 3 })); for (const [i, z] of [-9764, -9756, -9748].entries()) S.put(160, z, Math.PI, 5, 2, p => truck(p, { c: jig(T.olive, .85), seed: 40 + i, load: 'canvas' }));
  // 西北角仓库院：两座大库房，装卸站台，院里堆货
  areas.push({ p: rect(-228, -10098, -98, -9950), c: blend(CONC, MC.asphalt, .35) }); for (const [i, z] of [-9972, -10076].entries()) blds.push(bx(-164, z, 42, 13, 9, 'shed', 'corrugated', blend(MC.canvas, MC.vaultBlue, .35 - i * .2, 1.12), { m: M.Shed, roof: 'corrugated', rtint: blend(MC.sand, MC.vaultBlue, .3, 1.05), seed: 4 + i * 3 }, i ? Math.PI : 0));
  S.put(-164, -10024, 0, 60, 1, p => depot(p, ch)); for (const [x, z] of [[-218, -10024], [-110, -10024]]) S.put(x, z, 0, 3, 1, p => lampPost(p, 8, true));
  // 东北角：警卫队的营房和操场
  areas.push({ p: rect(64, -10084, 240, -9930), c: blend(CONC, MC.sand, .3, .95) }, { p: rect(84, -10022, 226, -9972), c: blend(MC.sand, MC.asphalt, .3, .86) }); for (const [i, z] of [-10062, -9948].entries()) blds.push(bx(150, z, 40, 7, 11.2, 'panel', 'concrete', blend(MC.alloy, MC.sand, .45, 1.19), { m: M.Slab, seed: 11 + i })); S.put(150, -9998, 0, 78, 1, p => parade(p));
  { const D = [blend(MC.soil, MC.asphalt, .4, .85), blend(MC.asphalt, MC.graphite, .3), blend(MC.sand, MC.soil, .3, .9)], F = (x0: number, z0: number, x1: number, z1: number, c: RGB, k: number, n: number) => yardFloor(S, { x0, z0, x1, z1 }, c, D, k, .35, n); F(-112, -9742, -2, -9656, blend(pave, MC.sand, .35, .94), 91, .5); F(-226, -10096, -100, -9952, blend(CONC, MC.asphalt, .45), 92, 1.3); F(66, -10082, 238, -9932, blend(CONC, MC.soil, .3, .92), 93, 1.1); F(-112, -9864, -20, -9814, blend(pave, MC.asphalt, .2, .96), 94, .8); F(70, -9781, 166, -9710, blend(pave, MC.asphalt, .2, .96), 95, .9); }
}
/** 存档点外面的粗管、通风塔、变压器 */
function pods(p: Pen) {
  const m = p.f(), n = p.lod > 2 ? 12 : 7; m.mat('metal', 'rust', blend(MC.alloy, MC.ceramic, .3), { wear: .4 }); for (let i = 0; i < 6; i++) { const s = -20 + i * 8; m.tube(s, 6.6, 3, .55, 8.6, .55, n, false); m.tube(s, 8.6, 3, .85, 9.1, .85, n); m.tube(s, 9.1, 3, .85, 9.4, .2, n); } for (const t of [15, 16.1]) m.limb([[-25, 1, t], [25, 1, t]], [.32, .32], n); for (let i = 0; i < 6; i++) { const s = -22 + i * 9; m.box(s, -.4, 15.5, .2, .75, 1); if (i % 2) m.limb([[s, 1, 15], [s, 4.6, 15], [s, 4.6, 13]], [.24, .24, .24], n); }
  m.mat('plain', 'rust', blend(MC.alloy, MC.olive, .5), { wear: .5 }); m.box(30.5, 0, 6, 1.6, 2.3, 1.2); if (p.lod > 2) { for (let i = 0; i < 6; i++) m.box(30.5 - 1.3 + i * .52, .4, 4.7, .05, 2, .16); m.mat('metal', 'concrete', white); for (const s of [-.8, 0, .8]) { m.tube(30.5 + s, 2.3, 6, .1, 3, .06, 8); m.bar([30.5 + s, 3, 6], [27, 5.4, 6], .025); } }
}
/** 仓库院：站台、货堆、卡车、龙门吊 */
function depot(p: Pen, ch: number) {
  const m = p.f(), r = rng(77), near = p.lod > 2; m.mat('plain', 'concrete_worn', T.conc, { wear: .8 }); for (const e of [-1, 1]) m.box(0, -.8, e * 36.6, 40, 1.05, 2.4);
  m.mat('metal', 'rust', blend(MC.hazard, MC.rust, .35), { wear: .7 }); for (const s of [-9, 9]) for (const t of [-13, 13]) for (const k of [-1.4, 1.4]) m.bar([s + k, 0, t], [s, 8.6, t], .28); for (const t of [-13, 13]) m.bar([-10.5, 8.8, t], [10.5, 8.8, t], .4, .5); for (const s of [-1.6, 1.6]) m.bar([s, 9.2, -16], [s, 9.2, 16], .34, .6); m.box(0, 9.4, 4, 1.5, 10.3, 1.1); m.bar([0, 9, 4], [0, 4.2, 4], .05); m.box(0, 3.8, 4, .3, 4.2, .3, { bottom: true });
  for (let i = 0; i < 4; i++) container(p.at(-36 + (i % 2) * 7, -9 + (i >> 1) * 3.2), { c: jig([T.blue, T.red, T.olive, T.rust][i], .9), seed: i }); container(p.at(-36, -9, 0, false, 0), { c: jig(T.khaki, .9), seed: 9, y: 2.75 }); for (let i = 0; i < 5; i++) truck(p.at(18 + (i % 3) * 8.6, i < 3 ? -28 : 28, i < 3 ? 1.571 : -1.571), { c: jig(i % 2 ? T.olive : T.khaki, .85), load: i % 2 ? 'crates' : 'canvas', seed: i + ch % 7 });
  const q = p.f(); for (let i = 0; i < (near ? 26 : 9); i++) { const s = -22 + (i % 9) * 1.35 + r() * .3, t = 6 + Math.floor(i / 9) * 1.5; const h = .7 + r() * .5; if (near) { crate(q, s, t, .55, h, .5, i % 4 ? T.plank : T.olive, 0, i); if (r() < .5) crate(q, s, t, .45, .6, .42, T.plank, h, i); } else { q.mat('plain', 'bark', T.plank); q.box(s, 0, t, .6, h + .3, .6); } } pile(p.at(34, 6), 4.2, 2.2, 'gravel', blend(MC.asphalt, MC.sand, .5, 1.1), 4); if (near) { rebar(p.at(30, -4), 9, 18, 3); barrow(p.at(28, 5, .8), 2); }
}
/** 操场：旗杆、障碍场、停着的车 */
function parade(p: Pen) {
  flag(p.at(0, -21), 12, T.red, T.white); const m = p.f(); m.mat('plain', 'plaster', T.white, { wear: .6 }); for (const t of [-20, 20]) { const q = p.h(0, t); m.box(0, q - .05, t, 60, q + .09, .08); } for (let i = 0; i < 5; i++) truck(p.at(-62 + i * 5.4, 30.5, -1.571), { c: jig(T.olive, .85), load: i === 2 ? 'armor' : 'canvas', seed: 20 + i }); if (p.lod < 2) return;
  const q = p.f(); q.mat('plain', 'bark', T.old, { wear: .7 }); for (let i = 0; i < 5; i++) { const s = 30 + i * 5.5; for (const t of [-6, 6]) q.box(s, -.3, t, .12, 1 + (i % 3) * .6, .12); q.bar([s, .95 + (i % 3) * .6, -6], [s, .95 + (i % 3) * .6, 6], .14); } q.mat('plain', 'concrete_worn', T.conc); q.box(62, -.3, 0, .2, 2.4, 6); for (const [s, t] of [[-70, -22], [70, -22], [70, 24]]) lampPost(p.at(s, t), 7, true);
}
/** 联盟广场：一级级台阶上的剑形石碑，每隔一段时间加高一截，没完工的顶上还搭着架子 */
function square(ch: number, S: Site, e: Era) {
  const [x, z] = SQ; e.areas.push({ p: ell(x, z, 66, 60, 36, 0), c: pave }, { p: ell(x, z, 44, 40, 32, 0), c: blend(pave, MC.sand, .35, 1.03) }); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785; e.areas.push({ p: ell(x + Math.cos(a) * 50, z + Math.sin(a) * 45, 9, 8, 14, .05, i), c: GRASS }); bushes(S, x + Math.cos(a) * 50, z + Math.sin(a) * 45, 7, 40, i + 3, .7, .7); }
  const H = Math.min(58, 22 + (ch - 286) * .055); S.put(x, z, 0, 14, 0, p => { const m = p.f(), n = Math.max(1, Math.round(H / 5)); if (p.lod > 0) { m.mat('plain', 'concrete', stone, { wear: .5 }); for (let i = 0; i < 5; i++) m.box(0, i ? i * .32 - .32 : -1, 0, 12 - i * 1.5, i * .32, 12 - i * 1.5); m.mat('plain', 'concrete', blend(MC.concrete, MC.graphite, .25), { wear: .3 }); m.box(0, 1.28, 0, 4.4, 3, 3); }
    m.mat('panelwall', 'concrete', blend(MC.ceramic, MC.alloy, .25), { seed: 5, wear: .3 }); const w = (y: number) => 2.7 - 1.1 * y / H, d = (y: number) => 1.35 - .5 * y / H, sec = (y: number): P[] => [[-w(y), 0], [-w(y) * .25, -d(y)], [w(y) * .25, -d(y)], [w(y), 0], [w(y) * .25, d(y)], [-w(y) * .25, d(y)]]; for (let i = 0; i < n; i++) m.loft(sec(i * H / n), sec((i + 1) * H / n), 3 + i * H / n, 3 + (i + 1) * H / n - (p.lod > 1 ? .08 : 0)); m.cap(sec(H), 3 + H);
    if (p.lod < 1) return; m.mat('panelwall', 'concrete', blend(MC.concrete, MC.alloy, .3, 1.05), { wear: .3 }); m.box(0, 3 + H * .16, 0, 6.2, 3 + H * .16 + 1.7, 1.7, { bottom: true }); m.mat('metal', 'rust', blend(MC.hazard, MC.rust, .4), { wear: .7 }); for (const s of [-2.6, 2.6]) for (const t of [-1.9, 1.9]) m.bar([s, H - 5, t], [s, H + 6.5, t], .11); for (const y of [H - 4, H - 1, H + 2, H + 5]) { for (const t of [-1.9, 1.9]) m.bar([-2.6, y, t], [2.6, y, t], .08); for (const s of [-2.6, 2.6]) m.bar([s, y, -1.9], [s, y, 1.9], .08); } glow(m, 0, H + 6.5, 0, .18, .24, .18, .9, [1, .25, .15]); if (p.lod > 2) for (let i = 0; i < 10; i++) { const s = -2.7 + (i % 5) * 1.35, t = i < 5 ? -3.3 : 3.3; m.mat('crown', 'grass', i % 2 ? T.red : T.white, { seed: i }); m.tube(s, 1.28, t, .25, 1.6, .42, 7); } });
  for (const [a, b] of [[-34, 0], [34, 0]]) S.put(x + a, z + b, 0, 6, 1, p => fountain(p, 4.6)); for (let i = 0; i < 10; i++) { const a = i * .6283 + .31; S.put(x + Math.cos(a) * 58, z + Math.sin(a) * 53, a, 3, 1, p => lampPost(p, 6.5, true)); if (i % 2) S.put(x + Math.cos(a + .31) * 46, z + Math.sin(a + .31) * 42, a + 1.9, 3, 2, p => planter(p, i)); } trees(S, Array.from({ length: 14 }, (_, i) => [x + Math.cos(i * .4488 + .2) * 63, z + Math.sin(i * .4488 + .2) * 57, 6 + i % 3] as [number, number, number]).filter(q => Math.abs(q[0] - 60) > 16), 21);
}
/** 凯旋广场：椭圆草坪和花坛，一圈行道树，朝北街一侧是检阅台 */
function triumph(ch: number, S: Site, e: Era) {
  const [x, z] = ARCH; e.areas.push({ p: ell(x, z, 82, 66, 30, .02), c: CONC }, { p: ell(x, z, 48, 37, 24, .03), c: GRASS }); for (const a of [0, 1.571]) e.areas.push({ p: [[-52, -2], [52, -2], [52, 2], [-52, 2]].map(([s, t]) => [x + s * Math.cos(a) - t * Math.sin(a), z + (s * Math.sin(a) + t * Math.cos(a)) * (a ? .78 : 1)] as P), c: pave });
  S.put(x, z, 0, 8, 1, p => fountain(p, 5)); for (let i = 0; i < 12; i++) { const a = i * .5236; S.put(x + Math.cos(a) * 72, z + Math.sin(a) * 58, 0, 3, 1, p => lampPost(p, 6.5, true)); if (ch >= 401) S.put(x + Math.cos(a + .26) * 54, z + Math.sin(a + .26) * 43, a + 1.57, 3, 2, p => planter(p, i)); } if (ch >= 401) { trees(S, Array.from({ length: 22 }, (_, i) => { const a = i * .2856, k = i % 2 ? 62 : 38; return [x + Math.cos(a) * k, z + Math.sin(a) * k * .78, 5.5 + (i * 7 % 4)] as [number, number, number]; }), 41); for (let i = 0; i < 4; i++) bushes(S, x + (i % 2 ? 24 : -24), z + (i > 1 ? 16 : -16), 12, 70, i + 60, .8, .6); }
  S.put(x - 60, z - 56, .5, 14, 1, p => { const m = p.f(); m.mat('plain', 'concrete', stone, { wear: .5 }); m.box(0, -.8, 0, 11, 1.5, 3); for (let i = 0; i < 5; i++) for (const s of [-12.2, 12.2]) m.box(s, -.8, 2 - i * .5, 1.2, .3 + i * .3, .26); m.mat('metal', 'rust', T.steel); for (const s of [-10.4, 0, 10.4]) for (const t of [-2.5, 2.5]) m.bar([s, 1.5, t], [s, 5.4 - (t > 0 ? .7 : 0), t], .16); m.mat('plain', 'plaster', T.red, { wear: .4 }); m.quad([[-11, 5.5, -3], [11, 5.5, -3], [11, 4.7, 3], [-11, 4.7, 3]], [0, .99, .13], [[0, 0], [22, 0], [22, 6], [0, 6]]); m.quad([[-11, 5.45, -3], [11, 5.45, -3], [11, 4.65, 3], [-11, 4.65, 3]], [0, -.99, -.13], [[0, 0], [22, 0], [22, 6], [0, 6]], .5); });
}
/** 贸易站：大库房、磅秤、车队、牲口栏；旁边是公路旅馆和五层小公寓 */
function trade(ch: number, S: Site, e: Era) {
  const [x, z] = TRADE; e.areas.push({ p: ell(x + 10, z + 4, 84, 58, 20, .06, 3), c: blend(CONC, MC.asphalt, .3) }); e.blds.push(bx(x, z - 26, 44, 14, 9.5, 'shed', 'corrugated', blend(MC.sand, MC.concrete, .2, .9), { m: M.Shed, roof: 'corrugated', rtint: blend(MC.rust, MC.alloy, .25, .9), seed: 7 }, Math.PI), bx(x - 58, z + 4, 8, 20, 9.6, 'shop', 'brick', blend(MC.rust, MC.ceramic, .1, 1.18), { m: M.Slab }));
  inn(S, e, x + 76, z + 2, ch); if (ch >= 401) e.blds.push(bx(x + 76, z + 44, 9, 11, 16, 'flat', 'plaster', PAINT[1]));
  S.put(x, z + 10, 0, 62, 1, p => { const near = p.lod > 2, r = rng(303), C = [T.olive, T.khaki, T.blue, T.red, T.rust]; for (let i = 0; i < 9; i++) truck(p.at(-36 + i * 8.6, i % 3 === 1 ? -7 : -8.2, 1.571 + (i % 4 === 2 ? Math.PI : 0)), { c: jig(C[i % 5], .82), kind: i % 5 === 4 ? 'pickup' : 'cargo', load: (['canvas', 'crates', 'logs'] as const)[i % 3], seed: i + 60 }); for (let i = 0; i < 6; i++) container(p.at(-38 + (i % 3) * 7.2, 20 + (i > 2 ? 3 : 0)), { c: jig(C[(i * 2 + 1) % 5], .85), seed: i });
    for (let i = 0; i < 7; i++) stall(p.at(-4 + i * 6, 25, Math.PI), { seed: i + 11, lit: i % 2 ? .7 : 0, w: 1.7 }); for (const [s, t] of [[-46, 14], [0, 14], [46, 14]]) lampPost(p.at(s, t), 7.5, true); if (!near) return; const m = p.f(); for (let i = 0; i < 24; i++) { const s = 4 + (i % 8) * 1.3, t = 8 + Math.floor(i / 8) * 1.4, h = .6 + r() * .4; crate(m, s, t, .5, h, .45, i % 5 ? T.plank : T.olive, 0, i); if (r() < .45) crate(m, s, t, .42, .5, .4, T.plank, h, i); }
    m.mat('plain', 'concrete_worn', T.conc); m.box(34, -.3, 14, 5, .1, 1.9); m.mat('metal', 'rust', T.iron); m.box(34, .1, 14, 4.8, .13, 1.7); booth(p.at(41, 14, 1.571), { lit: true, seed: 5 }); board(p.at(-48, 27, 1.571), { w: 2.2, h: 1.5, c: T.red, lines: 5, seed: 8 }); });
}
/** 长久农庄时期（164–285）：墙里是指挥所、仓库、宿舍工地、帐篷 */
function farm(ch: number, e: Era, S: Site) {
  const { blds, areas } = e; areas.push({ p: CORE.map(([x, z]) => [x * .96, z] as P), c: blend(MC.sand, MC.asphalt, .3, .86) }, { p: rect(-10, -9860, 52, -9740), c: CONC });
  blds.push(bx(-75, -9730, 22, 9, 9.6, 'office', 'concrete', blend(MC.ceramic, MC.sand, .5, 1.03)), bx(110, -9700, 24, 8, 6.4, 'house', 'brick', blend(MC.rust, MC.concrete, .1, 1.19), { m: M.House, roof: 'roof_tile', rtint: TILE[0] }), bx(-160, -9960, 34, 12, 8, 'shed', 'corrugated', blend(MC.canvas, MC.vaultBlue, .35, 1.12), { m: M.Shed, roof: 'corrugated', rtint: blend(MC.sand, MC.vaultBlue, .3, 1.05) }), bx(110, -9880, 30, 7, 9, 'panel', 'concrete', blend(MC.alloy, MC.sand, .45, 1.19), { m: M.Slab }), bx(-160, -9640, 16, 7, 6, 'house', 'brick', blend(MC.rust, MC.canvas, .3), { m: M.House, roof: 'roof_tile', rtint: TILE[1] }));
  // 粮仓：四座圆筒仓；北门里的宿舍楼工地
  for (let i = 0; i < 4; i++) blds.push(bx(-200 + i * 13, -10040, 5, 5, 12, 'plain', 'corrugated', blend(MC.alloy, MC.ceramic, .3), { m: M.Tank })); blds.push(bx(130, -10030, 32, 8, 9.6, 'frame', 'concrete', T.conc, { m: M.Frame, lit: 0 })); S.put(130, -10000, 0, 40, 1, p => { pile(p.at(-24, 6), 4, 2, 'gravel', blend(MC.asphalt, MC.sand, .5, 1.1), 3); pile(p.at(-14, 8), 3.4, 1.7, 'dirt', blend(MC.sand, MC.canvas, .3), 5); if (p.lod > 1) { rebar(p.at(4, 5), 9, 16, 2); rebar(p.at(6, 8), 9, 12, 4); barrow(p.at(-8, 3, .6), 1); } });
  walk([[70, -9620], [215, -9620]], 9, (x, z, _a, i) => S.put(x, z, 1.571, 4, 1, p => tent(p, { seed: i, lit: i % 3 ? .4 : 0 }))); S.put(-160, -9925, 0, 40, 1, p => { for (let i = 0; i < 5; i++) truck(p.at(-24 + i * 9, 0, 1.571), { c: jig(i % 2 ? T.olive : T.khaki, .85), load: i % 2 ? 'crates' : 'canvas', seed: i }); });
  for (const [x, z] of [[-40, -9770], [70, -9770], [-60, -9900], [70, -9930], [-180, -9880], [190, -9760]]) S.put(x, z, 0, 3, 1, p => lampPost(p, 6, true));
}
