import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { DB, GALLERY, META, PLACES, byId, entries, existsAt, holder, nameIn, ownerOf, primary, provinceOf, unsaid, veil } from '../../src/atlas/data.ts';
import { COORDS, LAYOUT, distances, spot, spotLL, unplaced } from '../../src/atlas/places.ts';
import { llToDir, REG } from '../../src/shared/geo.ts';

const files = readdirSync('data').filter(f => /\.(json|psv)$/.test(f)).map(f => ['data/' + f, readFileSync('data/' + f, 'utf8')] as const);

test('公开资料里没有引文字段、章节标题、审核记录和本机路径', () => {
  for (const [f, s] of files) {
    assert.ok(!/"(quote|ev|titles|audits|evidence)"\s*:/.test(s), f + ' 含私有字段');
    assert.ok(!/[A-Za-z]:[\\/]|\/Users\/|AppData|@[\w.]+\.com/.test(s), f + ' 含本机路径或邮箱');
    assert.ok(!/第\s*\d+\s*章[ 《][^，。；、）\d]{2,}》/.test(s), f + ' 含章节标题');
    const long = s.match(/[“‘「][^”’」]{26,}[”’」]/g); assert.equal(long, null, f + ' 含整句引文：' + long?.[0]);
  }
});
test('有小说正文时：公开资料没有任何一句与正文连续 14 个字以上相同', { skip: !existsSync('private/novel.txt.gz') && '本机没有私有资料' }, () => {
  const N = 14, bare = (s: string) => s.replace(/[^\u4e00-\u9fffa-z0-9]/gi, ''), novel = bare(gunzipSync(readFileSync('private/novel.txt.gz')).toString('utf8'));
  const grams = new Map<string, string>(), walk = (v: unknown): void => { if (typeof v === 'string') { const o = bare(v); for (let i = 0; i + N <= o.length; i++) grams.set(o.slice(i, i + N), v); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  for (const [f, s] of files) if (!f.endsWith('rewrite.json')) f.endsWith('.json') ? walk(JSON.parse(s)) : s.split(/[|\n]/).forEach(walk);
  assert.ok(novel.length > 3e6); const bad = new Set<string>(); for (let i = 0; i + N <= novel.length; i++) { const h = grams.get(novel.slice(i, i + N)); if (h) bad.add(h); }
  assert.deepEqual([...bad], []);
});
test('地点 ID 唯一，上级、关系端点、别名、同一地点都指向存在的条目，上级没有循环', () => {
  assert.equal(byId.size, PLACES.length); const more = readdirSync('data').filter(f => /^extra.*\.json$/.test(f)).flatMap(f => JSON.parse(readFileSync('data/' + f, 'utf8')) as { add?: string }[]).filter(e => !e.add); assert.equal(PLACES.length, 465 + more.length); // 465 个来自原始资料，其余来自 data/extra*.json
  for (const p of PLACES) {
    if (p.parent) assert.ok(byId.has(p.parent), p.id); if (p.same) { assert.ok(byId.has(p.same), p.id); assert.ok(!byId.get(p.same)!.same, p.id + ' 的主条目又指向别处'); }
    let c: string | undefined = p.id, n = 0; while (c && n < 20) { c = byId.get(c)!.parent; n++; } assert.ok(n < 20, p.id + ' 的上级循环');
  }
  for (const r of DB.relations) { assert.ok(byId.has(r[0]) && byId.has(r[2]), r.join(' ')); assert.notEqual(r[0], r[2]); }
  for (const [t, i] of DB.terms) { assert.ok(t); assert.ok(PLACES[i], t); }
  for (const l of DB.coverage) for (const i of l) assert.ok(PLACES[i]);
});
test('章号都在 1–1074 之内（战前 -2、战时 -1 除外），阶段的起止不颠倒', () => {
  const ok = (c: number | null | undefined) => c == null || (Number.isInteger(c) && c >= -2 && c <= 1074);
  for (const p of PLACES) { assert.ok(ok(p.ch[0]) && ok(p.ch[1]), p.id); for (const f of p.facts) assert.ok(ok(f[2]), p.id + ' ' + f[2]); for (const s of p.states ?? []) { assert.ok(ok(s[1]) && ok(s[2]), p.id + ' ' + s[0]); if (s[2] != null) assert.ok(s[2] >= s[1], p.id + ' ' + s[0]); } }
  for (const g of GALLERY) for (const c of g.ch) assert.ok(ok(c), g.id);
});
test('锚点优先，且每个锚点都有对应的资料', () => {
  for (const id of Object.keys(REG.anchors)) { assert.ok(byId.has(id), id); const s = spot(id, 630)!; if (primary(id) === id) assert.equal(s.how, 'anchor', id); }
  assert.deepEqual([spot('steel81', 192)!.z, spot('steel81', 193)!.z], [130, -4640]); assert.deepEqual([spot('jushi', 630)!.x, spot('jushi', 630)!.z], [-9120, 9920]);
});
test('有位置的地点坐标有限、不在 (0, 0)；没有位置的都写明原因', () => {
  for (const ch of [-2, 1, 630, 1074]) for (const p of PLACES) { const s = spot(p.id, ch); if (!s) continue; const l = spotLL(s); assert.ok(Number.isFinite(l.lon) && Number.isFinite(l.lat), p.id); assert.ok(Math.abs(l.lon) + Math.abs(l.lat) > .5, p.id + ' 落在 (0, 0)'); }
  const u = unplaced(); for (const p of u) assert.ok(p.why, p.id); assert.equal(u.filter(p => p.why === '不在地表').length, 45); assert.equal(u.filter(p => p.why !== '不在地表').length, 14);
  for (const id of Object.keys(COORDS)) assert.ok(byId.has(id), id);
});
test('112 处矛盾都有结论，矛盾项都写了另一种说法', () => {
  assert.equal(DB.resolved.length, 112); assert.deepEqual(DB.resolved.map(r => r.i), [...Array(112).keys()]);
  for (const r of DB.resolved) { assert.ok(r.pick && r.why, String(r.i)); if (r.k === 'c') assert.ok(r.other, String(r.i)); for (const id of r.at) assert.ok(byId.has(id), id); }
});
test('行省、势力和大字标注引用有效', () => {
  for (const id of [...META.provinces, ...Object.keys(META.areas), ...Object.keys(META.born), ...Object.keys(META.own)]) assert.ok(byId.has(id), id);
  for (const r of Object.values(META.own)) for (const [, f] of r) assert.ok(!f || META.factions[f], f);
  for (const id of Object.keys(META.areas)) assert.ok(spot(id, 630), id + ' 没有位置');
  assert.equal(provinceOf('v404_b3'), 'hegu'); assert.equal(ownerOf('jushi', 500), 'jushi'); assert.equal(ownerOf('jushi_wall', 630), 'union'); assert.equal(ownerOf('v404', 100), undefined);
  assert.ok(!existsAt(byId.get('shuguang')!, 100) && existsAt(byId.get('shuguang')!, 630)); assert.ok(entries('xizhou_city').length > 1);
});
test('出现章节按章号索引', () => { // 抽几处已和正文核对过的首次出现
  const first = (id: string) => { const k = PLACES.findIndex(p => p.id === id); return DB.coverage.findIndex(l => l.includes(k)); };
  assert.equal(first('jushi'), 4); assert.equal(first('tiandu'), 10); assert.equal(first('mihuan'), 487); assert.equal(first('luotuo'), 433); assert.equal(DB.coverage[0].length, 0);
});
test('距离核对：七处放不下的距离都会在地点卡片里注明，另一端是坐标的也算', () => {
  const no = LAYOUT.checks.filter(c => !c.ok); assert.equal(no.length, 7);
  for (const c of no) { const d = distances(c.a as string, 630).filter(x => !x.ok); assert.ok(d.length, String(c.a)); for (const x of d) { assert.ok(byId.get(x.to), x.to); assert.match(x.chapters, /^[\d、–-]+$/); assert.ok(Number.isFinite(x.km)); } }
  assert.equal(distances('yawente', 1000)[0]?.to, 'xuanwohai'); assert.ok(distances('shuguang', 630).some(x => x.to === 'lieying' && !x.ok));
});
test('地点位置与定稿的布局表一致', () => { // 骆驼城在两张表里互相矛盾，已报给集成方
  const off = LAYOUT.places.filter(p => { const s = spot(p.id, 630); if (!s) return false; const a = s.site.dir(s.x, s.z), b = llToDir(p.lon, p.lat); return Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 6371 > 12; }).map(p => p.id);
  assert.deepEqual(off.filter(id => id !== 'luotuo'), []);
});

test('徽章：地图上的每个势力都有徽章，图形不出画布', () => {
  const J = JSON.parse(readFileSync('data/emblems.json', 'utf8')) as Record<string, { d: string; why: string }>, M = JSON.parse(readFileSync('data/meta.json', 'utf8')) as { factions: Record<string, unknown> };
  for (const id of Object.keys(M.factions)) assert.ok(J[id], id + ' 没有徽章');
  for (const [id, e] of Object.entries(J)) { const n = e.d.match(/-?\d+(\.\d+)?/g)!.map(Number); assert.ok(n.every(v => v > -.3 && v < 24.3), id + ' 出了画布'); assert.ok(e.why.length > 4 && /^M[^a-z]*Z$/.test(e.d), id); }
});
test('势力范围：书里没提到的势力先不显示，关掉开关就全部显示', () => {
  const all = (ch: number) => new Set(PLACES.map(p => ownerOf(p.id, ch)).filter(Boolean)); for (const [k, f] of Object.entries(META.factions)) assert.ok(f.seen >= 1 && f.seen <= 1074, k + ' 缺第一次提到的章节');
  assert.ok(veil.on); assert.deepEqual([...all(46)], ['jushi'], '第 46 章只提到过巨石城'); assert.ok(!all(144).has('legion') && all(145).has('legion'));
  for (const ch of [900, 1000, 1074]) for (const p of PLACES) assert.equal(ownerOf(p.id, ch), holder(p.id, ch) || undefined, p.id);
  veil.on = false; try { for (const id of ['legion', 'xilan', 'rift']) assert.ok(all(46).has(id), id); } finally { veil.on = true; }
});
test('军团：第 929 章解体，以前算一个整体，以后分成几家', () => {
  const W = ['southleg', 'eastemp', 'northemp', 'newfed', 'wunion'], all = (ch: number) => new Set(PLACES.map(p => ownerOf(p.id, ch)).filter(Boolean));
  for (const ch of [145, 630, 928]) for (const id of W) assert.ok(!all(ch).has(id), id + ' ' + ch); for (const id of ['dongfang', 'beifang', 'xinda', 'batuoya', 'kaixuan', 'yongye']) assert.equal(ownerOf(id, 928), 'legion', id);
  assert.ok(!all(929).has('legion')); for (const [id, f] of [['dongfang', 'eastemp'], ['beifang', 'northemp'], ['xinda', 'newfed'], ['batuoya', 'southleg'], ['kaixuan', 'wunion']]) assert.equal(ownerOf(id, 929), f, id);
  const D = byId.get('dongfang')!, S = byId.get('south_legion_colonies')!; for (const ch of [-2, 46, 630, 928]) assert.ok(unsaid(D, ch), '东方军团领地 ' + ch); assert.ok(!unsaid(D, 929)); assert.equal(nameIn(D, 929), '东帝国'); assert.ok(unsaid(S, 46) && !unsaid(S, 630)); assert.equal(nameIn(S, 630), '军团大荒漠殖民地');
});
