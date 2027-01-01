// 薯条港海床上的涡轮阵（717 起）。规划和依据见 plan.ts；转着的叶轮在 src/scenes/shanhu/flow.ts。
import { Surf } from '../../../../../contracts/world.ts';
import { rng } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { At } from '../haiya1/lib.ts';
import { rock } from '../shanhu/life.ts';
import { C, unit } from '../yangliu/parts.ts';
import { suit, tug } from './crew.ts';
import { hub } from '../yangliu/index.ts';
import { BOX, CABLES, HUBS, SITE, T, UNITS, bed, reach, turning, unitD, wild } from './plan.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUGE: [number, number] = [4e6, 4e6], open = (p: Place): Place => ({ ...p, poly: [] });
const works: Place = place('cl:works', region, [T.start, T.full], (ch, e) => {
  if (ch < T.start) return; const S = new At(e, [0, 0], 0, bed); for (const u of UNITS) if (turning(u, ch)) S.put(u.x, u.z, u.a, 12, 0, p => unit(p, u, 'new')); else S.put(u.x, u.z, u.a, 9, 1, p => { /* 还没装的先浇好枕梁 */ const m = p.f(); m.mat('plain', 'concrete_worn', C.conc, { wear: .3 }); for (const g of [-1, 1]) m.box(0, -2, g * 2.1, 7.6, .55, .9); });
  S.put(HUBS[0], HUBS[1], 0, 26, 0, p => hub(p, false));
  /* 三台机组跟前有人检修 */ for (const i of [8, 11, 20]) { const u = UNITS[i], c = Math.cos(u.a), d = Math.sin(u.a), q = (s: number, t: number): P => [u.x + c * s - d * t, u.z + d * s + c * t], a = q(-4, -9.5), b = q(-8.4, -4.6), e = q(5.2, -7); S.put(a[0], a[1], u.a + .6, 3.4, 1, tug); S.put(b[0], b[1], u.a + .2, 1, 2, p => suit(p, true)); S.put(e[0], e[1], u.a - .7, 1, 2, p => suit(p, false)); }
  for (const l of CABLES) for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 40); for (let k = 0; k < n; k++) { const u0 = k / n, u1 = (k + 1) / n, at = (u: number): P => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], c = at((u0 + u1) / 2), y = bed(c[0], c[1]); S.put(c[0], c[1], 0, 24, 1, p => { const m = p.f(); m.mat('plain', 'concrete', C.cable, { wear: .3 }); m.limb([0, 1, 2, 3, 4].map(j => { const q = at(u0 + (u1 - u0) * j / 4); return [q[0] - c[0], bed(q[0], q[1]) - y + .18, q[1] - c[1]] as [number, number, number]; }), [.24, .24, .24, .24, .24], p.lod > 1 ? 6 : 4); if (p.lod > 1) { /* 压住电缆的混凝土块 */ const q = at(u0), h = bed(q[0], q[1]) - y; m.mat('plain', 'concrete_worn', C.conc, { wear: .4, green: .2 }); m.box(q[0] - c[0], h - .3, q[1] - c[1], .9, h + .62, .9); } }); } }
});
const stones: Place = place('cl:rock', region, [], (_ch, e) => { const S = new At(e, [0, 0], 0, bed), r = rng(992); for (let i = 0; i < 180; i++) { const a = r() * 6.283, q = 40 + 360 * Math.sqrt(r()), x = Math.cos(a) * q, z = Math.sin(a) * q, h = .8 + 3.4 * r() ** 3; if (unitD(x, z) > 11 + h * 1.4) S.put(x, z, 0, h * 1.3, h > 2 ? 1 : 2, p => rock(p.f(), p.lod, 0, 0, 0, h, i)); } });
export const chaoliu: SiteDef = { id: 'chaoliu', siteKey: SITE, bounds: [...BOX], top: 24, sunk: true, changesAt: [T.start, T.full], open: (): Site => ({
  center: [0, 0], weight: reach, plain: bed, ground(x, z, g) { g.h = bed(x, z); g.water = -Infinity; g.veg = 0; g.surf = Surf.Reef; g.surfW = wild(x, z); }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => 0, ruin: () => 0, worn: () => 0,
  places: [works, stones].map(open), place: (x, z, m) => unitD(x, z) < 12 + m ? 'cl:works' : undefined, lit: () => false,
}) };
