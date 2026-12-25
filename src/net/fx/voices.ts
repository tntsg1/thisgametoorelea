// 头条顶上的声浪：两百年里每一句话是一根细竖线，按年份从左排到右。线越高，赞的人越多；末端带点的是一个话题。
// 按住左右拖，下面的信息流跟着走；鼠标附近放大，指到哪一根就念出那句话。
import { NET } from '../look.ts';
import { rnd } from '../core.ts';
import { calm } from './motion.ts';
import { font, Pane, pluck } from './pane.ts';

export interface Voice { y: number; /** 高低 0–1 */ k: number; by: string; s: string; id: string; n: number; head: boolean }
/** 年份在横轴上的位置：书里写到的那几年占得宽 */
const AXIS: [number, number][] = [[12, 0], [44, .085], [60, .205], [112, .37], [160, .47], [205, .575], [211.6, .625], [217, 1]];
export const place = (y: number) => { let i = 1; while (i < AXIS.length - 1 && AXIS[i][0] < y) i++; const [a, x] = AXIS[i - 1], [b, z] = AXIS[i]; return x + (z - x) * (y - a) / (b - a); };
const back = (p: number) => { let i = 1; while (i < AXIS.length - 1 && AXIS[i][1] < p) i++; const [a, x] = AXIS[i - 1], [b, z] = AXIS[i]; return a + (b - a) * (p - x) / (z - x); };
/** 说话的地方换过几次 */ const STAGE: [number, string][] = [[12, '食堂黑板'], [44, '工地留言板'], [58, '端点云'], [112.6, '股灾'], [180.6, '断网四秒'], [201.9, '远征军'], [212.5, '联盟'], [216, '新纪元']];
interface Bar { v: Voice; p: number; off: number; h: number; hot: number }
export class Voices extends Pane {
  private B: Bar[]; private pick?: Bar; private last?: Bar; private lens = 0; private fx = 0; private cur: number; private goal: number; private age = calm() ? 9 : 0; private next = .8; private murmur?: { b: Bar; t: number }; private end: number; private drag = false; /** 上半截滚出去了多少 */ private cut = 0; private top?: HTMLElement;
  constructor(V: Voice[], now: number, private o: { seek?(y: number): void; open(v: Voice): void; /** 只突出这些 */ only?: (v: Voice) => boolean; hold?: boolean }) {
    super('voices'); this.end = Math.max(.02, place(now)); const N = new Map<string, number>(); for (const v of V) N.set(v.id, (N.get(v.id) ?? 0) + 1); const I = new Map<string, number>();
    this.B = V.map(v => { const i = I.get(v.id) ?? 0; I.set(v.id, i + 1); return { v, p: place(v.y), off: (i - (N.get(v.id)! - 1) / 2) * 1.7 + (rnd(v.id) - .5) * 3, h: v.k, hot: 0 }; }).sort((a, b) => a.p - b.p || a.off - b.off); this.cur = this.goal = this.end;
  }
  /** 信息流滚到了哪一年 */ set(y: number, jump = false) { if (this.drag) return; this.goal = place(y); if (jump) this.cur = this.goal; }
  private get G() { return this.W < 760 ? 28 : 44; } private flat(p: number) { return this.G + (this.W - this.G * 2) * p / this.end; }
  private bend(x: number) { const R = Math.min(260, this.W * .3), t = (x - this.fx) / R, a = Math.abs(t), d = 3.4 * this.lens; return a >= 1 || d < .01 ? x : this.fx + Math.sign(t) * R * (d + 1) * a / (d * a + 1); }
  private X(b: Bar) { const x = this.flat(b.p), g = this.lens * Math.max(0, 1 - Math.abs(x - this.fx) / 220); return Math.max(this.G, Math.min(this.W - this.G, this.bend(x + b.off * .5) + b.off * g * 1.6)); }
  private yearAt(x: number) { let a = 0, b = this.end; for (let i = 0; i < 24; i++) { const q = (a + b) / 2; this.bend(this.flat(q)) < x ? a = q : b = q; } return back((a + b) / 2); }
  protected press() { this.drag = !!this.o.seek; } protected release() { this.drag = false; } protected click() { this.drag = false; if (this.pick) this.o.open(this.pick.v); else this.o.seek?.(this.yearAt(this.m.x)); }
  protected draw(dt: number) {
    const { c, W, H, m, G } = this, k = 1 - Math.exp(-dt * 10), slow = calm(); this.age += dt; this.top ??= this.el.closest<HTMLElement>('.view') ?? undefined; this.cut = this.top ? Math.max(0, this.top.getBoundingClientRect().top - this.el.getBoundingClientRect().top) : 0;
    const y0 = H - 40, room = y0 - this.cut - 44, inside = m.on && m.y > this.cut && m.y < H; if (inside) this.fx += (m.x - this.fx) * (this.lens < .05 || slow ? 1 : Math.min(1, k * 1.8)); this.lens += ((inside && !this.drag && !slow ? 1 : 0) - this.lens) * k * .8;
    if (this.drag && m.far > 3) { const p = Math.max(0, Math.min(this.end, (m.x - G) / (W - G * 2) * this.end)); this.goal = this.cur = p; this.o.seek!(back(p)); } else this.cur += (this.goal - this.cur) * Math.min(1, k * 1.4);
    const cx = this.bend(this.flat(this.cur)), grow = (p: number) => { const q = Math.max(0, Math.min(1, this.age * 1.5 - p / this.end * .9)); return 1 - (1 - q) ** 3; };
    // 指着哪一根：先看横向最近的，几根挤在一起时挑高度最接近的
    let P: Bar | undefined; if (inside && !this.drag) { let bd = 9; for (const b of this.B) { if (this.o.only && this.o.hold && !this.o.only(b.v)) continue; const x = this.X(b), d = Math.abs(x - m.x); if (d < 7) { const y = y0 - b.h * room, e = d + (m.y < y ? (y - m.y) * .12 : 0) + (b.v.head ? .6 : 0); if (e < bd) { bd = e; P = b; } } } } this.pick = P; this.el.style.cursor = P ? 'pointer' : this.o.seek ? 'ew-resize' : ''; if (P && P !== this.last) pluck(.2 + P.h * .7, .16); this.last = P;
    // 没人指着的时候，当前位置附近隔一会儿有人开口
    if (!P && !this.drag && this.age > this.next) { this.next = this.age + 3.4; const L = this.B.filter(b => Math.abs(b.p - this.cur) < .03 * this.end && b.v.s.length > 5 && b.v.s.length < 46 && (!this.o.only || this.o.only(b.v))); if (L.length) this.murmur = { b: L[Math.floor(Math.random() * L.length)], t: 0 }; } if (this.murmur && (this.murmur.t += dt) > 3.2) this.murmur = undefined;
    const say = P ?? (this.drag ? undefined : this.murmur?.b); for (const b of this.B) if (b.hot > .004 || b === say) b.hot += ((b === say ? 1 : 0) - b.hot) * k;
    c.lineWidth = 1; const seen: number[] = []; c.strokeStyle = NET.wire; c.beginPath(); for (let i = 0; i < this.B.length; i++) { const b = this.B[i], x = this.X(b); seen.push(x); if (this.o.only?.(b.v) || Math.abs(b.p - this.cur) < .006 * this.end && !this.o.only) continue; const y = b.h * room * grow(b.p); c.moveTo(x, y0); c.lineTo(x, y0 - y); } c.globalAlpha = this.o.only ? .5 : .9; c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = c.fillStyle = NET.blue; c.beginPath(); for (let i = 0; i < this.B.length; i++) { const b = this.B[i]; if (!(this.o.only ? this.o.only(b.v) : Math.abs(b.p - this.cur) < .006 * this.end)) continue; const y = b.h * room * grow(b.p); c.moveTo(seen[i], y0); c.lineTo(seen[i], y0 - y); } c.stroke();
    for (let i = 0; i < this.B.length; i++) { const b = this.B[i]; if (!b.v.head) continue; const on = this.o.only ? this.o.only(b.v) : Math.abs(b.p - this.cur) < .006 * this.end; c.fillStyle = on ? NET.blue : NET.wire; this.dot(seen[i], y0 - b.h * room * grow(b.p), on ? 2.6 : 1.7); }
    // 年份
    c.strokeStyle = NET.ink; c.beginPath(); c.moveTo(G, y0 + .5); c.lineTo(W - G, y0 + .5); c.stroke(); c.font = font(12); c.textBaseline = 'middle'; c.textAlign = 'center'; let right = -99; const lab: [number, string, boolean][] = [...[20, 30, 44, 50, 58, 70, 80, 90, 100, 112, 120, 140, 160, 180, 200, 212, 213, 214, 215].map(y => [y, String(y), false] as [number, string, boolean]), [216, '新纪元', true]]; for (const [y, s, big] of lab) { const p = place(y); if (p > this.end) continue; const x = this.bend(this.flat(p)), w = c.measureText(s).width; c.strokeStyle = NET.grey; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + 5); c.stroke(); if (x - w / 2 < right + 12) continue; right = x + w / 2; c.fillStyle = big ? NET.blue : NET.grey; c.fillText(s, Math.min(W - G - w / 2, x), y0 + 15); }
    if (this.cut < 20 && W > 620) { right = -99; c.textAlign = 'left'; for (const [y, s] of STAGE) { const p = place(y); if (p > this.end) continue; const x = this.bend(this.flat(p)), w = c.measureText(s).width; if (x < right + 14 || x + w > W - G + 30) continue; right = x + w; c.fillStyle = NET.grey; c.fillText(s, x, y0 + 31); } }
    // 当前位置
    if (!this.o.hold) { c.strokeStyle = c.fillStyle = NET.blue; c.beginPath(); c.moveTo(cx, y0 + 1); c.lineTo(cx, this.cut + 34); c.stroke(); this.dot(cx, y0, 4.5); }
    if (say && this.age > .7) { const b = say, x = this.X(b), y = y0 - b.h * room, al = P ? 1 : Math.min(1, this.murmur!.t * 3, (3.2 - this.murmur!.t) * 3); c.globalAlpha = al; c.strokeStyle = c.fillStyle = NET.blue; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, this.cut + 32); c.stroke(); this.dot(x, y, 3.5); c.textAlign = 'left'; const who = b.v.by + (b.v.head ? ' 发帖' : ''), n = P ? b.v.s.length : Math.ceil(b.v.s.length * Math.min(1, this.murmur!.t / .9)); c.font = font(14, 500); const w1 = c.measureText(who).width; c.font = font(14); let s = b.v.s.slice(0, n), max = W - G * 2 - w1 - 14; if (c.measureText(s).width > max) { while (s && c.measureText(s + '…').width > max) s = s.slice(0, -2); s += '…'; } const w2 = c.measureText(b.v.s.length > s.length && !P ? b.v.s : s).width, tx = Math.max(G, Math.min(W - G - w1 - 12 - Math.min(w2, max), x - 30)), ty = this.cut + 18; c.font = font(14, 500); this.text(who, tx, ty, NET.blue); c.font = font(14); this.text(s, tx + w1 + 12, ty, NET.ink); c.globalAlpha = 1; }
  }
}
