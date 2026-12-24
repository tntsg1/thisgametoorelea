// 百科：每个词条是球面上的一根线，末端一个点；书里提到得越多线越长。同类的长在一起，互相提到的有弧线相连。
// 拖动可以转，鼠标扫过的地方线会立起来；在搜索框里打字，对得上的词条亮起来，球转过去给你看。
import { NET } from '../look.ts';
import { font, pluck, Space } from './pane.ts';

export interface Star { id: string; name: string; sub: string; /** 类别 */ k: string; /** 提到多少次 */ n: number; url: string }
interface Pt extends Star { d: [number, number, number]; len: number; up: number; x: number; y: number; z: number; s: number; w: string }
const R = 210;
export class Globe extends Space {
  private P: Pt[] = []; private L: [Pt, Pt][] = []; private by = new Map<Pt, Pt[]>(); private K: { name: string; n: number; url: string; d: [number, number, number]; box?: [number, number, number, number] }[] = []; private pick?: Pt; private kind?: { url: string; name: string }; private hits = new Set<Pt>(); private face?: [number, number]; private grow = 0; private run: { a: Pt; b: Pt; t: number }[] = []; private next = .6; private idle = 0; private big: Pt[] = [];
  constructor(stars: Star[], links: [string, string][], kinds: [string, string, string][], private go: (u: string) => void, ...kids: Node[]) {
    super('globe', ...kids); this.pitch = .32; this.yaw = -.5; this.spin = .05; this.lim = [-1.2, 1.2]; const N = stars.length, F: { d: [number, number, number]; q?: 1 }[] = Array.from({ length: N }, (_, i) => { const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return { d: [Math.cos(a) * r, y, Math.sin(a) * r] }; }), dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], seeds: [number, number, number][] = [], top = Math.max(...stars.map(s => s.n), 2);
    // 每一类占球面上连着的一片：从离别的类最远的空点开始，由近到远往外占
    for (const [id, name, url] of kinds.map(k => [k, stars.filter(s => s.k === k[0]).length] as const).sort((a, b) => b[1] - a[1]).map(x => x[0])) {
      const S = stars.filter(s => s.k === id).sort((a, b) => b.n - a.n); if (!S.length) continue; let best: typeof F[0] | undefined, bd = 9; for (const f of F) if (!f.q) { const m = seeds.length ? Math.max(...seeds.map(q => dot(q, f.d))) : -f.d[2]; if (m < bd) { bd = m; best = f; } } if (!best) break; seeds.push(best.d);
      const free = F.filter(f => !f.q).sort((a, b) => dot(b.d, best!.d) - dot(a.d, best!.d)).slice(0, S.length), c: [number, number, number] = [0, 0, 0]; free.forEach((f, i) => { f.q = 1; for (const j of [0, 1, 2]) c[j] += f.d[j]; const s = S[i]; this.P.push({ ...s, d: f.d, len: .035 + .2 * Math.log(1 + s.n) / Math.log(1 + top), up: 0, x: 0, y: 0, z: 0, s: 1, w: (s.name + s.sub).toLowerCase() }); }); const l = Math.hypot(...c) || 1; this.K.push({ name, n: S.length, url, d: [c[0] / l, c[1] / l, c[2] / l] });
    }
    const M = new Map(this.P.map(p => [p.id, p])); for (const [a, b] of links) { const A = M.get(a), B = M.get(b); if (!A || !B || A === B) continue; this.L.push([A, B]); (this.by.get(A) ?? this.by.set(A, []).get(A)!).push(B); (this.by.get(B) ?? this.by.set(B, []).get(B)!).push(A); } this.big = [...this.P].sort((a, b) => b.n - a.n).slice(0, 26);
  }
  protected size() { this.dist = 1000; this.foc = Math.min(this.W * .6, this.H) * 1.8; this.cx = .67; this.cy = .52; const o = this.el.querySelector<HTMLElement>('.ov'); this.ov = o ? [0, 0, o.offsetLeft + o.offsetWidth + 14, o.offsetTop + o.offsetHeight + 10] : undefined; } private ov?: [number, number, number, number];
  protected press() { this.face = undefined; this.idle = 0; } protected click() { if (this.pick) this.go(this.pick.url); else if (this.kind) this.go(this.kind.url); }
  /** 搜索框里打的字 */
  find(s: string) { s = s.trim().toLowerCase(); this.hits = new Set(s ? this.P.filter(p => p.w.includes(s)) : []); const a = [...this.hits].sort((p, q) => +q.name.toLowerCase().startsWith(s) - +p.name.toLowerCase().startsWith(s) || q.n - p.n)[0]; if (a) this.turn(a); }
  /** 转到某个词条正对着看的人 */
  private turn(p: Pt) { const y = Math.atan2(p.d[0], p.d[2]), t = Math.PI * 2; this.face = [y + Math.round((this.yaw - y) / t) * t, Math.max(-1, Math.min(1, Math.asin(p.d[1]) * .8))]; this.vy = this.vp = 0; }
  /** 两点之间贴着球面、中间鼓起来的弧 */
  private arc(a: Pt, b: Pt, u: number): [number, number, number] { const la = 1 + a.len + a.up * .16, lb = 1 + b.len + b.up * .16, w = Math.acos(Math.max(-1, Math.min(1, a.d[0] * b.d[0] + a.d[1] * b.d[1] + a.d[2] * b.d[2]))) || 1e-3, s = Math.sin(w), p = Math.sin((1 - u) * w) / s, q = Math.sin(u * w) / s, h = (la + (lb - la) * u + Math.sin(u * Math.PI) * w * .16) * R; return [0, 1, 2].map(i => (a.d[i] * p + b.d[i] * q) * h) as [number, number, number]; }
  protected draw(dt: number) {
    const { c, m, P } = this; this.grow = Math.min(1, this.grow + dt / 1.5); this.idle += dt; if (this.face && !m.down) { const k = 1 - Math.exp(-dt * 4); this.yaw += (this.face[0] - this.yaw) * k; this.pitch += (this.face[1] - this.pitch) * k; if (this.hits.size === 0 && Math.abs(this.face[0] - this.yaw) < .01) this.face = undefined; } this.spin = m.on || this.face ? 0 : .05; this.orbit(dt);
    const e = 1 - Math.pow(1 - this.grow, 3), any = this.hits.size > 0, far = this.dist * .08; if (!m.down) { let bd = 30, pk: Pt | undefined; for (const p of P) { if (p.z < 20 || !m.on) continue; const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < bd) { bd = d; pk = p; } } if (pk && pk !== this.pick) pluck(pk.d[1] * .5 + .5, .4); this.pick = pk; }
    const mate = new Set(this.pick ? this.by.get(this.pick) ?? [] : []), back: Pt[] = [], front: Pt[] = [], hot: Pt[] = []; c.lineCap = 'butt';
    // 球的轮廓
    c.strokeStyle = NET.line; c.lineWidth = 1; c.beginPath(); c.arc(this.W * this.cx, this.H * this.cy, R * e * this.foc / Math.sqrt(this.dist ** 2 - R * R), 0, 7); c.stroke();
    for (const p of P) {
      const D = Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)) < 96 && m.on && p.z > 0 ? Math.hypot(p.x - m.x, p.y - m.y) : 99, to = p === this.pick ? 1.35 : this.hits.has(p) ? 1.1 : mate.has(p) ? .9 : D < 96 ? Math.pow(1 - D / 96, 2) * .95 : 0; p.up += (to - p.up) * (1 - Math.exp(-dt * (to > p.up ? 16 : 6)));
      const g = Math.max(0, Math.min(1, e * 2.2 - (1 - p.d[1]) * .6)), l = R * (1 + (p.len + p.up * .16) * g); p.z = this.at(p.d[0] * l, p.d[1] * l, p.d[2] * l); p.x = this.sx; p.y = this.sy; p.s = this.sk; (p.up > .3 ? hot : p.z > far ? front : back).push(p);
    }
    const hair = (L: Pt[], col: string, a: number, w = 1) => { c.globalAlpha = a; c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.beginPath(); for (const p of L) { this.mv(p.d[0] * R * e, p.d[1] * R * e, p.d[2] * R * e); c.lineTo(p.x, p.y); } c.stroke(); c.beginPath(); for (const p of L) { const r = 1.1 + p.len * 7 + p.up * 2.4; c.moveTo(p.x + r, p.y); c.arc(p.x, p.y, r, 0, 7); } c.fill(); c.globalAlpha = 1; };
    hair(back, NET.wire, any ? .16 : .34); hair(front, NET.grey, any ? .3 : .85); hair(hot.filter(p => p.z <= 0), NET.blue, .3); hair(hot.filter(p => p.z > 0), NET.blue, 1, 1.25);
    // 相连的弧线；没有指着谁的时候，隔一会儿有一条从一处跑到另一处
    const S = 18; if (this.pick) { c.strokeStyle = NET.blue; c.lineWidth = 1; c.globalAlpha = .75; c.beginPath(); for (const q of mate) for (let i = 0; i <= S; i++) { const a = this.arc(this.pick, q, i / S); i ? this.ln(...a) : this.mv(...a); } c.stroke(); c.globalAlpha = 1; }
    if (this.t > this.next && this.L.length) { this.next = this.t + .22; const F = this.L.filter(l => l[0].z > 0 || l[1].z > 0), l = F[Math.floor(Math.random() * F.length)]; if (l) this.run.push(Math.random() < .5 ? { a: l[0], b: l[1], t: 0 } : { a: l[1], b: l[0], t: 0 }); }
    c.strokeStyle = c.fillStyle = NET.blue; c.lineWidth = 1.3; for (const q of [...this.run]) { q.t += dt / 1.1; if (q.t > 1.3) { this.run.splice(this.run.indexOf(q), 1); q.b.up = Math.max(q.b.up, .7); continue; } const a = Math.max(0, q.t - .3), b = Math.min(1, q.t); c.beginPath(); for (let i = 0; i <= 8; i++) { const v = this.arc(q.a, q.b, a + (b - a) * i / 8); i ? this.ln(...v) : this.mv(...v); } c.stroke(); this.dot(this.sx, this.sy, 2.4); }
    this.names(any);
  }
  private names(any: boolean) {
    const { c, m } = this, put: [number, number, number, number][] = this.ov ? [this.ov] : [], free = (x: number, y: number, w: number, h: number) => { if (put.some(r => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1])) return false; put.push([x, y, w, h]); return true; }; c.textBaseline = 'middle'; c.textAlign = 'left'; const P = this.pick; this.kind = undefined;
    if (P) { c.font = font(17, 500); const s = P.sub, w = Math.max(c.measureText(P.name).width, 0) + 20, l = P.x + 16 + w > this.W - 8, x = l ? P.x - 14 - w : P.x + 14; free(x - 6, P.y - 22, w + 12, 50); c.fillStyle = NET.blue; c.fillRect(x, P.y - 15, w, 30); c.fillStyle = NET.paper; c.fillText(P.name, x + 10, P.y + .5); if (s) { c.font = font(13); const t = s.length > 26 ? s.slice(0, 26) + '…' : s; this.text(t, l ? x + w - c.measureText(t).width : x, P.y + 30, NET.ink); } }
    // 类别的名字从球面里伸出来
    if (!any) for (const k of this.K) { const z = this.at(k.d[0] * R * 1.34, k.d[1] * R * 1.34, k.d[2] * R * 1.34); if (z < 40) continue; const x = this.sx, y = this.sy; c.font = font(k.n > 40 ? 15 : 13, 500); const w = c.measureText(k.name).width, l = x < this.W * this.cx, X = l ? x - w : x; if (X < 4 || X + w > this.W - 4 || !free(X - 6, y - 11, w + 12, 22)) continue; const on = !P && m.on && m.x > X - 4 && m.x < X + w + 4 && Math.abs(m.y - y) < 13; if (on) this.kind = k; c.strokeStyle = on ? NET.blue : NET.wire; c.lineWidth = 1; c.beginPath(); this.mv(k.d[0] * R, k.d[1] * R, k.d[2] * R); c.lineTo(x, y); c.stroke(); this.text(k.name, X, y, on ? NET.blue : NET.ink); }
    c.font = font(12.5); for (const p of any ? [...this.hits].sort((a, b) => b.n - a.n).slice(0, 14) : P ? [...this.by.get(P) ?? []].slice(0, 12) : m.on && !m.down ? this.P.filter(p => p.up > .22).sort((a, b) => b.up - a.up).slice(0, 10) : this.big) { if (p.z < 60 || p === P) continue; const w = c.measureText(p.name).width, x = p.x + 7; if (x + w > this.W - 4 || !free(x - 2, p.y - 8, w + 6, 16)) continue; this.text(p.name, x, p.y, any || P ? NET.blue : NET.grey); }
    this.el.style.cursor = '';
  }
}
