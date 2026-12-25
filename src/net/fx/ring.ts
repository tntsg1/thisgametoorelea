// 个人主页的圈：一根短线是一个条目，按大类分成几段，段里按登场先后排；看过的是蓝色。按住可以转，点一根就打开。
import { NET } from '../look.ts';
import { count, nameAt, SITE, type Entry } from '../db.ts';
import { isRead } from '../mine.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

interface Ray { e: Entry; a: number; n: number; k: number; read: boolean }
export class Ring extends Pane {
  private R: Ray[] = []; private seg: { t: string; a: number; b: number; n: number; m: number }[] = []; private turn = -Math.PI / 2; private v = 0; private pick?: Ray; private age = calm() ? 9 : 0; private last = 0; private done = 0;
  constructor(groups: [string, Entry[]][], private ch: number, private open: (e: Entry) => void) { super('ringp'); const gap = .05, sum = groups.reduce((a, g) => a + g[1].length, 0), one = (Math.PI * 2 - gap * groups.length) / Math.max(1, sum); let a = gap / 2; const top = Math.max(...groups.flatMap(g => g[1].map(e => count(e, ch)))); for (const [t, L] of groups) { const a0 = a; for (const e of [...L].sort((x, y) => x.b - y.b)) { this.R.push({ e, a, n: Math.sqrt(count(e, ch) / top), k: 0, read: isRead(e) }); a += one; } this.seg.push({ t, a: a0, b: a - one, n: L.length, m: L.filter(isRead).length }); a += gap; } this.done = this.R.filter(r => r.read).length / Math.max(1, this.R.length); }
  protected click() { if (this.pick) this.open(this.pick.e); }
  protected draw(dt: number) {
    const { c, W, H, m } = this, X = W / 2, Y = H / 2, R0 = Math.min(W, H) / 2 - 62, k = 1 - Math.exp(-dt * 13); this.age += dt; const dx = m.x - X, dy = m.y - Y, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    if (m.down && dist > 20) { const d = (dx * m.dy - dy * m.dx) / (dist * dist); this.turn += d; this.v = d / Math.max(dt, .008); } else { this.v *= Math.exp(-dt * 1.8); this.turn += (this.v + (calm() || m.on ? 0 : .02)) * dt; }
    const near = m.on && dist > R0 - 34 && dist < R0 + 62, show = this.age / 1.1; let best: Ray | undefined, bd = .09; const rel = (r: Ray) => { let d = r.a + this.turn - ang; d -= Math.round(d / 6.28318) * 6.28318; return d; };
    if (near && !m.down) for (const r of this.R) { const d = Math.abs(rel(r)); if (d < bd) { bd = d; best = r; } } if (!m.down) { if (best !== this.pick && best) { const q = this.R.indexOf(best); if (Math.abs(q - this.last) > 1) { this.last = q; pluck(.3 + .5 * q / this.R.length, .16); } } this.pick = best; this.el.style.cursor = best ? 'pointer' : ''; }
    c.lineCap = 'butt'; for (const blue of [false, true]) { c.beginPath(); for (const r of this.R) { if (r.read !== blue || r === this.pick) continue; const w = near ? Math.max(0, 1 - Math.abs(rel(r)) / .16) : 0; r.k += (w - r.k) * k; const g = Math.max(0, Math.min(1, show * 1.6 - r.a / 10)), a = r.a + this.turn, l = (6 + r.n * 30 + r.k * 16) * g, x = Math.cos(a), y = Math.sin(a); c.moveTo(X + x * R0, Y + y * R0); c.lineTo(X + x * (R0 + l), Y + y * (R0 + l)); } c.strokeStyle = blue ? NET.blue : NET.wire; c.lineWidth = blue ? 2 : 1.2; c.stroke(); }
    const p = this.pick; if (p) { p.k += (1 - p.k) * k; const a = p.a + this.turn, l = 6 + p.n * 30 + p.k * 20, x = Math.cos(a), y = Math.sin(a); c.strokeStyle = c.fillStyle = NET.blue; c.lineWidth = 2; c.beginPath(); c.moveTo(X + x * (R0 - 10), Y + y * (R0 - 10)); c.lineTo(X + x * (R0 + l), Y + y * (R0 + l)); c.stroke(); this.dot(X + x * (R0 + l), Y + y * (R0 + l), 4); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 1; for (const s of this.seg) { c.strokeStyle = NET.wire; c.beginPath(); c.arc(X, Y, R0 - 6, s.a + this.turn, s.b + this.turn); c.stroke(); const a = (s.a + s.b) / 2 + this.turn, r = R0 - 30; c.font = font(13); c.fillStyle = NET.ink; c.fillText(s.t, X + Math.cos(a) * r, Y + Math.sin(a) * r - 8); c.font = font(12); c.fillStyle = NET.grey; c.fillText(`${s.m} / ${s.n}`, X + Math.cos(a) * r, Y + Math.sin(a) * r + 9); }
    if (p) { c.font = font(20, 500); c.fillStyle = NET.blue; const t = nameAt(p.e, this.ch); c.fillText(t.length > 12 ? t.slice(0, 11) + '…' : t, X, Y - 12); c.font = font(13); c.fillStyle = NET.grey; c.fillText(`${SITE[p.e.k]}　${p.e.c}　${p.read ? '看过' : '没看过'}`, X, Y + 14); } else { c.font = font(44, 200); c.fillStyle = NET.ink; const e = 1 - Math.pow(1 - Math.min(1, show), 3); c.fillText((this.done * 100 * e).toFixed(this.done && this.done < .1 ? 1 : 0) + '%', X, Y - 8); c.font = font(13); c.fillStyle = NET.grey; c.fillText('的条目看过', X, Y + 26); }
  }
}
