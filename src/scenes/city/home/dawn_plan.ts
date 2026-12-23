// 曙光城的分区：老城、城中、城南、使馆街一带、工业区、千栋公寓、城西的村子。括号里的数字是章号。
// 原文写到的：主城区中心是原来的长久农庄（413）；城西是农户的村子，北门外有贸易站和旅店（276、538）；使馆街在城东（413），紧挨着的街上房子什么风格都有（534）；
// 城东北的荒地上要盖一千栋公寓楼，把使馆街东边的空地也圈了进去（523），后来那里是一片预制板“玉米楼”（550）；工业区通铁路（287、345）；
// 房子坐落在荒原上，南边接北郊的高楼废墟，西边是农田，铁路往北进森林（484）；人口从几千涨到十万（328、618），再到百万（913），新城往东盖（1053）。
// 推测的：每个区的边界、街道走向、哪一章盖到哪里、公寓楼怎么分小区和各有几层、大路边零星的货栈、菜地和树林的位置。
// 做法：每个区一块不规则的地，先被大路和铁路切开，再用弯的小街切成大小不一的几十块，每块自己排房子；区和区之间留着田和树林，城市的外缘就是这些区拼出来的，不是一个圈。
import { clamp, mix, noise2, rng, smooth } from '../../../shared/noise.ts';
import { M, PAL, add, clip, fit, jit, lots, pick, type Bld, type Ctx, type RGB, type Street } from '../city.ts';
import { GRASS, PAINT, TILE, TIN, blockOf, bx, fill, fresh, street, type Era } from '../kit.ts';
import { crane, pile, rebar, bushes, jig, lampPost, trees, truck, type Pen, Site, T } from '../north/kit.ts';
import { bench } from '../life.ts';
import { C as MC, mx as blend } from '../pal.ts';
import { RAIL } from '../plan.ts';
import { areaOf, bbox, centroid, curve, distLine, inset, inside, obb, sdPoly, split, type Cut, type P, type Poly } from '../poly.ts';
import { RoadCls } from '../site.ts';
import type { Layer, StyName } from '../styles.ts';

const hash = (s: number, k: number) => ((Math.imul(s + 13, 7919) ^ Math.imul(k + 3, 104729) ^ Math.imul(s * k + 7, 1299721)) >>> 0) % 1000 / 1000;
type Kind = 'old' | 'mid' | 'south' | 'villa' | 'ind' | 'flats' | 'farm' | 'cbd';
/** c 是最先盖起来的地方；grow 是哪一章盖到几成；ang 是公寓楼的朝向，low、high 是层数 */
interface Quarter { id: string; k: Kind; p: P[]; c: P; grow: [number, number][]; ang?: number; low?: number; high?: number }
/** 手画的边再按噪声弄歪 */
const rag = (p: P[], seed: number, a = 42): P[] => curve(p, 46, true).map(([x, z]) => [x + a * noise2(x / 170, z / 170, seed) + a * .5 * noise2(x / 60, z / 60, seed + 1), z + a * noise2(x / 170, z / 170, seed + 2) + a * .5 * noise2(x / 60, z / 60, seed + 3)] as P);
const Q = (id: string, k: Kind, c: P, grow: [number, number][], p: P[], o: Partial<Quarter> = {}): Quarter => ({ id, k, c, grow, p: rag(p, 500 + id.charCodeAt(0) * 7 + id.length + p.length * 3), ...o });
export const QUARTERS: Quarter[] = [
  Q('old', 'old', [40, -9850], [[286, .66], [300, .75], [368, .9], [401, 1]], [[-600, -10120], [-520, -9700], [-560, -9420], [-300, -9180], [60, -9110], [430, -9190], [690, -9380], [740, -9700], [690, -10080], [520, -10330], [330, -10560], [60, -10620], [-220, -10520], [-430, -10400]]),
  Q('north', 'old', [80, -10650], [[286, .35], [300, .55], [368, .8], [401, 1]], [[-90, -10625], [230, -10620], [360, -10900], [400, -11330], [300, -11520], [110, -11330], [10, -10980]]),
  Q('mid', 'mid', [760, -9780], [[368, .3], [401, .5], [444, .62], [480, .75], [550, .9], [618, 1]], [[720, -9380], [800, -9090], [1180, -9020], [1520, -9130], [1940, -9330], [1920, -9660], [1880, -9990], [2000, -10400], [1720, -10650], [1250, -10560], [960, -10660], [560, -10480], [720, -10080], [770, -9700]]),
  Q('south', 'south', [120, -9060], [[401, .28], [444, .4], [500, .55], [522, .68], [550, .8], [618, 1]], [[-330, -9150], [60, -9080], [440, -9150], [760, -9060], [1110, -8960], [1170, -8560], [930, -8270], [560, -8330], [330, -8190], [-60, -8210], [-330, -8420], [-470, -8760]]),
  Q('villa', 'villa', [2300, -9570], [[397, .35], [440, .6], [500, .85], [525, 1]], [[1990, -9340], [2020, -9060], [2350, -8970], [2760, -9080], [2980, -9300], [2950, -9620], [2880, -9960], [2480, -10030], [2060, -9990], [1950, -9660]]),
  Q('works', 'ind', [800, -11350], [[286, .3], [300, .45], [368, .6], [401, .75], [480, .9], [550, 1]], [[430, -10780], [960, -10740], [1300, -10670], [1800, -10760], [2130, -10980], [2090, -11400], [1930, -11700], [1980, -12080], [1560, -12240], [1180, -11980], [900, -12180], [430, -12120], [330, -11620], [470, -11200]]),
  Q('flatA', 'flats', [3040, -9620], [[525, .22], [530, .4], [545, .7], [550, .85], [560, 1]], [[3040, -9280], [3420, -9080], [3880, -9160], [3960, -9560], [3900, -10060], [3480, -10110], [3020, -10080], [2990, -9640]], { ang: .06, low: 5, high: 9 }),
  Q('flatB', 'flats', [2500, -10120], [[530, .15], [545, .35], [550, .6], [560, .8], [600, 1]], [[2080, -10060], [2500, -10100], [2920, -10060], [2950, -10480], [2860, -10850], [2400, -10880], [2160, -10800], [2040, -10420]], { ang: -.2, low: 6, high: 14 }),
  Q('flatC', 'flats', [3100, -10260], [[560, .25], [600, .6], [618, .85], [640, 1]], [[3030, -10230], [3480, -10240], [3930, -10280], [4050, -10640], [3760, -11020], [3350, -11150], [3010, -11060], [2980, -10620]], { ang: .28, low: 9, high: 18 }),
  Q('flatD', 'flats', [2500, -11050], [[600, .25], [618, .6], [640, .9], [760, 1]], [[2230, -11010], [2620, -10990], [2960, -11130], [3190, -11300], [3110, -11780], [2700, -11980], [2310, -11900], [2190, -11500]], { ang: -.42, low: 6, high: 12 }),
  Q('flatE', 'flats', [3420, -11320], [[640, .35], [760, .8], [913, 1]], [[3340, -11300], [3700, -11180], [3890, -11420], [3760, -11840], [3410, -11950], [3250, -11700]], { ang: .12, low: 10, high: 18 }),
  Q('cbd', 'cbd', [4060, -10180], [[913, 1]], [[3990, -9640], [4230, -9760], [4330, -10240], [4180, -10560], [3990, -10250], [3930, -9950]]),
  Q('w1', 'farm', [-700, -9790], [[286, .7], [368, 1]], [[-1090, -9900], [-810, -9930], [-830, -10170], [-640, -10240], [-580, -9960], [-600, -9640], [-560, -9400], [-720, -9350], [-790, -9650], [-1070, -9640]]),
  Q('w2', 'farm', [-600, -9000], [[286, .4], [401, .8], [525, 1]], [[-1010, -9180], [-760, -9130], [-700, -9290], [-560, -9270], [-520, -9120], [-380, -9090], [-400, -8920], [-540, -8890], [-500, -8620], [-640, -8640], [-700, -8890], [-960, -8960]]),
  Q('w3', 'farm', [-1200, -9080], [[300, .5], [444, 1]], [[-1470, -9330], [-1230, -9190], [-1090, -9170], [-1080, -8980], [-1260, -8960], [-1440, -9120]]),
  Q('w4', 'farm', [-640, -10560], [[286, .3], [368, .7], [444, 1]], [[-1330, -10610], [-960, -10650], [-590, -10690], [-430, -10600], [-520, -10440], [-820, -10450], [-1150, -10410], [-1320, -10430]]),
  Q('w5', 'farm', [-460, -11060], [[300, .3], [413, .7], [500, 1]], [[-560, -11350], [-370, -11330], [-350, -11080], [-370, -10850], [-560, -10850], [-590, -11020], [-840, -11090], [-820, -11240], [-590, -11220]]),
  Q('w6', 'farm', [-1300, -9710], [[368, .6], [480, 1]], [[-1600, -9780], [-1380, -9830], [-1200, -9790], [-1190, -9620], [-1400, -9590], [-1590, -9610]]),
  Q('w7', 'farm', [150, -11500], [[401, .6], [525, 1]], [[-150, -11660], [90, -11700], [230, -11540], [100, -11340], [-20, -11230], [-110, -11400]]),
];
const share = (q: Quarter, ch: number) => { let f = 0; for (const [c, v] of q.grow) if (ch >= c) f = v; return f; };
const spans = QUARTERS.map(q => ({ q, b: bbox(q.p), R: Math.max(...q.p.map(p => Math.hypot(p[0] - q.c[0], p[1] - q.c[1]))) }));
/** 这一点归哪个区（m 为外扩距离） */
export const quarterAt = (x: number, z: number, m = 0): Quarter | undefined => spans.find(({ q, b }) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m && (inside(q.p, x, z) || m > 0 && distLine(q.p, x, z, true) < m))?.q;
/** 这一章盖没盖到这里：从 c 往外一片一片地长，边不齐 */
const upTo = (q: Quarter, R: number, f: number, x: number, z: number) => f >= 1 || f > 0 && Math.hypot(x - q.c[0], z - q.c[1]) / R + .3 * noise2(x / 190, z / 190, 88) < f;
export const built = (ch: number, x: number, z: number): boolean => spans.some(({ q, b, R }) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inside(q.p, x, z) && upTo(q, R, share(q, ch), x, z));

