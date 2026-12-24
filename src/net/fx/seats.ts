// 理事会：半圆形的会场。每个席位是一根立着的线，赞成的升起来变蓝，反对的压低，外圈是市民的旁听席。
// 指到下面哪条议案，席位就从讲台往外一圈圈改过来；投票时自己的那个点飞进旁听席。
import { NET } from '../look.ts';
import { rnd } from '../core.ts';
import { font, pluck, Space } from './pane.ts';

export interface Vote { id: string; no: string; /** 五大集团：1 赞成 0 弃权 -1 反对 */ seats?: number[]; pub: number; mine?: number }
interface Seat { x: number; z: number; y: number; g: number; a: number; k: number; /** 现在的状态和要变成的状态：高、蓝、黑 */ h: number; b: number; d: number; to: [number, number, number]; at: number; up: number; X: number; Y: number }
const PART = [.27, .24, .18, .16, .15];
export class Seats extends Space {
  private S: Seat[] = []; private now?: Vote; private pub = 0; private pick?: Seat; private grow = 0; private fly?: { t: number; s: Seat; x: number; y: number; v: number }; private me?: Seat;
  constructor(private groups: string[], private go: (g: string) => void, first: Vote | undefined, ...kids: Node[]) {
    super('seats', ...kids); this.pitch = .56; this.lim = [.24, 1.35]; const span = 1.78;
    for (let r = 0; r < 11; r++) { const out = r > 6, R = 118 + r * 27 + (out ? 30 : 0), n = Math.round(R * span * 2 / (out ? 11 : 15)); for (let i = 0; i < n; i++) { const u = (i + .5) / n, a = (u - .5) * 2 * span; let g = 0, q = u; if (out) g = -1; else while (g < 4 && q > PART[g]) q -= PART[g++]; if (!out && q < .008 + 2 / R && g > 0) continue; if (out && Math.abs((u * 6) % 1 - .5) > .47) continue; this.S.push({ x: Math.sin(a) * R, z: -Math.cos(a) * R + 90, y: r * 13 + (out ? 26 : 0), g, a, k: rnd(`${r}-${i}`), h: 4, b: 0, d: 0, to: [4, 0, 0], at: 0, up: 0, X: 0, Y: 0 }); } }
    if (first) this.set(first);
  }
  protected size() { this.dist = 900; this.foc = Math.min(this.W * .95, (this.H - 40) * 2.2); this.cy = .74; }
  /** 换成另一条议案的票数 */
  set(v: Vote) {
    if (this.now?.id === v.id && this.now.mine === v.mine) return; this.now = v; for (const s of this.S) { const y = s.g < 0 ? s.k * 100 < v.pub ? 1 : -1 : v.seats ? v.seats[s.g] : 9, R = Math.hypot(s.x, s.z - 90); s.to = y === 1 ? [s.g < 0 ? 14 : 24, 1, 0] : y === -1 ? [5, 0, 1] : y === 0 ? [11, 0, .25] : [4, 0, 0]; s.at = this.t + R / 620 + Math.abs(s.a) * .1; }
    if (v.mine) { const L = this.S.filter(s => s.g < 0 && Math.abs(s.a) < .5); this.me = L[Math.floor(rnd('座位' + v.id) * L.length)]; this.me.to = v.mine > 0 ? [30, 1, 0] : [12, 0, 1]; } else this.me = undefined;
  }
  /** 自己那一票从画面上的一点飞进会场 */
  cast(v: Vote, x: number, y: number) { this.now = undefined; this.set(v); if (this.me) this.fly = { t: 0, s: this.me, x, y, v: v.mine ?? 1 }; pluck(.8, .8); }
  protected click() { if (this.pick && this.pick.g >= 0) this.go(this.groups[this.pick.g]); }
  protected draw(dt: number) {
    const { c, m, S } = this; this.grow = Math.min(1, this.grow + dt / 1.3); this.orbit(dt, .8); if (!m.down) this.yaw += ((m.on ? (m.x / this.W - .5) * -.34 : 0) - this.yaw) * (1 - Math.exp(-dt * 1.6)); if (this.now) this.pub += (this.now.pub - this.pub) * (1 - Math.exp(-dt * 5)); const e = this.grow;
    // 台阶
    c.lineWidth = 1; c.strokeStyle = NET.line; for (let r = 0; r <= 11; r++) { const out = r > 6, R = 118 + (r - .5) * 27 + (out ? 30 : 0), y = r * 13 + (out ? 26 : 0) - 6; c.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 24 - 1) * 1.8 * Math.min(1, e * 1.4); i ? this.ln(Math.sin(a) * R, y, -Math.cos(a) * R + 90) : this.mv(Math.sin(a) * R, y, -Math.cos(a) * R + 90); } c.stroke(); }
    let bd = 20; this.pick = undefined; const g = (s: Seat) => Math.max(0, Math.min(1, e * 2.4 - Math.hypot(s.x, s.z) / 330));
    for (const s of S) { if (this.t > s.at) { const k = 1 - Math.exp(-dt * 9); s.h += (s.to[0] - s.h) * k; s.b += (s.to[1] - s.b) * k; s.d += (s.to[2] - s.d) * k; } this.at(s.x, s.y + (s.h + s.up) * g(s), s.z); s.X = this.sx; s.Y = this.sy; const d = m.on ? Math.hypot(s.X - m.x, s.Y - m.y) : 99, to = d < 70 ? Math.pow(1 - d / 70, 2) * 20 : 0; s.up += (to - s.up) * (1 - Math.exp(-dt * 12)); if (d < bd && s.g >= 0) { bd = d; this.pick = s; } }
    const lit = this.pick?.g; for (const [col, f] of [[NET.wire, (s: Seat) => s.b < .5 && s.d < .5], [NET.ink, (s: Seat) => s.d >= .5], [NET.blue, (s: Seat) => s.b >= .5]] as const) { for (const near of [0, 1]) { const L = S.filter(s => f(s) && +(lit === undefined || s.g === lit) === near); if (!L.length) continue; c.globalAlpha = near ? 1 : .3; c.strokeStyle = c.fillStyle = col; c.lineWidth = 1.2; c.beginPath(); for (const s of L) { this.mv(s.x, s.y, s.z); c.lineTo(s.X, s.Y); } c.stroke(); c.beginPath(); for (const s of L) { const r = (s.g < 0 ? 1.5 : 2.6) * (s === this.me ? 2.2 : 1); c.moveTo(s.X + r, s.Y); c.arc(s.X, s.Y, r, 0, 7); } c.fill(); } } c.globalAlpha = 1;
    this.cube(e); c.textBaseline = 'middle';
    // 五家的名字标在各自那一片外沿
    let q = 0; c.textAlign = 'center'; this.groups.forEach((n, i) => { const a = (q + PART[i] / 2 - .5) * 2 * 1.78; q += PART[i]; this.at(Math.sin(a) * 318, 96, -Math.cos(a) * 318 + 90); c.font = font(13, i === lit ? 600 : 500); c.globalAlpha = Math.max(0, e * 2 - 1); const v = this.now?.seats?.[i], t = n + (i === lit && v !== undefined ? v > 0 ? '：赞成' : v < 0 ? '：反对' : '：弃权' : ''); this.text(t, Math.max(40, Math.min(this.W - 40, this.sx)), this.sy, i === lit ? NET.blue : NET.ink); }); c.textAlign = 'left'; c.globalAlpha = 1;
    if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + dt / .9); const k = f.t * f.t * (3 - 2 * f.t), x = f.x + (f.s.X - f.x) * k, y = f.y + (f.s.Y - f.y) * k - Math.sin(k * Math.PI) * 90; c.strokeStyle = c.fillStyle = f.v > 0 ? NET.blue : NET.ink; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= 14; i++) { const u = k * i / 14, X = f.x + (f.s.X - f.x) * u, Y = f.y + (f.s.Y - f.y) * u - Math.sin(u * Math.PI) * 90; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.globalAlpha = 1 - f.t * .7; c.stroke(); c.globalAlpha = 1; this.dot(x, y, 5); if (f.t >= 1) { f.s.up = 40; pluck(f.v > 0 ? 1 : .2, 1); this.fly = undefined; } }
    else if (this.me) { c.font = font(12.5, 500); this.text('你', this.me.X + 8, this.me.Y - 2, NET.blue); }
  }
  /** 会场正中的立体影像：转着的方框里是民意的比例 */
  private cube(e: number) {
    const c = this.c, a = this.t * .45, s = 34 * Math.min(1, e * 1.5), y0 = 78 + Math.sin(this.t * .9) * 3, V = [0, 1, 2, 3].map(i => [Math.cos(a + i * Math.PI / 2) * s * 1.3, Math.sin(a + i * Math.PI / 2) * s * 1.3 + 70]); c.strokeStyle = NET.blue; c.lineWidth = 1.25; c.beginPath(); for (let i = 0; i < 4; i++) { const p = V[i], q = V[(i + 1) % 4]; for (const y of [y0 - s, y0 + s]) { this.mv(p[0], y, p[1]); this.ln(q[0], y, q[1]); } this.mv(p[0], y0 - s, p[1]); this.ln(p[0], y0 + s, p[1]); } this.mv(0, 0, 70); this.ln(0, y0 - s - 6, 70); c.stroke();
    if (!this.now) return; this.at(0, y0, 70); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `300 ${Math.round(24 * this.sk)}px Barlow,"Noto Sans SC",sans-serif`; this.text(this.pub.toFixed(0) + '%', this.sx, this.sy, NET.ink); c.font = font(12); this.text(this.now.no, this.sx, this.sy + 22 * this.sk, NET.grey); c.textAlign = 'left';
  }
}
