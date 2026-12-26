// 端点云的动画。规矩只有一条：动的东西要说明白“从哪来、到哪去、什么变了”，说完就停，不挡着看。
// 换页：点的那个名字飞到新页标题的位置；返回时标题缩回原来那一行。列表换了次序，每一行滑到新位置。链接的下划线从鼠标进来的一侧画过去。
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 快出慢停；两头都慢 */ export const OUT = 'cubic-bezier(.16,.84,.24,1)', IO = 'cubic-bezier(.5,0,.14,1)';
const NAME = '.nm,b,h3,.hd1,.hd2', squash = (s: string) => s.replace(/[\s“”"'‘’·]/g, '');
/** 链接里写着名字的那一块 */
const nameOf = (a: HTMLElement) => a.matches('.tx') ? a : a.querySelector<HTMLElement>(NAME) ?? a;
/** 第一行字占的框（不含后面的空白） */
const inkBox = (e: HTMLElement) => { const r = document.createRange(); r.selectNodeContents(e); const L = [...r.getClientRects()].filter(q => q.width > 1); if (!L.length) return e.getBoundingClientRect(); const a = L[0]; let x = a.left, X = a.right; for (const q of L) if (Math.abs(q.top - a.top) < a.height * .6) { x = Math.min(x, q.left); X = Math.max(X, q.right); } return new DOMRect(x, a.top, X - x, a.height); };

export type Way = 'in' | 'out' | 'side' | 'side-' | 'cut';
export class Motion {
  /** 点下去的那个链接 */ private src?: HTMLElement; private at = 0; private halt?: () => void;
  constructor(private root: HTMLElement) {
    root.addEventListener('pointerdown', e => this.mark((e.target as HTMLElement).closest?.<HTMLElement>('.lk')), { capture: true }); root.addEventListener('keydown', e => { if (e.key === 'Enter') this.mark((document.activeElement as HTMLElement | null)?.closest<HTMLElement>('.lk')); }, { capture: true });
    // 下划线从鼠标进来的一侧画出去，离开时朝出去的一侧收回；按钮的蓝色从鼠标进来的地方铺开
    const side = (e: PointerEvent) => { const b = (e.target as HTMLElement).closest?.<HTMLElement>('.lk,.bt'); if (!b || b.contains(e.relatedTarget as Node)) return; const t = b.matches('.bt') ? b : nameOf(b), r = t.getBoundingClientRect(), k = e.clientX > r.left + r.width / 2; b.style.setProperty('--a', k ? '100%' : '0%'); b.style.setProperty('--b', k ? '0%' : '100%'); if (b.matches('.bt')) { b.style.setProperty('--x', (e.clientX - r.left).toFixed(0) + 'px'); b.style.setProperty('--y', (e.clientY - r.top).toFixed(0) + 'px'); } };
    root.addEventListener('pointerover', side); root.addEventListener('pointerout', side);
  }
  private mark(a?: HTMLElement | null) { this.src = a ?? undefined; this.at = performance.now(); }
  /** 正在换页时又点了别处：上一次立刻收尾 */ stop() { this.halt?.(); }
  /** 换页。old 是旧页，view 是新页，都已经放在 host 里；was 是离开的地址 */
  swap(old: HTMLElement, view: HTMLElement, way: Way, was: string) {
    this.stop(); const src = performance.now() - this.at < 1200 ? this.src : undefined; this.src = undefined; if (calm() || way === 'cut') { old.remove(); return; }
    const host = view.parentElement!, H0 = host.getBoundingClientRect(), h1 = way === 'out' ? old.querySelector<HTMLElement>('h1') : view.querySelector<HTMLElement>('h1'), row = way === 'out' ? [...view.querySelectorAll<HTMLElement>('a.lk')].find(a => a.dataset.u === was && seen(a, H0)) : src?.isConnected && old.contains(src) ? src : undefined;
    const small = row && nameOf(row), A: Animation[] = [], ghosts: HTMLElement[] = [], hid: HTMLElement[] = []; let done = false; old.classList.add('old');
    const fin = () => { if (done) return; done = true; this.halt = undefined; for (const a of A) a.cancel(); ghosts.forEach(g => g.remove()); hid.forEach(e => { e.style.visibility = ''; }); old.remove(); }; this.halt = fin;
    const T = way === 'in' || way === 'out' ? 380 : 300, [a, b] = way === 'out' ? [h1, small] : [small, h1]; let carried = false;
    // 名字飞过去：两头的字一样时才飞，不一样就不硬凑
    if (a && b && seen(a, H0) && seen(b, H0) && same(a, b)) {
      const p = inkBox(a), q = inkBox(b), s = getComputedStyle(b), f = parseFloat(s.fontSize), k = parseFloat(getComputedStyle(a).fontSize) / f, g = document.createElement('div'); g.className = 'fly'; g.textContent = (a.textContent!.length < b.textContent!.length ? a : b).textContent!.trim(); g.style.cssText = `left:${q.left - H0.left}px;top:${q.top - H0.top}px;height:${q.height}px;font:${s.font};line-height:${q.height}px;letter-spacing:${s.letterSpacing}`; host.append(g); ghosts.push(g); carried = true;
      for (const e of [a, b]) { e.style.visibility = 'hidden'; hid.push(e); } const run = g.animate([{ transform: `translate(${p.left - q.left}px,${p.top + (p.height - q.height * k) / 2 - q.top}px) scale(${k})`, color: getComputedStyle(a).color }, { transform: 'none', color: s.color }], { duration: T, easing: IO, fill: 'both' }); A.push(run); run.finished.then(fin, () => {});
    }
    // 旧页很快让开，新页按块淡入，朝着走的方向挪一小段
    const dx = way === 'side' ? 26 : way === 'side-' ? -26 : 0, dy = way === 'in' ? 14 : way === 'out' ? -10 : 0; view.style.zIndex = '1'; old.style.zIndex = '2'; const off = old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${-dx * .6}px,${-dy * .5}px)` }], { duration: carried ? 150 : 110, easing: 'ease-out', fill: 'both' }); A.push(off); off.finished.then(() => { old.style.visibility = 'hidden'; }, () => {});
    let n = 0, last: Animation | undefined; for (const e of blocks(view, H0)) { last = e.animate([{ opacity: 0, transform: `translate(${dx}px,${dy}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, delay: (carried ? 110 : 50) + Math.min(n++, 5) * 34, easing: OUT, fill: 'backwards' }); last.id = 'come'; }
    if (!carried) (last ?? off).finished.then(fin, fin); setTimeout(fin, 900);
  }
}
const seen = (e: HTMLElement, b: DOMRect) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > b.top + 4 && r.top < b.bottom - 4; };
const same = (a: HTMLElement, b: HTMLElement) => { const x = squash(a.textContent ?? ''), y = squash(b.textContent ?? ''); return x.length > 0 && y.length > 0 && x.length < 34 && y.length < 34 && (x === y || Math.min(x.length, y.length) > 1 && (x.startsWith(y) || y.startsWith(x))); };
/** 第一屏里的大块：页面的直接下级，只有一两块时再往里一层 */
const blocks = (v: HTMLElement, b: DOMRect) => { let L = [...(v.querySelector('.pg') ?? v).children] as HTMLElement[]; if (L.length < 3) L = L.flatMap(e => e.children.length > 1 && !e.matches('.hero,.pn') ? [...e.children] as HTMLElement[] : [e]); return L.filter(e => getComputedStyle(e).position !== 'sticky' && seen(e, b)).slice(0, 14); };

