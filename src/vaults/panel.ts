// 避难所的楼层选择和房间标注。样式沿用界面的变量，挂在 #ui 里。
import type { World } from '../../contracts/world.ts';
import { chapterName } from '../atlas/data.ts';
import { h, icon } from '../ui/dom.ts';
import { alive } from './spec.ts';
import type { Mode, Shelter } from './view.ts';

const CSS = `#ui:has(.vault:not([hidden])){--l:392px}#ui.has-side:has(.vault:not([hidden])){--l:432px}.vault{left:72px;top:0;bottom:0;width:320px;background:var(--ink);display:grid;grid-template-columns:84px 1fr;padding-top:20px}.vault[hidden]{display:none}.rail:has(~.vault:not([hidden])){background:var(--ink)}
.vault .lv{display:flex;flex-direction:column;padding-left:20px;overflow:auto;scrollbar-width:none}.vault .lv button{height:46px;text-align:left;font:300 24px/1 var(--num);color:var(--dim);position:relative}.vault .lv button:nth-child(-n+2){font:400 14px/1 inherit;font-family:inherit}.vault .lv button:hover{color:var(--fg)}.vault .lv button.on{color:var(--fg)}.vault .lv button.on::before{content:'';position:absolute;left:-20px;top:13px;width:2px;height:20px;background:var(--sig)}.vault .lv button.shut{opacity:.5}
.vault .tx{padding:8px 26px 20px 6px;overflow:auto;scrollbar-width:thin}.vault .tx b{display:block;font-size:22px;line-height:1.4;font-weight:500}.vault .tx small{display:block;color:var(--dim);font-size:12.5px;margin:4px 0 14px}.vault .tx p{margin:0 0 10px}
.vault .lv.tw button{height:34px;font-size:14px;font-weight:400;font-family:inherit;flex:none;white-space:nowrap}.vault .lv.tw button.on::before{top:7px}#ui button.vtag.tl{font-size:14px;font-weight:400;padding:3px 9px;background:rgba(8,9,10,.66);text-shadow:none}#ui button.vtag.tl:hover{background:var(--ink);text-decoration:none}.vline{position:absolute;left:0;top:0;height:1px;background:rgba(8,9,10,.7);transform-origin:0 0;pointer-events:none;will-change:transform}
.vtag{position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none;font-size:13px;color:var(--fg);text-shadow:0 0 3px rgba(8,9,10,.8),0 0 8px rgba(8,9,10,.6);will-change:transform}#ui button.vtag{pointer-events:auto;font-size:15px;font-weight:500}#ui button.vtag:hover{text-decoration:underline;text-underline-offset:5px}
.has-stage .vtag,.has-stage .vline{display:none}`; // 图鉴盖在上面时，避难所的房间名不能透出来

