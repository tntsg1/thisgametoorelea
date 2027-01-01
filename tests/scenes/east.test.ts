// 清泉市战前版的东区和东南产业区：和后来的废墟对得上、各级细节都画得出来、不出范围、招牌的字都有、坑挖在该挖的地方。
import test from 'node:test';
import assert from 'node:assert/strict';
import { town } from '../../src/scenes/city/town.ts';
import { hanzi } from '../../src/scenes/city/hanzi.ts';
import { Mesh } from '../../src/scenes/city/mesh.ts';
import { EGG } from '../../src/scenes/city/north/eco.ts';
import { ECO_O } from '../../src/scenes/city/north/polys.ts';
import { inside, type P } from '../../src/scenes/city/poly.ts';
import { BEASTS } from '../../src/scenes/city/sites/qingquan/east/beasts.ts';
import { SHOP } from '../../src/scenes/city/sites/qingquan/east/goods.ts';
import { DOCK, EAST, EGG_O, GATE, WORKS_O, dockCut } from '../../src/scenes/city/sites/qingquan/east/plan.ts';
import { olds } from '../../src/scenes/city/sites/qingquan/old/index.ts';
import { gOld } from '../../src/scenes/city/sites/qingquan/old/kit.ts';

const T = town('qingquan', -2).at(-2), gy = (x: number, z: number) => T.y(x, z), mine = olds.filter(o => EAST.some(q => q.id === o.id));
test('东区：巨蛋和后来的废墟在同一处', () => { assert.deepEqual(EGG_O, [ECO_O[0] + EGG.c[0], ECO_O[1] + EGG.c[1]]); assert.equal(mine.length, 4); });
for (const o of mine) test(`${o.id}：各级细节都画得出来，不出范围`, () => {
  const items = o.era(-2).items; assert.ok(items.length > 30); for (const L of [0, 1, 2, 3]) { let sum = 0; for (const it of items) { if (it.min > L) continue; const y = gy(it.x, it.z), m = new Mesh(it.x, it.z, y); it.build(m, y, L, gy, undefined); const t = m.ni / 3; sum += t; assert.ok(t < 60000, `${o.id} ${L} ${t}`); if (m.n) { const r = m.reach(); assert.ok(Number.isFinite(r.r) && Number.isFinite(r.top) && Math.sqrt(r.r) < 210, `${o.id} ${L} ${Math.sqrt(r.r)}`); } } assert.ok(sum > 1000 && sum < (L ? 520000 : 24000), `${o.id} ${L} ${sum}`); }
  for (const it of items) assert.ok(inside(o.poly as P[], it.x, it.z), `${o.id} ${it.x} ${it.z}`);
});
test('东南产业区：货运站的坑和生态园车站的下沉口都挖了，旁边是平的', () => { const [x, z] = WORKS_O; assert.ok(gOld(x + DOCK.s, z + DOCK.t) < gOld(x, z + 180) - DOCK.d); assert.ok(gOld(EGG_O[0] + GATE.s, EGG_O[1] + GATE.t) < gOld(...EGG_O) - GATE.d); assert.equal(dockCut(x, z), 0); assert.equal(dockCut(...EGG_O), 0); });
test('东区和东南：招牌上的字都有笔画', () => { let k = 0; const m = { bar: () => k++, quad: () => k++, n: [0, 0, 0], mat() { return m; }, type: () => () => {} } as unknown as Mesh; for (const w of new Set([...BEASTS, ...SHOP.map(s => s.txt), '动物园清泉市第三生态保护园东区商圈东区商业广场三号生态园车站售票纪念品监管告示游客指南东区剧院今晚演出坯料仓制衣厂家具厂电器厂机器人维修厂回收站旧衣旧家具旧电器货运地铁站东南产业区'].join(''))) { k = 0; hanzi(m, w, 0, 0, 0, 1); assert.ok(k > 0, w); } });
