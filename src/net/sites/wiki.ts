// 百科：照维基百科的样子。首页有典范条目、大事、你知道吗和分类；每一篇有开头段、右边的信息框、目录、分节正文、每句话的出处、参见和分类。
import { h } from '../../ui/dom.ts';
import { byId, DB, entries, META, ownerOf, PLACES, primary, type Place } from '../../atlas/data.ts';
import { PHONE, SEE } from '../env.ts';
import { spot, spotLL } from '../../atlas/places.ts';
import { REL, inside } from '../../ui/card.ts';
import { ago, link, num, page, pic, rnd, seen, yearOf, type Ctx, type Kid, type Page, type Site } from '../core.ts';
import { catAt, ALL, both, count, get, kindOf, known, KINDS, loaded, nameAt, need, ranking, rated, rich, since, sides, total, score, urlOf, type Entry, type Full, type Kind, told } from '../db.ts';
import { digest, allArts, artUrl, compose, isPlace, kindName, minor, placeName, seekArt, twin, type Art, type Sec, type Sen } from '../article.ts';
import { dated } from '../feed.ts';
import { reading, values } from '../parts.ts';
import { face } from '../fx/people.ts';
import { glide } from '../fx/rail.ts';
import { NEWS } from '../text/news.ts';
import { FACTS, FIRST, STARS, TOPIC_PIC } from '../text/wiki.ts';
import { directory } from './directory.ts';
import { talk } from './feed.ts';

const PIC: Record<string, string> = { zhiyuanhao: 'ship', council_tower: 'council', lx_kangmao: 'kangmao', lx_ideal: 'ideal', lx_yinyi: 'yinyi', lx_duandian: 'duandian', lx_changge: 'changge', lx_ruyue: 'ruyue', lx_hospital: 'hospital', lx_stock: 'stock', lx_airport: 'airport', lx_fusion: 'fusion', lx_intake: 'intake', lx_industry: 'works', lx_mansions: 'mansions', lx_cells: 'cells', lx_cafe: 'cafe', lx_chicken: 'chicken', lx_skull: 'skull', lx_banquet: 'banquet', yunjian_university: 'univ', lixiangcheng: 'skyline', yj_ind1: 'zone', yj_i1_space: 'rocket', yj_i1_robot: 'robots', jushi: 'jushi', shuguang: 'shuguang', qingquan: 'qingquan', v404: 'v404', daliegu: 'rift', ts_city: 'tianshui', yunshangshi: 'yunshang', bugela: 'bugela', vault6: 'ship2', lx_outer_cliff: 'airport' };
const ORDER: [Kind | 'place', string, string][] = [['topic', '概念', '时代、族群、制度和技术'], ['faction', '势力', '国家、企业、兵团和避难所'], ['person', '人物', '玩家、同伴和对手'], ['place', '地点', '城市、行省、设施和遗迹'], ['event', '大事', '战役、会议、灾难和庆典'], ['item', '物品', '武器、装甲、载具和药品'], ['being', '生物', '异种、牲畜和变种人']];
const kindOfArt = (x: Entry | Place) => isPlace(x) ? 'place' : x.k, clsOf = (x: Entry | Place) => isPlace(x) ? kindName(x.kind) : x.c, titleOf = (x: Entry | Place, ch: number) => isPlace(x) ? placeName(x, ch) : nameAt(x, ch), cat = (k: string) => ORDER.find(o => o[0] === k)![1], heat = (x: Entry | Place, ch: number) => isPlace(x) ? x.n : count(x, ch);
const go = (c: Ctx, x: Entry | Place, ...k: Kid[]) => link(c, artUrl(x), ...(k.length ? k : [titleOf(x, c.ch)]));

