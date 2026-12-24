// 图鉴展台：选中一件后停止画地图，画布改画这件东西；右侧是名称和数据，引线标出部件。左侧目录在 ui/panels.ts。
import type { World, WorldModule } from '../../contracts/world.ts';
import { GALLERY, chapterName, type GalleryItem } from '../atlas/data.ts';
import { UI } from '../shared/style.ts';
import type { Spec } from '../vaults/spec.ts';
import { closeHall, hallId, openHall, tickHall } from './hall.ts';
import { h, icon } from '../ui/dom.ts';
import { EXHIBITS } from './models/index.ts';
import { Studio } from './stage.ts';
import type { Exhibit } from './types.ts';

const CSS = `#ui.has-stage>:not(.rail):not(.side):not(.stage):not(.sheet):not(.toast):not(.reader){visibility:hidden}#ui.has-stage{background:none}
.stage{position:absolute;inset:0 var(--sheet,400px) 0 var(--l);cursor:grab;touch-action:none;overflow:hidden}.stage:active{cursor:grabbing}.stage svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.stage line{stroke:${UI.text};stroke-width:1}.stage .pt{position:absolute;left:0;top:0;font-size:13px;line-height:20px;white-space:nowrap;pointer-events:none;color:var(--fg);will-change:transform}.stage .pt.go{pointer-events:auto;cursor:pointer}.stage .pt.go:hover{text-decoration:underline;text-underline-offset:5px}.stage .fold{position:absolute;left:28px;top:22px;font-size:14px;height:28px}#ui.has-stage.slim{--l:72px}#ui.has-stage.slim .side{display:none}.stage .cap{position:absolute;left:28px;bottom:24px;display:flex;gap:22px;align-items:baseline;font-size:22px}.stage .cap .btn{font-size:14px;height:28px}.stage .note{position:absolute;left:28px;top:50%;margin:0;color:var(--fg)}.stage .wait{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;font-size:16px;line-height:24px;color:var(--fg);white-space:nowrap;pointer-events:none}.stage .wait.low{left:28px;top:auto;bottom:60px;transform:none;font-size:13px;color:var(--dim)}.stage .pt i{font-style:normal;color:var(--dim);margin-left:8px;font-family:var(--num)}
.sheet{position:absolute;right:0;top:0;bottom:0;width:400px;padding:26px 36px 28px 28px;overflow:auto;scrollbar-width:none;background:var(--ink)}.sheet .x{position:absolute;right:20px;top:18px}.sheet .k{color:var(--dim);font-size:13px}.sheet h2{margin:4px 30px 0 0;font-size:36px;line-height:1.28;font-weight:600;overflow-wrap:anywhere}.sheet .sub{margin:12px 0 0;color:var(--fg);line-height:1.75}.sheet dl{margin:26px 0 0;display:grid;grid-template-columns:auto 1fr}.sheet dt,.sheet dd{margin:0;padding:10px 0;border-top:1px solid var(--line);line-height:26px}.sheet dt{color:var(--dim);font-size:13px;padding-right:20px}.sheet dd{text-align:right;font:300 21px/28px var(--num),"Noto Sans SC",sans-serif}.sheet dd small{display:block;font-size:12px;line-height:16px;color:var(--dim)}.sheet h3{font-size:13px;font-weight:400;color:var(--dim);margin:28px 0 8px}
#ui.has-show>:not(.net):not(.rail):not(.stage):not(.toast){visibility:hidden}.stage.show{inset:0 0 0 var(--nw)}
@media(max-width:1180px){#ui{--sheet:320px}.sheet{width:320px;padding:26px 24px 28px 22px}.sheet h2{font-size:28px}}`;

