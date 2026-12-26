// 端点云的时间：平时是导航右边的一行字，点开是一条全书的时间线。拖到哪一章，端点云和地图就是哪一章。
import { chapterName } from '../atlas/data.ts';
import { h, icon } from '../ui/dom.ts';
import { dated } from './feed.ts';
import { yearOf } from './core.ts';
import { kindOf, LAST, since } from './db.ts';
import { tap } from './env.ts';
import { roll } from './fx/motion.ts';
import { Strip } from './fx/spectrum.ts';

export class Clock {
  /** 导航里的那一行 */ readonly now = h('span', { class: 'n' }); readonly el: HTMLElement; private strip: Strip; private name = h('b'); private era = h('span', { class: 'g' }); private n = h('span'); private y = h('small'); private ch = 1;
  constructor(set: (ch: number) => void) {
    const E = kindOf('event').filter(e => e.i.slice(0, 4) !== 'e_p_'), go = (q: number) => set(Math.max(1, Math.min(LAST, q))); this.strip = new Strip([...new Set(E.map(since))], LAST, go);
    this.now.append('第 ', this.n, ' 章', this.y);
    this.el = h('div', { class: 'clock drop', hidden: true }, h('div', { class: 'row' }, this.name, this.era, h('span', { class: 'sp' }), h('button', { class: 'st', title: '上一章', 'aria-label': '上一章', onclick: () => go(this.ch - 1) }, icon('left')), h('button', { class: 'st', title: '下一章', 'aria-label': '下一章', onclick: () => go(this.ch + 1) }, icon('right'))), this.strip.el, h('p', { class: 'g s' }, tap('按住蓝点拖。端点云和地图一起换到那一章，那一章以后的事不会出现。', '左右拖。拖到哪一章，端点云就是哪一章，后面的事不会出现。')));
    this.el.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); go(this.ch + d); } });
  }
  set(ch: number) { this.ch = ch; const y = dated(yearOf(ch)).replace(/ \d+ 月$/, ''); roll(this.n, String(ch).padStart(String(ch).length, '0'), 0); this.y.textContent = y; this.name.textContent = chapterName(ch); this.era.textContent = dated(yearOf(ch)); this.strip.set(ch); }
  frame(dt: number) { if (!this.el.hidden) this.strip.frame(dt); }
}
