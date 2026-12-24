// 理想城里手工做的地方：中央广场、边缘机场
import { rng } from '../../../../shared/noise.ts';
import { M, pick } from '../../city.ts';
import { bx, lampRow, place, street, type Place } from '../../kit.ts';
import { C as MC, mx } from '../../pal.ts';
import { bbox, inset, inside, type P } from '../../poly.ts';
import { AIRPORT, HUB, LOT } from './plan.ts';
import { pad } from './rim.ts';
import { DECK } from './plan.ts';
import { ship } from './ship.ts';
import { CLEAN, SILVER, WHITE, skin } from './towers.ts';
import { craft } from './works.ts';

const ring = (p: P[], d: number): P[] => inset({ p, e: p.map(() => d) })!.p;
/** 中央广场：致远号就立在正中（420、500）。铺地、环舰道路和一圈低矮的登舰楼是推测 */
const plaza = place('lx:hub', HUB, [], (_ch, e) => {
  const stone = mx(MC.ceramic, MC.concrete, .35, .92), dark = mx(MC.graphite, MC.alloy, .35); e.areas.push({ p: HUB, c: stone }); for (const [d, c] of [[90, dark], [102, stone], [330, dark], [345, stone]] as const) e.areas.push({ p: ring(HUB, d), c }); const a = ring(HUB, 210); e.streets.push(street([...a, a[0]], 12)); lampRow(e.items, [...ring(HUB, 60), ring(HUB, 60)[0]], 46); lampRow(e.items, [...ring(HUB, 250), ring(HUB, 250)[0]], 46);
  e.items.push(ship); const r = rng(420); for (let i = 0; i < 6; i++) { const p = ring(HUB, 150), a0 = p[i], b0 = p[(i + 1) % 6], L = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]), ang = Math.atan2(b0[1] - a0[1], b0[0] - a0[0]); for (let k = 0; k < 7; k++) { const t = (k + 1) / 8; if (Math.abs(t - .5) < .06) continue; const s = skin(r), h = 26 + r() * 34, tint = pick(r, WHITE), seed = Math.floor(r() * 65535); /* 让给炸鸡店的那一栋 */ if (inside(LOT.chicken, a0[0] + (b0[0] - a0[0]) * t, a0[1] + (b0[1] - a0[1]) * t)) continue; e.blds.push(bx(a0[0] + (b0[0] - a0[0]) * t, a0[1] + (b0[1] - a0[1]) * t, Math.min(48, L / 22), 26, h, s.sty, s.mat, tint, { ...CLEAN, lit: .8, seed }, ang)); } }
});
/** 周围的街坊沿广场外的路切开，不伸进广场，也不压在路上 */
export const hub: Place = (() => { const p = HUB.map(([x, z]): P => [x * 1.03, z * 1.03]); return { ...plaza, poly: p, b: bbox(p), trim: true }; })();
/** 边缘的机场（518）：飞行器垂直起降，一格格停机坪、机库和一座塔台。布局是推测 */
export const airport = place('lx:airport', AIRPORT, [], (_ch, e) => {
  const r = rng(518), [A, B, , D] = AIRPORT, L = Math.hypot(B[0] - A[0], B[1] - A[1]), W = Math.hypot(D[0] - A[0], D[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, vx = (D[0] - A[0]) / W, vz = (D[1] - A[1]) / W, at = (s: number, t: number): P => [A[0] + ux * s + vx * t, A[1] + uz * s + vz * t], ang = Math.atan2(uz, ux);
  e.areas.push({ p: AIRPORT, c: mx(MC.asphalt, MC.alloy, .3) }); for (let s = 210; s < L - 160; s += 165) for (let t = 130; t < W - 330; t += 165) { const p = at(s, t); e.items.push(pad(p[0], DECK - 7.2, p[1], ux, uz, 52, Math.floor(s + t))); const k = r(); if (k < .46) { const a = ang + (r() - .5) * .5 + (r() < .5 ? 0 : Math.PI); e.items.push(craft(p[0], DECK + 1.85, p[1], Math.cos(a), Math.sin(a), Math.floor(r() * 999))); } }
  for (let s = 150; s < L - 420; s += 41) for (const t of [W - 282, W - 318]) { if (r() < .24) continue; const p = at(s, t), a = ang + Math.PI / 2 + (r() - .5) * .06; e.items.push(craft(p[0], DECK, p[1], -Math.cos(a), -Math.sin(a), Math.floor(r() * 999))); } // 机库前的两排
  for (let s = 180; s < L - 420; s += 250) { const p = at(s + 60, W - 190); e.blds.push(bx(p[0], p[1], 104, 58, 38, 'shed', 'concrete_panel', pick(r, WHITE), { ...CLEAN, m: M.Shed, rtint: pick(r, SILVER), lit: .8, seed: s }, ang)); } const q = at(L - 210, W - 210); e.blds.push(bx(q[0], q[1], 120, 70, 44, 'pane', 'concrete', SILVER[0], { ...CLEAN, lit: .9, seed: 7 }, ang), bx(q[0], q[1], 17, 17, 176, 'shellV', 'concrete', WHITE[0], { ...CLEAN, m: M.Tower, tag: 'spire', lit: .9, seed: 21 }, ang)); e.streets.push(street([at(60, W - 90), at(L - 60, W - 90)], 11)); lampRow(e.items, [at(60, W - 74), at(L - 60, W - 74)], 44);
});
