// 长条目和领袖评分：源文件和编译结果一致，不提前说出后面的事，评分有依据，领袖榜的名次合理
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { check, dump, lists, merge, parse, rated, read, split } from '../../tools/net_long.mjs';
import { ALL, get, known, LAST, type Full } from '../../src/net/db.ts';
import { bolded, compose, latLon, minor, placeName, twin, type Sec, type Sen } from '../../src/net/article.ts';
import { cardOf, gradeOf, GRADES, GROUPS, guessed, isLeader, leaders, MARKS, MEAN, places, points, worth, type Long } from '../../src/net/long.ts';
import saved from '../../data/net-leaders.json';
import { perch } from '../../src/net/fx/perch.ts';
import { byId, primary } from '../../src/atlas/data.ts';
import { spot } from '../../src/atlas/places.ts';
const PA = parse as (t: string, f: string) => Record<string, Long>, J = (p: string) => JSON.parse(readFileSync(p, 'utf8')), D = read() as Record<string, Long>, B: Record<string, Long> = J('assets/net/db/long.json'), DB: Record<string, Record<string, Full>> = Object.fromEntries([...new Set(ALL.map(e => e.k))].map(k => [k, J(`assets/net/db/${k}.json`)])), E = Object.keys(B).map(i => get(i)!);
const CH = [1, 211, 448, 629, 850, 928, 1010, LAST], flat = (S: Sec[]): Sen[] => S.flatMap(s => [...s.p.flat(), ...flat(s.sub)]), say = (e: string) => [...B[e].i, ...B[e].s.flatMap(s => s[2])].flatMap(b => b[0] === 'p' ? b[1] : []);
test('长条目：源文件没有错，编译出来的两个文件是最新的', () => { assert.deepEqual(check(D, ...(lists() as [never, never, never])), []); const [D1, D2] = split(D, lists()[0]); assert.equal(readFileSync('assets/net/db/long.json', 'utf8'), dump(D1)); assert.equal(readFileSync('assets/net/db/long-place.json', 'utf8'), dump(D2)); assert.deepEqual(saved, rated(D)); });
test('长条目：每句话前面写章号；逗号后面换了章号，整句等到后面那一章才显示', () => { const P = PA('@ union\n\n# 历史\n5 第一句。15 第二句，29 后半句。?12 推测的一句。~3,7 传闻的一句。\n', 'x.md').union; assert.deepEqual(P.s[0][2][0][1], [[[5], 0, '第一句。'], [[15, 29], 0, '第二句，后半句。'], [[12], 2, '推测的一句。'], [[3, 7], 1, '传闻的一句。']]); assert.throws(() => PA('@ union\n没有章号的一句。\n', 'x.md'), /看不懂/); });
test('长条目：同一条目分几个文件写，合起来不丢小节', () => { const a = PA('@ union\n# 甲\n5 一。\n# 乙\n6 二。\n', 'a.md').union, b = PA('@ union\n# 乙\n7 三。\n# 丙\n8 四。\n', 'b.md').union, m = merge(a, b) as Long; assert.deepEqual(new Set(m.s.map(s => s[0])), new Set(['甲', '乙', '丙'])); assert.equal(m.s.flatMap(s => s[2]).length, 4); });
test('长条目：长文说过的事，后面接的方面记录不再说一遍；没说过的照样在', () => { const has = (id: string, X: boolean, t: string) => { const e = E.find(x => x.i === id)!; return flat(compose(e, DB[e.k][e.i], LAST, X ? B[id] : undefined).secs).some(s => s.t.includes(t)); }; const R = DB.faction.academy.a!.map(r => r[4]), t = R.find(q => q.includes('航天铝材'))!; assert.ok(t); assert.ok(has('academy', false, t.slice(0, 12))); assert.ok(!has('academy', true, t.slice(0, 12))); const left = R.filter(q => has('academy', true, q.replace(/。$/, ''))); assert.ok(left.length > 3 && left.length < R.length, `${left.length} / ${R.length}`); });
test('长条目：任何一章看到的句子都已经发生；拖到最后一章，一句也不少', () => { for (const e of E) { const f = DB[e.k][e.i]; for (const ch of CH) if (known(e, ch)) { const A = compose(e, f, ch, B[e.i]); assert.ok(A.lead.length && A.lead[0].t.length > 4, `${e.n} 第 ${ch} 章没有开头`); for (const s of [...A.lead, ...(A.more ?? []).flat(), ...flat(A.secs)]) if (s.ch.length) assert.ok(Math.min(...s.ch) <= ch, `${e.n} 第 ${ch} 章提前说出：${s.t}`); /* 手写的句子要等最大的那一章 */ const T = [...A.lead, ...(A.more ?? []).flat(), ...flat(A.secs)].map(s => s.t); for (const q of say(e.i)) if (Math.max(...q[0]) > ch) assert.ok(!T.includes(q[2]), `${e.n} 第 ${ch} 章提前说出：${q[2]}`); }
  const A = compose(e, f, LAST, B[e.i]), all = new Set([...A.lead, ...(A.more ?? []).flat(), ...flat(A.secs)].map(s => s.t)), /* 第一句的条目名单独排成粗体 */ lost = say(e.i).filter((q, i) => ![...all].some(t => t.includes(q[2]) || !i && t.length > 4 && q[2].endsWith(t))); assert.deepEqual(lost.map(q => q[2]), [], e.n); } });
