// 图鉴里的建筑内部：楼、避难所、母巢、地铁的剖面放在展台上看。四周什么都没有，地图也停着，所以没有遮挡，换楼时只读这一座的数据。
// 剖面模型和 src/vaults 里的是同一套；这里给它一个只有镜头和灯光的“空世界”。
import * as THREE from 'three';
import type { Mount, Stage, World } from '../../contracts/world.ts';
import { Pass, target } from '../engine/gl.ts';
import type { SiteFrame, V3 } from '../shared/geo.ts';
import { GRADE_GLSL } from '../shared/style.ts';
import { h, icon } from '../ui/dom.ts';
import { Panel } from '../vaults/panel.ts';
import { alive, type Spec } from '../vaults/spec.ts';
import { JTOWERS, PTOWERS, TOWERS, XTOWERS } from '../vaults/stowers.ts';
import { Shelter, SPECS, type Mode } from '../vaults/view.ts';
import { HAIYA } from '../vaults/hy/index.ts';
import { JIN } from '../vaults/jc/index.ts';
import { LUOXIA } from '../vaults/lxs/index.ts';
import { JUNTUAN } from '../vaults/jt/index.ts';
import { HUANGMO } from '../vaults/ws/index.ts';
import { YUN } from '../vaults/yun/index.ts';
import { AO, BL } from './stage.ts';

const D = Math.PI / 180, FOV = 28, WIDE = Math.tan(25 * D) / Math.tan(FOV * D / 2); /* 各剖面的取景距离按 50 度视角写的 */
const CSS = `#ui.has-hall>:not(.rail):not(.side):not(.hall):not(.inhall):not(.toast):not(.reader){visibility:hidden}#ui.has-hall>:is(.vault,.vtag,.vline):not(.inhall){display:none}#ui.has-hall{background:none;--r:400px}#ui.has-hall.has-side{--l:432px}
#ui.has-hall .vault{left:auto;right:0;width:400px;grid-template-columns:104px 1fr;padding-top:22px;z-index:2}#ui.has-hall .vault .tx{padding:4px 34px 24px 4px}#ui.has-hall .vault .tx b{font-size:30px;line-height:1.3;font-weight:600;padding-right:34px}#ui.has-hall .vault .lv{padding-left:26px}#ui.has-hall .vault .lv button.on::before{left:-26px}
.hall{user-select:none;position:absolute;inset:0 400px 0 var(--l);cursor:grab;touch-action:none}.hall:active{cursor:grabbing}.hall .wait{position:absolute;left:28px;bottom:24px;margin:0;font-size:14px;color:var(--fg)}.hall .fold{position:absolute;left:28px;top:22px;font-size:14px;height:28px}#ui.has-hall.slim{--l:72px}#ui.has-hall.slim .side{display:none}.hallx{position:absolute;right:20px;top:18px;z-index:3}
@media(max-width:1180px){#ui.has-hall.has-side{--l:392px}#ui.has-hall .vault{width:330px}.hall{right:330px}}`;
/** 曝光：把画面缩成 32×18 格，每格取十六个点的亮度，黑底不算 */
/** 测光，顺便记下每一格离镜头多远（取对数，十六位），光标点到哪里就从这里查 */
const MET = /* glsl */`uniform sampler2D t;uniform highp sampler2D tD;uniform float uNear,uFar;out vec4 o;void main(){float s=0.,w=0.,z=1e9;for(int i=0;i<16;i++){vec2 u=v+(vec2(float(i%4),float(i/4))/4.-.375)/vec2(32.,18.);vec4 c=textureLod(t,u,0.);if(c.a<.5)continue;s+=clamp(log2(max(dot(c.rgb,vec3(.2126,.7152,.0722)),1e-5)),-12.,8.);w+=1.;float d=textureLod(tD,u,0.).r;if(d>0.)z=min(z,uNear*uFar/(d*(uFar-uNear)+uNear));}float q=clamp((log2(max(z,.07))+4.)/20.,0.,1.)*255.;o=vec4(w>0.?(s/w+12.)/20.:0.,w/16.,floor(q)/255.,fract(q));}`;
const OUT = /* glsl */`uniform sampler2D t,ao;uniform vec3 uBg;uniform float uIn,uFr,uE;out vec4 o;${GRADE_GLSL}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 c=textureLod(t,v,0.);float a=textureLod(ao,v,0.).r;vec3 s=aces(max(c.rgb,0.)*mix(1.,a,.85)*uE);s=mix(s*12.92,1.055*pow(max(s,1e-6),vec3(1./2.4))-.055,step(.0031308,s));s=grade(s,.8);s=mix(uBg,s,clamp(c.a,0.,1.)*uIn);float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFr*5.588,vec2(.06711056,.00583715))));o=vec4(s+(n-.5)/255.,1.);}`;