/** 穿过城区的铁路 */
export const TRACK: P[] = curve(RAIL[0].pts, 40).filter(q => q[1] < -7700 && q[1] > -13000);
/** 公园：x, z, 半径, 哪一章起 */
const PARKS: [number, number, number, number][] = [[1395, -9560, 96, 440], [800, -8640, 84, 480], [-300, -8700, 60, 550], [2690, -9860, 62, 500]];
export const parkAt = (ch: number, x: number, z: number, g = 0) => PARKS.some(q => ch >= q[3] && Math.hypot(x - q[0], z - q[1]) < q[2] + g);

/** 用弯的小街把一块地切成大小不一的几块。和 subdivide 一样每次横着切长边，但是线会拐，角度也不一定是直的 */
function warp(poly: Poly, at: (c: P) => { size: number; hw: number; bend: number }, r: () => number, cuts: Cut[], depth = 0): Poly[] {
  const A = areaOf(poly.p), { size, hw, bend } = at(centroid(poly.p)); if (A < size * (.6 + r() * .9) || depth > 11) return [poly]; const o = obb(poly.p); if (o.b < 26) return [poly];
  const t = (r() - .5) * .36 * o.a, w = (r() - .5) * bend, R = o.b * 1.5 + 30, k = (r() - .5) * bend * .5, s1 = r() * 6.28, L: P[] = []; for (let i = -6; i <= 6; i++) { const v = i / 6 * R, u = t + v * w + (Math.sin(i * .52 + s1) - Math.sin(s1)) * k * o.b * .55; L.push([o.cx + o.ux * u - o.uz * v, o.cz + o.uz * u + o.ux * v]); }
  const parts = split(poly, L, A > size * 5 ? hw * 1.45 : hw, cuts); return parts.length < 2 ? [poly] : parts.flatMap(q => warp(q, at, r, cuts, depth + 1));
}

const SOFT: RGB[] = [PAINT[0], PAINT[1], PAINT[2], PAINT[4], PAINT[6], blend(MC.canvas, MC.sand, .4), blend(MC.rust, MC.canvas, .55), blend(MC.concrete, MC.ceramic, .4, .95), blend(MC.vaultBlue, MC.ceramic, .72)], DULL: RGB[] = [blend(MC.concrete, MC.graphite, .3, .9), blend(MC.canvas, MC.graphite, .3, .85), blend(MC.concrete, MC.sand, .2), blend(MC.rust, MC.concrete, .7, .8), blend(MC.concrete, MC.olive, .15, .85)];
/** 预制板小区的墙色 */
const WALLS: RGB[] = [blend(MC.canvas, MC.concrete, .35, .95), blend(MC.rust, MC.canvas, .5, .95), blend(MC.concrete, MC.olive, .22, .95), blend(MC.sand, MC.concrete, .45), blend(MC.alloy, MC.concrete, .5, .92), blend(MC.rust, MC.concrete, .55, .95), blend(MC.canvas, MC.ceramic, .35, .95), blend(MC.vaultBlue, MC.concrete, .7, .95)];
const old = (c: RGB, k: number): RGB => blend(c, k * 7 % 1 < .5 ? MC.concrete : MC.canvas, .1 + k * .32, .94 - k * .2);

