// 交通图层：铁路、公路、地铁、航线。每类一次绘制调用；线在屏幕上等宽，虚线的疏密按当前比例尺取整，镜头拉远拉近都看得清。
// 线名和站名写在地名那张画布上，见 names()。
import * as THREE from 'three';
import type { World } from '../../contracts/world.ts';
import { D2R, R, llToDir, site, type V3 } from '../shared/geo.ts';
import { OVER, OVER_GLSL } from '../shared/overlay.ts';
import { UI } from '../shared/style.ts';
import { thin, tracks, type Track, type TrafficKind } from './traffic.data.ts';

export const KINDS: TrafficKind[] = ['road', 'rail', 'route', 'metro'];
const camA = { value: new THREE.Vector3() }, camB = { value: new THREE.Vector3() }, hU = { value: 1 }, chU = { value: 1 };
/** 画法：0 铁路，黑白相间；1 公路，细实线；2 地铁，橙色实线，被楼挡住的部分只变淡；3 航线，点线。faint 一律改成断开的虚线 */
const STYLE: Record<TrafficKind, number> = { rail: 0, road: 1, metro: 2, route: 3 };
const VERT = /* glsl */`attribute vec3 lo,tan;attribute float side,along;attribute vec3 q;uniform vec3 uA,uB;uniform float uH,uCh;varying float s,z,f,m;flat varying float dash,on;
void main(){vec3 p=(position-uA)+(lo-uB);on=step(q.x,uCh)*step(uCh,q.y-.5);dash=q.z;m=along;s=side;vec4 c=projectionMatrix*viewMatrix*vec4(p,1.),d=projectionMatrix*viewMatrix*vec4(p+tan*max(length(p)*.002,.05),1.);
vec2 asp=vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.),t=normalize((d.xy*c.w-c.xy*d.w)*asp*sign(c.w*d.w)+1e-9);c.xy+=vec2(-t.y,t.x)/asp*s*9./uH*c.w;z=c.w;f=smoothstep(-.01,.03,-dot(normalize(position),normalize(p)));gl_Position=c;}`;
const FRAG = (k: number) => /* glsl */`${OVER_GLSL}varying float s,z,f,m;flat varying float dash,on;uniform float a,uK;
void main(){if(on<.5||a<.01)discard;float d=abs(s)*4.5/uK,px=max(1e-4,length(vec2(dFdx(m),dFdy(m)))),P=exp2(ceil(log2(px*${k === 3 ? '6.' : k === 0 ? '9.' : '8.'}))),u=fract(m/P),e=px/P,v=seen(z);
#define BAND(w) (1.-smoothstep(w-.5,w+.5,d))
#define DUTY(k) (smoothstep(0.,e,u)*(1.-smoothstep(k-e,k,u)))
vec3 ink=vec3(.055,.059,.063),bone=vec3(.949,.937,.91),c;float o;
${k === 0 ? 'float w=DUTY(.5);c=mix(ink,bone,w*BAND(1.05));o=BAND(2.1)*.92;if(dash>.5){c=mix(ink,bone,BAND(.8));o=BAND(1.6)*DUTY(.62);}'
  : k === 1 ? 'c=mix(ink,bone,BAND(.75));o=mix(.5,1.,BAND(.75))*BAND(1.7);if(dash>.5){c=mix(ink,bone*.82,BAND(.6));o=mix(.4,.8,BAND(.6))*BAND(1.4)*DUTY(.6);}'
  : k === 2 ? 'c=mix(ink,vec3(1.,.357,.122),BAND(1.35));o=mix(.7,1.,BAND(1.35))*BAND(2.4);if(dash>.5)o*=DUTY(.62);v=mix(.55,1.,v);'
  : 'c=mix(ink,bone,BAND(.95));o=mix(.45,1.,BAND(.95))*BAND(1.8)*DUTY(.42);'}
o*=a*v*f;if(o<.01)discard;gl_FragColor=vec4(c,o);}`;

interface Layer { mesh: THREE.Mesh; /** 高空用的一份：细碎的弯全部拉直，不然一条线糊成一团 */ wide: THREE.Mesh; a: { value: number }; lines: Line[]; T: { t: Track; i: number; v: number }[]; cur: number; first: number }
interface Line { t: Track; w: Float32Array; /** 线名写在第几个点 */ at: number }

