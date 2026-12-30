// 资料站共用的零件：分节正文、参数表、关系、出场章节、长列表
import { h } from '../ui/dom.ts';
import { ep, link, type Ctx, type Kid } from './core.ts';
import { named } from './crest.ts';
import { get, known, nameAt, rich, urlOf, type Entry, type Full, type Line } from './db.ts';

export const TAG = ['', '传闻', '推测'];
const top = (l: Line) => l[0].length ? Math.max(...l[0]) : 0;
export const when = (ch: number[]) => !ch.length ? '' : ch.length > 1 ? (ch[1] - ch[0] > 1 && ch.length === 2 ? `${ch[0]}–${ch[1]}` : ch.join('、')) : String(ch[0]);
/** 正文：左边一列是章号，右边是文字，提到的名字自动变成链接 */
export const facts = (c: Ctx, L: Line[], self = '') => L.filter(l => top(l) <= c.ch).map(l => h('div', { class: 'fact' }, h('span', { class: 'n', title: l[0].length ? `出自第 ${when(l[0])} 章` : '' }, when(l[0]) ? when(l[0]) + ' 章' : ''), h('p', null, ...rich(c, l[2], self), l[1] ? h('em', null, TAG[l[1]]) : '')));
export const sections = (c: Ctx, f: Full, self = '', skip: string[] = []) => (f.h ?? []).flatMap(([t, L]) => { const R = skip.includes(t) ? [] : facts(c, L, self); return R.length ? [ep(t), h('div', { class: 'facts' }, ...R)] : []; });
/** 参数：同一个名称有几行时，取已经发生的最后一行 */
export const values = (c: Ctx, f: Full, self = ''): [string, Kid[]][] => { const M = new Map<string, Kid[]>(); for (const [k, ch, b, v] of f.v ?? []) if (ch <= c.ch) M.set(k, [...rich(c, v, self), b ? h('em', null, TAG[b]) : '']); return [...M]; };
export const table = (R: [string, Kid[]][]) => R.length ? h('dl', { class: 'kv2 spec2' }, ...R.flatMap(([a, b]) => [h('dt', null, a), h('dd', null, ...b)])) : '';
export const relations = (c: Ctx, f: Full, order: string[], word: Record<string, string> = {}, tail?: (e: Entry) => string, /** 用哪一章时的名字 */ at = c.ch) => { const L = (f.l ?? []).filter(r => r[1] <= c.ch && get(r[3]) && known(get(r[3])!, c.ch)); if (!L.length) return []; const G = new Map<string, typeof L>(); for (const r of L) G.set(r[0], [...G.get(r[0]) ?? [], r]); const K = [...G.keys()].sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99); return [h('div', { class: 'rels' }, ...K.flatMap(k => G.get(k)!.map((r, i) => { const e = get(r[3])!, past = r[2] > 0 && r[2] < c.ch; return h('div', { class: 'rel' + (past ? ' past' : '') }, h('span', null, i ? '' : word[k] ?? k), link(c, urlOf(e), h('b', null, ...named(e, at))), h('p', null, r[4], h('small', { class: r[4] ? 'n' : 'n bare' }, (past ? `${r[1]}–${r[2]} 章` : `${r[1]} 章起`) + (tail?.(e) ? '，' + tail(e) : '')))); })))]; };
export const reading = () => h('p', { class: 'g', style: 'padding:30px 0' }, '正在读取…');
export const crumb = (c: Ctx, ...L: [string, string][]) => h('div', { class: 'g s' }, ...L.flatMap(([t, u], i) => [i ? ' / ' : '', link(c, u, t)]));
export const opts = <T extends string>(list: [T, string][], now: T, fn: (v: T) => void) => { const box = h('div', { class: 'opt' }); const draw = (v: T) => box.replaceChildren(...list.map(([k, t]) => h('button', { type: 'button', class: k === v ? 'on' : '', 'aria-pressed': String(k === v), onclick: () => { if (k !== now) { now = k; draw(k); fn(k); } } }, t))); draw(now); return box; };

/** 长列表：只把看得见的那几行放进页面。每一格高度固定，列数跟着宽度走 */
export class VList<T> {
  readonly el = h('div', { class: 'vlist' }); private L: T[] = []; private live = new Map<number, HTMLElement>(); private cols = 1; private w = 0; private a = -1; private b = -1; private view?: HTMLElement; private dirty = true;
  constructor(private high: number, private wide: number, private cell: (x: T) => HTMLElement) {}
  set(L: T[]) { this.L = L; this.live.forEach(e => e.remove()); this.live.clear(); this.a = this.b = -1; this.dirty = true; this.el.style.height = Math.ceil(L.length / this.cols) * this.high + 'px'; }
  get size() { return this.L.length; }
  frame() {
    if (!this.view) { this.view = this.el.closest<HTMLElement>('.view') ?? undefined; if (!this.view) return; this.view.addEventListener('scroll', () => { this.dirty = true; }, { passive: true }); } const w = this.el.clientWidth; if (w !== this.w) { this.w = w; this.cols = Math.max(1, Math.floor((w + 34) / (this.wide + 34))); this.set(this.L); } if (!this.dirty || !w) return; this.dirty = false;
    const y = this.el.getBoundingClientRect().top - this.view.getBoundingClientRect().top, H = this.view.clientHeight, a = Math.max(0, Math.floor((-y - 240) / this.high)) * this.cols, b = Math.min(this.L.length, Math.ceil((H - y + 240) / this.high) * this.cols); if (a === this.a && b === this.b) return; this.a = a; this.b = b;
    for (const [i, e] of this.live) if (i < a || i >= b) { e.remove(); this.live.delete(i); } const gap = 34, cw = (w - gap * (this.cols - 1)) / this.cols; for (let i = a; i < b; i++) if (!this.live.has(i)) { const e = this.cell(this.L[i]); e.classList.add('vcell'); e.style.cssText += `;width:${cw.toFixed(1)}px;height:${this.high}px;transform:translate(${((i % this.cols) * (cw + gap)).toFixed(1)}px,${Math.floor(i / this.cols) * this.high}px)`; this.live.set(i, e); this.el.append(e); }
  }
}
/** 排序用的拼音比较 */
const zh = new Intl.Collator('zh-CN-u-co-pinyin'); export const byName = (a: Entry, b: Entry) => zh.compare(a.n, b.n);
