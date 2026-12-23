import assert from 'node:assert/strict';
import test from 'node:test';
import { Ridge } from '../../src/scenes/city/ridge.ts';

const B = [-5000, -5000, 5000, 5000], cam = [40000, 120, 0], run = (g: (x: number, z: number) => number, p = cam, n = 60, r = new Ridge()) => { for (let i = 0; i < n; i++) r.step(p, B, p[0] - 5000, g); return r; };
const wall = (gap: number) => (x: number, z: number) => Math.abs(x - 30000) < 1600 && !(Math.abs(z) < gap) ? 900 : 100;
test('山后面的城整块挡住，挡到的高度不超过视线真正的高度', () => { const y = run(wall(-1)).below(-500, -500, 1000); assert.ok(y > 1500 && y < 120 + (900 - 120) / 8400 * 40500, `${y}`); });
test('没采完、站在城边、山有缺口、平地上，都不剔除', () => { assert.equal(run(wall(-1), cam, 3).below(-500, -500, 1000), -Infinity); assert.equal(run(wall(-1), [7000, 120, 0]).below(-500, -500, 1000), -Infinity); assert.ok(run(wall(900)).below(-500, -500, 1000) < 100); assert.ok(run(() => 100).below(-500, -500, 1000) < 100); });
test('镜头升高以后旧结果立刻作废，不会把看得见的城剔掉', () => { const r = run(wall(-1)); r.step([40000, 1100, 0], B, 35000, wall(-1)); assert.ok(r.below(-500, -500, 1000) < 100); });
test('站在场地范围里：两公里内的山坡挡住背后的楼群，别的方向和比山坡近的都不剔除', () => {
  const hill = (x: number, z: number) => x < 3000 && x > 2400 && Math.abs(z) < 3000 ? 700 : 100, run1 = (n: number) => { const r = new Ridge(); for (let i = 0; i < n; i++) r.step([4000, 120, 0], B, 0, hill); return r; }, r = run1(220);
  const y = r.below(-4500, -500, 1000); assert.ok(y > 700 && y < 120 + 580 / 1000 * 8600, `${y}`); assert.equal(r.below(1800, -300, 500), -Infinity); assert.ok(r.below(4000, 4000, 1000) < 100); assert.ok(r.below(3500, -7000, 1000) < 100); assert.equal(run1(20).below(-4500, -500, 1000), -Infinity);
});
