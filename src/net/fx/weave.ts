// 众力：每个项目是一块正在织的布，出钱的人越多线越密，织到哪里就是筹到哪里。鼠标划过，线会让开、晃一阵再停；支持一个项目，就多一根自己的线穿过去。
import { NET } from '../look.ts';
import { rnd } from '../core.ts';
import { font, Pane, pluck } from './pane.ts';

export interface Cloth { id: string; title: string; k: number; people: number; mine: boolean }
interface Row { q: Cloth; y: number; h: number; n: number; k: number; hot: number; add: number }
export class Weave extends Pane {
  private R: Row[]; private warp: { x: number; o: number; v: number }[] = []; private grow = 0; private pick?: Row; private px = 0; private py = 0; private run: { r: Row; j: number; t: number }[] = [];
  constructor(L: Cloth[], private go: (id: string) => void) { super('weave'); this.R = L.map(q => ({ q, y: 0, h: 0, n: Math.max(5, Math.min(15, Math.round(Math.pow(q.people, .26) * .95))), k: 0, hot: 0, add: q.mine ? 1 : 0 })); this.el.style.height = this.R.reduce((s, r) => s + r.n * 3.6 + 62, 44) + 'px'; }
  protected size() { const n = Math.round(this.W / 9); this.warp = Array.from({ length: n + 1 }, (_, i) => ({ x: i / n * this.W, o: 0, v: 0 })); let y = 20; for (const r of this.R) { r.h = (r.n - 1) * 3.6; r.y = y + 36 + r.h / 2; y += r.h + 62; } }
  protected click() { if (this.pick) this.go(this.pick.q.id); }
  /** 指到列表里的一项 */ light(id: string) { this.R.forEach(r => { r.hot = r.q.id === id ? 1 : r.hot; }); }
  /** 一根竖线在高度 y 处偏了多少：鼠标把附近的线往两边推，离开以后左右晃 */
  private off(w: { x: number; o: number }, y: number) { const d = y - this.py; return w.o * Math.exp(-d * d / 9800); }
  protected draw(dt: number) {
    const { c, m, warp, W, H } = this; this.grow = Math.min(1, this.grow + dt / 1.8); if (m.on) { if (Math.abs(m.x - this.px) > 9) pluck(1 - m.x / W, Math.min(.5, Math.abs(m.x - this.px) / 90)); this.px = m.x; this.py += (m.y - this.py) * (1 - Math.exp(-dt * 18)); }
    for (const w of warp) { const d = w.x - this.px, f = m.on ? Math.sign(d || 1) * Math.exp(-d * d / 2600) * 24 : 0; w.v += ((f - w.o) * 210 - w.v * 7) * dt; w.o += w.v * dt; }
    if (!m.down) { this.pick = m.on ? this.R.find(r => m.y > r.y - r.h / 2 - 32 && m.y < r.y + r.h / 2 + 24) : undefined; }
    // 竖线
    c.lineWidth = 1; c.strokeStyle = NET.line; c.beginPath(); for (const w of warp) { const g = Math.min(1, this.grow * 2.2 - w.x / W); if (g <= 0) continue; const h = H * g; for (let y = 0; y <= h; y += 12) { const x = w.x + this.off(w, y); y ? c.lineTo(x, y) : c.moveTo(x, y); } } c.stroke();
    for (const r of this.R) {
      const to = Math.max(0, Math.min(1, this.grow * 1.8 - .5)) * Math.min(1, r.q.k); r.k += (to - r.k) * (1 - Math.exp(-dt * 4)); const on = r === this.pick, x1 = 44 + (W - 88) * r.k, i1 = Math.round(x1 / W * (warp.length - 1)); r.hot += ((on ? 1 : 0) - r.hot) * (1 - Math.exp(-dt * 9)); const h = r.h * (1 + r.hot * .28), y0 = r.y - h / 2, lit = r.hot > .3;
      c.strokeStyle = NET.line; c.lineWidth = 1; c.beginPath(); c.moveTo(44, r.y); c.lineTo(W - 44, r.y); c.stroke(); // 还没织的部分
      // 横线一上一下地穿过竖线：压在上面的一截画，穿到底下的一截断开
      for (const ply of [0, 1]) { c.strokeStyle = ply ? NET.blue : lit ? NET.blue : NET.grey; c.lineWidth = ply ? 2.2 : 1.15; c.beginPath(); for (let j = 0; j < r.n; j++) { if (+(r.add > 0 && j === r.n >> 1) !== ply) continue; const y = y0 + h * j / Math.max(1, r.n - 1), end = i1 - Math.round(rnd(r.q.id + j) * 2.2), b = Math.round(44 / W * (warp.length - 1)); for (let i = b; i < end; i++) { if ((i + j) % 2) continue; const p = warp[i], q = warp[i + 1], yy = y + (this.off(p, y) * .16); c.moveTo(p.x + this.off(p, y) - 3.5, yy); c.lineTo(q.x + this.off(q, y) + 3.5, yy); } } c.stroke(); }
      // 梭子：在布的前沿上下来回
      const s = (this.t * (.5 + r.n * .03) + r.y) % 2, sy = y0 + h * (s < 1 ? s : 2 - s); if (r.q.k < 1) { c.strokeStyle = c.fillStyle = NET.blue; c.lineWidth = 1.2; const w = warp[Math.min(i1, warp.length - 1)], sx = x1 + this.off(w, sy); c.beginPath(); c.moveTo(sx - 26, sy); c.lineTo(sx, sy); c.stroke(); this.dot(sx, sy, 3.4); } else { c.fillStyle = NET.blue; this.dot(x1, r.y, 4); }
      c.textBaseline = 'middle'; c.font = font(15, 500); let ti = r.q.title.length > 26 ? r.q.title.slice(0, 26) + '…' : r.q.title; if (c.measureText(ti).width > W - 156) { while (ti.length > 2 && c.measureText(ti + '…').width > W - 156) ti = ti.slice(0, -1); ti = ti.replace(/[…《“（]+$/, '') + '…'; } this.text(ti, 44, r.y - r.h / 2 - 17, lit ? NET.blue : NET.ink); c.textAlign = 'right'; c.font = `300 24px Barlow,"Noto Sans SC",sans-serif`; this.text((Math.min(1, r.k) * 100).toFixed(0) + '%', W - 44, r.y - r.h / 2 - 17, lit ? NET.blue : NET.ink); c.textAlign = 'left';
    }
    // 新穿进去的线
    c.strokeStyle = c.fillStyle = NET.blue; for (const q of [...this.run]) { q.t = Math.min(1, q.t + dt / 1.1); const r = q.r, x1 = 44 + (W - 88) * r.k, k = 1 - Math.pow(1 - q.t, 2), x = 44 + (x1 - 44) * k, y = r.y; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, y); c.lineTo(x, y); c.stroke(); this.dot(x, y, 5); if (q.t >= 1) { this.run.splice(this.run.indexOf(q), 1); r.add = 1; for (const w of warp) w.v += Math.sin(w.x * .09) * 60; } }
  }
  /** 支持以后：一根蓝线从左边穿到布的前沿 */
  give(id: string, k: number) { const r = this.R.find(q => q.q.id === id); if (r) { r.q.k = k; this.run.push({ r, j: 0, t: 0 }); } }
}
