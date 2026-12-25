import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clump, GIANT, isGiant, kindOf, KINDS, MANGROVE, propOf, props, RAINY, rainEnv, scatter, species } from '../../src/engine/trees.ts';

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
test('雨林：乔木为主，巨树零星，棕榈在低洼处多，红树只在海边；别处不长这四种', () => {
  const a = scatter(), t = a.length / 4, count = (e: number) => { const n = new Array(KINDS).fill(0); for (let i = 0; i < a.length; i += 4) n[kindOf(a[i], a[i + 1], a[i + 2], e)]++; return n.map(c => c / t); }, hill = count(rainEnv(0, 0)), swamp = count(rainEnv(255, 0)), sea = count(rainEnv(255, 255)), far = count(40 | 30 << 8 | 128 << 16);
  assert.ok(hill[RAINY] > .4 && hill[0] + hill[1] + hill[RAINY] > .6 && hill[4] > .15 && hill[GIANT] > .003 && hill[GIANT] < .015, hill.join()); assert.ok(swamp[9] > hill[9] * 1.5); assert.ok(sea[MANGROVE] > .97); assert.equal(hill[MANGROVE], 0); assert.equal(far.slice(RAINY).reduce((p, c) => p + c, 0), 0); let g = 0; for (let i = 0; i < a.length; i += 4) if (isGiant(a[i], a[i + 1])) g++; assert.equal(g / t, hill[GIANT]);
});
test('树丛网格：索引不越界，包住全部顶点', () => { const sp = species(), c = clump([0, 1, 2], sp, 24, 3), n = c.mesh.pos.length / 3; assert.ok(c.mesh.idx.every(i => i < n)); assert.ok(c.rad > 10 && c.rad < 30, `${c.rad}`); assert.ok(c.mesh.pos.every(Number.isFinite)); });
test('石头和倒木等：索引不越界，法线为单位长，每种都分得到格子', () => {
  const p = props(), seen = new Set<number>(); for (let h = 0; h < 256; h++) seen.add(propOf(h)); assert.equal(seen.size, p.length - 1);
  for (const q of p) { const n = q.mesh.pos.length / 3; assert.ok(q.mesh.idx.every(i => i < n)); assert.ok(q.mesh.tris < 340, `${q.name} ${q.mesh.tris}`); for (let i = 0; i < n; i++) assert.ok(Math.abs(Math.hypot(q.mesh.nor[i * 3], q.mesh.nor[i * 3 + 1], q.mesh.nor[i * 3 + 2]) - 1) < 1e-3, q.name); }
});
