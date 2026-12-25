// 势力：谁强谁弱、怎么来的、后来怎样。评分的依据逐条写着，跟着章节变。
import { h } from '../../ui/dom.ts';
import { META, PLACES, ownerOf, primary, existsAt } from '../../atlas/data.ts';
import { btn, ep, link, over, page, type Ctx, type Page, type Site } from '../core.ts';
import { DIMS, count, crew, get, gone, kindOf, loaded, nameAt, aliasAt, need, placeOk, ranking, rated, rich, score, seek, total, urlOf, type Entry, type Full } from '../db.ts';
import { crumb, facts, opts, reading, relations, sections, table, TAG, values } from '../parts.ts';
import { Ranks } from '../fx/ranks.ts';
import { Hex } from '../fx/hex.ts';
import { Strip } from '../fx/spectrum.ts';
import { face } from '../fx/people.ts';
import { history } from './annals.ts';

const HIST = (e: Entry) => e.c === '历史势力', nav = (c: Ctx, on: string) => h('div', { class: 'nav2' }, ...([['势力', '总览'], ['势力/比较', '比较'], ['势力/评分方法', '评分方法']] as const).map(([u, t]) => h('span', { class: 'lk' + (t === on ? ' on' : ''), onclick: () => c.go(u) }, t)));
/** 离开再回来，排法和看的那一章还在 */ const keepS = { dim: -1, cat: '' };
const REL = ['前身', '后继', '上级', '下属', '宗主', '附庸', '盟友', '贸易', '敌对'];

// ── 总览
const list = (c: Ctx): Page => {
  let at = c.ch, dim = keepS.dim; const F = kindOf('faction', c.ch), cats: [string, string][] = [['', '不含公司'], ['全部', '全部'], ...[...new Set(F.filter(e => !HIST(e) && rated(e)).map(e => e.c))].map(x => [x, x] as [string, string])]; if (!cats.some(x => x[0] === keepS.cat)) keepS.cat = ''; const pick = (e: Entry) => !HIST(e) && (keepS.cat === '全部' || (keepS.cat ? e.c === keepS.cat : e.c !== '企业'));
  const body = h('tbody'), heads = ['总分', ...DIMS].map((t, i) => h('th', { class: 'dimh' }, h('button', { type: 'button', onclick: () => { dim = keepS.dim = i - 1; river.sort(dim, pick); fill(); } }, t))), cap = h('span');
  const rows = new Map<string, HTMLElement>(), light = (id: string) => rows.forEach((r, k) => r.classList.toggle('lit', k === id));
  const fill = () => { heads.forEach((x, i) => x.classList.toggle('on', i - 1 === dim)); const R = ranking(at, dim, pick); cap.textContent = at >= c.ch ? `第 ${at} 章，${R.length} 个势力` : `第 ${at} 章时，${R.length} 个势力`; rows.clear(); body.replaceChildren(...R.map(({ e, s }, i) => { const r = over(h('tr', { class: 'go', onclick: (q: MouseEvent) => c.go(urlOf(e), q.ctrlKey) }, h('td', null, h('i', { class: 'n' }, String(i + 1)), h('b', null, nameAt(e, at)), h('small', null, e.s ?? e.c)), h('td', { class: 'tot' }, total(s).toFixed(0)), ...s.map((v, d) => h('td', { class: d === dim ? 'on' : '' }, h('u', { style: `--v:${v}%` }), String(v)))), () => { river.lit = e.i; }, () => { river.lit = ''; }); rows.set(e.i, r); return r; })); };
  const river = new Ranks(c.ch, { time: q => { at = q; fill(); }, open: e => c.go(urlOf(e)), hover: light }); river.sort(dim, pick); fill();
  const dead = F.filter(e => gone(e, c.ch) || HIST(e) || !rated(e));
  return { ...page('势力', 'power', h('div', { class: 'top2' }, h('h1', null, '势力'), h('p', { class: 'g' }, '每条线是一个势力，越靠上名次越高。左右拖动看某一章的排名。')), nav(c, '总览'), opts(cats, keepS.cat, v => { keepS.cat = v; river.sort(dim, pick); fill(); }), river.el, h('div', { class: 'ep' }, h('i'), h('h2', null, '总排名'), cap), h('table', { class: 'rank' }, h('thead', null, h('tr', null, h('th', null, '名次与势力'), ...heads)), body), h('p', { class: 'g s', style: 'margin-top:14px' }, '分数是编者按统一标准评的，不是书里写的。每一项的依据写在各势力的页面上，标准见', link(c, '势力/评分方法', h('span', { class: 'in' }, '评分方法')), '。'),
    dead.length ? ep('不参加排名的') : '', h('div', { class: 'dirs' }, ...dead.map(e => link(c, urlOf(e), h('b', null, nameAt(e, c.ch)), h('span', null, HIST(e) || !rated(e) ? e.d : `第 ${e.b} 到 ${e.e} 章。${e.d}`))))), frame: dt => river.frame(dt) };
};

