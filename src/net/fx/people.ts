// 人物站的画面：头像、关系网、个人的章节圈。头像不画五官，一圈是章节，中间是名字里的一个字。
import { h } from '../../ui/dom.ts';
import { NET } from '../look.ts';
import { catAt, count, marks, nameAt, type Entry } from '../db.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

const A0 = -Math.PI / 2 + .13, SPAN = Math.PI * 2 - .26, ang = (ch: number, now: number) => A0 + SPAN * (ch - 1) / Math.max(1, now - 1);
/** 代表一个人的字：姓“老”姓“小”的取后一个字 */
export const glyph = (e: Entry) => e.i === 'p_mosquito' ? '蚊' : e.i === 'p_heizui' ? '黑' : /^[老小]./.test(e.n) ? e.n[1] : /[\u4e00-\u9fff]/.exec(e.n)?.[0] ?? e.n[0];
/** 头像：提到他的那一章有一根短线 */
export const face = (e: Entry, now: number, px = 56) => {
  const r = Math.min(2, devicePixelRatio || 1), cv = h('canvas', { class: 'face', width: px * r, height: px * r, style: `width:${px}px;height:${px}px`, 'aria-hidden': 'true' }), c = cv.getContext('2d')!, o = px / 2, R = o - 1; c.scale(r, r); c.lineWidth = .8; c.strokeStyle = NET.wire; c.beginPath();
  for (const ch of marks(e)) { if (ch > now) break; const a = ang(ch, now), x = Math.cos(a), y = Math.sin(a); c.moveTo(o + x * R, o + y * R); c.lineTo(o + x * (R - px * .115), o + y * (R - px * .115)); } c.stroke(); c.font = font(px * .38); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = NET.ink; c.fillText(glyph(e), o, o + px * .02); return cv;
};

