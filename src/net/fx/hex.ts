// 六边形：六项评分连成一圈。平着看是这一章的样子；按住拖动就立起来，竖着的方向是章节，一层是一个时期，能看出它哪几项在什么时候长起来。
import { NET } from '../look.ts';
import { DIMS, score, type Entry } from '../db.ts';
import { calm } from './motion.ts';
import { font, pluck, Space } from './pane.ts';

interface Body { e: Entry; now: number[]; /** 每一层的六个数 */ L: number[][]; from: number; to: number }
const LAYERS = 34, A = (d: number) => -Math.PI / 2 + d * Math.PI / 3, PEN = [NET.blue, NET.ink, NET.grey], DASH = [[], [], [5, 4]];
export class Hex extends Space {
  private B: Body[] = []; /** 立起来的程度 */ private up = 0; private stand = false; private ch: number; private last = -1; /** 列表里指着的那一项 */ lit = -1; private age = calm() ? 9 : 0;
  constructor(list: Entry[], private end: number, private o: { over?(d: number): void; pick?(d: number): void; stand?(on: boolean): void } = {}, cls = '') { super('hex ' + cls); this.ch = end; this.pitch = Math.PI / 2; this.lim = [.12, Math.PI / 2]; this.set(list); }
  set(list: Entry[]) { this.B = list.map(e => { const from = Math.max(1, e.b), to = Math.min(this.end, e.e ?? this.end), old = this.B.find(b => b.e === e); return { e, from, to, now: old?.now ?? DIMS.map(() => 0), L: Array.from({ length: LAYERS }, (_, i) => { const c = from + (to - from) * i / (LAYERS - 1), s = DIMS.map(() => 0); let w = 0; /* 分数是一档一档跳的，前后抹开一点 */ for (let k = -2; k <= 2; k++) { const q = score(e, Math.max(from, Math.min(to, c + k * 7))), g = Math.exp(-k * k / 3); w += g; for (let d = 0; d < 6; d++) s[d] += q[d] * g; } return s.map(v => v / w); }) }; }); }
  time(ch: number) { this.ch = ch; } flat() { this.stand = false; this.o.stand?.(false); } raise() { this.stand = true; this.up = Math.max(this.up, .03); this.pitch = Math.min(this.pitch, .5); this.vy = .5; this.o.stand?.(true); } get standing() { return this.stand; }
  protected press() { if (!this.stand) { this.stand = true; this.o.stand?.(true); } } protected click() { const d = this.near(); if (d >= 0) { if (this.up < .15) { this.stand = false; this.o.stand?.(false); } this.o.pick?.(d); pluck(.4 + d * .09, .6); } }
  /** 鼠标靠近哪一项 */
  private near() { if (!this.m.on || this.up > .35) return -1; const x = this.m.x - this.W * this.cx, y = this.m.y - this.H * this.cy, r = Math.hypot(x, y); return r < this.r0() * .22 || r > this.r0() * 1.6 ? -1 : (Math.round((Math.atan2(y, x) - A(0)) / (Math.PI / 3)) + 12) % 6; }
  /** 半径：给六个名字留出位置，一百二十八分处放名字 */ private r0() { return Math.max(40, Math.min((this.W / 2 - 40) / 1.11, (this.H / 2 - 26) / 1.28)); }
  protected draw(dt: number) {
    const { c, W } = this, R = this.r0(), k = 1 - Math.exp(-dt * 6); this.age += dt; this.dist = R * 7; this.foc = this.dist; this.cy = .5;
    if (this.stand && this.m.far > 4 || this.up > .02 && this.stand) this.up += (1 - this.up) * k; if (!this.stand) { this.up += (0 - this.up) * k; this.pitch += (Math.PI / 2 - this.pitch) * k; this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)) * (1 - k); this.vy = this.vp = 0; } this.orbit(dt); const U = this.up, tall = R * 1.7 * U, h = (ch: number) => (ch / Math.max(2, this.end) - .5) * tall;
    const d0 = this.lit >= 0 ? this.lit : this.near(); if (d0 !== this.last) { this.last = d0; this.o.over?.(this.lit >= 0 ? -1 : d0); } const T = h(this.ch), px = (d: number, v: number) => Math.cos(A(d)) * R * v / 100, pz = (d: number, v: number) => Math.sin(A(d)) * R * v / 100, grow = Math.min(1, this.age / .8), G = 1 - Math.pow(1 - grow, 3);
    // 底：五圈，每圈二十分；六根轴
    c.lineWidth = 1; for (let q = 20; q <= 100; q += 20) { c.strokeStyle = q === 100 ? NET.wire : NET.line; c.beginPath(); for (let d = 0; d <= 6; d++) d ? this.ln(px(d % 6, q), T, pz(d % 6, q)) : this.mv(px(0, q), T, pz(0, q)); c.stroke(); }
    for (let d = 0; d < 6; d++) { c.strokeStyle = d === d0 ? NET.blue : NET.line; c.beginPath(); this.mv(0, T, 0); this.ln(px(d, 100), T, pz(d, 100)); c.stroke(); }
    if (U < .4) { c.globalAlpha = 1 - U * 2.5; c.font = font(11); c.fillStyle = NET.grey; c.textAlign = 'left'; c.textBaseline = 'middle'; for (let q = 20; q < 100; q += 20) { this.at(px(0, q), T, pz(0, q)); this.text(String(q), this.sx + 5, this.sy + 1, NET.grey); } c.globalAlpha = 1; }
    this.B.forEach((b, n) => {
      const pen = PEN[n], s = score(b.e, Math.max(b.from, Math.min(b.to, this.ch))); for (let d = 0; d < 6; d++) b.now[d] += (s[d] - b.now[d]) * (calm() ? 1 : 1 - Math.exp(-dt * 9)); c.setLineDash(DASH[n]);
      if (U > .03) { // 各个时期一层层叠起来，再把同一项从下到上连成一条棱
        for (let i = 0; i < LAYERS; i++) { const y = h(b.from + (b.to - b.from) * i / (LAYERS - 1)), L = b.L[i]; c.globalAlpha = U * (.16 + .3 * i / LAYERS); c.strokeStyle = pen; c.lineWidth = 1; c.beginPath(); for (let d = 0; d <= 6; d++) d ? this.ln(px(d % 6, L[d % 6]), y, pz(d % 6, L[d % 6])) : this.mv(px(0, L[0]), y, pz(0, L[0])); c.stroke(); }
        for (let d = 0; d < 6; d++) { c.globalAlpha = U * (d === d0 ? 1 : .8); c.lineWidth = d === d0 ? 2.4 : 1.3; c.beginPath(); for (let i = 0; i < LAYERS; i++) { const y = h(b.from + (b.to - b.from) * i / (LAYERS - 1)), v = b.L[i][d]; i ? this.ln(px(d, v), y, pz(d, v)) : this.mv(px(d, v), y, pz(d, v)); } c.stroke(); } }
      c.globalAlpha = 1; c.strokeStyle = c.fillStyle = pen; c.beginPath(); for (let d = 0; d <= 6; d++) { const v = b.now[d % 6] * G; d ? this.ln(px(d % 6, v), T, pz(d % 6, v)) : this.mv(px(0, v), T, pz(0, v)); } c.closePath(); if (!n) { c.globalAlpha = .1; c.fill(); c.globalAlpha = 1; } c.lineWidth = n ? 1.6 : 2.2; c.stroke(); c.setLineDash([]); for (let d = 0; d < 6; d++) { this.at(px(d, b.now[d] * G), T, pz(d, b.now[d] * G)); this.dot(this.sx, this.sy, d === d0 ? 5.5 : 3.6); }
    });
    // 六项的名字和分数
    c.textBaseline = 'middle'; for (let d = 0; d < 6; d++) { this.at(px(d, 128), T, pz(d, 128)); const x = this.sx, y = this.sy, hot = d === d0; c.font = font(14, hot ? 500 : 400); c.textAlign = 'center'; this.text(DIMS[d], x, y - 10, hot ? NET.blue : NET.ink); if (this.B.length === 1) { c.font = `${hot ? 500 : 400} 19px Bahnschrift,"DIN Alternate","Microsoft YaHei UI",sans-serif`; this.text(String(Math.round(this.B[0].now[d])), x, y + 11, NET.blue); } else { const w = 26, x0 = x - (this.B.length - 1) * w / 2; this.B.forEach((b, n) => { c.font = `400 16px Bahnschrift,"DIN Alternate","Microsoft YaHei UI",sans-serif`; this.text(String(Math.round(b.now[d])), x0 + n * w, y + 10, PEN[n]); }); } }
    if (U > .5) { c.globalAlpha = (U - .5) * 2; c.font = font(12); c.textAlign = 'left'; const b = this.B[0]; if (b) for (const q of [b.from, b.to]) { this.at(R * 1.12, h(q), 0); this.text(`第 ${q} 章`, Math.min(W - 60, this.sx + 6), this.sy, NET.grey); } c.globalAlpha = 1; }
  }
}
