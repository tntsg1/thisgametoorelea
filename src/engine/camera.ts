// 镜头。Rig 只管数学（可单独测试），Controls 把鼠标、键盘、触屏接到 Rig 上。
// 状态是世界坐标的位置加朝向，没有横滚；所有操作都围绕一个抓住的地面点进行，所以光标下的东西不会滑走。
import type { Body, CameraState } from '../../contracts/world.ts';
import { D2R, dirToLL, llToDir, R, type V3 } from '../shared/geo.ts';
import { add, arc, cross, dot, eastNorth, len, norm, raySphere, rotate, scale, sub } from '../shared/vec.ts';

/** 以地面目标描述的视角：方向、海拔、距离、朝向、倾角（0 为俯视，弧度） */
export interface View { dir: V3; h: number; dist: number; heading: number; tilt: number }
export interface RigEnv {
  /** 该方向的地面或水面海拔 */ ground(d: V3): number;
  /** 允许进入地下时返回修正后的位置；不允许则返回 undefined，由地面碰撞处理 */ pit?(p: V3): V3 | undefined; /** 这里的海面能不能穿过去 */ sea?(d: V3): boolean;
}
const EYE = 1.7, FAR = 1e13, /** 镜头不停在海面上下这么多米以内：近裁面会把海面切开，一半水上一半水下 */ SKIN = .3;
const wrapPi = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 拉到很远以后，抓住的地面点最多偏离地球圆面中心多少（0 正中，1 边缘） */
const SPOT = .42;
/** 拉远时倾角保留多少：两百公里以下全部保留，两万公里以上归零。只由高度决定，所以快滚慢滚走的是同一条路线 */
const keepTilt = (alt: number) => 1 - ramp(Math.log(Math.max(alt, 1)), Math.log(2e5), Math.log(2e7));

/** 飞行目标的海拔。目标落在竖井、深渊里时改用井口的高度，不然镜头会钻进井壁；井口离得比视距近、又明显高出井底才算井，山谷不算 */
export function aimH(ground: (d: V3) => number, d: V3, dist: number): number {
  const h = ground(d), r = Math.min(dist * .3, 350), [e, n] = eastNorth(d), top: number[] = [];
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = ground(norm(add(add(scale(d, R), e, Math.cos(a) * r), n, Math.sin(a) * r))); if (q - h > 250 && q - h > dist * .12) top.push(q); }
  return top.length < 4 ? h : top.sort((a, b) => a - b)[0];
}

