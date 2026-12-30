// 剖面：在地面和建筑上挖开一个盒子，画出坑壁和坑底，并让镜头可以进到坑里。
import * as THREE from 'three';
import type { Cut } from '../../contracts/world.ts';
import { site, type SiteFrame, type V3 } from '../shared/geo.ts';
import { len } from '../shared/vec.ts';
import { MATS } from './ground.glsl.ts';
import { EU } from './lighting.ts';
import { COMMON } from './shared.ts';
const VS = 'in float top;out vec3 vR,vP;out float vT;flat out vec3 vNn;void main(){vP=position;vT=top;vNn=mat3(modelMatrix)*normal;vec4 p=modelMatrix*vec4(position,1.);vR=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
const m = (n: string) => MATS.indexOf(n);
/** 坑壁：表土、心土、黏土、风化岩、基岩，层界随噪声起伏；颜色用固定的剖面色，纹理用实拍材质 */
const FS = COMMON + /* glsl */`
in vec3 vR,vP;in float vT;flat in vec3 vNn;uniform sampler2DArray tMA,tMN;uniform sampler2D tN;uniform vec4 uAvg[${MATS.length}];uniform float uMatOn,uMatS;out vec4 oC;
#include <lighting>
vec3 lay(int id,vec2 q,vec3 c,out float r){vec2 u=q/uAvg[id].w;vec3 t=texture(tMA,vec3(u,id)).rgb/uAvg[id].rgb;r=uMatS>.5?texture(tMN,vec3(u,id+${MATS.length})).y:texture(tMN,vec3(u,id)).w;return c*mix(vec3(1),clamp(t,.3,2.2),uMatOn*.85);}
void main(){vec3 N=normalize(vNn);bool aq=dot(vNn,vNn)>2.;bool fl=dot(N,normalize(vR+uCam))>.7;float d=max(0.,vT-vP.y);vec2 q=fl?vP.xz:vec2(vP.x+vP.z,vP.y);
 vec4 n=texture(tN,vec2(q.x,q.y*.6)/64.),n2=texture(tN,q/vec2(23.,7.));float w=d+(n.x-.5)*min(d,5.)*1.1+(n2.y-.5)*min(d,2.)*.5,r=.9;vec3 c;
 if(aq){float k=exp(-d*.45);c=mix(vec3(.018,.034,.036),vec3(.050,.092,.092),k)*(.92+.16*n.x);r=.35;}else if(fl)c=lay(${m('gravel')},q,vec3(.20,.17,.135)*mix(.5,1.,smoothstep(1.,3.,d)) /* 只挖平一点的，接近原来的地面 */,r)*(.8+.4*n.x);
 else if(w<.55)c=lay(${m('dirt')},q,vec3(.075,.052,.034),r);else if(w<4.)c=lay(${m('dirt')},q,vec3(.190,.140,.092),r)*(.8+.4*n2.x);else if(w<11.)c=lay(${m('mud')},q,vec3(.235,.172,.112),r)*(.85+.3*n2.y);
 else if(w<24.)c=lay(${m('gravel')},q,mix(vec3(.225,.180,.130),vec3(.17,.155,.14),smoothstep(11.,24.,w)),r)*(.75+.5*n2.x);else{float b=sin(w*1.9+n.y*7.)*.5+.5;c=lay(${m('cliff')},q,mix(vec3(.135,.130,.125),vec3(.185,.170,.150),b),r);}
 if(!fl&&!aq){float e=min(min(abs(w-.55),abs(w-4.)),min(abs(w-11.),abs(w-24.)));c*=mix(.62,1.,smoothstep(0.,.10+.02*d,e));}
 if(uCutT<-.5)c*=mix(1.,.3,smoothstep(.5,4.,d)); /* 整块剖开的山和土：侧壁压暗，只让剖面说话 */vec3 up=normalize(vR+uCam);oC=vec4(air(shade(c,N,up,-normalize(vR),max(.75,r),.04,1.,vR),vR),1.);}`;
