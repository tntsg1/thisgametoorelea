// 落霞行省的地下：号角堡的中央地堡、坑道和核掩体，失落谷的竖井和洞穴，猎鹰城城堡的地下通道，雄狮城王宫的防空洞，丰饶之都河堤底下的洋流管道，沙漠底下断开的一段管道和沙虫的窝。规格清单，主线程和 Worker 都用，只有数据。进度见 docs/cloud/进度-落霞-地下.md。
import type { Spec } from '../spec.ts';
import { S1 } from './s1.ts';
import { S2 } from './s2.ts';
import { S3 } from './s3.ts';
import { S4 } from './s4.ts';
import { S5 } from './s5.ts';
import { YANGLIU } from './yl.ts';
import { SHACHAO } from './dk.ts';
export const LUOXIA: Spec[] = [S1, S2, S3, S4, S5, YANGLIU, SHACHAO];
