// 一号工业区：理想城以西七十公里，正在运转的无人工业城。布局和依据见 plan.ts。
import { Surf } from '../../../../../contracts/world.ts';
import { mix, smooth } from '../../../../shared/noise.ts';
import { Z, within, wn, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { M, add, fit, lots, pick } from '../../city.ts';
import { CLEAN, WHITE } from '../lixiang/towers.ts';
import { fab, yard } from './blocks.ts';
import { dem } from './dem.ts';
import { MARKS } from './marks.ts';
import { HUB, LINES, LOT, PAD, at, edge, hex, lift, sector } from './plan.ts';

/** 冷却塔出的水汽。[x, z, 汽柱多高, 浓淡, 从多高冒出来] */
const STEAM = [...Array(8).keys()].map((i): [number, number, number, number, number] => { const p = at(2, 3820 + 190 + Math.floor(i / 4) * 170, -470 + (i % 4) * 150); return [p[0], p[1], 260 + i * 53 % 120, .5, 140]; });
function open(): Site {
  const place = within([['i1:hub', HUB], ...Object.entries(LOT).map(([k, p]): [string, P[]] => ['i1:' + k, p])]), far = (x: number, z: number) => edge(x, z) + 380 * wn(x, z, 1900, 13);
  const plain = (x: number, z: number) => mix(Math.max(1.6, dem(x, z)) + wn(x, z, 260, 8) * .4, PAD, lift(edge(x, z)));
  return {
    center: [0, 0], plain, weight: (x, z) => { const e = far(x, z); return e < 1900 ? 1 : 1 - smooth(2100, 3700, e); },
    ground(x, z, g) { const e = edge(x, z); g.water = -Infinity; g.h = plain(x, z); if (e < 6) { g.veg = 0; g.surf = Surf.Paving; g.surfW = 1; return; } const k = smooth(20, 160, e); g.veg = k * .85; g.surf = k < .5 ? Surf.Concrete : Surf.Auto; g.surfW = k < .5 ? 1 : 0; },
    region: [[-9400, -9400], [9400, -9400], [9400, 9400], [-9400, 9400]], lines: LINES, core: (x, z) => edge(x, z) < 1900 ? 1 : 0,
    cutLine: (l, x, z) => (l.id === 'east' || l.id === 'west') ? false : l.id.startsWith('sp') ? edge(x, z) > -60 || hex(x, z) < 990 : edge(x, z) > 0, keepOut: (x, z, m) => { const e = edge(x, z); return e > -70 - Math.min(m, 6) && e < 130; },
    zone(x, z) { const e = edge(x, z); if (place(x, z)) return Z.Place; if (e > 0) return e > 160 && wn(x, z, 1400, 5) > .12 ? Z.Field : Z.Wild; return Z.Industry; },
    sizes: { [Z.Industry]: [5e5, 8.5e4], [Z.Field]: [3e5, 5e4] }, dense: (x, z) => edge(x, z) < 0 ? 1 : 0, wild: (x, z) => edge(x, z) < 0 ? 0 : .5, belt: (x, z) => edge(x, z) < 0 ? 3 : 6, ruin: () => 0, worn: () => 0, marks: () => 1, turf: (x, z) => edge(x, z) < 0 ? 0 : .5, farm: () => 'crop',
    solid: (x, z) => edge(x, z) < 0, homes: (x, z) => sector(x, z) === 5,
    fringe(m, bl, y, lod, here) { if (edge(bl.c[0], bl.c[1]) < 0) yard(m, bl, y, lod, here); },
    build(c) {
      const [x, z] = c.bl.c; if (edge(x, z) > 0 || c.bl.z !== Z.Industry) return false; const k = sector(x, z), h = hex(x, z); if (k !== 5 || h > 5100 && c.r() < .6) return fab(c, k, h > 5000 ? .8 : 1);
      for (const q of lots(c.bl.lot, 9500, 20, c.r)) { if (c.r() < .22) continue; const f = fit(q, 42, 15 + c.r() * 5, .8); if (f && f.b > 9) add(c, f, 26 + c.r() * c.r() * 90, M.Custom, 'plain', { ...CLEAN, tag: 'fabHome', dir: 5, mat: 'concrete', tint: pick(c.r, WHITE), rtint: WHITE[1], lit: .85, seed: Math.floor(c.r() * 65535) }); } return true;
    },
    places: MARKS, place,
  };
}
export const yjind1: SiteDef = { id: 'yjind1', siteKey: 'll:122.55,31.2', bounds: [-11600, -11600, 11600, 11600], top: 330, changesAt: [], smoke: [{ at: STEAM, from: 0, to: 1e9, steam: true, R: 900 }], open };
