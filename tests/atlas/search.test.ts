import assert from 'node:assert/strict';
import test from 'node:test';
import { search } from '../../src/ui/search.ts';
const top = (q: string, n = 1) => search(q).slice(0, n).map(h => h.id);
test('名称、别名和拼音首字母都能搜到', () => {
  assert.equal(top('巨石城')[0], 'jushi'); assert.equal(top('sgc')[0], 'shuguang'); assert.equal(top('西洲')[0], 'xizhou_city'); assert.ok(top('404', 4).includes('v404')); assert.ok(top('jsc', 3).includes('jushi'));
  assert.ok(search('动力装甲').some(h => h.type === 'gallery')); assert.ok(search('联盟').some(h => h.type === 'faction'));
});
test('章号可以直接跳转，空输入没有结果', () => { assert.equal(search('630')[0].type, 'chapter'); assert.deepEqual(search('  '), []); assert.ok(!search('1075').some(h => h.type === 'chapter')); });
test('同一处地点不重复出现', () => { const r = search('冰海城').filter(h => h.type === 'place'); assert.equal(new Set(r.map(h => h.id)).size, r.length); assert.ok(!r.some(h => h.id === 'binghai')); });
test('一次搜索在 8 毫秒内', () => { search('a'); const t = performance.now(); for (let i = 0; i < 20; i++) search('曙光'); assert.ok((performance.now() - t) / 20 < 8); });
