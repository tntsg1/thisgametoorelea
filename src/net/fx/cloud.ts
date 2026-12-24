// 商城的展品：由五万个点拼成。换一件商品时，点从上一件飞过去重新拼好；鼠标经过的地方点会散开，拖动可以转。
import type { World } from '../../../contracts/world.ts';
import { NET } from '../look.ts';
import { GL, look, mul, persp, rgb } from './gl.ts';

const N = 52000, IMP = 8;
const VS = /* glsl */`uniform mat4 uVP;uniform vec3 uEye,uInk,uHot,uFar;uniform float uT,uM,uR,uS;uniform vec4 uP[${IMP}];uniform vec2 uA;layout(location=0) in vec3 a;layout(location=1) in vec3 an;layout(location=2) in vec3 b;layout(location=3) in vec3 bn;out vec3 vC;
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float id=float(gl_VertexID),r=h1(id),r2=h1(id+7.7),r3=h1(id+31.3),k=smoothstep(0.,1.,clamp(uM*1.9-r*.9,0.,1.)),w=sin(k*3.14159);vec3 p=mix(a,b,k),n=normalize(mix(an,bn,k)+1e-5);vec3 d=vec3(r-.5,r2-.5,r3-.5);p+=d*w*.9;float g=w*6.;float c=cos(g*.25),s=sin(g*.25);p.xz=mat2(c,s,-s,c)*p.xz;
 vec4 q=uVP*vec4(p,1.);vec2 e=q.xy/q.w*uA;float hot=w;for(int i=0;i<${IMP};i++){vec4 m=uP[i];if(m.w<=0.)continue;float L=length(e-m.xy),f=m.w*exp(-L*L/(.018+.05*(1.-m.w)));hot=max(hot,f);p+=(n*.16+d*.34)*f*(.5+r3);}
 q=uVP*vec4(p,1.);gl_Position=q;float face=dot(n,normalize(uEye-p)),l=clamp(dot(n,normalize(vec3(.5,.8,.35)))*.5+.5,0.,1.);if(face<-.05&&hot<.05)gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=uR*uS/q.w*(.7+.7*r2)*(1.+hot*.7);vC=mix(mix(uInk,uFar,l*l*.92),uHot,max(step(.93,r3)*.9,hot));}`;
