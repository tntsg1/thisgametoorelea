// 军团行省剖面的几何清单，由 Worker 调用。键是规格的 id。规格见 index.ts。
import { layers } from '../lx/layer.ts';
import { raise } from '../raise.ts';
import { COUNCIL, HALL } from './gry.spec.ts';
import { hall } from './gry1.ts';
import { crypt, domed } from './gry2.ts';
import { annex } from './gry3.ts';
import { S17V } from './s17.ts';
import { b1 as sewer, b2 as mall } from './s17a.ts';
import { b3 as rotunda, b4 as deepHall } from './s17b.ts';
import { assembly, lobby, shop, vaultstore } from './ta1.ts';
import { cold, deckside, engines, lab, offices, roof } from './ta2.ts';
import { TOWER } from './ta.spec.ts';
import { V3 } from './v3.ts';
import { b1 } from './v3a.ts';
import { b2 } from './v3b.ts';
export const JTBUILD: Record<string, ReturnType<typeof raise>> = {
  3: raise(V3, { B1: b1, B2: b2 }, 935, { tidy: layers }),
  guangrong: raise(HALL, { 穹顶: domed, 大殿: hall, 石室: crypt }, 926, { tidy: layers }),
  s17: raise(S17V, { B1: sewer, B2: mall, B3: rotunda, B4: deepHall }, 977, { tidy: layers }),
  shijiezhita: raise(TOWER, { 楼顶: roof, 机房: engines, 平台: deckside, 研究室: offices, 实验室: lab, 冷藏: cold, 装配: assembly, 黑箱库: vaultstore, 车间: shop, 大厅: lobby }, 965, { tidy: layers }),
  yishiting: raise(COUNCIL, { 侧殿: annex }, 939, { tidy: layers }),
};
