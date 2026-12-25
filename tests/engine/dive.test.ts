import assert from 'node:assert/strict';
import test from 'node:test';
import type { SeaLamp } from '../../contracts/world.ts';
import { caustics, DU, SEA_N, SeaLamps } from '../../src/engine/dive.ts';
import { site } from '../../src/shared/geo.ts';

const key = 'll:112,6.6', cam = site(key).toWorld(0, -240, 0), lamp = (o: Partial<SeaLamp> = {}): SeaLamp => ({ x: 0, y: 0, z: 0, r: .2, I: 500, c: [1, .8, .6], ...o });
test('亮纹的图案平均亮度是 1，有明显的亮线，四边接得上', () => {
  const n = 128, q = caustics(n); let s = 0, hi = 0; for (const v of q) { s += v; hi = Math.max(hi, v); } assert.ok(Math.abs(s / q.length - 1) < 1e-3); assert.ok(hi > 2.5, String(hi));
  let a = 0, b = 0; for (let i = 0; i < n; i++) { a += Math.abs(q[i * n] - q[i * n + n - 1]); b += Math.abs(q[i * n + 40] - q[i * n + 41]); } assert.ok(a < b * 1.8, `${a} ${b}`);
});
test('水下的灯最多十二盏，挑近的和亮的，关掉以后半秒退净', () => {
  const S = new SeaLamps(), far = S.add(Array.from({ length: 30 }, (_, i) => lamp({ x: 300 + i * 10 })), key, 0, -250, 0), near = S.add([lamp({ x: 5 }), lamp({ x: -5, dir: [1, 0, 0], half: 10 })], key, 0, -250, 0);
  for (let i = 0; i < 60; i++) S.update(cam, .05, true); assert.equal(DU.uSeaN.value, SEA_N); const has = (x: number) => DU.uSeaP.value.slice(0, DU.uSeaN.value).findIndex(p => Math.abs(Math.hypot(p.x, p.y, p.z) - Math.hypot(x, 10)) < .01); assert.ok(has(5) >= 0); const cone = DU.uSeaI.value.slice(0, SEA_N).filter(v => v.w > -1); assert.equal(cone.length, 1); assert.ok(Math.abs(cone[0].w - Math.cos(10 / 180 * Math.PI)) < 1e-6);
  near.on = false; for (let i = 0; i < 12; i++) S.update(cam, .05, true); assert.equal(has(5), -1); far.dispose(); S.update(cam, .05, true); near.dispose(); S.update(cam, .05, true); assert.equal(DU.uSeaN.value, 0);
});
test('挪动和转向：灯的位置和光束方向一起变', () => {
  const S = new SeaLamps(), g = S.add([lamp({ x: 10, dir: [1, 0, 0], half: 12 })], key, 0, -250, 0), f = site(key), b = f.basis(0, 0); for (let i = 0; i < 30; i++) S.update(cam, .05, true); const d = () => DU.uSeaV.value[0], along = (k: number) => d().x * b[k] + d().y * b[k + 1] + d().z * b[k + 2]; assert.ok(along(0) > .999);
  g.move(100, -250, 0, Math.PI / 2); S.update(cam, .05, true); assert.ok(Math.abs(along(6)) > .999, String(along(6))); g.dispose();
});
