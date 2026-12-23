// 拉肯号巡洋舰的内部，全部是推测：原文只写了它是巡洋舰、专门对付驱逐舰（773）。
// 双层底以上三层，层高 2.7 米。从后往前：舵机舱、尾部住舱、后弹药库、汽轮机舱、后锅炉舱、损管和厨房、前锅炉舱、指挥舱和发电机、前弹药库、前部住舱、锚链舱、首尖舱。
import { crHull, STK, TUR } from './cruiser.ts';
import { deckAt, K } from './destroyer.ts';
import { cell, fitout, type Cell, type Kit, type Tile } from './decks.ts';
import type { B } from './geo.ts';
import { barbette, bottom, chainl, fanroom, fireroom, flue, gunroom, lit, plate, racks, rail, facing, ladder, pump, bx, shaftl, side, steamset, formtank, peak, steering, uptake, wall, wheelhouse } from './navalin.ts';
import type { Lamp } from '../types.ts';

export const P = 2.7, F = (k: number) => 3.3 + k * P;
const S = crHull(), u = (z: number) => S.u(z)[0], at = deckAt(S), Yd = (z: number) => at(z)[1] - .12;
const row = (z0: number, z1: number, y: number, s: string, d: number, h = P - .3): Cell[] => { const L = s.split(' ').map(q => q.split(':')), W = L.reduce((a, q) => a + +q[1], 0); let z = z0; return L.map(([n, w]) => { const a = z; z += +w / W * (z1 - z0); return { z0: a, z1: z, y, h, d, k: n }; }); };
const yf = at(28)[1], ya = at(-40)[1], ym = at(-4)[1], q = yf + 2.7;
export const CELLS: Cell[] = [
  // 舰体，自后向前
  ...row(-72.6, -62, F(1) + .4, 'store:5 shop:5.6', 5.4), ...row(-73.4, -62, F(2) + .1, 'berth:6.6 wash:4.8', 6.4), ...row(-85.4, -80.8, F(2) + .1, 'store:4.6', 4), ...row(-55.6, -49, F(2), 'arms:6.6', 7.2), ...row(-43, -21.2, F(2), 'berth:7.4 mess:8 cabin:6.4', 7.6),
  ...row(-7, 2, F(0), 'pumps:9', 7), ...row(-7, 2, F(1), 'dcs:9', 7.6), ...row(-7, 2, F(2), 'galley:9', 7.6),
  ...row(16, 31, F(0), 'elec:8 pumps:7', 7), ...row(16, 26.4, F(1), 'ctl:10.4', 7.4), ...row(16, 26.4, F(2), 'brief:10.4', 7.6), ...[1, 2].map(k => ({ z0: 26.4, z1: 31, y: F(k), h: P - .1, d: 7.2, k: 'stairs' })), ...row(37.9, 44.1, F(2), 'arms:6.2', 6.4),
  ...row(51, 57, 4.5, 'store:6', 5), ...row(51, 63, 7.2, 'berth:6.4 store:5.6', 5.2), ...row(51, 65.6, 9.9, 'berth:7.4 wash:7.2', 5.2),
  // 上层建筑
  ...row(14.4, 31.6, yf, 'cabin:6 med:6 cabin:5.2', 5), ...row(14.4, 27.4, q, 'brief:6.6 radio:6.4', 4.6, 2.3), ...row(15.6, 26.2, q + 2.6, 'ctl:10.6', 4.2, 2.3), ...row(-9.6, 3.8, ym, 'mess:7.4 wash:6', 4.2), ...row(-24.6, -18, ym, 'shop:6.6', 4.2), ...row(-42.8, -26.6, ya, 'cabin:5.6 cabin:5.2 dcs:5.4', 5), ...row(-39.4, -28.6, ya + 2.7, 'radio:5.4 ctl:5.4', 3.2, 2.3),
];
const kit = (z: number, y: number, fn: Kit['fn'], span?: Kit['span']): Kit => ({ z, y, fn, span });
const engine = (b: B, f: boolean) => { const z0 = -42.6, z1 = -21, y = F(0), d = 7.6; if (!f) { plate(b, z0, z1, y, d); wall(b, z0, y, F(2), d, .14); } side(b, f, -d, z0, z1, y, F(2) - .3, 'igreen', ['ired', 'iblue', 'iorg']); steamset(b, f, -38.4, -23, y, 4.62); b.at([-4.5, 0, 1.2], 0, () => steamset(b, f, -38.4, -23, y, 4.4));
  // 上层走道、配电柜、滑油泵
  facing(b, -32, y, () => { if (!f) { bx(b, 'ideck', 0, 2.75, -6.6, 20.6, .07, 1.7); rail(b, [-10.2, 2.82, -5.8], [10.2, 2.82, -5.8], false); ladder(b, 9.9, -5.7, 0, 2.8, false); for (const x of [-9, -3, 3, 9]) lit(b, 'ilamp', [x, 5.0, -2.2], [1.6, .06, .3]); } else rail(b, [-10.2, 2.82, -5.8], [10.2, 2.82, -5.8], true); b.at([0, 2.82, 0], 0, () => racks(b, 1, -7.1, 14, f, 'ilow', 1.9)); pump(b, 8.9, -1.6, .8, f, 'iorg'); pump(b, -9.2, -1.8, .9, f, 'iblue'); }); };
