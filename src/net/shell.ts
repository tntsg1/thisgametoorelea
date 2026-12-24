// 端点云的窗口：标签页、地址栏、前进后退、打开和收起。左侧占六成，点展开后铺满。
import * as showroom from '../gallery/index.ts';
import type { World } from '../../contracts/world.ts';
import { h, icon } from '../ui/dom.ts';
import { me, num, onMe, type Ctx, type Page, type Shot, type Site } from './core.ts';
import { CSS } from './look.ts';
import { FX_CSS } from './fx/style.ts';
import { City, type Look } from './fx/city.ts';
import { Motion, reveal, split } from './fx/motion.ts';
import { Photo } from './fx/photo.ts';

interface Tab { hist: string[]; i: number; top: number[]; el?: HTMLButtonElement; title: string }
export interface Shell { open(url?: string): void; hide(): void; readonly on: boolean; tick(t: number): void; /** 每帧一次：特效 */ frame(dt: number): void; redraw(): void; url(): string }
const HOME = '首页', SCHEME = '端点://';

export function shell(world: World, sites: Site[], play: (id: string) => void): Shell {
  const root = document.getElementById('ui')!; document.head.append(h('style', null, CSS + FX_CSS)); let on = false, full = false, page: Page | undefined, t0 = 0;
  const tabs: Tab[] = [{ hist: [HOME], i: 0, top: [0], title: HOME }]; let cur = tabs[0];
  const find = (s: string) => { const k = s.trim().toLowerCase(); return sites.find(x => x.id === k || x.name === s.trim() || x.alias?.some(a => a.toLowerCase() === k)); };

  // ── 外框
  const tabsEl = h('div', { class: 'tabs', role: 'tablist' }), back = h('button', { title: '后退', 'aria-label': '后退', onclick: () => step(-1) }, icon('left')), fore = h('button', { title: '前进', 'aria-label': '前进', onclick: () => step(1) }, icon('right')), again = h('button', { title: '刷新', 'aria-label': '刷新', onclick: () => show(true) }, icon('again'));
  const input = h('input', { type: 'text', 'aria-label': '地址或搜索', spellcheck: false, autocomplete: 'off' }), sug = h('div', { class: 'sug', hidden: true }), form = h('form', { onsubmit: (e: Event) => { e.preventDefault(); const v = input.value, p = sug.querySelector<HTMLElement>('.on'); input.blur(); p ? p.click() : enter(v); } }, h('b', null, SCHEME), input, sug);
  const who = h('div', { class: 'who' }), stage = h('div', { class: 'deskt' });
  const blank = () => h('div', { class: 'view', tabIndex: -1 }); let view = blank(); const wide = h('button', { class: 'ctl', onclick: () => size(!full) });
  const box = h('section', { class: 'net', 'aria-label': '端点云' }, h('div', { class: 'bar' }, tabsEl, h('button', { class: 'ctl', title: '新标签页', 'aria-label': '新标签页', onclick: () => add(HOME) }, icon('plus')), wide, h('button', { class: 'ctl', title: '收起端点云（Esc）', 'aria-label': '收起端点云', onclick: () => hide() }, icon('close'))), h('div', { class: 'addr' }, back, fore, again, form, who), stage);
  const fx = new Motion(box), photo = new Photo(box); let city: City | undefined, still = () => {}; stage.append(view); box.append(fx.el);
  /** 把用线画的城放进这一页 */ const scene = (el: HTMLElement, v: Look) => { try { city ??= new City(world, u => go(u)); city.mount(el, v, Math.floor(world.chapter)); } catch (e) { console.error('端点云的城', e); el.classList.add('none'); } };
  // 在窗口里打字时，不触发地图的快捷键
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); if (!sug.hidden) { sug.hidden = true; input.blur(); } else if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) (document.activeElement as HTMLElement).blur(); else hide(); } else if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); });
  const badge = () => { const n = me.mails.filter(m => !m.read).length; who.replaceChildren(h('button', { onclick: () => go('信箱') }, '信箱', n ? h('span', { class: 'dot' }, String(n)) : ''), h('button', { onclick: () => go('市民中心/我的') }, h('b', null, num(me.cr)), ' Cr')); }; onMe(() => { if (on) badge(); });
  const width = () => Math.max(700, Math.min(innerWidth - 60, Math.round(innerWidth * .6))), fit = () => document.documentElement.style.setProperty('--nw', (on ? width() : 72) + 'px'); addEventListener('resize', () => { fit(); fx.resize(); });
  const size = (f: boolean) => { full = f; root.classList.toggle('net-full', on && f); wide.title = f ? '缩小到左侧' : '铺满'; wide.setAttribute('aria-label', wide.title); wide.replaceChildren(icon(f ? 'side' : 'full')); };

  // ── 地址补全
  const suggest = () => { const v = input.value.trim(); const hit = sites.filter(s => s.from === undefined || s.from <= world.chapter).filter(s => !v || s.name.includes(v) || s.alias?.some(a => a.toLowerCase().includes(v.toLowerCase()))).slice(0, 7); sug.replaceChildren(...hit.map((s, i) => h('button', { type: 'button', class: v && !i ? 'on' : '', onmousedown: (e: Event) => e.preventDefault(), onclick: () => { sug.hidden = true; go(s.name); } }, h('b', null, s.name), h('small', null, s.desc))), ...(v ? [h('button', { type: 'button', class: hit.length ? '' : 'on', onmousedown: (e: Event) => e.preventDefault(), onclick: () => { sug.hidden = true; go('搜索/' + v); } }, '搜索“' + v + '”')] : [])); sug.hidden = false; };
  input.addEventListener('focus', () => { input.select(); suggest(); }); input.addEventListener('input', suggest); input.addEventListener('blur', () => { sug.hidden = true; paint(); });
  input.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); const l = [...sug.children], i = l.findIndex(x => x.classList.contains('on')), n = (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l.forEach((x, k) => x.classList.toggle('on', k === n)); });
  const enter = (v: string) => { v = v.replace(/^[^:/]*:\/\//, '').trim(); if (!v) return go(HOME); const [s] = v.split('/'); find(s) ? go(v) : go('搜索/' + v.replace(/\//g, ' ')); };

  // ── 页面
  const url = () => cur.hist[cur.i];
  const paint = () => { const u = url(), p = u.split('/').filter(Boolean); if (document.activeElement !== input) input.value = [find(p[0])?.name ?? p[0], ...p.slice(1)].join('/'); back.disabled = cur.i === 0; fore.disabled = cur.i >= cur.hist.length - 1;
    tabsEl.replaceChildren(...tabs.map(t => h('div', { class: 'tab' + (t === cur ? ' on' : '') }, h('button', { role: 'tab', 'aria-selected': String(t === cur), title: t.title, onclick: () => { if (t !== cur) { keep(); cur = t; show(false, 1); } } }, t.title), tabs.length > 1 ? h('button', { class: 'cl', 'aria-label': '关闭标签页', onclick: () => shut(t) }, icon('close')) : ''))); };
  const keep = () => { cur.top[cur.i] = view.scrollTop; };
  const lost = (u: string): Page => ({ title: '没有这个地址', el: h('div', { class: 'pg' }, h('div', { class: 'err' }, h('div', { class: 'huge' }, '断点'), h('h2', { style: 'margin:16px 0 8px' }, '这条线的末端没有东西'), h('p', { class: 'g' }, `“${u}”不存在，可能是地址写错了，或者这个站还没有开。`), h('div', { class: 'row', style: 'margin-top:24px' }, h('button', { class: 'bt p', onclick: () => go(HOME) }, '回首页')))) });
  const ctx = (): Ctx => ({ world, ch: Math.max(1, Math.floor(world.chapter)), url: url(), go, redraw: () => show(true), place: id => { aside(); if (full) size(false); world.emit('select', id); root.dispatchEvent(new CustomEvent('net-place', { detail: id })); }, cam: fly, toast, hide, play, city: () => city });
  /** 要看地图时，白色展厅让开 */ const aside = () => { if (showroom.shown()) showroom.hide(); };
  const fly = (s: Shot) => { aside(); if (full) size(false); if (s.hour !== undefined) world.set({ hour: s.hour }); void world.flyTo(s.ll ? { lon: s.ll[0], lat: s.ll[1], distance: s.dist, tilt: s.tilt, heading: s.heading, seconds: s.seconds } : { siteKey: s.site ?? 'll:123.3,31.2', x: s.xz![0], z: s.xz![1], y: s.y, distance: s.dist, tilt: s.tilt, heading: s.heading, seconds: s.seconds }); };
  let tt = 0; const toast = (s: string) => { const e = root.querySelector('.toast'); if (!e) return; e.textContent = s; e.classList.add('on'); clearTimeout(tt); tt = window.setTimeout(() => e.classList.remove('on'), 2600); };
  /** stay：原地重画。dir：1 往前，-1 往回，0 换标签页 */
  const show = (stay = false, dir = 1) => {
    if (!on) return; const u = url(), p = u.split('/').filter(Boolean), s = find(p[0] ?? HOME), at = stay ? view.scrollTop : cur.top[cur.i] ?? 0, first = !view.firstChild; page?.leave?.(); page = undefined; const old = view; if (!stay && !first) { view = blank(); }
    try { page = s && (s.from === undefined || s.from <= world.chapter) ? s.page(p.slice(1).map(x => { try { return decodeURIComponent(x); } catch { return x; } }), ctx()) : lost(u); } catch (e) { console.error('端点云', u, e); page = lost(u); }
    cur.title = page.title; for (const m of page.el.querySelectorAll('.meta')) for (const n of [...m.childNodes]) if (n.nodeType === 3) n.replaceWith(h('span', null, n.textContent ?? '')); still(); view.replaceChildren(page.el); const P = page;
    if (view !== old) { stage.append(view); view.scrollTop = at; if (P.scene) scene(...P.scene); else city?.unmount(); fx.attach(view); still = reveal(view, dir < 0 ? 0 : 170); fx.swap(old, view, dir < 0, () => {}); } else { view.scrollTop = at; if (P.scene) scene(...P.scene); else city?.unmount(); fx.attach(view); if (stay) { view.querySelectorAll<HTMLElement>('h1').forEach(split); view.classList.add('still'); } else { view.classList.remove('still'); still = reveal(view, 120); } } paint(); badge();
  };
  const go = (u: string, tab = false) => { u = u.replace(/^端点:\/\//, ''); if (tab) return add(u, false); keep(); if (u === url()) return show(true); cur.hist.splice(cur.i + 1); cur.top.splice(cur.i + 1); cur.hist.push(u); cur.i++; if (cur.hist.length > 60) { cur.hist.shift(); cur.top.shift(); cur.i--; } show(); };
  const step = (d: number) => { const n = cur.i + d; if (n < 0 || n >= cur.hist.length) return; keep(); cur.i = n; fx.from = [d < 0 ? 40 : 74, 63]; show(false, d); };
  const add = (u: string, front = true) => { const t: Tab = { hist: [u], i: 0, top: [0], title: u.split('/').slice(-1)[0] }; if (tabs.length > 7) tabs.splice(tabs.findIndex(x => x !== cur), 1); tabs.push(t); if (front) { keep(); cur = t; show(); } else paint(); };
  const shut = (t: Tab) => { const i = tabs.indexOf(t); tabs.splice(i, 1); if (t === cur) { cur = tabs[Math.max(0, i - 1)]; show(); } else paint(); };
  const hide = () => { if (!on) return; keep(); page?.leave?.(); page = undefined; city?.unmount(); photo.drop(); view = blank(); stage.replaceChildren(view); on = false; box.remove(); root.classList.remove('has-net', 'net-full'); fit(); root.dispatchEvent(new CustomEvent('net-shut')); };
  const open = (u?: string) => { if (!on) { on = true; root.append(box); root.classList.add('has-net'); fit(); size(full); if (!u) return show(); } if (u) { if (u === url()) show(true); else go(u); } };
  let last = 0; size(false); root.addEventListener('net-hide', () => hide());
  return { open, hide, get on() { return on; }, url, redraw: () => show(true), tick(t) { if (on && page?.tick && t - last > .1) { last = t; page.tick(t); } }, frame(dt) { if (!on) return; if (city?.mounted) { const H = city.mounted.clientHeight || 1; city.scroll = view.scrollTop / H; city.frame(dt); } page?.frame?.(dt); photo.frame(dt); fx.frame(dt); } };
}
