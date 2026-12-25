// 70 号避难所的几何清单，键是楼层的 tag。规格见 s70.ts。
import type { Draw } from '../raise.ts';
import { host, lab, power } from './v70core.ts';
import { gateware, store, works } from './v70deep.ts';
import { farm, hall, home, life } from './v70home.ts';
import { dock, gate } from './v70top.ts';
export const v70: Record<string, Draw> = { B1: gate, B2: dock, B3: hall, B4: home, B5: life, B6: farm, B7: lab, B8: host, B9: power, 仓库: works, 武库: store };
export const v70b: Record<string, Draw> = { 仓库: gateware };