/** 信息框要用的：坐标、上级地点、和别处的关系、三十公里以内的地方 */
const near = (q: Place, ch: number) => {
  const ll = (id: string) => { const s = META.offEarth.includes(id) ? undefined : spot(id, ch); return s && s.how !== 'parent' ? spotLL(s) : undefined; }, a = ll(q.id), up: Place[] = []; for (let k = q.parent && byId.get(primary(q.parent)), n = 0; k && n < 5; k = k.parent ? byId.get(primary(k.parent)) : undefined, n++) up.unshift(k);
  const rel = new Map<string, string>(); for (const e of entries(q.id)) for (const r of DB.relations) { if (r[4] > ch) continue; const [o, w] = r[0] === e.id ? [r[2], REL[r[1]]?.[1]] : r[2] === e.id ? [r[0], REL[r[1]]?.[0]] : []; if (o && primary(o) !== q.id && !up.some(u => u.id === primary(o))) rel.set(primary(o), (w ?? '') + (r[3] ? '，' + r[3] : '')); }
  const skip = new Set([q.id, ...rel.keys(), ...up.map(u => u.id)]), by = a ? PLACES.flatMap(x => { if (primary(x.id) !== x.id || skip.has(x.id) || x.parent === q.id || minor(x) || !told(x, ch)) return []; const b = ll(x.id); if (!b) return []; const km = Math.hypot((b.lon - a.lon) * 111.32 * Math.cos(a.lat * Math.PI / 180), (b.lat - a.lat) * 111.32); return km < 30 && km > .02 ? [[x, km] as const] : []; }).sort((m, n) => m[1] - n[1]).slice(0, 8) : [];
  return { a, up, rel: [...rel].map(([id, w]) => [byId.get(id)!, w] as const).filter(x => x[0] && told(x[0], ch)).slice(0, 10), by };
};

