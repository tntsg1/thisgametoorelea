// 招聘：一栋楼的剖面，电梯跟着鼠标上下。靠近的楼层撑开，看得见谁在上班、哪间在招人；停在招人的那层，点一下进去。
import { NET } from '../look.ts';
import { rnd } from '../core.ts';
import { font, Pane, pluck } from './pane.ts';

export interface Post { id: string; title: string; at: string; pay: string }
const N = 46;
export class Lift extends Pane {
  private F: { j?: Post; men: number[]; desks: number[]; y: number; h: number }[]; private y = .5; private vy = 0; private focus = .5; private wide = 0; private grow = 0; private pick?: Post; private rung?: Post; private want?: string; private shaft = .3;
  constructor(L: Post[], private go: (id: string) => void) { super('lift'); const gap = N / Math.max(1, L.length); this.F = Array.from({ length: N }, (_, i) => { const k = Math.floor(i / gap), at = Math.floor((k + .5) * gap) === i; return { j: at ? L[k] : undefined, men: Array.from({ length: 2 + Math.floor(rnd('人' + i) * 7) }, (_, q) => rnd(`${i}人${q}`)), desks: Array.from({ length: 9 }, (_, q) => rnd(`${i}桌${q}`)), y: 0, h: 0 }; }); }
  protected click() { if (this.pick) this.go(this.pick.id); }
  /** 指到列表里的一个职位，电梯自己开过去 */ call(id: string) { this.want = id; }
  protected draw(dt: number) {
    const { c, m, F, W, H } = this; this.grow = Math.min(1, this.grow + dt / 1.2); const e = 1 - Math.pow(1 - this.grow, 3), T = 22, B = H - 26, base = (B - T) / N, call = this.want ? F.findIndex(f => f.j?.id === this.want) : -1, to = call >= 0 ? (call + .5) / N : m.on ? Math.max(0, Math.min(1, (m.y - T) / (B - T))) : .5 + Math.sin(this.t * .24) * .42; this.vy += ((to - this.y) * 46 - this.vy * 11) * dt; this.y += this.vy * dt; this.focus += (this.y - this.focus) * (1 - Math.exp(-dt * 14)); this.wide += ((m.on || call >= 0 ? 1 : .7) - this.wide) * (1 - Math.exp(-dt * 5));
    // 靠近轿厢的楼层撑开，别的压薄，总高不变
    let sum = 0; const w = F.map((_, i) => { const d = (i + .5) / N - this.focus; const v = 1 + this.wide * 11 * Math.exp(-d * d * 900); sum += v; return v; }); let y = T; F.forEach((f, i) => { f.h = w[i] / sum * (B - T); f.y = y; y += f.h; }); const car = T + this.y * (B - T), x0 = 44, sx = W * this.shaft, x1 = sx + Math.min(W * .32, W - 330 - sx), rise = B - (B - T) * e;
    // 层高最大的一层就是停的这层
    let near = 0; F.forEach((f, i) => { if (car >= f.y && car < f.y + f.h) near = i; }); this.pick = F[near].j ?? [F[near - 1], F[near + 1]].find(f => f?.j && Math.abs(f.y + f.h / 2 - car) < 26)?.j; c.lineCap = 'butt';
    if (this.pick && this.pick !== this.rung) pluck(1 - near / N, .5); this.rung = this.pick; c.strokeStyle = NET.wire; c.lineWidth = 1; c.beginPath(); for (const f of F) { if (f.y < rise) continue; const q = Math.round(f.y) + .5; c.moveTo(x0, q); c.lineTo(sx - 13, q); c.moveTo(sx + 13, q); c.lineTo(x1, q); } c.moveTo(x0, B); c.lineTo(x1, B); c.stroke(); c.strokeStyle = NET.ink; c.beginPath(); for (const x of [x0, sx - 13, sx + 13, x1]) { c.moveTo(x, Math.max(T, rise)); c.lineTo(x, B); } c.moveTo(0, B); c.lineTo(W, B); c.stroke();
    // 楼里的东西：桌子、隔断、走动的人
    for (const [i, f] of F.entries()) { if (f.h < base * 1.6 || f.y < rise) continue; const g = Math.min(1, (f.h - base * 1.6) / 22), by = f.y + f.h, on = !!f.j; c.globalAlpha = g; c.strokeStyle = on ? NET.blue : NET.grey; c.lineWidth = 1; c.beginPath(); const X = (u: number) => { const L = sx - 13 - x0, R = x1 - sx - 13, q = u * (L + R); return q < L ? x0 + q : sx + 13 + q - L; }, s = Math.min(1, f.h / 34); f.desks.forEach((d, k) => { const x = X((k + .25 + d * .5) / 9), t = 15 * s, l = 9 * s; if (Math.abs(x - sx) < 24) return; c.moveTo(x - t, by - 8 * s); c.lineTo(x + t, by - 8 * s); c.moveTo(x - t + 2, by); c.lineTo(x - t + 2, by - 8 * s); c.moveTo(x + t - 2, by); c.lineTo(x + t - 2, by - 8 * s); if (d > .4) { c.rect(x - l / 2, by - 8 * s - l, l, l * .7); } }); c.stroke(); c.fillStyle = on ? NET.blue : NET.ink; c.strokeStyle = c.fillStyle; c.beginPath(); for (const q of f.men) { const u = (q + this.t * (.006 + q * .012) * (q > .5 ? 1 : -1) + 9) % 1, x = X(u); if (Math.abs(x - sx) < 16) continue; c.moveTo(x, by); c.lineTo(x, by - 11 * s); c.moveTo(x + 1.9 * s, by - 13 * s); c.arc(x, by - 13 * s, 1.9 * s, 0, 7); } c.stroke(); c.globalAlpha = 1; void i; }
    // 在招人的楼层：外墙上伸出一条线
    c.textBaseline = 'middle'; for (const f of F) { if (!f.j || f.y < rise) continue; const on = f.j === this.pick, q = f.y + f.h / 2, l = on ? 40 : 18; c.strokeStyle = c.fillStyle = NET.blue; c.lineWidth = on ? 1.6 : 1; c.beginPath(); c.moveTo(x1, q); c.lineTo(x1 + l, q); c.stroke(); this.dot(x1 + l, q, on ? 4 : 2.6); if (!on && Math.abs(q - car) > 34) { c.font = font(13.5); this.text(f.j.title, x1 + l + 10, q, NET.ink); } if (on) { c.font = font(17, 500); const t = f.j.title; this.text(t, x1 + l + 12, q - 9, NET.blue); c.font = font(13); this.text(`${f.j.at}　${f.j.pay}`, x1 + l + 12, q + 13, NET.ink); } }
    // 轿厢和钢缆
    c.strokeStyle = NET.blue; c.lineWidth = 1; c.beginPath(); c.moveTo(sx - 4, T - 8); c.lineTo(sx - 4, car - 11); c.moveTo(sx + 4, T - 8); c.lineTo(sx + 4, car - 11); c.stroke(); c.fillStyle = NET.blue; c.fillRect(sx - 9, car - 11, 18, 22); c.fillStyle = NET.paper; c.beginPath(); c.arc(sx, car - 3, 2.4, 0, 7); c.fill(); c.fillRect(sx - .8, car - 1, 1.6, 9);
    c.font = `400 13px Barlow,sans-serif`; this.text(String(N - near + 60), sx + 20, car, NET.blue);
  }
}
