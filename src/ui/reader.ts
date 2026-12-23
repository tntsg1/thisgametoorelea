// 小说阅读器：只有本机放了私有资料时才出现
import type { World } from '../../contracts/world.ts';
import { h, icon, store } from './dom.ts';
let chapters: Map<number, { t: string; body: string }> | undefined, loading: Promise<boolean> | undefined;
export const load = (w: World) => loading ??= (async () => {
  try {
    const z = await w.assets.bytes('private/novel.txt.gz'), s = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text(), m = [...s.matchAll(/^[ \t\u3000]*第(\d+)章[^\n]*$/gm)]; chapters = new Map();
    m.forEach((x, i) => { const n = +x[1], body = s.slice(x.index + x[0].length, m[i + 1]?.index ?? s.length).trim(), o = chapters!.get(n); if (!o || o.body.length < body.length) chapters!.set(n, { t: x[0].trim(), body }); }); return chapters.size > 0;
  } catch (e) { console.warn('没有小说正文', e); return false; }
})();
const bare = (s: string) => s.replace(/[^\u4e00-\u9fffa-z0-9]/gi, '');
export function reader(w: World, ch: number, quote: string | undefined, o: { close(): void; sync(ch: number): void }) {
  let cur = ch, size = store.get('fs', 17); const bd = h('div', { class: 'bd', tabIndex: 0 }), title = h('h2', null, '正在打开小说…'), num = h('input', { type: 'number', min: '1', max: '1074', style: 'width:76px', 'aria-label': '章号', onchange: () => go(+num.value) });
  const find = h('input', { type: 'search', placeholder: '在全书里查找', 'aria-label': '在全书里查找', style: 'flex:1;min-width:120px', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') lookup(find.value.trim()); } });
  const el = h('section', { class: 'pane reader', 'aria-label': '小说阅读器' }, h('div', { class: 'hd' }, title, h('button', { class: 'x', 'aria-label': '关闭', onclick: o.close }, icon('close'))),
    h('div', { class: 'bar' }, h('button', { class: 'btn', onclick: () => go(cur - 1) }, '上一章'), num, h('button', { class: 'btn', onclick: () => go(cur + 1) }, '下一章'), find, h('button', { class: 'btn', title: '缩小字号', onclick: () => font(-1) }, '小'), h('button', { class: 'btn', title: '放大字号', onclick: () => font(1) }, '大'), h('button', { class: 'btn', title: '地图切换到这一章', onclick: () => o.sync(cur) }, '地图同步到本章')), bd);
  const font = (d: number) => { size = Math.max(13, Math.min(26, size + d)); store.set('fs', size); el.style.setProperty('--rs', size + 'px'); }; font(0);
  const go = (n: number, q?: string) => {
    const c = chapters?.get(n); if (!c) return; cur = n; num.value = String(n); title.textContent = c.t; bd.replaceChildren(); let mark: HTMLElement | undefined; const k = q && bare(q).slice(0, 16);
    for (const line of c.body.split(/\n+/)) { const t = line.trim(); if (!t) continue; const p = h('p'); if (k && !mark && bare(t).includes(k)) { mark = h('mark', null, t); p.append(mark); } else p.textContent = t; bd.append(p); } bd.scrollTop = 0; mark?.scrollIntoView({ block: 'center' });
  };
  const lookup = (q: string) => { if (q.length < 2 || !chapters) return; const out: [number, string][] = []; for (const [n, c] of [...chapters].sort((a, b) => a[0] - b[0])) { let i = -1, k = 0; while ((i = c.body.indexOf(q, i + 1)) >= 0 && k++ < 3 && out.length < 300) out.push([n, c.body.slice(Math.max(0, i - 26), i + q.length + 40).replace(/\s+/g, ' ')]); if (out.length >= 300) break; }
    title.textContent = `“${q}”：${out.length >= 300 ? '前 300' : out.length} 处`; bd.replaceChildren(...out.map(([n, s]) => h('button', { class: 'hit', onclick: () => go(n, s.slice(8, 40)) }, h('b', null, `第 ${n} 章　`), s))); bd.scrollTop = 0; };
  load(w).then(ok => { if (ok) go(ch, quote); else title.textContent = '没有找到小说正文'; }); return el;
}
