// 领袖评分的圆盘：二十个维度围成一圈，等级越高那一格越长。指着哪一格，就说出那一项的依据。两三个人可以叠在一起比。
import { NET as C } from '../look.ts';
import { GRADES, GROUPS, guessed, MARKS, points, type Card } from '../long.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

const N = MARKS.length, TAU = Math.PI * 2, STEP = TAU / N, GAP = .055, numF = (px: number, w = 500) => `${w} ${px}px Bahnschrift,"DIN Alternate","Noto Sans SC",sans-serif`;
/** 第 i 格正中的角度；四格一组，组和组之间多空一点 */ const mid = (i: number) => -Math.PI / 2 + STEP * (i + .5), ease = (k: number) => 1 - (1 - k) ** 3;
export class Laurel extends Pane {
  private grow = calm() ? 1 : 0; private hot = Array(N).fill(0) as number[]; private now: number[]; private last = -1; /** 从外面指定亮哪一格 */ lit = -1; private R = 0; private r0 = 0;
  constructor(private cards: Card[], private on: { over?(d: number): void; pick?(d: number): void } = {}) { super('laurel'); this.now = cards.flatMap(c => c.m.map(m => m ? points(m[2]) : 0)); this.direct = true; }
  /** 换一批人：每一格从原来的长度滑过去 */ set(cards: Card[]) { const old = this.now; this.cards = cards; this.now = cards.flatMap((c, k) => c.m.map((_, i) => old[k * N + i] ?? 0)); }
  private at() { if (!this.m.on) return -1; const x = this.m.x - this.W / 2, y = this.m.y - this.H / 2, d = Math.hypot(x, y); return d < this.r0 * .7 || d > this.R * 1.32 ? -1 : Math.floor(((Math.atan2(y, x) + Math.PI / 2 + TAU) % TAU) / STEP) % N; }
  protected click() { const d = this.at(); if (d >= 0) { this.on.pick?.(d); pluck(d / N, .6); } }
  protected draw(dt: number) {
    const c = this.c, S = Math.min(this.W, this.H), tiny = S < 330, px = tiny ? 11.5 : Math.max(12.5, S * .0275), R = this.R = S * .48 - px * 2.6, r0 = this.r0 = R * .3, X = this.W / 2, Y = this.H / 2, mine = this.at(), d = mine >= 0 ? mine : this.lit; this.grow = Math.min(1, this.grow + dt * .9); this.el.style.cursor = mine >= 0 ? 'pointer' : '';
    if (mine !== this.last) { this.last = mine; this.on.over?.(mine); if (mine >= 0) pluck(mine / N, .15); }
    c.translate(X, Y); c.lineWidth = 1; const len = (p: number) => r0 + (R - r0) * p / 100;
    // 底：几圈细线和分组的缺口
    c.strokeStyle = C.line; for (const p of [20, 48, 78, 100]) for (let g = 0; g < 5; g++) { c.beginPath(); c.arc(0, 0, len(p), mid(g * 4) - STEP / 2 + GAP / 2, mid(g * 4 + 3) + STEP / 2 - GAP / 2); c.stroke(); }
    const K = this.cards.length; for (let i = 0; i < N; i++) {
      const a = mid(i), k = ease(Math.max(0, Math.min(1, this.grow * 2.2 - i / N * 1.2))); this.hot[i] += ((d === i ? 1 : 0) - this.hot[i]) * Math.min(1, dt * 12); const hot = this.hot[i], w = STEP * .82 - GAP * .2;
      this.cards.forEach((q, j) => { const m = q.m[i], id = j * N + i; this.now[id] += ((m ? points(m[2]) : 0) - this.now[id]) * Math.min(1, dt * 7); const v = this.now[id] * k, l = len(v) + hot * 5, aa = a - w / 2 + w / K * j, bb = aa + w / K - (K > 1 ? .012 : 0); if (v < 1) return; c.beginPath(); c.arc(0, 0, l, aa, bb); c.arc(0, 0, r0, bb, aa, true); c.closePath(); c.globalAlpha = j ? j === 1 ? .55 : .3 : 1; const ink = K === 1 ? hot > .5 ? C.blue : shade(this.now[id]) : j ? C.deep : C.blue; if (guessed(m)) { /* 推测的：浅底、斜线、描边 */ c.save(); c.clip(); c.fillStyle = C.paper; c.globalAlpha = 1; c.fill(); c.strokeStyle = ink; c.globalAlpha = hot > .5 ? .55 : .34; c.lineWidth = 1; c.beginPath(); for (let s = -2 * R; s < 2 * R; s += tiny ? 4.5 : 6) { c.moveTo(s - R, -R); c.lineTo(s + R, R); } c.stroke(); c.restore(); c.strokeStyle = ink; c.globalAlpha = .75; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, l, aa, bb); c.arc(0, 0, r0, bb, aa, true); c.closePath(); c.stroke(); } else { c.fillStyle = ink; c.fill(); } c.globalAlpha = 1; });
      // 等级字母写在格子里，名字写在圈外
      const x = Math.cos(a), y = Math.sin(a), one = K === 1 ? this.cards[0].m[i] : undefined; c.textAlign = 'center'; c.textBaseline = 'middle'; if (one) { const l = len(this.now[i] * k); c.globalAlpha = Math.max(0, k * 2 - 1); c.font = numF(px * (tiny ? .95 : 1.06), 600); const inside = this.now[i] > 40, soft = guessed(one); if (soft && inside) { /* 斜线上的字垫一块白底 */ const q = l - px * .95; c.fillStyle = C.paper; c.beginPath(); c.arc(x * q, y * q, px * .82, 0, TAU); c.fill(); } c.fillStyle = soft ? hot > .5 ? C.blue : C.deep : inside ? this.now[i] > 74 || hot > .5 ? '#fff' : C.deep : C.grey; const q = inside ? l - px * .95 : l + px * .9; c.fillText(GRADES[one[2]], x * q, y * q); c.globalAlpha = 1; } else if (K === 1) { c.fillStyle = C.wire; this.dot(x * (r0 + 8), y * (r0 + 8), 1.6); }
      c.font = font(px, hot > .5 ? 600 : 400); c.fillStyle = hot > .5 ? C.blue : one || K > 1 ? C.ink : C.grey; const q = R + px * 1.35 + hot * 3; c.fillText(MARKS[i], x * q * 1.03, y * q);
    }
    // 圆心：总评，或者正指着的那一项
    c.textAlign = 'center'; c.textBaseline = 'middle'; if (K === 1) { const q = this.cards[0], m = d >= 0 ? q.m[d] : undefined; c.fillStyle = d >= 0 ? C.blue : C.ink; c.font = numF(r0 * .74, 400); c.fillText(d >= 0 ? m ? GRADES[m[2]] : '—' : GRADES[q.g], 0, -r0 * .1); c.fillStyle = C.grey; c.font = font(Math.max(11, r0 * .2)); c.fillText(d >= 0 ? MARKS[d] : '总评', 0, r0 * .46); } else { c.fillStyle = C.grey; c.font = font(Math.max(11, r0 * .24)); c.fillText(d >= 0 ? GROUPS[d >> 2] : '比较', 0, 0); }
  }
}
/** 分数越高颜色越深 */ const shade = (p: number) => { const k = Math.max(0, Math.min(1, (p - 20) / 80)), A = [205, 219, 244], B = [16, 58, 158]; return `rgb(${A.map((a, i) => Math.round(a + (B[i] - a) * k)).join()})`; };
/** 名单里每行后面的小图：二十根短线 */
export const ticks = (q: Card, on = -1) => { const w = 124, hh = 26, r = Math.min(2, devicePixelRatio || 1), cv = document.createElement('canvas'); cv.className = 'ticks'; cv.width = w * r; cv.height = hh * r; cv.style.cssText = `width:${w}px;height:${hh}px`; const c = cv.getContext('2d')!; c.scale(r, r); q.m.forEach((m, i) => { const x = i * 5.6 + Math.floor(i / 4) * 3; if (!m) { c.fillStyle = C.line; c.fillRect(x, hh - 1, 3.6, 1); return; } const p = points(m[2]), l = 3 + (hh - 3) * p / 100; c.fillStyle = c.strokeStyle = i === on ? C.blue : shade(p); if (guessed(m)) { c.globalAlpha = .28; c.fillRect(x, hh - l, 3.6, l); c.globalAlpha = 1; c.fillRect(x, hh - l, 3.6, 1); } else c.fillRect(x, hh - l, 3.6, l); }); return cv; };
