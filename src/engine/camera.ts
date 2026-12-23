// 镜头。Rig 只管数学（可单独测试），Controls 把鼠标、键盘、触屏接到 Rig 上。
// 状态是世界坐标的位置加朝向，没有横滚；所有操作都围绕一个抓住的地面点进行，所以光标下的东西不会滑走。
import type { CameraState } from '../../contracts/world.ts';
import { D2R, R, type V3 } from '../shared/geo.ts';
import { add, arc, cross, dot, eastNorth, len, norm, raySphere, rotate, scale, sub } from '../shared/vec.ts';

/** 以地面目标描述的视角：方向、海拔、距离、朝向、倾角（0 为俯视，弧度） */
export interface View { dir: V3; h: number; dist: number; heading: number; tilt: number }
export interface RigEnv {
  /** 该方向的地面或水面海拔 */ ground(d: V3): number;
  /** 允许进入地下时返回修正后的位置；不允许则返回 undefined，由地面碰撞处理 */ pit?(p: V3): V3 | undefined;
}
const EYE = 1.7, FAR = 1e13;
const wrapPi = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

export class Rig {
  pos: V3 = [0, 0, R * 3.5]; F: V3 = [0, 0, -1]; Up: V3 = [0, 1, 0]; fovY = 50 * D2R; w = 1; h = 1; agl = 1e7;
  /** 地下模式：由 flyTo 的负高度打开，回到地面以上自动关闭 */ under = false; private heading = 0;
  constructor(readonly env: RigEnv) {}
  get right(): V3 { return cross(this.F, this.Up); }
  ray(x: number, y: number): V3 { const t = Math.tan(this.fovY / 2), a = (x / this.w * 2 - 1) * t * this.w / this.h, b = (1 - y / this.h * 2) * t, { F, Up } = this, X = this.right; return norm([F[0] + X[0] * a + Up[0] * b, F[1] + X[1] * a + Up[1] * b, F[2] + X[2] * a + Up[2] * b]); }
  /** 沿射线找地面：步长随离地高度变化，山脊不会被跨过去 */
  cast(d: V3, o: V3 = this.pos): V3 | undefined {
    let t = len(o) > R + 9000 ? raySphere(o, d, R + 9000) : 0; if (t === undefined) return; let prev = t; const end = Math.min(raySphere(o, d, R - 11000) ?? 1e30, raySphere(o, d, R + 9000, true) ?? 1e30, t + 4e6);
    for (let i = 0; i < 160 && t < end; i++) { const p = add(o, d, t), L = len(p), g = L - R - this.env.ground(scale(p, 1 / L)); if (g < Math.max(.02, t * 2e-5)) { if (g > -.5) return p; let a = prev, b = t; for (let k = 0; k < 24; k++) { const m = (a + b) / 2, q = add(o, d, m), l = len(q); if (l - R - this.env.ground(scale(q, 1 / l)) > 0) a = m; else b = m; } return add(o, d, b); } prev = t; t += Math.max(g * .55, t * 4e-4, .3); }
    return undefined;
  }
  /** 当地坐标下的朝向和倾角（倾角 0 俯视、90° 平视、>90° 仰视） */
  angles(): { heading: number; tilt: number } { const u = norm(this.pos), [e, n] = eastNorth(u), t = Math.acos(Math.max(-1, Math.min(1, -dot(this.F, u)))), f = add(scale(this.F, Math.sin(t)), this.Up, Math.cos(t)); return { heading: Math.atan2(dot(f, e), dot(f, n)), tilt: t }; }
  orient(heading: number, tilt: number, u = norm(this.pos)) { const [e, n] = eastNorth(u), f: V3 = [0, 1, 2].map(i => n[i] * Math.cos(heading) + e[i] * Math.sin(heading)) as V3, c = Math.cos(tilt), s = Math.sin(tilt); this.F = norm([0, 1, 2].map(i => f[i] * s - u[i] * c) as V3); this.Up = norm([0, 1, 2].map(i => f[i] * c + u[i] * s) as V3); }
  /** 去掉横滚，朝向和倾角不变 */
  level() { const a = this.angles(); this.orient(a.heading, a.tilt); }
  set(v: View) { const f = this.orient; f.call(this, v.heading, v.tilt, v.dir); this.pos = add(scale(v.dir, R + v.h), this.F, -v.dist); this.level(); }
  /** 当前视角换算成以屏幕中心地面点为目标的描述；中心是天空时取前方一段距离 */
  view(target?: V3): View { let p = target ?? this.cast(this.F); if (!p) p = add(this.pos, this.F, Math.max(20, Math.min(this.agl * 4, 2e7))); const L = len(p), dir = scale(p, 1 / L), d = sub(this.pos, p), dist = len(d), u = dir, [e, n] = eastNorth(u), t = Math.acos(Math.max(-1, Math.min(1, -dot(this.F, u)))), f = add(scale(this.F, Math.sin(t)), this.Up, Math.cos(t)); return { dir, h: L - R, dist, heading: Math.atan2(dot(f, e), dot(f, n)), tilt: t }; }
  private turn(k: V3, t: number) { this.pos = rotate(this.pos, k, t); this.F = rotate(this.F, k, t); this.Up = rotate(this.Up, k, t); }
  /** 绕地心转动，让世界点 g 出现在光标 (x, y) 下。中低纬度保持朝北不变，靠近极点改用平行移动。 */
  hold(g: V3, x: number, y: number, keepNorth = true): boolean {
    const r = len(g), gd = scale(g, 1 / r), H = this.angles().heading; let ok = false;
    for (let i = 0; i < 4; i++) {
      const d = this.ray(x, y), below = len(this.pos) < r, t = raySphere(this.pos, d, r, below); if (t === undefined) return ok; const p = norm(add(this.pos, d, t)); if (!below && -dot(p, d) < .02) return ok; // 掠射角太小就不再跟手，避免一下甩出很远
      const a = arc(p, gd); if (!a) return true; if (a.t > .6) a.t = .6; this.turn(a.k, a.t); ok = true; if (!keepNorth || Math.abs(this.pos[1]) / len(this.pos) > .94) { this.level(); if (a.t < 1e-9) break; continue; } this.orient(H, this.angles().tilt); if (a.t < 1e-9) break;
    } return ok;
  }
  /** 朝世界点 g 缩放，k<1 靠近。g 始终留在光标 (x, y) 下。 */
  zoom(k: number, g: V3 | undefined, x: number, y: number) {
    if (!g) { const s = Math.max(2, Math.min(this.agl, 1e8)) * (1 - k); this.pos = add(this.pos, this.ray(x, y), s); return; }
    const v = sub(this.pos, g), d = len(v); if (d < 5e4) { const m = Math.max(k < 1 ? 1.2 / d : 0, k); if (k < 1 && m >= 1) return; this.pos = add(g, v, m); this.level(); return; }
    // 远处：以屏幕中心为准改变距离，再转动地球把 g 送回光标下；拉远时逐渐放平成俯视，地球不会跑出画面
    const c = this.cast(this.F); if (!c) { this.pos = add(g, v, k); this.level(); } else { const w = this.view(c); w.dist = Math.min(FAR, w.dist * k); if (k > 1) { const m = 1.35 * (1 - Math.min(1, Math.max(0, Math.log(w.dist / 3e5) / Math.log(40)))) + .02; if (w.tilt > m) w.tilt += (m - w.tilt) * Math.min(1, Math.log(k) * 2.2); } this.set(w); }
    if (len(this.pos) < 4e7) this.hold(g, x, y);
  }
  /** 围绕世界点 g 转动；g 为空时原地转头。抬到贴地后继续抬就变成仰视。 */
  orbit(dh: number, dt: number, g?: V3) {
    if (g) { const u = norm(g), o = sub(this.pos, g), q = rotate(o, u, dh); this.pos = add(g, q); this.F = rotate(this.F, u, dh); this.Up = rotate(this.Up, u, dh); } else { const a = this.angles(); this.orient(a.heading - dh, a.tilt); }
    this.level(); if (!dt) return; const a = this.angles(), t = Math.max(0, Math.min(3.05, a.tilt + dt)), s = t - a.tilt; if (Math.abs(s) < 1e-9) return;
    if (g && len(sub(this.pos, g)) > 2) { const X = this.right, p = add(g, rotate(sub(this.pos, g), X, s)), L = len(p); if (this.under || this.env.pit?.(p) || L - R - this.env.ground(scale(p, 1 / L)) > EYE * 1.5) { this.pos = p; this.F = rotate(this.F, X, s); this.Up = rotate(this.Up, X, s); this.level(); return; } }
    this.orient(a.heading, t);
  }
  /** 沿当地水平方向平移（米） */
  slide(right: number, fwd: number) { const u = norm(this.pos), H = this.angles(), [e, n] = eastNorth(u), c = Math.cos(H.heading), s = Math.sin(H.heading), v: V3 = [0, 1, 2].map(i => (n[i] * c + e[i] * s) * fwd + (e[i] * c - n[i] * s) * right) as V3, L = len(this.pos), q = norm(add(this.pos, v)); const a = arc(u, q); this.pos = scale(q, L); if (Math.abs(q[1]) < .94) this.orient(H.heading, H.tilt); else if (a) { this.F = rotate(this.F, a.k, a.t); this.Up = rotate(this.Up, a.k, a.t); this.level(); } }
  /** 碰撞：不穿地；在剖面坑里以坑的六个面为界 */
  collide() {
    let L = len(this.pos); if (!Number.isFinite(L)) { this.set({ dir: [0, 0, 1], h: 0, dist: 1.6e7, heading: 0, tilt: 0 }); L = len(this.pos); } if (L > FAR) { this.pos = scale(this.pos, FAR / L); L = FAR; }
    const d = scale(this.pos, 1 / L), g = L < R + 12000 ? this.env.ground(d) : 0; this.agl = L - R - g; const pit = this.env.pit?.(this.pos); if (pit) { this.pos = pit; this.agl = len(pit) - R - g; return; }
    if (this.under) { if (this.agl > EYE + 1) this.under = false; return; } if (this.agl < EYE) { this.pos = scale(d, R + g + EYE); this.agl = EYE; }
  }
  write(c: CameraState) { for (let i = 0; i < 3; i++) { c.pos[i] = this.pos[i]; c.forward[i] = this.F[i]; c.up[i] = this.Up[i]; } c.fovY = this.fovY; c.viewW = this.w; c.viewH = this.h; c.alt = len(this.pos) - R; c.agl = this.agl; }
}

