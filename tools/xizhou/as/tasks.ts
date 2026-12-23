import type { Tasks } from '../../../contracts/world.ts';
import { cityTasks } from '../../../src/scenes/city/chunk.ts';
import { now } from './now.ts';
const f = cityTasks['scenes:chunk'] as (q: { ch: number }) => unknown;
export const tasks: Tasks = { ...cityTasks, 'scenes:chunk': ((q: { ch: number }) => { now.ch = q.ch; return f(q); }) as Tasks[string] };
