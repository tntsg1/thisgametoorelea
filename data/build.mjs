// 从私有资料生成公开资料：node data/build.mjs [--gallery=旧图鉴元数据.json]
// 公开版不含引文、章节标题和审核记录，只留章号、类型、转述和依据等级。与小说重合较长的句子用 rewrite.json 里的转述替换。
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '..');
const J = f => JSON.parse(readFileSync(f, 'utf8'));
const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim();
const src = [join(ROOT, 'private/data.json'), join(dirname(common), 'private/data.json')].find(existsSync);
if (!src) { console.error('没有找到 private/data.json，公开资料保持不变'); process.exit(1); }
// 原文用字母缩写的城名，一律写全称（项目所有者 2026-12-23 决定，第 356 章的拼音写法是依据）；缩写留作搜索别名
const full = o => JSON.parse(JSON.stringify(o).replace(/TS ?市/g, '天水市'));
const d = full(J(src)), meta = J(join(HERE, 'meta.json')), rw = J(join(HERE, 'rewrite.json')), anchors = J(join(ROOT, 'reference/anchors.json')).anchors;
// 后来核对原文时补的地点，直接写在公开的 extra*.json 里（几个会话同时补时各写各的文件）；in 是提到它的章号，coord 是它的位置，写法同 coords.json；带 add 的是给已有地点补条目或改位置
const fixed = {};
const extra = readdirSync(HERE).filter(f => /^extra.*\.json$/.test(f)).sort().flatMap(f => J(join(HERE, f))).map(full);
{ const q = d.places.find(q => q.id === 'ts_city'); q.aliases = [...(q.aliases ?? []).filter(n => !n.includes('天水市')), 'TS市']; }
/* 这一条原先是几个地方合在一起的；总督府、旅馆、机场都有了自己的卡片，剩下宅邸区 */ { const q = d.places.find(q => q.id === 'yy_misc'); if (q) q.name = '永夜港宅邸区'; }
for (const { in: at, coord, add, ...p } of [...extra.filter(q => !q.add), ...extra.filter(q => q.add)]) { if (add) { const q = d.places.find(q => q.id === add); q.facts.push(...(p.facts ?? []).map(f => ({ note: '', ...f }))); /* 归错的上级和分区、漏写的别名在这里改 */ if (p.region) q.region = p.region; if (p.parent) q.parent = p.parent; if (p.aliases) q.aliases = [...q.aliases ?? [], ...p.aliases]; if (p.layout) q.layout = { ...q.layout, ...p.layout }; if (coord) fixed[add] = coord; continue; } if (coord) fixed[p.id] = coord; d.places.push({ states: [], layout: {}, geo: 'parent', lat: null, lon: null, ...p, facts: p.facts.map(f => ({ note: '', ...f })) }); for (const c of at) d.coverage[c]?.m.push(p.id); }
const ids = new Map(d.places.map(p => [p.id, p])); if (ids.size !== d.places.length) throw new Error('地点 ID 重复');

// ── 拼音首字母：按拼音排序，和各字母的第一个字比较 ──
const zh = new Intl.Collator('zh-CN-u-co-pinyin'), HEAD = [...'阿八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥仨他屲夕丫帀'], LET = 'abcdefghjklmnopqrstwxyz';
export const initials = s => [...s.toLowerCase()].map(c => { if (/[a-z0-9]/.test(c)) return c; if (!/[\u4e00-\u9fff]/.test(c)) return ''; if (meta.pinyin[c]) return meta.pinyin[c]; let i = HEAD.length - 1; while (i > 0 && zh.compare(c, HEAD[i]) < 0) i--; return LET[i]; }).join('');

const clean = s => (s || '').trim(), used = new Set();
const re = (key, s) => { if (rw[key] !== undefined) { used.add(key); return rw[key]; } return clean(s); };
const count = {}; for (const c of d.coverage) for (const id of c.m) count[id] = (count[id] || 0) + 1;

// ── 矛盾与缺口的结论 ──
const resolved = readFileSync(join(HERE, 'resolved.psv'), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => { const [i, k, at, pick, other, why] = l.split('|'); return { i: +i, k, at: at.split(','), pick, other, why }; });
if (resolved.length !== d.questions.length) throw new Error(`矛盾结论 ${resolved.length} 条，应为 ${d.questions.length} 条`);

const region = {}; d.regions.forEach((r, i) => region[r.key] = i);
const places = d.places.map(p => {
  const o = { id: p.id, name: p.name, kind: p.kind, parent: meta.parentFix[p.id] ?? p.parent ?? undefined, ch: [p.first_ch, p.last_ch], n: count[p.id] || 0, r: region[p.region] };
  const al = (p.aliases || []).filter(a => !meta.dropAlias.some(x => a.startsWith(x))); if (al.length) o.alias = al;
  if (meta.same[p.id]) o.same = meta.same[p.id];
  o.facts = p.facts.flatMap((f, i) => { /* rewrite.json 里写成 null 的条目已经作废，不再输出 */ if (rw[`${p.id}.fact.${i}`] === null) { used.add(`${p.id}.fact.${i}`); return []; } const a = [f.type, re(`${p.id}.fact.${i}`, f.text), f.ch, f.basis === '原文' ? 0 : f.basis === '传闻' ? 1 : 2], n = re(`${p.id}.note.${i}`, f.note); if (n) a.push(n); return [a]; });
  if (p.states?.length) o.states = p.states.map((s, i) => [s.label, s.from_ch, s.to_ch, re(`${p.id}.state.${i}`, s.desc)]);
  const l = p.layout; if (l?.size_m) o.size = l.size_m;
  return o;
});
for (const p of places) if (p.parent && !ids.has(p.parent)) throw new Error(`${p.id} 的上级 ${p.parent} 不存在`);