export class Rig {
  pos: V3 = [0, 0, R * 3.5]; F: V3 = [0, 0, -1]; Up: V3 = [0, 1, 0]; fovY = 50 * D2R; w = 1; h = 1; agl = 1e7;
  /** 地下模式：由 flyTo 的负高度打开，回到地面以上自动关闭 */ under = false; private heading = 0; /** 上一次的海拔，看镜头是往下还是往上穿过海面 */ private was = 1e9;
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
  view(target?: V3): View { let p = target ?? this.cast(this.F); if (!p || !target && len(sub(p, this.pos)) < 1) /* 镜头在剖面坑里、低于地面时，求交会得到镜头自己，距离为 0，飞行时取对数就成了无效值 */ p = add(this.pos, this.F, Math.max(20, Math.min(this.agl * 4, 2e7))); const L = len(p), dir = scale(p, 1 / L), d = sub(this.pos, p), dist = len(d), u = dir, [e, n] = eastNorth(u), t = Math.acos(Math.max(-1, Math.min(1, -dot(this.F, u)))), f = add(scale(this.F, Math.sin(t)), this.Up, Math.cos(t)); return { dir, h: L - R, dist, heading: Math.atan2(dot(f, e), dot(f, n)), tilt: t }; }
  private turn(k: V3, t: number) { this.pos = rotate(this.pos, k, t); this.F = rotate(this.F, k, t); this.Up = rotate(this.Up, k, t); }
  /** 相机坐标里的一个方向（右、上、前）换算成：与正下方的夹角 gam，相对正前方的方位 az。只和倾角有关。 */
  private aim(a: number, b: number, c: number, tilt: number): { gam: number; az: number } { const s = Math.sin(tilt), k = Math.cos(tilt), f = b * k + c * s, u = b * s - c * k; return { gam: Math.atan2(Math.hypot(a, f), -u), az: Math.atan2(a, f) }; }
  /**
   * 直接解出镜头位置：离地心 L、朝向 H、倾角 t，并且地面点 g 正好落在“夹角 gam、方位 az”的视线上。
   * 一次算准，不靠逐步逼近，所以连续缩放和拖动时不会来回跳。靠近两极没法保持朝向，改为平行移动。
   */
  private place(g: V3, L: number, H: number, t: number, gam: number, az: number) {
    const r = len(g), gd = scale(g, 1 / r), psi = Math.asin(Math.min(1, L * Math.sin(gam) / r)) - gam, be = H + az, A = Math.cos(psi), B = Math.sin(psi) * Math.cos(be), C = Math.hypot(A, B), q = gd[1] / C, u0 = norm(this.pos), la0 = Math.asin(clamp(u0[1], -1, 1));
    if (Math.abs(q) < .9995) { const w = Math.asin(q), e = Math.atan2(B, A), l1 = w - e, l2 = Math.PI - w - e, la = Math.abs(wrapPi(l1 - la0)) <= Math.abs(wrapPi(l2 - la0)) ? wrapPi(l1) : wrapPi(l2);
      if (Math.abs(la) < 1.4) { const lo = dirToLL(gd).lon * D2R - Math.atan2(Math.sin(be) * Math.sin(psi) * Math.cos(la), Math.cos(psi) - Math.sin(la) * gd[1]), u = llToDir(lo / D2R, la / D2R); this.pos = scale(u, L); this.orient(H, t, u); return; } }
    this.pos = scale(u0, L); this.orient(H, t, u0); const [e, n] = eastNorth(u0), k = Math.sin(psi), p: V3 = [0, 1, 2].map(i => u0[i] * Math.cos(psi) + (n[i] * Math.cos(be) + e[i] * Math.sin(be)) * k) as V3, a = arc(norm(p), gd); if (a) { this.turn(a.k, a.t); this.level(); }
  }
  /** 拖动用的视线。靠近地平线或地球边缘时，光标动一点地面就要动很远，所以那里逐渐放慢，光标移出地球也照样平稳。 */
  private grip(x: number, y: number, r: number) {
    const L = len(this.pos), a = this.angles(), k = Math.tan(this.fovY / 2), q = this.aim((x / this.w * 2 - 1) * k * this.w / this.h, (1 - y / this.h * 2) * k, 1, a.tilt), t0 = (80 - 32 * ramp(Math.log(Math.max(1, L - R)), Math.log(3e5), Math.log(8e6))) * D2R, t1 = t0 + (Math.PI / 2 - t0) * .6, m = Math.min(1, r / L), g0 = Math.asin(m * Math.sin(t0)), g1 = Math.asin(m * Math.sin(t1)), slip = q.gam > g0;
    return { ...a, L, az: q.az, gam: slip ? g0 + (g1 - g0) * (1 - Math.exp(-(q.gam - g0) / (g1 - g0))) : q.gam, slip };
  }
  /** 按下鼠标时抓住的地面点。hit 是光标下的真实位置；光标在地平线附近或地球外面时改抓边缘以内的点。低空对着天空时返回空。 */
  grab(x: number, y: number, hit?: V3): V3 | undefined {
    const L = len(this.pos), r = R + Math.min(L - R - 1, L < R + 12000 ? this.env.ground(scale(this.pos, 1 / L)) : 0), q = this.grip(x, y, r); if (!q.slip) return hit; if (!hit && this.agl < 3e4) return undefined; if (L <= r) return hit;
    const u = scale(this.pos, 1 / L), [e, n] = eastNorth(u), be = q.heading + q.az, psi = Math.asin(Math.min(1, L * Math.sin(q.gam) / r)) - q.gam; return scale([0, 1, 2].map(i => u[i] * Math.cos(psi) + (n[i] * Math.cos(be) + e[i] * Math.sin(be)) * Math.sin(psi)) as V3, r);
  }
  /** 拖动：让抓住的点 g 跟着光标 (x, y)。dx、dy 是这次移动的像素，只在抓住的点比镜头高时使用。 */
  drag(g: V3, x: number, y: number, dx = 0, dy = 0) {
    const r = len(g), L = len(this.pos); if (L <= r + .5) { const m = Math.max(2, len(sub(g, this.pos))) * 2 * Math.tan(this.fovY / 2) / this.h; this.slide(-dx * m, dy * m); return; } const q = this.grip(x, y, r); this.place(g, L, q.heading, q.tilt, q.gam, q.az);
  }
  private zg?: V3; private s0 = 0; private w0 = 0;
  /**
   * 朝世界点 g 缩放，k<1 靠近。靠近时 g 在屏幕上的位置始终不变。
   * 拉远时地球在屏幕上越来越小，光标那里迟早放不下 g，这时让 g 平稳地留在球面偏中间的位置，不再硬转地球去凑光标。
   */
  zoom(k: number, g: V3 | undefined, x = this.w / 2, y = this.h / 2) {
    const L = len(this.pos), alt = Math.max(1, L - R);
    if (!g) { // 光标在天空上：低空朝那个方向前进；高空只改变高度，不会飞离地球
      if (this.agl < 2e4 && k < 1) { this.pos = add(this.pos, this.ray(x, y), Math.max(2, this.agl) * (1 - k)); return; } const a = this.angles(), l = Math.min(FAR, L + Math.max(2, Math.min(this.agl, alt)) * (k - 1)); this.pos = scale(this.pos, l / L); this.orient(a.heading, this.ease(a.tilt, k, L, l)); return; }
    const v = sub(this.pos, g), d = len(v), r = len(g); if (d < 2e4 || L <= r + 1) { const m = Math.max(k < 1 ? 1.2 / d : 0, k); if (k < 1 && m >= 1) return; this.pos = add(g, v, m); this.level(); return; }
    const a = this.angles(), X = this.right, c = [-dot(v, X) / d, -dot(v, this.Up) / d, -dot(v, this.F) / d], q0 = this.aim(c[0], c[1], c[2], a.tilt), D = Math.min(FAR, d * k), sg = Math.sin(q0.gam), l = D * Math.cos(q0.gam) + Math.sqrt(Math.max(0, r * r - D * D * sg * sg)), hi = (z: number) => ramp(Math.log(Math.max(1, z)), Math.log(1.5e5), Math.log(1e7)), t = this.ease(a.tilt, k, L, l), q = this.aim(c[0], c[1], c[2], t);
    if (k > 1) { // sin 值 s：0 在球面正中，1 在边缘
      const s = Math.min(1, L * sg / r); if (this.zg !== g) { this.zg = g; this.s0 = s; this.w0 = hi(alt); } const S = this.s0 > SPOT ? this.s0 + (SPOT - this.s0) * (this.w0 < .999 ? clamp((hi(l - R) - this.w0) / (1 - this.w0), 0, 1) : 0) : SPOT, knee = Math.max(this.s0, SPOT * .5), n = l * Math.sin(q.gam) / r, e = n <= s ? n : Math.min(Math.max(S, s), s < knee || S <= knee ? n : s + (n - s) * clamp((S - s) / (S - knee), 0, 1)); q.gam = Math.asin(clamp(e * r / l, 0, 1));
    }
    this.place(g, l, a.heading, t, q.gam, q.az);
  }
  /** 拉远时逐渐放平成俯视。L 到 l 是离地心距离的变化：倾角至少按比例减小，否则越远屏幕中心越会滑向地球边缘 */
  private ease(tilt: number, k: number, L: number, l: number) { if (k <= 1) return tilt; const a = keepTilt(L - R), t = a > 1e-4 ? tilt * Math.min(1, keepTilt(l - R) / a) : tilt; return tilt < 1.5 ? Math.min(t, Math.asin(Math.min(1, Math.sin(tilt) * L / l))) : t; }
  /** 围绕世界点 g 转动；g 为空时原地转头。抬到贴地后继续抬就变成仰视。 */
  orbit(dh: number, dt: number, g?: V3) {
    if (g) { const u = norm(g), o = sub(this.pos, g), q = rotate(o, u, dh); this.pos = add(g, q); this.F = rotate(this.F, u, dh); this.Up = rotate(this.Up, u, dh); } else { const a = this.angles(); this.orient(a.heading - dh, a.tilt); }
    this.level(); if (!dt) return; const a = this.angles(), top = Math.max(a.tilt, 3.05 - 2.15 * ramp(Math.log(Math.max(1, len(this.pos) - R)), Math.log(2e5), Math.log(1e7))), t = Math.max(0, Math.min(top, a.tilt + dt)), s = t - a.tilt; if (Math.abs(s) < 1e-9) return;
    if (g && len(sub(this.pos, g)) > 2) { const X = this.right, p = add(g, rotate(sub(this.pos, g), X, s)), L = len(p); if (this.under || this.env.pit?.(p) || L - R - this.env.ground(scale(p, 1 / L)) > EYE * 1.5) { this.pos = p; this.F = rotate(this.F, X, s); this.Up = rotate(this.Up, X, s); this.level(); return; } }
    this.orient(a.heading, t);
  }
  /** 绕着天上的一点转：没有地面限制，可以从正下方转到正上方 */
  swing(dh: number, dt: number, c: V3) {
    const u = norm(c); let o = sub(this.pos, c); const turn = (k: V3, t: number) => { o = rotate(o, k, t); this.F = rotate(this.F, k, t); this.Up = rotate(this.Up, k, t); }; if (dh) turn(u, dh);
    if (dt) { const a = Math.acos(clamp(-dot(this.F, u), -1, 1)); turn(this.right, clamp(a + dt, .03, Math.PI - .03) - a); } this.pos = add(c, o);
  }
  /** 朝天上的一点靠近或离开。靠近时顺便把它慢慢转到画面中间 */
  near(k: number, c: V3, min: number) {
    const o = sub(this.pos, c), d = len(o), n = Math.max(min, d * k); this.pos = add(c, o, n / d); if (k >= 1) return; const a = arc(this.F, scale(o, -1 / d)); if (a) { const t = a.t * Math.min(1, (1 - k) * 1.6); this.F = norm(rotate(this.F, a.k, t)); this.Up = rotate(this.Up, a.k, t); this.upright(c); }
  }
  /** 去掉相对 c 处竖直方向的横滚 */
  private upright(c: V3) { const X = cross(this.F, norm(c)), l = len(X); if (l > .02) this.Up = norm(cross(scale(X, 1 / l), this.F)); }
  /** 物体从 a 移到 b：镜头和它的相对位置、相对朝向都不变 */
  carry(a: V3, b: V3) {
    const p = norm(a), q = norm(b), [e, n] = eastNorth(p), [f, m] = eastNorth(q), to = (v: V3): V3 => { const x = dot(v, e), y = dot(v, n), z = dot(v, p); return [0, 1, 2].map(i => f[i] * x + m[i] * y + q[i] * z) as V3; }; this.pos = add(b, to(sub(this.pos, a))); this.F = norm(to(this.F)); this.Up = norm(to(this.Up));
  }
  /** 沿当地水平方向平移（米） */
  slide(right: number, fwd: number) { const u = norm(this.pos), H = this.angles(), [e, n] = eastNorth(u), c = Math.cos(H.heading), s = Math.sin(H.heading), v: V3 = [0, 1, 2].map(i => (n[i] * c + e[i] * s) * fwd + (e[i] * c - n[i] * s) * right) as V3, L = len(this.pos), q = norm(add(this.pos, v)); const a = arc(u, q); this.pos = scale(q, L); if (Math.abs(q[1]) < .94) this.orient(H.heading, H.tilt); else if (a) { this.F = rotate(this.F, a.k, a.t); this.Up = rotate(this.Up, a.k, a.t); this.level(); } }
  /** 碰撞：不穿地；在剖面坑里以坑的六个面为界 */
  collide() {
    let L = len(this.pos); if (!Number.isFinite(L)) { this.set({ dir: [0, 0, 1], h: 0, dist: 1.6e7, heading: 0, tilt: 0 }); L = len(this.pos); } if (L > FAR) { this.pos = scale(this.pos, FAR / L); L = FAR; }
    const d = scale(this.pos, 1 / L), z = L - R; if (Math.abs(z) < SKIN && this.env.sea?.(d)) { L = R + (z < this.was || z === this.was && z < 0 ? -SKIN : SKIN); this.pos = scale(d, L); } this.was = L - R; const g = L < R + 6e4 ? this.env.ground(d) * (1 - ramp(L - R, 12000, 6e4)) : 0; this.agl = L - R - g; const pit = this.env.pit?.(this.pos); if (pit) { this.pos = pit; this.agl = len(pit) - R - g; return; }
    if (this.under) { if (this.agl > EYE + 1) this.under = false; return; } if (this.agl < EYE) { this.pos = scale(d, R + g + EYE); this.agl = EYE; }
  }
  write(c: CameraState) { for (let i = 0; i < 3; i++) { c.pos[i] = this.pos[i]; c.forward[i] = this.F[i]; c.up[i] = this.Up[i]; } c.fovY = this.fovY; c.viewW = this.w; c.viewH = this.h; c.alt = len(this.pos) - R; c.agl = this.agl; }
}

