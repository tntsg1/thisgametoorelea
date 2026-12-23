import assert from 'node:assert/strict';
import test from 'node:test';
import { heads, lampsAt, SINCE } from '../../src/engine/lamps.ts';
import { RoadCls } from '../../src/scenes/city/plan.ts';
import { places } from '../../src/scenes/city/places.ts';
import { SITES } from '../../src/scenes/city/sites/index.ts';

test('只有住着人的聚落亮灯：建成以前和战前全黑，废弃的公路镇不亮', () => {
  assert.deepEqual(lampsAt(-2), []); const at = (ch: number) => lampsAt(ch).map(q => q.id);
  for (const [id, ch] of Object.entries(SINCE)) { assert.ok(places.some(p => p.id === id), id); if (ch > 1) assert.ok(!at(ch - 1).includes(id), id); assert.ok(at(ch).includes(id), id); }
  assert.ok(!at(630).includes('gonglu'));
});
test('灯都落在所属聚落的范围内，数值有效，总数不过量', () => {
  let n = 0; for (const q of lampsAt(630)) { const p = places.find(p => p.id === q.id)!; n += q.data.length / 5; for (let i = 0; i < q.data.length; i += 5) { const [x, y, z, I, R] = q.data.subarray(i, i + 5); assert.ok([x, y, z, I, R].every(Number.isFinite)); assert.ok(q.x + x > p.b.x0 - 120 && q.x + x < p.b.x1 + 120 && q.z + z > p.b.z0 - 120 && q.z + z < p.b.z1 + 120, q.id); assert.ok(Math.abs(I) > 0 && Math.abs(I) <= 20 && R > 3 && R < 80); } }
  assert.ok(n > 1500 && n < 40000, '灯的总数 ' + n);
});
test('路灯约 36 米一盏、左右交替；土路和荒废的路没有', () => {
  const s = { p: [[0, 0], [720, 0]] as [number, number][], hw: 6, cls: RoadCls.New, seed: 1, ruin: 0 }, h = heads(s);
  assert.ok(h.length >= 18 && h.length <= 21, '盏数 ' + h.length); for (let i = 1; i < h.length; i++) { assert.ok(Math.abs(h[i][0] - h[i - 1][0] - 36) < 1); assert.ok(h[i][1] * h[i - 1][1] < 0); }
  assert.equal(heads({ ...s, cls: RoadCls.Dirt }).length, 0); assert.equal(heads({ ...s, ruin: .6 }).length, 0);
  assert.equal(heads({ ...s, hw: 3.4 }).length, 0); assert.ok(heads({ ...s, hw: 3.4, lamps: true }).length > 17); // 窄路只有标了的才有
});
test('前哨基地和曙光城的主路有路灯', () => {
  for (const [id, x, z, R, least] of [['park', 0, 300, 330, 6], ['shuguang', 60, -9800, 500, 20]] as [string, number, number, number, number][]) { const q = lampsAt(630).find(q => q.id === id)!; let n = 0; for (let i = 0; i < q.data.length; i += 5) if (q.data[i + 3] < 0 && Math.abs(q.x + q.data[i] - x) < 60 && Math.abs(q.z + q.data[i + 2] - z) < R) n++; assert.ok(n >= least, id + ' ' + n); }
});
test('每盏路灯都有一片地面光斑，位置和强度与远处的光点一致', () => {
  for (const q of lampsAt(630)) { const on: number[] = []; for (let i = 0; i < q.data.length; i += 5) if (q.data[i + 3] < 0) on.push(i); assert.equal(q.pool.length, on.length * 6, q.id);
    on.forEach((i, k) => { const [x, y, z, I, sx, sz] = q.pool.subarray(k * 6, k * 6 + 6); assert.ok(x === q.data[i] && z === q.data[i + 2] && I === -q.data[i + 3]); assert.ok(Math.abs(q.data[i + 1] - y - 6.5) < .01); assert.ok(Math.abs(sx) < .5 && Math.abs(sz) < .5, `${q.id} 坡度 ${sx} ${sz}`); }); }
});
test('西洲和布格拉也有夜灯：黎明城、工业区、钢铁厂区的路灯都算到，灯都落在城市范围内；战前全黑', () => {
  for (const [city, ids] of [['xizhou', ['xz:dawn', 'xz:industry', 'xz:101camp']], ['bugela', ['steel', 'works', 'south']]] as [string, string[]][]) {
    const [x0, z0, x1, z1] = SITES.find(d => d.id === city)!.bounds, L = lampsAt(630, city); assert.deepEqual(lampsAt(-2, city), []); for (const id of ids) assert.ok(L.find(q => q.id === id)!.pool.length > 30 * 6, id);
    let n = 0, road = 0; for (const q of L) { n += q.data.length / 5; if (q.id.includes(':road:')) road += q.pool.length / 6; for (let i = 0; i < q.data.length; i += 5) { const [x, y, z, I, R] = q.data.subarray(i, i + 5); assert.ok([x, y, z, I, R].every(Number.isFinite)); assert.ok(q.x + x > x0 && q.x + x < x1 && q.z + z > z0 && q.z + z < z1, q.id); assert.ok(Math.abs(y) < 400, `${q.id} 高差 ${y}`); } }
    assert.ok(road > 300, city + ' 干道路灯 ' + road); assert.ok(n > 5000 && n < 40000, city + ' 灯的总数 ' + n);
  }
});
