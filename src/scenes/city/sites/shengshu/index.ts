// 生命之树：薯条港以北约一百公里，森林正中央（1028）。龙蜥一尾巴扫倒上百米宽的林子（1028）；树周围的草木清空，只剩它自己立在空地上（1029）；
// 一群人围着龙蜥看（1030）；空地上摆满成桶、成车的食物，像自助餐（1031）。1028 章以前这里和别处一样是密林。
// 推测的：空地的大小和形状，扫倒的林子朝哪边，食物怎么摆；1034 章起空地重新长草。
import { Surf, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { bushes, crate, oil, Site as Lot, tent, truck } from '../../north/kit.ts';
import { shrub, tree } from '../../roads.ts';
import type { P } from '../../poly.ts';
import { Z, within, wn, type Site, type SiteDef } from '../../site.ts';
import { HUE, K, MC, T, jig, mx, type Pen } from '../haiya1/lib.ts';
import { people } from '../xizhou/folk.ts';
import { dem } from './dem.ts';
import { longxi } from './longxi.ts';
import { HIGH, giant } from './tree.ts';

const SITE = 'll:103.862,2.19', BORN = 1028, BARE = 1029, FEAST = 1031, GREEN = 1034, S0 = 620;
const TAU = 6.28318, edge = (w: number) => 232 + 46 * noise2(Math.cos(w) * 1.6, Math.sin(w) * 1.6, 81) + 22 * noise2(Math.cos(w) * 5, Math.sin(w) * 5, 82);
/** 两次甩尾扫出来的扇形：朝向、从哪里到哪里、半张角 */
const SWEEP: [number, number, number, number][] = [[2.05, 190, 430, .2], [3.35, 200, 385, .19]];
const swept = (x: number, z: number): number => { const d = Math.hypot(x, z), a = Math.atan2(z, x); let k = 0; for (const [w, d0, d1, h] of SWEEP) { let e = Math.abs(a - w); if (e > Math.PI) e = TAU - e; k = Math.max(k, smooth(h + .03, h - .03, e + .05 * noise2(x / 23, z / 23, 83)) * smooth(d1 + 14, d1 - 14, d + 26 * noise2(x / 31, z / 31, 84)) * smooth(d0 - 60, d0 - 20, d)); } return k; };
const open = (x: number, z: number): number => { const d = Math.hypot(x, z); return Math.max(smooth(14, -14, d - edge(Math.atan2(z, x)) + 9 * noise2(x / 17, z / 17, 85)), swept(x, z)); };
/** 树脚下的地拱起来几米：母巢本来就在下面 */
const lay = (x: number, z: number): number => dem(x, z) + 3.6 * smooth(78, 12, Math.hypot(x, z));
const clear: TerrainPatch = { id: 'shengshu:clear', siteKey: SITE, bounds: [-S0, -S0, S0, S0], order: 40, changesAt: [BORN, BARE, GREEN], apply(x, z, ch, g) {
  if (ch < BORN) return; const k = open(x, z); if (k <= 0) return; const n = noise2(x / 38, z / 38, 86) + .5 * noise2(x / 11, z / 11, 87); g.veg *= 1 - k * (ch < GREEN ? .985 : .95); g.surf = ch < GREEN ? Surf.Dirt : n > .75 ? Surf.Dirt : Surf.Grass; g.surfW = Math.max(g.surfW * (1 - k), k * .9);
} };

const LEAF = mx(MC.olive, MC.alloy, .02, .98), LOG = mx(mx(MC.soil, MC.concrete, .3), MC.graphite, .2, .82), EARTH = mx(mx(MC.soil, MC.graphite, .3), MC.rust, .08, .62), DUFF = mx(mx(MC.soil, MC.olive, .45), MC.graphite, .15, .7), FOOD = [mx(MC.rust, MC.soil, .3), mx(MC.straw, MC.sand, .3), mx(MC.olive, MC.straw, .4, 1.1), mx(mx(MC.hazard, MC.soil, .55), MC.sand, .2), mx(MC.ceramic, MC.sand, .4)];
/** 扫倒的树：都朝甩尾的方向倒，带着翻起来的土盘；刚倒时叶子还是绿的 */
function felled(p: Pen, L: number, seed: number, fresh: boolean): void {
  const m = p.f(), r = rng(seed * 13 + 1), y = (s: number, t = 0) => p.h(s, t) + .45, n = p.lod > 2 ? 9 : p.lod > 1 ? 6 : 4; m.mat('plain', 'bark', jig(LOG, .8 + .4 * r()), { seed, wear: .7, green: .2 }); m.limb([[-L / 2, y(-L / 2) + .7, 0], [0, y(0) + .4, 0], [L / 2, y(L / 2), 0]], [.3 + L * .013, .24 + L * .008, .12], n, true); if (p.lod < 1) return;
  m.mat('plain', 'dirt', EARTH, { seed, wear: 1 }); if (seed % 4) m.limb([[-L / 2 - .5, y(-L / 2) + .7, 0], [-L / 2, y(-L / 2) + .7, 0]], [1.7 + r(), .9], n + 2, true); m.mat('plain', 'bark', jig(LOG, .9), { seed }); for (let i = 0; i < (p.lod > 1 ? 7 : 3); i++) { const s = L * (.1 + .38 * r()), w = i * 2.4, l = 2 + r() * 3.4; m.limb([[s, y(s), 0], [s + l * .7, y(s) + Math.max(.1, Math.sin(w) * l * .7 + .6), Math.cos(w) * l]], [.13, .04], 4); }
  if (!fresh || !p.lf) return; const s = L * .34, W = p.w(s, 0); tree(m, p.lf, W[0], p.gy(W[0], W[1]) - 3.4, W[1], 7.2, r, Math.min(2, p.lod));
}
function sweepings(S: Lot, ch: number): void {
  const r = rng(1028); for (const [w, d0, d1, h] of SWEEP) for (let i = 0; i < 190; i++) { const a = w + (r() * 2 - 1) * h, d = mix(d0 - 20, d1, r() ** .8), x = Math.cos(a) * d, z = Math.sin(a) * d; if (swept(x, z) < .4 || d < edge(a) - 24 && ch >= BARE) continue; const L = 11 + r() * 15; S.put(x, z, w + 1.1 + (r() - .5) * .8, L * .7, 1, p => felled(p, L, i + 3, ch < BARE)); }
  for (let i = 0; i < 230; i++) { const a = r() * TAU, d = 74 + (edge(a) - 74) * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d, k = .25 + .5 * r() ** 2, H = ch < BARE ? 1 + 3 * r() ** 2 : .3 + .7 * r(); if (ch >= GREEN && i % 3) continue; S.put(x, z, a, 1.2, 2, p => { const m = p.f(); m.mat('plain', 'bark', jig(LOG, .9 + .3 * (i % 3)), { seed: i, wear: 1, green: ch >= GREEN ? .6 : .1 }); m.limb([[0, -.3, 0], [.05, H * .7, 0], [.1, H, .05]], [k * 1.5, k, k * .85], p.lod > 2 ? 9 : 5, true); }); } /* 树桩 */
  /* 雨林的湿泥：整片先压成深褐，再叠一层层落叶、碎枝和翻出来的新土 */ if (ch < GREEN) {
    const ring = (k: number): P[] => Array.from({ length: 72 }, (_, i) => { const w = i / 72 * TAU; return [Math.cos(w) * edge(w) * k, Math.sin(w) * edge(w) * k]; }); for (const [k, a] of [[1.12, .4], [1.06, .45], [1, .45], [.95, .5]]) S.area(ring(k), EARTH, a);
    for (const [w, d0, d1, h] of SWEEP) for (const [e, a] of [[1.22, .4], [1.08, .45], [.94, .5]]) S.area([...Array.from({ length: 9 }, (_, i): P => { const v = w + h * e * (i / 4 - 1); return [Math.cos(v) * d1 * (.96 + .04 * e), Math.sin(v) * d1 * (.96 + .04 * e)]; }), ...Array.from({ length: 9 }, (_, i): P => { const v = w + h * e * (1 - i / 4); return [Math.cos(v) * d0 * .9, Math.sin(v) * d0 * .9]; })], EARTH, a);
    for (let i = 0; i < 170; i++) { const a = r() * TAU, d = edge(a) * Math.sqrt(r()) * .98; S.spot(Math.cos(a) * d, Math.sin(a) * d, 12.5 + 17 * r(), [DUFF, jig(EARTH, .8), jig(DUFF, 1.2), mx(EARTH, MC.sand, .14), LEAF][i % 5], i % 5 === 4 ? .16 : .3, .42, i, .5 + r() * .5); }
    for (let i = 0; i < 520; i++) { const a = r() * TAU, d = 40 + (edge(a) - 40) * Math.sqrt(r()), l = 1 + 4 * r() ** 2; S.put(Math.cos(a) * d, Math.sin(a) * d, r() * TAU, l, 2, p => { const m = p.f(); m.mat('plain', 'bark', jig(LOG, .8 + .5 * (i % 4) / 4), { seed: i, wear: 1 }); m.limb([[-l, p.h(-l, 0) + .1, 0], [0, p.h(0, 0) + .2 + .1 * l, .2 * l], [l, p.h(l, 0) + .08, 0]], [.05 + .03 * l, .05 + .02 * l, .03], 5); if (i % 3 === 0 && p.lf && p.lod > 2) { const W = p.w(0, 0); shrub(p.lf, W[0], p.y - .1, W[1], .7, rng(i), false); } }); } /* 碎枝 */
  } else { /* 重新长草：深浅不一，树荫底下是苔 */ const SW = [mx(MC.olive, MC.soil, .3, .78), mx(MC.olive, MC.graphite, .22, .74), mx(MC.olive, MC.straw, .2, .84), DUFF], ring = (k: number): P[] => Array.from({ length: 72 }, (_, i) => { const w = i / 72 * TAU; return [Math.cos(w) * edge(w) * k, Math.sin(w) * edge(w) * k]; }); for (const [k, a] of [[1.1, .4], [1.02, .45], [.95, .4]]) S.area(ring(k), SW[0], a); for (const [w, d0, d1, h] of SWEEP) S.area([...Array.from({ length: 9 }, (_, i): P => { const v = w + h * 1.2 * (i / 4 - 1); return [Math.cos(v) * d1, Math.sin(v) * d1]; }), ...Array.from({ length: 9 }, (_, i): P => { const v = w + h * 1.2 * (1 - i / 4); return [Math.cos(v) * d0 * .9, Math.sin(v) * d0 * .9]; })], SW[0], .6);
    for (let i = 0; i < 260; i++) { const a = r() * TAU, d = edge(a) * Math.sqrt(r()); S.spot(Math.cos(a) * d, Math.sin(a) * d, 5 + 17 * r(), SW[i % 4], .45, .5, i, .5 + r() * .5); } for (let i = 0; i < 150; i++) { const a = r() * TAU, d = 60 + (edge(a) + 60) * r(); if (d < edge(a) * 1.1 || swept(Math.cos(a) * d, Math.sin(a) * d) > .3) bushes(S, Math.cos(a) * d, Math.sin(a) * d, 2 + 5 * r(), 11, i, .55, .7 + .7 * r()); } }
}
/** 自助餐：托盘、敞口桶、拖车，龙蜥头前空着一片（1031） */
function feast(S: Lot): void {
  const r = rng(1031); for (let i = 0; i < 26; i++) { const a = -.75 + 1.6 * r(), d = 104 + 62 * r(), x = Math.cos(a) * d, z = Math.sin(a) * d, q = i % 4; S.put(x, z, r() * TAU, 4, 1, p => {
    const m = p.f(), g = rng(i * 7 + 2); if (q < 2) { for (let k = 0; k < 9; k++) { const s = (k % 3 - 1) * .8 + (g() - .5) * .2, t = (Math.floor(k / 3) - 1) * .8; oil(m, s, t, jig([HUE.union, MC.vaultBlue, MC.alloy][k % 3], .8), k + i, p.lod > 2 ? 12 : 6); if (p.lod > 1) { m.mat('plain', 'gravel', FOOD[(k + i) % 5], { seed: k }); m.limb([[s, .86, t], [s, 1.02 + .14 * g(), t]], [.27, .1], 8, true); } } } else if (q === 2) { for (let k = 0; k < 7; k++) crate(m, (k % 3 - 1) * 1.15, Math.floor(k / 3) * 1.1 - 1, .5, .55 + .3 * g(), .45, T.plank, 0, k); } else { m.mat('plain', 'gravel', FOOD[i % 5], { seed: i, wear: .4 }); const n = p.lod > 1 ? 14 : 7; m.limb([[0, -.2, 0], [0, .7, 0], [.1, 1.5 + g(), 0]], [2.6, 1.7, .2], n); }
  }); }
  for (let i = 0; i < 9; i++) { const a = -.95 + .24 * i, d = 176 + 12 * (i % 3); S.put(Math.cos(a) * d, Math.sin(a) * d, a + Math.PI + .3 * (i % 2 ? 1 : -1), 6, 1, p => truck(p, { c: [K.olive, HUE.union, T.khaki][i % 3], load: i % 2 ? 'crates' : 'canvas', seed: 1031 + i })); }
  for (let i = 0; i < 7; i++) { const a = 1.25 + i * .13, d = 172 + 13 * (i % 2); S.put(Math.cos(a) * d, Math.sin(a) * d, a, 4, 1, p => tent(p, { w: 2.1, d: 2.6, h: 2.3, wallH: .5, c: [T.khaki, T.olive, T.bag][i % 3], seed: i })); }
}
const LOT: P[] = Array.from({ length: 40 }, (_, i) => { const w = i / 40 * TAU, s = SWEEP.reduce((k, [a, , d1, h]) => { let e = Math.abs(w - a); if (e > Math.PI) e = TAU - e; return Math.max(k, e < h + .16 ? d1 + 30 : 0); }, 0), d = Math.max(306, s); return [Math.cos(w) * d, Math.sin(w) * d]; });
const grove: Place = place('ss:tree', LOT, [BORN, BARE, 1030, FEAST, 1032, GREEN], (ch, e: Era) => {
  if (ch < BORN) return; const S = new Lot(e, [0, 0]); giant(S); sweepings(S, ch);
  /* 1028 章龙蜥站着，低头舔树根；第二天起趴在树根旁打盹 */ if (ch < BARE) S.put(-82, 34, -.42, 26, 0, p => longxi(p, 'stand')); else S.put(74, 40, -.5, 22, 0, p => longxi(p, 'lie'));
  if (ch === BARE) { people(S, [[112, 26, 2, 3, 'corp'], [131, 6, 3, 4, 'worker']], 1029); S.put(150, -18, .7, 4, 1, p => { const m = p.f(); m.mat('plain', 'plaster', mx(MC.canvas, MC.olive, .4), { seed: 2, wear: .3 }); for (let i = 0; i < 9; i++) m.limb([[-3.6 + i * .9, p.h(-3.6 + i * .9, -2.8) + .1, -2.8], [-3.4 + i * .86, p.h(0, 0) + .25 + .3 * (i % 3) * .5, 0], [-3.7 + i * .9, p.h(0, 2.6) + .08, 2.6]], [.42, .5, .3], 5, true); }); } /* 落地的降落伞 */
  if (ch === 1030) people(S, [[118, 34, 12, 7, 'worker'], [124, 62, 9, 6, 'civ'], [106, 78, 6, 4, 'worker']], 1030);
  if (ch === FEAST) { feast(S); people(S, [[128, 20, 26, 16, 'worker'], [118, 72, 22, 14, 'civ'], [150, 46, 30, 18, 'worker'], [142, -26, 20, 13, 'civ'], [96, 104, 16, 10, 'worker'], [168, 88, 14, 12, 'corp']], 1031); }
  if (ch >= GREEN) people(S, [[126, 44, 3, 5, 'worker']], 1034);
});
const inside = within([['ss:tree', LOT]]);
export const shengshu: SiteDef = { id: 'shengshu', siteKey: SITE, bounds: [-S0, -S0, S0, S0], top: HIGH, changesAt: [BORN, BARE, 1030, FEAST, 1032, GREEN], patches: [clear], open: (): Site => {
  const out = (x: number, z: number) => Math.hypot(x, z) / S0 + .1 * wn(x, z, 160, 3); return {
    center: [0, 0], weight: (x, z) => 1 - smooth(.68, .89, out(x, z)), plain: lay, ground(x, z, g) { g.h = lay(x, z) + wn(x, z, 26, 8) * .2; g.water = -Infinity; g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; },
    region: [[-S0, -S0], [S0, -S0], [S0, S0], [-S0, S0]], lines: [], zone: (x, z) => inside(x, z) ? Z.Place : Z.Wild, dense: () => 0, wild: () => 1, ruin: () => .9, places: [grove], place: inside, lit: () => false,
  };
} };
