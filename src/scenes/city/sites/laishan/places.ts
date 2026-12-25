// 莱山市里手工做的几处：断成两截的高架和横歪的路牌（755）、温泉（755）、工业园西南侧挨了一发 400 毫米炮的净化基地（758）、十来座净化站（757–790）、满城的菌瘤和长虫。
import { M, type RGB } from '../../city.ts';
import { hanzi } from '../../hanzi.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { crater, pile, truck } from '../../north/kit.ts';
import { Site, apron } from '../yunshang/bits.ts';
import { chunks } from '../xizhou/bits.ts';
import { H, MC, face, hash3, jig, mx, old, rng, type Pen } from '../yjrelic/kit.ts';
import { slab, stubs, wrecks } from '../../ruins/bits.ts';
import { BOX, STATIONS, T, lotOf, outAt, riverD, veilAt, weightAt } from './plan.ts';
import { growth, purify, worm } from './parts.ts';

const PI = Math.PI, cos = Math.cos, sin = Math.sin, CON = mx(mx(MC.concrete, MC.soil, .3), MC.graphite, .3, .72), TILE = mx(MC.ceramic, MC.canvas, .3, .92), ROOF = mx(MC.graphite, MC.vaultBlue, .25, .62), WOOD = mx(MC.rust, MC.soil, .5, .62), SIGN: RGB = mx(MC.vaultBlue, MC.graphite, .25, .8);
const on = (id: string, at: number[], f: (S: Site, ch: number) => void): Place => { const q = lotOf(id); return place('ls:' + id, q.p, at, (ch, e: Era) => f(new Site(e, [q.x, q.z], q.r), ch)); };

