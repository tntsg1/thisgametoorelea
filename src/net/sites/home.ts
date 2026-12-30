// 首页和搜索
import { h, icon } from '../../ui/dom.ts';
import { PLACES, primary } from '../../atlas/data.ts';
import { ago, big, btn, ep, link, me, page, pic, seen, type Ctx, type Site } from '../core.ts';
import { NEWS } from '../text/news.ts';
import { THREADS } from '../text/forum.ts';
import { SITES } from './index.ts';
import { globe } from './globe.ts';
import { at, dated, feed, load, says, shown } from '../feed.ts';
import { hots } from '../hot.ts';
import { crest } from '../crest.ts';
import { type Entry, briefAt, SITE, deeds, kindOf, since, lookup, nameAt, urlOf, wrote, placeNm, placeAl, flat, airy } from '../db.ts';
import { twin } from '../article.ts';
import { calm, flow, IO } from '../fx/motion.ts';

const search = (c: Ctx, v = '', small = false, on?: (v: string) => void) => { const i = h('input', { type: 'text', value: v, placeholder: '人物、势力、物品、大事或地点', 'aria-label': '搜索端点云', spellcheck: false }); i.addEventListener('input', () => on?.(i.value.trim())); return h('form', { class: 'find', style: small ? 'margin-top:0' : '', onsubmit: (e: Event) => { e.preventDefault(); if (i.value.trim()) c.go('搜索/' + i.value.trim().replace(/\//g, ' ')); } }, i, h('button', { type: 'submit' }, '搜索')); };

/** 首页下半部：这一章前后的热榜、大事和新闻。时间线一动就换，还在榜上的滑到新名次 */
const now = (c0: Ctx) => {
  const hot = h('div', { class: 'hl' }), big1 = h('div'), paper = h('div'), when = h('span'), el = h('div', null, h('div', { class: 'now2' }, h('section', null, ep('热榜', when), hot), h('section', null, ep('刚发生的大事', link(c0, '编年', '全部')), big1)), ep('致远报', link(c0, '致远报', '全部新闻')), paper), W = new Map<string, number>(); let lead = '', cur = c0.ch; const quiet: Ctx = { ...c0, fresh: undefined };
  const draw = (ch: number) => {
    cur = ch; const c = { ...c0, ch }, H = hots(ch, feed(quiet)).slice(0, 8), top = H[0]?.k ?? 1; when.textContent = `第 ${ch} 章`;
    flow(hot, H.map((x, i) => { const w = Math.max(.03, Math.pow(x.k / top, .6)) * 100, old = W.get(x.url) ?? 0, bar = h('i', { style: `width:${w.toFixed(1)}%` }), r = h('div', { class: 'draw' }, h('span', { class: 'n' }, String(i + 1)), link(c, x.url, x.title), h('small', { class: 'n' }, big(x.k)), bar); r.dataset.k = x.url; if (hot.isConnected && !calm()) bar.animate([{ width: old + '%' }, { width: w + '%' }], { duration: 420, easing: IO }); W.set(x.url, w); return r; }));
    const E = kindOf('event', ch).filter(e => e.i.slice(0, 4) !== 'e_p_').sort((a, b) => since(b) - since(a)).slice(0, 5); flow(big1, E.length ? E.map(e => { const r = h('div', { class: 'ev' }, h('span', { class: 'n' }, since(e) + ' 章'), h('p', null, link(c, urlOf(e), nameAt(e, ch)), h('small', null, e.d))); r.dataset.k = e.i; return r; }) : [h('p', { class: 'g', 'data-k': 'none' }, '这时候还没有大事结束。把时间线往后拖。')]);
    const N = seen(NEWS, ch), L = N.find(n => n.pic) ?? N[0], key = N.slice(0, 5).map(n => n.id).join(); if (key === lead && paper.firstChild) return; lead = key; const box = L ? h('div', { class: 'two' }, link(c, '致远报/' + L.id, L.pic ? pic(L.pic, '', '16/8.2') : '', h('h3', { style: 'font-size:20px;margin:14px 0 4px;line-height:1.5' }, L.title), h('p', { class: 'g' }, L.sum)), h('div', null, ...N.filter(n => n !== L).slice(0, 4).map(n => link(c, '致远报/' + n.id, h('div', { class: 'li' }, h('b', null, n.title), h('div', { class: 'meta' }, h('span', null, n.sec), h('span', null, ago(n.ch, ch, n.id)))))))) : h('p', { class: 'g' }, '这时候还没有新闻。'); paper.replaceChildren(box); if (paper.isConnected && !calm()) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
  };
  draw(c0.ch); if (!feed(quiet)) void load(c0).then(() => { if (el.isConnected) draw(cur); }); return { el, draw };
};

export const home: Site = { id: 'home', name: '首页', alias: ['端点云', '主页', 'home'], desc: '整个地球，和这一章前后发生的事', group: '资讯', page: (_, c) => {
  let slow = 0, want = c.ch, shownAt = c.ch; const N = now(c), G = globe(c, on => search(c, '', false, on), ch => { want = ch; }), p = page('首页', 'home', G.ask, G.hero, G.bar, N.el);
  return { ...p, leave: G.leave, time: G.time, frame: dt => { G.frame(dt); /* 拖得快时下半部每 0.16 秒换一次，够看清是谁在动 */ slow -= dt; if (want !== shownAt && slow <= 0) { slow = .16; shownAt = want; N.draw(want); } } };
} };

export const find: Site = { id: 'search', name: '搜索', desc: '搜索全部站点', group: '资讯', page: (q, c) => {
  const v = (q[0] ?? '').trim(), ks = v.split(/\s+/).filter(Boolean), hit = (s: string) => ks.length > 0 && ks.every(k => s.toLowerCase().includes(k.toLowerCase()) || /\d/.test(k) && flat(s).includes(flat(k))), R: { url: string; from: string; title: string; text: string; k: number; e?: Entry }[] = [];
  const cut = (s: string) => { const i = Math.max(0, s.toLowerCase().indexOf(ks[0]?.toLowerCase() ?? '') - 26); return (i ? '…' : '') + s.slice(i, i + 96).replace(/\n+/g, ' ') + '…'; };
  for (const s of SITES) if ((s.from ?? 0) <= c.ch && s.id !== 'search' && hit(s.name + s.desc + (s.alias ?? []).join())) R.push({ url: s.name, from: '站点', title: s.name, text: s.desc, k: 9 });
  for (const n of seen(NEWS, c.ch)) { const all = n.title + n.sum + n.body.join(''); if (hit(all)) R.push({ url: '致远报/' + n.id, from: '致远报', title: n.title, text: hit(n.body.join('')) ? cut(n.body.join('')) : n.sum, k: hit(n.title) ? 6 : 3 }); }
  for (const t of seen(THREADS, c.ch)) { const all = t.title + t.text + t.floors.map(f => f[0] + f[1]).join(''); if (hit(all)) R.push({ url: '广场/' + t.id, from: '广场', title: t.title, text: cut(t.text + ' ' + t.floors.map(f => f[1]).join(' ')), k: hit(t.title) ? 5 : 2 }); }
  const F = v ? feed(c) : undefined; if (F) for (const t of shown(F, c.ch)) { const f = says(t, c.ch).map(x => x.s), one = f.find(s => hit(s[0] + '：' + s[1])); if (hit(t.n) || hit(t.x.join('') + t.u) || one) R.push({ url: '头条/' + t.i, from: '头条　' + dated(at(t)), title: t.n, text: hit(t.n) || !one ? cut(t.x.join(' ')) : `${one[0]}：${one[1]}`, k: hit(t.n) ? 5.5 : hit(t.x.join('') + t.u) ? 2.5 : 1.5 }); }
  if (F?.u.has(v)) R.push({ url: '头条/人/' + v, from: '头条', title: v, text: F.u.get(v)![2] || '网民', k: 12 });
  // 打的是简称或别名时，全称也找一遍；正好是一个势力、人物或物品时，把有关的大事也列出来
  const L = v ? lookup(v, c.ch, 40) : [], same = L.filter(x => x.k >= 25).map(x => x.e).slice(0, 2), got = new Set(L.map(x => x.e.i)); for (const e of same) { for (const x of lookup(nameAt(e, c.ch), c.ch, 20)) if (!got.has(x.e.i)) { got.add(x.e.i); L.push({ e: x.e, k: 6 }); } for (const x of deeds(e.i, c.ch)) if (!got.has(x.i)) { got.add(x.i); L.push({ e: x, k: 5 }); } }
  if (c.ch >= 448 && v && (/分裂|分家|委员会|战建委|重建/.test(v) || same.some(e => ['pwrc', 'legion', 'corp', 'academy', 'rift'].includes(e.i)))) R.push({ url: '势力/委员会的分裂', from: '专题', title: '委员会的分裂', text: '军团、企业、学院和大裂谷怎样从一个委员会里分出来，彼此的仇从哪里来。', k: 12 });
  for (const x of L) R.push({ url: urlOf(x.e), from: SITE[x.e.k], title: nameAt(x.e, c.ch), text: briefAt(x.e, c.ch), k: x.k > 11 ? 10 + x.k : x.k > 8 ? 7 : x.k, e: x.e });
  for (const p of PLACES) if (primary(p.id) === p.id && wrote(p, c.ch) && !got.has(twin(p)?.i ?? '') /* 和势力同一篇的不再列一次 */ && hit(placeNm(p, c.ch) + placeAl(p, c.ch).join())) R.push({ url: '百科/' + p.id, from: '百科', title: placeNm(p, c.ch), text: airy(p.facts.filter(f => f[2] <= c.ch).slice(0, 2).map(f => f[1].replace(/。$/, '')).join('；')), k: flat(p.name) === flat(v) ? 8 : 4 });
  R.sort((a, b) => b.k - a.k);
  return page(v ? '搜索：' + v : '搜索', '', search(c, v, true), h('p', { class: 'g s', style: 'margin:14px 0 8px' }, R.length ? `找到 ${R.length} 条` : '没有找到。换个短一点的词试试。'), ...R.slice(0, 50).map(r => link(c, r.url, h('div', { class: 'li' }, h('b', null, crest(r.e, c.ch, 24), r.title), h('p', null, r.text), h('div', { class: 'meta' }, r.from, '端点://' + r.url)))), R.length ? '' : h('div', { class: 'row', style: 'margin-top:20px' }, ...['基修', '致远号', '大逃杀', '仿生人', '曙光城'].map(k => btn(k, () => c.go('搜索/' + k)))));
} };
void icon; void me;
