import { base, groundInfo as info, groundY as gy, regionW as rw, creek } from '../../../src/scenes/city/sites/xizhou/terrain.ts';
import { trib, TR } from '../../../src/scenes/city/sites/xizhou/river.ts';
import { now } from './now.ts';
export const groundY = (x: number, z: number) => gy(x, z, now.ch), groundInfo = (x: number, z: number) => info(x, z, now.ch), plain = (x: number, z: number) => base(x, z), regionW = (x: number, z: number) => rw(x, z) >= .98 ? 1 : 0;
export const creekD = (x: number, z: number) => { const c = creek.near(x, z); return c ? c.d - 6 : 1e4; }, riverD = (x: number, z: number) => trib(x, z) ? TR.d : 1e4, lakeD = (x: number, z: number) => { if (x > -2300 || z > 8000) return 1e4; const g = info(x, z, now.ch); return g.water > g.h ? -9 : 90; };
export const craterR = () => 1, flood = () => 0, PIT = { x: 1e6, z: 1e6 }; export { patches } from '../../../src/scenes/city/sites/xizhou/terrain.ts';