/** “天国”还盖着时的黑土皮；退掉以后是灰褐的浮土 */
const soil = (ch: number): RGB => ch >= T.veil && ch < T.purge ? mx(MC.graphite, MC.olive, .4, .44) : mx(MC.concrete, MC.soil, .5, .72);
/** 场地里没被清掉的菌索和湿斑 */
const creep = (S: Site, a: number, b: number, n: number, seed: number) => { const r = rng(seed); for (let i = 0; i < n; i++) { let s = (r() - .5) * 2 * a, t = (r() - .5) * 2 * b, w = r() * 6.28; S.spot(s, t, 4 + r() * 12, mx(MC.graphite, MC.vaultBlue, .2, .3), .45, .4, i); const L: [number, number][] = []; for (let j = 0; j < 8; j++) { L.push([s, t]); w += (r() - .5) * 1.1; s += cos(w) * 9; t += sin(w) * 9; if (Math.abs(s) > a || Math.abs(t) > b) break; } const dark = mx(MC.olive, MC.vaultBlue, .3, .36); for (let j = 0; j + 1 < L.length; j++) { const [x0, y0] = L[j], [x1, y1] = L[j + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, k = (.9 - j * .09) * (.5 + (i % 3) * .4), u = (y1 - y0) / l * k, v = -(x1 - x0) / l * k; S.area([[x0 - u, y0 - v], [x1 - u, y1 - v], [x1 + u, y1 + v], [x0 + u, y0 + v]], dark, .85); } if (i % 5 === 0) S.put(L[0][0], L[0][1], i, 9, 0, ((u1) => (p: Pen) => growth(p, 1.6 + u1 * 2, i))(r())); } };
/** 高架断口：两头的桥面在外面由干道画，这里是掉下来的梁、横歪的路牌和压在底下的车。+s 顺着路往南 */
function gap(S: Site, ch: number) {
  const r = rng(75); apron(S, [-118, -44, 118, 44], soil(ch), 4, 10); if (ch >= T.veil && ch < T.purge) creep(S, 100, 36, 34, 5);
  for (const [i, [s, t, a, pitch, roll, L]] of ([[-62, 2, .06, .34, .05, 24], [-14, -5, -.12, -.05, .16, 21], [32, 4, .2, .04, -.12, 19], [78, -1, -.05, -.36, .04, 23]] as number[][]).entries()) S.put(s, t, a, L + 6, 0, p => { const m = p.f(), y = 1.6 + Math.abs(pitch) * L * .95; slab(m, [0, y, 0], 0, pitch, roll, L, 11.6, 1.5, CON, i, { green: .3 }); slab(m, [0, y + 1.1, 11.2], 0, pitch, roll, L, .25, .9, jig(CON, 1.08), i + 5); slab(m, [0, y + 1.1, -11.2], 0, pitch, roll, L * .8, .25, .9, jig(CON, 1.08), i + 9); if (p.lod > 1) for (const e of [-1, 1]) for (let k = 0; k < 7; k++) stubs(m, e * L, y + e * pitch * L, -10 + k * 3.2, 4, r); });
  for (const s of [-38, 8, 55]) S.put(s, 0, .1, 9, 0, p => { const m = p.f(), h = 5 + hash3(s, 1, 2) * 9; m.mat('plain', 'concrete_worn', CON, old(s + 90, .4)); m.loft([[-1.3, -3.4], [1.3, -3.4], [1.3, 3.4], [-1.3, 3.4]], [[-1.1, -3], [1.1, -3], [1.2, 2.6], [-1, 3.2]], -1, h, { flat: true }); stubs(m, 0, h, 0, 14, r, 2.4); });
  // 路牌：蓝底白字，连着半截门架横歪在碎块上
  S.put(20, 27, -.5, 12, 0, p => { const m = p.f(), k = 7.6; m.mat('metal', 'rust', H.rust, { wear: 1 }); m.bar([k + 1, 4.6, 0], [k + 9, -.6, 3], .5); m.bar([-k, .8, .4], [-k - 3, -.4, 1.6], .4);
    // 牌面自己的坐标：x 顺着牌子，y 往上，z 朝外；横着歪 11 度，往后倒 24 度
    const A = .19, B = .42, ca = cos(p.a), sa = sin(p.a), w = (v: number[]): number[] => [v[0] * ca - v[2] * sa, v[1], v[0] * sa + v[2] * ca], X = [cos(A), sin(A), 0], Y = [-sin(A) * cos(B), cos(A) * cos(B), -sin(B)], N = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]; m.axes([p.x, p.y + 2.2, p.z], w(X), w(Y), w(N));
    m.mat('plain', 'rust', SIGN, { wear: .95, seed: 5 }); m.box(0, 0, 0, k, 5, .06, { bottom: true }); m.mat('metal', 'rust', H.rust, { wear: 1 }); for (const y of [-.2, 5.1]) m.bar([-k, y, -.3], [k + 2.4, y, -.3], .3); for (let i = 0; i < 8; i++) m.bar([-k + i * 2.1, -.2, -.3], [-k + i * 2.1 + (i % 2 ? 1 : -1) * .9, 5.1, -.3], .13);
    if (p.lod > 0) { m.mat('plain', 'plaster', mx(MC.ceramic, MC.canvas, .4, .92), { wear: .7, seed: 9 }); for (const y of [.25, 4.7]) m.box(0, y, .06, k - .25, y + .08, .02, { bottom: true }); hanzi(m, '莱山市', -6.6, 2.65, .07, 1.7, { d: .03, step: 2.1 }); hanzi(m, '前方5km', -6.6, .6, .07, 1.35, { d: .03, step: 1.7 }); } });
  for (let i = 0; i < 26; i++) { const s = -105 + r() * 210, t = (r() - .5) * 74; S.put(s, t, r() * 6, 5, 1, ((u1, u2, u3) => (p: Pen) => i % 3 ? chunks(p, 2 + u1 * 3, 9, i) : pile(p, 3 + u2 * 4, 1.2 + u3, 'rubble', jig(CON, .8), i, .8))(r(), r(), r())); } wrecks(S, [[-88, 20, .4], [-30, 22, 2], [4, -24, .9], [44, -21, 2.6], [70, 22, .1], [96, -14, 1.4], [-70, -26, 3]], 3); S.put(-10, 34, .8, 5, 1, p => truck(p, { c: H.rusty, seed: 4, burn: true }));
}