/** 平的坐标：局部米就是展台上的米 */
const FLAT = { key: 'flat', toWorld: (x: number, y: number, z: number) => [x, y, z] as V3, toLocal: (p: V3) => [...p] as V3, basis: () => [1, 0, 0, 0, 1, 0, 0, 0, 1] } as unknown as SiteFrame;
const SUN = (() => { const v = new THREE.Vector3(.42, .66, .62).normalize(); return [v.x, v.y, v.z] as V3; })();
interface Pose { x: number; y: number; z: number; d: number; yaw: number; pitch: number }

export class Hall implements Stage {
  readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(FOV, 1, .1, 2e4); readonly flat: World; s?: Shelter; mode: Mode = 'all';
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }); private a = [target(4, 4), target(4, 4)]; private mt = new THREE.WebGLRenderTarget(32, 18, { depthBuffer: false }); /** 最近一次测光读回来的 32×18 格 */ private cells?: Uint8Array;
  private p = { ao: new Pass(AO, { tD: { value: null }, uRes: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uR: { value: 1 }, uNear: { value: .1 }, uFar: { value: 10 }, uOff: { value: 0 } }), bl: new Pass(BL, { t: { value: null }, uD: { value: new THREE.Vector2() } }), met: new Pass(MET, { t: { value: null }, tD: { value: null }, uNear: { value: .1 }, uFar: { value: 10 } }), out: new Pass(OUT, { t: { value: null }, ao: { value: null }, uBg: { value: new THREE.Vector3(14 / 255, 15 / 255, 16 / 255) }, uIn: { value: 0 }, uFr: { value: 0 }, uE: { value: 1 } }) };
  private state = { pos: [0, 0, 1e3] as V3, forward: [0, 0, -1] as V3, up: [0, 1, 0] as V3, fovY: FOV * D, viewW: 1, viewH: 1, alt: 0, agl: 0, moving: false }; cur: Pose = { x: 0, y: 0, z: 0, d: 100, yaw: 0, pitch: .2 }; want: Pose = { ...this.cur }; idle = 0; private kept = new Map<string, Shelter>(); private exp = 0; private wantExp = 0; private reading = false; private fr = 0; /** 左右两列占的宽度和画面中心的偏移（像素） */ free = 0; shift = 0; private shifted = 0; ready = false;
  constructor(readonly w: World) {
    const scene = this.scene, cam = this.state, hall = this; scene.matrixWorldAutoUpdate = false;
    const own: Record<string, unknown> = {
      flat: FLAT, camera: cam, sun: SUN, night: 0, scene, site: () => FLAT, groundAt: () => 0, setCut() {}, setInterior() {}, setStage() {}, emit: w.emit.bind(w),
      mount(o: THREE.Object3D): Mount { scene.add(o); return { object: o, get visible() { return o.visible; }, set visible(v: boolean) { o.visible = v; }, move() {}, put() {}, dispose() { scene.remove(o); } }; },
      project(p: V3) { const v = new THREE.Vector4(p[0], p[1], p[2], 1).applyMatrix4(hall.cam.matrixWorldInverse), depth = -v.z; v.applyMatrix4(hall.cam.projectionMatrix); return { x: (v.x / v.w + 1) / 2 * cam.viewW, y: (1 - v.y / v.w) / 2 * cam.viewH, depth, visible: depth > 0 }; },
    };
    this.flat = new Proxy(w, { get: (t, k) => k in own ? own[k as string] : (q => typeof q === 'function' ? q.bind(t) : q)(Reflect.get(t, k, t)) });
  }
  /** 已经画出来了 */ get lit() { return this.exp > 0; }
  /** 换一座楼。上一座的显存马上还掉，只多留最近看过的一座 */
  use(id: string) {
    const spec = SPECS.find(q => q.id === id); if (!spec) return; let s = this.kept.get(id); if (s) this.kept.delete(id); else s = new Shelter(this.flat, spec); this.kept.set(id, s); for (const [k, o] of this.kept) if (o !== s) { o.show(false); if (this.kept.size > 2) { o.unload(); this.kept.delete(k); } } this.s = s; s.show(true); this.ready = false; (this.p.out.u.uIn.value as number) = 0; this.exp = 0; this.cells = undefined; return s;
  }
  /** 看整座、看某一层 */
  go(m: Mode, jump = false) { const s = this.s; if (!s) return; this.mode = m; s.set(m); this.want = this.home(); this.base = { ...this.want }; this.key = this.size; this.idle = 0; if (jump) { this.cur = { ...this.want, d: this.want.d * 1.12, yaw: this.want.yaw - .22 }; } else { /* 走近路转过去 */ const t = Math.PI * 2; this.want.yaw += Math.round((this.cur.yaw - this.want.yaw) / t) * t; } }
  /** 全貌右边那一列楼层名要占多宽（像素） */ get names() { const s = this.s?.spec; return s?.tower && !s.tower.apart && this.mode === 'all' ? 78 + 14 * Math.max(...s.levels.filter(l => alive(l, this.w.chapter)).map(l => l.name.length)) : 0; }
  private base?: Pose; private key = ''; private get size() { return `${this.free | 0} ${this.names | 0} ${this.w.camera.viewW} ${this.w.camera.viewH}`; }
  /** 画面大小或两侧文字的宽度变了（第一次打开时要过一帧才量得准；收起列表；改窗口大小）：没有动过镜头就重新取景 */
  refit() { if (this.key === this.size) return; this.key = this.size; const w = this.want, b = this.base; if (!b || Math.abs(w.d - b.d) + Math.abs(w.x - b.x) + Math.abs(w.y - b.y) + Math.abs(w.z - b.z) > b.d * .002) return; const n = this.home(); Object.assign(w, { x: n.x, y: n.y, z: n.z, d: n.d }); this.base = { ...w }; }
  /** 默认取景：让要看的几层正好占满左右两列之间的画面。按每层的平面范围和层高算八个角，再试着移到正中 */
  private home(): Pose {
    const s = this.s!.spec, m = this.mode, k = typeof m === 'number' ? m : 0, v = s.view(k), T = s.tower, S = this.w.camera /* 刚打开时自己的尺寸还没更新 */, t = Math.tan(FOV * D / 2), W = Math.max(320, S.viewW - this.free), side = k && T ? 46 : k ? 44 : 0; let tilt = v.tilt; if (!k && T && T.top > 150 && T.top > T.a) tilt = Math.max(tilt, 84); /* 几百米高的大舱：放平一些，从剖开的一面看进去，整面舱壁都在画面里 */ /* 叠起来的标准层也一样 */ const lofty = !!k && !!T && (s.levels[k - 1].h > 60 || s.levels[k - 1].slice !== undefined); if (side) tilt = lofty ? 66 : Math.min(tilt, side);
    const p: Pose = { x: v.x, y: v.y, z: v.z, d: v.d * WIDE, yaw: -v.heading * D, pitch: (90 - tilt) * D }; if (s.long && !k) return p; const ch = this.w.chapter, P: number[][] = [];
    s.regions.forEach(r => { const l = s.levels[r.level - 1]; if (k ? r.level !== k : !alive(l, ch)) return; const y0 = l.y + (r.y ?? 0), y1 = y0 + (lofty ? l.h * (r.rep ? 1 : .92) : k ? Math.min(l.h, 6) : T ? l.h : Math.min(l.h, r.h)); for (const x of [r.x0, r.x0 + r.w]) for (const z of [r.z0, lofty ? v.z + r.d * .18 : T && !k ? Math.min(r.z0 + r.d, T.cut + 2) : r.z0 + r.d]) P.push([x, y0, z], [x, y1, z]); }); if (!P.length) return p; if (!k && T && !T.apart) for (const x of [-T.a, T.a]) P.push([x, T.top, T.cut]);
    const tx = t * (W - this.names - (k ? 90 : T && !T.apart ? 70 : 120)) / S.viewH, ty = t * (1 - (k ? 130 : 90) / S.viewH), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), sp = Math.sin(p.pitch), cp = Math.cos(p.pitch);
    for (let i = 0; i < 24; i++) { let d = 1, l = 1e9, r = -1e9, b = 1e9, u = -1e9; const Q = P.map(q => { const X = q[0] - p.x, Y = q[1] - p.y, Z = q[2] - p.z, h0 = X * sy + Z * cy; return [X * cy - Z * sy, Y * cp - h0 * sp, Y * sp + h0 * cp]; }); for (const q of Q) d = Math.max(d, Math.abs(q[0]) / tx + q[2], Math.abs(q[1]) / ty + q[2]); for (const q of Q) { const w = d - q[2]; l = Math.min(l, q[0] / w); r = Math.max(r, q[0] / w); b = Math.min(b, q[1] / w); u = Math.max(u, q[1] / w); } p.d = d; const mx = (l + r) / 2 * d * .8, my = (b + u) / 2 * d * .8; if (Math.abs(mx) + Math.abs(my) < d * 1e-3) break; p.x += cy * mx - sy * sp * my; p.y += cp * my; p.z += -sy * mx - cy * sp * my; }
    return p;
  }
  get closest() { return 3.2; }
  /** 把一点拉回到离它最近的房间里：光标偏在楼外面时滚滚轮，也不会走进一片空地 */
  private hold(q: { x: number; y: number; z: number }, slack = 0) {
    const s = this.s!.spec, k = typeof this.mode === 'number' ? this.mode : 0, T = s.tower, ch = this.w.chapter; let best = Infinity, to: V3 | undefined;
    for (const r of s.regions) { const l = s.levels[r.level - 1]; if (k ? r.level !== k : !alive(l, ch)) continue; const y0 = l.y + (r.y ?? 0), z1 = !k && T ? Math.max(r.z0, Math.min(r.z0 + r.d, T.cut + 2)) : r.z0 + r.d, c = (v: number, a: number, b: number) => Math.max(a - slack, Math.min(b + slack, v)), p: V3 = [c(q.x, r.x0, r.x0 + r.w), c(q.y, y0, y0 + Math.min(l.h, k ? 6 : l.h)), c(q.z, r.z0, z1)], e = (p[0] - q.x) ** 2 + (p[1] - q.y) ** 2 + (p[2] - q.z) ** 2; if (e < best) { best = e; to = p; if (!e) break; } }
    if (to) { q.x = to[0]; q.y = to[1]; q.z = to[2]; }
  }
  /** 屏幕上的一点落在哪里。那里是空的，就换成离它最近的、画着东西的一格；整个画面都空就没有 */
  pick(x: number, y: number): THREE.Vector3 | undefined {
    const b = this.cells, S = this.state; if (!b || !this.s) return; const fx = x / S.viewW * 32, fy = (1 - y / S.viewH) * 18; let best = Infinity, i = -1;
    for (let v = 0; v < 18; v++) for (let u = 0; u < 32; u++) { const o = (v * 32 + u) * 4; if (b[o + 1] < 24) continue; const e = Math.max(0, Math.abs(u + .5 - fx) - .5) ** 2 + Math.max(0, Math.abs(v + .5 - fy) - .5) ** 2; if (e < best) { best = e; i = o; } } if (i < 0) return;
    const u = i / 4 % 32, v = Math.floor(i / 128), z = 2 ** ((b[i + 2] + b[i + 3] / 255) / 255 * 20 - 4), on = best < .05, r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((on ? fx : u + .5) / 16 - 1, (on ? fy : v + .5) / 9 - 1), this.cam); const e = this.cam.matrixWorld.elements, d = r.ray.direction;
    return r.ray.at(z / Math.max(.05, -(d.x * e[8] + d.y * e[9] + d.z * e[10])), new THREE.Vector3());
  }
  /** 滚轮：朝指针下的位置走近 */
  zoom(k: number, x: number, y: number) { const w = this.want, h0 = this.home(), to = Math.max(this.closest, Math.min(h0.d * 1.5, w.d * k)); if (to < w.d) { const q = this.pick(x, y); if (q) { const f = 1 - to / w.d; w.x += (q.x - w.x) * f; w.y += (q.y - w.y) * f; w.z += (q.z - w.z) * f; } else if (this.cells) { /* 什么都看不见了：先回到楼的正中 */ w.x += (h0.x - w.x) * .3; w.y += (h0.y - w.y) * .3; w.z += (h0.z - w.z) * .3; w.d += (h0.d - w.d) * .1; return; } } else if (to > h0.d * .8) { w.x += (h0.x - w.x) * .25; w.y += (h0.y - w.y) * .25; w.z += (h0.z - w.z) * .25; } w.d = to; this.idle = 0; }
  turn(dx: number, dy: number) { const w = this.want, k = Math.min(1, .45 + w.d / 220); w.yaw -= dx * .0062 * k; w.pitch = Math.max(this.mode === 'all' ? -.35 : .06, Math.min(1.5, w.pitch + dy * .005 * k)); this.idle = 0; }
  pan(dx: number, dy: number) { const e = this.cam.matrixWorld.elements, k = 2 * Math.tan(FOV * D / 2) * this.cur.d / this.state.viewH, w = this.want; w.x += (-e[0] * dx + e[4] * dy) * k; w.y += (-e[1] * dx + e[5] * dy) * k; w.z += (-e[2] * dx + e[6] * dy) * k; this.hold(w, Math.max(4, w.d * .15)); this.idle = 0; }
  private meter(r: THREE.WebGLRenderer) {
    if (this.reading || this.fr % 8) return; const m = this.p.met.u; m.t.value = this.rt.texture; m.tD.value = this.rt.depthTexture; m.uNear.value = this.cam.near; m.uFar.value = this.cam.far; this.p.met.run(r, this.mt); this.reading = true; const b = new Uint8Array(32 * 18 * 4), s0 = this.s;
    void r.readRenderTargetPixelsAsync(this.mt, 0, 0, 32, 18, b).then(() => { if (this.s !== s0) return; /* 读回来的还是上一座 */ this.cells = b; const L: number[] = []; for (let i = 0; i < b.length; i += 4) if (b[i + 1] > 60) L.push(b[i] / 255 * 20 - 12); if (L.length < 6) return; L.sort((p, q) => p - q); const at = (f: number) => L[Math.floor((L.length - 1) * f)], key = 2 ** (at(.5) * .6 + at(.85) * .4); this.wantExp = Math.max(.04, Math.min(60, .2 / key)); if (!this.exp) this.exp = this.wantExp; }, () => {}).finally(() => { this.reading = false; });
  }
  render(r: THREE.WebGLRenderer, dt: number, W: number, H: number) {
    const { cam: C, cur: c, want: w, state: S } = this, view = this.w.camera; S.viewW = view.viewW; S.viewH = view.viewH; this.fr++; this.idle += dt; if (this.rt.width !== W || this.rt.height !== H) { this.rt.setSize(W, H); for (const a of this.a) a.setSize(W >> 1, H >> 1); }
    const k = 1 - Math.exp(-dt * 6.5); for (const q of ['x', 'y', 'z', 'yaw', 'pitch'] as const) c[q] += (w[q] - c[q]) * k; c.d *= Math.exp(Math.log(w.d / c.d) * k); this.shifted += (this.shift - this.shifted) * (this.fr < 3 ? 1 : k);
    const cp = Math.cos(c.pitch); C.position.set(c.x + Math.sin(c.yaw) * cp * c.d, c.y + Math.sin(c.pitch) * c.d, c.z + Math.cos(c.yaw) * cp * c.d); C.up.set(0, 1, 0); C.lookAt(c.x, c.y, c.z); C.aspect = W / H; C.near = Math.max(.12, c.d * .02); C.far = c.d * 3 + 4500; C.setViewOffset(W, H, -Math.round(this.shifted * W / view.viewW), 0, W, H); C.updateMatrixWorld(); const e = C.matrixWorld.elements; S.pos = [C.position.x, C.position.y, C.position.z]; S.forward = [-e[8], -e[9], -e[10]]; S.up = [e[4], e[5], e[6]]; S.agl = S.alt = Math.max(1, C.position.y); S.moving = Math.abs(w.yaw - c.yaw) + Math.abs(w.d / c.d - 1) > .02;
    const s = this.s; s?.update(dt); if (s) for (const o of this.scene.children) if (o.visible) o.updateMatrixWorld();
    const u = this.p.out.u; if (s && s.ready > 0) this.ready = true; (u.uIn.value as number) = Math.min(1, (u.uIn.value as number) + (this.ready && this.exp ? dt * 2.2 : 0)); u.uFr.value = this.fr % 64; if (this.exp) this.exp *= Math.exp(Math.log(this.wantExp / this.exp) * (1 - Math.exp(-dt * 4.5))); u.uE.value = this.exp || 1;
    r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, C); this.meter(r);
    const a = this.p.ao.u, ty = Math.tan(C.fov * D / 2); a.tD.value = this.rt.depthTexture; (a.uRes.value as THREE.Vector2).set(this.a[0].width, this.a[0].height); (a.uTan.value as THREE.Vector2).set(ty * C.aspect, ty); a.uR.value = Math.max(.7, Math.min(9, c.d * .018)); a.uNear.value = C.near; a.uFar.value = C.far; a.uOff.value = C.projectionMatrix.elements[8]; this.p.ao.run(r, this.a[0]);
    const b = this.p.bl.u; for (const [d, i] of [[new THREE.Vector2(1 / this.a[0].width, 0), 0], [new THREE.Vector2(0, 1 / this.a[0].height), 1]] as const) { b.t.value = this.a[i].texture; (b.uD.value as THREE.Vector2).copy(d); this.p.bl.run(r, this.a[1 - i]); }
    u.t.value = this.rt.texture; u.ao.value = this.a[0].texture; this.p.out.run(r, null);
  }
  /** 关上图鉴：全部还给显存 */
  free_() { for (const s of this.kept.values()) s.unload(); this.kept.clear(); this.s = undefined; }
}