type Part = NonNullable<Exhibit['parts']>[number]; interface Line { l: SVGLineElement; e: HTMLElement; p: Part; w: number; /** 标签现在的位置，缓慢跟随目标 */ x: number; y: number; on: boolean; /** 排队用的高度 */ k?: number }
let world: World, studio: Studio | undefined, root: HTMLElement, stage: HTMLElement | undefined, sheet: HTMLElement | undefined, cap: HTMLElement | undefined, note: HTMLElement | undefined, wait: HTMLElement | undefined, cutBtn: HTMLElement | undefined, fold: HTMLElement | undefined, at = '', cur: string | undefined, lines: Line[] = [], turn = 0;
const NS = 'http://www.w3.org/2000/svg';
export const has = (id: string) => id in EXHIBITS;
export const current = () => { const q = hallId(); return q ? 'in:' + q : cur; };

/** 收起或展开左边的列表，把地方让给模型 */
const slim = (on: boolean) => { root.classList.toggle('slim', on); if (fold) fold.textContent = on ? '展开列表' : '收起列表'; };
/** 剖开或合上。长条形的展品剖开时先收起列表，合上再放回来 */
const open = (on: boolean) => { studio!.open(on); if (cutBtn) cutBtn.textContent = studio!.cutOn ? '合上' : '剖开'; if (studio!.wide || studio!.tall) slim(studio!.cutOn); };
/** 走近一处 */
const go = (p: Part) => { if (p.inner && !studio!.cutOn) open(true); at = p.name; studio!.focus(p.at, p.r ?? studio!.radius * .16); };
const fill = (it: GalleryItem, e: Exhibit | undefined, read: (ch: number) => void, close: () => void) => {
  const guess = (g?: boolean, ch?: number) => g ? h('small', null, '推测') : ch !== undefined ? h('small', null, h('button', { class: 'ch', onclick: () => read(ch) }, `第 ${ch} 章`)) : '', cut = cutBtn = e?.cut ? h('button', { class: 'btn pri', onclick: () => open(!studio!.cutOn) }, '剖开') : undefined, rooms = (e?.parts ?? []).filter(p => p.inner && p.r);
  sheet!.replaceChildren(h('button', { class: 'x', 'aria-label': '回到地图', title: '回到地图', onclick: close }, icon('close')), h('div', { class: 'k' }, it.cat), h('h2', null, it.name), it.sub ? h('p', { class: 'sub' }, it.sub) : '', cut || it.id === 'zhiyuan' ? h('div', { class: 'acts' }, cut ?? '', it.id === 'zhiyuan' ? h('button', { class: 'btn pri', onclick: () => world.emit('open', { panel: 'gallery', arg: 'in:zhiyuan:all' }) }, '看内部') : '') : '',
    e?.rows?.length ? h('dl', null, ...e.rows.flatMap(([a, b, ch, g]) => [h('dt', null, a), h('dd', null, b, guess(g, ch))])) : '', rooms.length ? h('div', null, h('h3', null, '内部'), h('div', { class: 'chs' }, ...rooms.map(p => h('button', { class: 'ch', title: `剖开并走近${p.name}`, onclick: () => go(p) }, p.name)))) : '', e ? '' : h('p', { class: 'note', style: 'margin-top:26px' }, '这一件的三维模型还在制作。'),
    h('h3', null, '出处'), h('div', { class: 'chs' }, ...it.ch.slice(0, 12).map(n => h('button', { class: 'ch', title: chapterName(n), onclick: () => read(n) }, `第 ${n} 章`))));
};
/** 展示一件；read 打开原文，close 回到地图 */
export async function show(id: string, read: (ch: number) => void, close: () => void, out: (s: Spec) => void = close) {
  /* 建筑内部：编号前面带 in: */ if (id.startsWith('in:')) { clear(); openHall(world, id.slice(3), close, out); return; } closeHall();
  const it = GALLERY.find(g => g.id === id); if (!it) return; cur = id; const n = ++turn; studio ??= new Studio(world);
  if (!stage) { stage = h('div', { class: 'stage' }); sheet = h('div', { class: 'sheet' }); root.append(stage, sheet); root.classList.add('has-stage'); bind(stage); world.setStage(studio); }
  await studio.show(undefined); let e: Exhibit | undefined; try { e = await EXHIBITS[id]?.(); } catch (x) { console.error('图鉴模型', id, x); } if (n !== turn || !stage) return; fill(it, e, read, close); stage.replaceChildren(); lines = []; note = wait = undefined; at = ''; slim(false);
  // 名称和资料已经在右边了；模型出来以前，画面中间写着算到哪一步，出来以后移到左下角
  if (!e) return; stage.append(wait = h('p', { class: 'wait' }, '正在读取')); studio.tell = s => { if (n !== turn || !wait) return; if (s) wait.textContent = s; else { wait.remove(); wait = undefined; } }; let ok = false; try { ok = await studio.show(e); } catch (x) { console.error('图鉴模型', id, x); if (n === turn) { wait?.remove(); wait = undefined; say(); } return; } if (!ok || n !== turn || !stage) return; wait?.classList.add('low');
  const svg = document.createElementNS(NS, 'svg'); cap = h('div', { class: 'cap', style: 'visibility:hidden' }, h('span'), h('button', { class: 'btn', onclick: () => studio!.focus() }, '看全景')); fold = h('button', { class: 'btn fold', onclick: () => slim(!root.classList.contains('slim')) }); slim(false); stage.append(svg, cap, fold);
  for (const p of e.parts ?? []) { const l = document.createElementNS(NS, 'line') as SVGLineElement, t = h('div', { class: 'pt go', title: `走近${p.name}`, onclick: () => go(p) }, p.name, p.guess ? h('i', null, '推测') : p.ch !== undefined ? h('i', null, String(p.ch)) : ''); svg.append(l); stage.append(t); lines.push({ l, e: t, p, w: t.offsetWidth, x: NaN, y: 0, on: false }); }
  const W = Math.max(0, ...lines.map(q => q.w)); studio.margin = lines.length ? studio.wide ? { x: 40, y: 150 } : { x: W + 56, y: 44 } : { x: 48, y: 44 };
}
/** 没画出来时在画面里说明，不留空白 */
/** 画布左边缘在窗口里的位置：端点云打开时画布只占右边 */ const left = () => document.getElementById('view')?.getBoundingClientRect().left ?? 0;
const say = () => { if (stage && !note) stage.append(note = h('p', { class: 'note' }, '这件模型在这台电脑上没有画出来。回到地图再打开一次试试。')); };
export function hide() { const on = !!stage; clear(); closeHall(); if (on) world.setStage(undefined); }
function clear() { if (!stage) return; turn++; cur = undefined; stage.remove(); sheet?.remove(); studio!.white = false; stage = sheet = cap = note = wait = cutBtn = fold = undefined; lines = []; root.classList.remove('has-stage', 'has-show', 'slim'); void studio!.show(undefined); }

