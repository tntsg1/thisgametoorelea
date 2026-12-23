// 避难所的楼层选择和房间标注。样式沿用界面的变量，挂在 #ui 里。
import type { World } from '../../contracts/world.ts';
import { chapterName } from '../atlas/data.ts';
import { h, icon } from '../ui/dom.ts';
import { ABOUT, LEVELS, ROOMS } from './v404.ts';
import type { Mode, Shelter } from './view.ts';

const CSS = `.vault{left:14px;bottom:14px;width:336px;display:grid;grid-template-columns:76px 1fr;max-height:calc(100% - 462px);min-height:292px}.vault[hidden]{display:none}
.vault .lv{display:flex;flex-direction:column;border-right:1px solid var(--line);padding:4px;gap:1px;overflow:auto;scrollbar-width:none}.vault .lv button{flex:1 1 28px;min-height:26px;border-radius:2px;font:13px/1 var(--num);color:var(--fg)}.vault .lv button:hover{background:var(--bg2)}.vault .lv button.on{background:var(--bg2);color:var(--amb);box-shadow:inset 2px 0 var(--amb)}.vault .lv button.shut{color:var(--dim);opacity:.7}
.vault .tx{padding:9px 14px 10px;overflow:auto;scrollbar-width:thin;font-size:13px;line-height:1.6}.vault .tx b{display:block;font-size:15px;line-height:1.4;margin-left:-7px}.vault .tx b::before{content:'【';color:var(--hi);font-weight:400}.vault .tx b::after{content:'】';color:var(--hi);font-weight:400}.vault .tx small{display:block;color:var(--dim);font-size:12.5px;margin:1px 0 5px}.vault .tx p{margin:0 0 6px}
.vtag{position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none;font-size:13px;color:var(--fg);text-shadow:0 0 3px var(--ink),0 0 3px var(--ink),0 0 5px var(--ink);will-change:transform}#ui button.vtag{pointer-events:auto;background:var(--bg);border-bottom:1.5px solid var(--edge);padding:1px 9px;text-shadow:none}#ui button.vtag:hover{background:var(--bg2);color:var(--amb)}
#ui:has(.vault:not([hidden])) .side{max-height:calc(100% - 334px)}@media(max-height:770px){.vault{left:78px;max-height:none}}@media(max-width:1180px){.vault{bottom:100px}#ui:has(.vault:not([hidden])) .side{max-height:calc(100% - 478px)}}`;

export class Panel {
  readonly el: HTMLElement; private btns = new Map<Mode, HTMLButtonElement>(); private text = h('div', { class: 'tx', 'aria-live': 'polite' }); private tags: { e: HTMLElement; at: () => [number, number, number]; w: number }[] = []; private key = ''; private world!: World;
  constructor(private s: Shelter, pick: (m: Mode) => void) {
    const list = h('div', { class: 'lv', role: 'group', 'aria-label': '楼层' }); const add = (m: Mode, t: string, title: string) => { const b = h('button', { type: 'button', title, onclick: () => pick(m) }, t); this.btns.set(m, b); list.append(b); };
    add('off', '地面', '关闭剖面，回到地面'); add('all', '全貌', '七层阶梯剖面，可以绕着看'); for (const l of LEVELS) add(l.k, 'B' + l.k, l.name); this.pick = pick; this.el = h('section', { class: 'pane vault', 'aria-label': '404 号避难所楼层', hidden: true }, list, this.text); void icon;
  }
  private pick: (m: Mode) => void;
  attach(w: World) { this.world = w; document.head.append(h('style', null, CSS)); document.getElementById('ui')!.append(this.el); }
  update(show: boolean) {
    const { s, world: w } = this, cur: Mode = s.inside || s.mode; if (this.el.hidden === show) this.el.hidden = !show; const key = show ? `${cur}|${s.mode}|${w.chapter}|${s.inside}` : ''; if (key !== this.key) { this.key = key; if (show) this.fill(cur); else { for (const t of this.tags) t.e.remove(); this.tags = []; } }
    const taken: number[][] = []; for (const t of this.tags) { const [x, y, z] = t.at(), p = w.project(s.site.toWorld(x + s.cx, y + s.base, z + s.cz) as any), hw = (t.w ||= t.e.offsetWidth) / 2; const ok = p.visible && p.x > hw && p.x < w.camera.viewW - hw && p.y > 12 && p.y < w.camera.viewH - 90 && p.depth < (s.inside ? 38 : 900) && !taken.some(q => Math.abs(q[0] - p.x) < q[2] + hw + 4 && Math.abs(q[1] - p.y) < 20); t.e.style.visibility = ok ? 'visible' : 'hidden'; if (ok) { taken.push([p.x, p.y, hw]); t.e.style.transform = `translate(${(p.x - hw).toFixed(1)}px,${(p.y - 11).toFixed(1)}px)`; } }
  }
  private fill(cur: Mode) {
    const { s, world: w } = this, ch = w.chapter; for (const [m, b] of this.btns) { b.classList.toggle('on', m === cur); b.setAttribute('aria-pressed', String(m === cur)); if (typeof m === 'number') b.classList.toggle('shut', ch < LEVELS[m - 1].open); } for (const t of this.tags) t.e.remove(); this.tags = [];
    const L = typeof cur === 'number' ? LEVELS[cur - 1] : undefined; if (L) { const shut = ch < L.open; this.text.replaceChildren(h('b', null, L.name), h('small', null, `地下 ${-L.y} 米（推测）· ${shut ? `这一章还没有开放，第 ${L.open} 章开放` : `第 ${L.open} 章${L.k === 1 ? '登场' : '开放'}`}`), h('p', null, ABOUT[L.k])); }
    else this.text.replaceChildren(h('b', null, '404 号避难所'), h('small', null, `地下七层 · ${chapterName(ch)}`), h('p', null, cur === 'all' ? '拖动可以绕着看，剖面始终朝向镜头。选择楼层可以从上往下看这一层。' : '入口在疗养院大厅里的升降梯。选择“全貌”或楼层查看地下。'), h('p', null, '楼层布局按原文，尺寸和深度是推测，原文写明越往下面积越大（第 187 章）。'));
    const ui = this.el.parentElement!, tag = (e: HTMLElement, at: () => [number, number, number]) => { ui.insertBefore(e, this.el); this.tags.push({ e, at, w: 0 }); };
    if (L) for (const [n, x, z, a, b] of ROOMS[L.k]) { if (ch < (a ?? -9) || ch > (b ?? 1e9)) continue; tag(h('span', { class: 'vtag' }, n), () => [x, L.y + 2.6, z]); } else if (cur === 'all') for (const l of LEVELS) tag(h('button', { class: 'vtag', type: 'button', onclick: () => this.pick(l.k) }, l.name), () => s.edge(l.k));
  }
}