/** 两座弹药库之间的过道和外侧的药筒架 */
const magroom = (z0: number, z1: number) => (b: B, f: boolean) => { const d = 6.2; if (!f) { plate(b, z0, z1, F(0), d); wall(b, z0, F(0), F(2), d, .14); wall(b, z1, F(0), F(2), d, .14); } side(b, f, -d, z0, z1, F(0), F(1) - .2, 'ired', ['iblue']); side(b, f, -d, z0, z1, F(1) + .1, F(2) - .2, 'iyel', ['iblue']); const m = (z0 + z1) / 2; cell(b, { z0: m - 3.3, z1: m + 3.3, y: F(0), h: P - .2, d: 6, k: 'arms' }, f); cell(b, { z0: m - 3.3, z1: m + 3.3, y: F(1), h: P - .2, d: 6, k: 'store' }, f); if (!f) plate(b, m - 3.3, m + 3.3, F(1), d); };
export const KIT: Kit[] = [
  kit(-32, 6, engine), kit(-14, 7, (b, f) => fireroom(b, f, -21, -7, F(0), F(3) - .1, 7.6, [-17.4, -10.6])), kit(9, 7, (b, f) => fireroom(b, f, 2, 16, F(0), F(3) - .1, 7.6, [5.5, 12.3])),
  kit(STK[1], 13, (b, f) => uptake(b, f, [-17.4, -10.6], F(0) + 6.1, STK[1], ym + 2.75, 3.0)), kit(STK[0], 13, (b, f) => uptake(b, f, [5.5, 12.3], F(0) + 6.1, STK[0], ym + 2.75, 3.0)),
  kit(41, 6, magroom(31, 51)), kit(-52, 6, magroom(-62, -42.6)), ...TUR.map(([z, dy]) => kit(z, 7, (b, f) => barbette(b, f, z, F(0) + .05, Yd(z) + (dy ? 2.7 : 0), P, .15))),
  ...TUR.map(([z, dy, a], i) => kit(z, 15, (b, f) => b.at([0, (Math.abs(z) > 46.5 ? at(z)[1] : z > 0 ? yf : ya) + (dy ? 2.7 : 0), z], [0, a, 0], () => { if (a) b.at([0, 0, 0], 0, () => gunroom(b, f, 1, 3)); else gunroom(b, f, 1, 3); void i; }))),
  kit(-54, 4, (b, f) => shaftl(b, f, -62, -36.6, 4.62, 4.02, () => F(0), [-61.8, -42.6]), [-66, -36, 3, 6]), kit(-77, 9, (b, f) => { if (!f) { plate(b, -80.8, -73.4, 8.0, 5.8); wall(b, -73.4, 6.0, Yd(-74), 6.2, .12); wall(b, -80.8, 7, Yd(-80), 5.6, .12); } steering(b, f, -75.8, 8.1, 3.1, 5.0); side(b, f, -5.4, -80.8, -73.4, 8.0, 11.2, 'iyel', ['iblue']); b.at([-2.2, 8.06, -78.8], Math.PI / 2, () => { racks(b, 0, -1.2, 2, f, 'ilow', 1.8); pump(b, 0, .6, .8, f, 'iorg'); }); }),
  kit(68, 8, (b, f) => chainl(b, f, 66.2, 70.4, 6.0, 3.9, at(68.3)[1], 3)), kit(74, 6, (b, f) => { formtank(b, f, S, u, 70.4, 78, 7.4, 9.9); if (!f) peak(b, S, u, 78, 87, [3.6, 5.4, 7.2, 9, 10.8, 12.6]); }), kit(-66, 4.4, (b, f) => formtank(b, f, S, u, -68.6, -62, 5.7, 6.4, 'ifuel')),
  kit(22, 20, (b, f) => wheelhouse(b, f, 16.6, 27.6, q + 5.25, 2.6, 4.0)), kit(20, 23, (b, f) => { if (!f) { plate(b, 16.9, 23.6, q + 8.05, 2.7); } cell(b, { z0: 17, z1: 22.6, y: q + 8.05, h: 2.1, d: 2.6, k: 'ctl' }, f); }),
  ...STK.map(z => kit(z, 18, (b: B, f: boolean) => flue(b, f, z, ym + 2.8, ym + 11.6, .13, 3.0))),
  ...([[37.8, 40.7, yf], [-51.5, -48.7, ya], [-18, -10.6, 0], [4, 5, 0]] as const).filter(r => r[2]).map(([z0, z1, y]) => kit((z0 + z1) / 2, y + 1.3, (b: B, f: boolean) => fanroom(b, f, z0, z1, y, 2.6, 4.2))),
  kit(61.5, 5.4, (b, f) => formtank(b, f, S, u, 57, 66.2, 5.2, 7.1)), kit(64.6, 8.4, (b, f) => { if (!f) plate(b, 63, 66.2, 7.2, 3); fanroom(b, f, 63.1, 66.1, 7.26, 2.5, 3.2); }), kit(76, 12, (b, f) => { const y1 = at(76)[1]; if (!f) { plate(b, 70.4, 80, 10.0, 2.4); wall(b, 76, 10, y1 - .2, 2.4, .1); wall(b, 70.4, 10, y1 - .3, 3, .1); } cell(b, { z0: 70.6, z1: 75.9, y: 10.06, h: 3.0, d: 3.0, k: 'store' }, f); }),
  ...[-52, -28, -4, 20, 42].map((z, i) => kit(z, 2.4, (b: B, f: boolean) => bottom(b, f, S, u, z - 12, z + 12, F(0) - .06, Array.from({ length: 10 }, (_, j) => ({ z: z - 10.8 + j * 2.4, m: (i + (j >> 1)) % 3 === 0 ? 'iwater' : 'ifuel', level: .55 + ((i * 3 + j * 5) % 7) * .06 }))))),
];
const T = (z0: number, z1: number, y0: number, y1: number): Tile => ({ lo: [-12, y0, z0], hi: [.5, y1, z1] });
export const TILES: Tile[] = [T(-86, -62, 3, 12), T(-62, -42.6, 3, 8.6), T(-62, -42.6, 8.6, 12), T(-62, -42.6, 12, 19), T(-42.6, -21, 3, 8.6), T(-42.6, -21, 8.6, 12), T(-42.6, -25.6, 12, 18), T(-21, -7, 3, 8.6), T(-25.6, -7, 8.6, 16), T(-9.6, 3.9, 3, 8.6), T(-9.6, 3.9, 8.6, 15), T(2, 16, 3, 8.6), T(3.9, 14.4, 8.6, 16), T(16, 31, 3, 8.6), T(14.4, 31.8, 8.6, 14.2), T(31, 51, 3, 8.6), T(31, 51, 8.6, 18.4), T(51, 66, 3, 14), T(66, 80, 3, 16), T(14, 30, 14.2, 19.4), T(14, 30, 19.4, 26), ...[-52, -28, -4, 20, 42].map(z => T(z - 12, z + 12, 1, 3))];
export const INNER = fitout(CELLS, KIT, TILES, { P, far: .22, room: .45, tol: .035, fine: .011, px: 14, near: { tiles: 7, tris: 120000 } });
export const LAMPS: Lamp[] = [
  { name: '后锅炉舱炉火', at: [1.2, 5.6, -14], color: '#ffb070', r: 9, k: 1.8, lo: [-8, 3, -21], hi: [3, 11.6, -7] }, { name: '前锅炉舱炉火', at: [1.2, 5.6, 9], color: '#ffb070', r: 9, k: 1.8, lo: [-8, 3, 2], hi: [3, 11.6, 16] }, { name: '汽轮机舱顶灯', at: [-1, 8.2, -31], color: '#e3ebf2', r: 14, k: 1.6, lo: [-8, 3, -43], hi: [3, 8.7, -21] },
  { name: '前弹药库灯', at: [-1, 8, 41], color: '#ffe2b8', r: 13, k: 1.5, lo: [-7, 3, 31], hi: [3, 14, 51] }, { name: '后弹药库灯', at: [-1, 8, -52], color: '#ffe2b8', r: 13, k: 1.5, lo: [-7, 3, -63], hi: [3, 14, -42] }, { name: '指挥舱灯', at: [-1, 8, 22], color: '#cfe0ec', r: 12, k: 1.4, lo: [-8, 3, 16], hi: [3, 11.6, 31] },
  { name: '舰桥顶灯', at: [-1, 22, 22], color: '#ffe2b8', r: 11, k: 1.4, lo: [-6, 14, 14], hi: [3, 26, 30] }, { name: '住舱灯', at: [-1, 10.8, -32], color: '#ffe2b8', r: 14, k: 1.4, lo: [-8, 8.6, -43], hi: [3, 17, -21] }];
