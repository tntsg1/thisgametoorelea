// 理想城天上来往的飞行器和路面上的磁悬浮汽车。近处是有造型的模型（三种飞行器、列车车厢、磁悬浮汽车，各一次绘制），吃引擎的阳光、阴影和天光；远处白天是一小条车身，夜里每辆是一道细光，去的一边冷白、回的一边品红，前后连成两股线（421）。
// 位置都由路线和时刻算出来：远处的在着色器里算，近处的在主线程里算，两边是同一套算法，过渡时不会跳。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { LU, cutKey } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { DECK as LX } from '../city/sites/lixiang/plan.ts';
import type { Craft } from './craft.ts';
import { KEY as LXK } from './holo.ts';
import { Kind, PW, SEATS, clocks, type Fleet } from './routes.ts';

export const EARTH = 6371000;
/** 城市坐标 → 相对城心。和 holo.ts 的 spot 只差几厘米，每帧要算几百次，所以用近似式 */
export function bend(x: number, y: number, z: number, o: Float32Array | number[], i = 0, DECK = LX) { const k = 1 + y / EARTH; o[i] = x * k; o[i + 1] = y - DECK - (x * x + z * z) / (2 * EARTH) * k; o[i + 2] = z * k; }
/** 漆色只有白和深灰，深浅略有不同 */
const TINT: [number, number, number][] = [[.74, .76, .78], [.82, .83, .84], [.62, .65, .68], [.78, .79, .80], [.070, .076, .084], [.045, .050, .056], [.10, .108, .118]];
/** 两条车道的灯色：1 冷白，0 品红 */
const LANE = /* glsl */`vec3 lane(float s){return s>.5?vec3(.55,.78,1.):vec3(BACK);}`, back = (o?: Town) => o?.back ?? '1.,.045,.42';
/** 不写就是理想城。清泉市的外墙车道用同一套车和同一套算法 */
export interface Town { key: string; /** 街面海拔 */ deck: number; /** 回程车道的灯色，写成 GLSL 的三个数 */ back: string; /** 近处最多画几辆：五种车 */ cap: number[]; /** 最密的时候近处至少看多远 */ min: number; /** 离坐标原点最远多少米，不写是两万一 */ reach?: number }
/** 三种飞行器：长、高、头灯和尾灯的前后位置与高度 */
const POSE = /* glsl */`
uniform highp sampler2D tPath;uniform float uAt[ROUTES];
vec4 pt(float i){int k=int(iA.x+mod(i,iA.y)+.5);return texelFetch(tPath,ivec2(k%${PW},k/${PW}),0);}
void pose(out vec3 P,out vec3 D,out vec3 R,out float way){float s=mod(iA.z+uAt[int(iA.w+.5)],iA.y),j=floor(s),f=s-j,g=f*f,h=g*f;vec4 b4=pt(j);way=b4.w;vec3 a=pt(j-1.).xyz,b=b4.xyz,c=pt(j+1.).xyz,d=pt(j+2.).xyz;
 P=(-.5*h+g-.5*f)*a+(1.5*h-2.5*g+1.)*b+(-1.5*h+2.*g+.5*f)*c+(.5*h-.5*g)*d;D=normalize((-1.5*g+2.*f-.5)*a+(4.5*g-5.*f)*b+(-4.5*g+4.*f+.5)*c+(1.5*g-f)*d);vec2 e=normalize(c.xz-b.xz);R=vec3(-e.y,0.,e.x);P+=R*iB.y;P.y+=iB.x;
 float k=1.+P.y/${EARTH}.;P=vec3(P.x*k,P.y-(DECK_Y)-dot(P.xz,P.xz)/${EARTH * 2}.*k,P.z*k);}`;

