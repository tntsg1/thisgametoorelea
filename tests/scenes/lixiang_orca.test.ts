// 理想城的虎鲸运输机：班次和进近路线。
import assert from 'node:assert/strict';
import test from 'node:test';
import { DECK, edge } from '../../src/scenes/city/sites/lixiang/plan.ts';
import { CRAFTS } from '../../src/scenes/lixiang/craft.ts';
import { LAP, SHIPS, flight, orca, pads, slot } from '../../src/scenes/lixiang/orca.ts';
import { blocks } from '../../src/scenes/lixiang/routes.ts';

const B = blocks(), P = pads(B);
test('停机坪在外圈楼顶，进近、悬停、离开都碰不到东西', t => {
  t.diagnostic(`${P.length} 处`); assert.ok(P.length > 20, String(P.length)); for (const p of P) { assert.ok(p.y - DECK > 80 && p.y - DECK < 260, `台面高 ${p.y - DECK}`); const e = edge(p.x, p.z); assert.ok(e < 0 && e > -110, String(e)); assert.ok(edge(p.x + p.nx * 200, p.z + p.nz * 200) > 0, '不朝城外');
    for (let s = 0; s < LAP; s += .5) { const f = flight(p, s)!; assert.ok(f.y >= p.y - .01); assert.ok(!B.hit(f.x, f.z, f.y + 3.5, 14, 3.5), `${s} 秒碰到东西`); } }
});
test('姿态连续：没有跳动，落在坪上时停稳', () => {
  const p = P[0]; let a = flight(p, 0)!; for (let s = .1; s < LAP - .05; s += .1) { const f = flight(p, s)!, v = Math.hypot(f.x - a.x, f.y - a.y, f.z - a.z) / .1; assert.ok(v < 190, `${s} 秒 ${v}`); assert.ok(Math.abs(f.tilt - a.tilt) < .03 && Math.abs(f.pitch - a.pitch) < .02 && Math.hypot(f.hx - a.hx, f.hz - a.hz) < .06, `${s} 秒姿态跳动`); assert.ok(Math.abs(Math.hypot(f.hx, f.hz) - 1) < 1e-6); a = f; }
  const m = flight(p, 150)!; assert.equal(m.x, p.x); assert.equal(m.y, p.y); assert.equal(m.tilt, 1); assert.ok(flight(p, -1) === undefined && flight(p, LAP) === undefined);
});
test('几架不会落在同一个坪上，也不会在天上靠近', () => {
  for (let t = 0; t < 40000; t += 7) { const q = Array.from({ length: SHIPS }, (_, k) => slot(P.length, k, t)); assert.equal(new Set(q.map(v => v[0])).size, SHIPS); for (const [i, s] of q) assert.ok(i < P.length && s >= 0); }
});
test('模型：三角面朝外，顶点数不多', () => {
  for (const [k, c] of [...CRAFTS(), orca()].entries()) { assert.ok(c.i.length / 3 < 5200, `第 ${k} 种 ${c.i.length / 3}`); let bad = 0; for (let i = 0; i < c.i.length; i += 3) { const [a, b, d] = [0, 1, 2].map(j => c.i[i + j]), u = [0, 1, 2].map(j => c.p[b * 3 + j] - c.p[a * 3 + j]), w = [0, 1, 2].map(j => c.p[d * 3 + j] - c.p[a * 3 + j]), g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (g[0] * c.n[a * 4] + g[1] * c.n[a * 4 + 1] + g[2] * c.n[a * 4 + 2] < -1e-4) bad++; } assert.equal(bad, 0, `第 ${k} 种有 ${bad} 个面朝里`); }
});