/** 老城：窄地块，一家挨着一家，一到四层，坡顶多。每个街坊自己有两三种墙色和瓦色 */
function oldTown(c: Ctx, up: number) {
  const { r, bl } = c, wall = [pick(r, SOFT), pick(r, PAL.brick), pick(r, SOFT)], tile = [pick(r, TILE), pick(r, TILE)], T0 = 170 + r() * 200, yard = areaOf(bl.lot) > 2600 && r() < .6;
  for (const q of lots(bl.lot, T0, .5 + r() * 1.6, r)) { const g = centroid(q), deep = -sdPoly(bl.lot, g[0], g[1]); if (yard && deep > 19 || r() < .05) continue; const f = fit(q, 13, 8, .97); if (!f || f.b < 2.6) continue; const t = r(), n = Math.max(1, Math.round(up * (.55 + r() * .8) + (r() < .07 ? 2 : 0))), gable = n <= 3 && f.b < 7.4 && r() < .66, k = r(), w = wall[t < .5 ? 0 : t < .8 ? 1 : 2];
    add(c, f, 3 * n + r() * .8, gable ? M.House : M.Box, n > 4 ? 'flat' : r() < .3 && !gable ? 'shop' : 'house', { mat: w === wall[1] ? 'brick' : 'plaster', tint: old(jit(r, w, .08), k), roof: gable ? r() < .86 ? 'roof_tile' : 'corrugated' : 'concrete', rtint: jit(r, gable ? tile[k < .7 ? 0 : 1] : pick(r, DULL), .12), ...fresh, wear: .3 + k * .45, soot: r() * .18, green: r() * .1 }); }
}
/** 城中：三到六层的铺面楼和住宅楼混着，隔一段有一栋大的；偶尔空一块做车场、菜地 */
function midTown(c: Ctx, up: number, big: number) {
  const { r, bl } = c, wall = [pick(r, SOFT), pick(r, SOFT), pick(r, r() < .5 ? PAL.brick : PAL.res)], T0 = (big ? 720 : 330) + r() * (big ? 900 : 520);
  for (const q of lots(bl.lot, T0, 2 + r() * 3.5, r)) { if (r() < .1) continue; const f = fit(q, big ? 22 : 15, big ? 10 : 8.5, .93); if (!f || f.b < 3) continue; const k = r(), t = r(), tall = r() < .1 + big * .1, n = Math.max(1, Math.round(up * (.5 + r() * .85) + (tall ? 2 + r() * 2 : 0))), gable = n <= 3 && f.b < 7.5 && r() < .4, sty: StyName = n > 5 ? pick(r, ['flat', 'hotel', 'office', 'flatBay'] as StyName[]) : t < .4 && !gable ? 'shop' : t < .62 ? 'flat' : big && t < .8 ? 'office' : 'house', w = wall[k < .45 ? 0 : k < .75 ? 1 : 2];
    add(c, f, 3.1 * n, gable ? M.House : f.b > 8 && r() < .25 ? M.Ell : n > 4 && f.a > 12 && r() < .5 ? M.Slab : M.Box, sty, { mat: r() < .32 ? 'brick' : r() < .5 ? 'concrete' : 'plaster', tint: old(jit(r, w, .08), r() * .8), roof: gable ? 'roof_tile' : 'concrete', rtint: jit(r, gable ? pick(r, TILE) : pick(r, DULL), .12), ...fresh, wear: .22 + r() * .38, soot: r() * .14, green: r() * .08 }); }
}
/** 使馆街一带：大院子里两三层的小楼，各种样式，离街有近有远 */
function villas(c: Ctx) {
  const { r, bl } = c; for (const q of lots(bl.lot, 900 + r() * 900, 4, r)) { if (r() < .12) continue; const f = fit(q, 8 + r() * 5, 5.5 + r() * 2.5, .72); if (!f || f.b < 3.4) continue; const t = r(), n = r() < .7 ? 2 : 3, d = (r() - .5) * 5; f.x += -f.uz * d; f.z += f.ux * d; const flat = t < .28;
    add(c, f, 3.2 * n, flat ? r() < .5 ? M.Ell : M.Box : M.House, flat ? 'hotel' : 'house', { mat: t < .5 ? 'plaster' : t < .75 ? 'brick' : 'concrete', tint: jit(r, pick(r, t < .75 && t >= .5 ? PAL.brick : SOFT), .08), roof: flat ? 'concrete' : 'roof_tile', rtint: jit(r, flat ? pick(r, DULL) : pick(r, TILE), .12), ...fresh, wear: .1 + r() * .2 }); }
}
/** 城西的村子：一家一个院子，房子一两层，旁边搭着小棚子 */
function hamlet(c: Ctx) {
  const { r, bl } = c, tin = r() < .3; for (const q of lots(bl.lot, 420 + r() * 520, 3, r)) { if (r() < .24) continue; const f = fit(q, 7.5, 4.6, .76); if (!f || f.b < 2.3) continue; const w = (r() - .5) * .3, C = Math.cos(w), D = Math.sin(w); [f.ux, f.uz] = [f.ux * C - f.uz * D, f.uz * C + f.ux * D]; const k = r(), metal = tin ? k < .7 : k < .2;
    add(c, f, r() < .76 ? 3 : 6, M.House, 'house', { mat: k < .35 ? 'plaster' : k < .8 ? 'brick' : 'corrugated', tint: old(jit(r, pick(r, k < .35 ? SOFT : k < .8 ? PAL.brick : TIN), .1), r()), roof: metal ? 'corrugated' : 'roof_tile', rtint: jit(r, pick(r, metal ? TIN : TILE), .14), ...fresh, wear: .4 + r() * .3 });
    if (r() < .4 && f.b > 3) { const e = r() < .5 ? 1 : -1, a = 1.8 + r(), s = e * (f.a + a + .8), x = f.x + f.ux * s, z = f.z + f.uz * s; if (inside(bl.lot, x + f.ux * a * e, z + f.uz * a * e)) add(c, { ...f, x, z, a, b: Math.min(f.b, 2.2) }, 2.6, M.Box, 'shack', { mat: 'corrugated', tint: jit(r, pick(r, TIN), .12), roof: 'corrugated', rtint: jit(r, pick(r, TIN), .12), wear: .7, lit: 0 }); } }
}

