// 布格拉的夜灯：路灯、红蓝霓虹、远处的窗光和地面光斑。楼房和道路由城市引擎画。镜头进到九十公里内才加载，离开二十秒后全部释放。
import * as THREE from 'three';
import type { Mount, World, WorldModule } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import type { Lights } from './lights.ts';

const SITE = 'bugela:', SEE = 90000, REST = 20, NEAR = 1500, VS = /* glsl */`
#include <common>
attribute vec4 aL;attribute float aI;uniform float uPx;varying vec3 vC;varying highp vec3 eRel;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float D=max(-mv.z,1.),p=uPx*D,s=clamp(.8/p,2.,14.),k=aL.w>1.5?smoothstep(220.,800.,D):aL.w>.5?smoothstep(4500.,11000.,D):1.;vC=aL.rgb*min(aI*k*.55/(p*p*s*s*.2),mix(1.6,5.,smoothstep(80.,900.,D)));mv.z+=min(D*.012,40.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_PointSize=s;gl_Position=k>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.);}`, FS = /* glsl */`
varying vec3 vC;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q),on=nightF(normalize(eRel+uCam));if(r>1.||on<=0.)discard;gl_FragColor=vec4(vC*on*(exp(-r*9.)+.10*(1.-r)*(1.-r))*airT(eRel),1.);}`, PV = /* glsl */`
#include <common>
attribute vec4 aP;attribute vec3 aC;varying vec2 vQ;varying vec3 vC;varying highp vec3 eRel;
void main(){vQ=position.xz;vec4 mv=modelViewMatrix*vec4(aP.xyz+vec3(position.x*aP.w,.25,position.z*aP.w),1.);float D=-mv.z;/* 近处由引擎的灯照亮，两边互相淡入淡出 */vC=aC*smoothstep(450.,1400.,length(mv.xyz));mv.xyz*=1.-min(.004,.8/max(D,1.));eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`, PF = /* glsl */`
varying vec2 vQ;varying vec3 vC;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){float r=dot(vQ,vQ),on=nightF(normalize(eRel+uCam));if(r>1.||on<=0.)discard;float k=pow(1.+r*6.,-1.5)*(1.-r)*(1.-r)*(1.-r);gl_FragColor=vec4(vC*k*on*.034*airT(eRel),1.);}`;
const mat = (v: string, f: string, u = {}) => new THREE.ShaderMaterial({ uniforms: { ...LU, ...u }, vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
let w: World, ch = 0, idle = 0, busy = false, gen = 0, have = -1, count = 0, pts: THREE.ShaderMaterial | undefined, pool: THREE.ShaderMaterial | undefined, main: Mount | undefined, geo: THREE.BufferGeometry[] = [], list: { m: Mount; x: number; z: number }[] = [];
/** 灯只在这几章变：内战打坏南区，之后重建 */
const era = (c: number) => c >= 1066 ? 1066 : c >= 1061 ? 1061 : c >= 313 ? 630 : 0;
const QUAD = new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]);
function shut() { gen++; main?.dispose(); for (const p of list) p.m.dispose(); for (const g of geo) g.dispose(); pts?.dispose(); pool?.dispose(); main = pts = pool = undefined; list = []; geo = []; have = -1; count = 0; }
function build(q: Lights, e: number) {
  shut(); have = e; pts = mat(VS, FS, { uPx: { value: 1e-3 } }); pool = mat(PV, PF); const c = w.site(SITE), n = q.pts.length / 8; count = n; void c;
  const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(q.pts, 8); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aI', new THREE.InterleavedBufferAttribute(b, 1, 3)); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9500); geo.push(g);
  const o = new THREE.Points(g, pts); o.renderOrder = 10; o.userData.noShadow = true; main = w.mount(o, SITE, 0, q.y, 0, { radius: 9500, castShadow: false, minPx: 2 });
  for (const p of q.pools) { const d = p.data; for (let i = 0; i < d.length; i += 8) { d[i] -= p.x; d[i + 2] -= p.z; } const e = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(d, 8); e.setAttribute('position', new THREE.BufferAttribute(QUAD, 3)); e.setIndex([0, 1, 2, 0, 2, 3]); e.setAttribute('aP', new THREE.InterleavedBufferAttribute(b, 4, 0)); e.setAttribute('aC', new THREE.InterleavedBufferAttribute(b, 3, 4)); e.instanceCount = d.length / 8; e.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 800); geo.push(e); const o = new THREE.Mesh(e, pool); o.renderOrder = 9; o.userData.noShadow = true; o.castShadow = o.receiveShadow = false; const m = w.mount(o, SITE, p.x, q.y, p.z, { radius: 800, castShadow: false, minPx: 30 }); m.visible = false; list.push({ m, x: p.x, z: p.z }); }
}
const mod: WorldModule = {
  id: 'bugela', init(q) { w = q; }, setChapter(c) { ch = c; },
  update(_w, dt) {
    const f = w.site(SITE), p = f.toLocal(w.camera.pos), e = era(ch), far = Number.isNaN(p[0]) ? Infinity : Math.hypot(p[0], p[1], p[2]); if (far > SEE || !e) { if (have < 0) return; idle += dt; if (main) main.visible = false; for (const q of list) q.m.visible = false; if (idle > REST) shut(); return; } idle = 0;
    if (have !== e && !busy) { busy = true; w.jobs.run<Lights>('scenes:bugelalights', { ch: e }, { priority: 20 }).then(q => w.jobs.upload(() => { busy = false; if (era(ch) === e) build(q, e); }, 8)).catch(x => { busy = false; have = e; console.error('布格拉夜灯', x); }); }
    if (!main || !pts) return; const s = w.sun, B = f.basis(0, 0), dark = B[3] * s[0] + B[4] * s[1] + B[5] * s[2] < .06; main.visible = dark; pts.uniforms.uPx.value = Math.tan(w.camera.fovY / 2) / (w.camera.viewH / 2); for (const q of list) q.m.visible = dark && Math.hypot(Math.max(0, Math.abs(q.x - p[0]) - 512), p[1] - 1200, Math.max(0, Math.abs(q.z - p[2]) - 512)) < NEAR;
  },
  trim(l) { if (l > 1) shut(); },
  stats: (): Record<string, number> => have < 0 ? {} : { 布格拉灯点: count, 布格拉光斑块: list.filter(q => q.m.visible).length }, dispose: shut,
};
export default mod;
