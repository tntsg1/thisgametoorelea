import type { SiteDef } from '../../site.ts';
import { buried } from './buried.ts';
import { north } from './north.ts';
import { south } from './south.ts';
/** 每片绿洲里没写名字的河堤：1 号一座（埋在沙里），2、3、8、9 号各两座 */
export const wudi: SiteDef[] = [buried, ...south, ...north];
