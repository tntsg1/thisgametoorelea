// 手机网页的数据：线条城市、几栋总部的轮廓、商城展品的点、图鉴模型的参数。由 tools/net_phone.mjs 调用。
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { cityLines, outline } from '../src/scenes/lixiang/lines.ts';
import { tasks } from '../src/gallery/models/tasks.ts';
import { MODELS } from '../src/gallery/models/list.ts';
import { MARKS } from '../src/net/fx/city.ts';
import { ITEMS } from '../src/net/sites/shop.ts';
import { pack } from '../src/net/phone/pack.ts';

const out = process.argv[2]; mkdirSync(out, { recursive: true }); let size = 0;
const put = (n: string, L: [Float32Array, number][]) => { const s = JSON.stringify(gzipSync(pack(L), { level: 9 }).toString('base64')); size += s.length; writeFileSync(`${out}/${n}.json`, s); };
const q = cityLines(); put('city', [[q.t, 4], [q.g, 3], [q.s, 4], [q.h, 3]]);
for (const m of MARKS) { const o = outline(m.id); if (o) put('o_' + m.id, [[o.l, 4], [o.h, 3]]); }
for (const x of ITEMS) { const r = await tasks['gallery:cloud']({ id: x.g, n: 13000, at: x.at }) as [Float32Array]; put(`c_${x.g}${x.at ? '_' + Math.round(x.at[0] * 100) : ''}`, [[r[0], 6]]); }
/** 图鉴条目用到的只有参数和部件的名字 */
writeFileSync(`${out}/../../models.json`, JSON.stringify(Object.fromEntries(Object.entries(MODELS).map(([k, m]) => [k, { rows: m.rows, parts: m.parts?.map(p => ({ name: p.name, ch: p.ch, guess: p.guess })) }]))));
console.log(`线条和点 ${(size / 1e6).toFixed(2)}MB`);
