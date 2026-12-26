// 站内互动画面的共用部分：一张跟着外框走的 2D 画布，记着鼠标在哪里、按没按住。
import { h } from '../../ui/dom.ts';
import { pluck } from '../../audio/index.ts';
export { pluck };
export const font = (px: number, w = 400) => `${w} ${px}px "Noto Sans SC","Microsoft YaHei UI",sans-serif`;
/** 滚出画面的不画 */ const eyes = new IntersectionObserver(L => { for (const e of L) (e.target as HTMLElement).dataset.off = e.isIntersecting ? '' : '1'; }, { rootMargin: '80px' });
/** 手指点过的那一张：手指抬起后还当作指着那里，点别处才放开 */ let held: Pane | undefined; if (typeof document !== 'undefined') document.addEventListener('pointerdown', e => { if (held && !held.el.contains(e.target as Node)) { held.away(); held = undefined; } }, { capture: true });
export abstract class Pane {
  readonly el: HTMLElement; protected cv = h('canvas', { class: 'pane' }); protected c = this.cv.getContext('2d')!; protected W = 0; protected H = 0; protected t = 0; protected m = { x: -999, y: -999, on: false, down: false, dx: 0, dy: 0, far: 0 };
  constructor(cls: string, ...kids: Node[]) {
    this.el = h('div', { class: 'pn ' + cls }, this.cv, ...kids); eyes.observe(this.el); const m = this.m, at = (e: PointerEvent) => { const b = this.el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    this.el.addEventListener('pointermove', e => { const [x, y] = at(e); if (m.down) { m.dx += x - m.x; m.dy += y - m.y; m.far += Math.abs(x - m.x) + Math.abs(y - m.y); } m.x = x; m.y = y; m.on = true; }); this.el.addEventListener('pointerdown', e => { if (e.button || (e.target as HTMLElement).closest('a,button,input,select,form')) return; [m.x, m.y] = at(e); m.down = true; m.far = 0; this.el.setPointerCapture(e.pointerId); this.press(); });
    const up = (e: PointerEvent) => { if (!m.down) return; m.down = false; if (e.pointerType === 'touch') { /* 手指没有“指着”这一步：点第一下看说明，在原处再点一下才算点击 */ const twice = held === this && m.on && Math.hypot(m.x - this.tapped[0], m.y - this.tapped[1]) < 26; if (m.far < 12) { m.on = true; this.frame(0); this.tapped = [m.x, m.y]; if (twice || this.direct) this.click(e); } held = this; this.release(); return; } if (m.far < 5) this.click(e); this.release(); }; this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', () => { m.down = false; this.release(); }); this.el.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') m.on = false; });
  }
  private tapped: [number, number] = [0, 0]; /** 点一下就算点击，不用先看说明 */ protected direct = false; away() { this.m.on = false; }
  protected press() {} protected release() {} protected click(_e: PointerEvent) {}
  frame(dt: number) { if (this.el.dataset.off === '1') return; dt = Math.min(dt, .05); this.t += dt; const w = this.el.clientWidth, H = this.el.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w) return; if (w !== this.W || H !== this.H || this.cv.width !== Math.round(w * r)) { this.W = w; this.H = H; this.cv.width = Math.round(w * r); this.cv.height = Math.round(H * r); this.size(); } this.c.setTransform(r, 0, 0, r, 0, 0); this.c.clearRect(0, 0, w, H); this.draw(dt); this.m.dx = this.m.dy = 0; }
  protected size() {} protected abstract draw(dt: number): void;
  protected dot(x: number, y: number, r: number) { this.c.beginPath(); this.c.arc(x, y, r, 0, 7); this.c.fill(); }
  /** 带底色描边的字：压在线上也看得清 */
  protected text(s: string, x: number, y: number, color: string, halo = '#ffffff') { const c = this.c; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = halo; c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y); }
}
/** 带三维镜头的画面：绕着原点看，按住拖动转，松手有惯性 */
export abstract class Space extends Pane {
  protected yaw = 0; protected pitch = .4; protected dist = 1000; protected foc = 1; protected cx = .5; protected cy = .5; protected vy = 0; protected vp = 0; protected spin = 0; protected lim: [number, number] = [.05, 1.4]; /** 上一次 at() 的结果：画面位置和一米合多少像素 */ protected sx = 0; protected sy = 0; protected sk = 0; private r = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  /** 每帧开头调用 */
  protected orbit(dt: number, turn = 1) {
    const m = this.m; if (m.down) { const x = m.dx * .0052 * turn, y = m.dy * .0042; this.yaw -= x; this.pitch += y; this.vy = -x / Math.max(dt, .008); this.vp = y / Math.max(dt, .008); } else { this.yaw += (this.vy + this.spin) * dt; this.pitch += this.vp * dt; this.vy *= Math.exp(-dt * 2.6); this.vp *= Math.exp(-dt * 5); }
    this.pitch = Math.max(this.lim[0], Math.min(this.lim[1], this.pitch)); const a = Math.cos(this.yaw), b = Math.sin(this.yaw), p = Math.cos(this.pitch), q = Math.sin(this.pitch); this.r = [a, 0, -b, -b * q, p, -a * q, b * p, q, a * p];
  }
  /** 投到画面上，结果在 sx、sy、sk；返回离镜头近的程度（越大越近） */
  protected at(x: number, y: number, z: number) { const r = this.r, Z = x * r[6] + y * r[7] + z * r[8], k = this.foc / Math.max(1, this.dist - Z); this.sk = k; this.sx = this.W * this.cx + (x * r[0] + z * r[2]) * k; this.sy = this.H * this.cy - (x * r[3] + y * r[4] + z * r[5]) * k; return Z; }
  protected mv(x: number, y: number, z: number) { this.at(x, y, z); this.c.moveTo(this.sx, this.sy); } protected ln(x: number, y: number, z: number) { this.at(x, y, z); this.c.lineTo(this.sx, this.sy); }
  /** 鼠标指着高度为 y 的水平面上哪一点 */
  protected ground(y = 0): [number, number] | undefined { const r = this.r, u = (this.m.x - this.W * this.cx) / this.foc, v = (this.H * this.cy - this.m.y) / this.foc, d = [0, 1, 2].map(i => r[i] * u + r[3 + i] * v - r[6 + i]), k = (y - r[7] * this.dist) / d[1]; return k > 0 && k < this.dist * 6 ? [r[6] * this.dist + d[0] * k, r[8] * this.dist + d[2] * k] : undefined; }
}
