// 水坝城：跃马行省最大的聚居地（528 起）→ 和联盟建交（659）→ 城主下台（约 910）→ 水坝联盟（950）。规划和依据见 plan.ts。
import type { GroundX } from '../../../../shared/terrain.ts';
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { clamp } from '../../../../shared/noise.ts';
import { build, fringe } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, LINES, REGION, SITE, T, alleyAt, denseAt, lakeSide, lotAt, mainD, outAt, plain, riverD, slopeAt, wallAt, ward, weightAt, zoneAt } from './plan.ts';

const open = (): Site => ({
  center: [-585, -330], weight, ground, plain, river: riverD, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, wry: 9, debris: false, yards: false, fringe,
  pave: () => 9999, cutLine: (l, x, z) => weightAt(x, z) < .999 || riverD(x, z) < 7 || lakeSide(x, z) > .3 && l.id !== 'shang' || z < -480 && x < 520 && x > -1360 && Math.abs(wallAt(x, z)) < 8 && l.id !== 'xi' && l.id !== 'dong', trail: (x, z) => riverD(x, z) > 40 && outAt(x, z) > 60 && slopeAt(x, z) < .25 && lakeSide(x, z) < .1,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, wild: (x, z) => { const w = ward(x, z); return w === 'far' ? slopeAt(x, z) > .2 ? .85 : .45 : w === 'field' ? .24 : w === 'slum' ? .14 : clamp(.03 + .06 * wn(x, z, 380, 29)); }, turf: (x, z) => { const w = ward(x, z); return w === 'field' ? .4 : w === 'far' ? .6 : .04; }, ruin: () => 0, full: (x, z) => mainD(x, z) < 60 && outAt(x, z) < -60, worn: () => .22, marks: () => 0, cars: 0, keepOut: (x, z) => riverD(x, z) < 18 || weightAt(x, z) < .985 || lakeSide(x, z) > .02,
  sizes: { [Z.OldRes]: [1e9, 1.5e4], [Z.Field]: [1e9, 2.6e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 5e4] },
  farm: (x, z) => ward(x, z) === 'field' ? 'crop' : 'none', build, places, place: lotAt, lit: () => true,
});
const at = new Set<number>([...Object.values(T), ...smoke.flatMap(f => [f.from, f.to]), ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const shuiba: SiteDef = { id: 'shuiba', siteKey: SITE, bounds: BOX, top: 70, patches: [{ id: 'shuiba:still', siteKey: SITE, bounds: [BOX[0], BOX[1], -500, -1300], order: 40, apply(x, z, _ch, g) { const f = (g as GroundX).flow; if (f && lakeSide(x, z) > .5 && weightAt(x, z) > 0) { f.fall = -1; f.d = 1e9; } /* 原来的河沉在水库底下，水面上不再按急流画 */ } }], changesAt: [...at].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), smoke, open };
