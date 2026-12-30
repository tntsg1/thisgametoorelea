// 清泉市市中心样板（一平方公里）。繁荣纪元是活的，战后剩下骨架：两份用同一套尺寸，见 form.ts。
import { place, type Place } from '../../../kit.ts';
import { C as MC, mx } from '../../../pal.ts';
import { Site, trees } from '../../../north/kit.ts';
import type { P } from '../../../poly.ts';
import { RoadCls } from '../../../site.ts';
import { rng } from '../../../../../shared/noise.ts';
import { A, CROSS, HALF, IN, O, PITCH, POLY, ROWS, bow, row } from './form.ts';
import { deckItems } from './deck.ts';
import { railItems } from './rails.ts';
import { slabItems } from './slab.ts';

const line = (t: number, a = -HALF, b = HALF, k = 28): P[] => Array.from({ length: k + 1 }, (_, i) => { const s = a + (b - a) * i / k; return [s, t + bow(s)]; });
const make = (dead: boolean): Place => place('qq_core', POLY, [], (_ch, e) => {
  const S = new Site(e, O, A), sq: P[] = [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]], stone = dead ? mx(MC.concrete, MC.soil, .3, .8) : mx(MC.concrete, MC.ceramic, .35, .92), lawn = mx(MC.olive, MC.straw, dead ? .3 : .1, .82); S.area(sq, stone, 1);
  // 花园峡谷的底：草地、林子、一条散步道
  for (let k = 0; k < ROWS; k++) { const t = row(k), up = line(t - IN + 5, -508, 508), lo = line(t + IN - 5, -508, 508).reverse(); S.area([...up, ...lo], lawn, 1); S.area([...line(t - 2.4, -508, 508), ...line(t + 2.4, -508, 508).reverse()], stone, 1); const r = rng(k * 77 + 5), pts: [number, number, number][] = []; for (let i = 0; i < 150; i++) { const s = (r() - .5) * 1000, w = (r() < .5 ? -1 : 1) * (5 + r() * 20); if (CROSS.some(c => Math.abs(s - c) < 32)) continue; pts.push([s, t + bow(s) + w, 9 + r() * 11]); } trees(S, pts, k + 3); }
  // 车流峡谷底下是老街：路照旧在地面，两边是铺面
  for (let k = -1; k < ROWS; k++) S.street(line(row(k) + PITCH / 2, -HALF, HALF, 24), 15, RoadCls.New, { ruin: dead ? .75 : 0 }); for (const s of CROSS) S.street([[s, -HALF], [s, 0], [s, HALF]], 17, RoadCls.New, { ruin: dead ? .75 : 0 });
  slabItems(S, dead); railItems(S, dead); deckItems(S, dead);
});
/** 繁荣纪元 */ export const alive = make(false);
/** 战后 */ export const ruined = make(true);
