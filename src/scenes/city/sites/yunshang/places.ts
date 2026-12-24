// 云上市的手工地点，位置见 plan.ts 的 SPOTS。
import type { Place } from '../../kit.ts';
import { banks } from './banks.ts';
import { bridge } from './bridge.ts';
import { clean, lock, moor, post } from './last.ts';
import { gate, power, stadium, station, tower } from './marks.ts';
import { dock, mall, metro, tunnel } from './pits.ts';
import { port } from './port.ts';
import { north, south, west } from './towns.ts';
export const places: Place[] = [bridge, port, west, south, north, tunnel, metro, mall, dock, tower, gate, station, stadium, power, lock, moor, post, clean, banks];
