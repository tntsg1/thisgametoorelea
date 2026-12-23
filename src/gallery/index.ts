// 图鉴展台：选中一件后停止画地图，画布改画这件东西；右侧是名称和数据，引线标出部件。左侧目录在 ui/panels.ts。
import type { World, WorldModule } from '../../contracts/world.ts';
import { GALLERY, chapterName, type GalleryItem } from '../atlas/data.ts';
import { UI } from '../shared/style.ts';
import { h, icon } from '../ui/dom.ts';
import { EXHIBITS } from './models/index.ts';
import { Studio } from './stage.ts';
import type { Exhibit } from './types.ts';

const CSS = `#ui.has-stage>:not(.rail):not(.side):not(.stage):not(.sheet):not(.toast):not(.reader){visibility:hidden}#ui.has-stage{background:none}
.stage{position:absolute;inset:0 var(--sheet,380px) 0 var(--l);cursor:grab;touch-action:none}.stage:active{cursor:grabbing}.stage svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}.stage line{stroke:${UI.text};stroke-width:1}.stage .pt{position:absolute;left:0;top:0;font-size:13px;line-height:20px;white-space:nowrap;pointer-events:none;color:var(--fg);will-change:transform}.stage .pt i{font-style:normal;color:var(--dim);margin-left:8px;font-family:var(--num)}
.sheet{position:absolute;right:0;top:0;bottom:0;width:380px;padding:26px 36px 28px 0;overflow:auto;scrollbar-width:none}.sheet .x{position:absolute;right:20px;top:18px}.sheet .k{color:var(--dim);font-size:13px}.sheet h2{margin:4px 30px 0 0;font-size:36px;line-height:1.28;font-weight:600;overflow-wrap:anywhere}.sheet .sub{margin:12px 0 0;color:var(--fg);line-height:1.75}.sheet dl{margin:26px 0 0;display:grid;grid-template-columns:auto 1fr}.sheet dt,.sheet dd{margin:0;padding:10px 0;border-top:1px solid var(--line);line-height:26px}.sheet dt{color:var(--dim);font-size:13px;padding-right:20px}.sheet dd{text-align:right;font:300 21px/28px var(--num),"Noto Sans SC",sans-serif}.sheet dd small{display:block;font-size:12px;line-height:16px;color:var(--dim)}.sheet h3{font-size:13px;font-weight:400;color:var(--dim);margin:28px 0 8px}
@media(max-width:1180px){#ui{--sheet:300px}.sheet{width:300px}.sheet h2{font-size:28px}}`;

let world: World, studio: Studio | undefined, root: HTMLElement, stage: HTMLElement | undefined, sheet: HTMLElement | undefined, cur: string | undefined, lines: { l: SVGLineElement; e: HTMLElement; p: NonNullable<Exhibit['parts']>[number]; w: number; y: number }[] = [], turn = 0;
const NS = 'http://www.w3.org/2000/svg';
export const has = (id: string) => id in EXHIBITS;
export const current = () => cur;

const fill = (it: GalleryItem, e: Exhibit | undefined, read: (ch: number) => void, close: () => void) => {
  const guess = (g?: boolean, ch?: number) => g ? h('small', null, '推测') : ch !== undefined ? h('small', null, h('button', { class: 'ch', onclick: () => read(ch) }, `第 ${ch} 章`)) : '', cut = e?.cut && h('button', { class: 'btn pri', onclick: () => { studio!.cutOn = !studio!.cutOn; (cut as HTMLElement).textContent = studio!.cutOn ? '合上' : '剖开'; } }, '剖开');
  sheet!.replaceChildren(h('button', { class: 'x', 'aria-label': '回到地图', title: '回到地图', onclick: close }, icon('close')), h('div', { class: 'k' }, it.cat), h('h2', null, it.name), it.sub ? h('p', { class: 'sub' }, it.sub) : '', cut ? h('div', { class: 'acts' }, cut) : '',
    e?.rows?.length ? h('dl', null, ...e.rows.flatMap(([a, b, ch, g]) => [h('dt', null, a), h('dd', null, b, guess(g, ch))])) : '', e ? '' : h('p', { class: 'note', style: 'margin-top:26px' }, '这一件的三维模型还在制作。'),
    h('h3', null, '出处'), h('div', { class: 'chs' }, ...it.ch.slice(0, 12).map(n => h('button', { class: 'ch', title: chapterName(n), onclick: () => read(n) }, `第 ${n} 章`))));
};
/** 展示一件；read 打开原文，close 回到地图 */
export async function show(id: string, read: (ch: number) => void, close: () => void) {
  const it = GALLERY.find(g => g.id === id); if (!it) return; cur = id; const n = ++turn; studio ??= new Studio(world);
  if (!stage) { stage = h('div', { class: 'stage' }); sheet = h('div', { class: 'sheet' }); root.append(stage, sheet); root.classList.add('has-stage'); bind(stage); world.setStage(studio); }
  await studio.show(undefined); let e: Exhibit | undefined; try { e = await EXHIBITS[id]?.(); } catch (x) { console.error('图鉴模型', id, x); } if (n !== turn || !stage) return; fill(it, e, read, close); stage.replaceChildren(); lines = [];
  if (!e) return; await studio.show(e); if (n !== turn || !stage) return; const svg = document.createElementNS(NS, 'svg'); stage.append(svg); for (const p of e.parts ?? []) { const l = document.createElementNS(NS, 'line') as SVGLineElement, t = h('div', { class: 'pt' }, p.name, p.guess ? h('i', null, '推测') : p.ch !== undefined ? h('i', null, String(p.ch)) : ''); svg.append(l); stage.append(t); lines.push({ l, e: t, p, w: t.offsetWidth, y: 0 }); }
}
export function hide() { if (!stage) return; turn++; cur = undefined; stage.remove(); sheet!.remove(); stage = sheet = undefined; lines = []; root.classList.remove('has-stage'); void studio!.show(undefined); world.setStage(undefined); }