test('长条目：章号不早于条目出现，不晚于全书；职务的备注从头就能看见，不写结局', () => { for (const e of E) { for (const q of say(e.i)) assert.ok(Math.max(...q[0]) <= LAST && q[0].every(c => c >= 1), `${e.n}：${q[2]}`); for (const o of [...(B[e.i].o ?? []), ...(B[e.i].h ?? [])]) { assert.ok(!o[1] || o[1] >= o[0], `${e.n}：${o[2]}`); assert.ok(!/被杀|处决|战死|身亡|病逝|下台|被捕/.test(o[5]), `${e.n} 的备注：${o[5]}`); } } });
test('长条目：主要势力和人物写得够厚', () => { const n = (i: string) => say(i).reduce((a, q) => a + q[2].length, 0); for (const [i, least] of [['p_chu', 12000], ['union', 8000], ['legion', 6000], ['corp', 5000], ['academy', 4000]] as const) assert.ok(n(i) >= least, `${i} 只有 ${n(i)} 字`); assert.ok(E.length >= 190); });
test('长条目：配图的文件都在', () => { for (const e of E) for (const b of [...B[e.i].i, ...B[e.i].s.flatMap(s => s[2])]) if (b[0] === 'f' && (b[2] === '照片')) assert.ok(existsSync(`assets/net/${b[3]}.webp`), `${e.n}：${b[3]}`); });
test('长条目：地点图里的每一处在地球上都有位置，不会画出一张白纸', () => { const bad: string[] = []; for (const e of E) for (const b of [...B[e.i].i, ...B[e.i].s.flatMap(s => s[2])]) if (b[0] === 'f' && b[2] === '地点') for (const id of b[3].split(',')) { const p = byId.get(primary(id)); if (!p || !spot(p.id, b[1])) bad.push(`${e.n}：${id}`); } assert.deepEqual(bad, []); });
test('领袖评分：二十个维度分四个一组，等级有九级，每条都有依据，不早于人物出现', () => { assert.equal(MARKS.length, 20); assert.equal(MEAN.length, 20); assert.equal(GROUPS.length * 4, 20); assert.equal(GRADES.length, 9); for (const e of E) for (const g of B[e.i].g ?? []) { assert.equal(e.k, 'person', e.n); assert.ok(g[0] >= 0 && g[0] < 20 && g[2] >= 0 && g[2] < 9 && g[1] >= e.b && g[1] <= LAST, `${e.n} ${MARKS[g[0]]}`); assert.ok(g[4].length >= 5, `${e.n} ${MARKS[g[0]]} 没有依据`); } });
test('领袖评分：资料越少越往中间靠，少于六项不评；分数高等级也高', () => { const e = E.find(e => e.i === 'p_chu')!, all: Long = { i: [], s: [], g: MARKS.map((_, d) => [d, 1, 0, 0, '依据']) }, cut = (n: number): Long => ({ ...all, g: all.g!.slice(0, n) }); assert.equal(cardOf(e, cut(5), LAST), undefined); assert.ok(cardOf(e, cut(6), LAST)!.v < cardOf(e, cut(20), LAST)!.v); assert.equal(cardOf(e, all, LAST)!.g, 0); for (let v = 100; v > 0; v--) assert.ok(gradeOf(v) <= gradeOf(v - 1)); });
test('领袖评分：上榜的人二十项全部填满；推测的不算进上榜条件，对总评的影响减半，有依据的盖过它', () => { for (const ch of [84, 300, 500, 780, 850, 928, 970, LAST]) for (const c of leaders(B, ch)) { assert.equal(c.m.filter(Boolean).length, 20, `${c.e.n} 第 ${ch} 章缺 ${MARKS.filter((_, d) => !c.m[d])}`); assert.ok(c.n >= 6); }
  const e = E.find(e => e.i === 'p_chu')!, mk = (n: number, b: number): Long => ({ i: [], s: [], g: MARKS.map((_, d) => [d, 1, 0, d < n ? 0 : b, '依据']) }); assert.equal(cardOf(e, mk(5, 2), LAST), undefined); const a = cardOf(e, mk(6, 2), LAST)!, b = cardOf(e, mk(20, 0), LAST)!; assert.equal(a.n, 6); assert.ok(a.v < b.v); assert.equal(worth([0, 1, 0, 2, '']) - points(6), (points(0) - points(6)) / 2);
  const P = PA('@ p_chu\n领 拓土 起 D ?猜的理由\n领 拓土 50 A 有依据的\n', 'x.md').p_chu; assert.deepEqual(P.g!.map(g => [g[1], g[3]]), [[0, 2], [50, 0]]); assert.throws(() => PA('@ p_chu\n领 拓土 起 D 没有标推测\n', 'x.md'), /起/); let n = 0; for (const x of Object.values(B)) for (const g of x.g ?? []) if (guessed(g)) { n++; assert.ok(!/推测|猜/.test(g[4]), g[4]); } assert.ok(n > 300); });
