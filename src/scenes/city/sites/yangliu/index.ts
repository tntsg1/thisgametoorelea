// 洋流发电站的海底部分（661–976）。规划和依据见 plan.ts；转着的叶轮、海面的滚筒和浮标在 src/scenes/shanhu/flow.ts。
import { Surf } from '../../../../../contracts/world.ts';
import { rng } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { At, type Pen } from '../haiya1/lib.ts';
import { rock } from '../shanhu/life.ts';
import { C, cable, kind, scrap, unit } from './parts.ts';
import { ALL, BOX, BUOY, SITE, T, UNITS, bed, reach, state, unitD, wild } from './plan.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUGE: [number, number] = [4e6, 4e6], open = (p: Place): Place => ({ ...p, poly: [] });
/** 集电站：混凝土底板上一座密封的设备舱，三排机组的电缆都接到这里。炸过以后塌了半边 */
export function hub(p: Pen, dead: boolean): void {
  const m = p.f(), L = p.lod, w = { seed: 7, wear: dead ? .9 : .4, green: dead ? .5 : .2 }; m.mat('plain', 'concrete_worn', C.conc, w); m.box(0, -2, 0, 12, .8, 8); m.mat('metal', dead ? 'rust' : 'concrete', dead ? C.old : C.white, w);
  for (const s of dead ? [-5.5] : [-5.5, 0, 5.5]) { m.limb([[s, 4, -6.4], [s, 4, -5.6], [s, 4, 5.6], [s, 4, 6.4]], [1.2, 2.3, 2.3, 1.2], L > 1 ? 16 : 8, true); if (L > 1) for (const t of [-3.6, 3.6]) m.box(s, .8, t, 2, 2.4, .4); }
  if (dead) { m.frame(p.x, p.y + 1.6, p.z, Math.cos(p.a + .5), Math.sin(p.a + .5), .4, 1); m.limb([[4, 1, -5.6], [4, 1, -5], [4, 1, 2.5]], [1.2, 2.3, 2.3], L > 1 ? 16 : 8, false); p.f(); } m.mat('plain', 'concrete', C.cable, w); if (L > 1) for (let i = 0; i < 5; i++) { const x = -9 + i * 4.4, y = (s: number, t: number) => p.h(s, t) + .2; m.limb([[x, 1.6, 6.8], [x, 1.2, 8.4], [x + 1, y(x + 1, 12), 12], [x + (i - 2) * 3, y(x + (i - 2) * 3, 24), 24]], [.2, .2, .2, .2], 5); }
}
export const works: Place = place('yl:works', region, ALL, (ch, e) => {
  const S = new At(e, [0, 0], 0, bed); for (const u of UNITS) { const st = state(u, ch); if (st) S.put(u.x, u.z, u.a, 12, 0, p => unit(p, u, st)); } S.put(-262, -8, .32, 26, 0, p => hub(p, ch >= T.blown && ch < T.build));
  /* 浮标的沉块 */ S.put(BUOY[0], BUOY[1], 0, 4, 2, p => { const m = p.f(); m.mat('plain', 'concrete_worn', C.conc, { wear: .8, green: .5 }); m.box(0, -.5, 0, 1.5, 1.3, 1.5); });
  if (ch >= T.blown) { /* 碎片和断电缆，修起来以后越来越少 */ const r = rng(4417), keep = ch < T.build ? 1 : ch < T.more ? .62 : ch < T.full ? .34 : .12; for (let i = 0; i < 330; i++) { const u = UNITS[i % 18], a = r() * 6.283, q = 9 + r() * r() * 58, x = u.x + Math.cos(a) * q, z = u.z + Math.sin(a) * q, on = r() < keep, b = r() * 6.283; if (on && unitD(x, z) > 9.5) S.put(x, z, b, 6, kind(i) === 2 || kind(i) === 0 ? 1 : 2, p => scrap(p, i)); }
    for (let i = 0; i < 74; i++) { const u = UNITS[i % 18], a = r() * 6.283, q = r() * 22, on = r() < keep; if (on) S.put(u.x + Math.cos(a) * q, u.z + Math.sin(a) * q, 0, 9, 2, p => cable(p, i, 4 + i % 5 * 1.3)); } }
});
/** 乱石：大大小小堆在机组之间 */
export const stones: Place = place('yl:rock', region, [], (_ch, e) => { const S = new At(e, [0, 0], 0, bed), r = rng(881); for (let i = 0; i < 340; i++) { const a = r() * 6.283, q = 30 + 330 * Math.sqrt(r()), x = Math.cos(a) * q, z = Math.sin(a) * q, h = 1 + 5.5 * r() ** 3; if (unitD(x, z) > 11 + h * 1.4 && Math.hypot(x + 262, z + 8) > 22) S.put(x, z, 0, h * 1.3, h > 3 ? 1 : 2, p => rock(p.f(), p.lod, 0, 0, 0, h, i)); } });
export const yangliu: SiteDef = { id: 'yangliu', siteKey: SITE, bounds: [...BOX], top: 24, sunk: true, changesAt: ALL, open: (): Site => ({
  center: [0, 0], weight: reach, plain: bed, ground(x, z, g) { g.h = bed(x, z); g.water = -Infinity; g.veg = 0; g.surf = Surf.Reef; g.surfW = wild(x, z); }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => 0, ruin: () => 0, worn: () => 0,
  places: [works, stones].map(open), place: (x, z, m) => unitD(x, z) < 12 + m ? 'yl:works' : undefined, lit: () => false,
}) };
