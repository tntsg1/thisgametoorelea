// 名次河：横着是章节，竖着是名次，每个势力一条线，谁超过谁就在那里交叉。按住左右拖，看某一章的排名。
import { NET } from '../look.ts';
import { LAST, nameAt, ranking, type Entry } from '../db.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

interface Row { e: Entry; /** 每一列的名次；不在的那几列是空的 */ to: Float32Array; y: Float32Array; v: Float32Array; a: number; b: number; hot: number }
const T = 46, B = 34, R = 158;
export class Ranks extends Pane {
  private R: Row[] = []; private N = 1; private rows = 1; private age = calm() ? 9 : 0; private pick?: Row; /** 表格里指着的那一行 */ lit = ''; at: number; private last = -1; private col = (i: number) => this.N < 2 ? this.now : 1 + (this.now - 1) * i / (this.N - 1);
  constructor(private now: number, private o: { time(ch: number): void; open(e: Entry): void; hover(id: string): void }) { super('ranks'); this.at = now; this.sort(-1, () => true); }
  /** 换一种排法：-1 是总分，其余是某一项；keep 决定画哪些势力 */
  sort(dim: number, keep: (e: Entry) => boolean) {
    const N = this.N = Math.max(2, Math.min(240, this.now)), M = new Map<string, Row>(), old = new Map(this.R.map(r => [r.e.i, r])); this.rows = 1;
    for (let i = 0; i < N; i++) { const L = ranking(Math.round(this.col(i)), dim, keep); this.rows = Math.max(this.rows, L.length); L.forEach((x, k) => { let r = M.get(x.e.i); if (!r) M.set(x.e.i, r = { e: x.e, to: new Float32Array(N).fill(-1), y: new Float32Array(N), v: new Float32Array(N), a: i, b: i, hot: 0 }); r.to[i] = k; r.v[i] = x.v; r.b = i; }); }
    for (const r of M.values()) { const s = r.to.slice(); /* 名次一格一格跳，抹开以后才像一条河 */ for (let i = r.a; i <= r.b; i++) { let a = 0, w = 0; for (let j = -4; j <= 4; j++) { const q = Math.max(r.a, Math.min(r.b, i + j)), k = Math.exp(-j * j / 7); a += s[q] * k; w += k; } r.to[i] = a / w; } const p = old.get(r.e.i); if (p && p.y.length === N && !calm()) for (let i = r.a; i <= r.b; i++) r.y[i] = i >= p.a && i <= p.b ? p.y[i] : r.to[i]; else r.y.set(r.to); }
    this.R = [...M.values()];
  }
  private X(i: number) { return 44 + (this.W - 44 - R) * i / Math.max(1, this.N - 1); } private Y(k: number) { return T + (k + .5) * Math.min(30, (this.H - T - B) / this.rows); }
  private aim() { const i = (this.m.x - 44) / Math.max(1, this.W - 44 - R), c = Math.max(1, Math.min(this.now, Math.round(1 + i * (this.now - 1)))); if (c !== this.at) { this.at = c; this.o.time(c); if (Math.abs(c - this.last) > 12) { this.last = c; pluck(c / LAST, .25); } } }
  protected press() { if (this.m.x < this.W - R) this.aim(); } protected click() { if (this.m.x >= this.W - R && this.pick) this.o.open(this.pick.e); }
  protected draw(dt: number) {
    const { c, W, H, m, N } = this; this.age += dt; if (m.down && this.m.dx) this.aim(); const e = Math.min(1, this.age / 1.3), show = 1 - Math.pow(1 - e, 3), end = this.X(N - 1), k = 1 - Math.exp(-dt * 7), i0 = Math.max(0, Math.min(N - 1, Math.round((m.x - 44) / Math.max(1, W - 44 - R) * (N - 1))));
    let best: Row | undefined, bd = 15; for (const r of this.R) { for (let i = r.a; i <= r.b; i++) r.y[i] += (r.to[i] - r.y[i]) * k; if (m.on && !m.down) { const i = m.x > W - R ? N - 1 : i0; if (i >= r.a && i <= r.b) { const d = Math.abs(this.Y(r.y[i]) - m.y); if (d < bd) { bd = d; best = r; } } } }
    if (!m.down && best !== this.pick) { this.pick = best; this.o.hover(best?.e.i ?? ''); }
    // 底下的章节刻度
    c.font = font(12); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.strokeStyle = NET.line; c.fillStyle = NET.grey; c.lineWidth = 1; const step = this.now > 700 ? 200 : this.now > 300 ? 100 : this.now > 120 ? 40 : this.now > 40 ? 10 : 5; for (let q = step; q < this.now - step * .4; q += step) { const x = 44 + (end - 44) * (q - 1) / Math.max(1, this.now - 1); c.globalAlpha = .55; c.beginPath(); c.moveTo(x, T); c.lineTo(x, H - B); c.stroke(); c.globalAlpha = 1; c.fillText(`${q} 章`, x, H - 12); }
    const on = this.lit || this.pick?.e.i || '', tint = (r: Row) => r.e.i === on; c.lineJoin = 'round'; c.lineCap = 'round'; c.save(); c.beginPath(); c.rect(0, 0, 44 + (end - 44) * show + 1, H); c.clip();
    for (const hot of [false, true]) for (const r of this.R) { if (tint(r) !== hot) continue; c.strokeStyle = c.fillStyle = hot ? NET.blue : NET.wire; c.lineWidth = hot ? 2.6 : .9 + r.v[r.b] / 62; c.globalAlpha = hot || !on ? 1 : .55; c.beginPath(); for (let i = r.a; i <= r.b; i++) i > r.a ? c.lineTo(this.X(i), this.Y(r.y[i])) : c.moveTo(this.X(i), this.Y(r.y[i])); c.stroke(); this.dot(this.X(r.b), this.Y(r.y[r.b]), hot ? 4.2 : 2.6); if (r.a) { this.dot(this.X(r.a), this.Y(r.y[r.a]), hot ? 3 : 1.8); } }
    c.restore(); c.globalAlpha = 1; c.textAlign = 'left'; c.textBaseline = 'middle';
    // 右边的名字：还在的写在末端，已经没了的指到才写
    const pitch = Math.min(30, (H - T - B) / this.rows); if (show > .96) for (const r of this.R) { const hot = tint(r), y = this.Y(r.y[r.b]); if (r.b === N - 1) { c.font = font(hot ? 14 : Math.min(13, Math.max(11, pitch - 1.5)), hot ? 500 : 400); c.fillStyle = hot ? NET.blue : NET.ink; c.fillText(nameAt(r.e, this.now), end + 12, y + .5); } else if (hot) { c.font = font(14, 500); this.text(nameAt(r.e, Math.round(this.col(r.b))), this.X(r.b) + 9, y, NET.blue); } }
    // 看哪一章
    const x = 44 + (end - 44) * (this.at - 1) / Math.max(1, this.now - 1); c.strokeStyle = c.fillStyle = NET.blue; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 26); c.lineTo(x, H - B); c.stroke(); this.dot(x, 26, 4); c.font = font(13); const s = this.at >= this.now ? `第 ${this.at} 章，现在` : `第 ${this.at} 章`, w = c.measureText(s).width; c.textBaseline = 'middle'; this.text(s, x + 10 + w > W - 10 ? x - 10 - w : x + 10, 26, NET.blue);
    const p = this.R.find(r => r.e.i === on); if (p && !m.down && m.on && !this.lit && i0 >= p.a && i0 <= p.b && m.x < W - R) { const X = this.X(i0), Y = this.Y(p.y[i0]); this.dot(X, Y, 5); c.font = font(14, 500); const t = `${nameAt(p.e, Math.round(this.col(i0)))}　第 ${Math.round(p.to[i0]) + 1} 名　${p.v[i0].toFixed(0)} 分`, q = c.measureText(t).width; this.text(t, Math.min(X + 12, W - R - q), Y - 17, NET.blue); }
  }
}
