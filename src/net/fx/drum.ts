// 档案馆：三只档案滚筒，一张卡片一份档案。按住上下拖动会转，鼠标经过的卡片抽出来。到期公开的是蓝标签，能点开；没到期的只看得见黑条。
import { NET } from '../look.ts';
import { rnd } from '../core.ts';
import { font, pluck, Space } from './pane.ts';

export interface File { id: string; no: string; title: string; year: string }
interface Card { a: number; f?: File; no: string; left: number; up: number; z: number; q: [number, number][]; k: number }
interface Drum { x: number; name: string; sub: string; C: Card[]; at: number; v: number }
const N = 96, R0 = 92, R1 = 178, HW = 104;
export class Drums extends Space {
  private D: Drum[]; private pick?: Card; private hold?: Drum; private over?: Drum; private grow = 0; private want = '';
  constructor(files: File[], private go: (id: string) => void) {
    super('drums'); this.pitch = .3; this.lim = [.3, .3]; this.D = ([['A', '两百年前'], ['B', '废土纪元 44 年'], ['C', '最近几年']] as const).map(([k, sub], i) => { const F = files.filter(f => f.no.startsWith(k)), st = Math.floor(N / Math.max(1, F.length)); return { x: (i - 1) * 262, name: k, sub, at: -.35 - i * .5, v: 0, C: Array.from({ length: N }, (_, j) => { const f = j % st === 0 ? F[j / st] : undefined, r = rnd(k + j); return { a: j / N * Math.PI * 2, f, no: f?.no ?? `${k}-${String(100 + Math.floor(r * 9000)).padStart(4, '0')}`, left: 1 + Math.floor(rnd('年' + k + j) * 74), up: 0, z: 0, q: [], k: r }; }) }; });
  }
  protected size() { this.dist = 1050; this.foc = Math.min(this.W * 1.1, this.H * 2); this.cy = .49; }
  protected press() { this.hold = this.over; } protected release() { this.hold = undefined; } protected click() { if (this.pick?.f) this.go(this.pick.f.id); }
  /** 下面的列表指到哪份，那份就转到面前抽出来 */
  show(id: string) { this.want = id; }
  protected draw(dt: number) {
    const { c, m } = this; this.grow = Math.min(1, this.grow + dt / 1.2); this.orbit(0); const e = 1 - Math.pow(1 - this.grow, 3); let bd = 1e9; if (!this.hold) { this.over = undefined; for (const d of this.D) { this.at(d.x, 0, R1); const w = Math.abs(this.sx - m.x); if (m.on && w < bd && w < 160 * this.sk) { bd = w; this.over = d; } } }
    let pick: Card | undefined; if (!m.on) this.pick = undefined;
    for (const d of this.D) {
      const goal = this.want ? d.C.find(q => q.f?.id === this.want) : undefined; if (this.hold === d) { const v = m.dy * .0062; d.at += v; d.v = v / Math.max(dt, .008); } else if (goal) { let q = (1.12 - goal.a - d.at) % 6.28319; if (q > Math.PI) q -= 6.28319; if (q < -Math.PI) q += 6.28319; d.at += q * (1 - Math.exp(-dt * 6)); d.v = 0; } else { d.at += (d.v + (this.over === d ? 0 : .07)) * dt; d.v *= Math.exp(-dt * 1.7); }
      const L: Card[] = []; for (const q of d.C) {
        const a = q.a + d.at, s = Math.sin(a), k = Math.cos(a), to = q === this.pick || q === goal ? 62 : 0; q.up += (to - q.up) * (1 - Math.exp(-dt * 13)); const r0 = R0 + q.up * .7, r1 = R0 + (R1 - R0 + (q.k - .5) * 5 + (q.f ? 12 : 0)) * Math.max(0, Math.min(1, e * 2 - (q.a / 6.3))) + q.up, y0 = s * r0, z0 = k * r0, y1 = s * r1, z1 = k * r1; q.z = this.at(d.x, (y0 + y1) / 2, (z0 + z1) / 2); q.q = []; for (const [x, y, z] of [[-HW, y0, z0], [HW, y0, z0], [HW, y1, z1], [-HW, y1, z1]]) { this.at(d.x + x, y, z); q.q.push([this.sx, this.sy]); } if (s > -.55 || k > 0) L.push(q);
      } L.sort((p, q) => p.z - q.z);
      for (const q of L) {
        const [A, B, C, E] = q.q, on = q === this.pick, hot = !!q.f; c.beginPath(); c.moveTo(...A); c.lineTo(...B); c.lineTo(...C); c.lineTo(...E); c.closePath(); c.fillStyle = NET.paper; c.fill(); c.strokeStyle = hot || on ? NET.blue : NET.wire; c.lineWidth = hot || on ? 1.25 : 1; c.stroke();
        if (this.over === d && !m.down && m.on && inside(q.q, m.x, m.y)) pick = q; const at = (u: number, v: number): [number, number] => { const l = [A[0] + (E[0] - A[0]) * v, A[1] + (E[1] - A[1]) * v], r = [B[0] + (C[0] - B[0]) * v, B[1] + (C[1] - B[1]) * v]; return [l[0] + (r[0] - l[0]) * u, l[1] + (r[1] - l[1]) * u]; };
        if (hot) { const [p, w] = [at(.06, 1), at(.34, 1)]; const g = Math.max(0, 36 - (w[0] - p[0])) / 2; c.fillStyle = NET.blue; c.fillRect(p[0] - g, p[1] - 11, w[0] - p[0] + g * 2, 13); c.fillStyle = NET.paper; c.font = font(10, 500); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(q.no, (p[0] + w[0]) / 2, p[1] - 4.5); c.textAlign = 'left'; }
        if (q.up > 6 && Math.abs(C[1] - B[1]) > 14) { c.strokeStyle = NET.ink; c.globalAlpha = Math.min(1, q.up / 50); for (const [v, u, w] of [[.82, .06, .5], [.64, .06, .88], [.48, .06, .7], [.32, .06, .8]]) { const p = at(u, v), r = at(w, v); c.lineWidth = hot ? 1.5 : 5 * this.sk; c.strokeStyle = hot ? NET.blue : NET.ink; c.beginPath(); c.moveTo(...p); c.lineTo(...r); c.stroke(); } c.globalAlpha = 1; }
      }
      this.at(d.x, -R1 - 58, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(13, 500); const thin = this.W < 560, col = this.over === d ? NET.blue : NET.ink, y1 = Math.min(this.H - (thin ? 32 : 14), this.sy + (thin ? 6 : 0)); this.text(thin ? d.name + ' 柜' : `${d.name} 柜　${d.sub}`, this.sx, y1, col); if (thin) { c.font = font(12); this.text(d.sub, this.sx, y1 + 18, NET.grey); } c.textAlign = 'left';
    }
    if (!m.down) { if (pick && pick !== this.pick) pluck(pick.f ? .85 : .3 + pick.k * .2, pick.f ? .6 : .15); this.pick = pick; } const P = this.pick; if (P && m.on) { const x0 = P.q[2][0], y = Math.max(26, P.q[2][1]); c.font = font(14, 500); const t = P.f ? P.f.title : `${P.no}　未到期，还有 ${P.left} 年`, w = c.measureText(t).width + 20, x = Math.max(6, Math.min(this.W - w - 6, x0 - w)); c.fillStyle = P.f ? NET.blue : NET.ink; c.fillRect(x, y - 36, w, 28); c.fillStyle = NET.paper; c.fillText(t, x + 10, y - 21.5); }
  }
}
const inside = (q: [number, number][], x: number, y: number) => { let s = 0; for (let i = 0; i < 4; i++) { const [a, b] = q[i], [c, d] = q[(i + 1) % 4], v = (c - a) * (y - b) - (d - b) * (x - a); if (v > 0) s++; else s--; } return Math.abs(s) === 4; };
