// 雄狮王宫各层的几何。规格见 gong.spec.ts。
import type { Draw } from '../raise.ts';
import { base, great } from './gong1.ts';
import { banquet, council, domed, royal } from './gong2.ts';
export const palace: Record<string, Draw> = { 台基: base, 正殿: great, 宴会厅: banquet, 议事厅: council, 寝宫: royal, 圆顶: domed };
