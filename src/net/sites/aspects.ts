// 势力的十六个方面：扩张、军事、创新、生产、贸易、能源、交通、民生、人口、教育、医疗、治理、外交、情报、文化、团结。
// 一个势力的页面上是一张“方面 × 章节”的图；这里还能按方面看全体，或者把两三个势力并排比。
import { PHONE, tap } from '../env.ts';
import { h } from '../../ui/dom.ts';
import { ep, link, over, page, type Ctx, type Page } from '../core.ts';
import { named } from '../crest.ts';
import { ASPECTS, boss, gone, kindOf, LAST, loaded, nameAt, need, rich, urlOf, type Aspect, type Entry, type Full, type Line } from '../db.ts';
import { facts, reading, TAG } from '../parts.ts';
import { grade, top, Weft } from '../fx/weft.ts';
import { Strip } from '../fx/spectrum.ts';

/** 每个方面看什么 */
export const LOOK = ['占了多少地方，还在不在往外走', '有多少兵、用什么装备、打赢过谁', '自己能研究出什么新东西', '工厂能造什么、造多少', '用什么钱、和谁做买卖、欠多少债', '电和燃料从哪里来，够不够用', '公路、铁路、港口和航线', '普通人的收入、住处和吃穿', '有多少人，是多了还是少了', '谁能上学，学什么', '看不看得起病，能治什么', '谁说了算，按什么规矩办', '和别的势力怎么打交道', '能不能提前知道别人要做什么', '相信什么，怎么宣传自己', '内部齐不齐心'];
export const STEP = ['', '几乎没有', '勉强够自己用', '在一个行省里数得上', '能影响好几个行省', '全大陆最强的几家之一'];
/** 几股线就是几档 */
export const threads = (g: number) => h('i', { class: 'gr', style: `--g:${g}`, title: g ? `${g} 档，${STEP[g]}` : '没有定档' });
const show = (e: Entry) => e.c !== '历史势力';

/** 数字：同一个名称在不同章节的值连起来看 */
const numbers = (L: Aspect[]) => { const M = new Map<string, { u: string; V: [number, number][] }>(); for (const a of L) if (a[5]) { const k = a[5][0] + '|' + a[5][2], q = M.get(k) ?? { u: a[5][2], V: [] }; q.V.push([top(a), a[5][1]]); M.set(k, q); } return [...M].map(([k, q]) => { const max = Math.max(...q.V.map(v => v[1])); return h('div', { class: 'met' }, h('small', null, k.split('|')[0]), h('div', null, ...q.V.map(([c, v]) => h('span', { class: 'mv', style: `--h:${(v / max).toFixed(3)}` }, h('b', { class: 'n' }, v.toLocaleString('zh-CN')), h('i'), h('em', { class: 'n' }, c + ' 章'))), h('span', { class: 'un' }, q.u))); }); };
const lines = (L: Aspect[]): Line[] => L.map(a => [a[1], a[2], a[4]]);

/** 势力页上的那一段 */
export const aspectsOf = (c: Ctx, e: Entry, f: Full): { kids: (HTMLElement | string)[]; frame(dt: number): void } => {
  const A = (f.a ?? []).filter(a => top(a) <= c.ch); if (A.length < 2) return { kids: [], frame() {} }; const end = Math.min(c.ch, e.e ?? c.ch), w = new Weft(A, e.b, Math.max(end, e.b + 1), { open: k => { const L = A.filter(a => a[0] === k), g = grade(A, k, c.ch); return h('div', null, h('p', { class: 'g s' }, `${LOOK[k]}。`, g ? `现在是 ${g} 档：${STEP[g]}。` : '', link(c, '势力/方面/' + ASPECTS[k], h('span', { class: 'in' }, '看各家的' + ASPECTS[k]))), h('div', { class: 'mets' }, ...numbers(L)), h('div', { class: 'facts' }, ...facts(c, lines(L), e.i))); } });
  return { kids: [ep('各个方面', link(c, '势力/方面', '和所有势力一起看')), h('p', { class: 'g s' }, '几股线就是第几档，一共五档；小点是一条记录，深色的点带数字。点一行看内容。' + (w.blank.length ? `没有写到的：${w.blank.join('、')}。` : '')), w.el], frame: dt => w.frame(dt) };
};

