// 头条：话题的写法、时间、依据都对得上；还没发生的事不提前出现
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, pack, read, yearOf as yearMd } from '../../tools/net_feed.mjs';
import { yearOf } from '../../src/net/core.ts';
import { at, dated, from, sayAt, says, ups, type Topic } from '../../src/net/feed.ts';
import { get } from '../../src/net/db.ts';

const J = JSON.parse(readFileSync('assets/net/db/feed.json', 'utf8')) as { t: Topic[]; u: unknown[]; q: unknown[] }, CH = [1, 391, 500, 629, 824, 953, 1061, 1074];
test('头条：源文件检查全过，成品和源文件一致（改了 data/net/feed 要跑 node tools/net_feed.mjs）', () => { const D = read(); assert.deepEqual(check(D, JSON.parse(readFileSync('data/net-index.json', 'utf8')), yearMd), []); assert.deepEqual(J, JSON.parse(JSON.stringify(pack(D)))); assert.equal(new Set(J.t.map(t => t.i)).size, J.t.length); });
test('头条：章号换算成年份，编译时和页面上是同一套，而且一直往后走', () => { let p = 0; for (let c = 1; c <= 1074; c++) { const y = yearOf(c); assert.ok(Math.abs(y - yearMd(c)) < 1e-6 && y > p, String(c)); p = y; } });
test('头条：任何一章能看到的话题和评论，都不晚于那一章；依据的章也已经发生', () => { for (const ch of CH) for (const t of J.t) { if (from(t) > ch) continue; if (t.c) assert.ok(at(t) <= yearOf(ch) + 1e-6, t.i); if (t.a === undefined) for (const b of t.b ?? []) assert.ok(b <= ch, t.i); for (const { s } of says(t, ch)) assert.ok(sayAt(t, s) <= Math.max(yearOf(ch), at(t)) + 1e-6, t.i + s[1]); } });
test('头条：从建城到新纪元，每个年代都有人说话', () => { const Y = J.t.map(at); for (const [a, b] of [[12, 30], [30, 58], [58, 100], [100, 140], [140, 180], [180, 211], [211, 213]]) assert.ok(Y.filter(y => y >= a && y < b).length > 4, `${a}–${b}`); });
test('头条：接着说的话题比原话题晚，有关的条目都在；赞的数目固定；日期写得通', () => { const M = new Map(J.t.map(t => [t.i, t])); for (const t of J.t) { if (t.r) assert.ok(at(M.get(t.r)!) <= at(t), t.i); for (const e of t.e ?? []) assert.ok(get(e), t.i + ' ' + e); for (let n = 0; n < t.f.length; n++) assert.ok(ups(t, n) >= 0 && ups(t, n) === ups(t, n), t.i); } assert.equal(dated(212), '废土纪元 212 年 1 月'); assert.equal(dated(216), '新纪元元年 1 月'); });
