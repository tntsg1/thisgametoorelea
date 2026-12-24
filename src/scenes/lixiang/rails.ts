// 楼间列车的轨道：一根流线的梁，梁下两道嵌着的光线，隔一段一根细墩。只画镜头三公里以内的，一次绘制；形状在着色器里沿路线贴图弯出来。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { DECK } from '../city/sites/lixiang/plan.ts';
import { EARTH } from './fleet.ts';
import { KEY } from './holo.ts';
import { PW, type Fleet } from './routes.ts';

/** 每一截占两个点，长 16 米；每三截一根墩 */
const SPAN = 2, POST = 3, SEE = 3000, CAP = 2600;
/** 梁的断面（x、y 从轨面算起），逆时针；墩的半径随高度变，顶上张开托住梁 */
const BEAM: [number, number][] = [[1.25, -.05], [.80, .0], [.62, -.16], [-.62, -.16], [-.80, .0], [-1.25, -.05], [-1.42, -.55], [-.70, -1.55], [.70, -1.55], [1.42, -.55]], COL: [number, number, number][] = [[0, 1.15, .80], [.25, .82, .58], [.80, .70, .50], [.93, .95, .62], [1, 1.30, .95]];
/** 顶点：x 横向、y 高、z 沿路（梁）或者 x、z 水平、y 从 0 脚到 1 顶（墩）；w 是标记：0 梁、1 墩、2 梁上的光线 */
function piece(): THREE.InstancedBufferGeometry {
  const p: number[] = [], n: number[] = [], ix: number[] = [], quad = (v: number[][], N: number[][], k: number) => { const o = p.length / 4; v.forEach((q, i) => { p.push(...q, k); n.push(...N[i]); }); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }, SUB = 3;
  for (let i = 0; i < BEAM.length; i++) { const a = BEAM[i], b = BEAM[(i + 1) % BEAM.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), N = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0]; for (let k = 0; k < SUB; k++) quad([[a[0], a[1], k / SUB], [b[0], b[1], k / SUB], [b[0], b[1], (k + 1) / SUB], [a[0], a[1], (k + 1) / SUB]].reverse(), [N, N, N, N], 0); }
  for (const s of [1, -1]) for (let k = 0; k < SUB; k++) { const e = [s * 1.44, -.60], f = [s * 1.37, -.70], v = [[...e, k / SUB], [...f, k / SUB], [...f, (k + 1) / SUB], [...e, (k + 1) / SUB]], N = [s * .8, -.6, 0]; quad(s > 0 ? v : v.reverse(), [N, N, N, N], 2); }
  const S = 10; for (let j = 0; j < COL.length - 1; j++) for (let k = 0; k < S; k++) { const at = (i: number, t: number) => { const a = t / S * 2 * Math.PI, [y, u, w] = COL[i]; return [Math.cos(a) * u, y, Math.sin(a) * w]; }, no = (t: number) => { const a = t / S * 2 * Math.PI; return [Math.cos(a), 0, Math.sin(a)]; }; quad([at(j, k + 1), at(j, k), at(j + 1, k), at(j + 1, k + 1)], [no(k + 1), no(k), no(k), no(k + 1)], 1); }
  const g = new THREE.InstancedBufferGeometry(); const B = new THREE.InterleavedBuffer(new Float32Array(p), 4); g.setAttribute('position', new THREE.InterleavedBufferAttribute(B, 3, 0)); g.setAttribute('rPw', new THREE.InterleavedBufferAttribute(B, 4, 0)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setIndex(ix); return g;
}
const HEAD = /* glsl */`
attribute vec2 iR;attribute vec4 rPw;uniform highp sampler2D tPath;uniform vec2 uRail;flat varying float vLit;vec3 rP,rR,rU,rD;
vec3 rPt(float i){int k=int(uRail.x+mod(i,uRail.y)+.5);return texelFetch(tPath,ivec2(k%${PW},k/${PW}),0).xyz;}
void railAt(float s){float j=floor(s),f=s-j,g=f*f,h=g*f;vec3 a=rPt(j-1.),b=rPt(j),c=rPt(j+1.),d=rPt(j+2.);rP=(-.5*h+g-.5*f)*a+(1.5*h-2.5*g+1.)*b+(-1.5*h+2.*g+.5*f)*c+(.5*h-.5*g)*d;rD=normalize((-1.5*g+2.*f-.5)*a+(4.5*g-5.*f)*b+(-4.5*g+4.*f+.5)*c+(1.5*g-f)*d);rR=normalize(vec3(-rD.z,0.,rD.x));rU=cross(rR,rD);}
vec3 bendAt(vec3 q){float k=1.+q.y/${EARTH}.;return vec3(q.x*k,q.y-${DECK.toFixed(1)}-dot(q.xz,q.xz)/${EARTH * 2}.*k,q.z*k);}`;

