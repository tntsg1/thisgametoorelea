// 云下市的手工场地
import type { Place } from '../../kit.ts';
import { camp } from './camp.ts';
import { hive } from './hive.ts';
import { bridge, opera, pagoda, stadium, tvtower } from './marks.ts';
import { fort, market, plant, port, station, uni } from './works.ts';
export const places: Place[] = [hive, camp, bridge, station, port, stadium, opera, tvtower, pagoda, market, plant, uni, fort];
