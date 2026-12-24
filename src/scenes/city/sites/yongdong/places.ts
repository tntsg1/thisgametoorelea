// 永东市的手工场地。位置在 plan.ts 的 LOTS 里，做法各写在自己的文件里。
import type { Place } from '../../kit.ts';
import { camp } from './camp.ts';
import { cbd, drumT, walkSt } from './core.ts';
import { ambush, expo, port, power, ruts, tvTower, weir } from './edge.ts';
import { hive } from './hive.ts';
import { metro } from './metro.ts';
import { busTerm, estate, hospital, park, school, station } from './town.ts';

export const places: Place[] = [hive, camp, cbd, walkSt, drumT, station, busTerm, hospital, park, school, estate, expo, tvTower, port, weir, power, ruts, ambush, ...metro];
