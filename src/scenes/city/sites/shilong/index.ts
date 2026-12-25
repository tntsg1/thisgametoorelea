// 施隆市旧址：薯条港以西八公里的海边。整座城埋在雨林底下，从空中只看得出几条线；写到的几处做细：住宅区的塌坑（667）、信号接收站和蚁巢（674–677）。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { bushes, crate, crater, Site as Lot } from '../../north/kit.ts';
import type { P } from '../../poly.ts';
import { Z, within, wn, type Site, type SiteDef } from '../../site.ts';
import { At, MC, T as C, jig, mx, type Pen } from '../haiya1/lib.ts';
import { people } from '../xizhou/folk.ts';
import { ant, caisson, drain, husky, mound, nako, pier, piles, road, sink, snare, station } from './build.ts';
import { DRAIN, PIT, PORT, ROADS, SITE, STATION, T, VIADUCT, bed, flat, lay, len, near, pitD, scar, seam, walk } from './plan.ts';

const BOX: [number, number, number, number] = [-1900, -2700, 2150, 900], O: P = [120, -760], RX = 1720, RZ = 1560;
const box = (x: number, z: number, a: number, b = a): P[] => [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
const LOTS: [string, P[]][] = [['sl:pit', box(PIT.x, PIT.z, 60)], ['sl:station', box(STATION[0], STATION[1] - 210, 150, 330)], ['sl:port', [[-420, 170], [1000, 170], [1000, 560], [-420, 560]]]], inside = within(LOTS);
const EARTH = mx(mx(MC.soil, MC.graphite, .3), MC.rust, .08, .62), LOG = mx(mx(MC.soil, MC.concrete, .3), MC.graphite, .25, .8), CHAR = mx(MC.graphite, MC.soil, .4, .5);

/** 塌坑：667 章三个人走到坑边，第二天起再没有人来 */
const pit = place('sl:pit', LOTS[0][1], [T.found, T.found + 1], (ch, e) => {
  const S = new At(e, [PIT.x, PIT.z], 0, flat); S.put(0, 0, 0, 14, 0, p => sink(p)); S.put(0, 0, 0, 14, 2, p => snare(p, ch === T.found)); const r = rng(667); for (let i = 0; i < 11; i++) { const w = i / 11 * 6.283 + r() * .4, d = 17 + 26 * r(); S.put(Math.cos(w) * d, Math.sin(w) * d, r() * 6, 5, 1, p => nako(p, 9 + 7 * r0(i), i + 1)); } for (let i = 0; i < 16; i++) { const w = r() * 6.283, d = 14 + 22 * r(); bushes(S as unknown as Lot, Math.cos(w) * d, Math.sin(w) * d, 2 + 3 * r(), 26, i, .3, .62); }
  if (ch === T.found) { const L = new Lot(e, [PIT.x, PIT.z]); people(L, [[13.5, 5, 2, 1.6, 'worker'], [38, 26, 3, 4, 'worker'], [44, -22, 4, 4, 'worker']], 667); }
});
const r0 = (i: number) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** 炸断的树：只剩半截树干和满地碎枝 */
const snapped = (p: Pen, H: number, seed: number): void => { const m = p.f(), r = rng(seed * 11 + 1), n = p.lod > 2 ? 8 : 5, a = r() * 6.28, L = 6 + 8 * r(); m.mat('plain', 'bark', seed % 3 ? LOG : CHAR, { seed, wear: 1, soot: .4 }); m.limb([[0, -.5, 0], [.1, H * .6, 0], [.3, H, .1]], [.42, .32, .1], n); if (seed % 2) m.limb([[Math.cos(a) * 1.2, p.h(1, 0) + .4, Math.sin(a) * 1.2], [Math.cos(a) * L, p.h(Math.cos(a) * L, Math.sin(a) * L) + .3, Math.sin(a) * L]], [.34, .12], n, true); if (p.lod > 2) for (let i = 0; i < 4; i++) m.bar([.3, H - .2, .1], [.3 + (r() - .5) * .8, H + .5 * r(), (r() - .5) * .8], .06); };
const relay = place('sl:station', LOTS[1][1], [T.fight, T.scar, T.heal], (ch, e) => {
  const S = new Lot(e, STATION, .22), W = new Lot(e, STATION), r = rng(677), now = ch === T.fight, torn = ch >= T.fight && ch < T.heal; S.put(0, 0, 0, 26, 0, p => station(p)); const HOLES: [number, number, number][] = [[-6, 11, 2.1], [12, 9, 2.4], [-15, -4, 1.9], [4, -13, 2.2], [27, 8, 2.6], [-22, 14, 1.8], [16, -19, 2]]; HOLES.forEach(([s, t, R], i) => { S.spot(s, t, R * 2.2, EARTH, .5, .4, i); S.put(s, t, i, R * 1.4, 1, p => mound(p, i + 1, R)); });
  /* 平时：几列工蚁沿着同一条路来回 */ if (!now) for (let k = 0; k < 4; k++) { const [s, t] = HOLES[k], w = k * 1.7 + .4; for (let i = 0; i < 9; i++) S.put(s + Math.cos(w) * (3 + i * 1.5) + .4 * r(), t + Math.sin(w) * (3 + i * 1.5) + .4 * r(), w + (i % 3 ? 0 : Math.PI) + (r() - .5) * .3, .8, 2, p => ant(p, .5, i + k * 20)); }
  if (torn) { /* 翻出来的泥是黑褐色的 */ const strip = (k: number): P[] => { const o: P[] = []; for (let i = 0; i <= 28; i++) o.push([-(84 * k + 18 * noise2(i / 3, 1, 83)), 52 * k - i / 28 * (52 * k + 505 * (.96 + .04 * k))]); for (let i = 28; i >= 0; i--) o.push([84 * k + 18 * noise2(i / 3, 9, 84), 52 * k - i / 28 * (52 * k + 505 * (.96 + .04 * k))]); return o; }; for (const [k, a] of [[1.22, .4], [1.08, .45], [.95, .5]]) W.area(strip(k), EARTH, a);
    for (let i = 0; i < 210; i++) { const u = (r() * 2 - 1) * 96, v = -40 + 560 * r(), x = STATION[0] + u, z = STATION[1] - v; if (scar(x, z) < .4) continue; W.put(u, -v, r() * 6.28, 7, 1, p => snapped(p, 1 + 6 * r0(i) ** 2, i + 1)); } for (let i = 0; i < 46; i++) { const u = (r() * 2 - 1) * 74, v = 24 + 470 * r(); crater(W, u, -v, 2.6 + 3.4 * r(), i + 3, now ? .7 : .3); } for (let i = 0; i < 90; i++) { const u = (r() * 2 - 1) * 84, v = -30 + 530 * r(); W.spot(u, -v, 7 + 14 * r(), [EARTH, CHAR, jig(EARTH, 1.25)][i % 3], .5, .5, i); } }
  if (!now) return; /* 677 章夜里：两辆履带车背靠背，蚁群从洞里涌出来 */ for (const [s, t, a, k] of [[-34, 30, -.7, 1], [-41, 21, -.5, 2]] as const) S.put(s, t, a, 5, 1, p => husky(p, k, 1)); people(S, [[-28, 25, 14, 7, 'worker'], [-38, 15, 12, 6, 'worker'], [-46, 32, 8, 5, 'worker']], 677); for (let i = 0; i < 190; i++) { const [s, t] = HOLES[i % 7], u = r() ** .7, x = s + (-24 - s) * u + (r() - .5) * 15, z = t + (18 - t) * u + (r() - .5) * 15, dead = r() < .3 + .35 * u, k = r() < .45 ? .95 : .52; S.put(x, z, Math.atan2(18 - t, -24 - s) + (r() - .5) * 1.1, 1.4, 2, p => ant(p, k, i + 100, dead)); }
});
/** 滨海港区：码头只剩浪里的沉箱和断桩；669 章起搜索队来捡东西 */
const port = place('sl:port', LOTS[2][1], [T.found, T.comb, T.fight], (ch, e) => {
  const r = rng(669), S = new At(e, PORT, 0, () => 0); for (let i = 0; i < 24; i++) { const s = -430 + i * 47 + (r() - .5) * 22, x = PORT[0] + s; let z = 200; while (z < 620 && flat(x, z) > -.6 - 1.2 * r0(i)) z += 4; S.put(s, z - PORT[1], (r() - .5) * .6, 9, 0, p => caisson(p, i + 1)); } for (const [s, n] of [[-250, 11], [150, 15], [520, 9]] as const) { const x = PORT[0] + s; let z = 180; while (z < 620 && flat(x, z) > .6) z += 4; const Q = new At(e, [x, z], Math.PI / 2 + .1 * (n % 3 - 1), flat); Q.put(0, 0, 0, n * 5, 1, p => piles(p, n, n)); }
  if (ch >= T.comb && ch < T.fight) { const L = new Lot(e, [330, 236]); people(L, [[0, 0, 5, 6, 'worker'], [14, 9, 3, 4, 'worker']], 669); L.put(4, -5, .4, 2.4, 1, p => { const m = p.f(); for (let i = 0; i < 6; i++) crate(m, (i % 3) * 1.2 - 1.2, Math.floor(i / 3) * 1.1, .5, .5, .42, C.plank, 0, i); }); }
});
/** 散在全城的公路和排水系统残块 */
const rest = place('sl:rest', [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], [T.found], (_ch, e: Era) => {
  const r = rng(66), S = new Lot(e, [0, 0]), L = len(VIADUCT); for (let s = 20, i = 0; s < L; s += 27, i++) { if (noise2(i * .31, 4, 81) < -.18) continue; const { p: q, a } = walk(VIADUCT, s), y = flat(q[0], q[1]); if (y < 1) continue; const deck = noise2(i * .31, 4, 81) > .16 ? 1.5 + r() : 0; S.put(q[0], q[1], a, 20, 0, p => pier(p, 10.5 + 2 * r0(i), i + 1, deck)); }
  ROADS.forEach((q, k) => { const l = len(q); for (let s = 60 + 90 * r(), i = 0; s < l; s += 70 + 150 * r(), i++) { const { p: c, a } = walk(q, s); if (flat(c[0], c[1]) < 1 || pitD(c[0], c[1]) < 40) continue; S.put(c[0], c[1], a, 14, 1, p => road(p, 3 + (i % 4), k * 40 + i + 1)); } });
  const D = len(DRAIN); for (let s = 6, i = 0; s < D - 16; s += 8.2, i++) { const { p: c, a } = walk(DRAIN, s), g = i % 13 === 5; if (g) { const Y = bed(s); new At(e, c, a, () => Y).put(0, 0, 0, 9, 1, p => drain(p, i + 1, true)); } else S.put(c[0], c[1], a, 7, 1, p => drain(p, i + 1, false)); }
});
/** 只留范围、不留外轮廓：从很远处看，引擎会把外轮廓涂成一整块水泥色 */
const city: Place = { ...rest, poly: [] };
export const shilong: SiteDef = { id: 'shilong', siteKey: SITE, bounds: BOX, top: 30, changesAt: [T.found, T.found + 1, T.comb, T.fight, T.scar, T.heal], open: (): Site => {
  const out = (x: number, z: number) => Math.hypot((x - O[0]) / RX, (z - O[1]) / RZ) + .06 * wn(x, z, 260, 3); return {
    center: [0, 0], weight: (x, z) => 1 - smooth(.84, 1, out(x, z)), plain: flat,
    ground(x, z, g) {
      const h = lay(x, z), d = pitD(x, z), q = near(DRAIN, x, z); g.h = h; g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; if (h < -.5 && d > 14) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } g.veg = smooth(.6, 3, h) * (1 - .62 * seam(x, z));
      if (d < 14) { g.veg = 0; g.surf = Surf.Mud; g.surfW = .9 * smooth(13, 10.6, d); if (d < PIT.r + 2.4) g.water = flat(PIT.x, PIT.z) - PIT.water; } else if (d < 30) g.veg *= smooth(13, 28, d) * .7; if (q.d < 12) { g.veg *= smooth(4, 8, q.d); if (q.d < 4.4) { g.surf = Surf.Mud; g.surfW = .85; const w = bed(q.s) + .42; if (w > .1) g.water = w; } } const sh = 1.15 + .5 * noise2(x / 21, z / 21, 85); if (h < sh && d > 14 && q.d > 14) { g.surf = Surf.Sand; g.surfW = clamp((sh + .25 - h) * 2.2); } const s = Math.hypot(x - STATION[0], z - STATION[1]); if (s < 46) g.veg *= smooth(22, 46, s + 8 * noise2(x / 9, z / 9, 82));
    },
    region: [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], lines: [], /* 没有通用的街坊。写成 Z.Place 的话，中心落在场地里的一整块荒地都会被涂成场地的底色 */ zone: () => Z.Wild, dense: () => 0, wild: () => 1, ruin: () => 1, places: [pit, relay, port, city] as Place[], place: inside, lit: (id, ch) => id === 'sl:station' && ch === T.fight,
  };
}, patches: [{ id: 'shilong:scar', siteKey: SITE, bounds: [STATION[0] - 130, STATION[1] - 560, STATION[0] + 130, STATION[1] + 60], order: 40, changesAt: [T.fight, T.heal], apply(x, z, ch, g) { if (ch < T.fight || ch >= T.heal) return; const k = scar(x, z); if (k <= 0) return; g.veg *= 1 - .97 * k; if (k > .3) { g.surf = Surf.Dirt; g.surfW = Math.max(g.surfW, k * .9); } } }] };
