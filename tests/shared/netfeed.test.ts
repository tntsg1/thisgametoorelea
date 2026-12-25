// 头条：话题的写法、时间、依据都对得上；还没发生的事不提前出现
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, pack, read, texts, yearOf as yearMd } from '../../tools/net_feed.mjs';
import { yearOf } from '../../src/net/core.ts';
import { at, dated, from, sayAt, says, ups, type Say, type Topic } from '../../src/net/feed.ts';
import { get } from '../../src/net/db.ts';
import { NEWS } from '../../src/net/text/news.ts';
import { THREADS } from '../../src/net/text/forum.ts';

const J = JSON.parse(readFileSync('assets/net/db/feed.json', 'utf8')) as { t: Topic[]; u: unknown[]; q: unknown[]; s: Record<string, Say[]> }, CH = [1, 391, 500, 629, 824, 953, 1061, 1074];
test('头条：源文件检查全过，成品和源文件一致（改了 data/net/feed 要跑 node tools/net_feed.mjs）', () => { const D = read(); assert.deepEqual(check(D, JSON.parse(readFileSync('data/net-index.json', 'utf8')), yearMd, texts()), []); assert.deepEqual(J, JSON.parse(JSON.stringify(pack(D)))); assert.equal(new Set(J.t.map(t => t.i)).size, J.t.length); });
test('头条：章号换算成年份，编译时和页面上是同一套，而且一直往后走', () => { let p = 0; for (let c = 1; c <= 1074; c++) { const y = yearOf(c); assert.ok(Math.abs(y - yearMd(c)) < 1e-6 && y > p, String(c)); p = y; } });
test('头条：任何一章能看到的话题和评论，都不晚于那一章；依据的章也已经发生', () => { for (const ch of CH) for (const t of J.t) { if (from(t) > ch) continue; if (t.c) assert.ok(at(t) <= yearOf(ch) + 1e-6, t.i); if (t.a === undefined) for (const b of t.b ?? []) assert.ok(b <= ch, t.i); for (const { s } of says(t, ch)) assert.ok(sayAt(t, s) <= Math.max(yearOf(ch), at(t)) + 1e-6, t.i + s[1]); } });
test('头条：从建城到新纪元，每个年代都有人说话', () => { const Y = J.t.map(at); for (const [a, b] of [[12, 30], [30, 58], [58, 100], [100, 140], [140, 180], [180, 211], [211, 213]]) assert.ok(Y.filter(y => y >= a && y < b).length > 4, `${a}–${b}`); });
test('头条：接着说的话题比原话题晚，有关的条目都在；赞的数目固定；日期写得通', () => { const M = new Map(J.t.map(t => [t.i, t])); for (const t of J.t) { if (t.r) assert.ok(at(M.get(t.r)!) <= at(t), t.i); for (const e of t.e ?? []) assert.ok(get(e), t.i + ' ' + e); for (let n = 0; n < t.f.length; n++) assert.ok(ups(t, n) >= 0 && ups(t, n) === ups(t, n), t.i); } assert.equal(dated(212), '废土纪元 212 年 1 月'); assert.equal(dated(216), '新纪元元年 1 月'); });
test('评论：每篇新闻、每个旧帖都有自己的评论，没有两篇出现同一句', () => { const seen = new Map<string, string>(); for (const [id, ch, min] of [...NEWS.map(n => ['n-' + n.id, n.ch, 9] as const), ...THREADS.map(t => ['s-' + t.id, t.ch, 4] as const)]) { const L = J.s[id] ?? []; assert.ok(L.length >= min, `${id} 只有 ${L.length} 条`); assert.ok(new Set(L.map(s => s[0])).size >= Math.min(4, L.length), id + ' 说话的人太少'); assert.equal(L[0][3], 0, id); for (const s of L) { if (s[1].length > 14) assert.ok(!seen.has(s[1]), `${id} 和 ${seen.get(s[1])}：${s[1]}`); seen.set(s[1], id); if (typeof s[4] === 'string') assert.ok(+s[4].slice(1) >= ch, id); } } });
test('头条：每个话题至少 10 条评论，至少 4 个人说话；从建城到新纪元，每十年都有话题', () => { for (const t of J.t) { assert.ok(t.f.length >= 10, `${t.i} 只有 ${t.f.length} 条`); assert.ok(new Set(t.f.map(s => s[0])).size >= 4, t.i); } const Y = new Set(J.t.map(t => Math.floor(at(t) / 10))); for (let d = 1; d <= 21; d++) assert.ok(Y.has(d), `${d}0 年代没有话题`); assert.ok(J.t.filter(t => at(t) >= 216).length >= 15); });
test('样式：鼠标指上去才加的类名，不能和一个有间距或排版的部件重名（重名会让版面跳动）', async () => { const { readFileSync, readdirSync } = await import('node:fs'), D = 'src/net/', css = ['fx/style.ts', 'fx/dbstyle.ts', 'look.ts'].map(f => readFileSync(D + f, 'utf8')).join('\n'); for (const f of readdirSync(D + 'sites')) for (const [, k] of readFileSync(D + 'sites/' + f, 'utf8').matchAll(/classList\.(?:add|toggle)\('([\w-]+)'/g)) { const r = new RegExp(`(?:^|[}\`;])\\.net \\.${k}\\{[^}]*(?:margin|padding|display|height|width)`, 'm').exec(css); assert.ok(!r, `${f} 的 ${k} 和 ${r?.[0].slice(0, 80)} 重名`); } });