// ── 文章页
const article = (c: Ctx, x: Entry | Place): Page => {
  const ch = c.ch, e = isPlace(x) ? undefined : x, B = e && need(e.k, c), f: Full | undefined = e && B?.[e.i], A = compose(x, f, ch), refs: number[][] = [], back: HTMLElement[][] = [], used = new Set([A.id]); if (A.q) used.add(A.q.id);
  // 出处：同样的几章只编一个号
  const cite = (s: Sen): Kid[] => { if (!s.ch.length) return s.b ? [h('sup', { class: 'mk0' }, `[${s.b === 1 ? '传闻' : '推测'}]`)] : []; const L = [...s.ch].sort((a, b) => a - b); let i = refs.findIndex(r => r.join() === L.join()); if (i < 0) { i = refs.push(L) - 1; back.push([]); } const a = h('a', { class: 'cite', 'data-tip': refText(L), href: 'javascript:void 0', onclick: (v: Event) => { v.preventDefault(); const r = list.children[i] as HTMLElement; glide(r.closest<HTMLElement>('.view')!, r); flash(r); } }, `[${i + 1}]`); back[i].push(a); return [h('sup', null, a), s.b ? h('sup', { class: 'mk0' }, `[${s.b === 1 ? '传闻' : '推测'}]`) : '']; };
  const text = (s: Sen): Kid[] => [...rich(c, s.t, used), ...cite(s)], flash = (r: HTMLElement) => r.animate([{ background: '#e8efff' }, { background: 'transparent' }], { duration: 1600 });
  const para = (P: Sen[]) => h('p', null, ...P.flatMap(text)), item = (s: Sen) => h('li', null, s.go ? [go(c, s.go), s.t ? (isPlace(s.go) ? '：' : `（${yearText(s)}）：`) : ''] : '', ...text(s));
  const H: [string, HTMLElement, number][] = [], head = (t: string, lv: 2 | 3) => { const q = h(lv === 2 ? 'h2' : 'h3', { class: lv === 2 ? 'wh' : 'wh3' }, t); H.push([t, q, lv]); return q; };
  const draw = (s: Sec, lv: 2 | 3): Kid[] => [head(s.t, lv), ...(s.list ? [h('ul', { class: 'wl' }, ...s.p.map(p => item(p[0])))] : s.p.map(para)), ...s.sub.flatMap(y => draw(y, 3))];
  const lead = leadOf(c, A, text), body = A.secs.flatMap(s => draw(s, 2)), N = A.q && near(A.q, ch);
  // 关系、参见
  const rel = (f?.l ?? []).filter(r => r[1] <= ch && get(r[3]) && known(get(r[3])!, ch)), seenR = new Set<string>(); if (rel.length) body.push(head(e!.k === 'person' ? '有关的人和物' : '有关的条目', 2), h('ul', { class: 'wl two2' }, ...rel.filter(r => !seenR.has(r[3]) && seenR.add(r[3])).sort((a, b) => a[1] - b[1]).slice(0, 40).map(r => h('li', { class: r[2] && r[2] < ch ? 'past' : '' }, go(c, get(r[3])!), r[0] === '相关' ? r[4] ? '：' + r[4].replace(/。$/, '') : '' : `：${r[0]}${r[4] ? '，' + r[4].replace(/。$/, '') : ''}`, ...cite({ t: '', ch: r[2] && r[2] <= ch ? [r[1], r[2]] : [r[1]], b: 0 })))));
  if (N && (N.rel.length || N.by.length)) body.push(head('周边', 2), h('ul', { class: 'wl two2' }, ...N.rel.map(([p, w]) => h('li', null, go(c, twinOr(p, ch)), w ? '：' + w : '')), ...N.by.map(([p, km]) => h('li', null, go(c, twinOr(p, ch)), `：相距 ${km < 1 ? Math.round(km * 100) * 10 + ' 米' : km.toFixed(1) + ' 公里'}`))));
  const near2 = e && e.m ? kindOf(['faction', 'person', 'event', 'item', 'being', 'topic'], ch).filter(o => o !== e && !seenR.has(o.i) && !A.secs.some(s => s.p.some(p => p[0].go === o))).map(o => ({ o, k: both(e, o, ch).length / Math.sqrt(1 + count(o, ch)) })).filter(q => q.k > 1.2).sort((a, b) => b.k - a.k).slice(0, 8).map(q => q.o) : [], news = seen(NEWS, ch).filter(n => A.q && n.place?.[0] === A.q.id || n.title.includes(A.name)).slice(0, 4);
  if (near2.length || news.length) body.push(head('参见', 2), h('ul', { class: 'wl two2' }, ...near2.map(o => h('li', null, go(c, o), `（${KINDS[o.k]}）`)), ...news.map(n => h('li', null, link(c, '致远报/' + n.id, n.title), `（致远报，${ago(n.ch, ch, n.id)}）`))));
  const list = h('ol', { class: 'refs' }, ...refs.map((r, i) => h('li', null, h('button', { title: '回到正文', 'aria-label': '回到正文', onclick: () => { const a = back[i][0]; glide(a.closest<HTMLElement>('.view')!, a); flash(a.closest('p,li') ?? a); } }, '↑'), refText(r)))); if (refs.length) body.push(head('出处', 2), list);
  // 目录：宽的时候在左边跟着走，窄的时候在开头段下面
  const main = H.filter(q => q[2] === 2), toc = (cls: string) => { let n = 0; return h('nav', { class: 'toc ' + cls, 'aria-label': '目录' }, h('b', null, '目录'), ...H.map(([t, q, lv]) => { if (lv === 2) n++; return h('button', { class: 'l' + lv, onclick: () => glide(q.closest<HTMLElement>('.view')!, q) }, lv === 2 ? h('span', { class: 'n' }, String(n)) : '', t); })); }, side = toc('side');
  const same = e ? kindOf(e.k, ch).filter(o => o.c === e.c) : allArts(ch).filter(o => isPlace(o) && o.kind === A.q!.kind), top = [...same].sort((a, b) => heat(b, ch) - heat(a, ch)).slice(0, 36), box = h('div', { class: 'navbox' }, h('b', null, link(c, `百科/分类/${cat(kindOfArt(x))}/${A.cls}`, catAt(A.cls, c.ch))), h('p', null, ...top.flatMap((o, i) => [i ? ' · ' : '', o === x ? h('b', null, titleOf(o, ch)) : go(c, o)]), same.length > top.length ? h('span', { class: 'g' }, ` 等 ${same.length} 篇`) : ''));
  const cats = h('p', { class: 'cats' }, '分类：', link(c, '百科/分类/' + cat(kindOfArt(x)), cat(kindOfArt(x))), ' | ', link(c, `百科/分类/${cat(kindOfArt(x))}/${A.cls}`, catAt(A.cls, c.ch))), v = page(A.name, 'wk', side, h('article', null, tabsOf(c, x, A, ''), h('h1', null, A.name), ibox(c, x, A, f, N), ...lead, main.length > 2 ? toc('inl') : '', e && !B ? reading() : '', ...body, box, cats));
  return { ...v, sect: i => side.querySelectorAll('.l2').forEach((b, k) => b.classList.toggle('on', k === i)) };
};
const twinOr = (p: Place, ch: number) => { const t = twin(p); return t && known(t, ch) ? t : p; }, yearText = (s: Sen) => s.ch.length > 1 ? `第 ${s.ch[0]}–${s.ch[1]} 章` : `第 ${s.ch[0]} 章`, refText = (L: number[]) => (L.length === 2 && L[1] - L[0] > 1 ? `第 ${L[0]}–${L[1]} 章` : `第 ${L.join('、')} 章`) + `，${dated(yearOf(L[0]))}`;
/** 开头段：名字加粗，接一句“是什么” */
const leadOf = (c: Ctx, A: Art, text: (s: Sen) => Kid[]) => { const [a, ...rest] = A.lead, also = A.also.slice(0, 4), nm = h('b', null, A.name), al = also.length ? `（又称${also.join('、')}）` : '', plain = /^(在|把|能|会|只|用|可以|曾|从|被|有|靠|以|和|给|原|起初|最|帮|替|负责|擅长|各|双|楚光|联盟|玩家|军团|两|几|先|为了|向|派|跟|让|没|不|学院在|企业在)/.test(a.t); return [h('p', { class: 'lead' }, nm, al, ...(A.q === undefined || A.e ? A.e?.k === 'event' ? ['发生在', `第 ${A.e.b}${A.e.e && A.e.e !== A.e.b ? '–' + A.e.e : ''} 章`, A.e.s ? `，地点${A.e.s}` : '', '。'] : [plain ? '：' : '是'] : []), ...text(a), ...rest.flatMap(text))]; };
const tabsOf = (c: Ctx, x: Entry | Place, A: Art, on: string) => { const e = isPlace(x) ? undefined : x, T: [string, string][] = [['条目', artUrl(x)], ...(e && e.k !== 'topic' ? [[({ faction: '评分和方面', person: '关系网', item: '用法和模型', being: '用法和模型', event: '经过图' } as Record<string, string>)[e.k], urlOf(e)] as [string, string]] : []), ...(e ? [['讨论', artUrl(x) + '/讨论'] as [string, string]] : [])], cut = !PHONE && A.q && inside(A.q.id); return h('div', { class: 'wtabs' }, ...T.map(([t, u]) => link(c, u, h('span', { class: (on || '条目') === t ? 'on' : '' }, t))), h('span', { class: 'sp' }), A.e?.g && !PHONE ? h('button', { onclick: () => c.world.emit('open', { panel: 'gallery', arg: A.e!.g! }) }, '看三维模型') : '', cut ? h('button', { onclick: () => { c.hide(); c.world.emit('select', A.q!.id); c.world.emit('open', { panel: 'vault', arg: cut }); } }, '查看内部') : '', A.q ? h('button', { onclick: () => c.place(A.q!.id) }, SEE) : ''); };
/** 右边的信息框 */
const ibox = (c: Ctx, x: Entry | Place, A: Art, f: Full | undefined, N?: ReturnType<typeof near>) => {
  const ch = c.ch, e = A.e, q = A.q, im = q && PIC[q.id] || e && TOPIC_PIC[e.i], R: [string, Kid[]][] = [], row = (k: string, ...v: Kid[]) => { if (v.length) R.push([k, v]); }, join = (L: (Entry | Place)[]) => L.flatMap((o, i) => [i ? '、' : '', go(c, o)]);
  row('类别', link(c, `百科/分类/${cat(kindOfArt(x))}/${A.cls}`, catAt(A.cls, c.ch)), e?.s && e.k !== 'event' ? `，${e.s}` : '');
  if (e?.k === 'person') row('所属', ...join(sides(e, ch))); if (e?.k === 'event') { row('时间', `第 ${e.b}${e.e && e.e !== e.b ? '–' + e.e : ''} 章，${dated(yearOf(e.b))}`); if (e.s) row('地点', e.s); for (const s of [1, 2]) { const F = (f?.f ?? []).filter(r => r[0] === s); if (F.length) row(s === 1 ? '一方' : '另一方', ...F.flatMap((r, i) => [i ? h('br') : '', `${r[1]} ${r[3] ? '约 ' : ''}${num(r[2])}${r[4].length ? `（${r[4].map(l => l[0] + num(l[1])).join('，')}）` : ''}`])); } }
  if (f) for (const [k, v] of values(c, f, A.id)) if (!R.some(r => r[0] === k)) row(k, ...v);
  if (e?.k === 'faction' && rated(e)) { const k = ranking(ch, -1, o => o.c !== '历史势力').findIndex(r => r.e === e); row('综合评分', link(c, urlOf(e), total(score(e, ch)).toFixed(0)), k >= 0 ? `，第 ${k + 1} 名` : ''); }
  if (N?.up.length) row('所在', ...join(N.up.map(p => twinOr(p, ch)))); if (q) { const o = ownerOf(q.id, ch), w = o ? get(o) : undefined; if (w && w !== e && known(w, ch)) row('归属', go(c, w)); } if (N?.a) row('坐标', `北纬 ${N.a.lat.toFixed(2)}，东经 ${N.a.lon.toFixed(2)}`);
  const b = e ? since(e) : Math.max(1, q!.ch[0]), n = e ? count(e, ch) : q!.n; if (e?.k !== 'event') row('首次出现', `第 ${b} 章`); if (n > 1) row('提到的章数', num(n)); if (e?.e !== undefined && e.e < ch && e.k !== 'event') row('结束', `第 ${e.e} 章`);
  return h('aside', { class: 'ibox' }, h('b', { class: 'hd' }, A.name), im ? pic(im, '', '4/3') : e?.k === 'person' ? h('div', { class: 'fc' }, face(e, ch, 128)) : '', h('dl', null, ...R.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, ...v)])));
};