const VS = /* glsl */`
#include <common>
attribute vec4 iA,iB;varying highp vec3 eRel;varying vec2 vQ;flat varying vec4 vC;flat varying vec4 vB;uniform float uPix,uNear;uniform vec3 uLen[5],uLamp[5];uniform vec2 uGlow;uniform vec3 uSun;uniform vec3 uTint[${TINT.length}];
${POSE}
${LANE}
void main(){
 vec3 P,D,R;float way;pose(P,D,R,way);bool rail=iB.z>2.5&&iB.z<3.5;vec3 lc=rail?vec3(.86,.93,1.):lane(way);int k=int(iB.z+.5);float id=position.z,sd=iB.w;vec3 up=normalize(P+vec3(0.,${EARTH}.,0.));float ng=1.-smoothstep(-.09,.05,dot(normalize((viewMatrix*vec4(uSun,0.)).xyz),normalize((modelViewMatrix*vec4(up,0.)).xyz)));
 vec3 c=(modelViewMatrix*vec4(P,1.)).xyz;float dist=max(length(c),1.),px=uPix*dist;vec3 V=-c/dist,dv=normalize((modelViewMatrix*vec4(D,0.)).xyz),uv_=(modelViewMatrix*vec4(up,0.)).xyz;float along=dot(V,dv);vC=vec4(0.);vB=vec4(0.);vQ=position.xy;vec3 L=uLen[k],q;
 if(id<1.5){ // 车头、车尾的灯：对着镜头的一小团光，越正对越亮
  if(ng<.02&&dist>2500.||rail&&iB.w!=(id<.5?0.:5.)){/* 列车只有第一节亮车头灯、最后一节亮车尾灯 */gl_Position=vec4(2.);return;}bool hd=id<.5;float r=hd?.36:.28,w=max(r*2.6,px*1.1),e=hd?.12+2.2*pow(max(along,0.),3.):.16+.7*max(-along,0.);vec3 col=hd?mix(lc,vec3(1.),.25):lc;
  if(k==2)e*=.45;e*=mix(.30,1.,smoothstep(25.,140.,dist));/* 近处模型自己有灯 */vC=vec4(col*e*mix(uGlow.x*.35,uGlow.y,ng)*min(1.,r*r*6.8/(w*w)),1.);q=c+dv*(hd?-uLamp[k].x:-uLamp[k].y)+uv_*uLamp[k].z+vec3(position.xy*w,0.);
 }else{ // 车身：白天是一小条漆面；夜里是一道细光，离得远时往后拖长，前后接成线。离得近时交给模型
  float fade=smoothstep(uNear*.95,uNear,dist);vec3 s=cross(dv,V);float sl=length(s);s=s/max(sl,.05);float tail=rail?0.:ng*min(px*34.,mix(62.,130.,smoothstep(900.,2600.,dist)))*(k==2?.45:1.),hl=L.x*.5+tail*.5,hw=mix(L.y*.5,rail?.30:.11,ng),wx=max(hl,px*.7),wy=max(hw,px*.60),en=(hw/wy)*(hl/wx);
  if(fade<=0.&&ng<=0.){gl_Position=vec4(2.);return;}
  /* 一两个像素宽的线按面积算会暗得看不见，补到和窗光差不多；十公里外渐渐淡掉 */vC=vec4(lc*uGlow.y*(k==2?1.2:2.4)*ng*min(1.,en*9.)*(fade<=0.?0.:1.),rail?3.:2.);vB=vec4(uTint[rail?1:int(mod(sd,${TINT.length}.))],(1.-ng)*en*fade);q=c+uv_*L.y*.5-dv*tail*.5+dv*position.x*wx+s*position.y*wy;
 }
 eRel=(q-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*vec4(q,1.);}`;
const FS = /* glsl */`
varying highp vec3 eRel;varying vec2 vQ;flat varying vec4 vC;flat varying vec4 vB;
${COMMON}
#include <lighting>
void main(){vec3 e;float a=0.;if(vC.a<1.5){float r=dot(vQ,vQ);if(r>1.)discard;e=vC.rgb*(exp(-r*7.)-.0009);}
 else{float b=smoothstep(-1.,vC.a>2.5?-.9:.6,vQ.x)*(1.-smoothstep(.93,1.,vQ.x));e=vC.rgb*b*(1.-smoothstep(.4,1.,abs(vQ.y)));if(vB.a>0.){vec3 up=normalize(eRel+uCam);Sky s=skyAt(eRel,up);a=vB.a;float f=1.-smoothstep(.55,1.,abs(vQ.x));a*=f;e+=a*vB.rgb*.3183*(s.sun*max(0.,s.mu*.6+.12)+s.sky*(.8+.3*vQ.y));}}
 vec3 T,L=airTo(eRel,gl_FragCoord.xy*uVp,jitN(),T);gl_FragColor=vec4(e*T+L*a,a);}`;

