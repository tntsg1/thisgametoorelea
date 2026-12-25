// 端点云的资料：把 data/net/*.md 编成主程序里的索引（data/net-index.json）和按大类分开的正文（assets/net/db/*.json）。格式见 data/net/README.md
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
export const DIMS = ['军事', '科技', '经济', '人口', '疆域', '影响力'], RELS = ['盟友', '敌对', '附庸', '宗主', '贸易', '前身', '后继', '上级', '下属'], BACK = { 盟友: '盟友', 敌对: '敌对', 附庸: '宗主', 宗主: '附庸', 贸易: '贸易', 前身: '后继', 后继: '前身', 上级: '下属', 下属: '上级' }, LAST = 1074;
const FILES = { faction: 'faction', item: 'item', being: 'being', person: 'person', event: 'event' }, R = p => JSON.parse(readFileSync(p, 'utf8'));
const cut = s => s.trim().split(/\s*、\s*/).filter(Boolean).map(a => { const m = /^(.+?)\((\d+)\)$/.exec(a); return m ? [m[1], +m[2]] : [a, 0]; });
/** 章号表：和上一个的差，三十四以内一个字符，更大的用 z 加两个字符 */
export const pack = l => l.map((c, i) => { const d = c - (i ? l[i - 1] : 0); return d < 35 ? d.toString(36) : 'z' + d.toString(36).padStart(2, '0'); }).join('');
/** 拼音首字母，算法和 data/build.mjs 相同（那个文件一引用就会重写地点资料，所以这里另写一份） */
const zh = new Intl.Collator('zh-CN-u-co-pinyin'), HEAD = [...'阿八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥仨他屲夕丫帀'], LET = 'abcdefghjklmnopqrstwxyz', PY = R('data/meta.json').pinyin;
export const initials = s => [...s.toLowerCase()].map(c => { if (/[a-z0-9]/.test(c)) return c; if (!/[\u4e00-\u9fff]/.test(c)) return ''; if (PY[c]) return PY[c]; let i = HEAD.length - 1; while (i > 0 && zh.compare(c, HEAD[i]) < 0) i--; return LET[i]; }).join('');
export function parse(text, kind, file) {
  const out = []; let e, sec; const bad = (n, s) => { throw Error(`${file}:${n + 1} ${s}`); };
  text.split(/\r?\n/).forEach((line, n) => {
    line = line.trim(); if (!line) return; const m = /^(\S+)\s+(.*)$/.exec(line); if (!m) bad(n, '看不懂：' + line); const [, k, v] = m;
    if (k === '@') { const q = /^(\S+)\s+([^|]+?)\s*(?:\|\s*([^|]+?)\s*)?(?:\|\s*(.+?)\s*)?$/.exec(v); if (!q) bad(n, '名称写法不对'); e = { id: q[1], kind, name: q[2], cat: q[3] ?? '', sub: q[4] ?? '', alias: [], names: [], secs: [], vals: [], rels: [], rate: [], file, line: n + 1 }; sec = undefined; out.push(e); return; }
    if (!e) bad(n, '条目以前只能是空行');
    const basis = s => s[0] === '?' ? [2, s.slice(1).trim()] : s[0] === '~' ? [1, s.slice(1).trim()] : [0, s];
    if (k === '章') { const q = /^(\d+)(?:-(\d+))?$/.exec(v); if (!q) bad(n, '章号写法不对'); e.from = +q[1]; if (q[2]) e.to = +q[2]; }
    else if (k === '名') { const q = /^(\d+)\s+(.+)$/.exec(v); if (!q) bad(n, '改名要写章号'); e.names.push([+q[1], q[2]]); }
    else if (k === '别名') e.alias.push(...cut(v)); else if (k === '图') e.gallery = v; else if (k === '地') e.place = v; else if (k === '查') e.find = v; else if (k === '一句') e.brief = v; else if (k === '附') e.extra = v;
    else if (k === '#') { sec = [v, []]; e.secs.push(sec); }
    else if (k === '-') { if (!sec) bad(n, '正文要写在小节标题下面'); let [b, s] = basis(v); const q = /^(\d+(?:[-,]\d+)*)\s+(.+)$/.exec(s); const ch = q ? q[1].split(/[-,]/).map(Number) : []; sec[1].push([ch, b, q ? q[2] : s]); }
    else if (k === '=') { const q = /^([^:：]+?)\s*[:：]?\s+(\d+)\s+(.+)$/.exec(v); if (!q) bad(n, '参数要写“名称 章号 值”'); const [b, s] = basis(q[3]); e.vals.push([q[1], +q[2], b, s]); }
    else if (k === '>') { const q = /^(\S+)\s+(\d+)(?:-(\d+))?\s+(\S+)\s*(.*)$/.exec(v); if (!q) bad(n, '关系写法不对'); e.rels.push([q[1], +q[2], +(q[3] ?? 0), q[4], q[5]]); }
    else if (k === '^') { const q = /^(\S+)\s+(\d+)\s+(\d+)\s+(.+)$/.exec(v); if (!q || !DIMS.includes(q[1])) bad(n, '评分写法不对'); const [b, s] = basis(q[4]); e.rate.push([DIMS.indexOf(q[1]), +q[2], +q[3], b, s]); }
    else bad(n, '不认识的记号 ' + k);
  }); return out;
}
export function read() { const L = []; for (const f of readdirSync('data/net').filter(f => f.endsWith('.md') && f !== 'README.md').sort()) { const kind = Object.keys(FILES).find(k => f.startsWith(k)); if (!kind) throw Error('文件名要以大类开头：' + f); L.push(...parse(readFileSync('data/net/' + f, 'utf8'), kind, f)); } return L; }
export async function compile() {
  const L = read(), M = existsSync('data/net/mentions.json') ? R('data/net/mentions.json') : {}, G = new Map(R('data/gallery.json').map(g => [g.id, g])), ids = new Set(), err = []; const db = Object.fromEntries(Object.keys(FILES).map(k => [k, {}]));
  for (const e of L) { if (ids.has(e.id)) err.push(`${e.file}:${e.line} 编号重复 ${e.id}`); ids.add(e.id); }
  const index = L.map(e => {
    const at = `${e.file}:${e.line} ${e.name}`, g = e.gallery ? G.get(e.gallery) : undefined, m = M[e.id] ?? [], from = e.from ?? g?.ch[0] ?? m[0] ?? 0; if (!from) err.push(at + ' 没有章号'); if (e.gallery && !g) err.push(at + ' 图鉴里没有 ' + e.gallery); if (!e.brief) err.push(at + ' 缺一句话介绍');
    for (const s of e.secs) for (const [ch] of s[1]) for (const c of ch) if (c < 1 || c > LAST) err.push(`${at} 章号 ${c}`); for (const r of e.rels) { if (!RELS.includes(r[0]) && e.kind === 'faction') err.push(`${at} 关系 ${r[0]}`); if (!ids.has(r[3])) err.push(`${at} 关系指向不存在的 ${r[3]}`); }
    for (const q of e.secs) if (!q[1].length) err.push(`${at} 小节“${q[0]}”是空的`); e.rate.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    db[e.kind][e.id] = { ...(e.secs.length && { h: e.secs }), ...(e.vals.length && { v: e.vals }), ...(e.rels.length && { l: e.rels }), ...(e.rate.length && { r: e.rate }) };
    return { i: e.id, k: e.kind, n: e.name, c: e.cat, ...(e.sub && { s: e.sub }), ...(e.alias.length && { a: e.alias.map(([a, c]) => c ? [a, c] : a) }), ...(e.names.length && { nm: e.names }), b: from, ...(e.to && { e: e.to }), d: e.brief, p: initials(e.name), ...(e.gallery && { g: e.gallery }), ...(e.place && { l: e.place }), ...(e.extra && { x: e.extra }), ...(m.length && { m: pack(m) }), ...(e.rate.length && { r: e.rate.map(r => r[3] === 2 ? [r[0], r[1], r[2], 1] : r.slice(0, 3)) }) };
  });
  // 关系两头都要有：只写了一头的，给另一头补上
  for (const e of L) if (e.kind === 'faction') for (const [t, a, b, o, s] of e.rels) { const q = db.faction[o]; if (!q || !BACK[t]) continue; q.l ??= []; if (!q.l.some(r => r[3] === e.id && r[0] === BACK[t] && (r[1] <= (b || LAST) && a <= (r[2] || LAST)))) q.l.push([BACK[t], a, b, e.id, s]); }
  if (err.length) throw Error(err.join('\n')); return { index, db, L };
}
if (/net_data\.mjs$/.test(process.argv[1] ?? '')) { // 测试会把这个文件打进包里，只有直接运行才写文件
  const { index, db } = await compile(); mkdirSync('assets/net/db', { recursive: true }); const n = {}; for (const e of index) n[e.k] = (n[e.k] ?? 0) + 1;
  writeFileSync('data/net-index.json', '[\n' + index.map(e => JSON.stringify(e)).join(',\n') + '\n]\n'); for (const [k, v] of Object.entries(db)) if (Object.keys(v).length) writeFileSync(`assets/net/db/${k}.json`, '{\n' + Object.entries(v).map(([i, x]) => `${JSON.stringify(i)}:${JSON.stringify(x)}`).join(',\n') + '\n}\n');
  console.log('条目', index.length, n);
}
