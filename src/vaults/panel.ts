// 避难所的楼层选择和房间标注。样式沿用界面的变量，挂在 #ui 里。
import type { World } from '../../contracts/world.ts';
import { chapterName } from '../atlas/data.ts';
import { h, icon } from '../ui/dom.ts';
import { alive } from './spec.ts';
import type { Mode, Shelter } from './view.ts';

const CSS = `#ui:has(.vault:not([hidden])){--l:392px}#ui.has-side:has(.vault:not([hidden])){--l:432px}.vault{left:72px;top:0;bottom:0;width:320px;background:var(--ink);display:grid;grid-template-columns:84px 1fr;padding-top:20px}.vault[hidden]{display:none}.rail:has(~.vault:not([hidden])){background:var(--ink)}
.vault .lv{display:flex;flex-direction:column;padding-left:20px;overflow:auto;scrollbar-width:none}.vault .lv button{height:46px;text-align:left;font:300 24px/1 var(--num);color:var(--dim);position:relative}.vault .lv button:nth-child(-n+2){font:400 14px/1 inherit;font-family:inherit}.vault .lv button:hover{color:var(--fg)}.vault .lv button.on{color:var(--fg)}.vault .lv button.on::before{content:'';position:absolute;left:-20px;top:13px;width:2px;height:20px;background:var(--sig)}.vault .lv button.shut{opacity:.5}
.vault .tx{padding:8px 26px 20px 6px;overflow:auto;scrollbar-width:thin}.vault .tx b{display:block;font-size:22px;line-height:1.4;font-weight:500}.vault .tx small{display:block;color:var(--dim);font-size:12.5px;margin:4px 0 14px}.vault .tx p{margin:0 0 10px}
.vtag{position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none;font-size:13px;color:var(--fg);text-shadow:0 0 3px rgba(8,9,10,.8),0 0 8px rgba(8,9,10,.6);will-change:transform}#ui button.vtag{pointer-events:auto;font-size:15px;font-weight:500}#ui button.vtag:hover{text-decoration:underline;text-underline-offset:5px}
.has-stage .vtag{display:none}`; // 图鉴盖在上面时，避难所的房间名不能透出来

export class Panel {
  readonly el: HTMLElement; private btns = new Map<Mode, HTMLButtonElement>(); private text = h('div', { class: 'tx', 'aria-live': 'polite' }); private tags: { e: HTMLElement; at: () => [number, number, number]; w: number }[] = []; private key = ''; private world!: World;
  private s!: Shelter; private list = h('div', { class: 'lv', role: 'group', 'aria-label': '楼层' });
  constructor(private pick: (m: Mode) => void) { this.el = h('section', { class: 'pane vault', 'aria-label': '地下剖面', hidden: true }, this.list, this.text); void icon; }
  /** 换成另一个避难所的楼层表 */
  use(s: Shelter) { this.s = s; this.btns.clear(); this.key = ''; const add = (m: Mode, t: string, title: string) => { const b = h('button', { type: 'button', title, onclick: () => this.pick(m) }, t); this.btns.set(m, b); return b; }; this.list.replaceChildren(add('off', '地面', '关闭剖面，回到地面'), add('all', '全貌', s.spec.sub + '的剖面，可以绕着看'), ...s.spec.levels.map(l => add(l.k, l.tag, l.name))); const n = s.spec.noun ?? '楼层'; this.list.setAttribute('aria-label', n); this.el.setAttribute('aria-label', s.spec.title + n); }
  attach(w: World) { this.world = w; document.head.append(h('style', null, CSS)); document.getElementById('ui')!.append(this.el); }
  /** 面板盖住左边多宽，占画面高度的几分之几。窄屏不让 */
  cover() { return innerWidth > 900 ? 392 / innerHeight : 0; }
  update(show: boolean) {
    const { s, world: w } = this; if (!s) return; const cur: Mode = s.inside || s.mode; if (this.el.hidden === show) this.el.hidden = !show; const key = show ? `${cur}|${s.mode}|${w.chapter}|${s.inside}` : ''; if (key !== this.key) { this.key = key; if (show) this.fill(cur); else { for (const t of this.tags) t.e.remove(); this.tags = []; } }
    const taken: number[][] = []; for (const t of this.tags) { const [x, y, z] = t.at(), p = w.project(s.site.toWorld(x + s.cx, y + s.base, z + s.cz) as any), hw = (t.w ||= t.e.offsetWidth) / 2; const ok = p.visible && p.x > hw && p.x < w.camera.viewW - hw && p.y > 12 && p.y < w.camera.viewH - 90 && p.depth < (s.inside ? 38 : 900 * s.big) && !taken.some(q => Math.abs(q[0] - p.x) < q[2] + hw + 4 && Math.abs(q[1] - p.y) < 20); t.e.style.visibility = ok ? 'visible' : 'hidden'; if (ok) { taken.push([p.x, p.y, hw]); t.e.style.transform = `translate(${(p.x - hw).toFixed(1)}px,${(p.y - 11).toFixed(1)}px)`; } }
  }
  private fill(cur: Mode) {
    const { s, world: w } = this, ch = w.chapter, { levels: LEVELS, rooms: ROOMS, about: ABOUT, title, sub, note } = s.spec; for (const [m, b] of this.btns) { b.classList.toggle('on', m === cur); b.setAttribute('aria-pressed', String(m === cur)); if (typeof m === 'number') b.hidden = !alive(LEVELS[m - 1], ch); if (typeof m === 'number') b.classList.toggle('shut', ch < LEVELS[m - 1].open); } for (const t of this.tags) t.e.remove(); this.tags = [];
    const L = typeof cur === 'number' ? LEVELS[cur - 1] : undefined; if (L) { const shut = ch < L.open; this.text.replaceChildren(h('b', null, L.name), h('small', null, `地下 ${-L.y} 米（推测）· ${L.say ? L.say : shut ? `这一章还没有开放，第 ${L.open} 章开放` : `第 ${L.open} 章起可以进入`}`), h('p', null, ABOUT[L.k])); }
    else this.text.replaceChildren(h('b', null, title), h('small', null, `${sub} · ${chapterName(ch)}`), h('p', null, cur === 'all' ? '拖动可以绕着看，剖面始终朝向镜头。' + (s.spec.noun ? `选择${s.spec.noun}可以单独看这一段。` : '选择楼层可以从上往下看这一层。') : `选择“全貌”或${s.spec.noun ?? '楼层'}查看地下。`), h('p', null, note));
    const ui = this.el.parentElement!, tag = (e: HTMLElement, at: () => [number, number, number]) => { ui.insertBefore(e, this.el); this.tags.push({ e, at, w: 0 }); };
    if (L) for (const [n, x, z, a, b] of ROOMS[L.k] ?? []) { if (ch < (a ?? -9) || ch > (b ?? 1e9)) continue; tag(h('span', { class: 'vtag' }, n), () => [x, L.y + 2.6, z]); } else if (cur === 'all') for (const l of LEVELS) if (alive(l, ch)) tag(h('button', { class: 'vtag', type: 'button', onclick: () => this.pick(l.k) }, l.name), () => s.edge(l.k));
  }
}
