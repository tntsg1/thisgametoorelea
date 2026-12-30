// 总目录：所有条目和地点按拼音首字母排在一张表里。
import { h } from '../../ui/dom.ts';
import { link, page, type Ctx, type Page } from '../core.ts';
import { crest } from '../crest.ts';
import { type Entry, ALL, aliasAt, initials, known, nameAt, since, urlOf, wrote, placeNm, placeAl, flat } from '../db.ts';
import { KIND as PK, PLACES, primary } from '../../atlas/data.ts';
import { crumb, opts, VList } from '../parts.ts';

interface Row { n: string; p: string; t: string; s: string; url: string; ch: number; al: string; e?: Entry }
const S = { k: '', q: '', l: '' }, zh = new Intl.Collator('zh-CN-u-co-pinyin');
/** 数字和符号开头的排在最后；引号不参加排序 */ const key = (r: Row) => /[a-z]/.test(r.p[0] ?? '') ? r.p[0] : '~', bare = (s: string) => s.replace(/[“”《》]/g, '');
const KIND: Record<string, string> = { faction: '势力', person: '人物', event: '大事', item: '物品', being: '生物' };
export const directory = (c: Ctx): Page => {
  const R: Row[] = [...ALL.filter(e => known(e, c.ch)).map((e): Row => ({ n: nameAt(e, c.ch), p: e.p, t: KIND[e.k], s: e.c, url: urlOf(e), ch: since(e), al: aliasAt(e, c.ch).join(' '), e })), ...PLACES.filter(p => primary(p.id) === p.id && wrote(p, c.ch)).map(p => ({ n: placeNm(p, c.ch), p: initials(placeNm(p, c.ch)), t: '地点', s: PK[p.kind] ?? '地标', url: '百科/' + p.id, ch: Math.max(1, p.ch[0]), al: placeAl(p, c.ch).join(' ') }))].sort((a, b) => key(a).localeCompare(key(b)) || zh.compare(bare(a.n), bare(b.n)));
  const head = (r: Row) => /[a-z]/.test(r.p[0] ?? '') ? r.p[0].toUpperCase() : '#', n = h('span'), V = new VList<Row>(44, 330, r => h('div', { class: 'dr' }, link(c, r.url, h('b', null, crest(r.e, c.ch), r.n), h('span', null, `${r.t}　${r.s}`))));
  const letters = h('div', { class: 'az' }); let L: Row[] = [];
  const fill = () => { const q = flat(S.q), base = R.filter(r => (!S.k || r.t === S.k) && (!q || flat(r.n).includes(q) || flat(r.al).includes(q) || /^[a-z0-9]+$/.test(q) && r.p.includes(q))), has = new Map<string, number>(); for (const r of base) has.set(head(r), (has.get(head(r)) ?? 0) + 1); if (S.l && !has.has(S.l)) S.l = ''; L = S.l ? base.filter(r => head(r) === S.l) : base; V.set(L); n.textContent = `${L.length} 条`; letters.replaceChildren(...['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'].filter(x => !x || has.has(x)).map(x => h('button', { type: 'button', class: x === S.l ? 'on' : '', 'aria-pressed': String(x === S.l), onclick: () => { S.l = x; fill(); } }, x || '全部'))); };
  const inp = h('input', { type: 'text', value: S.q, placeholder: '名称、别名或拼音首字母', 'aria-label': '查找', spellcheck: false }); inp.addEventListener('input', () => { S.q = inp.value.trim(); fill(); }); fill();
  const kinds = ['势力', '人物', '大事', '物品', '生物', '地点'].map(t => [t, `${t} ${R.filter(r => r.t === t).length}`] as [string, string]);
  return { ...page('总目录', 'dir', crumb(c, ['百科', '百科']), h('div', { class: 'top2' }, h('h1', null, '总目录'), h('p', { class: 'g' }, `到这一章为止的 ${R.length} 个条目和地点，按拼音排。`)), opts([['', `全部 ${R.length}`], ...kinds], S.k, v => { S.k = v; fill(); }), letters, h('div', { class: 'tools' }, h('form', { class: 'find', onsubmit: (e: Event) => { e.preventDefault(); if (L[0]) c.go(L[0].url); } }, inp), h('span', { class: 'g s' }, n)), V.el), frame: () => V.frame() };
};
