// 曙光城的两条大街：北街（也叫城北商业街）和中央大道。括号里的数字是章号。
// 原文写到的：北街在长久农庄北边（305），旁边是贸易站（301、328），晚上人都往这里来（409），街上有拉面馆、包子铺、饺子馆、川菜馆（306），后来又自发形成第二处集市（453）；
// 海记拉面馆门口排长队，摊位后面三个当地小伙分别扯面、下面、收钱（306），张海守着一口大锅，吃客端着碗坐在桌边（344）；藤藤小屋搬到北街以后门面典雅别致（409）；
// “夜之城”是北街的新地标，参考百货大楼，用了理想城的全息和灯光，前卫的赛博朋克样子（901）；
// 中央大道紧挨着北街，往南一直走到联盟大厦（647），以前的战壕改成了下水道，上面铺砖盖了房子，路面拓宽过，车少，走路和骑车的人把两边挤满（647）。
// 推测的：每家店的宽窄、层数、招牌和卖什么，第二处集市的位置（放在后来盖夜之城的那块地上），夜之城的层数、占地和全息图案，大道哪一章铺到哪里。
import { rng } from '../../../shared/noise.ts';
import { M, type RGB } from '../city.ts';
import { TILE, street, type Era } from '../kit.ts';
import { bench, bikes, cart, goods, trike } from '../life.ts';
import { Site, T, carcass, crane, flag, glow, jig, trees, type Pen } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import { curve, type P } from '../poly.ts';
import { RoadCls } from '../site.ts';
import type { StyName } from '../styles.ts';
import { AMBER, ROSE, TEAL, neon, plate, sign } from './jushi_kit.ts';
import { planter } from './kit.ts';
import { DEP, GF, awning, build, kiosk, lantern, rider, strung, table, who, wok, type Kind, type Shop } from './shopkit.ts';

const PI = Math.PI, E90 = PI / 2;
const CREAM = blend(MC.canvas, MC.ceramic, .4, .98), GOLD = blend(MC.straw, MC.hazard, .28, 1.1), WINE = blend(MC.rust, MC.graphite, .45, .8), GREEN = blend(MC.olive, MC.graphite, .4, .8), NAVY = blend(MC.vaultBlue, MC.graphite, .45, .85), DARK = blend(MC.graphite, MC.asphalt, .4, .8), RED = blend(MC.rust, MC.hazard, .12, .85);
const PAVE = blend(MC.concrete, MC.sand, .3, .98), BRICK = blend(MC.rust, MC.concrete, .5, .92);
const WALL: RGB[] = [blend(MC.canvas, MC.ceramic, .5, .98), blend(MC.rust, MC.canvas, .5, .95), blend(MC.sand, MC.ceramic, .35), blend(MC.vaultBlue, MC.ceramic, .7), blend(MC.olive, MC.ceramic, .55), blend(MC.concrete, MC.ceramic, .35), blend(MC.straw, MC.canvas, .5), blend(MC.rust, MC.ceramic, .3), blend(MC.concrete, MC.graphite, .3)], BR: RGB[] = [blend(MC.rust, MC.concrete, .25, .95), blend(MC.rust, MC.graphite, .25), blend(MC.rust, MC.sand, .4)];
const BOARD: [RGB, RGB][] = [[WINE, CREAM], [NAVY, CREAM], [GREEN, GOLD], [DARK, GOLD], [CREAM, WINE], [RED, CREAM], [blend(MC.soil, MC.graphite, .3), CREAM], [GOLD, DARK], [blend(MC.vaultBlue, MC.ceramic, .25), CREAM]], AWN = [WINE, NAVY, GREEN, blend(MC.hazard, MC.canvas, .3), blend(MC.vaultBlue, MC.ceramic, .3), blend(MC.rust, MC.canvas, .3)];
/** 店名、做什么、竖招牌 */
const SHOPS: [string, Kind, string?][] = [['米油铺', 'grain', '米'], ['水果店', 'fruit'], ['肉铺', 'meat'], ['鱼铺', 'fish', '鲜鱼'.slice(1)], ['布店', 'cloth', '布'], ['五金店', 'iron', '五金'], ['茶馆', 'tea', '茶'], ['书店', 'book', '书'], ['药店', 'drug', '药'], ['修车铺', 'fix', '修车'], ['理发店', 'hair', '理发'], ['杂货铺', 'misc'], ['电器店', 'elec', '电器'], ['服装店', 'glass', '服装'], ['酒馆', 'tea', '酒'], ['木器店', 'misc', '木器'], ['旧货店', 'misc', '旧货'], ['糖果店', 'glass', '糖果'], ['金店', 'glass', '金'], ['旅馆', 'glass', '旅馆'], ['新衣店', 'cloth', '新衣'], ['果品商店', 'fruit'], ['百货店', 'elec', '百货'], ['客店', 'tea', '客'], ['当铺', 'glass', '当']];

/** 一条街：中心线、店面线离中心多远、店铺和后巷占到多远。from 是哪一章铺到这里 */
interface Way { p: P[]; /** 车道半宽 */ hw: number; set: number; back: number; from: number; id: 'north' | 'avenue' }
const cutZ = (l: P[], z0: number, z1: number): P[] => { const o: P[] = [], at = (a: P, b: P, z: number): P => [a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]), z]; for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1]; if (!i && a[1] <= z0) o.push(a); if (b[1] < z0 && a[1] > z0) o.push(at(a, b, z0)); if (b[1] <= z0 && b[1] >= z1) o.push(b); if (b[1] < z1 && a[1] > z1) { o.push(at(a, b, z1)); break; } } return o; };
const LINE: P[] = curve([[60, -8150], [60, -9200], [20, -9800], [60, -10600], [300, -11500], [470, -12200]], 14);
const SET = { north: 15.5, avenue: 19.5 }, WAYS: Way[] = [[-10249, -10588, 286], [-10612, -10884, 286]].map(([a, b, from]) => ({ p: cutZ(LINE, a, b), hw: 6, set: SET.north, back: 34.5, from, id: 'north' as const })).concat([[-9330, -9526, 286], [-9014, -9322, 401], [-8742, -8988, 480]].map(([a, b, from]) => ({ p: cutZ(LINE, a, b), hw: 9, set: SET.avenue, back: 37, from, id: 'avenue' as const })) as never);
const near = (l: P[], x: number, z: number, d: number) => { if (z > l[0][1] + d || z < l[l.length - 1][1] - d) return false; for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1], u = b[0] - a[0], v = b[1] - a[1], q = u * u + v * v, t = ((x - a[0]) * u + (z - a[1]) * v) / q; if (t < -.02 && i || t > 1.02 && i < l.length - 2) continue; if (t < -.6 / Math.sqrt(q) * d * .1 || t > 1 + d * .06 / Math.sqrt(q)) continue; if (Math.abs((x - a[0]) * v - (z - a[1]) * u) / Math.sqrt(q) < d) return true; } return false; };
/** 夜之城的地块；盖楼以前是北街的第二处集市 */
const MALL = { z: -10730, a: 33, d: 54 };
/** 这一点在不在两条大街的铺面范围里（往外扩 g 米） */
export const onStreet = (ch: number, x: number, z: number, g = 0) => WAYS.some(w => ch >= w.from && near(w.p, x, z, w.back + 2.5 + g)) || ch >= 453 && Math.abs(z - MALL.z) < MALL.a + 9 + g && x > 60 && x < 85 + SET.north + MALL.d + 6 + g;