type Free = (x: number, z: number, g: number) => boolean;
/** 一个公寓小区。w = 0 一排排朝南，1 前后错开，2 沿边围成院子，3 点式高楼（550：玉米楼） */
function estate(e: Era, S: Site, lot: P[], q: Quarter, o: { seed: number; stage: 'done' | 'up' | 'dig'; free: Free; crane: boolean }) {
  const n0 = e.blds.length;
  const r = rng(o.seed), c = centroid(lot), hue = WALLS[Math.floor(hash(o.seed, 3) * 8)], hue2 = WALLS[Math.floor(hash(o.seed, 4) * 8)], way = [0, 1, 2, 3, 0, 2, 1, 3][Math.floor(hash(o.seed, 5) * 8)], ang = q.ang! + (hash(o.seed, 6) - .5) * .12, lo = q.low!, hi = q.high!, C = Math.cos(ang), D = Math.sin(ang), done: [number, number, number][] = [];
  const at = (s: number, t: number): P => [c[0] + C * s - D * t, c[1] + D * s + C * t], R = Math.max(...lot.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))), park = areaOf(lot) > 17000 ? 17 + r() * 9 : 0, off = (r() - .5) * 26, mid = at(off, -off * .6); let i0 = o.seed;
  const put = (x: number, z: number, w: number, a: number, b: number, fl: number, m = M.Slab) => { // 四面围着院子、中间一条小路，楼不压在路上
    const u = Math.cos(w), v = Math.sin(w); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]]) { const X = x + u * a * i - v * b * j, Z = z + v * a * i + u * b * j; if (!inside(lot, X, Z) || !o.free(X, Z, 2) || Math.hypot(X - mid[0], Z - mid[1]) < park) return false; }
    if (done.some(d => Math.hypot(d[0] - x, d[1] - z) < (d[2] + Math.max(a, b)) * .74)) return false; done.push([x, z, Math.max(a, b)]);
    const n = o.stage === 'done' ? fl : Math.max(1, Math.round(fl * (.15 + r() * .8))), frame = o.stage === 'up' && r() < .75; if (o.stage === 'up' && r() < .2) return true;
    e.blds.push(bx(x, z, a, b, n * 2.8, frame ? 'frame' : 'panel', frame ? 'concrete' : 'concrete_panel', frame ? T.conc : blend(r() < .8 ? hue : hue2, MC.concrete, r() * .3, .9 + r() * .16), { m: frame ? M.Frame : m, roof: 'concrete', rtint: blend(MC.concrete, r() < .5 ? MC.asphalt : MC.sand, .12 + r() * .25, .8 + r() * .25), seed: Math.floor(r() * 65535), wear: .18 + r() * .25, lit: frame ? 0 : .8 }, w)); return true;
  };
  if (o.stage === 'dig') { S.area(lot, blend(MC.soil, MC.sand, .3, .85), .7); for (let i = 0; i < 5; i++) { const p = at((r() - .5) * R, (r() - .5) * R); if (inside(lot, p[0], p[1])) S.put(p[0], p[1], r() * 3, 9, 0, t => pile(t, 5 + (i & 3), 2.6, i & 1 ? 'gravel' : 'dirt', i & 1 ? blend(MC.concrete, MC.sand, .4) : blend(MC.sand, MC.soil, .3), i, .85)); } return; }
  S.area(lot, blend([MC.olive, MC.straw, MC.olive, MC.soil][Math.floor(hash(o.seed, 7) * 4)], MC.concrete, .34, .82), .62);
  const base = lo + (hi - lo) * hash(o.seed, 8), fl = (x: number, z: number) => Math.max(3, Math.round(base * (.86 + .3 * r()) + 1.6 * noise2(x / 120, z / 120, 91)));
  if (way === 2) { const A = lot.length, ring = (d: number, f: number) => { const w = inset({ p: lot, e: lot.map(() => d) }); if (w) for (let i = 0; i < w.p.length; i++) { const a = w.p[i], b = w.p[(i + 1) % w.p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), y = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let s = 4; s < L - 16;) { const h = 13 + Math.floor(r() * 4) * 6.4, u = s + h; if (u + h > L - 2) { s += 9; continue; } if (put(a[0] + (b[0] - a[0]) * u / L, a[1] + (b[1] - a[1]) * u / L, y, h, 6.2, Math.round(fl(a[0], a[1]) * f))) s = u + h + 9 + r() * 14; else s += 9; } } }; void A; ring(9, 1); ring(52, .72); }
  else if (way === 3) { const g = 40 + r() * 8; for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const p = at((i + (j & 1) * .5) * g + (r() - .5) * 5, j * g * .92 + (r() - .5) * 5); if (r() < .93) put(p[0], p[1], ang, 10 + r() * 2.5, 9 + r() * 1.5, Math.round(fl(p[0], p[1]) * 1.35), r() < .5 ? M.Tower : M.Slab); } }
  else { const step = Math.max(23, base * 2.8 * .62 + 11) + r() * 4; let row = 0; for (let t = -R + r() * step; t < R; t += step, row++) for (let s = -R + (way ? row % 2 * 24 : 0) + r() * 6; s < R;) { const h = 13 + Math.floor(r() * 5) * 6.4, p = at(s + h, t + (r() - .5) * 3); if (put(p[0], p[1], ang, h, 6 + r() * .8, fl(p[0], p[1]))) { s += h * 2 + 6 + r() * 8; if (r() < .13) { const v = at(s + 1, t + step * .46); put(v[0], v[1], ang + 1.5708, Math.min(15, step * .4), 6, Math.max(2, Math.round(base * .6))); } } else s += 4; } }
  { // 小区里的路从楼和楼之间走：横竖两个方向、几条线里挑一条走得最长的，碰到楼就断在楼前
    const own = e.blds.slice(n0), hit = (x: number, z: number) => own.some(b => { const d = x - b.x, g = z - b.z; return Math.abs(d * b.ux + g * b.uz) < b.a + 3.4 && Math.abs(-d * b.uz + g * b.ux) < b.b + 3.4; }), far = (p: P[]) => Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]); let best: P[] | undefined, bl = 30;
    for (const [k, w] of [ang, ang + 1.5708].entries()) for (const o2 of [5, -5, 14, -14, 23, -23]) { const u = Math.cos(w), v = Math.sin(w), L: P[] = []; for (let i = -14; i <= 14; i++) { const s = i / 14 * R, t = Math.sign(o2) * park * .95 * Math.exp(-((s / (park + 12)) ** 2)) + o2; L.push([mid[0] + u * s - v * t, mid[1] + v * s + u * t]); } for (const p of clip(L, (x, z) => !inside(lot, x, z) || hit(x, z), 3)) { const l = far(p) * (k === (o.seed & 1) ? 1.15 : 1); if (l > bl) { bl = l; best = p; } } }
    if (best) e.streets.push(street(best, 1.9, RoadCls.Lane, { lamps: false })); }
  if (o.stage === 'up') { if (o.crane) S.put(mid[0], mid[1], r() * 3, 40, 0, t => crane(t, base * 2.8 + 22, 34, 1 + hash(o.seed, 9) * 4, o.seed & 63)); for (let i = 0; i < 3; i++) { const p = at((r() - .5) * R * .9, (r() - .5) * R * .9); if (inside(lot, p[0], p[1]) && !done.some(d => Math.hypot(d[0] - p[0], d[1] - p[1]) < d[2] + 7)) S.put(p[0], p[1], r() * 3, 8, 1, t => { pile(t, 4, 1.9, 'gravel', blend(MC.asphalt, MC.sand, .5, 1.1), i); if (t.lod > 1) rebar(t.at(6, 1), 8, 12, i); }); } return; }
  // 楼之间剩下的大空地：各家分的菜地、停车场、沙坑、几棵树（推测）
  for (let s = -R; s < R; s += 27) for (let t = -R; t < R; t += 27) { const p = at(s + r() * 16, t + r() * 16), k = r(), y = r(), g = k < .55 ? 15 : 9; if (!inside(lot, p[0], p[1]) || distLine(lot, p[0], p[1], true) < g || !o.free(p[0], p[1], g) || Math.hypot(p[0] - mid[0], p[1] - mid[1]) < park + g || done.some(d => Math.hypot(d[0] - p[0], d[1] - p[1]) < d[2] + g * .55)) continue; done.push([p[0], p[1], 11]); const q = (a0: number, b0: number, a1: number, b1: number): P[] => ([[a0, b0], [a1, b0], [a1, b1], [a0, b1]] as P[]).map(([a, b]) => [p[0] + C * a - D * b, p[1] + D * a + C * b]);
    if (k < .34) for (let i = 0; i < 4; i++) { const c0 = blend([MC.olive, MC.soil, MC.straw][Math.floor(r() * 3)], [MC.straw, MC.soil][i & 1], .35, .85); S.area(q(-11 + i * 5.6, -9 + y * 4, -6 + i * 5.6, 9 - r() * 4), c0, .85, { u: [-D, C], s: 1.2, c: jig(blend(c0, MC.soil, .5), .9) }); }
    else if (k < .55) { S.area(q(-13, -8, 13, 8), blend(MC.concrete, MC.asphalt, .4, .85), .95); for (let i = 0; i < 2 + y * 3; i++) S.put(...q(-9 + i * 4.6, r() < .5 ? -4.5 : 4.5, 0, 0)[0], ang + 1.5708, 4, 1, t => truck(t, { kind: i % 3 ? 'pickup' : 'cargo', c: jig([T.olive, T.blue, T.khaki, T.white, T.red][(i + o.seed) % 5], .85), load: i % 3 ? 'none' : 'canvas', seed: o.seed + i })); }
    else if (k < .68) { S.spot(p[0], p[1], 7, blend(MC.sand, MC.canvas, .4), .9, .25, i0++ & 63); S.put(p[0] + 8, p[1], ang, 2, 2, t => bench(t, 2)); }
    else trees(S, [[p[0], p[1], 5 + y * 5], [p[0] + 6 * y, p[1] - 5, 4 + y * 4], [p[0] - 5, p[1] + 4 * y, 6]], o.seed + (s | 0)); }
  // 小区中间的空地：草坪、几棵树、长椅，边上一座锅炉房
  if (park) { const n = 5 + Math.floor(r() * 5); S.spot(mid[0], mid[1], park * .8, blend(GRASS, MC.straw, r() * .3, .9 + r() * .15), .9, .3, o.seed & 63); trees(S, Array.from({ length: n }, () => { const a = r() * 6.28, d = park * (.35 + .5 * r()); return [mid[0] + Math.cos(a) * d, mid[1] + Math.sin(a) * d, 4 + r() * 4] as [number, number, number]; }), o.seed & 255); bushes(S, mid[0], mid[1], park * .6, 26, o.seed & 63, .6, .7); for (let i = 0; i < 3; i++) S.put(mid[0] + (i - 1) * 6, mid[1] + park * .62, i, 2, 2, t => bench(t, i)); S.put(mid[0] + park * .7, mid[1] - 4, 0, 2, 1, t => lampPost(t, 6, true)); }
}