// ── 一个势力
const one = (c: Ctx, e: Entry): Page => {
  const B = need('faction', c), f: Full = B?.[e.i] ?? {}, name = nameAt(e, c.ch), alias = aliasAt(e, c.ch), dead = gone(e, c.ch), end = Math.min(c.ch, e.e ?? c.ch), keys = [...new Set((e.r ?? []).map(r => Math.max(r[1], e.b)))];
  let at = end; const hist = HIST(e), R = rated(e), pos = R && !hist && !dead ? ranking(c.ch, -1, x => !HIST(x)).findIndex(x => x.e === e) + 1 : 0, sum = h('span', { class: 'huge' }), note = h('p', { class: 'g s' });
  const why = h('div', { class: 'why' }), rowsD: HTMLElement[] = [], hex = new Hex([e], end, { over: d => rowsD.forEach((r, i) => r.classList.toggle('lit', i === d)), pick: d => { const r = rowsD[d]; if (!r) return; r.classList.add('open'); r.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, stand: on => { flat.textContent = on ? '摊平' : '立起来看历史'; } });
  const flat = btn('立起来看历史', () => hex.standing ? hex.flat() : hex.raise(), 't');
  const fill = () => { const s = score(e, at); sum.textContent = total(s).toFixed(0); note.textContent = at < end ? `第 ${at} 章时的总分` : dead ? `第 ${end} 章，消亡时的总分` : pos ? `总分，在 ${ranking(c.ch, -1, x => !HIST(x)).length} 个势力里排第 ${pos}` : '总分'; if (!B) return; rowsD.length = 0; why.replaceChildren(...DIMS.map((t, d) => { const L = (f.r ?? []).filter(r => r[0] === d && r[1] <= c.ch), now = L.filter((r, i) => !i || r[1] <= at).at(-1), old = L.filter(r => r !== now); if (!now) return h('div'); const row = over(h('div', { class: 'dim' }, h('b', null, t), h('span', { class: 'n' }, String(now[2])), h('div', null, h('div', { class: 'prog' }, h('i', { style: `width:${now[2]}%` })), h('p', null, ...rich(c, now[4], e.i), now[3] ? h('em', null, TAG[now[3]]) : ''), old.length ? h('button', { type: 'button', class: 'more', onclick: () => row.classList.toggle('open') }, `其他时期 ${old.length} 条`) : '', h('div', { class: 'olds' }, ...old.map(r => h('p', null, h('span', { class: 'n' }, `${Math.max(r[1], e.b)} 章 ${r[2]} 分`), ...rich(c, r[4], e.i), r[3] ? h('em', null, TAG[r[3]]) : ''))))), () => { hex.lit = d; }, () => { hex.lit = -1; }); rowsD.push(row); return row; })); };
  const strip = new Strip(e, c.ch, q => { at = Math.max(e.b, Math.min(end, q)); hex.time(at); fill(); }, keys); fill(); const V = values(c, f, e.i), loc = placeOk(e.l, c.ch), own = META.factions[e.i] ? PLACES.filter(p => primary(p.id) === p.id && existsAt(p, c.ch) && ownerOf(p.id, c.ch) === e.i).sort((a, b) => b.n - a.n) : [];
  return { ...page(name, 'power', crumb(c, ['势力', '势力'], [e.c, '势力']), h('div', { class: 'duo' }, h('div', null, h('h1', null, name), alias.length ? h('p', { class: 'g', style: 'margin-top:4px' }, '也叫：' + alias.join('、')) : '', h('p', { class: 'lead2' }, e.d), dead ? h('p', { class: 'in', style: 'margin-top:8px' }, `第 ${e.e} 章以后不复存在`) : '', R ? h('div', { class: 'row', style: 'margin:22px 0 18px;align-items:baseline' }, sum, note) : '', h('div', { class: 'row', style: 'margin-top:18px' }, R ? btn('和别的势力比较', () => c.go('势力/比较/' + rival(c, e).map(x => x.n).join(',')), 'p') : '', loc ? btn('在地图上看', () => c.place(loc.id)) : ''), table(V)), !R ? h('div') : h('div', { class: 'hexbox' }, hex.el, h('div', { class: 'row' }, h('span', { class: 'g s' }, '按住拖动可以转'), h('span', { class: 'sp' }), flat))),
    ep('出场章节', h('span', null, `${count(e, c.ch)} 章提到` + (R ? '。蓝点是评分有变化的章，拖动看当时的分数' : ''))), strip.el, ...sections(c, f, e.i), R ? ep('评分依据', link(c, '势力/评分方法', '评分方法')) : '', B ? R ? why : '' : reading(), ...(L => L.length ? [ep('和别的势力'), ...L] : [])(relations(c, f, REL)), ...(L => L.length ? [ep('人物', h('span', null, `${L.length} 人有档案`)), h('div', { class: 'dirs mini' }, ...L.slice(0, 12).map(({ e: q, now }) => link(c, urlOf(q), face(q, c.ch, 44), h('div', null, h('b', null, nameAt(q, c.ch)), h('span', null, now ? q.s ?? q.c : '后来离开')))))] : [])(crew(e, c.ch)), ...history(c, e), own.length ? ep('领地', h('span', null, `地图上有 ${own.length} 处`)) : '', h('div', { class: 'dirs' }, ...own.slice(0, 12).map(p => link(c, '百科/' + p.id, h('b', null, p.name), h('span', null, `${p.n} 章提到`))))), frame: dt => { if (R) hex.frame(dt); strip.frame(dt); } };
};
const rival = (c: Ctx, e: Entry) => { const R = ranking(c.ch, -1, x => !HIST(x)), i = R.findIndex(x => x.e === e), o = i < 0 ? R[0] : R[i ? i - 1 : 1]; return o && o.e !== e ? [e, o.e] : [e]; };

// ── 比较：最多三个叠在一起
const versus = (c: Ctx, q: string): Page => {
  const F = kindOf('faction', c.ch).filter(rated), S = q.split(/[,，]/).map(s => seek('势力', s.trim(), c.ch)).filter((e): e is Entry => !!e && rated(e)).slice(0, 3); if (!S.length) S.push(...ranking(c.ch, -1, x => !HIST(x)).slice(0, 2).map(x => x.e)); const B = need('faction', c); let at = c.ch;
  const hex = new Hex(S, c.ch, { stand: on => { flat.textContent = on ? '摊平' : '立起来看历史'; } }, 'big'), flat = btn('立起来看历史', () => hex.standing ? hex.flat() : hex.raise(), 't'), to = (L: Entry[]) => c.go('势力/比较/' + L.map(e => e.n).join(',')), body = h('tbody'), note = h('p', { class: 'g s', style: 'margin-top:12px' });
  const fill = () => { note.textContent = S.filter(e => e.e && at > e.e).map(e => `${nameAt(e, c.ch)}在第 ${e.e} 章以后不再存在，分数停在那时。`).join(''); const V = S.map(e => score(e, Math.min(at, e.e ?? at))), row = (t: string, v: number[], d: number) => { const m = Math.max(...v); return over(h('tr', null, h('td', null, t), ...v.map(x => h('td', { class: x === m && v.length > 1 ? 'on' : '' }, h('u', { style: `--v:${x}%` }), x.toFixed(0)))), () => { hex.lit = d; }, () => { hex.lit = -1; }); }; body.replaceChildren(...DIMS.map((t, d) => row(t, V.map(s => s[d]), d)), row('总分', V.map(total), -1)); }; fill();
  const sel = (i: number) => h('select', { class: 'f', 'aria-label': `第 ${i + 1} 个势力`, onchange: (ev: Event) => { const v = (ev.target as HTMLSelectElement).value, L = [...S]; if (!v) L.splice(i, 1); else L[i] = get(v)!; to(L.filter((x, k) => x && L.indexOf(x) === k)); } }, i >= 1 ? h('option', { value: '', selected: !S[i] }, '不选') : '', ...F.map(e => h('option', { value: e.i, selected: S[i] === e }, nameAt(e, c.ch))));
  const strip = new Strip(S[0], c.ch, v => { at = v; hex.time(v); fill(); }), whys = B ? DIMS.map((t, d) => h('div', { class: 'dim2' }, h('b', null, t), ...S.map((e, i) => { const now = (B[e.i]?.r ?? []).filter(r => r[0] === d && r[1] <= c.ch).at(-1) ?? (B[e.i]?.r ?? []).find(r => r[0] === d); return h('p', { class: 'c' + i }, h('span', { class: 'n' }, String(now?.[2] ?? '')), now ? rich(c, now[4], e.i) : '', now?.[3] ? h('em', null, TAG[now[3]]) : ''); }))) : [reading()];
  return { ...page('比较：' + S.map(e => nameAt(e, c.ch)).join('、'), 'power', h('h1', null, '比较'), nav(c, '比较'), h('div', { class: 'duo' }, h('div', { class: 'hexbox' }, hex.el, h('div', { class: 'row' }, h('span', { class: 'g s' }, '按住拖动可以转'), h('span', { class: 'sp' }), flat)), h('div', null, h('div', { class: 'picks' }, ...[0, 1, 2].filter(i => i <= S.length).map(i => h('label', { class: 'c' + i }, h('i'), sel(i)))), h('table', { class: 'rank', style: 'margin-top:20px' }, h('thead', null, h('tr', null, h('th', null, ''), ...S.map(e => h('th', null, link(c, urlOf(e), nameAt(e, c.ch)))))), body), note)), ep('换一章看', h('span', null, '拖动竖线')), strip.el, ep('依据'), h('div', { style: `--n:${S.length}` }, ...whys)), frame: dt => { hex.frame(dt); strip.frame(dt); } };
};

// ── 评分方法
const RULE: Record<string, [string, string[]]> = {
  军事: ['看能投入多少人、用什么装备、打赢过谁。', ['几十到几百条枪的民兵', '几千到一两万人，有火炮和装甲车', '十万级的部队，或者陆海空齐全', '能在行省之间打百万人规模的战争，有飞艇或核武器', '战前的空天军']],
  科技: ['看自己能造什么，不看手里捡到过什么。', ['土造枪和手工业', '用上电和内燃机', '能造坦克、飞机，有可控聚变', '自造动力装甲、等离子武器和人工智能', '曲速航行、形态形成场']],
  经济: ['看生产什么、和谁做买卖、发的钱在哪里能用。', ['以物易物，或者靠抢', '有自己的货币和工厂', '一个行省的工业或贸易中心', '跨行省贸易，货币在外地通用', '全球统一的工业']],
  人口: ['按公式算：分数 = 10 × 人口的常用对数。', ['一百人', '一万人', '一百万人', '一亿人', '一百亿人']],
  疆域: ['按公式算：分数 = 18 + 10 × 面积（平方公里）的常用对数，满分 100。', ['不到两平方公里', '约一百六十平方公里', '约一万六千平方公里', '约一百六十万平方公里', '整个地球的陆地']],
  影响力: ['看有多少人要考虑它的态度。', ['周围几个村子', '半个行省', '一个行省以上，有附庸', '整块大陆的规则由它参与制定', '全人类']],
};
const method = (c: Ctx): Page => page('评分方法', 'power', h('h1', null, '评分方法'), nav(c, '评分方法'), h('div', { class: 'art', style: 'margin:0' }, h('p', { class: 'lead2' }, '六项各 0 到 100 分，从第 1 章到最后一章用同一把尺子，所以不同时期的分数可以直接比。战前的人类联合每项 100 分，作为参照。总分是六项的平均数。')),
  ep('每一档是什么意思'), h('table', { class: 'rule' }, h('thead', null, h('tr', null, h('th', null, ''), ...['20 分', '40 分', '60 分', '80 分', '100 分'].map(t => h('th', null, t)))), h('tbody', null, ...DIMS.map(d => h('tr', null, h('td', null, h('b', null, d), h('small', null, RULE[d][0])), ...RULE[d][1].map(t => h('td', null, t)))))),
  ep('怎么定分'), h('div', { class: 'facts' }, ...facts(c, [[[], 0, '先找书里写明的数字：人口、兵力、面积、市值。同一件事有几种说法时，具体数字优先于大概，叙述优先于传闻，出现得多的优先于出现得少的。'], [[], 0, '人口和面积代进公式。军事、科技、经济、影响力对照上面的表，落在两档之间就按离哪一档更近取整。'], [[], 0, '书里没有数字、只能从旁证推出来的，标“推测”，依据里写明是怎么推的。'], [[], 0, '分数跟着章节走。某一章发生的事改变了实力，从那一章起换成新的分数；时间轴拨回去，分数也回到当时。'], [[], 0, '这些分数是编者评的，书里没有这样一张表。']])));

export const power: Site = { id: 'power', name: '势力', alias: ['势力榜', '势力表', '排名'], desc: '每个势力的来历、六项评分、盟友和敌人', group: '资讯', page: (p, c) => { if (!p[0]) return list(c); if (p[0] === '比较') return versus(c, p.slice(1).join(',')); if (p[0] === '评分方法') return method(c); const e = seek('势力', p[0], c.ch); if (!e) throw Error('没有这个势力'); return one(c, e); } };
void loaded;