// ── 讨论、分类、首页
const chat = (c: Ctx, e: Entry): Page => { const A = compose(e, loaded(e.k)?.[e.i], c.ch); return page(A.name + '：讨论', 'wk one', h('article', null, tabsOf(c, e, A, '讨论'), h('h1', null, A.name), h('p', { class: 'g' }, '头条里谈到它的话题。没有列出来，就是还没有人谈。'), talk(c, e.i))); };
const LET = [...'ABCDEFGHJKLMNOPQRSTWXYZ'], pyOf = (() => { const z = new Intl.Collator('zh-CN-u-co-pinyin'), H = [...'阿八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥仨他屲夕丫帀']; return (s: string) => { const a = s.replace(/^[“”"《]+/, '')[0] ?? ''; if (/[a-z]/i.test(a)) return a.toUpperCase(); if (!/[\u4e00-\u9fff]/.test(a)) return '0–9'; let i = H.length - 1; while (i > 0 && z.compare(a, H[i]) < 0) i--; return LET[i]; }; })();
/** 按拼音首字母分组、竖着排几栏，和维基百科的分类页一样 */
const columns = (c: Ctx, L: (Entry | Place)[]) => { const G = new Map<string, (Entry | Place)[]>(), z = new Intl.Collator('zh-CN-u-co-pinyin'); for (const x of L) { const k = pyOf(titleOf(x, c.ch)); G.set(k, [...G.get(k) ?? [], x]); } return h('div', { class: 'cols' }, ...[...G].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => h('div', null, h('h3', null, k), h('ul', null, ...v.sort((a, b) => z.compare(titleOf(a, c.ch), titleOf(b, c.ch))).map(x => h('li', null, go(c, x))))))); };
const group = (c: Ctx, p: string[]): Page => {
  const L = allArts(c.ch), k = ORDER.find(o => o[1] === p[0]); if (!k) return page('分类', 'wk one', h('article', null, crumbs(c), h('h1', null, '全部分类'), ...ORDER.flatMap(([id, n, d]) => { const M = L.filter(x => kindOfArt(x) === id), C = tally(M); return M.length ? [h('h2', { class: 'wh' }, link(c, '百科/分类/' + n, n), h('small', { class: 'g' }, `　${M.length} 篇，${d}`)), h('p', { class: 'tags' }, ...C.map(([t, q]) => link(c, `百科/分类/${n}/${t}`, h('span', { class: 'nm' }, catAt(t, c.ch)), h('small', null, String(q)))))] : []; })));
  const M = L.filter(x => kindOfArt(x) === k[0]), one = p[1] ? M.filter(x => clsOf(x) === p[1]) : M; if (!one.length) throw Error('没有这个分类'); const C = tally(M);
  return page(catAt(p[1] ?? k[1], c.ch), 'wk one', h('article', null, crumbs(c, k[1], p[1]), h('h1', null, '分类：' + catAt(p[1] ?? k[1], c.ch)), h('p', { class: 'g' }, `${one.length} 篇，按拼音排。`), !p[1] && C.length > 1 ? h('p', { class: 'tags' }, ...C.map(([t, q]) => link(c, `百科/分类/${k[1]}/${t}`, h('span', { class: 'nm' }, catAt(t, c.ch)), h('small', null, String(q))))) : '', columns(c, one)));
};
const tally = (L: (Entry | Place)[]) => { const m = new Map<string, number>(); for (const x of L) m.set(clsOf(x), (m.get(clsOf(x)) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
const crumbs = (c: Ctx, a?: string, b?: string) => h('div', { class: 'g s', style: 'margin-bottom:8px' }, link(c, '百科', '百科'), ' / ', a ? link(c, '百科/分类', '分类') : '分类', ...(a && b ? [' / ', link(c, '百科/分类/' + a, a)] : []));

const front = (c: Ctx): Page => {
  const ch = c.ch, L = allArts(ch), S = STARS.flatMap(([id, p]) => { const x = seekArt(id, ch); return x ? [[x, p] as const] : []; }), day = Math.floor(ch / 7), [x, im] = S[day % S.length], e = isPlace(x) ? undefined : x, B = e && need(e.k, c), A = compose(x, e && B?.[e.i], ch), used = new Set([A.id]), first = digest(A);
  const inp = h('input', { type: 'text', placeholder: '搜索条目', 'aria-label': '搜索条目', spellcheck: false }), ev = kindOf('event', ch).filter(o => !o.i.startsWith('e_p_')).sort((a, b) => since(b) - since(a)).slice(0, 6), old = kindOf('event', ch).filter(o => o.i.startsWith('e_p_')), F = FACTS.filter(f => f[0] <= ch), pickF = F.map((f, i) => ({ f, k: rnd('知' + day + i) })).sort((a, b) => a.k - b.k).slice(0, 6).map(q => q.f);
  /** 题目里用【】括起来的是答案所在的条目 */ const ask = (s: string) => { const m = /^(.*)【([^|】]+)(?:\|([^】]+))?】(.*)$/.exec(s)!, y = seekArt(m[2], ch); return h('li', null, m[1], y ? go(c, y, m[3] ?? m[2]) : m[3] ?? m[2], m[4]); };
  const count2 = (k: string) => L.filter(o => kindOfArt(o) === k).length, any = () => { const o = L[Math.floor(Math.random() * L.length)]; c.go(artUrl(o)); };
  return page('百科', 'wk one front', h('article', null,
    h('header', null, h('div', null, h('h1', null, '端点百科'), h('p', null, '关于这个世界的一切，都在这里。到第 ', h('span', { class: 'n' }, String(ch)), ' 章为止，共 ', link(c, '百科/目录', h('span', { class: 'n' }, num(L.length)), ' 篇条目'), '。')), h('form', { class: 'find', onsubmit: (v: Event) => { v.preventDefault(); const s = inp.value.trim(), y = s && seekArt(s, ch); if (s) c.go(y ? artUrl(y) : '搜索/' + s.replace(/\//g, ' ')); } }, inp, h('button', { type: 'submit' }, '查找'))),
    h('nav', { class: 'ports' }, ...ORDER.filter(([k]) => count2(k)).map(([k, t]) => link(c, '百科/分类/' + t, h('b', null, t), h('small', { class: 'n' }, String(count2(k))))), h('button', { onclick: any }, '随机条目')),
    h('div', { class: 'half' },
      h('section', null, h('h2', { class: 'wh' }, '典范条目'), im || !isPlace(x) && TOPIC_PIC[x.i] ? h('div', { class: 'fp' }, pic(im || TOPIC_PIC[(x as Entry).i], '', '4/3')) : '', h('p', null, h('b', null, go(c, x)), A.also.length ? `（又称${A.also[0]}）` : '', '：', ...first.flatMap(s => rich(c, s.t, used)), '…… ', link(c, artUrl(x), '（全文）')), h('p', { class: 'g s' }, '其他典范条目：', ...[1, 2, 3].filter(i => i < S.length).flatMap((i, k) => [k ? ' · ' : '', go(c, S[(day + i) % S.length][0])])),
        h('h2', { class: 'wh' }, '你知道吗'), h('ul', { class: 'wl' }, ...pickF.map(f => ask(f[1])))),
      h('section', null, h('h2', { class: 'wh' }, '新闻动态'), h('ul', { class: 'wl' }, ...ev.map(o => h('li', null, go(c, o), '：', o.d))), h('p', { class: 'g s' }, link(c, '编年', '全部大事')), old.length ? [h('h2', { class: 'wh' }, '历史上'), h('ul', { class: 'wl' }, ...old.slice(day % Math.max(1, old.length - 3)).slice(0, 4).map(o => h('li', null, go(c, o), '：', o.d)))] : '')),
    h('h2', { class: 'wh' }, '从这些条目读起'), ...ORDER.flatMap(([k, t]) => { const f = (FIRST[k] ?? []).map(n => seekArt(n, ch)).filter(o => !!o), M = [...new Set([...f, ...L.filter(o => kindOfArt(o) === k).sort((a, b) => heat(b, ch) - heat(a, ch))])].slice(0, 9); return M.length ? [h('div', { class: 'starts' }, h('b', null, link(c, '百科/分类/' + t, t)), h('p', null, ...M.flatMap((o, i) => [i ? ' · ' : '', go(c, o)])))] : []; })));
};
export const wiki: Site = { id: 'wiki', name: '百科', alias: ['百科全书', '词条', '端点百科', '维基百科', '维基'], desc: '这个世界的百科全书：每一个人、每一处地方、每一件事', group: '资讯', page: (p, c) => {
  if (!p[0]) return front(c); if (p[0] === '目录') return directory(c); if (p[0] === '分类' || p[0] === '类') return group(c, p[0] === '类' && !ORDER.some(o => o[1] === p[1]) ? [] : p.slice(1)); const x = p[0] === '物' ? ALL.find(e => e.g === p[1] && known(e, c.ch)) : seekArt(p[0], c.ch); if (!x) throw Error('没有这个条目'); return p[1] === '讨论' && !isPlace(x) ? chat(c, x) : article(c, x);
} };
