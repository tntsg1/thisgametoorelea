// 珊瑚城里会动的小东西：绕着穹顶转的鱼群、几条鳐鱼、底座通气口冒的气泡。
// 778 章写珊瑚城旁边是珊瑚群和海藻林；有哪些鱼、绕着哪座穹顶、气泡从哪里冒，是推测。灯光引来浮游生物，鱼就聚在亮着的穹顶外面，这是真实的灯诱。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON, U } from '../../engine/shared.ts';
import { rng } from '../../shared/noise.ts';
import { bulb, room } from '../city/sites/shanhu/form.ts';
import { DOMES, SITE, bed, lit, near, type Dome } from '../city/sites/shanhu/plan.ts';
import { MC, mx } from '../city/sites/haiya1/lib.ts';

type RGB = [number, number, number];
/** 鱼的模子：头朝 +x，长 1。身子四条棱三段，背鳍、尾鳍是薄片。鳐鱼是一张会扇的菱形 */
function fishGeo(back: RGB, side: RGB, belly: RGB, deep: number, fork: number): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], K: number[] = [], S = [[.5, .02, .01], [.3, .42, .3], [.02, .5, .36], [-.28, .22, .14], [-.38, .07, .04]].map(([x, h, w]) => [x, h * deep, w * deep]), ring = (q: number[]): [number[], RGB][] => [[[q[0], q[1], 0], back], [[q[0], q[1] * .15, q[2]], side], [[q[0], -q[1], 0], belly], [[q[0], q[1] * .15, -q[2]], side]], tri = (a: [number[], RGB], b: [number[], RGB], c: [number[], RGB], flat = false) => { for (const v of [a, b, c]) { P.push(...v[0]); const n = flat ? [0, 0, 1] : [v[0][0] * .2, v[0][1] * 1.2, v[0][2] * 2.4], l = Math.hypot(...n) || 1; N.push(n[0] / l, n[1] / l, n[2] / l); K.push(...v[1]); } };
  for (let i = 0; i + 1 < S.length; i++) { const A = ring(S[i]), B = ring(S[i + 1]); for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; tri(A[k], A[l], B[k]); tri(A[l], B[l], B[k]); } }
  const f = (a: number[], b: number[], c: number[], col: RGB) => tri([a, col], [b, col], [c, col], true); f([-.36, 0, 0], [-.52, fork * deep, 0], [-.42, 0, 0], side); f([-.36, 0, 0], [-.42, 0, 0], [-.52, -fork * deep, 0], side); f([.16, .46 * deep, 0], [-.06, .72 * deep, 0], [-.2, .28 * deep, 0], back); f([-.02, -.46 * deep, 0], [-.18, -.66 * deep, 0], [-.22, -.24 * deep, 0], belly);
  return geo(P, N, K);
}
function rayGeo(back: RGB, belly: RGB): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], K: number[] = [], at = (x: number, z: number, u: number) => { const e = Math.max(0, 1 - Math.abs(z) / .62), t = .07 * e * Math.max(0, 1 - (Math.abs(x + .02) / .42) ** 2); return [x, u * t, z]; }, nose = (z: number) => .34 - .5 * Math.abs(z) - .3 * z * z, tail = (z: number) => -.26 + .22 * Math.abs(z) - (Math.abs(z) < .08 ? .05 : 0), Z = [-.62, -.44, -.28, -.14, 0, .14, .28, .44, .62];
  for (let i = 0; i + 1 < Z.length; i++) for (const u of [1, -1]) { const g = (z: number, k: number) => at(nose(z) + (tail(z) - nose(z)) * k, z, u), c = u > 0 ? back : belly; for (let k = 0; k < 3; k++) { const a = g(Z[i], k / 3), b = g(Z[i + 1], k / 3), d = g(Z[i], (k + 1) / 3), e = g(Z[i + 1], (k + 1) / 3); for (const v of [a, b, d, b, e, d]) { P.push(...v); N.push(0, u, 0); K.push(...c); } } }
  for (const [a, b, c] of [[[-.28, .01, .012], [-.28, .01, -.012], [-1.05, .02, 0]]]) for (const v of [a, b, c]) { P.push(...v); N.push(0, 1, 0); K.push(...back); } return geo(P, N, K);
}
function geo(P: number[], N: number[], K: number[]): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeBoundingSphere(); return g; }