/** 南北大路画成三截：北街那一截车道收窄，没有标线，两边让给行人和摊子 */
export const mainRoad = (hw: number): { p: P[]; hw: number; cls: RoadCls }[] => [{ p: cutZ(LINE, -8150, -10249), hw, cls: RoadCls.New }, { p: cutZ(LINE, -10249, -10884), hw: 6, cls: RoadCls.Lane }, { p: cutZ(LINE, -10884, -12200), hw, cls: RoadCls.New }];
/** 沿中心线量出来的位置：点、朝向、东侧的法线 */
function rail(l: P[]) { const S = [0]; for (let i = 1; i < l.length; i++) S.push(S[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const L = S[S.length - 1]; return { L, at(s: number, off = 0) { let i = 1; while (i < l.length - 1 && S[i] < s) i++; const a = l[i - 1], b = l[i], k = (s - S[i - 1]) / (S[i] - S[i - 1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]); return { x: a[0] + (b[0] - a[0]) * k - Math.sin(w) * off, z: a[1] + (b[1] - a[1]) * k + Math.cos(w) * off, a: w }; }, ofZ(z: number) { let i = 1; while (i < l.length - 1 && l[i][1] > z) i++; return S[i - 1] + (S[i] - S[i - 1]) * (z - l[i - 1][1]) / (l[i][1] - l[i - 1][1]); } }; }

/** 指定的几家：在哪一侧、沿街位置（z）、半宽。w 只占地、不排店 */
interface Spot { e: 1 | -1; z: number; a: number; o?: Partial<Shop>; own?: (p: Pen) => void; seen?: (p: Pen) => void; hold?: boolean; /** 在中央大道上，不在北街 */ av?: boolean }
function spots(ch: number): Spot[] {
  const q: Spot[] = [
    { e: 1, z: -10470, a: 6.6, o: { name: '海记拉面馆', kind: 'noodle', n: 2, d: 15, c: WALL[0], mat: 'plaster', sty: 'house', board: RED, ink: CREAM, top: 1, awn: undefined, blade: '面' }, own: noodle, seen: ramenYard },
    { e: 1, z: -10458.6, a: 4.6, o: { name: '包子铺', kind: 'bun', n: 2, d: 13, c: BR[2], mat: 'brick', sty: 'house', board: GOLD, ink: DARK, top: 1, blade: undefined, awn: GOLD }, own: buns },
    { e: 1, z: -10482.4, a: 5.6, o: { name: '饺子馆', kind: 'dumpling', n: 3, d: 14, c: WALL[4], mat: 'plaster', sty: 'flatBay', board: GREEN, ink: CREAM, top: 0, blade: '饺子', awn: undefined }, own: dumpling },
    { e: 1, z: -10496.4, a: 8, o: { name: '川菜馆', kind: 'chuan', n: 3, d: 15.5, c: blend(MC.rust, MC.canvas, .35), mat: 'plaster', sty: 'hotel', board: DARK, ink: GOLD, top: 1, awn: undefined, blade: undefined }, own: chuan } ];
  if (ch >= 409) q.push({ e: -1, z: -10550, a: 6.4, o: { name: '藤藤小屋', kind: 'tailor', n: 3, d: 14, c: blend(MC.canvas, MC.ceramic, .7, 1), mat: 'plaster', sty: 'hotel', board: blend(MC.olive, MC.vaultBlue, .35, .62), ink: GOLD, top: 2, awn: undefined, blade: undefined }, own: tailor });
  if (ch >= 453) q.push({ e: 1, z: MALL.z, a: MALL.a + 3, hold: true });
  if (ch >= 500) q.push({ e: -1, z: -10700, a: 13, hold: true }); // 凯旋广场的口子（527：紧挨着北街）
  if (ch >= 600) q.push({ e: -1, z: -10330, a: 9.2, o: { name: '联盟邮局', kind: 'tailor', n: 3, d: 15, c: blend(MC.canvas, MC.ceramic, .45, 1), mat: 'plaster', sty: 'office', board: blend(MC.olive, MC.vaultBlue, .3, .8), ink: CREAM, top: 0, awn: undefined, blade: undefined }, own: post }, { e: -1, z: -8830, a: 47, hold: true, av: true });
  return q;
}

export function streets(ch: number, S: Site, e: Era, clear: (x: number, z: number) => boolean) {
  const grown = ch >= 913 ? 1.7 : ch >= 618 ? 1 : ch >= 401 ? .4 : 0, busy = ch >= 618 ? 1 : ch >= 409 ? .85 : ch >= 300 ? .6 : .35, own = spots(ch);
  for (const [wi, w] of WAYS.entries()) { if (ch < w.from) continue; const l = rail(w.p), north = w.id === 'north', r = rng(3051 + wi * 77);
    // 铺地：北街是水泥板，大道两边铺砖（647）；每六十米一块，免得一块地太长
    for (let s = 0; s < l.L; s += 60) for (const d of [-1, 1]) { const s1 = Math.min(l.L, s + 60), n = 5, rib = (a: number, b: number): P[] => [...Array.from({ length: n + 1 }, (_, i) => { const q = l.at(s + (s1 - s) * i / n, d * a); return [q.x, q.z] as P; }), ...Array.from({ length: n + 1 }, (_, i) => { const q = l.at(s1 - (s1 - s) * i / n, d * b); return [q.x, q.z] as P; })], q = l.at(s); S.area(rib(w.hw, w.set + 1), north ? PAVE : BRICK, 1, { u: [Math.cos(q.a), Math.sin(q.a)], s: north ? 1.4 : .7, c: north ? jig(PAVE, .9) : jig(BRICK, .84) }); if (!own.some(h => h.hold && h.e === d && north === !h.av && Math.abs(l.ofZ(h.z) - (s + s1) / 2) < h.a + 26)) S.area(rib(w.set + 6, w.back + 2.6), blend(MC.concrete, MC.soil, .4, .85), .85); if (!north) S.area(rib(12.4, 13.2), blend(MC.concrete, MC.graphite, .35), 1); }
    for (const d of [-1, 1]) for (let s = 6; s < l.L - 3; s += 12) { const q = l.at(s, d * (w.hw + .15)); if (clear(q.x, q.z)) S.put(q.x, q.z, q.a, 7, 2, p => { const m = p.f(); m.mat('plain', 'concrete', blend(MC.concrete, MC.ceramic, .3), { wear: .3 }); m.bar([-6, p.h(-6, 0) + .06, 0], [6, p.h(6, 0) + .06, 0], .24, .3); }); }
    // 后巷和通到后巷的窄弄堂：小街到这里接上，不留断头
    for (const d of [-1, 1]) { const gaps = own.filter(q => q.hold && q.e === d && north === !q.av).map(q => [l.ofZ(q.z) - q.a - 1, l.ofZ(q.z) + q.a + 1]).filter(q => q[1] > 0 && q[0] < l.L).sort((a, b) => a[0] - b[0]); let s0 = 0; for (const [a, b] of [...gaps, [l.L, l.L]]) { const n = Math.ceil((a - s0) / 20); if (a - s0 > 8) e.streets.push(street(Array.from({ length: n + 1 }, (_, i) => { const q = l.at(s0 + (a - s0) * i / n, d * w.back); return [q.x, q.z] as P; }), 1.9, RoadCls.Lane, { lamps: false })); s0 = b; } }
    for (const d of [-1, 1] as const) {
      const fixed = own.filter(q => q.e === d && north === !q.av && q.z <= w.p[0][1] && q.z >= w.p[w.p.length - 1][1]).map(q => ({ ...q, s: l.ofZ(q.z) })).sort((a, b) => a.s - b.s), lane = (s: number) => { const a = l.at(s, d * (w.hw - .4)), b = l.at(s, d * w.back); e.streets.push(street([[a.x, a.z], [b.x, b.z]], 1.5, RoadCls.Lane, { lamps: false })); };
      let k = 0; const put = (s: number, a: number, f?: Spot) => { const q = l.at(s, d * w.set), id = 3000 + wi * 400 + (d > 0 ? 200 : 0) + Math.round(s); if (f?.hold) return; const o = shopOf(id, a, k++, grown, north); Object.assign(o, f?.o); if (f?.o?.name && f.o.awn === undefined) o.awn = undefined; if (f?.o?.name && f.o.blade === undefined) o.blade = undefined;
        if ([[-1, .5], [1, .5], [0, .5], [-1, -o.d], [1, -o.d], [0, -o.d]].some(([i, t]) => { const g = l.at(s + i * a, d * (w.set - t)); return !clear(g.x, g.z); })) return; const lit = f || (id * 7 % 10) < 4 + busy * 6 ? .75 : 0; build(S, q.x, q.z, q.a + (d > 0 ? PI : 0), o, lit, f?.own, f?.seen); };
      const fillIn = (s0: number, s1: number) => { let s = s0; while (s1 - s > 5) { const n = 4 + Math.floor(r() * 4), ws: number[] = []; let sum = 0; const room = s1 - s; while (ws.length < n && sum < room - 6) { const v = (north ? 3 : 3.6) + r() * r() * (north ? 4.2 : 5.4); ws.push(v); sum += v * 2 + .1; } if (!ws.length) { ws.push(room / 2 - .1); sum = room; } const last = room - sum < 14, f = last || sum > room ? room / sum : 1; for (const v of ws) { const a = v * f; put(s + a, a - .04); s += a * 2 + .1 * f; } if (last) break; lane(s + 1.9); s += 3.8; } };
      let s = 0; for (const f of fixed) { fillIn(s, f.s - f.a - .1); put(f.s, f.a, f); s = f.s + f.a + .1; } fillIn(s, l.L);
    }
    crowd(S, l, w, ch, busy, r, clear, own);
  }
  mall(ch, S);
}
/** 随手排的一家店 */
function shopOf(id: number, a: number, k: number, grown: number, north: boolean): Shop {
  const r = rng(id * 13 + 7), [name, kind, blade] = SHOPS[(k * 7 + id % 5) % SHOPS.length], bk = r() < .3, n = Math.max(1, Math.round((north ? 1.7 : 2.1) + grown * (.8 + r()) + r() * 1.5 - .5)), [board, ink] = BOARD[Math.floor(r() * BOARD.length)], tile = n <= 3 && r() < .42, sty: StyName = n > 4 ? (['flatBay', 'panel', 'balc'] as const)[Math.floor(r() * 3)] : (['house', 'house', 'flatBay', 'panel', 'hotel'] as const)[Math.floor(r() * 5)]
  return { a, d: 11 + r() * 4, n, kind: a < 3.4 && kind === 'glass' ? 'misc' : kind, name: a < 3.3 && name.length > 3 ? '杂货铺' : name, c: jig(bk ? BR[Math.floor(r() * 3)] : WALL[Math.floor(r() * WALL.length)], .92 + r() * .14), mat: bk ? 'brick' : 'plaster', sty, board, ink, top: tile ? 1 : [0, 2, 3, 0][Math.floor(r() * 4)], seed: id & 4095, awn: r() < .45 ? AWN[Math.floor(r() * AWN.length)] : undefined, blade: blade && r() < .6 ? blade : undefined };
}
/** 街上：横过街的灯笼、路边的摊子、停着的自行车、走路和骑车的人 */
function crowd(S: Site, l: ReturnType<typeof rail>, w: Way, ch: number, busy: number, r: () => number, clear: (x: number, z: number) => boolean, own: Spot[]) {
  const north = w.id === 'north', put = (s: number, off: number, da: number, R: number, min: number, f: (p: Pen) => void) => { if (s < 1 || s > l.L - 1) return; const q = l.at(s, off); if (clear(q.x, q.z)) S.put(q.x, q.z, q.a + da, R, min, f); };
  if (north) for (let s = 12, i = 0; s < l.L - 6; s += 25, i++) put(s, 0, E90, 14, 1, p => strung(p, 21, i + 5, busy * .24));
  const quiet = (s: number, d: number) => { const z = l.at(s).z; return own.some(q => q.e === d && north === !q.av && Math.abs(q.z - z) < q.a + (q.o?.kind === 'noodle' ? 5 : 1)); };
  for (const d of [-1, 1]) for (let s = 5 + (d > 0 ? 4 : 0), i = 0; s < l.L - 4; s += north ? 6.5 : 9, i++) { const k = r(), y = r(), id = i * 7 + (d > 0 ? 3 : 0) + w.from; if (quiet(s, d)) continue; const off = d * (north ? 8 : 11), face = d > 0 ? PI : 0, dense = ch >= 453 ? .62 : busy * .5; // 摊子背朝马路，朝店面这边的行人
    if (k < dense * (north ? 1 : .45)) put(s, off, face, 3, 1, p => kiosk(p, 1.25 + y * .6, id, y < .8 ? .55 : 0));
    else if (k < .74) put(s, off, 0, 3, 3, p => bikes(p, 3 + (id & 3), id)); else if (k < .82) put(s, off, y < .5 ? .1 : PI, 3, 2, p => y < .5 ? trike(p, id) : cart(p, id)); else if (k < .9) put(s, off, face, 3, 2, p => goods(p, 2.4, id)); else if (north) put(s, off, d > 0 ? PI : 0, 3, 2, p => bench(p, id)); }
  if (!north) for (const d of [-1, 1]) for (let s = 8, i = 0; s < l.L - 6; s += 18, i++) { const q = l.at(s, d * 15.6); if (!clear(q.x, q.z)) continue; trees(S, [[q.x, q.z, 6 + r() * 2.6]], i + 40); put(s, d * 15.6, 0, 2, 2, p => { const m = p.f(); m.mat('metal', 'rust', T.iron, { wear: .4 }); for (const e of [-1, 1]) { m.box(e * .75, 0, 0, .05, .12, .8); m.box(0, 0, e * .75, .8, .12, .05); } }); if (i % 2) put(s + 9, d * 15.6, 0, 3, 2, p => i % 4 === 1 ? planter(p, i) : bench(p, i));
    put(s + 5, d * 12.8, 0, 2, 3, p => { const m = p.f(); m.mat('metal', 'rust', T.iron, { wear: .5 }); m.box(0, -.1, 0, .5, .035, .34); m.mat('plain', 'concrete', T.dark); for (let j = 0; j < 6; j++) m.box(-.38 + j * .15, .03, 0, .035, .042, .27); }); } // 老战壕改的下水道，盖着石板，隔一段一个铁箅子
  // 人：一小群一小群地登记；北街两边人行道最挤，路中间也有人走
  const per = (north ? 4.6 : 8.4) * busy; for (let s = 6, i = 0; s < l.L - 3; s += 11, i++) for (const d of [-1, 1]) { const at: number[] = [], n = Math.round(per * (.6 + r() * .8)); for (let j = 0; j < n; j++) { const v = (r() - .5) * 11, o = r() < .82 ? (north ? 9.8 + r() * 5 : r() < .5 ? 9.8 + r() * 2.4 : 16.2 + r() * 2.8) : north ? r() * 6.4 : 3 + r() * 5.4, t = r(), go = t < .7, a = go ? (r() < .5 ? 0 : PI) + (r() - .5) * .5 : r() * 6.28; if (at.some((_, q) => q % 4 === 0 && Math.hypot(at[q] - v, at[q + 1] - o) < .7)) continue; at.push(v, o, a, Math.floor(r() * 9999)); if (t > .86) at.push(v + Math.cos(a) * .9, o + Math.sin(a) * .9, a + PI, Math.floor(r() * 9999)); }
    put(s, 0, 0, 14.5, 2, p => { for (let j = 0; j < at.length; j += 4) { if (p.m.far && j % 8) continue; who(p, at[j], d * at[j + 1], d > 0 ? at[j + 2] : -at[j + 2], at[j + 3], { step: at[j + 3] % 10 < 7 ? .22 + at[j + 3] % 7 * .02 : .06 }); } }); }
  for (let s = 9, i = 0; s < l.L - 4; s += north ? 21 : 7, i++) for (const d of [-1, 1]) if (r() < busy) { const o = d * (north ? 2.4 + r() * 2.4 : 5.2 + r() * 3.2), id = Math.floor(r() * 9999); put(s + r() * 8, o, d > 0 ? 0 : PI, 3, 2, p => rider(p, id)); }
}

// ── 指定的几家 ──
/** 海记拉面馆：台子就摆在门口，后面三个小伙扯面、下面、收钱；大锅旁边还守着一个人（306、344） */
function noodle(p: Pen) {
  const m = p.f(), near = p.lod > 2; m.mat('plain', 'bark', blend(MC.soil, MC.canvas, .3, .9), { wear: .3 }); m.box(-1.6, .12, -.5, 4.6, .98, .36); m.mat('plain', 'plaster', CREAM, { wear: .15 }); m.box(-1.6, .98, -.5, 4.7, 1.05, .44, { bottom: true }); wok(p.at(0, 0, 0, true, .12), 4.4, -.9, .82);
  if (near) { const k = p.f(); k.mat('plain', 'plaster', blend(MC.canvas, MC.ceramic, .7), { wear: 0 }); for (let i = 0; i < 9; i++) k.limb([[-4.6 + i * .03, 1.42, -1], [-4.2 + i * .02, 1.12 + i * .012, -.9], [-3.7, 1.42, -1]], [.012, .012, .012], 3); for (let i = 0; i < 6; i++) k.tube(-2.8 + i * .27, 1.05, -.5, .08, 1.12 + i % 2 * .1, .12, 8); k.mat('plain', 'bark', T.plank); k.box(.6, 1.05, -.5, .3, 1.2, .2); k.mat('metal', 'rust', GOLD); for (let i = 0; i < 5; i++) k.tube(.45 + i % 3 * .13, 1.2, -.55 + (i >> 1) * .1, .04, 1.23, .04, 7); k.mat('plain', 'plaster', DARK); k.box(-3, 1.6, -DEP + .1, 1.4, 2.7, .03); k.mat('plain', 'plaster', CREAM); for (let i = 0; i < 4; i++) k.box(-3 - .2, 1.78 + i * .22, -DEP + .14, .9 - i % 2 * .3, 1.84 + i * .22, .01); }
  who(p, -4.1, -1.35, E90, 21, { hat: true, coat: CREAM, step: .05 }, near, .12); who(p, -1.6, -1.35, E90, 22, { hat: true, coat: CREAM, step: .05 }, near, .12); who(p, .7, -1.35, E90, 23, { hat: false, coat: NAVY, step: .05 }, near, .12); who(p, 4.2, -2.1, E90, 24, { hat: true, coat: CREAM, step: .05 }, near, .12);
  for (const s of [-5.4, -1.8, 1.8, 5.4]) lantern(p, s, GF - .4, .75, .27, .3);
}
/** 门前：一条长队顺着人行道拐过去，另一边是几张坐满人的桌子 */
function ramenYard(p: Pen) {
  for (let i = 0; i < 17; i++) { const s = i < 5 ? .7 : .7 + (i - 4) * .62, t = i < 5 ? .7 + i * .66 : 3.3 + Math.sin(i * 1.3) * .12; if (s > 9.5) break; who(p, s, t, i < 5 ? -E90 : PI, 60 + i, { step: .06 }); } for (const [i, [s, t]] of [[-5.2, 1.5], [-2.6, 1.4], [-4.4, 3.8], [-1.6, 3.7]].entries()) table(p, s, t, 80 + i, 4 - i % 2);
}
/** 包子铺：门口摞着蒸笼，冒着白汽 */
function buns(p: Pen) {
  const m = p.f(), n = p.lod > 2 ? 12 : 6; m.mat('plain', 'bark', blend(MC.soil, MC.canvas, .3, .9), { wear: .3 }); m.box(.6, .12, -.3, 3.1, .9, .4); for (const [s, k] of [[-1.8, 5], [-.9, 6], [0, 4], [1, 5]]) for (let i = 0; i < k; i++) { if (p.lod < 3 && i) { if (i === 1) { m.mat('plain', 'bark', blend(MC.straw, MC.canvas, .5)); m.tube(s, .9, -.3, .38, .9 + k * .2, .38, n); } continue; } if (p.lod < 3) continue; m.mat('plain', 'bark', blend(MC.straw, MC.canvas, .5, .9 + i % 2 * .12), { seed: i, wear: .2 }); m.tube(s, .9 + i * .2, -.3, .38, 1.08 + i * .2, .38, n, i === k - 1); }
  if (p.lod > 2) { m.mat('plain', 'plaster', T.white, { wear: 0 }); for (let i = 0; i < 8; i++) { const a = i * .785; m.tube(1 + Math.cos(a) * .2, 1.9, -.3 + Math.sin(a) * .2, .08, 1.98, .03, 6); } for (let i = 0; i < 5; i++) m.limb([[-.9 + i * .05, 2.2 + i * .25, -.3], [-.8 + i * .09, 2.45 + i * .25, -.25]], [.12 + i * .03, .05], 5); m.box(2.6, .9, -.3, .5, .98, .3); for (let i = 0; i < 10; i++) m.tube(2.25 + i % 5 * .18, .98, -.42 + (i >> 2) * .14, .075, 1.06, .03, 6); }
  who(p, -.5, -1.3, E90, 31, { hat: true, coat: CREAM, step: .05 }, false, .12); who(p, 2.3, -1.3, E90, 32, { coat: CREAM, step: .05 }, false, .12); for (let i = 0; i < 4; i++) who(p, .3 + i * .1, .7 + i * .7, -E90, 33 + i, { step: .06 }); lantern(p, -3.6, GF - .45, .4, .24, .28); lantern(p, 3.6, GF - .45, .4, .24, .28);
}
/** 饺子馆：窗口里有人擀皮包饺子，里外摆着桌子 */
function dumpling(p: Pen) {
  const m = p.f(); m.mat('plain', 'bark', blend(MC.soil, MC.canvas, .4, .95), { wear: .3 }); m.box(-2.7, .12, -.6, 2.3, .95, .45); if (p.lod > 2) { m.mat('plain', 'plaster', T.white, { wear: .1 }); m.box(-2.7, .95, -.6, 2.2, .97, .42); for (let i = 0; i < 26; i++) m.tube(-4.5 + i % 9 * .21, .97, -.42 - Math.floor(i / 9) * .17, .07, 1.04, .02, 5); m.mat('plain', 'bark', T.plank); m.limb([[-1.7, 1, -.75], [-1.1, 1, -.6]], [.035, .035], 6, true); }
  who(p, -3.6, -1.5, E90, 41, { hat: true, coat: CREAM, step: .05 }, false, .12); who(p, -1.8, -1.5, E90, 42, { coat: CREAM, step: .05 }, false, .12); wok(p.at(0, 0, 0, true, .12), 4.2, -2, .5); who(p, 3.1, -2.2, 0, 43, { coat: CREAM, step: .05 }, false, .12); table(p, 1.4, -.9, 44, 3); table(p, -3.4, 2.2, 45, 4); table(p, 0, 2.4, 46, 3); table(p, 3.4, 2, 47, 4);
}
/** 川菜馆：红柱子、一层瓦檐、挂着红灯笼和一串串干辣椒，楼上也有座 */
function chuan(p: Pen) {
  const m = p.f(), n = p.lod > 2 ? 12 : 6; m.mat('plain', 'plaster', RED, { wear: .15 }); for (const s of [-7.6, -2.6, 2.6, 7.6]) { m.tube(s, 0, .9, .26, 5.1, .24, n, false); m.box(s, -.3, .9, .36, .3, .36); } m.box(0, 4.75, .9, 7.9, 5.1, .16, { bottom: true });
  m.mat('plain', 'roof_tile', TILE[1 % TILE.length], { wear: .2 }); m.quad([[-8.4, 5.05, 2], [8.4, 5.05, 2], [8, 6.1, .02], [-8, 6.1, .02]], [0, .88, .47], [[0, 0], [16.8, 0], [16.4, 2.2], [.4, 2.2]]); m.mat('plain', 'bark', blend(MC.soil, MC.rust, .4, .7)); m.quad([[-8.4, 5, 2], [8.4, 5, 2], [8, 6, .02], [-8, 6, .02]], [0, -.88, -.47], [[0, 0], [16, 0], [16, 2], [0, 2]], .6); for (const e of [-1, 1]) m.bar([e * 8.1, 6.05, 0], [e * 8.8, 5.45, 2.2], .16);
  m.mat('plain', 'bark', RED, { wear: .2 }); for (const s of [-5, 5]) { m.box(s, .12, -.5, 2.2, .95, .06); } if (p.lod > 2) { m.mat('plain', 'plaster', blend(MC.rust, MC.hazard, .1, .8)); for (let i = 0; i < 10; i++) { const s = -6.9 + i * 1.53; if (Math.abs(s) < 2.9) continue; m.limb([[s, 4.7, .9], [s, 4.2, .9], [s, 3.7, .9]], [.05, .12, .04], 5); } }
  for (const s of [-6.2, -4, 4, 6.2]) lantern(p, s, 4.7, 1.55, .3, .3); table(p, -5, -1.7, 51, 4); table(p, 5, -1.7, 52, 4); table(p, 0, -2.2, 53, 3); table(p, -5, 2.9, 54, 4); table(p, 5, 3, 55, 3); who(p, -1.2, .6, 0, 56, { coat: RED, step: .2 }); who(p, 1.4, 1.4, PI, 57, { step: .2 }); who(p, 1.4, 2.2, PI, 58, { step: .2 });
}
/** 藤藤小屋：浅色墙、墨绿木框的拱窗，橱窗里立着穿皮衣的人台、挂着靴子和枪套，门边爬着藤（409；卖什么依据 104） */
function tailor(p: Pen) {
  const m = p.f(), near = p.lod > 2, G = blend(MC.olive, MC.vaultBlue, .35, .62), W = blend(MC.canvas, MC.ceramic, .75), brass = blend(MC.hazard, MC.straw, .5, .85); m.mat('plain', 'plaster', W, { wear: .05 }); m.box(0, .12, -.16, 6.2, .55, .16); for (const s of [-6, -1.5, 1.5, 6]) m.box(s, .12, -.1, .24, GF - .3, .2);
  for (const e of [-1, 1]) { const c = e * 3.75; m.mat('plain', 'bark', G, { wear: .1 }); for (const u of [-1.95, 1.95]) m.box(c + u, .55, -.12, .07, 2.9, .07); m.box(c, .55, -.12, 2, .64, .1); const N = near ? 10 : 5; for (let i = 0; i < N; i++) { const a = i / N * PI, b = (i + 1) / N * PI; m.bar([c + Math.cos(a) * 1.95, 2.9 + Math.sin(a) * .55, -.12], [c + Math.cos(b) * 1.95, 2.9 + Math.sin(b) * .55, -.12], .12); } if (near) for (const u of [-.65, .65]) m.bar([c + u, .6, -.12], [c + u, 3.4, -.12], .04);
    // 人台：皮外套、长裙、披风，旁边一排靴子和枪套
    for (const [i, u] of [-1.25, 0, 1.25].entries()) { const cs = [blend(MC.soil, MC.rust, .4, .8), blend(MC.rust, MC.graphite, .3), blend(MC.canvas, MC.ceramic, .3), blend(MC.vaultBlue, MC.graphite, .3), blend(MC.olive, MC.canvas, .3), blend(MC.soil, MC.graphite, .3)][i + (e > 0 ? 3 : 0)], s = c + u, y = .62; m.mat('metal', 'rust', brass, { wear: .1 }); m.tube(s, y, -.95, .16, y + .04, .16, 8); m.bar([s, y, -.95], [s, y + .75, -.95], .04); m.mat('plain', 'plaster', cs, { seed: i, wear: .1 }); m.limb([[s, y + .4, -.95], [s, y + .85, -.95], [s, y + 1.1, -.95], [s, y + 1.45, -.95], [s, y + 1.58, -.95]], i === 1 ? [.34, .18, .15, .19, .06] : [.2, .18, .16, .2, .07], near ? 10 : 5, true); if (near && i !== 1) { for (const f of [-1, 1]) m.limb([[s + f * .19, y + 1.4, -.95], [s + f * .25, y + 1.05, -.93], [s + f * .22, y + .78, -.88]], [.065, .055, .045], 6, true); m.mat('plain', 'bark', T.dark); m.box(s, y + 1.02, -.95, .19, y + 1.08, .17); } }
    if (near) for (let i = 0; i < 4; i++) { const s = c - 1.55 + i * 1.03; m.mat('plain', 'bark', blend(MC.soil, MC.rust, .3, .6 + i % 2 * .3), { wear: .2 }); m.limb([[s, .66, -.45], [s, .95, -.45]], [.06, .07], 6, true); m.box(s, .64, -.38, .05, .72, .12); } }
  // 双开门、铜把手、门楣上的灯
  m.mat('plain', 'bark', G, { wear: .1 }); for (const e of [-1, 1]) { m.box(e * .62, .14, -.3 - .4, .06, 2.5, .5); } m.box(0, 2.6, -.2, 1.3, 2.75, .1, { bottom: true }); if (near) { m.mat('metal', 'rust', brass, { wear: 0 }); for (const e of [-1, 1]) { m.bar([e * 1.62, 3.25, .1], [e * 1.62, 3.4, .5], .04); m.tube(e * 1.62, 2.95, .5, .1, 3.2, .05, 7); } } for (const e of [-1, 1]) glow(p.f(), e * 1.62, 2.92, .5, .07, .1, .07, .6); who(p, .1, -2.3, E90, 61, { coat: G, step: .05 }, false, .12); who(p, 2.2, 1.6, -E90, 62, { step: .06 }); who(p, 3.1, 1.5, -E90, 63, { step: .06 }); who(p, 0, 1.2, -E90, 64, { step: .2 });
  // 花箱和藤：顺着右边的墙爬到二楼
  const q = p.f(); q.mat('plain', 'bark', G); for (const e of [-1, 1]) q.box(e * 6, 0, .55, .42, .5, .3); q.mat('plain', 'grass', T.grass, { wear: 0 }); for (const e of [-1, 1]) q.box(e * 6, .5, .55, .36, .85, .24); if (p.lod > 1 && p.lf) { const L = p.lf; L.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a)); L.mat('leaf', 'foliage', blend(MC.olive, MC.straw, .25, 1), { wear: 0 }); const r = rng(409); for (let i = 0; i < (near ? 90 : 26); i++) { const v = r(), h = .8 + v * 8.6, s = 5.9 - v * v * 4.4 * r() + (r() - .5) * .9, k = near ? .3 + r() * .2 : .55; L.quad([[s - k, h - k, .1 + r() * .16], [s + k, h - k, .12 + r() * .16], [s + k, h + k, .2], [s - k, h + k, .2]], [0, .3, .95], [[0, 0], [1, 0], [1, 1], [0, 1]]); } } q.mat('plain', 'bark', T.log); q.limb([[5.9, .7, .6], [5.8, 3, .12], [5.2, 5.5, .14], [4.1, 8.2, .12]], [.05, .045, .035, .02], 5);
  // 二楼小阳台：铁花栏杆
  q.mat('plain', 'plaster', W); q.box(0, GF + 1.2, .55, 1.9, GF + 1.36, .6, { bottom: true }); q.mat('metal', 'rust', T.dark, { wear: 0 }); q.bar([-1.85, GF + 2.3, 1.1], [1.85, GF + 2.3, 1.1], .05); if (near) for (let i = 0; i <= 12; i++) q.bar([-1.85 + i * .308, GF + 1.36, 1.1], [-1.85 + i * .308, GF + 2.3, 1.1], .025); awning(p, 1.9, GF + 4, 1.1, G, 5);
}

