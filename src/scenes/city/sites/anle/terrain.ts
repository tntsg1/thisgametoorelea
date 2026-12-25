// 安乐岛场地里的地面：海堤、两边的码头、压平的几块地、山北坡 726 章被打出来的两个大坑。做法在 nanhai/ground.ts。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { sdPoly, type P } from '../../poly.ts';
import { landOf } from '../nanhai/ground.ts';
import { isle } from './isle.ts';
import { BOX, FARMS, LOT, MAST, NAVY, OUT, PITS, SITE, T, WALL_Y, YARD, cityD, groveD, woodD, roadD, townD, wallD } from './plan.ts';

const { shore, landH } = isle, mid = (p: P[]): P => [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], flat = (p: P[], m: number) => { const c = mid(p); return { d: (x: number, z: number) => sdPoly(p, x, z), y: landH(c[0], c[1], shore(c[0], c[1])), m }; };
const mastD = (x: number, z: number): number => Math.hypot(x - MAST[0], z - MAST[1]) - 42, outD = (x: number, z: number): number => Math.min(...Object.values(OUT).map(p => sdPoly(p, x, z)));
/** 两个大坑：掀开的红土和碎石，坑沿外面一圈翻出来的土；年头久了边缘塌下去、长草 */
function pits(x: number, z: number, ch: number, g: { h: number; veg: number; surf: number; surfW: number }): void {
  if (ch < T.hit || z > -3600) return; const age = ch < T.calm ? 0 : ch < T.done ? .25 : ch < T.late ? .5 : 1; for (const [cx, cz, R] of PITS) { const u = Math.hypot(x - cx, (z - cz) * 1.12) / R * (1 + .13 * wn(x + cx, z, 70, 81)); if (u > 3) continue; g.h += (u < 1 ? -R * mix(.46, .32, age) * (1 - u * u) + R * .1 * u * u : R * .1 * (1 - smooth(1, 1.9, u))); const k = (1 - smooth(1.25, 2.6, u + .3 * wn(x, z, 26, 82))) * (1 - .8 * age * (.6 + .4 * wn(x, z, 34, 83))); if (k > .02) { g.surf = Surf.Dirt; g.surfW = clamp(k * .92); g.veg = Math.min(g.veg, 1 - k); } }
}
export const land = landOf({ id: 'anle', site: SITE, isle, box: BOX, flats: [flat(LOT.hq, 60), flat(LOT.field, 50), ...Object.values(OUT).map(p => flat(p, 80)), { d: mastD, y: landH(MAST[0], MAST[1], shore(MAST[0], MAST[1])) - 2, m: 60 }], quays: [NAVY, YARD], wall: wallD, wallY: WALL_Y, town: (x, z, ch) => Math.max(townD(x, z, ch), cityD(x, z)), farms: FARMS, wood: woodD,
  open: (x, z) => Math.min(roadD(x, z) - 8, groveD(x, z), outD(x, z) - 12, mastD(x, z)), hard: outD, also: pits,
  eras: [{ bounds: [-1700, -1700, 1700, 700], at: [T.done, T.late], when: () => true }, { bounds: [-800, -4560, 520, -3760], at: [T.hit, T.calm, T.done, T.late], when: (_x, _z, ch) => ch >= T.hit }] });