/** 游动：身子左右摆，越往尾巴摆得越大；鳐鱼上下扇翅。每条还在自己的位置附近慢慢漂 */
function swim(ray: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: ray ? .7 : .34, metalness: ray ? 0 : .35, side: THREE.DoubleSide }); m.name = ray ? '鳐鱼' : '鱼群'; m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `vec3 transformed=vec3(position);
#ifdef USE_INSTANCING
 float fp=fract(sin(dot(instanceMatrix[3].xz,vec2(12.99,78.23)))*4375.85)*6.2832,ft=uTime;
 ${ray ? 'transformed.y+=(abs(position.z)*abs(position.z))*.62*sin(ft*1.5+fp-abs(position.z)*2.6+position.x*1.2);' : 'transformed.z+=(.04+.17*(.5-position.x)*(.5-position.x))*sin(ft*(7.+2.*sin(fp))+fp+position.x*4.6);'}
 transformed+=vec3(sin(ft*.31+fp),.6*sin(ft*.23+fp*1.7),sin(ft*.27+fp*2.3))*${ray ? '.2' : '1.1'};
#endif`); }; m.customProgramCacheKey = () => m.name; return m;
}
/** 鱼群绕着一座穹顶转：离轴线多远、多高，都不碰玻璃和旁边的建筑 */
function ring(d: Dome, y0: number, gap: number): { r: number; y: number } | undefined {
  const B = bulb(d.R); for (let y = y0; y < B.top + 24; y += 5) { const r = Math.max(room(B, y), d.R * .3) + gap; if (DOMES.every(q => { if (q === d) return true; const b = bulb(q.R), D = Math.hypot(q.x - d.x, q.z - d.z); return Math.hypot(Math.max(0, Math.abs(D - r)), Math.max(0, y - b.c)) - q.R > 9; })) return { r, y }; } return undefined;
}
const PLAN: [string, number, number, number, number, number][] = [ /* 穹顶、种类、条数、起始高度、离玻璃多远、速度（米/秒，负数反着转） */
  ['core', 0, 190, 40, 15, 1.3], ['core', 3, 26, 110, 26, -2.1], ['home1', 1, 150, 24, 11, .8], ['farm1', 0, 170, 34, 13, -1.2], ['e1', 2, 150, 26, 10, .8], ['s1', 1, 130, 22, 10, -.8], ['sw1', 2, 150, 30, 12, .9], ['e3', 0, 160, 28, 12, 1.2], ['pile', 2, 120, 26, 12, -.8], ['n2', 1, 130, 22, 10, .8], ['lab', 2, 120, 20, 9, .7], ['so1', 0, 170, 34, 14, -1.2], ['nw1', 1, 150, 28, 12, .8], ['se1', 0, 160, 32, 13, 1.2], ['w5', 2, 150, 30, 12, -.9], ['ne1', 1, 140, 26, 12, .8], ['home1', 4, 4, 92, 30, .9], ['s4', 4, 3, 74, 34, -.9]];
interface School { mount: Mount; o: THREE.InstancedMesh; x: number; y: number; z: number; r: number; w: number; see: number; size: number }

const BVS = /* glsl */`
attribute vec4 aB;varying float vA;varying highp vec3 eRel;${COMMON}
void main(){float H=70.,v=.32+.2*fract(aB.w*7.3),k=fract(aB.w+uTime*v/H),h=k*H;vec3 p=aB.xyz+vec3(sin(uTime*1.3+aB.w*40.+h*.35),0.,cos(uTime*1.1+aB.w*61.+h*.31))*(.12+h*.018);p.y+=h;vec4 mv=modelViewMatrix*vec4(p,1.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;float d=length(eRel),s=(.035+.05*fract(aB.w*3.7))*(1.+k*.8)*2./(d*uPix);vA=min(1.,s*s)*smoothstep(0.,.02,k)*(1.-smoothstep(.75,1.,k))*(1.-smoothstep(150.,210.,d));gl_PointSize=clamp(s,1.5,40.);if(vA<=.002)gl_Position=vec4(2.,2.,2.,1.);}`;
const BFS = /* glsl */`
varying float vA;varying highp vec3 eRel;${COMMON}
#include <lighting>
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.||uDive.x<.5)discard;vec3 up=normalize(eRel+uCam);Sky S=skyAt(eRel,up);vec3 E=S.sky+S.sun*.5,L;float k;for(int i=0;i<uSeaN;i++)E+=seaRay(i,eRel,L,k);float rim=.05+.75*smoothstep(.45,.95,r)*(1.-smoothstep(.95,1.,r))+1.4*smoothstep(.16,.0,length(q-vec2(-.35,-.4)));gl_FragColor=vec4(E*rim*.3*vA*airT(eRel),1.);}`;

