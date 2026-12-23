import assert from 'node:assert/strict';
import test from 'node:test';
import { MOVED, REG, R, anchorAt, llToWorld, site } from '../../src/shared/geo.ts';

test('局部坐标与世界坐标往返一致，50 公里外误差小于 1 毫米', () => {
  for (const k of Object.keys(REG.sites)) for (const [x, z] of [[0, 0], [-9120, 9920], [50000, -30000]]) {
    const f = site(k), p = f.toLocal(f.toWorld(x, 120, z)); assert.ok(Math.hypot(p[0] - x, p[1] - 120, p[2] - z) < 1e-3, k);
  }
});
test('坐标系原点与登记的经纬度相符', () => { for (const [k, s] of Object.entries(REG.sites)) { const q = MOVED.sites[k] ?? s.lonLat, w = llToWorld(q[0], q[1]), v = site(k).toWorld(0, 0, 0); assert.ok(Math.hypot(w[0] - v[0], w[1] - v[1], w[2] - v[2]) < 2000, k); } });
test('没有挪过位置的坐标系，方向与旧版锚点矩阵一致', () => { for (const [k, s] of Object.entries(REG.sites)) { if (MOVED.sites[k]) continue; const m = s.localToWorld, x = -9120, z = 9920, w = [0, 1, 2].map(i => (m[i] * x + m[i + 8] * z + m[i + 12]) * 1e3), l = Math.hypot(...w), v = site(k).dir(x, z); assert.ok(Math.hypot(w[0] / l - v[0], w[1] / l - v[1], w[2] / l - v[2]) * R < 5, k); } });
test('81 号钢铁厂在第 193 章迁址', () => { assert.deepEqual([anchorAt('steel81', 192)!.x, anchorAt('steel81', 192)!.z], [10, 130]); assert.deepEqual([anchorAt('steel81', 193)!.x, anchorAt('steel81', 193)!.z], [118, -4640]); });
test('没有旧锚点的地点从坐标表取位置；清泉市一带不挪动', () => {
  const p = anchorAt('ding1', 700)!, w = llToWorld(MOVED.places.ding1[0], MOVED.places.ding1[1]), v = p.site.toWorld(p.x, 0, p.z); assert.ok(Math.hypot(w[0] - v[0], w[1] - v[1], w[2] - v[2]) < 1);
  assert.equal(MOVED.sites['qingquan:'], undefined); assert.equal(MOVED.sites['xizhou:'], undefined); assert.equal(anchorAt('不存在', 700), undefined);
});
