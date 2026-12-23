// 市中心母巢：四层的装配。巨口在 mawhive.ts，地铁和管网在 nethive.ts，喉道和消化室在 guthive.ts，共用的画法在 flesh.ts。没有灯：原文没提母巢里有光源，只靠剖开以后落进来的天光。
import { bake, type Baked } from './bake.ts';
import { stomach, throat } from './guthive.ts';
import { Kit, type Chunk } from './kit.ts';
import { mouth } from './mawhive.ts';
import { network } from './nethive.ts';
import { LEVELS, SHIVE } from './shive.ts';
const DRAW: ((k: Kit) => void)[] = [mouth, network, throat, stomach];
export function plan(level: number, state = 630): Kit { const k = new Kit('H' + level, 263 + level * 17); k.state = state; k.apart = [...SHIVE.hidden, ...SHIVE.core]; DRAW[level - 1](k); return k; }
export function build(level: number): { chunks: Chunk[]; baked: Baked[] } { const l = LEVELS[level - 1], rs = SHIVE.regions.filter(r => r.level === level), k = plan(level); return { chunks: k.finish(rs, l.h > 100), baked: rs.map(r => bake(r, k.lights, [], k.glow)) }; }
