// 站内互动画面的共用部分：一张跟着外框走的 2D 画布，记着鼠标在哪里、按没按住。
import { h } from '../../ui/dom.ts';
export abstract class Pane {
  readonly el: HTMLElement; protected cv = h('canvas', { class: 'pane' }); protected c = this.cv.getContext('2d')!; protected W = 0; protected H = 0; protected t = 0; protected m = { x: -999, y: -999, on: false, down: false, dx: 0, dy: 0, far: 0 };
  constructor(cls: string, ...kids: Node[]) {
    this.el = h('div', { class: 'pn ' + cls }, this.cv, ...kids); const m = this.m, at = (e: PointerEvent) => { const b = this.el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    this.el.addEventListener('pointermove', e => { const [x, y] = at(e); if (m.down) { m.dx += x - m.x; m.dy += y - m.y; m.far += Math.abs(x - m.x) + Math.abs(y - m.y); } m.x = x; m.y = y; m.on = true; }); this.el.addEventListener('pointerdown', e => { if (e.button || (e.target as HTMLElement).closest('a,button')) return; [m.x, m.y] = at(e); m.down = true; m.far = 0; this.el.setPointerCapture(e.pointerId); this.press(); });
    const up = (e: PointerEvent) => { if (!m.down) return; m.down = false; if (m.far < 5) this.click(e); this.release(); }; this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', () => { m.down = false; this.release(); }); this.el.addEventListener('pointerleave', () => { m.on = false; });
  }
  protected press() {} protected release() {} protected click(_e: PointerEvent) {}
  frame(dt: number) { dt = Math.min(dt, .05); this.t += dt; const w = this.el.clientWidth, H = this.el.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w) return; if (w !== this.W || H !== this.H || this.cv.width !== Math.round(w * r)) { this.W = w; this.H = H; this.cv.width = Math.round(w * r); this.cv.height = Math.round(H * r); this.size(); } this.c.setTransform(r, 0, 0, r, 0, 0); this.c.clearRect(0, 0, w, H); this.draw(dt); this.m.dx = this.m.dy = 0; }
  protected size() {} protected abstract draw(dt: number): void;
  protected dot(x: number, y: number, r: number) { this.c.beginPath(); this.c.arc(x, y, r, 0, 7); this.c.fill(); }
}
