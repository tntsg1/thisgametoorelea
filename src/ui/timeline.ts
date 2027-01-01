// 时间轴：五个时代，可拖动，按章细调
import type { World } from '../../contracts/world.ts';
import { META, chapterName, eraAt } from '../atlas/data.ts';
import { SCENES } from '../scenes/ship/views.ts';
import { h, icon } from './dom.ts';
const LAST = 1074, W = [9, 8, 57, 12, 14]; // 各时代占的宽度（%）。后两个时代章数少，适当放宽方便拖动
const E = META.eras, X0 = W.map((_, i) => W.slice(0, i).reduce((a, b) => a + b, 0));
export const toX = (ch: number) => { const i = E.indexOf(eraAt(ch)), a = E[i].ch, b = E[i + 1]?.ch ?? LAST + 1; return X0[i] + W[i] * (a < 0 ? .5 : (ch - a + .5) / (b - a)); };
export const toCh = (x: number) => { let i = W.length - 1; while (i && x < X0[i]) i--; const a = E[i].ch, b = E[i + 1]?.ch ?? LAST + 1; return a < 0 ? a : Math.max(a, Math.min(b - 1, a + Math.floor((x - X0[i]) / W[i] * (b - a)))); };
export const step = (ch: number, d: number) => { let c = ch + d; if (c === 0) c = d > 0 ? 1 : -1; return Math.max(-2, Math.min(LAST, c)); };
export function timeline(w: World) {
  let ch = w.chapter, timer = 0, last = 0;
  const now = h('div', { class: 'now', 'aria-live': 'polite' }), knob = h('div', { class: 'knob' }), eras = E.map((e, i) => h('div', { class: 'era', style: `width:${W[i]}%`, title: `${e.name}（${e.year}）\n${e.desc}` }, h('span', null, e.name))), num = h('input', { type: 'number', min: '1', max: String(LAST), 'aria-label': '章号', onchange: () => { const v = Math.round(+num.value); if (v >= 1 && v <= LAST) set(v); else paint(); } });
  const track = h('div', { class: 'track', tabIndex: 0, role: 'slider', 'aria-label': '时间轴', 'aria-valuemin': -2, 'aria-valuemax': LAST }, eras, SCENES.map(s => h('button', { class: 'bigmark', tabIndex: -1, style: `left:${toX(s.ch)}%`, title: `大场面：${s.name}（${s.to}）\n点一下从头看`, onpointerdown: (e: Event) => e.stopPropagation(), onclick: () => w.emit('open', { panel: s.panel }) })), knob);
  const paint = () => { const e = eraAt(ch); now.replaceChildren(h('b', { title: chapterName(ch) }, chapterName(ch).replace(/^第 \d+ 章\s*/, '') || '第 ' + Math.floor(ch) + ' 章'), h('span', null, ch > 0 ? `${e.name} ${e.year}` : e.year)); knob.style.left = toX(ch) + '%'; eras.forEach((x, i) => x.classList.toggle('on', E[i] === e)); if (document.activeElement !== num) num.value = ch > 0 ? String(ch) : ''; track.setAttribute('aria-valuenow', String(ch)); track.setAttribute('aria-valuetext', chapterName(ch)); };
  // 拖动时最多每 160 毫秒通知一次世界，松手时补最后一次
  const set = (c: number) => { if (c === ch) return; ch = c; paint(); clearTimeout(timer); const d = performance.now() - last, go = () => { last = performance.now(); w.setChapter(ch); }; d > 160 ? go() : timer = window.setTimeout(go, 160 - d); };
  const at = (e: PointerEvent) => { const r = track.getBoundingClientRect(); set(toCh(Math.max(0, Math.min(99.99, (e.clientX - r.left) / r.width * 100)))); };
  track.addEventListener('pointerdown', e => { track.setPointerCapture(e.pointerId); at(e); }); track.addEventListener('pointermove', e => { if (e.buttons & 1) at(e); });
  track.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 }[e.key]; if (d) { e.preventDefault(); set(step(ch, d)); } });
  w.on('chapter', c => { if (c !== ch) { ch = c; } paint(); }); paint();
  const b = (n: string, t: string, d: number) => h('button', { class: 'st', 'aria-label': t, title: t, onclick: () => set(step(ch, d)) }, icon(n));
  return { el: h('div', { class: 'pane time' }, h('div', { class: 'row' }, num, now, b('left', '上一章', -1), b('right', '下一章', 1)), track), set, repaint: paint };
}