/** 公园：草坪、弯的石板路、成片的树 */
function park(S: Site, x: number, z: number, R: number, seed: number) {
  const r = rng(seed * 31 + 7); S.spot(x, z, R * .93, blend(GRASS, MC.straw, .1), .95, .16, seed); const w0 = r() * 3; for (let k = 0; k < 2; k++) { const w = w0 + k * 1.3, p = curve([[x + Math.cos(w) * R * .95, z + Math.sin(w) * R * .95], [x + (r() - .5) * R * .5, z + (r() - .5) * R * .5], [x - Math.cos(w) * R * .95, z - Math.sin(w) * R * .95]], 12); S.street(p, 1.7, RoadCls.Lane, { lamps: false }); for (let i = 1; i < p.length - 1; i += 3) S.put(p[i][0] + 3, p[i][1] + 2, i, 2, 1, t => i % 2 ? lampPost(t, 4.5, true) : bench(t, i)); }
  trees(S, Array.from({ length: Math.round(R * .62) }, () => { const a = r() * 6.28, d = R * .9 * Math.sqrt(r()), g = noise2((x + Math.cos(a) * d) / 26, (z + Math.sin(a) * d) / 26, 5); return g > -.25 ? [x + Math.cos(a) * d, z + Math.sin(a) * d, 5 + r() * 6] as [number, number, number] : undefined; }).filter((q): q is [number, number, number] => !!q), seed); for (let i = 0; i < 5; i++) bushes(S, x + (r() - .5) * R, z + (r() - .5) * R, 9, 34, i + seed, .5, .9);
}

/** 田和小树林：填在区和区之间。田一条一条地分给各家，挨着最近的路 */
function between(S: Site, free: Free, poly: P[], ways: P[][], seed: number) {
  const r = rng(seed), b = bbox(poly), CROP: RGB[] = [blend(MC.olive, MC.straw, .55, .95), blend(MC.straw, MC.sand, .4, .85), blend(MC.olive, MC.canvas, .25, .82), blend(MC.soil, MC.sand, .3, .9), blend(MC.olive, MC.straw, .2, .85)];
  for (let x = b.x0; x < b.x1; x += 96) for (let z = b.z0; z < b.z1; z += 96) { const u = x + r() * 80, v = z + r() * 80, t = noise2(u / 420, v / 420, 97), s1 = r(), s2 = r() * 1e4 | 0; if (!inside(poly, u, v) || !free(u, v, 12)) continue;
    if (t > .02) { let d = 1e9, w = 0; for (const p of ways) for (let i = 0; i < p.length - 1; i++) { const m = Math.hypot((p[i][0] + p[i + 1][0]) / 2 - u, (p[i][1] + p[i + 1][1]) / 2 - v); if (m < d) { d = m; w = Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]); } } w += .12 * noise2(u / 300, v / 300, 12); const c = Math.cos(w), e = Math.sin(w), h = 26 + s1 * 22; let g = -40; while (g < 40) { const k = 7 + r() * 13, at = (i: number, j: number): P => [u + c * (g + k * i) - e * h * j, v + e * (g + k * i) + c * h * j], q = [at(0, -1), at(.94, -1), at(.94, 1), at(0, 1)], C = CROP[Math.floor(r() * 5)]; if (r() < .88 && q.every(p => free(p[0], p[1], 5) && inside(poly, p[0], p[1])) && free(u + c * (g + k / 2), v + e * (g + k / 2), 5)) S.area(q, jig(C, .9 + r() * .2), .85, { u: [-e, c], s: 1.1 + r() * .8, c: jig(blend(C, MC.soil, .5), .9) }); g += k; } }
    else if (t < -.12 || s1 < .3) { const n = t < -.12 ? 5 + Math.floor(s1 * 7) : 2; trees(S, Array.from({ length: n }, () => [u + (r() - .5) * 62, v + (r() - .5) * 62, 5 + r() * 7] as [number, number, number]).filter(q => free(q[0], q[1], 4)), s2); if (s1 < .5) bushes(S, u, v, 14, 40, s2 & 255, .5, 1); }
  }
}

