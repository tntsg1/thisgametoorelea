// 精细模型的材质。实物用一套贴图数组（颜色和粗糙度 BC7、法线 BC5），一间店里的东西合成一次绘制；灯光和天光事先算好存在顶点里，太阳和影子仍由引擎实时算。
import * as THREE from 'three';
import type { World } from '../../../contracts/world.ts';
import { cutKey } from '../../engine/lighting.ts';

/** 和切线无关的法线贴图：用屏幕上的变化率求切线。烘焙大象时用的是同一条公式 */
const TBN = /* glsl */`
vec3 bump(vec3 p,vec3 N,vec2 uv,vec2 t){vec3 q0=dFdx(p),q1=dFdy(p);vec2 a=dFdx(uv),b=dFdy(uv);vec3 u=cross(q1,N),v=cross(N,q0),T=u*a.x+v*b.x,B=u*a.y+v*b.y;float d=max(dot(T,T),dot(B,B)),s=d==0.?0.:inversesqrt(d);return normalize(T*s*t.x+B*s*t.y+N*sqrt(max(.05,1.-dot(t,t))));}`;
/** 高光过亮时会超出半精度的范围，输出前限幅，和城市材质一致 */
const CLAMP = 'outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(120.));\n#include <opaque_fragment>';
/** 店里的灯：白天、夜里的倍数（曝光不同） */ export const LAMP = { value: new THREE.Vector2(1.6, .06) };
export interface Tex { a: THREE.Texture; an: THREE.Texture; b: THREE.Texture; bn: THREE.Texture }

