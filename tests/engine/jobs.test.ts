import assert from 'node:assert/strict';
import test from 'node:test';
import { rank } from '../../src/engine/rank.ts';

test('后台任务的先后：路过时预备的避难所排在地块和楼房后面，点开以后马上排到最前', () => {
  let open = false; const vault = { task: 'vault:build', pri: () => open ? 1040 : -21 }, tile = { task: 'earth:tile', pri: 52 }, chunk = { task: 'scenes:chunk', pri: 30 };
  assert.ok(rank(vault, 0) < rank(tile, 0) && rank(vault, 0) < rank(chunk, 0)); assert.ok(rank(chunk, 0) > rank(tile, 0), '前两个线程先做楼房'); assert.ok(rank(chunk, 2) < rank(tile, 2));
  open = true; for (const w of [0, 1, 2]) assert.ok(rank(vault, w) > rank(chunk, w) && rank(vault, w) > rank(tile, w));
});
