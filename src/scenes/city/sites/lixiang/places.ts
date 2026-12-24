// 理想城里手工做的地方：中央广场、边缘机场
import { rng } from '../../../../shared/noise.ts';
import { M, pick } from '../../city.ts';
import { bx, lampRow, place, type Place } from '../../kit.ts';
import { C as MC, mx } from '../../pal.ts';
import { bbox, inset, inside, type P } from '../../poly.ts';
import { AIRPORT, AXES, HUB, LOT, V } from './plan.ts';
import { pad } from './rim.ts';
import { DECK } from './plan.ts';
import { ship } from './ship.ts';
import { CLEAN, SILVER, WHITE, skin, way } from './towers.ts';
import { bridge, canopy, craft } from './works.ts';
import { folk } from '../../folk.ts';

const ring = (p: P[], d: number): P[] => inset({ p, e: p.map(() => d) })!.p;
/** 中央广场：致远号就立在正中（420、500）。铺地、环舰道路和一圈低矮的登舰楼是推测 */
const plaza = place('lx:hub', HUB, [], (_ch, e) => {
  const stone = mx(MC.ceramic, MC.concrete, .35, .92), dark = mx(MC.graphite, MC.alloy, .35); e.areas.push({ p: HUB, c: stone }); for (const [d, c] of [[90, dark], [102, stone], [330, dark], [345, stone]] as const) e.areas.push({ p: ring(HUB, d), c }); const a = ring(HUB, 210); e.streets.push(way([...a, a[0]], 12)); lampRow(e.items, [...ring(HUB, 60), ring(HUB, 60)[0]], 46, true); lampRow(e.items, [...ring(HUB, 250), ring(HUB, 250)[0]], 46, true);
  e.items.push(ship); const r = rng(420); for (let i = 0; i < 6; i++) { const p = ring(HUB, 150), a0 = p[i], b0 = p[(i + 1) % 6], L = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]), ang = Math.atan2(b0[1] - a0[1], b0[0] - a0[0]); for (let k = 0; k < 7; k++) { const t = (k + 1) / 8; if (Math.abs(t - .5) < .06) continue; const s = skin(r), h = 26 + r() * 34, tint = pick(r, WHITE), seed = Math.floor(r() * 65535); /* 让给炸鸡店的那一栋 */ if (inside(LOT.chicken, a0[0] + (b0[0] - a0[0]) * t, a0[1] + (b0[1] - a0[1]) * t)) continue; e.blds.push(bx(a0[0] + (b0[0] - a0[0]) * t, a0[1] + (b0[1] - a0[1]) * t, Math.min(48, L / 22), 26, h, s.sty, s.mat, tint, { ...CLEAN, lit: .8, seed }, ang)); } }
});
/** 周围的街坊沿广场外的路切开，不伸进广场，也不压在路上 */
export const hub: Place = (() => { const p = HUB.map(([x, z]): P => [x * 1.03, z * 1.03]); return { ...plaza, poly: p, b: bbox(p), trim: true }; })();
/** 边缘的机场（518）：飞行器垂直起降，一格格停机坪、机库和一座塔台。第 518 章开通到河谷行省的航班以后，航站楼前停着客机、架起登机廊桥。布局是推测 */
const field = place('lx:airport', AIRPORT, [518], (ch, e) => {
  const r = rng(518), [A, B, , D] = AIRPORT, L = Math.hypot(B[0] - A[0], B[1] - A[1]), W = Math.hypot(D[0] - A[0], D[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, vx = (D[0] - A[0]) / W, vz = (D[1] - A[1]) / W, at = (s: number, t: number): P => [A[0] + ux * s + vx * t, A[1] + uz * s + vz * t], ang = Math.atan2(uz, ux);
  // 整块浅色的地坪，停机坪之间是嵌光带的滑行道，机库前一条边道
  e.areas.push({ p: AIRPORT, c: mx(MC.alloy, MC.ceramic, .5, .66) }); { const t0 = 130, n = Math.floor((W - 331 - t0) / 165), dark = { lamps: false, bare: true }; for (let k = 0; k <= n; k++) e.streets.push(way([at(90, t0 + 82 + k * 165), at(L - 60, t0 + 82 + k * 165)], 9, dark)); for (let s = 292; s < L - 200; s += 660) e.streets.push(way([at(s, 60), at(s, W - 262)], 9, dark)); }
  for (let s = 210; s < L - 160; s += 165) for (let t = 130; t < W - 330; t += 165) { const p = at(s, t); e.items.push(pad(p[0], DECK - 7.2, p[1], ux, uz, 52, Math.floor(s + t))); const k = r(), gate = ch >= 518 && t > 400 && s > L - 560; if (gate) { /* 客机停稳以后机门对着航站楼 */ const side = ux * vz - uz * vx > 0 ? 1 : -1, q: P = [p[0] + ux * 3.68 + vx * 3.3, p[1] + uz * 3.68 + vz * 3.3], w = at(Math.max(L - 322, Math.min(L - 98, s + 3.68)), W - 280.5); e.items.push(craft(p[0], DECK + 1.85, p[1], ux, uz, Math.floor(s), side), bridge(w, q, DECK, 3.8, Math.floor(s))); } else if (k < .46) { const a = ang + (r() - .5) * .5 + (r() < .5 ? 0 : Math.PI); e.items.push(craft(p[0], DECK + 1.85, p[1], Math.cos(a), Math.sin(a), Math.floor(r() * 999))); } }
  for (let s = 150; s < L - 420; s += 41) for (const t of [W - 282, W - 318]) { if (r() < .24) continue; const p = at(s, t), a = ang + Math.PI / 2 + (r() - .5) * .06; e.items.push(craft(p[0], DECK, p[1], -Math.cos(a), -Math.sin(a), Math.floor(r() * 999))); } // 机库前的两排
  for (let s = 180; s < L - 540; s += 250) { const p = at(s + 60, W - 190); e.blds.push(bx(p[0], p[1], 104, 58, 38, 'shed', 'concrete_panel', pick(r, WHITE), { ...CLEAN, m: M.Shed, tag: 'crest', rtint: pick(r, SILVER), lit: .8, seed: s }, ang)); } const q = at(L - 210, W - 210); e.blds.push(bx(q[0], q[1], 120, 70, 44, 'clear', 'concrete', SILVER[0], { ...CLEAN, tag: 'crest', rtint: WHITE[1], lit: .9, seed: 7 }, ang), bx(q[0], q[1], 17, 17, 176, 'shellV', 'concrete', WHITE[0], { ...CLEAN, m: M.Tower, tag: 'spire', lit: .9, seed: 21 }, ang)); e.items.push(canopy(q[0], q[1], DECK, vz, -vx, 120, 70, 44, 19)); e.streets.push(way([at(60, W - 90), at(L - 60, W - 90)], 11));
  { const p = AXES[3].slice(-2).map(k => V(...k)), k = Array.from({ length: 200 }, (_, i): P => [p[0][0] + (p[1][0] - p[0][0]) * i / 199, p[0][1] + (p[1][1] - p[0][1]) * i / 199]).find(k => inside(AIRPORT, k[0], k[1]))!, s = (k[0] - A[0]) * ux + (k[1] - A[1]) * uz; e.streets.push(way([k, at(s, W - 90)], 15)); } // 主轴落地以后接到落客道 lampRow(e.items, [at(60, W - 74), at(L - 60, W - 74)], 44, true);
  // 航站楼落客一侧和站前的旅客
  if (ch >= 518) { const c = at(L - 210, W - 116), k = Math.floor(r() * 9999); e.items.push({ x: c[0], z: c[1], r: 120, min: 2, small: true, build(m, y, lod) { const q = rng(k), n = lod > 2.4 ? 110 : 40; m.frame(c[0], y + .02, c[1], ux, uz); for (let i = 0; i < n; i++) { const f = Math.floor(i / 2.4), h = rng(k + f * 31), s = (h() * 2 - 1) * 112, t = (h() * 2 - 1) * 11, a = h() < .7 ? (h() < .5 ? 0 : Math.PI) : h() * 6.28; folk(m, s + q() * 1.6, 0, t + q() * 1.6, a, k + i, lod > 2.8, { step: q() < .7 ? .3 : 0, coat: [...WHITE, ...SILVER][i % 5] }); if (i % 3 === 0 && lod > 2.4) { m.mat('metal', 'concrete', SILVER[i % SILVER.length], { wear: .05 }); m.box(s + 2.1, .06, t - .4, .16, .62, .24); m.box(s + 2.1, .62, t - .4, .02, 1.02, .2); } } } }); }
});
/** 周围的街坊沿机场边线切开：以前压着边线的整块街坊一栋楼也不盖，空出二三百米见方的白地 */
export const airport: Place = { ...field, trim: true };