/** 引擎注入的天光这一行，换成烘焙好的：天光比例乘上当时的天空亮度，再加上灯光 */
const SKY = 'irradiance+=e_skyDif(eN,eUp,es,vec3(.16,.15,.13))*eAo', REF = 'radiance+=e_skySpec(reflect(-eV,eN),eUp,es,material.roughness)*eAo;';
const swap = (f: string, a: string, b: string) => { if (!f.includes(a)) console.error('精细材质：引擎的着色器里找不到', a); return f.replace(a, b); };
/** 实物。tint 从 aT 来（开方存），aI：贴图层、金属、发光、第二层的比例，aL：灯光三色和天光（开方存） */
export function goods(t: Tex, more?: { key: string; pars: string; begin: string; normal: string; uniforms: Record<string, THREE.IUniform> }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.name = '精细实物' + (more?.key ?? ''); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tA: { value: t.a }, tAn: { value: t.an }, tB: { value: t.b }, tBn: { value: t.bn }, uLampK: LAMP }, more?.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT,aI,aL;varying vec2 vUvF;varying vec4 vT;flat varying float vLay;varying vec3 vI;varying vec4 vLt;\n' + (more?.pars ?? ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vUvF=uv;vT=aT;vLay=floor(aI.x*255.+.5);vI=aI.yzw;vLt=aL;' + (more?.normal ?? '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (more?.begin ?? ''));
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvF;varying vec4 vT;flat varying float vLay;varying vec3 vI;varying vec4 vLt;uniform mediump sampler2DArray tA,tAn,tB,tBn;uniform vec2 uLampK;vec3 fGeo;float fSky;vec3 fLamp;\n' + TBN)
      .replace('#include <color_fragment>', `#include <color_fragment>
 vec2 fx=dFdx(vUvF),fy=dFdy(vUvF),fn;vec4 fc;if(vLay<127.5){fc=textureGrad(tA,vec3(vUvF,vLay),fx,fy);fn=textureGrad(tAn,vec3(vUvF,vLay),fx,fy).xy;if(vI.z>.004){vec2 q=vUvF*1.37;vec4 c=textureGrad(tA,vec3(q,vLay+1.),fx*1.37,fy*1.37);vec2 n=textureGrad(tAn,vec3(q,vLay+1.),fx*1.37,fy*1.37).xy;float k=smoothstep(.2,.8,vI.z+(dot(fc.rgb,vec3(.33))-.25)*.7*(1.-abs(vI.z*2.-1.)));fc=mix(fc,c,k);fn=mix(fn,n,k);}}else{float l=vLay-128.;fc=textureGrad(tB,vec3(vUvF,l),fx,fy);fn=textureGrad(tBn,vec3(vUvF,l),fx,fy).xy;}
 diffuseColor.rgb=fc.rgb*vT.rgb*vT.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(fc.a*vT.a*2.,.045,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vI.x;')
      .replace('#include <normal_fragment_maps>', 'fGeo=normal;normal=bump(-vViewPosition,normal,vUvF,fn*2.-1.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vI.y*(vI.y*9.)*mix(uLampK.x,uLampK.y,e_nightF(normalize(eRel+uCam)));');
    f = swap(f, SKY, `fSky=vLt.a*vLt.a;fLamp=vLt.rgb*vLt.rgb*(1.5*PI)*mix(uLampK.x,uLampK.y,e_nightF(eUp));{float fk=1.+.55*(dot(eN,eUp)-dot(normalize(fGeo*mat3(viewMatrix)),eUp))+.35*(dot(eN,eV)-dot(normalize(fGeo*mat3(viewMatrix)),eV));fSky*=fk;fLamp*=fk;}irradiance+=((es.sky+(es.sun*max(0.,es.mu)+es.moon*max(0.,es.mm))*.14)*fSky+fLamp)*mix(1.,eAo,.5)`);
    f = swap(f, REF, 'radiance+=(e_skySpec(reflect(-eV,eN),eUp,es,material.roughness)*smoothstep(.0,.55,fSky)+fLamp*.3183)*mix(1.,eAo,.5);'); s.fragmentShader = f.replace('#include <opaque_fragment>', CLAMP);
  }; m.customProgramCacheKey = () => 'fine' + (more?.key ?? '') + cutKey(m); return m;
}

/** 大象身上会动的地方：耳朵一下一下地扇，鼻子慢慢地摆，尾巴甩。aW：耳朵、鼻子、尾巴、遮蔽 */
const MOVE = /* glsl */`
attribute vec4 aW;varying float vAo;uniform float uT,uPh;
void sway(inout vec3 p,inout vec3 n){float e=sign(p.z),t=uT+uPh;vAo=aW.w;
 if(aW.x>.004){float a=aW.x*.65,s=sin(t*1.9+e*.25),g=(.16+.26*max(0.,s)*max(0.,s)*step(-.2,sin(t*.37)))*smoothstep(0.,.35,aW.x),c=cos(g)-1.;vec3 D=vec3(.743,0.,e*.669),A=vec3(-.669,0.,e*.743);p+=D*a*sin(g)+A*a*c;float b=-e*g,cb=cos(b),sb=sin(b);n.xz=vec2(n.x*cb+n.z*sb,n.z*cb-n.x*sb);}
 if(aW.y>.004){float k=aW.y*aW.y;p.z+=k*.34*sin(t*.62-aW.y*1.3);p.x+=k*.20*sin(t*.41+1.-aW.y);p.y+=k*k*.10*(1.+sin(t*.53));}
 if(aW.z>.004){float k=aW.z;p.z+=k*(.16*sin(t*1.35-k*1.6)+.10*sin(t*.47));p.x-=k*k*.05;}}`;
const mv = { pars: MOVE, normal: 'vec3 fP=vec3(position);sway(fP,objectNormal);', begin: 'transformed=fP;' };
export interface Skin { skin: THREE.MeshStandardMaterial; hair: THREE.MeshStandardMaterial; t: THREE.IUniform }
export function elephant(c: THREE.Texture, n: THREE.Texture, phase: number): Skin {
  const U = { uT: { value: 0 }, uPh: { value: phase } }, skin = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), hair = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); skin.name = '大象'; hair.name = '大象的毛和眼睛';
  const vs = (s: string, extra = '', set = '') => s.replace('#include <common>', '#include <common>\n' + extra + mv.pars).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + set + mv.normal).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + mv.begin), ao = 'reflectedLight.indirectDiffuse*=vAo;reflectedLight.indirectSpecular*=vAo*vAo;';
  skin.onBeforeCompile = s => { Object.assign(s.uniforms, { tEc: { value: c }, tEn: { value: n } }, U); s.vertexShader = vs(s.vertexShader, 'varying vec2 vUvF;', 'vUvF=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvF;varying float vAo;uniform mediump sampler2DArray tEc,tEn;\n' + TBN).replace('#include <color_fragment>', '#include <color_fragment>\n vec4 fc=texture(tEc,vec3(vUvF,0.));diffuseColor.rgb=fc.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fc.a;').replace('#include <normal_fragment_maps>', 'normal=bump(-vViewPosition,normal,vUvF,texture(tEn,vec3(vUvF,0.)).xy*2.-1.);').replace('#include <aomap_fragment>', ao).replace('#include <opaque_fragment>', CLAMP); };
  hair.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = vs(s.vertexShader, 'attribute vec4 color;varying vec4 vCf;', 'vCf=color;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vCf;varying float vAo;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=vCf.rgb*vCf.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(.05,vCf.a*vCf.a);').replace('#include <aomap_fragment>', ao).replace('#include <opaque_fragment>', CLAMP); };
  skin.customProgramCacheKey = () => '大象' + cutKey(skin); hair.customProgramCacheKey = () => '大象毛' + cutKey(hair); return { skin, hair, t: U.uT };
}

/** 玻璃：几乎全透，斜着看时映出天空。不投影 */
export function glass(/** 映出的天空打几折：四周有楼和树挡着，不会整面都是天 */ sky = .3, a = .012, tint = new THREE.Color(.347, .479, .434)): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: .04, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); m.name = '精细玻璃';
  m.onBeforeCompile = s => { s.uniforms.uGa = { value: a }; s.uniforms.uRf = { value: sky }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGa,uRf;').replace('#include <opaque_fragment>', 'float gF=.04+.96*pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),5.);diffuseColor.a=clamp(uGa+gF*.9*uRf,0.,1.);outgoingLight=reflectedLight.directDiffuse*uGa+reflectedLight.indirectDiffuse*uGa+min(reflectedLight.directSpecular,vec3(40.))+reflectedLight.indirectSpecular*uRf;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => '精细玻璃' + cutKey(m); return m;
}
/** 浅水塘：看得见塘底的泥，斜着看映出天空，水面有细波 */
export function pond(time: THREE.IUniform): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(.0685, .0497, .0252), roughness: .06, metalness: 0, transparent: true, depthWrite: false }); m.name = '浅水塘';
  m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;uniform float uT;').replace('#include <normal_fragment_maps>', '{vec2 g=vec2(0.);for(int i=0;i<5;i++){float a=float(i)*2.4+.3,k=5.+float(i)*4.7;vec2 d=vec2(cos(a),sin(a));g+=d*cos(dot(vW,d)*k+uT*(1.1+.3*float(i)))*.012;}normal=normalize((viewMatrix*vec4(normalize(vec3(-g.x,1.,-g.y)),0.)).xyz);}').replace('#include <opaque_fragment>', 'float gF=.02+.98*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),5.);diffuseColor.a=clamp(.62+gF,0.,1.);\n' + CLAMP); }; m.customProgramCacheKey = () => '浅水塘' + cutKey(m); return m;
}
