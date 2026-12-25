// 天庭号空间站残骸（657–1074）：斜插在海床里的银色圆盘，被母巢的触须缠满。规划和依据见 plan.ts；水下的灯、海面上的科考船在 src/scenes/shanhu/posts.ts。
import { Surf } from '../../../../../contracts/world.ts';
import { rng } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { At } from '../haiya1/lib.ts';
import { rock } from '../shanhu/life.ts';
import { habitat, lead, mast, pod, rig } from './camp.ts';
import { cut, lump, strand, strands, web } from './hive.ts';
import { ALL, BOX, CAMP, CHUNK, CUT, DEEP, GAP, MASTS, RI, SITE, T, W, W2, bed, reach, under, wild } from './plan.ts';
import { disc, harm, hub, ringSeg, shard, spoke, tower } from './wreck.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUGE: [number, number] = [4e6, 4e6], open = (p: Place): Place => ({ ...p, poly: [] }), TAU = Math.PI * 2;
/** 这一处整个埋在地里，不用画 */ const sunk = (r: number, a: number, h: number): boolean => { const q = W(r, a, h); return q[1] < bed(q[0], q[2]) - DEEP - 4; };
export const wreck: Place = place('tt:wreck', region, [], (_ch, e) => {
  const S = new At(e, [0, 0], 0, bed), N = 24, d = TAU / N; for (let i = 0; i < N; i++) { const a0 = i * d, a1 = a0 + d, am = a0 + d / 2, off = am > GAP[0] && am < GAP[1], [x, , z] = (off ? W2 : W)(241, am, 0); if (!off && sunk(RI, am, 34) && sunk(257, am, 34) && sunk(231, am, 34)) continue; S.put(x, z, 0, 50, 0, p => ringSeg(p, off ? W2 : W, a0, a1, i * 9 + 1, [Math.abs(a0 - (off ? GAP[0] : GAP[1])) < .01, Math.abs(a1 - (off ? GAP[1] : GAP[0])) < .01])); }
  for (let i = 0; i < 12; i++) { const a0 = i * Math.PI / 6, am = a0 + Math.PI / 12, [x, , z] = W(130, am, 0); if (sunk(60, am, 16) && sunk(190, am, 12)) continue; S.put(x, z, 0, 92, 0, p => disc(p, W, a0, a0 + Math.PI / 6, i * 17 + 3)); }
  for (let i = 0; i < 6; i++) for (const [r0, r1] of [[47, 130], [130, 213]]) { const a = Math.PI / 6 + i * Math.PI / 3, [x, , z] = W((r0 + r1) / 2, a, 20); if (!(sunk(r0, a, 20) && sunk(r1, a, 18))) S.put(x, z, 0, 48, 1, p => spoke(p, W, a, r0, r1, i * 5 + (r0 > 100 ? 2 : 1))); }
  { const [x, , z] = W(0, 0, 40); S.put(x, z, 0, 60, 0, p => hub(p, W)); } S.put(-120, 318, .7, 34, 0, tower);
  /* 碎片：断口底下和坠落方向上最密 */ const r = rng(657); for (let i = 0; i < 300; i++) { const near = i < 120, a = r() * TAU, q = near ? 20 + 90 * Math.sqrt(r()) : 278 + 190 * r() ** 1.4, x = (near ? CHUNK.x - 14 : 0) + Math.cos(a) * q, z = (near ? CHUNK.z - 40 : 0) + Math.sin(a) * q, R = Math.hypot(x, z), b = r() * TAU; if (R < 276 && under(x, z)[0] < 60 || R > 520) continue; S.put(x, z, b, 11, r() < .3 ? 1 : 2, p => shard(p, i)); }
  for (let i = 0; i < 90; i++) { const a = r() * TAU, q = 330 + 190 * r(), h = 1 + 5 * r() ** 2.4; S.put(Math.cos(a) * q, Math.sin(a) * q, 0, h * 1.3, h > 3 ? 1 : 2, p => rock(p.f(), p.lod, 0, 0, 0, h, i + 40)); }
});
export const nest: Place = place('tt:hive', region, [], (_ch, e) => {
  const S = new At(e, [0, 0], 0, bed), Q = strands(); for (const [l, min, n] of [[Q.big, 0, 28], [Q.coil, 1, 32], [Q.hang, 1, 60], [Q.web, 3, 60]] as const) for (const s of l) for (const c of cut(s, n)) { if (c.s.p.every(v => v[1] < bed(v[0], v[2]) - DEEP - 4)) continue; S.put(c.x, c.z, 0, c.r, min, p => strand(p, c.s)); }
  /* 肉块：堵着破口的最大，别处零散趴着 */ const r = rng(667), put = (rr: number, a: number, h: number, R: number, H: number, k: number, min: number) => { const [x, y, z] = W(rr, a, h); if (y > bed(x, z) - DEEP - H * .4) S.put(x, z, 0, R * 2.2, min, p => lump(p, R, H, k, y)); };
  for (const [x, z, R] of [[96, -66, 25], [20, 118, 20], [168, 40, 17], [-52, -120, 21], [110, -48, 14], [6, 104, 13], [40, 30, 22], [-30, 38, 17]]) put(Math.hypot(x, z), Math.atan2(z, x), Math.hypot(x, z) < 52 ? 30 : 11, R, R * .62, Math.round(x + 200), 0); for (let i = 0; i < 46; i++) { const a = r() * TAU, rr = r() < .6 ? 54 + r() * 130 : 222 + r() * 30, bad = harm(rr, a, 12), R = (2 + r() * 4.6) * (1 + bad * .7); if (rr > 200 && a > GAP[0] - .04 && a < GAP[1] + .04) continue; put(rr, a, rr > 200 ? 32.6 : 12.4, R, R * (.45 + r() * .3), i * 5 + 2, R > 4 ? 1 : 2); }
  /* 圆盘和外环之间的肉膜 */ for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r() * .1, w = .1 + r() * .16; if (r() < .25 || a + w > GAP[0] - .05 && a < GAP[1] + .05 || sunk(200, a + w / 2, 8)) continue; const [x, , z] = W(203, a + w / 2, 10); S.put(x, z, 0, 36, 1, p => web(p, a, a + w, i)); }
});
export const camp: Place = place('tt:camp', region, ALL, (ch, e) => {
  if (ch < T.survey) return; const S = new At(e, [0, 0], 0, bed); MASTS.forEach(([x, z, a], i) => { S.put(x, z, a, 10, 1, p => mast(p, i)); const dx = CAMP[0] - x, dz = CAMP[1] - z, L = Math.hypot(dx, dz); if (i < 5) for (let k = 0, n = Math.ceil(L / 60); k < n; k++) S.put(x + dx * (k + .5) / n, z + dz * (k + .5) / n, 0, L / n / 2 + 3, 2, p => lead(p, dx / n, dz / n, i * 9)); });
  S.put(CAMP[0], CAMP[1], 1.2, 16, 0, p => habitat(p, 0)); S.put(CAMP[0] + 24, CAMP[1] + 13, 1.0, 16, 0, p => habitat(p, 1)); S.put(CAMP[0] - 21, CAMP[1] - 8, 2.7, 6, 1, p => pod(p, 0)); S.put(322, 176, 3.4, 6, 1, p => pod(p, 1, 11)); S.put(214, 246, 4.2, 6, 1, p => pod(p, 2, 17)); if (ch >= T.works) { S.put(CUT[0], CUT[1], 1.21, 46, 0, rig); S.put(CUT[0] - 6, CUT[1] + 52, 1, 6, 1, p => pod(p, 3)); S.put(CAMP[0] + 30, CAMP[1] - 16, 1.4, 18, 0, p => habitat(p, 2)); }
});
export const tianting: SiteDef = { id: 'tianting', siteKey: SITE, bounds: [...BOX], top: 130, sunk: true, changesAt: ALL, open: (): Site => ({
  center: [0, 0], weight: reach, plain: bed, ground(x, z, g) { g.h = bed(x, z); g.water = -Infinity; g.veg = 0; g.surf = Surf.Reef; g.surfW = wild(x, z); }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => 0, ruin: () => 0, worn: () => 0,
  places: [wreck, nest, camp].map(open), place: (x, z, m) => Math.hypot(x, z) < 268 + m ? 'tt:wreck' : undefined, lit: () => false,
}) };
