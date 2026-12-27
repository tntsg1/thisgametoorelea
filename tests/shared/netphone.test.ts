// 手机网页：开关、线条的存法、能玩的游戏；以及按章节显示的地名
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { pack, packAt, PACKS, unpack } from '../../src/net/phone/pack.ts';
import { PHONE, pc, SEE, tap } from '../../src/net/env.ts';
import { GAMES } from '../../src/net/games/list.ts';
import { ALL, LAST, placeAl, placeNm, placeOk, told } from '../../src/net/db.ts';
import { allArts, isPlace, placeName, seekArt, seekLater } from '../../src/net/article.ts';
import { byId, PLACES } from '../../src/atlas/data.ts';
import aliasCh from '../../data/net-alias.json';
test('开关：不是手机打包时一律按电脑版', () => { assert.equal(PHONE, false); assert.equal(pc(() => 7), 7); assert.equal(tap('鼠标', '手指'), '鼠标'); assert.equal(SEE, '在地图上看'); });
test('线条：存成两个字节再读回来，误差不超过每一栏最大值的三万分之一', async () => {
  const a = Float32Array.from({ length: 600 }, (_, i) => Math.sin(i * 1.7) * [900, .02, 3][i % 3]), b = new Float32Array([0, 0, 0, 0]), e = new Float32Array(0), L = await unpack(gzipSync(pack([[a, 3], [b, 2], [e, 6]])));
  assert.equal(L.length, 3); assert.equal(L[0].length, 600); a.forEach((v, i) => assert.ok(Math.abs(v - L[0][i]) <= [900, .02, 3][i % 3] / 30000, `第 ${i} 个`)); assert.deepEqual([...L[1]], [0, 0, 0, 0]); assert.equal(L[2].length, 0);
});
test('手机包：模型的小图合成 24 份，加上别的文件不超过一次发布的 256 个，每份不大', async () => {
  const { statSync } = await import('node:fs'), size = new Array(PACKS).fill(0); for (const f of readdirSync('assets/net/m')) { assert.ok(f.endsWith('.webp'), f); size[packAt(f.slice(0, -5))] += statSync('assets/net/m/' + f).size; }
  assert.ok(Math.max(...size) < 400e3, '最大的一份 ' + Math.max(...size)); assert.ok(readdirSync('assets/net').filter(f => f.endsWith('.webp')).length + readdirSync('assets/net/db').length + PACKS < 200);
});
test('手机上的游戏：只有不用键盘鼠标的那一款', () => { assert.deepEqual(GAMES.filter(g => g.touch).map(g => g.id), ['link']); });
test('地点：书里还没写到的不出现，别名不早于第一次出现的章', () => {
  assert.equal(told(byId.get('kaixuan')!, 60), false); assert.equal(placeOk('kaixuan', 60), undefined); assert.ok(placeOk('kaixuan', 422));
  for (const ch of [1, 60, 300, 629, 928, LAST]) for (const p of PLACES) if (told(p, ch)) { assert.ok(Math.max(1, p.ch[0]) <= ch, p.name); for (const a of placeAl(p, ch)) assert.ok(((aliasCh as Record<string, Record<string, number>>)[p.id]?.[a] ?? 0) <= ch, a); }
  for (const [id, T] of Object.entries(aliasCh as Record<string, Record<string, number>>)) for (const [a, c] of Object.entries(T)) { const p = byId.get(id)!; assert.ok(p.alias!.includes(a), a); assert.ok(c > p.ch[0] && c <= LAST, a); }
});
test('地名：数字和“号”之间空一格；写不写空格都能找到', () => { const p = byId.get('v182')!; assert.equal(placeName(p), '182 号避难所'); for (const q of PLACES) assert.ok(!/\d号/.test(placeNm(q, LAST)), q.name); for (const s of ['182号避难所', '182 号避难所']) assert.ok(seekArt(s, LAST), s); });
test('地名：军团解体以前，领地不带后来的国号', () => {
  const E = byId.get('dongfang')!, N = byId.get('beifang')!; assert.equal(placeNm(E, 928), '东方军团领地'); assert.equal(placeName(N, 900), '北方军团领地'); assert.ok(placeNm(E, 929).includes('东帝国'));
  assert.ok(!placeAl(E, 928).includes('东帝国')); assert.ok(placeAl(E, 929).includes('东帝国')); assert.equal(seekArt('东帝国', 300), undefined); assert.ok(seekArt('东帝国', LAST));
  for (const ch of [150, 629, 928]) for (const x of allArts(ch)) if (isPlace(x)) assert.ok(!/[东北]帝国/.test(placeName(x, ch)), placeName(x, ch)); assert.ok(ALL.length); const l = seekLater('百科', 'dongfang'); assert.ok(l && !/东帝国/.test(l[0]));
});