// ── 关系网
interface Node { e: Entry; n: number; g: number; r: number; w: number; x: number; y: number; vx: number; vy: number; hot: number; on: boolean }
interface Edge { a: Node; b: Node; /** 从 a 看 b 是什么，从 b 看 a 是什么 */ t: string; u: string }
/** 上次停下来的位置，再打开时不用重新排 */ const POS = new Map<string, [number, number]>();
export class Web extends Pane {
  private N: Node[]; private E: Edge[]; private G: string[]; private pick?: Node; private held?: Node; /** 列表里指着的人 */ lit = ''; private age = calm() ? 9 : 0; private warm: number; private run: { e: Edge; t: number; back: boolean }[] = []; private was?: Node;
  constructor(list: Entry[], links: [string, string, string, string][], private now: number, private o: { open(e: Entry): void; hover(id: string): void }) {
    super('web'); this.G = [...new Set(list.map(e => e.c))].sort((a, b) => list.filter(e => e.c === b).length - list.filter(e => e.c === a).length); const M = new Map<string, Node>();
    this.N = list.map((e, i) => { const n = Math.max(1, count(e, now)), p = POS.get(e.i), g = this.G.indexOf(e.c), q: Node = { e, n, g, r: 2.4 + Math.sqrt(n) * .3, w: 0, x: p?.[0] ?? NaN, y: p?.[1] ?? i, vx: 0, vy: 0, hot: 0, on: true }; M.set(e.i, q); return q; }).sort((a, b) => b.n - a.n); this.E = links.flatMap(([a, b, t, u]) => { const p = M.get(a), q = M.get(b); return p && q ? [{ a: p, b: q, t, u }] : []; }); this.warm = this.N.some(q => isNaN(q.x)) ? 260 : 0;
  }
  /** 只亮筛选出来的 */ keep(ids: Set<string>) { for (const q of this.N) q.on = ids.has(q.e.i); }
  /** 每一类人聚在一处：最多的一类在中间，其余围成一圈 */ private home(g: number): [number, number] { if (!g) return [0, 0]; const n = Math.max(1, this.G.length - 1), a = (g - 1) / n * Math.PI * 2 - 2.5; return [Math.cos(a) * this.W * .36, Math.sin(a) * this.H * .34]; }
  protected size() { const c = this.c; c.font = font(12.5); for (const q of this.N) q.w = c.measureText(nameAt(q.e, this.now)).width; this.N.forEach((q, i) => { const p = POS.get(q.e.i); if (p) { q.x = p[0] * this.W / 2; q.y = p[1] * this.H / 2; } else if (isNaN(q.x)) { const h = this.home(q.g), a = i * 2.399, r = 8 * Math.sqrt(i + 1); q.x = h[0] + Math.cos(a) * r; q.y = h[1] + Math.sin(a) * r; } }); this.warm = Math.max(this.warm, 40); }
  protected press() { this.held = this.pick; } protected release() { this.held = undefined; } protected click() { if (this.pick) this.o.open(this.pick.e); }
  private step(dt: number) {
    const { N, E, m } = this, S = Math.min(1.15, Math.sqrt(this.W * this.H) / 760), X = this.W / 2 - 14, Y = this.H / 2 - 14; for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = N[i], b = N[j], dx = a.x - b.x, dy = (a.y - b.y) * 1.5, d2 = dx * dx + dy * dy + 60; if (d2 > 26000) continue; const f = (2100 + 210 * (a.r + b.r)) * S * S / d2 * dt; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; }
    for (const e of E) { const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, d = Math.hypot(dx, dy) || 1, f = (d - 66 * S) / d * dt * (e.a.g === e.b.g ? 3.4 : 1.1); e.a.vx += dx * f; e.a.vy += dy * f; e.b.vx -= dx * f; e.b.vy -= dy * f; }
    const mx = m.x - this.W / 2, my = m.y - this.H / 2, k = Math.exp(-dt * 6); for (const q of N) { const h = this.home(q.g); q.vx += (h[0] - q.x) * dt * 1.5; q.vy += (h[1] - q.y) * dt * 1.9; if (q === this.held) { q.vx += (mx - q.x) * dt * 110; q.vy += (my - q.y) * dt * 110; } q.vx *= k; q.vy *= k; q.x = Math.max(-X, Math.min(X, q.x + q.vx * dt)); q.y = Math.max(-Y, Math.min(Y, q.y + q.vy * dt)); }
  }
  protected draw(dt: number) {
    const { c, N, E, m } = this, ox = this.W / 2, oy = this.H / 2; /* 开头几帧多算几步，边算边淡入，不在换页时一次算完 */ if (this.warm > 0) { const n = Math.min(this.warm, 9); for (let i = 0; i < n; i++) this.step(.02); this.warm -= n; } else this.step(dt); this.age += dt; for (const q of N) POS.set(q.e.i, [q.x / ox, q.y / oy]); const g = Math.min(1, this.age / .9);
    if (!m.down) { this.pick = undefined; let bd = 20; if (m.on) for (const q of N) { const d = Math.hypot(ox + q.x - m.x, oy + q.y - m.y) - q.r + (q.on ? 0 : 8); if (d < bd) { bd = d; this.pick = q; } } } const P = this.pick ?? N.find(q => q.e.i === this.lit); if (P !== this.was) { this.was = P; this.o.hover(this.pick?.e.i ?? ''); this.run = P ? E.filter(e => e.a === P || e.b === P).map(e => ({ e, t: 0, back: e.b === P })) : []; if (this.pick) pluck((ox + P!.x) / this.W, .3); }
    const mate = new Set<Node>(); if (P) for (const e of E) { if (e.a === P) mate.add(e.b); if (e.b === P) mate.add(e.a); } c.lineWidth = 1; c.globalAlpha = g; for (const on of [false, true]) { c.strokeStyle = on ? NET.blue : NET.wire; c.globalAlpha = on ? g : P ? .25 * g : .6 * g; c.beginPath(); for (const e of E) if ((!!P && (e.a === P || e.b === P)) === on && (on || e.a.on || e.b.on)) { c.moveTo(ox + e.a.x, oy + e.a.y); c.lineTo(ox + e.b.x, oy + e.b.y); } c.stroke(); }
    c.fillStyle = NET.blue; c.globalAlpha = 1; for (const q of [...this.run]) { q.t += dt / .55; if (q.t >= 1) { this.run.splice(this.run.indexOf(q), 1); continue; } const u = q.back ? 1 - q.t : q.t; this.dot(ox + q.e.a.x + (q.e.b.x - q.e.a.x) * u, oy + q.e.a.y + (q.e.b.y - q.e.a.y) * u, 2.6); }
    const box: [number, number, number, number][] = [], ease = 1 - Math.exp(-dt * 12), order = P ? [P, ...N.filter(q => mate.has(q)), ...N.filter(q => q !== P && !mate.has(q))] : N; c.textBaseline = 'middle'; c.textAlign = 'left';
    for (const q of N) { const on = q === P, near = on || mate.has(q); q.hot += ((on ? 1 : near ? .5 : 0) - q.hot) * ease; c.globalAlpha = g * (near ? 1 : !q.on ? .22 : P ? .38 : 1); c.fillStyle = near ? NET.blue : q.n > 160 ? NET.ink : NET.grey; this.dot(ox + q.x, oy + q.y, q.r * (1 + q.hot * .5)); }
    for (const q of order) { const on = q === P, near = on || mate.has(q); if (!near && (P || !q.on)) continue; const w = q.w * (on ? 1.24 : 1), l = ox + q.x + q.r + 6 + w > this.W - 4, x = l ? ox + q.x - q.r - 6 - w : ox + q.x + q.r + 6, y = oy + q.y; if (!near && box.some(b => x < b[2] && x + w > b[0] && y - 8 < b[3] && y + 8 > b[1])) continue; box.push([x - 4, y - 8, x + w + 4, y + 8]); c.globalAlpha = g; c.font = font(on ? 15.5 : 12.5, on ? 500 : 400); this.text(nameAt(q.e, this.now), x, y, near ? NET.blue : NET.ink); }
    if (P) { c.font = font(12); for (const e of E) if (e.a === P || e.b === P) { const q = e.a === P ? e.b : e.a, dx = q.x - P.x, dy = q.y - P.y; const t = e.a === P ? e.t : e.u, w = c.measureText(t).width / 2 + 2; c.textAlign = 'center'; for (const k of [.5, .64, .38]) { const x = ox + P.x + dx * k, y = oy + P.y + dy * k; if (!t || Math.hypot(dx, dy) < 56 || box.some(b => x - w < b[2] && x + w > b[0] && y - 8 < b[3] && y + 8 > b[1])) continue; box.push([x - w, y - 8, x + w, y + 8]); this.text(t, x, y, NET.grey); break; } } }
    c.globalAlpha = 1; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }
}

