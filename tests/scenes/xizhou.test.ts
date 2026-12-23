import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh } from '../../src/scenes/city/mesh.ts';
import { DAM, LV, SIXIN, T, WELL, dawnR } from '../../src/scenes/city/sites/xizhou/plan.ts';
import { places } from '../../src/scenes/city/sites/xizhou/places.ts';
import { groundInfo, groundY, patches } from '../../src/scenes/city/sites/xizhou/terrain.ts';

test('西洲：四新区竣工前泡在湖里，竣工后露出来（331、618）', () => {
  const c = [SIXIN.reduce((s, p) => s + p[0], 0) / SIXIN.length, SIXIN.reduce((s, p) => s + p[1], 0) / SIXIN.length], a = groundInfo(c[0], c[1], 331), b = groundInfo(c[0], c[1], T.dam1);
  assert.equal(a.water, LV.flood); assert.ok(a.water - a.h > 1, '最浅也过腰'); assert.ok(b.water < b.h + 1.5);
  const v = groundInfo(-5291, 1109, 334); assert.ok(v.h > LV.flood && v.water < v.h, '别墅区入口没被淹（334）'); const w = groundInfo(-5330, 760, 334); assert.ok(w.water > w.h, '别墅区里面淹着');
});
test('西洲：坝建成后湖面比坝后高，铸造井 985 章才挖开', () => {
  const lake = groundInfo(-12000, -2000, T.dam1); assert.equal(lake.water, LV.full); assert.ok(LV.crest > LV.full && LV.dike > LV.full); assert.ok(Math.hypot(DAM.a[0] - DAM.b[0], DAM.a[1] - DAM.b[1]) > 1200);
  assert.ok(groundY(WELL.x, WELL.z, 984) - groundY(WELL.x, WELL.z, 985) > WELL.depth - 10); assert.ok(WELL.r * 2 >= 220 && WELL.r * 2 <= 260);
});
test('西洲：黎明城从 335 章起只增不减', () => { let q = 0; for (let c = 300; c < 1000; c += 5) { const r = dawnR(c); assert.ok(r >= q); q = r; } assert.equal(dawnR(334), 0); assert.ok(patches[0].changesAt!.includes(335)); });
for (const part of [0, 1, 2]) test(`西洲：手工场地的构件都能建出来，顶点有限，半径包得住 ${part + 1}/3`, () => {
  for (const q of places.filter((_, i) => i % 3 === part)) for (const ch of new Set([331, 335, 618, 630, 985, ...q.changesAt])) {
    const e = q.era(ch), step = Math.max(1, Math.floor(e.items.length / 70)); e.items.forEach((it, i) => {
      if (i % step) return; for (const lod of [1, 3]) { if (lod < it.min) continue; const m = new Mesh(it.x, it.z, groundY(it.x, it.z, ch)), lf = new Mesh(it.x, it.z); it.build(m, groundY(it.x, it.z, ch), lod, (x, z) => groundY(x, z, ch), lf); if (m.n) { const g = m.done(); assert.ok(Number.isFinite(g.sx + g.sy), `${q.id}@${ch} 第 ${i} 件有坏顶点`); assert.ok(g.sx < it.r * 1.6 + 8, `${q.id}@${ch} 第 ${i} 件半径写成 ${it.r}，实际 ${g.sx.toFixed(0)}`); } m.free(); lf.free(); }
    });
  }
});
