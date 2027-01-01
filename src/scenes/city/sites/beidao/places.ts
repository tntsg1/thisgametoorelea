// 北岛的手工场地。只登记范围、不留外轮廓：有轮廓的地方远看会涂成一整片水泥色。
import type { Place } from '../../kit.ts';
import { civic } from './civic.ts';
import { front } from './front.ts';
import { grounds } from './field.ts';
import { works } from './heavy.ts';
import { coasts } from './beach.ts';
import { watch } from './watch.ts';
import { bay, navy } from './navy.ts';
import { towns } from './town.ts';
import { yard } from './yard.ts';
import { hallShip } from './hall.ts';
const bare = (p: Place): Place => ({ ...p, poly: [] });
export const places: Place[] = [...towns, ...civic, ...grounds, front, navy, bay, yard, hallShip, ...works, ...coasts, ...watch].map(bare);