/** 邮局：柜台后面坐着营业员，最里头一间是电报机；门口立着邮筒和电话亭（770；邮筒和电话亭是推测） */
function post(p: Pen) {
  const m = p.f(), near = p.lod > 2, G = blend(MC.olive, MC.vaultBlue, .3, .8), W = blend(MC.canvas, MC.ceramic, .6); m.mat('plain', 'plaster', W, { wear: .05 }); for (const s of [-8.8, -5.4, -1.8, 1.8, 5.4, 8.8]) m.box(s, .12, 0, .32, GF - .3, .34); m.mat('plain', 'bark', G, { wear: .1 }); for (const s of [-7.1, -3.6, 3.6, 7.1]) { m.box(s, .12, -.1, 1.45, .7, .08); for (const u of [-1.4, 0, 1.4]) m.box(s + u, .7, -.1, .05, 3.5, .05); m.box(s, 2.7, -.1, 1.4, 2.78, .05); }
  m.mat('plain', 'bark', blend(MC.soil, MC.canvas, .3, .9), { wear: .2 }); m.box(-3.4, .12, -2, 4.6, 1.15, .3); for (const [i, s] of [-6.6, -4.2, -1.8].entries()) { who(p, s, -2.65, E90, 71 + i, { coat: G, step: .05 }, false, .12); if (near) { m.mat('metal', 'rust', T.steel); for (let j = 0; j < 5; j++) m.bar([s - .8 + j * .4, 1.15, -2], [s - .8 + j * .4, 1.9, -2], .025); } who(p, s + .2, -1.1, -E90, 74 + i, { step: .06 }, false, .12); }
  if (near) { m.mat('plain', 'plaster', T.dark); m.box(5.6, .95, -2.2, .8, 1.35, .4); m.mat('plain', 'bark', T.plank); m.box(5.6, .12, -2.2, 1.3, .95, .55); m.mat('plain', 'plaster', T.white); m.box(5.6, 1.35, -2.1, .2, 1.4, .3); } who(p, 5.6, -2.7, E90, 78, { sit: .5, coat: G }, false, .12);
  // 门口：两只绿邮筒、两间电话亭、排队的人；楼顶一根电报天线
  for (const s of [-8.2, -7.2]) { m.mat('plain', 'plaster', G, { wear: .1 }); p.f(); m.tube(s, -.1, 1.3, .3, 1.35, .3, near ? 12 : 6); m.tube(s, 1.35, 1.3, .36, 1.5, .2, near ? 12 : 6); m.mat('plain', 'plaster', T.dark); m.box(s, 1.08, 1.6, .16, 1.13, .02); } for (const s of [6.4, 8]) { const q = p.f(); q.mat('plain', 'plaster', G, { wear: .1 }); for (const a of [-.45, .45]) for (const b of [-.45, .45]) q.box(s + a, 0, 1.4 + b, .05, 2.3, .05); q.box(s, 2.25, 1.4, .55, 2.5, .55, { bottom: true }); q.mat('plain', 'concrete', T.glass); q.box(s, .5, .95, .42, 2.2, .02); q.mat('plain', 'plaster', T.dark); q.box(s, 1.1, 1.05, .16, 1.6, .08); }
  for (let i = 0; i < 6; i++) who(p, .2 + i * .15, .9 + i * .68, -E90, 81 + i, { step: .06 }); const h = GF + .35 + 6.2, t = p.f(); t.mat('metal', 'rust', T.iron); t.bar([5, h, -3], [5, h + 11, -3], .12); for (const y of [4, 7, 10]) t.bar([3.6, h + y, -3], [6.4, h + y, -3], .05); for (const [a, b] of [[1.6, -1], [8, -1], [5, -8]]) t.bar([5, h + 8, -3], [a, h, b], .03); m.mat('plain', 'plaster', W); p.f(); m.box(0, h - .3, .05, 2.2, h + 2.2, .22); m.mat('plain', 'plaster', T.white, { wear: 0 }); m.limb([[0, h + 1, .2], [0, h + 1, .34]], [.8, .8], near ? 20 : 8, true); m.mat('plain', 'plaster', T.dark); m.bar([0, h + 1, .37], [0, h + 1.55, .37], .07); m.bar([0, h + 1, .37], [.4, h + .85, .37], .07);
}

