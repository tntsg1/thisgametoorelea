// 广场的真人发言和头像：不连网站也能查的部分。接口的测试在网站工程里（tools/test_wasteland_forum.mjs）。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACES, faceSvg, pick, TINTS } from '../../src/net/faces.ts';
import { NET } from '../../src/net/look.ts';
import { pagesOf, real, since, veiled } from '../../src/net/plaza.ts';

test('头像：至少 24 个，编号和名字不重复，编号是网站接口收的写法', () => { assert.ok(FACES.length >= 24); assert.equal(new Set(FACES.map(f => f[0])).size, FACES.length); assert.equal(new Set(FACES.map(f => f[1])).size, FACES.length); assert.equal(new Set(FACES.map(f => f[2])).size, FACES.length); for (const [id] of FACES) assert.match(id, /^[a-z0-9]{1,16}$/); assert.ok(TINTS.length <= 32); });
test('头像：平涂，只用端点云的颜色，没有渐变、发光和外部文件', () => { const ok = new Set<string>(Object.values(NET)); for (const [id] of FACES) for (let t = 0; t < TINTS.length; t++) { const s = faceSvg(id, t, 42); assert.doesNotMatch(s, /gradient|filter|url\(|<image|href|NaN|undefined/i, id); for (const c of s.match(/#[0-9a-f]{6}/g) ?? []) assert.ok(ok.has(c), id + ' ' + c); } });
test('头像：没选过的按名字固定分一个；不认识的编号也有图', () => { assert.deepEqual(pick('老水鬼'), pick('老水鬼')); assert.deepEqual(pick('x', 'diver', 5), ['diver', 5]); const [f, t] = pick('x', '<b>', 99); assert.ok(FACES.some(y => y[0] === f) && TINTS[t]); assert.ok(new Set(Array.from({ length: 200 }, (_, i) => pick('读者' + i)[0])).size > 20, '分得开'); });
test('剧透：没读到的盖住，读到了、自己写的、点开过的不盖', () => { assert.equal(veiled({ ch: 900 }, 420), true); assert.equal(veiled({ ch: 900 }, 900), false); assert.equal(veiled({ ch: 900, own: 1 }, 420), false); assert.equal(veiled({ ch: 900 }, 420, true), false); });
test('翻页和时间的写法', () => { assert.deepEqual(pagesOf(1, 1), [1]); assert.deepEqual(pagesOf(9, 5), [1, 0, 4, 5, 6, 0, 9]); assert.deepEqual(pagesOf(3, 3), [1, 2, 3]); const n = 1.8e12, s = n / 1000; assert.equal(since(s - 5, n), '刚才'); assert.equal(since(s - 600, n), '10 分钟前'); assert.equal(since(s - 7200, n), '2 小时前'); assert.equal(since(s - 86400 * 3, n), '3 天前'); assert.match(since(s - 86400 * 40, n), /^\d{4} 年 \d+ 月 \d+ 日$/); });
test('没有网站接口时（离线版）不打开真人广场', () => assert.equal(real(), false));