/** 端点云商城的展厅：浏览器右边露出来的那块画面里放一件，白色背景，没有文字。返回模型的部件，用来走近看 */
export async function display(id: string): Promise<Part[] | undefined> {
  if (sheet) hide(); const n = ++turn; studio ??= new Studio(world); if (!stage) { stage = h('div', { class: 'stage show' }); root.append(stage); root.classList.add('has-show'); bind(stage); world.setStage(studio); } if (cur === id) return; studio.white = true; cur = id; lines = []; studio.margin = { x: 40, y: 60 };
  await studio.show(undefined); let e: Exhibit | undefined; try { e = await EXHIBITS[id]?.(); if (n !== turn || !e) return; studio.tell = undefined; if (!await studio.show(e)) return; } catch (x) { console.error('商城模型', id, x); return; } return n === turn ? e.parts ?? [] : undefined;
}
/** 展厅里走近一处；不给位置就看全景 */
export const closeUp = (at?: readonly number[], r?: number, yaw?: number) => { if (!studio?.obj) return; studio.focus(at, r); if (yaw !== undefined) studio.want.yaw = yaw; };
/** 展厅里正在展示的模型 */ export const shown = () => studio?.obj;

/** 引线和标签。长条形的展品：标签像小旗一样排在上下两侧，引线竖直；其余排成左右两列。标签之间、标签和模型之间都不重叠。走近看时只留左下角的名字 */
const lay = () => {
  if (!stage || !studio?.obj || !cap) return; const s = studio, box = stage.getBoundingClientRect(), ox = box.left - left(), E = s.ext, l = E.l - ox, r = E.r - ox, near = s.close, W = box.width, H = box.height, A: { q: Line; x: number; y: number }[] = [];
  cap.style.visibility = near ? 'visible' : 'hidden'; if (!near) at = ''; cap.firstElementChild!.textContent = at;
  for (const q of lines) { const v = s.project(q.p.at, q.p.dir); if (!Number.isFinite(v.x + v.y)) return; const on = !near && (s.cutOn ? !!q.p.inner : !q.p.inner && v.front > (q.p.dir ? .08 : -.15)); q.e.style.visibility = q.l.style.visibility = on ? 'visible' : 'hidden'; if (on) A.push({ q, x: v.x - ox, y: v.y }); q.on = on; }
  /** 把标签放到目标位置，引线从 (ax, ay) 连到模型上的点 */ const put = (q: Line, x: number, y: number, ax: number, ay: number, px: number, py: number) => { const k = q.on && Number.isFinite(q.x) && Math.hypot(x - q.x, y - q.y) < 60 ? .35 : 1; q.x = Number.isFinite(q.x) ? q.x + (x - q.x) * k : x; q.y += (y - q.y) * k; const dx = q.x - x, dy = q.y - y; q.e.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y - 10).toFixed(1)}px)`; for (const [k, v] of Object.entries({ x1: px, y1: py, x2: ax + dx, y2: ay + dy })) q.l.setAttribute(k, v.toFixed(1)); };
  if (s.wide) {
    const up: typeof A = [], dn: typeof A = [], mid = (E.t + E.b) / 2; for (const a of A) (a.y < mid ? up : dn).push(a); for (const [a, b] of [[up, dn], [dn, up]]) { a.sort((p, q) => Math.abs(q.y - mid) - Math.abs(p.y - mid)); while (a.length > b.length + 3) b.push(a.pop()!); }
    /* 名字多的时候，左半边的小旗朝左、右半边的朝右，层数减半；还是放不下就把行距收紧到 20 像素 */
    for (const [S, g] of [[up, -1], [dn, 1]] as const) {
      S.sort((a, b) => b.x - a.x); const n = A.length > 14 ? S.length >> 1 : 0, P: { q: Line; x: number; y: number; X: number; t: number; e: number }[] = []; let top = 0;
      for (const [G, e] of [[S.slice(0, S.length - n), 1], [S.slice(S.length - n).reverse(), -1]] as const) { const T: { l: number; r: number; x: number; t: number }[] = []; for (const { q, x, y } of G) { const X = e > 0 ? Math.max(4, Math.min(x, W - q.w - 14)) : Math.min(W - 4, Math.max(x, q.w + 14)), L = e > 0 ? X : X - q.w - 22, R = e > 0 ? X + q.w + 22 : X; let t = 0; for (const o of T) if (e > 0 ? o.x > L - 8 && o.x < R : o.x > L && o.x < R + 8) t = Math.max(t, o.t + 1); while (T.some(o => o.t === t && o.l < R && o.r > L)) t++; T.push({ l: L, r: R, x, t }); P.push({ q, x, y, X, t, e }); top = Math.max(top, t); } }
      const room = (g < 0 ? E.t - 26 : H - E.b - 26) - 16, d = Math.min(27, Math.max(20, room / Math.max(1, top)));
      for (const { q, x, y, X, t, e } of P) { const Y = g < 0 ? Math.max(16, E.t - 26 - t * d) : Math.min(H - 16, E.b + 26 + t * d); put(q, e > 0 ? X + 7 : X - 7 - q.w, Y, X, Y - g * -8, x, y); }
    }
    return;
  }
  const cx = (l + r) / 2, tall = s.tall && s.cutOn; /* 剖开的高楼：点都在中线附近，按高低轮流排到左右两列 */ if (tall) A.sort((a, b) => a.q.p.at[1] - b.q.p.at[1] || a.q.p.at[0] - b.q.p.at[0]);
  const L = A.filter((a, i) => tall ? i % 2 : a.x < cx), R = A.filter(a => !L.includes(a));
  for (const [S, g] of [[L, -1], [R, 1]] as const) { for (const a of S) if (!(Math.abs((a.q.k ?? 1e9) - a.y) < 9)) a.q.k = a.y; /* 高度差不多的两个标签不来回换位 */ S.sort((a, b) => a.q.k! - b.q.k! || a.q.p.at[0] - b.q.p.at[0]); const Y = S.map(a => a.y - 14); for (let i = 0; i < Y.length; i++) Y[i] = Math.max(22, Y[i], i ? Y[i - 1] + 27 : 0); for (let i = Y.length - 1, m = H - 22; i >= 0; m = Y[i--] - 27) Y[i] = Math.min(Y[i], m); S.forEach(({ q, x, y }, i) => { const e = g < 0 ? Math.max(q.w + 10, l - 26) : Math.min(W - q.w - 10, r + 26); put(q, g < 0 ? e - q.w : e, Y[i], e - g * 8, Y[i], x, y); }); }
};
const bind = (el: HTMLElement) => {
  let p: [number, number] | undefined, slide = false; const s = studio!; el.addEventListener('pointerdown', e => { if ((e.target as HTMLElement).closest('.pt,.btn')) return; p = [e.clientX, e.clientY]; slide = e.button === 2 || e.button === 1 || e.shiftKey; el.setPointerCapture(e.pointerId); s.idle = 0; });
  el.addEventListener('pointermove', e => { if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (slide) s.pan(dx, dy); else { const k = s.close ? .45 : 1; s.want.yaw -= dx * .0075 * k; s.want.pitch = Math.max(-1.3, Math.min(1.45, s.want.pitch + dy * .006 * k)); } p = [e.clientX, e.clientY]; s.idle = 0; });
  for (const k of ['pointerup', 'pointercancel'] as const) el.addEventListener(k, () => { p = undefined; }); el.addEventListener('contextmenu', e => e.preventDefault());
  // 滚轮朝指针下的位置走近；双击剖面上的一处直接走过去
  const o = () => root.getBoundingClientRect(); el.addEventListener('wheel', e => { e.preventDefault(); const z = s.want.zoom, to = Math.max(s.closest, Math.min(2.2, z * Math.exp(e.deltaY * .0011))); if (to < z) { const q = s.pick(e.clientX - o().left, e.clientY - o().top); if (q) s.aim.lerp(q, 1 - to / z); at = ''; } else if (to > .9) s.aim.lerp(s.centre, .3); s.want.zoom = to; s.idle = 0; }, { passive: false });
  el.addEventListener('dblclick', e => { const q = s.pick(e.clientX - o().left, e.clientY - o().top); if (q) { at = ''; s.focus(q.toArray(), Math.max(4, s.radius * .035)); } });
};

const mod: WorldModule = {
  id: 'gallery', init(w) { world = w; root = document.getElementById('ui')!; document.head.append(h('style', null, CSS)); },
  update() { tickHall(); if (!stage || !studio) return; const b = stage.getBoundingClientRect(), v = world.camera.viewW; studio.place(v - b.width, (b.left + b.right) / 2 - left() - v / 2); if (studio.fault) say(); lay(); },
};
export default mod;