/** 近处模型用的材质：顶点里带颜色、粗糙度、金属度、发光 */
export function craftMaterial(gain: { value: THREE.Vector2 }, /** 顶点里额外的几步：法线、位置 */ more: [string, string, string] = ['', '', ''], uniforms: Record<string, THREE.IUniform> = {}, town?: Town): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.name = '飞行器'; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uCg: gain }, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aC,aK,iQ;varying vec4 vCc;varying vec3 vCk;flat varying vec3 vCt;flat varying vec3 vCn;\n${LANE.replace('BACK', back(town))}\n${more[0]}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vCc=aC;vCk=aK.xyz;vCt=iQ.rgb;vCn=lane(iQ.w);' + more[1]).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + more[2]);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vCc;varying vec3 vCk;flat varying vec3 vCt;flat varying vec3 vCn;uniform vec2 uCg;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 cC=vCc.rgb*vCc.rgb;diffuseColor.rgb=vCk.x>.01?vec3(.03):cC*mix(vec3(1.),vCt,vCk.z);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vCc.a;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vCk.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if(vCk.x>.01)totalEmissiveRadiance=cC*mix(vec3(1.),vCn,vCk.z)*vCk.x*mix(uCg.x*vCk.x,uCg.y,e_nightF(normalize(eRel+uCam)));\n else{/* 夜里四周都是发光的楼 */vec3 uW=normalize(eRel+uCam);totalEmissiveRadiance=diffuseColor.rgb*vec3(.80,.92,1.)*uCg.y*e_nightF(uW)*(.026-.012*dot(inverseTransformDirection(normal,viewMatrix),uW));}');
  }; m.customProgramCacheKey = () => '飞行器' + (town?.key ?? '') + more.join('').length + cutKey(m); return m;
}
export function craftGeometry(c: Craft): THREE.InstancedBufferGeometry { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.n, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(c.c, 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(c.k, 4, true)); g.setIndex(new THREE.BufferAttribute(c.i, 1)); return g; }