export class Rails {
  private mount: Mount; private g = piece(); private mat: THREE.MeshStandardMaterial; private at: THREE.InstancedBufferAttribute; private old = [1e9, 1e9]; private o: THREE.Mesh; shown = 0; bytes = CAP * 8 + 12000;
  constructor(private w: World, private F: Fleet, path: THREE.Texture) {
    const g = this.g, m = this.mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(.66, .68, .70), roughness: .42, metalness: .05 }); m.name = '列车轨道';
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2); this.at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iR', this.at); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 21000);
    m.onBeforeCompile = s => {
      s.uniforms.tPath = { value: path }; s.uniforms.uRail = { value: new THREE.Vector2(F.rail.a, F.rail.n) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD)
        .replace('#include <beginnormal_vertex>', `float rK=rPw.w;railAt(iR.x+(rK==1.?0.:rPw.z*${SPAN}.));vec3 objectNormal=normalize(rR*normal.x+(rK==1.?vec3(0.,1.,0.):rU)*normal.y+rD*normal.z);vLit=rK==2.?1.:0.;`)
        .replace('#include <begin_vertex>', `vec3 transformed;if(rK==1.){vec2 rH=normalize(rD.xz);float rY=rP.y-1.45;transformed=vec3(rP.x+rR.x*rPw.x+rH.x*rPw.z,mix(${(DECK - 1).toFixed(1)},rY,rPw.y),rP.z+rR.z*rPw.x+rH.y*rPw.z);if(iR.y<.5)transformed=vec3(rP.x,rY,rP.z);}else transformed=rP+rR*rPw.x+rU*rPw.y;transformed=bendAt(transformed);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 uW=normalize(eRel+uCam);float rN=e_nightF(uW);totalEmissiveRadiance=vLit>.5?vec3(.55,.80,1.)*mix(.05,.012,rN):diffuseColor.rgb*vec3(.80,.92,1.)*rN*(.0013-.0006*dot(inverseTransformDirection(normal,viewMatrix),uW));}');
    };
    const o = this.o = new THREE.Mesh(g, m); o.receiveShadow = true; o.userData.noShadow = true; o.frustumCulled = false; this.mount = w.mount(o, KEY, 0, DECK, 0, { radius: 21000, castShadow: false });
  }
  /** p 是镜头的城市坐标。走出一百多米才重挑一次 */
  update(p: number[]) {
    if (Math.hypot(p[0] - this.old[0], p[2] - this.old[1]) < 150) return; this.old = [p[0], p[2]]; const { path, rail: { a, n, feet } } = this.F, A = this.at.array; let m = 0;
    for (let i = 0; i < n && m < CAP; i += SPAN) { const o = (a + i) * 4, dx = path[o] - p[0], dz = path[o + 2] - p[2]; if (dx * dx + dz * dz > SEE * SEE) continue; A[m * 2] = i; A[m * 2 + 1] = i % (SPAN * POST) === 0 && feet[i] ? 1 : 0; m++; }
    this.g.instanceCount = this.shown = m; this.o.visible = m > 0; this.at.clearUpdateRanges(); this.at.addUpdateRange(0, m * 2); this.at.needsUpdate = m > 0;
  }
  set visible(v: boolean) { this.mount.visible = v; }
  dispose() { this.mount.dispose(); this.g.dispose(); this.mat.dispose(); }
}
