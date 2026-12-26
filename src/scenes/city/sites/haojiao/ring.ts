// 号角堡的防线：主战壕、射击堡、机枪和反坦克炮阵地、第二线的旋转炮塔、反坦克壕、三角桩、铁丝网，四个大门，围城时打出来的弹坑（495–499）。
// 写到的：混凝土掩体和战壕连成一片，半球形旋转装甲炮塔、反坦克炮、重机枪（496）；495 章起被围；499 章守军撤走。间距、纵深、数目和围城的哨卡是推测。
import { place, type Place } from '../../kit.ts';
import { RoadCls } from '../../site.ts';
import { booth, boom, crater, flag, jersey, tower, truck } from '../../north/kit.ts';
import { legion, slim, wire } from '../luoye/lib.ts';
import { hedgehog } from '../lieying/kit.ts';
import { tankVeh } from '../xizhou/industry.ts';
import { floodMast, shine } from '../xizhou/lib.ts';
import { dugout, trench, wreck } from '../xizhou/war.ts';
import { BLACK, DUG, EARTH, MC, RED, Site, T as TT, atGun, casemate, dome, heap, jig, mix, mx, nest, portal, rng, sandbags, teeth, vent, type P } from './kit.ts';
import { offsetLine } from '../../poly.ts';
import { BASE, CANAL, CW, HWY, T, baseD, canalD, hwyD } from './plan.ts';