const RN = 760, CAPS = [170, 24, 130, 48, 260];
/** 灯的亮度：白天、夜里 */ export const LIGHT = { value: new THREE.Vector2(.9, .05) };
export class Traffic {
  private far: { g: THREE.InstancedBufferGeometry; a: number; n: number; x: number; y: number; z: number; r: number; whole?: boolean; cur: number }[] = []; private tex: THREE.DataTexture; private near: { m: THREE.InstancedMesh; q: THREE.InstancedBufferAttribute; n: number }[]; private mounts: Mount[] = []; private mat: THREE.MeshStandardMaterial; private fm: THREE.ShaderMaterial;
  private at: Float32Array; private cand: number[] = []; private isIn: Uint8Array; private R = RN; private glow = LIGHT; bytes = 0; shown = 0; total = 0; private o = new Float32Array(12);
  private key: string; private deck: number;
  constructor(private w: World, private F: Fleet, craft: Craft[], private town?: Town) {
    const KEY = this.key = town?.key ?? LXK, DECK = this.deck = town?.deck ?? LX, CAP = town?.cap ?? CAPS;
    const n = this.total = F.n, q = F.seats, A = new Float32Array(n * 4), B = new Float32Array(n * 4); this.isIn = new Uint8Array(n); for (let i = 0; i < n; i++) { const k = i * SEATS; A.set(q.subarray(k, k + 4), i * 4); B.set([q[k + 4], q[k + 5], q[k + 6], q[k + 7]], i * 4); }
    const R = F.laps.length + F.rail.late.length; this.at = new Float32Array(R); const t = this.tex = new THREE.DataTexture(F.path as Float32Array<ArrayBuffer>, PW, F.path.length / 4 / PW, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
    const v: number[] = [], ix: number[] = [], RR = town?.reach ?? 21000; for (let k = 0; k < 3; k++) { v.push(-1, -1, k, 1, -1, k, 1, 1, k, -1, 1, k); ix.push(...[0, 1, 2, 0, 2, 3].map(i => i + k * 4)); } const quad = new THREE.BufferAttribute(new Float32Array(v), 3);
    this.fm = new THREE.ShaderMaterial({ name: '飞行器灯光', uniforms: { ...LU, tPath: { value: t }, uAt: { value: this.at }, uNear: { value: RN }, uGlow: this.glow, uTint: { value: TINT.map(c => new THREE.Vector3(...c)) }, uLen: { value: craft.map((c, k) => new THREE.Vector3(c.lamp[4], [1.25, 2.9, 1.4, 3.2, 1.2][k], 0)) }, uLamp: { value: craft.map(c => new THREE.Vector3(c.lamp[0], c.lamp[2], c.lamp[1])) } }, vertexShader: VS.replace('ROUTES', String(R)).replace('DECK_Y', DECK.toFixed(1)).replace('BACK', back(town)), fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const all = new THREE.Group(), c0 = [0, 0, 0]; for (const q of F.groups ?? [{ a: 0, n, x: 0, y: DECK, z: 0, r: RR }]) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad); g.setIndex(ix); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A.subarray(q.a * 4, (q.a + q.n) * 4), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B.subarray(q.a * 4, (q.a + q.n) * 4), 4)); g.instanceCount = q.n; bend(q.x, q.y, q.z, c0, 0, DECK); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c0), q.r); const f = new THREE.Mesh(g, this.fm); f.renderOrder = 9; f.userData.noShadow = true; all.add(f); this.far.push({ ...q, g, cur: 0 }); }
    all.userData.noShadow = true; this.mounts.push(w.mount(all, KEY, 0, DECK, 0, { radius: RR, castShadow: false, minPx: 2 }));
    this.mat = craftMaterial(this.glow, undefined, undefined, town); this.near = craft.map((c, k) => { const G = craftGeometry(c), a = new THREE.InstancedBufferAttribute(new Float32Array(CAP[k] * 4), 4); a.setUsage(THREE.DynamicDrawUsage); G.setAttribute('iQ', a); const m = new THREE.InstancedMesh(G, this.mat, CAP[k]); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), RR); m.receiveShadow = true; m.castShadow = false; m.userData.noShadow = true; this.mounts.push(w.mount(m, KEY, 0, DECK, 0, { radius: RR, castShadow: false })); this.bytes += c.p.byteLength + c.n.byteLength + c.c.byteLength + c.k.byteLength + c.i.byteLength + CAP[k] * 80; return { m, q: a, n: 0 }; }); this.bytes += F.path.byteLength + n * 32;
  }
  /** p 是镜头的城市坐标；dist 是离最近的楼多远 */
  update(p: number[], dist: number) {
    const { F, at, o } = this, q = F.seats, P = F.path; clocks(F, this.w.time, at); (this.fm.uniforms.uNear as { value: number }).value = this.R; for (const s of this.near) s.n = 0; let over = false, near = 0;
    // 三公里半以内的片全画，再远按距离减，最少留一成
    if (F.groups) for (const g of this.far) { const d = Math.max(0, Math.hypot(g.x - p[0], g.y - p[1], g.z - p[2]) - g.r); g.g.instanceCount = g.whole || d < 3500 ? g.n : Math.ceil(g.n * Math.max(.1, (3500 / d) ** 1.3)); }
    if (dist < 2500) {
      // 每帧查一小批，把两公里内的收进候选
      const lim = (RN + 150) ** 2; for (const g of this.far) { if (F.groups && Math.hypot(g.x - p[0], g.z - p[2]) > g.r + RN + 150) continue; const step = Math.ceil(g.n / 36); for (let c = 0; c < step; c++) { const i = g.a + (g.cur = (g.cur + 1) % g.n); if (this.isIn[i]) continue; const k = i * SEATS, n = q[k + 1], j = (q[k] + Math.floor(q[k + 2] + at[q[k + 3]]) % n) * 4, dx = P[j] - p[0], dy = P[j + 1] - p[1], dz = P[j + 2] - p[2]; if (dx * dx + dy * dy + dz * dz < lim) { this.isIn[i] = 1; this.cand.push(i); } } }
      const f = this.w.site(this.key), fw = this.dir(f), R2 = this.R ** 2; for (let c = this.cand.length - 1; c >= 0; c--) {
        const i = this.cand[c], k = i * SEATS, a = q[k], n = q[k + 1], s = (q[k + 2] + at[q[k + 3]]) % n, j = Math.floor(s), u = s - j, i1 = (a + j) * 4, dx = P[i1] - p[0], dy = P[i1 + 1] - p[1], dz = P[i1 + 2] - p[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > (RN + 260) ** 2) { this.isIn[i] = 0; this.cand[c] = this.cand[this.cand.length - 1]; this.cand.pop(); continue; }
        const d = Math.sqrt(d2), side = dx * fw[0] + dy * fw[1] + dz * fw[2]; if (d2 > R2 * 1.1 || side < -40 || side < d * .25 && d > 90) continue; const S = this.near[q[k + 6]], N = S.n; if (N >= S.m.count && N >= S.m.instanceMatrix.count) { over = true; continue; }
        const i0 = (a + (j + n - 1) % n) * 4, i2 = (a + (j + 1) % n) * 4, i3 = (a + (j + 2) % n) * 4, g = u * u, h = g * u, w0 = -.5 * h + g - .5 * u, w1 = 1.5 * h - 2.5 * g + 1, w2 = -1.5 * h + 2 * g + .5 * u, w3 = .5 * h - .5 * g, v0 = -1.5 * g + 2 * u - .5, v1 = 4.5 * g - 5 * u, v2 = -4.5 * g + 4 * u + .5, v3 = 1.5 * g - u;
        let Dx = v0 * P[i0] + v1 * P[i1] + v2 * P[i2] + v3 * P[i3], Dy = v0 * P[i0 + 1] + v1 * P[i1 + 1] + v2 * P[i2 + 1] + v3 * P[i3 + 1], Dz = v0 * P[i0 + 2] + v1 * P[i1 + 2] + v2 * P[i2 + 2] + v3 * P[i3 + 2]; const L = Math.hypot(Dx, Dy, Dz) || 1; Dx /= L; Dy /= L; Dz /= L; const H = Math.hypot(Dx, Dz) || 1, ex = P[i2] - P[i1], ez = P[i2 + 2] - P[i1 + 2], el = Math.hypot(ex, ez) || 1;
        const x = w0 * P[i0] + w1 * P[i1] + w2 * P[i2] + w3 * P[i3] - ez / el * q[k + 5], y = w0 * P[i0 + 1] + w1 * P[i1 + 1] + w2 * P[i2 + 1] + w3 * P[i3 + 1] + q[k + 4], z = w0 * P[i0 + 2] + w1 * P[i1 + 2] + w2 * P[i2 + 2] + w3 * P[i3 + 2] + ex / el * q[k + 5]; bend(x, y, z, o, 0, this.deck);
        // 转弯时往里侧倾：四个点的二阶差就是横向加速度
        const ax = (P[i0] - P[i1] - P[i2] + P[i3]) * 2, az = (P[i0 + 2] - P[i1 + 2] - P[i2 + 2] + P[i3 + 2]) * 2, rx = -Dz / H, rz = Dx / H, roll = q[k + 6] === Kind.Train ? 0 : Math.max(-.5, Math.min(.5, (ax * rx + az * rz) / 9.8 * .75)), cr = Math.cos(roll), sr = Math.sin(roll), M = S.m.instanceMatrix.array, e = N * 16, ux = -Dx * Dy / H, uy = H, uz = -Dz * Dy / H;
        // 列：右、上、后（机头朝 -z）
        M[e] = rx * cr - ux * sr; M[e + 1] = -uy * sr; M[e + 2] = rz * cr - uz * sr; M[e + 3] = 0; M[e + 4] = ux * cr + rx * sr; M[e + 5] = uy * cr; M[e + 6] = uz * cr + rz * sr; M[e + 7] = 0; M[e + 8] = -Dx; M[e + 9] = -Dy; M[e + 10] = -Dz; M[e + 11] = 0; M[e + 12] = o[0]; M[e + 13] = o[1]; M[e + 14] = o[2]; M[e + 15] = 1;
        const T = TINT[q[k + 6] === Kind.Train ? 1 : q[k + 7] % TINT.length], Q = S.q.array; Q[N * 4] = T[0]; Q[N * 4 + 1] = T[1]; Q[N * 4 + 2] = T[2]; Q[N * 4 + 3] = P[i1 + 3]; S.n++; near++;
      }
    }
    this.R = over ? Math.max(this.town?.min ?? 120, this.R * .97) : Math.min(RN, this.R * 1.01); this.shown = near; for (const s of this.near) { s.m.count = s.n; s.m.visible = s.n > 0; if (s.n) { s.m.instanceMatrix.clearUpdateRanges(); s.m.instanceMatrix.addUpdateRange(0, s.n * 16); s.m.instanceMatrix.needsUpdate = true; s.q.clearUpdateRanges(); s.q.addUpdateRange(0, s.n * 4); s.q.needsUpdate = true; } }
  }
  /** 路线贴图，轨道也从里面取点 */ get path() { return this.tex; }
  /** 镜头方向在城市坐标里的分量 */
  private dir(f: ReturnType<World['site']>): number[] { const b = f.basis(0, 0), v = this.w.camera.forward; return [v[0] * b[0] + v[1] * b[1] + v[2] * b[2], v[0] * b[3] + v[1] * b[4] + v[2] * b[5], v[0] * b[6] + v[1] * b[7] + v[2] * b[8]]; }
  set visible(v: boolean) { for (const m of this.mounts) m.visible = v; }
  dispose() { for (const m of this.mounts) m.dispose(); for (const g of this.far) g.g.dispose(); this.fm.dispose(); this.tex.dispose(); this.mat.dispose(); for (const s of this.near) { s.m.geometry.dispose(); s.m.dispose(); } this.mounts = []; }
}
