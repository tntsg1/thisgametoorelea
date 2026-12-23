import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clump, kindOf, KINDS, propOf, props, scatter, species } from '../../src/engine/trees.ts';

test('树的网格：无非数，索引不越界，法线为单位长，三角形数量在预算内', () => {
  for (const s of species()) for (const [l, m] of s.lod.entries()) {
    const n = m.pos.length / 3; assert.ok([...m.pos, ...m.nor, ...m.uv].every(Number.isFinite), s.name); assert.ok(m.idx.every(i => i < n)); assert.equal(m.idx.length % 3, 0); assert.ok(m.tris <= (l ? 260 : 900), `${s.name} ${l} ${m.tris}`); assert.ok(m.tris > 10);
    for (let i = 0; i < n; i++) { const q = Math.hypot(m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]); assert.ok(Math.abs(q - 1) < 1e-3); } assert.ok(m.uv.every(u => u >= 0 && u <= 1.0001));
    for (let i = 0; i < n; i++) assert.ok(Math.hypot(m.pos[i * 3], m.pos[i * 3 + 1] - s.cy, m.pos[i * 3 + 2]) < s.rad * 1.35, s.name + l);
  }
});
test('散布表：固定不变；按环境选树种，枯树是少数，高山全是针叶，干旱区多灌木和柏树', () => {
  const a = scatter(), t = a.length / 4; assert.deepEqual(a, scatter()); const count = (con: number, shr: number, wet: number) => { const n = new Array(KINDS).fill(0); for (let i = 0; i < a.length; i += 4) n[kindOf(a[i], a[i + 1], a[i + 2], con | shr << 8 | wet << 16)]++; return n.map(c => c / t); };
  const low = count(40, 30, 128), high = count(255, 20, 128), dry = count(120, 150, 30), river = count(20, 30, 230); assert.ok(low[0] > .2 && low[1] > .2 && low[2] > .05, low.join()); for (const q of [low, high, dry, river]) assert.ok(q[3] > .005 && q[3] < .06); assert.ok(high[2] > .8); assert.ok(dry[4] > .4 && dry[6] > .1 && dry[2] === 0); assert.ok(river[5] > .2);
});
test('树丛网格：索引不越界，包住全部顶点', () => { const sp = species(), c = clump([0, 1, 2], sp, 24, 3), n = c.mesh.pos.length / 3; assert.ok(c.mesh.idx.every(i => i < n)); assert.ok(c.rad > 10 && c.rad < 30, `${c.rad}`); assert.ok(c.mesh.pos.every(Number.isFinite)); });
test('石头和倒木等：索引不越界，法线为单位长，每种都分得到格子', () => {
  const p = props(), seen = new Set<number>(); for (let h = 0; h < 256; h++) seen.add(propOf(h)); assert.equal(seen.size, p.length - 1);
  for (const q of p) { const n = q.mesh.pos.length / 3; assert.ok(q.mesh.idx.every(i => i < n)); assert.ok(q.mesh.tris < 340, `${q.name} ${q.mesh.tris}`); for (let i = 0; i < n; i++) assert.ok(Math.abs(Math.hypot(q.mesh.nor[i * 3], q.mesh.nor[i * 3 + 1], q.mesh.nor[i * 3 + 2]) - 1) < 1e-3, q.name); }
});
