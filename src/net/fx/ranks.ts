// 名次河：横着是章节，每个势力是一束细线，六股对应六项评分，分高的那一股占得宽。并入别人时整束汇进去，独立时再分出来。
// 进来时从第一章走到现在，约四秒；随时可以按住左右拖。竖线右边是“那时候的将来”，画得很淡，名字跟着线头走。
import { NET } from '../look.ts';
import { boss, get, known, LAST, nameAt, ranking, score, type Entry } from '../db.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

interface Row { e: Entry; key: string; /** 自己单独排名的那几列 */ a: number; b: number; /** 连上汇入、分出的那一段，实际画到哪里 */ p: number; q: number; /** 每一列六股的分数，叠起来是整束的宽 */ s: Float32Array[]; v: Float32Array; /** 目标：中线和半宽 */ ty: Float32Array; th: Float32Array; y: Float32Array; h: Float32Array; rank: Float32Array; into?: Row; from?: Row }
export interface Turn { ch: number; t: string; id: string }
const L0 = 18, T = 56, B = 34, R = 150, ease = (t: number) => t * t * (3 - 2 * t);
export class Ranks extends Pane {
  private R: Row[] = []; private N = 1; private dim = -1; private keep: (e: Entry) => boolean = () => true; private sheet = document.createElement('canvas'); private dirty = true; private moving = 0; private lay = 0;
  private pick = ''; /** 点住的那一个 */ private held = ''; /** 表格里指着的那一行 */ lit = ''; at: number; private head: number; private playing: boolean; private wait = .25; private last = -1; turns: Turn[] = [];
  private col = (i: number) => this.N < 2 ? this.now : 1 + (this.now - 1) * i / (this.N - 1); private idx = (ch: number) => this.now < 2 ? 0 : (ch - 1) / (this.now - 1) * (this.N - 1);
  constructor(private now: number, private o: { time(ch: number, live: boolean): void; open(e: Entry): void; hover(id: string): void }) {
    super('ranks'); this.playing = !calm() && now > 20; this.at = this.head = this.playing ? 1 : now; this.el.tabIndex = 0; this.el.setAttribute('role', 'slider'); this.el.setAttribute('aria-label', '看哪一章的排名'); this.el.setAttribute('aria-valuemin', '1'); this.el.setAttribute('aria-valuemax', String(now));
    this.el.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); const L = this.turns.map(t => t.ch), to = e.shiftKey ? this.at + d : d > 0 ? L.find(c => c > this.at) ?? now : L.filter(c => c < this.at).at(-1) ?? 1; this.seek(Math.max(1, Math.min(now, to))); } else if (e.key === ' ') { e.preventDefault(); this.play(); } });
  }
  /** 从头走一遍；正在走就停下 */
  play() { if (this.playing) this.playing = false; else { if (this.at >= this.now) this.head = 1; this.playing = true; this.wait = 0; } }
  get running() { return this.playing; }
  seek(ch: number) { this.playing = false; if (ch !== this.at) { this.at = ch; this.o.time(ch, false); if (Math.abs(ch - this.last) > 12) { this.last = ch; pluck(ch / LAST, .25); } } }
  /** 换一种排法：-1 是总分，其余是某一项；keep 决定画哪些势力 */
  sort(dim: number, keep: (e: Entry) => boolean) {
    this.dim = dim; this.keep = keep; const N = this.N = Math.max(2, Math.min(260, this.now)), old = new Map(this.R.map(r => [r.key, r])), open = new Map<string, Row>(), all: Row[] = [];
    for (let i = 0; i < N; i++) { const ch = Math.round(this.col(i)), L = ranking(ch, dim, keep), here = new Set<string>(); L.forEach((x, k) => { here.add(x.e.i); let r = open.get(x.e.i); if (!r) { r = { e: x.e, key: x.e.i + '@' + all.filter(q => q.e === x.e).length, a: i, b: i, p: i, q: i, s: [0, 1, 2, 3, 4, 5].map(() => new Float32Array(N)), v: new Float32Array(N), ty: new Float32Array(N), th: new Float32Array(N), y: new Float32Array(N), h: new Float32Array(N), rank: new Float32Array(N) }; open.set(x.e.i, r); all.push(r); } r.b = i; r.v[i] = x.v; r.rank[i] = k + 1; x.s.forEach((v, d) => { r!.s[d][i] = v; }); }); for (const [id] of open) if (!here.has(id)) open.delete(id); }
    // 汇进谁、从谁那里分出来
    const near = (id: string, i: number) => all.find(q => q.e.i === id && q.a <= i && q.b >= i - 2), M = Math.max(5, Math.round(N * .035));
    for (const r of all) { r.p = r.a; r.q = r.b; } for (const r of all) { if (r.b < N - 1) { const u = r.e.u?.find(u => get(u[0]) && Math.abs(this.idx(u[1]) - r.b) < 3), w = u ? near(u[0], r.b + 1) : all.find(q => q !== r && q.e.o?.some(o => o[0] === r.e.i && Math.abs(this.idx(o[1]) - r.b) < 3)); if (w) { r.into = w; r.q = Math.min(N - 1, r.b + M); } } if (r.a > 0) { const id = [...r.e.u ?? []].reverse().find(u => u[2] && Math.abs(this.idx(u[2] as number) - r.a) < 3)?.[0] ?? r.e.o?.find(o => Math.abs(this.idx(o[1]) - r.a) < 3)?.[0], w = id ? near(id, r.a) ?? near(id, r.a - 1) : undefined; if (w && w !== r && w.into !== r) { r.from = w; r.p = Math.max(0, r.a - M); } } }
    this.R = all; this.lay = 0; this.moving = 1; for (const r of all) { const p = old.get(r.key); if (p && p.y.length === N) { r.y.set(p.y); r.h.set(p.h); } else r.y[0] = NaN; }
    const E: Turn[] = []; for (const e of new Set(all.map(r => r.e))) { const n = (ch: number) => nameAt(e, ch); for (const u of e.u ?? []) { const w = get(u[0]); if (!w || !keep(w)) continue; if (u[1] > e.b && u[1] <= this.now) E.push({ ch: u[1], t: `${n(u[1])}并入${nameAt(w, u[1])}`, id: e.i }); if (u[2] && (u[2] as number) < this.now) E.push({ ch: (u[2] as number) + 1, t: `${n((u[2] as number) + 1)}独立`, id: e.i }); } if (e.b > 1 && !boss(e, e.b)) E.push({ ch: e.b, t: e.o?.length && known(get(e.o[0][0])!, e.b) && all.some(r => r.e.i === e.o![0][0]) ? `${n(e.b)}从${nameAt(get(e.o[0][0])!, e.b)}里出来` : `${n(e.b)}登场`, id: e.i }); if (e.e && e.e < this.now) E.push({ ch: e.e, t: `${n(e.e)}不复存在`, id: e.i }); }
    this.turns = E.sort((a, b) => a.ch - b.ch);
  }
  /** 排版：从上往下码，分数越高占得越宽，再把跳变抹开 */
  private place() {
    const { N, R: L } = this, H = this.H - T - B, w = (v: number) => 1.6 + 25 * Math.pow(v / 100, 2.3); let most = 1, few = 0; for (let i = 0; i < N; i++) { let t = 0, n = 0; for (const r of L) if (i >= r.a && i <= r.b) { t += w(r.v[i]); n++; } if (t + n * 5 > most) { most = t + n * 5; few = n; } } const gap = few ? Math.max(2.5, Math.min(16, 5 + (H - most) / few)) : 5, k = Math.min(1, H / (most + few * (gap - 5)));
    const y = L.map(() => new Float32Array(N)), h = L.map(() => new Float32Array(N)); for (let i = 0; i < N; i++) { let t = T; const S = L.map((r, j) => [r, j] as const).filter(([r]) => i >= r.a && i <= r.b).sort((a, b) => a[0].rank[i] - b[0].rank[i]); for (const [r, j] of S) { const q = w(r.v[i]) * k; y[j][i] = t + q / 2; h[j][i] = q / 2; t += q + gap * k; } }
    const K = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(j => [j, Math.exp(-j * j / 9)] as const); L.forEach((r, j) => { for (let i = r.a; i <= r.b; i++) { let a = 0, b = 0, n = 0; for (const [d, g] of K) { const q = Math.max(r.a, Math.min(r.b, i + d)); a += y[j][q] * g; b += h[j][q] * g; n += g; } r.ty[i] = a / n; r.th[i] = b / n; } });
    const mid = (r: Row, i: number) => r.ty[Math.max(r.a, Math.min(r.b, i))]; for (const r of L) { for (let i = r.b + 1; i <= r.q; i++) { const t = (i - r.b) / (r.q - r.b); r.ty[i] = r.ty[r.b] + (mid(r.into!, i) - r.ty[r.b]) * ease(t); r.th[i] = r.th[r.b] * (1 - .8 * t); for (const s of r.s) s[i] = s[r.b]; } for (let i = r.p; i < r.a; i++) { const t = (r.a - i) / (r.a - r.p); r.ty[i] = r.ty[r.a] + (mid(r.from!, i) - r.ty[r.a]) * ease(t); r.th[i] = r.th[r.a] * (1 - .8 * t); for (const s of r.s) s[i] = s[r.a]; } if (Number.isNaN(r.y[0]) || calm()) { r.y.set(r.ty); r.h.set(r.th); } }
    this.lay = this.H; this.moving = 1; this.dirty = true;
  }
  protected override size() { this.lay = 0; }
  private X(i: number) { return L0 + (this.W - L0 - R) * i / Math.max(1, this.N - 1); }
  private time(x: number) { return Math.max(1, Math.min(this.now, Math.round(this.col((x - L0) / Math.max(1, this.W - L0 - R) * (this.N - 1))))); }
  protected override press() { this.el.focus({ preventScroll: true }); if (this.m.x < this.W - R + 8) { this.playing = false; } }
  protected override click() { const m = this.m; if (this.pick && m.x > this.X(this.idx(this.head)) + 2) { const e = get(this.pick); if (e) this.o.open(e); } else if (this.pick) { this.held = this.held === this.pick ? '' : this.pick; this.o.hover(this.held || this.pick); } else { this.held = ''; this.o.hover(''); this.seek(this.time(m.x)); } }
  /** 一束：六股之间的分界线，外加上下两条边 */
  private strands(c: CanvasRenderingContext2D, r: Row, a: number, b: number, fine: boolean) {
    const n = fine && this.dim < 0 ? 6 : 1; for (let d = 0; d <= n; d++) { c.beginPath(); for (let i = a; i <= b; i++) { let f = d / n; if (n > 1) { let u = 0, t = 0; for (let j = 0; j < 6; j++) { const v = r.s[j][i]; t += v; if (j < d) u += v; } f = t ? u / t : f; } const y = r.y[i] - r.h[i] + 2 * r.h[i] * f; i > a ? c.lineTo(this.X(i), y) : c.moveTo(this.X(i), y); } c.stroke(); }
  }
  private body(c: CanvasRenderingContext2D, r: Row, a: number, b: number) { c.beginPath(); for (let i = a; i <= b; i++) c.lineTo(this.X(i), r.y[i] - r.h[i]); for (let i = b; i >= a; i--) c.lineTo(this.X(i), r.y[i] + r.h[i]); c.closePath(); c.fill(); }
  private print() {
    const s = this.sheet, k = Math.min(2, devicePixelRatio || 1), w = Math.round(this.W * k), hh = Math.round(this.H * k); if (s.width !== w || s.height !== hh) { s.width = w; s.height = hh; } const c = s.getContext('2d')!; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, this.W, this.H); c.lineJoin = 'round'; const still = this.moving < .02;
    for (const r of [...this.R].sort((a, b) => a.v[a.b] - b.v[b.b])) { c.fillStyle = NET.paper; this.body(c, r, r.p, r.q); c.globalAlpha = .42; c.fillStyle = NET.line; this.body(c, r, r.p, r.q); c.globalAlpha = 1; c.strokeStyle = NET.wire; c.lineWidth = .8; this.strands(c, r, r.p, r.q, still); c.fillStyle = NET.wire; c.beginPath(); if (!r.from) c.arc(this.X(r.a), r.y[r.a], 2.4, 0, 7); if (!r.into && r.b < this.N - 1) { c.moveTo(this.X(r.b) + 3, r.y[r.b]); c.arc(this.X(r.b), r.y[r.b], 3, 0, 7); } c.fill(); }
    this.dirty = !still;
  }
  protected draw(dt: number) {
    const { c, W, H, m, N } = this; if (this.lay !== H) this.place();
    if (this.moving > 0) { const k = calm() ? 1 : 1 - Math.exp(-dt * 7.5); let far = 0; for (const r of this.R) for (let i = r.p; i <= r.q; i++) { const d = r.ty[i] - r.y[i], g = r.th[i] - r.h[i]; r.y[i] += d * k; r.h[i] += g * k; const f = Math.abs(d) + Math.abs(g); if (f > far) far = f; } this.moving = far > .25 ? 1 : 0; if (!this.moving) for (const r of this.R) { r.y.set(r.ty); r.h.set(r.th); } this.dirty = true; }
    if (this.playing) { if (this.wait > 0) this.wait -= dt; else { this.head = Math.min(this.now, this.head + (this.now - 1) / 4.2 * dt); const q = Math.round(this.head); if (q !== this.at) { this.at = q; this.o.time(q, q < this.now); } if (this.head >= this.now) { this.playing = false; this.o.time(this.now, false); } } } else { if (m.down && m.far > 3) this.seek(this.time(m.x)); this.head += (this.at - this.head) * (calm() ? 1 : 1 - Math.exp(-dt * 16)); if (Math.abs(this.at - this.head) < .3) this.head = this.at; }
    if (this.dirty) this.print(); const hi = this.idx(this.head), hx = this.X(hi), i1 = Math.max(0, Math.min(N - 1, Math.round(hi)));
    // 指着谁：在线上按位置找，在名字那边按名字找
    const live = this.R.filter(r => i1 >= r.a && i1 <= r.b).sort((a, b) => a.y[i1] - b.y[i1]), LY = this.labels(live, i1); let on = '';
    if (m.on && !m.down) { if (m.x > hx + 3 && m.x < hx + R + 6) { let bd = 9; live.forEach((r, j) => { const d = Math.abs(LY[j] - m.y); if (d < bd) { bd = d; on = r.e.i; } }); } if (!on && m.x > L0 - 6 && m.x < W - R + 6) { const i = Math.max(0, Math.min(N - 1, Math.round((m.x - L0) / Math.max(1, W - L0 - R) * (N - 1)))); let bd = 7; for (const r of this.R) if (i >= r.p && i <= r.q) { const d = Math.max(0, Math.abs(r.y[i] - m.y) - r.h[i]); if (d < bd) { bd = d; on = r.e.i; } } } }
    if (on !== this.pick) { this.pick = on; this.o.hover(on || this.held); } this.el.style.cursor = on ? 'pointer' : m.x < W - R + 8 ? 'ew-resize' : ''; const hot = this.lit || on || this.held;
    // 章节刻度
    c.font = font(12); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.strokeStyle = NET.line; c.fillStyle = NET.grey; c.lineWidth = 1; const end = this.X(N - 1), step = this.now > 700 ? 200 : this.now > 300 ? 100 : this.now > 120 ? 40 : this.now > 40 ? 10 : 5; for (let q = step; q < this.now - step * .4; q += step) { const x = this.X(this.idx(q)); c.globalAlpha = .55; c.beginPath(); c.moveTo(x, T - 8); c.lineTo(x, H - B); c.stroke(); c.globalAlpha = 1; c.fillText(`${q} 章`, x, H - 12); }
    const k = this.sheet.width / Math.max(1, W), paste = (x0: number, x1: number, a: number) => { if (x1 - x0 < .5) return; c.globalAlpha = a; c.drawImage(this.sheet, x0 * k, 0, (x1 - x0) * k, H * k, x0, 0, x1 - x0, H); c.globalAlpha = 1; }; paste(0, hx, hot ? .38 : 1); paste(hx, W, this.playing ? 0 : hot ? .12 : .26);
    if (hot) for (const r of this.R) if (r.e.i === hot || r.into?.e.i === hot || r.from?.e.i === hot) { const me = r.e.i === hot; c.save(); c.beginPath(); c.rect(0, 0, hx, H); c.clip(); c.globalAlpha = me ? .12 : .05; c.fillStyle = c.strokeStyle = NET.blue; this.body(c, r, r.p, r.q); c.globalAlpha = me ? 1 : .45; c.lineWidth = me ? 1.15 : .7; this.strands(c, r, r.p, r.q, me); c.restore(); if (!this.playing) { c.save(); c.beginPath(); c.rect(hx, 0, W, H); c.clip(); c.globalAlpha = .28; this.strands(c, r, r.p, r.q, me); c.restore(); } c.globalAlpha = 1; if (me) { c.fillStyle = NET.blue; let old = -1; for (let i = r.a; i <= Math.min(r.b, i1); i++) { const v = this.dim < 0 ? Math.round(r.v[i] * 6) : r.v[i]; if (old >= 0 && v !== old) this.dot(this.X(i), r.y[i] - r.h[i] - 5, 2); old = v; } } }
    // 竖线、章号、这一章前后发生的变化
    c.strokeStyle = c.fillStyle = NET.blue; c.lineWidth = 1; c.beginPath(); c.moveTo(hx, 24); c.lineTo(hx, H - B); c.stroke(); this.dot(hx, 24, 4); c.font = font(14, 500); c.textBaseline = 'middle'; c.textAlign = 'left'; const s = this.at >= this.now ? `第 ${this.at} 章，现在` : `第 ${this.at} 章`, w = c.measureText(s).width; const ev = this.turns.filter(t => t.ch <= this.at).at(-1), t2 = ev ? ev.ch === this.at ? ev.t : `${ev.ch} 章 ${ev.t}` : ''; c.font = font(13); const w2 = c.measureText(t2).width, all = w + 16 + w2, left = hx + 12 + all > W - 8; const x = left ? Math.max(6, hx - 12 - all) : hx + 12; c.font = font(14, 500); this.text(s, x, 24, NET.blue); c.font = font(13); this.text(t2, x + w + 16, 24, NET.grey);
    // 名字跟着线头
    const pitch = live.length > 1 ? (H - T - B) / live.length : 30; live.forEach((r, j) => { const me = r.e.i === hot, y = LY[j], Y = r.y[i1]; c.fillStyle = me ? NET.blue : NET.wire; this.dot(hx, Y, me ? 4 : 2.2); if (Math.abs(y - Y) > 1.5) { c.strokeStyle = me ? NET.blue : NET.wire; c.lineWidth = .8; c.beginPath(); c.moveTo(hx + 3, Y); c.lineTo(hx + 9, y); c.stroke(); } c.font = font(me ? 14 : pitch > 15 ? 13 : 12, me ? 500 : 400); this.text(`${nameAt(r.e, this.at)}`, hx + 13, y + .5, me ? NET.blue : hot ? NET.grey : NET.ink); if (me) { const n = c.measureText(nameAt(r.e, this.at)).width; c.font = font(13); this.text(`第 ${Math.round(r.rank[i1])}，${r.v[i1].toFixed(0)} 分`, hx + 21 + n, y + .5, NET.blue); } }); void end;
    this.el.setAttribute('aria-valuenow', String(this.at));
  }
  /** 名字挤在一起时往两边让开 */
  private labels(L: Row[], i: number) { const g = Math.min(15.5, (this.H - T - B + 14) / Math.max(1, L.length)), y = L.map(r => r.y[i]); for (let n = 0; n < 12; n++) { let ok = true; for (let j = 1; j < y.length; j++) { const d = g - (y[j] - y[j - 1]); if (d > .2) { y[j] += d / 2; y[j - 1] -= d / 2; ok = false; } } if (ok) break; } const lo = T - 6, hi = this.H - B + 4; if (y.length && y[0] < lo) for (let j = 0, m = lo; j < y.length; j++, m += g) y[j] = Math.max(y[j], m); if (y.length && y[y.length - 1] > hi) for (let j = y.length - 1, m = hi; j >= 0; j--, m -= g) y[j] = Math.min(y[j], m); return y; }
}