export class Traffic {
  readonly group = new THREE.Group(); readonly show: Record<TrafficKind, boolean> = { rail: false, road: false, metro: false, route: false }; private L: Partial<Record<TrafficKind, Layer>> = {}; private w?: World; readonly info = { points: 0 };
  /** 站名、线名占的屏幕范围，地名标注避开 */ readonly rects: number[] = [];
  get on(): boolean { return KINDS.some(k => (this.L[k]?.a.value ?? 0) > .02); }
  init(w: World): void { this.w = w; w.overlay.add(this.group); }
  private build(kind: TrafficKind): Layer {
    const list = tracks().filter(t => t.kind === kind), a = { value: 0 }, B = this.ribbons(list, kind, a, 1), m = D2R * R, W = this.ribbons(list.map(t => { const c = Math.cos(t.ll[1] * D2R) * m, n = t.h.length, x = Array.from({ length: n }, (_, i) => t.ll[i * 2] * c), z = Array.from({ length: n }, (_, i) => t.ll[i * 2 + 1] * m), I = thin(x, z, new Float32Array(n), 900, i => t.born[i] !== t.born[i - 1], kind === 'route' ? 6e4 : 2e5);
      return { ...t, ll: I.flatMap(i => [t.ll[i * 2], t.ll[i * 2 + 1]]), h: Float64Array.from(I, i => t.h[i] || 0), born: Float32Array.from(I, i => t.born[i]) }; }), kind, a, .8);
    return { mesh: B.mesh, wide: W.mesh, a, lines: B.lines, T: B.T, cur: 0, first: B.T.length };
  }
  private ribbons(list: Track[], kind: TrafficKind, a: { value: number }, k: number): { mesh: THREE.Mesh; lines: Line[]; T: Layer['T'] } {
    const hi: number[] = [], lo: number[] = [], tan: number[] = [], side: number[] = [], along: number[] = [], q: number[] = [], idx: number[] = [], T: Layer['T'] = [], lines: Line[] = [];
    for (const t of list) { const n = t.h.length, D: V3[] = [], pos: V3[] = [], w = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const d = llToDir(t.ll[i * 2], t.ll[i * 2 + 1]), r = R + (Number.isNaN(t.h[i]) ? 0 : t.h[i]) + 2.5; D.push(d); pos.push([d[0] * r, d[1] * r, d[2] * r]); w.set(pos[i], i * 3); }
      let s = 0; for (let i = 0; i < n; i++) { const a = pos[Math.max(0, i - 1)], b = pos[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, v = hi.length / 3, p = pos[i]; if (i) s += Math.hypot(p[0] - pos[i - 1][0], p[1] - pos[i - 1][1], p[2] - pos[i - 1][2]);
        for (const e of [-1, 1]) { for (const c of p) { const h = Math.round(c / 64) * 64; hi.push(h); lo.push(c - h); } tan.push((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l); side.push(e); along.push(s); q.push(t.born[i], t.gone ?? 1e6, t.faint ? 1 : 0); }
        if (i < n - 1) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); if (Number.isNaN(t.h[i])) T.push({ t, i, v }); }
      lines.push({ t, w, at: -1 }); }
    const g = new THREE.BufferGeometry(), A = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); A('position', hi, 3); A('lo', lo, 3); A('tan', tan, 3); A('side', side, 1); A('along', along, 1); A('q', q, 3); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { uA: camA, uB: camB, uH: hU, uCh: chU, a, uK: { value: k }, ...OVER }, vertexShader: VERT, fragmentShader: FRAG(STYLE[kind]) })); mesh.frustumCulled = false; mesh.renderOrder = 22 + KINDS.indexOf(kind); this.group.add(mesh); this.info.points += hi.length / 6;
    mesh.visible = false; return { mesh, lines, T };
  }
  /** 贴着地面的点：先把没取过高度的取一遍，以后镜头附近的隔一阵重取一次，地面换了更细的高程就跟着走 */
  private settle(L: Layer, w: World, budget: number): void {
    const P = w.camera.pos, g = L.mesh.geometry, H = g.getAttribute('position') as THREE.BufferAttribute, B = g.getAttribute('lo') as THREE.BufferAttribute, near = Math.max(6e4, w.camera.agl * 4); let n = 0;
    for (let k = 0; k < 400 && n < budget && L.T.length; k++) { const s = L.T[L.cur]; L.cur = (L.cur + 1) % L.T.length; const { t, i, v } = s, new_ = L.first > 0, d = llToDir(t.ll[i * 2], t.ll[i * 2 + 1]); if (new_) L.first--; else if (Math.hypot(d[0] * R - P[0], d[1] * R - P[1], d[2] * R - P[2]) > near) continue;
      n++; const key = `ll:${Math.round(t.ll[i * 2])},${Math.round(t.ll[i * 2 + 1])}`, [gx, gz] = site(key).fromLL(t.ll[i * 2], t.ll[i * 2 + 1]), h = Math.max(0, w.groundAt(key, gx, gz)); if (Math.abs(h - (Number.isNaN(t.h[i]) ? 0 : t.h[i])) < .6 && !Number.isNaN(t.h[i])) continue; t.h[i] = h; const r = R + h + 2.5; for (const e of [0, 1]) for (let c = 0; c < 3; c++) { const x = d[c] * r, b = Math.round(x / 64) * 64; H.array[(v + e) * 3 + c] = b; B.array[(v + e) * 3 + c] = x - b; }
      const l = L.lines.find(q => q.t === t)!; for (let c = 0; c < 3; c++) l.w[i * 3 + c] = d[c] * r; H.addUpdateRange(v * 3, 6); B.addUpdateRange(v * 3, 6); H.needsUpdate = B.needsUpdate = true; }
  }
  /** 返回真时地名画布要重画 */
  update(w: World, dt: number): boolean {
    let dirty = false; const c = w.camera; chU.value = w.chapter; hU.value = c.viewH; for (let i = 0; i < 3; i++) { const v = c.pos[i], h = Math.round(v / 64) * 64; camA.value.setComponent(i, h); camB.value.setComponent(i, v - h); }
    for (const k of KINDS) { let L = this.L[k]; if (!L) { if (!this.show[k]) continue; L = this.L[k] = this.build(k); } const want = this.show[k] ? 1 : 0, a = L.a.value; L.a.value = Math.abs(want - a) < .01 ? want : a + (want - a) * Math.min(1, dt * 7); if (L.a.value !== a) dirty = true; const far = c.agl > 2.2e5; L.mesh.visible = L.a.value > .01 && !far; L.wide.visible = L.a.value > .01 && far; if (L.mesh.visible) this.settle(L, w, L.first > 0 ? 60 : 6); }
    return dirty;
  }
  /** 线名和站名。名称钉在线上固定的点，那个点移出屏幕才换一个 */
  names(g: CanvasRenderingContext2D, D: number, c: { p: V3; f: V3; u: V3; W: number; H: number; k: number }, /** 界面占着的地方 */ busy: readonly number[]): void {
    this.rects.length = 0; if (!this.on) return; const { p, f, u } = c, X = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], ch = chU.value, Q = this.rects, far = Math.hypot(...p);
    const at = (w: Float32Array, i: number): [number, number, number] | undefined => { const x = w[i * 3] - p[0], y = w[i * 3 + 1] - p[1], z = w[i * 3 + 2] - p[2], zz = x * f[0] + y * f[1] + z * f[2]; if (zz < 2) return; const l = Math.hypot(x, y, z), b = (p[0] * x + p[1] * y + p[2] * z) / l, q = b * b - far * far + (R - 400) ** 2; if (q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < l) return; const s = c.k / zz; return [c.W / 2 + (x * X[0] + y * X[1] + z * X[2]) * s, c.H / 2 - (x * u[0] + y * u[1] + z * u[2]) * s, zz]; };
    const free = (x0: number, y0: number, x1: number, y1: number) => { for (let r = 0; r < busy.length; r += 4) if (x0 < busy[r + 2] && x1 > busy[r] && y0 < busy[r + 3] && y1 > busy[r + 1]) return false; for (let r = 0; r < Q.length; r += 4) if (x0 < Q[r + 2] + 6 && x1 > Q[r] - 6 && y0 < Q[r + 3] + 3 && y1 > Q[r + 1] - 3) return false; return true; };
    g.save(); g.scale(D, D); g.lineJoin = 'round'; g.textBaseline = 'middle'; const put = (s: string, x: number, y: number, a: number, dim: number) => { g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = dim; g.lineWidth = 3; g.strokeStyle = 'rgba(8,9,10,.78)'; g.strokeText(s, 0, 0); g.fillStyle = UI.text; g.fillText(s, 0, 0); g.restore(); };
    for (const k of ['metro', 'rail', 'route', 'road'] as TrafficKind[]) { const L = this.L[k], a = L?.a.value ?? 0; if (!L || a < .02) continue;
      for (const l of L.lines) { const t = l.t, n = t.h.length; if (ch < t.born[0] && ch < t.born[n - 1] || ch >= (t.gone ?? 1e6)) continue; const seen = (i: number) => { const s = ch >= t.born[i] ? at(l.w, i) : undefined; return s && s[0] > 40 && s[1] > 60 && s[0] < c.W - 40 && s[1] < c.H - 60 ? s : undefined; };
        // 整条线在屏幕上太短就不写
        const m = at(l.w, n >> 1) ?? at(l.w, 0) ?? at(l.w, n - 1), px = m ? t.len / m[2] * c.k : 0; if (px < (k === 'road' ? 170 : 110)) continue;
        if (t.stops.length && px > 260) { g.font = '400 12px "Noto Sans SC","Microsoft YaHei UI","PingFang SC",sans-serif'; for (const [i, s] of t.stops) { const q = seen(i); if (!q) continue; g.globalAlpha = a; g.beginPath(); g.arc(q[0], q[1], 3.6, 0, 6.2832); g.fillStyle = UI.text; g.fill(); g.lineWidth = 1.8; g.strokeStyle = UI.ink; g.stroke(); if (k === 'route') continue; /* 港口都有地名，不重复写 */ const w = g.measureText(s).width; if (!free(q[0] + 8, q[1] - 8, q[0] + 8 + w, q[1] + 8)) continue; Q.push(q[0] - 5, q[1] - 8, q[0] + 8 + w, q[1] + 8); put(s, q[0] + 8, q[1], 0, a); } }
        let i = l.at >= 0 && seen(l.at) ? l.at : -1; for (const e of [.5, .25, .75, .125, .375, .625, .875, .06, .19, .31, .44, .56, .69, .81, .94]) { if (i >= 0) break; const j = Math.round((n - 1) * e); if (seen(j)) i = j; } if (i < 0) for (let j = 0, d = Math.max(1, n / 80 | 0); j < n && i < 0; j += d) if (seen(j)) i = j; l.at = i; if (i < 0) continue;
        const q = seen(i)!, b = at(l.w, Math.min(n - 1, i + 1)) ?? q, o = at(l.w, Math.max(0, i - 1)) ?? q; let r = Math.atan2(b[1] - o[1], b[0] - o[0]); if (r > Math.PI / 2) r -= Math.PI; else if (r < -Math.PI / 2) r += Math.PI; g.font = `500 ${k === 'road' ? 11 : 12}px "Noto Sans SC","Microsoft YaHei UI","PingFang SC",sans-serif`; const w = g.measureText(t.name).width, C = Math.abs(Math.cos(r)), S = Math.abs(Math.sin(r)), steep = Math.abs(r) > 1.05;
        if (steep) { if (!free(q[0] + 9, q[1] - 8, q[0] + 9 + w, q[1] + 8)) continue; Q.push(q[0] + 4, q[1] - 8, q[0] + 9 + w, q[1] + 8); put(t.name, q[0] + 9, q[1], 0, a * .92); } else { const hx = w / 2 * C + 8 * S, hy = w / 2 * S + 8 * C, x = q[0] + Math.sin(r) * 11, y = q[1] - Math.cos(r) * 11; if (!free(x - hx, y - hy, x + hx, y + hy)) continue; Q.push(x - hx, y - hy, x + hx, y + hy); put(t.name, x - Math.cos(r) * w / 2, y - Math.sin(r) * w / 2, r, a * .92); } } }
    g.restore();
  }
}
