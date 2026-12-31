// 端点云的窗口：标签页、地址栏、前进后退、打开和收起。左侧占六成，点展开后铺满。
import * as showroom from '../gallery/index.ts';
import type { World } from '../../contracts/world.ts';
import { h, icon } from '../ui/dom.ts';
import { PHONE } from './env.ts';
import { seeOn } from './sites/globe.ts';
import { me, num, onMe, type Ctx, type Page, type Shot, type Site } from './core.ts';
import { CSS } from './look.ts';
import { FX_CSS } from './fx/style.ts';
import { FOOD_CSS } from './takeout/style.ts';
import { DB_CSS } from './fx/dbstyle.ts';
import { WIKI_CSS } from './fx/wikistyle.ts';
import { City, SITES3, type Look, type Mark } from './fx/city.ts';
import { earth } from './fx/earth.ts';
import { spot, spotLL } from '../atlas/places.ts';
import { calm, Cursor, fold, Motion, reveal, type Way } from './fx/motion.ts';
import { setCalm } from '../ui/motion.ts';
import { Clock } from './clock.ts';
import { Peek } from './fx/peek.ts';
import { Rail } from './fx/rail.ts';
import { pluck } from './fx/pane.ts';
import { Photo } from './fx/photo.ts';
import { briefAt, lookup, nameAt, SITE, urlOf } from './db.ts';
import { named } from './crest.ts';
import { seekLater } from './article.ts';
import { kept, note, toggle } from './mine.ts';
import { PLAZA_CSS } from './fx/plazastyle.ts';
import { avatar } from './faces.ts';
import { greet, login, onSelf, real, who as self } from './plaza.ts';

interface Tab { hist: string[]; i: number; top: number[]; el?: HTMLButtonElement; title: string }
export interface Shell { open(url?: string): void; hide(): void; readonly on: boolean; tick(t: number): void; /** 每帧一次：特效 */ frame(dt: number): void; redraw(): void; /** 地图那边换了章 */ time(ch: number): void; url(): string; /** 手机网页：每打开一页告诉外面一声，用来接上手机自己的返回手势 */ then?: (url: string, i: number, title: string) => void; /** 退回或前进到这一条历史 */ jump(i: number): void }
const HOME = '首页', SCHEME = '端点://', MAIN = PHONE ? ['首页', '百科', '头条', '势力'] : ['首页', '百科', '势力', '人物', '图鉴', '编年', '头条', '致远报'];