test('领袖榜：人数随时间增加，人物页预先占位的名单和榜上一致，并列的名次相同', () => { let was = 0; for (const ch of [1, 84, 300, 500, 780, 928, LAST]) { const L = leaders(B, ch); assert.ok(L.length >= was, `第 ${ch} 章只有 ${L.length} 人`); was = L.length; assert.deepEqual(new Set(L.map(c => c.e.i)), new Set(ALL.filter(e => isLeader(e, ch)).map(e => e.i)), `第 ${ch} 章`); }
  const L = leaders(B, LAST); assert.ok(L.length >= 30); assert.equal(L[0].e.i, 'p_chu'); for (let d = -1; d < 20; d++) { const Q = leaders(B, LAST, d), P = places(Q, d), v = (i: number) => d < 0 ? Q[i].v : Q[i].m[d]![2]; P.forEach((p, i) => assert.equal(p, 1 + Q.findIndex((_, k) => v(k) === v(i)), `${MARKS[d]} 第 ${i} 个`)); } });
test('同一篇里没有两句说同一件事：两字片段重合不到四分之三', () => {
  const bad: string[] = [], two = (t: string) => { const q = t.replace(/[^\u4e00-\u9fff0-9A-Za-z]/g, ''), g = new Set<string>(); for (let i = 1; i < q.length; i++) g.add(q.slice(i - 1, i + 1)); return g; };
  for (const [id, x] of Object.entries(B)) { const S = x.s.flatMap(a => a[2]).flatMap(b => b[0] === 'p' ? b[1].map(s => s[2]) : []).filter(t => t.length > 15).map(t => [t, two(t)] as const);
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const [a, A] = S[i], [b, B] = S[j], m = Math.min(A.size, B.size); let n = 0; for (const k of A) if (B.has(k)) n++; if (n / m > .75) bad.push(`${id}：${a.slice(0, 24)} ／ ${b.slice(0, 24)}`); } }
  assert.deepEqual(bad, []);
});
test('位置图：几处地方挤在一起，名字也不压圆点、不互相压、不出边；离得开的就写在右边', () => {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, W = 226, H = 170, h = 7.5; assert.deepEqual(perch([{ x: 40, y: 40, w: 50 }, { x: 40, y: 120, w: 50 }], W, H).map(q => q[2]), [false, false]); assert.equal(perch([{ x: 40, y: 40, w: 50 }], W, H)[0][0], 49);
  let bad = 0, all = 0; for (let t = 0; t < 200; t++) { const n = 2 + t % 4, cx = 40 + rnd() * (W - 80), cy = 40 + rnd() * (H - 80), P = Array.from({ length: n }, () => ({ x: cx + (rnd() - .5) * 50, y: cy + (rnd() - .5) * 50, w: 26 + Math.floor(rnd() * 4) * 12.5 })), S = perch(P, W, H);
    S.forEach((q, i) => { all++; const w = P[i].w, on = (a: number, b: number, c: number, d: number) => Math.min(q[0] + w, c) - Math.max(q[0], a) > 1 && Math.min(q[1] + h, d) - Math.max(q[1] - h, b) > 1; if (q[0] < 0 || q[0] + w > W || q[1] < 7 || q[1] > H - 7 || P.some(o => on(o.x - 3.4, o.y - 3.4, o.x + 3.4, o.y + 3.4)) || S.some((o, j) => j !== i && on(o[0], o[1] - h, o[0] + P[j].w, o[1] + h))) bad++; }); }
  assert.ok(bad / all < .02, `${all} 个名字里有 ${bad} 个压住了东西`);
});
test('开头段：从条目名说起就把名字加粗；人物和势力对不上就换自动那句，别的条目用原句、不加粗', () => {
  assert.equal(bolded('巨石城', '巨石城是一座大城。', false), '巨石城'); assert.equal(bolded('楚光', '他是管理者。', false), undefined); assert.equal(bolded('废土上的货币', '人们用筹码买东西。', true), '');
  assert.equal(bolded('血山和“天国”', '血山和“天国”是最难打的一段。', true), '血山和“天国”'); assert.equal(bolded('老鼠与蟑螂', '老鼠和蟑螂到处都是。', true), '老鼠和蟑螂'); assert.equal(bolded('《废土OL》', '玩家把它当成游戏。', true), '');
  for (const e of E) if (e.k === 'event') { const A = compose(e, DB[e.k][e.i], LAST, B[e.i]); assert.ok(A.lead.length && A.secs.length >= 2, `${e.n} 的长文太短`); }
});
test('句首的数字：后面是“号”或度量单位的，留在正文里；条目名里已经有的字，不再写“又称”', () => {
  const bad = Object.values(B).flatMap(x => [x.i, ...x.s.map(s => s[2])].flat()).flatMap(b => b[0] === 'p' ? b[1].map(s => s[2]) : []).filter(s => /^(号(?!角|称|召|令)|毫米|厘米|公里|公斤|吨|兆)/.test(s)); assert.deepEqual(bad, []);
  const at = (i: string) => { const e = E.find(e => e.i === i)!; return compose(e, DB[e.k][i], LAST, B[i]); }; assert.equal(at('w_bolter').own, '“咆哮者”'); assert.deepEqual(at('m_silver').also, []); assert.deepEqual(at('f_qiqi').also, []);
});
test('“又称”里的名字不重复，只差空格、引号的算同一个，也不和标题相同', () => {
  const P: Record<string, Long> = J('assets/net/db/long-place.json'), fl = (s: string) => s.replace(/[\s“”"'‘’·]/g, '').toLowerCase(), bad: string[] = [];
  for (const ch of [335, 629, LAST]) for (const A of [...E.filter(e => known(e, ch)).map(e => compose(e, DB[e.k][e.i], ch, B[e.i])), ...Object.keys(P).map(id => compose(byId.get(id)!, undefined, ch, P[id]))]) { const L = A.also.map(fl); if (new Set(L).size !== L.length || L.includes(fl(A.name))) bad.push(`${A.name}：${A.also}`); } assert.deepEqual(bad, []);
});
test('长条目：地点单独存一份；只给单独成篇的地点写；开头和正文用手写的，地图上的零散记录不再重复', () => {
  const P: Record<string, Long> = J('assets/net/db/long-place.json'), ids = Object.keys(P); assert.ok(ids.length > 0); for (const id of ids) { const p = byId.get(id)!; assert.ok(p, id); assert.equal(primary(id), id, `${p.name} 要写在 ${primary(id)} 那里`); assert.ok(!twin(p), `${p.name} 和势力或物品是同一篇`); assert.ok(!minor(p), `${p.name} 太小，不单独成篇`); }
  for (const id of ids) { const p = byId.get(id)!, X = P[id], S = [...X.i, ...X.s.flatMap(s => s[2])].flatMap(b => b[0] === 'p' ? b[1] : []); assert.ok(X.i.length && X.s.length, p.name);
    for (const ch of [...CH, Math.max(1, p.ch[0])]) { const A = compose(p, undefined, ch, X); assert.ok(A.lead.length && A.lead[0].t.length > 4, `${p.name} 第 ${ch} 章没有开头`); for (const s of [...A.lead, ...(A.more ?? []).flat(), ...flat(A.secs)]) if (s.ch.length) assert.ok(Math.min(...s.ch) <= Math.max(ch, p.ch[0]), `${p.name} 第 ${ch} 章提前说出：${s.t}`); }
    const A = compose(p, undefined, LAST, X); assert.ok(A.own === undefined || placeName(p, LAST).startsWith(A.own) || A.own.startsWith(placeName(p, LAST)) || A.own === '', p.name); const all = [...A.lead, ...(A.more ?? []).flat(), ...flat(A.secs)].map(s => s.t); for (const [i, q] of S.entries()) assert.ok(all.some(t => t.includes(q[2]) || !i && q[2].endsWith(t)), `${p.name} 少了：${q[2]}`); assert.ok(!A.secs.some(s => s.t === '面貌'), p.name); }
});

test('坐标：南半球写南纬，西半球写西经，没有负号', () => {
  assert.equal(latLon(-33.89, 18.7), '南纬 33.89，东经 18.70'); assert.equal(latLon(32.83, 109.61), '北纬 32.83，东经 109.61'); assert.equal(latLon(38.7, -9.1), '北纬 38.70，西经 9.10'); assert.equal(latLon(10, 200), '北纬 10.00，西经 160.00');
});

test('地点和条目编号相同时分开存：百越行省不接到百越公司后面', () => {
  const D = parse('@ baiyue\n1 公司的开头段落。\n\n@ 地点 baiyue\n2 行省的开头段落。', 'x.md'), [A, B] = split(D, [{ i: 'baiyue' }] as never); assert.deepEqual(Object.keys(A), ['baiyue']); assert.deepEqual(Object.keys(B), ['baiyue']);
  assert.match(JSON.stringify(A), /公司/); assert.doesNotMatch(JSON.stringify(A), /行省/); assert.match(JSON.stringify(B), /行省/);
  const E = J('assets/net/db/long.json'), P = J('assets/net/db/long-place.json'); assert.doesNotMatch(JSON.stringify(E.baiyue.i), /行省在大陆/); assert.match(JSON.stringify(P.baiyue.i), /百越行省在大陆/); assert.equal(twin(byId.get('gangtiezhixin')!)?.i, 'heart');
});
