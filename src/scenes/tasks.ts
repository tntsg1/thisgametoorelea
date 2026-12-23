import type { Tasks } from '../../contracts/world.ts';
import { cityTasks } from './city/chunk.ts';
export const tasks: Tasks = { ...cityTasks };
