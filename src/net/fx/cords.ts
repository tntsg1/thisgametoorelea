// 信箱：每封信用一根线吊着，没读过的末端是实心的蓝点。鼠标带起的风会让线晃，抓住往下一拉就打开。
import { NET } from '../look.ts';
import { rnd, type Mail } from '../core.ts';
import { font, Pane, pluck } from './pane.ts';

interface Cord { m?: Mail; x: number; L: number; a: number; v: number; s: number; sv: number; X: number; Y: number }
export class Cords extends Pane {
  private C: Cord[]; private pick?: Cord; private held?: Cord; private grow = 0; private lx = 0; private ly = 0;
  constructor(mails: Mail[], private go: (id: string) => void) { super('cords'); const M = mails.slice(0, 14); this.C = (M.length ? M : [undefined]).map((m, i) => ({ m, x: 0, L: 74 + rnd((m?.id ?? '空') + '长') * 118 + (i % 2) * 26, a: (rnd((m?.id ?? '') + i) - .5) * .9, v: 0, s: 0, sv: 0, X: 0, Y: 0 })); }
  protected size() { const n = this.C.length, g = Math.min(190, (this.W - 150) / Math.max(1, n - 1)), x0 = n < 4 ? this.W * .34 : 75; this.C.forEach((q, i) => { q.x = x0 + i * g; }); }
  protected press() { this.held = this.pick; } protected release() { const h = this.held; this.held = undefined; if (h?.m && h.s > 26) { h.sv = -900; pluck(1 - h.L / 220, 1); const id = h.m.id; setTimeout(() => this.go(id), 170); } } protected click() { const p = this.pick; if (p?.m) { p.sv = 420; const id = p.m.id; setTimeout(() => this.go(id), 200); } }
  protected draw(dt: number) {
    const { c, m, C } = this; this.grow = Math.min(1, this.grow + dt / .9); const vx = m.on ? (m.x - this.lx) / Math.max(dt, .008) : 0, vy = m.on ? (m.y - this.ly) / Math.max(dt, .008) : 0; this.lx = m.x; this.ly = m.y; let bd = 46; if (!this.held) this.pick = undefined;
    for (let k = 0; k < 3; k++) for (const q of C) { const h = dt / 3, L = q.L + q.s; if (q === this.held) { const dx = m.x - q.x, dy = Math.max(20, m.y), a = Math.atan2(dx, dy), l = Math.hypot(dx, dy); q.a += (a - q.a) * .3; q.s += (Math.min(90, l - q.L) - q.s) * .3; q.v = q.sv = 0; continue; } const d = Math.hypot(q.X - m.x, q.Y - m.y), w = m.on && Math.abs(vx) < 9000 ? Math.exp(-d * d / 9000) * vx * .055 : 0; q.v += (-980 / L * Math.sin(q.a) * 1.6 - q.v * .85 + w) * h; q.a = Math.max(-1.3, Math.min(1.3, q.a + q.v * h)); q.sv += (-q.s * 260 - q.sv * 9 + (m.on ? Math.exp(-d * d / 5000) * vy * .1 : 0)) * h; q.s = Math.max(-30, q.s + q.sv * h); }
    c.strokeStyle = NET.ink; c.lineWidth = 1; c.beginPath(); c.moveTo(0, .5); c.lineTo(this.W * this.grow, .5); c.stroke();
    for (const q of C) { const L = (q.L + q.s) * (1 - Math.pow(1 - this.grow, 3)); q.X = q.x + Math.sin(q.a) * L; q.Y = Math.cos(q.a) * L; if (!this.held && m.on) { const d = Math.min(Math.hypot(q.X - m.x, q.Y - m.y), m.y < q.Y + 40 && m.y > q.Y - 10 ? Math.abs(q.X - m.x) : 99); if (d < bd && q.m) { bd = d; this.pick = q; } } }
    c.textBaseline = 'middle'; c.textAlign = 'center'; for (const q of C) {
      const on = q === this.pick, un = q.m && !q.m.read, col = on || un ? NET.blue : NET.wire, bow = q.v * 9; c.strokeStyle = col; c.lineWidth = on ? 1.6 : 1; c.beginPath(); c.moveTo(q.x, 0); c.quadraticCurveTo((q.x + q.X) / 2 - bow, q.Y / 2, q.X, q.Y); c.stroke(); c.fillStyle = un ? NET.blue : NET.paper; c.beginPath(); c.arc(q.X, q.Y, un ? 7 : 5, 0, 7); c.fill(); c.lineWidth = 1.5; c.stroke();
      if (!q.m) { c.font = font(14); this.text('没有信', q.X, q.Y + 24, NET.grey); continue; } if (C.length > 7 && !on) continue; c.font = font(14, on ? 600 : 500); const s = q.m.title.length > 12 && !on ? q.m.title.slice(0, 12) + '…' : q.m.title; this.text(s, Math.max(c.measureText(s).width / 2 + 6, Math.min(this.W - c.measureText(s).width / 2 - 6, q.X)), q.Y + 24, on ? NET.blue : NET.ink); c.font = font(12); this.text(q.m.from, q.X, q.Y + 42, NET.grey);
    } if (this.held?.m) { c.font = font(12.5, 500); this.text(this.held.s > 26 ? '松手打开' : '往下拉', this.held.X, this.held.Y - 20, NET.blue); } c.textAlign = 'left';
  }
}
