// 开场：从近地轨道推近到清泉市云层上方，约 15 秒。只在第一次打开时播放，帮助里可以重看，随时可以打断。
import type { World } from '../../contracts/world.ts';
import { chapterName } from '../atlas/data.ts';
import { atlas } from '../atlas/index.ts';
import { applyLayers } from '../ui/panels.ts';
import { h, store } from '../ui/dom.ts';

const CSS = `.intro{position:absolute;left:var(--l,82px);bottom:64px;pointer-events:none;color:var(--fg);text-shadow:0 0 12px rgba(8,9,10,.55);opacity:0;transition:opacity 1.4s}.intro.on{opacity:1}.intro b{display:block;font-size:64px;line-height:1.15;font-weight:300}.intro span{display:block;margin-top:14px;font-size:15px}
#ui .skip{position:absolute;right:40px;bottom:64px;font-size:14px;padding:8px 0;border-bottom:1px solid var(--fg)}#ui .offer{right:auto;left:50%;transform:translateX(-50%);bottom:96px}#ui.arrive>.pane,#ui.arrive>.pos,#ui.arrive>.atlas-labels{animation:arrive 1.1s both}@keyframes arrive{from{opacity:0}}`;

const START = { lon: 96, lat: 14, distance: 5.4e6, tilt: 56, heading: 18 }, END = { siteKey: 'qingquan:', x: -2500, z: 11500, distance: 12500, tilt: 71, heading: 160 };
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** 等当前视角的地形贴图到齐，最多等 limit 毫秒，避免一打开就看到拼图 */
const settled = async (w: World, limit: number) => { const t = performance.now(); await new Promise(r => setTimeout(r, 300)); while (performance.now() - t < limit && (w.stats().pending ?? 0) > 2) await new Promise(r => setTimeout(r, 120)); };

let styled = false, playing = false;
/** 载入页消失前调用：第一次打开时先把镜头放到起点，再等画面到齐 */
export async function prepare(w: World) { const first = !store.get('intro', false) && !calm(); if (first) await w.flyTo({ ...START, seconds: .001 }); await settled(w, 9000); return first; }

/** 系统关闭了动画时不自动播放，改为给一个按钮 */
export function offer(w: World) { if (store.get('intro', false) || !calm()) return; const b = h('button', { type: 'button', class: 'skip offer', onclick: () => { b.remove(); void play(w); } }, '播放开场'); style(); document.getElementById('ui')!.append(b); setTimeout(() => b.remove(), 20000); }
const style = () => { if (!styled) { styled = true; document.head.append(h('style', null, CSS)); } };

export async function play(w: World, placed = false) {
  if (playing) return; playing = true; const ui = document.getElementById('ui')!; style(); ui.querySelector('.offer')?.remove();
  ui.classList.add('bare', 'nolabel'); const b = atlas.borders; b.showLines = b.showFill = b.showGrid = atlas.areas.show = false; const title = h('div', { class: 'intro' }, h('b', null, '废土地球'), h('span', null, `废土纪元 211 年　${chapterName(w.chapter)}`)), end = () => done();
  let done = () => { }; const cut = new Promise<void>(r => done = r), skip = h('button', { type: 'button', class: 'skip', onclick: end }, '跳过'); title.style.visibility = skip.style.visibility = 'visible'; ui.append(title, skip);
  const input = ['pointerdown', 'wheel', 'keydown'] as const; for (const k of input) window.addEventListener(k, end, { once: true, passive: true });
  if (!placed) await w.flyTo({ ...START, seconds: .001 }); title.classList.add('on'); const fade = setTimeout(() => title.classList.remove('on'), 7500);
  await Promise.race([cut, w.flyTo({ ...END, seconds: 15 })]);
  for (const k of input) window.removeEventListener(k, end); clearTimeout(fade); title.classList.remove('on'); skip.remove(); setTimeout(() => title.remove(), 1500);
  ui.classList.remove('bare', 'nolabel'); applyLayers(); ui.classList.add('arrive'); setTimeout(() => ui.classList.remove('arrive'), 1200); store.set('intro', true); playing = false;
}
