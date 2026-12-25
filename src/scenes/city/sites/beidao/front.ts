// 海滨：石砌海堤、棕榈和路灯、下到水里的台阶、几条小码头、客运码头和渡轮、修船的小岸和渔船。
// 依据：港口区的街（776、777）；宵禁时街上没人（722）；五万外来工人从码头上岸（781）；修好以后风景很好（804）。海堤的样子、码头几条是推测。
import { hanzi } from '../../hanzi.ts';
import { place, type Place } from '../../kit.ts';
import { walk } from '../../north/kit.ts';
import { stall } from '../../life.ts';
import { people } from '../xizhou/folk.ts';
import { shine } from '../xizhou/lib.ts';
import { At, C, HUE, K, MC, Pen, Site, T as TT, WARM, boat, ferry, jetty, jig, lampBox, lampPost, mx, rng, sea, truck, type P, type RGB } from '../haiya1/lib.ts';
import { bushes, garden, parasol, type Plant } from '../shutiao/flora.ts';
import { glazing } from '../shutiao/resort.ts';
import { sail } from '../shutiao/shore.ts';
import { CAP, fishHall, seawall, woodPier, type Seg } from '../nanhai/coast.ts';
import { TARM, box4, guard } from './bits.ts';
import { BIN, FRONT, T, binD, cityD, navyD, yardD } from './plan.ts';
import { plain } from './terrain.ts';

