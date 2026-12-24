// 图片：鼠标移上去，照片分成一根根细条，像帘子一样被拨开又合拢，条缝里露出蓝线。只用一张画布，哪张图被指到就搬过去。
import { NET } from '../look.ts';
import { GL, rgb } from './gl.ts';

const VS = 'out vec2 v;void main(){v=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(v*2.-1.,0.,1.);}';
const FS = /* glsl */`in vec2 v;out vec4 o;uniform sampler2D t;uniform vec2 uS,uC;uniform vec4 uP,uI[4];uniform float uT,uK;uniform vec3 uBlue;
void main(){vec2 q=vec2(v.x,1.-v.y),px=q*uS;float n=floor(px.x/9.),x=(n+.5)*9.,f=fract(px.x/9.);
 /* 每根条子在鼠标附近往上或往下错开，离得越远越小；点下去或快速划过时，一圈波从那里传出去 */
 float d=(x-uP.x)/(90.+uS.x*.06),pull=exp(-d*d)*uP.z,s=(mod(n,2.)<.5?1.:-1.)*pull*uP.w*.9+(uP.y-uS.y*.5)*pull*.05;
 for(int i=0;i<4;i++){if(uI[i].z<=0.)continue;float e=abs(x-uI[i].x),a=uT-uI[i].y-e/900.;if(a>0.)s+=uI[i].z*exp(-e/320.)*exp(-a*3.2)*sin(a*17.)*26.;}
 s*=uK;float open=min(.42,abs(s)/64.);vec2 uv=q;uv.x+=(uP.x/uS.x-.5)*-.012*uK;uv=(uv-.5)*(1.-.035*uK)+.5;uv.y+=s/uS.y;uv.x+=(f-.5)*open*9./uS.x;
 /* 按 cover 的方式铺满 */ float R=uS.x/uS.y,Q=uC.x/uC.y;vec2 k=R>Q?vec2(1.,Q/R):vec2(R/Q,1.);uv=(uv-.5)*k+.5;vec3 c=texture(t,clamp(uv,.002,.998)).rgb;
 float gap=smoothstep(open*.5+.06,open*.5-.02,abs(f-.5)-.5+open);gap=step(1.-open*.62,abs(f-.5)*2.);c=mix(c,mix(uBlue,vec3(1.),.0),gap);o=vec4(c,1.);}`;
export class Photo {
  private gl?: GL; private tex?: WebGLTexture; private src?: HTMLImageElement; private host?: HTMLElement; private k = 0; private t = 0; private p = { x: 0, y: 0, vx: 0, k: 0, on: false }; private I = new Float32Array(16); private ii = 0; private size: [number, number] = [1, 1];
  constructor(root: HTMLElement) {
    root.addEventListener('pointerover', e => { const f = (e.target as HTMLElement).closest?.<HTMLElement>('.pic,.cards .lk,.shot'), i = f?.querySelector<HTMLImageElement>('.pic.on img') ?? (f?.classList.contains('on') ? f.querySelector('img') : null); if (i && i !== this.src) this.take(i, e); else if (i) this.p.on = true; else this.p.on = false; });
    root.addEventListener('pointermove', e => { if (!this.host) return; const b = this.host.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; this.p.vx += (Math.abs(x - this.p.x) - this.p.vx) * .3; if (Math.abs(x - this.p.x) > 30) this.hit(x, .5); this.p.x = x; this.p.y = y; }, { passive: true });
    root.addEventListener('pointerdown', () => { if (this.host && this.p.on) this.hit(this.p.x, 1.6); }); root.addEventListener('pointerleave', () => { this.p.on = false; });
  }
  private hit(x: number, k: number) { this.I.set([x, this.t, k, 0], this.ii * 4); this.ii = (this.ii + 1) % 4; }
  private take(i: HTMLImageElement, e: PointerEvent) {
    try { this.gl ??= new GL(); } catch { return; } const g = this.gl.g, b = i.parentElement!.getBoundingClientRect(); if (b.width < 90) return; this.tex ??= g.createTexture()!; g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, i); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    this.src = i; this.host = i.parentElement!; this.size = [i.naturalWidth, i.naturalHeight]; this.k = 0; this.I.fill(0); this.p.x = e.clientX - b.left; this.p.y = e.clientY - b.top; this.p.on = true; this.gl.el.className = 'photogl'; this.host.append(this.gl.el); this.hit(this.p.x, .8);
  }
  frame(dt: number) {
    if (!this.host || !this.gl || !this.src) return; dt = Math.min(dt, .05); this.t += dt; if (!this.host.isConnected) { this.drop(); return; } const p = this.p, a = 1 - Math.exp(-dt * 9); this.k += ((p.on ? 1 : 0) - this.k) * a; p.k += ((p.on ? 1 : 0) - p.k) * a; p.vx *= Math.exp(-dt * 5); if (!p.on && this.k < .012) { this.drop(); return; }
    this.gl.fit(); const { g, w, h } = this.gl, { p: P, u } = this.gl.prog('photo', VS, FS); g.viewport(0, 0, this.gl.el.width, this.gl.el.height); g.useProgram(P); g.bindTexture(g.TEXTURE_2D, this.tex!); g.uniform2f(u.uS, w, h); g.uniform2f(u.uC, ...this.size); g.uniform4f(u.uP, p.x, p.y, p.k, 9 + Math.min(20, p.vx * 1.4)); g.uniform4fv(u.uI, this.I); g.uniform1f(u.uT, this.t); g.uniform1f(u.uK, this.k); g.uniform3fv(u.uBlue, rgb(NET.blue)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
  drop() { this.gl?.el.remove(); this.src = undefined; this.host = undefined; }
}
