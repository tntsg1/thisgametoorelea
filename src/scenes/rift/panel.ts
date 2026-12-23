// 大裂谷的小面板：地面、能源储备剖面、圣盾。样式沿用界面的变量，挂在 #ui 里；离得远时不出现。
import type { World } from '../../../contracts/world.ts';
import { h } from '../../ui/dom.ts';
import { TAGS } from './energy.ts';
import { SITE } from './plan.ts';

const CSS = `.rift{right:92px;top:72px;width:auto;display:flex;flex-direction:column;align-items:flex-end;gap:2px;background:none}.rift[hidden]{display:none}.rift button{height:34px;padding:0 2px;font:400 14px/34px inherit;font-family:inherit;color:var(--fg);opacity:.86;text-shadow:0 0 2px rgba(8,9,10,.95),0 0 9px rgba(8,9,10,.85)}.rift button:hover,.rift button.on{color:var(--fg);opacity:1}.rift button.on{box-shadow:inset 0 -2px 0 var(--sig)}.rift p{margin:6px 0 0;max-width:260px;font-size:12.5px;text-align:right;color:var(--fg);text-shadow:0 0 2px rgba(8,9,10,.95),0 0 9px rgba(8,9,10,.85)}
.rtag{position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none;font-size:14px;font-weight:500;color:var(--fg);text-shadow:0 0 3px rgba(8,9,10,.8),0 0 8px rgba(8,9,10,.6);will-change:transform}`;
export class Panel {
  readonly el: HTMLElement; private store: HTMLButtonElement; private shield: HTMLButtonElement; private note = h('p', null, ''); private tags: HTMLElement[] = []; private state = '';
  constructor(private w: World, act: (k: 'store' | 'shield') => void) {
    this.store = h('button', { type: 'button', title: '剖开塬面，看地下的能源储备', onclick: () => act('store') }, '能源储备剖面') as HTMLButtonElement; this.shield = h('button', { type: 'button', title: '展开或关闭圣盾', onclick: () => act('shield') }, '展开圣盾') as HTMLButtonElement;
    this.el = h('section', { class: 'pane rift', 'aria-label': '大裂谷', hidden: true }, this.store, this.shield, this.note); document.head.append(h('style', null, CSS)); document.getElementById('ui')?.append(this.el);
  }
  update(show: boolean, store: boolean, shield: boolean) {
    if (this.el.hidden === show) this.el.hidden = !show; const key = `${show}|${store}|${shield}`; if (key !== this.state) { this.state = key; this.store.classList.toggle('on', store); this.shield.classList.toggle('on', shield); this.store.setAttribute('aria-pressed', String(store)); this.shield.setAttribute('aria-pressed', String(shield)); this.store.textContent = store ? '关闭剖面' : '能源储备剖面'; this.shield.textContent = shield ? '关闭圣盾' : '展开圣盾'; this.note.textContent = store ? '氢、氧、氯以固态存在地下，最底层引海水电解（第 447、502 章）。层数和尺寸是推测。' : shield ? '圣盾平时不展开，打仗时才打开（第 447 章）。形状是推测。' : '';
      for (const t of this.tags) t.remove(); this.tags = show && store ? TAGS.map(q => { const e = h('span', { class: 'rtag' }, q.name); document.getElementById('ui')?.append(e); return e; }) : []; }
    if (this.tags.length) { const f = this.w.site(SITE), c = this.w.camera; TAGS.forEach((q, i) => { const e = this.tags[i], p = this.w.project(f.toWorld(...q.at)), ok = p.visible && p.x > 60 && p.x < c.viewW - 60 && p.y > 20 && p.y < c.viewH - 90 && p.depth < 6000; e.style.visibility = ok ? 'visible' : 'hidden'; if (ok) e.style.transform = `translate(${(p.x + 14).toFixed(1)}px,${(p.y - 10).toFixed(1)}px)`; }); }
  }
  dispose() { this.el.remove(); for (const t of this.tags) t.remove(); this.tags = []; }
}
