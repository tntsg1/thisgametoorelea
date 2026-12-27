// 百科的长条目：把 data/net/long/*.md 编成 assets/net/db/long.json（地点另存一份 long-place.json），打开那一篇时才读。写法见 data/net/long/README.md
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
/** 领袖评分的二十个维度，四个一组 */
export const MARKS = ['拓土', '征战', '强军', '谋略', '吏治', '用人', '掌权', '稳定', '经济', '产业', '科技', '建设', '民生', '教化', '少杀', '变革', '外交', '威望', '影响', '传承'], GRADES = ['S+', 'S', 'A+', 'A', 'B+', 'B', 'C', 'D', 'E'], LAST = 1074;
const PLACE = 'place:', DIR = 'data/net/long/', OUT = 'assets/net/db/long.json', OUT2 = 'assets/net/db/long-place.json', R = p => JSON.parse(readFileSync(p, 'utf8'));
const stop = s => /[。！？”）：]$/.test(s) ? s : s + '。', basis = s => s[0] === '?' ? [2, s.slice(1).trim()] : s[0] === '~' ? [1, s.slice(1).trim()] : [0, s], chs = s => s.split(/[-,]/).map(Number);
export function parse(text, file) {
  const out = {}; let e, box, para, tab; const bad = (n, s) => { throw Error(`${file}:${n + 1} ${s}`); };
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim(); if (!line) { para = tab = undefined; return; } let q;
    if (q = /^@ (地点 )?(\S+)/.exec(line)) { /* 有的地点和条目编号相同（百越行省和百越公司都叫 baiyue），写地点时加“地点” */ q[1] = (q[1] ? PLACE : '') + q[2]; if (out[q[1]]) bad(n, '写了两次 ' + q[1]); e = out[q[1]] = { i: [], s: [] }; box = e.i; para = tab = undefined; return; }
    if (!e) bad(n, '先写 @ 编号');
    if (q = /^(##?) (.+)$/.exec(line)) { if (q[1] === '##' && !e.s.length) bad(n, '小节前面要有大节'); const s = [q[2], q[1].length + 1, []]; e.s.push(s); box = s[2]; para = tab = undefined; return; }
    if (q = /^主 (.+)$/.exec(line)) { box.push(['m', q[1].split(/\s*、\s*/)]); return; }
    if (q = /^图 (\d+) (照片|模型|疆域|地点) (\S+) (.+)$/.exec(line)) { box.push(['f', +q[1], q[2], q[3], q[4]]); para = undefined; return; }
    if (q = /^表 (.+)$/.exec(line)) { const [t, ...c] = q[1].split(/\s*\|\s*/); tab = ['t', t, c, []]; box.push(tab); para = undefined; return; }
    if (q = /^\| (\d+) (.+)$/.exec(line)) { if (!tab) bad(n, '表格的行前面要有“表”'); const c = q[2].split(/\s*\|\s*/); if (c.length !== tab[2].length) bad(n, `这一行有 ${c.length} 格，表头有 ${tab[2].length} 格`); tab[3].push([+q[1], ...c]); return; }
    if (q = /^(?:职|首) (\d+)(?:-(\d+))? ([^|]+?)(?:\s*\|\s*([^|]*?))?(?:\s*\|\s*([^|]*?))?(?:\s*\|\s*(.*))?$/.exec(line)) { (line[0] === '职' ? e.o ??= [] : e.h ??= []).push([+q[1], +(q[2] ?? 0), q[3], q[4] ?? '', q[5] ?? '', q[6] ?? '']); return; }
    if (q = /^领 (\S+) (\d+|起) (\S+) (.+)$/.exec(line)) { const d = MARKS.indexOf(q[1]), g = GRADES.indexOf(q[3]); if (d < 0 || g < 0) bad(n, '评分写成 领 维度 章号 等级 依据'); const [b, t] = basis(q[4]); if (q[2] === '起' && b !== 2) bad(n, '“起”只用在推测上，有依据的要写章号'); (e.g ??= []).push([d, q[2] === '起' ? 0 : +q[2], g, b, stop(t)]); return; }
    // 一行可以写好几句，每句前面都有自己的章号
    for (const one of line.split(CUT)) { const [b, rest] = basis(one); if (!(q = /^(\d+(?:[-,]\d+)*) (.+)$/.exec(rest))) bad(n, '看不懂：' + one.slice(0, 40)); const C = chs(q[1]), t = q[2].replace(/([，；：])(\d{2,4}) (?!号)/g, (_, p, d) => (C.push(+d), p)); /* 逗号后面也可以换章号：整句等最后那一章才显示 */ if (!para) box.push(['p', para = []]); para.push([[...new Set(C)].sort((a, b) => a - b), b, stop(t)]); }
  }); for (const x of Object.values(out)) x.g?.sort((a, b) => a[0] - b[0] || a[1] - b[1]); return out;
}
/** 同一个条目可以分几个文件写：按文件名的顺序接起来，标题相同的节并到一处 */
export function merge(a, b) {
  a.i.push(...b.i); for (const k of ['o', 'h', 'g']) if (b[k]) a[k] = [...a[k] ?? [], ...b[k]]; let top = '';
  for (const s of b.s) { if (s[1] === 2) { top = s[0]; const o = a.s.find(x => x[1] === 2 && x[0] === top); if (o) o[2].push(...s[2]); else a.s.push(s); continue; }
    const i = a.s.findIndex(x => x[1] === 2 && x[0] === top); let j = i + 1; while (a.s[j]?.[1] === 3 && a.s[j][0] !== s[0]) j++; if (a.s[j]?.[1] === 3) a.s[j][2].push(...s[2]); else a.s.splice(j, 0, s); }
  return a;
}
export const read = () => { const D = {}; for (const f of readdirSync(DIR).filter(f => f.endsWith('.md') && f !== 'README.md').sort()) for (const [k, v] of Object.entries(parse(readFileSync(DIR + f, 'utf8'), f))) { if (D[k]?.i.some(b => b[0] === 'p') && v.i.some(b => b[0] === 'p')) throw Error(`${f} ${k} 在别的文件里已经有开头段；要是写的是地点，改成“@ 地点 ${k}”`); D[k] = D[k] ? merge(D[k], v) : v; } const R = rated(D); /* “起”是上榜那一章；同一章里，有依据的排在推测后面，算数的是它 */ for (const [k, v] of Object.entries(D)) if (v.g) { for (const g of v.g) g[1] ||= R[k] ?? 0; v.g.sort((p, q) => p[0] - q[0] || p[1] - q[1] || +(q[3] === 2) - +(p[3] === 2)); } return D; };
/** 句首的数字后面跟着“号”和度量单位时，是正文，不是章号：“70 号避难所扛住了”“20 毫米的钢板” */
const UNIT = '号(?!角|称|召|令)|毫米|厘米|公里|公斤|吨|兆', CUT = new RegExp(`(?<=[。！？”])\\s*(?=[?~]?\\d+(?:[-,]\\d+)* (?!${UNIT})\\S)`), LOST = new RegExp(`^(?:${UNIT})`);
/** 查错：章号、编号、图、互相重复的句子 */
export const check = (D, I, places, models) => {
  const err = [], id = new Map(I.map(e => [e.i, e])), seen = new Map(), name = x => !x || /[\u4e00-\u9fff]/.test(x) || id.has(x);
  for (const [k, x] of Object.entries(D)) {
    const p = k.replace(PLACE, ''), e = (p === k && id.get(k)) || (places.has(p) ? { n: places.get(p), k: 'place' } : undefined); if (!e) { err.push(k + ' 没有这个条目'); continue; } const at = (c, w) => { for (const y of [c].flat()) if (!(y >= 1 && y <= LAST)) err.push(`${e.n} ${w} 章号 ${y}`); };
    for (const [t, B] of [['开头段', x.i], ...x.s.map(s => [s[0], s[2]])]) { if (!B.length && t !== '开头段' && !x.s.some((s, i) => s[2] === B && x.s[i + 1]?.[1] === 3)) err.push(`${e.n} “${t}”是空的`);
      for (const b of B) if (b[0] === 'p') for (const [c, , s] of b[1]) { at(c, t); if (s.length < 5) err.push(`${e.n} 太短：${s}`); if (LOST.test(s)) err.push(`${e.n} 句首的数字当成了章号：${s}`); if (/[，；：。]\d{2,4} (?!号|\d)[^年月日个人名台座吨米公万亿岁毫支辆架艘天小分度条平多]/.test(s)) err.push(`${e.n} 章号混进了正文：${s}`); if (/第 ?\d+ ?章/.test(s)) err.push(`${e.n} 正文里不写章号：${s}`); const o = seen.get(s); if (o) err.push(`${e.n} 和 ${o} 有同一句：${s}`); seen.set(s, e.n); }
        else if (b[0] === 'f') { at(b[1], t); const L = b[3].split(','); if (b[2] === '照片' && !existsSync(`assets/net/${b[3]}.webp`)) err.push(`${e.n} 没有照片 ${b[3]}`); if (b[2] === '模型' && !(models.has(b[3]) && existsSync(`assets/net/m/${b[3]}.webp`))) err.push(`${e.n} 没有模型图 ${b[3]}`); if (b[2] === '地点') for (const p of L) if (!places.has(p)) err.push(`${e.n} 没有地点 ${p}`); if (b[2] === '疆域') for (const p of L) if (id.get(p)?.k !== 'faction') err.push(`${e.n} 疆域 ${p}`); }
        else if (b[0] === 't') { for (const r of b[3]) at(r[0], t); } else for (const m of b[1]) if (!id.has(m) && !places.has(m)) err.push(`${e.n} 主条目 ${m}`); }
    for (const [a, b, t, p, q] of [...x.o ?? [], ...x.h ?? []]) { at(b ? [a, b] : a, t); if (!name(p) || !name(q)) err.push(`${e.n} ${t} 前任或后任 ${p} ${q}`); } if (x.h) for (const h of x.h) if (!id.has(h[2]) && !/[\u4e00-\u9fff]/.test(h[2])) err.push(`${e.n} 历任 ${h[2]}`);
    for (const g of x.g ?? []) { at(g[1], '评分'); if (e.k !== 'person') err.push(e.n + ' 只有人物有领袖评分'); } const up = rated(D)[k]; if (up) for (let d = 0; d < 20; d++) { const L = x.g.filter(g => g[0] === d && g[1] <= up); if (!L.length) err.push(`${e.n} 上榜时（第 ${up} 章）缺“${MARKS[d]}”`); else if (L.length > 1 && L[0][3] === 2) err.push(`${e.n} “${MARKS[d]}”上榜前已有依据，不用推测`); }
  } return err;
};
export const lists = () => [R('data/net-index.json'), new Map(R('data/atlas.json').places.map(p => [p.id, p.name])), new Set(R('data/gallery.json').map(g => g.id))];
/** 谁有领袖评分、从哪一章起有六项写得出依据（推测的不算）：人物页先占好那一行的位置，不用等长条目读完 */ export const rated = D => Object.fromEntries(Object.entries(D).flatMap(([k, v]) => { const f = [...Array(20).keys()].flatMap(d => { const c = (v.g ?? []).filter(g => g[0] === d && g[3] !== 2).map(g => g[1]); return c.length ? [Math.min(...c)] : []; }).sort((a, b) => a - b); return f.length >= 6 ? [[k, f[5]]] : []; }));
/** 分成两份：条目、地点 */ export const split = (D, I) => { const id = new Set(I.map(e => e.i)), pick = f => Object.fromEntries(Object.entries(D).filter(([k]) => id.has(k) === f).map(([k, v]) => [k.replace(PLACE, ''), v])); return [pick(true), pick(false)]; };
export const dump = D => '{\n' + Object.entries(D).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n';
if (/net_long\.mjs$/.test(process.argv[1] ?? '')) { const D = read(), L = lists(), err = check(D, ...L), [D1, D2] = split(D, L[0]); if (err.length) { console.log(err.slice(0, 60).join('\n')); console.log('错误', err.length); process.exit(1); } writeFileSync(OUT, dump(D1)); writeFileSync(OUT2, dump(D2)); writeFileSync('data/net-leaders.json', JSON.stringify(rated(D)) + '\n'); const len = x => [x.i, ...x.s.map(s => s[2])].flat().reduce((n, b) => n + (b[0] === 'p' ? b[1].reduce((m, s) => m + s[2].length, 0) : 0), 0), I = new Map([...L[1], ...L[0].map(e => [e.i, e.n])]); console.log('长条目', Object.keys(D1).length, '地点', Object.keys(D2).length, '评过分的领袖', Object.values(D).filter(x => x.g).length, '\n' + Object.entries(D).map(([k, x]) => `${I.get(k)} ${len(x)} 字 ${x.s.length} 节${x.g ? ` 评分 ${new Set(x.g.map(g => g[0])).size} 项` : ''}`).join('；')); }
