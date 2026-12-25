// 珊瑚城剖面的几何清单。规格见 shanhu.plan.ts。
import type { Draw } from '../raise.ts';
import { coreParts } from './shanhu.core.ts';
import { dockParts } from './shanhu.dock.ts';
import { homeParts } from './shanhu.home.ts';
export const shanhu: Record<string, Draw> = { ...coreParts, ...homeParts, ...dockParts };
