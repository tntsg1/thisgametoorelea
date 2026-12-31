import type { Fire } from '../../fx.ts';
import type { Place } from '../../kit.ts';
import { CIVIC } from './civic.ts';
import { GATE_PLACES } from './gates.ts';
import { MARKS } from './marks.ts';
import { NORTH_PLACES } from './north.ts';
import { PALACE } from './palace.ts';
import { PORT_PLACES } from './port.ts';
import { BOMBS, HUB, T, lotOf, spot } from './plan.ts';

export const places: Place[] = [...PALACE, ...CIVIC, ...NORTH_PLACES, ...PORT_PLACES, ...GATE_PLACES, ...MARKS];
type Q = [number, number, number, number, number];
const at = (dx: number, dz: number, h: number, w: number, y = 4): Q => [HUB[0] + dx, HUB[1] + dz, h, w, y], press = lotOf('press'), chimney: Q = [press.x - 54 * Math.cos(press.r) + 30 * Math.sin(press.r), press.z - 54 * Math.sin(press.r) - 30 * Math.cos(press.r), 150, .5, 27];
/** 印刷厂的烟囱；城破那几天的大火（832）；天宫砸下来扬起的灰柱（880）；挨炸以后的几处烟（899） */
export const smoke: Fire[] = [
  { at: [chimney], from: 1, to: T.siege }, { at: [chimney], from: T.open, to: 1e9 },
  { at: [at(-60, -2050, 620, 2, 4), at(300, -1760, 560, 1.8), at(-420, -1450, 640, 2), at(180, -1300, 600, 1.9), at(-200, -900, 520, 1.6), at(620, -1000, 480, 1.5), at(-900, -400, 520, 1.6), at(-1500, -200, 460, 1.4), at(900, -1600, 520, 1.7), at(-800, -1850, 540, 1.8)], from: T.fall, to: T.fall + 2, black: true },
  { at: [at(0, 0, 760, 1.5), at(-60, 80, 640, 1.3), at(50, -90, 660, 1.3), at(-140, -30, 520, 1.1), at(120, 60, 520, 1.1), at(0, 170, 440, 1), at(-20, -190, 440, 1)], from: T.crash, to: T.crash + 1 },
  { at: BOMBS.slice(0, 7).map(([x, z]): Q => [x, z, 300, 1.2, 3]), from: T.bomb, to: T.bomb + 2, black: true },
];
void spot;
