// 个人主页：访客证、账户、看过多少、收藏、去过的地方、订单和帖子。
import { tap } from '../env.ts';
import { h } from '../../ui/dom.ts';
import { btn, ep, link, me, num, page, rnd, save, type Ctx, type Page, type Site } from '../core.ts';
import { crest, named } from '../crest.ts';
import { briefAt, kindOf, nameAt, SITE, urlOf, type Entry, type Kind, wrote } from '../db.ts';
import { PLACES, primary } from '../../atlas/data.ts';
import { isRead, placeName, recent, toggle } from '../mine.ts';
import { Ring } from '../fx/ring.ts';
import { bar, card } from './civic.ts';
import { real } from '../plaza.ts';
import { facePage, hush, said, seat } from './plaza.ts';

const ago = (t: number) => { const m = (Date.now() - t) / 6e4; return m < 1 ? '刚才' : m < 60 ? `${Math.floor(m)} 分钟前` : m < 1440 ? `${Math.floor(m / 60)} 小时前` : `${Math.floor(m / 1440)} 天前`; };
const KIND: [string, Kind][] = [['势力', 'faction'], ['人物', 'person'], ['大事', 'event'], ['物品', 'item'], ['生物', 'being']];
export const mine = (c: Ctx): Page => {
  const K = card(), G = KIND.map(([t, k]) => [t, kindOf(k, c.ch)] as [string, Entry[]]), ring = new Ring(G, c.ch, e => c.go(urlOf(e))), P = PLACES.filter(p => primary(p.id) === p.id && wrote(p, c.ch)), W = Object.entries(me.went ?? {}).sort((a, b) => b[1] - a[1]), seenP = P.filter(p => me.went?.[p.id] || me.read?.['@' + p.id]).length, F = Object.entries(me.fav ?? {}), R = recent(c.ch), now = Date.now();
  /* 没看过的里面，每天挑几条出场多的 */ const day = Math.floor(now / 864e5), next = G.flatMap(([, L]) => L.filter(e => !isRead(e)).sort((a, b) => rnd(b.i + day) - rnd(a.i + day)).slice(0, 2)).slice(0, 9), hold = Object.values(me.hold).filter(n => n > 0).length;
  const [sayings, again] = real() ? said(c) : [];
  const rate = [...G.map(([t, L]) => [t, L.filter(isRead).length, L.length] as const), ['地点', seenP, P.length] as const];
  return { ...page('我的主页', 'mine', h('div', { class: 'top2' }, h('h1', null, me.card ? me.name : '我的主页'), h('p', { class: 'g' }, tap('这些记录只存在这台电脑上。', '这些记录只存在这部手机上。'), real() ? '论坛的头像、名字和发言存在网站账号上。' : '')), real() ? seat(c, again!) : '', h('div', { class: 'duo' }, h('div', null, K.el, h('div', { class: 'row', style: 'margin:26px 0 6px;align-items:baseline' }, h('span', { class: 'huge' }, num(me.cr)), h('span', { class: 'g' }, 'Cr　体验额度')), h('div', { class: 'row' }, btn(me.card ? '修改访客证' : '办理访客证', () => c.go('市民中心'), 'p'), btn('再领 10,000 Cr', () => { if (me.cr > 20000) return c.toast('余额少于 20,000 Cr 时才能再领'); me.cr += 10000; save(); c.redraw(); }), btn(hold ? `持仓 ${hold} 种` : '去交易所', () => c.go('交易所')))), h('div', { class: 'hexbox' }, ring.el, h('p', { class: 'g s' }, '一根线是一个条目，蓝色的看过了。按住可以转，点一根就打开。'))),
    ep('完成度'), h('div', { class: 'rates' }, ...rate.map(([t, a, b]) => h('div', null, h('b', null, t), h('div', { class: 'prog' }, h('i', { style: `width:${(a / Math.max(1, b) * 100).toFixed(1)}%` })), h('span', { class: 'n' }, `${a} / ${b}`)))),
    next.length ? ep('还没看过的') : '', h('div', { class: 'dirs' }, ...next.map(e => link(c, urlOf(e), h('b', null, ...named(e, c.ch)), h('span', null, `${SITE[e.k]}　${briefAt(e, c.ch)}`)))),
    ep('收藏', h('span', null, F.length ? `${F.length} 页` : '')), F.length ? h('div', { class: 'dirs' }, ...F.reverse().map(([u, t]) => h('div', { class: 'favr' }, link(c, u, h('b', null, t), h('span', null, u.split('/')[0])), h('button', { type: 'button', 'aria-label': `取消收藏 ${t}`, onclick: () => { toggle(u, t); c.redraw(); } }, '取消')))) : h('p', { class: 'g' }, tap('还没有收藏。打开任何一页，点地址栏右边的“收藏”。', '还没有收藏。打开任何一页，点右下角“更多”里的“收藏”。')),
    ep('最近看过'), R.length ? h('div', { class: 'dirs' }, ...R.map(x => link(c, x.url, h('b', null, crest(x.e, c.ch), x.name), h('span', null, x.sub)))) : h('p', { class: 'g' }, '还没有看过条目。'),
    ep('去过的地方', h('span', null, W.length ? `地图上点开过 ${W.length} 处` : '')), W.length ? h('div', { class: 'dirs' }, ...W.slice(0, 18).map(([i, t]) => link(c, '百科/' + i, h('b', null, placeName(i)), h('span', null, ago(t))))) : h('p', { class: 'g' }, '还没有去过。在地图上点开一个地方就会记下来。'),
    ep('订单'), ...(me.orders.length ? me.orders.slice(0, 12).map(o => { const k = Math.min(1, (now - o.at) / 1000 / o.eta), row = h('div', { class: 'li' }, h('b', null, o.what), bar(k), h('div', { class: 'meta' }, k < 1 ? '配送中' : '已送达', o.id, num(o.cr) + ' Cr')); return o.shop ? link(c, '外卖/订单/' + o.id, row) : row; }) : [h('p', { class: 'g' }, '还没有订单。')]), ...(sayings ? [ep('我在广场上的发言'), sayings] : []), ...(sayings && !me.posts.length ? [] : [ep(sayings ? '只存在本机的帖子' : '我发过的帖子')]), ...(me.posts.length ? me.posts.map(o => link(c, '广场/' + o.id, h('div', { class: 'li' }, h('b', null, o.title), h('div', { class: 'meta' }, o.board)))) : sayings ? [] : [h('p', { class: 'g' }, '还没有发过帖子。')])), leave: () => { if (real()) hush(); }, frame: dt => { K.frame(dt); ring.frame(dt); } };
};
export const home2: Site = { id: 'mine', name: '我的主页', alias: ['我', '我的', '个人主页', '个人资料', '收藏'], desc: '访客证、收藏、看过的条目和去过的地方', group: '生活', page: (p, c) => p[0] === '头像' && real() ? facePage(c) : mine(c) };
