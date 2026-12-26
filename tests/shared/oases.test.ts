// 落霞行省五片绿洲的范围：面积对得上书里写的，城在里面，该在外面的在外面，边不圆
import test from 'node:test';
import assert from 'node:assert/strict';
import { OZ } from '../../src/shared/oases.data.ts';
import { loadOases, oasisAt, sandsAt } from '../../src/shared/sands.ts';
await loadOases();

test('面积：9 号约十万、3 号约五万、2 号不到七万平方公里；边参差，不圆', () => {
  const A: Record<number, number> = {}, L: Record<number, number> = {}, s = 1 / 24, dy = s * 111.2, add = (o: Record<number, number>, k: number, v: number) => { o[k] = (o[k] ?? 0) + v; };
  for (let la = OZ.lat0 + .1; la < OZ.lat1 - .1; la += s) { const dx = dy * Math.cos(la * Math.PI / 180); for (let lo = OZ.lon0 + .1; lo < OZ.lon1 - .1; lo += s) { const [d, id] = oasisAt(lo, la); if (d <= 0) continue; add(A, id, dx * dy); for (const [u, v, l] of [[s, 0, dy], [-s, 0, dy], [0, s, dx], [0, -s, dx]]) if (oasisAt(lo + u, la + v)[0] <= 0) add(L, id, l); } }
  const near = (k: number, want: number) => assert.ok(Math.abs(A[k] / want - 1) < .06, `${k} 号 ${A[k].toFixed(0)} 平方公里`); near(9, 1e5); near(3, 5e4); assert.ok(A[2] > 6e4 && A[2] < 7e4, `2 号 ${A[2].toFixed(0)}`); assert.ok(A[8] < A[9] && A[1] > 1e4);
  // 沿格子量的周长，圆是同面积圆周的 4/π 倍（1.27）
  for (const k of [9, 3, 2, 8]) { const q = L[k] / (2 * Math.sqrt(Math.PI * A[k])); assert.ok(q > 1.8, `${k} 号的边太圆：${q.toFixed(2)}`); }
});
test('几座河堤在各自的绿洲里，比斯特镇和号角堡在外面', () => {
  for (const [lo, la, k] of [[102, 38.9, 9], [100.23, 39.12, 9], [94.9, 40.17, 3], [85.6, 41.3, 2]]) { const [d, id] = oasisAt(lo, la); assert.equal(id, k); assert.ok(d > 9, `${k} 号绿洲里 ${lo},${la} 离边 ${d.toFixed(1)} 公里`); }
  assert.ok(oasisAt(91.4, 40.7)[0] < -8); assert.ok(oasisAt(90.79, 40.69)[0] < 0); assert.equal(oasisAt(100.3, 30.5)[1], 0);
});
test('4 号最绿，2 号比 9 号黄，1 号只剩一点痕迹', () => {
  const nine = sandsAt(100.8, 39.15), two = sandsAt(86.6, 41.3), one = sandsAt(88.2, 38.9); assert.ok(nine[2] > .8 && two[2] > .55 && one[2] < .35, [nine[2], two[2], one[2]].map(v => v.toFixed(2)).join(' '));
  assert.ok(nine[3] > two[3] + .2); assert.equal(sandsAt(99.1, 28.6)[3], 1);
});
