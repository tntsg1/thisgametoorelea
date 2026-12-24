// 地面上的楼：几何登记，由 tasks.ts 用。规格见 stowers.ts。
import { raise } from './raise.ts';
import { KANGMAO } from './lx/kangmao.spec.ts';
import { kangmao } from './lx/kangmao.ts';
import { COUNCIL } from './lx/council.spec.ts';
import { council } from './lx/council.ts';
import { UNIV } from './lx/uni.spec.ts';
import { uni } from './lx/uni.ts';
import { RY } from './lx/ruyue.spec.ts';
import { ruyue } from './lx/ruyue.ts';
import { SKULL } from './lx/skull.spec.ts';
import { skull } from './lx/skull.ts';
import { STOCK } from './lx/stock.spec.ts';
import { stock } from './lx/stock.ts';
import { BANQUET } from './lx/banquet.spec.ts';
import { banquet } from './lx/banquet.ts';
import { NIGHT } from './lx/nightcity.spec.ts';
import { nightcity } from './lx/nightcity.ts';
export const TBUILD: Record<string, ReturnType<typeof raise>> = { kangmao: raise(KANGMAO, kangmao, 3), council: raise(COUNCIL, council, 5), uni: raise(UNIV, uni, 7), ruyue: raise(RY, ruyue, 11), skull: raise(SKULL, skull, 13), stock: raise(STOCK, stock, 17), banquet: raise(BANQUET, banquet, 19), nightcity: raise(NIGHT, nightcity, 23) };
