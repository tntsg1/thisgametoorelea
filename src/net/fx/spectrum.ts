// 谱线：横着是章节，一件东西一根竖线，立在它第一次出现的那一章，线越长说明提到它的章越多。拖出一段，只看那一段里登场的。
import { NET } from '../look.ts';
import { count, marks, type Entry } from '../db.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

const L = 44, B = 34;
export class Spectrum extends Pane {
  private P: { e: Entry; n: number; x: number; h: number; hot: number; on: boolean }[] = []; private pick?: (typeof this.P)[0]; /** 列表里指着的那一件 */ lit = ''; private a = 0; private b = 0; private from = 0; private age = calm() ? 9 : 0; private top = 1;
  constructor(list: Entry[], private now: number, private o: { range(a: number, b: number): void; open(e: Entry): void; hover(id: string): void }, range?: [number, number]) { super('spec'); if (range) [this.a, this.b] = range; this.P = list.map(e => ({ e, n: Math.max(1, count(e, now)), x: 0, h: 0, hot: 0, on: true })); this.top = Math.max(4, ...this.P.map(p => p.n)); }
  /** 只亮筛选出来的那些 */ keep(ids: Set<string>) { for (const p of this.P) p.on = ids.has(p.e.i); }
  private X(ch: number) { return L + (this.W - 2 * L) * (ch - 1) / Math.max(1, this.now - 1); } private C(x: number) { return Math.max(1, Math.min(this.now, Math.round(1 + (x - L) / Math.max(1, this.W - 2 * L) * (this.now - 1)))); }
  protected press() { this.from = this.C(this.m.x); } protected click() { if (this.pick) this.o.open(this.pick.e); else if (this.a) { this.a = this.b = 0; this.o.range(0, 0); } }
  protected release() { if (this.m.far >= 5 && this.a) { this.o.range(this.a, this.b); pluck(.5, .5); } }
  protected size() { const g = new Map<number, number>(); /* 同一章登场的东西左右错开一点 */ for (const p of this.P) { const k = g.get(p.e.b) ?? 0; g.set(p.e.b, k + 1); p.x = this.X(p.e.b) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.6; } }
  protected draw(dt: number) {
    const { c, W, H, m } = this, y0 = H - B, tall = y0 - 44; this.age += dt; if (m.down && m.far > 4) { const q = this.C(m.x); this.a = Math.min(q, this.from); this.b = Math.max(q, this.from); }
    c.strokeStyle = NET.wire; c.lineWidth = 1; c.beginPath(); c.moveTo(L, y0 + .5); c.lineTo(W - L, y0 + .5); c.stroke(); c.font = font(12); c.fillStyle = NET.grey; c.textAlign = 'center'; const step = this.now > 700 ? 200 : this.now > 300 ? 100 : this.now > 120 ? 40 : this.now > 40 ? 10 : 5; for (let q = step; q <= this.now; q += step) { const x = this.X(q); c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + 5); c.stroke(); c.fillText(`${q} 章`, x, H - 10); }
    if (this.a) { const x = this.X(this.a), w = Math.max(2, this.X(this.b) - x); c.fillStyle = NET.pale; c.fillRect(x, 30, w, y0 - 30); c.fillStyle = c.strokeStyle = NET.blue; c.beginPath(); c.moveTo(x, y0 + .5); c.lineTo(x + w, y0 + .5); c.stroke(); this.dot(x, y0, 4); this.dot(x + w, y0, 4); c.textAlign = 'left'; c.font = font(13); this.text(this.a === this.b ? `第 ${this.a} 章` : `第 ${this.a} 到 ${this.b} 章`, Math.min(x, W - 180), 20, NET.blue); }
    let best: (typeof this.P)[0] | undefined, bd = 12; const k = 1 - Math.exp(-dt * 12); for (const p of this.P) { const wave = Math.max(0, Math.min(1, (this.age - (p.x - L) / Math.max(1, W) * .7) / .5)); p.h = (12 + Math.sqrt(p.n / this.top) * (tall - 12)) * (1 - Math.pow(1 - wave, 3)); if (m.on && !m.down && p.on && m.y > 24 && m.y < y0 + 6) { const d = Math.abs(p.x - m.x) + (m.y < y0 - p.h ? (y0 - p.h - m.y) * .35 : 0); if (d < bd) { bd = d; best = p; } } }
    if (!m.down && best !== this.pick) { this.pick = best; this.o.hover(best?.e.i ?? ''); } const on = this.lit || this.pick?.e.i || '';
    for (const s of [0, 1, 2]) for (const p of this.P) { const hot = p.e.i === on, dim = !p.on, near = m.on && !this.lit ? Math.max(0, 1 - Math.abs(p.x - m.x) / 46) : 0; if ((hot ? 2 : dim ? 0 : 1) !== s) continue; p.hot += ((hot ? 1 : near * .5) - p.hot) * k; c.globalAlpha = dim ? .35 : 1; c.strokeStyle = c.fillStyle = hot || !dim && near > .05 ? NET.blue : dim ? NET.line : NET.wire; c.lineWidth = hot ? 2.2 : 1.1; const y = y0 - p.h - p.hot * 9; c.beginPath(); c.moveTo(p.x, y0); c.lineTo(p.x, y); c.stroke(); this.dot(p.x, y, hot ? 4.6 : 2.1 + p.hot * 1.4); }
    c.globalAlpha = 1; const p = this.P.find(q => q.e.i === on); if (p) { c.font = font(15, 500); c.textAlign = 'left'; c.textBaseline = 'middle'; const t = p.e.n, w = c.measureText(t).width, x = Math.min(p.x + 10, W - w - 20), y = Math.max(22, y0 - p.h - 20); this.text(t, x, y, NET.blue); c.font = font(12); this.text(`第 ${p.e.b} 章登场，${p.n} 章提到`, Math.min(p.x + 10, W - 180), y + 19, NET.grey); c.textBaseline = 'alphabetic'; }
  }
}
/** 一个条目自己的谱线：它在哪些章里出现。可以拖着看某一章的情况。给了 whole 就画全书：拖的时候只变这一页，松手以后全站一起换到那一章 */
export class Strip extends Pane {
  private M: number[]; at: number; private hits: Set<number>; constructor(e: Entry | number[], private now: number, private time?: (ch: number) => void, keys: number[] = [], private whole?: { cur: number; from?: number; go(ch: number): void }) { super('strip'); this.M = (Array.isArray(e) ? e : marks(e)).filter(c => c <= now); this.at = whole?.cur ?? now; this.hits = new Set(keys.filter(k => k <= now)); }
  private X(ch: number) { return 6 + (this.W - 12) * (ch - 1) / Math.max(1, this.now - 1); } private aim() { if (!this.time) return; const q = Math.max(1, Math.min(this.now, Math.round(1 + (this.m.x - 6) / Math.max(1, this.W - 12) * (this.now - 1)))); if (q !== this.at) { this.at = q; if (!this.whole || q <= this.whole.cur) this.time(q); } }
  set(ch: number) { this.at = ch; } get busy() { return this.m.down; } protected press() { this.aim(); } protected release() { const w = this.whole; if (!w) return; const q = Math.max(w.from ?? 1, this.at); this.at = q; if (q !== w.cur) w.go(q); }
  protected draw() {
    const { c, W, H, m } = this, y = H - 24; if (m.down && m.dx) this.aim(); let near = 0, bd = 7; if (m.on) for (const q of this.M) { const d = Math.abs(this.X(q) - m.x); if (d < bd) { bd = d; near = q; } }
    c.lineWidth = 1; c.strokeStyle = NET.line; c.beginPath(); c.moveTo(0, y + .5); c.lineTo(W, y + .5); c.stroke(); const cap = this.time ? this.at : this.now; for (const q of this.M) { const x = this.X(q), k = m.on ? Math.max(0, 1 - Math.abs(x - m.x) / 34) : 0; c.strokeStyle = q === near || q <= cap && this.hits.has(q) ? NET.blue : q <= cap ? NET.wire : NET.line; c.globalAlpha = q <= cap ? .9 : .7; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 16 - k * 14); c.stroke(); } c.globalAlpha = 1; for (const q of this.hits) { c.fillStyle = q <= cap ? NET.blue : NET.wire; this.dot(this.X(q), y - 34, 2.6); }
    c.font = font(12); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = NET.grey; c.fillText('第 1 章', 0, H - 5); c.textAlign = 'right'; c.fillText(`第 ${this.now} 章`, W, H - 5);
    if (this.time) { const x = this.X(this.at); c.strokeStyle = c.fillStyle = NET.blue; c.beginPath(); c.moveTo(x, 8); c.lineTo(x, y); c.stroke(); this.dot(x, 8, 4.4); c.textAlign = x > W - 90 ? 'right' : 'left'; c.font = font(13); this.text(`第 ${this.at} 章`, x + (x > W - 90 ? -9 : 9), 12, NET.blue); } else if (near) { c.textAlign = this.X(near) > W - 90 ? 'right' : 'left'; c.font = font(13); this.text(`第 ${near} 章`, this.X(near) + (this.X(near) > W - 90 ? -6 : 6), 14, NET.blue); }
  }
}
