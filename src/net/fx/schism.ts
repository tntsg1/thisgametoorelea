// 委员会的分裂：四组线拧成一股，走到 2170 年开始松开，然后一家一家离开。换了归属的东西（实验室、研究所）是从这一组跳到那一组的线。
// 鼠标划过会拨动线；点一个年份，正文滚到那一节；正文滚动时，年份跟着亮。
import { NET } from '../look.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

export interface Knot { year: string; t: string }
interface Side { from: string; to: string; /** 每个节点处的位置，-1 到 1 */ y: number[] }
/** 横着的位置：开头、七个节点、结尾 */ const X0 = [0, .1, .27, .45, .565, .675, .785, .89, 1];
const G: Side[] = [
  { from: '技术部', to: '学院', y: [-.66, -.11, -.11, -.24, -.3, -.64, -.78, -.8, -.8] },
  { from: '生产部', to: '企业', y: [-.06, -.02, -.02, -.05, -.07, -.12, -.36, -.4, -.4] },
  { from: '首席', to: '大裂谷', y: [0, .03, .03, .07, .1, .08, .05, .06, .06] },
  { from: '防务部', to: '军团', y: [.66, .12, .12, .22, .46, .6, .66, .68, .68] },
];
/** 一根线：先后在哪一组、从第几个节点换过去、在组里排第几 */
interface Line { g: [number, number][]; o: number; ph: number; amp: number; t: number; at: number; f: number; last: number; from: number; to: number }
const mk = (g: [number, number][], o: number, from = 0, to = 8): Line => ({ g, o, ph: g[0][0] * 1.7 + o * 1.25, amp: 0, t: 0, at: 0, f: 1, last: NaN, from, to });
export class Schism extends Pane {
  private L: Line[]; private age = calm() ? 9 : 0; /** 正文滚到哪一节 */ now = 0; private hot = -1; private k = 0; private ease = 0;
  constructor(private N: Knot[], private mutant: boolean, private go: (i: number) => void) {
    super('schism'); this.L = [...[-2, -1, 0, 1].map(o => mk([[0, 0]], o)), /* 实验室：2171 年归了防务部 */ mk([[0, 0], [3, 4]], 2), /* 研究所：2173 年归了生产部 */ mk([[0, 0], [1, 6]], 3), mk([[0, 0], [1, 6]], -3), ...[-2, -1, 0, 1, 2].map(o => mk([[1, 0]], o)), ...[-1, 0, 1].map(o => mk([[2, 0]], o, 1)), ...[-2, -1, 0, 1, 2].map(o => mk([[3, 0]], o)), /* 威兰特人：2150 年才有 */ mk([[3, 2]], 3, 2), mk([[3, 2]], -3, 2)];
  }
  private X(u: number) { return 8 + (this.W - 8 - 86) * u; }
  private mid(g: number, u: number) { const Y = G[g].y; let i = 0; while (i < 7 && u > X0[i + 1]) i++; const t = Math.max(0, Math.min(1, (u - X0[i]) / (X0[i + 1] - X0[i]))), s = t * t * (3 - 2 * t); return Y[i] + (Y[i + 1] - Y[i]) * s; }
  private Y(l: Line, u: number, t: number) {
    const S = (this.H - 74) / 2, C = 44 + S, tie = 1 - Math.max(0, Math.min(1, (u - .36) / .22)), src = Math.max(0, 1 - u / .1), hold = tie * (1 - src * .8); let y = 0, w = 0; l.g.forEach(([g, n], i) => { const at = X0[Math.min(8, n)], k = i ? Math.max(0, Math.min(1, (u - at + .02) / .07)) : 1, e = k * k * (3 - 2 * k), z = this.mid(g, u); y = i ? y + (z - y) * e : z; w = e; }); void w;
    const twist = Math.sin(u * 46 + l.ph + t * .55) * .062 * hold; return C + S * (y + l.o * (.016 + .012 * (1 - tie)) * (1 - hold * .4) + twist);
  }
  protected override click() { const { m } = this, i = this.near(); if (i >= 0) { this.go(i); return; } void m; }
  private near() { let b = -1, bd = 40; if (this.m.on) this.N.forEach((_, i) => { const d = Math.abs(this.X(X0[i + 1]) - this.m.x); if (d < bd) { bd = d; b = i; } }); return b; }
  protected draw(dt: number) {
    const { c, W, H, m } = this, still = calm(); this.age += dt; const e = Math.min(1, this.age / 1.9), show = 1 - Math.pow(1 - e, 2.4), end = this.X(show), t = still ? 0 : this.t, mu = (m.x - 8) / Math.max(1, W - 94); this.ease += (this.now - this.ease) * (still ? 1 : 1 - Math.exp(-dt * 7));
    // 拨线：鼠标从一侧到了另一侧
    if (m.on && mu > 0 && mu < 1) { let quiet = false; for (const l of this.L) { const y = this.Y(l, mu, t); if (m.x < end && !Number.isNaN(l.last) && (l.last < 0) !== (m.y - y < 0) && Math.abs(m.y - y) < 40) { l.amp = Math.min(9, 3 + Math.abs(m.y - y - l.last) * .5); l.t = 0; l.at = mu; if (!quiet) { quiet = true; pluck(1 - m.y / H, .22); } } l.last = m.y - y; } } else for (const l of this.L) l.last = NaN;
    let best = -1, bd = 26; if (m.on && m.x < end && mu > 0) for (const l of this.L) { if (mu < X0[l.from]) continue; const d = Math.abs(this.Y(l, mu, t) - m.y); if (d < bd) { bd = d; best = l.g.reduce((g, [q, n]) => mu >= X0[n] || !n ? q : g, l.g[0][0]); } } if (m.on && m.x >= W - 92) { G.forEach((g, i) => { const y = 44 + (H - 74) / 2 * (1 + g.y[8]); if (Math.abs(y - m.y) < 16) best = i; }); } this.hot = best; this.k += ((best >= 0 ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 12)); const n0 = this.near(); this.el.style.cursor = n0 >= 0 ? 'pointer' : '';
    // 年份
    c.textBaseline = 'middle'; c.lineWidth = 1; /* 窄的时候年份挨得太近：正看着的那一年一定写，别的写得下才写 */ const now0 = Math.round(this.ease), nx = this.X(X0[now0 + 1]); let px = -99; this.N.forEach((k, i) => { const x = Math.round(this.X(X0[i + 1])) + .5; if (x > end) return; const on = i === Math.round(this.ease), over = i === n0; c.strokeStyle = c.fillStyle = on || over ? NET.blue : NET.line; c.beginPath(); c.moveTo(x, 34); c.lineTo(x, H - 20); c.stroke(); this.dot(x, 34, on ? 4 : over ? 3.4 : 2.4); c.font = font(on ? 15 : 13, on ? 500 : 400); c.textAlign = 'center'; c.fillStyle = on || over ? NET.blue : NET.grey; if (!on && (x - px < 36 || Math.abs(x - nx) < 40)) return; px = x; c.fillText(k.year, x, 16); });
    c.save(); c.beginPath(); c.rect(0, 0, end, H); c.clip(); c.lineJoin = 'round';
    for (const l of this.L) { l.t += dt; const a = l.amp * Math.exp(-l.t * 3.2), a0 = X0[l.from], mine = this.hot >= 0 && l.g.some(([g]) => g === this.hot), blue = mine || l.g.length > 1 && this.hot < 0; c.strokeStyle = blue ? NET.blue : '#7f9bc4'; c.globalAlpha = this.hot >= 0 && !mine ? 1 - .72 * this.k : blue && !mine ? .75 : 1; c.lineWidth = mine ? 1.5 : 1.05; c.beginPath(); let on = false; for (let x = this.X(a0); ; x = Math.min(end, x + 5)) { const u = (x - 8) / (W - 94); let y = this.Y(l, u, t); if (a > .15) { const d = Math.abs(u - l.at); y += a * Math.cos(l.t * 34) * Math.exp(-d * d * 34); } if (l.from) y += (u - a0 < .05 ? (this.mid(3, a0) * 0) : 0); on ? c.lineTo(x, y) : c.moveTo(x, y); on = true; if (x >= end) break; } c.stroke(); } c.globalAlpha = 1;
    // 变种人：从被抄走的研究所里逃出来，横穿到最下面
    if (this.mutant) { const u0 = X0[6] + .005, y0 = this.mid(0, u0), S = (H - 74) / 2, C = 44 + S; c.strokeStyle = NET.ink; c.setLineDash([3, 4]); c.beginPath(); for (let i = 0; i <= 40; i++) { const q = i / 40, u = u0 + (1 - u0) * q, y = C + S * (y0 + (.96 - y0) * (q * q * (3 - 2 * q))); i ? c.lineTo(this.X(u), y) : c.moveTo(this.X(u), y); } c.stroke(); c.setLineDash([]); }
    c.restore();
    // 两头的名字
    const S = (H - 74) / 2, C = 44 + S; if (show > .97) { c.textAlign = 'left'; G.forEach((g, i) => { const on = i === this.hot, y = C + S * g.y[8]; c.font = font(15, on ? 500 : 400); c.fillStyle = on ? NET.blue : NET.ink; c.fillText(g.to, this.X(1) + 12, y); }); if (this.mutant) { c.font = font(13); c.fillStyle = NET.grey; c.fillText('变种人', this.X(1) + 12, C + S * .96); } }
    if (this.hot >= 0 && m.x < W - 92) { const g = G[this.hot], s = mu < X0[7] ? `${g.from}（后来的${g.to}）` : g.to; c.font = font(14, 500); c.textAlign = 'left'; const w = c.measureText(s).width; this.text(s, Math.min(m.x + 14, W - w - 6), Math.max(50, m.y - 20), NET.blue); }
  }
}
