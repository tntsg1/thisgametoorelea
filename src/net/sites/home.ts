// 首页和搜索
import { h, icon } from '../../ui/dom.ts';
import { PLACES, existsAt, primary } from '../../atlas/data.ts';
import { ago, big, btn, ep, link, me, num, page, pic, rnd, seen, type Ctx, type Site } from '../core.ts';
import { NEWS } from '../text/news.ts';
import { THREADS } from '../text/forum.ts';
import { quote, SYMS } from '../market.ts';
import { SITES } from './index.ts';
import { HOME } from '../fx/city.ts';
import { roll } from '../fx/motion.ts';
import { SITE, kindOf, lookup, nameAt, urlOf, type Kind } from '../db.ts';

/** 热度：发生得越近、本身越热，线越长 */
export const hots = (ch: number) => [...THREADS.map(t => ({ url: '广场/' + t.id, title: t.title, ch: t.ch, k: t.heat })), ...NEWS.map(n => ({ url: '致远报/' + n.id, title: n.title, ch: n.ch, k: 30000 + rnd(n.id) * 60000 }))].filter(x => x.ch <= ch).map(x => ({ ...x, k: x.k * Math.exp(-(ch - x.ch) / 26) })).sort((a, b) => b.k - a.k);
const WX: Record<string, string> = { clear: '晴', cloudy: '阴', rain: '雨', snow: '雪', fog: '雾' };
const clock = (c: Ctx) => { /* 理想城比清泉市早一小时 */ const t = (c.world.hour + (123.3 - 109.6) / 15) % 24; return String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor(t % 1 * 60)).padStart(2, '0'); };
const search = (c: Ctx, v = '', small = false) => { const i = h('input', { type: 'text', value: v, placeholder: '物品、势力、地点，或拼音首字母', 'aria-label': '搜索端点云', spellcheck: false }); i.addEventListener('input', () => c.city()?.type(i.value.trim())); return h('form', { class: 'find', style: small ? 'margin-top:0' : '', onsubmit: (e: Event) => { e.preventDefault(); if (i.value.trim()) c.go('搜索/' + i.value.trim().replace(/\//g, ' ')); } }, i, h('button', { type: 'submit' }, '搜索')); };

/** 几大类资料的入口：条数是当前这一章已经知道的 */
const gates = (c: Ctx) => h('div', { class: 'gates' }, ...([['物品', '图鉴', '武器、装甲、载具、药品和货币', 'item'], ['生物', '图鉴/类/生物', '异种、牲畜和变种人', 'being'], ['势力', '势力', '来历、六项评分和排名', 'faction'], ['人物', '人物', '档案、经历和关系', 'person'], ['事件', '编年', '按章节排的大事', 'event']] as [string, string, string, Kind][]).map(([n, u, d, k]) => ({ n, u, d, q: kindOf(k, c.ch).length })).filter(g => g.q).concat({ n: '地点', u: '百科', d: '城市、避难所和遗迹', q: PLACES.filter(p => primary(p.id) === p.id && existsAt(p, c.ch)).length }).map(g => link(c, g.u, h('b', null, g.n), h('span', { class: 'n' }, String(g.q)), h('span', null, g.d))));

export const home: Site = { id: 'home', name: '首页', alias: ['端点云', '主页', 'home'], desc: '热榜、新闻和全部站点', group: '资讯', page: (_, c) => {
  const H = hots(c.ch).slice(0, 10), top = H[0]?.k ?? 1, N = seen(NEWS, c.ch), t = h('span'), w = h('small', null, ''), hero = h('div', { class: 'hero city' }, h('div', { class: 'htop' }, h('h1', null, '端点云'), h('div', { class: 'n' }, t, w)));
  const sky = () => { roll(t, clock(c)); w.textContent = `理想城 ${WX[c.world.weatherNow] ?? ''}，云底 ${180 + Math.round(rnd('云' + Math.floor(c.ch)) * 60)} 层`; }; sky();
  const quotes = SYMS.filter(s => s.from <= c.ch).slice(0, 5).map(s => { const q = quote(s.id, c.ch, 0); return link(c, '交易所/' + s.id, h('div', { class: 'li', style: 'display:flex;gap:14px;align-items:baseline' }, h('span', null, s.name), h('span', { class: 'n sp' }, num(q.price, 2)), h('span', { class: 'n ' + (q.pct >= 0 ? 'up' : 'dn'), style: 'width:74px;text-align:right' }, Math.abs(q.pct).toFixed(2) + '%'))); });
  const lead = N.find(n => n.pic) ?? N[0], on = 31_800_000 + Math.round(rnd(Math.floor(c.ch)) * 9e6);
  const p = page('首页', 'home', hero, search(c), gates(c),
    ep('热榜', h('span', null, `在线 ${big(on)} 人`)), h('ul', { class: 'hot' }, ...H.map((x, i) => h('li', null, h('span', { class: 'n' }, String(i + 1)), h('div', { class: 'ln' }, h('i', { style: `--w:${Math.max(.03, Math.pow(x.k / top, .55) * .72).toFixed(3)};animation-delay:${i * 28}ms` }), link(c, x.url, x.title), h('small', null, big(x.k)))))),
    h('div', { class: 'two' }, h('div', null, ep('致远报', link(c, '致远报', '全部新闻')), lead ? link(c, '致远报/' + lead.id, pic(lead.pic!, '', '16/8.2'), h('h3', { style: 'font-size:21px;margin:14px 0 4px;line-height:1.5' }, lead.title), h('p', { class: 'g' }, lead.sum)) : h('p', { class: 'g' }, '还没有新闻。'), h('div', { style: 'margin-top:20px' }, ...N.filter(n => n !== lead).slice(0, 4).map(n => link(c, '致远报/' + n.id, h('div', { class: 'li' }, h('b', null, n.title), h('div', { class: 'meta' }, n.sec, ago(n.ch, c.ch, n.id))))))),
      h('div', null, ep('行情', link(c, '交易所', '交易所')), ...quotes, ep('正在直播', link(c, '实况', '全部机位')), link(c, '实况', pic('ship', '致远号，东侧 09 号机位', '16/9')))),
    ...(['资讯', '社区', '娱乐', '生活', '公共', '企业'] as const).flatMap(g => { const L = SITES.filter(s => s.group === g && s.id !== 'home' && s.id !== 'search' && (s.from ?? 0) <= c.ch); return L.length ? [ep(g), h('div', { class: 'dirs' }, ...L.map(s => link(c, s.name, h('b', null, s.name), h('span', null, s.desc))))] : []; }),
    h('p', { class: 'g s', style: 'margin-top:60px' }, '端点集团提供网络服务。端点云的计算核心来自致远号殖民舰。', link(c, '端点集团', h('span', { class: 'in' }, '关于端点集团'))));
  return { ...p, tick: sky, scene: [hero, HOME] };
} };

export const find: Site = { id: 'search', name: '搜索', desc: '搜索全部站点', group: '资讯', page: (q, c) => {
  const v = (q[0] ?? '').trim(), ks = v.split(/\s+/).filter(Boolean), hit = (s: string) => ks.length > 0 && ks.every(k => s.toLowerCase().includes(k.toLowerCase())), R: { url: string; from: string; title: string; text: string; k: number }[] = [];
  const cut = (s: string) => { const i = Math.max(0, s.toLowerCase().indexOf(ks[0]?.toLowerCase() ?? '') - 26); return (i ? '…' : '') + s.slice(i, i + 96).replace(/\n+/g, ' ') + '…'; };
  for (const s of SITES) if ((s.from ?? 0) <= c.ch && s.id !== 'search' && hit(s.name + s.desc + (s.alias ?? []).join())) R.push({ url: s.name, from: '站点', title: s.name, text: s.desc, k: 9 });
  for (const n of seen(NEWS, c.ch)) { const all = n.title + n.sum + n.body.join(''); if (hit(all)) R.push({ url: '致远报/' + n.id, from: '致远报', title: n.title, text: hit(n.body.join('')) ? cut(n.body.join('')) : n.sum, k: hit(n.title) ? 6 : 3 }); }
  for (const t of seen(THREADS, c.ch)) { const all = t.title + t.text + t.floors.map(f => f[0] + f[1]).join(''); if (hit(all)) R.push({ url: '广场/' + t.id, from: '广场', title: t.title, text: cut(t.text + ' ' + t.floors.map(f => f[1]).join(' ')), k: hit(t.title) ? 5 : 2 }); }
  for (const p of PLACES) if (primary(p.id) === p.id && existsAt(p, c.ch) && hit(p.name + (p.alias ?? []).join())) R.push({ url: '百科/' + p.id, from: '百科', title: p.name, text: p.facts.filter(f => f[2] <= c.ch).slice(0, 2).map(f => f[1].replace(/。$/, '')).join('；'), k: p.name === v ? 8 : 4 });
  for (const x of v ? lookup(v, c.ch, 40) : []) R.push({ url: urlOf(x.e), from: SITE[x.e.k], title: nameAt(x.e, c.ch), text: x.e.d, k: x.k > 11 ? 10 + x.k : x.k > 8 ? 7 : x.k });
  R.sort((a, b) => b.k - a.k);
  return page(v ? '搜索：' + v : '搜索', '', search(c, v, true), h('p', { class: 'g s', style: 'margin:14px 0 8px' }, R.length ? `找到 ${R.length} 条` : '没有找到。换个短一点的词试试。'), ...R.slice(0, 50).map(r => link(c, r.url, h('div', { class: 'li' }, h('b', null, r.title), h('p', null, r.text), h('div', { class: 'meta' }, r.from, '端点://' + r.url)))), R.length ? '' : h('div', { class: 'row', style: 'margin-top:20px' }, ...['基修', '致远号', '大逃杀', '仿生人', '曙光城'].map(k => btn(k, () => c.go('搜索/' + k)))));
} };
void icon; void me;
