import type { World, WorldModule } from '../../contracts/world.ts';
import { D2R, R, dirToLL } from '../shared/geo.ts';
import { atlas } from '../atlas/index.ts';
import { META, byId, chapterName, primary, priv } from '../atlas/data.ts';
import { card, flyToPlace, inside } from './card.ts';
import { h, icon, metres, store } from './dom.ts';
import { PANELS, applyLayers, frames, layers, type PanelCtx, type WorldX } from './panels.ts';
import { reader } from './reader.ts';
import { search, type Hit } from './search.ts';
import { CSS } from './style.ts';
import { timeline } from './timeline.ts';
import { UI } from '../shared/style.ts';
import { audio } from '../audio/index.ts';
import * as exhibit from '../gallery/index.ts';
import { building, outside } from '../vaults/index.ts';

/** 十二刻度细环：全套界面唯一的图形标记，来自避难所齿轮门。罗盘、选中点、载入页共用；橙色那一格指北 */
const compass = () => { const b = h('div'); b.innerHTML = `<svg viewBox="-30 -30 60 60" aria-hidden="true" fill="none" stroke="${UI.text}"><circle r="15" stroke-width="1.4"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0 ${i ? -17.5 : -17}V${i ? -21.5 : -26}" stroke-width="${i ? 3 : 4}"${i ? '' : ` stroke="${UI.amber}"`} transform="rotate(${i * 30})"/>`).join('')}<circle r="1.6" fill="${UI.text}" stroke="none"/></svg>`; return b.firstElementChild as SVGElement; };

let tick = (_w: World, _dt: number) => { };
const mod: WorldModule = {
  id: 'ui', update(w, dt) { tick(w, dt); },
  init(w0) {
    const w = w0 as WorldX, root = document.getElementById('ui')!; document.head.append(h('style', null, CSS)); applyLayers(); w.setChapter(630);
    const look = store.get<string | undefined>('look', undefined), q = store.get<string | undefined>('quality', undefined); if (w.set && (look || q)) w.set({ ...(look === 'natural' ? { look } : {}), ...(q ? { quality: q as never } : {}) });
    const toastEl = h('div', { class: 'toast', role: 'status' }); let toastT = 0; const toast = (s: string) => { toastEl.textContent = s; toastEl.classList.add('on'); clearTimeout(toastT); toastT = window.setTimeout(() => toastEl.classList.remove('on'), 2600); };

    // ── 地点卡与阅读器
    let cardEl: HTMLElement | undefined, cardId: string | undefined, readEl: HTMLElement | undefined;
    const open = (id: string, fly = false) => { const k = primary(id); if (!byId.has(k)) return; if (fly && !flyToPlace(w, k)) toast('原文没有写这个地方的位置，只能查看资料'); if (cardId !== k) { showCard(k); w.emit('select', k); } };
    const showCard = (id: string | undefined, keep = false) => { const top = keep ? cardEl?.querySelector('.bd')?.scrollTop : 0; cardEl?.remove(); cardEl = undefined; cardId = id; root.classList.toggle('has-card', !!id); if (!id) return; cardEl = card(id, ctx); root.append(cardEl); if (top) cardEl.querySelector('.bd')!.scrollTop = top; };
    const closeRead = () => { readEl?.remove(); readEl = undefined; };
    const read = (ch: number, quote?: string) => { if (!priv || ch < 1) { tl.set(ch); toast('时间轴已移到' + chapterName(ch)); return; } closeRead(); readEl = reader(w, ch, quote, { close: closeRead, sync: c => { tl.set(c); toast('地图已切换到第 ' + c + ' 章'); } }); root.append(readEl); };
    const item = (id: string) => { void exhibit.show(id, n => read(n), () => openPanel(undefined), s => { openPanel(undefined); if (building(s.id)) outside(w, s.id); else w.emit('open', { panel: 'vault', arg: s.id + ':off' }); }); }, gallery = (id: string) => { const k = id.startsWith('in:') ? id.split(':').slice(0, 2).join(':') : id; item(id); if (sideKey !== 'gallery' || !document.getElementById('g-' + k)) openPanel('gallery', true); document.getElementById('g-' + k)?.scrollIntoView({ block: 'center' }); };
    const ctx = { world: w, open, read, gallery, close: () => w.emit('select', undefined) };
    w.on('select', id => { const k = id && primary(id); if (k !== cardId) showCard(k); });
    w.on('open', e => { if (e.panel === 'reader') { const [c, ...t] = (e.arg ?? '').split('|'); read(+c || w.chapter, t.join('|') || undefined); } else if (e.panel === 'gallery') e.arg ? gallery(e.arg) : openPanel('gallery', true); else if (e.panel === 'vault') { /* 楼的内部在图鉴里看，地下设施在地图上看 */ const [a, b] = (e.arg ?? '').split(':'); if (b !== undefined && building(a)) gallery(`in:${a}:${b || 'all'}`); else openPanel(undefined); } else if (e.panel === 'plans') { if (sideKey) openPanel(undefined); closeRead(); } else if (e.panel === 'net') { openPanel(undefined); closeRead(); } else if (e.panel === 'inside') { const v = e.arg && inside(e.arg); if (v) w.emit('open', { panel: 'vault', arg: v }); else toast('这栋楼的内部还没有开放'); } else if (e.panel === 'private') { bookBtn.hidden = false; tl.repaint(); if (cardId) showCard(cardId, true); } });

    // ── 左侧工具栏
    let side: HTMLElement | undefined, sideKey: string | undefined, sideTick: (() => void) | undefined; const btns = new Map<string, HTMLButtonElement>();
    const pc: PanelCtx = { world: w, open: id => open(id, true), read, item, owners: () => { if (cardId) showCard(cardId, true); }, capture: () => capture(), bare: on => bare(on) };
    root.addEventListener('net-place', e => open((e as CustomEvent<string>).detail, true));
    const openPanel = (k: string | undefined, force = false) => { if (k === sideKey && !force) k = undefined; if (k) root.dispatchEvent(new CustomEvent('net-hide')); if (k !== 'gallery') exhibit.hide(); side?.remove(); side = undefined; sideKey = k; sideTick = undefined; btns.forEach((b, n) => { b.classList.toggle('on', n === k); b.setAttribute('aria-expanded', String(n === k)); }); rail.classList.toggle('open', !!k); root.classList.toggle('has-side', !!k); if (!k) return; const p = PANELS[k], b = p.build(pc); sideTick = b.tick; side = h('section', { class: 'pane side', 'aria-label': p.title }, h('div', { class: 'hd' }, h('h2', null, p.title), h('button', { class: 'x', 'aria-label': '关闭', onclick: () => openPanel(undefined) }, icon('close'))), h('div', { class: 'bd' }, b.el)); root.append(side); };
    const tool = (n: string, tip: string, fn: () => void) => h('button', { 'data-tip': tip, 'aria-label': tip, onclick: fn }, icon(n)), full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('浏览器不允许全屏'));
    const bookBtn = tool('book', '小说', () => readEl ? closeRead() : read(Math.max(1, w.chapter))); bookBtn.hidden = !atlas.private;
    const netBtn = tool('net', '端点云', () => w.emit('open', { panel: 'net' })); new MutationObserver(() => netBtn.classList.toggle('on', root.classList.contains('has-net'))).observe(root, { attributes: true, attributeFilter: ['class'] });
    const rail = h('nav', { class: 'pane rail', 'aria-label': '工具栏' }); for (const k of ['layers', 'sky', 'photo', 'gallery', 'sound', 'perf', 'help']) { const b = tool(PANELS[k].icon, PANELS[k].title, () => openPanel(k)); btns.set(k, b); if (k === 'sound') rail.append(netBtn, bookBtn, h('hr')); rail.append(b); if (k === 'perf') rail.append(tool('full', '全屏', full)); }

    // ── 搜索
    let hits: Hit[] = [], cur = 0; const list = h('div', { class: 'res', role: 'listbox' }), input = h('input', { type: 'text', placeholder: '搜索地点、别名、拼音首字母、图鉴或章号', 'aria-label': '搜索', autocomplete: 'off', spellcheck: false });
    const clear = h('button', { type: 'button', 'aria-label': '清除', hidden: true, onclick: () => { input.value = ''; run(); input.focus(); } }, icon('close'));
    const mark = () => [...list.children].forEach((e, i) => { e.classList.toggle('on', i === cur); if (i === cur) e.scrollIntoView({ block: 'nearest' }); });
    const run = () => { hits = search(input.value); cur = 0; clear.hidden = !input.value; list.replaceChildren(...(hits.length ? hits.map((x, i) => h('button', { type: 'button', role: 'option', onclick: () => pick(i) }, h('b', null, x.name), x.via ? h('i', null, '别名 ' + x.via) : '', h('small', null, x.note))) : input.value.trim() ? [h('p', { class: 'note', style: 'padding:4px 16px' }, '没有找到。可以换个别名，或输入拼音首字母。')] : [])); mark(); };
    const pick = (i: number) => { const x = hits[i]; if (!x) return; list.replaceChildren(); input.blur(); if (x.type === 'place') open(x.id, true); else if (x.type === 'gallery') gallery(x.id); else if (x.type === 'chapter') { tl.set(+x.id); toast('时间轴已移到' + chapterName(+x.id)); } else { const f = META.factions[x.id]; const seat = Object.entries(META.own).find(([, r]) => r.some(o => o[1] === x.id))?.[0]; if (seat) { layers.fill = true; applyLayers(); openPanel('layers', true); open(seat, true); } toast(f.name + '：' + f.desc); } };
    input.addEventListener('input', run); input.addEventListener('focus', () => { if (input.value) run(); }); input.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(hits.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); mark(); } else if (e.key === 'Escape') { list.replaceChildren(); input.blur(); } });
    const box = h('div', { class: 'pane search', role: 'search' }, h('form', { onsubmit: (e: Event) => { e.preventDefault(); if (!list.childElementCount) run(); pick(cur); } }, icon('search'), input, clear), list);
    document.addEventListener('pointerdown', e => { if (!box.contains(e.target as Node)) list.replaceChildren(); });

    // ── 时间轴、导航、比例尺
    const tl = timeline(w); w.on('chapter', () => { if (cardId) showCard(cardId, true); });
    const centre = () => { const C = w.camera, o = C.pos, r = C.forward, b = o[0] * r[0] + o[1] * r[1] + o[2] * r[2], rr = R + Math.max(0, C.alt - C.agl), q = b * b - (o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - rr * rr), d = q > 0 && -b - Math.sqrt(q) > 0 ? -b - Math.sqrt(q) : Math.max(2, C.agl), p = [o[0] + r[0] * d, o[1] + r[1] * d, o[2] + r[2] * d], l = Math.hypot(p[0], p[1], p[2]), u = p.map(v => v / l), up = -(r[0] * u[0] + r[1] * u[1] + r[2] * u[2]), hr = C.up.map((v, i) => v * up + r[i] * Math.sqrt(Math.max(0, 1 - up * up))), e = [u[2], 0, -u[0]], el = Math.hypot(e[0], e[2]) || 1, n = [u[1] * e[2] / el, (u[2] * e[0] - u[0] * e[2]) / el, -u[1] * e[0] / el]; return { ...dirToLL(u), d, tilt: Math.acos(Math.max(-1, Math.min(1, up))) / D2R, heading: Math.atan2((hr[0] * e[0] + hr[2] * e[2]) / el, hr[0] * n[0] + hr[1] * n[1] + hr[2] * n[2]) / D2R }; };
    const move = (k: number, o: { heading?: number; tilt?: number } = {}) => { const c = centre(); w.flyTo({ lon: c.lon, lat: c.lat, distance: Math.max(6, Math.min(4e7, c.d * k)), heading: o.heading ?? c.heading, tilt: o.tilt ?? Math.min(80, c.tilt) }); };
    const north = h('button', { class: 'north', title: '转回正北', 'aria-label': '转回正北', onclick: () => move(1, { heading: 0 }) }, compass()), nav = h('div', { class: 'pane nav' }, north, h('button', { title: '放大', 'aria-label': '放大', onclick: () => move(.45) }, icon('plus')), h('button', { title: '缩小', 'aria-label': '缩小', onclick: () => move(2.2) }, icon('minus'))), bar = h('div', { class: 'bar' }), xy = h('div', { class: 'xy' }), hgt = h('span'), span = h('span'), scale = h('div', { class: 'pos' }, xy, h('div', { class: 'hgt' }, hgt, bar, span));

    // ── 照片、快捷键
    let shoot = false; const bare = (on: boolean) => { root.classList.toggle('bare', on); if (on) { openPanel(undefined); toast(''); } };
    const capture = () => { const was = root.classList.contains('bare'); bare(true); setTimeout(() => { shoot = true; if (!was) setTimeout(() => bare(false), 400); }, w.settings?.photo ? 1500 : 60); };
    const save = () => { const c = w.renderer.domElement, o = h('canvas', { width: c.width, height: c.height }), g = o.getContext('2d')!; g.drawImage(c, 0, 0); if (store.get('photoLabels', false)) g.drawImage(atlas.labels.canvas, 0, 0, c.width, c.height); o.toBlob(b => { if (!b) return; const a = h('a', { href: URL.createObjectURL(b), download: `废土地球_${Date.now()}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('图片已保存到下载目录'); }, 'image/png'); };
    window.addEventListener('keydown', e => { const t = e.target as HTMLElement; if (e.ctrlKey || e.altKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test(t.tagName) || root.classList.contains('playing')) return; const k = e.key.toLowerCase(); if (k === '/') { e.preventDefault(); input.focus(); input.select(); } else if (k === 'h') bare(!root.classList.contains('bare')); else if (k === 'p') capture(); else if (k === 'f') full(); else if (k === 'escape') { if (root.classList.contains('bare')) bare(false); else if (root.classList.contains('has-net')) root.dispatchEvent(new CustomEvent('net-hide')); else if (readEl) closeRead(); else if (sideKey) openPanel(undefined); else if (cardId) w.emit('select', undefined); } });
    root.append(rail, box, tl.el, nav, scale, toastEl);

    // 声音默认关闭，第一次进入时在声音图标旁边给一行提示，不挡操作
    let hintEl: HTMLElement | undefined, hinted = audio.on || store.get('soundHint', false); const noHint = () => { hintEl?.remove(); hintEl = undefined; };
    const soundHint = () => { hinted = true; const r = btns.get('sound')!.getBoundingClientRect(); hintEl = h('div', { class: 'hint', style: `top:${r.top + r.height / 2 - 17}px` }, h('button', { type: 'button', onclick: () => { audio.set(true); store.set('soundHint', true); noHint(); } }, '开启声音'), h('button', { type: 'button', class: 'x', 'aria-label': '不再提示', onclick: () => { store.set('soundHint', true); noHint(); } }, icon('close'))); root.append(hintEl); setTimeout(noHint, 20000); };

    let n = 0, lastDeg = '', nextReserve = 0, lastKey = '', last = performance.now(); tick = () => {
      const t = performance.now(); frames.push(t - last); last = t; if (frames.length > 300) frames.shift(); if (shoot) { shoot = false; Promise.resolve().then(save); } if (++n % 8) return;
      const c = centre(), mpp = c.d * 2 * Math.tan(w.camera.fovY / 2) / w.camera.viewH; let m = mpp * 120; const p = 10 ** Math.floor(Math.log10(m)); m = m / p >= 5 ? 5 * p : m / p >= 2 ? 2 * p : p; bar.style.width = Math.round(m / mpp) + 'px';
      const deg = `${Math.abs(c.lat).toFixed(3)}<i>${c.lat < 0 ? 'S' : 'N'}</i>${Math.abs(c.lon).toFixed(3)}<i>${c.lon < 0 ? 'W' : 'E'}</i>`; if (deg !== lastDeg) xy.innerHTML = lastDeg = deg; hgt.textContent = '镜头高 ' + metres(Math.max(0, w.camera.agl)); span.textContent = metres(m); (north.firstElementChild as SVGElement).style.transform = `rotate(${-c.heading}deg)`; if (n % 24 === 0) sideTick?.(); if (!hinted && !document.getElementById('boot') && !root.classList.contains('bare')) soundHint(); if (hintEl && (audio.on || sideKey)) noHint(); { const now = performance.now(), key = root.className + (sideKey ?? "") + (cardId ?? ""); if (now > nextReserve || key !== lastKey) { nextReserve = now + 400; lastKey = key; atlas.labels.reserve = [rail, box, tl.el, nav, scale, side, cardEl, ...root.querySelectorAll<HTMLElement>('.pane:not([hidden])')].flatMap(e => { const r = e?.isConnected && !root.classList.contains('bare') ? e.getBoundingClientRect() : undefined; return r ? [r.left - 6, r.top - 4, r.right + 6, r.bottom + 4] : []; }); atlas.labels.touch(); } }
    };
  },
};
export default mod;