interface Flight { t: number; T: number; a: View; b: View; far: number; w: number; ok: () => void; body?: Body }
/** 离开物体多少倍半径就回到地球上的操作方式 */ const LEAVE = 60;
export class Controls {
  private flight?: Flight; private lastMove = -1e9; private ptr = new Map<number, { x: number; y: number }>(); private mode: '' | 'pan' | 'orbit' | 'look' | 'touch' = ''; private g?: V3; private z = 0; /** 缩放速度，和剩余量 z 一起构成临界阻尼，滚轮一格一格也不会一顿一顿 */ private zv = 0; private za: [number, number] = [0, 0]; private zg?: V3; private zt = -1e9; private keys = new Set<string>();
  private vel: { k: V3; w: number } | undefined; private hist: { t: number; k: V3; a: number }[] = []; /** 旋转惯性，弧度每秒 */ private spin: [number, number] = [0, 0]; private turns: { t: number; h: number; v: number }[] = []; private pinch?: { d: number; a: number; x: number; y: number }; private last: [number, number] = [0, 0];
  /** 光标下的世界坐标：引擎给出深度图里的命中点（含建筑），没有时退回地面求交 */ hit: (x: number, y: number) => V3 | undefined; /** 深度图刚读回来的准确命中点（含建筑），没有就返回空 */ exact?: (x: number, y: number) => V3 | undefined; enabled = true; onDouble?: (x: number, y: number) => void;
  /** 天上的物体，和镜头正绕着的那一个。max 是离多远就放手 */ readonly bodies = new Set<Body>(); private hub?: { b: Body; c: V3; max: number; lead: boolean };
  /** 正绕着哪一个天上的物体 */ get around(): string | undefined { return this.hub?.b.id; }
  private hold(b: Body) { const c = b.at(), d = len(sub(this.rig.pos, c)); this.hub = { b, c: [...c], max: Math.max(b.radius * LEAVE, d * 1.02), lead: false }; this.vel = undefined; }
  /** 光标指着的天上物体：很远时只有几个像素，放宽到十四像素；被地球挡住的不算 */
  private aimed(x: number, y: number): Body | undefined { const { rig } = this, r = rig.ray(x, y), px = 2 * Math.tan(rig.fovY / 2) / rig.h; let best: Body | undefined, bd = 1e30; for (const b of this.bodies) { if (b.on && !b.on()) continue; const o = sub(b.at(), rig.pos), d = len(o), a = Math.acos(clamp(dot(o, r) / d, -1, 1)); if (d > bd || a > Math.max(b.radius / d * 1.2, 14 * px)) continue; const t = raySphere(rig.pos, scale(o, 1 / d), R); if (t !== undefined && t > 0 && t < d) continue; best = b; bd = d; } return best; }
  visit(b: Body, T?: number): Promise<void> { b.pick?.(); const c = b.at(), v = b.view ?? { distance: b.radius * 3, heading: 30, tilt: 82 }, L = len(c); const p = this.fly({ dir: scale(c, 1 / L), h: L - R, dist: v.distance, heading: v.heading * D2R, tilt: v.tilt * D2R }, T); if (this.flight) this.flight.body = b; return p; }
  constructor(readonly rig: Rig, private el: HTMLElement) { this.hit = (x, y) => rig.cast(rig.ray(x, y)); this.bind(); }
  get busy() { return !!this.flight; }
  /** 自动镜头，见 World.film */ drive?: (dt: number) => void; lost?: () => void;
  stop() { if (this.drive) { const l = this.lost; this.drive = this.lost = undefined; this.rig.fovY = 50 * D2R; this.rig.level(); l?.(); } const f = this.flight; this.flight = undefined; this.vel = undefined; this.spin = [0, 0]; this.z = this.zv = 0; this.lastMove = performance.now(); f?.ok(); }
  /** 飞行：对数距离插值，路程远时先抬高再落下；随时可被打断 */
  fly(b: View, T?: number): Promise<void> {
    this.stop(); this.hub = undefined; const a = this.rig.view(), w = Math.acos(Math.max(-1, Math.min(1, dot(a.dir, b.dir)))); a.heading = b.heading + wrapPi(a.heading - b.heading); const far = Math.max(0, Math.log(Math.max(1e-9, w) * R * .9 / Math.max(a.dist, b.dist, 1)));
    return new Promise(ok => { this.flight = { t: 0, T: T ?? 1 + Math.min(5, Math.abs(Math.log(b.dist / a.dist)) * .26 + far * .55 + Math.min(1, w * 2)), a, b, far, w, ok }; });
  }
  private at(e: { clientX: number; clientY: number }): [number, number] { const r = this.el.getBoundingClientRect(); return [(e.clientX - r.left) * this.rig.w / (r.width || 1), (e.clientY - r.top) * this.rig.h / (r.height || 1)]; }
  private bind() {
    const { el, rig } = this, on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => el.addEventListener(k, f as EventListener, o);
    on('pointerdown', e => { if (!this.enabled) return; const p = this.at(e); this.stop(); el.focus({ preventScroll: true }); try { el.setPointerCapture(e.pointerId); } catch { /* 合成事件没有真实指针 */ } this.ptr.set(e.pointerId, { x: p[0], y: p[1] }); this.last = p; this.hist = []; this.turns = [];
      if (this.ptr.size === 2) { this.mode = 'touch'; this.pinch = undefined; return; } if (this.hub) { this.mode = 'orbit'; this.g = undefined; return; } this.g = this.hit(...p); if (!(e.button === 2 || e.button === 1 || e.ctrlKey || e.shiftKey)) this.g = rig.grab(...p, this.g); this.mode = e.button === 2 || e.button === 1 || e.ctrlKey || e.shiftKey ? 'orbit' : this.g ? 'pan' : 'look'; if (this.mode === 'orbit') { const g = this.g; if (!g || len(sub(g, rig.pos)) > 40 * Math.max(50, rig.agl)) this.g = rig.cast(rig.F); } });
    on('pointermove', e => { const q = this.ptr.get(e.pointerId); if (!q) return; const p = this.at(e), dx = p[0] - q.x, dy = p[1] - q.y; q.x = p[0]; q.y = p[1]; if (!dx && !dy) return; const now = this.lastMove = performance.now(), s = TURN;
      if (this.mode === 'pan' && this.g) { const u0 = norm(rig.pos); rig.drag(this.g, p[0], p[1], dx, dy); const a = arc(u0, norm(rig.pos)); if (a) { this.hist.push({ t: performance.now(), k: a.k, a: a.t }); if (this.hist.length > 12) this.hist.shift(); } }
      else if (this.mode === 'orbit') { if (this.hub) rig.swing(-dx * s, -dy * s, this.hub.c); else rig.orbit(-dx * s, -dy * s * .8, this.g); this.turns.push({ t: now, h: -dx * s, v: -dy * s * .8 }); if (this.turns.length > 12) this.turns.shift(); } else if (this.mode === 'look') rig.orbit(dx * s * .6, dy * s * .6); else if (this.mode === 'touch') this.twoFinger(); });
    const up = (e: PointerEvent) => { if (!this.ptr.delete(e.pointerId)) return; const now = performance.now(), last = 80;
      // 惯性按最近 80 毫秒的平均速度算，与帧率无关，并且有上限
      if (this.mode === 'pan') { const h = this.hist.filter(x => now - x.t < last); if (h.length > 1) { const T = Math.max(.03, (now - h[0].t) / 1000); let v: V3 = [0, 0, 0]; for (const x of h) v = add(v, x.k, x.a); const l = len(v), w = Math.min(l / T, .7, 1.6 * Math.max(20, rig.agl) / R); if (l > 1e-12) this.vel = { k: scale(v, 1 / l), w }; } }
      if (this.mode === 'orbit') { const h = this.turns.filter(x => now - x.t < last), T = Math.max(.03, h.length ? (now - h[0].t) / 1000 : 1), f = (k: 'h' | 'v') => clamp(h.reduce((a, x) => a + x[k], 0) / T, -1.1, 1.1); this.spin = h.length > 1 ? [f('h'), f('v')] : [0, 0]; }
      this.mode = this.ptr.size === 1 ? 'pan' : ''; if (this.ptr.size === 1) { const q = [...this.ptr.values()][0]; this.g = rig.grab(q.x, q.y, this.hit(q.x, q.y)); this.hist = []; } };
    on('pointerup', up); on('pointercancel', up); on('contextmenu', e => e.preventDefault());
    // 滚轮在整个窗口上接：底部时间轴、坐标读数这些面板盖在画面上，光标落在它们上面也要能缩放。能滚动的面板和自己处理滚轮的控件除外
    window.addEventListener('wheel', e => { if (!this.enabled || e.defaultPrevented || e.target !== el && scrolls(e.target as Element | null, el)) return; e.preventDefault(); const now = performance.now(), p = this.at(e), dz = clamp(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1), -160, 160) * .0023; if (this.flight || this.vel || this.drive) this.stop(); const moved = Math.hypot(p[0] - this.za[0], p[1] - this.za[1]) > 4;
      if (moved || now - this.zt > 400 || dz * this.z < 0) { this.za = p; if (!this.hub && dz < 0) { const b = this.aimed(...p); if (b) this.hold(b); } this.zg = this.hub ? undefined : this.hit(...p); if (dz * this.z < 0) this.z = 0; } this.zt = now; this.z = clamp(this.z + dz, -3.2, 3.2); }, { passive: false });
    on('dblclick', e => { const p = this.at(e); { const b = this.hub ? undefined : this.aimed(...p); if (b) return void this.visit(b); if (this.hub) { this.z = clamp(this.z + (e.shiftKey ? .9 : -.9), -3.2, 3.2); return; } } if (this.onDouble) return this.onDouble(...p); this.approach(...p, e.shiftKey ? 2.8 : .36); });
    window.addEventListener('keydown', e => { const t = e.target as HTMLElement | null; if (!this.enabled || e.altKey || e.metaKey || t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return; const k = e.code; if (!KEYS.has(k) || e.ctrlKey) return; if (k.startsWith('Arrow') || k.startsWith('Page')) e.preventDefault(); if (!this.keys.has(k)) this.stop(); this.keys.add(k);
      if ((k === 'KeyN' || k === 'KeyU') && !this.hub) { const v = rig.view(); v.heading = 0; if (k === 'KeyU') v.tilt = 0; void this.fly(v, .7); } });
    window.addEventListener('keyup', e => this.keys.delete(e.code)); window.addEventListener('blur', () => { this.keys.clear(); this.ptr.clear(); this.mode = ''; });
  }
  /** 飞近光标下的点 */
  approach(x: number, y: number, k: number) { const g = this.hit(x, y); if (!g) return; const v = this.rig.view(g), c = this.rig.view(); void this.fly({ dir: v.dir, h: v.h, dist: Math.max(4, v.dist * k), heading: c.heading, tilt: Math.min(c.tilt, 1.45) }, .9); }
  private pinchHub(a: { x: number; y: number }, b: { x: number; y: number }): boolean { const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, d = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), q = this.pinch, h = this.hub!; if (q) { this.rig.near(q.d / d, h.c, h.b.radius * .08); this.rig.swing(-(x - q.x) * TURN, -(y - q.y) * TURN, h.c); } this.pinch = { d, a: 0, x, y }; return true; }
  private twoFinger() {
    const [a, b] = [...this.ptr.values()]; if (!a || !b || this.hub && this.pinchHub(a, b)) return; const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, d = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), t = Math.atan2(b.y - a.y, b.x - a.x), q = this.pinch, rig = this.rig; if (!q) { this.g = this.hit(x, y) ?? rig.cast(rig.F); this.pinch = { d, a: t, x, y }; return; }
    const dy = y - q.y, dt = wrapPi(t - q.a), k = q.d / d; if (this.g) { if (Math.abs(k - 1) > 1e-4) rig.zoom(k, this.g, x, y); if (Math.abs(dy) > 2 && Math.abs(d - q.d) < 3 && Math.abs(dt) < .02) rig.orbit(0, -dy * TURN, this.g); else if (Math.abs(dt) > .001) rig.orbit(dt, 0, this.g); } this.pinch = { d, a: t, x, y };
  }
  /** 离开天上的物体：回到俯看地球的视角 */
  private leave(): boolean { const c = this.hub!.c, L = len(c); void this.fly({ dir: scale(c, 1 / L), h: 0, dist: (L - R) * 1.15, heading: 0, tilt: 0 }, 2.4); return true; }
  step(dt: number, now: number): boolean {
    const rig = this.rig; let moved = false; if (this.drive) { this.drive(dt); rig.collide(); this.lastMove = now; return true; }
    if (this.hub) { const h = this.hub, c = h.b.at(); if (h.b.on && !h.b.on()) return this.leave(); if (c[0] !== h.c[0] || c[1] !== h.c[1] || c[2] !== h.c[2]) { rig.carry(h.c, c); h.c = [...c]; moved = true; }
      if (h.lead) { if (this.mode || this.ptr.size || this.keys.size || Math.abs(this.z) > 1e-3) h.lead = false; else { const q = h.b.lead!(), k = 1 - Math.exp(-dt * .9), d = len(sub(rig.pos, h.c)), t = Math.acos(clamp(-dot(rig.F, norm(h.c)), -1, 1)); rig.swing(0, clamp((q.tilt * D2R - t) * k, -dt * .3, dt * .3), h.c); rig.near(Math.exp(clamp(Math.log(q.distance / d) * k, -dt, dt)), h.c, h.b.radius * .5); h.max = Math.max(h.max, q.distance * 1.5); moved = true; } } }
    if (this.flight?.body) { const f = this.flight, c = f.body!.at(), L = len(c); f.b.dir = scale(c, 1 / L); f.b.h = L - R; }
    if (this.flight) { const f = this.flight; f.t += dt / f.T; const k = Math.min(1, f.t), s = k * k * k * (k * (k * 6 - 15) + 10), a = f.a, b = f.b, v: View = { dir: b.dir, h: a.h + (b.h - a.h) * s, dist: Math.exp(Math.log(a.dist) * (1 - s) + Math.log(b.dist) * s + f.far * 4 * s * (1 - s)), heading: a.heading + (b.heading - a.heading) * s, tilt: a.tilt + (b.tilt - a.tilt) * s };
      if (f.w > 1e-9) { const q = arc(a.dir, b.dir); if (q) v.dir = norm(rotate(a.dir, q.k, q.t * s)); } if (f.far > 0) v.tilt *= 1 - .75 * Math.min(1, f.far * .5) * 4 * s * (1 - s); if (b.h < this.rig.env.ground(b.dir) - 2) rig.under = true; rig.set(v); moved = true; if (k >= 1) { this.flight = undefined; if (f.body) { this.hold(f.body); this.hub!.lead = !!f.body.lead; } f.ok(); } }
    else {
      if (Math.abs(this.z) + Math.abs(this.zv) > 1e-3) { // 临界阻尼的精确解，帧时间长短不影响轨迹
        const o = 10.5, c = -this.zv + o * this.z, e = Math.exp(-o * dt), z1 = (this.z + c * dt) * e, q = this.z - z1; this.zv = -(c - o * (this.z + c * dt)) * e; this.z = z1; if (this.hub) { const h = this.hub; rig.near(Math.exp(q), h.c, h.b.radius * .08); if (q > 0 && len(sub(rig.pos, h.c)) > h.max) return this.leave(); } else { if (this.zg && rig.agl < 8e4) { const p = this.exact?.(...this.za); if (p) this.zg = p; } rig.zoom(Math.exp(q), this.zg, ...this.za); } moved = true; } else this.z = this.zv = 0;
      if (this.vel && !this.mode) { const v = this.vel; const H = rig.angles(), n = rotate(rig.pos, v.k, v.w * dt), a = arc(norm(rig.pos), norm(n)); rig.pos = n; if (Math.abs(n[1]) / len(n) < .94) rig.orient(H.heading, H.tilt); else if (a) { rig.F = rotate(rig.F, a.k, a.t); rig.Up = rotate(rig.Up, a.k, a.t); rig.level(); } v.w *= Math.exp(-dt * 4.2); if (v.w * Math.max(20, rig.agl) < Math.max(20, rig.agl) * 2e-4 * Math.max(20, rig.agl) / R || v.w < 1e-10) this.vel = undefined; moved = true; }
      if (!this.mode && Math.abs(this.spin[0]) + Math.abs(this.spin[1]) > 2e-3) { if (this.hub) rig.swing(this.spin[0] * dt, this.spin[1] * dt, this.hub.c); else rig.orbit(this.spin[0] * dt, this.spin[1] * dt, this.g); const k = Math.exp(-dt * 7); this.spin = [this.spin[0] * k, this.spin[1] * k]; moved = true; }
      if (this.keys.size) { const K = this.keys, f = K.has('ShiftLeft') || K.has('ShiftRight') ? 3 : 1, a = (p: string, q: string, r: string, s: string) => (K.has(p) || K.has(q) ? 1 : 0) - (K.has(r) || K.has(s) ? 1 : 0), x = a('ArrowRight', 'KeyD', 'ArrowLeft', 'KeyA'), y = a('ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'), sp = Math.min(3e6, Math.max(6, Math.abs(rig.agl) * 1.1)) * f * dt; if (this.hub) { const h = this.hub, z = a('Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract') + a('PageUp', 'PageUp', 'PageDown', 'PageDown'), r = a('KeyE', 'KeyE', 'KeyQ', 'KeyQ') + x, t = a('KeyR', 'KeyR', 'KeyF', 'KeyF') + y; if (r || t) rig.swing(r * dt * .9, -t * dt * .7, h.c); if (z) { rig.near(Math.exp(-z * dt * 1.6 * f), h.c, h.b.radius * .08); if (z < 0 && len(sub(rig.pos, h.c)) > h.max) return this.leave(); } if (r || t || z) this.lastMove = now; rig.collide(); return true; } if (x || y) rig.slide(x * sp, y * sp);
        const z = a('Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract') + a('PageUp', 'PageUp', 'PageDown', 'PageDown'); if (z) { const c = rig.cast(rig.F); rig.zoom(Math.exp(-z * dt * 1.6 * f), c, rig.w / 2, rig.h / 2); } const r = a('KeyE', 'KeyE', 'KeyQ', 'KeyQ'), t = a('KeyR', 'KeyR', 'KeyF', 'KeyF'); if (r || t) rig.orbit(r * dt * 1.1, t * dt * .8, rig.cast(rig.F)); if (x || y || z || r || t) moved = true; }
    }
    rig.collide(); if (moved) this.lastMove = now; return now - this.lastMove < 180;
  }
}
/** 光标所在的面板（或它的上级）自己能滚动，或者根本不在地图界面里 */
function scrolls(t: Element | null, el: HTMLElement): boolean { for (let n = t; n && n !== document.body; n = n.parentElement) { if (n.tagName === 'DIALOG' || n.hasAttribute('data-wheel')) return true; if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true; } return !el.isConnected; }
/** 旋转灵敏度：每像素转多少弧度。横拖一千像素约转 115 度 */
const TURN = .002;
const KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyN', 'KeyU', 'PageUp', 'PageDown', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'ShiftLeft', 'ShiftRight']);
