// 长页面的目录：右边缘一条细线，每一节是线上一个点。看到哪一节，蓝点就滑到哪里；鼠标靠过去，各节的名字展开，点一下过去。
import { h } from '../../ui/dom.ts';
import { calm } from './motion.ts';

export const glide = (view: HTMLElement, e: HTMLElement) => { const y = e.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - 26; view.scrollTo({ top: y, behavior: calm() ? 'auto' : 'smooth' }); };
export class Rail {
  readonly el = h('nav', { class: 'rl', 'aria-label': '本页目录', hidden: true }); private H: HTMLElement[] = []; private B: HTMLElement[] = []; private on = -1; private view?: HTMLElement; private dot = h('i'); private tick = 0;
  /** 文章页自己的目录也跟着亮 */ then?: (i: number) => void;
  set(view: HTMLElement) {
    this.view = view; this.on = -1; this.H = [...view.querySelectorAll<HTMLElement>('.ep h2,.wh')].filter(e => e.offsetHeight && !e.closest('.now2')); const many = this.H.length > 3 && view.scrollHeight > view.clientHeight * 1.9; this.el.hidden = !many; this.B = []; if (!many) { this.el.replaceChildren(); return; }
    this.B = this.H.map(e => h('button', { onclick: () => glide(view, e) }, h('span', null, e.textContent!))); this.el.replaceChildren(this.dot, ...this.B); this.el.style.setProperty('--n', String(this.B.length)); view.addEventListener('scroll', () => this.look(), { passive: true }); this.look();
  }
  private look() { cancelAnimationFrame(this.tick); this.tick = requestAnimationFrame(() => { const v = this.view; if (!v || !this.B.length) return; const y = v.getBoundingClientRect().top + Math.min(160, v.clientHeight * .3); let k = 0; if (v.scrollTop + v.clientHeight > v.scrollHeight - 4) k = this.H.length - 1; else this.H.forEach((e, i) => { if (e.getBoundingClientRect().top < y) k = i; }); if (k === this.on) return; this.on = k; this.dot.style.setProperty('--k', String(k)); this.B.forEach((b, i) => b.classList.toggle('on', i === k)); this.then?.(k); }); }
}