const WHITE: RGB = mx(MC.ceramic, MC.sand, .12, 1.03);
/** 有海堤的一段：和 terrain.ts 里压直岸线的范围一样 */
const walled = (x: number, z: number): boolean => cityD(x, z) < 190 && binD(x, z) < 108 && Math.min(navyD(x, z), yardD(x, z)) > 70;
const SEG: Seg[] = (() => { const o: Seg[] = []; walk(FRONT, 20, (x, z, a, i) => { if (walled(x, z)) o.push({ x, z, a, i }); }); return o; })();
/** 沿岸第几成的地方 */
const at = (u: number): Seg => SEG[Math.max(0, Math.min(SEG.length - 1, Math.round(u * (SEG.length - 1))))];
const poly: P[] = [...FRONT.map((p): P => [p[0], p[1]]), ...BIN.slice().reverse()].reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]).reduce<P[]>((_, __, ___, b) => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3] + 420], [b[0], b[3] + 420]], []);
const Y = 3.7;
export const front: Place = place('bd:front', poly, [T.night, T.war, T.ruin, T.build, T.done, T.big], (ch, e) => {
  const night = ch >= T.night && ch < T.war, hot = ch >= T.war && ch < T.ruin, ruin = ch >= T.ruin && ch < T.build, raw = ch >= T.build && ch < T.done, late = ch >= T.done, quiet = night || hot, lit = hot ? 0 : night ? .35 : 1, G: Plant[] = [], r = rng(804), S0 = new Site(e, [0, 0], 0);
  // ── 海堤：条石墙面、压顶、矮墙；隔一段有一道下水的台阶 ──
  seawall(e, SEG, Y);
  /* 步道：两种颜色的铺地，棕榈，路灯，长椅 */ const strip = (t0: number, t1: number, c: RGB, a: number) => { for (let i = 0; i + 1 < SEG.length; i++) { const p = SEG[i], q = SEG[i + 1]; if (q.i !== p.i + 1) continue; const f = (s: Seg, t: number): P => [s.x - Math.sin(s.a) * t, s.z + Math.cos(s.a) * t]; S0.e.areas.push({ p: [f(p, t0), f(q, t0), f(q, t1), f(p, t1)], c, a }); } }; strip(-34, -7, CAP, .95); strip(-21.5, -20, jig(CAP, .74), .8); strip(-9.6, -8.6, jig(CAP, .74), .8); strip(-33, -28, mx(MC.olive, MC.straw, .25, .85), .9);
  SEG.forEach((q, k) => { const S = new Site(e, [q.x, q.z], q.a); G.push([...S.w(-5, -30.5), 0, k + 4]); if (k % 2) G.push([...S.w(5, -30.5), k % 4 === 1 ? 3 : 0, k + 90]); if (k % 2 === 0) { const L = S.put(4, -12, 0, 1.4, 1, p => lampPost(p, 5.6, lit > 0)); if (lit > 0 && k % 4 === 0) shine(S, 5.6, 2.2, L); } if (k % 3 === 1) S.put(-4, -11, Math.PI, 1.2, 2, p => { const m = p.f(); m.mat('plain', 'bark', TT.plank, { wear: .3 }); m.box(0, .42, 0, 1, .5, .26, { bottom: true }); m.box(0, .55, .28, 1, .95, .05); m.mat('metal', 'concrete', K.iron); for (const s of [-.8, .8]) m.box(s, 0, 0, .05, .42, .22); });
    if (!quiet && !ruin && k % 5 === 2) { S.put(0, -24, Math.PI, 2, 2, p => stall(p, { w: 2.6, c: [mx(MC.vaultBlue, MC.ceramic, .3), HUE.rust, mx(MC.hazard, MC.ceramic, .3)][k % 3], seed: k, lit: lit * .7, goods: 1 })); S.put(5, -25, 0, 1.6, 2, p => parasol(p, k, 1.4, true)); } if (!quiet && k % 2 === 0) people(S, [[(r() - .5) * 12, -15, 1 + Math.floor(r() * 3), 7, 'civ']], k + ch % 7); if (night && k % 14 === 3) { guard(S, 0, -14, 0, k); guard(S, 1.4, -14.6, 0, k + 1); } }); for (let i = 0; i < G.length; i += 12) garden(e, G.slice(i, i + 12), 1);
  // ── 客运码头：候船楼、两条长码头、渡轮（781 起一船船的外来工人） ──
  { const q = at(.56), W = new At(e, [q.x, q.z], q.a, sea), S = new At(e, [q.x, q.z], q.a, () => Y); for (const [i, s] of [-46, 46].entries()) { if (ruin && i) continue; jetty(W, s, 2, 200, 6, i + 40, { y: 3.2, lamps: hot ? 0 : 2, lit: lit > 0, done: hot ? .5 : undefined }); if (!hot) for (const [g, u, L] of [[-1, .3, 52], [1, .62, 62]] as const) { if (night && g > 0) continue; W.put(s + g * (6 + L * .095 + 1.2), 200 * u + 16, Math.PI / 2 * (i ? 1 : -1), L / 2 + 5, 0, p => ferry(p, i * 2 + (g > 0 ? 1 : 0), { L, lit: night ? .2 : .85 })); } if (!quiet) people(new At(e, [q.x, q.z], q.a, () => 3.2) as never, [[s, 30, raw ? 26 : 10, 5, 'civ'], [s, 90, raw ? 34 : 9, 5, raw ? 'worker' : 'civ'], [s, 140, raw ? 20 : 6, 5, raw ? 'worker' : 'civ']], ch + i); }
    S.put(0, -4, 0, 44, 0, p => { const m = p.f(), hi = p.lod > 1; m.mat('panelwall', 'concrete', CAP, { wear: .25 }); m.box(0, -7, 8, 34, Y - p.y + .1, 12); m.mat('plain', 'plaster', WHITE, { wear: .12, soot: hot ? .4 : 0 }); m.box(0, 6.4, 8, 32, 7.1, 11, { bottom: true }); for (const s of [-30.6, 30.6]) m.box(s, .1, 8, .5, 6.4, 9.4); if (p.lod > 0) { glazing(m, -30, 30, .1, 6.4, 17, hot ? 0 : lit * .8, hi ? 18 : 6); glazing(m, -30, 30, .1, 6.4, -1, hot ? 0 : lit * .8, hi ? 18 : 6, -1); } else { m.mat('plain', 'concrete', mx(MC.vaultBlue, MC.graphite, .4)); m.box(0, .1, 8, 30, 6.4, 9); } m.mat('plain', 'plaster', WHITE, { wear: .12 }); m.box(0, 7.1, 8, 7, 12, 5); m.box(0, 12, 8, 8, 12.6, 6, { bottom: true }); if (p.lod < 1) return; m.mat(lit > .5 ? 'glow' : 'plain', 'concrete', lit > .5 ? HUE.white : mx(MC.vaultBlue, MC.graphite, .3), { lit: lit > .5 ? .8 : 0 }); const b = m.sub(0, 0, 0, -1, 0); hanzi(m, '北岛客运码头', -14.5, 7.6, 3.2, 3, { step: 5, d: .2, flat: !hi }); b(); if (hi) for (const s of [-20, -7, 7, 20]) lampBox(m, s, 6.1, -2.4, .7, .18, lit); }); if (!quiet) people(S as never, [[0, -14, raw ? 40 : 14, 26, raw ? 'worker' : 'civ'], [-30, -18, 9, 12, 'civ']], ch + 5); if (raw) for (let i = 0; i < 8; i++) S.put(-60 + i * 9, -24, .1, 5, 2, p => truck(p, { c: [K.olive, HUE.union, HUE.white][i % 3], load: 'canvas', seed: i })); }
  // ── 小码头：渔船和帆船 ──
  for (const [j, u, n, kind] of [[0, .16, 12, 0], [1, .34, 9, 0], [2, .8, 12, 1], [3, .93, 8, 0]] as const) { const q = at(u), W = new At(e, [q.x, q.z], q.a, sea); woodPier(W, 0, j, lit); if (!hot || j > 1) for (let i = 0; i < n; i++) { const g = i % 2 ? 1 : -1; W.put(g * 6.4, 12 + (i >> 1) * 11.5, g * .06 + (g > 0 ? 0 : Math.PI), 8, kind ? 0 : 1, p => kind && i % 3 ? sail(p, i + j * 9) : boat(p, i + j * 13, { L: 9 + (i * 5 + j) % 7, lit: i % 4 ? 0 : lit * .5 })); } if (!quiet) people(new At(e, [q.x, q.z], q.a, () => 1.76) as never, [[0, 30, 3, 1.4, 'worker'], [0, 60, 2, 1.4, 'worker']], j); }
  // ── 鱼市：靠西一座敞棚，早上最热闹 ──
  { const q = at(.27), S = new At(e, [q.x, q.z], q.a, () => Y); fishHall(S, 0, -20, lit); if (!quiet) people(S as never, [[0, -20, 24, 16, 'civ'], [8, -12, 9, 12, 'worker']], 3); S.e.areas.push({ p: box4(-27, -29, 27, -12).map(p => S.w(p[0], p[1])), c: TARM, a: .8 }); }
  void bushes; void C; void WARM; void plain; void late; void Pen;
});
