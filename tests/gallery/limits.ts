// 图鉴模型的上限检查：逐件生成，数三角形和绘制调用，并看数据是否完整。分成几份，由 limits.*.test.ts 并行跑。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import gallery from '../../data/gallery.json' with { type: 'json' };
import { MODELS } from '../../src/gallery/models/list.ts';
import { LIMIT, calls, pack } from '../../src/gallery/models/pack.ts';
import { make } from '../../src/gallery/models/tasks.ts';

export const SHARDS = 4;
export const run = (shard: number) => Object.keys(MODELS).forEach((id, i) => { if (i % SHARDS !== shard) return; test(id, async () => {
  const m = MODELS[id], r = pack(m, await make(id)), tris = r.chunks.reduce((s, c) => s + c.idx.length / 3 * (1 + (c.also?.length ?? 0)), 0), n = calls(m, r);
  assert.ok(tris <= LIMIT.tris, `${id} 有 ${tris} 个三角形，上限 ${LIMIT.tris}`); assert.ok(n <= LIMIT.calls, `${id} 有 ${n} 次绘制调用，上限 ${LIMIT.calls}`); assert.ok(tris > 500, `${id} 几乎是空的`);
  let lo = 1e9, hi = -1e9; for (const c of r.chunks) { const v = c.pos.length / 3, y = r.pivots[c.node]?.[1] ?? 0; for (let k = 0; k < c.pos.length; k++) { if (!Number.isFinite(c.pos[k])) assert.fail(`${id} 有无效坐标`); if (k % 3 === 1) { lo = Math.min(lo, c.pos[k] + y); hi = Math.max(hi, c.pos[k] + y); } } for (const q of c.idx) if (q >= v) assert.fail(`${id} 的索引越界`); }
  assert.ok(hi > lo); assert.ok(gallery.some(e => e.id === id), `${id} 不在 data/gallery.json 里`);
  if (!m.float) assert.ok(lo > -(hi - lo) * .05, `${id} 陷进地面 ${-lo} 米`);
}); });
