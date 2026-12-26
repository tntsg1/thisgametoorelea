// 图鉴：全书的物品和生物。先看它什么时候登场、被提到多少次，再按类别筛。
import { pc, PHONE, SEE, tap } from '../env.ts';
import * as show from '../../gallery/index.ts';
import { MODELS } from '../../gallery/models/list.ts';
import { h } from '../../ui/dom.ts';
import { btn, ep, link, num, over, page, type Ctx, type Page, type Site } from '../core.ts';
import { briefAt, ALL, aliasAt, count, get, known, kindOf, loaded, match, need, placeOk, rich, seek, urlOf, type Entry, type Full, type Kind } from '../db.ts';
import { byName, crumb, opts, reading, relations, sections, table, TAG, values, VList } from '../parts.ts';
import { Spectrum, Strip } from '../fx/spectrum.ts';
import { calm } from '../fx/motion.ts';
import type { Kid } from '../core.ts';
import { history } from './annals.ts';
import { talk } from './feed.ts';

const K: Kind[] = ['item', 'being'], SORT = [['ch', '按登场'], ['n', '按提到次数'], ['py', '按名称']] as [string, string][];
/** 离开再回来，筛选还在 */ const S = { cat: '', sub: '', sort: 'ch', q: '', a: 0, b: 0 };
const list = (c: Ctx, cat: string): Page => {
  if (S.cat !== cat) { S.cat = cat; S.sub = ''; S.a = S.b = 0; } const all = kindOf(K, c.ch), cats = [...new Set(ALL.filter(e => K.includes(e.k)).map(e => e.c))].map(k => [k, all.filter(e => e.c === k).length] as const).filter(x => x[1]).sort((a, b) => b[1] - a[1]), pool = cat ? all.filter(e => e.c === cat) : all, subs = [...new Set(pool.map(e => e.s ?? '').filter(Boolean))];
  const n = h('span'), light = (id: string) => V.el.querySelectorAll<HTMLElement>('.vcell').forEach(x => x.classList.toggle('lit', x.dataset.id === id)), V = new VList<Entry>(112, 300, e => over(h('div', { 'data-id': e.i }, link(c, urlOf(e), h('b', null, e.n), h('p', null, briefAt(e, c.ch)), h('small', null, `${cat ? e.s ?? e.c : e.c}　第 ${e.b} 章登场`, e.g && !PHONE ? '　有三维模型' : ''))), () => { spec.lit = e.i; }, () => { spec.lit = ''; }));
  const fill = () => { let L = pool.filter(e => (!S.sub || e.s === S.sub) && (!S.a || e.b >= S.a && e.b <= S.b)); if (S.q) { const k = new Map(L.map(e => [e, match(e, S.q, c.ch)])); L = L.filter(e => k.get(e)! > 0).sort((a, b) => k.get(b)! - k.get(a)!); } else L.sort(S.sort === 'n' ? (a, b) => count(b, c.ch) - count(a, c.ch) || a.b - b.b : S.sort === 'py' ? byName : (a, b) => a.b - b.b || byName(a, b)); V.set(L); n.textContent = `${L.length} 件`; spec.keep(new Set(L.map(e => e.i))); };
  const spec = new Spectrum(pool, c.ch, { range: (a, b) => { S.a = a; S.b = b; fill(); }, open: e => c.go(urlOf(e)), hover: light }, S.a ? [S.a, S.b] : undefined), inp = h('input', { type: 'text', value: S.q, placeholder: '名称、别名或拼音首字母', 'aria-label': '查找', spellcheck: false }); inp.addEventListener('input', () => { S.q = inp.value.trim(); fill(); }); fill();
  return { ...page(cat || '图鉴', 'codex', ...(cat ? [crumb(c, ['图鉴', '图鉴'])] : []), h('div', { class: 'top2' }, h('h1', null, cat || '图鉴'), h('p', { class: 'g' }, '一根线是一件东西，立在它登场的那一章，越长说明提到它的章越多。左右拖出一段，只看那段时间登场的。' + tap('', '点一下空白处恢复。'))), h('div', { class: 'nav2' }, link(c, '图鉴', h('span', { class: cat ? '' : 'on' }, `全部 ${all.length}`)), ...cats.map(([k, q]) => link(c, '图鉴/类/' + k, h('span', { class: k === cat ? 'on' : '' }, `${k} ${q}`)))), spec.el, h('div', { class: 'tools' }, subs.length > 1 && cat ? opts([['', '全部'], ...subs.map(s => [s, s] as [string, string])], S.sub, v => { S.sub = v; fill(); }) : '', h('form', { class: 'find', onsubmit: (e: Event) => e.preventDefault() }, inp), opts(SORT, S.sort, v => { S.sort = v; fill(); }), h('span', { class: 'g s' }, n)), V.el), frame: dt => { spec.frame(dt); V.frame(); } };
};
let owner = 0; const one = (c: Ctx, e: Entry): Page => {
  const B = need(e.k, c), f: Full = B?.[e.i] ?? {}, alias = aliasAt(e, c.ch), M = e.g ? MODELS[e.g] : undefined, has = !PHONE && !!e.g && show.has(e.g), loc = placeOk(e.l, c.ch), strip = new Strip(e, c.ch);
  /* 等换页的动画放完再摆模型：展厅第一次打开要现场编译着色器，会停一下，不能卡在换页中间。从一件换到另一件时，旧的先留着，免得中间闪一下地图 */ const t = has ? owner = window.setTimeout(() => void show.display(e.g!), calm() ? 0 : 680) : 0;
  // 参数：先放这里写的，再补图鉴里核对过的；同名的以这里为准
  const V = new Map<string, Kid[]>(values(c, f, e.i)); for (const [k, v, ch, guess] of M?.rows ?? []) if ((ch ?? 0) <= c.ch && !V.has(k)) V.set(k, [...rich(c, v, e.i), guess ? h('em', null, TAG[2]) : '']); const parts = (M?.parts ?? []).filter(p => (p.ch ?? 0) <= c.ch);
  const back = [...new Set((['item', 'being', 'faction'] as Kind[]).flatMap(k => Object.entries(loaded(k) ?? {}).filter(([i, x]) => i !== e.i && (x.l ?? []).some(r => r[3] === e.i && r[1] <= c.ch)).map(([i]) => i)))].map(i => get(i)!).filter(x => known(x, c.ch) && !(f.l ?? []).some(r => r[3] === x.i)), kin = kindOf(e.k, c.ch).filter(x => x !== e && x.c === e.c && (!e.s || x.s === e.s)).sort((a, b) => Math.abs(a.b - e.b) - Math.abs(b.b - e.b)).slice(0, 6);
  return { ...page(e.n, 'codex', crumb(c, ['图鉴', '图鉴'], [e.c, '图鉴/类/' + e.c]), h('h1', { style: 'margin:6px 0 0' }, e.n), alias.length ? h('p', { class: 'g', style: 'margin-top:4px' }, '也叫：' + alias.join('、')) : '', h('p', { class: 'lead2' }, ...rich(c, briefAt(e, c.ch), e.i)), h('div', { class: 'row', style: 'margin-top:20px' }, e.g ? pc(() => btn('打开三维图鉴，看内部', () => { c.hide(); c.world.emit('open', { panel: 'gallery', arg: e.g }); }, 'p')) : '', loc ? btn(SEE + (loc.name.length < 9 ? loc.name : ''), () => c.place(loc.id)) : '', has ? h('span', { class: 'g s' }, '右边是它的模型，按住拖动可以转') : ''),
    ep('出场章节', h('span', null, `第 ${e.b} 章登场，${count(e, c.ch)} 章提到`)), strip.el, V.size ? ep('参数') : '', table([...V]), ...(B ? sections(c, f, e.i) : [reading()]), parts.length ? ep('结构') : '', parts.length ? h('div', { class: 'dirs' }, ...parts.map(p => h('div', { class: 'part' }, p.name, p.guess ? h('em', null, TAG[2]) : ''))) : '', ...(R => R.length ? [ep('相关'), ...R] : [])(relations(c, f, [])), ...history(c, e), talk(c, e.i), back.length ? ep('谁提到它') : '', h('div', { class: 'dirs' }, ...back.map(x => link(c, urlOf(x), h('b', null, x.n), h('span', null, briefAt(x, c.ch))))), kin.length ? ep('同一类') : '', h('div', { class: 'dirs' }, ...kin.map(x => link(c, urlOf(x), h('b', null, x.n), h('span', null, briefAt(x, c.ch)))))), frame: dt => strip.frame(dt), leave: () => { clearTimeout(t); if (has) queueMicrotask(() => { if (owner === t) show.hide(); }); } };
};
export const codex: Site = { id: 'codex', name: '图鉴', alias: ['物品', '装备库', '生物', '图鉴大全'], desc: '武器、装甲、载具、物品和生物，每件都有介绍', group: '资讯', page: (p, c) => { if (p[0] === '类') return list(c, p[1] ?? ''); if (!p[0]) return list(c, ''); const e = seek('图鉴', p[0], c.ch); if (!e) throw Error('没有这件东西'); return one(c, e); } };
void num;