// ── 一个人的章节圈：圈上的短线是提到他的章，圈外的点是经历，伸出去的线是和他有关的人和东西
export interface Tie { e: Entry; t: string; ch: number; note: string; /** 两边都出现的章 */ same: number[] }
interface Tag extends Tie { a: number; x: number; y: number; side: number; w: number; hot: number; /** 圈外写的名字，放不下时截短 */ s: string }
export class Orbit extends Pane {
  private M: number[]; private T: Tag[]; private R = 100; private cx = 0; private cy = 0; private age = calm() ? 9 : 0; private at = 0; private tag?: Tag; /** 正文里指着的那一章 */ lit = 0; private lines = new Map<string, string[]>();
  constructor(private e: Entry, private now: number, ties: Tie[], private acts: [number, string][], private o: { open(e: Entry): void; hover(ch: number): void }) { super('orbit'); this.M = marks(e).filter(c => c <= now); this.T = ties.slice(0, 22).map(t => { const a = ang(t.ch, now); return { ...t, a, x: 0, y: 0, side: Math.cos(a) < 0 ? -1 : 1, w: 0, hot: 0, s: '' }; }); }
  protected click() { if (this.tag) this.o.open(this.tag.e); }
  protected size() {
    const { c, W, H } = this; c.font = font(13.5); for (const t of this.T) t.w = c.measureText(nameAt(t.e, this.now)).width; const wide = Math.max(40, ...this.T.map(t => Math.min(130, t.w))); this.R = Math.max(74, Math.min(H / 2 - 26, W / 2 - wide - 40)); this.cx = W / 2; this.cy = H / 2; this.lines.clear(); const room = W / 2 - this.R - 38; for (const t of this.T) { let s = nameAt(t.e, this.now); if (t.w > room) { while (s.length > 1 && c.measureText(s + '…').width > room) s = s.slice(0, -1); s += '…'; t.w = c.measureText(s).width; } t.s = s; }
    for (const s of [-1, 1]) { const L = this.T.filter(t => t.side === s).sort((a, b) => Math.sin(a.a) - Math.sin(b.a)), gap = Math.min(21, (H - 24) / Math.max(1, L.length)); L.forEach(t => { t.y = this.cy + Math.sin(t.a) * (this.R + 20); t.x = this.cx + s * (this.R + 32); }); for (let k = 0; k < 60; k++) { for (let i = 1; i < L.length; i++) { const d = gap - (L[i].y - L[i - 1].y); if (d > 0) { L[i - 1].y -= d / 2; L[i].y += d / 2; } } for (const t of L) t.y = Math.max(12, Math.min(H - 12, t.y)); } }
  }
  private wrap(s: string, w: number, f: string) { const k = s + w; let L = this.lines.get(k); if (!L) { this.c.font = f; L = []; let l = ''; for (const q of s) { if (l && this.c.measureText(l + q).width > w && !'，。、”》）：；'.includes(q)) { L.push(l); l = ''; } l += q; } if (l) L.push(l); this.lines.set(k, L); } return L; }
  protected draw(dt: number) {
    const { c, m, R, cx, cy, now } = this, g = Math.min(1, (this.age += dt) / 1.1), sweep = 1 - Math.pow(1 - g, 3), ease = 1 - Math.exp(-dt * 13), P = (a: number, r: number): [number, number] => [cx + Math.cos(a) * r, cy + Math.sin(a) * r], d = Math.hypot(m.x - cx, m.y - cy);
    this.tag = undefined; let hit = 0; if (m.on) { for (const t of this.T) { const x0 = t.side > 0 ? t.x - 4 : t.x - t.w - 4; if (m.x > x0 && m.x < x0 + t.w + 8 && Math.abs(m.y - t.y) < 11) this.tag = t; } if (!this.tag && Math.abs(d - R) < 30) { let a = Math.atan2(m.y - cy, m.x - cx) - A0; a = (a % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); const ch = Math.max(1, Math.min(now, Math.round(1 + a / SPAN * (now - 1)))), lim = Math.max(1, 9 / R / SPAN * now); let bd = lim; for (const [q] of this.acts) { const e = Math.abs(q - ch); if (e < bd) { bd = e; hit = q; } } if (!hit) { bd = lim; for (const q of this.M) { const e = Math.abs(q - ch); if (e < bd) { bd = e; hit = q; } } } } }
    if (hit !== this.at) { this.at = hit; this.o.hover(hit); if (hit) pluck(hit / now, .25); } const cur = hit || this.lit, T = this.tag, same = new Set(T?.same); this.el.style.cursor = T ? 'pointer' : '';
    c.lineWidth = 1; c.strokeStyle = NET.line; c.beginPath(); c.arc(cx, cy, R, A0, A0 + SPAN * sweep); c.stroke(); for (const on of [false, true]) { c.strokeStyle = on ? NET.blue : NET.wire; c.globalAlpha = on || !T ? 1 : .45; c.beginPath(); for (const q of this.M) { const a = ang(q, now); if ((a - A0) / SPAN > sweep) break; const b = same.has(q) || q === cur; if (b !== on) continue; const near = m.on && Math.abs(d - R) < 40 ? Math.max(0, 1 - Math.hypot(cx + Math.cos(a) * R - m.x, cy + Math.sin(a) * R - m.y) / 40) : 0, p = P(a, R - 2), q2 = P(a, R - 11 - near * 10 - (b ? 6 : 0)); c.moveTo(p[0], p[1]); c.lineTo(q2[0], q2[1]); } c.stroke(); } c.globalAlpha = 1;
    c.fillStyle = NET.blue; for (const [q] of this.acts) { const a = ang(q, now); if ((a - A0) / SPAN > sweep) continue; const p = P(a, R + 6); this.dot(p[0], p[1], q === cur ? 4.6 : 2.4); } c.textBaseline = 'middle'; c.font = font(11.5); c.fillStyle = NET.grey; c.textAlign = 'center'; c.fillText('1', ...P(A0 - .03, R + 13)); c.fillText(String(now), ...P(A0 + SPAN + .03, R + 13));
    for (const t of this.T) { if ((t.a - A0) / SPAN > sweep) continue; t.hot += ((t === T ? 1 : t.ch === cur ? .6 : 0) - t.hot) * ease; const a = P(t.a, R + 6), b = P(t.a, R + 18), on = t.hot > .3; c.strokeStyle = c.fillStyle = on ? NET.blue : NET.wire; c.lineWidth = on ? 1.4 : 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(t.x - t.side * 5, t.y); c.stroke(); c.textAlign = t.side > 0 ? 'left' : 'right'; c.font = font(13.5, on ? 500 : 400); this.text(t.s, t.x, t.y, on ? NET.blue : NET.ink); }
    const act = this.acts.filter(x => x[0] === cur).map(x => x[1]).join(''), head = T ? T.t : cur ? `第 ${cur} 章` : '', body = T ? [T.note, T.same.length ? `有 ${T.same.length} 章两边都出现` : ''].filter(Boolean).join('。') || `第 ${T.ch} 章起` : act; c.textAlign = 'center';
    if (head) { const L = body ? this.wrap(body, R * 1.36, font(14)) : [], y = cy - (L.length * 22) / 2; c.fillStyle = NET.blue; c.font = font(L.length ? 15 : 26, L.length ? 500 : 300); c.fillText(head, cx, L.length ? y - 8 : cy); c.fillStyle = NET.ink; c.font = font(14); L.forEach((l, i) => c.fillText(l, cx, y + 20 + i * 22)); }
    else { c.globalAlpha = g; c.fillStyle = NET.ink; c.font = font(R * .72, 300); c.fillText(glyph(this.e), cx, cy + R * .02); c.globalAlpha = 1; } c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }
}