export function shell(world: World, sites: Site[], play: (id: string) => void): Shell {
  const root = document.getElementById('ui')!; document.head.append(h('style', null, CSS + FX_CSS + FOOD_CSS + DB_CSS + WIKI_CSS + (real() ? PLAZA_CSS : ''))); let on = false, full = false, page: Page | undefined, t0 = 0;
  const tabs: Tab[] = [{ hist: [HOME], i: 0, top: [0], title: HOME }]; let cur = tabs[0], ch0 = Math.max(1, Math.floor(world.chapter)); const open0 = (s: Site) => s.from === undefined || s.from <= ch0;
  /** 地址栏里写什么：手机上窄，只写最后一段 */ const shown = (p: string[]) => PHONE ? page?.title === '首页' ? '' : page?.title ?? '' : [find(p[0])?.name ?? p[0], ...p.slice(1)].join('/');
  const find = (s: string) => { const k = s.trim().toLowerCase(); return sites.find(x => x.id === k || x.name === s.trim() || x.alias?.some(a => a.toLowerCase() === k)); };

  // ── 外框
  const tabsEl = h('div', { class: 'tabs', role: 'tablist' }), back = h('button', { title: '后退', 'aria-label': '后退', onclick: () => step(-1) }, icon('left')), fore = h('button', { title: '前进', 'aria-label': '前进', onclick: () => step(1) }, icon('right')), again = h('button', { title: '刷新', 'aria-label': '刷新', onclick: () => show(true) }, icon('again'));
  const input = h('input', { type: 'text', 'aria-label': '地址或搜索', spellcheck: false, autocomplete: 'off' }), sug = h('div', { class: 'sug', hidden: true }), form = h('form', { onsubmit: (e: Event) => { e.preventDefault(); const v = input.value, p = sug.querySelector<HTMLElement>('.on'); input.blur(); p ? p.click() : enter(v); } }, h('b', null, SCHEME), input, sug);
  const who = h('div', { class: 'who' }), stage = h('div', { class: 'deskt' });
  const blank = () => h('div', { class: 'view', tabIndex: -1 }); let view = blank(); const wide = h('button', { class: 'ctl', onclick: () => size(!full) });
  // ── 主导航：最常用的几个站一直在这一行，其余的在“更多”里；右边是现在的时间
  const main = h('nav', { 'aria-label': '主要站点' }), line = new Cursor(main), more = h('div', { class: 'more drop', hidden: true }), clock = new Clock(ch => setCh(ch)), clockB = h('button', { class: 'when', title: '换一章：端点云和地图一起变', 'aria-expanded': 'false', onclick: () => drops(clock.el) }, clock.now), moreB = h('button', { 'aria-expanded': 'false', onclick: () => drops(more) }, '更多');
  const drops = (e?: HTMLElement) => { for (const [d, b] of [[more, moreB], [clock.el, clockB]] as const) { const to: boolean = d === e && !!d.hidden; if (to && d === more) fill(); if (to === d.hidden) fold(d, to); b.setAttribute('aria-expanded', String(to)); } };
  /** 动画开关：默认开，不看系统的设置 */ const moving = () => h('button', { type: 'button', class: 'lk tx', 'aria-pressed': String(!calm()), onclick: () => { setCalm(!calm()); fill(); toast(calm() ? '动画关了' : '动画开了'); } }, calm() ? '打开动画' : '关闭动画');
  const fill = () => more.replaceChildren(...(['资讯', '社区', '娱乐', '生活', '公共', '企业'] as const).flatMap(g => { const L = sites.filter(s => s.group === g && !MAIN.includes(s.name) && open0(s)); return L.length ? [h('div', null, h('h3', null, g), ...L.map(s => h('a', { class: 'lk tx', 'data-u': s.name, title: s.desc, href: 'javascript:void 0', onclick: (e: MouseEvent) => { e.preventDefault(); go(s.name); } }, s.name)))] : []; }), PHONE ? h('div', { class: 'mine' }, who, moving()) : h('div', null, h('h3', null, '看全部'), h('a', { class: 'lk tx', href: 'javascript:void 0', onclick: (e: MouseEvent) => { e.preventDefault(); drops(); pull(); } }, '在地球上看各站'), moving()));
  const mark = () => { const s = find(url().split('/')[0]); for (const b of main.querySelectorAll('button')) b.classList.toggle('on', b.textContent === s?.name); const b = main.querySelector<HTMLElement>('.on'); moreB.classList.toggle('on', !b); line.to(b ?? moreB); };
  main.append(...MAIN.map(n => h('button', { onclick: () => go(n) }, n)), moreB);
  /* 手机上只留一行：返回、搜索、章节；四个常用的站和“更多”在屏幕底下 */
  if (PHONE) { input.placeholder = '搜索人物、势力、物品'; input.type = 'search'; input.setAttribute('enterkeyhint', 'search'); }
  const box = PHONE ? h('section', { class: 'net', 'aria-label': '端点云' }, h('div', { class: 'addr' }, back, form, clockB), stage, more, clock.el, h('div', { class: 'main' }, main)) : h('section', { class: 'net', 'aria-label': '端点云' }, h('div', { class: 'bar' }, tabsEl, h('button', { class: 'ctl', title: '新标签页', 'aria-label': '新标签页', onclick: () => add(HOME) }, icon('plus')), wide, h('button', { class: 'ctl', title: '收起端点云（Esc）', 'aria-label': '收起端点云', onclick: () => hide() }, icon('close'))), h('div', { class: 'addr' }, back, fore, again, form, who), h('div', { class: 'main' }, main, clockB), more, clock.el, stage);
  const fx = new Motion(box), photo = new Photo(box), peek = new Peek(box, () => ch0), rail = new Rail(); let city: City | undefined, still = () => {}; stage.append(view, rail.el); rail.then = i => page?.sect?.(i); stage.addEventListener('pointerdown', () => drops(), { capture: true });
  /** 把用线画的城放进这一页 */ const scene = (el: HTMLElement, v: Look) => { try { city ??= new City(world, u => go(u)); city.mount(el, v, ch0); } catch (e) { console.error('端点云的城', e); el.classList.add('none'); } };
  // ── 拉远：这一页缩小，挂到它在城里的那个点上，别的站都标出来。点哪一个就飞过去，往前推就回到这一页
  let far: HTMLElement | undefined, aim = 0, u0 = 0, base: [number, number] = [123.3, 31.2], thumb: HTMLElement | undefined; const MINI = .15;
  const E = () => earth(world), WHERE: Record<string, [string, string, 1 | -1]> = { lixiangcheng: ['理想城', '理想城', 1], shuguang: ['曙光城', '资料', -1] }, DATA = ['势力', '图鉴', '人物', '编年', '百科'];
  const pull = () => {
    if (!on || page === undefined) return; aim = 1; if (far) return; const L = SITES3(ch0).filter(m => find(m.go)), of = (u: string) => { const s = find(u.split('/')[0]); return s && L.find(m => find(m.go) === s); }, m = of(url()), open = new Set(tabs.map(t => of(t.hist[t.i]))), go3 = (q: Mark, e: MouseEvent) => { void e; if (q.go === url()) return push(); go(q.go); };
    thumb = h('button', { class: 'thumb', title: '回到这一页', 'aria-label': '回到这一页', onclick: () => push() }); far = h('div', { class: 'far city' }, h('div', { class: 'say' }, h('b', null, '端点云'), h('span', null, `一共 ${L.length} 个站。点一个过去，滚轮往前推回到刚才的页面。`)), thumb); stage.append(far);
    const ll = (id: string): [number, number] => { const s = spot(id, ch0), q = s && spotLL(s); return q ? [q.lon, q.lat] : [123.3, 31.2]; }, host = (q: Mark) => DATA.includes(q.name) ? 'shuguang' : 'lixiangcheng'; base = ll(m ? host(m) : 'lixiangcheng');
    const g = E(); g.mount(far, { at: [112, 24], dx: -.04, fill: .8, posts: Object.entries(WHERE).map(([id, [, name, side]]) => { const [lon, lat] = ll(id); return { lon, lat, name, side, items: L.filter(q => host(q) === id).map(q => ({ name: q.name, sub: q.sub, open: open.has(q), act: (e: MouseEvent) => go3(q, e) })) }; }) }); g.time(ch0); g.setPins([]); g.setBows([]); g.light([]); view.classList.add('pulled');
    const way = cur.hist.slice(0, cur.i + 1).map(of).filter((q): q is Mark => !!q).map(host).filter((q, i, a) => q !== a[i - 1]).slice(-7); g.setBows(way.slice(1).map((q, i) => ({ a: ll(way[i]), b: ll(q), kind: 2, wait: .7 + i * .5 }))); if (calm()) u0 = 1; pluck(.2, .7);
  };
  const push = () => { if (far) { aim = 0; pluck(.6, .7); if (calm()) u0 = 0; } };
  /** 直接收掉拉远的画面 */ const drop = () => { if (far) E().unmount(far); far?.remove(); far = thumb = undefined; u0 = aim = 0; view.classList.remove('pulled'); view.style.transform = view.style.outlineWidth = ''; };
  const zoom = (dt: number) => {
    u0 = Math.max(0, Math.min(1, u0 + (aim ? 1 : -1) * dt / .7)); if (!aim && u0 <= 0) { const P = page; drop(); if (P?.scene) scene(...P.scene); else city?.unmount(); return; }
    const e = u0 * u0 * (3 - 2 * u0), s = Math.pow(MINI, e), k = (1 - s) / (1 - MINI), W = stage.clientWidth, H = stage.clientHeight, q = E().screen(...base), X = Math.max(8, Math.min(W * (1 - MINI) - 8, q[0] - W * MINI - 14)), Y = Math.max(8, Math.min(H * (1 - MINI) - 8, q[1] + 104)); view.style.transform = `translate(${(X * k).toFixed(1)}px,${(Y * k).toFixed(1)}px) scale(${s.toFixed(4)})`; view.style.outlineWidth = (1.5 / s).toFixed(1) + 'px'; if (thumb) { thumb.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; thumb.style.width = (W * MINI).toFixed(0) + 'px'; thumb.style.height = (H * MINI).toFixed(0) + 'px'; }
  };
  box.addEventListener('wheel', e => { if (far) { e.preventDefault(); e.deltaY < 0 ? push() : aim = 1; } else if (e.ctrlKey) { e.preventDefault(); if (e.deltaY > 0) pull(); } }, { passive: false });
  // 在窗口里打字时，不触发地图的快捷键
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); if (!sug.hidden) { sug.hidden = true; input.blur(); } else if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) (document.activeElement as HTMLElement).blur(); else if (!more.hidden || !clock.el.hidden) drops(); else if (far) push(); else hide(); } else if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); });
  const badge = () => { const n = me.mails.filter(m => !m.read).length; const u = url(), have = kept(u); who.replaceChildren(u === HOME ? '' : h('button', { class: have ? 'in' : '', 'aria-pressed': String(have), onclick: () => { toast(toggle(url(), page?.title ?? cur.title) ? '已收藏，在“我的主页”里看' : '已取消收藏'); } }, have ? '已收藏' : '收藏'), h('button', { onclick: () => go('信箱') }, '信箱', n ? h('span', { class: 'dot' }, String(n)) : ''), real() && self() === null ? h('button', { onclick: () => void login().then(bad => bad && toast(bad)) }, '登录') : '', h('button', { title: self() ? '我的主页：' + self()!.name : '我的主页', onclick: () => go('我的主页') }, self() ? avatar(self()!.name, self()!.face, self()!.tint, 26) : '', h('b', null, num(me.cr)), ' Cr')); }; onMe(() => { if (on) badge(); }); onSelf(() => { if (on) badge(); });
  const width = () => PHONE ? innerWidth : Math.max(700, Math.min(innerWidth - 60, Math.round(innerWidth * .6))), fit = () => document.documentElement.style.setProperty('--nw', (on ? width() : 72) + 'px'); addEventListener('resize', () => { fit(); line.to(main.querySelector<HTMLElement>('.on')); });
  const size = (f: boolean) => { full = f ||= PHONE; root.classList.toggle('net-full', on && f); wide.title = f ? '缩小到左侧' : '铺满'; wide.setAttribute('aria-label', wide.title); wide.replaceChildren(icon(f ? 'side' : 'full')); if (on) requestAnimationFrame(mark); };

  // ── 地址补全
  const suggest = () => { const v = input.value.trim(); const hit = sites.filter(open0).filter(s => !v || s.name.includes(v) || s.alias?.some(a => a.toLowerCase().includes(v.toLowerCase()))).slice(0, 6), more = v ? lookup(v, ch0, 7) : []; sug.replaceChildren(...hit.map((s, i) => h('button', { type: 'button', class: v && !i ? 'on' : '', onmousedown: (e: Event) => e.preventDefault(), onclick: () => { sug.hidden = true; go(s.name); } }, h('b', null, s.name), h('small', null, s.desc))), ...more.map((x, i) => h('button', { type: 'button', class: !hit.length && !i ? 'on' : '', onmousedown: (e: Event) => e.preventDefault(), onclick: () => { sug.hidden = true; go(urlOf(x.e)); } }, h('b', null, ...named(x.e, ch0)), h('small', null, SITE[x.e.k] + '　' + briefAt(x.e, ch0)))), ...(v ? [h('button', { type: 'button', class: hit.length || more.length ? '' : 'on', onmousedown: (e: Event) => e.preventDefault(), onclick: () => { sug.hidden = true; enter(v); } }, isAddr(v) ? '打开 ' + bare(v) : '搜索“' + v + '”')] : [])); sug.hidden = false; };
  input.addEventListener('focus', () => { input.select(); suggest(); }); input.addEventListener('input', suggest); input.addEventListener('blur', () => { sug.hidden = true; paint(); });
  input.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); const l = [...sug.children], i = l.findIndex(x => x.classList.contains('on')), n = (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l.forEach((x, k) => x.classList.toggle('on', k === n)); });
  /** 粘贴进来的地址可能带着“端点://” */ const bare = (v: string) => v.replace(/^[^:/]*:\/\//, '').trim(), isAddr = (v: string) => /:\/\/|\//.test(v) && !!find(bare(v).split('/')[0]);
  const enter = (v: string) => { v = bare(v); if (!v) return go(HOME); const [s] = v.split('/'); find(s) ? go(v) : go('搜索/' + v.replace(/\//g, ' ')); };

  // ── 页面
  const url = () => cur.hist[cur.i];
  const paint = () => { const u = url(), p = u.split('/').filter(Boolean); if (document.activeElement !== input) input.value = shown(p); back.disabled = cur.i === 0; fore.disabled = cur.i >= cur.hist.length - 1;
    tabsEl.replaceChildren(...tabs.map(t => h('div', { class: 'tab' + (t === cur ? ' on' : '') }, h('button', { role: 'tab', 'aria-selected': String(t === cur), title: t.title, onclick: () => { if (t !== cur) { keep(); cur = t; show(false, 0); } } }, t.title), tabs.length > 1 ? h('button', { class: 'cl', 'aria-label': '关闭标签页', onclick: () => shut(t) }, icon('close')) : ''))); };
  const keep = () => { cur.top[cur.i] = view.scrollTop; };
  /** 地址写的是后来才有的东西：说从哪一章开始有，能直接过去 */ const later = (u: string) => { const [a, ...r] = u.split('/'), s = find(a), x = s && r[0] ? seekLater(s.name, decodeURIComponent(r[0])) : undefined; return x && x[1] > ch0 ? x : undefined; };
  const lost = (u: string): Page => { const w = later(u); return w ? { title: w[0], el: h('div', { class: 'pg' }, h('div', { class: 'err' }, h('h2', { style: 'margin:0 0 8px;font-size:26px;font-weight:400' }, `第 ${ch0} 章时，还没有“${w[0]}”的记载`), h('p', { class: 'g' }, `它从第 ${w[1]} 章开始出现。`), h('div', { class: 'row', style: 'margin-top:24px' }, h('button', { class: 'bt p', onclick: () => setCh(w[1]) }, `把时间换到第 ${w[1]} 章`), h('button', { class: 'bt', onclick: () => step(-1) }, '返回')))) } : lost0(u); }, lost0 = (u: string): Page => ({ title: '没有这个地址', el: h('div', { class: 'pg' }, h('div', { class: 'err' }, h('div', { class: 'huge' }, '断点'), h('h2', { style: 'margin:16px 0 8px' }, '这条线的末端没有东西'), h('p', { class: 'g' }, `“${u}”不存在，可能是地址写错了，或者这个站还没有开。`), h('div', { class: 'row', style: 'margin-top:24px' }, h('button', { class: 'bt p', onclick: () => go(HOME) }, '回首页')))) });
  const ctx = (): Ctx => ({ world, ch: ch0, url: url(), go, when: setCh, at: u => { cur.hist[cur.i] = u; if (page) paint(); }, redraw: () => show(true), fresh: u => { if (on && url() === u && !far) show(true); }, place: id => { if (PHONE) { if (!seeOn(id, ch0)) return toast('书里没有写它在哪里'); world.emit('select', id); if (url() === HOME) show(); else go(HOME); return; } aside(); if (full) size(false); world.emit('select', id); root.dispatchEvent(new CustomEvent('net-place', { detail: id })); }, cam: fly, toast, hide, play, city: () => city });
  /** 要看地图时，白色展厅让开 */ const aside = () => { if (showroom.shown()) showroom.hide(); };
  const fly = (s: Shot) => { if (PHONE) return; aside(); if (full) size(false); if (s.hour !== undefined) world.set({ hour: s.hour }); void world.flyTo(s.ll ? { lon: s.ll[0], lat: s.ll[1], distance: s.dist, tilt: s.tilt, heading: s.heading, seconds: s.seconds } : { siteKey: s.site ?? 'll:123.3,31.2', x: s.xz![0], z: s.xz![1], y: s.y, distance: s.dist, tilt: s.tilt, heading: s.heading, seconds: s.seconds }); };
  let tt = 0; const toast = (s: string) => { const e = root.querySelector('.toast'); if (!e) return; e.textContent = s; e.classList.add('on'); clearTimeout(tt); tt = window.setTimeout(() => e.classList.remove('on'), 2600); };
  // ── 时间：端点云和地图共用一个。拖动时这一页先变，地图跟着变，最多每 0.3 秒通知一次
  let tm = 0, told = 0, tp = 0, drew = 0; const turn = (ch: number) => { if (ch === ch0) return; ch0 = ch; clock.set(ch); if (!on) return; if (page?.time) { page.time(ch); return; } clearTimeout(tp); const d = performance.now() - drew, f = () => { drew = performance.now(); show(true); }; d > 140 ? f() : tp = window.setTimeout(f, 140 - d); };
  const setCh = (ch: number) => { turn(ch); clearTimeout(tm); const f = () => { told = performance.now(); world.setChapter(ch0); }, d = performance.now() - told; d > 300 ? f() : tm = window.setTimeout(f, 300 - d); };
  /** 从一个地址到另一个：往里走、同级左右换，还是往外退 */ const way = (a: string, b: string, dir: number): Way => { if (!dir) return 'cut'; if (dir < 0) return 'out'; const p = a.split('/'), q = b.split('/'), i = MAIN.indexOf(find(p[0])?.name ?? ''), j = MAIN.indexOf(find(q[0])?.name ?? ''); if (q.length === 1 && j >= 0 && i !== j) return j > i ? 'side' : 'side-'; return q.length < p.length && p[0] === q[0] ? 'out' : 'in'; }; let last0 = HOME;
  /** stay：原地重画。dir：1 往前，-1 往回，0 换标签页 */
  const show = (stay = false, dir = 1) => {
    if (!on) return; const u = url(), p = u.split('/').filter(Boolean), s = find(p[0] ?? HOME), at = stay ? view.scrollTop : cur.top[cur.i] ?? 0, first = !view.firstChild; page?.leave?.(); page = undefined; let old = view; if (!stay && !first) { view = blank(); if (far) { const f = far; E().unmount(f); old.remove(); old = f as never; far = thumb = undefined; u0 = aim = 0; } } else if (far) drop();
    try { page = s && open0(s) ? s.page(p.slice(1).map(x => { try { return decodeURIComponent(x); } catch { return x; } }), ctx()) : lost(u); } catch (e) { console.error('端点云', u, e); page = lost(u); }
    cur.title = page.title; if (!stay) note(u, ch0); for (const m of page.el.querySelectorAll('.meta')) for (const n of [...m.childNodes]) if (n.nodeType === 3) n.replaceWith(h('span', null, n.textContent ?? '')); still(); view.replaceChildren(page.el); const P = page;
    if (view !== old) { stage.append(view); view.scrollTop = at; if (P.scene) scene(...P.scene); else city?.unmount(); still = reveal(view); view.scrollTop = at; fx.swap(old, view, way(last0, u, dir), last0); } else { view.scrollTop = at; if (P.scene) scene(...P.scene); else city?.unmount(); if (!stay) still = reveal(view); } last0 = u; peek.off(); /* 换了页，搜索提示就收起来 */ if (!stay && !sug.hidden) { sug.hidden = true; input.blur(); } rail.set(view); paint(); badge(); mark(); if (!stay) api.then?.(u, cur.i, page.title);
  };
  const go = (u: string, tab = false) => { u = u.replace(/^端点:\/\//, ''); if (tab) return add(u, false); drops(); keep(); if (u === url()) return show(true); cur.hist.splice(cur.i + 1); cur.top.splice(cur.i + 1); cur.hist.push(u); cur.i++; if (cur.hist.length > 60) { cur.hist.shift(); cur.top.shift(); cur.i--; } show(); };
  const step = (d: number) => { const n = cur.i + d; if (n < 0 || n >= cur.hist.length) return; keep(); cur.i = n; show(false, d); };
  const add = (u: string, front = true) => { const t: Tab = { hist: [u], i: 0, top: [0], title: u.split('/').slice(-1)[0] }; if (tabs.length > 7) tabs.splice(tabs.findIndex(x => x !== cur), 1); tabs.push(t); if (front) { keep(); cur = t; show(); } else paint(); };
  const shut = (t: Tab) => { const i = tabs.indexOf(t); tabs.splice(i, 1); if (t === cur) { cur = tabs[Math.max(0, i - 1)]; show(); } else paint(); };
  const hide = () => { if (!on || PHONE) return; if (far) drop(); keep(); page?.leave?.(); page = undefined; city?.unmount(); photo.drop(); fx.stop(); view = blank(); stage.replaceChildren(view, rail.el); rail.el.hidden = true; peek.off(); on = false; box.remove(); root.classList.remove('has-net', 'net-full'); fit(); root.dispatchEvent(new CustomEvent('net-shut')); };
  const open = (u?: string) => { greet(); if (!on) { on = true; root.append(box); root.classList.add('has-net'); ch0 = Math.max(1, Math.floor(world.chapter)); clock.set(ch0); fit(); size(full); if (!u) return show(); } if (u) { if (u === url()) show(true); else go(u); } };
  let last = 0; size(false); root.addEventListener('net-hide', () => hide());
  const api: Shell = { open, hide, jump: i => { if (i !== cur.i) step(i - cur.i); }, get on() { return on; }, url, redraw: () => show(true), time: ch => turn(Math.max(1, Math.floor(ch))), tick(t) { if (on && page?.tick && t - last > .1) { last = t; page.tick(t); } }, frame(dt) { if (!on) return; if (city?.mounted && !far) { const H = city.mounted.clientHeight || 1; city.scroll = page?.stick ? 0 : view.scrollTop / H; city.frame(dt); } if (far) { E().frame(dt); zoom(dt); } else page?.frame?.(dt); photo.frame(dt); clock.frame(dt); } };
  return api;
}