interface Flight { t: number; T: number; a: View; b: View; far: number; w: number; ok: () => void }
export class Controls {
  private flight?: Flight; private lastMove = -1e9; private ptr = new Map<number, { x: number; y: number }>(); private mode: '' | 'pan' | 'orbit' | 'look' | 'touch' = ''; private g?: V3; private z = 0; private za: [number, number] = [0, 0]; private zg?: V3; private zt = -1e9; private keys = new Set<string>();
  private vel: { k: V3; w: number } | undefined; private hist: { t: number; k: V3; a: number }[] = []; private spin: [number, number] = [0, 0]; private pinch?: { d: number; a: number; x: number; y: number }; private last: [number, number] = [0, 0];
  /** 光标下的世界坐标：引擎给出深度图里的命中点（含建筑），没有时退回地面求交 */ hit: (x: number, y: number) => V3 | undefined; enabled = true; onDouble?: (x: number, y: number) => void;
  constructor(readonly rig: Rig, private el: HTMLElement) { this.hit = (x, y) => rig.cast(rig.ray(x, y)); this.bind(); }
  get busy() { return !!this.flight; }
  stop() { const f = this.flight; this.flight = undefined; this.vel = undefined; this.spin = [0, 0]; this.z = 0; this.lastMove = performance.now(); f?.ok(); }
  /** 飞行：对数距离插值，路程远时先抬高再落下；随时可被打断 */
  fly(b: View, T?: number): Promise<void> {
    this.stop(); const a = this.rig.view(), w = Math.acos(Math.max(-1, Math.min(1, dot(a.dir, b.dir)))); a.heading = b.heading + wrapPi(a.heading - b.heading); const far = Math.max(0, Math.log(Math.max(1e-9, w) * R * .9 / Math.max(a.dist, b.dist, 1)));
    return new Promise(ok => { this.flight = { t: 0, T: T ?? 1 + Math.min(5, Math.abs(Math.log(b.dist / a.dist)) * .26 + far * .55 + Math.min(1, w * 2)), a, b, far, w, ok }; });
  }
  private at(e: { clientX: number; clientY: number }): [number, number] { const r = this.el.getBoundingClientRect(); return [(e.clientX - r.left) * this.rig.w / (r.width || 1), (e.clientY - r.top) * this.rig.h / (r.height || 1)]; }
  private bind() {
    const { el, rig } = this, on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => el.addEventListener(k, f as EventListener, o);
    on('pointerdown', e => { if (!this.enabled) return; const p = this.at(e); this.stop(); el.focus({ preventScroll: true }); try { el.setPointerCapture(e.pointerId); } catch { /* 合成事件没有真实指针 */ } this.ptr.set(e.pointerId, { x: p[0], y: p[1] }); this.last = p; this.hist = [];
      if (this.ptr.size === 2) { this.mode = 'touch'; this.pinch = undefined; return; } this.g = this.hit(...p); this.mode = e.button === 2 || e.button === 1 || e.ctrlKey || e.shiftKey ? 'orbit' : this.g ? 'pan' : 'look'; if (this.mode === 'orbit') { const g = this.g; if (!g || len(sub(g, rig.pos)) > 40 * Math.max(50, rig.agl)) this.g = rig.cast(rig.F); } });
    on('pointermove', e => { const q = this.ptr.get(e.pointerId); if (!q) return; const p = this.at(e), dx = p[0] - q.x, dy = p[1] - q.y; q.x = p[0]; q.y = p[1]; if (!dx && !dy) return; this.lastMove = performance.now(); const s = 2.4 / rig.h;
      if (this.mode === 'pan' && this.g) { const u0 = norm(rig.pos); const ok = rig.hold(this.g, p[0], p[1]); if (!ok) { const m = Math.max(3, rig.agl) * 2 / rig.h; rig.slide(-dx * m, dy * m); } const a = arc(u0, norm(rig.pos)); if (a) { this.hist.push({ t: performance.now(), k: a.k, a: a.t }); if (this.hist.length > 12) this.hist.shift(); } }
      else if (this.mode === 'orbit') { rig.orbit(-dx * s, -dy * s, this.g); this.spin = [-dx * s, -dy * s]; } else if (this.mode === 'look') rig.orbit(dx * s * .6, dy * s * .6); else if (this.mode === 'touch') this.twoFinger(); });
    const up = (e: PointerEvent) => { if (!this.ptr.delete(e.pointerId)) return; const now = performance.now(); if (this.mode === 'pan') { const h = this.hist.filter(x => now - x.t < 90); if (h.length > 1) { const T = Math.max(.016, (now - h[0].t) / 1000); let v: V3 = [0, 0, 0]; for (const x of h) v = add(v, x.k, x.a); const l = len(v); if (l > 1e-12) this.vel = { k: scale(v, 1 / l), w: l / T }; } } if (this.mode !== 'orbit' || now - this.lastMove > 60) this.spin = [0, 0]; this.mode = this.ptr.size === 1 ? 'pan' : ''; if (this.ptr.size === 1) { const q = [...this.ptr.values()][0]; this.g = this.hit(q.x, q.y); this.hist = []; } };
    on('pointerup', up); on('pointercancel', up); on('contextmenu', e => e.preventDefault());
    on('wheel', e => { if (!this.enabled) return; e.preventDefault(); const now = performance.now(), p = this.at(e); if (this.flight || this.vel) this.stop(); const moved = Math.hypot(p[0] - this.za[0], p[1] - this.za[1]) > 4; if (!this.zg || moved || now - this.zt > 400) { this.za = p; this.zg = this.hit(...p); } this.zt = now; this.z = Math.max(-3.2, Math.min(3.2, this.z + Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1))) * .0023)); }, { passive: false });
    on('dblclick', e => { const p = this.at(e); if (this.onDouble) return this.onDouble(...p); this.approach(...p, e.shiftKey ? 2.8 : .36); });
    window.addEventListener('keydown', e => { const t = e.target as HTMLElement | null; if (!this.enabled || e.altKey || e.metaKey || t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return; const k = e.code; if (!KEYS.has(k) || e.ctrlKey) return; if (k.startsWith('Arrow') || k.startsWith('Page')) e.preventDefault(); if (!this.keys.has(k)) this.stop(); this.keys.add(k);
      if (k === 'KeyN' || k === 'KeyU') { const v = rig.view(); v.heading = 0; if (k === 'KeyU') v.tilt = 0; void this.fly(v, .7); } });
    window.addEventListener('keyup', e => this.keys.delete(e.code)); window.addEventListener('blur', () => { this.keys.clear(); this.ptr.clear(); this.mode = ''; });
  }
  /** 飞近光标下的点 */
  approach(x: number, y: number, k: number) { const g = this.hit(x, y); if (!g) return; const v = this.rig.view(g), c = this.rig.view(); void this.fly({ dir: v.dir, h: v.h, dist: Math.max(4, v.dist * k), heading: c.heading, tilt: Math.min(c.tilt, 1.45) }, .9); }
  private twoFinger() {
    const [a, b] = [...this.ptr.values()]; if (!a || !b) return; const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, d = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), t = Math.atan2(b.y - a.y, b.x - a.x), q = this.pinch, rig = this.rig; if (!q) { this.g = this.hit(x, y) ?? rig.cast(rig.F); this.pinch = { d, a: t, x, y }; return; }
    const dy = y - q.y, dt = wrapPi(t - q.a), k = q.d / d; if (this.g) { if (Math.abs(k - 1) > 1e-4) rig.zoom(k, this.g, x, y); if (Math.abs(dy) > 2 && Math.abs(d - q.d) < 3 && Math.abs(dt) < .02) rig.orbit(0, -dy * 2.4 / rig.h, this.g); else if (Math.abs(dt) > .001) rig.orbit(dt, 0, this.g); } this.pinch = { d, a: t, x, y };
  }
  step(dt: number, now: number): boolean {
    const rig = this.rig; let moved = false;
    if (this.flight) { const f = this.flight; f.t += dt / f.T; const k = Math.min(1, f.t), s = k * k * k * (k * (k * 6 - 15) + 10), a = f.a, b = f.b, v: View = { dir: b.dir, h: a.h + (b.h - a.h) * s, dist: Math.exp(Math.log(a.dist) * (1 - s) + Math.log(b.dist) * s + f.far * 4 * s * (1 - s)), heading: a.heading + (b.heading - a.heading) * s, tilt: a.tilt + (b.tilt - a.tilt) * s };
      if (f.w > 1e-9) { const q = arc(a.dir, b.dir); if (q) v.dir = norm(rotate(a.dir, q.k, q.t * s)); } if (f.far > 0) v.tilt *= 1 - .75 * Math.min(1, f.far * .5) * 4 * s * (1 - s); if (b.h < this.rig.env.ground(b.dir) - 2) rig.under = true; rig.set(v); moved = true; if (k >= 1) { this.flight = undefined; f.ok(); } }
    else {
      if (Math.abs(this.z) > 1e-4) { const q = this.z * (1 - Math.exp(-dt * 9)); this.z -= q; rig.zoom(Math.exp(q), this.zg, ...this.za); moved = true; }
      if (this.vel && !this.mode) { const v = this.vel; const H = rig.angles(), n = rotate(rig.pos, v.k, v.w * dt), a = arc(norm(rig.pos), norm(n)); rig.pos = n; if (Math.abs(n[1]) / len(n) < .94) rig.orient(H.heading, H.tilt); else if (a) { rig.F = rotate(rig.F, a.k, a.t); rig.Up = rotate(rig.Up, a.k, a.t); rig.level(); } v.w *= Math.exp(-dt * 3.6); if (v.w * Math.max(20, rig.agl) < Math.max(20, rig.agl) * 2e-4 * Math.max(20, rig.agl) / R || v.w < 1e-10) this.vel = undefined; moved = true; }
      if (!this.mode && Math.abs(this.spin[0]) + Math.abs(this.spin[1]) > 1e-5) { rig.orbit(this.spin[0], this.spin[1], this.g); const k = Math.exp(-dt * 8); this.spin = [this.spin[0] * k, this.spin[1] * k]; moved = true; }
      if (this.keys.size) { const K = this.keys, f = K.has('ShiftLeft') || K.has('ShiftRight') ? 3 : 1, a = (p: string, q: string, r: string, s: string) => (K.has(p) || K.has(q) ? 1 : 0) - (K.has(r) || K.has(s) ? 1 : 0), x = a('ArrowRight', 'KeyD', 'ArrowLeft', 'KeyA'), y = a('ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'), sp = Math.min(3e6, Math.max(6, Math.abs(rig.agl) * 1.1)) * f * dt; if (x || y) rig.slide(x * sp, y * sp);
        const z = a('Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract') + a('PageUp', 'PageUp', 'PageDown', 'PageDown'); if (z) { const c = rig.cast(rig.F); rig.zoom(Math.exp(-z * dt * 1.6 * f), c, rig.w / 2, rig.h / 2); } const r = a('KeyE', 'KeyE', 'KeyQ', 'KeyQ'), t = a('KeyR', 'KeyR', 'KeyF', 'KeyF'); if (r || t) rig.orbit(r * dt * 1.1, t * dt * .8, rig.cast(rig.F)); if (x || y || z || r || t) moved = true; }
    }
    rig.collide(); if (moved) this.lastMove = now; return now - this.lastMove < 180;
  }
}
const KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyN', 'KeyU', 'PageUp', 'PageDown', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'ShiftLeft', 'ShiftRight']);
