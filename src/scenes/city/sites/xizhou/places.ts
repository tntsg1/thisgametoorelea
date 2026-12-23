// 西洲的手工场地，格式同清泉市的 Place。每处按章节生成，通用街坊由 plan.ts 里的 LOTS 让开。
import type { Place } from '../../kit.ts';
import { airbase } from './airbase.ts';
import { xzAmmo } from './ammo.ts';
import { camp101, vault101 } from './camp101.ts';
import { dam } from './dam.ts';
import { dawn } from './dawn.ts';
import { industry, industry2 } from './industry.ts';
import { lagrange } from './lagrange.ts';
import { xzMall } from './mall.ts';
import { mall, mine, pows, printing } from './qingshi.ts';
import { xzEstn } from './estn.ts';
import { xzHope } from './hope.ts';
import { power } from './power.ts';
import { hosp, newriver, square, tv, villa, well, yashi } from './sixin.ts';
import { metro, port, snake, songN, songS, tankway, xiongya } from './war.ts';
export const places: Place[] = [dam, dawn, industry, industry2, airbase, camp101, vault101, square, villa, hosp, tv, yashi, newriver, well, metro, songN, songS, tankway, xiongya, snake, port, mall, printing, mine, pows, lagrange, xzMall, xzAmmo, xzEstn, xzHope, power];
