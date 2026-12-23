// 方块楼怎么画：整块一次普通绘制，顶点着色器按编号到贴图里取自己那栋楼的位置、大小和颜色。
// 不用实例化：一个实例只有十个三角形时，GTX 1080 一类的显卡每个实例都要单独排队，同样多的三角形慢好几倍。
import * as THREE from 'three';
import { ROW, type Boxes } from './boxes.ts';

/** 取出这个顶点所属方块的数据。bP 单位方块上的位置，bN 法线，bE 三个方向的大小，bR 旋转加缩放，bT 底面中心 */
export const BOX_VS = /* glsl */`
uniform highp usampler2D uBox;
vec3 bP,bN,bE,bT;mat3 bR;float bU;uvec4 bD;
vec4 un8(uint v){return vec4(v&255u,v>>8&255u,v>>16&255u,v>>24)/255.;}
void boxAt(){int v=gl_VertexID%20,b=gl_VertexID/20,f=v>>2,c=v&3;ivec2 p=ivec2(b%${ROW}*3,b/${ROW});
 vec4 A=uintBitsToFloat(texelFetch(uBox,p,0)),B=uintBitsToFloat(texelFetch(uBox,p+ivec2(1,0),0));bD=texelFetch(uBox,p+ivec2(2,0),0);
 float s=c==0||c==3?-1.:1.,h=c>1?1.:0.;bU=s<0.?1.:0.;
 if(f==0){bP=vec3(s,h,-1.);bN=vec3(0.,0.,-1.);}else if(f==1){bP=vec3(1.,h,s);bN=vec3(1.,0.,0.);}else if(f==2){bP=vec3(-s,h,1.);bN=vec3(0.,0.,1.);}else if(f==3){bP=vec3(-1.,h,-s);bN=vec3(-1.,0.,0.);}else{bP=vec3(s,1.,h*2.-1.);bN=vec3(0.,1.,0.);}
 bR=mat3(A.x,0.,A.y,0.,B.w,0.,A.z,0.,A.w);bE=vec3(length(A.xy),B.w,length(A.zw));bT=B.xyz;}
`;
/** 所有区块共用的索引，按容量分几档，每档只有一份。顶点本身没有数据 */
const shared = new Map<number, THREE.BufferGeometry>();
function geometry(n: number): THREE.BufferGeometry {
  let cap = 8192; while (cap < n) cap *= 2; let g = shared.get(cap); if (g) return g;
  const o = new Uint32Array(cap * 30), F = [0, 2, 1, 0, 3, 2]; for (let i = 0, k = 0; i < cap; i++) for (let f = 0; f < 5; f++) for (const c of F) o[k++] = i * 20 + f * 4 + c;
  shared.set(cap, g = new THREE.BufferGeometry()); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3), 3)); /* 着色器不读；没有它 Three.js 会当成平面着色 */ g.setIndex(new THREE.BufferAttribute(o, 1)); return g;
}
/** 只写深度，投影用 */
const cast = new THREE.ShaderMaterial({ name: '方块投影', glslVersion: THREE.GLSL3, uniforms: { uBox: { value: null } }, vertexShader: BOX_VS + 'void main(){boxAt();gl_Position=projectionMatrix*modelViewMatrix*vec4(bR*bP+bT,1.);}', fragmentShader: 'void main(){}', colorWrite: false, side: THREE.DoubleSide }); cast.allowOverride = false;

export function boxTexture(q: Boxes): THREE.DataTexture { const W = ROW * 3, t = new THREE.DataTexture(q.tex, W, q.tex.length / W / 4, THREE.RGBAIntegerFormat, THREE.UnsignedIntType); t.internalFormat = 'RGBA32UI'; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 4; t.needsUpdate = true; return t; }
/** 一块方块楼的网格。画多少个由 count 决定 */
export class BoxMesh extends THREE.Mesh {
  constructor(private tex: THREE.Texture, n: number, ball: THREE.Sphere, mat?: THREE.Material, private seen?: (n: number) => void) {
    super(geometry(n), mat ?? cast); this.count = n; (this as { boundingSphere?: THREE.Sphere }).boundingSphere = ball; this.raycast = () => {};
    this.onBeforeRender = (_r, _s, _c, g, m) => { g.setDrawRange(0, this.count * 30); if (m === cast) { cast.uniforms.uBox.value = this.tex; cast.uniformsNeedUpdate = true; } else if (m === this.material) this.seen?.(this.count * 10); };
  }
}