export class SeaLife {
  private schools: School[] = []; private geos: THREE.BufferGeometry[]; private mats = [swim(false), swim(true)]; private air: Mount; private bmat: THREE.ShaderMaterial; private bgeo: THREE.BufferGeometry; private vents: Dome[] = []; shown = 0; bytes = 0;
  constructor(private w: World) {
    const steel = mx(MC.vaultBlue, MC.alloy, .35), silver = mx(MC.alloy, MC.ceramic, .6), white = MC.ceramic as RGB, gold = mx(MC.hazard, MC.ceramic, .18), coral = mx(MC.rust, MC.hazard, .35), ink = mx(MC.graphite, MC.vaultBlue, .4);
    this.geos = [fishGeo(steel, silver, white, .3, .62), fishGeo(gold, mx(gold, white, .5), white, .42, .46), fishGeo(coral, mx(coral, white, .3), white, .36, .5), fishGeo(ink, steel, silver, .27, .8), rayGeo(ink, white)]; const len = [.62, .42, .4, 1.5, 4.2], see = [260, 190, 190, 380, 520];
    PLAN.forEach(([id, kind, n, y0, gap, v], i) => { const d = DOMES.find(q => q.id === id)!, at = ring(d, y0, gap); if (!at) return; const r = rng(i * 131 + 7), o = new THREE.InstancedMesh(this.geos[kind], this.mats[kind === 4 ? 1 : 0], n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), g = () => (r() + r() + r() - 1.5) / 1.5, L = len[kind], long = kind === 4 ? 34 : 9 + n * .13, wide = kind === 4 ? 6 : Math.min(gap * .5, 3 + n * .02), tall = kind === 4 ? 6 : 3 + n * .022, sg = Math.sign(v);
      for (let k = 0; k < n; k++) { const a = g() * long / at.r, R = at.r + g() * wide, s = L * (.75 + .5 * r()); /* 城里的角度从 x 往 z 转；头朝着走的方向 */ e.set(0, -a - sg * Math.PI / 2 + g() * .12, g() * .1); q.setFromEuler(e); m.compose(new THREE.Vector3(Math.cos(a) * R, g() * tall, Math.sin(a) * R), q, new THREE.Vector3(s, s, s)); o.setMatrixAt(k, m); }
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(at.r, 0, 0), long + 6); o.castShadow = false; o.userData.noShadow = true; const root = new THREE.Group(); root.name = '鱼群'; root.add(o); const y = bed(d.x, d.z) + at.y, mount = w.mount(root, SITE, d.x, y, d.z, { radius: at.r + long, castShadow: false, minPx: 8 }); mount.visible = false; this.schools.push({ mount, o, x: d.x, y, z: d.z, r: at.r, w: v / at.r, see: see[kind], size: long }); this.bytes += n * 64; });
    /* 气泡：每座穹顶底座外沿两三个通气口 */ const P: number[] = []; for (const d of DOMES) { const r = rng(d.seed * 7 + 3), n = d.R > 60 ? 3 : 2; for (let i = 0; i < n; i++) for (let t = 0; t < 9; t++) { const a = r() * 6.283, x = Math.cos(a) * (d.R * .83 + 4), z = Math.sin(a) * (d.R * .83 + 4); if (near(d.x + x, d.z + z) < -d.R * .2) continue; const y = bed(d.x + x, d.z + z) + 1.2, N = 22; for (let k = 0; k < N; k++) { P.push(d.x + x + (r() - .5) * .5, y, d.z + z + (r() - .5) * .5, r()); } this.vents.push(...Array(N).fill(d)); break; } }
    this.bgeo = new THREE.BufferGeometry(); this.bgeo.setAttribute('aB', new THREE.Float32BufferAttribute(P, 4)); this.bgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.length / 4 * 3), 3)); this.bgeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1500); this.bmat = new THREE.ShaderMaterial({ vertexShader: BVS, fragmentShader: BFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); this.bmat.uniforms = LU; this.bmat.name = '气泡'; const b = new THREE.Points(this.bgeo, this.bmat); b.frustumCulled = false; b.renderOrder = 13; b.castShadow = false; b.userData.noShadow = true; this.air = w.mount(b, SITE, 0, 0, 0, { radius: 1500, castShadow: false, minPx: 0 }); this.air.visible = false; this.bytes += P.length * 7; w.prime(...this.geos, this.bgeo); this.chapter(w.chapter);
  }
  /** 停电的穹顶不冒气泡：把那几列收到海床下面去 */
  chapter(ch: number) { const a = this.bgeo.getAttribute('aB') as THREE.BufferAttribute; this.vents.forEach((d, i) => { const x = a.getX(i), z = a.getZ(i); a.setY(i, bed(x, z) + (lit(d, ch) ? 1.2 : -400)); }); a.needsUpdate = true; }
  update(p: number[], under: boolean) {
    const t = this.w.time; this.shown = 0; for (const s of this.schools) { const a = t * s.w, x = s.x + Math.cos(a) * s.r, z = s.z + Math.sin(a) * s.r, d = under ? Math.hypot(p[0] - x, p[1] - s.y, p[2] - z) - s.size : 1e9, on = d < s.see; s.mount.visible = on; if (!on) continue; this.shown += s.o.count; s.o.rotation.y = -a % (Math.PI * 2); }
    this.air.visible = under;
  }
  dispose() { for (const s of this.schools) { s.mount.dispose(); s.o.dispose(); } this.air.dispose(); for (const g of this.geos) g.dispose(); this.bgeo.dispose(); this.bmat.dispose(); for (const m of this.mats) m.dispose(); this.schools = []; }
}