/** 滚到才画的东西：栏目线、图片、量的长短。文字不等，直接就在 */
const SHOW = '.ep,.pic,.hot .ln,.draw';
export function reveal(view: HTMLElement): () => void {
  if (calm()) return () => {}; const L = [...view.querySelectorAll<HTMLElement>(SHOW)]; L.forEach(e => e.classList.add('wait')); let n = 0, last = 0;
  const io = new IntersectionObserver(q => { const now = performance.now(); if (now - last > 90) n = 0; last = now; for (const e of q) if (e.isIntersecting) { const el = e.target as HTMLElement; io.unobserve(el); el.style.setProperty('--i', String(Math.min(n++, 9) * 26)); el.classList.remove('wait'); el.classList.add('come'); } }, { root: view, rootMargin: '0px 0px -16px 0px' }); L.forEach(e => io.observe(e)); return () => io.disconnect();
}

const gone = new WeakSet<Element>();
/** 列表换内容：还在的滑到新位置，新来的从右边进来，走掉的原地淡出。每一行要有 data-k */
export function flow(box: HTMLElement, rows: HTMLElement[]) {
  const old = new Map([...box.children].filter(e => !gone.has(e)).map(e => [(e as HTMLElement).dataset.k, { e: e as HTMLElement, y: (e as HTMLElement).offsetTop, x: (e as HTMLElement).offsetLeft, w: (e as HTMLElement).offsetWidth }])); for (const e of [...box.children]) if (gone.has(e)) e.remove();
  if (calm() || !old.size || !box.isConnected) { box.replaceChildren(...rows); return; } const keep = new Set(rows.map(r => r.dataset.k)); box.replaceChildren(...rows); if (getComputedStyle(box).position === 'static') box.style.position = 'relative'; const N = rows.map(r => [r.offsetLeft, r.offsetTop]);
  for (const [k, o] of old) if (!keep.has(k)) { o.e.style.cssText += `;position:absolute;left:${o.x}px;top:${o.y}px;width:${o.w}px;pointer-events:none`; gone.add(o.e); box.append(o.e); o.e.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(-14px)' }], { duration: 160, easing: 'ease-out', fill: 'both' }).finished.then(() => o.e.remove(), () => o.e.remove()); }
  rows.forEach((r, i) => { const o = old.get(r.dataset.k); if (!o) { r.animate([{ opacity: 0, transform: 'translateX(22px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 60 + i * 14, easing: OUT, fill: 'backwards' }); return; } const [x, y] = N[i], dx = o.x - x, dy = o.y - y; if (Math.abs(dx) + Math.abs(dy) > 1) r.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 420, easing: IO }); });
}
/** 展开、收起：高度走过去，不跳 */
export function fold(e: HTMLElement, open: boolean) {
  const from = e.hidden ? 0 : e.offsetHeight; if (open) e.hidden = false; const to = open ? e.scrollHeight : 0; if (calm() || from === to) { e.hidden = !open; return; } e.getAnimations().forEach(a => a.cancel()); e.style.overflow = 'hidden'; const run = e.animate([{ height: from + 'px', opacity: from ? 1 : 0 }, { height: to + 'px', opacity: open ? 1 : 0 }], { duration: 160 + Math.min(180, Math.abs(to - from) * .3), easing: IO }); run.finished.then(() => { e.style.overflow = ''; e.hidden = !open; }, () => {});
}
/** 一条蓝线带一个点，从上一个位置滑到新的位置：导航、页内标签都用它 */
export class Cursor {
  readonly el = document.createElement('i'); private on = false; constructor(private box: HTMLElement) { this.el.className = 'cur'; this.el.setAttribute('aria-hidden', 'true'); }
  to(e: HTMLElement | null | undefined) { if (!this.el.isConnected) this.box.append(this.el); if (!e || !e.offsetWidth) { this.el.style.opacity = '0'; this.on = false; return; } if (!this.on) this.el.style.transition = 'none'; this.el.style.transform = `translateX(${e.offsetLeft}px)`; this.el.style.width = e.offsetWidth + 'px'; this.el.style.opacity = '1'; if (!this.on) { void this.el.offsetWidth; this.el.style.transition = ''; this.on = true; } }
}
/** 数字像里程表一样滚到新的值 */
export function roll(e: HTMLElement, s: string, wait = 2400) {
  const now = performance.now(); if (e.dataset.v === s || now - +(e.dataset.t ?? -1e9) < wait) return; e.dataset.t = String(now); const old = e.dataset.v ?? ''; e.dataset.v = s; e.setAttribute('aria-label', s); if (old.length !== s.length || !e.firstElementChild) { e.classList.add('roll'); e.replaceChildren(...[...s].map(c => { const w = document.createElement('span'); w.setAttribute('aria-hidden', 'true'); if (/\d/.test(c)) { w.className = 'dg'; const i = document.createElement('i'); i.textContent = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9'; w.append(i); i.style.transform = `translateY(${-c}0%)`; } else w.textContent = c; return w; })); return; }
  [...s].forEach((c, i) => { if (c === old[i]) return; const w = e.children[i], q = w.firstElementChild as HTMLElement | null; if (q && /\d/.test(c)) q.style.transform = `translateY(${-c}0%)`; else w.textContent = c; });
}
