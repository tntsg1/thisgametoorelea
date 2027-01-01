// 图鉴模型的上限检查：逐件生成，数三角形和绘制调用，并看数据是否完整。分成几份，由 limits.*.test.ts 并行跑。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import gallery from '../../data/gallery.json' with { type: 'json' };
import { MODELS } from '../../src/gallery/models/list.ts';
import { LIMIT, NEAR, calls, callsOpen, load } from '../../src/gallery/models/pack.ts';
import { draft, fine, ready } from '../../src/gallery/models/tasks.ts';

export const SHARDS = 4;
export const run = (shard: number) => Object.keys(MODELS).forEach((id, i) => { if (i % SHARDS !== shard) return; test(id, async () => {
  const m = MODELS[id], most = m.tris ?? LIMIT.tris, r = await ready(id), n = calls(m, r), T = m.inner?.fine?.tiles ?? [], near = m.inner?.fine?.near ?? NEAR, F: number[] = [];
  for (let i = 0; i < T.length; i++) { const q = (await fine(id, i)).chunks.reduce((s, c) => s + c.idx.length / 3, 0); assert.ok(q <= near.tris, `${id} 第 ${i} 块细节有 ${q} 个三角形，上限 ${near.tris}`); F.push(q); }
  const L = load(r, F, T, near, m.slide?.gone), tris = L.shut; for (const [k, v] of [['合上', L.shut], ['剖开', L.open], ['走近', Math.max(0, ...L.near)]] as const) assert.ok(v <= most, `${id} ${k}时有 ${Math.round(v)} 个三角形，上限 ${most}`);
  if (m.lights) { assert.ok(m.lights.length <= 8, `${id} 的舱内主灯超过 8 盏`); for (const q of m.lights) assert.ok(q.at.every(Number.isFinite) && q.r > 0, `${id} 的灯 ${q.name} 数据不对`); }
  assert.ok(n <= LIMIT.calls, `${id} 有 ${n} 次绘制调用，上限 ${LIMIT.calls}`); if (T.length) { const k = callsOpen(m, r) + near.tiles; assert.ok(k <= LIMIT.calls, `${id} 走近时有 ${k} 次绘制调用，上限 ${LIMIT.calls}`); } assert.ok(tris > 500, `${id} 几乎是空的`);
  let lo = 1e9, hi = -1e9; for (const c of r.chunks) { const v = c.pos.length / 3, y = r.pivots[c.node]?.[1] ?? 0; for (let k = 0; k < c.pos.length; k++) { if (!Number.isFinite(c.pos[k])) assert.fail(`${id} 有无效坐标`); if (k % 3 === 1) { lo = Math.min(lo, c.pos[k] + y); hi = Math.max(hi, c.pos[k] + y); } } for (const q of c.idx) if (q >= v) assert.fail(`${id} 的索引越界`); }
  assert.ok(hi > lo); assert.ok(gallery.some(e => e.id === id), `${id} 不在 data/gallery.json 里`);
  // 先出的粗版外形：有东西、数据完整、大小和成品差不多
  const d = await draft(id); let dl = 1e9, dh = -1e9, dt = 0; for (const c of d.chunks) { const y = d.pivots[c.node]?.[1] ?? 0; dt += c.idx.length / 3; for (let k = 0; k < c.pos.length; k++) { if (!Number.isFinite(c.pos[k])) assert.fail(`${id} 的粗版有无效坐标`); if (k % 3 === 1) { dl = Math.min(dl, c.pos[k] + y); dh = Math.max(dh, c.pos[k] + y); } } } assert.ok(dt > 500 && dt <= most * 1.1, `${id} 的粗版有 ${dt} 个三角形`); assert.ok(Math.abs((dh - dl) / (hi - lo) - 1) < .12, `${id} 的粗版高 ${dh - dl} 米，成品高 ${hi - lo} 米`);
  if (!m.float) assert.ok(lo > -(hi - lo) * .05, `${id} 陷进地面 ${-lo} 米`);
}); });