const FS = 'in vec3 vC;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;if(dot(d,d)>1.)discard;o=vec4(vC,1.);}';
export interface Piece { id: string; g: string; at?: [number, number, number] }
let gl: GL | undefined; const kept = new Map<string, Promise<{ d: Float32Array; R: number }>>();
export class Cloud {
  private v?: WebGLVertexArrayObject; private B: WebGLBuffer[] = []; private a: Float32Array = new Float32Array(N * 6); private m = 1; private want = ''; private have = ''; private yaw = .5; private vy = 0; private pitch = .1; private t = 0; private p = { x: 0, y: 0, lx: 0, ly: 0, on: false, down: false }; private I = new Float32Array(IMP * 4); private ii = 0; private gl: GL; private first = true;
  constructor(private world: World, private host: HTMLElement) {
    this.gl = gl ??= new GL(); this.gl.el.className = 'citygl'; host.append(this.gl.el); const g = this.gl.g; for (let i = 0; i < this.a.length; i += 6) { const w = i * .618, y = (i / this.a.length) * 2 - 1, r = Math.sqrt(1 - y * y); this.a.set([Math.cos(w) * r * 1.6, y * 1.3, Math.sin(w) * r * 1.6, Math.cos(w) * r, y, Math.sin(w) * r], i); }
    this.v = g.createVertexArray()!; g.bindVertexArray(this.v); for (const o of [0, 1]) { const b = g.createBuffer()!; this.B.push(b); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, this.a, g.DYNAMIC_DRAW); for (const k of [0, 1]) { g.enableVertexAttribArray(o * 2 + k); g.vertexAttribPointer(o * 2 + k, 3, g.FLOAT, false, 24, k * 12); } } g.bindVertexArray(null);
    const at = (e: PointerEvent) => { const b = host.getBoundingClientRect(); this.p.x = e.clientX - b.left; this.p.y = e.clientY - b.top; };
    host.addEventListener('pointermove', e => { const x = this.p.x, y = this.p.y; at(e); this.p.on = true; if (this.p.down) { this.yaw -= (this.p.x - x) * .008; this.vy = -(this.p.x - x) * .008 * 60; this.pitch = Math.max(-.35, Math.min(.9, this.pitch + (this.p.y - y) * .005)); } }); host.addEventListener('pointerdown', e => { if ((e.target as HTMLElement).closest('a,button')) return; this.p.down = true; this.vy = 0; host.setPointerCapture(e.pointerId); }); const up = () => { this.p.down = false; }; host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); host.addEventListener('pointerleave', () => { this.p.on = false; });
  }
  /** 换成另一件 */
  async show(q: Piece) {
    if (this.want === q.id) return; this.want = q.id; let k = kept.get(q.id); if (!k) kept.set(q.id, k = this.world.jobs.run<Float32Array>('gallery:cloud', { id: q.g, n: N, at: q.at }, { priority: 12 }).then(d => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < d.length; i += 6) { x0 = Math.min(x0, d[i]); x1 = Math.max(x1, d[i]); y0 = Math.min(y0, d[i + 1]); y1 = Math.max(y1, d[i + 1]); z0 = Math.min(z0, d[i + 2]); z1 = Math.max(z1, d[i + 2]); } const s = 2.3 / Math.max(y1 - y0, Math.hypot(x1 - x0, z1 - z0) * .72, .001); for (let i = 0; i < d.length; i += 6) { d[i] = (d[i] - (x0 + x1) / 2) * s; d[i + 1] = (d[i + 1] - (y0 + y1) / 2) * s; d[i + 2] = (d[i + 2] - (z0 + z1) / 2) * s; } return { d, R: s }; }));
    try { const { d } = await k; if (this.want !== q.id) return; const g = this.gl.g; if (this.m < 1) this.settle(); g.bindBuffer(g.ARRAY_BUFFER, this.B[1]); g.bufferSubData(g.ARRAY_BUFFER, 0, d); this.have = q.id; this.next = d; this.m = 0; } catch (e) { kept.delete(q.id); console.error('展品点云', e); }
  }
  private next?: Float32Array;
  /** 飞到一半又换了一件：从已经到的那一件重新出发 */
  private settle() { if (!this.next) return; const g = this.gl.g; this.a = this.next; g.bindBuffer(g.ARRAY_BUFFER, this.B[0]); g.bufferSubData(g.ARRAY_BUFFER, 0, this.a); this.m = 1; }
  get shown() { return this.have; }
  frame(dt: number) {
    dt = Math.min(dt, .05); this.t += dt; if (!this.host.isConnected || this.gl.el.parentElement !== this.host) return; if (this.m < 1) { this.m = Math.min(1, this.m + dt / (this.first ? 1.5 : 1.05)); if (this.m >= 1) { this.first = false; const n = this.next; if (n) { this.settle(); } } }
    const p = this.p; if (!p.down) { this.yaw += (this.vy + .16) * dt; this.vy *= Math.exp(-dt * 2.5); } this.gl.fit(); const { g, w, h, r } = this.gl, a = w / Math.max(1, h); for (let i = 3; i < this.I.length; i += 4) this.I[i] *= Math.exp(-dt * 3.4); if (p.on && !p.down && Math.hypot(p.x - p.lx, p.y - p.ly) > 14) { p.lx = p.x; p.ly = p.y; this.I.set([(p.x / w * 2 - 1) * a, 1 - p.y / h * 2, 0, 1], this.ii * 4); this.ii = (this.ii + 1) % IMP; }
    const c = look({ t: [0, 0, 0], dist: 4.9, yaw: this.yaw, pitch: this.pitch }), vp = mul(persp(.56, a, .2, 30), c.m), { p: P, u } = this.gl.prog('cloud', VS, FS); g.viewport(0, 0, this.gl.el.width, this.gl.el.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.useProgram(P); g.uniformMatrix4fv(u.uVP, false, vp); g.uniform3fv(u.uEye, c.p); g.uniform3fv(u.uInk, rgb(NET.ink)); g.uniform3fv(u.uFar, rgb(NET.wire)); g.uniform3fv(u.uHot, rgb(NET.blue)); g.uniform1f(u.uT, this.t); g.uniform1f(u.uM, this.next ? this.m : 0); g.uniform1f(u.uR, r); g.uniform1f(u.uS, h / 88); g.uniform2f(u.uA, a, 1); g.uniform4fv(u.uP, this.I); g.bindVertexArray(this.v!); g.drawArrays(g.POINTS, 0, N); g.bindVertexArray(null);
  }
}
