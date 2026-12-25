// 北岛的手工场地。只登记范围、不留外轮廓：有轮廓的地方远看会涂成一整片水泥色。
import type { Place } from '../../kit.ts';
import { bay, navy } from './navy.ts';
import { towns } from './town.ts';
import { yard } from './yard.ts';
const bare = (p: Place): Place => ({ ...p, poly: [] });
export const places: Place[] = [...towns, navy, bay, yard].map(bare);
