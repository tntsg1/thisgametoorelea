// 领袖榜：领导过势力、军队或一座城的人放在一起比，二十个维度各有等级。点一行看这个人的圆盘，点“比较”把两三个人叠在一起。
import { tap } from '../env.ts';
import { h } from '../../ui/dom.ts';
import { btn, ep, link, over, page, type Ctx, type Page } from '../core.ts';
import { briefAt, nameAt, rich, sides, type Entry } from '../db.ts';
import { reading, TAG } from '../parts.ts';
import { GRADES, GROUPS, guessed, leaders, MARKS, MEAN, needLong, type Card, places } from '../long.ts';
import { Laurel, ticks } from '../fx/laurel.ts';
import { face } from '../fx/people.ts';

/** 离开再回来，排法和选的人还在 */ const keep = { dim: -1, pick: [] as string[] };
interface Row { el: HTMLElement; k: HTMLElement; s: HTMLElement; g: HTMLElement; t: HTMLElement; add: HTMLElement; tick?: HTMLElement }
const H = 60;

export const board = (c: Ctx, nav: (c: Ctx, on: string) => HTMLElement): Page => {
  const B = needLong(c), top = [h('div', { class: 'top2' }, h('h1', null, '领袖榜'), h('p', { class: 'g' }, '领导过势力、军队或一座城的人，按二十个维度评等级。实心的有书里的依据，斜线的是推测。')), nav(c, '领袖榜')]; if (!B) return page('领袖榜', 'power', ...top, reading());
  const all = leaders(B, c.ch), by = new Map(all.map(q => [q.e.i, q])), many = all.length > 0; if (!many) return page('领袖榜', 'power', ...top, h('p', { class: 'g' }, '到这一章为止，书里写到的事还不够给谁评分。'));
  let dim = keep.dim, hot = -1; let pick = keep.pick.filter(i => by.has(i)).slice(0, 3); if (!pick.length) pick = [all[0].e.i];
  const cards = () => pick.map(i => by.get(i)!), W = new Laurel(cards(), { over: d => { hot = d; tell(); }, pick: d => sort(d === dim ? -1 : d) }), who = h('div', { class: 'ldwho' }), say = h('div', { class: 'ldsay' }), box = h('div', { class: 'rows' }), cap = h('span'), rows = new Map<string, Row>();
  const dims = [-1, ...MARKS.keys()].map(d => { const b = h('button', { type: 'button', onclick: () => sort(d) }, d < 0 ? '总评' : MARKS[d]); return d < 0 ? b : over(b, () => { W.lit = d; hot = d; tell(); }, () => { W.lit = -1; hot = -1; tell(); }); });
  // 右边：选中的人，和指着的那一项的依据
  const tell = () => { const d = hot >= 0 ? hot : dim, L = cards(); say.replaceChildren(...(d < 0 ? [h('p', { class: 'g' }, tap('指着圆盘上的一格，看这一项的依据。点一下，按这一项排名。', '点圆盘上的一格，按这一项排名，这里写出依据。'))] : [h('p', { class: 'hd' }, h('b', null, MARKS[d]), h('span', { class: 'g' }, '　' + MEAN[d])), ...L.map((q, i) => { const m = q.m[d]; return h('p', null, h('i', { class: 'ld' + i }), h('b', null, m ? GRADES[m[2]] : '—'), h('span', null, ...(L.length > 1 ? [nameAt(q.e, c.ch), '　'] : []), ...(m ? [...rich(c, m[4], q.e.i), m[3] ? h('em', null, TAG[m[3]]) : '', h('span', { class: 'n g' }, `　${m[1]} 章`)] : [h('span', { class: 'g' }, '书里没有写到')]))); })])); };
  const show = () => { keep.pick = pick; const L = cards(); who.replaceChildren(...L.map((q, i) => h('div', null, h('i', { class: 'ld' + i }), link(c, '百科/' + q.e.n, h('b', null, nameAt(q.e, c.ch))), h('span', { class: 'n' }, GRADES[q.g]), L.length > 1 ? h('button', { type: 'button', 'aria-label': '不比' + nameAt(q.e, c.ch), onclick: () => { pick = pick.filter(x => x !== q.e.i); W.set(cards()); show(); } }, '去掉') : ''))); rows.forEach((r, i) => { const k = pick.indexOf(i); r.el.classList.toggle('on', k >= 0); r.add.textContent = k < 0 ? '比较' : pick.length > 1 ? '去掉' : ''; r.el.dataset.k = k < 0 ? '' : String(k); }); tell(); };
  const one = (i: string) => { pick = [i]; W.set(cards()); show(); }, add = (i: string) => { pick = pick.includes(i) ? pick.length > 1 ? pick.filter(x => x !== i) : pick : [...pick.slice(-2), i]; W.set(cards()); show(); };
  const make = (e: Entry): Row => { const k = h('span', { class: 'n' }), s = h('small'), g = h('b', { class: 'n' }), t = h('span', { class: 'tk' }), a = h('button', { type: 'button', class: 'ad', onclick: (q: Event) => { q.stopPropagation(); add(e.i); } }), el = h('div', { class: 'ldr no', role: 'button', tabindex: '0', onclick: () => one(e.i), onkeydown: (q: KeyboardEvent) => { if (q.key === 'Enter' && q.target === el) one(e.i); } }, k, face(e, c.ch, 40), h('div', { class: 'nm' }, link(c, '百科/' + e.n, h('b', null, nameAt(e, c.ch))), s), t, g, a); return { el, k, s, g, t, add: a }; };
  const sort = (d: number) => {
    dim = keep.dim = d; const L = leaders(B, c.ch, d), P = places(L, d), here = new Set(L.map(q => q.e.i)); dims.forEach((b, i) => { b.classList.toggle('on', i - 1 === d); b.setAttribute('aria-pressed', String(i - 1 === d)); }); rows.forEach((r, i) => r.el.classList.toggle('no', !here.has(i)));
    const sure = d < 0 ? 0 : L.filter(q => !guessed(q.m[d])).length; L.forEach((q, i) => { let r = rows.get(q.e.i); if (!r) { r = make(q.e); rows.set(q.e.i, r); box.append(r.el); r.el.style.transform = `translateY(${i * H}px)`; void r.el.offsetWidth; } r.el.classList.remove('no'); r.el.style.transform = `translateY(${i * H}px)`; r.k.textContent = String(P[i]); r.g.textContent = GRADES[d < 0 ? q.g : q.m[d]![2]]; const f = sides(q.e, c.ch)[0]; r.s.textContent = d < 0 ? (f ? nameAt(f, c.ch) + '　' : '') + briefAt(q.e, c.ch) : (guessed(q.m[d]) ? '推测：' : '') + q.m[d]![4]; const n = ticks(q, d); r.t.replaceChildren(n); });
    box.style.height = L.length * H + 'px'; cap.textContent = d < 0 ? `${L.length} 人` : `${MEAN[d]}。${sure} 人有依据${L.length > sure ? `，${L.length - sure} 人是推测` : ''}`; show();
  }; sort(dim);
  return { ...page('领袖榜', 'power', ...top, h('div', { class: 'lddim' }, h('div', null, h('span', null, ''), dims[0]), ...GROUPS.map((g, i) => h('div', null, h('span', null, g), ...dims.slice(1 + i * 4, 5 + i * 4)))),
    h('div', { class: 'ldtwo' }, h('div', { class: 'ldl' }, h('div', { class: 'ep' }, h('i'), h('h2', null, '名次'), cap), box), h('div', { class: 'ldw' }, h('div', { class: 'ldpin' }, who, W.el, say))),
    ep('怎么评的'), h('div', { class: 'art', style: 'margin:0' }, h('p', null, '等级从高到低是 S+、S、A+、A、B+、B、C、D、E。书里写到的事作依据，写在各人的百科条目里；书里没有写到的，按这个人的经历和处境推测，画成斜线，并写明“推测”。算总评时，推测的分数往中间靠一半。有依据的不满六项，就不参加排名。'), h('p', null, '等级跟着章节变：打了败仗会降，做成了事会升。这是编者评的，书里没有这样一张表。')), h('dl', { class: 'ldm' }, ...MARKS.flatMap((t, i) => [h('dt', null, t), h('dd', null, MEAN[i])])), h('div', { class: 'row', style: 'margin-top:26px' }, btn('看势力的排名', () => c.go('势力')))), frame: dt => W.frame(dt) };
};
