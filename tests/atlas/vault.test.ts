import assert from 'node:assert/strict';
import test from 'node:test';
import { FILES, LAYERS, SRC } from '../../src/vaults/layers.ts';
import { ABOUT, build, LEVELS, plan, ROOMS } from '../../src/vaults/v404.ts';
import { existsSync } from 'node:fs';
test('404 各层设备数量与原文一致', () => {
  const t = (l: number) => plan(l).tally;
  assert.equal(t(1).培养舱, 100, 'B1 一百台培养舱（第 2 章）'); assert.equal(t(2).培养舱, 400, 'B2 的 C、D 区各两百台（第 98 章）'); assert.equal(t(2).床, 200, 'B2 的 B 区两百间（第 97 章）');
  assert.equal(t(3).种植架, 50, 'B3 五十座种植架（第 190 章）'); assert.equal(t(3).黑箱, 2, 'B3 两台黑箱（第 191 章）'); const b4 = t(4); assert.equal(b4.轻型外骨骼, 200); assert.equal(b4.重型外骨骼, 20); assert.equal(b4.黑箱, 4); assert.ok(b4.无人机 >= 300, '三百多架无人机（第 284 章）');
});
test('404 越往下面积越大，几何体有效且不超预算', () => {
  let tri = 0, n = 0; LEVELS.forEach((l, i) => { if (i) assert.ok(l.r > LEVELS[i - 1].r && l.y < LEVELS[i - 1].y); for (const c of build(l.k)) { n++; tri += c.idx.length / 3; assert.ok(!c.pos.some(Number.isNaN), c.key); assert.ok(c.idx.every(v => v < c.pos.length / 3), c.key); assert.equal(c.nor.length / 4, c.pos.length / 3); assert.ok(c.nor.every((v, k) => k % 4 !== 3 || v >= 0 && v < LAYERS)); } });
  assert.ok(tri < 1.3e6, `三角面 ${tri}`); assert.ok(n < 150, `区块 ${n}`);
});
test('每层都有说明和房间标注，标注落在楼层范围内', () => { for (const l of LEVELS) { assert.ok(ABOUT[l.k]); assert.ok(ROOMS[l.k].length >= 5); if (l.k !== 1 && l.k !== 3) for (const [n, x, z] of ROOMS[l.k]) assert.ok(Math.hypot(x, z) < l.r + 20, n); } });
test('材质引用的贴图都在素材目录里', () => { assert.equal(SRC.length, LAYERS); for (const f of FILES) assert.ok(existsSync(`assets/tex/${f}.webp`), f); });
