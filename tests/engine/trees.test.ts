import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scatter, species } from '../../src/engine/trees.ts';

test('树的网格：无非数，索引不越界，法线为单位长，三角形数量在预算内', () => {
  for (const s of species()) for (const [l, m] of s.lod.entries()) {
    const n = m.pos.length / 3; assert.ok([...m.pos, ...m.nor, ...m.uv].every(Number.isFinite), s.name); assert.ok(m.idx.every(i => i < n)); assert.equal(m.idx.length % 3, 0); assert.ok(m.tris <= (l ? 260 : 900), `${s.name} ${l} ${m.tris}`); assert.ok(m.tris > 10);
    for (let i = 0; i < n; i++) { const q = Math.hypot(m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]); assert.ok(Math.abs(q - 1) < 1e-3); } assert.ok(m.uv.every(u => u >= 0 && u <= 1.0001));
    for (let i = 0; i < n; i++) assert.ok(Math.hypot(m.pos[i * 3], m.pos[i * 3 + 1] - s.cy, m.pos[i * 3 + 2]) < s.rad * 1.35, s.name + l);
  }
});
test('散布表：固定不变，各种树都有，枯树是少数', () => { const a = scatter(), b = scatter(), n = [0, 0, 0, 0, 0]; assert.deepEqual(a, b); for (let i = 2; i < a.length; i += 4) n[a[i]]++; const t = a.length / 4; assert.ok(n.every(c => c / t > .03), n.join()); assert.ok(n[3] / t < .08); });
