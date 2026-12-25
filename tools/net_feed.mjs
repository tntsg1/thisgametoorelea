// 头条的话题：把 data/net/feed/*.md 编成 assets/net/db/feed.json，打开头条时才读。写法见 data/net/feed/README.md
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const DIR = 'data/net/feed/', OUT = 'assets/net/db/feed.json';
/** 时间：45.3 是废土纪元 45 年四月，c408 是第 408 章 */
const when = s => { const c = /^c(\d+)$/.exec(s); return c ? { c: +c[1] } : /^\d+(\.\d+)?$/.test(s) ? { y: +s } : undefined; };
export function parse(text, file) {
  const T = []; let t; const bad = (n, s) => { throw Error(`${file}:${n + 1} ${s}`); };
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim(); if (!line) return; const cut = s => s.split('|').map(x => x.trim());
    if (line.startsWith('@ ')) { const [id, w, q, title, by, heat] = cut(line.slice(2)), at = when(w ?? ''); if (!/^[a-z][\w-]*$/.test(id) || !at || !title || !by || !(+heat > 0)) bad(n, '话题写成 @ 编号 | 时间 | 圈子 | 标题 | 作者 | 热度'); T.push(t = { i: id, ...at, q, n: title, u: by, k: +heat, x: [], f: [], file, line: n + 1 }); return; }
    if (!t) bad(n, '话题以前只能是空行');
    let m; if ((m = /^(--?)\s+([^|@\s]+)(?:\s+(\d+))?(?:\s+@(\S+))?\s*\|\s*(.+)$/.exec(line))) { const at = m[4] ? when(m[4]) : undefined; if (m[4] && !at) bad(n, '评论时间写法不对'); if (m[1] === '--' && !t.f.length) bad(n, '前面没有可以回复的评论'); t.f.push([m[2], m[5], m[3] ? +m[3] : -1, m[1] === '--' ? 1 : 0, at ? at.c ? 'c' + at.c : at.y : 0]); return; }
    if (/^--?\s/.test(line)) bad(n, '评论写成 - 名字 [赞] [@时间] | 内容');
    if (t.f.length) bad(n, '正文要写在评论前面');
    if ((m = /^~\s+(\w+)(?:\s*\|\s*(.+))?$/.exec(line))) t.p = [m[1], m[2] ?? '']; else if (line.startsWith('? ')) { const [s, ...o] = cut(line.slice(2)); t.v = [s, ...o.map(x => { const y = /^(.+?)\s+(\d+)$/.exec(x); if (!y) bad(n, '投票选项写成 文字 票数'); return [y[1], +y[2]]; })]; }
    else if ((m = /^书\s+([\d,-]+)$/.exec(line))) t.b = m[1].split(/[-,]/).map(Number); else if ((m = /^自\s+(\d+)$/.exec(line))) t.a = +m[1]; else if ((m = /^续\s+([\w-]+)$/.exec(line))) t.r = m[1]; else if ((m = /^关\s+(.+)$/.exec(line))) t.e = m[1].split(/\s+/); else t.x.push(line);
  });
  return T;
}
export const people = text => text.split(/\r?\n/).filter(l => l.trim() && l[0] !== '#').map((l, n) => { const [name, span, sign = '', tag = '', kin = ''] = l.split('|').map(x => x.trim()), m = /^(\d+)-(\d+)?(?:,(\d+)-(\d+)?)?$/.exec(span ?? ''); if (!m) throw Error(`users.md 第 ${n + 1} 行：年份写法不对 ${l}`); return [name, m.slice(1).map(x => x === undefined ? 0 : +x), sign, tag, kin]; });
export function read() {
  const U = people(readFileSync(DIR + 'users.md', 'utf8')), Q = readFileSync(DIR + 'rings.md', 'utf8').split(/\r?\n/).filter(l => l.trim() && l[0] !== '#').map(l => l.split('|').map(x => x.trim())), T = readdirSync(DIR).filter(f => /^\d.*\.md$/.test(f)).sort().flatMap(f => parse(readFileSync(DIR + f, 'utf8'), f)); return { U, Q, T };
}
export function check({ U, Q, T }, entries, year) {
  const E = [], ids = new Set(), names = new Map(U.map(u => [u[0], u[1]])), rings = new Set(Q.map(q => q[0])), known = new Set(entries.map(e => e.i)), Y = o => o.c ? year(o.c) : o.y, at = t => `${t.file}:${t.line} ${t.i}`, say = new Map();
  const live = (n, y, t) => { const s = names.get(n); if (!s) { E.push(`${at(t)} 没登记的人 ${n}`); return; } if (!((y >= s[0] && y <= (s[1] || 999) + 1) || (s[2] && y >= s[2] && y <= (s[3] || 999) + 1))) E.push(`${at(t)} ${n} 不在 ${y.toFixed(1)} 年`); };
  for (const t of T) { if (ids.has(t.i)) E.push(at(t) + ' 编号重复'); ids.add(t.i); if (!rings.has(t.q)) E.push(at(t) + ' 没有这个圈子 ' + t.q); live(t.u, Y(t), t); if (!t.x.length) E.push(at(t) + ' 没有正文'); if (t.f.length < 3) E.push(at(t) + ' 评论太少'); for (const f of t.f) { const y = f[4] ? typeof f[4] === 'string' ? year(+f[4].slice(1)) : f[4] : Y(t); if (y + .001 < Y(t)) E.push(at(t) + ' 评论早于话题'); live(f[0], y, t); if (f[1].length > 14 && say.has(f[1])) E.push(`${at(t)} 和 ${say.get(f[1])} 的评论一样`); say.set(f[1], t.i); } for (const e of t.e ?? []) if (!known.has(e)) E.push(at(t) + ' 没有条目 ' + e); if (t.c && t.b && Math.max(...t.b) > t.c) E.push(at(t) + ' 依据的章比话题晚'); }
  for (const t of T) if (t.r && !ids.has(t.r)) E.push(at(t) + ' 接着的话题不存在 ' + t.r); return E;
}
/** 章号折成年份的锚点，和 src/net/core.ts 里的一样 */
export const ANCHOR = JSON.parse(readFileSync('data/net/feed/anchor.json', 'utf8'));
export const yearOf = c => { let i = 1; while (i < ANCHOR.length - 1 && ANCHOR[i][0] < c) i++; const [a, x] = ANCHOR[i - 1], [b, y] = ANCHOR[i]; return x + (y - x) * (c - a) / (b - a); };
/** 编成页面用的样子：按时间排好，只留说过话的人和有话题的圈子 */
export const pack = ({ U, Q, T }) => { const Y = t => t.c ? yearOf(t.c) : t.y, L = [...T].sort((a, b) => Y(a) - Y(b)).map(({ file, line, ...t }) => t), used = new Set(L.flatMap(t => [t.u, ...t.f.map(f => f[0])])); return { u: U.filter(u => used.has(u[0])), q: Q.filter(q => L.some(t => t.q === q[0])), t: L }; };
if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/net_feed.mjs')) {
  const D = read(), E = check(D, JSON.parse(readFileSync('data/net-index.json', 'utf8')), yearOf); if (E.length) { console.error(E.slice(0, 40).join('\n'), `\n共 ${E.length} 处`); process.exit(1); }
  const o = pack(D), s = JSON.stringify(o); writeFileSync(OUT, s);
  const n = o.t.reduce((k, t) => k + t.f.length, 0), z = o.t.reduce((k, t) => k + t.x.join('').length + t.f.reduce((a, f) => a + f[1].length, 0), 0); console.log(`话题 ${o.t.length}，评论 ${n}，${o.u.length} 个人，${z} 字，${(Buffer.byteLength(s) / 1024).toFixed(0)} KB`);
}
