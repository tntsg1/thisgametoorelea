// 理想城的地标。地块在 ../plan.ts 的 LOTS 里定好，每处一个文件，在这里登记；还没做的先立一栋普通大楼占位，免得城里空一块。
import { M } from '../../../city.ts';
import { bx, place, type Place } from '../../../kit.ts';
import { rng } from '../../../../../shared/noise.ts';
import { LOT, LOTS } from '../plan.ts';
import { CLEAN, heightAt, skin } from '../towers.ts';
import { council } from './council.ts';
import { banquet } from './banquet.ts';
import { cafe } from './cafe.ts';
import { chicken } from './chicken.ts';
import { cells } from './cells.ts';
import { changge } from './changge.ts';
import { duandian } from './duandian.ts';
import { hospital } from './hospital.ts';
import { ideal } from './ideal.ts';
import { industry, quay } from './industry.ts';
import { kangmao } from './kangmao.ts';
import { mansions } from './mansions.ts';
import { nightcity } from './nightcity.ts';
import { ruyue } from './ruyue.ts';
import { skull } from './skull.ts';
import { SKYWAYS } from './skyway.ts';
import { STELE_MARKS } from './stele.ts';
import { stock } from './stock.ts';
import { uni } from './uni.ts';
import { yinyi } from './yinyi.ts';

/** 做好的地标：编号 → 场地 */
const DONE: Record<string, Place> = { council, uni, kangmao, hospital, yinyi, duandian, changge, ideal, banquet, nightcity, ruyue, stock, skull, cafe, chicken, /* 街坊伸进来的边角沿地块切开 */ mansions: { ...mansions, trim: true }, cells, industry, ...STELE_MARKS };
const stand = ([id, , , , a, b]: (typeof LOTS)[number], i: number): Place => place('lx:' + id, LOT[id], [], (_ch, e) => {
  const p = LOT[id], x = (p[0][0] + p[2][0]) / 2, z = (p[0][1] + p[2][1]) / 2, r = rng(i * 71 + 3), s = skin(r), ang = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]); e.blds.push(bx(x, z, a * .8, b * .8, 32, 'podium', 'concrete', s.tint, { ...CLEAN, m: M.Podium, lit: .8, seed: i + 9 }, ang), bx(x, z, 48, 44, Math.max(520, heightAt(x, z, () => .6)), s.sty, s.mat, s.tint, { ...CLEAN, m: M.Mega, tag: 'spire', lit: .8, seed: i * 97 + 5 }, ang));
});
export const MARKS: Place[] = [...LOTS.map((q, i) => DONE[q[0]] ?? stand(q, i)), quay, ...SKYWAYS];
