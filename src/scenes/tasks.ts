import type { Tasks } from '../../contracts/world.ts';
import { cityTasks } from './city/chunk.ts';
import { bugelaTasks } from './bugela/lights.ts';
import { riftTasks } from './rift/tasks.ts';
import { landTasks } from './land/tasks.ts';
import { lixiangTasks } from './lixiang/tasks.ts';
import { shanhuTasks } from './shanhu/tasks.ts';
import { yongdongTasks } from './yongdong/tasks.ts';
export const tasks: Tasks = { ...cityTasks, ...riftTasks, ...bugelaTasks, ...landTasks, ...lixiangTasks, ...yongdongTasks, ...shanhuTasks };
