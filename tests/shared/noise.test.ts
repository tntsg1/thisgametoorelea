// 展开写法的 noise3 必须和“八个角各调一次 hash3”逐位相同：城市、地形、贴图全靠它，差一位画面就变
import test from 'node:test';
import assert from 'node:assert/strict';
import { hash3, noise3, rng } from '../../src/shared/noise.ts';
const plain = (x: number, y: number, z: number) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); c = c * c * c * (c * (c * 6 - 15) + 10);
  const L = (p: number, q: number, t: number) => p + (q - p) * t, h = (i: number, j: number, k: number) => hash3(X + i, Y + j, Z + k); return L(L(L(h(0, 0, 0), h(1, 0, 0), a), L(h(0, 1, 0), h(1, 1, 0), a), b), L(L(h(0, 0, 1), h(1, 0, 1), a), L(h(0, 1, 1), h(1, 1, 1), a), b), c) * 2 - 1;
};
test('noise3 与逐角求哈希逐位相同', () => {
  const r = rng(7); for (const S of [1, 40, 5e3, 1e6, 3e9, 1e12]) for (let i = 0; i < 40000; i++) { const x = (r() - .5) * S, y = (r() - .5) * S, z = (r() - .5) * S; if (!Object.is(noise3(x, y, z), plain(x, y, z))) assert.fail(`${x}, ${y}, ${z}`); }
  for (const x of [0, -0, -1, 1, 2147483647, -2147483648, 4294967295]) for (const y of [0, -.5, 7]) assert.ok(Object.is(noise3(x, y, x), plain(x, y, x)), `${x}, ${y}`);
});
