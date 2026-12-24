// 交易所：每家公司的股价是一道山脊，一前一后排开。拖动可以转，鼠标左右移动是翻日期，指到哪道山脊就读哪家的价。
import { NET } from '../look.ts';
import { num } from '../core.ts';
import { events, bars, quote, type Sym } from '../market.ts';
import { Pane } from './pane.ts';

const D = 150;
export class Ridge extends Pane {
  private L: { s: Sym; v: number[]; raw: number[]; d0: number; ev: { i: number; t: string }[]; hot: number }[]; private yaw = -.46; private pitch = .68; private vy = 0; private grow = 0; private pick = -1; private at = D - 1; private P: [number, number][][] = [];
  constructor(syms: Sym[], private ch: number, private go: (id: string) => void) {
    super('ridge'); this.L = syms.map(s => { const b = bars(s.id, ch, D), raw = b.map(q => q.c), lo = Math.min(...raw), hi = Math.max(...raw), d0 = b[0].d; while (raw.length < D) raw.unshift(raw[0]); return { s, raw, d0: d0 - (D - b.length), v: raw.map(x => (x - lo) / Math.max(.01, hi - lo)), ev: events(s.id, ch).map(e => ({ i: Math.floor(e[0] * 1.25) - (d0 - (D - b.length)), t: e[3] })).filter(e => e.i >= 0 && e.i < D), hot: 0 }; });
  }
  /** 放大多少、中心在哪：每帧按八个角算，转到哪个角度都不会出画面 */ private fit = [400, 0, 0];
  private frameIn(z: number, dt: number) { const was = this.fit; this.fit = [1, 0, 0]; let l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (const x of [-1.55, 1.55]) for (const y of [0, .62]) for (const s of [-z, z]) { const p = this.at3(x, y, s); l = Math.min(l, p[0]); r = Math.max(r, p[0]); t = Math.min(t, p[1]); b = Math.max(b, p[1]); } const L = 26, R = 128, T = 34, B = 22, k = Math.min((this.W - L - R) / (r - l), (this.H - T - B) / (b - t)), to = [k, L + (this.W - L - R) / 2 - (l + r) / 2 * k, T + (this.H - T - B) / 2 - (t + b) / 2 * k], e = was[1] ? Math.min(1, dt * 9) : 1; this.fit = was.map((v, i) => v + (to[i] - v) * e); }
  protected click() { if (this.pick >= 0) this.go(this.L[this.pick].s.id); }
  private at3(x: number, y: number, z: number): [number, number, number] { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), X = x * c - z * s, Z = x * s + z * c, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), Y = y * cp - Z * sp, d = 5.4 + y * sp + Z * cp, k = this.fit[0] / d; return [this.fit[1] + X * k, this.fit[2] - Y * k, d]; }
  protected draw(dt: number) {
    const { c, m, L } = this, n = L.length; this.grow = Math.min(1, this.grow + dt / 1.5); if (m.down) { this.yaw = Math.max(-1.25, Math.min(1.25, this.yaw + m.dx * .006)); this.pitch = Math.max(.1, Math.min(1.1, this.pitch + m.dy * .004)); this.vy = m.dx * .006 / Math.max(dt, .008); } else { this.yaw = Math.max(-1.25, Math.min(1.25, this.yaw + this.vy * dt)); this.vy *= Math.exp(-dt * 3); if (!m.on) this.yaw += Math.sin(this.t * .35) * .0009; }
    this.frameIn((n - 1) / 2 * .56 * (7 / Math.max(n, 5)), dt); const zOf = (k: number) => (k - (n - 1) / 2) * .56 * (7 / Math.max(n, 5)), px = (i: number) => (i / (D - 1) - .5) * 3.1, ord = L.map((_, i) => i).sort((a, b) => this.at3(0, 0, zOf(b))[2] - this.at3(0, 0, zOf(a))[2]);
    // 指到哪一道：在画面上找最近的线
    this.pick = -1; if (m.on && !m.down) { let bd = 34; this.P.forEach((p, k) => p?.forEach(q => { const d = Math.hypot((q[0] - m.x) * .7, q[1] - m.y); if (d < bd) { bd = d; this.pick = k; } })); const a = this.at3(px(0), 0, 0), b = this.at3(px(D - 1), 0, 0), u = (m.x - a[0]) / Math.max(1, b[0] - a[0]); this.at += (Math.max(0, Math.min(D - 1, u * (D - 1))) - this.at) * Math.min(1, dt * 14); } else this.at += (D - 1 - this.at) * Math.min(1, dt * 4);
    const N = Math.floor(this.grow * (D - 1)), ai = Math.min(N, Math.round(this.at)); c.lineJoin = 'round'; c.textBaseline = 'middle';
    // 日期那一刀
    { const z0 = zOf(-.7), z1 = zOf(n - .3), x = px(this.at), q = [this.at3(x, 0, z0), this.at3(x, 0, z1), this.at3(x, .74, z1), this.at3(x, .74, z0)]; c.strokeStyle = NET.line; c.lineWidth = 1; c.beginPath(); q.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.stroke(); }
    for (const k of ord) {
      const l = L[k], z = zOf(k), on = this.pick === k, live = quote(l.s.id, this.ch); l.hot += ((on ? 1 : 0) - l.hot) * Math.min(1, dt * 10); const dim = this.pick >= 0 && !on, h = .5 * (1 + l.hot * .3), P: [number, number][] = []; for (let i = 0; i <= N; i++) { const near = m.on ? Math.exp(-((i - this.at) ** 2) / 60) * .05 : 0, p = this.at3(px(i), .04 + l.v[i] * h * (.4 + .6 * this.grow) + near + Math.sin(this.t * 1.6 + i * .16 + k) * .004, z); P.push([p[0], p[1]]); } this.P[k] = P; if (!P.length) continue;
      const a = this.at3(px(0), 0, z), b = this.at3(px(N), 0, z); c.fillStyle = NET.paper; c.beginPath(); c.moveTo(a[0], a[1]); for (const p of P) c.lineTo(p[0], p[1]); c.lineTo(b[0], b[1]); c.closePath(); c.fill();
      // 从线上垂到地面的细线：山脊的“肉”
      c.lineWidth = 1; c.strokeStyle = on ? NET.blue : NET.line; c.globalAlpha = on ? .5 : dim ? .4 : .85; c.beginPath(); for (let i = 0; i <= N; i += 3) { const g = this.at3(px(i), 0, z); c.moveTo(P[i][0], P[i][1]); c.lineTo(g[0], g[1]); } c.stroke(); c.globalAlpha = 1;
      c.strokeStyle = on ? NET.blue : dim ? NET.wire : NET.ink; c.lineWidth = 1.3 + l.hot * 1.1; c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); const e = P[P.length - 1]; c.fillStyle = NET.blue; this.dot(e[0], e[1], 4 + l.hot * 2 + Math.sin(this.t * 3 + k) * .5);
      for (const q of l.ev) if (q.i <= N) { c.fillStyle = on ? NET.blue : NET.grey; this.dot(P[q.i][0], P[q.i][1], 2.4); }
      if (m.on && ai < P.length) { c.fillStyle = on ? NET.blue : NET.ink; this.dot(P[ai][0], P[ai][1], 2.8); }
      if (this.grow > .9) { const f = (this.grow - .9) * 10, v = m.on && ai < D - 1 ? l.raw[ai] : live.price; c.globalAlpha = f * (dim ? .45 : 1); c.font = `${on ? 500 : 400} 13px "Noto Sans SC","Microsoft YaHei UI",sans-serif`; c.fillStyle = on ? NET.blue : NET.ink; c.fillText(l.s.name.slice(0, 2), e[0] + 12, e[1]); c.font = '13px Bahnschrift,sans-serif'; c.fillText(num(v, 2), e[0] + 44, e[1]); c.globalAlpha = 1; }
    }
    if (this.pick >= 0) { const l = L[this.pick], p = this.P[this.pick][ai]; if (p) { const ev = l.ev.find(e => Math.abs(e.i - ai) < 4), d = D - 1 - ai, t = `${l.s.name}　${num(l.raw[ai], 2)}　${d ? d + ' 天前' : '今天'}` + (ev ? `　${ev.t}` : ''); c.font = '14px "Noto Sans SC","Microsoft YaHei UI",sans-serif'; const w = c.measureText(t).width, x = Math.max(8, Math.min(this.W - w - 20, p[0] - 1)), y = Math.max(18, p[1] - 74); c.strokeStyle = NET.blue; c.lineWidth = 1; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0], y + 12); c.stroke(); c.fillStyle = NET.blue; c.fillRect(x, y - 13, w + 20, 26); c.fillStyle = NET.paper; c.fillText(t, x + 10, y + .5); } }
  }
}