const { PI, abs, atan2, cos, hypot, max, round, sin } = Math;
/** 折线的走向：BASE 顺时针还是逆时针，决定哪一边是外 */
const area = BASE.reduce((s, a, i) => { const b = BASE[(i + 1) % BASE.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), OUT = area > 0 ? -1 : 1;
export interface Edge { a: P; b: P; len: number; /** 沿边的方向、朝外的方向 */ w: number; out: number }
/** 防线往外挪 d 米以后的十二条边 */
export function edges(d: number): Edge[] {
  const n = BASE.length, N = BASE.map((a, i) => { const b = BASE[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l * OUT, (b[0] - a[0]) / l * OUT]; }), V = BASE.map((q, i): P => { const e = N[(i + n - 1) % n], f = N[i], k = 1 + e[0] * f[0] + e[1] * f[1]; return [q[0] + (e[0] + f[0]) / k * d, q[1] + (e[1] + f[1]) / k * d]; });
  return V.map((a, i) => { const b = V[(i + 1) % n]; return { a, b, len: hypot(b[0] - a[0], b[1] - a[1]), w: atan2(b[1] - a[1], b[0] - a[0]), out: atan2(N[i][1], N[i][0]) }; });
}
/** 沿着挪了 d 米的防线，每隔 step 米一处；公路和水渠那里空着 */
export function along(d: number, step: number, f: (x: number, z: number, w: number, out: number, i: number, l: number) => void, road = 18, water = 14): void { let i = 0; for (const e of edges(d)) { const n = max(1, round(e.len / step)); for (let k = 0; k < n; k++, i++) { const u = (k + .5) / n, x = mix(e.a[0], e.b[0], u), z = mix(e.a[1], e.b[1], u); if (hwyD(x, z) < road || canalD(x, z) < water) continue; f(x, z, e.w, e.out, i, e.len / n); } } }
/** 折来折去的战壕，遇到公路、水渠断开。返回一段段的折线 */
function zig(d: number, step: number, amp: number, skip: (i: number) => boolean = () => false): P[][] { const o: P[][] = []; let i = 0; for (const e of edges(d)) { let cur: P[] = []; const n = max(2, round(e.len / step)), c = cos(e.out), s = sin(e.out); for (let k = 0; k <= n; k++, i++) { const u = k / n, t = k % 2 && k < n ? amp : 0, x = mix(e.a[0], e.b[0], u) + c * t, z = mix(e.a[1], e.b[1], u) + s * t; if (hwyD(x, z) < 11 || canalD(x, z) < 13 || skip(i)) { if (cur.length > 1) o.push(cur); cur = []; } else cur.push([x, z]); } if (cur.length > 1) o.push(cur); } return o; }

const ALL: P[] = edges(420).map(e => e.a), at = [T.open, T.siege, T.left, T.sand];
/** 主防线和第二线 */
export const lines: Place = place('hj:lines', ALL, at, (ch, e) => {
  if (ch < T.open) return; const S = new Site(e, [0, 0]), dead = ch >= T.left, old = ch >= T.sand ? .9 : dead ? .35 : 0, r = rng(496);
  zig(0, 13, 4.5).forEach((q, i) => trench(S, q, OUT, 20 + i, old)); zig(-118, 14, 4, i => i % 23 > 13).forEach((q, i) => trench(S, q, OUT, 60 + i, old));
  /* 往后走的交通壕 */ along(-8, 235, (x, z, w, out, i) => { const c = cos(out), s = sin(out), p = (d: number, t: number): P => [x + c * d - s * t, z + s * d + c * t]; trench(S, Array.from({ length: 9 }, (_, k) => p(-k * 13, k % 2 ? 4 : -2)), i % 2 ? 1 : -1, 90 + i, old); }, 40, 40);
  along(12, 96, (x, z, _w, out, i) => S.put(x, z, out, 11, 0, p => casemate(p, i * 7 + 3, { lit: !dead, dead, gun: i % 3 === 1 })), 24, 22);
  along(-122, 330, (x, z, _w, out, i) => { const c = cos(out), s = sin(out); S.spot(x + c * 14, z + s * 14, 11, DUG, .6, .25, i); S.put(x + c * 14, z + s * 14, out, 12, 0, p => dome(p, i * 3 + 1, dead, .12, 1.7)); S.put(x - c * 12, z - s * 12, out + PI, 7, 1, p => portal(p, i, !dead, dead)); }, 40, 40);
  along(5, 48, (x, z, _w, out, i) => { if (i % 2) S.put(x, z, out, 3.4, 1, p => nest(p, i, dead)); }, 20, 20);
  along(-34, 118, (x, z, _w, out, i) => { S.spot(x, z, 6, DUG, .7, .2, i); S.put(x, z, out, 5, 1, p => atGun(p, i, dead)); S.put(x, z, out, 6, 2, p => sandbags(p, Array.from({ length: 9 }, (_, k) => [cos(-1.7 + k * .42) * 3.7, sin(-1.7 + k * .42) * 3.7] as P), 5, i)); }, 26, 24);
  along(-60, 150, (x, z, _w, out, i) => dugout(S, x, z, out - PI / 2, i, !dead), 30, 26); along(-84, 190, (x, z, _w, out, i) => S.put(x, z, out + PI, 7, 1, p => portal(p, i + 40, !dead, dead)), 30, 30); along(-150, 160, (x, z, _w, _o, i) => S.put(x, z, i, 1.6, 1, p => vent(p, i)), 20, 20);
  if (ch < T.sand) along(-72, 520, (x, z, _w, out) => S.put(x, z, out, 5, 0, p => tower(p, { h: 11, steel: true, lit: !dead, seed: 5 })), 40, 40);
  if (!dead) { along(-96, 330, (x, z) => { floodMast(S, x, z, 12, true); shine(S, 11, 5); }, 40, 30); slim(e, () => { along(0, 21, (x, z, _w, out, i) => S.put(x - cos(out) * .3, z - sin(out) * .3, out + (r() - .5), 1, 2, p => legion(p, { seed: i, armor: i % 7 === 0 }))); along(-100, 60, (x, z, _w, _o, i) => S.put(x + (r() - .5) * 40, z + (r() - .5) * 40, r() * 6, 1, 2, p => legion(p, { seed: 500 + i }))); }); }
  else slim(e, () => along(-3, 70, (x, z, _w, _o, i) => S.put(x, z, i, 5, 1, p => heap(p, 3.4 + i % 3, .9 + old * .8, i, jig(MC.sand, .92)))));
});
/** 障碍带：铁丝网、反坦克壕外的三角桩、拒马 */
export const belt: Place = place('hj:belt', ALL, at, (ch, e) => {
  if (ch < T.open) return; const S = new Site(e, [0, 0]), old = ch >= T.sand, siege = ch >= T.siege; for (const [d, k] of [[58, 0], [94, 1], [101, 2], [236, 3]] as const) along(d, 13, (x, z, w, _o, i, l) => { if (siege && (i * 37 + k * 11) % 29 === 0 || old && (i + k) % 5 === 0) return; S.put(x, z, w, 7, 2, p => wire(p, l, i + k * 1000)); }, 16, 18);
  along(196, 12, (x, z, w, _o, i, l) => S.put(x, z, w, 8, 1, p => teeth(p, l, i)), 15, 20); along(120, 47, (x, z, _w, _o, i) => S.put(x, z, i, 1.8, 1, p => hedgehog(p, 1.1, i)), 14, 18);
  /* 雷区的牌子 */ along(76, 62, (x, z, w, _o, i) => S.put(x, z, w, 1, 2, p => { const m = p.f(); m.mat('metal', 'rust', TT.steel); m.bar([0, -.3, 0], [0, 1.3, 0], .05); m.mat('plain', 'concrete', i % 2 ? RED : MC.hazard, { wear: .6 }); m.box(0, .95, 0, .28, 1.35, .02, { bottom: true }); }), 16, 18);
  if (!siege) return; const r = rng(495); /* 围城的头几天打在防线上的炮弹 */ const E = edges(0); for (let k = 0, i = 0; k < 104; k++) { /* 一轮齐射落一片 */ const q = E[Math.floor(r() * E.length)], u = r(), d = 34 + r() * 300, X = mix(q.a[0], q.b[0], u) + cos(q.out) * d, Z = mix(q.a[1], q.b[1], u) + sin(q.out) * d; for (let n = 4 + Math.floor(r() * 5); n > 0; n--, i++) { const x = X + (r() + r() - 1) * 62, z = Z + (r() + r() - 1) * 62, b = baseD(x, z); if (b < 14 || hwyD(x, z) < 14 || canalD(x, z) < 16 || abs(b - 160) < 16) continue; crater(S, x, z, 1.8 + 4.6 * r() ** 2, i, old ? .1 : .5); } }
  slim(e, () => { for (let i = 0; i < 22; i++) { const w = r() * 6.283, d = 1500 + r() * 900, x = cos(w) * d, z = sin(w) * d, b = baseD(x, z); if (b < 90 || b > 520 || abs(b - 160) < 14 || abs(b - 196) < 14 || hwyD(x, z) < 12 || canalD(x, z) < 14) continue; wreck(S, x, z, w + PI + (r() - .5), i); } });
});
/** 四座大门：公路穿过主防线的地方。公路在三角桩和反坦克壕上留着口子，用拒马和水泥墩错开着挡 */
export const gates: Place = place('hj:gates', [[-2900, -2900], [2900, -2900], [2900, 2900], [-2900, 2900]], at, (ch, e) => {
  if (ch < T.open) return; const dead = ch >= T.left, siege = ch >= T.siege, old = ch >= T.sand; Object.values(HWY).forEach((q, g) => {
    let i = 0; const u = (d: number): [P, number] => { for (i = 0; i + 1 < q.length; i++) { const a = q[i], b = q[i + 1], n = 60; for (let k = 0; k < n; k++) { const x = mix(a[0], b[0], k / n), z = mix(a[1], b[1], k / n); if (baseD(x, z) > d) return [[x, z], atan2(b[1] - a[1], b[0] - a[0])]; } } return [q[2], 0]; }; const [c, w] = u(0), S = new Site(e, c, w), G = 500 + g * 9; /* s 朝外 */
    for (const f of [-1, 1]) { S.put(6, f * 25, 0, 11, 0, p => casemate(p, G + f, { lit: !dead, dead, gun: true })); S.put(-30, f * 26, 0, 12, 0, p => dome(p, G + f + 4, dead, .12, 1.7)); if (!old) S.put(-14, f * 19, 0, 5, 0, p => tower(p, { h: 12, steel: true, lit: !dead, seed: G })); for (const s of [40, 74, 112, 210, 246]) S.put(s, f * (s % 4 ? 6 : 10) + (s % 3 - 1) * 3, PI / 2, 5, 1, p => jersey(p, 3, G + s)); S.put(-4, f * 15.4, PI / 2, 4, 2, p => sandbags(p, [[-3, 0], [3, 0]], 7, G + f)); if (!dead) { S.put(-8, f * 14.6, 0, 6, 1, p => boom(p, 13)); S.put(-12, f * 16.4, f * PI / 2, 3, 1, p => booth(p, { lit: true, seed: G + f })); floodMast(S, -34, f * 17.5, 13, true); shine(S, 12, 6); S.put(-20, f * 17, 0, 4, 1, p => flag(p, 12, BLACK, RED)); for (let k = 0; k < 4; k++) S.put(-10 + k * 4, f * (12 + k % 2 * 4), k, 1, 2, p => legion(p, { seed: G + k, armor: k === 0 })); } }
    if (siege) for (let k = 0; k < 9; k++) S.put(150 + (k % 3) * 5, -10 + (k * 2.6), k, 1.8, 1, p => hedgehog(p, 1.2, G + k)); if (dead) { for (let k = 0; k < 5; k++) S.put(20 + k * 34, (k % 2 ? 1 : -1) * (5 + k), .3 * k, 7, 1, p => heap(p, 4.5 + k % 3, .5, G + k, jig(MC.sand, .92))); S.put(-60, 6, .4, 5, 1, p => truck(p, { c: BLACK, burn: true, load: 'none', seed: G })); }
    /* 围城：每条公路外两公里半左右，联盟封路的哨卡 */ if (siege && !dead) { const [c2, w2] = u(980), Q = new Site(e, c2, w2 + PI); Q.spot(-10, 0, 26, EARTH, .4, .3, G); for (const f of [-1, 1]) { Q.put(-14, f * 24, 0, 5, 1, p => tankVeh(p, { c: mx(MC.olive, MC.sand, .35, .9), seed: G + f })); Q.put(-4, f * 17, 0, 3.4, 1, p => nest(p, G + f)); Q.put(-34, f * 21, .1, 5, 1, p => truck(p, { load: f > 0 ? 'canvas' : 'crates', seed: G + f })); Q.put(0, f * 7, PI / 2, 5, 1, p => jersey(p, 3, G + f)); for (let k = 0; k < 3; k++) Q.put(-6 - k * 3, f * (15 + k), .3 * k, 1, 2, p => legion(p, { seed: G + 30 + k })); } Q.put(-22, 18, 0, 4, 1, p => flag(p, 9, MC.vaultBlue)); }
  });
});
/** 车辙：第二线后面一圈军用土路，从它和环路通到各个阵地 */
export const tracks: Place = place('hj:tracks', ALL, [T.open, T.siege, T.sand], (ch, e) => {
  if (ch < T.open) return; const S = new Site(e, [0, 0]); /* 水渠比远处的地形网格还窄，贴图上补一条，远看才是连着的 */ if (ch < T.sand) for (const [h, c, a] of [[CW + 5, mx(TT.dirt, MC.sand, .3), .7], [CW + .6, mx(MC.concrete, MC.sand, .35, .82), .95], [5.3, ch < T.siege ? mx(MC.vaultBlue, MC.olive, .4, .5) : mx(DUG, MC.graphite, .2, .9), .95]] as const) S.area([...offsetLine(CANAL, h), ...offsetLine(CANAL, -h).reverse()], c, a); const wob = (a: P, b: P, k: number, seed: number): P[] => { const n = max(2, round(hypot(b[0] - a[0], b[1] - a[1]) / 45)), l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, q = sin(u * PI) * k * sin(u * 5 + seed) + 3 * sin(i * 1.9 + seed); return [mix(a[0], b[0], u) - (b[1] - a[1]) / l * q, mix(a[1], b[1], u) + (b[0] - a[0]) / l * q]; }); }, dirt = (p: P[], hw = 2.8): void => S.street(p, hw, RoadCls.Dirt); for (const q of edges(-172)) dirt(wob(q.a, q.b, 14, q.len));
  for (const [i, q] of edges(-172).entries()) { const m: P = [mix(q.a[0], q.b[0], .5), mix(q.a[1], q.b[1], .5)], k = 1 - 165 / hypot(m[0], m[1]); dirt(wob(m, [m[0] * k, m[1] * k], 8, i)); dirt(wob(q.a, [q.a[0] * .72, q.a[1] * .72], 10, i + 3)); }
  for (const [i, [a, b]] of ([[[-330, -790], [0, -760]], [[420, -700], [0, -690]], [[990, -640], [860, -760]], [[1080, 170], [800, 0]], [[640, 760], [0, 720]], [[-150, 790], [0, 800]], [[-860, 760], [-640, 640]], [[-1130, 60], [-900, 0]], [[-560, -330], [-250, -140]], [[-1010, -290], [-900, 0]], [[-560, -350], [-420, -560]], [[-420, -560], [0, -540]], [[430, -470], [250, -140]], [[430, -330], [430, -700]], [[880, -330], [880, 0]], [[360, 470], [250, 150]], [[360, 470], [0, 430]], [[850, 520], [850, 0]], [[842, 770], [810, 860]], [[620, 600], [640, 900]], [[-400, 480], [0, 440]], [[-400, 430], [-250, 140]], [[-620, 340], [-620, 0]], [[-740, 620], [-700, 900]], [[-60, -110], [0, -215]], [[-90, 90], [-250, 60]], [[90, 90], [250, 60]]] as [P, P][]).entries()) dirt(wob(a, b, 12, i * 1.7), 2.6);
});
