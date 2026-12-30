// 血山山脚的洞口。写到的：山体里坑道四通八达，变种人从洞里往外打（743、746–749）；749 章打下来。洞口在哪一面、多大、门前摆什么是推测。
// 里面的剖面见 vaults/jc/xs.ts，山形和门前的平地见 land.ts。坐标：米，x 向东、z 向南。
import { place, type Place } from '../../kit.ts';
import { crate, face, junk, log, razor, stump, tent } from '../../north/kit.ts';
import { smooth } from '../../../../shared/noise.ts';
import { AT, MX } from '../../../../vaults/jc/xs.plan.ts';
import { Z, type Site as Plan, type SiteDef } from '../../site.ts';
import { rock } from '../duanren/index.ts';
import { person } from '../xizhou/folk.ts';
import { HUE, K, MC, Pen, Site, jig, mx, rng, type P, type RGB } from '../xizhou/lib.ts';
import { land, SITE, slope } from './land.ts';
const { sin, cos, PI, abs, max } = Math, X = AT.x, Y = AT.z - MX, ROCK: RGB = mx(MC.concrete, MC.soil, .16, .56), RAG: RGB = mx(MC.rust, K.dark, .3, .8);
/** 749 打下来；763 以后没人守 */ const T = { taken: 749, left: 763 } as const;
/** 洞口：五米宽、四米多高。t 朝洞外 */
function mouth(p: Pen, ch: number): void {
  const m = p.f(), r = rng(749), R = 2.7, H = 4.3, n = p.lod > 2 ? 18 : p.lod > 1 ? 11 : 6, y = p.h(0, 4) - .2, held = ch < T.taken;
  m.mat('plain', 'concrete', [.006, .006, .007], { wear: 0 }); const q = 14, E = (k: number): number[] => { const w = PI * k / q; return [cos(w) * R * 1.1, y - .3 + sin(w) * H * 1.06, .5]; }; for (let k = 0; k < q; k++) face(m, [E(k), E(k + 1), [0, y - .3, .5]], [0, 0, 1]);
  /* 洞沿一圈大石头，外圈嵌进山坡 */ const N = 13; for (let k = 0; k <= N; k++) { const w = PI * (k / N * 1.06 - .03), e = 1 + r() * .75, g = R + e * .6; m.mat('plain', 'rock_mossy', jig(ROCK, .85 + r() * .3), { seed: k, wear: .8, soot: held ? .35 : .2, green: .1 }); rock(m, [cos(w) * g, y + max(-.1, sin(w) * (H + e * .5)), .5 + (r() - .5) * .8], e * 1.12, 749 + k, n); if (p.lod > 1) { rock(m, [cos(w) * (g + e * 1.1), y + max(0, sin(w) * (H + e * 1.6)), -.9], e * 1.3, 790 + k, n); if (k % 2) rock(m, [cos(w) * (g + e * 2.5), y + max(0, sin(w) * (H + e * 2.7)), -2.6], e * 1.3, 830 + k, n); } }
  for (let k = 0; k < 40; k++) { const s = (k % 2 ? 1 : -1) * (R + r() * 13), t = -2 - r() * 9, e = 1 + r() ** 2 * 2.6; if (p.lod < 2 && k > 14) break; m.mat('plain', 'rock_mossy', jig(ROCK, .85 + r() * .3), { seed: k, wear: .8, green: .25 }); rock(m, [s, p.h(s, t) - e * .2, t], e, 870 + k, n); }
  if (p.lod < 1) return; for (let k = 0; k < 26; k++) { const e = .25 + r() * .55, s = (r() - .5) * 20, t = 2.4 + r() * 18; if (abs(s) < 1.8) continue; m.mat('plain', 'rock_mossy', jig(ROCK, .8 + r() * .35), { seed: k, wear: .8 }); rock(m, [s, p.h(s, t) + e * .1, t], e, 910 + k, n); }
  if (p.lod < 2) return;
  /* 撑洞口的原木 */ for (const f of [-1, 1]) { log(m, [f * 2.5, y - .4, 1.5], [f * 2.15, y + H * .93, 1.3], .21, 9, jig(K.log, .8), f + 3); log(m, [f * 3.5, y - .3, 3.4], [f * 2.3, y + H * .8, 1.5], .15, 8, jig(K.log, .7), f + 6); } log(m, [-3, y + H * .95, 1.35], [3.1, y + H * .91, 1.4], .24, 9, jig(K.log, .75), 11);
  if (!held) return;
  /* 朝外斜插的铁刺、铁皮、破布旗 */ m.mat('metal', 'rust', mx(MC.rust, MC.graphite, .35), { wear: 1, seed: 7 }); for (let k = 0; k < 26; k++) { const s = -10 + k * .8 + r() * .3; if (abs(s) < 1.9) continue; const t = 9.6 + r() * 1.2, g = p.h(s, t), h = 1.3 + r() * 1.5; m.bar([s, g - .4, t], [s + (r() - .5) * .5, g + h, t + .9], .085); } for (const f of [-1, 1]) for (let j = 0; j < 3; j++) { const s = f * (3.5 + j * 1.5), t = 8.3 - j * .5, g = p.h(s, t); m.box(s, g - .3, t, .78, g + 1.5 + (j % 2) * .35, .06, { bottom: true }); }
  for (const f of [-1, 1]) { const s = f * 4.9, t = 4.6, g = p.h(s, t); log(m, [s, g - .5, t], [s + f * .2, g + 6.4, t], .15, 8, K.log, f + 20); m.mat('plain', 'plaster', RAG, { wear: 1, seed: f + 2 }); for (let j = 0; j < 4; j++) { const a = g + 5.9 - j * .75, w = .75 - j * .1; for (const b of [-1, 1]) m.quad([[s - w, a, t + .2 + j * .05], [s + w, a - .1, t + .22 + j * .05], [s + w * .92, a - .72, t + .3 + j * .05], [s - w * .9, a - .8, t + .28 + j * .05]], [0, 0, b], [[0, 0], [1, 0], [1, 1], [0, 1]]); } log(m, [s - 1.1, g + 5.95, t + .12], [s + 1.1, g + 5.85, t + .12], .06, 6, K.log, f + 24); }
}
export const gate: Place = place('xs:dong', [[X - 60, Y - 70], [X + 60, Y - 70], [X + 60, Y + 50], [X - 60, Y + 50]], [700, T.taken, T.left], (ch, e) => {
  if (ch < 1 || ch >= 1e6) return; const S = new Site(e, [0, 0], 0), r = rng(746); S.put(X, Y, PI, 12, 0, p => mouth(p, ch));
  /* 坡上滚落的石头；打仗的那阵子还有烧剩的树桩 */ for (let i = 0; i < 46; i++) { const x = X - 52 + r() * 104, z = Y - 60 + r() * 100, R = .6 + r() ** 3 * 3.4; if (abs(x - X) < 13 && z > Y - 27 && z < Y + 12) continue; S.put(x, z, r() * 6, R * 1.4, R > 1.8 ? 1 : 2, p => { const m = p.f(); m.mat('plain', 'rock_mossy', jig(ROCK, .9 + r() * .3), { seed: i, wear: .8, green: .3 }); rock(m, [0, p.h(0, 0) + R * .1, 0], R, 950 + i, p.lod > 2 ? 14 : p.lod > 1 ? 9 : 6); }); }
  if (ch >= 700 && ch < T.left) for (let i = 0; i < 24; i++) { const x = X - 50 + r() * 100, z = Y - 58 + r() * 34; if (abs(x - X) < 13 && z > Y - 27) continue; S.put(x, z, r() * 6, 4, 2, p => { if (i % 3) stump(p, .15 + r() * .1, i); else log(p.f(), [0, p.h(0, 0) + .15, 0], [3.4, p.h(3.4, 1) + .2, 1], .15, 6, K.char, i); }); }
  if (ch >= 700 && ch < T.taken) { for (const [s, t, R] of [[-7.6, 17, 1.5], [7.8, 15.5, 1.3], [5.6, 20, 1.2]] as const) S.put(X - s, Y - t, r() * 6, 3, 2, p => junk(p, R, t)); S.put(X, Y - 21.4, 0, 9, 2, p => razor(p, 15, 21, .1)); }
  if (ch < T.taken || ch >= T.left) return; for (const [s, t, i] of [[-7.8, 8.5, 0], [-7.6, 14.5, 1], [7.9, 11, 2]] as const) S.put(X - s, Y - t, PI / 2 * (s < 0 ? 1 : -1), 4, 1, p => tent(p, { w: 3.4, d: 2.4, c: i % 2 ? HUE.white : mx(MC.alloy, MC.ceramic, .4), seed: i, lit: .4 })); for (let i = 0; i < 7; i++) S.put(X + 6.4 - r() * 2 + (i % 2) * -10, Y - 15 - r() * 5, r() * 6, 1.5, 2, p => { const m = p.f(); for (let k = 0; k < 3; k++) crate(m, (k % 2) * .9, k * .5, .42, .36, .34, K.old, (k >> 1) * .7, i + k); }); for (let i = 0; i < 11; i++) S.put(X - 5 + r() * 10, Y - 5 - r() * 15, r() * 6.283, 1, 2, p => person(p, { seed: 749 + i, kit: i % 3 ? 'worker' : 'corp', pose: i % 4 ? 'stand' : 'talk' }));
});
const B = [X - 60, Y - 70, X + 60, Y + 50] as const, region: P[] = [[B[0], B[1]], [B[2], B[1]], [B[2], B[3]], [B[0], B[3]]], none = (): number => 0, edge = (x: number, z: number): number => max(B[0] - x, x - B[2], B[1] - z, z - B[3]);
const open = (): Plan => ({ center: [X, Y], weight: (x, z) => smooth(-1, -7, edge(x, z)), ground: (x, z, g) => { g.h = slope(x, z); g.water = -Infinity; g.veg = smooth(16, 40, Math.hypot(x - X, z - Y + 10)); g.surf = 0; g.surfW = 0; }, plain: slope, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, dense: none, wild: () => .5, ruin: none, worn: none, marks: () => .5, farm: () => 'none', places: [{ ...gate, poly: [] }], place: () => undefined, lit: () => true });
export const xueshan: SiteDef = { id: 'xueshan', siteKey: SITE, bounds: [...B], top: 40, changesAt: [700, T.taken, T.left], patches: [land], smoke: [], open };
