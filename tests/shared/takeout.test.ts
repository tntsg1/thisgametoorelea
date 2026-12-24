// 外卖软件的菜单：图都画了，价钱和满减对得上，名字不重复
import test from 'node:test';
import assert from 'node:assert/strict';
import { arts } from '../../src/net/takeout/art.ts';
import { CATS, HOMES, SHOPS } from '../../src/net/takeout/shops.ts';
test('外卖：每道菜都有图，名字在店里不重复', () => { for (const s of SHOPS) { assert.ok(arts.includes(s.logo), s.id); assert.equal(new Set(s.food.map(f => f[0])).size, s.food.length, s.id); for (const f of s.food) { assert.ok(arts.includes(f[4]), `${s.id} ${f[0]} 没有图 ${f[4]}`); assert.ok(f[1] > 0 && (!f[6] || f[6] > f[1]), `${s.id} ${f[0]} 价钱`); } } });
test('外卖：满减从小到大，减的比满的少；起送价买得到', () => { for (const s of SHOPS) { s.cut.forEach(([m, d], i) => { assert.ok(d < m); if (i) assert.ok(m > s.cut[i - 1][0] && d > s.cut[i - 1][1], s.id); }); assert.ok(s.food.reduce((a, f) => a + f[1], 0) >= s.min, s.id); } });
test('外卖：分类图标都有图，每一类至少一家店，地址在城里', () => { for (const [n, a] of CATS) { assert.ok(arts.includes(a)); if (n !== '全部') assert.ok(SHOPS.some(s => s.cat.includes(n)), n); } for (const p of [...SHOPS.map(s => s.at), ...HOMES.map(q => q[2])]) assert.ok(Math.hypot(p[0], p[1]) < 9000); });
