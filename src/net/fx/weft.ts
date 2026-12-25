// 一个势力的十六个方面：一行一个方面，横着是章节。几股线就是第几档，变强时线分开，变弱时并拢；小点是一条记录。鼠标经过的地方线会散开，点一行在下面展开。
import { NET } from '../look.ts';
import { ASPECTS, LAST, type Aspect } from '../db.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

export const top = (a: Aspect) => Math.max(...a[1]);
/** 某一方面在某一章时是几档；没写过是 0 */
export const grade = (A: Aspect[], k: number, ch: number) => { let g = 0; for (const a of A) if (a[0] === k && a[3] && top(a) <= ch) g = a[3]; return g; };
interface Row { k: number; L: Aspect[]; /** 换档的地方 */ S: [number, number][]; y: number; hot: number }
const T = 22, HH = 31, LX = 78, RX = 62, GAP = 3.3;
export class Weft extends Pane {
  private R: Row[]; private age = calm() ? 9 : 0; private open = -1; private room = 0; private gap = 0; private pick?: Aspect; private row = -1; readonly blank: string[];
  constructor(A: Aspect[], private a: number, private now: number, private o: { open(k: number): HTMLElement | undefined }) {
    super('weft'); const L = A.filter(x => top(x) <= now), all = ASPECTS.map((_, k) => ({ k, L: L.filter(x => x[0] === k), S: [] as [number, number][], y: 0, hot: 0 })); this.blank = all.filter(r => !r.L.length).map(r => ASPECTS[r.k]); this.R = all.filter(r => r.L.length); for (const r of this.R) for (const x of r.L) if (x[3] && r.S.at(-1)?.[1] !== x[3]) { const c = Math.max(a, top(x)); if (r.S.at(-1)?.[0] === c) r.S.pop(); r.S.push([c, x[3]]); } this.el.style.height = T + this.R.length * HH + 'px';
  }
  get rows() { return this.R.length; }
  /** 点开的那一行下面留出地方，放文字 */
  private toggle(k: number) { this.el.querySelector('.wd1')?.remove(); if (this.open === k) { this.open = -1; this.room = 0; return; } this.open = k; const d = this.o.open(this.R[k].k); if (!d) { this.open = -1; this.room = 0; return; } d.classList.add('wd1'); d.style.top = T + (k + 1) * HH + 'px'; this.el.append(d); this.room = d.offsetHeight + 14; }
  private X(ch: number) { return LX + (this.W - LX - RX) * (ch - this.a) / Math.max(1, this.now - this.a); }
  protected override size() { if (this.open >= 0) { const d = this.el.querySelector<HTMLElement>('.wd1'); if (d) this.room = d.offsetHeight + 14; } }
  protected override click(e: PointerEvent) { if ((e.target as HTMLElement).closest('.wd1')) return; if (this.row >= 0) { this.toggle(this.row); pluck(1 - this.row / 16, .3); } }
  /** 这一处散开多少：股与股之间的距离 */
  private at(r: Row, x: number): [number, number] { let g = r.S[0][1], from = g; for (const [c, v] of r.S) { const q = this.X(c), t = Math.max(0, Math.min(1, (x - q + 9) / 18)); if (t > 0) { from = g + (v - g) * t * t * (3 - 2 * t); g = t >= 1 ? v : g; if (t < 1) return [from, v]; } } return [g, g]; }
  protected draw(dt: number) {
    const { c, W, m } = this; this.age += dt; const d = this.room - this.gap; if (Math.abs(d) > .5) { this.gap += d * (calm() ? 1 : 1 - Math.exp(-dt * 13)); this.el.style.height = T + this.R.length * HH + this.gap + 'px'; } else if (d) { this.gap = this.room; this.el.style.height = T + this.R.length * HH + this.gap + 'px'; }
    this.R.forEach((r, i) => { r.y = T + i * HH + HH / 2 + (this.open >= 0 && i > this.open || this.open < 0 && this.gap > 1 && i > this.last ? this.gap : 0); }); if (this.open >= 0) this.last = this.open;
    const was = this.row; this.row = m.on && !(m.down && m.far > 6) ? this.R.findIndex(r => Math.abs(r.y - m.y) < HH / 2) : -1; if (this.row !== was) this.el.style.cursor = this.row >= 0 ? 'pointer' : ''; this.pick = undefined; if (this.row >= 0) { let bd = 12; for (const a of this.R[this.row].L) { const q = Math.abs(this.X(Math.max(this.a, top(a))) - m.x); if (q < bd) { bd = q; this.pick = a; } } }
    // 章节刻度
    c.font = font(12); c.textBaseline = 'alphabetic'; c.fillStyle = NET.grey; const span = this.now - this.a, step = [5, 10, 20, 50, 100, 200].find(s => span / s <= 7) ?? 200; c.textAlign = 'center'; c.strokeStyle = NET.line; c.lineWidth = 1; for (let q = Math.ceil((this.a + step * .3) / step) * step; q < this.now - step * .3; q += step) { const x = Math.round(this.X(q)) + .5; c.fillText(q + ' 章', x, 11); c.globalAlpha = .5; c.beginPath(); c.moveTo(x, T - 4); c.lineTo(x, T + this.R.length * HH); c.stroke(); c.globalAlpha = 1; }
    c.textBaseline = 'middle'; this.R.forEach((r, i) => {
      const hot = i === this.row || i === this.open, y = r.y; r.hot += ((hot ? 1 : 0) - r.hot) * (1 - Math.exp(-dt * 14)); const e = Math.max(0, Math.min(1, (this.age - i * .035) / .9)), show = 1 - Math.pow(1 - e, 3), x1 = LX + (W - LX - RX) * show, near = i === this.row;
      c.textAlign = 'left'; c.font = font(15, hot ? 500 : 400); c.fillStyle = hot ? NET.blue : NET.ink; c.fillText(ASPECTS[r.k], 0, y + 1);
      if (r.S.length) { c.lineWidth = hot ? 1.25 : 1; c.strokeStyle = hot ? NET.blue : '#7f9bc4'; const x0 = this.X(r.S[0][0]); for (let s = 0; s < 5; s++) { let on = false; c.beginPath(); for (let x = x0; ; x = Math.min(x1, x + 4)) { const [g] = this.at(r, x), b = near ? Math.exp(-Math.pow((x - m.x) / 58, 2)) : 0, o = (Math.min(s, g - 1) - (g - 1) / 2) * (GAP + b * 2.1); on ? c.lineTo(x, y + o) : c.moveTo(x, y + o); on = true; if (x >= x1) break; } if (s < 1 || r.S.some(q => q[1] > s)) c.stroke(); } }
      else { c.strokeStyle = NET.line; c.beginPath(); c.moveTo(LX, y); c.lineTo(x1, y); c.stroke(); }
      for (const a of r.L) { const x = this.X(Math.max(this.a, top(a))); if (x > x1 + 2) continue; const g = r.S.length && x >= this.X(r.S[0][0]) - 1 ? this.at(r, x)[0] : 1, me = a === this.pick; c.fillStyle = me || hot ? NET.blue : a[5] ? NET.blue : NET.wire; this.dot(x, y - (g - 1) / 2 * GAP - 5, me ? 3.6 : a[5] ? 2.2 : 1.7); }
      const g = r.S.at(-1)?.[1] ?? 0; c.font = font(13); c.textAlign = 'right'; c.fillStyle = hot ? NET.blue : NET.grey; c.globalAlpha = show; c.fillText(this.open === i ? '收起' : g ? `${g} 档` : `${r.L.length} 条`, W, y + 1); c.globalAlpha = 1;
    });
    if (this.pick && this.row !== this.open) { const a = this.pick, r = this.R[this.row]; c.font = font(13); c.textAlign = 'left'; let s = `${top(a)} 章　${a[4]}`; const most = W - LX; while (c.measureText(s).width > most) s = s.slice(0, -4) + '…'; const w = c.measureText(s).width, x = Math.max(LX, Math.min(W - w, this.X(Math.max(this.a, top(a))) - 20)), y = r.y - HH / 2 - 9; c.fillStyle = NET.paper; c.fillRect(x - 6, y - 11, w + 12, 21); c.fillStyle = NET.blue; c.fillText(s, x, y); }
    void LAST;
  }
  private last = -1;
}
