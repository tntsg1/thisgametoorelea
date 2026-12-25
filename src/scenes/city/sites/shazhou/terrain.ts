// 沙洲岛场地里的地面：海堤、码头、压平的几块地、城外退开的树林、弹坑。做法在 nanhai/ground.ts。
import { sdPoly, type P } from '../../poly.ts';
import { landOf, near0 } from '../nanhai/ground.ts';
import { smooth } from '../../../../shared/noise.ts';
import { isle } from './isle.ts';
import { BOX, FARMS, HEAD, LOT, OUT, PORT, SITE, T, WALL_Y, cityD, groveD, woodD, hitD, roadD, townD, wallD } from './plan.ts';

const { shore, landH } = isle, mid = (p: P[]): P => [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], flat = (p: P[], m: number, y?: number) => { const c = mid(p); return { d: (x: number, z: number) => sdPoly(p, x, z), y: y ?? landH(c[0], c[1], shore(c[0], c[1])), m }; };
/** 北岸滩头那一片：离阵地中线多远 */ const headD = (x: number, z: number): number => z > -14300 ? 1e3 : Math.max(Math.abs(x - HEAD.x) - HEAD.half, shore(x, z) - 520, 14 - shore(x, z));
const open = (x: number, z: number, ch: number): number => Math.min(roadD(x, z) - 8, groveD(x, z), sdPoly(OUT.cannery, x, z), sdPoly(OUT.strip, x, z) - 20, ch >= T.calm ? Math.min(sdPoly(OUT.radar, x, z), sdPoly(OUT.missile, x, z)) - 14 : 1e4, ch >= T.war && ch < T.done ? hitD(x, z) + 10 : 1e4, ch >= T.war && ch < T.build ? headD(x, z) : 1e4);
export const land = landOf({ id: 'shazhou', site: SITE, isle, box: BOX, flats: [flat(LOT.gov, 90), flat(LOT.camp, 90), flat(OUT.cannery, 70), flat(OUT.strip, 120), flat(OUT.radar, 90), flat(OUT.missile, 80)], quays: [PORT], wall: wallD, wallY: WALL_Y, town: (x, z, ch) => Math.max(townD(x, z, ch), cityD(x, z)), farms: FARMS, wood: woodD, open,
  hard: (x, z, ch) => Math.min(sdPoly(LOT.camp, x, z), sdPoly(OUT.cannery, x, z), sdPoly(OUT.strip, x, z), ch >= T.calm ? Math.min(sdPoly(OUT.radar, x, z), sdPoly(OUT.missile, x, z)) : 1e4),
  hit: (x, z, ch) => { if (ch < T.war || ch >= T.done) return 0; const fade = ch < T.calm ? 1 : ch < T.build ? .7 : .3, a = hitD(x, z), b = headD(x, z); return fade * Math.max(a < 60 ? near0(a, -60, 60) * smooth(-2, 6, shore(x, z)) : 0, ch < T.build && b < 0 ? .42 * near0(b, -80, 0) : 0); },
  eras: [{ bounds: [-3100, -2700, 4100, 1700], at: [T.war, T.calm, T.build, T.done, T.late], when: () => true }, { bounds: [-2000, -16800, 200, -14300], at: [T.war, T.calm, T.build], when: (x, z, ch) => ch >= T.war && ch < T.build && headD(x, z) < 60 }] });
