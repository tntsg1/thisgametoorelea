import type { Site } from '../core.ts';
import { find, home } from './home.ts';
import { news } from './news.ts';
import { forum } from './forum.ts';
import { market } from './market.ts';
import { shop } from './shop.ts';
import { airport, archive, citizen, council, food, fund, inbox, jobs, wiki } from './civic.ts';
import { arcade, corps, live, uni } from './corp.ts';
export const SITES: Site[] = [home, find, news, market, wiki, forum, arcade, live, shop, food, airport, jobs, inbox, citizen, council, fund, archive, uni, ...corps];