// ── 位置补充表：没有锚点的地点。只存相对关系；确实只有经纬度的单独列出，和坐标表一起更换 ──
const coords = {}, off = new Set(meta.offEarth);
const space = id => { for (let c = id, n = 0; c && n < 9; n++) { if (off.has(c)) return true; c = places[[...ids.keys()].indexOf(c)]?.parent; } return false; };
for (const p of d.places) {
  if (anchors[p.id] || meta.same[p.id]) continue;
  const l = p.layout || {}, par = meta.parentFix[p.id] ?? p.parent;
  if (space(p.id)) coords[p.id] = { none: '不在地表' };
  else if (p.geo === '07' || p.geo === 'manual' || p.geo === 'children') coords[p.id] = { at: [p.lon, p.lat] };
  else if (l.x_km != null && l.y_km != null && ids.has(l.relative_to)) coords[p.id] = { from: l.relative_to, e: l.x_km, n: l.y_km };
  else if (p.geo === 'parent' && (ids.has(l.relative_to) || par)) coords[p.id] = { in: par ?? l.relative_to };
  else if (p.geo && p.lon != null) coords[p.id] = { at: [p.lon, p.lat] };
  else coords[p.id] = { none: '原文没有写位置' };
}
Object.assign(coords, meta.at); // 手工定的位置，见 meta.json 的 at

const relations = [], dropped = [];
for (const r of d.relations) {
  const fix = x => ids.has(x) ? x : meta.endFix[x.replace(/^ext:/, '')] ?? d.terms[x.replace(/^ext:/, '')] ?? null, a = fix(r.a), b = fix(r.b);
  if (!a || !b || a === b) { dropped.push(r.a + ' ' + r.rel + ' ' + r.b); continue; }
  relations.push([a, r.rel, b, clean(r.value), r.ch, r.basis === '原文' ? 0 : r.basis === '传闻' ? 1 : 2]);
}
const terms = {}; for (const [t, id] of Object.entries(d.terms)) if (ids.has(id) && !meta.dropAlias.some(x => t.startsWith(x))) terms[t] = id;
for (const p of places) if (!terms[p.name]) terms[p.name] = p.id; /* 后补的地点，别名也要能搜到；名字已经有主的不抢 */ for (const p of places) for (const t of p.alias ?? []) if (!terms[t] && !meta.dropAlias.some(x => t.startsWith(x))) terms[t] = p.id;
const idx = new Map(places.map((p, i) => [p.id, i])), coverage = {};
// 数组下标就是章号；字段 c 是该章的条目数，不是章号
d.coverage.forEach((c, ch) => { if (ch < 1) return; coverage[ch] = new Set(c.m.filter(id => idx.has(id)).map(id => idx.get(id))); });

const out = {
  regions: d.regions.map(r => [r.name, clean(r.summary)]), places, relations, resolved,
  terms: Object.entries(terms).map(([t, id]) => [t, idx.get(id), initials(t)]),
  coverage: Array.from({ length: 1077 }, (_, i) => coverage[i] ? [...coverage[i]] : []),
};
const rows = (o, keys) => '{\n' + keys.map(k => JSON.stringify(k) + ':' + (Array.isArray(o[k]) ? '[\n' + o[k].map(x => JSON.stringify(x)).join(',\n') + '\n]' : JSON.stringify(o[k]))).join(',\n') + '\n}\n';
writeFileSync(join(HERE, 'atlas.json'), rows(out, Object.keys(out)));
writeFileSync(join(HERE, 'coords.json'), '{\n' + Object.entries({ ...coords, ...(existsSync(join(HERE, 'coords.json')) ? J(join(HERE, 'coords.json')) : {}), ...fixed }) /* 手工改过的坐标不覆盖，只补新的 */.map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
const unused = Object.keys(rw).filter(k => !used.has(k) && !/^(question|gallery)\./.test(k)); if (unused.length) console.warn('没有用上的转述', unused);

const gi = process.argv.find(a => a.startsWith('--gallery='))?.slice(10);
if (gi) {
  const g = J(gi).map(x => { const chs = [...new Set((x.ev || []).flatMap(e => [...String(e[0]).matchAll(/\d+/g)].map(m => +m[0])))].sort((a, b) => a - b); return { id: x.id, name: x.name, cat: x.cat, sub: re('gallery.' + x.id + '.sub', x.sub), alias: x.alias, ch: chs, py: initials(x.name) }; });
  writeFileSync(join(HERE, 'gallery.json'), '[\n' + g.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
}
const kinds = {}; for (const c of Object.values(coords)) { const k = Object.keys(c)[0]; kinds[k] = (kinds[k] || 0) + 1; }
console.log({ places: places.length, anchored: d.places.filter(p => anchors[p.id]).length, coords: kinds, relations: relations.length, dropped, resolved: resolved.length, terms: out.terms.length });
