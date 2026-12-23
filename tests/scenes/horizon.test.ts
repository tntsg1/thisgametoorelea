import assert from 'node:assert/strict';
import test from 'node:test';
import { Horizon } from '../../src/scenes/city/horizon.ts';

const wall = (d: number, top: number) => new Float32Array(Array.from({ length: 60 }, (_, i) => [d, (i - 30) * 20, 25, top]).flat());
test('近处一排高楼挡住身后较矮的区块', () => { const h = new Horizon(); h.begin(0, 10, 0); h.add(wall(200, 410)); const y = h.below(3000, -200, 400); assert.ok(y > 4000 && y < 6000, `${y}`); });
test('挡不住别的方向，也挡不住比自己更近的东西', () => { const h = new Horizon(); h.begin(0, 10, 0); h.add(wall(900, 410)); assert.equal(h.below(-3400, -200, 400), -Infinity); assert.equal(h.below(500, -50, 100), -Infinity); });
test('留有缺口时不剔除', () => { const h = new Horizon(), w = wall(200, 410), k = Array.from(w).filter((_, i) => Math.abs(w[(i >> 2) * 4 + 1]) > 45); h.begin(0, 10, 0); h.add(new Float32Array(k)); assert.equal(h.below(3000, -200, 400), -Infinity); });
test('镜头高过楼顶时不剔除', () => { const h = new Horizon(); h.begin(0, 500, 0); h.add(wall(200, 410)); assert.equal(h.below(3000, -200, 400), -Infinity); });
