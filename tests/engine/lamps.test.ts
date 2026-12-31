import assert from 'node:assert/strict';
import test from 'node:test';
import { heads, lampsAt } from '../../src/engine/lamps.ts';
import type { Bld } from '../../src/scenes/city/city.ts';
import { lightSet } from '../../src/scenes/city/lights.ts';
import { Mesh } from '../../src/scenes/city/mesh.ts';
import { RoadCls } from '../../src/scenes/city/plan.ts';
import { places } from '../../src/scenes/city/places.ts';
import { SITES } from '../../src/scenes/city/sites/index.ts';

/** 点到折线的距离 */
const lineDist = (l: [number, number][], x: number, z: number) => Math.min(...l.slice(1).map((b, i) => { const a = l[i], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t); }));

test('只有住着人的聚落亮灯：战前、建成以前和撤离以后全黑', () => {
  assert.deepEqual(lampsAt(-1), []); { const q = lampsAt(-2); assert.ok(q.length && q.every(e => e.id.startsWith('old_')), '战前只有北郊亮灯'); } const at = (ch: number) => lampsAt(ch).map(q => q.id), has = (ch: number, on: string[], off: string[]) => { const q = at(ch); for (const i of on) assert.ok(q.includes(i), `第 ${ch} 章 ${i} 应该亮`); for (const i of off) assert.ok(!q.includes(i), `第 ${ch} 章 ${i} 应该黑`); };
  has(1, ['jushi', 'beite', 'brown'], ['shuguang', 'factory', 'yuanxi', 'linghu', 'shao_bei', 'shao_nan']); has(300, ['shuguang', 'factory', 'yuanxi', 'airport', 'shao_bei'], ['gonglu', 'shao_xi']); has(630, ['linghu', 'shuangmao', 'shao_xi', 'shao_dong', 'jie76'], ['gonglu', 'baoxin']); has(1060, ['gonglu'], []);
});
test('灯都落在所属聚落的范围内，数值有效，总数不过量', () => {
  let n = 0; for (const q of lampsAt(630)) { const p = places.find(p => p.id === q.id)!, own = p.era(630).streets.map(s => s.p as [number, number][]); /* 路灯沿着聚落自己的路排，进场路和商业街会伸到方框外面 */ n += q.data.length / 5; for (let i = 0; i < q.data.length; i += 5) { const [x, y, z, I, R] = q.data.subarray(i, i + 5); assert.ok([x, y, z, I, R].every(Number.isFinite)); assert.ok(q.x + x > p.b.x0 - 120 && q.x + x < p.b.x1 + 120 && q.z + z > p.b.z0 - 120 && q.z + z < p.b.z1 + 120 || own.some(l => lineDist(l, q.x + x, q.z + z) < 30), `${q.id} ${q.x + x},${q.z + z}`); assert.ok(Math.abs(I) > 0 && Math.abs(I) <= 20 && Math.abs(R) > 3 && Math.abs(R) < 80, `${q.id} ${I} ${R}`) /* 半径为负表示冷色灯 */; } }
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
test('布朗农庄的岗台、电线杆和门廊上的灯，远处也看得到', () => {
  const q = lampsAt(630).find(q => q.id === 'brown')!; let n = 0; for (let i = 3; i < q.data.length; i += 5) if (q.data[i] < 0) n++; assert.equal(n, 10);
});
test('画出来的灯头折算成照亮周围的灯；被楼挡住的方向记下距离', () => {
  const m = new Mesh(0, 0); m.frame(0, 0, 0); m.mat('plain', 'concrete', [.5, .5, .5]); m.box(0, 0, 0, 1, 1, 1); m.mat('lamp', 'concrete', [1, 1, 1], { lit: 1 }); m.box(0, 6, 0, .3, 6.2, .2, { bottom: true }); m.box(40, 6, 0, .3, 6.2, .2, { bottom: true }); m.mat('plain', 'concrete', [.5, .5, .5]);
  m.mat('glow', 'concrete', [1, .1, .1], { lit: 1, green: 1 }); m.box(0, 20, 0, .3, 20.5, .3); m.done(); assert.equal(m.lamps.length, 14, '两盏灯，航空障碍灯不算'); assert.ok(Math.abs(m.lamps[7] - 40) < .01 && Math.abs(m.lamps[1] - 6.1) < .01);
  const b = { x: 12, z: 0, ux: 1, uz: 0, a: 4, b: 10, h: 12, keep: 1, lit: 0 } as Bld, q = lightSet(m.lamps, [b], () => 0, 0, 0, 0, [], () => true, () => 0)!, at = (i: number, k: number) => (q.o[i * 8 + (k >> 2)] >>> (k & 3) * 8 & 255) / 4;
  assert.equal(at(0, 0), 8); assert.ok(at(0, 16) > 60); assert.equal(at(1, 16), 24); assert.ok(at(1, 0) > 60); // 往东 8 米是墙，往西没有；另一盏相反
  assert.equal(lightSet(m.lamps, [{ ...b, h: 3 }], () => 0, 0, 0, 0, [], () => true, () => 0)!.o[0] & 255, 252, '比灯矮的楼不挡光');
});
test('西洲和布格拉也有夜灯：黎明城、工业区、钢铁厂区的路灯都算到，灯都落在城市范围内；战前全黑', () => {
  for (const [city, ids] of [['xizhou', ['xz:dawn', 'xz:industry', 'xz:101camp']], ['bugela', ['steel', 'works', 'south']]] as [string, string[]][]) {
    const [x0, z0, x1, z1] = SITES.find(d => d.id === city)!.bounds, L = lampsAt(630, city); assert.deepEqual(lampsAt(-2, city), []); for (const id of ids) { const q = L.find(q => q.id === id)!; let k = 0; for (let i = 3; i < q.data.length; i += 5) if (q.data[i] < 0) k++; assert.ok(k > 30, id); }
    let n = 0, road = 0; for (const q of L) { n += q.data.length / 5; if (q.id.includes(':road:')) road += q.data.length / 5; for (let i = 0; i < q.data.length; i += 5) { const [x, y, z, I, R] = q.data.subarray(i, i + 5); assert.ok([x, y, z, I, R].every(Number.isFinite)); assert.ok(q.x + x > x0 && q.x + x < x1 && q.z + z > z0 && q.z + z < z1, q.id); assert.ok(Math.abs(y) < 400, `${q.id} 高差 ${y}`); } }
    assert.ok(road > 300, city + ' 干道路灯 ' + road); assert.ok(n > 5000 && n < 40000, city + ' 灯的总数 ' + n);
  }
});