export class Panel {
  readonly el: HTMLElement; private btns = new Map<Mode, HTMLButtonElement>(); private text = h('div', { class: 'tx', 'aria-live': 'polite' }); private tags: { e: HTMLElement; at: () => [number, number, number]; w: number; line?: HTMLElement }[] = []; private key = ''; private world!: World;
  private s!: Shelter; private list = h('div', { class: 'lv', role: 'group', 'aria-label': '楼层' });
  constructor(private pick: (m: Mode) => void) { this.el = h('section', { class: 'pane vault', 'aria-label': '地下剖面', hidden: true }, this.list, this.text); void icon; }
  /** 换成另一个避难所的楼层表 */
  use(s: Shelter) { this.s = s; this.btns.clear(); this.key = '?'; /* 不留空：上一座楼的楼层名要在下一帧清掉 */ const add = (m: Mode, t: string, title: string) => { const b = h('button', { type: 'button', title, onclick: () => this.pick(m) }, t); this.btns.set(m, b); return b; }; this.list.replaceChildren(s.spec.tower ? add('off', '外观', '关上剖面，看整座楼的外观') : add('off', '地面', '关闭剖面，回到地面'), add('all', '全貌', s.spec.sub + '的剖面，可以绕着看'), ...s.spec.levels.map(l => add(l.k, l.tag, l.name)), ...s.spec.tower ? [h('button', { type: 'button', title: '整套设计图纸：立面、剖面和每层平面', onclick: () => this.world.emit('open', { panel: 'plans', arg: s.spec.id + (typeof s.mode === 'number' ? ':l' + s.mode : '') }) }, '图纸')] : []); const n = s.spec.noun ?? '楼层'; this.list.classList.toggle('tw', !!s.spec.tower); this.list.setAttribute('aria-label', n); this.el.setAttribute('aria-label', s.spec.title + n); }
  attach(w: World) { this.world = w; document.head.append(h('style', null, CSS)); document.getElementById('ui')!.append(this.el); }
  /** 面板盖住左边多宽，占画面高度的几分之几。窄屏不让 */
  cover() { return innerWidth > 900 ? 392 / innerHeight : 0; }
  update(show: boolean) {
    const { s, world: w } = this; if (!s) return; const cur: Mode = s.inside || s.mode; if (this.el.hidden === show) this.el.hidden = !show; const key = show ? `${cur}|${s.mode}|${w.chapter}|${s.inside}` : ''; if (key !== this.key) { this.key = key; if (show) this.fill(cur); else { for (const t of this.tags) { t.e.remove(); t.line?.remove(); } this.tags = []; } }
    if (s.spec.tower && !s.spec.tower.apart && cur === 'all' && show) { this.column(); return; }
    const taken: number[][] = []; for (const t of this.tags) { const [x, y, z] = t.at(), p = w.project(s.site.toWorld(x + s.cx, y + s.base, z + s.cz) as any), hw = (t.w ||= t.e.offsetWidth) / 2; const ok = p.visible && p.x > hw && p.x < w.camera.viewW - hw && p.y > 12 && p.y < w.camera.viewH - 90 && p.depth < (s.inside ? 38 : (s.spec.tower?.apart ? 2400 : 900) * s.big) && !taken.some(q => Math.abs(q[0] - p.x) < q[2] + hw + 4 && Math.abs(q[1] - p.y) < 20); t.e.style.visibility = ok ? 'visible' : 'hidden'; if (ok) { taken.push([p.x, p.y, hw]); t.e.style.transform = `translate(${(p.x - hw).toFixed(1)}px,${(p.y - 11).toFixed(1)}px)`; } }
  }
  /** 整栋楼的楼层名：在楼的右边排成一列，挤在一起的上下推开，用细线连到那一层 */
  private column() {
    const { s, world: w } = this, q = this.tags.map(t => { const [x, y, z] = t.at(), p = w.project(s.site.toWorld(x + s.cx, y + s.base, z + s.cz) as any); return { t, x: p.x, y: p.y, at: p.y, ok: p.visible && p.y > -40 && p.y < w.camera.viewH + 40 }; }), v = q.filter(e => e.ok).sort((a, b) => a.y - b.y), X = Math.min(w.camera.viewW - 210, Math.max(...v.map(e => e.x)) + 46), top = 26, end = w.camera.viewH - 96, gap = Math.min(27, (end - top) / Math.max(1, v.length));
    for (let n = 0; n < 60; n++) { let moved = false; for (let i = 1; i < v.length; i++) { const d = gap - (v[i].at - v[i - 1].at); if (d > .2) { v[i].at += d / 2; v[i - 1].at -= d / 2; moved = true; } } for (const e of v) e.at = Math.min(end, Math.max(top, e.at)); if (!moved) break; } for (let i = 1; i < v.length; i++) v[i].at = Math.max(v[i].at, v[i - 1].at + gap);
    for (const e of q) { const l = e.t.line!, c = e.t.e; c.style.visibility = l.style.visibility = e.ok && gap > 15 ? 'visible' : 'hidden'; if (!e.ok) continue; const dx = X - 2 - e.x, dy = e.at - e.y; c.style.transform = `translate(${X.toFixed(1)}px,${(e.at - 12).toFixed(1)}px)`; l.style.width = Math.hypot(dx, dy).toFixed(1) + 'px'; l.style.transform = `translate(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`; }
  }
  private fill(cur: Mode) {
    const { s, world: w } = this, ch = w.chapter, { levels: LEVELS, rooms: ROOMS, about: ABOUT, title, sub, note } = s.spec; for (const [m, b] of this.btns) { b.classList.toggle('on', m === cur); b.setAttribute('aria-pressed', String(m === cur)); if (typeof m === 'number') b.hidden = !alive(LEVELS[m - 1], ch); if (typeof m === 'number') b.classList.toggle('shut', ch < LEVELS[m - 1].open); } for (const t of this.tags) { t.e.remove(); t.line?.remove(); } this.tags = []; const tw = !!s.spec.tower;
    const L = typeof cur === 'number' ? LEVELS[cur - 1] : undefined; if (L) { const shut = ch < L.open; this.text.replaceChildren(h('b', null, L.name), h('small', null, tw && L.say ? L.say : `地下 ${-L.y} 米（推测）· ${L.say ? L.say : shut ? `这一章还没有开放，第 ${L.open} 章开放` : `第 ${L.open} 章起可以进入`}`), h('p', null, ABOUT[L.k])); }
    else this.text.replaceChildren(h('b', null, title), h('small', null, `${sub} · ${chapterName(ch)}`), h('p', null, tw ? '拖动可以绕着看，剖面始终朝向镜头。点楼层名，可以掀开上面的楼层，从上往下看这一层；再拉近就走进去。' : cur === 'all' ? '拖动可以绕着看，剖面始终朝向镜头。' + (s.spec.noun ? `选择${s.spec.noun}可以单独看这一段。` : '选择楼层可以从上往下看这一层。') : `选择“全貌”或${s.spec.noun ?? '楼层'}查看地下。`), h('p', null, note));
    const ui = this.el.parentElement!, tag = (e: HTMLElement, at: () => [number, number, number]) => { ui.insertBefore(e, this.el); const line = tw && cur === 'all' && !s.spec.tower!.apart /* 几座分开的楼：名字直接标在各自的楼上 */ ? h('i', { class: 'vline' }) : undefined; if (line) ui.insertBefore(line, this.el); this.tags.push({ e, at, w: 0, line }); };
    if (L) for (const [n, x, z, a, b, y] of ROOMS[L.k] ?? []) { if (ch < (a ?? -9) || ch > (b ?? 1e9)) continue; tag(h('span', { class: 'vtag' }, n), () => [x, L.y + (y ?? 2.6), z]); } else if (cur === 'all') for (const l of LEVELS) if (alive(l, ch)) tag(h('button', { class: tw ? 'vtag tl' : 'vtag', type: 'button', onclick: () => this.pick(l.k) }, l.name), () => s.edge(l.k));
  }
}
