// 云上市的手工地点，位置见 plan.ts 的 SPOTS。
import type { Place } from '../../kit.ts';
import { bridge } from './bridge.ts';
import { port } from './port.ts';
import { north, south, west } from './towns.ts';
export const places: Place[] = [bridge, port, west, south, north];