/** 图鉴目录“建筑内部”的分组 */
const own = new Set([...TOWERS, ...YUN, ...HAIYA, ...JIN, ...LUOXIA, ...JUNTUAN, ...HUANGMO].map(s => s.id)), XT = new Set([...XTOWERS, ...PTOWERS, ...JTOWERS].map(s => s.id)), LX = new Set([...TOWERS.map(s => s.id).filter(i => !XT.has(i)), '6']);
export const ROOMS: readonly (readonly [string, readonly Spec[]])[] = [['理想城', SPECS.filter(s => LX.has(s.id))], ['云间行省', YUN.filter(s => !LX.has(s.id))], ['海涯行省', HAIYA], ['锦川行省', [...JIN, ...JTOWERS]], ['落霞行省', [...LUOXIA, ...XTOWERS]], ['婆罗行省', PTOWERS], ['军团行省', JUNTUAN], ['大荒漠', HUANGMO], ['河谷行省', SPECS.filter(s => !own.has(s.id) && !LX.has(s.id))]];
/** “117:2”“kangmao:all”，只写楼层就是 404 号 */
export const parse = (arg: string): { id: string; mode: Mode } => { const [a, b] = arg.split(':'), id = b === undefined ? '404' : a, q = b ?? a, n = SPECS.find(v => v.id === id); return { id, mode: q === 'all' || q === 'off' || !q ? 'all' : Math.max(1, Math.min(n?.levels.length ?? 1, +q || 1)) }; };