/** 引线：左右两侧各成一列，纵向错开，不互相遮挡 */
const lay = () => {
  if (!stage || !studio?.obj) return; const box = stage.getBoundingClientRect(), o = root.getBoundingClientRect(), ox = box.left - o.left, cx = studio.project(studio.centre.toArray()).x - ox, L: { q: typeof lines[number]; x: number; y: number }[] = [], Rr: typeof L = [];
  const vis = studio.cutOn; for (const q of lines) { const s = studio.project(q.p.at, q.p.dir); if (!Number.isFinite(s.x + s.y)) return; const show = (s.front > (q.p.dir ? .08 : -.15) || !!q.p.inner) && (!q.p.inner || vis); q.e.style.opacity = show ? '1' : '0'; q.l.style.opacity = show ? '.7' : '0'; if (show) (s.x - ox < cx ? L : Rr).push({ q, x: s.x - ox, y: s.y }); }
  for (const [S, side] of [[L, -1], [Rr, 1]] as const) { S.sort((a, b) => a.y - b.y); let last = -1e9; for (const { q, x, y } of S) { const want = Math.max(last + 26, 24, Math.min(box.height - 30, y - 18)); q.y += (want - q.y) * (q.y && Math.abs(want - q.y) < 160 ? .3 : 1); last = want; const tx = side < 0 ? Math.max(q.w + 8, cx - studio.pr - 22) : Math.min(box.width - q.w - 8, cx + studio.pr + 22); q.e.style.transform = `translate(${(side < 0 ? tx - q.w : tx).toFixed(1)}px,${(q.y - 10).toFixed(1)}px)`; const at = { x1: x, y1: y, x2: tx - side * 8, y2: q.y }; for (const [k, v] of Object.entries(at)) q.l.setAttribute(k, v.toFixed(1)); } }
};
const bind = (el: HTMLElement) => {
  let p: [number, number] | undefined; const s = studio!; el.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); s.idle = 0; });
  el.addEventListener('pointermove', e => { if (!p) return; s.want.yaw -= (e.clientX - p[0]) * .0075; s.want.pitch = Math.max(-1.3, Math.min(1.45, s.want.pitch + (e.clientY - p[1]) * .006)); p = [e.clientX, e.clientY]; s.idle = 0; });
  for (const k of ['pointerup', 'pointercancel'] as const) el.addEventListener(k, () => { p = undefined; }); el.addEventListener('wheel', e => { e.preventDefault(); s.want.zoom = Math.max(.12, Math.min(2.2, s.want.zoom * Math.exp(e.deltaY * .0011))); s.idle = 0; }, { passive: false });
};

const mod: WorldModule = {
  id: 'gallery', init(w) { world = w; root = document.getElementById('ui')!; document.head.append(h('style', null, CSS)); },
  update() { if (!stage || !studio) return; const b = stage.getBoundingClientRect(), v = world.camera.viewW; studio.free = v - b.width; studio.shift = (b.left + b.right) / 2 - v / 2; lay(); },
};
export default mod;
