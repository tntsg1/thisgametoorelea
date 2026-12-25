import assert from 'node:assert/strict';
import test from 'node:test';
import { coralOf, corals, kelp } from '../../src/engine/corals.ts';

test('海床上的东西：形状完整、面数有上限、法线是单位长度、有一部分埋在地里', () => {
  const list = corals(); assert.equal(list.length, 12);
  for (const c of list) {
    const { pos, nor, uv, idx, tris } = c.mesh; assert.ok(tris > 4 && tris <= 500, `${c.name} ${tris}`); assert.equal(pos.length / 3, uv.length / 4); let lo = 1e9, hi = -1e9;
    for (let i = 0; i < pos.length; i += 3) { assert.ok(Number.isFinite(pos[i] + pos[i + 1] + pos[i + 2])); lo = Math.min(lo, pos[i + 1]); hi = Math.max(hi, pos[i + 1]); const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]); assert.ok(l > .9 && l < 1.1, `${c.name} 法线 ${l}`); } assert.ok(lo - c.sink < .01 && hi > .2, `${c.name} ${lo} ${hi}`);
    for (const i of idx) assert.ok(i < pos.length / 3); assert.equal(c.pal.length, 4); for (const p of c.pal) for (const v of p) assert.ok(v > 0 && v < .6);
  }
});
test('近处的格子八种珊瑚都轮得到', () => { const n = new Set(Array.from({ length: 256 }, (_, i) => coralOf(i))); assert.deepEqual([...n].sort(), [0, 1, 2, 3, 4, 5, 6, 7]); });
test('巨藻三级越远面数越少，高度都在 0 到 1 之间，远处一次画十六株', () => {
  const k = [kelp(0), kelp(1), kelp(2)]; assert.ok(k[0].tris > k[1].tris * 5 && k[1].tris > k[2].tris / 16 * 3); for (const q of k) { assert.equal(q.sub.length / 2, q.pos.length / 3); for (let i = 1; i < q.pos.length; i += 3) assert.ok(q.pos[i] > -.1 && q.pos[i] < 1.12, String(q.pos[i])); } const s = new Set<string>(); for (let i = 0; i < k[2].sub.length; i += 2) s.add(k[2].sub[i] + ',' + k[2].sub[i + 1]); assert.equal(s.size, 16);
});
