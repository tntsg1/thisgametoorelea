import assert from 'node:assert/strict';
import test from 'node:test';
import { sorts } from '../../src/engine/gl.ts';
const it = (id: number, renderOrder: number, dist: number, rev: boolean) => ({ id, groupOrder: 0, renderOrder, z: rev ? 1 / dist : 1 - 1 / dist, material: { id: 1 } }) as any;
for (const rev of [true, false]) test(`绘制顺序（${rev ? '反向' : '普通'}深度）：先看 renderOrder，再看远近`, () => {
  const q = sorts(rev), run = (l: any[], f: any) => { l.sort(f); if (rev) l.reverse(); return l.map(x => x.id); }; // Three.js 在反向深度下排序后会整体倒转
  assert.deepEqual(run([it(1, 1e6, 9, rev), it(2, 0, 50, rev), it(3, 0, 5, rev)], q.opaque), [3, 2, 1]);
  assert.deepEqual(run([it(1, 18, 9, rev), it(2, 5, 5, rev), it(3, 5, 50, rev), it(4, 21, 90, rev)], q.transparent), [3, 2, 1, 4]);
});
