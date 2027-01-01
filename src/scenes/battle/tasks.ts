import type { Tasks } from '../../../contracts/world.ts';
import { buffers } from '../city/mesh.ts';
import { cast } from './cast.ts';
import { make, type Part } from './craft.ts';
export const battleTasks: Tasks = { 'scenes:battle': (k: Part) => { const t = performance.now(), m = make(k), r = Math.sqrt(m.reach().r) + 1, geo = m.done(); m.free(); return [{ x: 0, y: 0, z: 0, r, geo, ms: performance.now() - t }, buffers(geo)]; }, 'scenes:battlecast': () => { const c = cast(); return [c, [c.puffs.buffer, c.shots.buffer, c.men.buffer, c.ropes.buffer]]; } };