/** 第二处集市（453 起）→ 工地 → 夜之城（895 起，901） */
function mall(ch: number, S: Site) {
  if (ch < 453) return; const w = WAYS[1], l = rail(w.p), q = l.at(l.ofZ(MALL.z), w.set), da = q.a + PI, C = Math.cos(da), D = Math.sin(da), at = (s: number, t: number): P => [q.x + C * s - D * t, q.z + D * s + C * t], { a, d } = MALL;
  S.area([at(-a - 2, 1), at(a + 2, 1), at(a + 2, -d - 2), at(-a - 2, -d - 2)], ch < 880 ? blend(MC.concrete, MC.soil, .3, .92) : PAVE, 1); const put = (s: number, t: number, w2: number, R: number, min: number, f: (p: Pen) => void) => S.put(...at(s, t), da + w2, R, min, f);
  if (ch < 870) { const r = rng(453); for (let j = 0; j < 5; j++) for (let i = 0; i < 13; i++) { const s = -a + 2.6 + i * 4.9 + (r() - .5), t = -5 - j * 9.6, k = r(); if (k < .1) continue; put(s, t - 2, PI, 3, 1, p => kiosk(p, 1.5 + k * .5, j * 20 + i, k < .7 ? .5 : 0)); put(s + 1, t - 5.6, 0, 3, 1, p => k < .8 ? kiosk(p, 1.4 + k * .4, j * 20 + i + 7, k > .4 ? .5 : 0) : goods(p, 2.6, i)); }
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const s = -a + 6 + i * 11.4, t = -2.4 - j * 9.6 + (j ? 1.4 : 0), list = Array.from({ length: 5 }, () => [(r() - .5) * 10, (r() - .5) * 2, r() < .7 ? (r() < .5 ? 0 : PI) : r() * 6.28, Math.floor(r() * 9999)]); put(s, t, 0, 12, 2, p => { for (const [u, v, b, n] of list) if (!p.m.far || n % 2) who(p, u, v, b, n, { step: n % 3 ? .24 : .06 }); }); } for (const s of [-22, 0, 22]) for (const t of [-14, -34]) put(s, t, E90, 14, 1, p => strung(p, 18, 9, .24)); return; }
  if (ch < 895) { put(0, -d / 2 - 2, 0, 45, 0, p => carcass(p, { nx: 7, nz: 5, fl: Math.min(9, 2 + Math.floor((ch - 870) / 3)), seed: 9, scaf: true })); put(-a + 4, -6, 0, 40, 0, p => crane(p, 48, 38, 2.2, 5)); return; }
  city(S, at, da);
}
const HOLO: RGB = [.45, .9, 1], VIOLET: RGB = [.72, .4, 1];
/** 夜之城：几个错开的黑色大盒子叠成的百货楼，棱上走灯管，正面一整块屏幕，楼顶一尾全息的鲸鱼绕着环转 */
function city(S: Site, at: (s: number, t: number) => P, da: number) {
  const { a, d } = MALL, SH = blend(MC.graphite, MC.vaultBlue, .4, 1), GL = blend(MC.vaultBlue, MC.alloy, .55, .8), box = (s: number, t: number, w: number, b: number, h: number, y: number, sty: StyName, c: RGB) => { const q = at(s, t); S.bld(q[0], q[1], w, b, h, h > 30 ? M.Tower : M.Box, sty, 'concrete', c, { tag: 'civic', wear: .03, green: 0, soot: 0, lit: .85, seed: 901 + y }, da); };
  // 地面起的三块：裙楼四层、主楼十二层、偏在一角的副楼八层
  box(0, -d / 2, a, d / 2, 19, 0, 'curtain', GL); box(6, -d * .58, a * .62, d * .34, 51, 1, 'curtainG', SH); box(-a * .62, -d * .46, a * .3, d * .3, 34, 2, 'ribbon', GL);
  const put = (s: number, t: number, w: number, R: number, min: number, f: (p: Pen) => void) => S.put(...at(s, t), da + w, R, min, f);
  put(0, 0, 0, 60, 0, p => { const m = p.f(), L = p.lod, fr = -d * .58 + d * .34; m.mat('panelwall', 'concrete', SH, { wear: .05 }); // 悬挑出来的两只盒子、斜切的角、屋顶设备层
    m.box(-4, 19, -7, a * .72, 31, 7.6, { bottom: true }); m.box(a * .5, 34, fr - 1, 11, 43, 6, { bottom: true }); m.box(6, 51, -d * .58, a * .4, 56.5, d * .2, { bottom: true }); m.box(-a * .62, 34, -d * .46, a * .2, 37.5, d * .16); m.mat('metal', 'concrete', GL, { wear: .1 }); for (const s of [-a * .2, a * .55]) { m.bar([6 + s * .4, 56.5, -d * .58], [6 + s * .4, 70, -d * .58], .3); if (L > 0) for (let i = 0; i < 4; i++) m.bar([6 + s * .4 - 1.4 + i * .1, 59 + i * 2.6, -d * .58], [6 + s * .4 + 1.4 - i * .1, 59 + i * 2.6, -d * .58], .12); }
    // 大屏：正面整块画面，彩条和人像；棱线上的灯管
    const Z = .75; plate(m, -a * .72 - 2, 20.4, a * .72 - 6, 29.8, Z, [.1, .06, .2], .8); const bars: [number, number, number, number, RGB][] = [[-25, 21.2, -16, 28.8, ROSE], [-15.4, 24.6, -7, 28.8, TEAL], [-15.4, 21.2, -11, 24, VIOLET], [-10.4, 21.2, -7, 24, AMBER], [11, 21.2, 16.6, 24.4, TEAL], [11, 25, 16.6, 28.8, ROSE]]; for (const [s0, y0, s1, y1, c] of bars) plate(m, s0, y0, s1, y1, Z + .06, c, .8);
    if (L > 0) { sign(p, '夜之城', { s: 2, y: 21.4, t: Z + .02, h: 7, c: DARK, ink: HOLO, lit: .95, board: false, step: 5.4 }); sign(p.at(a + .1, -4, 0), '夜之城', { y: 22, t: 4.4, h: 4.4, c: DARK, ink: ROSE, lit: .95, down: true, board: true }); }
    p.f(); const tube = (pts: P[], t: number, c: RGB) => neon(m, pts, t, c, .15, .9); tube([[-a, .5], [-a, 19], [a, 19], [a, .5]], .1, VIOLET); tube([[-4 - a * .72, 19], [-4 - a * .72, 31], [-4 + a * .72, 31], [-4 + a * .72, 19], [-4 - a * .72, 19]], .75, ROSE); { const x0 = 6 - a * .62, x1 = 6 + a * .62; for (let y = 34; y < 52; y += 4.1) tube([[x0, y], [a * .5 - 11, y]], fr + .1, y % 8.2 < 4 ? TEAL : VIOLET); tube([[x0, 31], [x0, 51], [x1, 51], [x1, 19]], fr + .12, TEAL); } tube([[a * .5 - 11, 34], [a * .5 - 11, 43], [a * .5 + 11, 43], [a * .5 + 11, 34], [a * .5 - 11, 34]], fr + 5.1, AMBER);
    // 门厅：挑出来的大雨棚，里面三层通高
    m.mat('metal', 'concrete', SH, { wear: .05 }); m.poly([[-13, 6.4, 6], [13, 7.6, 6], [15, 7.4, 0], [-15, 6.2, 0]], [0, 1, 0]); m.poly([[-15, 5.9, 0], [15, 7.1, 0], [13, 7.3, 6], [-13, 6.1, 6]], [0, -1, 0]); tube([[-13, 6.25], [13, 7.45]], 6.02, HOLO); plate(m, -11, .2, 11, 5.8, .12, [.5, .42, .6], .85); m.mat('plain', 'concrete', DARK); for (let i = 0; i <= 8; i++) m.box(-11 + i * 2.75, 0, .2, .08, 5.8, .08); if (L > 1) for (const s of [-8, -2.7, 2.7, 8]) glow(m, s, 5.7, 3, .3, .08, .3, 1); });
  // 全息：竖在屋顶上的投影环，一圈圈线条勾出的鲸鱼。环是投影机，光从它来
  put(6, -d * .58, .5, 34, 0, p => { const m = p.at(0, 0, 0, true, 56.5).f(), L = p.lod, n = L > 1 ? 26 : 12; m.mat('metal', 'concrete', GL); m.tube(0, 0, 0, 7.4, 1, 7.4, n); const ring = (y: number, R: number, c: RGB, w: number) => { m.mat('sign', 'concrete', c, { lit: .9 }); for (let i = 0; i < n; i++) { const u = i / n * 6.283, v = (i + 1) / n * 6.283; if (L > 1 && i % 6 === 5) continue; m.bar([Math.cos(u) * R, y, Math.sin(u) * R], [Math.cos(v) * R, y, Math.sin(v) * R], w); } }; ring(1.1, 7, HOLO, .15); ring(5, 15, VIOLET, .12); ring(5.7, 15.6, HOLO, .08);
    const sp = (u: number) => [-13 + u * 26, 14 + Math.sin(u * 3.4 - .5) * 2.6], R = (u: number) => u < .3 ? 4.4 * Math.sqrt(u / .3) * (.6 + .4 * u / .3) + .3 : 4.7 * (1 - (u - .3) / .78) ** 1.15 + .25; m.mat('sign', 'concrete', HOLO, { lit: .85 }); const K = L > 1 ? 15 : 8, J = L > 1 ? 9 : 6; for (let i = 0; i <= K; i++) { const u = .02 + i / K * .94, [x, y] = sp(u), q = R(u); for (let j = 0; j < J; j++) { const v = j / J * 6.283, w = (j + 1) / J * 6.283; m.bar([x, y + Math.sin(v) * q * .85, Math.cos(v) * q], [x, y + Math.sin(w) * q * .85, Math.cos(w) * q], .07); if (i < K && j % 2 === 0) { const u2 = .02 + (i + 1) / K * .94, [x2, y2] = sp(u2), q2 = R(u2); m.bar([x, y + Math.sin(v) * q * .85, Math.cos(v) * q], [x2, y2 + Math.sin(v) * q2 * .85, Math.cos(v) * q2], .05); } } }
    const [tx, ty] = sp(.97); for (const f of [-1, 1]) { const T0 = [[tx, ty, 0], [tx + 3, ty + 1.6, f * 3.6], [tx + 4.4, ty + 1.2, f * 4.4], [tx + 2.6, ty + .6, f * 1], [tx, ty, 0]]; for (let i = 0; i < 4; i++) m.bar(T0[i], T0[i + 1], .1); const [fx, fy] = sp(.34), F = [[fx, fy - 2, f * 3.6], [fx + 3.4, fy - 4.4, f * 8], [fx + 4.6, fy - 4.2, f * 7.6], [fx + 2.6, fy - 2.2, f * 3.4]]; for (let i = 0; i < 3; i++) m.bar(F[i], F[i + 1], .1); } });
  // 门前：排队拍照的人、旗杆、花坛
  const r = rng(902); for (let i = 0; i < 7; i++) { const list = Array.from({ length: 7 }, () => [(r() - .5) * 8, (r() - .5) * 4, r() * 6.28, Math.floor(r() * 9999)]); put(-27 + i * 9, 3, 0, 8, 2, p => { for (const [u, v, b, n] of list) if (!p.m.far || n % 2) who(p, u, v, b, n, { step: n % 2 ? .2 : .06 }); }); } for (const s of [-24, 24]) put(s, 4, 0, 3, 2, p => planter(p, 9)); for (const s of [-18, 18]) put(s, 4.4, 0, 3, 1, p => flag(p, 9, NAVY, CREAM));
}