if (typeof window !== 'undefined') Object.defineProperty(window, 'hallDbg', { configurable: true, get: () => hall });
let hall: Hall | undefined, el: HTMLElement | undefined, panel: Panel | undefined, x: HTMLElement | undefined, wait: HTMLElement | undefined, fold: HTMLElement | undefined, heard = false, world: World;
export const hallId = () => el && hall?.s?.spec.id;
/** 打开一座楼的内部。out：回到地图看它的外观；close：关掉图鉴 */
export function openHall(w: World, arg: string, close: () => void, out: (s: Spec) => void) {
  world = w; const root = document.getElementById('ui')!, { id, mode } = parse(arg), fresh = !el; if (!SPECS.some(s => s.id === id)) return;
  hall ??= new Hall(w); if (!panel) { document.head.append(h('style', null, CSS)); panel = new Panel(m => { const s = hall!.s!; if (m === 'off') out(s.spec); else hall!.go(m); }, 'inhall'); panel.attach(hall.flat); }
  if (!el) { el = h('div', { class: 'hall' }, wait = h('p', { class: 'wait' }), fold = h('button', { class: 'btn fold', onclick: () => { root.classList.toggle('slim'); fold!.textContent = root.classList.contains('slim') ? '展开列表' : '收起列表'; } }, '收起列表')); x = h('button', { class: 'x hallx', 'aria-label': '回到地图', title: '回到地图', onclick: close }, icon('close')); root.append(el, panel.el, x); root.classList.add('has-hall'); if (!heard) { heard = true; /* 滚轮落在房间名、楼层名上时也照样拉近 */ root.addEventListener('wheel', v => { if (!el || !(v.target as HTMLElement).closest?.('.vtag.inhall')) return; v.preventDefault(); el.dispatchEvent(new WheelEvent('wheel', { deltaY: v.deltaY, clientX: v.clientX, clientY: v.clientY, cancelable: true })); }, { passive: false }); } bind(el, hall); layout(); w.setStage(hall); }
  if (hall.s?.spec.id !== id) { const s = hall.use(id)!; panel.use(s); hall.go(mode, true); } else hall.go(mode, fresh);
}
export function closeHall() { if (!el) return; el.remove(); x?.remove(); el = x = wait = fold = undefined; document.getElementById('ui')!.classList.remove('has-hall', 'slim'); panel!.update(false); hall!.free_(); world.setStage(undefined); }
const layout = () => { if (!el || !hall) return; panel!.right = innerWidth - el.getBoundingClientRect().right; const b = el.getBoundingClientRect(), v = world.camera.viewW; hall.free = v - b.width; hall.shift = (b.left + b.right) / 2 - v / 2 - hall.names / 2; };
export function tickHall() { if (!el || !hall?.s) return; layout(); hall.refit(); panel!.update(true); const n = hall.s.spec.levels.length, r = hall.s.ready; if (wait) wait.textContent = r < n ? `正在搭建 ${r}/${n}` : hall.lit ? '' : '正在准备画面'; }
function bind(e: HTMLElement, q: Hall) {
  let p: [number, number] | undefined, slide = false; const rel = (v: MouseEvent): [number, number] => { const b = document.getElementById('ui')!.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
  e.addEventListener('pointerdown', v => { if ((v.target as HTMLElement).closest('button')) return; p = [v.clientX, v.clientY]; slide = v.button > 0 || v.shiftKey; e.setPointerCapture(v.pointerId); }); e.addEventListener('pointermove', v => { if (!p) return; const a = v.clientX - p[0], b = v.clientY - p[1]; if (slide) q.pan(a, b); else q.turn(a, b); p = [v.clientX, v.clientY]; }); for (const k of ['pointerup', 'pointercancel'] as const) e.addEventListener(k, () => { p = undefined; }); e.addEventListener('contextmenu', v => v.preventDefault());
  e.addEventListener('wheel', v => { v.preventDefault(); q.zoom(Math.exp(v.deltaY * .0011), ...rel(v)); }, { passive: false }); e.addEventListener('dblclick', v => { const t = q.pick(...rel(v)); if (t) { Object.assign(q.want, { x: t.x, y: t.y, z: t.z, d: Math.max(9, q.want.d * .3) }); q.idle = 0; } });
}
