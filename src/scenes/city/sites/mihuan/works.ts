// 西门外的军工厂。501 章楚光打算把猎鹰王国的军工生产线搬到这片绿洲来。
// 推测：位置、厂房的样子、什么时候建好；501 章以前这里是商队歇脚的空地。
import { M } from '../../city.ts';
import { place, type Era, type Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import type { Fire } from '../../fx.ts';
import type { Ground } from '../../../../../contracts/world.ts';
import { Site } from '../xiongshi/kit.ts';
import { booth, container, crane, crate, fence, lampPost, tent, truck, well } from '../../north/kit.ts';
import { crowd } from '../honghe/lib.ts';
import { camel, goods, horse, silos, slim, wagon } from '../luoye/lib.ts';
import { smooth } from '../oasis/plan.ts';
import { person } from '../xizhou/folk.ts';
import { DARK, IRON, LIMES, MC, PAVE, PI, T as TT, floor, jig, min, mix, mx, rng } from './kit.ts';
import { T, WORK, level } from './plan.ts';

const near2 = (e: Era, f: () => void) => slim(e, f, 2), { x: X, z: Z, a: A, b: B } = WORK, rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** 厂区压平 */
export function pad(x: number, z: number, g: Ground): void { const d = Math.max(Math.abs(x - X) - A, Math.abs(z - Z) - B); if (d > 90) return; g.h = mix(g.h, level(X, Z), smooth(90, 8, d)); g.veg = min(g.veg, .1); }
const SOOT = mx(MC.concrete, MC.sand, .3, .82);
export const works: Place = place('mh:works', rect(X - A, Z - B, X + A, Z + B), [T.lost, T.war, T.works], (ch, e) => {
  const S = new Site(e, [X, Z], 0), r = rng(501); S.area(rect(-A + 4, -B + 4, A - 4, B - 4), mx(MC.sand, MC.soil, .35, .96), .88);
  if (ch < T.works) { /* 商队歇脚的地方 */ for (const s of [-90, 60]) S.put(s, 0, 0, 3, 1, p => well(p)); if (ch >= T.lost && ch < T.war) return; near2(e, () => { for (let g = 0; g < 7; g++) { const s = -230 + (g % 4) * 140 + r() * 30, t = -110 + floor(g / 4) * 190 + r() * 30; for (let i = 0; i < 6; i++) { const a = i * 1.05; S.put(s + Math.cos(a) * 15, t + Math.sin(a) * 15, a + PI / 2, 6, 2, p => tent(p, { w: 3.6, d: 2.8, c: [TT.khaki, TT.tarp, mx(MC.canvas, MC.rust, .3)][(i + g) % 3], seed: i + g * 7 })); } for (let i = 0; i < 9; i++) S.put(s + 26 + (i % 3) * 4, t - 6 + floor(i / 3) * 6, i, 3, 2, p => camel(p, { seed: i + g * 9, lie: i % 2 === 0, load: i % 3 === 0 })); S.put(s, t, g, 3, 2, p => goods(p, 'box', g)); S.put(s - 24, t, 1, 4, 2, p => wagon(p, g)); crowd(S, [[s, t, 9, 13]], g); } }); return; }
  /* 六座锯齿顶的大车间、锻压车间、宿舍、办公楼 */ S.area(rect(-A + 30, -14, A - 30, 14), PAVE, .95); S.area(rect(-9, -B + 6, 9, B - 6), PAVE, .95); for (let i = 0; i < 6; i++) { const s = (i % 3 - 1) * 118 + (i % 3 - 1) * 8, t = i < 3 ? -72 : 78, sd = i * 11; S.bld(s, t, 50, 24, 9.5, M.Shed, 'shed', i % 2 ? 'corrugated' : 'brick', i % 2 ? mx(MC.alloy, MC.olive, .25) : mx(MC.rust, MC.sand, .45, .9), { roof: 'corrugated', rtint: mx(MC.alloy, MC.rust, .2), lit: .6, wear: .25, green: 0, seed: sd }); S.put(s, t + (i < 3 ? 25 : -25), i < 3 ? PI : 0, 26, 1, p => { const m = p.f(); for (const f of [-28, 0, 28]) { m.mat('metal', 'corrugated', mx(MC.vaultBlue, MC.alloy, .4), { wear: .4 }); m.box(f, 0, .5, 3.4, 5, .1); m.mat('plain', 'concrete', SOOT); m.box(f, 5.1, -.6, 4.2, 5.4, 1.4, { bottom: true }); } }); S.put(s, t, 0, 52, 1, p => { const m = p.f(); m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .3), { wear: .5 }); for (let k = 0; k < 4; k++) { const u = -36 + k * 24; m.tube(u, 9, 0, 1.1, 14.5, 1.1, p.lod > 1 ? 14 : 7); m.tube(u, 14.4, 0, 1.7, 15.2, .3, p.lod > 1 ? 14 : 7); } }); }
  for (const [s, t, h] of [[-206, -78, 42], [206, 84, 36]] as const) S.put(s, t, 0, 6, 0, p => { const m = p.f(), n = p.lod > 1 ? 18 : 9; m.mat('plain', 'brick', mx(MC.rust, MC.sand, .3, .85), { seed: 3, wear: .5 }); m.box(0, -1, 0, 4.4, 4.2, 4.4); m.tube(0, 4, 0, 3, h, 2, n, false); m.mat('plain', 'concrete', SOOT); m.tube(0, h - 2.2, 0, 2.3, h, 2.35, n, false); m.mat('plain', 'concrete', DARK); m.tube(0, h - .3, 0, 1.6, h - .2, 1.6, n); if (p.lod > 1) { m.mat('metal', 'rust', IRON); for (let y = 5; y < h; y += 5) m.tube(0, y, 0, 3.04 - (y - 4) / h, y + .22, 3.04 - (y - 4) / h, n, false); } });
  for (let i = 0; i < 4; i++) S.bld(-A + 62 + i * 42, B - 26, 17, 6.4, 6.6, M.Box, 'house', 'plaster', LIMES[i % 4], { roof: 'plaster', rtint: jig(LIMES[1], .95), lit: .8, wear: .2, green: 0 }); S.bld(A - 70, B - 28, 30, 8, 10.4, M.Box, 'suite', 'plaster', LIMES[1], { roof: 'concrete_worn', rtint: SOOT, lit: .8, wear: .15, green: 0 }); S.put(A - 60, -B + 34, 0, 26, 0, p => silos(p, 4, 4.4, 15, 3)); S.put(-A + 44, -20, 0, 40, 0, p => crane(p, 24, 30, .7, 3));
  fence(S, [[-14, -B], [-A, -B], [-A, B], [A, B], [A, -B], [14, -B]], { h: 2.4, wire: true, seed: 9, step: 4 }); S.put(17, -B + 5, 0, 3, 1, p => booth(p, { lit: true })); for (let i = 0; i < 12; i++) for (const f of [-1, 1]) S.put(-A + 44 + i * 40, f * 16, f > 0 ? PI : 0, 1.6, 1, p => lampPost(p, 6.4, true));
  near2(e, () => { for (let i = 0; i < 12; i++) S.put(-170 + i * 31, i % 2 ? 7 : -7, i % 2 ? 0 : PI, 5, 2, p => truck(p, { kind: 'cargo', load: i % 3 ? 'crates' : 'canvas', seed: i })); for (let i = 0; i < 26; i++) S.put(-188 + (i % 13) * 31, i < 13 ? -32 : 38, i * .3, 4, 2, p => { const m = p.f(); for (let q = 0; q < 8; q++) crate(m, (q % 4 - 1.5) * 1.2, floor(q / 4) * 1, .52, .42, .4, q % 3 ? TT.olive : TT.plank, 0, q + i); for (let q = 0; q < 3; q++) crate(m, (q - 1) * 1.2, .5, .52, .42, .4, TT.olive, .8, q + i); }); for (let i = 0; i < 8; i++) S.put(A - 40, -20 + i * 7, 0, 7, 2, p => container(p, { c: [mx(MC.vaultBlue, MC.alloy, .3), mx(MC.rust, MC.sand, .2), mx(MC.olive, MC.alloy, .3)][i % 3], seed: i })); for (let i = 0; i < 70; i++) S.put((r() - .5) * A * 1.8, (r() - .5) * 60 + (r() < .5 ? 0 : 20), r() * 6.3, 1, 2, p => person(p, { seed: i, pose: i % 3 ? 'walk' : 'carry', kit: 'worker' })); for (let i = 0; i < 3; i++) S.put(24 + i * 6, -B + 18, 0, 3, 2, p => horse(p, { seed: i, saddle: true })); });
  S.street([[0, -B - 2], [0, Z > 0 ? -Z : -B - 40]], 5, 1, { lamps: false });
});
export const smoke: Fire[] = [{ at: [[X - 206, Z - 78, 150, .5, 42], [X + 206, Z + 84, 140, .45, 36]], from: T.works, to: 900, R: 6500 }];
