// 几座垃圾山矿场。
import { place, type Place } from '../../kit.ts';
import { walls } from './faces.ts';
import { MINES, lotOf } from './plan.ts';
export const mines: Place[] = MINES.map(m => place(m.id, lotOf(m.id).p, [], (_ch, e) => { e.items.push(...walls(m)); }));