/** 温泉：依着坡脚的老旅馆，七口石砌汤池从高到低排下来，竹廊和更衣室塌了一半。菌毯退掉以前池子里是暗绿的水 */
function spring(S: Site, ch: number) {
  const r = rng(340), foul = ch >= T.veil && ch < T.held; apron(S, [-184, -124, 184, 124], soil(ch), 6, 20); if (foul && ch < T.purge) creep(S, 165, 105, 80, 6); S.street([[182, 92], [90, 84], [0, 78], [-90, 84]], 4.4, 4, { ruin: .8 });
  S.bld(60, 100, 44, 9, 25.6, M.Slab, 'flatBay', 'plaster', mx(MC.canvas, MC.concrete, .5, .74), { keep: .82, green: .15, soot: .5, wear: 1, roof: 'concrete' }); S.bld(-62, 104, 30, 8, 16, M.Box, 'ribbon', 'concrete_worn', mx(MC.canvas, MC.concrete, .5, .66), { keep: .6, green: .2, soot: .6, wear: 1 });
  const POOL: [number, number, number, number][] = [[-20, -20, 17, 11], [-62, -36, 11, 9], [24, -44, 13, 9], [70, -22, 12, 14], [-104, -14, 12, 8], [-34, -78, 10, 8], [40, -88, 9, 7]];
  for (const [i, [s, t, a, b]] of POOL.entries()) { S.spot(s, t, Math.max(a, b) * 1.9, mx(MC.graphite, MC.soil, .4, .8), .6, .3, i); S.put(s, t, i * .7, Math.max(a, b) + 5, 0, p => { const m = p.f(), n = p.lod > 2 ? 26 : 14, R = Array.from({ length: n }, (_, k) => { const q = k / n * PI * 2, w = 1 + .16 * sin(q * 2 + i) + .09 * sin(q * 5 + i * 2); return [cos(q) * a * w, sin(q) * b * w]; }), y = Math.max(...R.map(q => p.h(q[0], q[1]))) * .5 + .35; m.mat('plain', 'rubble', jig(CON, .72), { seed: i, wear: 1, green: .5 }); R.forEach(([u, v], k) => { const h = .7 + .8 * hash3(k, i, 4), w = 1 + .7 * hash3(k, i, 5); m.box(u * 1.06, y - 2.4, v * 1.06, w, y + h * .55, w * .9); }); m.mat('metal', 'concrete', foul ? mx(MC.olive, MC.vaultBlue, .3, .26) : mx(MC.vaultBlue, MC.ceramic, .35, .62), { wear: 0, green: 0 }); m.cap(R as [number, number][], y); if (p.lod > 1) { m.mat('plain', 'paving', TILE, old(i, .4)); for (let k = 0; k < 4; k++) m.box(a * 1.02 + .9 + k * .4, y - .9 - k * .32, 0, .3, y - .1 - k * .3, 1.6); } }); }
  // 连廊和亭子
  for (const [i, [s, t, L, a]] of ([[-20, 26, 34, 0], [66, 18, 22, .2], [-84, 22, 20, -.15], [6, -64, 16, .9]] as number[][]).entries()) S.put(s, t, a, L + 3, 0, p => { const m = p.f(), n = Math.floor(L / 3.4), cut = Math.floor(n * (.55 + .3 * hash3(i, 1, 1))); for (let k = -n; k <= n; k++) { const down = k > cut - n * .2 && i !== 1; m.mat('plain', 'bark', WOOD, old(k + 40, .4)); for (const e of [-1, 1]) m.bar([k * 3.4, -.4, e * 1.9], down ? [k * 3.4 + 1.2, 1.4, e * 2.6] : [k * 3.4, 3.1, e * 1.9], .24); if (!down && k < n) { m.mat('plain', 'corrugated', ROOF, old(k + 4, .5)); for (const e of [-1, 1]) { const q = [[k * 3.4, 3, e * 2.7], [k * 3.4 + 3.4, 3, e * 2.7], [k * 3.4 + 3.4, 4.3, 0], [k * 3.4, 4.3, 0]]; face(m, q, [0, 1, e * .5]); face(m, q.map(v => [v[0], v[1] - .1, v[2]]), [0, -1, -e * .5]); } } } });
  for (const [i, [s, t]] of [[-128, -60], [112, -66], [104, 52]].entries()) S.put(s, t, i, 6, 0, p => { const m = p.f(); m.mat('plain', 'paving', TILE, old(i, .5)); m.tube(0, -.8, 0, 4.6, .35, 4.4, 6); m.mat('plain', 'bark', WOOD, old(i, .3)); for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 6; m.bar([cos(a) * 3.6, .3, sin(a) * 3.6], [cos(a) * 3.6, 3.4, sin(a) * 3.6], .3); } m.mat('plain', 'corrugated', ROOF, old(i, .5)); m.tube(0, 3.3, 0, 5.2, 5, 1.8, 6); m.tube(0, 5, 0, 1.8, 6.3, .15, 6); });
  // 门口的招牌
  S.put(140, 74, PI, 9, 0, p => { const m = p.f(); m.mat('plain', 'concrete_worn', CON, old(3, .5)); for (const e of [-1, 1]) m.box(e * 5.6, -.6, 0, .7, 5.4, .7); m.mat('plain', 'bark', WOOD, old(4, .3)); m.box(0, 5.2, 0, 7.4, 6, .6, { bottom: true }); m.box(0, 3.7, 0, 5, 5.2, .16, { bottom: true }); m.mat('plain', 'plaster', mx(MC.scarlet, MC.graphite, .3), { wear: .8 }); hanzi(m, '莱山温泉', -3.2, 3.85, .19, 1.15, { step: 1.75 }); });
  wrecks(S, [[118, 60, .3], [126, 92, 1.7], [60, 74, 1.5], [70, 74, 1.6], [84, 75, 1.4], [-12, 88, 0]], 8); for (let i = 0; i < 30; i++) { const s = (r() - .5) * 330, t = (r() - .5) * 210; S.put(s, t, r() * 6, 3, 2, ((u1) => (p: Pen) => chunks(p, 1.4 + u1 * 2, 5, i))(r())); }
}
/** 菌瘤和长虫：按菌毯的范围散在街上和楼脚；净化过的地方只剩干壳，790 章以后也没了 */
const GROW = (() => { const r = rng(601), o: [number, number, number][] = []; for (let i = 0; i < 2600 && o.length < 420; i++) { const x = BOX[0] + r() * (BOX[2] - BOX[0]), z = BOX[1] + r() * (BOX[3] - BOX[1]), u = outAt(x, z); if (weightAt(x, z) < 1 || riverD(x, z) < 26 || r() < (u > 300 ? .8 : .1) || Math.abs(x) + Math.abs(z) < 10) continue; if (STATIONS.some(q => Math.hypot(x - q[1], z - q[2]) < (q[4] ? 110 : 60)) || ['spring', 'duan', 'shell'].some(id => { const q = lotOf(id); return Math.hypot(x - q.x, z - q.z) < (id === 'spring' ? 60 : 50); })) continue; o.push([x, z, 1.6 + r() ** 3 * 6]); } return o; });
export const places = (): Place[] => {
  const G = GROW(), all = [607, T.purge, T.north, 760, 761, 762, 763, T.south, 766, 768, 770, T.held, 773, 790];
  return [
    on('duan', [T.veil, T.purge], gap), on('spring', [T.veil, T.purge, T.held], spring),
    on('shell', [T.veil, T.north, T.held], (S, ch) => { if (ch >= T.north) { crater(S, 0, 0, 23, 400, .8); for (let i = 0; i < 24; i++) { const a = i * 2.4, q = 26 + (i % 5) * 7; S.put(cos(a) * q, sin(a) * q, a, 5, 1, p => chunks(p, 2.4, 7, i)); } } else apron(S, [-58, -58, 58, 58], soil(ch), 3, 9); }),
    ...STATIONS.map(([id, , , , big, a, b], i) => on(id, [T.veil, a, b], (S, ch) => { apron(S, big ? [-72, -60, 72, 60] : [-31, -26, 31, 26], soil(ch), i, 6); if (ch >= a && ch < b) purify(S, big, i + 1); else if (ch >= b) for (let k = 0; k < 6; k++) S.spot(cos(k) * 14, sin(k * 2) * 12, 6, mx(MC.soil, MC.graphite, .3, .7), .5, .3, k); })),
    { ...place('ls:~moss', [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], all, (ch, e) => {
      if (ch < T.veil || ch >= 790) return; const S = new Site(e, [0, 0], 0); G.forEach(([x, z, R], i) => { const v = veilAt(x, z, ch); if (v < .35 && ch < T.purge) return; const dead = v < .35; if (dead && i % 3 === 0) return; S.put(x, z, hash3(i, 1, 1) * 6.28, R * 4, R > 4 ? 0 : 1, p => growth(p, R * (dead ? .8 : 1), i, dead)); if (!dead && i % 17 === 5) S.put(x + R * 2.4, z, i, 9, 0, p => worm(p, 8 + hash3(i, 2, 2) * 9, i)); });
    }), poly: [] },
  ];
};
