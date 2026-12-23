import assert from 'node:assert/strict';
import test from 'node:test';
import { CAP, Governor } from '../../src/scenes/city/govern.ts';

test('过载的视角会降到上限以内并停住', () => { const g = new Governor(), load = () => 3.4e6 * g.q ** 1.6; for (let i = 0; i < 900; i++) g.step(load()); assert.ok(load() <= CAP, `${load()}`); const q = g.q; for (let i = 0; i < 2000; i++) g.step(load()); assert.equal(g.q, q); });
test('负载降下来以后慢慢放回原距离', () => { const g = new Governor(); for (let i = 0; i < 300; i++) g.step(3e6); assert.ok(g.q < .8); for (let i = 0; i < 40; i++) g.step(1e6); assert.ok(g.q < .8); for (let i = 0; i < 700; i++) g.step(1e6); assert.equal(g.q, 1); });
test('没有画面时不调整', () => { const g = new Governor(); for (let i = 0; i < 500; i++) g.step(0); assert.equal(g.q, 1); });
test('超出很多时，一秒内降到上限以内', () => { const g = new Governor(), load = () => 3.1e6 * g.q ** 1.8; for (let i = 0; i < 60; i++) g.step(load()); assert.ok(load() <= CAP, `${load()}`); });
test('镜头瞬移时的几帧多画不降精细度', () => { const g = new Governor(); for (let i = 0; i < 100; i++) g.step(1.5e6); for (let i = 0; i < 10; i++) g.step(3.4e6); for (let i = 0; i < 20; i++) g.step(9e5); assert.equal(g.q, 1); });
