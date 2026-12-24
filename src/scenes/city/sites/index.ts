// 全部场地。新增一个城市：建 sites/<id>/index.ts，导出一个 SiteDef，在这里加一行。
import type { SiteDef } from '../site.ts';
import { bugela } from './bugela/index.ts';
import { duandian } from './duandian/index.ts';
import { sanfen } from './sanfen/index.ts';
import { haiya1 } from './haiya1/index.ts';
import { haiya10t } from './haiya10/ambush.ts';
import { haiya10g } from './haiya10/glow.ts';
import { haiya10 } from './haiya10/index.ts';
import { haiya182 } from './haiya182/index.ts';
import { hangtian } from './hangtian/index.ts';
import { honghe } from './honghe/index.ts';
import { huishou } from './huishou/index.ts';
import { jiaogu } from './jiaogu/index.ts';
import { laji } from './laji/index.ts';
import { lixiang } from './lixiang/index.ts';
import { luoye } from './luoye/index.ts';
import { qingquan } from './qingquan/index.ts';
import { ruigu } from './ruigu/index.ts';
import { yunxia } from './yunxia/index.ts';
import { xizhou } from './xizhou/index.ts';
import { haoku } from './haoku/index.ts';
import { yanshan } from './yanshan/index.ts';
import { yongdong } from './yongdong/index.ts';
import { yunshang } from './yunshang/index.ts';
import { yjind1 } from './yjind1/index.ts';
import { RELICS } from './yjrelic/index.ts';

export const SITES: SiteDef[] = [qingquan, xizhou, bugela, ruigu, luoye, honghe, huishou, laji, jiaogu, hangtian, duandian, sanfen, lixiang, yunxia, yunshang, yongdong, yjind1, haiya1, haiya182, haiya10, haiya10g, haiya10t, haoku, yanshan, ...RELICS];
