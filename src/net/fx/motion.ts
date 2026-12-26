// 端点云的手感：光标是一个点，靠近能点的东西时伸出一条线连过去；分隔线是弦，划过会响应；标题的字能被提起来；换页从点下去的地方拉开一条线。
// 光标本身用系统光标画（不会有延迟），这里只画线。全部画在一张盖住窗口、不接收鼠标的画布上，没有东西要画时不动它。
import { NET } from '../look.ts';

const LINKS = 'a.lk,button,input.f,textarea.f,select.f,.find input,.addr input,tr.go', ROWS = '.li,.th,.fl,.dirs .lk,.kv2 dt,.kv2 dd,.sub', NH = 7;
interface Target { el: HTMLElement; x: number; y: number; w: number; h: number; /** 在滚动区里，坐标跟着滚动走 */ inner: boolean; /** 连线怎么收尾：沿文字底下走，或者绕着外框走 */ box: boolean; /** 输入框：进到里面才连 */ field: boolean; ux: number; uy: number; uw: number }
interface String { el?: HTMLElement; x: number; y: number; w: number; p: number; a: number; t: number; top: number; f: number }
interface Glyph { el: HTMLElement; x: number; y: number; w: number; h: number; v: number; s: number }
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Motion {
  readonly el = document.createElement('canvas'); private c = this.el.getContext('2d')!; private T: Target[] = []; private dirty = true; private stamp = 0; private view?: HTMLElement; private m = { x: 0, y: 0, on: false, down: false, vx: 0, vy: 0 };
  private now?: Target; private len = 0; private mid = { x: 0, y: 0, vx: 0, vy: 0 }; private strings: String[] = []; private row?: Element; private G: Glyph[] = []; private rings: { x: number; y: number; t: number }[] = []; private drawn = false; private box: DOMRect; private t = 0; private W = 0; private H = 0; /** 拨到弦时调用：高低、轻重 */ tone?: (f: number, a: number) => void;
  /** 上一次按下去的位置，换页的线从这里拉开 */ from: [number, number] = [0, 0];
  constructor(private root: HTMLElement) {
    this.el.className = 'fx'; this.box = root.getBoundingClientRect();
    root.addEventListener('pointermove', e => { const m = this.m, x = e.clientX - this.box.left, y = e.clientY - this.box.top; m.vx = x - m.x; m.vy = y - m.y; m.x = x; m.y = y; m.on = true; this.cross(e); }, { passive: true });
    root.addEventListener('pointerleave', () => { this.m.on = false; this.row = undefined; });
    root.addEventListener('pointerdown', e => { this.m.down = true; this.from = [e.clientX - this.box.left, e.clientY - this.box.top]; this.rings.push({ x: this.from[0], y: this.from[1], t: 0 }); }, { capture: true }); addEventListener('pointerup', () => { this.m.down = false; });
    // 按钮：蓝色从鼠标进来的那一侧铺满
    root.addEventListener('pointerover', e => { const b = (e.target as HTMLElement).closest?.<HTMLElement>('.bt'); if (b && !b.contains(e.relatedTarget as Node)) { const r = b.getBoundingClientRect(); b.style.setProperty('--x', (e.clientX - r.left).toFixed(0) + 'px'); b.style.setProperty('--y', (e.clientY - r.top).toFixed(0) + 'px'); } });
  }
  /** 换了一页，或者页面内容变了 */
  attach(view: HTMLElement) { this.view = view; this.now = undefined; this.len = 0; this.strings = []; this.G = []; this.touch(); view.addEventListener('scroll', () => { this.dirty = true; }, { passive: true }); }
  touch() { this.dirty = true; this.stamp = 0; }
  resize() { this.box = this.root.getBoundingClientRect(); this.touch(); }
  // ── 弦：从一行划到相邻一行，经过的那条分隔线被拨动
  private cross(e: PointerEvent) {
    const r = (e.target as HTMLElement).closest?.(ROWS); if (r === this.row) return; const a = this.row; this.row = r ?? undefined; if (!a || !r || a.parentElement !== r.parentElement && !r.contains(a)) return; const A = a.getBoundingClientRect(), B = r.getBoundingClientRect(), low = A.top > B.top ? a : r, q = A.top > B.top ? A : B; if (Math.abs(A.top - B.top) < 4) return; this.pluck(low as HTMLElement, q, e.clientX, Math.min(1, Math.abs(this.m.vy) / 18 + .25));
  }
  /** 拨一下某个元素上沿的线 */
  pluck(el: HTMLElement, q: DOMRect, cx: number, k: number) { const old = this.strings.find(s => s.el === el); if (old) { if (old.t < .12) return; this.free(old); } const s: String = { el, x: q.left - this.box.left, y: q.top - this.box.top + .5, w: q.width, p: Math.max(.04, Math.min(.96, (cx - q.left) / q.width)), a: (this.m.vy >= 0 ? 1 : -1) * (3 + 9 * k), t: 0, top: this.view?.scrollTop ?? 0, f: 21 + 5000 / (q.width + 120) }; el.classList.add('plk'); this.strings.push(s); if (this.strings.length > 14) this.free(this.strings[0]); this.tone?.(1 - Math.min(1, Math.max(0, s.y / Math.max(1, this.H))), k); }
  private free(s: String) { s.el?.classList.remove('plk'); this.strings.splice(this.strings.indexOf(s), 1); }
  // ── 量位置：滚动、改大小、换页以后才量，移动鼠标时不量
  private measure() {
    this.dirty = false; this.stamp = this.t; this.T = []; const v = this.view, b = this.box, H = this.H; if (!v) return; const range = document.createRange();
    for (const el of this.root.querySelectorAll<HTMLElement>(LINKS)) {
      if (el.closest('.view.old,.off,.ph') || el.closest('.sug') || (el as HTMLButtonElement).disabled) continue; const r = el.getBoundingClientRect(); if (!r.width || r.bottom < b.top - 60 || r.top > b.top + H + 60) continue; const inner = v.contains(el), box = el.matches('.bt,.opt button,.cube,.sub') , t = box ? el : el.querySelector<HTMLElement>('b,h2,h3,.hd1,td') ?? el; let u = r; if (!box && t.textContent?.trim()) { range.selectNodeContents(t); const L = range.getClientRects(); u = L.length ? L[0] : r; for (const q of L) if (q.width > u.width && q.top <= L[0].top + 2) u = q; } else if (!box && el.matches('input,textarea,select')) u = r;
      this.T.push({ el, x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, inner, box, field: el.matches('input,textarea,select'), ux: u.left - b.left, uy: u.bottom - b.top + 1, uw: u.width });
    }
    const old = new Map(this.G.map(g => [g.el, g])); this.G = [...v.querySelectorAll<HTMLElement>('h1 .nzc')].flatMap(el => { const r = el.getBoundingClientRect(); if (r.bottom < b.top || r.top > b.top + H) return []; const o = old.get(el); return [{ el, x: r.left - b.left + r.width / 2, y: r.top - b.top - (o ? -o.v : 0), w: r.width, h: r.height, v: o?.v ?? 0, s: o?.s ?? 0 }]; });
  }
  private find(): Target | undefined { const { x, y } = this.m; let best: Target | undefined, d = 92; for (const t of this.T) { const dx = Math.max(t.x - x, 0, x - t.x - t.w), dy = Math.max(t.y - y, 0, y - t.y - t.h); if ((t.field || !t.inner) && dx + dy > 0) continue; const q = Math.hypot(dx, dy) + (t === this.now ? -8 : 0) + (dx + dy === 0 ? -60 + Math.min(40, t.w * t.h / 9000) : 0); if (q < d) { d = q; best = t; } } return best; }
  frame(dt: number) {
    dt = Math.min(dt, .05); this.t += dt; const r = Math.min(2, devicePixelRatio || 1), w = this.root.clientWidth, h = this.root.clientHeight; if (w !== this.W || h !== this.H) { this.W = w; this.H = h; this.el.width = Math.round(w * r); this.el.height = Math.round(h * r); this.resize(); } const busy = this.m.on || this.strings.length || this.rings.length || this.len > .01 || this.G.some(g => Math.abs(g.v) > .05 || Math.abs(g.s) > .05);
    const c = this.c; if (this.drawn) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.el.width, this.el.height); this.drawn = false; } if (!busy) return; if (this.dirty || this.t - this.stamp > 1.2) this.measure(); c.setTransform(r, 0, 0, r, 0, 0); c.lineCap = 'round'; c.lineJoin = 'round'; this.drawn = true;
    this.lift(dt); this.ring(dt); this.wave(dt); this.tether(dt);
  }
  // ── 标题的字：靠近鼠标的被提起来，脚下留一条线和一个点
  private lift(dt: number) { const { m, c } = this; for (const g of this.G) { const d = Math.hypot(m.x - g.x, (m.y - g.y - g.h / 2) * 1.25), to = m.on ? -Math.pow(Math.max(0, 1 - d / (70 + g.h)), 2) * Math.min(26, g.h * .5) : 0; g.s += ((to - g.v) * 190 - g.s * 15) * dt; g.v += g.s * dt; if (Math.abs(g.v) < .04 && Math.abs(g.s) < .4 && !to) { if (g.v) { g.v = g.s = 0; g.el.style.transform = ''; } continue; } g.el.style.transform = `translateY(${g.v.toFixed(2)}px)`; const k = Math.min(1, -g.v / 9); if (k > .12) { const y = g.y + g.h * .93, t = y + g.v; c.globalAlpha = k; c.strokeStyle = c.fillStyle = NET.blue; c.lineWidth = 1; c.beginPath(); c.moveTo(g.x, t); c.lineTo(g.x, y); c.stroke(); c.beginPath(); c.arc(g.x, y, 2.4, 0, 7); c.fill(); c.globalAlpha = 1; } } }
  private ring(dt: number) { const c = this.c; for (const q of [...this.rings]) { q.t += dt / .55; if (q.t >= 1) { this.rings.splice(this.rings.indexOf(q), 1); continue; } const e = 1 - Math.pow(1 - q.t, 3); c.globalAlpha = 1 - q.t; c.strokeStyle = NET.blue; c.lineWidth = 1.5; c.beginPath(); c.arc(q.x, q.y, 5 + e * 40, 0, 7); c.stroke(); c.globalAlpha = 1; } }
  // ── 弦的形状：两头固定、在鼠标的位置拨开，按各阶谐波叠加，高的先停
  private wave(dt: number) {
    const c = this.c, top = this.view?.scrollTop ?? 0; for (const s of [...this.strings]) {
      s.t += dt; if (s.t > .95 || s.el && !s.el.isConnected) { this.free(s); continue; } const y0 = s.y - (top - s.top), n = Math.max(24, Math.min(90, s.w / 11 | 0)), p = s.p, k = 2 * s.a / (Math.PI ** 2 * p * (1 - p)), A: number[] = []; for (let i = 1; i <= NH; i++) A.push(k / (i * i) * Math.sin(i * Math.PI * p) * Math.cos(i * s.f * s.t) * Math.exp(-s.t * (3.2 + i * 1.5))); const hot = Math.exp(-s.t * 3.4);
      c.strokeStyle = NET.line; c.lineWidth = 1; const path = () => { c.beginPath(); for (let i = 0; i <= n; i++) { const u = i / n; let y = 0; for (let j = 0; j < NH; j++) y += A[j] * Math.sin((j + 1) * Math.PI * u); i ? c.lineTo(s.x + u * s.w, y0 + y) : c.moveTo(s.x, y0 + y); } c.stroke(); }; path(); c.globalAlpha = hot; c.strokeStyle = NET.blue; path(); c.globalAlpha = 1;
    }
  }
  // ── 连线：从光标到目标，再沿着文字底下走到另一头，末端是一个点；按钮则绕外框走一圈
  private tether(dt: number) {
    const { m, c } = this; const t = m.on && !this.root.classList.contains('swap') ? this.find() : undefined; if (t !== this.now) { if (t && t.el !== this.now?.el) { this.len = 0; } this.now = t; } this.len = t ? Math.min(1, this.len + dt / .24) : 0; if (!t) { this.mid.x = m.x; this.mid.y = m.y; this.mid.vx = this.mid.vy = 0; return; }
    const e = 1 - Math.pow(1 - this.len, 3), pts: [number, number][] = [], dark = t.el.matches('.bt.p') || !!t.el.closest('.dark,.idc,.blk'), near = Math.max(t.x - m.x, 0, m.x - t.x - t.w) + Math.max(t.y - m.y, 0, m.y - t.y - t.h);
    if (t.box) { const o = 4, X = t.x - o, Y = t.y - o, W = t.w + 2 * o, H = t.h + 2 * o, P = 2 * (W + H), at = (s: number): [number, number] => { s = (s % P + P) % P; return s < W ? [X + s, Y] : s < W + H ? [X + W, Y + s - W] : s < 2 * W + H ? [X + W - (s - W - H), Y + H] : [X, Y + H - (s - 2 * W - H)]; }; let s0 = 0, bd = 1e9; for (let i = 0; i < 40; i++) { const q = at(P * i / 40), d = Math.hypot(q[0] - m.x, q[1] - m.y); if (d < bd) { bd = d; s0 = P * i / 40; } } const turn = P * e * (near > 0 ? .5 : 1), cs = [0, W, W + H, 2 * W + H, P]; pts.push(at(s0)); for (const lap of [0, P]) for (const q of cs) if (q + lap > s0 && q + lap < s0 + turn) pts.push(at(q)); pts.push(at(s0 + turn)); }
    else { const L = Math.abs(m.x - t.ux) <= Math.abs(m.x - t.ux - t.uw), a = Math.max(t.ux, Math.min(t.ux + t.uw, m.x)), end = near > 0 ? (L ? t.ux + t.uw * e : t.ux + t.uw * (1 - e)) : 0; if (near > 0) pts.push([L ? t.ux : t.ux + t.uw, t.uy], [end, t.uy]); else pts.push([a, t.uy], [a + (t.ux + t.uw - a) * e, t.uy]); if (near <= 0) { c.strokeStyle = dark ? NET.paper : NET.blue; c.lineWidth = 1.25; c.beginPath(); c.moveTo(a, t.uy); c.lineTo(a + (t.ux - a) * e, t.uy); c.stroke(); } }
    // 中点是一根弹簧：鼠标甩得快，线就跟着弯；按住时绷直
    const [ax, ay] = pts[0], M = this.mid, hx = (m.x + ax) / 2, hy = (m.y + ay) / 2 + (m.down ? 0 : Math.min(18, Math.hypot(m.x - ax, m.y - ay) * .16)), K = m.down ? 900 : 260, D = m.down ? 40 : 13; M.vx += ((hx - M.x) * K - M.vx * D) * dt; M.vy += ((hy - M.y) * K - M.vy * D) * dt; M.x += M.vx * dt; M.y += M.vy * dt; if (!isFinite(M.x + M.y) || Math.hypot(M.x - hx, M.y - hy) > 260) { M.x = hx; M.y = hy; M.vx = M.vy = 0; }
    c.strokeStyle = c.fillStyle = dark && near <= 0 && !t.box ? NET.paper : NET.blue; c.lineWidth = m.down ? 2 : 1.25; if (Math.hypot(m.x - ax, m.y - ay) > 7) { const f = Math.min(1, this.len * 2.2); c.beginPath(); c.moveTo(m.x, m.y); const cx = 2 * M.x - hx + (hx - M.x) * .5, cy = 2 * M.y - (m.y + ay) / 2 + (hy - M.y) * .5; for (let i = 1; i <= 16; i++) { const u = i / 16 * f, v = 1 - u; c.lineTo(v * v * m.x + 2 * u * v * cx + u * u * ax, v * v * m.y + 2 * u * v * cy + u * u * ay); } c.stroke(); }
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); const q = pts[pts.length - 1]; c.beginPath(); c.arc(q[0], q[1], m.down ? 4.5 : 3.2, 0, 7); c.fill();
  }
  /** 换页：点下去的地方拉出一条横线，两头到边；线分成两条往上往下走，新页面在中间露出来。back 时反过来，旧页面收成一条线 */
  swap(old: HTMLElement | undefined, view: HTMLElement, back: boolean, done: () => void) {
    if (!old || calm()) { old?.remove(); done(); return; } const y = Math.max(8, Math.min(this.H - 8, this.from[1] || this.H / 2)) - view.offsetTop, x = this.from[0] || this.W / 2, H = view.clientHeight, host = view.parentElement!, mk = (c: string) => { const l = document.createElement('i'); l.className = 'cut ' + c; l.style.top = y + 'px'; l.style.setProperty('--ox', x + 'px'); host.append(l); return l; }, a = mk('a'), b = mk('b'), top = back ? old : view, ez = 'cubic-bezier(.6,0,.1,1)', shut = `inset(${Math.max(0, y)}px 0 ${Math.max(0, H - y)}px 0)`, open = 'inset(0px 0 0px 0)'; old.classList.add('old'); top.style.zIndex = '2'; this.root.classList.add('swap');
    const dur = back ? 400 : 470, delay = back ? 0 : 150, F: Keyframe[] = back ? [{ clipPath: open }, { clipPath: shut }] : [{ clipPath: shut }, { clipPath: open }], run = top.animate(F, { duration: dur, delay, easing: ez, fill: 'both' }), up = { transform: `translateY(${-y - 2}px)` }, dn = { transform: `translateY(${H - y + 2}px)` }, zero = { transform: 'translateY(0)' }, o = { duration: dur, delay, easing: ez, fill: 'both' as const };
    a.firstChild; a.animate(back ? [up, zero] : [zero, up], o); b.animate(back ? [dn, zero] : [zero, dn], o); (back ? view : old).animate(back ? [{ transform: 'scale(.972)' }, { transform: 'none' }] : [{ transform: 'none' }, { transform: 'scale(.972)' }], { duration: dur + delay, easing: 'cubic-bezier(.3,0,.2,1)' });
    let end = false; const fin = () => { if (end) return; end = true; old.remove(); run.cancel(); top.style.zIndex = ''; if (back) { for (const l of [a, b]) { l.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 170, easing: ez, fill: 'both' }).finished.then(() => l.remove(), () => l.remove()); } } else { a.remove(); b.remove(); } this.root.classList.remove('swap'); this.touch(); done(); }; run.finished.then(fin, fin); setTimeout(fin, dur + delay + 400);
  }
}

