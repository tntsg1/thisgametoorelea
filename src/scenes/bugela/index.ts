// 布格拉的夜灯：远处看得见的路灯、红蓝霓虹和窗光。近处照亮街道的光由引擎统一算，楼房和道路由城市引擎画。镜头进到九十公里内才加载，离开二十秒后全部释放。
import * as THREE from 'three';
import type { Mount, World, WorldModule } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { POST, noPost } from '../city/material.ts';
import { G, HALF, N } from './haze.ts';
import type { Lights } from './lights.ts';

/** 城的中心，和场地规划的 CENTER 一致 */
const MID = [300, 300], SITE = 'bugela:', SEE = 90000, REST = 20, VS = /* glsl */`
#include <common>
attribute vec4 aL;attribute float aI;uniform float uPx;varying vec3 vC;varying highp vec3 eRel;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float D=max(-mv.z,1.),p=uPx*D,s=clamp(.8/p,2.,14.),k=aL.w>1.5?smoothstep(220.,800.,D):aL.w>.5?smoothstep(4500.,11000.,D):mix(.2,1.,smoothstep(450.,1400.,D))*mix(1.,.24,smoothstep(1600.,6000.,D));vC=aL.rgb*min(aI*k*.55/(p*p*s*s*.2),mix(1.6,5.,smoothstep(80.,900.,D)));mv.z+=min(D*.012,40.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_PointSize=s;gl_Position=k>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.);}`, FS = /* glsl */`
varying vec3 vC;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q),on=nightF(normalize(eRel+uCam));if(r>1.||on<=0.)discard;gl_FragColor=vec4(vC*on*(exp(-r*9.)+.10*(1.-r)*(1.-r))*airT(eRel),1.);}`;
const HV = /* glsl */`
#include <common>
varying vec2 vH;varying highp vec3 eRel;varying float vK;
void main(){vH=uv;vec4 mv=modelViewMatrix*vec4(position,1.);float D=max(-mv.z,1.);vK=smoothstep(350.,1500.,D);mv.z+=min(D*.006,25.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`, HF = /* glsl */`
uniform sampler2D uHz;varying vec2 vH;varying highp vec3 eRel;varying float vK;
${COMMON}
#include <lighting>
void main(){float on=nightF(normalize(eRel+uCam));if(on<=0.||vK<=0.)discard;vec3 c=texture2D(uHz,vH).rgb;gl_FragColor=vec4(c*c*.022*vK*on*airT(eRel),1.);}`;
const mat = (v: string, f: string, u = {}) => new THREE.ShaderMaterial({ uniforms: { ...LU, ...u }, vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
let w: World, ch = 0, idle = 0, busy = false, gen = 0, have = -1, count = 0, pts: THREE.ShaderMaterial | undefined, main: Mount | undefined, geo: THREE.BufferGeometry[] = [], hz: THREE.ShaderMaterial | undefined, tex: THREE.DataTexture | undefined;
/** 灯只在这几章变：内战打坏南区，之后重建 */
const era = (c: number) => c >= 1066 ? 1066 : c >= 1061 ? 1061 : c >= 313 ? 630 : 0;
/** 招牌图集：0 没有，1 正在画，2 换上了 */
let art = 0;
function hangUp() { if (art) return; art = 1; w.jobs.run<ImageBitmap>('scenes:posters', 0, { priority: 30 }).then(b => w.jobs.upload(() => { const t = new THREE.Texture(b); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; noPost(); POST.value = t; art = 2; }, 6)).catch(x => { art = 0; console.error('布格拉招牌', x); }); }
function shut() { gen++; main?.dispose(); for (const g of geo) g.dispose(); pts?.dispose(); hz?.dispose(); tex?.dispose(); main = pts = hz = tex = undefined; geo = []; have = -1; count = 0; }
function build(q: Lights, e: number) {
  shut(); have = e; pts = mat(VS, FS, { uPx: { value: 1e-3 } }); const n = q.pts.length / 8; count = n;
  const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(q.pts, 8); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aI', new THREE.InterleavedBufferAttribute(b, 1, 3)); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9500); geo.push(g);
  tex = new THREE.DataTexture(q.haze.rgb, N, N, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; hz = mat(HV, HF, { uHz: { value: tex } });
  const h = new THREE.PlaneGeometry(1, 1, G - 1, G - 1), P = h.attributes.position as THREE.BufferAttribute, U = h.attributes.uv as THREE.BufferAttribute, C = MID; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = j * G + i; P.setXYZ(k, C[0] - HALF + 2 * HALF * i / (G - 1), q.haze.y[k] + 4, C[1] - HALF + 2 * HALF * j / (G - 1)); U.setXY(k, i / (G - 1), j / (G - 1)); } h.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9500); geo.push(h); const lay = new THREE.Mesh(h, hz); lay.renderOrder = 9; lay.frustumCulled = false; lay.userData.noShadow = true;
  const o = new THREE.Points(g, pts); o.add(lay); o.renderOrder = 10; o.userData.noShadow = true; main = w.mount(o, SITE, 0, q.y, 0, { radius: 9500, castShadow: false, minPx: 2 });
}
const mod: WorldModule = {
  id: 'bugela', init(q) { w = q; }, setChapter(c) { ch = c; },
  update(_w, dt) {
    const f = w.site(SITE), p = f.toLocal(w.camera.pos), e = era(ch), far = Number.isNaN(p[0]) ? Infinity : Math.hypot(p[0], p[1], p[2]); if (far > SEE || !e) { if (have < 0) return; idle += dt; if (main) main.visible = false; if (idle > REST) { shut(); if (art === 2) { noPost(); art = 0; } } return; } idle = 0; hangUp();
    if (have !== e && !busy) { busy = true; w.jobs.run<Lights>('scenes:bugelalights', { ch: e }, { priority: 20 }).then(q => w.jobs.upload(() => { busy = false; if (era(ch) === e) build(q, e); }, 8)).catch(x => { busy = false; have = e; console.error('布格拉夜灯', x); }); }
    if (!main || !pts) return; const s = w.sun, B = f.basis(0, 0), dark = B[3] * s[0] + B[4] * s[1] + B[5] * s[2] < .06; main.visible = dark; pts.uniforms.uPx.value = Math.tan(w.camera.fovY / 2) / (w.camera.viewH / 2);
  },
  trim(l) { if (l > 1) shut(); },
  stats: (): Record<string, number> => have < 0 ? {} : { 布格拉灯点: count }, dispose: shut,
};
export default mod;