export interface Plan { off: (x: number, z: number) => boolean; /** 单独布置的地块（往里缩 g） */ lot: (x: number, z: number, g: number) => boolean; core: P[]; /** 已经修好的大路，和以后才修、但是先把地方留出来的 */ roads: { p: P[]; hw: number }[]; all: { p: P[]; hw: number }[]; poly: P[] }
/** 到一组路边的距离。先在粗格子上存一遍，离得远的直接用格子上的值（偏小一点，不会误判成离得远） */
export function gapTo(ways: { p: P[]; hw: number }[], b: { x0: number; z0: number; x1: number; z1: number }): (x: number, z: number) => number {
  const G = 40, W = Math.ceil((b.x1 - b.x0) / G) + 1, H = Math.ceil((b.z1 - b.z0) / G) + 1, F = new Float32Array(W * H), bs = ways.map(w => bbox(w.p)), exact = (x: number, z: number) => { let d = 1e9; for (let k = 0; k < ways.length; k++) { const w = ways[k], q = bs[k], ex = Math.max(q.x0 - x, x - q.x1, 0), ez = Math.max(q.z0 - z, z - q.z1, 0), m = d + w.hw; /* 整条路的外框都比已知的远，不用逐段量 */ if (m <= 0 || ex * ex + ez * ez >= m * m) continue; d = Math.min(d, distLine(w.p, x, z) - w.hw); } return d; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) F[j * W + i] = exact(b.x0 + i * G, b.z0 + j * G); return (x, z) => { const i = Math.round((x - b.x0) / G), j = Math.round((z - b.z0) / G); if (i < 0 || j < 0 || i >= W || j >= H) return exact(x, z); const d = F[j * W + i] - G * .72; return d > 24 ? d : exact(x, z); };
}
/** 里面再切成一条条窄街坊，排老城或者城中的房子。up 是平均层数 */
export function streetsOf(e: Era, v: Poly, k: 'old' | 'mid' | 'south', up: number, seed: number, keep: (x: number, z: number) => boolean, tidy: (st: Street[]) => void) {
  const r = rng(seed ^ 0x2b), sub: Cut[] = [], small = warp(v, () => k === 'old' ? { size: 3600, hw: 1.7 + (seed % 3) * .3, bend: .5 } : { size: k === 'mid' ? 6800 : 9000, hw: 2.7, bend: .2 }, r, sub); tidy(sub.map(t => ({ p: t.p, hw: t.hw, h0: t.h0, h1: t.h1, cls: k === 'old' ? RoadCls.Lane : RoadCls.New, seed: Math.floor(r() * 9999), ruin: 0, lamps: false })));
  small.forEach((w, j) => { const l2 = inset(w, k === 'old' ? .5 : 1.4)?.p; if (!l2 || areaOf(l2) < 50) return; const x: Ctx = { r, bl: blockOf(l2, seed * 31 + j), out: [], ruin: .1, hive: 0, kept: true, lit: .7 }; if (k === 'old') oldTown(x, up); else midTown(x, up, hash(seed, j) < (k === 'mid' ? .28 : .55) ? 1 : 0); e.blds.push(...x.out.filter(b => keep(b.x, b.z))); });
}
/** 把整座城排出来。open 是工业区里没盖厂房的地块，由调用处给 */
export function quarters(ch: number, e: Era, S: Site, o: Plan, open: (p: P[], bs: Bld[], st: Street[], off: (x: number, z: number) => boolean) => void) {
  const base = blend(MC.canvas, MC.graphite, .3, .92), box = bbox(o.poly), railGap = gapTo([{ p: TRACK, hw: 0 }], box), roadGap = gapTo(o.roads, box), rail = (x: number, z: number, g: number) => railGap(x, z) < g, off = (x: number, z: number) => o.off(x, z) || rail(x, z, 11) || parkAt(ch, x, z, 7),
    /** 楼的四角和四边都不压大路、铁路、单独布置的地块 */ clear = (b: Bld) => { const n = Math.max(2, Math.ceil(b.a / 4)), k = Math.max(2, Math.ceil(b.b / 4)), ok = (i: number, j: number) => { const x = b.x + b.ux * b.a * i - b.uz * b.b * j, z = b.z + b.uz * b.a * i + b.ux * b.b * j; return roadGap(x, z) > 1.4 && !rail(x, z, 7) && !o.lot(x, z, 0) && !parkAt(ch, x, z, 1) && sdPoly(o.core, x, z) > 4; }; /* 长楼沿边每四米查一次，路从中间穿过也查得到 */ for (let i = 0; i <= n; i++) for (const j of [-1, 0, 1]) if (!ok(i / n * 2 - 1, j)) return false; for (let j = 0; j <= k; j++) for (const i of [-1, 1]) if (!ok(i, j / k * 2 - 1)) return false; return true; }, prune = (n0: number) => { let k = n0; for (let i = n0; i < e.blds.length; i++) if (clear(e.blds[i])) e.blds[k++] = e.blds[i]; e.blds.length = k; };
  /** 小街不穿过老围墙、单独布置的地块和公园，也不伸到还没盖起来的地方 */
  const tidy = (st: Street[], on: (x: number, z: number) => boolean) => { for (const t of st) for (const p of clip(t.p, (x, z) => sdPoly(o.core, x, z) < 6 || o.lot(x, z, -3) || parkAt(ch, x, z, -2) || !on(x, z), 4)) if (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) > 14) e.streets.push({ ...t, p }); };
  const cutBy = (p: Poly[], l: P[], hw: number) => { const a = l[0], b = l[1], y = l[l.length - 1], x = l[l.length - 2], k = l.length > 2 ? 1 : .1, L: P[] = [[a[0] * (1 + k) - b[0] * k, a[1] * (1 + k) - b[1] * k], ...l.slice(1, -1), [y[0] * (1 + k) - x[0] * k, y[1] * (1 + k) - x[1] * k]]; /* 端点正好落在大路上，留着它交点会算漏 */ return p.flatMap(q => split(q, L, hw)); };
  // 整座城一起切：先沿大路和铁路，再用弯的小街。每一块按中心归到一个区，区和区的界线就是街，城的外缘也沿着街进退
  const SIZE = { old: [15000, 2.6, .75], mid: [30000, 3.8, .4], south: [34000, 4.6, .22], villa: [26000, 3.6, .7], ind: [90000, 4.4, .16], flats: [38000, 4.2, .2], farm: [17000, 2.3, .9], cbd: [26000, 5, .1] } as const, of = (c: P) => quarterAt(c[0], c[1]) ?? quarterAt(c[0], c[1], 52);
  let ps: Poly[] = [{ p: o.poly, e: o.poly.map(() => 0) }]; for (const l of o.all) ps = cutBy(ps, l.p, l.hw); ps = cutBy(ps, TRACK, 8);
  const r0 = rng(2860), cuts: Cut[] = [], all = ps.flatMap(p => warp(p, c => { const q = of(c), v = q ? SIZE[q.k] : [52000, 2, .3]; return { size: v[0], hw: v[1], bend: v[2] }; }, r0, cuts)).map(p => ({ p, c: centroid(p.p) })), group = new Map<Quarter, typeof all>(), live = new Set<Poly>(), hit: [P[], number, number, number, number][] = [];
  const ring = (c: P) => [[190, 0], [-190, 0], [0, 190], [0, -190], [150, 150], [-150, -150], [150, -150], [-150, 150]].map(([a, b]) => of([c[0] + a, c[1] + b])).filter(q => q); // 四周都是城区的，不单独空着
  for (const v of all) { let q = of(v.c); if (!q) { const n = ring(v.c); if (n.length > 6) q = n[0]; } if (q) (group.get(q) ?? group.set(q, []).get(q)!).push(v); }
  const use = (v: Poly) => { live.add(v); const b = bbox(v.p); hit.push([v.p, b.x0, b.z0, b.x1, b.z1]); }, used = (x: number, z: number, g: number) => hit.some(h => x > h[1] - g && x < h[3] + g && z > h[2] - g && z < h[4] + g && (inside(h[0], x, z) || distLine(h[0], x, z, true) < g));
  for (const [n, sp] of spans.entries()) { const { q, R } = sp, f = share(q, ch), cells = group.get(q); if (!f || !cells) continue; const fine = q.k === 'old' || q.k === 'farm';
    if (q.k === 'flats') { // 一个小区一个小区地交付：盖好的、正在盖的、刚平整的
      const list = cells.map(v => ({ ...v, d: Math.hypot(v.c[0] - q.c[0], v.c[1] - q.c[1]) })).sort((a, b) => a.d - b.d), k = Math.round(list.length * f), wip = f < 1 ? Math.max(1, Math.round(list.length * .16)) : 0;
      list.forEach((v, i) => { if (i >= k + wip) return; use(v.p); const lot = inset(v.p, 4)?.p; if (!lot || areaOf(lot) < 900) return; e.areas.push({ p: v.p.p, c: base, a: .5 }); estate(e, S, lot, q, { seed: 5500 + n * 97 + i * 13, stage: i < k - wip || !wip ? 'done' : i < k ? 'up' : 'dig', crane: i % 2 === 0, free: (x, z, g) => !off(x, z) && roadGap(x, z) > g }); }); prune(0); e.pack(); continue; }
    cells.forEach(({ p: v, c }, i) => { if (!upTo(q, R, f, c[0], c[1])) return; use(v); const seed = 2860 + n * 331 + i * 7, lot = inset(v, fine ? .8 : 1.6)?.p; if (!lot || areaOf(lot) < 60) return; const keep = (x: number, z: number) => !off(x, z), n0 = e.blds.length, s1 = e.streets.length;
      e.areas.push({ p: v.p, c: blend(base, [MC.olive, MC.soil, MC.concrete][i % 3], q.k === 'farm' ? .5 : .18, .95), a: q.k === 'farm' ? .42 : q.k === 'villa' ? .3 : .75 });
      if (q.k === 'ind') { fill(e, v, 'ind', { t: 11000 + hash(seed, 3) * 30000, hw: 3.6, seed, dens: .72 + hash(seed, 5) * .26, keepOut: (x, z) => !keep(x, z) }); for (const b of e.blds.slice(n0)) b.h = Math.min(b.h, b.m === M.Chimney ? 30 + hash(b.seed, 2) * 16 : b.m === M.Tank ? 11 : 8 + hash(b.seed, 1) * 8); /* 十几年里新盖的厂，不会有战前那种上百米的厂楼 */ prune(n0); open(v.p, e.blds.slice(n0), e.streets.slice(s1), (x, z) => !keep(x, z) || o.lot(x, z, 15)); prune(n0); tidy(e.streets.splice(s1), () => true); return; }
      const bl = blockOf(lot, seed * 977), x: Ctx = { r: rng(seed ^ 0x2b), bl, out: [], ruin: .1, hive: 0, kept: true, lit: .7 }, d = Math.hypot(c[0] - 20, c[1] + 9800), grown = ch >= 913 ? 1.6 : ch >= 618 ? 1 : ch >= 401 ? .5 : 0;
      if (q.k === 'old' || q.k === 'mid' || q.k === 'south') streetsOf(e, v, q.k, (q.k === 'old' ? 1.5 + grown * .5 + 1.2 * (1 - smooth(120, 560, d)) : q.k === 'mid' ? 2.2 + grown * .8 + 1.2 * (1 - smooth(700, 1500, d)) : 2.4 + grown * 1.1) * (.8 + .5 * hash(seed, 4)), seed, keep, st => tidy(st, () => true));
      else if (q.k === 'villa') villas(x); else if (q.k === 'farm') hamlet(x); else fill(e, { p: lot, e: lot.map(() => 0) }, 'core', { t: 0, hw: 5, seed });
      if (q.k === 'cbd') for (const b of e.blds.slice(n0)) b.h = 50 + hash(b.seed, 1) ** 2 * 120; e.blds.push(...x.out.filter(b => keep(b.x, b.z))); prune(n0); }); if (q.k === 'cbd') e.blds.splice(0, e.blds.length, ...e.blds.filter(b => !off(b.x, b.z))); e.pack(); }
  const lane0 = e.streets.length; { const r = rng(77); tidy(cuts.map(c => { const m = c.p[c.p.length >> 1], q = of(m); return { p: c.p, hw: c.hw, h0: c.h0, h1: c.h1, cls: !q || q.k === 'farm' ? RoadCls.Dirt : RoadCls.New, seed: Math.floor(r() * 9999), ruin: 0 }; }), (x, z) => used(x, z, 7)); }
  for (const [i, q] of PARKS.entries()) if (ch >= q[3]) park(S, q[0], q[1], q[2], i + 3);
  // 大路出城的地方：货栈、修车铺、小旅店，一段有一段没有，越往外越稀
  const lanes = segsOf(e.streets.slice(lane0), 30), taken: [number, number, number][] = [], open2: Free = (x, z, g) => !o.off(x, z) && !lanes(x, z).some(([s, a, b]) => distLine([a, b], x, z) < s.hw + Math.min(g, 28)) && !rail(x, z, g + 9) && !used(x, z, g) && !taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + g);
  { const r = rng(4040), dens = ch >= 618 ? .72 : ch >= 401 ? .5 : .26; for (const l of o.roads) for (let i = 0; i < l.p.length - 1; i++) { const a = l.p[i], b = l.p[i + 1], w = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const s of [1, -1]) { const t = r(), A = t < .4 ? 11 + r() * 9 : 6 + r() * 4, B = t < .4 ? 7 + r() * 4 : 4 + r() * 2, g = l.hw + 7 + B + r() * 9, x = (a[0] + b[0]) / 2 - Math.sin(w) * g * s, z = (a[1] + b[1]) / 2 + Math.cos(w) * g * s, k = r(); if (r() > dens * (.55 + .9 * noise2(x / 260, z / 260, 44)) || !inside(o.poly, x, z) || !open2(x, z, Math.hypot(A, B) + 2)) continue; taken.push([x, z, Math.hypot(A, B) + 6]);
        S.spot(x, z, Math.hypot(A, B) + 5, blend(MC.soil, MC.concrete, .4, .85), .7, .3, i + 1); const seed = Math.floor(r() * 65535), an = w + (s > 0 ? 0 : Math.PI) + (r() - .5) * .16; e.blds.push(t < .4 ? bx(x, z, A, B, 5 + r() * 4, 'shed', 'corrugated', jit(r, pick(r, PAL.shed), .1), { m: M.Shed, roof: 'corrugated', rtint: jit(r, pick(r, TIN), .14), seed, wear: .4 + r() * .3 }, an) : bx(x, z, A, B, k < .6 ? 3 : 6, k < .3 ? 'shop' : 'house', k < .5 ? 'brick' : 'plaster', old(jit(r, pick(r, k < .5 ? PAL.brick : SOFT), .1), r()), { m: M.House, roof: 'roof_tile', rtint: jit(r, pick(r, TILE), .12), seed, wear: .35 + r() * .3 }, an)); } } }
  prune(0); between(S, (x, z, g) => open2(x, z, g) && roadGap(x, z) > g, o.poly, o.roads.map(l => l.p), 7070); e.pack();
}
/** 院子里、门口的杂物有多密 */
export function lively(ch: number, x: number, z: number): number { const q = quarterAt(x, z, 4); if (!q) return .3; const c = Math.hypot(x - 40, z + 9800); return q.k === 'old' ? clamp(.42 + .7 * (1 - smooth(120, 700, c))) : q.k === 'mid' || q.k === 'south' ? .34 + .1 * mix(0, 1, clamp((ch - 400) / 200)) : q.k === 'farm' ? .55 : q.k === 'villa' ? .16 : .2; }
export type { Layer, Pen };
const G = 48, key = (i: number, j: number) => i * 8192 + j, put = <V>(m: Map<number, V[]>, k: number, v: V) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); }, NONE: [Street, P, P][] = [];
/** 街道按 48 米的格子登记，查某一点附近（路边外 pad 米以内）有哪几段 */
function segsOf(st: Street[], pad: number): (x: number, z: number) => [Street, P, P][] {
  const m = new Map<number, [Street, P, P][]>(); for (const s of st) if (s.cls !== RoadCls.Rail) for (let i = 1; i < s.p.length; i++) { const a = s.p[i - 1], b = s.p[i], g = s.hw + pad; for (let x = Math.floor((Math.min(a[0], b[0]) - g) / G); x <= Math.floor((Math.max(a[0], b[0]) + g) / G); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - g) / G); z <= Math.floor((Math.max(a[1], b[1]) + g) / G); z++) put(m, key(x, z), [s, a, b]); }
  return (x, z) => m.get(key(Math.floor(x / G), Math.floor(z / G))) ?? NONE;
}
/** 收拾路口：差一点没接上的小街接到前面那条路上；两边没有房子的断头截掉；有人家的死胡同留着。stop 是围墙、公园、单独布置的地块，路到那里停下是对的 */
export function mend(e: Era, main: ReadonlySet<Street>, stop: (x: number, z: number) => boolean) {
  const segs = segsOf(e.streets, 2);
  const homes = new Map<number, number[][]>(); const box = { x0: -1e5, z0: -1e5, x1: 1e5, z1: 1e5 }; for (const b of [...e.packed.in(box)].map(b => [b.x, b.z, b.ux, b.uz, b.a, b.b])) { const R = Math.hypot(b[4], b[5]) + 12; for (let x = Math.floor((b[0] - R) / G); x <= Math.floor((b[0] + R) / G); x++) for (let z = Math.floor((b[1] - R) / G); z <= Math.floor((b[1] + R) / G); z++) put(homes, key(x, z), b); }
  const at = (x: number, z: number) => key(Math.floor(x / G), Math.floor(z / G)), meets = (me: Street, /* 从哪条街裁出来的，不算碰到别的街 */ from: Street, x: number, z: number, g: number) => segs(x, z).some(([s, a, b]) => s !== me && s !== from && distLine([a, b], x, z) < s.hw + g), home = (x: number, z: number, g: number) => (homes.get(at(x, z)) ?? []).some(b => { const d = x - b[0], f = z - b[1]; return Math.abs(d * b[2] + f * b[3]) < b[4] + g && Math.abs(-d * b[3] + f * b[2]) < b[5] + g; });
  const out: Street[] = [];
  for (const s0 of e.streets) for (const s of s0.cls === RoadCls.Rail || main.has(s0) ? [s0] : clip(s0.p, (x, z) => home(x, z, s0.hw * .5), 3).map((p, _, a) => a.length < 2 && p.length === s0.p.length ? s0 : { ...s0, p })) { // 小街碰到房子就断开
    if (s.cls === RoadCls.Rail || main.has(s)) { out.push(s); continue; } let p = s.p.slice();
    for (let turn = 0; turn < 2 && p.length > 1; turn++) { p.reverse(); const [x, z] = p[0]; if (meets(s, s0, x, z, .6) || stop(x, z)) continue; // 看 p[0] 这一头
      let k = 1; while (k < p.length - 1 && Math.hypot(p[k][0] - x, p[k][1] - z) < 6) k++; const l = Math.hypot(x - p[k][0], z - p[k][1]) || 1, dx = (x - p[k][0]) / l, dz = (z - p[k][1]) / l; let ext = 0; for (let d = 1.5; d <= (s.hw > 5 ? 60 : 27); d += 1.5) { const X = x + dx * d, Z = z + dz * d; if (home(X, Z, s.hw + .3) || stop(X, Z)) break; if (meets(s, s0, X, Z, -.5)) { ext = d; break; } }
      if (ext) { p.unshift([x + dx * ext, z + dz * ext]); continue; }
      // 往回走到最近的路口；这一截两边没有门就截掉
      let cut = -1, lived = 0; for (let i = 0; i < p.length - 1 && cut < 0; i++) { const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 5)); for (let j = 0; j < n; j++) { const X = a[0] + (b[0] - a[0]) * j / n, Z = a[1] + (b[1] - a[1]) * j / n; if ((i || j) && meets(s, s0, X, Z, 0)) { cut = i; if (lived < 3) { p = [[X, Z], ...p.slice(i + 1)]; } break; } if (home(X, Z, s.hw + 9)) lived++; } }
      if (cut < 0 && (lived < 3 || s.hw < 2)) p = []; else if (lived >= 3) { let i = 0; while (i < p.length - 2 && !home(p[i][0], p[i][1], s.hw + 7)) i++; p = p.slice(i); } /* 死胡同到最后一户门口为止 */ }
    if (p.length > 1 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) > 5) out.push(p.length === s.p.length && p.every((q, i) => q === s.p[i]) ? s : { ...s, p });
  }
  e.streets.length = 0; e.streets.push(...out);
}
