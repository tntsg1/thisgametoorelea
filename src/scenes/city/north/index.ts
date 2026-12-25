// 北郊手工场地的登记处：编号、范围、会变样的章节、怎么建。
import type { P } from '../poly.ts';
import { apts } from './apts.ts';
import { battery } from './battery.ts';
import { camp } from './camp.ts';
import { eco } from './eco.ts';
import { bridge67, st68 } from './front.ts';
import { gym } from './gym.ts';
import { gypsum } from './gypsum.ts';
import { hillpost } from './hillposts.ts';
import { huayuan } from './huayuan.ts';
import type { Era } from './kit.ts';
import { lab } from './lab.ts';
import { co2 } from './co2.ts';
import { lab7 } from './lab7.ts';
import { mall } from './mall.ts';
import { mall11 } from './mall1101.ts';
import { lot } from './lot.ts';
import { niuma } from './niuma.ts';
import { podao } from '../home/podao.ts';
import { HILL, NORTH } from './polys.ts';
import { postE, postN, postS, postW } from './posts.ts';
import { flour, press } from './press.ts';
import { bell, college, gas } from './relics.ts';
import { st76 } from './st76.ts';
import { town } from './town.ts';
import { tribe, tribe0 } from './tribe.ts';
import { yard } from './yard.ts';
import { lin, pao, yumu } from './yumu.ts';

const at = (id: string): P[] => NORTH.find(s => s.id === id)!.p;
export const north: [id: string, poly: P[], changesAt: number[], make: (ch: number, e: Era) => void][] = [
  ['niuma', at('niuma'), [87, 105, 212, 249, 285], niuma],
  ['dongliu', at('dongliu'), [206, 228], camp],
  ['beiqu', at('beiqu'), [48], apts],
  ['xiezilou', at('xiezilou'), [160], co2],
  ['yan7', at('yan7'), [1037], lab7],
  ['tingche', at('tingche'), [87], lot],
  ['feigongdi', at('feigongdi'), [32, 213], yard],
  ['jie76', at('jie76'), [137, 141, 180, 251, 286], st76],
  ['dianchichang', at('dianchichang'), [209, 228], battery],
  ['zhongzhou', at('zhongzhou'), [196, 203, 228], lab],
  ['shuangmao0', at('shuangmao0'), [188, 204, 242, 361, 427], tribe0],
  ['shuangmao', at('shuangmao'), [283, 361, 427, 432, 1027], tribe],
  ['yumu', at('yumu'), [151, 157, 700], yumu],
  ['yumu_pao', at('yumu_pao'), [150, 153, 212, 400], pao],
  ['yumu_lin', at('yumu_lin'), [198, 212, 304], lin],
  ['shao_bei', at('shao_bei'), [286], postN],
  ['shao_xi', at('shao_xi'), [415], postW],
  ['shao_nan', at('shao_nan'), [286], postS],
  ['shao_dong', at('shao_dong'), [286], postE],
  ['huayuan', at('huayuan'), [183, 267, 284, 420], huayuan],
  ['xinshijie', at('xinshijie'), [], mall],
  ['zhonglou', at('zhonglou'), [240, 268, 275, 279, 420, 760], bell],
  ['jiayouzhan', at('jiayouzhan'), [207, 213, 420], gas],
  ['xinwu', at('xinwu'), [176, 286, 420], college],
  ['baohuyuan', at('baohuyuan'), [292, 300, 642, 646], eco],
  ['podao', at('podao'), [550, 600, 634, 641], podao],
  ['tiyuguan', at('tiyuguan'), [], gym],
  ['jie1101', at('jie1101'), [258, 260], mall11],
  ['jie68', at('jie68'), [268, 280], st68],
  ['jie67', at('jie67'), [275, 279], bridge67],
  ['shigao', at('shigao'), [44], gypsum],
  ['yinshua', at('yinshua'), [366, 523, 650, 651, 656], press],
  ['mianfen', at('mianfen'), [523], flour],
  ...HILL.map((_, k): [string, P[], number[], (ch: number, e: Era) => void] => [`qiu${k + 1}`, at(`qiu${k + 1}`), [241], hillpost(k)]),
  ['beizhen', at('beizhen'), [142, 164], town],
];