// ── 进场：线先画出来，字再从线上升起来。滚到哪里，哪里才开始
const SHOW = '.ep,.li,.th,.fl,.dirs .lk,.pic,.nav2,table,.cards .lk,.doc p,.body p,.kv2,.bt,.opt,.idc,.hot li,.find';
/** 把标题拆成一个个字，读屏软件照旧读整句 */
export const split = (e: HTMLElement) => { const s = e.textContent ?? ''; if (e.children.length || !s || s.length > 60) return; e.setAttribute('aria-label', s); e.replaceChildren(...[...s].map((c, i) => { const w = document.createElement('span'), q = document.createElement('span'); w.className = 'nzw'; q.className = 'nzc'; w.setAttribute('aria-hidden', 'true'); q.textContent = c; q.style.setProperty('--i', String(Math.round(i * Math.min(34, 420 / s.length)))); w.append(q); return c === ' ' ? document.createTextNode(' ') : w; })); };
export function reveal(view: HTMLElement, delay: number): () => void {
  view.querySelectorAll<HTMLElement>('h1').forEach(split); if (calm()) return () => {}; view.style.setProperty('--d', delay + 'ms'); const L = [...view.querySelectorAll<HTMLElement>(SHOW)].filter(e => !e.parentElement!.closest('.li,.th,.fl,.cards .lk,.dirs .lk')); L.forEach(e => e.classList.add('wait')); let n = 0, last = 0;
  const io = new IntersectionObserver(q => { const now = performance.now(); if (now - last > 90) n = 0; last = now; for (const e of q) if (e.isIntersecting) { const el = e.target as HTMLElement; io.unobserve(el); el.style.setProperty('--i', String(n++ * 34)); el.classList.remove('wait'); el.classList.add('come'); el.addEventListener('animationend', a => { if (a.target === el) el.classList.remove('come'); }); } }, { root: view, rootMargin: '0px 0px -24px 0px' }); L.forEach(e => io.observe(e)); return () => io.disconnect();
}
/** 数字像里程表一样滚到新的值 */
export function roll(e: HTMLElement, s: string) {
  const now = performance.now(); if (e.dataset.v === s || now - +(e.dataset.t ?? -1e9) < 2400) return; e.dataset.t = String(now); const old = e.dataset.v ?? ''; e.dataset.v = s; e.setAttribute('aria-label', s); if (old.length !== s.length || !e.firstElementChild) { e.classList.add('roll'); e.replaceChildren(...[...s].map(c => { const w = document.createElement('span'); w.setAttribute('aria-hidden', 'true'); if (/\d/.test(c)) { w.className = 'dg'; const i = document.createElement('i'); i.textContent = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9'; w.append(i); i.style.transform = `translateY(${-c}0%)`; } else w.textContent = c; return w; })); return; }
  [...s].forEach((c, i) => { if (c === old[i]) return; const w = e.children[i], q = w.firstElementChild as HTMLElement | null; if (q && /\d/.test(c)) q.style.transform = `translateY(${-c}0%)`; else w.textContent = c; });
}
