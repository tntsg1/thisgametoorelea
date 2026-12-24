// 《致远报》：两百年的老报纸（475 章）
import { h } from '../../ui/dom.ts';
import { ago, btn, dayOf, ep, link, me, page, pic, rnd, save, seen, type Ctx, type Site } from '../core.ts';
import { NEWS, type News } from '../text/news.ts';
import { River } from '../fx/river.ts';

const SECS = ['头版', '前线', '城内', '企业', '云间', '文化', '观点'] as const, issue = (ch: number) => 73180 + Math.floor(dayOf(ch));
const row = (c: Ctx, n: News, p = false) => link(c, '致远报/' + n.id, h('div', { class: 'li' }, p && n.pic ? h('div', { style: 'float:right;width:150px;margin:2px 0 0 18px' }, pic(n.pic, '', '16/10')) : '', h('b', null, n.title), h('p', null, n.sum), h('div', { class: 'meta', style: 'clear:both' }, n.sec, n.by, ago(n.ch, c.ch, n.id))));
const SAY: [string, string][] = [['三角函数', '写得比日报克制，这就是我还订报纸的原因。'], ['不吃香菜', '看完了，去广场吵架了。'], ['十七层半', '希望编辑部每天都这么敢写。'], ['白噪音', '配图是谁拍的？加鸡腿。'], ['第三只眼', '第三段的数字能给个来源吗？'], ['晚风', '读到最后一句停了一会儿。'], ['老陆', '我爷爷也看这份报。'], ['夜班拧螺丝', '车间里贴了一份。'], ['绝不上杠杆', '所以利好哪一家？'], ['银河C100', '已核对，本文没有错别字。'], ['退役突击队员', '谢谢你们去现场。']];
const mast = (c: Ctx, at: string) => h('div', null, h('div', { class: 'mast' }, h('div', null, `第 ${issue(c.ch)} 期`, h('br'), '创刊于理想城奠基之前'), h('h1', null, '致远报'), h('div', null, '电子版', h('br'), '纸质版每日六点送达')), h('div', { class: 'nav2' }, ...SECS.map(s => link(c, s === '头版' ? '致远报' : '致远报/' + s, h('span', { class: 'lk' + (s === at ? ' on' : '') }, s)))));
export const news: Site = { id: 'zhiyuan', name: '致远报', alias: ['新闻', '报纸', '头条'], desc: '两百年的老报纸，记者常驻前线', group: '资讯', page: (p, c) => {
  const L = seen(NEWS, c.ch), a = NEWS.find(n => n.id === p[0] && n.ch <= c.ch);
  if (a) {
    const more = L.filter(n => n !== a && n.sec === a.sec).slice(0, 3), key = 'n-' + a.id, box = h('textarea', { class: 'f', placeholder: '写评论', 'aria-label': '写评论' }), S = SAY.map((s, i) => ({ s, k: rnd(a.id + i) })).sort((x, y) => x.k - y.k).slice(0, 4).map(x => x.s);
    return page(a.title, 'paper', mast(c, a.sec), h('article', { class: 'art' }, h('h1', null, a.title), h('p', { class: 'g', style: 'font-size:18px;margin-top:12px' }, a.sum), h('div', { class: 'by' }, h('span', null, a.by), h('span', null, ago(a.ch, c.ch, a.id)), h('span', null, `阅读 ${(8 + rnd(a.id) * 640).toFixed(1)} 万`), h('span', { class: 'sp' }, `第 ${issue(a.ch)} 期`)), a.pic ? pic(a.pic, a.cap ?? '') : '', h('div', { class: 'body' }, ...a.body.map(t => h('p', null, t))),
      h('div', { class: 'row', style: 'margin:10px 0 34px' }, a.place ? btn(`在地图上看${a.place[1]}`, () => c.place(a.place![0]), 'p') : '', a.ad ? btn(a.ad[0], () => c.go(a.ad![1])) : ''),
      ep('评论'), ...S.map(([by, t]) => h('div', { class: 'li' }, h('b', { style: 'font-size:14px' }, by), h('p', { style: 'color:inherit' }, t))), ...(me.says[key] ?? []).map(s => h('div', { class: 'li' }, h('b', { style: 'font-size:14px' }, s.by), h('p', { style: 'color:inherit' }, s.text))), h('div', { style: 'margin-top:18px' }, box, h('div', { class: 'row', style: 'margin-top:10px' }, btn('发表', () => { const t = box.value.trim(); if (!t) return; (me.says[key] ??= []).push({ by: me.name, text: t, ch: c.ch, at: Date.now() }); save(); c.redraw(); }, 'p'))),
      more.length ? ep('同一版面') : '', ...more.map(n => row(c, n))));
  }
  if (p[0] && (SECS as readonly string[]).includes(p[0])) { const M = L.filter(n => n.sec === p[0]); return page('致远报 ' + p[0], 'paper', mast(c, p[0]), ...(M.length ? M.map(n => row(c, n, true)) : [h('p', { class: 'g' }, '这个版面今天没有稿件。')])); }
  const top = L.find(n => n.pic && n.sec === '前线') ?? L[0], rest = L.filter(n => n !== top), op = L.filter(n => n.sec === '观点').slice(0, 2);
  const river = L.length > 2 ? new River(L, c.ch, u => c.go(u)) : undefined;
  return { ...page('致远报', 'paper', mast(c, '头版'), river?.el, top ? h('div', { class: 'two' }, h('div', null, link(c, '致远报/' + top.id, top.pic ? pic(top.pic, '', '16/9') : '', h('span', { class: 'hd1' }, top.title), h('p', { style: 'font-size:16px;line-height:1.85' }, top.sum), h('div', { class: 'meta' }, top.by, ago(top.ch, c.ch, top.id)))), h('div', null, ...rest.slice(0, 4).map(n => row(c, n)))) : h('p', null, '今天没有报纸。'),
    ep('更多'), h('div', { class: 'three' }, ...rest.slice(4, 13).map(n => link(c, '致远报/' + n.id, n.pic ? pic(n.pic, '', '16/10') : '', h('div', { style: 'margin-top:8px' }, h('b', { style: 'font-weight:600;line-height:1.55;display:block' }, n.title), h('div', { class: 'meta' }, n.sec, ago(n.ch, c.ch, n.id)))))), op.length ? ep('观点') : '', ...op.map(n => row(c, n))), frame: river && (dt => river.frame(dt)) };
} };