export class CutAway {
  cut?: Cut; readonly mesh: THREE.Mesh; private f?: SiteFrame; private c: V3 = [0, 0, 0]; private h: V3 = [1, 1, 1]; private b: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1]; private w: V3 = [0, 0, 0]; private surf = 0;
  constructor(u: Record<string, THREE.IUniform>, private heightAt: (f: SiteFrame, x: number, z: number) => number) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp sampler2DArray;\n' + FS, uniforms: u })); this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
  }
  set(c: Cut | undefined) {
    this.cut = c; EU.uCutOn.value = c ? 1 : 0; EU.uCutT.value = c?.tone === 'white' ? 1 : c?.tone === 'solid' ? -1 : 0; this.mesh.visible = false; if (!c?.see) EU.uSee.value.w = 1e9; if (!c) return; const [x0, y0, z0, x1, y1, z1] = c.box, f = this.f = site(c.siteKey), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; this.c = [cx, cy, cz]; this.h = [Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2]; this.b = f.basis(cx, cz); this.w = f.toWorld(cx, cy, cz);
    this.surf = Math.min(this.h[1], this.heightAt(f, cx, cz) - cy); EU.uCutS.value.set(this.h[0], this.h[1], this.h[2], this.surf / this.h[1]); { const b = c.bore; b ? EU.uBore.value.set(b[0] - cx, b[1] - cz, b[2], b[3] - cy) : EU.uBore.value.set(0, 0, 0, 0); } if (c.walls !== false) this.build();
  }
  private build() {
    const [hx, hy, hz] = this.h, [cx, cy, cz] = this.c, wet = (this.cut?.wet ?? -1e9) - cy, P: number[] = [], T: number[] = [], N: number[] = [], I: number[] = [], top = (x: number, z: number) => Math.min(hy, this.heightAt(this.f!, cx + x, cz + z) - cy + .04), /* 只是把高出来的地面铲平时，铲到盒底以下一点：楼里的地面和盒底差不多高，铲得一样平会盖住它 */ bot = -hy - (this.surf + hy < 3 ? .35 : 0);
    const side = (a: V3, b: V3, n: V3) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), s = Math.max(4, Math.min(200, Math.ceil(L / .8))), o = P.length / 3; for (let i = 0; i <= s; i++) { const k = i / s, x = a[0] + (b[0] - a[0]) * k, z = a[2] + (b[2] - a[2]) * k, g = top(x, z), aq = g < wet && wet < hy, t = aq ? wet : g, q = aq ? 2 : 1 /* 法线加长一倍，着色器里认作水 */; P.push(x, Math.max(bot, t), z, x, bot, z); T.push(t, t); for (let j = 0; j < 2; j++) N.push(n[0] * q, n[1], n[2] * q); if (i) { const q = o + i * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); } } };
    const q0 = this.cut?.bare; if (q0 !== 1) side([-hx, 0, -hz], [hx, 0, -hz], [0, 0, 1]); if (q0 !== 2) side([hx, 0, -hz], [hx, 0, hz], [-1, 0, 0]); if (q0 !== 3) side([hx, 0, hz], [-hx, 0, hz], [0, 0, -1]); if (q0 !== 0) side([-hx, 0, hz], [-hx, 0, -hz], [1, 0, 0]);
    // 坑底：地形比坑底还低的地方跟着地形走，藏在土下面；高的地方就是挖平了的地面
    const o = P.length / 3, n = 40; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = hx * (i / n * 2 - 1), z = hz * (j / n * 2 - 1); P.push(x, Math.min(bot, top(x, z) - .1), z); T.push(this.surf); N.push(0, 1, 0); if (i && j) { const q = o + j * (n + 1) + i; I.push(q - n - 2, q - 1, q - n - 1, q - n - 1, q - 1, q); } }
    const g = this.mesh.geometry; g.dispose(); const q = this.mesh.geometry = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('top', new THREE.Float32BufferAttribute(T, 1)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setIndex(I); this.mesh.visible = true;
  }
  /** 地形重建（换时代）后重新贴合坑沿 */
  refresh() { if (this.cut) this.set(this.cut); }
  update(p: V3) {
    if (!this.cut) return; const b = this.b, w = this.w, h = this.h, t = [w[0] - p[0], w[1] - p[1], w[2] - p[2]], r = [0, 1, 2].map(i => [b[i * 3] / h[i], b[i * 3 + 1] / h[i], b[i * 3 + 2] / h[i]]), d = r.map(k => -(k[0] * t[0] + k[1] * t[1] + k[2] * t[2]));
    EU.uCutM.value.set(r[0][0], r[0][1], r[0][2], d[0], r[1][0], r[1][1], r[1][2], d[1], r[2][0], r[2][1], r[2][2], d[2], 0, 0, 0, 1); this.mesh.matrix.set(b[0], b[3], b[6], t[0], b[1], b[4], b[7], t[1], b[2], b[5], b[8], t[2], 0, 0, 0, 1);
  }
  private seen: number[] = [];
  /** 城市的切面跟着镜头转。返回 true：和上次重画阴影时相比已经动了不少 */
  sweep(p: V3): boolean {
    const s = this.cut?.see; if (!s) { const was = this.seen.length > 0; this.seen = []; return was; } const f = this.f!, b = f.basis(s.at[0], s.at[2]), w = f.toWorld(...s.at), t = [w[0] - p[0], w[1] - p[1], w[2] - p[2]], n = [0, 1, 2].map(i => b[i] * s.n[0] + b[6 + i] * s.n[1]), dot = (a: number[], c: number[]) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    EU.uSee.value.set(n[0], n[1], n[2], dot(n, t)); const u = [b[3], b[4], b[5]]; EU.uSeeU.value.set(u[0], u[1], u[2], dot(u, t)); EU.uSeeT.value = dot([u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], t); const k = [s.n[0] * 900, s.n[1] * 900, s.at[0], s.at[2], s.at[1] * 3]; if (this.seen.length && k.every((v, i) => Math.abs(v - this.seen[i]) < 30)) return false; this.seen = k; return true;
  }
  private q: V3 = [0, 0, 0];
  /** 盒内的地面就是坑底；盒外返回 undefined */
  ground(d: V3): number | undefined { if (!this.cut) return; const q = this.f!.toLocal(d, this.q); return Math.abs(q[0] - this.c[0]) < this.h[0] && Math.abs(q[2] - this.c[2]) < this.h[2] && this.surf > -this.h[1] ? this.c[1] - this.h[1] : undefined; }
  /** 在坑里时把镜头挡在坑壁以内；不在坑里返回 undefined */
  hold(p: V3): V3 | undefined { if (!this.cut) return; const f = this.f!, q = f.toLocal(p, this.q), [cx, cy, cz] = this.c, [hx, hy, hz] = this.h, m = Math.min(.5, hx * .2, hz * .2), x = q[0] - cx, z = q[2] - cz, pad = 6; if (!(Math.abs(x) < hx + pad && Math.abs(z) < hz + pad) || q[1] > cy + this.surf - .5 || q[1] < cy - hy - 40) return; const X = Math.max(m - hx, Math.min(hx - m, x)), Z = Math.max(m - hz, Math.min(hz - m, z)), Y = Math.max(q[1], cy - hy + 1.2); return X === x && Z === z && Y === q[1] ? [...p] : f.toWorld(cx + X, Y, cz + Z); }
  /** 世界坐标是否被挖掉 */
  inside(p: V3) { if (!this.cut) return false; const q = this.f!.toLocal(p, this.q); return Math.abs(q[0] - this.c[0]) < this.h[0] && Math.abs(q[1] - this.c[1]) < this.h[1] && Math.abs(q[2] - this.c[2]) < this.h[2]; }
  /** 以世界坐标 w 为中心、水平半径 r、海拔 lo 到 hi 的一块是否整个在盒子里 */
  holds(w: V3, r: number, lo: number, hi: number) { if (!this.cut) return false; const q = this.f!.toLocal(w, this.q), [cx, cy, cz] = this.c, [hx, hy, hz] = this.h; return Math.abs(q[0] - cx) + r < hx && Math.abs(q[2] - cz) + r < hz && lo > cy - hy && hi < cy + hy; }
  /** 包围球是否碰到盒子 */
  near(w: V3, r: number) { const s = this.cut?.see; if (s) { const c = this.f!.toWorld(...s.at); if (len([w[0] - c[0], w[1] - c[1], w[2] - c[2]]) < s.r + r) return true; } return !!this.cut && len([w[0] - this.w[0], w[1] - this.w[1], w[2] - this.w[2]]) < r + Math.hypot(...this.h); }
}