/** 比较页上的那一段 */
export const sideBySide = (c: Ctx, S: Entry[], B: Record<string, Full>) => ASPECTS.map((t, k) => { const C = S.map(e => (B[e.i]?.a ?? []).filter(a => a[0] === k && top(a) <= c.ch)); return C.some(l => l.length) ? h('div', { class: 'dim2 as2' }, h('b', null, link(c, '势力/方面/' + t, t)), ...S.map((e, i) => { const L = C[i], g = grade(L, k, c.ch), last = L.slice(-2).reverse(); return h('div', { class: 'c' + i }, threads(g), ...(L.length ? last.map(a => h('p', null, h('span', { class: 'ch' }, top(a) + ' 章'), ...rich(c, a[4], e.i), a[2] ? h('em', null, TAG[a[2]]) : '')) : [h('p', { class: 'g' }, '未记载')])); })) : ''; });

/** 按方面看全体 */
export const aspects = (c: Ctx, name: string, nav: (c: Ctx, on: string) => HTMLElement): Page => {
  const B = need('faction', c), k0 = ASPECTS.indexOf(name); if (name && k0 < 0) throw Error('没有这个方面'); if (!B) return page('各个方面', 'power', h('h1', null, name || '各个方面'), nav(c, '各个方面'), reading());
  const F = kindOf('faction', c.ch).filter(e => show(e) && !gone(e, c.ch)), of = (e: Entry) => B[e.i]?.a ?? [], G = (e: Entry, ch: number) => ASPECTS.map((_, k) => ch < e.b ? 0 : grade(of(e), k, ch)), full = F.map(e => ({ e, g: G(e, c.ch) })).filter(x => x.g.filter(Boolean).length >= 6 || k0 >= 0 && x.g[k0] > 0);
  let at = c.ch, k = k0; const cap = h('span'), rows = new Map<string, { el: HTMLElement; cells: HTMLElement[] }>(), box = h('div', { class: 'rows' }), heads = ASPECTS.map((t, i) => over(h('button', { type: 'button', class: i === k0 ? 'on' : '', onclick: () => c.go('势力/方面/' + t) }, ...t), () => cross(i), () => cross(-1)));
  const cross = (i: number) => { grid.querySelectorAll('.hv').forEach(x => x.classList.remove('hv')); if (i < 0) return; heads[i].classList.add('hv'); rows.forEach(r => r.cells[i].classList.add('hv')); };
  for (const { e } of full) { const cells = ASPECTS.map((t, i) => over(h('span', { class: i === k0 ? 'on' : '', onclick: (q: Event) => { q.stopPropagation(); c.go('势力/方面/' + t); } }, threads(0)), () => { cross(i); tell(e, i); }, () => { cross(-1); })); const el = h('a', { class: 'br mx', role: 'link', tabindex: '0', onclick: () => c.go(urlOf(e)), onkeydown: (q: KeyboardEvent) => { if (q.key === 'Enter') c.go(urlOf(e)); } }, h('span', { class: 'nm' }, h('b', null, ...(PHONE ? [nameAt(e, c.ch)] : /* 手机上这一栏放不下徽章 */ named(e, c.ch)))), ...cells); rows.set(e.i, { el, cells }); box.append(el); }
  const grid = h('div', { class: 'board mxs' }, h('div', { class: 'bh mx' }, h('span', null, '势力'), ...heads), box), /* 说明贴在画面底边，高度固定：要是放在表的上面，换一句话表就上下跳，鼠标落到别的格子上，又换一句，一直闪 */ say = h('div', { class: 'say foot' });
  const tell = (e?: Entry, i = 0) => { if (!e) { say.replaceChildren(h('p', { class: 'g' }, tap('一格里有几股线就是第几档，空着的是书里没有写到。指着一格看最近的记录，点方面的名称按它排列。', '一格里有几股线就是第几档，空着的是书里没有写到。点一格看最近的记录，点方面的名称按它排列。'))); return; } const L = of(e).filter(a => a[0] === i && top(a) <= at), a = L.at(-1), g = grade(of(e), i, at); say.replaceChildren(h('p', { class: 'hd' }, h('b', null, `${nameAt(e, at)}的${ASPECTS[i]}`), g ? `　${g} 档，${STEP[g]}` : ''), h('p', null, ...(a ? [h('span', { class: 'n' }, top(a) + ' 章'), h('span', null, a[4])] : ['书里没有写到。']))); };
  const fill = () => { const V = full.map(x => ({ e: x.e, g: G(x.e, at), on: x.e.b <= at && !gone(x.e, at) })), sum = (g: number[]) => g.reduce((a, b) => a + b, 0), key = (x: typeof V[number]) => (k >= 0 ? x.g[k] * 1000 : 0) + sum(x.g); V.sort((a, b) => +b.on - +a.on || key(b) - key(a)); V.forEach((x, i) => { const r = rows.get(x.e.i)!; r.el.style.transform = `translateY(${i * 38}px)`; r.el.classList.toggle('no', !x.on); x.g.forEach((g, q) => { const t = r.cells[q].firstElementChild as HTMLElement; t.style.setProperty('--g', String(g)); }); }); const n = V.filter(x => x.on).length; box.style.height = n * 38 + 'px'; cap.textContent = `第 ${at} 章，${n} 个势力`; };
  const strip = new Strip([...new Set(full.flatMap(x => of(x.e).filter(a => k < 0 || a[0] === k).map(top)))].sort((a, b) => a - b), LAST, q => { at = q; fill(); }, [], { cur: c.ch, go: c.when }); fill(); tell();
  /* 选了一个方面：把各家写到它的记录都列出来 */ const each = k < 0 ? [] : F.map(e => ({ e, L: of(e).filter(a => a[0] === k && top(a) <= c.ch), g: grade(of(e), k, c.ch) })).filter(x => x.L.length).sort((a, b) => b.g - a.g || b.L.length - a.L.length);
  return { ...page(name || '各个方面', 'power', h('div', { class: 'top2' }, h('h1', null, name || '各个方面'), h('p', { class: 'g' }, k < 0 ? '六项评分之外，再看每个势力在十六个方面做过什么。' : LOOK[k] + '。')), nav(c, '各个方面'), k < 0 ? '' : h('div', { class: 'nav3' }, link(c, '势力/方面', '全部'), ...ASPECTS.map((t, i) => link(c, '势力/方面/' + t, h('span', { class: i === k ? 'on' : '' }, t)))), h('div', { class: 'row', style: 'align-items:flex-end;margin-bottom:-4px' }, h('span', { class: 'g s' }, '拖动竖线，换到那一章'), h('span', { class: 'sp' }), h('span', { class: 'g s' }, cap)), strip.el, h('div', { class: 'mxw' }, grid, say),
    ...(k < 0 ? [ep('五档是什么意思'), h('div', { class: 'facts' }, ...STEP.slice(1).map((t, i) => h('div', { class: 'fact' }, h('span', { class: 'n' }, threads(i + 1)), h('p', null, `${i + 1} 档：${t}。`)))), h('p', { class: 'g s', style: 'margin-top:14px' }, '档位是编者按书里的记录定的。书里没有写到的方面空着，不猜。')] : [ep('各家的' + name, h('span', null, `${each.length} 个势力，${each.reduce((n, x) => n + x.L.length, 0)} 条`)), ...each.map(({ e, L, g }) => { const up = boss(e, c.ch), more = L.length > 4, rest = h('div', { class: 'facts', hidden: true }, ...facts(c, lines(L.slice(0, -4)), e.i)); return h('section', { class: 'asp' }, h('div', { class: 'ah' }, link(c, urlOf(e), h('b', null, nameAt(e, c.ch))), threads(g), h('small', null, up ? `归${nameAt(up, c.ch)}管` : e.s ?? '')), h('div', { class: 'mets' }, ...numbers(L)), more ? h('button', { type: 'button', class: 'more', onclick: (q: Event) => { rest.hidden = !rest.hidden; (q.currentTarget as HTMLElement).textContent = rest.hidden ? `更早的 ${L.length - 4} 条` : '收起更早的'; } }, `更早的 ${L.length - 4} 条`) : '', rest, h('div', { class: 'facts' }, ...facts(c, lines(L.slice(-4)), e.i))); })])), frame: dt => strip.frame(dt) };
};
void loaded;
