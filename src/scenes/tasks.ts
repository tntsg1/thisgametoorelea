import type { Tasks } from '../../contracts/world.ts';
import { cityTasks } from './city/chunk.ts';
import { bugelaTasks } from './bugela/lights.ts';
import { riftTasks } from './rift/tasks.ts';
import { landTasks } from './land/tasks.ts';
export const tasks: Tasks = { ...cityTasks, ...riftTasks, ...bugelaTasks, ...landTasks };
